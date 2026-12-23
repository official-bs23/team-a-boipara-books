import { Link } from 'react-router-dom';
import { useLanguage } from '../lib/language';
import { usePopup } from '../lib/use-popup';
import { Icon } from '../ui/icon';
import { PersonMark } from '../ui/person';
import { useMe, useSession } from './session';

const MENU = 'account-menu';

function AccountMenu({ onClose }: { onClose(): void }) {
  const me = useMe();
  const { signOut } = useSession();
  const { language, setLanguage, t } = useLanguage();
  const other = language === 'en' ? 'bn' : 'en';
  const changeLanguage = () => {
    setLanguage(other);
    onClose();
  };
  return (
    <div className="account-menu" id={MENU}>
      <p className="account-email">{me.email}</p>
      <ul>
        <li>
          <Link className="account-item" to="/notices" onClick={onClose}>
            <Icon name="bell" />
            {t('notices.title')}
          </Link>
        </li>
        <li>
          <button type="button" className="account-item" onClick={changeLanguage}>
            <Icon name="language" />
            {t('app.language')} <span lang={other}>{t('app.otherLanguage')}</span>
          </button>
        </li>
        <li>
          <button type="button" className="account-item" onClick={() => void signOut()}>
            <Icon name="signOut" />
            {t('app.signOut')}
          </button>
        </li>
      </ul>
    </div>
  );
}

/** Who is signed in. The button opens the menu with the way out. */
export function Account() {
  const me = useMe();
  const { t } = useLanguage();
  const { open, toggle, close, box, button, onBlur } = usePopup();
  const closeAndReturn = () => {
    close();
    button.current?.focus();
  };
  return (
    <div className="account" role="group" aria-label={t('app.account')} ref={box} onBlur={onBlur}>
      <button
        ref={button}
        type="button"
        className="account-button"
        aria-expanded={open}
        aria-controls={open ? MENU : undefined}
        onClick={toggle}
      >
        <PersonMark name={me.name} />
        <span className="who">
          <strong>{me.name}</strong> <span className="who-role">{t(`role.${me.role}`)}</span>
        </span>
        <span className="account-arrow">
          <Icon name="open" />
        </span>
      </button>
      {open && <AccountMenu onClose={closeAndReturn} />}
    </div>
  );
}
