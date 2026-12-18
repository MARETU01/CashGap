import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, ChartNoAxesCombined, ChevronDown, CircleAlert,
  CircleCheck, ClipboardList, Download, GitBranch, Info, Languages, Layers3, RotateCcw, ShieldCheck, SlidersHorizontal,
  Table2, Wallet, X,
} from 'lucide-react';
import BalanceChart from './BalanceChart.jsx';
import { chartCaption } from './chartCaption.js';
import { NumberField } from './Fields.jsx';
import Ledger from './Ledger.jsx';
import { forecast, LIMITS, MAX_WEEKS, OPTIONS, SAMPLE } from './forecast.js';
import { itemName, locales } from './i18n.js';

const ORDER_FIELDS = [
  ['amount', 'contractValue', 'currencyUnit', LIMITS.money],
  ['upfrontCost', 'outlay', 'currencyUnit', LIMITS.money],
  ['durationWeeks', 'duration', 'weekUnit', LIMITS.week],
  ['prepayPercent', 'prepay', null, LIMITS.percent],
  ['paymentTermDays', 'paymentTerm', 'dayUnit', LIMITS.days],
  ['plannedStartWeek', 'plannedStart', 'weekUnit', LIMITS.week],
];
const HINT_KEY = 'cashgap.hint-dismissed';
const LANGUAGE_KEY = 'cashgap.language';

function savedLanguage() {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved === 'en' || saved === 'zh-CN') return saved;
  } catch {
    // Some browsers disable storage for files opened directly from disk.
  }
  return document.documentElement.lang === 'en' ? 'en' : 'zh-CN';
}

function firstVisit() {
  try {
    return localStorage.getItem(HINT_KEY) !== 'yes';
  } catch {
    return true;
  }
}

function CashBadge({ icon: Icon, label, amount, variant }) {
  return (
    <div className={`cash-badge ${variant}`}>
      <span className="cash-icon"><Icon size={19} /></span>
      <span><span className="cash-label">{label}</span><strong>{amount}</strong></span>
    </div>
  );
}

function OrderCard({ order, timing, onEdit, locale }) {
  const { t, money } = locale;
  const titleId = `order-${order.id}-title`;
  return (
    <section className={`order-card order-${order.id.toLowerCase()}`} aria-labelledby={titleId}>
      <div className="order-heading">
        <span className="order-letter">{order.id}</span>
        <h3 id={titleId}>{t('orderName', { id: order.id, name: itemName(order, t) })}</h3>
      </div>
      <div className="order-fields">
        {ORDER_FIELDS.map(([field, label, unit, limits]) => (
          <NumberField key={field} label={t(label)} unit={unit ? t(unit) : '%'} limits={limits} value={order[field]} onChange={value => onEdit(order.id, field, value)} />
        ))}
      </div>
      <div className="order-tail">
        <CalendarDays size={15} />
        {timing.finalAmount > 0 ? (
          <>{t('tailExpected')} <strong>{t('week', { week: timing.tailWeek })}</strong><span className="dot-divider">·</span><strong>{money(timing.finalAmount)}</strong></>
        ) : t('noTail')}
        {timing.finalAmount > 0 && timing.tailWeek > MAX_WEEKS && <span className="outside-text">{t('afterHorizon')}</span>}
      </div>
    </section>
  );
}

function Status({ option, t }) {
  const feasible = option?.feasible;
  const Icon = feasible ? CircleCheck : CircleAlert;
  return <span className={`status ${feasible ? 'status-safe' : 'status-risk'}`}><Icon size={14} />{t(!option ? 'noStagger' : feasible ? 'feasible' : 'shortfall')}</span>;
}

function OutlayWarnings({ option, locale }) {
  return option?.laterOutlays.map(({ orderId, amount }) => (
    <p className="chart-note" key={orderId}>
      {locale.t('lateOutlay', { order: orderId, amount: locale.money(amount), max: MAX_WEEKS })}
    </p>
  ));
}

