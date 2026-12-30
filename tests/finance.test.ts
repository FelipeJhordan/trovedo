import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  cancelStatus,
  chargeDates,
  financeTotals,
  formatBRL,
  parseAmount,
  reportRows,
  shiftMonth,
  toCSV,
  validatePurchase,
} from '../src/domain/finance.ts';
import { planCancelReminders } from '../src/domain/reminders.ts';
import type { Purchase, Subscription } from '../src/domain/types.ts';

const purchase = (cents: number, extra: Partial<Purchase> = {}): Purchase => ({
  id: `p${cents}`, title: 'Item', cents, date: '2027-01-05', createdAt: 1, ...extra,
});
const sub = (extra: Partial<Subscription> = {}): Subscription => ({
  id: 's1', title: 'Música', cents: 2190, cycle: 'monthly', start: '2027-01-31',
  canceledAt: null, cancelBy: null, cancelLead: 3, createdAt: 1, ...extra,
});

test('valores aceitos e recusados', () => {
  assert.equal(parseAmount('199,90'), 19990);
  assert.equal(parseAmount('1.234,5'), 123450);
  assert.equal(parseAmount('199.90'), 19990);
  for (const bad of ['', '0', '-1', 'abc', '1,234', '10.000.000,00']) {
    assert.equal(parseAmount(bad), null, bad);
  }
  assert.equal(formatBRL(123456789), 'R$ 1.234.567,89');
  const invalid = validatePurchase({ title: ' ', amountText: '0', dateText: '31/02/2027' });
  assert.equal(invalid.ok, false);
});

test('cobranças: mês curto, anual bissexto e encerrada', () => {
  assert.deepEqual(chargeDates(sub(), '2027-01-01', '2027-03-31'), ['2027-01-31', '2027-02-28', '2027-03-31']);
  const yearly = sub({ cycle: 'yearly', start: '2028-02-29' });
  assert.deepEqual(chargeDates(yearly, '2028-01-01', '2029-12-31'), ['2028-02-29', '2029-02-28']);
  assert.deepEqual(chargeDates(sub({ canceledAt: '2027-02-28' }), '2027-01-01', '2027-12-31'), ['2027-01-31']);
});

test('totais sem erro de arredondamento', () => {
  const totals = financeTotals(
    [purchase(10), purchase(20)],
    [sub({ start: '2027-01-02', cents: 100 }), sub({ cycle: 'yearly', cents: 1200, start: '2026-06-01' })],
    '2027-01-10',
  );
  assert.deepEqual(totals, { spent: 130, monthly: 200 });
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(shiftMonth('2027-01', 1), '2027-02');
});

test('CSV mantém colunas e neutraliza fórmula', () => {
  const rows = reportRows([purchase(500, { title: '=1+1;"x"' })], [], '2027-01-01', '2027-01-31');
  const csv = toCSV(rows);
  assert.ok(csv.startsWith('\uFEFFData;Tipo;Descrição;Valor\r\n'));
  assert.ok(csv.includes('05/01/2027;Compra;"\'=1+1;""x""";5,00'));
  assert.ok(csv.endsWith(';;Total;5,00\r\n'));
});

test('aviso de cancelamento: agenda, não agenda no passado nem encerrada', () => {
  const target = sub({ cancelBy: '2027-01-20' });
  const [planned] = planCancelReminders([target], new Date(2027, 0, 1));
  assert.equal(planned.taskId, 'sub:s1');
  assert.deepEqual(planned.date, new Date(2027, 0, 17, 9, 0));
  assert.equal(planCancelReminders([target], new Date(2027, 0, 18)).length, 0);
  assert.equal(planCancelReminders([sub({ cancelBy: '2027-01-20', canceledAt: '2027-01-02' })], new Date(2027, 0, 1)).length, 0);
  assert.equal(cancelStatus(target, '2027-01-18'), 'near');
  assert.equal(cancelStatus(target, '2027-01-21'), 'late');
});
