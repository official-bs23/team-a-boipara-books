import { useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { formatDay, todayInDhaka } from '../../lib/format';
import { useLanguage } from '../../lib/language';
import { useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Loaded } from '../../ui/loaded';

interface Leave {
  employee: { name: string };
  start_on: string;
  end_on: string;
  days: number;
  status: string;
}
export function LeaveLetterPage() {
  const { id } = useParams();
  const { language, t } = useLanguage();
  const leave = useLoad(`letter-${id}`, () => api.get<Leave>(`/leave-requests/${id}`));
  return (
    <>
      <h1>{t('letter.title')}</h1>
      <Loaded from={leave}>
        {(item) =>
          item.status === 'approved' ? (
            <>
              <p>
                <strong>{t('letter.shop')}</strong>
              </p>
              <p>{t('letter.date', { date: formatDay(todayInDhaka(), language) })}</p>
              <p>
                {t('letter.message', {
                  name: item.employee.name,
                  start: formatDay(item.start_on, language),
                  end: formatDay(item.end_on, language),
                  days: new Intl.NumberFormat(language === 'bn' ? 'bn-BD' : 'en-GB').format(item.days),
                })}
              </p>
              <p>
                ________________________
                <br />
                {t('letter.signature')}
              </p>
              <div className="no-print">
                <Button onClick={() => window.print()}>{t('report.print')}</Button>
              </div>
            </>
          ) : (
            <p>{t('letter.notApproved')}</p>
          )
        }
      </Loaded>
    </>
  );
}
