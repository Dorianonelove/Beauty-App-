import { z } from 'zod';

/** E.164, e.g. +79991234567. */
export const phone = z.string().regex(/^\+[1-9]\d{9,14}$/);
export const personName = z.string().trim().min(2).max(60);

/** Consent is accepted here, before the phone number is stored anywhere. */
export const requestCodeBody = z.object({ phone, acceptedLegalVersion: z.string() });
export const requestCodeResponse = z.object({ retryAfterSec: z.int() });

export const verifyCodeBody = z.object({ phone, code: z.string().regex(/^\d{6}$/) });

export const me = z.object({
  id: z.uuid(),
  phone,
  name: z.string().nullable(),
  isMaster: z.boolean(),
  /** 1..5, null until the first marked visit. */
  reliability: z.number().nullable(),
});
export type Me = z.infer<typeof me>;

export const verifyCodeResponse = z.object({ token: z.string(), me });
export const updateMeBody = z.object({ name: personName });
