import { buildApp } from '../../src/server/app.js';
import { loadConfig, type Config } from '../../src/server/config.js';
import { loadFindings } from '../../src/server/data/load.js';
import { createStore, type FindingsStore } from '../../src/server/data/store.js';

let storePromise: Promise<FindingsStore> | undefined;

export function realStore(): Promise<FindingsStore> {
  storePromise ??= loadFindings('findings.json').then(createStore);

  return storePromise;
}

export async function testApp(env: Record<string, string> = {}, overrides: Partial<Config> = {}) {
  return buildApp({ store: await realStore(), config: { ...loadConfig(env), ...overrides } });
}
