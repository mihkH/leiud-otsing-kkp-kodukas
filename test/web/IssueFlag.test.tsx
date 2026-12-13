// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { IssueFlag } from '../../src/web/components/IssueFlag';
import { issueDetail } from '../../src/web/labels';
import { finding } from './fixtures';

afterEach(cleanup);

const corrected = finding({
  entity: '192.0.2.14',
  type: 'ip',
  rawType: 'Domain',
  observedAt: '2026-09-10T11:11:30.000Z',
  rawObservedAt: 1789039890000,
  dataIssues: ['type_normalized', 'type_corrected', 'timestamp_epoch'],
});

describe('issueDetail', () => {
  it('shows the concrete change for type and timestamp fixes', () => {
    expect(issueDetail(corrected, 'type_corrected')).toBe('"Domain" → IP');
    expect(issueDetail(corrected, 'timestamp_epoch')).toBe('1789039890000 → 10.09.2026, 14:11');
  });

  it('shows case, url, id and merge details', () => {
    expect(issueDetail(finding({ rawCaseId: ' c-117', caseIds: ['C-117'] }), 'case_id_normalized')).toBe(
      '" c-117" → C-117',
    );
    expect(issueDetail(finding({ rawCaseId: ['C-104', 'C-122'], caseIds: ['C-104', 'C-122'] }), 'multiple_cases')).toBe(
      'C-104, C-122',
    );
    expect(issueDetail(finding({ rawSourceUrl: 'javascript:alert(1)' }), 'url_unsafe')).toBe('javascript:alert(1)');
    expect(issueDetail(finding({ id: 'F-10401~2', rawId: 'F-10401' }), 'duplicate_id')).toBe('F-10401 → F-10401~2');
    expect(issueDetail(finding({ duplicateIds: ['F-20005', 'F-20006'] }), 'merged_duplicates')).toBe(
      'F-20005, F-20006',
    );
    expect(issueDetail(finding(), 'missing_notes')).toBeNull();
  });
});

describe('IssueFlag', () => {
  it('renders nothing for a clean finding', () => {
    const { container } = render(<IssueFlag finding={finding()} />);

    expect(container.textContent).toBe('');
  });

  it('is focusable and described by a tooltip listing every correction', () => {
    render(<IssueFlag finding={corrected} />);
    const flag = screen.getByRole('button', { name: /korrastatud/ });
    const tip = screen.getByRole('tooltip', { hidden: true });

    expect(flag.getAttribute('aria-describedby')).toBe(tip.id);
    expect(tip.textContent).toContain('Märgitud tüüp ei vastanud olemi kujule');
    expect(tip.textContent).toContain('"Domain" → IP');
    expect(tip.textContent).toContain('Unixi millisekundites');
    expect(tip.querySelectorAll('li')).toHaveLength(3);
  });

  it('opens on click/tap and closes on Escape', () => {
    render(<IssueFlag finding={corrected} />);
    const flag = screen.getByRole('button', { name: /korrastatud/ });

    expect(flag.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(flag);
    expect(flag.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(flag, { key: 'Escape' });
    expect(flag.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens on hover and keyboard focus', () => {
    render(<IssueFlag finding={corrected} />);
    const flag = screen.getByRole('button', { name: /korrastatud/ });

    fireEvent.mouseEnter(flag);
    expect(flag.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(flag, { key: 'Escape' });
    fireEvent.focus(flag);
    expect(flag.getAttribute('aria-expanded')).toBe('true');
  });

  it('shows hostile raw values as text', () => {
    const { container } = render(
      <IssueFlag
        finding={finding({ sourceUrl: null, rawSourceUrl: 'data:text/html,<h1>hi</h1>', dataIssues: ['url_unsafe'] })}
      />,
    );

    expect(container.querySelector('h1')).toBeNull();
    expect(container.textContent).toContain('data:text/html,<h1>hi</h1>');
  });
});
