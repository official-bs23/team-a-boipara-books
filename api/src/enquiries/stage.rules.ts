import { ErrorCode, FieldErrorCode } from '../common/messages';
import { EnquiryStage, LostReason } from '../database/schema';

export interface StageChangeInput {
  storedValue: number;
  estimatedValue?: number;
  lostReason?: LostReason;
  lostNote?: string;
}

export type StageCheck =
  | { ok: true; estimatedValue: number }
  | { ok: false; status: 409; code: ErrorCode }
  | { ok: false; status: 422; field: string; code: FieldErrorCode };

const ALLOWED_TRANSITIONS: Record<EnquiryStage, readonly EnquiryStage[]> = {
  new: ['quotation', 'lost'],
  quotation: ['won', 'lost'],
  won: [],
  lost: [],
};

/** Pure stage transition rule (SRS-F05): checks allowed hops, quotation value and lost reason/note. */
export function nextStage(current: EnquiryStage, target: EnquiryStage, input: StageChangeInput): StageCheck {
  if (!ALLOWED_TRANSITIONS[current].includes(target)) {
    return { ok: false, status: 409, code: 'INVALID_STAGE_CHANGE' };
  }
  const value = input.estimatedValue ?? input.storedValue;
  if (target === 'quotation' && value <= 0) {
    return { ok: false, status: 422, field: 'estimated_value', code: 'OUT_OF_RANGE' };
  }
  if (target === 'lost') {
    if (!input.lostReason) return { ok: false, status: 422, field: 'lost_reason', code: 'REQUIRED' };
    if (input.lostReason === 'other' && (!input.lostNote || input.lostNote.trim().length === 0)) {
      return { ok: false, status: 422, field: 'lost_note', code: 'REQUIRED' };
    }
  }
  return { ok: true, estimatedValue: value };
}
