import {
	ADMIN_PAGE_SIZE,
	type AdminComplaint,
	type AdminDeletions,
	type AdminMaster,
	type AdminQueue,
	type AdminSearch,
	type MasterStatus,
} from '@beauty/contract';
import { sql } from 'kysely';
import type { Context } from '../context';
import { AppError } from '../errors';

/** Letters typed without their marks still match: "hodzic" finds "Hodžić". */
const MARKED = 'čćžšđáàâäãåéèêëíìîïóòôöõúùûüýÿñçłńśźżřěůőűğșțăё';
const PLAIN = 'cczsdaaaaaaeeeeiiiiooooouuuuyynclnszzreuougstaе';

const fold = (text: string) =>
	Array.from(text.toLowerCase(), (letter) => PLAIN[MARKED.indexOf(letter)] ?? letter).join('');

const contains = (part: string) => `%${part.replace(/[\\%_]/g, '\\$&')}%`;

async function listMasters(
	ctx: Context,
	filter: { status?: MasterStatus; documents?: boolean; search?: AdminSearch },
	page: number,
): Promise<{ rows: AdminMaster[]; total: number }> {
	let query = ctx.db.selectFrom('masters as m').innerJoin('cities as c', 'c.id', 'm.city_id');
	if (filter.status) query = query.where('m.status', '=', filter.status);
	if (filter.documents) query = query.where('m.documents_status', '=', 'review');
	if (filter.search?.by === 'phone') {
		// Only digits count, and the leading zero of a local number is dropped.
		const digits = filter.search.q.replace(/\D/g, '').replace(/^0+/, '');
		if (!digits) return { rows: [], total: 0 };
		query = query.where(
			sql<boolean>`regexp_replace(m.contact_phone, '[^0-9]', '', 'g') like ${contains(digits)}`,
		);
	} else if (filter.search) {
		const column = sql.ref(filter.search.by === 'name' ? 'm.name' : 'm.address');
		for (const word of filter.search.q.split(/\s+/)) {
			query = query.where(
				sql<boolean>`translate(lower(${column}), ${MARKED}, ${PLAIN}) like ${contains(fold(word))}`,
			);
		}
	}
	const [{ count }, masters] = await Promise.all([
		query.select((eb) => eb.fn.countAll<string>().as('count')).executeTakeFirstOrThrow(),
		query
			.selectAll('m')
			.select(['c.name as city', 'c.country_code'])
			// Namesakes need a fixed order, or one could show up on two pages.
			.orderBy('m.name')
			.orderBy('m.id')
			.limit(ADMIN_PAGE_SIZE)
			.offset((page - 1) * ADMIN_PAGE_SIZE)
			.execute(),
	]);
	const total = Number(count);
	if (masters.length === 0) return { rows: [], total };
	const ids = masters.map((m) => m.id);
	const [services, works, documents] = await Promise.all([
		ctx.db.selectFrom('services').select(['master_id', 'title']).where('master_id', 'in', ids).execute(),
		ctx.db
			.selectFrom('works')
			.select(['master_id', 'photo_key'])
			.where('master_id', 'in', ids)
			.where('hidden_at', 'is', null)
			.orderBy('created_at', 'desc')
			.execute(),
		ctx.db
			.selectFrom('master_documents')
			.select(['master_id', 'kind'])
			.where('master_id', 'in', ids)
			.execute(),
	]);
	const rows = masters.map((m) => ({
		id: m.id,
		name: m.name,
		city: `${m.city}, ${m.country_code}`,
		address: m.address,
		about: m.about,
		phone: m.contact_phone,
		languages: m.languages,
		status: m.status,
		documentsStatus: m.documents_status,
		documents: documents.filter((d) => d.master_id === m.id).map((d) => d.kind),
		services: services.filter((s) => s.master_id === m.id).map((s) => s.title),
		photos: works.filter((w) => w.master_id === m.id).map((w) => `/v1/photos/${w.photo_key}/small`),
	}));
	return { rows, total };
}

async function describe(
	ctx: Context,
	target: string,
	id: string,
): Promise<{ subject: string; photo: string | null }> {
	if (target === 'work') {
		const work = await ctx.db
			.selectFrom('works as w')
			.innerJoin('masters as m', 'm.id', 'w.master_id')
			.select(['m.name', 'w.caption', 'w.photo_key'])
			.where('w.id', '=', id)
			.executeTakeFirst();
		if (work)
			return { subject: `${work.name}: ${work.caption}`, photo: `/v1/photos/${work.photo_key}/small` };
	} else if (target === 'review') {
		const review = await ctx.db
			.selectFrom('reviews')
			.select('body')
			.where('id', '=', id)
			.executeTakeFirst();
		if (review) return { subject: review.body, photo: null };
	} else {
		const row =
			target === 'master'
				? await ctx.db.selectFrom('masters').select('name').where('id', '=', id).executeTakeFirst()
				: await ctx.db.selectFrom('users').select('name').where('id', '=', id).executeTakeFirst();
		if (row) return { subject: row.name ?? '(no name)', photo: null };
	}
	return { subject: '(deleted)', photo: null };
}

