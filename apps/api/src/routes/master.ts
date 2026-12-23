import {
  availabilityResponse,
  blockBody,
  dayQuery,
  documentBody,
  documentParams,
  guestBookingBody,
  idParams,
  markBody,
  masterBooking,
  masterDay,
  masterSettingsBody,
  myMaster,
  ok,
  pendingResponse,
  replyBody,
  rescheduleBody,
  scheduleBody,
  serviceBody,
} from '@beauty/contract';
import type { Api } from '../app';
import {
  cancelAsMaster,
  confirmBooking,
  createGuestBooking,
  getMasterBooking,
  markVisit,
  masterRescheduleOptions,
  replyToReview,
  rescheduleAsMaster,
} from '../services/bookings';
import { uploadDocument } from '../services/documents';
import {
  addBlock,
  addService,
  archiveService,
  findOwnMaster,
  getMasterDay,
  getMyMaster,
  listPending,
  removeBlock,
  saveMasterSettings,
  saveSchedule,
  startOfGuestBooking,
  submitForReview,
  updateService,
} from '../services/masters';

const OK = { ok: true } as const;

/** The master's own cabinet. The master is always taken from the session, never from the request. */
export function masterRoutes({ app, ctx, currentUser }: Api): void {
  const mine = { response: { 200: myMaster } };
  app.get('/master', { schema: mine }, (req) => getMyMaster(ctx, currentUser(req)));
  app.put('/master', { schema: { ...mine, body: masterSettingsBody } }, (req) =>
    saveMasterSettings(ctx, currentUser(req), req.body),
  );
  app.post('/master/submit', { schema: mine }, (req) => submitForReview(ctx, currentUser(req)));
  app.put(
    '/master/documents/:kind',
    {
      bodyLimit: 8_500_000,
      config: { rateLimit: { max: 20, timeWindow: '10 minutes' } },
      schema: { ...mine, params: documentParams, body: documentBody },
    },
    async (req) => {
      const user = currentUser(req);
      const file = Buffer.from(req.body.fileBase64, 'base64');
      await uploadDocument(ctx, await findOwnMaster(ctx, user), req.params.kind, file);
      return getMyMaster(ctx, user);
    },
  );
  app.put('/master/schedule', { schema: { ...mine, body: scheduleBody } }, (req) =>
    saveSchedule(ctx, currentUser(req), req.body.intervals),
  );
  app.post('/master/services', { schema: { ...mine, body: serviceBody } }, (req) =>
    addService(ctx, currentUser(req), req.body),
  );
  app.put('/master/services/:id', { schema: { ...mine, params: idParams, body: serviceBody } }, (req) =>
    updateService(ctx, currentUser(req), req.params.id, req.body),
  );
  app.delete('/master/services/:id', { schema: { ...mine, params: idParams } }, (req) =>
    archiveService(ctx, currentUser(req), req.params.id),
  );

  app.get('/master/day', { schema: { querystring: dayQuery, response: { 200: masterDay } } }, (req) =>
    getMasterDay(ctx, currentUser(req), req.query.date),
  );
  app.post('/master/blocks', { schema: { body: blockBody, response: { 200: ok } } }, async (req) => {
    await addBlock(ctx, currentUser(req), req.body);
    return OK;
  });
  app.delete('/master/blocks/:id', { schema: { params: idParams, response: { 200: ok } } }, async (req) => {
    await removeBlock(ctx, currentUser(req), req.params.id);
    return OK;
  });

  app.get('/master/bookings/pending', { schema: { response: { 200: pendingResponse } } }, (req) =>
    listPending(ctx, currentUser(req)),
  );
  app.post(
    '/master/bookings',
    { schema: { body: guestBookingBody, response: { 200: masterBooking } } },
    async (req) => {
      const user = currentUser(req);
      const master = await findOwnMaster(ctx, user);
      const { date, time, ...rest } = req.body;
      const startsAt = await startOfGuestBooking(ctx, master, date, time);
      return createGuestBooking(ctx, user, master.id, { ...rest, startsAt });
    },
  );

  const one = { params: idParams, response: { 200: masterBooking } };
  app.get('/master/bookings/:id', { schema: one }, async (req) =>
    getMasterBooking(ctx, (await findOwnMaster(ctx, currentUser(req))).id, req.params.id),
  );
  app.get(
    '/master/bookings/:id/availability',
    { schema: { params: idParams, response: { 200: availabilityResponse } } },
    async (req) => masterRescheduleOptions(ctx, await findOwnMaster(ctx, currentUser(req)), req.params.id),
  );
  app.post('/master/bookings/:id/confirm', { schema: one }, async (req) => {
    const user = currentUser(req);
    return confirmBooking(ctx, user, (await findOwnMaster(ctx, user)).id, req.params.id);
  });
  app.post('/master/bookings/:id/reschedule', { schema: { ...one, body: rescheduleBody } }, async (req) => {
    const user = currentUser(req);
    const { id } = await findOwnMaster(ctx, user);
    return rescheduleAsMaster(ctx, user, id, req.params.id, new Date(req.body.startsAt));
  });
  app.post('/master/bookings/:id/cancel', { schema: one }, async (req) => {
    const user = currentUser(req);
    return cancelAsMaster(ctx, user, (await findOwnMaster(ctx, user)).id, req.params.id);
  });
  app.post('/master/bookings/:id/mark', { schema: { ...one, body: markBody } }, async (req) => {
    const user = currentUser(req);
    return markVisit(ctx, user, (await findOwnMaster(ctx, user)).id, req.params.id, req.body.outcome);
  });
  app.post(
    '/master/reviews/:id/reply',
    { schema: { params: idParams, body: replyBody, response: { 200: ok } } },
    async (req) => {
      const { id } = await findOwnMaster(ctx, currentUser(req));
      await replyToReview(ctx, id, req.params.id, req.body.text);
      return OK;
    },
  );
}
