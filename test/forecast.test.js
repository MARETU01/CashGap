import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chartCaption } from '../src/chartCaption.js';
import { forecast, SAMPLE } from '../src/forecast.js';
import { locales } from '../src/i18n.js';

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

test('chart captions describe the selected option and its actual final payment', () => {
  for (const [language, { t }] of Object.entries(locales)) {
    const result = forecast(SAMPLE, false, language);
    assert.equal(chartCaption(result, 'a', t), t('longChartTail'));
    assert.equal(chartCaption(result, 'baseline', t), t('longChart'));
    assert.equal(chartCaption(result, 'b', t), t('chartPayment', { order: 'B', week: 3 }));
    assert.equal(chartCaption(result, 'both', t), t('chartPayment', { order: 'A', week: 16 }));
    const staggered = forecast({ ...SAMPLE, cash: 40_000 }, false, language);
    assert.equal(chartCaption(staggered, 'stagger', t), t('chartPayment', { order: 'A', week: 17 }));
    const custom = forecast({ ...SAMPLE, expenses: [] }, false, language);
    assert.equal(chartCaption(custom, 'a', t), t('chartPayment', { order: 'A', week: 16 }));
  }
});

test('a full deposit does not hide a later shortfall when testing lower deposits', () => {
  const input = structuredClone(SAMPLE);
  const a = input.orders[0];
  a.prepayPercent = 100;
  const result = forecast(input);
  assert.equal(result.horizon, 8);
  assert.equal(result.negotiation.minPrepay, 40);
  a.prepayPercent = result.negotiation.minPrepay;
  assert.equal(forecast(input).outcomes.a.low.balance, 740_000);
  a.prepayPercent -= 5;
  assert.equal(forecast(input).outcomes.a.low.balance, 610_000);
});

test('negotiation allows an earlier payment to shorten the shared forecast', () => {
  const input = structuredClone(SAMPLE);
  const a = input.orders[0];
  a.amount = 10_000;
  const { negotiation } = forecast(input);
  assert.equal(negotiation.term, 49);
  a.paymentTermDays = negotiation.term;
  const result = forecast(input);
  assert.equal(result.horizon, 10);
  assert.equal(result.outcomes.a.feasible, true);
  a.paymentTermDays++;
  assert.equal(forecast(input).outcomes.a.gap.week, 9);
});

test('a term is rejected if the stagger extends the comparison past a shortfall', () => {
  const input = structuredClone(SAMPLE);
  input.cash = 33_000;
  input.orders[0].amount = 4_000;
  const result = forecast(input);
  assert.equal(result.negotiation.term, 98);
  assert.equal(result.outcomes.a.feasible, true);
  input.orders[0].paymentTermDays = 105;
  const longer = forecast(input);
  assert.equal(longer.horizon, 18);
  assert.equal(longer.outcomes.a.gap.amount, 140_000);
  assert.equal(longer.negotiation.term, 98);
});

test('outlays beyond week 20 are reported per option without double counting cents', () => {
  const input = structuredClone(SAMPLE);
  input.cash = 40_000;
  Object.assign(input.orders[0], { plannedStartWeek: 20, prepayPercent: 100, upfrontCost: 40_000.01 });
  const { outcomes } = forecast(input);
  assert.equal(outcomes.a.feasible, true);
  assert.equal(outcomes.a.ending, 1_699_999);
  assert.deepEqual(outcomes.a.laterTails, []);
  assert.deepEqual(outcomes.a.laterOutlays, [{ orderId: 'A', amount: 2_000_000 }]);
  assert.deepEqual(outcomes.both.laterOutlays, outcomes.a.laterOutlays);
  assert.deepEqual(outcomes.baseline.laterOutlays, []);
  assert.deepEqual(outcomes.b.laterOutlays, []);
  input.orders[0].plannedStartWeek = 19;
  assert.deepEqual(forecast(input).outcomes.a.laterOutlays, []);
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
