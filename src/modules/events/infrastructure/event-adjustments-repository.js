import { getSupabaseClient } from '../../../shared/config/supabase.js';

export const emptyAdjustments = {
  interest_percent: 0,
  waste_percent: 0
};

function normalizeAdjustments(input = {}) {
  return {
    interest_percent: Number(input.interest_percent || 0),
    waste_percent: Number(input.waste_percent || 0)
  };
}

export async function getEventAdjustments(eventId) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.from('event_financial_adjustments').select('*').eq('event_id', eventId).maybeSingle();
  if (error) throw error;
  return normalizeAdjustments(data || emptyAdjustments);
}

export async function saveEventAdjustments(eventId, input) {
  const payload = {
    event_id: eventId,
    ...normalizeAdjustments(input),
    updated_at: new Date().toISOString()
  };

  const supabase = await getSupabaseClient();

  const { data, error } = await supabase
    .from('event_financial_adjustments')
    .upsert(payload, { onConflict: 'event_id' })
    .select()
    .single();

  if (error) throw error;
  return normalizeAdjustments(data);
}
