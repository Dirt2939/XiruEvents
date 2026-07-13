import { getSupabaseClient } from '../../../shared/config/supabase.js';

export async function listConsumptionGroups(eventId) {
  const supabase = await getSupabaseClient();

  const { data: groups, error } = await supabase
    .from('consumption_groups')
    .select('*')
    .eq('event_id', eventId)
    .order('created_at');

  if (error) throw error;
  return groups;
}

export async function listConsumptionGroupMembers(eventId) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase
    .from('consumption_group_members')
    .select('*')
    .eq('event_id', eventId);

  if (error) throw error;
  return data;
}

export async function createConsumptionGroup(eventId, input) {
  const payload = {
    event_id: eventId,
    name: input.name,
    description: input.description || '',
    kind: input.kind || 'custom'
  };

  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.from('consumption_groups').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function saveConsumptionGroupMembers(groupId, participantIds) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.rpc('replace_consumption_group_members', {
    target_group_id: groupId,
    participant_ids: participantIds
  });
  if (error) throw error;
  return data || [];
}
