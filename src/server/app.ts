import { existsSync } from 'node:fs';
import path from 'node:path';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Config } from './config.js';
import type { FindingsStore } from './data/store.js';
import { registerApi } from './http/api.js';
import { registerMcp } from './mcp/route.js';

export interface AppDeps {
  store: FindingsStore;
  config: Config;
  logger?: boolean;
}

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; " +
    "connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};

export async function buildApp({ store, config, logger = false }: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({ logger, routerOptions: { maxParamLength: 200 } });

  app.addHook('onSend', async (_req, reply) => {
    reply.headers(SECURITY_HEADERS);
  });

  app.get('/healthz', async () => ({ status: 'ok' }));
  await registerApi(app, store);
  registerMcp(app, store, config);

  const hasWeb = existsSync(path.join(config.webDistPath, 'index.html'));

  if (hasWeb) {
    await app.register(fastifyStatic, { root: path.resolve(config.webDistPath) });
  }

  // Client-side routes (/leid/:id …) get index.html; files, API and MCP paths get a real 404.
  app.setNotFoundHandler(async (req, reply) => {
    const url = req.url.split('?')[0] ?? '';
    const isPage = req.method === 'GET' && !url.startsWith('/api/') && !url.startsWith('/mcp') && !path.extname(url);

    if (hasWeb && isPage) {
      return reply.type('text/html').sendFile('index.html');
    }

    return reply.code(404).send({ error: 'Ei leitud' });
  });

  return app;
}
