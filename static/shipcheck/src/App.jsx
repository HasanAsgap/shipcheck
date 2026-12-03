import React, { useEffect, useState } from 'react';
import { invoke, view } from '@forge/bridge';
import { computeReadiness } from '../../../src/scoring.js';
import { DEMO_EPICS } from './demo-fixtures.js';

const BAND_STYLE = {
  Ready: { bg: '#DCFFF1', fg: '#1F8456', label: 'Ready to ship' },
  'At risk': { bg: '#FFF7D6', fg: '#946F00', label: 'At risk' },
  'Not ready': { bg: '#FFECEB', fg: '#C9372C', label: 'Not ready' },
  Unknown: { bg: '#F4F5F7', fg: '#5E6C84', label: 'Unknown' },
};

function Gauge({ score, band }) {
  const style = BAND_STYLE[band] || BAND_STYLE.Unknown;
  const r = 52;
  const circ = 2 * Math.PI * r;
  const shown = Math.max(0, Math.min(100, score ?? 0));
  return (
    <div className="gauge">
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#E4E7EC" strokeWidth="11" />
        <circle
          cx="70" cy="70" r={r} fill="none" stroke={style.fg} strokeWidth="11"
          strokeLinecap="round" strokeDasharray={`${(shown / 100) * circ} ${circ}`}
          transform="rotate(-90 70 70)"
        />
        <text x="70" y="66" textAnchor="middle" className="gauge-score">{score ?? '–'}</text>
        <text x="70" y="86" textAnchor="middle" className="gauge-sub">/ 100</text>
      </svg>
      <span className="band" style={{ background: style.bg, color: style.fg }}>{style.label}</span>
    </div>
  );
}

function Finding({ f }) {
  return (
    <li className={`finding sev-${f.severity}`}>
      <div className="finding-head">
        <span className="sev">{f.severity}</span>
        <strong>{f.title}</strong>
      </div>
      {f.detail ? <p className="finding-detail">{f.detail}</p> : null}
      <p className="finding-action">Next: {f.action}</p>
      {f.url ? <a href={f.url} target="_blank" rel="noreferrer">Open evidence ↗</a> : null}
    </li>
  );
}

