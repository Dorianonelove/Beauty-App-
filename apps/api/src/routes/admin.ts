import { createHash, timingSafeEqual } from 'node:crypto';
import {
	adminDocumentsBody,
	adminQueue,
	adminQueueQuery,
	FLAGS,
	languageCode,
	adminResolveBody,
	adminStatusBody,
	documentKind,
	idParams,
	ok,
} from '@beauty/contract';
import { z } from 'zod';
import { ADMIN_HTML, ADMIN_SCRIPT } from '../admin/page';
import type { Server } from '../app';
import type { Context } from '../context';
import { AppError } from '../errors';
import {
	getQueue,
	readDocument,
	resolveComplaint,
	reviewDocuments,
	setMasterStatus,
} from '../services/admin';

const digest = (text: string) => createHash('sha256').update(text).digest();
const OK = { ok: true } as const;
const CONTENT_TYPES = {
	pdf: 'application/pdf',
	jpg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp',
} as const;
const POLICY = "default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'";

export function adminRoutes(app: Server, ctx: Context, token: string): void {
	const expected = digest(`Bearer ${token}`);
	const limit = { rateLimit: { max: 120, timeWindow: '1 minute' } };

	app.get('/admin', (_req, res) =>
		res
			.header('content-security-policy', POLICY)
			.header('cache-control', 'no-store')
			.type('text/html')
			.send(ADMIN_HTML),
	);
	// The same flags the app shows. The policy above allows images from this server only.
	app.get('/admin/flags/:code', (req, res) => {
		const code = languageCode.safeParse((req.params as { code: string }).code);
		if (!code.success) return res.status(404).send();
		return res.header('cache-control', 'max-age=86400').type('image/svg+xml').send(FLAGS[code.data]);
	});
	app.get('/admin/app.js', (_req, res) => res.type('text/javascript').send(ADMIN_SCRIPT));

	void app.register(
		async (plain) => {
			const scope = plain as unknown as Server;
			// After the request limit, so that guessing the token is limited too.
			scope.addHook('preValidation', async (req, res) => {
				if (!timingSafeEqual(digest(req.headers.authorization ?? ''), expected))
					throw new AppError('unauthorized');
				void res.header('cache-control', 'no-store');
			});
			scope.get(
				'/queue',
				{ config: limit, schema: { querystring: adminQueueQuery, response: { 200: adminQueue } } },
				(req) => {
					const { status, by, q } = req.query;
					return getQueue(ctx, status, by && q ? { by, q } : undefined);
				},
			);
			scope.post(
				'/masters/:id/status',
				{ config: limit, schema: { params: idParams, body: adminStatusBody, response: { 200: ok } } },
				async (req) => {
					await setMasterStatus(ctx, req.params.id, req.body.status);
					req.log.info(
						{ masterId: req.params.id, status: req.body.status },
						'admin: master status',
					);
					return OK;
				},
			);
			scope.post(
				'/masters/:id/documents',
				{
					config: limit,
					schema: { params: idParams, body: adminDocumentsBody, response: { 200: ok } },
				},
				async (req) => {
					await reviewDocuments(ctx, req.params.id, req.body.approve);
					req.log.info({ masterId: req.params.id, approve: req.body.approve }, 'admin: documents');
					return OK;
				},
			);
			scope.get(
				'/masters/:id/documents/:kind',
				{ config: limit, schema: { params: z.object({ id: z.uuid(), kind: documentKind }) } },
				async (req, res) => {
					const { content, extension } = await readDocument(ctx, req.params.id, req.params.kind);
					req.log.info(
						{ masterId: req.params.id, kind: req.params.kind },
						'admin: document opened',
					);
					return res.type(CONTENT_TYPES[extension]).send(content);
				},
			);
			scope.post(
				'/complaints/:id/resolve',
				{
					config: limit,
					schema: { params: idParams, body: adminResolveBody, response: { 200: ok } },
				},
				async (req) => {
					await resolveComplaint(ctx, req.params.id, req.body.hide);
					req.log.info({ complaintId: req.params.id, hide: req.body.hide }, 'admin: complaint');
					return OK;
				},
			);
		},
		{ prefix: '/v1/admin' },
	);
}
