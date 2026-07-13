export function toCents(value) {
  if (typeof value === 'number') return Math.round(value * 100);

  const raw = String(value ?? '0').trim();
  const normalized = raw.includes(',')
    ? raw.replace(/\./g, '').replace(',', '.')
    : raw;
  return Math.round(Number(normalized || 0) * 100);
}

export function fromCents(cents) {
  return Math.round(cents) / 100;
}

export function formatMoney(value) {
  const amount = typeof value === 'number' ? value : Number(value || 0);
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(amount);
}

export function splitCents(totalCents, count) {
  if (count <= 0) return [];
  const base = Math.floor(totalCents / count);
  const remainder = totalCents % count;
  return Array.from({ length: count }, (_, index) => base + (index < remainder ? 1 : 0));
}
