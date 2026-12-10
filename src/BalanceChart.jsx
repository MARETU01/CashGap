import { useId, useLayoutEffect, useRef, useState } from 'react';
import { MIN_WEEKS } from './forecast.js';

const COLORS = {
  balance: '#584be0',
  danger: '#ce4a5a',
  safe: '#218475',
  muted: '#647088',
  guide: '#d7dceb',
};

function chartScale(width, height, ledger, safety) {
  const left = width < 480 ? 46 : 52;
  const right = width - 24;
  const top = 27;
  const bottom = height - 42;
  const floor = Math.min(safety, ...ledger.map(row => row.balance));
  const ceiling = Math.max(safety, ...ledger.map(row => row.balance));
  const range = Math.max(10_000, ceiling - floor);
  const unit = 10 ** Math.floor(Math.log10(range / 3));
  const interval = [1, 2, 2.5, 5, 10].find(value => value * unit >= range / 3) * unit;
  const min = Math.floor((floor - range * 0.05) / interval) * interval;
  const max = Math.ceil((ceiling + range * 0.05) / interval) * interval;
  return {
    left, right, top, bottom, min, max, interval,
    x: week => left + (week - 1) / (ledger.length - 1) * (right - left),
    y: cents => bottom - (cents - min) / (max - min) * (bottom - top),
  };
}

function mark(ctx, x, y, radius, fill, stroke) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawChart(canvas, width, height, option, safety, inspectedWeek, locale) {
  const { t, money, compact } = locale;
  const pixels = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * pixels);
  canvas.height = Math.round(height * pixels);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(pixels, pixels);
  const { ledger, gap, tail } = option;
  const { left, right, top, bottom, min, max, interval, x, y } = chartScale(width, height, ledger, safety);
  const safetyY = y(safety);
  const lastWeek = ledger.length;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textBaseline = 'middle';

  if (lastWeek > MIN_WEEKS) {
    const marker = x(MIN_WEEKS);
    ctx.fillStyle = '#edf0f6';
    ctx.beginPath();
    ctx.roundRect(left - 4, bottom + 8, marker - left + 9, 5, 3);
    ctx.fill();
    ctx.strokeStyle = COLORS.guide;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(marker, top);
    ctx.lineTo(marker, bottom + 5);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.fillStyle = COLORS.muted;
  ctx.textAlign = 'right';
  for (let amount = min; amount <= max; amount += interval) {
    if (Math.abs(y(amount) - safetyY) > 12) ctx.fillText(compact(amount), left - 8, y(amount));
  }
  ctx.textAlign = 'center';
  const ticks = new Set(width < 490 ? [1, MIN_WEEKS, lastWeek] : [1, 4, MIN_WEEKS, lastWeek > 12 ? 12 : lastWeek, lastWeek]);
  for (const week of ticks) ctx.fillText(t('week', { week }), x(week), bottom + 28);

  ctx.strokeStyle = COLORS.safe;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(left, safetyY);
  ctx.lineTo(right, safetyY);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.safe;
  ctx.fillText(`${t('safety')} ${money(safety)}`, left + 4, safetyY - 10);

  const line = new Path2D();
  ledger.forEach((row, index) => {
    if (index === 0) line.moveTo(x(row.week), y(row.balance));
    else line.lineTo(x(row.week), y(row.balance));
  });
  const area = new Path2D(line);
  area.lineTo(right, bottom);
  area.lineTo(left, bottom);
  area.closePath();
  const wash = ctx.createLinearGradient(0, top, 0, bottom);
  wash.addColorStop(0, 'rgba(88, 75, 224, 0.10)');
  wash.addColorStop(1, 'rgba(88, 75, 224, 0.01)');
  ctx.fillStyle = wash;
  ctx.fill(area);

  ctx.strokeStyle = COLORS.balance;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke(line);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, safetyY, width, height - safetyY);
  ctx.clip();
  ctx.strokeStyle = COLORS.danger;
  ctx.stroke(line);
  ctx.restore();

  for (const row of ledger.slice(0, MIN_WEEKS)) {
    if (row.balance < safety && row.week !== gap.week) mark(ctx, x(row.week), y(row.balance), 3, COLORS.danger);
  }

  if (gap) {
    mark(ctx, x(gap.week), y(gap.balance), 5, COLORS.danger, '#fff');
    const direction = x(gap.week) < (left + right) / 2 ? 1 : -1;
    ctx.textAlign = direction > 0 ? 'left' : 'right';
    ctx.fillStyle = COLORS.danger;
    ctx.fillText(t('firstGap'), x(gap.week) + 9 * direction, y(gap.balance) + 13);
  }

  if (tail) {
    const tailBalance = ledger[tail.week - 1].balance;
    const tailX = x(tail.week);
    const tailY = y(tailBalance);
    mark(ctx, tailX, tailY, 11, '#e1f3eb');
    mark(ctx, tailX, tailY, 7, COLORS.safe, '#fff');
    const direction = tailX < (left + right) / 2 ? 1 : -1;
    ctx.textAlign = direction > 0 ? 'left' : 'right';
    ctx.fillStyle = COLORS.safe;
    ctx.fillText(t(tailBalance >= safety ? 'recovered' : 'stillBelow'), tailX + direction * 13, tailY - 14);
  }

  if (inspectedWeek != null) {
    const row = ledger[inspectedWeek - 1];
    mark(ctx, x(row.week), y(row.balance), 4, '#fff', COLORS.balance);
  }
}

