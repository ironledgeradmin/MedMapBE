import { createClient, SupabaseClient } from "@supabase/supabase-js";

let supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
let supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfiguredAtBuild = Boolean(supabaseUrl && supabaseAnonKey);

let supabaseInstance: SupabaseClient | null = null;
let initializationPromise: Promise<void> | null = null;

// Initialize Supabase with fallback to server config
const ensureSupabaseInitialized = async () => {
  if (supabaseInstance) {
    return;
  }

  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    try {
      // Use build-time env vars if available
      if (supabaseUrl && supabaseAnonKey) {
        console.log('Using Supabase config from build-time environment');
        supabaseInstance = createClient(supabaseUrl, supabaseAnonKey);
        return;
      }

      // Otherwise fetch from server
      console.log('Fetching Supabase config from server...');
      const response = await fetch('/api/config');
      const config = await response.json();

      if (!config.supabaseUrl || !config.supabaseAnonKey) {
        throw new Error('Server did not provide Supabase configuration');
      }

      supabaseUrl = config.supabaseUrl;
      supabaseAnonKey = config.supabaseAnonKey;
      console.log('Supabase config fetched from server');
      supabaseInstance = createClient(supabaseUrl, supabaseAnonKey);
    } catch (err) {
      console.error('Failed to initialize Supabase:', err);
      // Create a dummy instance to prevent crashes
      supabaseInstance = createClient(
        'https://placeholder.supabase.co',
        'placeholder-key'
      );
    }
  })();

  return initializationPromise;
};

// Export a getter that ensures initialization
export const getSupabase = async (): Promise<SupabaseClient> => {
  await ensureSupabaseInitialized();
  return supabaseInstance!;
};

// For backward compatibility, create a proxy that initializes on first use
export const supabase = new Proxy({} as SupabaseClient, {
  get: (target, prop) => {
    if (!supabaseInstance) {
      throw new Error(
        'Supabase not initialized. Call ensureSupabaseInitialized() first. ' +
        'This should not happen in normal usage.'
      );
    }
    return (supabaseInstance as any)[prop];
  },
});
