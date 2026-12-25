import { supabase } from '../../lib/supabase';
import { createSignedMediaUrl } from './mediaService';
import { generateSecureQrToken } from './qrService';
import { checkDuplicateDeceasedOrGrave } from './adminService';
import type {
  AdminNotification,
  DeceasedRegistrationRequest,
  MemorialAccessRequest,
  RegistrationRequestMedia,
  RegistrationRequestStatus,
} from '@/types/database';

export async function listRegistrationRequests(
  status?: RegistrationRequestStatus | 'all'
): Promise<{ data: DeceasedRegistrationRequest[]; error: string | null }> {
  let query = supabase
    .from('deceased_registration_requests')
    .select('*')
    .order('created_at', { ascending: false });

  if (status && status !== 'all') {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) return { data: [], error: error.message };

  const rows = (data ?? []) as DeceasedRegistrationRequest[];
  const userIds = Array.from(new Set(rows.map((r) => r.user_id)));

  const profileMap = new Map<string, { full_name: string; email: string | null }>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', userIds);
    for (const p of (profiles ?? []) as { id: string; full_name: string; email: string | null }[]) {
      profileMap.set(p.id, { full_name: p.full_name, email: p.email });
    }
  }

  const enriched = await Promise.all(
    rows.map(async (r) => {
      const prof = profileMap.get(r.user_id);
      return {
        ...r,
        submitter_name: prof?.full_name ?? 'Family Member',
        submitter_email: prof?.email ?? null,
        profile_photo_signed_url: r.profile_photo
          ? await createSignedMediaUrl(r.profile_photo)
          : null,
      };
    })
  );

  return { data: enriched, error: null };
}

export async function listRegistrationRequestMedia(
  requestId: string
): Promise<{ data: RegistrationRequestMedia[]; error: string | null }> {
  const { data, error } = await supabase
    .from('registration_request_media')
    .select('*')
    .eq('request_id', requestId)
    .order('created_at', { ascending: true });

  if (error) return { data: [], error: error.message };

  const rows = (data ?? []) as RegistrationRequestMedia[];
  const enriched = await Promise.all(
    rows.map(async (m) => ({
      ...m,
      signed_url: await createSignedMediaUrl(m.file_url),
    }))
  );

  return { data: enriched, error: null };
}

export async function updateRegistrationRequestStatus(input: {
  requestId: string;
  status: 'under_review' | 'needs_correction' | 'rejected';
  reviewerId: string;
  feedback?: string;
}): Promise<{ error: string | null }> {
  const payload: Record<string, unknown> = {
    status: input.status,
    reviewed_by: input.reviewerId,
    reviewed_at: new Date().toISOString(),
  };

  if (input.status === 'needs_correction') {
    payload.requested_corrections = input.feedback?.trim() || null;
    payload.admin_feedback = input.feedback?.trim() || null;
  } else if (input.status === 'rejected') {
    payload.admin_feedback = input.feedback?.trim() || null;
  }

  const { error } = await supabase
    .from('deceased_registration_requests')
    .update(payload)
    .eq('id', input.requestId);

  return { error: error?.message ?? null };
}

