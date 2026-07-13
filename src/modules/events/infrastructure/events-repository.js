import { getSupabaseClient } from '../../../shared/config/supabase.js';

export async function listEvents() {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.from('events').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function getEvent(eventId) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.from('events').select('*').eq('id', eventId).single();
  if (error) throw error;
  return data;
}

export async function createEvent(input) {
  const supabase = await getSupabaseClient();

  const { data: userData } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('events')
    .insert({ ...input, organizer_id: userData.user.id, status: 'open' })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function closeEvent(eventId) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.from('events').update({ status: 'closed' }).eq('id', eventId).select().single();
  if (error) throw error;
  return data;
}
