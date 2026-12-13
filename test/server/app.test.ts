import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/server/app.js';
import { loadConfig } from '../../src/server/config.js';
import { realStore } from './helpers.js';

describe('app', () => {
  it('healthz returns ok', async () => {
    const app = await buildApp({ store: await realStore(), config: loadConfig({}) });
    const res = await app.inject({ url: '/healthz' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
    await app.close();
  });

  it('loadConfig reads env with defaults', () => {
    const c = loadConfig({ PORT: '4000', MCP_ALLOWED_ORIGINS: 'https://a.example, https://b.example' });

    expect(c.port).toBe(4000);
    expect(c.host).toBe('127.0.0.1');
    expect(c.findingsPath).toBe('./findings.json');
    expect(c.mcpAllowedOrigins).toEqual(['https://a.example', 'https://b.example']);
    expect(loadConfig({}).mcpAllowedOrigins).toEqual(['http://localhost:3000', 'http://127.0.0.1:3000']);
  });
});
