import fc from 'fast-check';
import { ENQUIRY_STAGES, LOST_REASONS } from '../../src/database/schema';
import { nextStage } from '../../src/enquiries/stage.rules';

describe('stage.rules', () => {
  it('allows new to quotation when estimated value is above zero', () => {
    expect(nextStage('new', 'quotation', { storedValue: 120_000 })).toEqual({ ok: true, estimatedValue: 120_000 });
    expect(nextStage('new', 'quotation', { storedValue: 0, estimatedValue: 5_000 })).toEqual({
      ok: true,
      estimatedValue: 5_000,
    });
  });

  it('refuses quotation when stored and sent estimated values are zero', () => {
    expect(nextStage('new', 'quotation', { storedValue: 0 })).toEqual({
      ok: false,
      status: 422,
      field: 'estimated_value',
      code: 'OUT_OF_RANGE',
    });
  });

  it('refuses won straight from new', () => {
    expect(nextStage('new', 'won', { storedValue: 10_000 })).toEqual({
      ok: false,
      status: 409,
      code: 'INVALID_STAGE_CHANGE',
    });
  });

  it('keeps won and lost final', () => {
    for (const from of ['won', 'lost'] as const) {
      for (const to of ENQUIRY_STAGES) {
        expect(nextStage(from, to, { storedValue: 10_000, lostReason: 'price' })).toEqual({
          ok: false,
          status: 409,
          code: 'INVALID_STAGE_CHANGE',
        });
      }
    }
  });

  it('refuses a lost enquiry without a reason and requires a note for other', () => {
    expect(nextStage('new', 'lost', { storedValue: 0 })).toEqual({
      ok: false,
      status: 422,
      field: 'lost_reason',
      code: 'REQUIRED',
    });
    expect(nextStage('quotation', 'lost', { storedValue: 10_000, lostReason: 'other', lostNote: '   ' })).toEqual({
      ok: false,
      status: 422,
      field: 'lost_note',
      code: 'REQUIRED',
    });
    expect(nextStage('quotation', 'lost', { storedValue: 10_000, lostReason: 'other', lostNote: 'Closed' })).toEqual({
      ok: true,
      estimatedValue: 10_000,
    });
  });

  it('never leaves won or lost for any random input', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<'won' | 'lost'>('won', 'lost'),
        fc.constantFrom(...ENQUIRY_STAGES),
        fc.nat({ max: 999_999_999 }),
        fc.option(fc.constantFrom(...LOST_REASONS), { nil: undefined }),
        (from, to, value, lostReason) => {
          const result = nextStage(from, to, { storedValue: value, lostReason, lostNote: 'note' });
          expect(result).toEqual({ ok: false, status: 409, code: 'INVALID_STAGE_CHANGE' });
        },
      ),
    );
  });
});
