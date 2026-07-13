import { fromCents, toCents } from '../../../shared/utils/money.js';

export function calculateOutstanding(due, paid, credit = 0) {
  return fromCents(Math.max(toCents(due) - toCents(paid) - toCents(credit), 0));
}

export function calculateAppliedPayment(due, paid) {
  return fromCents(Math.min(toCents(due), toCents(paid)));
}

export function isPaymentSettled(due, paid, credit = 0) {
  return calculateOutstanding(due, paid, credit) <= 0;
}

export function calculatePaymentProgress(rows) {
  return rows.reduce(
    (acc, row) => {
      const appliedPaid = calculateAppliedPayment(row.due, row.simulatedPaid);
      const outstanding = calculateOutstanding(row.due, row.simulatedPaid, row.itemCredit);
      acc.totalPaid += appliedPaid;
      acc.totalItemCredits += row.itemCredit || 0;
      acc.pending += outstanding;
      acc.settledParticipants += outstanding <= 0 ? 1 : 0;
      return acc;
    },
    { totalPaid: 0, totalItemCredits: 0, pending: 0, settledParticipants: 0 }
  );
}