async function listDeletions(ctx: Context): Promise<AdminDeletions> {
	const [reasons, comments] = await Promise.all([
		ctx.db
			.selectFrom('account_deletions')
			.select((eb) => ['reason', eb.fn.countAll<string>().as('count')])
			.groupBy('reason')
			.orderBy('count', 'desc')
			.execute(),
		ctx.db
			.selectFrom('account_deletions')
			.selectAll()
			.where('comment', '!=', '')
			.orderBy('created_at', 'desc')
			.limit(50)
			.execute(),
	]);
	const counted = reasons.map((r) => ({ reason: r.reason, count: Number(r.count) }));
	return {
		total: counted.reduce((sum, r) => sum + r.count, 0),
		reasons: counted,
		comments: comments.map((c) => ({
			reason: c.reason,
			comment: c.comment,
			wasMaster: c.was_master,
			createdAt: c.created_at.toISOString(),
		})),
	};
}

export async function getQueue(
	ctx: Context,
	{ status, page, documentsPage }: { status: MasterStatus; page: number; documentsPage: number },
	search?: AdminSearch,
): Promise<AdminQueue> {
	const open = await ctx.db
		.selectFrom('complaints')
		.selectAll()
		.where('resolved_at', 'is', null)
		.orderBy('created_at')
		.limit(100)
		.execute();
	const complaints: AdminComplaint[] = await Promise.all(
		open.map(async (c) => ({
			id: c.id,
			target: c.target,
			body: c.body,
			createdAt: c.created_at.toISOString(),
			...(await describe(ctx, c.target, c.target_id)),
		})),
	);
	const [masters, documents] = await Promise.all([
		listMasters(ctx, search ? { search } : { status }, page),
		listMasters(ctx, { documents: true }, documentsPage),
	]);
	return {
		masters: masters.rows,
		mastersTotal: masters.total,
		documentReviews: documents.rows,
		documentReviewsTotal: documents.total,
		complaints,
		deletions: await listDeletions(ctx),
	};
}

/** A draft has not been sent for review by its owner, so it cannot be published from here. */
export async function setMasterStatus(ctx: Context, id: string, status: 'published' | 'rejected' | 'hidden') {
	const { numUpdatedRows } = await ctx.db
		.updateTable('masters')
		.set({ status })
		.where('id', '=', id)
		.where('status', '!=', 'draft')
		.executeTakeFirst();
	if (!numUpdatedRows) throw new AppError('not_found');
}

export async function reviewDocuments(ctx: Context, id: string, approve: boolean) {
	const { numUpdatedRows } = await ctx.db
		.updateTable('masters')
		.set({ documents_status: approve ? 'verified' : 'rejected' })
		.where('id', '=', id)
		.where('documents_status', '=', 'review')
		.executeTakeFirst();
	if (!numUpdatedRows) throw new AppError('not_found');
}

export async function readDocument(ctx: Context, masterId: string, kind: 'diploma' | 'permit') {
	const row = await ctx.db
		.selectFrom('master_documents')
		.select(['file_key', 'extension'])
		.where('master_id', '=', masterId)
		.where('kind', '=', kind)
		.executeTakeFirst();
	if (!row) throw new AppError('not_found');
	return {
		content: await ctx.documents.read(`${row.file_key}.${row.extension}`),
		extension: row.extension,
	};
}

export async function resolveComplaint(ctx: Context, id: string, hide: boolean) {
	const now = ctx.now();
	await ctx.db.transaction().execute(async (tx) => {
		const complaint = await tx
			.updateTable('complaints')
			.set({ resolved_at: now })
			.where('id', '=', id)
			.where('resolved_at', 'is', null)
			.returning(['target', 'target_id'])
			.executeTakeFirst();
		if (!complaint) throw new AppError('not_found');
		if (!hide) return;
		const { target, target_id: targetId } = complaint;
		if (target === 'work')
			await tx.updateTable('works').set({ hidden_at: now }).where('id', '=', targetId).execute();
		else if (target === 'review')
			await tx.updateTable('reviews').set({ hidden_at: now }).where('id', '=', targetId).execute();
		else if (target === 'master')
			await tx.updateTable('masters').set({ status: 'hidden' }).where('id', '=', targetId).execute();
		else await tx.updateTable('users').set({ blocked_at: now }).where('id', '=', targetId).execute();
	});
}
