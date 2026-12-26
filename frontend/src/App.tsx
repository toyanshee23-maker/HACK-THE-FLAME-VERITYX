import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Activity, AlertTriangle, ArrowUpRight, BookOpen,
  Check, CheckCircle2, ChevronDown, ChevronRight, Clock3, Copy,
  Download, FileCheck2, FileSearch, Fingerprint, GitBranch,
  Globe2, History, LayoutDashboard, Menu, Network, Radar,
  RefreshCw, ScanEye, Search, ShieldAlert, ShieldCheck, Sparkles,
  Target, X, Zap
} from "lucide-react";
import "./index.css";

type Source = {
  name: string;
  type: string;
  date: string;
  status: "Primary" | "Secondary" | "Unverified";
  score: number;
  note: string;
  color: string;
};

const demoSources: Source[] = [
  { name: "National Scholarship Portal", type: "Government portal", date: "Updated: 2026", status: "Primary", score: 94, note: "Official scheme information; eligibility must be checked scheme-by-scheme.", color: "green" },
  { name: "Ministry policy notification", type: "Official document", date: "Published: 2026", status: "Primary", score: 91, note: "Potentially authoritative; confirm exact scheme and applicable clauses.", color: "cyan" },
  { name: "National news report", type: "News publication", date: "Published: 2026", status: "Secondary", score: 72, note: "Secondary coverage; trace statements to the original notification.", color: "orange" },
  { name: "Viral social media post", type: "Social media", date: "Date unknown", status: "Unverified", score: 18, note: "No primary evidence attached in this demonstration.", color: "red" },
];

const navItems = [
  { label: "Command Center", icon: LayoutDashboard, tag: "OVERVIEW" },
  { label: "Source Discovery", icon: Radar, tag: "TRACK 01" },
  { label: "Temporal Intelligence", icon: Clock3, tag: "TRACK 03" },
  { label: "Evidence Graph", icon: Network, tag: "TRACK 06" },
  { label: "Contradiction Radar", icon: GitBranch, tag: "ANALYSIS" },
  { label: "Verification Lab", icon: ShieldCheck, tag: "ADVANCED" },
  { label: "Research Reports", icon: FileSearch, tag: "OUTPUT" },
  { label: "Investigation History", icon: History, tag: "ARCHIVE" },
];

