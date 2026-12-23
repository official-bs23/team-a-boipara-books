import { CSSProperties, KeyboardEvent, ReactNode, useId, useState } from 'react';
import { formatNumber, formatPercent } from '../lib/format';
import { useLanguage } from '../lib/language';
import { Person } from './person';

/** How long a mark is, from 0 to 1, for the style sheet. */
const share = (value: number, most: number) => ({ '--share': most > 0 ? value / most : 0 }) as CSSProperties;

interface ChoiceProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange(value: T): void;
}

/** A few choices beside each other, of which one is on. */
export function Choice<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset className="choice">
      <legend className="for-screen-readers">{label}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export interface Column {
  key: string;
  /** The name under the column, such as "Dec". */
  short: string;
  value: number;
  /** The number above the column, such as "63.8K". */
  valueShort: string;
  /** The column in words, for a screen reader. */
  words: string;
  tip: ReactNode;
}

/** Columns over time. Each one is a radio button, so arrow keys, touch and a mouse all choose a column. */
export function Columns(props: { label: string; columns: Column[]; chosen: string; onChoose(key: string): void }) {
  const { label, columns, chosen, onChoose } = props;
  const name = useId();
  const [tipOff, setTipOff] = useState(false);
  const most = Math.max(...columns.map((column) => column.value));
  const hideTip = (event: KeyboardEvent) => event.key === 'Escape' && setTipOff(true);
  return (
    <fieldset className={tipOff ? 'columns-chart tip-off' : 'columns-chart'} onKeyDown={hideTip}>
      <legend className="for-screen-readers">{label}</legend>
      {columns.map((column) => (
        <label key={column.key} className="column" onPointerEnter={() => setTipOff(false)}>
          <input
            type="radio"
            name={name}
            checked={column.key === chosen}
            onChange={() => onChoose(column.key)}
            onFocus={() => setTipOff(false)}
          />
          <span className="for-screen-readers">{column.words}</span>
          <span className="column-plot" aria-hidden="true">
            <span className="column-value">{column.valueShort}</span>
            <span className="column-bar" style={share(column.value, most)} />
          </span>
          <span className="column-name" aria-hidden="true">
            {column.short}
          </span>
          <span className="tip" aria-hidden="true">
            {column.tip}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export interface Part {
  key: 'won' | 'open' | 'lost';
  label: string;
  value: number;
}

const RADIUS = 42;
const AROUND = 2 * Math.PI * RADIUS;
const GAP = 2.5;

/** One whole in parts. The list beside the ring holds every number, so the ring itself is only for the eye. */
export function Ring({ parts, unit, empty }: { parts: Part[]; unit: string; empty: string }) {
  const { language } = useLanguage();
  const [near, setNear] = useState<Part['key'] | null>(null);
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  if (total === 0) return <p>{empty}</p>;
  const drawn = parts.filter((part) => part.value > 0);
  const percent = (value: number) => formatPercent(value / total, language);
  const start = (index: number) => drawn.slice(0, index).reduce((sum, part) => sum + part.value, 0) / total;
  const look = (key: Part['key']) => `part-${key}${near && near !== key ? ' part-far' : ''}`;
  const centre = drawn.find((part) => part.key === near);
  return (
    <div className="ring" onPointerLeave={() => setNear(null)}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {drawn.map((part, index) => {
          const length = (part.value / total) * AROUND - (drawn.length > 1 ? GAP : 0);
          return (
            <circle
              key={part.key}
              className={look(part.key)}
              cx="50"
              cy="50"
              r={RADIUS}
              strokeDasharray={`${length} ${AROUND - length}`}
              strokeDashoffset={-start(index) * AROUND}
              onPointerEnter={() => setNear(part.key)}
            />
          );
        })}
        <text x="50" y="53" className="ring-total">
          {centre ? percent(centre.value) : formatNumber(total, language)}
        </text>
        <text x="50" y="66" className="ring-unit">
          {centre ? centre.label : unit}
        </text>
      </svg>
      <ul className="legend">
        {parts.map((part) => (
          <li key={part.key} className={look(part.key)} onPointerEnter={() => setNear(part.key)}>
            <span className="legend-mark" aria-hidden="true" />
            <span className="legend-name">{part.label}</span>
            <strong>{formatNumber(part.value, language)}</strong>
            <span className="legend-share">{percent(part.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One bar for each person, with the number at its end. */
export function PeopleBars({ rows }: { rows: { id: string; name: string; value: number; valueText: string }[] }) {
  const most = Math.max(...rows.map((row) => row.value));
  return (
    <ul className="bars">
      {rows.map((row) => (
        <li key={row.id} className="bar-row">
          <Person name={row.name} />
          <span className="bar-value">{row.valueText}</span>
          <span className="bar-track" aria-hidden="true">
            <span className="bar-fill" style={share(row.value, most)} />
          </span>
        </li>
      ))}
    </ul>
  );
}
