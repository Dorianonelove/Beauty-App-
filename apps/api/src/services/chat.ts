import {
  CHAT_PHRASES,
  type ChatMessage,
  type ChatResponse,
  type ChatSide,
  type ChatsResponse,
  type ComplaintBody,
  type NewMessageBody,
} from '@beauty/contract';
import { type Selectable, sql } from 'kysely';
import type { Context } from '../context';
import type { Database, UserRow } from '../db/types';
import { AppError } from '../errors';
import { averageScore, findPublished, loadScores } from './catalog';
import { findOwnMaster } from './masters';
import { reliabilityByUser } from './reliability';

const PAGE = 50;

/** Who is talking to whom. There is one conversation for each master and client. */
interface Pair {
  side: ChatSide;
  masterId: string;
  clientId: string;
}

/** For a client `peerId` is a master, for a master it is a client. */
async function pairOf(ctx: Context, user: UserRow, side: ChatSide, peerId: string): Promise<Pair> {
  if (side === 'client') return { side, masterId: peerId, clientId: user.id };
  return { side, masterId: (await findOwnMaster(ctx, user)).id, clientId: peerId };
}

const findChat = (ctx: Context, { masterId, clientId }: Pair) =>
  ctx.db
    .selectFrom('chats')
    .selectAll()
    .where('master_id', '=', masterId)
    .where('client_id', '=', clientId)
    .executeTakeFirst();

type MessageRow = Selectable<Database['chat_messages']>;
const toMessage = (m: Pick<MessageRow, 'id' | 'sender' | 'phrase' | 'body' | 'sent_at'>): ChatMessage => ({
  id: m.id,
  from: m.sender,
  phrase: m.phrase,
  text: m.body,
  sentAt: m.sent_at.toISOString(),
});

/**
 * A client may write to any master in the catalog. A master may answer, or write first to somebody
 * who has booked with them, but cannot send messages to strangers.
 */
async function mayWrite(ctx: Context, pair: Pair, hasChat: boolean): Promise<boolean> {
  if (pair.side === 'client') {
    const master = await findPublished(ctx.db, pair.masterId).catch((error: unknown) => {
      if (error instanceof AppError && error.code === 'not_found') return null;
      throw error;
    });
    return master !== null && master.user_id !== pair.clientId;
  }
  const client = await ctx.db
    .selectFrom('users')
    .select('id')
    .where('id', '=', pair.clientId)
    .where('deleted_at', 'is', null)
    .where('blocked_at', 'is', null)
    .executeTakeFirst();
  if (!client) return false;
  if (hasChat) return true;
  const booking = await ctx.db
    .selectFrom('bookings')
    .select('id')
    .where('master_id', '=', pair.masterId)
    .where('client_id', '=', pair.clientId)
    .limit(1)
    .executeTakeFirst();
  return booking !== undefined;
}

async function loadPeers(ctx: Context, side: ChatSide, ids: string[]) {
  if (ids.length === 0) return new Map<string, ChatResponse['peer']>();
  if (side === 'client') {
    const [rows, scores] = await Promise.all([
      ctx.db.selectFrom('masters').select(['id', 'name']).where('id', 'in', ids).execute(),
      loadScores(ctx.db, ids),
    ]);
    return new Map(rows.map((r) => [r.id, { ...r, rating: averageScore(scores.get(r.id)) }]));
  }
  const [rows, reliability] = await Promise.all([
    ctx.db.selectFrom('users').select(['id', 'name']).where('id', 'in', ids).execute(),
    reliabilityByUser(ctx.db, ids),
  ]);
  return new Map(
    rows.map((r) => [r.id, { id: r.id, name: r.name ?? '', rating: reliability.get(r.id)!.score }]),
  );
}

export async function listChats(ctx: Context, user: UserRow, side: ChatSide): Promise<ChatsResponse> {
  const own = side === 'client' ? user.id : (await findOwnMaster(ctx, user)).id;
  const rows = await ctx.db
    .selectFrom('chats as c')
    .innerJoinLateral(
      (eb) =>
        eb
          .selectFrom('chat_messages')
          .selectAll('chat_messages')
          .whereRef('chat_id', '=', 'c.id')
          .orderBy('id', 'desc')
          .limit(1)
          .as('last'),
      (join) => join.onTrue(),
    )
    .select([
      'last.id',
      'last.sender',
      'last.phrase',
      'last.body',
      'last.sent_at',
      'c.master_id',
      'c.client_id',
      sql<number>`(
        select count(*)::int from chat_messages m
        where m.chat_id = c.id and m.sender <> ${side}::chat_side
          and m.id > ${sql.ref(side === 'client' ? 'c.client_read_id' : 'c.master_read_id')}
      )`.as('unread'),
    ])
    .where(side === 'client' ? 'c.client_id' : 'c.master_id', '=', own)
    .orderBy('last.id', 'desc')
    .limit(200)
    .execute();
  const peerId = (r: (typeof rows)[number]) => (side === 'client' ? r.master_id : r.client_id);
  const peers = await loadPeers(ctx, side, rows.map(peerId));
  return {
    items: rows.map((r) => ({ peer: peers.get(peerId(r))!, last: toMessage(r), unread: r.unread })),
  };
}

