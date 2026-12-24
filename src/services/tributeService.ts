import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from '../../lib/supabase';
import type { Tribute, VirtualCandle } from '@/types/database';

export async function listTributes(deceasedId: string): Promise<{
  data: Tribute[];
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('tributes')
    .select('id, deceased_id, author_name, message, user_id, created_at')
    .eq('deceased_id', deceasedId)
    .order('created_at', { ascending: false });

  return { data: (data as Tribute[]) ?? [], error: error?.message ?? null };
}

export async function listRecentAccessibleTributes(limit = 50): Promise<{
  data: (Tribute & { deceased?: { id: string; full_name: string; qr_token: string } | null })[];
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('tributes')
    .select('id, deceased_id, author_name, message, user_id, created_at, deceased(id, full_name, qr_token)')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) return { data: [], error: error.message };

  const normalized = (data ?? []).map((row: Record<string, unknown>) => {
    const d = row.deceased;
    return {
      ...(row as unknown as Tribute),
      deceased: Array.isArray(d) ? d[0] ?? null : (d as Tribute['deceased_id'] extends string ? { id: string; full_name: string; qr_token: string } | null : null),
    };
  });

  return { data: normalized, error: null };
}

export async function addTribute(params: {
  deceasedId: string;
  authorName: string;
  message: string;
  userId?: string | null;
  qrToken?: string;
  pinAccessToken?: string;
}): Promise<{ tribute: Tribute | null; error: string | null }> {
  const authorName = params.authorName.trim();
  const message = params.message.trim();

  if (!authorName) {
    return { tribute: null, error: 'Please enter your name.' };
  }
  if (authorName.length > 120) {
    return { tribute: null, error: 'Name must be 120 characters or fewer.' };
  }
  if (!message) {
    return { tribute: null, error: 'Please enter a tribute message.' };
  }
  if (message.length > 2000) {
    return { tribute: null, error: 'Message must be 2,000 characters or fewer.' };
  }

  // PIN-protected visitor session posts through Edge Function
  if (params.pinAccessToken && params.qrToken) {
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/memorial-access`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          action: 'add_tribute',
          qr_token: params.qrToken,
          access_token: params.pinAccessToken,
          author_name: authorName,
          message,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        return { tribute: null, error: json.error ?? 'Could not post tribute.' };
      }
      return { tribute: json.tribute as Tribute, error: null };
    } catch {
      return { tribute: null, error: 'Network error while posting tribute.' };
    }
  }

  const { data, error } = await supabase
    .from('tributes')
    .insert({
      deceased_id: params.deceasedId,
      author_name: authorName,
      message,
      user_id: params.userId ?? null,
    })
    .select('id, deceased_id, author_name, message, user_id, created_at')
    .single();

  return { tribute: (data as Tribute) ?? null, error: error?.message ?? null };
}

export async function deleteTribute(tributeId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('tributes').delete().eq('id', tributeId);
  return { error: error?.message ?? null };
}

export async function listCandles(deceasedId: string): Promise<{
  data: VirtualCandle[];
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('virtual_candles')
    .select('id, deceased_id, visitor_name, user_id, created_at')
    .eq('deceased_id', deceasedId)
    .order('created_at', { ascending: false });

  return { data: (data as VirtualCandle[]) ?? [], error: error?.message ?? null };
}

export async function lightCandle(params: {
  deceasedId: string;
  visitorName?: string;
  userId?: string | null;
  qrToken?: string;
  pinAccessToken?: string;
}): Promise<{ candle: VirtualCandle | null; error: string | null }> {
  const visitorName = (params.visitorName ?? '').trim().slice(0, 120) || 'Anonymous Visitor';

  if (params.pinAccessToken && params.qrToken) {
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/memorial-access`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          action: 'light_candle',
          qr_token: params.qrToken,
          access_token: params.pinAccessToken,
          visitor_name: visitorName,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        return { candle: null, error: json.error ?? 'Could not light candle.' };
      }
      return { candle: json.candle as VirtualCandle, error: null };
    } catch {
      return { candle: null, error: 'Network error while lighting candle.' };
    }
  }

  const { data, error } = await supabase
    .from('virtual_candles')
    .insert({
      deceased_id: params.deceasedId,
      visitor_name: visitorName,
      user_id: params.userId ?? null,
    })
    .select('id, deceased_id, visitor_name, user_id, created_at')
    .single();

  return { candle: (data as VirtualCandle) ?? null, error: error?.message ?? null };
}
