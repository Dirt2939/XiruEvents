import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateFinancialResult, calculateSettlement } from './settlement-calculator.js';

const participants = [
  { id: 'p1', name: 'Ana' },
  { id: 'p2', name: 'Bruno' },
  { id: 'p3', name: 'Carla' }
];

test('divide uma compra igualmente entre os consumidores selecionados', () => {
  const result = calculateSettlement({
    participants,
    purchases: [{ id: 'c1', participant_id: 'p1', total_value: 90 }],
    purchaseConsumers: [
      { purchase_id: 'c1', participant_id: 'p1' },
      { purchase_id: 'c1', participant_id: 'p2' },
      { purchase_id: 'c1', participant_id: 'p3' }
    ]
  });

  assert.deepEqual(
    result.map((row) => row.due),
    [30, 30, 30]
  );
});

test('exclui participante que nao consumiu', () => {
  const result = calculateSettlement({
    participants,
    purchases: [{ id: 'c1', participant_id: 'p1', total_value: 100 }],
    purchaseConsumers: [
      { purchase_id: 'c1', participant_id: 'p1' },
      { purchase_id: 'c1', participant_id: 'p2' }
    ]
  });

  assert.equal(result.find((row) => row.participant.id === 'p3').due, 0);
  assert.equal(result.find((row) => row.participant.id === 'p1').due, 50);
});

test('calcula saldo final com compras e pagamentos simulados', () => {
  const result = calculateSettlement({
    participants,
    purchases: [{ id: 'c1', participant_id: 'p1', total_value: 90 }],
    purchaseConsumers: [
      { purchase_id: 'c1', participant_id: 'p1' },
      { purchase_id: 'c1', participant_id: 'p2' },
      { purchase_id: 'c1', participant_id: 'p3' }
    ],
    payments: [{ payer_id: 'p2', value: 30 }]
  });

  assert.equal(result.find((row) => row.participant.id === 'p1').balance, 60);
  assert.equal(result.find((row) => row.participant.id === 'p2').balance, 0);
  assert.equal(result.find((row) => row.participant.id === 'p3').balance, -30);
});

test('mantem arredondamento em centavos', () => {
  const result = calculateSettlement({
    participants,
    purchases: [{ id: 'c1', participant_id: 'p1', total_value: 100 }],
    purchaseConsumers: [
      { purchase_id: 'c1', participant_id: 'p1' },
      { purchase_id: 'c1', participant_id: 'p2' },
      { purchase_id: 'c1', participant_id: 'p3' }
    ]
  });

  assert.deepEqual(
    result.map((row) => row.due),
    [33.34, 33.33, 33.33]
  );
});

test('aplica ajustes financeiros sobre o valor devido', () => {
  const result = calculateSettlement({
    participants,
    purchases: [{ id: 'c1', participant_id: 'p1', total_value: 100 }],
    purchaseConsumers: [
      { purchase_id: 'c1', participant_id: 'p1' },
      { purchase_id: 'c1', participant_id: 'p2' }
    ],
    adjustments: {
      interest_percent: 10,
      waste_percent: 5
    }
  });

  assert.equal(result.find((row) => row.participant.id === 'p1').baseDue, 50);
  assert.equal(result.find((row) => row.participant.id === 'p1').due, 57.5);
});

test('preserva o total ajustado ao distribuir diferencas de centavos', () => {
  const result = calculateSettlement({
    participants,
    purchases: [{ id: 'c1', participant_id: 'p1', total_value: 100 }],
    purchaseConsumers: participants.map((participant) => ({ purchase_id: 'c1', participant_id: participant.id })),
    adjustments: { interest_percent: 3.5, waste_percent: 6 }
  });

  assert.equal(result.reduce((sum, row) => sum + row.due, 0), 109.5);
  assert.deepEqual(result.map((row) => row.due), [36.51, 36.5, 36.49]);
});

test('item entregue reduz somente a dívida do responsável, sem gerar valor a receber', () => {
  const result = calculateSettlement({
    participants: participants.slice(0, 2),
    purchases: [{ id: 'c1', participant_id: 'p2', total_value: 200 }],
    purchaseConsumers: [
      { purchase_id: 'c1', participant_id: 'p1' },
      { purchase_id: 'c1', participant_id: 'p2' }
    ],
    itemsToBring: [{ participant_id: 'p1', status: 'delivered', contribution_value: 150 }]
  });

  const ana = result.find((row) => row.participant.id === 'p1');
  assert.equal(ana.due, 100);
  assert.equal(ana.itemCredit, 100);
  assert.equal(ana.balance, 0);
  assert.equal(ana.status, 'quitado');
});

test('item pendente não reduz a dívida', () => {
  const result = calculateSettlement({
    participants: participants.slice(0, 2),
    purchases: [{ id: 'c1', participant_id: 'p2', total_value: 200 }],
    purchaseConsumers: [
      { purchase_id: 'c1', participant_id: 'p1' },
      { purchase_id: 'c1', participant_id: 'p2' }
    ],
    itemsToBring: [{ participant_id: 'p1', status: 'confirmed', contribution_value: 100 }]
  });

  const ana = result.find((row) => row.participant.id === 'p1');
  assert.equal(ana.itemCredit, 0);
  assert.equal(ana.balance, -100);
});

test('calcula lucro ou prejuizo do evento', () => {
  const result = calculateFinancialResult({
    totalDue: 1000,
    totalPaid: 900,
    totalPurchased: 700,
    adjustments: {
      interest_percent: 5,
      waste_percent: 10
    }
  });

  assert.equal(result.adjustedRevenue, 805);
  assert.equal(result.adjustedExpenses, 700);
  assert.equal(result.projectedResult, 105);
  assert.equal(result.currentResult, 200);
  assert.equal(result.status, 'lucro');
});
