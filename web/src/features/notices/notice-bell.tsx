import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { formatNumber } from '../../lib/format';
import { useLanguage } from '../../lib/language';
import { Icon } from '../../ui/icon';

export function NoticeBell() {
  const { language, t } = useLanguage();
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    const update = () => {
      void api
        .get<{ unread_count: number }>('/notifications/unread-count')
        .then((answer) => {
          if (active) setCount(answer.unread_count);
        })
        .catch(() => {
          if (active) setCount(null);
        });
    };
    update();
    const timer = window.setInterval(update, 30_000);
    window.addEventListener('notices-changed', update);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('notices-changed', update);
    };
  }, []);
  return (
    <Link
      to="/notices"
      className="bell"
      title={t('notices.title')}
      aria-label={count === null ? t('notices.title') : t('notices.unread', { count })}
    >
      <Icon name="bell" />
      {count !== null && count > 0 && <span className="bell-count">{formatNumber(count, language)}</span>}
    </Link>
  );
}
