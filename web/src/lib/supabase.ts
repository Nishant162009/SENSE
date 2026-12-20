import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const clean = (v: unknown) => String(v ?? '').trim().replace(/^["']|["']$/g, '');
const url = clean(import.meta.env.VITE_SUPABASE_URL).replace(/\/+$/, '');
const anon = clean(import.meta.env.VITE_SUPABASE_ANON_KEY);

function roleOf(key: string): string {
  try {
    return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role ?? '';
  } catch {
    return '';
  }
}

/** Why login cannot work, in plain words. Empty when Supabase is simply not set up or is fine. */
export let configProblem = '';
let client: SupabaseClient | null = null;

if (url || anon) {
  if (!/^https?:\/\/[^\s/]+/.test(url)) configProblem = 'VITE_SUPABASE_URL should look like https://yourproject.supabase.co';
  else if (anon.length < 20) configProblem = 'VITE_SUPABASE_ANON_KEY is missing or too short. Copy the "anon public" key.';
  else if (roleOf(anon) === 'service_role') configProblem = 'That is the secret service_role key. Never use it here. Copy the "anon public" key instead.';
  else {
    try {
      client = createClient(url, anon);
    } catch {
      configProblem = 'Supabase rejected these settings. Check the URL and key in web/.env.';
    }
  }
}

/** Null when Supabase is not configured or the settings are wrong. The app then works as a guest. */
export const supabase: SupabaseClient | null = client;
export const supabaseHost = client ? new URL(url).host : '';

export async function getAccessToken(): Promise<string | undefined> {
  try {
    return supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  } catch {
    return undefined;
  }
}
