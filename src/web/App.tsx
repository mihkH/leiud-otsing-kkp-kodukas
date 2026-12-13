import { Link, Route, Routes } from 'react-router';
import { FindingPage } from './pages/FindingPage';
import { SearchPage } from './pages/SearchPage';

export function App() {
  return (
    <>
      <header className="top">
        <Link to="/" className="brand">
          Leidude otsing
        </Link>
        <span className="tagline">
          Uurimiste käigus kogutud domeenid, IP-d, e-postid, kasutajanimed, pseudonüümid ja rahakotid
        </span>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<SearchPage />} />
          <Route path="/leid/:id" element={<FindingPage />} />
          <Route
            path="*"
            element={
              <p className="state">
                Lehte ei leitud. <Link to="/">Tagasi otsingusse</Link>
              </p>
            }
          />
        </Routes>
      </main>
    </>
  );
}
