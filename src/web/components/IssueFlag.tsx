import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { Finding } from '../api';
import { ISSUE_LABELS, issueDetail } from '../labels';

const MARGIN = 8;
const GAP = 6;

/**
 * "korrastatud" badge with a popover explaining every correction made to the
 * finding while normalising the raw data. Opens on hover, keyboard focus or tap.
 * The popover is positioned against the viewport (position: fixed), so the
 * results table's scroll container can't clip it and it stays on screen.
 */
export function IssueFlag({ finding }: { finding: Finding }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = () => {
    clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hide = () => {
    clearTimeout(closeTimer.current);
    setOpen(false);
  };
  // Small delay so the pointer can travel from the badge into the popover.
  const hideSoon = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 150);
  };

  useLayoutEffect(() => {
    if (!open) {
      return setPos(null);
    }

    if (!btn.current || !tip.current) {
      return;
    }

    const b = btn.current.getBoundingClientRect();
    const t = tip.current.getBoundingClientRect();
    const left = Math.max(MARGIN, Math.min(b.left, window.innerWidth - t.width - MARGIN));
    const below = b.bottom + GAP;
    const fitsBelow = below + t.height <= window.innerHeight - MARGIN;
    const above = b.top - GAP - t.height;

    setPos({ left, top: !fitsBelow && above >= MARGIN ? above : below });
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);

    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  if (finding.dataIssues.length === 0) {
    return null;
  }

  return (
    <span className={open ? 'issue-flag open' : 'issue-flag'} onMouseLeave={hideSoon}>
      <button
        ref={btn}
        type="button"
        className="flag"
        aria-describedby={id}
        aria-expanded={open}
        onMouseEnter={show}
        onFocus={show}
        onClick={show}
        onBlur={hide}
        onKeyDown={(e) => e.key === 'Escape' && hide()}
      >
        korrastatud
      </button>
      <span
        ref={tip}
        role="tooltip"
        id={id}
        className="tip"
        onMouseEnter={show}
        style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }}
      >
        <strong>Andmeid korrastati ({finding.dataIssues.length})</strong>
        <ul>
          {finding.dataIssues.map((issue) => {
            const detail = issueDetail(finding, issue);

            return (
              <li key={issue}>
                {ISSUE_LABELS[issue]}
                {detail && (
                  <>
                    <br />
                    <code>{detail}</code>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        <span className="tip-foot">Algsed väärtused on näha leiu detailvaates.</span>
      </span>
    </span>
  );
}
