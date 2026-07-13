import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateAppliedPayment, calculateOutstanding, calculatePaymentProgress, isPaymentSettled } from './payment-progress.js';

test('calcula valor em aberto a partir do devido menos pago', () => {
  assert.equal(calculateOutstanding(2550, 640), 1910);
  assert.equal(calculateOutstanding(3070, 524), 2546);
});

test('nao deixa valor em aberto negativo quando pagamento passa do devido', () => {
  assert.equal(calculateOutstanding(100, 150), 0);
  assert.equal(calculateAppliedPayment(100, 150), 100);
  assert.equal(isPaymentSettled(100, 150), true);
});

test('usa centavos para evitar diferenca de ponto flutuante', () => {
  assert.equal(calculateOutstanding(0.3, 0.1), 0.2);
});

test('soma aberto por participante sem abater com excedente de outra pessoa', () => {
  const progress = calculatePaymentProgress([
    { due: 100, simulatedPaid: 150 },
    { due: 80, simulatedPaid: 20 }
  ]);

  assert.equal(progress.totalPaid, 120);
  assert.equal(progress.pending, 60);
  assert.equal(progress.settledParticipants, 1);
});
