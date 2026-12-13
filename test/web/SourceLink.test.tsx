// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { SourceLink } from '../../src/web/components/SourceLink';
import { finding } from './fixtures';

afterEach(cleanup);

it('links safe http(s) sources in a new tab', () => {
  render(<SourceLink finding={finding()} />);
  const a = screen.getByRole('link');

  expect(a.getAttribute('href')).toBe('https://paste.example/47626');
  expect(a.getAttribute('target')).toBe('_blank');
  expect(a.getAttribute('rel')).toBe('noopener noreferrer');
});

it('never links unsafe sources but shows them as text', () => {
  const { container } = render(
    <SourceLink
      finding={finding({ sourceUrl: null, rawSourceUrl: 'javascript:alert(1)', dataIssues: ['url_unsafe'] })}
    />,
  );

  expect(container.querySelector('a')).toBeNull();
  expect(container.textContent).toContain('javascript:alert(1)');
  expect(container.textContent).toMatch(/ebaturvaline/i);
});

it('says when the source is missing', () => {
  const { container } = render(
    <SourceLink finding={finding({ sourceUrl: null, rawSourceUrl: '', dataIssues: ['url_missing'] })} />,
  );

  expect(container.querySelector('a')).toBeNull();
  expect(container.textContent).toMatch(/puudub/i);
});
