import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatNumber } from '../lib/format';
import { useLanguage } from '../lib/language';

interface Props {
  label: string;
  value: number;
  /** `act` when a number above zero asks for something to be done. */
  tone?: 'plain' | 'act';
}

/** One number with its name; the name comes first for a screen reader, the number first for the eye. */
export function Stat({ label, value, tone = 'plain' }: Props) {
  const { language } = useLanguage();
  return (
    <span className={tone === 'act' && value > 0 ? 'stat stat-act' : 'stat'}>
      <span className="stat-label">
        {label}
        <span className="for-screen-readers">: </span>
      </span>
      <span className="stat-value">{formatNumber(value, language)}</span>
    </span>
  );
}

/** A tile that opens the page behind its numbers. */
export function StatLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="card stat-link">
      {children}
    </Link>
  );
}
