import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import {
  hasZodFastifySchemaValidationErrors,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from '@fastify/type-provider-zod';
import fastify, { type FastifyRequest } from 'fastify';
import { sql } from 'kysely';
import type { Context } from './context';
import type { UserRow } from './db/types';
import { AppError } from './errors';
import { chatRoutes } from './routes/chat';
import { clientRoutes } from './routes/client';
import { masterRoutes } from './routes/master';
import { publicRoutes } from './routes/public';
import { workRoutes } from './routes/works';
import { authenticate } from './services/auth';
import { isScreenRequest, serveWeb } from './web';

declare module 'fastify' {
  interface FastifyRequest {
    user: UserRow | undefined;
  }
}

export interface AppOptions {
  webOrigins: string[];
  trustProxy: boolean;
  logger: boolean;
  /** Requests per minute from one address. */
  rateLimitMax: number;
  /** Folder with the web build of the app, if this server also shows the screens. */
  webDir?: string | undefined;
}

const bearerToken = (req: FastifyRequest) => req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];

function currentUser(req: FastifyRequest): UserRow {
  if (!req.user) throw new AppError('unauthorized');
  return req.user;
}

const reply = (error: AppError) => ({ error: { code: error.code, message: error.message } });

function createServer(options: AppOptions) {
  return fastify({
    trustProxy: options.trustProxy,
    // Request bodies and headers hold phone numbers and tokens, so only the basics are logged.
    logger: options.logger
      ? { serializers: { req: (r) => ({ method: r.method, url: r.url.split('?')[0] }) } }
      : false,
  }).withTypeProvider<ZodTypeProvider>();
}

type Server = ReturnType<typeof createServer>;

export interface Api {
  app: Server;
  ctx: Context;
  currentUser: typeof currentUser;
  bearerToken: typeof bearerToken;
}

export async function buildApp(ctx: Context, options: AppOptions) {
  const app = createServer(options);
  app.setValidatorCompiler(validatorCompiler);
  // Responses are cut down to the contract, so a stray column can never leak to a client.
  app.setSerializerCompiler(serializerCompiler);

  app.setErrorHandler((error: Error & { statusCode?: number }, req, res) => {
    let known: AppError;
    if (error instanceof AppError) known = error;
    else if (hasZodFastifySchemaValidationErrors(error)) known = new AppError('validation', error.message);
    else if (error.statusCode && error.statusCode < 500) known = new AppError('validation', error.message);
    else {
      req.log.error(error);
      known = new AppError('internal');
    }
    return res.status(known.status).send(reply(known));
  });
  app.setNotFoundHandler((req, res) => {
    if (options.webDir && isScreenRequest(req.method, req.url, req.headers.accept))
      return res.sendFile('index.html');
    return res.status(404).send(reply(new AppError('not_found')));
  });

  await app.register(cors, {
    origin: options.webOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });
  await app.register(rateLimit, {
    max: options.rateLimitMax,
    timeWindow: '1 minute',
    errorResponseBuilder: () => new AppError('rate_limited'),
  });

  if (options.webDir) await serveWeb(app, options.webDir);

  app.get('/health', async () => {
    await sql`select 1`.execute(ctx.db);
    return { status: 'ok' };
  });

  app.decorateRequest('user', undefined);
  await app.register(
    async (scope) => {
      scope.addHook('preHandler', async (req) => {
        const token = bearerToken(req);
        if (!token) return;
        req.user = await authenticate(ctx, token);
        // An expired session must send the person to the login screen, not quietly act as a guest.
        if (!req.user && req.url !== '/v1/auth/logout') throw new AppError('unauthorized');
      });
      const api = { app: scope.withTypeProvider<ZodTypeProvider>(), ctx, currentUser, bearerToken };
      publicRoutes(api);
      clientRoutes(api);
      masterRoutes(api);
      workRoutes(api);
      chatRoutes(api);
    },
    { prefix: '/v1' },
  );
  return app;
}
