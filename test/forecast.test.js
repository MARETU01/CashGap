import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forecast, SAMPLE } from '../src/forecast.js';

test('the default demo matches the 16-week ledger and the negotiation thresholds', () => {
  const result = forecast(SAMPLE);
  assert.equal(result.horizon, 16);
  assert.deepEqual(result.outcomes.a.ledger.map(row => row.balance / 100), [
    16_200, 12_400, 11_600, 17_800, 14_000, 12_200, 11_400, 10_600,
    6_800, 5_000, 4_200, 3_400, -400, -2_200, -3_000, 22_200,
  ]);
  assert.deepEqual([result.outcomes.baseline.gap.week, result.outcomes.baseline.gap.amount], [13, 340_000]);
  assert.deepEqual([result.outcomes.a.gap.week, result.outcomes.a.gap.amount], [9, 20_000]);
  assert.equal(result.outcomes.b.feasible, true);
  assert.deepEqual([result.outcomes.b.low.balance, result.outcomes.b.ending], [860_000, 860_000]);
  assert.deepEqual([result.outcomes.both.gap.week, result.outcomes.both.gap.amount], [14, 80_000]);
  assert.equal(result.outcomes.stagger, null);
  assert.equal(result.stagger.reason, '即使 B 已回款 ¥10,000，所有候选安排仍出现缺口，最晚在第 14 周首次跌破安全余额，当周支出包括社保、吃饭。');
  assert.deepEqual(result.negotiation, { minPrepay: 40, term: 49, termIndependent: false });
});

test('a feasible stagger extends the shared horizon to include its tail', () => {
  const result = forecast({ ...SAMPLE, cash: 40_000 });
  assert.equal(result.stagger.start, 2);
  assert.equal(result.outcomes.stagger.tail.week, 17);
  assert.equal(result.horizon, 17);
  assert.ok(Object.values(result.outcomes).every(option => option.ledger.length === 17));
});

test('stagger cannot stop evaluating before a later cash event in the shared window', () => {
  const input = {
    ...SAMPLE,
    cash: 1_000,
    safety: 1_000,
    receivables: [],
    expenses: [{ name: '设备维护', amount: 500, frequency: 'once', firstWeek: 12 }],
    orders: SAMPLE.orders.map(order => ({ ...order, amount: 100, upfrontCost: 0, paymentTermDays: 0 })),
  };
  const result = forecast(input);
  assert.equal(result.horizon, 12);
  assert.equal(result.outcomes.stagger, null);
  assert.match(result.stagger.reason, /第 12 周.*设备维护/);
});

test('the first charge of a late recurring expense extends the comparison window', () => {
  const result = forecast({
    ...SAMPLE,
    cash: 7_000,
    safety: 7_000,
    receivables: [],
    expenses: [{ name: '房租', amount: 1_000, frequency: 'every4weeks', firstWeek: 12 }],
    orders: SAMPLE.orders.map(order => ({ ...order, amount: 0, upfrontCost: 0 })),
  });
  assert.equal(result.horizon, 12);
  assert.equal(result.outcomes.baseline.feasible, false);
  assert.deepEqual([result.outcomes.baseline.gap.week, result.outcomes.baseline.gap.amount], [12, 100_000]);
  assert.equal(result.outcomes.baseline.ending, 600_000);
  assert.ok(Object.values(result.outcomes).every(option => option == null || option.ledger.length === 12));
});

test('tails after week 20 are reported and excluded from available cash', () => {
  const input = structuredClone(SAMPLE);
  input.orders[0].paymentTermDays = 140;
  const result = forecast(input);
  assert.equal(result.horizon, 20);
  assert.equal(result.outcomes.a.tail, null);
  assert.deepEqual(result.outcomes.a.laterTails, [{ orderId: 'A', week: 22, amount: 2_600_000 }]);
  assert.equal(result.outcomes.a.ledger.some(row => row.inflows.some(event => event.orderId === 'A')), false);
});

test('cent rounding preserves total order cash and equality with the safety line is feasible', () => {
  const result = forecast({
    ...SAMPLE,
    cash: 3.01,
    safety: 3.01,
    expenses: [],
    receivables: [],
    orders: SAMPLE.orders.map(order => ({ ...order, amount: 3.02, upfrontCost: 3.02, prepayPercent: 100, durationWeeks: 3 })),
  });
  assert.equal(result.horizon, 8);
  assert.deepEqual(result.outcomes.a.ledger.slice(0, 3).map(row => row.outflow), [101, 101, 100]);
  assert.equal(result.outcomes.a.ending, 301);
  assert.equal(result.outcomes.a.feasible, true);
});

test('the conservative scenario moves the receivable exactly one week', () => {
  assert.equal(forecast(SAMPLE).outcomes.baseline.ledger[3].inflow, 700_000);
  const conservative = forecast(SAMPLE, true);
  assert.equal(conservative.outcomes.baseline.ledger[3].inflow, 0);
  assert.equal(conservative.outcomes.baseline.ledger[4].inflow, 700_000);
});

test('switching language localizes generated text without changing projections or custom names', () => {
  const input = structuredClone(SAMPLE);
  input.expenses[0] = { ...input.expenses[0], name: '工作室租金', nameKey: undefined };
  const chinese = forecast(input);
  const english = forecast(input, false, 'en');
  assert.equal(english.horizon, chinese.horizon);
  assert.deepEqual(english.negotiation, chinese.negotiation);
  for (const id of ['baseline', 'a', 'b', 'both']) {
    assert.deepEqual(
      english.outcomes[id].ledger.map(row => row.balance),
      chinese.outcomes[id].ledger.map(row => row.balance),
    );
  }
  assert.deepEqual(english.outcomes.a.gap.outflows.map(entry => entry.label), ['工作室租金', 'Meals']);
  assert.match(english.stagger.reason, /week 14.*Social insurance and Meals/);
  assert.equal(english.outcomes.a.ledger[3].inflows[0].label, 'Existing client');
});
