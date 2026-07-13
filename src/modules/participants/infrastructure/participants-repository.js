import { getSupabaseClient } from '../../../shared/config/supabase.js';

export async function listParticipants(eventId) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.from('event_participants').select('*').eq('event_id', eventId).order('created_at');
  if (error) throw error;
  return data;
}

export async function addParticipant(eventId, input) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.from('event_participants').insert({ ...input, event_id: eventId }).select().single();
  if (error) throw error;
  return data;
}

export async function updateParticipantStatus(participantId, status) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase
    .from('event_participants')
    .update({ status })
    .eq('id', participantId)
    .select()
    .single();
  if (error) throw error;
  return data;
}
