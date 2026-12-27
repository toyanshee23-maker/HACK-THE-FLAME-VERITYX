import { FormEvent, useState } from "react";
import { ArrowDownToLine, ArrowRight, BookOpen, Check, Clock3, ExternalLink, FileSearch, Search, ShieldCheck, Sparkles } from "lucide-react";

const API = "/api";
type Result = { url: string; title: string; date: string; trust_score: number; score: number; why_fits: string };
type Slice = { id: string; title: string; type: string; relevance: number };
type Inspection = { url: string; title: string; date: string; trust_score: number; outline: Slice[]; warnings: string[] };

export default function App() {
  const [query, setQuery] = useState("What did the 2025 four-hour battery system cost per kilowatt-hour?");
  const [role, setRole] = useState("energy research");
  const [freshness, setFreshness] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [opened, setOpened] = useState<{ title: string; type: string; content: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function search(event?: FormEvent) {
    event?.preventDefault();
    setBusy(true);
    setError("");
    setInspection(null);
    setOpened(null);
    try {
      const params = new URLSearchParams({ query, role });
      if (freshness) params.set("freshness", freshness);
      const response = await fetch(`${API}/find?${params}`);
      if (!response.ok) throw new Error(await response.text());
      const data = await response.json();
      setResults(data.results);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Search failed. Is the API running?");
    } finally {
      setBusy(false);
    }
  }

  async function inspectResult(result: Result) {
    setError("");
    setOpened(null);
    try {
      const params = new URLSearchParams({ url: result.url, query });
      const response = await fetch(`${API}/inspect?${params}`);
      if (!response.ok) throw new Error(await response.text());
      setInspection(await response.json());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not inspect this source.");
    }
  }

  async function openSlice(slice: Slice) {
    if (!inspection) return;
    setError("");
    try {
      const params = new URLSearchParams({ url: inspection.url, slice_id: slice.id });
      const response = await fetch(`${API}/open?${params}`);
      if (!response.ok) throw new Error(await response.text());
      const data = await response.json();
      setOpened(data.slice);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not open this section.");
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark"><Sparkles size={17} /></span>scout<span className="brand-dot">.</span></a>
        <div className="top-meta"><span className="live-dot" /> LOCAL INDEX <span className="top-divider" /> FAST MODE</div>
      </header>

      <section className="hero">
        <div className="eyebrow"><span className="eyebrow-line" /> AGENT SEARCH, WITHOUT THE PAGE DUMP</div>
        <h1>Find the fact.<br /><span>Skip the noise.</span></h1>
        <p className="hero-copy">Search sources, inspect their structure, and open only the slice you need.</p>
        <form className="searchbox" onSubmit={search}>
          <Search size={19} className="search-icon" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search query" placeholder="Ask a precise question..." />
          <button type="submit" disabled={busy || !query.trim()}>{busy ? "Searching..." : <>Search <ArrowRight size={16} /></>}</button>
        </form>
        <div className="filter-row">
          <label htmlFor="role">ROLE</label>
          <input id="role" value={role} onChange={(event) => setRole(event.target.value)} placeholder="Any role" />
          <label htmlFor="freshness">FRESH</label>
          <select id="freshness" value={freshness} onChange={(event) => setFreshness(event.target.value)}>
            <option value="">Any date</option><option value="30">30 days</option><option value="90">90 days</option><option value="365">1 year</option>
          </select>
          <span className="token-note"><ArrowDownToLine size={13} /> Return only what you ask for</span>
        </div>
      </section>

      {error && <div className="error">{error}</div>}
      <section className="results-layout">
        <div className="results-column">
          <div className="section-heading">
            <div><span className="section-kicker">01 / DISCOVER</span><h2>Ranked sources</h2></div>
            <span className="result-count">{results.length ? `${results.length} SOURCES` : "READY WHEN YOU ARE"}</span>
          </div>
          {results.length === 0 ? (
            <div className="empty-state"><div className="empty-icon"><FileSearch size={23} /></div><strong>Start with a question</strong><span>Results return a source, date, trust score, and why it fits.</span><button onClick={() => search()} className="text-button">Try the sample query <ArrowRight size={14} /></button></div>
          ) : results.map((item, index) => (
            <article className={`result-card ${inspection?.url === item.url ? "selected" : ""}`} key={item.url}>
              <div className="rank">{String(index + 1).padStart(2, "0")}</div>
              <div className="result-body">
                <div className="source-type"><span className="source-dot" /> INDEXED SOURCE</div>
                <h3>{item.title}</h3>
                <div className="url">{item.url} <ExternalLink size={12} /></div>
                <p className="fit">{item.why_fits}</p>
                <div className="result-meta"><span><Clock3 size={13} /> {item.date}</span><span className="trust"><ShieldCheck size={13} /> Trust {Math.round(item.trust_score * 100)}%</span></div>
              </div>
              <button className="inspect-button" onClick={() => inspectResult(item)} aria-label={`Inspect ${item.title}`}><ArrowRight size={16} /></button>
            </article>
          ))}
        </div>

        <aside className="inspect-column">
          <div className="section-heading">
            <div><span className="section-kicker">02 / INSPECT</span><h2>Page outline</h2></div>
            <BookOpen size={17} className="muted-icon" />
          </div>
          {!inspection ? (
            <div className="outline-placeholder"><div className="outline-graphic"><span /><span /><span /><span /></div><p>Choose a source to see its structure—<b>not</b> its full page.</p></div>
          ) : (
            <div className="outline-card">
              <div className="outline-title">{inspection.title}</div>
              <div className="outline-meta">{inspection.date} <span>·</span> Trust {Math.round(inspection.trust_score * 100)}%</div>
              {inspection.warnings.map((warning) => <div className="warning" key={warning}>! {warning}</div>)}
              <div className="outline-label">RELEVANT SLICES</div>
              {inspection.outline.map((slice) => (
                <button className={`slice-row ${opened?.title === slice.title ? "active" : ""}`} key={slice.id} onClick={() => openSlice(slice)}>
                  <span className="slice-icon">{slice.type === "table" ? "▦" : slice.type === "chart" ? "⌁" : "¶"}</span>
                  <span>{slice.title}<small>{slice.type.toUpperCase()}</small></span><ArrowRight size={14} />
                </button>
              ))}
            </div>
          )}
          {opened && (
            <div className="opened-card">
              <div className="opened-heading"><span><Check size={14} /> OPENED SLICE</span><span className="token-chip">JUST THIS SECTION</span></div>
              <h3>{opened.title}</h3>
              <p>{opened.content}</p>
            </div>
          )}
        </aside>
      </section>
      <footer><span>SCOUT / LOCAL-FIRST SEARCH</span><span>NO FULL-PAGE DUMPS <i>✳</i></span></footer>
    </main>
  );
}
