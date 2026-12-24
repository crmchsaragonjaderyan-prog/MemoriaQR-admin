import * as Crypto from 'expo-crypto';
import { supabase } from '../../lib/supabase';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Generates a cryptographically secure random UUID token for a memorial QR code.
 * Never encodes private personal data in the QR payload.
 */
export function generateSecureQrToken(): string {
  return Crypto.randomUUID().toLowerCase();
}

/**
 * Builds the QR payload URI referencing ONLY the opaque memorial token.
 * Example: memoriaqr://memorial/<uuid-token>
 */
export function buildMemorialQrUri(token: string): string {
  return `memoriaqr://memorial/${token.trim().toLowerCase()}`;
}

export function isValidQrToken(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

/**
 * Extracts a memorial UUID token from either:
 * - memoriaqr://memorial/<uuid>
 * - https://.../memorial/<uuid>
 * - raw <uuid>
 */
export function extractTokenFromQr(rawValue: string): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  if (UUID_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }

  const match = trimmed.match(
    /memorial\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
  );
  if (match?.[1]) {
    return match[1].toLowerCase();
  }

  // Also check ?token=<uuid>
  const queryMatch = trimmed.match(
    /[?&]token=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
  );
  if (queryMatch?.[1]) {
    return queryMatch[1].toLowerCase();
  }

  return null;
}

/**
 * Regenerates a unique QR token for a deceased record and persists it in Supabase.
 * Verifies uniqueness via the database UNIQUE constraint and retries if needed.
 */
export async function regenerateQrToken(deceasedId: string): Promise<{
  token: string | null;
  error: string | null;
}> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const candidate = generateSecureQrToken();
    const { data, error } = await supabase
      .from('deceased')
      .update({ qr_token: candidate })
      .eq('id', deceasedId)
      .select('qr_token')
      .single();

    if (!error && data?.qr_token) {
      return { token: data.qr_token, error: null };
    }

    // Retry only on unique constraint violation
    if (error?.code !== '23505') {
      return { token: null, error: error?.message ?? 'Failed to regenerate QR token.' };
    }
  }
  return { token: null, error: 'Could not generate a unique QR token. Please try again.' };
}
