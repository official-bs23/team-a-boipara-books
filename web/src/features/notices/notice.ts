import { useEffect, useRef } from 'react';
import { Me } from '../../app/session';
import { api, Page } from '../../lib/api';
import { formatDay } from '../../lib/format';
import { LABELS, LabelKey, Language } from '../../lib/labels';
import { IconName } from '../../ui/icon';

export interface NoticeRow {
  id: string;
  kind: string;
  payload: {
    title?: string;
    reason?: string;
    enquiry_id?: string;
    leave_id?: string;
    employee_id?: string;
    employee_name?: string;
    start_on?: string;
    end_on?: string;
    status?: string;
    enquiries?: { enquiry_id: string; title: string }[];
  };
  read_at: string | null;
  created_at: string;
}

/** What one notice shows: a sentence, why it came, the orders it lists, and the page it opens. */
export interface NoticeText {
  icon: IconName;
  text: string;
  why?: string;
  orders: readonly string[];
  to: string;
}

type Translate = (key: LabelKey, values?: Record<string, string | number>) => string;

const CHANGED = 'notices-changed';

export async function markRead(id: string): Promise<void> {
  await api.post(`/notifications/${id}/read`);
  noticesChanged();
}

export async function markAllRead(): Promise<void> {
  await api.post('/notifications/read-all');
  noticesChanged();
}

/** Tells the bell and an open list that there is something new to fetch. */
export function noticesChanged(): void {
  window.dispatchEvent(new Event(CHANGED));
}

/** Runs `then` after a notice was read or a new one came. */
export function useNoticesChanged(then: () => void): void {
  const latest = useRef(then);
  useEffect(() => {
    latest.current = then;
  });
  useEffect(() => {
    const run = () => latest.current();
    window.addEventListener(CHANGED, run);
    return () => window.removeEventListener(CHANGED, run);
  }, []);
}

/** False when every notice of this person is on this page and read. */
export function mayHaveUnread(page: Page<NoticeRow> | null): boolean {
  return page !== null && (page.meta.total > page.data.length || page.data.some((notice) => !notice.read_at));
}

function daysOf({ start_on: start = '', end_on: end = '' }: NoticeRow['payload'], t: Translate, language: Language) {
  if (!start || start === end) return start && formatDay(start, language);
  return t('notices.days', { start: formatDay(start, language), end: formatDay(end, language) });
}

function describeLeave({ kind, payload }: NoticeRow, me: Me, t: Translate, language: Language): NoticeText {
  const values = { name: payload.employee_name ?? t('notices.colleague'), days: daysOf(payload, t, language) };
  const leave = { icon: 'leave', orders: [] } as const;
  if (kind === 'leave_requested')
    return { ...leave, text: t('notices.leaveRequested', values), to: '/leave-approvals' };
  // Only a cancelled leave tells someone else than the person whose leave it is.
  if (payload.employee_id && payload.employee_id !== me.id) {
    return { ...leave, text: t('notices.colleagueCancelled', values), to: '/leave-approvals' };
  }
  const outcome = `notices.leave.${payload.status}` as LabelKey;
  return { ...leave, text: t(outcome in LABELS ? outcome : 'notices.leave.changed', values), to: '/leave' };
}

export function describe(notice: NoticeRow, me: Me, t: Translate, language: Language): NoticeText {
  const { kind, payload } = notice;
  if (kind.startsWith('leave_')) return describeLeave(notice, me, t, language);
  if (kind === 'orders_waiting') {
    const orders = (payload.enquiries ?? []).map(({ title }) => title);
    return { icon: 'late', text: t('notices.waiting'), orders, to: '/late' };
  }
  const values = { title: payload.title ?? '' };
  const order = { icon: 'enquiries', orders: [], to: `/enquiries/${payload.enquiry_id}` } as const;
  if (kind === 'book_fair_enquiry') return { ...order, text: t('notices.bookFair', values) };
  const why = `notices.why.${payload.reason}` as LabelKey;
  return { ...order, text: t('notices.orderMoved', values), why: why in LABELS ? t(why) : undefined };
}
