import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { formatNumber } from '../../lib/format';
import { useLanguage } from '../../lib/language';
import { usePopup } from '../../lib/use-popup';
import { Icon } from '../../ui/icon';
import { noticesChanged, useNoticesChanged } from './notice';
import { NoticePanel } from './notice-panel';

const CHECK_EVERY_MS = 30_000;
const PANEL = 'notice-panel';

/** My unread notices: asked for every half minute while the page is in view, and when I come back to it. */
function useUnreadCount() {
  const [count, setCount] = useState<number | null>(null);
  const [arrived, setArrived] = useState(false);
  const known = useRef<number | null>(null);
  const check = useCallback(async () => {
    const answer = await api.get<{ unread_count: number }>('/notifications/unread-count').catch(() => null);
    const before = known.current;
    known.current = answer?.unread_count ?? null;
    setCount(known.current);
    const more = before !== null && known.current !== null && known.current > before;
    setArrived(more);
    if (more) noticesChanged();
  }, []);
  useNoticesChanged(() => void check());
  useEffect(() => {
    const checkInView = () => {
      if (document.visibilityState === 'visible') void check();
    };
    void check();
    const timer = window.setInterval(checkInView, CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', checkInView);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkInView);
    };
  }, [check]);
  return { count, arrived };
}

export function NoticeBell() {
  const { language, t } = useLanguage();
  const { count, arrived } = useUnreadCount();
  const { open, toggle, close, box, button, onBlur } = usePopup();
  return (
    <div className="bell-box" ref={box} onBlur={onBlur}>
      <button
        ref={button}
        type="button"
        className="bell"
        title={t('notices.title')}
        aria-label={count === null ? t('notices.title') : t('notices.unread', { count })}
        aria-expanded={open}
        aria-controls={open ? PANEL : undefined}
        onClick={toggle}
      >
        <Icon name="bell" />
        {count !== null && count > 0 && <span className="bell-count">{formatNumber(count, language)}</span>}
      </button>
      <span className="for-screen-readers" aria-live="polite">
        {arrived && t('notices.arrived')}
      </span>
      {open && <NoticePanel id={PANEL} onClose={close} />}
    </div>
  );
}
