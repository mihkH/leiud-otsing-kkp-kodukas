// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FindingPage } from '../../src/web/pages/FindingPage';
import { SearchPage } from '../../src/web/pages/SearchPage';
import { finding } from './fixtures';

const calls: string[] = [];

function mockApi(routes: Record<string, unknown>) {
  vi.stubGlobal('fetch', async (input: string) => {
    calls.push(input);
    const path = input.split('?')[0]!;
    const body = routes[path];

    return new Response(JSON.stringify(body ?? { error: 'x' }), { status: body ? 200 : 404 });
  });
}

beforeEach(() => {
  calls.length = 0;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/" element={<SearchPage />} />
        <Route path="/leid/:id" element={<FindingPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

it('SearchPage shows highlighted results and filters by type', async () => {
  mockApi({
    '/api/types': [
      { type: 'alias', count: 164 },
      { type: 'ip', count: 171 },
    ],
    '/api/cases': [{ caseId: 'C-137', count: 31, types: {} }],
    '/api/findings': {
      total: 1,
      items: [{ finding: finding(), score: 1, highlights: { entity: [[0, 6]], notes: [] } }],
    },
  });
  renderAt('/?q=ookull');
  const mark = await screen.findByText('Öökull', { selector: 'mark' });

  expect(mark).toBeTruthy();
  expect(screen.getByText(/1 tulemus/)).toBeTruthy();
  expect(calls.some((c) => c.startsWith('/api/findings?') && c.includes('q=ookull'))).toBe(true);

  fireEvent.click(await screen.findByRole('checkbox', { name: /^IP/ }));
  await waitFor(() => expect(calls.some((c) => c.startsWith('/api/findings?') && c.includes('type=ip'))).toBe(true));
});

it('FindingPage shows hostile notes as text, the source, and data issues', async () => {
  const hostile = finding({
    id: 'F-10062',
    notes: "<script>alert('escape your output')</script>",
    sourceUrl: null,
    rawSourceUrl: 'data:text/html,<h1>hi</h1>',
    dataIssues: ['url_unsafe', 'timestamp_epoch'],
    rawObservedAt: 1789624672000,
  });

  mockApi({ '/api/findings/F-10062': { finding: hostile, related: [finding({ id: 'F-10158' })] } });
  const { container } = renderAt('/leid/F-10062');

  await screen.findByText("<script>alert('escape your output')</script>");
  expect(container.querySelector('script')).toBeNull();
  expect(container.querySelector('a[href^="data:"]')).toBeNull();
  expect(container.textContent).toMatch(/ebaturvaline/i);
  expect(screen.getByRole('link', { name: /F-10158/ })).toBeTruthy();
});

it('FindingPage shows a not-found message', async () => {
  mockApi({});
  renderAt('/leid/F-0');
  expect(await screen.findByText(/ei leitud/i)).toBeTruthy();
});
