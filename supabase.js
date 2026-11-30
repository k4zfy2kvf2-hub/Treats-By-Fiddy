import { createClient } from "@supabase/supabase-js";

// These are public browser credentials. Never put a Supabase secret/service-role key here.
export const supabase = createClient(
  "https://iehztezywgdzgusfstis.supabase.co",
  "sb_publishable_3ximJ-MWTHO8Xlj5kpW-rA_33HtVDRN"
);