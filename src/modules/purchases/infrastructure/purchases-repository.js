import { getSupabaseClient } from '../../../shared/config/supabase.js';

export async function listPurchases(eventId) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.from('purchases').select('*').eq('event_id', eventId).order('created_at');
  if (error) throw error;
  return data;
}

export async function listPurchaseConsumers(eventId) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase
    .from('purchase_consumers')
    .select('*')
    .eq('event_id', eventId)
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function addPurchase(eventId, input, participantIds, sourceGroupId = null) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.rpc('create_purchase_with_consumers', {
    target_event_id: eventId,
    target_participant_id: input.participant_id,
    purchase_name: input.name,
    purchase_quantity: Number(input.quantity),
    purchase_unit_value: Number(input.unit_value),
    purchase_original_unit_value: input.original_unit_value ? Number(input.original_unit_value) : null,
    participant_ids: participantIds,
    target_source_group_id: sourceGroupId
  });
  if (error) throw error;
  return data;
}
