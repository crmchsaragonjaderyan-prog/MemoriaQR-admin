import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from '../../lib/supabase';
import {
  DECEASED_COLUMNS,
  type Cemetery,
  type DeceasedRecord,
  type FamilyAccessMember,
  type FullMemorialBundle,
  type LifeEvent,
  type MemorialMediaItem,
  type MemorialPrivacy,
  type MemorialStatusResponse,
  type Tribute,
  type VirtualCandle,
} from '@/types/database';
import { attachSignedUrls, createSignedMediaUrl } from './mediaService';
import { generateSecureQrToken } from './qrService';

export interface SaveDeceasedInput {
  full_name: string;
  birth_date: string | null;
  death_date: string | null;
  biography: string | null;
  family_information: string | null;
  plot_location: string | null;
  privacy: MemorialPrivacy;
  pin?: string;
  profile_photo?: string | null;
}

export async function getCemetery(): Promise<{ data: Cemetery | null; error: string | null }> {
  const { data, error } = await supabase
    .from('cemeteries')
    .select('id, name, address, description, contact_info, created_at, updated_at')
    .eq('id', 1)
    .maybeSingle();
  return { data: (data as Cemetery) ?? null, error: error?.message ?? null };
}

export async function updateCemetery(input: {
  name: string;
  address: string | null;
  description: string | null;
  contact_info: string | null;
}): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('cemeteries')
    .update({
      name: input.name.trim(),
      address: input.address?.trim() || null,
      description: input.description?.trim() || null,
      contact_info: input.contact_info?.trim() || null,
    })
    .eq('id', 1);
  return { error: error?.message ?? null };
}

export async function listDeceasedRecords(options?: {
  search?: string;
  privacy?: MemorialPrivacy | 'all';
}): Promise<{ data: DeceasedRecord[]; error: string | null }> {
  let query = supabase
    .from('deceased')
    .select(DECEASED_COLUMNS)
    .order('created_at', { ascending: false });

  if (options?.privacy && options.privacy !== 'all') {
    query = query.eq('privacy', options.privacy);
  }
  if (options?.search?.trim()) {
    query = query.ilike('full_name', `%${options.search.trim()}%`);
  }

  const { data, error } = await query;
  if (error) return { data: [], error: error.message };

  const records = (data as unknown as DeceasedRecord[]) ?? [];
  const enriched = await Promise.all(
    records.map(async (r) => ({
      ...r,
      profile_photo_signed_url: await createSignedMediaUrl(r.profile_photo),
    }))
  );
  return { data: enriched, error: null };
}

export async function getDeceasedById(id: string): Promise<{
  data: DeceasedRecord | null;
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('deceased')
    .select(DECEASED_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (error || !data) return { data: null, error: error?.message ?? null };
  const record = data as unknown as DeceasedRecord;
  return {
    data: {
      ...record,
      profile_photo_signed_url: await createSignedMediaUrl(record.profile_photo),
    },
    error: null,
  };
}

export async function getDashboardStats(): Promise<{
  totalDeceased: number;
  totalQrCodes: number;
  publicCount: number;
  restrictedCount: number;
  recent: DeceasedRecord[];
  error: string | null;
}> {
  const { data, error } = await listDeceasedRecords();
  if (error) {
    return {
      totalDeceased: 0,
      totalQrCodes: 0,
      publicCount: 0,
      restrictedCount: 0,
      recent: [],
      error,
    };
  }
  const publicCount = data.filter((r) => r.privacy === 'public').length;
  const totalQrCodes = data.filter((r) => Boolean(r.qr_token)).length;
  return {
    totalDeceased: data.length,
    totalQrCodes,
    publicCount,
    restrictedCount: data.length - publicCount,
    recent: data.slice(0, 5),
    error: null,
  };
}

/**
 * Sets privacy and (when pin_protected) hashes the PIN server-side via the set-memorial-pin Edge Function.
 * Never sends or stores plain-text PINs in the database.
 */
export async function updateMemorialPrivacyWithPin(
  deceasedId: string,
  privacy: MemorialPrivacy,
  pin?: string
): Promise<{ error: string | null }> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/set-memorial-pin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        deceased_id: deceasedId,
        privacy,
        pin: privacy === 'pin_protected' ? pin?.trim() : null,
      }),
    });

    if (response.status === 404) {
      return {
        error:
          'PIN Edge Function (set-memorial-pin) is not deployed yet. See README setup instructions.',
      };
    }

    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { error: json.error ?? 'Failed to update memorial privacy.' };
    }
    return { error: null };
  } catch {
    return { error: 'Network error while updating memorial privacy.' };
  }
}

