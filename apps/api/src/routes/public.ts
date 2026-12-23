import {
  appConfig,
  availabilityQuery,
  availabilityResponse,
  catalogQuery,
  catalogResponse,
  hotQuery,
  hotResponse,
  masterProfile,
  masterRef,
  pageQuery,
  reviewsResponse,
} from '@beauty/contract';
import { clientAvailability } from '../services/bookings';
import { getMasterProfile, listHotOffers, listReviews, searchCatalog } from '../services/catalog';
import { getAppConfig } from '../services/settings';
import type { Api } from '../app';

/** Browsing works without signing in. */
export function publicRoutes({ app, ctx }: Api): void {
  app.get('/config', { schema: { response: { 200: appConfig } } }, () => getAppConfig(ctx.db));

  app.get('/masters', { schema: { querystring: catalogQuery, response: { 200: catalogResponse } } }, (req) =>
    searchCatalog(ctx, req.query, req.user?.id),
  );
  app.get('/hot', { schema: { querystring: hotQuery, response: { 200: hotResponse } } }, (req) =>
    listHotOffers(ctx, req.query, req.user?.id),
  );
  app.get('/masters/:ref', { schema: { params: masterRef, response: { 200: masterProfile } } }, (req) =>
    getMasterProfile(ctx, req.params.ref, req.user?.id),
  );
  app.get(
    '/masters/:ref/reviews',
    { schema: { params: masterRef, querystring: pageQuery, response: { 200: reviewsResponse } } },
    (req) => listReviews(ctx, req.params.ref, req.query),
  );
  app.get(
    '/masters/:ref/availability',
    {
      schema: { params: masterRef, querystring: availabilityQuery, response: { 200: availabilityResponse } },
    },
    (req) => clientAvailability(ctx, req.params.ref, req.query, req.user),
  );
}
