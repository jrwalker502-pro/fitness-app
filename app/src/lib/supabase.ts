import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Cloud sync is OPTIONAL: with no env config the app runs local-only,
// exactly as it did in Phases 0–3.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey) : null;

export const cloudConfigured = supabase !== null;
