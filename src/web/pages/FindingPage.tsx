import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { api, ApiError, type Finding } from '../api';
import { SourceLink } from '../components/SourceLink';
import { formatDate } from '../format';
import { ISSUE_LABELS, TYPE_LABELS } from '../labels';

type State =
  { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; finding: Finding; related: Finding[] };

export function FindingPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const back = (location.state as { back?: string } | null)?.back ?? '';
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const ctrl = new AbortController();

    setState({ status: 'loading' });
    api
      .finding(id, ctrl.signal)
      .then((r) => setState({ status: 'ok', ...r }))
      .catch((e: Error) => {
        if (e.name === 'AbortError') {
          return;
        }

        const notFound = e instanceof ApiError && e.status === 404;

        setState({ status: 'error', message: notFound ? `Leidu ${id} ei leitud.` : e.message });
      });

    return () => ctrl.abort();
  }, [id]);

  const backLink = (
    <Link className="back" to={`/${back}`}>
      ← Tagasi otsingusse
    </Link>
  );

  if (state.status === 'loading') {
    return (
      <section className="detail">
        {backLink}
        <p className="muted">Laadin…</p>
      </section>
    );
  }

  if (state.status === 'error') {
    return (
      <section className="detail">
        {backLink}
        <p className="state error">{state.message}</p>
      </section>
    );
  }

  const { finding: f, related } = state;
  const raw: [string, string, string][] = [
    ['ID', f.rawId, f.id],
    ['Tüüp', JSON.stringify(f.rawType), f.type],
    ['Juhtum', JSON.stringify(f.rawCaseId), f.caseIds.join(', ') || '—'],
    ['Vaadeldud', JSON.stringify(f.rawObservedAt), f.observedAt ?? '—'],
    ['Allikas', JSON.stringify(f.rawSourceUrl), f.sourceUrl ?? '—'],
  ];
  const changed = raw.filter(([, r, n]) => r !== n && r !== JSON.stringify(n));

  return (
    <section className="detail">
      {backLink}
      {f.id.toUpperCase() !== id.toUpperCase() && (
        <p className="note">
          Kirje <code>{id}</code> oli topeltkirje ja liideti kirjega <code>{f.id}</code>.
        </p>
      )}
      <h1>
        <span className="entity">{f.entity}</span>
      </h1>
      <dl className="facts panel">
        <dt>Tüüp</dt>
        <dd>{TYPE_LABELS[f.type]}</dd>
        <dt>Juhtum</dt>
        <dd>{f.caseIds.join(', ') || <span className="muted">puudub</span>}</dd>
        <dt>Vaadeldud</dt>
        <dd>
          {formatDate(f.observedAt)} <span className="muted">(Eesti aeg)</span>
        </dd>
        <dt>Allikas</dt>
        <dd>
          <SourceLink finding={f} />
        </dd>
        <dt>ID</dt>
        <dd>
          <code>{f.id}</code>
        </dd>
      </dl>

      <h2>Märkmed</h2>
      <p className="notes-full">{f.notes || <span className="muted">Märkmed puuduvad.</span>}</p>
      <p className="muted small">Märkmed on kogutud välistest allikatest ja kuvatakse muutmata tekstina.</p>

      {f.dataIssues.length > 0 && (
        <>
          <h2>Andmete korrastamine</h2>
          <ul className="issues">
            {f.dataIssues.map((i) => (
              <li key={i}>{ISSUE_LABELS[i]}</li>
            ))}
          </ul>
          {changed.length > 0 && (
            <div className="scroll">
              <table className="raw">
                <thead>
                  <tr>
                    <th>Väli</th>
                    <th>Algne väärtus</th>
                    <th>Korrastatud</th>
                  </tr>
                </thead>
                <tbody>
                  {changed.map(([k, r, n]) => (
                    <tr key={k}>
                      <td>{k}</td>
                      <td>
                        <code>{r}</code>
                      </td>
                      <td>
                        <code>{n}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {f.duplicateIds.length > 0 && <p>Liidetud topeltkirjed: {f.duplicateIds.join(', ')}</p>}
        </>
      )}

      <h2>Sama olem teistes leidudes ({related.length})</h2>
      {related.length === 0 ? (
        <p className="muted">Teisi leide sama olemiga ei ole.</p>
      ) : (
        <ul className="related">
          {related.map((r) => (
            <li key={r.id}>
              <Link to={`/leid/${encodeURIComponent(r.id)}`} state={{ back }}>
                {r.id}
              </Link>{' '}
              <span className="muted">
                {r.caseIds.join(', ')} · {formatDate(r.observedAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
