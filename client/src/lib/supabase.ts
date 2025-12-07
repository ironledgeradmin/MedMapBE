import { createClient } from "@supabase/supabase-js";

let supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
let supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export let isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Supabase environment variables not set at build time. ' +
    'Attempting to fetch from server...'
  );
}

// Initialize with build-time env vars or fetch from server
let supabaseInstance = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key'
);

// Try to fetch from server if not configured
const initializeSupabase = async () => {
  if (supabaseUrl && supabaseAnonKey) {
    return; // Already configured
  }

  try {
    const response = await fetch('/api/config');
    const config = await response.json();

    if (config.supabaseUrl && config.supabaseAnonKey) {
      console.log('Supabase config fetched from server');
      supabaseUrl = config.supabaseUrl;
      supabaseAnonKey = config.supabaseAnonKey;
      isSupabaseConfigured = true;

      supabaseInstance = createClient(supabaseUrl, supabaseAnonKey);
    }
  } catch (err) {
    console.error('Failed to fetch Supabase config:', err);
  }
};

// Start initialization immediately
initializeSupabase();

export const supabase = supabaseInstance;
