import { boundedNumber } from './forecast.js';

export function NumberField({ label, value, limits, unit, onChange }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="number-control">
        <input
          type="number"
          value={value}
          min={limits.min}
          max={limits.max}
          step={limits.step}
          inputMode={limits.step === 1 ? 'numeric' : 'decimal'}
          onChange={event => onChange(event.currentTarget.value)}
          onBlur={event => onChange(boundedNumber(event.currentTarget.value, limits))}
        />
        {unit && <span className="input-unit" aria-hidden="true">{unit}</span>}
      </span>
    </label>
  );
}

export function TextField({ label, value, onChange }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input type="text" value={value} maxLength={24} onChange={event => onChange(event.currentTarget.value)} />
    </label>
  );
}

export function SelectField({ label, value, options, onChange }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <select value={value} onChange={event => onChange(event.currentTarget.value)}>
        {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
}
