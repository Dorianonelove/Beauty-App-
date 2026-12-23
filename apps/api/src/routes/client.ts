import {
  waitlistBody,
  waitlistParams,
  waitlistResponse,
  clientBooking,
  clientBookingsResponse,
  createBookingBody,
  disputeBody,
  favoritesResponse,
  idParams,
  me,
  ok,
  requestCodeBody,
  requestCodeResponse,
  rescheduleBody,
  reviewBody,
  updateMeBody,
  verifyCodeBody,
  verifyCodeResponse,
} from '@beauty/contract';
import type { Api } from '../app';
import { deleteAccount } from '../services/account';
import { getMe, logout, requestCode, verifyCode } from '../services/auth';
import {
  cancelAsClient,
  createBooking,
  createReview,
  disputeNoShow,
  getClientBooking,
  listClientBookings,
  rescheduleAsClient,
} from '../services/bookings';
import { listFavorites, setFavorite } from '../services/catalog';
import { joinWaitlist, leaveWaitlist, listWaitlist } from '../services/waitlist';

const OK = { ok: true } as const;

export function clientRoutes({ app, ctx, currentUser, bearerToken }: Api): void {
  // SMS cost money, so these two are limited per address on top of the per-phone limits.
  const strict = { rateLimit: { max: 10, timeWindow: '10 minutes' } };
  app.post(
    '/auth/code',
    { config: strict, schema: { body: requestCodeBody, response: { 200: requestCodeResponse } } },
    (req) => requestCode(ctx, req.body.phone, req.body.acceptedLegalVersion),
  );
  app.post(
    '/auth/verify',
    {
      config: { rateLimit: { max: 30, timeWindow: '10 minutes' } },
      schema: { body: verifyCodeBody, response: { 200: verifyCodeResponse } },
    },
    (req) => verifyCode(ctx, req.body.phone, req.body.code),
  );
  app.post('/auth/logout', { schema: { response: { 200: ok } } }, async (req) => {
    const token = bearerToken(req);
    if (token) await logout(ctx, token);
    return OK;
  });

  app.get('/me', { schema: { response: { 200: me } } }, (req) => getMe(ctx, currentUser(req)));
  app.patch('/me', { schema: { body: updateMeBody, response: { 200: me } } }, async (req) => {
    const user = currentUser(req);
    const { name } = req.body;
    await ctx.db.updateTable('users').set({ name }).where('id', '=', user.id).execute();
    return getMe(ctx, { ...user, name });
  });
  app.delete('/me', { schema: { response: { 200: ok } } }, async (req) => {
    await deleteAccount(ctx, currentUser(req));
    return OK;
  });

  app.get('/me/favorites', { schema: { response: { 200: favoritesResponse } } }, (req) =>
    listFavorites(ctx, currentUser(req).id),
  );
  app.put('/me/favorites/:id', { schema: { params: idParams, response: { 200: ok } } }, async (req) => {
    await setFavorite(ctx, currentUser(req).id, req.params.id, true);
    return OK;
  });
  app.delete('/me/favorites/:id', { schema: { params: idParams, response: { 200: ok } } }, async (req) => {
    await setFavorite(ctx, currentUser(req).id, req.params.id, false);
    return OK;
  });

  app.get('/me/waitlist', { schema: { response: { 200: waitlistResponse } } }, (req) =>
    listWaitlist(ctx, currentUser(req).id),
  );
  const wait = { params: waitlistParams, response: { 200: ok } };
  app.put('/masters/:id/waitlist/:date', { schema: { ...wait, body: waitlistBody } }, async (req) => {
    const { id, date } = req.params;
    await joinWaitlist(ctx, currentUser(req).id, { masterId: id, date, durationMin: req.body.durationMin });
    return OK;
  });
  app.delete('/masters/:id/waitlist/:date', { schema: wait }, async (req) => {
    await leaveWaitlist(ctx, currentUser(req).id, req.params.id, req.params.date);
    return OK;
  });

  const one = { params: idParams, response: { 200: clientBooking } };
  app.get('/bookings', { schema: { response: { 200: clientBookingsResponse } } }, (req) =>
    listClientBookings(ctx, currentUser(req).id),
  );
  app.post('/bookings', { schema: { body: createBookingBody, response: { 200: clientBooking } } }, (req) =>
    createBooking(ctx, currentUser(req), { ...req.body, startsAt: new Date(req.body.startsAt) }),
  );
  app.get('/bookings/:id', { schema: one }, (req) =>
    getClientBooking(ctx, currentUser(req).id, req.params.id),
  );
  app.post('/bookings/:id/reschedule', { schema: { ...one, body: rescheduleBody } }, (req) =>
    rescheduleAsClient(ctx, currentUser(req), req.params.id, new Date(req.body.startsAt)),
  );
  app.post('/bookings/:id/cancel', { schema: one }, (req) =>
    cancelAsClient(ctx, currentUser(req), req.params.id),
  );
  app.post('/bookings/:id/review', { schema: { ...one, body: reviewBody } }, (req) =>
    createReview(ctx, currentUser(req), req.params.id, req.body),
  );
  app.post('/bookings/:id/dispute', { schema: { ...one, body: disputeBody } }, (req) =>
    disputeNoShow(ctx, currentUser(req), req.params.id, req.body.text),
  );
}
