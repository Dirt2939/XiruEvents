import { getSupabaseClient } from '../../../shared/config/supabase.js';

export async function listItemsToBring(eventId) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase
    .from('items_to_bring')
    .select('*')
    .eq('event_id', eventId)
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function addItemToBring(eventId, input) {
  const payload = {
    event_id: eventId,
    participant_id: input.participant_id || null,
    name: input.name,
    quantity: Number(input.quantity || 1),
    contribution_value: Number(input.contribution_value || 0),
    status: input.status || 'pending'
  };
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.from('items_to_bring').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function updateItemToBringStatus(itemId, status) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase
    .from('items_to_bring')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', itemId)
    .select()
    .single();
  if (error) throw error;
  return data;
}
