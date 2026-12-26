import { z } from 'zod';
import { masterStatus } from './master';

export const ADMIN_PAGE_SIZE = 10;
const pageNumber = z.coerce.number().int().min(1).max(100_000).default(1);

export const adminQueueQuery = z.object({
	status: masterStatus.default('review'),
	/** With both set, profiles of every status are searched and `status` is ignored. */
	by: z.enum(['name', 'address', 'phone']).optional(),
	q: z.string().trim().max(100).optional(),
	page: pageNumber,
	documentsPage: pageNumber,
});
export type AdminSearch = { by: 'name' | 'address' | 'phone'; q: string };

export const adminMaster = z.object({
	id: z.uuid(),
	name: z.string(),
	city: z.string(),
	address: z.string(),
	about: z.string(),
	phone: z.string().nullable(),
	status: masterStatus,
	documentsStatus: z.string(),
	documents: z.array(z.string()),
	services: z.array(z.string()),
	photos: z.array(z.string()),
	languages: z.array(z.string()),
});
export type AdminMaster = z.infer<typeof adminMaster>;

export const adminComplaint = z.object({
	id: z.uuid(),
	target: z.string(),
	body: z.string(),
	createdAt: z.string(),
	subject: z.string(),
	photo: z.string().nullable(),
});
export type AdminComplaint = z.infer<typeof adminComplaint>;

export const adminDeletions = z.object({
	total: z.int(),
	reasons: z.array(z.object({ reason: z.string().nullable(), count: z.int() })),
	comments: z.array(
		z.object({
			reason: z.string().nullable(),
			comment: z.string(),
			wasMaster: z.boolean(),
			createdAt: z.string(),
		}),
	),
});
export type AdminDeletions = z.infer<typeof adminDeletions>;

export const adminQueue = z.object({
	deletions: adminDeletions,
	masters: z.array(adminMaster),
	mastersTotal: z.int(),
	documentReviews: z.array(adminMaster),
	documentReviewsTotal: z.int(),
	complaints: z.array(adminComplaint),
});
export type AdminQueue = z.infer<typeof adminQueue>;

export const adminStatusBody = z.object({ status: z.enum(['published', 'rejected', 'hidden']) });
export const adminDocumentsBody = z.object({ approve: z.boolean() });
export const adminResolveBody = z.object({ hide: z.boolean() });
