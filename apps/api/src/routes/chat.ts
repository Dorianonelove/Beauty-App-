import {
  blockChatBody,
  chatMessage,
  chatQuery,
  chatResponse,
  chatsResponse,
  complaintBody,
  idParams,
  newMessageBody,
  ok,
  readBody,
} from '@beauty/contract';
import type { Api } from '../app';
import { addComplaint, getChat, listChats, markRead, sendMessage, setChatBlocked } from '../services/chat';

const OK = { ok: true } as const;

/** The same conversation from both ends: `/chats/<master>` and `/master/chats/<client>`. */
export function chatRoutes({ app, ctx, currentUser }: Api): void {
  for (const side of ['client', 'master'] as const) {
    const root = side === 'client' ? '/chats' : '/master/chats';
    app.get(root, { schema: { response: { 200: chatsResponse } } }, (req) =>
      listChats(ctx, currentUser(req), side),
    );
    app.get(
      `${root}/:id`,
      { schema: { params: idParams, querystring: chatQuery, response: { 200: chatResponse } } },
      (req) => getChat(ctx, currentUser(req), side, req.params.id, req.query.before),
    );
    app.post(
      `${root}/:id/messages`,
      {
        config: { rateLimit: { max: 40, timeWindow: '1 minute' } },
        schema: { params: idParams, body: newMessageBody, response: { 200: chatMessage } },
      },
      (req) => sendMessage(ctx, currentUser(req), side, req.params.id, req.body),
    );
    app.post(
      `${root}/:id/read`,
      { schema: { params: idParams, body: readBody, response: { 200: ok } } },
      async (req) => {
        await markRead(ctx, currentUser(req), side, req.params.id, req.body.upTo);
        return OK;
      },
    );
    app.post(
      `${root}/:id/block`,
      { schema: { params: idParams, body: blockChatBody, response: { 200: ok } } },
      async (req) => {
        await setChatBlocked(ctx, currentUser(req), side, req.params.id, req.body.blocked);
        return OK;
      },
    );
  }

  app.post(
    '/complaints',
    {
      config: { rateLimit: { max: 10, timeWindow: '10 minutes' } },
      schema: { body: complaintBody, response: { 200: ok } },
    },
    async (req) => {
      await addComplaint(ctx, currentUser(req), req.body);
      return OK;
    },
  );
}
