import { fromCents, splitCents, toCents } from '../../../shared/utils/money.js';

function adjustmentMultiplier(adjustments = {}) {
  const interest = Number(adjustments.interest_percent || 0);
  const waste = Number(adjustments.waste_percent || 0);
  return Math.max(0, 1 + (interest + waste) / 100);
}

export function calculateAdjustedTotal(baseValue, adjustments = {}) {
  return fromCents(Math.round(toCents(baseValue) * adjustmentMultiplier(adjustments)));
}

export function calculateFinancialResult({ totalDue = 0, totalPaid = 0, totalPurchased = 0, adjustments = {} }) {
  const adjustedExpenses = fromCents(toCents(totalPurchased || totalDue));
  const adjustedRevenue = calculateAdjustedTotal(adjustedExpenses, adjustments);
  const projectedResult = fromCents(toCents(adjustedRevenue) - toCents(adjustedExpenses));
  const currentResult = fromCents(toCents(totalPaid) - toCents(adjustedExpenses));

  return {
    adjustedRevenue,
    adjustedExpenses,
    projectedResult,
    currentResult,
    status: currentResult >= 0 ? 'lucro' : 'prejuizo'
  };
}

export function calculateSettlement({
  participants,
  purchases,
  purchaseConsumers = [],
  payments = [],
  itemsToBring = [],
  adjustments = {},
  divisionMethod = 'by_consumption'
}) {
  const rows = new Map(
    participants.map((participant) => [
      participant.id,
      {
        participant,
        paidCents: 0,
        dueCents: 0,
        simulatedPaidCents: 0,
        balanceCents: 0
      }
    ])
  );

  purchases.forEach((purchase) => {
    const row = rows.get(purchase.participant_id);
    if (row) row.paidCents += toCents(purchase.total_value);
    const selected = (divisionMethod === 'equal'
      ? participants.map((participant) => participant.id)
      : purchaseConsumers
        .filter((item) => item.purchase_id === purchase.id)
      .map((item) => item.participant_id)
    ).filter((participantId) => rows.has(participantId));

    const shares = splitCents(toCents(purchase.total_value), selected.length);
    selected.forEach((participantId, index) => {
      rows.get(participantId).dueCents += shares[index];
    });
  });

  payments.forEach((payment) => {
    const row = rows.get(payment.payer_id);
    if (row) row.simulatedPaidCents += toCents(payment.value);
  });

  const multiplier = adjustmentMultiplier(adjustments);
  const rowValues = [...rows.values()];
  const targetAdjustedCents = Math.round(rowValues.reduce((sum, row) => sum + row.dueCents, 0) * multiplier);
  const adjustedRows = rowValues.map((row, index) => {
    const exactValue = row.dueCents * multiplier;
    return { row, index, adjustedDueCents: Math.floor(exactValue), fraction: exactValue - Math.floor(exactValue) };
  });
  let remainingCents = targetAdjustedCents - adjustedRows.reduce((sum, item) => sum + item.adjustedDueCents, 0);
  [...adjustedRows]
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index)
    .forEach((item) => {
      if (remainingCents <= 0) return;
      item.adjustedDueCents += 1;
      remainingCents -= 1;
    });

  return adjustedRows.map(({ row, adjustedDueCents }) => {
    const availableItemCreditCents = itemsToBring
      .filter((item) => item.status === 'delivered' && item.participant_id === row.participant.id)
      .reduce((sum, item) => sum + toCents(item.contribution_value), 0);
    const outstandingBeforeItemCreditCents = Math.max(
      adjustedDueCents - row.paidCents - row.simulatedPaidCents,
      0
    );
    const itemCreditCents = Math.min(availableItemCreditCents, outstandingBeforeItemCreditCents);
    const balanceCents = row.paidCents + row.simulatedPaidCents + itemCreditCents - adjustedDueCents;
    return {
      participant: row.participant,
      paid: fromCents(row.paidCents),
      baseDue: fromCents(row.dueCents),
      due: fromCents(adjustedDueCents),
      simulatedPaid: fromCents(row.simulatedPaidCents),
      itemCredit: fromCents(itemCreditCents),
      balance: fromCents(balanceCents),
      status: balanceCents > 0 ? 'receber' : balanceCents < 0 ? 'pagar' : 'quitado'
    };
  });
}
