import path from 'node:path';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance } from 'fastify';

/** Serves the web build of the app, so one address holds both the screens and the API. */
export async function serveWeb(app: FastifyInstance, root: string) {
  await app.register(fastifyStatic, {
    root: path.resolve(root),
    wildcard: false,
    cacheControl: false,
    setHeaders(res, file) {
      // Names of built files contain a hash of the content; the page itself must always be fresh.
      const lasting = file.includes(`${path.sep}_expo${path.sep}`);
      res.header('cache-control', lasting ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  });
}

/** Screens have addresses of their own, and all of them are drawn by the same page. */
export const isScreenRequest = (method: string, url: string, accept = ''): boolean =>
  method === 'GET' && !url.startsWith('/v1') && accept.includes('text/html');
