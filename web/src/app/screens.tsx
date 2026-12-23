import { ReactElement } from 'react';
import { EmployeesPage } from '../features/employees/employees-page';
import { CustomerDetailPage, CustomersPage } from '../features/customers/customers-page';
import { AttendancePage } from '../features/attendance/attendance-page';
import { LeaveApprovalsPage, LeavePage } from '../features/leave/leave-page';
import { RosterPage } from '../features/roster/roster-page';
import { EnquiriesPage, EnquiryDetailPage, LatePage, NewEnquiryPage } from '../features/enquiries/enquiries-page';
import { SettingsPage } from '../features/settings/settings-page';
import { NoticesPage } from '../features/notices/notices-page';
import { ReportPage } from '../features/reports/report-page';
import { LeaveLetterPage } from '../features/leave/leave-letter-page';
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
const CRM: Role[] = ['owner', 'manager', 'salesperson'];

/**
 * Every page, who may open it and its place in the menu. Add a page here and it appears in the menu
 * of its roles; on a phone the first four go in the bottom bar and the rest behind "More".
 */
export const SCREENS: Screen[] = [
  { path: '/', roles: EVERYONE, page: <TodayPage />, menu: { label: 'nav.today', icon: 'today' } },
  { path: '/customers', roles: CRM, page: <CustomersPage />, menu: { label: 'nav.customers', icon: 'customers' } },
  { path: '/customers/:id', roles: CRM, page: <CustomerDetailPage /> },
  { path: '/enquiries', roles: CRM, page: <EnquiriesPage />, menu: { label: 'nav.enquiries', icon: 'enquiries' } },
  { path: '/enquiries/new', roles: CRM, page: <NewEnquiryPage /> },
  { path: '/enquiries/:id', roles: CRM, page: <EnquiryDetailPage /> },
  { path: '/notices', roles: EVERYONE, page: <NoticesPage /> },
  { path: '/reports', roles: CRM, page: <ReportPage />, menu: { label: 'nav.report', icon: 'report' } },
  { path: '/leave/:id/letter', roles: EVERYONE, page: <LeaveLetterPage /> },
  { path: '/late', roles: ['owner', 'manager'], page: <LatePage />, menu: { label: 'nav.late', icon: 'late' } },
  {
    path: '/leave',
    roles: ['manager', 'salesperson', 'staff'],
    page: <LeavePage />,
    menu: { label: 'nav.leave', icon: 'leave' },
  },
  {
    path: '/leave-approvals',
    roles: ['owner', 'manager'],
    page: <LeaveApprovalsPage />,
    menu: { label: 'nav.leaveApprovals', icon: 'leave' },
  },
  {
    path: '/attendance',
    roles: EVERYONE,
    page: <AttendancePage />,
    menu: { label: 'nav.attendance', icon: 'attendance' },
  },
  { path: '/roster', roles: EVERYONE, page: <RosterPage />, menu: { label: 'nav.roster', icon: 'roster' } },
  {
    path: '/employees',
    roles: ['owner'],
    page: <EmployeesPage />,
    menu: { label: 'nav.employees', icon: 'employees' },
  },
  { path: '/settings', roles: ['owner'], page: <SettingsPage />, menu: { label: 'nav.settings', icon: 'settings' } },
];

export const screensFor = (role: Role): Screen[] => SCREENS.filter((screen) => screen.roles.includes(role));
