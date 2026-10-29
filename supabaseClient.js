import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://qjotgphluobvtehdimal.supabase.co";
const supabaseKey = "sb_publishable_adgzLLJu3i8UTmWoIFro8A_a5Bh7p1v";

export const supabase = createClient(supabaseUrl, supabaseKey);