export async function getChat(
  ctx: Context,
  user: UserRow,
  side: ChatSide,
  peerId: string,
  before?: number,
): Promise<ChatResponse> {
  const pair = await pairOf(ctx, user, side, peerId);
  const chat = await findChat(ctx, pair);
  const allowed = await mayWrite(ctx, pair, chat !== undefined);
  if (!chat && !allowed) throw new AppError('not_found');
  let query = ctx.db
    .selectFrom('chat_messages')
    .selectAll()
    .where('chat_id', '=', chat?.id ?? null)
    .orderBy('id', 'desc')
    .limit(PAGE + 1);
  if (before) query = query.where('id', '<', before);
  const rows = chat ? await query.execute() : [];
  return {
    peer: (await loadPeers(ctx, side, [peerId])).get(peerId)!,
    messages: rows.slice(0, PAGE).reverse().map(toMessage),
    hasOlder: rows.length > PAGE,
    canWrite: allowed && !chat?.blocked_by_client && !chat?.blocked_by_master,
    blockedByMe: (side === 'client' ? chat?.blocked_by_client : chat?.blocked_by_master) ?? false,
  };
}

export async function sendMessage(
  ctx: Context,
  user: UserRow,
  side: ChatSide,
  peerId: string,
  input: NewMessageBody,
): Promise<ChatMessage> {
  if (!user.name) throw new AppError('profile_incomplete', 'A name is required');
  if ('phrase' in input && !(input.phrase in CHAT_PHRASES[side])) {
    throw new AppError('validation', 'Unknown phrase');
  }
  const pair = await pairOf(ctx, user, side, peerId);
  if (!(await mayWrite(ctx, pair, (await findChat(ctx, pair)) !== undefined)))
    throw new AppError('not_found');
  return ctx.db.transaction().execute(async (tx) => {
    // The update changes nothing, but it locks the row and returns it whether or not it is new.
    const chat = await tx
      .insertInto('chats')
      .values({ master_id: pair.masterId, client_id: pair.clientId })
      .onConflict((oc) => oc.columns(['master_id', 'client_id']).doUpdateSet({ master_id: pair.masterId }))
      .returningAll()
      .executeTakeFirstOrThrow();
    if (chat.blocked_by_client || chat.blocked_by_master) throw new AppError('forbidden');
    const repeated = await tx
      .selectFrom('chat_messages')
      .selectAll()
      .where('chat_id', '=', chat.id)
      .where('sender', '=', side)
      .where('idempotency_key', '=', input.idempotencyKey)
      .executeTakeFirst();
    if (repeated) return toMessage(repeated);
    const row = await tx
      .insertInto('chat_messages')
      .values({
        chat_id: chat.id,
        sender: side,
        phrase: 'phrase' in input ? input.phrase : null,
        body: 'text' in input ? input.text : null,
        idempotency_key: input.idempotencyKey,
        sent_at: ctx.now(),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toMessage(row);
  });
}

export async function markRead(ctx: Context, user: UserRow, side: ChatSide, peerId: string, upTo: number) {
  const pair = await pairOf(ctx, user, side, peerId);
  const column = side === 'client' ? 'client_read_id' : 'master_read_id';
  await ctx.db
    .updateTable('chats')
    .set({ [column]: upTo })
    .where('master_id', '=', pair.masterId)
    .where('client_id', '=', pair.clientId)
    .where(column, '<', upTo)
    .execute();
}

export async function setChatBlocked(
  ctx: Context,
  user: UserRow,
  side: ChatSide,
  peerId: string,
  blocked: boolean,
) {
  const pair = await pairOf(ctx, user, side, peerId);
  const { numUpdatedRows } = await ctx.db
    .updateTable('chats')
    .set({ [side === 'client' ? 'blocked_by_client' : 'blocked_by_master']: blocked })
    .where('master_id', '=', pair.masterId)
    .where('client_id', '=', pair.clientId)
    .executeTakeFirst();
  if (numUpdatedRows === 0n) throw new AppError('not_found');
}

/** Complaints wait for the administrator; nothing is hidden automatically. */
export async function addComplaint(ctx: Context, user: UserRow, input: ComplaintBody): Promise<void> {
  const table = { master: 'masters', work: 'works', review: 'reviews', client: 'users' } as const;
  const known = await ctx.db
    .selectFrom(table[input.target])
    .select('id')
    .where('id', '=', input.targetId)
    .executeTakeFirst();
  if (!known) throw new AppError('not_found');
  await ctx.db
    .insertInto('complaints')
    .values({
      author_id: user.id,
      target: input.target,
      target_id: input.targetId,
      body: input.text,
      created_at: ctx.now(),
    })
    .execute();
}
