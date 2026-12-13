import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** null until the two Supabase settings are added in Vercel. */
export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;

/** "test" everywhere except the live site. */
export const APP_ENV: "live" | "test" =
  process.env.NEXT_PUBLIC_APP_ENV === "live" || process.env.NEXT_PUBLIC_VERCEL_ENV === "production" ? "live" : "test";