export async function createDeceasedRecord(
  input: SaveDeceasedInput,
  createdBy: string
): Promise<{ record: DeceasedRecord | null; error: string | null; pinWarning?: string }> {
  const initialPrivacy: MemorialPrivacy =
    input.privacy === 'pin_protected' ? 'family_only' : input.privacy;

  const qrToken = generateSecureQrToken();
  const { data, error } = await supabase
    .from('deceased')
    .insert({
      cemetery_id: 1,
      full_name: input.full_name.trim(),
      birth_date: input.birth_date || null,
      death_date: input.death_date || null,
      biography: input.biography?.trim() || null,
      family_information: input.family_information?.trim() || null,
      plot_location: input.plot_location?.trim() || null,
      profile_photo: input.profile_photo ?? null,
      privacy: initialPrivacy,
      qr_token: qrToken,
      created_by: createdBy,
    })
    .select(DECEASED_COLUMNS)
    .single();

  if (error || !data) {
    return { record: null, error: error?.message ?? 'Could not create memorial record.' };
  }

  const record = data as unknown as DeceasedRecord;

  if (input.privacy === 'pin_protected') {
    const pinResult = await updateMemorialPrivacyWithPin(record.id, 'pin_protected', input.pin);
    if (pinResult.error) {
      return {
        record,
        error: null,
        pinWarning: `Record saved securely as Family Only. PIN could not be set yet: ${pinResult.error}`,
      };
    }
    record.privacy = 'pin_protected';
  }

  return { record, error: null };
}

export async function updateDeceasedRecord(
  id: string,
  input: SaveDeceasedInput,
  previousPrivacy: MemorialPrivacy
): Promise<{ record: DeceasedRecord | null; error: string | null; pinWarning?: string }> {
  const updatePayload: Record<string, unknown> = {
    full_name: input.full_name.trim(),
    birth_date: input.birth_date || null,
    death_date: input.death_date || null,
    biography: input.biography?.trim() || null,
    family_information: input.family_information?.trim() || null,
    plot_location: input.plot_location?.trim() || null,
  };
  if (input.profile_photo !== undefined) {
    updatePayload.profile_photo = input.profile_photo;
  }
  // Safe direct privacy switch when moving away from PIN or between public/family_only
  if (input.privacy !== 'pin_protected' && previousPrivacy !== 'pin_protected') {
    updatePayload.privacy = input.privacy;
  }

  const { data, error } = await supabase
    .from('deceased')
    .update(updatePayload)
    .eq('id', id)
    .select(DECEASED_COLUMNS)
    .single();

  if (error || !data) {
    return { record: null, error: error?.message ?? 'Could not update memorial record.' };
  }

  const record = data as unknown as DeceasedRecord;

  const needsPinEdgeCall =
    (input.privacy === 'pin_protected' && (previousPrivacy !== 'pin_protected' || Boolean(input.pin?.trim()))) ||
    (previousPrivacy === 'pin_protected' && input.privacy !== 'pin_protected');

  if (needsPinEdgeCall) {
    const pinResult = await updateMemorialPrivacyWithPin(id, input.privacy, input.pin);
    if (pinResult.error) {
      return { record, error: null, pinWarning: pinResult.error };
    }
    record.privacy = input.privacy;
  }

  return { record, error: null };
}

