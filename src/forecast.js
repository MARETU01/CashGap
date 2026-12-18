import { itemName, locales } from './i18n.js';

export const MIN_WEEKS = 8;
export const MAX_WEEKS = 20;

export const LIMITS = {
  money: { min: 0, max: 1_000_000_000, step: 0.01 },
  cash: { min: -1_000_000_000, max: 1_000_000_000, step: 0.01 },
  week: { min: 1, max: MAX_WEEKS, step: 1 },
  percent: { min: 0, max: 100, step: 1 },
  days: { min: 0, max: 9_999, step: 1 },
};

export const SAMPLE = {
  cash: 22_000,
  safety: 7_000,
  expenses: [
    { id: 'rent', name: '房租', nameKey: 'sampleRent', amount: 3_000, frequency: 'every4weeks', firstWeek: 1 },
    { id: 'insurance', name: '社保', nameKey: 'sampleInsurance', amount: 1_000, frequency: 'every4weeks', firstWeek: 2 },
    { id: 'food', name: '吃饭', nameKey: 'sampleFood', amount: 800, frequency: 'weekly', firstWeek: 1 },
  ],
  receivables: [{ id: 'client', name: '老客户', nameKey: 'sampleClient', amount: 7_000, arrivalWeek: 4 }],
  orders: [
    { id: 'A', name: '定制批次', nameKey: 'orderA', amount: 26_000, upfrontCost: 4_000, durationWeeks: 2, prepayPercent: 0, paymentTermDays: 98, plannedStartWeek: 1 },
    { id: 'B', name: '小单加急', nameKey: 'orderB', amount: 10_000, upfrontCost: 1_600, durationWeeks: 2, prepayPercent: 0, paymentTermDays: 7, plannedStartWeek: 1 },
  ],
};

export const OPTIONS = ['baseline', 'a', 'b', 'both', 'stagger'];

const FREQUENCY_INTERVAL = { weekly: 1, every4weeks: 4 };

export function boundedNumber(raw, { min, max, step }) {
  const value = Number(raw);
  if (!Number.isFinite(value)) return min;
  const scale = step === 1 ? 1 : 100;
  return Math.min(max, Math.max(min, Math.round(value * scale) / scale));
}

function toCents(raw, limit = LIMITS.money) {
  return Math.round(boundedNumber(raw, limit) * 100);
}

function normalizeScenario(input, conservative, locale) {
  const { t } = locale;
  return {
    locale,
    cash: toCents(input.cash, LIMITS.cash),
    safety: toCents(input.safety),
    expenses: input.expenses.map(expense => ({
      ...expense,
      name: itemName(expense, t).trim() || t('unnamedExpense'),
      amount: toCents(expense.amount),
      firstWeek: boundedNumber(expense.firstWeek, LIMITS.week),
    })),
    receivables: input.receivables.map(receivable => ({
      ...receivable,
      name: itemName(receivable, t).trim() || t('unnamedReceipt'),
      amount: toCents(receivable.amount),
      arrivalWeek: boundedNumber(receivable.arrivalWeek, LIMITS.week) + Number(conservative),
    })),
    orders: input.orders.map(order => ({
      ...order,
      amount: toCents(order.amount),
      upfrontCost: toCents(order.upfrontCost),
      durationWeeks: boundedNumber(order.durationWeeks, LIMITS.week),
      prepayPercent: boundedNumber(order.prepayPercent, LIMITS.percent),
      paymentTermDays: boundedNumber(order.paymentTermDays, LIMITS.days),
      plannedStartWeek: boundedNumber(order.plannedStartWeek, LIMITS.week),
    })),
  };
}

function orderTiming(order) {
  const start = order.plannedStartWeek;
  const completion = start + order.durationWeeks - 1;
  const prepaid = Math.round(order.amount * order.prepayPercent / 100);
  return {
    start,
    completion,
    prepaid,
    finalAmount: order.amount - prepaid,
    tailWeek: completion + Math.ceil(order.paymentTermDays / 7),
  };
}

function comparisonHorizon(scenario, orders) {
  // Include each expense's first charge before expanding recurrences inside the horizon.
  const finiteWeeks = [
    ...scenario.expenses.filter(item => item.amount).map(item => item.firstWeek),
    ...scenario.receivables.filter(item => item.amount).map(item => item.arrivalWeek),
  ];
  for (const order of orders) {
    const timing = orderTiming(order);
    if (order.upfrontCost) finiteWeeks.push(timing.completion);
    if (timing.prepaid) finiteWeeks.push(timing.start);
    if (timing.finalAmount) finiteWeeks.push(timing.tailWeek);
  }
  return Math.min(MAX_WEEKS, Math.max(MIN_WEEKS, ...finiteWeeks));
}

