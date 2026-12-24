import path from 'node:path';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance } from 'fastify';

export async function serveWeb(app: FastifyInstance, root: string) {
	await app.register(fastifyStatic, {
		root: path.resolve(root),
		wildcard: false,
		cacheControl: false,
		setHeaders(res, file) {
			const lasting = file.includes(`${path.sep}_expo${path.sep}`);
			res.header('cache-control', lasting ? 'public, max-age=31536000, immutable' : 'no-cache');
		},
	});
}

export const isScreenRequest = (method: string, url: string, accept = ''): boolean =>
	method === 'GET' && !url.startsWith('/v1') && accept.includes('text/html');
