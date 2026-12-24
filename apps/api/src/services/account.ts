import type { DeletionReason } from '@beauty/contract';
import type { Context } from '../context';
import type { UserRow } from '../db/types';
import { ACTIVE_STATUSES, logEvent } from './bookings';

interface Feedback {
	reason: DeletionReason | null;
	comment: string;
}

/**
 * Erases personal data and cancels future visits. Finished visits, reviews and consents stay,
 * but nothing in them points to a person any more.
 */
export async function deleteAccount(ctx: Context, user: UserRow, feedback: Feedback): Promise<void> {
	const files = await ctx.db.transaction().execute(async (tx) => {
		const now = ctx.now();
		await tx.selectFrom('users').select('id').where('id', '=', user.id).forUpdate().execute();
		const photoKeys: string[] = [];
		const documentFiles: string[] = [];
		const master = await tx
			.selectFrom('masters')
			.select('id')
			.where('user_id', '=', user.id)
			.forUpdate()
			.executeTakeFirst();

		const cancel = (status: 'cancelled_by_client' | 'cancelled_by_master') =>
			tx
				.updateTable('bookings')
				.set({ status, cancelled_at: now, confirm_by: null })
				.where('status', 'in', ACTIVE_STATUSES)
				.where('starts_at', '>', now)
				.returning('id');
		const cancelled = await cancel('cancelled_by_client').where('client_id', '=', user.id).execute();

		if (master) {
			cancelled.push(
				...(await cancel('cancelled_by_master').where('master_id', '=', master.id).execute()),
			);
			await tx
				.updateTable('bookings')
				.set({ guest_name: '', guest_phone: null })
				.where('master_id', '=', master.id)
				.where('guest_name', 'is not', null)
				.execute();
			await tx
				.updateTable('masters')
				.set({
					status: 'hidden',
					name: '',
					slug: `deleted-${master.id}`,
					about: '',
					contact_phone: null,
					address: '',
					lat: null,
					lng: null,
				})
				.where('id', '=', master.id)
				.execute();
			await tx.deleteFrom('working_hours').where('master_id', '=', master.id).execute();
			await tx.deleteFrom('time_blocks').where('master_id', '=', master.id).execute();
			await tx.deleteFrom('favorites').where('master_id', '=', master.id).execute();
			const works = await tx
				.deleteFrom('works')
				.where('master_id', '=', master.id)
				.returning('photo_key')
				.execute();
			photoKeys.push(...works.map((w) => w.photo_key));
			const documents = await tx
				.deleteFrom('master_documents')
				.where('master_id', '=', master.id)
				.returning(['file_key', 'extension'])
				.execute();
			documentFiles.push(...documents.map((d) => `${d.file_key}.${d.extension}`));
			await tx.deleteFrom('waitlist').where('master_id', '=', master.id).execute();
			await tx.deleteFrom('chats').where('master_id', '=', master.id).execute();
		}
		for (const { id } of cancelled) {
			await logEvent(tx, now, {
				bookingId: id,
				actorId: user.id,
				kind: 'cancelled',
				details: { reason: 'account_deleted' },
			});
		}
		await tx.deleteFrom('chats').where('client_id', '=', user.id).execute();
		await tx.deleteFrom('waitlist').where('user_id', '=', user.id).execute();
		await tx.deleteFrom('work_favorites').where('user_id', '=', user.id).execute();
		await tx.deleteFrom('work_likes').where('user_id', '=', user.id).execute();
		await tx.deleteFrom('favorites').where('user_id', '=', user.id).execute();
		await tx.deleteFrom('sessions').where('user_id', '=', user.id).execute();
		if (user.phone) await tx.deleteFrom('login_codes').where('phone', '=', user.phone).execute();
		await tx
			.updateTable('users')
			.set({ phone: null, name: null, deleted_at: now })
			.where('id', '=', user.id)
			.execute();
		await tx
			.insertInto('account_deletions')
			.values({ ...feedback, was_master: master !== undefined, created_at: now })
			.execute();
		return { photoKeys, documentFiles };
	});
	await Promise.all([
		...files.photoKeys.map((key) => ctx.photos.remove(key)),
		...files.documentFiles.map((name) => ctx.documents.remove(name)),
	]);
}
