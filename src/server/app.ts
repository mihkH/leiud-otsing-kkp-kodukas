import Fastify, { type FastifyInstance } from 'fastify';
import type { Config } from './config.js';

export interface AppDeps {
  // Replaced by FindingsStore once the search index exists.
  store: unknown;
  config: Config;
}

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  void deps;
  const app = Fastify({ logger: false });
  app.get('/healthz', async () => ({ status: 'ok' }));
  return app;
}
