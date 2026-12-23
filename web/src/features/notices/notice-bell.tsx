import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useLanguage } from '../../lib/language';

export function NoticeBell() {
  const { t } = useLanguage();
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
      aria-label={count === null ? t('notices.title') : t('notices.unread', { count: String(count) })}
    >
      <span aria-hidden="true">🔔</span>{' '}
      {count === null ? t('notices.title') : t('notices.unread', { count: String(count) })}
    </Link>
  );
}
