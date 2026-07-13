import { env, hasSupabaseConfig } from './env.js';

let client = null;

export async function getSupabaseClient() {
  if (!hasSupabaseConfig()) {
    throw new Error('Supabase não configurado. Verifique SUPABASE_URL e SUPABASE_ANON_KEY no servidor.');
  }
  if (client) return client;

  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.110.2');
  client = createClient(env.supabaseUrl, env.supabaseAnonKey);
  return client;
}
