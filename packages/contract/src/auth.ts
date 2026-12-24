import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { z } from 'zod';
import { languageCode } from './common';

/**
 * E.164, e.g. +38267123456. Only the length is checked against the rules of the country: number
 * ranges change often, and the SMS code is what proves that a number really exists.
 */
export const phone = z
	.string()
	.max(16)
	.refine((value) => {
		const parsed = parsePhoneNumberFromString(value);
		return parsed?.number === value && parsed.isPossible();
	}, 'invalid phone number');
export const personName = z.string().trim().min(2).max(60);

export const requestCodeBody = z.object({ phone, acceptedLegalVersion: z.string() });
export const requestCodeResponse = z.object({ retryAfterSec: z.int() });

export const verifyCodeBody = z.object({ phone, code: z.string().regex(/^\d{6}$/) });

export const me = z.object({
	id: z.uuid(),
	phone: z.string(),
	name: z.string().nullable(),
	isMaster: z.boolean(),
	reliability: z.number().nullable(),
});
export type Me = z.infer<typeof me>;

export const verifyCodeResponse = z.object({ token: z.string(), me });
export const updateMeBody = z.object({ name: personName });

export const DELETION_REASONS = [
	'not_needed',
	'no_masters',
	'no_clients',
	'inconvenient',
	'bugs',
	'other_service',
	'privacy',
	'other',
] as const;
export const deletionReason = z.enum(DELETION_REASONS);
export type DeletionReason = z.infer<typeof deletionReason>;

export const deletionCodeBody = z.object({ phone });
export const deleteAccountBody = verifyCodeBody.extend({
	reason: deletionReason.nullable(),
	comment: z.string().trim().max(500),
});

export const pushTokenBody = z.object({
	token: z
		.string()
		.max(200)
		.regex(/^Expo(nent)?PushToken\[[^\]]+\]$/),
	language: languageCode,
	locale: z
		.string()
		.max(35)
		.regex(/^[A-Za-z0-9-]+$/),
});
