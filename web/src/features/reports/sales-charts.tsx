import { useState } from 'react';
import { formatMonth, formatMonthShort, formatShort, formatTaka, todayInDhaka } from '../../lib/format';
import { useLanguage } from '../../lib/language';
import { useLoad } from '../../lib/use-load';
import { Choice, Columns, PeopleBars, Ring } from '../../ui/charts';
import { Loaded } from '../../ui/loaded';
import { monthsUpTo, Numbers, readReport, Report } from './report';

type Measure = 'value' | 'orders';

const NOTHING: Numbers = { won_count: 0, won_value: 0, lost_count: 0, lost_by_reason: {}, open_count: 0 };
const MONTHS_SHOWN = 6;

/** The team's numbers, or their own for a salesperson. */
const totals = (report?: Report): Numbers => report?.team ?? report?.rows[0] ?? NOTHING;

/** Six months of won orders. Choosing a column changes the headline, the ring and the bars to that month. */
export function SalesCharts({ month, onMonth }: { month: string; onMonth(month: string): void }) {
  const { t } = useLanguage();
  const thisMonth = todayInDhaka().slice(0, 7);
  const recent = monthsUpTo(thisMonth, MONTHS_SHOWN);
  // An emptied month field gives '': keep the recent months then.
  const months = !month || recent.includes(month) ? recent : monthsUpTo(month, MONTHS_SHOWN);
  const reports = useLoad(`sales-${months[0]}`, () => Promise.all(months.map(readReport)));
  const [measure, setMeasure] = useState<Measure>('value');
  return (
    <section className="card sales no-print">
      <div className="sales-head">
        <h2>{t('chart.title')}</h2>
        <Choice<Measure>
          label={t('chart.show')}
          value={measure}
          onChange={setMeasure}
          options={[
            { value: 'value', label: t('chart.taka') },
            { value: 'orders', label: t('chart.orders') },
          ]}
        />
      </div>
      <Loaded from={reports}>
        {(loaded) => <Charts reports={loaded} month={month} onMonth={onMonth} measure={measure} />}
      </Loaded>
    </section>
  );
}

interface ChartsProps {
  reports: Report[];
  month: string;
  onMonth(month: string): void;
  measure: Measure;
}

function Charts({ reports, month, onMonth, measure }: ChartsProps) {
  const { language, t } = useLanguage();
  const at = Math.max(
    reports.findIndex((report) => report.month === month),
    0,
  );
  const report = reports[at];
  const chosen = totals(report);
  const read = (numbers: Numbers) => (measure === 'value' ? numbers.won_value : numbers.won_count);
  const say = (value: number) => (measure === 'value' ? formatTaka(value, language) : t('chart.won', { count: value }));
  const people = report.rows.map((row) => ({ ...row, id: row.employee.id, name: row.employee.name }));
  if (report.unowned?.won_count)
    people.push({ ...people[0], ...report.unowned, id: 'none', name: t('report.unowned') });
  return (
    <div className={report.team ? 'sales-body' : 'sales-body sales-own'}>
      <div className="sales-months">
        <p className="headline" aria-live="polite">
          <span className="headline-number">{say(read(chosen))}</span>{' '}
          <span>
            {t(report.month === todayInDhaka().slice(0, 7) ? 'chart.soFar' : 'chart.inMonth', {
              month: formatMonth(report.month, language),
            })}
          </span>
        </p>
        <Columns
          label={t('chart.chooseMonth')}
          chosen={report.month}
          onChoose={onMonth}
          columns={reports.map((item) => {
            const numbers = totals(item);
            const name = formatMonth(item.month, language);
            return {
              key: item.month,
              short: formatMonthShort(item.month, language),
              value: read(numbers),
              valueShort: formatShort(read(numbers), language),
              words: `${name}: ${say(read(numbers))}`,
              tip: (
                <>
                  <strong>{formatTaka(numbers.won_value, language)}</strong>
                  <span>{t('chart.won', { count: numbers.won_count })}</span>
                  <span>{t('chart.lost', { count: numbers.lost_count })}</span>
                  <span className="tip-name">{name}</span>
                </>
              ),
            };
          })}
        />
      </div>
      <div className="sales-part">
        <h3>{t('chart.results')}</h3>
        <Ring
          unit={t('chart.enquiries')}
          empty={t('chart.none')}
          parts={[
            { key: 'won', label: t('report.won'), value: chosen.won_count },
            { key: 'open', label: t('report.open'), value: chosen.open_count },
            { key: 'lost', label: t('report.lost'), value: chosen.lost_count },
          ]}
        />
      </div>
      {report.team && (
        <div className="sales-part">
          <h3>{t('chart.people')}</h3>
          <PeopleBars
            rows={people.map((row) => ({
              id: row.id,
              name: row.name,
              value: read(row),
              valueText:
                measure === 'value' ? formatTaka(row.won_value, language) : formatShort(row.won_count, language),
            }))}
          />
        </div>
      )}
    </div>
  );
}
