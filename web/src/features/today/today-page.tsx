import { Link } from 'react-router-dom';
import { screensFor } from '../../app/screens';
import { useMe } from '../../app/session';
import { formatDay, todayInDhaka } from '../../lib/format';
import { useLanguage } from '../../lib/language';
import { Icon } from '../../ui/icon';

/** The first page of every role. Each unit adds its card here: check in, follow-ups due, leave to approve. */
export function TodayPage() {
  const me = useMe();
  const { language, t } = useLanguage();
  const others = screensFor(me.role).filter((screen) => screen.path !== '/');
  return (
    <>
      <p className="eyebrow">{formatDay(todayInDhaka(), language)}</p>
      <h1>{t('today.hello', { name: me.name })}</h1>
      {others.length > 0 && (
        <nav className="shortcuts" aria-label={t('today.go')}>
          {others.map(
            ({ path, menu }) =>
              menu && (
                <Link key={path} to={path} className="shortcut">
                  <Icon name={menu.icon} />
                  {t(menu.label)}
                </Link>
              ),
          )}
        </nav>
      )}
    </>
  );
}
