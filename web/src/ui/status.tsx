import { labelValue } from '../lib/label-value';
import { useLanguage } from '../lib/language';
import { Badge, Tone } from './badge';

const STAGE_TONE: Record<string, Tone> = { new: 'info', quotation: 'act', won: 'good', lost: 'stop' };
const LEAVE_TONE: Record<string, Tone> = { pending: 'act', approved: 'good', refused: 'stop' };

/** The stage of an enquiry, in the same colour on every page. */
export function StageBadge({ stage }: { stage: string }) {
  const { language } = useLanguage();
  return <Badge tone={STAGE_TONE[stage] ?? 'quiet'}>{labelValue('stage', stage, language)}</Badge>;
}

/** The status of a leave request. */
export function LeaveBadge({ status }: { status: string }) {
  const { language } = useLanguage();
  return <Badge tone={LEAVE_TONE[status] ?? 'quiet'}>{labelValue('value', status, language)}</Badge>;
}
