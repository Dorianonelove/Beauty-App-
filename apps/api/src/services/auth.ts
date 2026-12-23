import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { Me } from '@beauty/contract';
import { sql } from 'kysely';
import type { Context } from '../context';
import type { UserRow } from '../db/types';
import { DAY, HOUR } from '../domain/time';
import { AppError } from '../errors';
import { reliabilityByUser } from './reliability';
import { getSettings } from './settings';

const CODE_TTL_MS = 5 * 60_000;
const RESEND_AFTER_SEC = 60;
const MAX_CODES_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;
const SESSION_TTL_MS = 180 * DAY;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const hashCode = (ctx: Context, phone: string, code: string) =>
  createHmac('sha256', ctx.codeSecret).update(`${phone}:${code}`).digest('hex');
const sameHash = (a: string, b: string) => timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function requestCode(ctx: Context, phone: string, acceptedLegalVersion: string) {
  const { legalVersion } = await getSettings(ctx.db);
  if (acceptedLegalVersion !== legalVersion) throw new AppError('consent_required');

  const now = ctx.now();
  const code = ctx.demoCode ?? String(randomInt(0, 1_000_000)).padStart(6, '0');
  await ctx.db.transaction().execute(async (tx) => {
    // Parallel requests for one phone must not slip past the limits together.
    await sql`select pg_advisory_xact_lock(hashtextextended(${phone}, 0))`.execute(tx);
    const recent = await tx
      .selectFrom('login_codes')
      .select('created_at')
      .where('phone', '=', phone)
      .where('created_at', '>', new Date(+now - HOUR))
      .orderBy('created_at', 'desc')
      .execute();
    const last = recent[0];
    if (recent.length >= MAX_CODES_PER_HOUR || (last && +now - +last.created_at < RESEND_AFTER_SEC * 1000)) {
      throw new AppError('rate_limited');
    }
    await tx
      .insertInto('login_codes')
      .values({
        phone,
        code_hash: hashCode(ctx, phone, code),
        legal_version: legalVersion,
        created_at: now,
        expires_at: new Date(+now + CODE_TTL_MS),
      })
      .execute();
  });
  await ctx.sms.sendLoginCode(phone, code);
  return { retryAfterSec: RESEND_AFTER_SEC };
}

export async function verifyCode(ctx: Context, phone: string, code: string) {
  const now = ctx.now();
  // A failed attempt has to be committed, so failures are returned from the transaction, not thrown.
  const result = await ctx.db.transaction().execute(async (tx) => {
    const row = await tx
      .selectFrom('login_codes')
      .selectAll()
      .where('phone', '=', phone)
      .orderBy('created_at', 'desc')
      .limit(1)
      .forUpdate()
      .executeTakeFirst();
    if (!row || row.used_at || row.expires_at <= now || row.attempts >= MAX_ATTEMPTS) {
      return { failure: 'code_expired' as const };
    }
    if (!sameHash(row.code_hash, hashCode(ctx, phone, code))) {
      await tx
        .updateTable('login_codes')
        .set({ attempts: row.attempts + 1 })
        .where('id', '=', row.id)
        .execute();
      return { failure: 'code_invalid' as const };
    }
    await tx.updateTable('login_codes').set({ used_at: now }).where('id', '=', row.id).execute();

    await tx
      .insertInto('users')
      .values({ phone, created_at: now })
      .onConflict((oc) => oc.column('phone').doNothing())
      .execute();
    const user = await tx
      .selectFrom('users')
      .selectAll()
      .where('phone', '=', phone)
      .executeTakeFirstOrThrow();
    if (user.blocked_at) return { failure: 'user_blocked' as const };

    await tx
      .insertInto('consents')
      .values({ user_id: user.id, legal_version: row.legal_version, accepted_at: row.created_at })
      .onConflict((oc) => oc.doNothing())
      .execute();
    const token = randomBytes(32).toString('base64url');
    await tx
      .insertInto('sessions')
      .values({
        token_hash: hashToken(token),
        user_id: user.id,
        created_at: now,
        expires_at: new Date(+now + SESSION_TTL_MS),
      })
      .execute();
    return { failure: undefined, token, user };
  });
  if (result.failure !== undefined) throw new AppError(result.failure);
  return { token: result.token, me: await getMe(ctx, result.user) };
}

export async function authenticate(ctx: Context, token: string): Promise<UserRow | undefined> {
  return ctx.db
    .selectFrom('sessions')
    .innerJoin('users', 'users.id', 'sessions.user_id')
    .selectAll('users')
    .where('sessions.token_hash', '=', hashToken(token))
    .where('sessions.expires_at', '>', ctx.now())
    .where('users.blocked_at', 'is', null)
    .where('users.deleted_at', 'is', null)
    .executeTakeFirst();
}

export async function logout(ctx: Context, token: string): Promise<void> {
  await ctx.db.deleteFrom('sessions').where('token_hash', '=', hashToken(token)).execute();
}

export async function getMe(ctx: Context, user: UserRow): Promise<Me> {
  const master = await ctx.db
    .selectFrom('masters')
    .select('id')
    .where('user_id', '=', user.id)
    .executeTakeFirst();
  const reliability = await reliabilityByUser(ctx.db, [user.id]);
  return {
    id: user.id,
    phone: user.phone!,
    name: user.name,
    isMaster: master !== undefined,
    reliability: reliability.get(user.id)!.score,
  };
}
