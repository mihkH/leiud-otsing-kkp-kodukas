import type { Finding } from '../api';

/** Links only safe http(s) sources; anything else is shown as inert text. */
export function SourceLink({ finding }: { finding: Finding }) {
  if (finding.sourceUrl) {
    return (
      <a className="source" href={finding.sourceUrl} target="_blank" rel="noopener noreferrer">
        {finding.rawSourceUrl.trim() || finding.sourceUrl}
      </a>
    );
  }

  if (!finding.rawSourceUrl.trim()) {
    return <span className="muted">Allikas puudub</span>;
  }

  return (
    <span className="unsafe">
      <code>{finding.rawSourceUrl}</code> <span className="muted">(ebaturvaline link, ei avata)</span>
    </span>
  );
}
