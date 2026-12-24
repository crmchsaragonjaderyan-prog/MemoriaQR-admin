import { supabase } from './supabase';
import type { Profile } from '@/types/database';

export interface AuthResult {
  error: string | null;
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  return { error: error?.message ?? null };
}

export async function registerFamilyAccount(
  fullName: string,
  email: string,
  password: string
): Promise<{ error: string | null; needsEmailConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      // Server trigger handle_new_user() always assigns role = 'family'
      data: { full_name: fullName.trim() },
    },
  });

  if (error) {
    return { error: error.message, needsEmailConfirmation: false };
  }

  return {
    error: null,
    needsEmailConfirmation: !data.session,
  };
}

export async function sendPasswordReset(email: string): Promise<AuthResult> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: 'memoriaqr://login',
  });
  return { error: error?.message ?? null };
}

export async function signOutUser(): Promise<AuthResult> {
  const { error } = await supabase.auth.signOut();
  return { error: error?.message ?? null };
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, role, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }
  return data as Profile;
}

export async function updateProfileName(userId: string, fullName: string): Promise<AuthResult> {
  const trimmed = fullName.trim();
  if (!trimmed) {
    return { error: 'Full name cannot be empty.' };
  }
  const { error } = await supabase
    .from('profiles')
    .update({ full_name: trimmed })
    .eq('id', userId);

  return { error: error?.message ?? null };
}
