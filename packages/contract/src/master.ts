import { z } from 'zod';
import { personName, phone } from './auth';
import { masterBooking, serviceIds, visitOutcome } from './bookings';
import { masterFeatures, service } from './catalog';
import { categoryCode, LANGUAGE_CODES, languageCode, localDate, localTime, minorUnits } from './common';

export const MASTER_STATUSES = ['draft', 'review', 'published', 'rejected', 'hidden'] as const;
export const masterStatus = z.enum(MASTER_STATUSES);
export type MasterStatus = z.infer<typeof masterStatus>;

export const masterSettingsBody = masterFeatures.extend({
	name: personName,
	cityId: z.uuid(),
	about: z.string().trim().max(1000),
	phone: phone.nullable(),
	languages: z.array(languageCode).min(1).max(LANGUAGE_CODES.length),
	address: z.string().trim().min(5).max(200),
	location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullable(),
	manualConfirmation: z.boolean(),
	hotDiscount: z.boolean(),
});
export type MasterSettingsBody = z.infer<typeof masterSettingsBody>;

export const workingInterval = z.object({
	weekday: z.int().min(1).max(7),
	start: localTime,
	end: localTime,
});
export type WorkingInterval = z.infer<typeof workingInterval>;
export const scheduleBody = z.object({
	intervals: z
		.array(workingInterval)
		.max(42)
		.refine((all) => all.every((i) => i.start < i.end), 'start must be before end')
		.refine(
			(all) =>
				all.every((a, i) =>
					all.every(
						(b, j) => i === j || a.weekday !== b.weekday || a.end <= b.start || b.end <= a.start,
					),
				),
			'intervals must not overlap',
		),
});

export const DOCUMENT_KINDS = ['diploma', 'permit'] as const;
export const documentKind = z.enum(DOCUMENT_KINDS);
export type DocumentKind = z.infer<typeof documentKind>;
export const DOCUMENTS_STATUSES = ['none', 'review', 'verified', 'rejected'] as const;
export const documentsStatus = z.enum(DOCUMENTS_STATUSES);
export type DocumentsStatus = z.infer<typeof documentsStatus>;
export const documentParams = z.object({ kind: documentKind });
export const documentBody = z.object({ fileBase64: z.string().min(100).max(8_000_000) });

export const myMaster = masterSettingsBody.extend({
	/** Not re-validated on the way out: a number saved earlier must not break the response. */
	phone: z.string().nullable(),
	id: z.uuid(),
	cityName: z.string(),
	cityNames: z.partialRecord(z.string(), z.string()),
	currency: z.string(),
	slug: z.string(),
	status: masterStatus,
	services: z.array(service),
	schedule: z.array(workingInterval),
	photoCount: z.int(),
	documents: z.object({
		status: documentsStatus,
		uploaded: z.array(documentKind),
	}),
});
export type MyMaster = z.infer<typeof myMaster>;

export const serviceBody = z.object({
	category: categoryCode,
	title: z.string().trim().min(3).max(80),
	priceMinor: minorUnits.min(1),
	durationMin: z.int().min(15).max(600).multipleOf(5),
});
export type ServiceBody = z.infer<typeof serviceBody>;

const localRange = z.object({ date: localDate, start: localTime, end: localTime });
export const blockBody = localRange.refine((v) => v.start < v.end, 'start must be before end');

export const dayQuery = z.object({ date: localDate.optional() });
export const masterDay = z.object({
	today: localDate,
	now: localTime,
	date: localDate,
	isWorkingDay: z.boolean(),
	earnedMinor: minorUnits,
	currency: z.string(),
	bookings: z.array(masterBooking),
	blocks: z.array(localRange.extend({ id: z.uuid() })),
	free: z.array(z.object({ start: localTime, end: localTime })),
});
export type MasterDay = z.infer<typeof masterDay>;

export const pendingResponse = z.object({ items: z.array(masterBooking) });

export const guestBookingBody = z.object({
	serviceIds,
	date: localDate,
	time: localTime,
	guestName: personName,
	guestPhone: phone.nullable(),
	idempotencyKey: z.uuid(),
});
export type GuestBookingBody = z.infer<typeof guestBookingBody>;
export const markBody = z.object({ outcome: visitOutcome });
export const replyBody = z.object({ text: z.string().trim().min(2).max(1000) });
