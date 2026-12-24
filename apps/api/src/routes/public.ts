import {
	appConfig,
	availabilityQuery,
	availabilityResponse,
	catalogQuery,
	catalogResponse,
	chooseCityBody,
	city,
	citySearchQuery,
	citySearchResponse,
	hotQuery,
	hotResponse,
	idParams,
	masterProfile,
	masterRef,
	pageQuery,
	reviewsResponse,
} from '@beauty/contract';
import { clientAvailability } from '../services/bookings';
import { chooseCity, chooseNearestCity, findCity, searchCities } from '../services/cities';
import { getMasterProfile, listHotOffers, listReviews, searchCatalog } from '../services/catalog';
import { getAppConfig } from '../services/settings';
import type { Api } from '../app';

export function publicRoutes({ app, ctx }: Api): void {
	app.get('/config', { schema: { response: { 200: appConfig } } }, () => getAppConfig(ctx.db));

	app.get(
		'/cities',
		{
			// Looking through a country takes processor time, so typing has its own limit.
			config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
			schema: { querystring: citySearchQuery, response: { 200: citySearchResponse } },
		},
		(req) => ({
			items: searchCities(req.query.country, req.query.q, req.query.lang),
		}),
	);
	app.get('/cities/:id', { schema: { params: idParams, response: { 200: city } } }, (req) =>
		findCity(ctx.db, req.params.id),
	);
	app.post(
		'/cities',
		{
			config: { rateLimit: { max: 30, timeWindow: '10 minutes' } },
			schema: { body: chooseCityBody, response: { 200: city } },
		},
		(req) =>
			'geonameId' in req.body
				? chooseCity(ctx.db, req.body.geonameId)
				: chooseNearestCity(ctx.db, req.body),
	);

	app.get(
		'/masters',
		{ schema: { querystring: catalogQuery, response: { 200: catalogResponse } } },
		(req) => searchCatalog(ctx, req.query, req.user?.id),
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
			schema: {
				params: masterRef,
				querystring: availabilityQuery,
				response: { 200: availabilityResponse },
			},
		},
		(req) => clientAvailability(ctx, req.params.ref, req.query, req.user),
	);
}
