import type { Context } from '../context';
import { DAY, toLocalDate } from '../domain/time';
import { expirePending } from './bookings';
import { checkWaitlist, queueReminders } from './notifications';

/** Safe to run on several servers at once: every statement only touches rows that are due. */
export async function runMaintenance(ctx: Context): Promise<void> {
	const now = ctx.now();
	await ctx.db.transaction().execute((tx) => expirePending(tx, now));
	await ctx.db
		.deleteFrom('login_codes')
		.where('created_at', '<', new Date(+now - DAY))
		.execute();
	await ctx.db
		.deleteFrom('waitlist')
		.where('date', '<', toLocalDate(new Date(+now - DAY), 'UTC'))
		.execute();
	await ctx.db
		.deleteFrom('notifications')
		.where('created_at', '<', new Date(+now - 2 * DAY))
		.execute();
	await queueReminders(ctx);
	await checkWaitlist(ctx);
	await ctx.db.deleteFrom('sessions').where('expires_at', '<=', now).execute();
}
