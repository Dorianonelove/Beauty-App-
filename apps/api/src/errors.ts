import type { ErrorCode } from '@beauty/contract';

const STATUS: Record<ErrorCode, number> = {
  validation: 400,
  unauthorized: 401,
  forbidden: 403,
  user_blocked: 403,
  not_found: 404,
  rate_limited: 429,
  internal: 500,
  consent_required: 422,
  code_invalid: 422,
  code_expired: 422,
  profile_incomplete: 422,
  photo_invalid: 422,
  too_many_photos: 422,
  document_invalid: 422,
  documents_required: 422,
  own_service: 422,
  slot_taken: 409,
  time_occupied: 409,
  wrong_status: 409,
  too_late: 409,
  review_exists: 409,
};

/** An expected failure. The app shows its own text for each code. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;

  constructor(code: ErrorCode, message: string = code) {
    super(message);
    this.code = code;
    this.status = STATUS[code];
  }
}

const pgCode = (error: unknown) => (error as { code?: string } | null)?.code;
export const isOverlapViolation = (error: unknown) => pgCode(error) === '23P01';
