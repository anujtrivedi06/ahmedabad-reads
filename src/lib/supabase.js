import { createClient } from '@supabase/supabase-js';

// Both of these are PUBLIC_ on purpose. The anon key is designed to ship to
// the browser — it grants nothing by itself. Row Level Security in
// supabase/schema.sql is what actually protects the data, which is why those
// policies matter far more than hiding this key would.
//
// The service_role key is the opposite: it bypasses RLS entirely. It must
// never appear in this file, in any PUBLIC_ variable, or anywhere in the repo.
const url = import.meta.env.PUBLIC_SUPABASE_URL;
const anonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;

/** False until the two env vars are set, so pages can show a setup notice
 *  instead of throwing. Mirrors how the RSVP form handles its placeholder. */
export const isSupabaseConfigured = Boolean(
  url && anonKey && !url.includes('REPLACE') && !anonKey.includes('REPLACE'),
);

let client = null;

/** Lazily created browser client. Returns null when not configured. */
export function getSupabase() {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true, // needed for the magic-link callback
      },
    });
  }
  return client;
}

/** Current signed-in user, or null. */
export async function getUser() {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user ?? null;
}

/** The signed-in member's profile row, created by a trigger at signup. */
export async function getProfile(userId) {
  const supabase = getSupabase();
  if (!supabase || !userId) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, bio, instagram, is_admin, created_at')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    console.error('Could not load profile:', error.message);
    return null;
  }
  return data;
}
