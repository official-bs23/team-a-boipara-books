import { NoticeBell } from '../features/notices/notice-bell';
import { Outlet } from 'react-router-dom';
import { useLanguage } from '../lib/language';
import { usePhone } from '../lib/use-phone';
import { Button } from '../ui/button';
import { Account, Who } from './account';
import { BookMark } from './book-mark';
import { LanguageSwitch } from './language-switch';
import { Menu } from './menu';
import { screensFor } from './screens';
import { useMe, useSession } from './session';

/**
 * The frame around every page: brand and menu, who is signed in, and the page itself. The account is at the foot
 * of the side rail; a phone has no rail, so there it is in the bar.
 */
export function Layout() {
  const me = useMe();
  const { signOut } = useSession();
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
          {phone && <Who />}
          <NoticeBell />
          <LanguageSwitch />
          {phone && (
            <Button look="quiet" onClick={() => void signOut()}>
              {t('app.signOut')}
            </Button>
          )}
        </div>
        <main id="page" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
