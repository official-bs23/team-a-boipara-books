import { useLanguage } from '../lib/language';
import { Icon } from '../ui/icon';
import { PersonMark } from '../ui/person';
import { useMe, useSession } from './session';

/** The name and the role of the person who is signed in. */
export function Who() {
  const me = useMe();
  const { t } = useLanguage();
  return (
    <p className="who">
      <strong>{me.name}</strong> <span className="who-role">{t(`role.${me.role}`)}</span>
    </p>
  );
}

/** Who is signed in, and the way out, at the foot of the side rail. */
export function Account() {
  const me = useMe();
  const { signOut } = useSession();
  const { t } = useLanguage();
  return (
    <div className="account" role="group" aria-label={t('app.account')}>
      <div className="account-person">
        <PersonMark name={me.name} />
        <Who />
      </div>
      <button type="button" className="menu-link" onClick={() => void signOut()}>
        <Icon name="signOut" />
        {t('app.signOut')}
      </button>
    </div>
  );
}