function ForecastChart({ data, option, selected, locale }) {
  const { t } = locale;
  return (
    <figure className="panel chart-panel">
      <div className="chart-heading">
        <h3>{t('chartHeading')}</h3>
        <span className="horizon-label"><CalendarDays size={15} /> {t('horizon', { weeks: data.horizon })}</span>
      </div>
      {option ? (
        <>
          <BalanceChart key={selected} option={option} safety={data.safety} locale={locale} />
          <figcaption>{chartCaption(data, selected, t)}</figcaption>
          {option.laterTails.map(tail => (
            <p className="chart-note" key={tail.orderId}>{t('lateTail', { order: tail.orderId, week: tail.week, max: MAX_WEEKS })}</p>
          ))}
          <OutlayWarnings option={option} locale={locale} />
        </>
      ) : (
        <div className="chart-empty">
          <span className="section-icon"><GitBranch size={23} /></span>
          <strong>{t('noStagger')}</strong>
          <p>{data.stagger.reason}</p>
        </div>
      )}
    </figure>
  );
}

function ForecastSummary({ option, label, horizon, stagger, locale }) {
  const { t, money, list } = locale;
  const gap = option?.gap;
  return (
    <section className="panel summary-panel" aria-labelledby="summary-title">
      <div className="summary-heading">
        <h3 id="summary-title">{t('summary')}</h3>
        <Status option={option} t={t} />
      </div>
      <p className="summary-copy" aria-live="polite">
        {option
          ? gap
            ? t('gapSummary', { option: label, week: gap.week, amount: money(gap.amount) })
            : t('safeSummary', { option: label, weeks: horizon })
          : stagger.reason}
      </p>
      {option && (
        <>
          <dl className="summary-metrics">
            <div>
              <dt>{t('lowest')}</dt>
              <dd className={option.low.balance < 0 ? 'risk-text' : ''}>{money(option.low.balance)} <small>{t('week', { week: option.low.week })}</small></dd>
            </div>
            <div>
              <dt>{t('firstGap')}</dt>
              <dd>{gap ? t('week', { week: gap.week }) : t('none')}</dd>
            </div>
            <div>
              <dt>{t('ending')}</dt>
              <dd>{money(option.ending)}</dd>
            </div>
          </dl>
          {gap && gap.outflows.length > 0 && <p className="summary-note"><ArrowDownRight size={16} /> {t('spending', { costs: list(gap.outflows.map(entry => entry.label)) })}</p>}
          {stagger && <p className="summary-note"><GitBranch size={16} /> {t('earliestStart', { week: stagger.start })}</p>}
        </>
      )}
    </section>
  );
}

function Negotiation({ values, t }) {
  return (
    <details className="panel disclosure">
      <summary>
        <span className="section-icon"><SlidersHorizontal size={18} /></span>
        <span className="disclosure-title">{t('negotiate')}</span>
        <ChevronDown className="summary-chevron" size={19} />
      </summary>
      <div className="negotiation-content">
        <div>
          <span>{t('minPrepay')}</span>
          <strong>{values.minPrepay == null ? t('prepayImpossible') : `${values.minPrepay}%`}</strong>
          <p>{t(values.minPrepay == null ? 'prepayImpossibleHint' : 'prepayHint')}</p>
        </div>
        <div>
          <span>{t('termLimit')}</span>
          <strong>{t(values.termIndependent ? 'termIndependent' : values.term == null ? 'termImpossible' : 'termDays', { days: values.term })}</strong>
          <p>{t('termHint')}</p>
        </div>
        <p className="negotiation-note">{t('negotiationNote')}</p>
      </div>
    </details>
  );
}