export async function deleteDeceasedRecord(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('deceased').delete().eq('id', id);
  return { error: error?.message ?? null };
}

/**
 * Checks memorial existence and privacy level via Edge Function without exposing private details.
 * Falls back to RLS-filtered public/authorized query if the Edge Function isn't deployed yet.
 */
export async function checkMemorialStatus(qrToken: string): Promise<MemorialStatusResponse & { error?: string }> {
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/memorial-access`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({ action: 'status', qr_token: qrToken }),
    });

    if (response.status === 404) {
      const json = await response.json().catch(() => null);
      if (json && json.exists === false) {
        return { exists: false };
      }
      // Edge function itself not deployed; fallback to RLS-protected direct check
    } else if (response.ok) {
      return (await response.json()) as MemorialStatusResponse;
    }
  } catch {
    // Network or undeployed Edge Function; fall through to RLS check
  }

  const { data } = await supabase
    .from('deceased')
    .select('id, privacy')
    .eq('qr_token', qrToken)
    .maybeSingle();

  if (data) {
    return { exists: true, privacy: data.privacy as MemorialPrivacy };
  }
  return { exists: false };
}

export async function loadAuthorizedMemorialByToken(qrToken: string): Promise<{
  bundle: FullMemorialBundle | null;
  error: string | null;
}> {
  const { data: deceased, error: dErr } = await supabase
    .from('deceased')
    .select(DECEASED_COLUMNS)
    .eq('qr_token', qrToken)
    .maybeSingle();

  if (dErr) return { bundle: null, error: dErr.message };
  if (!deceased) return { bundle: null, error: null };

  const record = deceased as unknown as DeceasedRecord;

  const [cemeteryRes, mediaRes, eventsRes, tributesRes, candlesRes] = await Promise.all([
    getCemetery(),
    supabase
      .from('memorial_media')
      .select(
        'id, deceased_id, media_type, file_url, caption, description, memory_date, status, reviewed_by, reviewed_at, uploaded_by, mime_type, file_size, created_at'
      )
      .eq('deceased_id', record.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('life_events')
      .select('id, deceased_id, title, description, event_date, created_at')
      .eq('deceased_id', record.id)
      .order('event_date', { ascending: true, nullsFirst: false }),
    supabase
      .from('tributes')
      .select('id, deceased_id, author_name, message, user_id, created_at')
      .eq('deceased_id', record.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('virtual_candles')
      .select('id, deceased_id, visitor_name, user_id, created_at')
      .eq('deceased_id', record.id)
      .order('created_at', { ascending: false }),
  ]);

  const [profilePhotoSignedUrl, signedMedia] = await Promise.all([
    createSignedMediaUrl(record.profile_photo),
    attachSignedUrls((mediaRes.data as MemorialMediaItem[]) ?? []),
  ]);

  const candles = (candlesRes.data as VirtualCandle[]) ?? [];

  return {
    bundle: {
      memorial: { ...record, profile_photo_signed_url: profilePhotoSignedUrl },
      cemetery: cemeteryRes.data,
      media: signedMedia,
      life_events: (eventsRes.data as LifeEvent[]) ?? [],
      tributes: (tributesRes.data as Tribute[]) ?? [],
      candles,
      candle_count: candles.length,
    },
    error: null,
  };
}

export async function verifyMemorialPin(
  qrToken: string,
  pin: string
): Promise<{ bundle: FullMemorialBundle | null; error: string | null; rateLimited?: boolean }> {
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/memorial-access`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({ action: 'verify_pin', qr_token: qrToken, pin: pin.trim() }),
    });
    const json = await response.json().catch(() => ({}));
    if (response.status === 404 && !json.error) {
      return {
        bundle: null,
        error: 'PIN verification service (memorial-access) is not deployed yet.',
      };
    }
    if (!response.ok) {
      return {
        bundle: null,
        error: json.error ?? 'Incorrect PIN.',
        rateLimited: Boolean(json.rate_limited),
      };
    }
    return {
      bundle: {
        memorial: json.memorial as DeceasedRecord,
        cemetery: (json.cemetery as Cemetery) ?? null,
        media: (json.media as MemorialMediaItem[]) ?? [],
        life_events: (json.life_events as LifeEvent[]) ?? [],
        tributes: (json.tributes as Tribute[]) ?? [],
        candles: (json.candles as VirtualCandle[]) ?? [],
        candle_count: Number(json.candle_count ?? 0),
        pin_access_token: json.access_token as string,
      },
      error: null,
    };
  } catch {
    return { bundle: null, error: 'Network error while verifying PIN.' };
  }
}

