import assert from 'node:assert/strict';
import test from 'node:test';
import { fromCents, toCents } from './money.js';

test('converte numero decimal para centavos', () => {
  assert.equal(toCents(12.34), 1234);
  assert.equal(fromCents(toCents(12.34)), 12.34);
});

test('converte texto decimal de input html para centavos', () => {
  assert.equal(toCents('12.34'), 1234);
});

test('converte texto pt-BR para centavos', () => {
  assert.equal(toCents('1.234,56'), 123456);
});
