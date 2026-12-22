import {
  feedQuery,
  feedResponse,
  idParams,
  masterRef,
  newWorkBody,
  ok,
  photoParams,
  worksResponse,
} from '@beauty/contract';
import type { Api } from '../app';
import { findOwnMaster } from '../services/masters';
import {
  addWork,
  getFeed,
  getMasterWorks,
  getSimilarWorks,
  listFavoriteWorks,
  listOwnWorks,
  readPhoto,
  removeWork,
  setFavoriteWork,
  setLike,
} from '../services/works';

const OK = { ok: true } as const;

export function workRoutes({ app, ctx, currentUser }: Api): void {
  const list = { response: { 200: worksResponse } };
  app.get('/feed', { schema: { querystring: feedQuery, response: { 200: feedResponse } } }, (req) =>
    getFeed(ctx, req.query, req.user?.id),
  );
  app.get('/masters/:ref/works', { schema: { ...list, params: masterRef } }, (req) =>
    getMasterWorks(ctx, req.params.ref, req.user?.id),
  );
  app.get('/works/:id/similar', { schema: { ...list, params: idParams } }, (req) =>
    getSimilarWorks(ctx, req.params.id, req.user?.id),
  );
  app.put('/works/:id/like', { schema: { params: idParams, response: { 200: ok } } }, async (req) => {
    await setLike(ctx, currentUser(req).id, req.params.id, true);
    return OK;
  });
  app.delete('/works/:id/like', { schema: { params: idParams, response: { 200: ok } } }, async (req) => {
    await setLike(ctx, currentUser(req).id, req.params.id, false);
    return OK;
  });

  app.get('/me/favorites/works', { schema: list }, (req) => listFavoriteWorks(ctx, currentUser(req).id));
  app.put('/me/favorites/works/:id', { schema: { params: idParams, response: { 200: ok } } }, async (req) => {
    await setFavoriteWork(ctx, currentUser(req).id, req.params.id, true);
    return OK;
  });
  app.delete(
    '/me/favorites/works/:id',
    { schema: { params: idParams, response: { 200: ok } } },
    async (req) => {
      await setFavoriteWork(ctx, currentUser(req).id, req.params.id, false);
      return OK;
    },
  );

  // One screen of the feed loads many pictures, so they do not count towards the request limit.
  app.get(
    '/photos/:key/:size',
    { config: { rateLimit: false }, schema: { params: photoParams } },
    async (req, res) => {
      const file = await readPhoto(ctx, req.params.key, req.params.size);
      // A day at most, so a photo hidden by moderation also disappears from caches.
      return res
        .header('cache-control', 'public, max-age=86400')
        .header('x-content-type-options', 'nosniff')
        .header('cross-origin-resource-policy', 'cross-origin')
        .type('image/jpeg')
        .send(file);
    },
  );

  app.get('/master/works', { schema: list }, async (req) => {
    const user = currentUser(req);
    return listOwnWorks(ctx, (await findOwnMaster(ctx, user)).id, user);
  });
  app.post(
    '/master/works',
    {
      bodyLimit: 8_500_000,
      config: { rateLimit: { max: 60, timeWindow: '10 minutes' } },
      schema: { ...list, body: newWorkBody },
    },
    async (req) => {
      const user = currentUser(req);
      const { id } = await findOwnMaster(ctx, user);
      await addWork(ctx, id, req.body);
      return listOwnWorks(ctx, id, user);
    },
  );
  app.delete('/master/works/:id', { schema: { ...list, params: idParams } }, async (req) => {
    const user = currentUser(req);
    const { id } = await findOwnMaster(ctx, user);
    await removeWork(ctx, id, req.params.id);
    return listOwnWorks(ctx, id, user);
  });
}