export async function refreshPinMemorial(
  qrToken: string,
  pinAccessToken: string
): Promise<{ bundle: FullMemorialBundle | null; error: string | null }> {
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/memorial-access`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({
        action: 'refresh_memorial',
        qr_token: qrToken,
        access_token: pinAccessToken,
      }),
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) return { bundle: null, error: json.error ?? 'Session expired.' };
    return {
      bundle: {
        memorial: json.memorial as DeceasedRecord,
        cemetery: (json.cemetery as Cemetery) ?? null,
        media: (json.media as MemorialMediaItem[]) ?? [],
        life_events: (json.life_events as LifeEvent[]) ?? [],
        tributes: (json.tributes as Tribute[]) ?? [],
        candles: (json.candles as VirtualCandle[]) ?? [],
        candle_count: Number(json.candle_count ?? 0),
        pin_access_token: pinAccessToken,
      },
      error: null,
    };
  } catch {
    return { bundle: null, error: 'Network error refreshing memorial.' };
  }
}

// Life Events CRUD
export async function addLifeEvent(params: {
  deceased_id: string;
  title: string;
  description: string;
  event_date: string | null;
}): Promise<{ event: LifeEvent | null; error: string | null }> {
  const { data, error } = await supabase
    .from('life_events')
    .insert({
      deceased_id: params.deceased_id,
      title: params.title.trim(),
      description: params.description.trim() || null,
      event_date: params.event_date || null,
    })
    .select('id, deceased_id, title, description, event_date, created_at')
    .single();
  return { event: (data as LifeEvent) ?? null, error: error?.message ?? null };
}

export async function updateLifeEvent(
  eventId: string,
  params: {
    title: string;
    description: string;
    event_date: string | null;
  }
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('life_events')
    .update({
      title: params.title.trim(),
      description: params.description.trim() || null,
      event_date: params.event_date || null,
    })
    .eq('id', eventId);
  return { error: error?.message ?? null };
}

export async function updateMemorialStory(
  deceasedId: string,
  biography: string,
  familyInformation: string
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc('update_memorial_story', {
    target_deceased_id: deceasedId,
    new_biography: biography,
    new_family_info: familyInformation,
  });
  return { error: error?.message ?? null };
}

export async function deleteLifeEvent(eventId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('life_events').delete().eq('id', eventId);
  return { error: error?.message ?? null };
}

// Family Access RPCs
export async function listFamilyAccess(deceasedId: string): Promise<{
  data: FamilyAccessMember[];
  error: string | null;
}> {
  const { data, error } = await supabase.rpc('list_family_access', {
    target_deceased_id: deceasedId,
  });
  return { data: (data as FamilyAccessMember[]) ?? [], error: error?.message ?? null };
}

export async function grantFamilyAccessByEmail(
  deceasedId: string,
  email: string,
  relationship: string
): Promise<{ member: FamilyAccessMember | null; error: string | null }> {
  const { data, error } = await supabase.rpc('grant_family_access_by_email', {
    target_deceased_id: deceasedId,
    member_email: email.trim().toLowerCase(),
    member_relationship: relationship.trim() || null,
  });
  return { member: (data as FamilyAccessMember) ?? null, error: error?.message ?? null };
}

export async function revokeFamilyAccess(accessId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('family_access').delete().eq('id', accessId);
  return { error: error?.message ?? null };
}