export default function BalanceChart({ option, safety, locale }) {
  const { t, money } = locale;
  const frameRef = useRef(null);
  const canvasRef = useRef(null);
  const hintId = useId();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [week, setWeek] = useState(null);
  const current = week == null ? null : option.ledger[Math.min(week, option.ledger.length) - 1];

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const resize = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    resize.observe(frame);
    return () => resize.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (size.width) drawChart(canvasRef.current, size.width, size.height, option, safety, current?.week, locale);
  }, [size, option, safety, current, locale]);

  function inspectPointer(event) {
    if (!size.width) return;
    const { left, right } = chartScale(size.width, size.height, option.ledger, safety);
    const position = event.clientX - canvasRef.current.getBoundingClientRect().left;
    const fraction = (position - left) / (right - left);
    const index = Math.min(option.ledger.length - 1, Math.max(0, Math.round(fraction * (option.ledger.length - 1))));
    setWeek(index + 1);
  }

  function inspectKeyboard(event) {
    const last = option.ledger.length;
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      setWeek(event.key === 'Home' ? 1 : last);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const step = event.key === 'ArrowRight' ? 1 : -1;
      setWeek(week == null ? 1 : Math.max(1, Math.min(last, week + step)));
    } else if (event.key === 'Escape') {
      setWeek(null);
    }
  }

  return (
    <>
      <div className="chart-frame" ref={frameRef}>
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="img"
          aria-label={t('chartLabel', { weeks: option.ledger.length, amount: money(option.low.balance) })}
          aria-describedby={hintId}
          onPointerDown={inspectPointer}
          onPointerMove={event => event.pointerType === 'mouse' && inspectPointer(event)}
          onPointerLeave={event => event.pointerType === 'mouse' && setWeek(null)}
          onKeyDown={inspectKeyboard}
          onBlur={() => setWeek(null)}
        />
      </div>
      <p id={hintId} className="sr-only">{t('chartHint')}</p>
      <div className="chart-detail" aria-live="polite">
        {current ? (
          <>
            <strong>{t('week', { week: current.week })} · {money(current.balance)}</strong>
            <span>{t('chartFlows', { inflow: money(current.inflow), outflow: money(current.outflow) })}</span>
          </>
        ) : (
          <>
            <span className="chart-key"><i /> {t('weekEndCash')}</span>
            <span className="chart-key safe-key"><i /> {t('safety')}</span>
            {option.gap && <span className="chart-key gap-key"><i /> {t('firstGap')}</span>}
          </>
        )}
      </div>
    </>
  );
}
