import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useMe } from '../../app/session';
import { formatDateTime } from '../../lib/format';
import { useLanguage } from '../../lib/language';
import { Icon } from '../../ui/icon';
import { describe, markRead, NoticeRow } from './notice';

interface Props {
  notice: NoticeRow;
  /** Runs when the notice is opened, for example to close the panel. */
  onOpen?(): void;
  children?: ReactNode;
}

/** One notice. Opening it marks it as read and goes to the order or the leave it is about. */
export function NoticeItem({ notice, onOpen, children }: Props) {
  const { language, t } = useLanguage();
  const { icon, text, why, orders, to } = describe(notice, useMe(), t, language);
  const open = () => {
    // The page opens in any case; a notice that could not be marked simply stays unread.
    if (!notice.read_at) markRead(notice.id).catch(() => undefined);
    onOpen?.();
  };
  return (
    <li className={notice.read_at ? 'notice-item' : 'notice-item notice-new'}>
      <span className="notice-icon">
        <Icon name={icon} />
      </span>
      <div className="notice-body">
        <p>
          <Link to={to} onClick={open}>
            {text}
          </Link>
          {!notice.read_at && <span className="for-screen-readers"> ({t('notices.new')})</span>}
        </p>
        {why && <p className="notice-why">{why}</p>}
        {orders.length > 0 && (
          <ul>
            {orders.map((title, index) => (
              <li key={index}>{title}</li>
            ))}
          </ul>
        )}
        <p className="timeline-when">{formatDateTime(notice.created_at, language)}</p>
      </div>
      {children}
    </li>
  );
}
