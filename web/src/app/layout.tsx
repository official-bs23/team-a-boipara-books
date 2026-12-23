import { NoticeBell } from '../features/notices/notice-bell';
import { Outlet } from 'react-router-dom';
import { useLanguage } from '../lib/language';
import { usePhone } from '../lib/use-phone';
import { Account } from './account';
import { BookMark } from './book-mark';
import { LanguageSwitch } from './language-switch';
import { Menu } from './menu';
import { screensFor } from './screens';
import { useMe } from './session';

/**
 * The frame around every page: brand and menu, who is signed in, and the page itself. The account is at the foot
 * of the side rail; a phone has no rail, so there it is in the bar.
 */
export function Layout() {
  const me = useMe();
  const { t } = useLanguage();
  const phone = usePhone();
  return (
    <div className="frame">
      <a className="skip" href="#page">
        {t('app.skip')}
      </a>
      <header className="spine">
        <p className="brand">
          <BookMark />
          {t('app.name')}
        </p>
        <Menu screens={screensFor(me.role)} />
        {!phone && <Account />}
      </header>
      <div className="desk">
        <div className="bar" role="region" aria-label={t('app.tools')}>
          {phone && <Account />}
          <NoticeBell />
          <LanguageSwitch />
        </div>
        <main id="page" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
