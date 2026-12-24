import { supabase } from '../../lib/supabase';
import { createSignedMediaUrl } from './mediaService';
import type {
  ContributionStatus,
  DeceasedRecord,
  MemorialMediaItem,
  Profile,
  Tribute,
} from '@/types/database';

export interface ExtendedDashboardStats {
  totalDeceased: number;
  totalGraves: number;
  totalQrCodes: number;
  totalMemorialPages: number;
  totalFamilyAccounts: number;
  totalContributions: number;
  publicCount: number;
  restrictedCount: number;
}

export interface UpcomingAnniversary {
  id: string;
  fullName: string;
  type: 'Birthday' | 'Passing Anniversary';
  dateLabel: string;
  daysUntil: number;
}

export interface EnrichedMediaContribution extends MemorialMediaItem {
  deceased_name?: string;
}

export interface EnrichedTribute extends Tribute {
  deceased_name?: string;
}

function getDaysUntilNextOccurrence(isoDate: string | null): { days: number; label: string } | null {
  if (!isoDate) return null;
  const parts = isoDate.split('-');
  if (parts.length !== 3) return null;
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!month || !day) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), month - 1, day);
  if (next < today) {
    next = new Date(now.getFullYear() + 1, month - 1, day);
  }
  const diffDays = Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const label = next.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return { days: diffDays, label };
}

export function computeUpcomingAnniversaries(
  records: DeceasedRecord[],
  withinDays = 30
): UpcomingAnniversary[] {
  const items: UpcomingAnniversary[] = [];
  for (const r of records) {
    const bday = getDaysUntilNextOccurrence(r.birth_date);
    if (bday && bday.days <= withinDays) {
      items.push({
        id: `${r.id}-bday`,
        fullName: r.full_name,
        type: 'Birthday',
        dateLabel: bday.label,
        daysUntil: bday.days,
      });
    }
    const death = getDaysUntilNextOccurrence(r.death_date);
    if (death && death.days <= withinDays) {
      items.push({
        id: `${r.id}-death`,
        fullName: r.full_name,
        type: 'Passing Anniversary',
        dateLabel: death.label,
        daysUntil: death.days,
      });
    }
  }
  return items.sort((a, b) => a.daysUntil - b.daysUntil).slice(0, 8);
}

export async function getExtendedDashboardStats(
  records: DeceasedRecord[]
): Promise<ExtendedDashboardStats> {
  const distinctGraves = new Set(
    records.map((r) => r.plot_location?.trim().toLowerCase()).filter(Boolean)
  );

  const [familyRes, mediaRes, tributeRes] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'family'),
    supabase.from('memorial_media').select('id', { count: 'exact', head: true }),
    supabase.from('tributes').select('id', { count: 'exact', head: true }),
  ]);

  const totalFamilyAccounts = familyRes.count ?? 0;
  const totalContributions = (mediaRes.count ?? 0) + (tributeRes.count ?? 0);

  return {
    totalDeceased: records.length,
    totalGraves: distinctGraves.size,
    totalQrCodes: records.filter((r) => Boolean(r.qr_token)).length,
    totalMemorialPages: records.length,
    totalFamilyAccounts,
    totalContributions,
    publicCount: records.filter((r) => r.privacy === 'public').length,
    restrictedCount: records.filter((r) => r.privacy !== 'public').length,
  };
}

export async function listAllContributions(): Promise<{
  media: EnrichedMediaContribution[];
  tributes: EnrichedTribute[];
  error: string | null;
}> {
  const [mediaRes, tributeRes, deceasedRes] = await Promise.all([
    supabase
      .from('memorial_media')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('tributes')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase.from('deceased').select('id, full_name'),
  ]);

  if (mediaRes.error) {
    return { media: [], tributes: [], error: mediaRes.error.message };
  }
  if (tributeRes.error) {
    return { media: [], tributes: [], error: tributeRes.error.message };
  }

  const nameMap = new Map<string, string>();
  for (const d of (deceasedRes.data ?? []) as { id: string; full_name: string }[]) {
    nameMap.set(d.id, d.full_name);
  }

  const rawMedia = (mediaRes.data ?? []) as MemorialMediaItem[];
  const media = await Promise.all(
    rawMedia.map(async (m) => ({
      ...m,
      deceased_name: nameMap.get(m.deceased_id) ?? 'Unknown Memorial',
      signed_url: m.file_url ? await createSignedMediaUrl(m.file_url) : null,
    }))
  );

  const tributes = ((tributeRes.data ?? []) as Tribute[]).map((t) => ({
    ...t,
    deceased_name: nameMap.get(t.deceased_id) ?? 'Unknown Memorial',
  }));

  return { media, tributes, error: null };
}

export async function updateMediaStatus(
  id: string,
  status: ContributionStatus,
  reviewerId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('memorial_media')
    .update({
      status,
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', id);
  return { error: error?.message ?? null };
}

export async function deleteTributeById(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('tributes').delete().eq('id', id);
  return { error: error?.message ?? null };
}

export async function listFamilyAccounts(): Promise<{
  data: Profile[];
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, role, created_at, updated_at')
    .eq('role', 'family')
    .order('created_at', { ascending: false });

  if (error) return { data: [], error: error.message };
  return { data: (data ?? []) as Profile[], error: null };
}

export async function checkDuplicateDeceasedOrGrave(input: {
  fullName: string;
  deathDate: string | null;
  plotLocation: string | null;
  excludeId?: string;
}): Promise<{ duplicateMessage: string | null }> {
  const cleanName = input.fullName.trim().toLowerCase();
  const cleanPlot = input.plotLocation?.trim().toLowerCase() ?? '';

  const { data } = await supabase
    .from('deceased')
    .select('id, full_name, death_date, plot_location');

  const rows = (data ?? []) as {
    id: string;
    full_name: string;
    death_date: string | null;
    plot_location: string | null;
  }[];

  for (const r of rows) {
    if (input.excludeId && r.id === input.excludeId) continue;
    if (
      cleanPlot &&
      r.plot_location &&
      r.plot_location.trim().toLowerCase() === cleanPlot
    ) {
      return {
        duplicateMessage: `Grave/lot "${input.plotLocation}" is already assigned to ${r.full_name}.`,
      };
    }
    if (
      r.full_name.trim().toLowerCase() === cleanName &&
      (r.death_date ?? null) === (input.deathDate ?? null)
    ) {
      return {
        duplicateMessage: `A record for "${input.fullName}" with the same date of passing already exists.`,
      };
    }
  }

  return { duplicateMessage: null };
}
