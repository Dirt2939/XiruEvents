import { listParticipants } from '../../participants/infrastructure/participants-repository.js';
import { listPurchases, listPurchaseConsumers } from '../../purchases/infrastructure/purchases-repository.js';
import { listPayments } from '../../simulated-payments/infrastructure/simulated-payments-repository.js';
import { listItemsToBring } from '../../items-to-bring/infrastructure/items-to-bring-repository.js';
import { getEventAdjustments } from '../infrastructure/event-adjustments-repository.js';
import { calculateFinancialResult, calculateSettlement } from '../../settlements/domain/settlement-calculator.js';
import { calculatePaymentProgress } from '../../settlements/domain/payment-progress.js';

export async function loadEventFinanceSummary(event) {
  const [participants, purchases, purchaseConsumers, payments, itemsToBring, adjustments] = await Promise.all([
    listParticipants(event.id),
    listPurchases(event.id),
    listPurchaseConsumers(event.id),
    listPayments(event.id),
    listItemsToBring(event.id),
    getEventAdjustments(event.id)
  ]);

  const baseSettlement = calculateSettlement({ participants, purchases, purchaseConsumers, payments, itemsToBring, divisionMethod: event.division_method });
  const settlement = calculateSettlement({ participants, purchases, purchaseConsumers, payments, itemsToBring, adjustments, divisionMethod: event.division_method });
  const progress = calculatePaymentProgress(settlement);
  const totalPurchased = baseSettlement.reduce((sum, row) => sum + row.paid, 0);
  const baseConsumed = baseSettlement.reduce((sum, row) => sum + row.due, 0);
  const totalConsumed = settlement.reduce((sum, row) => sum + row.due, 0);
  const totalRegisteredPaid = settlement.reduce((sum, row) => sum + row.simulatedPaid, 0);
  const totalSimulatedPaid = progress.totalPaid;
  const totalToReceive = settlement.filter((row) => row.balance > 0).reduce((sum, row) => sum + row.balance, 0);
  const totalToPay = Math.abs(settlement.filter((row) => row.balance < 0).reduce((sum, row) => sum + row.balance, 0));
  const pending = progress.pending;
  const result = calculateFinancialResult({ totalDue: baseConsumed, totalPaid: totalSimulatedPaid, totalPurchased, adjustments });

  return {
    event,
    participants,
    purchases,
    purchaseConsumers,
    payments,
    itemsToBring,
    settlement,
    adjustments,
    result,
    totalPurchased,
    baseConsumed,
    totalConsumed,
    totalSimulatedPaid,
    totalRegisteredPaid,
    totalItemCredits: progress.totalItemCredits,
    settledParticipants: progress.settledParticipants,
    totalToReceive,
    totalToPay,
    pending
  };
}

export async function loadEventsFinanceSummary(events) {
  return Promise.all(events.map((event) => loadEventFinanceSummary(event)));
}
