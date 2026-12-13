import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testApp } from '../helpers.js';

let app: FastifyInstance;

beforeAll(async () => {
  app = await testApp();
});
afterAll(() => app.close());

const get = (url: string) => app.inject({ method: 'GET', url });

describe('GET /api/findings', () => {
  it('searches with q and highlights', async () => {
    const res = await get('/api/findings?q=ookull');

    expect(res.statusCode).toBe(200);
    const body = res.json();

    expect(body.total).toBe(17);
    expect(body.items[0].highlights.entity).toEqual([[0, 6]]);
    expect(body.items[0].finding.entity).toBe('Öökull');
  });

  it('handles URL-encoded Estonian query', async () => {
    const res = await get(`/api/findings?q=${encodeURIComponent('Öökull')}`);

    expect(res.json().total).toBe(17);
  });

  it('accepts type as list and repeated', async () => {
    const a = (await get('/api/findings?type=ip,domain&limit=1')).json();
    const b = (await get('/api/findings?type=ip&type=domain&limit=1')).json();
    const ip = (await get('/api/findings?type=ip&limit=1')).json();

    expect(a.total).toBe(b.total);
    expect(a.total).toBeGreaterThan(ip.total);
  });

  it('filters by case and dates', async () => {
    const r = (await get('/api/findings?caseId=C-104&from=2026-09-01&to=2026-12-31&limit=200')).json();

    expect(r.items.map((h: { finding: { id: string } }) => h.finding.id)).toContain('F-10906');
  });

  it('rejects unknown type and bad dates', async () => {
    const t = await get('/api/findings?type=foo');

    expect(t.statusCode).toBe(400);
    expect(t.json().error).toMatch(/foo/);
    expect((await get('/api/findings?from=garbage')).statusCode).toBe(400);
    expect((await get('/api/findings?to=2026-13-45')).statusCode).toBe(400);
  });

  it('clamps limit and offset', async () => {
    expect((await get('/api/findings?limit=100000')).json().items).toHaveLength(200);
    expect((await get('/api/findings?limit=-1')).json().items).toHaveLength(1);
    expect((await get('/api/findings?limit=abc')).json().items).toHaveLength(50);
    expect((await get('/api/findings?offset=-5&limit=2')).json().items).toHaveLength(2);
  });

  it('survives a very long query', async () => {
    expect((await get(`/api/findings?q=${'a'.repeat(5000)}`)).statusCode).toBe(200);
  });
});

describe('GET /api/findings/:id', () => {
  it('gets finding with related findings', async () => {
    const res = await get('/api/findings/F-10315');

    expect(res.statusCode).toBe(200);
    const body = res.json();

    expect(body.finding.entity).toBe('Öökull');
    expect(body.related).toHaveLength(16);
    expect(body.related.every((f: { id: string }) => f.id !== 'F-10315')).toBe(true);
  });

  it('resolves merged ids, lowercase and suffixed ids', async () => {
    expect((await get('/api/findings/F-20005')).json().finding.id).toBe('F-10048');
    expect((await get('/api/findings/f-10048')).statusCode).toBe(200);
    expect((await get(`/api/findings/${encodeURIComponent('F-10401~2')}`)).json().finding.rawId).toBe('F-10401');
  });

  it('404 for unknown id', async () => {
    const res = await get('/api/findings/F-0');

    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBeTruthy();
  });
});

describe('lists', () => {
  it('lists cases', async () => {
    const cases = (await get('/api/cases')).json();

    expect(cases.length).toBe(40);
    expect(cases[0]).toMatchObject({ caseId: 'C-101' });
  });

  it('lists types', async () => {
    const types = (await get('/api/types')).json();

    expect(types).toHaveLength(6);
  });

  it('returns data quality stats', async () => {
    const stats = (await get('/api/stats')).json();

    expect(stats).toMatchObject({ rawCount: 1032, findingCount: 1002, mergedCount: 30 });
  });

  it('unknown api route is JSON 404', async () => {
    const res = await get('/api/nope');

    expect(res.statusCode).toBe(404);
    expect(res.headers['content-type']).toMatch(/json/);
  });
});

describe('date filters in the UI time zone', () => {
  it('a finding at 01:28 Tallinn time on Oct 1 is in from=2026-10-01', async () => {
    const r = (await get('/api/findings?from=2026-10-01&to=2026-10-01&limit=200')).json();

    expect(r.items.map((h: { finding: { id: string } }) => h.finding.id)).toContain('F-10318');
  });
});
