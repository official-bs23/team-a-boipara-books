import { ReactElement } from 'react';
import { EmployeesPage } from '../features/employees/employees-page';
import { SettingsPage } from '../features/settings/settings-page';
import { TodayPage } from '../features/today/today-page';
import { LabelKey } from '../lib/labels';
import { IconName } from '../ui/icon';
import { Role } from './session';

export interface Screen {
  path: string;
  roles: Role[];
  page: ReactElement;
  /** Left out for a page that is opened from another page, such as one customer. */
  menu?: { label: LabelKey; icon: IconName };
}

const EVERYONE: Role[] = ['owner', 'manager', 'salesperson', 'staff'];

/**
 * Every page, who may open it and its place in the menu. Add a page here and it appears in the menu
 * of its roles; on a phone the first four go in the bottom bar and the rest behind "More".
 */
export const SCREENS: Screen[] = [
  { path: '/', roles: EVERYONE, page: <TodayPage />, menu: { label: 'nav.today', icon: 'today' } },
  {
    path: '/employees',
    roles: ['owner'],
    page: <EmployeesPage />,
    menu: { label: 'nav.employees', icon: 'employees' },
  },
  { path: '/settings', roles: ['owner'], page: <SettingsPage />, menu: { label: 'nav.settings', icon: 'settings' } },
];

export const screensFor = (role: Role): Screen[] => SCREENS.filter((screen) => screen.roles.includes(role));
