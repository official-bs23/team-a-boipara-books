import { NoticeBell } from '../features/notices/notice-bell';
import { Outlet } from 'react-router-dom';
import { useLanguage } from '../lib/language';
import { Button } from '../ui/button';
import { BookMark } from './book-mark';
import { LanguageSwitch } from './language-switch';
import { Menu } from './menu';
import { screensFor } from './screens';
import { useMe, useSession } from './session';

/** The frame around every page: brand and menu, who is signed in, and the page itself. */
export function Layout() {
  const me = useMe();
  const { signOut } = useSession();
  const { t } = useLanguage();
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
      </header>
      <div className="desk">
        <div className="bar" role="region" aria-label={t('app.account')}>
          <p className="who">
            <strong>{me.name}</strong> <span>{t(`role.${me.role}`)}</span>
          </p>
          <NoticeBell />
          <LanguageSwitch />
          <Button look="quiet" onClick={() => void signOut()}>
            {t('app.signOut')}
          </Button>
        </div>
        <main id="page" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
