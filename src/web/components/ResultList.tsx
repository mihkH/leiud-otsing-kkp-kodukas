import { Link, useLocation } from 'react-router';
import type { SearchResult } from '../api';
import { formatDate } from '../format';
import { TYPE_LABELS } from '../labels';
import { Highlight } from './Highlight';

export function ResultList({ items }: { items: SearchResult['items'] }) {
  const location = useLocation();
  return (
    <div className="scroll">
      <table className="results stack">
        <thead>
          <tr>
            <th>Vaadeldud</th>
            <th>Olem</th>
            <th>Tüüp</th>
            <th>Juhtum</th>
            <th>Märkmed</th>
          </tr>
        </thead>
        <tbody>
          {items.map(({ finding: f, highlights }) => (
            <tr key={f.id}>
              <td data-l="Vaadeldud" className="when">
                {formatDate(f.observedAt)}
              </td>
              <td data-l="Olem" className="entity">
                <div>
                  <Link to={`/leid/${encodeURIComponent(f.id)}`} state={{ back: location.search }}>
                    <Highlight text={f.entity} ranges={highlights.entity} />
                  </Link>
                  {f.dataIssues.length > 0 && (
                    <span className="flag" title={`Andmeid korrastati: ${f.dataIssues.length}`}>
                      korrastatud
                    </span>
                  )}
                </div>
              </td>
              <td data-l="Tüüp">{TYPE_LABELS[f.type]}</td>
              <td data-l="Juhtum" className="case">
                {f.caseIds.join(', ') || '—'}
              </td>
              <td data-l="Märkmed" className="notes">
                <div>{f.notes ? <Highlight text={f.notes} ranges={highlights.notes} /> : <span className="muted">—</span>}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
