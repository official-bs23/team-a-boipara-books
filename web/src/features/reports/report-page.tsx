import { useState } from 'react';
import { useMe } from '../../app/session';
import { api } from '../../lib/api';
import { formatMonth, formatNumber, formatTaka, todayInDhaka } from '../../lib/format';
import { labelValue } from '../../lib/label-value';
import { useLanguage } from '../../lib/language';
import { useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Field } from '../../ui/field';
import { Loaded } from '../../ui/loaded';
import { Person } from '../../ui/person';
import { Stat } from '../../ui/stat';
import { Table } from '../../ui/table';

interface Numbers {
  won_count: number;
  won_value: number;
  lost_count: number;
  lost_by_reason: Record<string, number>;
  open_count: number;
}
interface Report {
  month: string;
  rows: (Numbers & { employee: { id: string; name: string } })[];
  unowned: Numbers | null;
  team: Numbers | null;
}

export function ReportPage() {
  const me = useMe();
  const { language, t } = useLanguage();
  const [month, setMonth] = useState(() => todayInDhaka().slice(0, 7));
  const report = useLoad(`report-${month}`, () => api.get<Report>(`/reports/enquiries?month=${month}`));
  return (
    <>
      <h1>{t('nav.report')}</h1>
      <div className="no-print toolbar">
        <Field
          label={t('report.month')}
          type="month"
          required
          max={todayInDhaka().slice(0, 7)}
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
        <Button onClick={() => window.print()}>{t('report.print')}</Button>
      </div>
      <Loaded from={report}>
        {(data) => {
          const rows = data.rows.map((r) => ({ ...r, id: r.employee.id, name: r.employee.name }));
          if (me.role !== 'salesperson' && data.unowned)
            rows.push({
              ...data.unowned,
              id: 'unowned',
              name: t('report.unowned'),
              employee: { id: 'unowned', name: '' },
            });
          if (me.role !== 'salesperson' && data.team)
            rows.push({ ...data.team, id: 'team', name: t('report.team'), employee: { id: 'team', name: '' } });
          return (
            <>
              <h2>{formatMonth(data.month, language)}</h2>
              {data.team && (
                <div className="card stat-row">
                  <Stat label={t('report.won')} value={data.team.won_count} />
                  <Stat label={t('report.open')} value={data.team.open_count} />
                  <Stat label={t('report.lost')} value={data.team.lost_count} />
                </div>
              )}
              <Table
                caption={t('nav.report')}
                rows={rows}
                rowKey={(r) => r.id}
                columns={[
                  {
                    header: t('hr.employee'),
                    cell: (r) => (r.employee.name ? <Person name={r.name} /> : <strong>{r.name}</strong>),
                  },
                  { header: t('report.won'), cell: (r) => formatNumber(r.won_count, language) },
                  { header: t('report.value'), kind: 'short', cell: (r) => formatTaka(r.won_value, language) },
                  {
                    header: t('report.lost'),
                    cell: (r) => (
                      <>
                        {formatNumber(r.lost_count, language)}
                        {Object.entries(r.lost_by_reason).map(([reason, count]) => (
                          <div key={reason}>
                            {labelValue('value', reason, language)}: {formatNumber(count, language)}
                          </div>
                        ))}
                      </>
                    ),
                  },
                  { header: t('report.open'), cell: (r) => formatNumber(r.open_count, language) },
                ]}
              />
            </>
          );
        }}
      </Loaded>
    </>
  );
}
