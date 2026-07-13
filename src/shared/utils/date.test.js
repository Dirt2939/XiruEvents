import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDate } from './date.js';

test('formata datas sem deslocar o dia por causa do fuso horario', () => {
  assert.equal(formatDate('2026-10-08'), '8 de out. de 2026');
});