export async function approveRegistrationRequest(input: {
  request: DeceasedRegistrationRequest;
  media: RegistrationRequestMedia[];
  reviewerId: string;
}): Promise<{ deceasedId: string | null; error: string | null }> {
  const { request, media, reviewerId } = input;

  // Check for duplicate deceased or grave assignment
  const dup = await checkDuplicateDeceasedOrGrave({
    fullName: request.full_name,
    deathDate: request.death_date,
    plotLocation: request.plot_location,
  });
  if (dup.duplicateMessage) {
    return { deceasedId: null, error: dup.duplicateMessage };
  }

  const qrToken = generateSecureQrToken();

  const { data: created, error: createErr } = await supabase
    .from('deceased')
    .insert({
      cemetery_id: 1,
      full_name: request.full_name.trim(),
      birth_date: request.birth_date,
      death_date: request.death_date,
      plot_location: request.plot_location?.trim() || null,
      family_information: `Submitted by ${request.submitter_name || 'Family'} (${request.relationship}) · ${request.contact_info}`,
      biography: request.biography?.trim() || null,
      profile_photo: request.profile_photo,
      privacy: 'family_only',
      qr_token: qrToken,
      created_by: reviewerId,
    })
    .select('id')
    .single();

  if (createErr || !created) {
    return { deceasedId: null, error: createErr?.message ?? 'Could not create deceased record.' };
  }

  const deceasedId = (created as { id: string }).id;

  // Connect submitting family account to the new memorial
  await supabase.from('family_access').insert({
    deceased_id: deceasedId,
    user_id: request.user_id,
    relationship: request.relationship,
  });

  // Preserve approved photos and videos in memorial_media
  const galleryItems = media.filter((m) => m.media_type === 'photo' || m.media_type === 'video');
  if (galleryItems.length > 0) {
    await supabase.from('memorial_media').insert(
      galleryItems.map((m) => ({
        deceased_id: deceasedId,
        media_type: m.media_type,
        file_url: m.file_url,
        caption: m.caption,
        status: 'approved',
        uploaded_by: request.user_id,
        reviewed_by: reviewerId,
        reviewed_at: new Date().toISOString(),
        mime_type: m.mime_type,
        file_size: m.file_size,
      }))
    );
  }

  // Mark registration request as approved
  const { error: updateErr } = await supabase
    .from('deceased_registration_requests')
    .update({
      status: 'approved',
      approved_deceased_id: deceasedId,
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', request.id);

  if (updateErr) {
    return { deceasedId, error: updateErr.message };
  }

  return { deceasedId, error: null };
}

export async function listMemorialAccessRequests(): Promise<{
  data: MemorialAccessRequest[];
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('memorial_access_requests')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return { data: [], error: error.message };

  const rows = (data ?? []) as MemorialAccessRequest[];
  const userIds = Array.from(new Set(rows.map((r) => r.user_id)));
  const deceasedIds = Array.from(new Set(rows.map((r) => r.deceased_id)));

  const [profRes, decRes] = await Promise.all([
    userIds.length > 0
      ? supabase.from('profiles').select('id, full_name, email').in('id', userIds)
      : Promise.resolve({ data: [] }),
    deceasedIds.length > 0
      ? supabase.from('deceased').select('id, full_name').in('id', deceasedIds)
      : Promise.resolve({ data: [] }),
  ]);

  const profMap = new Map<string, { full_name: string; email: string | null }>();
  for (const p of (profRes.data ?? []) as { id: string; full_name: string; email: string | null }[]) {
    profMap.set(p.id, { full_name: p.full_name, email: p.email });
  }

  const decMap = new Map<string, string>();
  for (const d of (decRes.data ?? []) as { id: string; full_name: string }[]) {
    decMap.set(d.id, d.full_name);
  }

  const enriched = rows.map((r) => ({
    ...r,
    requester_name: profMap.get(r.user_id)?.full_name ?? 'Family Member',
    requester_email: profMap.get(r.user_id)?.email ?? null,
    deceased_name: decMap.get(r.deceased_id) ?? 'Unknown Memorial',
  }));

  return { data: enriched, error: null };
}

export async function reviewAccessRequest(input: {
  request: MemorialAccessRequest;
  decision: 'approved' | 'rejected';
  reviewerId: string;
  feedback?: string;
}): Promise<{ error: string | null }> {
  if (input.decision === 'approved') {
    const { error: accessErr } = await supabase.from('family_access').insert({
      deceased_id: input.request.deceased_id,
      user_id: input.request.user_id,
      relationship: input.request.relationship,
    });
    if (accessErr && !accessErr.message.toLowerCase().includes('duplicate')) {
      return { error: accessErr.message };
    }
  }

  const { error } = await supabase
    .from('memorial_access_requests')
    .update({
      status: input.decision,
      admin_feedback: input.feedback?.trim() || null,
      reviewed_by: input.reviewerId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', input.request.id);

  return { error: error?.message ?? null };
}

export async function listAdminNotifications(userId: string): Promise<{
  data: AdminNotification[];
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) return { data: [], error: error.message };
  return { data: (data ?? []) as AdminNotification[], error: null };
}

export async function markNotificationRead(id: string): Promise<void> {
  await supabase.from('notifications').update({ is_read: true }).eq('id', id);
}
