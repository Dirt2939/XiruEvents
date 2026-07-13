import { getSupabaseClient } from '../../../shared/config/supabase.js';

export async function getCurrentUser() {
  const supabase = await getSupabaseClient();

  const { data } = await supabase.auth.getUser();
  return data.user;
}

export async function signIn(email, password) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signUp(name, email, password) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name } }
  });
  if (error) throw error;
  return data.user;
}

export async function signOut() {
  const supabase = await getSupabaseClient();
  await supabase.auth.signOut();
}