function project(scenario, horizon, orders, { omitTail = false } = {}) {
  const { t } = scenario.locale;
  const ledger = Array.from({ length: horizon }, (_, index) => ({
    week: index + 1,
    inflows: [],
    outflows: [],
  }));
  const tails = [];
  const laterTails = [];
  const laterOutlays = [];

  function add(week, direction, amount, label, orderId) {
    if (week <= horizon && amount > 0) {
      ledger[week - 1][direction].push({ amount, label, orderId });
    }
  }

  for (const expense of scenario.expenses) {
    const interval = FREQUENCY_INTERVAL[expense.frequency] ?? horizon;
    for (let week = expense.firstWeek; week <= horizon; week += interval) {
      add(week, 'outflows', expense.amount, expense.name);
    }
  }
  for (const receivable of scenario.receivables) {
    add(receivable.arrivalWeek, 'inflows', receivable.amount, receivable.name);
  }
  for (const order of orders) {
    const timing = orderTiming(order);
    add(timing.start, 'inflows', timing.prepaid, t('prepayEvent', { order: order.id }), order.id);
    const installment = Math.floor(order.upfrontCost / order.durationWeeks);
    const remainder = order.upfrontCost % order.durationWeeks;
    let excluded = 0;
    for (let offset = 0; offset < order.durationWeeks; offset++) {
      const week = timing.start + offset;
      const amount = installment + Number(offset < remainder);
      if (week > horizon) excluded += amount;
      else add(week, 'outflows', amount, t('outlayEvent', { order: order.id }), order.id);
    }
    if (excluded) laterOutlays.push({ orderId: order.id, amount: excluded });
    if (!omitTail && timing.finalAmount > 0) {
      const tail = { orderId: order.id, week: timing.tailWeek, amount: timing.finalAmount };
      (tail.week <= horizon ? tails : laterTails).push(tail);
      add(tail.week, 'inflows', tail.amount, t('tailEvent', { order: order.id }), order.id);
    }
  }

  let balance = scenario.cash;
  for (const row of ledger) {
    row.inflow = row.inflows.reduce((sum, entry) => sum + entry.amount, 0);
    row.outflow = row.outflows.reduce((sum, entry) => sum + entry.amount, 0);
    balance += row.inflow - row.outflow;
    row.balance = balance;
  }
  const low = ledger.reduce((lowest, row) => row.balance < lowest.balance ? row : lowest);
  const gap = ledger.find(row => row.balance < scenario.safety);
  return {
    ledger,
    low,
    gap: gap ? { ...gap, amount: scenario.safety - gap.balance } : null,
    ending: balance,
    feasible: !gap,
    tail: tails.toSorted((left, right) => right.week - left.week || right.amount - left.amount)[0] ?? null,
    laterTails,
    laterOutlays,
  };
}

function findStagger(scenario, baseHorizon) {
  const { t, money, list } = scenario.locale;
  const [a, b] = scenario.orders;
  const firstOrder = { ...b, plannedStartWeek: 1 };
  let latestGap = null;
  let receiptsAtGap = 0;

  for (let start = 2; start <= MAX_WEEKS; start++) {
    const secondOrder = { ...a, plannedStartWeek: start };
    const timing = orderTiming(secondOrder);
    if ((timing.finalAmount && timing.tailWeek > MAX_WEEKS)
        || (secondOrder.upfrontCost && timing.completion > MAX_WEEKS)) break;
    const horizon = Math.max(baseHorizon, comparisonHorizon(scenario, [firstOrder, secondOrder]));
    const projection = project(scenario, horizon, [firstOrder, secondOrder]);
    if (projection.feasible) return { start, horizon, projection };
    if (!latestGap || projection.gap.week > latestGap.week) {
      latestGap = projection.gap;
      receiptsAtGap = projection.ledger.slice(0, latestGap.week)
        .flatMap(row => row.inflows)
        .filter(entry => entry.orderId === 'B')
        .reduce((sum, entry) => sum + entry.amount, 0);
    }
  }

  if (!latestGap) {
    return { reason: t('noStaggerWindow', { max: MAX_WEEKS }) };
  }
  const costs = list(latestGap.outflows.map(entry => entry.label));
  return {
    reason: t('staggerFailed', {
      receipt: receiptsAtGap > 0 ? t('staggerReceipt', { amount: money(receiptsAtGap) }) : '',
      week: latestGap.week,
      costs: costs ? t('staggerCosts', { costs }) : '',
    }),
  };
}

function comparisonWindow(scenario) {
  const baseHorizon = comparisonHorizon(scenario, scenario.orders);
  const stagger = findStagger(scenario, baseHorizon);
  return { horizon: stagger.horizon ?? baseHorizon, stagger };
}

function negotiation(scenario, horizon) {
  const [order] = scenario.orders;
  // Editing A can shorten the forecast or enable a stagger that extends it.
  // Evaluate each offer on the same shared window the user will see after editing.
  function canTakeA(candidate) {
    const trial = { ...scenario, orders: [candidate, scenario.orders[1]] };
    const window = comparisonWindow(trial);
    return project(trial, window.horizon, [candidate]).feasible;
  }

  let minPrepay = null;
  for (let percent = 0; percent <= 100; percent += 5) {
    if (canTakeA({ ...order, prepayPercent: percent })) {
      minPrepay = percent;
      break;
    }
  }

  const timing = orderTiming(order);
  const noTailHorizon = timing.finalAmount ? MAX_WEEKS : horizon;
  if (project(scenario, noTailHorizon, [order], { omitTail: true }).feasible) {
    return { minPrepay, term: null, termIndependent: true };
  }

  // Whole-week buckets make each maximum day exact under ceil(days / 7).
  const latestDays = timing.finalAmount ? (MAX_WEEKS - timing.completion) * 7 : -1;
  let term = null;
  for (let days = latestDays; days >= 0; days -= 7) {
    if (canTakeA({ ...order, paymentTermDays: days })) {
      term = days;
      break;
    }
  }
  return { minPrepay, term, termIndependent: false };
}

export function forecast(input, conservative = false, language = 'zh-CN') {
  const scenario = normalizeScenario(input, conservative, locales[language]);
  const [a, b] = scenario.orders;
  const { horizon, stagger } = comparisonWindow(scenario);
  return {
    horizon,
    cash: scenario.cash,
    safety: scenario.safety,
    timings: { A: orderTiming(a), B: orderTiming(b) },
    outcomes: {
      baseline: project(scenario, horizon, []),
      a: project(scenario, horizon, [a]),
      b: project(scenario, horizon, [b]),
      both: project(scenario, horizon, [a, b]),
      stagger: stagger.projection ?? null,
    },
    stagger,
    negotiation: negotiation(scenario, horizon),
  };
}
