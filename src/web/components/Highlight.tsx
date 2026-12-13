type Range = [number, number];

function normalize(ranges: Range[], length: number): Range[] {
  const clean = ranges
    .map(([s, e]): Range => [Math.max(0, Math.min(s, length)), Math.max(0, Math.min(e, length))])
    .filter(([s, e]) => e > s)
    .sort((a, b) => a[0] - b[0]);
  const out: Range[] = [];

  for (const r of clean) {
    const last = out.at(-1);

    if (last && r[0] <= last[1]) {
      last[1] = Math.max(last[1], r[1]);
    } else {
      out.push([r[0], r[1]]);
    }
  }

  return out;
}

/** Renders untrusted text with <mark> around the given ranges. Text is never parsed as HTML. */
export function Highlight({ text, ranges }: { text: string; ranges: Range[] }) {
  const parts: React.ReactNode[] = [];
  let pos = 0;

  for (const [s, e] of normalize(ranges, text.length)) {
    if (s > pos) {
      parts.push(text.slice(pos, s));
    }

    parts.push(<mark key={s}>{text.slice(s, e)}</mark>);
    pos = e;
  }

  if (pos < text.length) {
    parts.push(text.slice(pos));
  }

  return <>{parts}</>;
}