function App() {
  const [activeNav, setActiveNav] = useState("Command Center");
  const [query, setQuery] = useState("A new government policy has made all college students eligible for ₹50,000 scholarships.");
  const [isScanning, setIsScanning] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [showAdversarial, setShowAdversarial] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [copied, setCopied] = useState(false);

  const currentTitle = activeNav === "Command Center" ? "Intelligence Command Center" : activeNav;
  const progressLabel = isScanning ? "INVESTIGATION IN PROGRESS" : hasRun ? "DEMO INVESTIGATION COMPLETE" : "READY FOR INVESTIGATION";

  const reportText = useMemo(() => [
    "VERITYX — DEMO RESEARCH REPORT",
    `Research question: ${query}`,
    "Verdict: INCONCLUSIVE — demonstration data only",
    "The displayed sources and findings are illustrative. No live source retrieval has been performed.",
    "Next steps: retrieve current official scheme guidelines, verify the exact scheme, compare publication dates, and inspect the cited eligibility clauses."
  ].join("\n"), [query]);

  const executeInvestigation = () => {
    if (!query.trim() || isScanning) return;
    setIsScanning(true);
    setHasRun(false);
    setShowAdversarial(false);
    window.setTimeout(() => {
      setIsScanning(false);
      setHasRun(true);
    }, 2200);
  };

  const exportReport = () => {
    const blob = new Blob([reportText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "verityx-demo-research-report.txt";
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyQuery = async () => {
    try {
      await navigator.clipboard.writeText(query);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><ScanEye size={22} /></div>
          <div><div className="brand-name">VERITY<span>X</span></div><div className="brand-sub">EVIDENCE INTELLIGENCE</div></div>
          <button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close navigation"><X size={18}/></button>
        </div>

        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-card">
          <div className="workspace-avatar">VX</div>
          <div className="workspace-copy"><strong>Research Unit</strong><small>Hackathon workspace</small></div>
          <ChevronDown size={15} className="muted-icon"/>
        </div>

        <div className="nav-label">INTELLIGENCE</div>
        <nav className="nav-list">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.label} className={`nav-item ${activeNav === item.label ? "active" : ""}`} onClick={() => { setActiveNav(item.label); setMobileNav(false); }}>
                <Icon size={17}/>
                <span>{item.label}</span>
                <small>{item.tag}</small>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="system-card">
            <div className="system-top"><span className="live-dot"/> SYSTEM STATUS</div>
            <strong>All systems operational</strong>
            <div className="system-meta"><span>Local demo interface</span><span>v0.1</span></div>
          </div>
          <button className="nav-item settings-item" onClick={() => setActiveNav("Settings & Integrations")}><Activity size={17}/><span>Settings & Integrations</span><ChevronRight size={15}/></button>
          <div className="user-row"><div className="user-avatar">VX</div><div><strong>VERITYX Team</strong><small>Project workspace</small></div><ChevronDown size={15}/></div>
        </div>
      </aside>

      {mobileNav && <button className="mobile-backdrop" onClick={() => setMobileNav(false)} aria-label="Close menu"/>}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={19}/></button>
            <div className="breadcrumb">VERITYX <ChevronRight size={13}/> <span>{activeNav.toUpperCase()}</span></div>
          </div>
          <div className="topbar-right">
            <div className="environment-pill"><span className="live-dot"/> DEMO ENVIRONMENT</div>
            <button className="icon-button" title="Refresh demo view" onClick={() => { setHasRun(false); setIsScanning(false); }}><RefreshCw size={16}/></button>
            <div className="top-avatar">VX</div>
          </div>
        </header>

        <div className="page-content">
          <section className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line"/> MULTI-SOURCE RESEARCH SYSTEM</div>
              <h1>{currentTitle}<span className="heading-period">.</span></h1>
              <p>Investigate information. Trace its origins. Challenge the evidence.</p>
            </div>
            <div className={`status-pill ${isScanning ? "status-scanning" : ""}`}><span className="status-dot"/>{progressLabel}</div>
          </section>

          {activeNav !== "Command Center" && (
            <div className="module-banner">
              <Sparkles size={17}/>
              <div><strong>{activeNav} module preview</strong><span>This unified command-center prototype keeps the core investigation visible. Dedicated module views can be split out after the end-to-end workflow is connected.</span></div>
            </div>
          )}

          <section className="investigation-panel">
            <div className="panel-topline"><div className="panel-kicker"><Zap size={15}/> NEW INVESTIGATION</div><span className="case-id">CASE ID <b>VX-001</b></span></div>
            <label htmlFor="research-query">WHAT DO YOU WANT TO INVESTIGATE?</label>
            <div className="query-wrap">
              <textarea id="research-query" value={query} onChange={(e) => setQuery(e.target.value)} rows={2} placeholder="Enter a claim, policy, news report or research question..."/>
              <button className="copy-query" onClick={copyQuery} title="Copy research question">{copied ? <Check size={15}/> : <Copy size={15}/>}</button>
            </div>
            <div className="investigation-controls">
              <div className="scope-chips"><span><Globe2 size={13}/> Web sources</span><span><FileCheck2 size={13}/> Documents</span><span><Clock3 size={13}/> Date analysis</span></div>
              <button className="execute-button" onClick={executeInvestigation} disabled={isScanning || !query.trim()}>
                {isScanning ? <><span className="button-spinner"/> SCANNING SOURCES</> : <><Zap size={16}/> EXECUTE INVESTIGATION <ArrowUpRight size={16}/></>}
              </button>
            </div>
            <div className="demo-disclaimer"><AlertTriangle size={13}/> Demo mode: sample evidence is shown below. Live retrieval and verification are not connected yet.</div>
          </section>

          <section className="metrics-grid">
            <Metric icon={<Globe2/>} label="SOURCES DISCOVERED" value={hasRun ? "04" : "—"} note={hasRun ? "Sample sources loaded" : "Awaiting investigation"} tone="orange"/>
            <Metric icon={<FileCheck2/>} label="PRIMARY SOURCES" value={hasRun ? "02" : "—"} note="Official / first-party" tone="green"/>
            <Metric icon={<GitBranch/>} label="POTENTIAL CONFLICTS" value={hasRun ? "01" : "—"} note="Requires claim matching" tone="red"/>
            <Metric icon={<Target/>} label="EVIDENCE GAPS" value={hasRun ? "03" : "—"} note="Questions remain unresolved" tone="cyan"/>
          </section>

          <section className="dashboard-grid">
            <div className="panel radar-panel">
              <div className="section-heading">
                <div><div className="section-kicker">LIVE INVESTIGATION VISUALIZER</div><h2>Intelligence Radar</h2></div>
                <span className="mini-live"><span className="live-dot"/> {isScanning ? "SCANNING" : "STANDBY"}</span>
              </div>
              <div className={`radar-stage ${isScanning ? "radar-active" : ""}`}>
                <div className="radar-orbit orbit-one"/><div className="radar-orbit orbit-two"/><div className="radar-orbit orbit-three"/>
                <div className="radar-cross cross-x"/><div className="radar-cross cross-y"/>
                <div className="radar-sweep"/>
                <div className="radar-core"><ScanEye size={25}/><span>VX</span></div>
                <span className="radar-node node-a"><i/></span><span className="radar-node node-b"><i/></span><span className="radar-node node-c"><i/></span><span className="radar-node node-d"><i/></span><span className="radar-node node-e"><i/></span>
                <span className="radar-label label-a">GOV SOURCE</span><span className="radar-label label-b">NEWS</span><span className="radar-label label-c">SOCIAL</span>
                <div className="radar-depth depth-one"/><div className="radar-depth depth-two"/>
              </div>
              <div className="radar-legend"><span><i className="legend-orange"/> New source</span><span><i className="legend-green"/> Initial checks</span><span><i className="legend-cyan"/> Research</span><span><i className="legend-red"/> Conflict</span></div>
              <div className="radar-foot"><span><Activity size={13}/> {isScanning ? "Retrieving and classifying sample signals..." : "Radar animation is visual only in this prototype."}</span><span>3D DEPTH VIEW</span></div>
            </div>

            <div className="panel source-panel">
              <div className="section-heading">
                <div><div className="section-kicker">TRACK 01 · SOURCE DISCOVERY</div><h2>Source Intelligence</h2></div>
                <button className="text-button" onClick={() => setActiveNav("Source Discovery")}>View all <ChevronRight size={14}/></button>
              </div>
              <div className="source-list">
                {demoSources.map((source) => (
                  <div className="source-row" key={source.name}>
                    <div className={`source-icon ${source.color}`}><FileSearch size={17}/></div>
                    <div className="source-details"><div className="source-name">{source.name}</div><div className="source-meta">{source.type} <span>·</span> {source.date}</div><div className="source-note">{source.note}</div></div>
                    <div className="source-score"><strong>{source.score}</strong><small>/100</small><span className={`source-status ${source.status.toLowerCase()}`}>{source.status}</span></div>
                  </div>
                ))}
              </div>
              <div className="source-foot"><Fingerprint size={14}/> Source scores are illustrative quality indicators, not verified truth probabilities.</div>
            </div>
          </section>

          <section className="dashboard-grid second-grid">
            <div className="panel temporal-panel">
              <div className="section-heading">
                <div><div className="section-kicker">TRACK 03 · FRESHNESS MONITOR</div><h2>Time Machine</h2></div>
                <span className="panel-icon cyan"><Clock3 size={17}/></span>
              </div>
              <p className="panel-description">Compare document versions and identify when important information may have changed.</p>
              <div className="timeline">
                <div className="timeline-item"><span className="timeline-point muted-point"/><div className="timeline-content"><div><strong>Original policy document</strong><span className="timeline-date">2025</span></div><p>Historical eligibility wording — verify whether it remains applicable.</p><small>OLDER VERSION</small></div></div>
                <div className="timeline-item"><span className="timeline-point cyan-point"/><div className="timeline-content"><div><strong>Newer official notice</strong><span className="timeline-date">2026</span></div><p>Potential updated conditions require clause-level comparison.</p><small className="cyan-text">NEWER DOCUMENT FOUND · DEMO</small></div></div>
                <div className="timeline-item"><span className="timeline-point orange-point"/><div className="timeline-content"><div><strong>Version comparison</strong><span className="timeline-date">Pending</span></div><p>Check changed clauses, effective dates and supersession language.</p><small className="orange-text">COMPARISON REQUIRED</small></div></div>
              </div>
            </div>

            <div className="panel contradiction-panel">
              <div className="section-heading">
                <div><div className="section-kicker">TRACK 06 · EVIDENCE SYNTHESIS</div><h2>Contradiction Radar</h2></div>
                <span className="panel-icon red"><GitBranch size={17}/></span>
              </div>
              <div className="conflict-card">
                <div className="conflict-side"><span className="conflict-label green-text">SOURCE A · OFFICIAL</span><strong>Eligibility may be restricted to qualifying categories.</strong><small>Illustrative claim</small></div>
                <div className="conflict-divider"><span>VS</span></div>
                <div className="conflict-side"><span className="conflict-label red-text">SOURCE B · SOCIAL</span><strong>Every college student automatically receives ₹50,000.</strong><small>Illustrative claim</small></div>
              </div>
              <div className="conflict-result"><AlertTriangle size={16}/><div><strong>Potential claim conflict detected</strong><span>Confirm same scheme, time period and eligibility conditions before declaring a contradiction.</span></div></div>
              <div className="conflict-tags"><span>Claim matching required</span><span>Temporal context required</span></div>
            </div>
          </section>

          <section className="dashboard-grid third-grid">
            <div className="panel graph-panel">
              <div className="section-heading">
                <div><div className="section-kicker">RELATIONSHIP MAPPING</div><h2>Evidence Relationship Graph</h2></div>
                <button className="text-button" onClick={() => setActiveNav("Evidence Graph")}>Explore graph <ChevronRight size={14}/></button>
              </div>
              <div className="graph-canvas">
                <svg className="graph-lines" viewBox="0 0 640 250" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M320 126 C240 126 220 48 120 48"/><path d="M320 126 C400 126 420 48 520 48"/><path d="M320 126 C240 126 220 204 120 204"/><path d="M320 126 C400 126 420 204 520 204"/>
                </svg>
                <div className="graph-node graph-center"><Target size={18}/><strong>MAIN CLAIM</strong><small>₹50,000 for all?</small></div>
                <div className="graph-node graph-one"><FileCheck2 size={16}/><strong>Official policy</strong><small>Eligibility clauses</small></div>
                <div className="graph-node graph-two"><BookOpen size={16}/><strong>News report</strong><small>Secondary coverage</small></div>
                <div className="graph-node graph-three"><AlertTriangle size={16}/><strong>Viral post</strong><small>Unverified claim</small></div>
                <div className="graph-node graph-four"><ShieldCheck size={16}/><strong>Conclusion</strong><small>Inconclusive</small></div>
              </div>
              <div className="graph-foot"><span><i className="legend-green"/> Supports / corroborates</span><span><i className="legend-red"/> Challenges</span><span><i className="legend-cyan"/> Context / chronology</span></div>
            </div>

            <div className="panel gap-panel">
              <div className="section-heading">
                <div><div className="section-kicker">RESEARCH QUALITY</div><h2>Missing Evidence</h2></div>
                <span className="panel-icon orange"><Search size={17}/></span>
              </div>
              <div className="gap-count"><strong>03</strong><span>unresolved evidence gaps</span></div>
              <ul className="gap-list">
                <li><span/>No official confirmation of universal eligibility.</li>
                <li><span/>No verified evidence of ₹50,000 for every applicant.</li>
                <li><span/>Institution-wise applicability remains unclear.</li>
              </ul>
              <div className="next-search"><Sparkles size={15}/><div><strong>Suggested next step</strong><span>Find the latest official scheme guidelines and eligibility notification.</span></div></div>
            </div>
          </section>

          <section className="bottom-grid">
            <div className="panel adversarial-panel">
              <div className="section-heading">
                <div><div className="section-kicker">CHALLENGE THE CONCLUSION</div><h2>Adversarial Verification Lab</h2></div>
                <span className="panel-icon purple"><ShieldAlert size={17}/></span>
              </div>
              <p className="panel-description">Two evidence-seeking passes look for support and counter-evidence. A synthesis step compares the cited material rather than treating an AI debate as proof.</p>
              <div className="adversarial-columns">
                <div className="argument-card support"><span>INVESTIGATOR A</span><strong>Find supporting evidence</strong><p>Search for official notices, scheme pages and qualifying clauses.</p></div>
                <div className="argument-card challenge"><span>INVESTIGATOR B</span><strong>Challenge the claim</strong><p>Search for exclusions, contradictory notices and missing confirmation.</p></div>
              </div>
              {showAdversarial && <div className="adversarial-result"><CheckCircle2 size={16}/><span>Demo analysis opened. In a live build, both passes must retrieve and cite independent evidence before synthesis.</span></div>}
              <button className="secondary-action" onClick={() => setShowAdversarial((v) => !v)}><ShieldCheck size={15}/>{showAdversarial ? "Hide verification preview" : "Run verification preview"}<ArrowUpRight size={14}/></button>
            </div>

            <div className="panel provenance-panel">
              <div className="section-heading">
                <div><div className="section-kicker">AUDITABILITY</div><h2>Provenance Ledger</h2></div>
                <span className="panel-icon cyan"><History size={17}/></span>
              </div>
              <div className="ledger-list">
                <Ledger icon={<Search/>} title="Research question" detail="Original user query recorded"/>
                <Ledger icon={<Globe2/>} title="Source discovery" detail="Source URLs and retrieval time"/>
                <Ledger icon={<FileSearch/>} title="Evidence extraction" detail="Claim text and passage references"/>
                <Ledger icon={<GitBranch/>} title="Relationship analysis" detail="Support, challenge and context links"/>
                <Ledger icon={<ShieldCheck/>} title="Final assessment" detail="Reasoning, limitations and verdict"/>
              </div>
              <button className="secondary-action" onClick={exportReport}><Download size={15}/> Export demo report <ArrowUpRight size={14}/></button>
            </div>
          </section>

          <section className="report-panel">
            <div className="report-left">
              <div className="report-icon"><FileCheck2 size={20}/></div>
              <div><div className="section-kicker">INVESTIGATION OUTPUT</div><h2>Research Report</h2><p>Evidence-backed conclusions should include source links, exact passages, dates, conflicts and unresolved questions.</p></div>
            </div>
            <div className="report-verdict"><span>DEMO VERDICT</span><strong>INCONCLUSIVE</strong><small>Sample data · Not a real-world fact-check</small></div>
            <button className="execute-button report-button" onClick={exportReport}><Download size={15}/> EXPORT REPORT</button>
          </section>

          <footer className="footer"><span>VERITYX © 2026 · EVIDENCE INTELLIGENCE ENGINE</span><span>BUILT FOR TRANSPARENT RESEARCH <span className="footer-dot">●</span> DEMO BUILD 0.1</span></footer>
        </div>
      </main>
    </div>
  );
}

function Metric({ icon, label, value, note, tone }: { icon: ReactNode; label: string; value: string; note: string; tone: string }) {
  return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-copy"><span>{label}</span><strong>{value}</strong><small>{note}</small></div><div className="metric-trend"><ArrowUpRight size={15}/></div></div>;
}

function Ledger({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return <div className="ledger-row"><div className="ledger-icon">{icon}</div><div><strong>{title}</strong><small>{detail}</small></div><CheckCircle2 size={14} className="ledger-check"/></div>;
}

export default App;
