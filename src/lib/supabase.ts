import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl =
  (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ||
  "https://isrxthnmiiykufghezkw.supabase.co";

const supabaseAnonKey =
  (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined) ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlzcnh0aG5taWl5a3VmZ2hlemt3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMTg1MTgsImV4cCI6MjExMTY5NDUxOH0.eoJglcWVKFlhZtCnuH4S1FzPtxf9zgvtgcQuGx_uQm4";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey);