function ReadinessCard({ title, subtitle, readiness, source, notes, demo }) {
  const counts = readiness.counts || {};
  return (
    <div className="card">
      <div className="card-head">
        <div>
          <h2>{title}</h2>
          {subtitle ? <p className="subtitle">{subtitle}</p> : null}
        </div>
        <Gauge score={readiness.score} band={readiness.band} />
      </div>
      <div className="counts">
        <span>{counts.openChildren ?? 0} / {counts.children ?? 0} child issues open</span>
        <span>{counts.openBlockers ?? 0} open blockers</span>
        <span>{counts.openPullRequests ?? 0} open PRs</span>
        <span>{counts.linkedPages ?? 0} linked pages</span>
      </div>
      {(readiness.gates || []).length > 0 ? (
        <div className="gates">
          {(readiness.gates || []).map((g) => (
            <p key={g.id} className="gate">
              <strong>⛔ NO-GO gate: {g.title}</strong>
              <span>{g.detail}</span>
              <span className="gate-note">The score is not the verdict while this gate is open.</span>
            </p>
          ))}
        </div>
      ) : null}
      {readiness.findings.length === 0 ? (
        <p className="all-clear">✓ Nothing blocking this release. All checks pass.</p>
      ) : (
        <ul className="findings">
          {readiness.findings.map((f) => <Finding key={f.id} f={f} />)}
        </ul>
      )}
      <p className="source">
        Source: {demo ? 'Demo data (sample, not your Jira)' : source === 'twg+jira' ? 'Teamwork Graph + Jira' : 'Jira only — Teamwork Graph unavailable, score from Jira data alone'}
      </p>
      {(notes || []).length > 0 ? (
        <ul className="notes">{notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
      ) : null}
    </div>
  );
}

export default function App() {
  const [state, setState] = useState({ mode: 'loading' });
  const [demoKey, setDemoKey] = useState(DEMO_EPICS[0].key);

  const loadLive = async () => {
    setState({ mode: 'loading' });
    try {
      const ctx = await view.getContext();
      const ext = ctx?.extension || {};
      const issueKey = ext.issue?.key || ext.issueKey || ctx?.issueKey || null;
      const projectKey = ext.project?.key || ext.projectKey || ctx?.projectKey || null;
      const type = String(ext.type || '');
      if ((type.includes('projectPage') || !issueKey) && projectKey) {
        const res = await invoke('getProjectReadiness', { projectKey, context: { cloudId: ctx?.cloudId || null, siteUrl: ctx?.siteUrl || null } });
        if (!res.ok) throw new Error(res.error || 'Could not load project readiness.');
        setState({ mode: 'dashboard', projectKey, epics: res.epics });
        return;
      }
      if (!issueKey) throw new Error('No issue in context.');
      const res = await invoke('getReadiness', { issueKey, context: { cloudId: ctx?.cloudId || null, siteUrl: ctx?.siteUrl || null } });
      if (!res.ok) throw new Error(res.error || 'Could not load readiness.');
      setState({ mode: 'live', issueKey, data: res });
    } catch (e) {
      setState({ mode: 'demo', error: String(e?.message || e) });
    }
  };

  useEffect(() => { loadLive(); }, []);

  const loadDemo = (key) => {
    setDemoKey(key);
    setState({ mode: 'demo' });
  };

  if (state.mode === 'loading') return <div className="wrap"><p>Loading ShipCheck…</p></div>;

  if (state.mode === 'dashboard') {
    return (
      <div className="wrap">
        <header className="topbar">
          <h1>ShipCheck — Release Dashboard</h1>
          <button className="btn" onClick={() => loadDemo(DEMO_EPICS[0].key)}>View demo data</button>
        </header>
        <p className="intro">Every epic in {state.projectKey}, sorted by release confidence. Lowest first — that is where the risk is.</p>
        <table className="dash">
          <thead><tr><th>Epic</th><th>Score</th><th>Band</th><th>Open blockers</th><th>Open children</th></tr></thead>
          <tbody>
            {state.epics.map((e) => {
              const s = BAND_STYLE[e.band] || BAND_STYLE.Unknown;
              return (
                <tr key={e.key}>
                  <td><strong>{e.key}</strong><br /><span className="muted">{e.summary}</span></td>
                  <td><strong>{e.score ?? '–'}</strong></td>
                  <td><span className="band" style={{ background: s.bg, color: s.fg }}>{s.label}</span></td>
                  <td>{e.openBlockers ?? '–'}</td>
                  <td>{e.openChildren ?? '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  if (state.mode === 'demo') {
    const epic = DEMO_EPICS.find((d) => d.key === demoKey) || DEMO_EPICS[0];
    const readiness = computeReadiness(epic.input);
    return (
      <div className="wrap">
        <div className="demo-banner">
          <strong>DEMO DATA</strong> — sample epics, not your Jira. {state.error ? `Live data could not be loaded (${state.error}) — showing the demo instead.` : 'Pick an epic to preview the panel.'}
          <button className="btn" onClick={loadLive}>Try live data</button>
        </div>
        <div className="tabs">
          {DEMO_EPICS.map((d) => (
            <button key={d.key} className={d.key === demoKey ? 'tab active' : 'tab'} onClick={() => loadDemo(d.key)}>
              {d.key} — {d.label}
            </button>
          ))}
        </div>
        <ReadinessCard title={`${epic.key} — ${epic.label}`} subtitle="Epic · demo" readiness={readiness} demo notes={readiness.notes} />
      </div>
    );
  }

  // Live issue panel.
  const d = state.data;
  return (
    <div className="wrap">
      <header className="topbar">
        <h1>ShipCheck</h1>
        <button className="btn" onClick={() => loadDemo(DEMO_EPICS[0].key)}>View demo data</button>
      </header>
      <ReadinessCard
        title={`${d.issueKey} — ${d.issue.summary}`}
        subtitle={`Status: ${d.issue.status}`}
        readiness={d.readiness}
        source={d.source}
        notes={d.readiness.notes}
      />
    </div>
  );
}
