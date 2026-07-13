import { getSupabaseClient } from '../../../shared/config/supabase.js';

export async function listPayments(eventId) {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.from('simulated_payments').select('*').eq('event_id', eventId).order('created_at');
  if (error) throw error;
  return data;
}

export async function addPayment(eventId, input) {
  const payload = { ...input, event_id: eventId, status: 'paid', paid_at: new Date().toISOString() };
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase.from('simulated_payments').insert(payload).select().single();
  if (error) throw error;
  return data;
}
