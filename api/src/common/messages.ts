/** Messages a screen can show as they are. Codes are stable; wording may improve. */
export const ERROR_MESSAGES = {
  VALIDATION_FAILED: 'Some fields need fixing.',
  MALFORMED_REQUEST: 'The request could not be read.',
  UNAUTHENTICATED: 'Please sign in again.',
  INVALID_CREDENTIALS: 'Email or password is wrong.',
  FORBIDDEN: 'You are not allowed to do this.',
  NOT_FOUND: 'We could not find that.',
  TOO_MANY_REQUESTS: 'Too many failed sign-ins. Please wait 15 minutes and try again.',
  INTERNAL_ERROR: 'Something went wrong. Please try again.',
  EMAIL_TAKEN: 'Another employee already signs in with this email.',
  HAS_OPEN_ENQUIRIES: 'This salesperson still has open enquiries. Give them to a colleague first.',
  OWN_ACCOUNT: 'You cannot deactivate your own account or change your own role.',
  INVALID_STAGE_CHANGE: 'This enquiry cannot move to that stage from where it is now.',
  ENQUIRY_CLOSED: 'This enquiry is already won or lost.',
  OWNER_NOT_ELIGIBLE: 'This person cannot take the enquiry: check their training, leave and account.',
  FOLLOW_UP_CLOSED: 'This follow-up is already closed.',
  NOT_A_WORKING_DAY: 'Choose a working day, Sunday to Thursday.',
  LEAVE_EXCEEDS_BALANCE: 'This leave is longer than the days left this year.',
  LEAVE_OVERLAP: 'You already have leave on some of these days.',
  LEAVE_DECIDED: 'This leave request was already decided.',
  LEAVE_ENDED: 'This leave is already over.',
  SELF_APPROVAL: 'You cannot decide your own leave.',
  ALREADY_CHECKED_IN: 'You already checked in today.',
  NOT_CHECKED_IN: 'You have not checked in today.',
  ALREADY_CHECKED_OUT: 'You already checked out today.',
  ON_LEAVE: 'This person is on approved leave that day.',
  ROSTER_OVERLAP: 'This person already has a shift at that time.',
} satisfies Record<string, string>;

export type ErrorCode = keyof typeof ERROR_MESSAGES;

/** Messages for one field of a refused request. */
export const FIELD_MESSAGES = {
  REQUIRED: 'This field is required.',
  INVALID: 'This value is not valid.',
  TOO_SHORT: 'This value is too short.',
  TOO_LONG: 'This value is too long.',
  OUT_OF_RANGE: 'This value is out of range.',
  NOT_ALLOWED: 'This value is not allowed.',
  ONLY_FOR_SALESPEOPLE: 'Only a salesperson can be trained for school accounts.',
  IN_THE_PAST: 'Choose today or a later date.',
  IN_THE_FUTURE: 'Choose this month or an earlier one.',
  BEFORE_START: 'The end must be after the start.',
  CROSSES_YEAR: 'Leave must start and end in the same year.',
  NO_WORKING_DAY: 'These dates have no working day.',
  NOT_A_SUNDAY: 'A roster week starts on a Sunday.',
} satisfies Record<string, string>;

/** A field can also carry a business code, such as NOT_A_WORKING_DAY. */
export type FieldErrorCode = keyof typeof FIELD_MESSAGES | ErrorCode;

export const fieldMessage = (code: FieldErrorCode): string => ({ ...ERROR_MESSAGES, ...FIELD_MESSAGES })[code];
