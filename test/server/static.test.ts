import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testApp } from './helpers.js';

let app: FastifyInstance;

beforeAll(async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'web-'));

  writeFileSync(path.join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
  mkdirSync(path.join(dir, 'assets'));
  writeFileSync(path.join(dir, 'assets', 'app.js'), 'console.log(1)');
  app = await testApp({}, { webDistPath: dir });
});
afterAll(() => app.close());

describe('static SPA', () => {
  it('serves index.html at /', async () => {
    const res = await app.inject({ url: '/' });

    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('id="root"');
  });

  it('serves assets', async () => {
    const res = await app.inject({ url: '/assets/app.js' });

    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('console.log');
  });

  it('falls back to index.html for client routes', async () => {
    const res = await app.inject({ url: '/leid/F-10048' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
  });

  it('keeps API 404s as JSON', async () => {
    const res = await app.inject({ url: '/api/nope' });

    expect(res.statusCode).toBe(404);
    expect(res.headers['content-type']).toMatch(/json/);
  });

  it('missing asset is 404, not index.html', async () => {
    expect((await app.inject({ url: '/assets/missing.js' })).statusCode).toBe(404);
  });

  it('sets basic security headers', async () => {
    const res = await app.inject({ url: '/' });

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(String(res.headers['content-security-policy'])).toContain("script-src 'self'");
  });
});

it('runs without a built UI', async () => {
  const bare = await testApp({}, { webDistPath: path.join(tmpdir(), 'does-not-exist-xyz') });

  expect((await bare.inject({ url: '/healthz' })).statusCode).toBe(200);
  await bare.close();
});
