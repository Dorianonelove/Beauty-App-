import type { WaitlistResponse } from '@beauty/contract';
import type { Context } from '../context';
import { toLocalDate } from '../domain/time';
import { getAvailability } from './availability';
import { findPublished, publishedMasters } from './catalog';
import { getSettings } from './settings';

interface Wait {
  masterId: string;
  date: string;
  durationMin: number;
}

export async function joinWaitlist(ctx: Context, userId: string, wait: Wait): Promise<void> {
  const master = await findPublished(ctx.db, wait.masterId);
  await ctx.db
    .insertInto('waitlist')
    .values({
      user_id: userId,
      master_id: master.id,
      date: wait.date,
      duration_min: wait.durationMin,
      created_at: ctx.now(),
    })
    .onConflict((oc) =>
      oc.columns(['user_id', 'master_id', 'date']).doUpdateSet({ duration_min: wait.durationMin }),
    )
    .execute();
}

export async function leaveWaitlist(ctx: Context, userId: string, masterId: string, date: string) {
  await ctx.db
    .deleteFrom('waitlist')
    .where('user_id', '=', userId)
    .where('master_id', '=', masterId)
    .where('date', '=', date)
    .execute();
}

/** Days the client still waits for, each with the first time that has become free. */
export async function listWaitlist(ctx: Context, userId: string): Promise<WaitlistResponse> {
  const now = ctx.now();
  const { rules } = await getSettings(ctx.db);
  const rows = await publishedMasters(ctx.db)
    .innerJoin('waitlist as w', 'w.master_id', 'masters.id')
    .select(['w.date', 'w.duration_min'])
    .where('w.user_id', '=', userId)
    .orderBy('w.date')
    .limit(50)
    .execute();
  const items = await Promise.all(
    rows
      .filter((r) => r.date >= toLocalDate(now, r.timezone))
      .map(async (r) => {
        const { days } = await getAvailability(ctx.db, {
          masterId: r.id,
          durationMin: r.duration_min,
          zone: r.timezone,
          rules,
          now,
          viewerId: userId,
        });
        const slot = days.find((d) => d.date === r.date)?.slots[0] ?? null;
        return { master: { id: r.id, name: r.name }, date: r.date, slot };
      }),
  );
  return { today: toLocalDate(now, rows[0]?.timezone ?? 'UTC'), items };
}
