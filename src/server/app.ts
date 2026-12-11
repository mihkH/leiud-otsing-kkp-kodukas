import Fastify, { type FastifyInstance } from 'fastify';
import type { Config } from './config.js';
import type { FindingsStore } from './data/store.js';
import { registerApi } from './http/api.js';

export interface AppDeps {
  store: FindingsStore;
  config: Config;
  logger?: boolean;
}

export async function buildApp({ store, config, logger = false }: AppDeps): Promise<FastifyInstance> {
  void config;
  const app = Fastify({ logger, maxParamLength: 200 });
  app.get('/healthz', async () => ({ status: 'ok' }));
  await registerApi(app, store);
  return app;
}
