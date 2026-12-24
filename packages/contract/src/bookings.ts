import { z } from 'zod';
import { categoryCode, localDate, localTime, minorUnits, slot } from './common';

export const BOOKING_STATUSES = [
	'pending',
	'confirmed',
	'completed',
	'cancelled_by_client',
	'cancelled_by_master',
	'no_show',
] as const;
export const bookingStatus = z.enum(BOOKING_STATUSES);
export type BookingStatus = z.infer<typeof bookingStatus>;

export const VISIT_OUTCOMES = ['on_time', 'late', 'cancelled_early', 'no_show'] as const;
export const visitOutcome = z.enum(VISIT_OUTCOMES);
export type VisitOutcome = z.infer<typeof visitOutcome>;

const score = z.int().min(1).max(5);
export const reviewBody = z.object({
	quality: score,
	cleanliness: score,
	punctuality: score,
	priceMatched: z.boolean().nullable(),
	text: z.string().trim().max(1000),
});
export type ReviewBody = z.infer<typeof reviewBody>;

const bookingBase = z.object({
	...slot.shape,
	id: z.uuid(),
	status: bookingStatus,
	endTime: localTime,
	services: z.array(
		z.object({
			id: z.uuid(),
			title: z.string(),
			category: categoryCode,
			durationMin: z.int(),
			priceMinor: minorUnits,
		}),
	),
	durationMin: z.int(),
	priceMinor: minorUnits,
	discountPercent: z.int(),
	currency: z.string(),
});

export const clientBooking = bookingBase.extend({
	master: z.object({
		id: z.uuid(),
		name: z.string(),
		address: z.string(),
		phone: z.string().nullable(),
		isAvailable: z.boolean(),
	}),
	isUpcoming: z.boolean(),
	expired: z.boolean(),
	cancelIsLate: z.boolean(),
	outcome: visitOutcome.nullable(),
	disputed: z.boolean(),
	review: reviewBody.nullable(),
	can: z.object({
		cancel: z.boolean(),
		reschedule: z.boolean(),
		review: z.boolean(),
		dispute: z.boolean(),
	}),
});
export type ClientBooking = z.infer<typeof clientBooking>;
export const clientBookingsResponse = z.object({ today: localDate, items: z.array(clientBooking) });

export const serviceIds = z
	.array(z.uuid())
	.min(1)
	.max(10)
	.refine((ids) => new Set(ids).size === ids.length, 'services must be unique');

export const createBookingBody = z.object({
	serviceIds,
	startsAt: z.iso.datetime(),
	/** Generated once per attempt, so a retry on a bad connection returns the same booking. */
	idempotencyKey: z.uuid(),
});
export const rescheduleBody = z.object({ startsAt: z.iso.datetime() });
export const disputeBody = z.object({ text: z.string().trim().min(5).max(1000) });

export const reliability = z.object({
	score: z.number().nullable(),
	visits: z.int(),
	noShows: z.int(),
	lateCancels: z.int(),
	warning: z.boolean(),
});
export type Reliability = z.infer<typeof reliability>;

export const masterBooking = bookingBase.extend({
	client: z.object({
		id: z.uuid().nullable(),
		name: z.string(),
		guestPhone: z.string().nullable(),
		reliability: reliability.nullable(),
	}),
	outcome: visitOutcome.nullable(),
	disputed: z.boolean(),
	can: z.object({
		confirm: z.boolean(),
		cancel: z.boolean(),
		reschedule: z.boolean(),
		mark: z.boolean(),
	}),
});
export type MasterBooking = z.infer<typeof masterBooking>;
