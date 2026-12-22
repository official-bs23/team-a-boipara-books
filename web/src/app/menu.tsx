import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useLanguage } from '../lib/language';
import { Icon } from '../ui/icon';
import { Screen } from './screens';

const IN_BOTTOM_BAR = 4;

/** The menu of this person's role: a side rail on a computer, a bottom bar on a phone. */
export function Menu({ screens }: { screens: Screen[] }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const entries = screens.flatMap(({ path, menu }) => (menu ? [{ path, ...menu }] : []));

  return (
    <nav className={open ? 'menu menu-open' : 'menu'} aria-label={t('app.menu')}>
      {entries.map(({ path, label, icon }, index) => (
        <NavLink
          key={path}
          to={path}
          end={path === '/'}
          className={index < IN_BOTTOM_BAR ? 'menu-link' : 'menu-link menu-extra'}
          onClick={() => setOpen(false)}
        >
          <Icon name={icon} />
          {t(label)}
        </NavLink>
      ))}
      {entries.length > IN_BOTTOM_BAR && (
        <button type="button" className="menu-link menu-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="more" />
          {t('app.more')}
        </button>
      )}
    </nav>
  );
}