function Comparison({ data, scenario, selected, onSelect, locale }) {
  const { t, money } = locale;
  function downloadComparison() {
    const snapshot = {
      scenario,
      simulated: true,
      moneyUnit: 'CNY cents',
      horizon: data.horizon,
      currentCash: data.cash,
      safetyBalance: data.safety,
      outcomes: data.outcomes,
      stagger: { earliestStartWeek: data.stagger.start ?? null, reason: data.stagger.reason ?? null },
      negotiation: data.negotiation,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cashgap-comparison.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }

  return (
    <details className="panel disclosure">
      <summary>
        <span className="section-icon"><Table2 size={18} /></span>
        <span className="disclosure-title">{t('compare')}</span>
        <ChevronDown className="summary-chevron" size={19} />
      </summary>
      <div className="comparison-content">
        <div className="table-scroll" role="region" tabIndex={0} aria-label={t('compareRegion')}>
          <table>
            <caption className="sr-only">{t('compareCaption', { weeks: data.horizon })}</caption>
            <thead><tr>{['option', 'status', 'lowest', 'firstGap', 'gapAmount', 'ending'].map(column => (
              <th key={column} scope="col">{t(column)}</th>
            ))}</tr></thead>
            <tbody>
              {OPTIONS.map(id => {
                const option = data.outcomes[id];
                return (
                  <tr key={id} className={option?.feasible ? 'feasible-row' : 'risk-row'}>
                    <th scope="row">
                      <button className="option-link" type="button" aria-pressed={selected === id} onClick={() => onSelect(id)}>{t(`option_${id}`)}<ArrowRight size={14} /></button>
                      {id === 'stagger' && data.stagger.start && <small>{t('earliestStart', { week: data.stagger.start })}</small>}
                    </th>
                    <td>
                      <Status option={option} t={t} />
                      <OutlayWarnings option={option} locale={locale} />
                    </td>
                    <td>{option ? money(option.low.balance) : '—'}</td>
                    <td>{option?.gap ? t('week', { week: option.gap.week }) : option ? t('none') : '—'}</td>
                    <td>{option ? money(option.gap?.amount ?? 0) : '—'}</td>
                    <td>{option ? money(option.ending) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="comparison-footer">
          {!data.stagger.start && <p className="comparison-note"><Info size={16} />{data.stagger.reason}</p>}
          <button type="button" className="text-button comparison-download" onClick={downloadComparison}><Download size={15} /> {t('export')}</button>
        </div>
      </div>
    </details>
  );
}

export default function App() {
  const [input, setInput] = useState(() => structuredClone(SAMPLE));
  const [language, setLanguage] = useState(savedLanguage);
  const [scenario, setScenario] = useState('baseline');
  const [selected, setSelected] = useState('a');
  const [hint, setHint] = useState(firstVisit);
  const dialogRef = useRef(null);
  const conclusionRef = useRef(null);
  const locale = locales[language];
  const { t, money } = locale;
  const nextLanguage = language === 'en' ? 'zh-CN' : 'en';
  const nextLanguageLabel = nextLanguage === 'en' ? 'English' : '简体中文';
  const conservative = scenario === 'conservative';
  const data = useMemo(() => forecast(input, conservative, language), [input, conservative, language]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t('title');
    document.querySelector('meta[name="description"]')?.setAttribute('content', t('description'));
    try {
      localStorage.setItem(LANGUAGE_KEY, language);
    } catch {
      // The language still applies to this visit when browser storage is unavailable.
    }
  }, [language, t]);

  function dismissHint() {
    setHint(false);
    try {
      localStorage.setItem(HINT_KEY, 'yes');
    } catch {
      // Dismissal still applies to this visit when browser storage is unavailable.
    }
  }

  function editOrder(id, field, value) {
    setInput(previous => ({
      ...previous,
      orders: previous.orders.map(order => order.id === id ? { ...order, [field]: value } : order),
    }));
  }

  function resetSample() {
    setInput(structuredClone(SAMPLE));
    setScenario('baseline');
    setSelected('a');
  }

  function showComparisonOption(id) {
    setSelected(id);
    conclusionRef.current.focus({ preventScroll: true });
    conclusionRef.current.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  return (
    <>
      <header className="site-header">
        <div className="shell topbar">
          <div className="brand"><span className="brand-mark"><ChartNoAxesCombined size={21} strokeWidth={2.35} /></span><span>Cash<span>Gap</span></span></div>
          <a
            className="github-link"
            href="https://github.com/MARETU01/CashGap"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('githubLink')}
            title={t('githubLink')}
          >
            GitHub <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <button type="button" className="secondary-button language-switch" aria-label={t('switchLanguage', { language: nextLanguageLabel })} onClick={() => setLanguage(nextLanguage)}>
            <Languages size={17} /> <span lang={nextLanguage}>{nextLanguageLabel}</span>
          </button>
          <div className="header-actions">
            <div className="scenario-actions">
              <div className="scenario-control">
                <Layers3 size={16} className="scenario-icon" />
                <select aria-label={t('scenario')} title={t(conservative ? 'delayedReceipts' : 'studio')} value={scenario} onChange={event => setScenario(event.target.value)}>
                  <option value="baseline">{t('baseline')}</option>
                  <option value="conservative">{t('conservative')}</option>
                </select>
                <ChevronDown size={15} className="scenario-chevron" />
              </div>
              <button type="button" className="secondary-button preset-trigger" onClick={resetSample}><RotateCcw size={16} /> {t('loadSample')}</button>
            </div>
            <button type="button" className="primary-button ledger-trigger" onClick={() => dialogRef.current.showModal()}><ClipboardList size={17} /> {t('ledger')}</button>
          </div>
        </div>
      </header>

      <main className="shell main-content">
        <div className="page-heading">
          <div className="intro">
            <p>{t('studio')}</p>
            <h1>{t('heading')}</h1>
          </div>
          <div className="cash-badges" aria-label={t('ledgerSnapshot')}>
            <CashBadge icon={Wallet} variant="cash-current" label={t('cash')} amount={money(data.cash)} />
            <CashBadge icon={ShieldCheck} variant="cash-safety" label={t('safety')} amount={money(data.safety)} />
          </div>
        </div>

        {hint && (
          <div className="first-hint">
            <Info size={17} />
            <p>{t('hint')}</p>
            <button type="button" className="icon-button" aria-label={t('closeHint')} onClick={dismissHint}><X size={17} /></button>
          </div>
        )}

        <section className="orders-section" aria-labelledby="orders-title">
          <div className="section-heading">
            <h2 id="orders-title">{t('orders')}</h2>
            <p>{t('outlayHint')}</p>
          </div>
          <div className="order-grid">
            {input.orders.map(order => <OrderCard key={order.id} order={order} timing={data.timings[order.id]} onEdit={editOrder} locale={locale} />)}
          </div>
        </section>

        <section className="results-section" aria-labelledby="forecast-title" tabIndex={-1} ref={conclusionRef}>
          <div className="section-heading results-heading">
            <h2 id="forecast-title">{t('forecast')}</h2>
            <div className="option-controls" role="group" aria-label={t('viewOptions')}>
              {OPTIONS.map(id => (
                <button key={id} type="button" aria-pressed={id === selected} onClick={() => setSelected(id)}>{t(`option_${id}`)}</button>
              ))}
            </div>
          </div>
          <div className="forecast-grid">
            <ForecastChart data={data} option={data.outcomes[selected]} selected={selected} locale={locale} />
            <ForecastSummary
              option={data.outcomes[selected]}
              label={t(`option_${selected}`)}
              horizon={data.horizon}
              stagger={selected === 'stagger' ? data.stagger : null}
              locale={locale}
            />
          </div>
          <div className="disclosures">
            <Comparison data={data} scenario={scenario} selected={selected} onSelect={showComparisonOption} locale={locale} />
            <Negotiation values={data.negotiation} t={t} />
          </div>
        </section>
        <footer className="site-footer"><Info size={15} /> {t('footer')}</footer>
      </main>
      <Ledger dialogRef={dialogRef} input={input} setInput={setInput} conservative={conservative} onReset={resetSample} t={t} />
    </>
  );
}
