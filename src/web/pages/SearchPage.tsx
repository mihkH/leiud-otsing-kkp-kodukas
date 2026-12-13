import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api, type CaseSummary, type FindingType, type SearchResult } from '../api';
import { ResultList } from '../components/ResultList';
import { TypeFilter } from '../components/TypeFilter';
import { plural } from '../format';

const PAGE = 50;

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const types = params.getAll('type') as FindingType[];
  const caseId = params.get('caseId') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';

  const [input, setInput] = useState(q);
  const [typeCounts, setTypeCounts] = useState<Partial<Record<FindingType, number>>>({});
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const update = (changes: Record<string, string | string[]>) => {
    const next = new URLSearchParams(params);

    for (const [key, value] of Object.entries(changes)) {
      next.delete(key);

      for (const v of Array.isArray(value) ? value : [value]) {
        if (v) {
          next.append(key, v);
        }
      }
    }

    setParams(next, { replace: true });
  };

  useEffect(() => {
    api
      .types()
      .then((list) => setTypeCounts(Object.fromEntries(list.map((t) => [t.type, t.count]))))
      .catch(() => {});
    api
      .cases()
      .then(setCases)
      .catch(() => {});
  }, []);

  // Keep the box in sync when the URL changes (back/forward), and debounce typing into the URL.
  useEffect(() => setInput(q), [q]);
  useEffect(() => {
    if (input === q) {
      return;
    }

    const t = setTimeout(() => update({ q: input }), 250);

    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  const query = useMemo(() => {
    const p = new URLSearchParams(params);

    p.set('limit', String(PAGE));

    return p.toString();
  }, [params]);

  useEffect(() => {
    const ctrl = new AbortController();

    setLoading(true);
    setError(null);
    api
      .search(new URLSearchParams(query), ctrl.signal)
      .then((r) => setResult(r))
      .catch((e: Error) => {
        if (e.name !== 'AbortError') {
          setError(e.message);
        }
      })
      .finally(() => setLoading(false));

    return () => ctrl.abort();
  }, [query]);

  const loadMore = () => {
    if (!result) {
      return;
    }

    const p = new URLSearchParams(query);

    p.set('offset', String(result.items.length));
    setLoading(true);
    api
      .search(p)
      .then((more) => setResult({ total: more.total, items: [...result.items, ...more.items] }))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  };

  const filtered = Boolean(q || types.length || caseId || from || to);

  return (
    <section className="search">
      <form className="panel controls" role="search" onSubmit={(e) => (e.preventDefault(), update({ q: input }))}>
        <label htmlFor="q" className="sr">
          Otsing
        </label>
        <input
          id="q"
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Otsi olemi, märkmete, tüübi või ID järgi, nt Öökull, phishing, rahakott, C-116"
          autoFocus
          autoComplete="off"
          spellCheck={false}
        />
        <TypeFilter counts={typeCounts} selected={types} onChange={(t) => update({ type: t })} />
        <div className="row">
          <label>
            Juhtum
            <select id="caseId" value={caseId} onChange={(e) => update({ caseId: e.target.value })}>
              <option value="">Kõik juhtumid</option>
              {cases.map((c) => (
                <option key={c.caseId} value={c.caseId}>
                  {c.caseId} ({c.count})
                </option>
              ))}
            </select>
          </label>
          <label>
            Alates
            <input id="from" type="date" value={from} onChange={(e) => update({ from: e.target.value })} />
          </label>
          <label>
            Kuni
            <input id="to" type="date" value={to} onChange={(e) => update({ to: e.target.value })} />
          </label>
          {filtered && (
            <button
              type="button"
              className="ghost"
              onClick={() => (setInput(''), setParams(new URLSearchParams(), { replace: true }))}
            >
              Tühjenda
            </button>
          )}
        </div>
      </form>

      <div aria-live="polite" className="summary">
        {error ? (
          <p className="state error">{error}</p>
        ) : result ? (
          <p>
            <strong>{plural(result.total, 'tulemus', 'tulemust')}</strong>
            {result.total > result.items.length && <span className="muted"> · näidatakse {result.items.length}</span>}
            {loading && <span className="muted"> · laadin…</span>}
          </p>
        ) : (
          <p className="muted">Laadin…</p>
        )}
      </div>

      {result && result.items.length > 0 && <ResultList items={result.items} />}
      {result && result.total === 0 && !error && (
        <p className="state">Midagi ei leitud. Proovi lühemat sõna, sõnatüve või eemalda filtrid.</p>
      )}
      {result && result.total > result.items.length && (
        <button type="button" className="more" onClick={loadMore} disabled={loading}>
          Näita veel {Math.min(PAGE, result.total - result.items.length)}
        </button>
      )}
    </section>
  );
}
