// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Highlight } from '../../src/web/components/Highlight';

afterEach(cleanup);

it('marks ranges and escapes HTML', () => {
  const text = "<script>alert('escape your output')</script> ok";
  const start = text.indexOf('ok');
  const { container } = render(<Highlight text={text} ranges={[[start, start + 2]]} />);

  expect(container.querySelector('script')).toBeNull();
  expect(container.textContent).toBe(text);
  const marks = container.querySelectorAll('mark');

  expect(marks).toHaveLength(1);
  expect(marks[0]!.textContent).toBe('ok');
});

it('renders pre-existing <mark> markup as literal text', () => {
  const text = '<mark>already highlighted</mark> by the scraper';
  const { container } = render(<Highlight text={text} ranges={[]} />);

  expect(container.querySelector('mark')).toBeNull();
  expect(container.textContent).toBe(text);
});

it('tolerates overlapping and out-of-range ranges', () => {
  const { container } = render(
    <Highlight
      text="abcdef"
      ranges={[
        [2, 5],
        [0, 3],
        [50, 60],
        [4, 2],
      ]}
    />,
  );

  expect(container.textContent).toBe('abcdef');
  expect([...container.querySelectorAll('mark')].map((m) => m.textContent)).toEqual(['abcde']);
});
