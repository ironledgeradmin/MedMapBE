import { createClient } from "@supabase/supabase-js";

let supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
let supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Create a flag to track if Supabase is properly configured from build-time env vars
export let isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Supabase environment variables not set at build time. ' +
    'Will attempt to fetch from server.'
  );
}

// Create the client with whatever we have (may be placeholders)
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key'
);

// Attempt to fetch config from server if not set at build time
if (!supabaseUrl || !supabaseAnonKey) {
  fetch('/api/config')
    .then(res => res.json())
    .then((config) => {
      if (config.supabaseUrl && config.supabaseAnonKey) {
        console.log('Fetched Supabase config from server');
        supabaseUrl = config.supabaseUrl;
        supabaseAnonKey = config.supabaseAnonKey;
        isSupabaseConfigured = true;

        // Recreate the client with the correct configuration
        const newClient = createClient(config.supabaseUrl, config.supabaseAnonKey);
        Object.assign(supabase, newClient);
      }
    })
    .catch(err => {
      console.error('Failed to fetch Supabase config from server:', err);
    });
}
