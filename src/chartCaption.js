import { MIN_WEEKS } from './forecast.js';

export function chartCaption({ outcomes, timings, horizon }, selected, t) {
  const { tail, ledger } = outcomes[selected];
  if (horizon <= MIN_WEEKS) return t(tail ? 'shortChartTail' : 'shortChart');
  if (!tail) return t('longChart');

  // The sample explanation only fits a larger A with rent and meals in weeks 1–8.
  const { A, B } = timings;
  if (selected === 'a' && tail.week > MIN_WEEKS && A.prepaid + A.finalAmount > B.prepaid + B.finalAmount) {
    const expenses = ledger.slice(0, MIN_WEEKS).flatMap(row => row.outflows);
    if (['sampleRent', 'sampleFood'].every(key => expenses.some(entry => entry.label === t(key)))) {
      return t('longChartTail');
    }
  }
  return t('chartPayment', { order: tail.orderId, week: tail.week });
}
