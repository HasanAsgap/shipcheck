// ShipCheck Rovo agent actions (also exposed as MCP tools via rovo:mcp).
//
// Kept in a SEPARATE module from src/index.js on purpose: the Forge bundler
// (CLI 16) miscompiles the default import of @forge/resolver in index.js —
// it binds `import Resolver from '@forge/resolver'` to the module namespace
// object instead of the class, so `new Resolver()` throws
// "TypeError: out_namespaceObject is not a constructor" at module load and
// EVERY function in the bundle dies (Forge logs 3 Dec 2026, run 47090168414).
// These actions import only jira.js/scoring.js, so their load path never
// touches @forge/resolver. Do NOT move them back into index.js.
// Manifest function handlers: actions.getReadinessAction etc.

// Rovo puts the person chatting in payload.context.accountId, the site in
// payload.context.cloudId, and the open work item in context.jira.issueKey.
import { collectReadiness } from './jira.js';
import { simulateWhatIf } from './scoring.js';

const keyOf = (payload) =>
  String(payload?.issueKey || payload?.context?.jira?.issueKey || '').trim().toUpperCase();
const contextOf = (payload) => ({
  cloudId: payload?.context?.cloudId || null,
  accountId: payload?.context?.accountId || null,
  // Site base URL for deep links (panel passes it from view.getContext();
  // Rovo/MCP calls do not carry it, so blocker URLs stay null there).
  siteUrl: payload?.context?.siteUrl || null,
});

// Pure mappers (exported for unit tests — they shape the MCP contract).
export function compactReadiness(r) {
  const top = r.readiness.findings.slice(0, 5).map((f) => `${f.severity}: ${f.title}`);
  return {
    issueKey: r.issueKey,
    summary: r.issue.summary,
    status: r.issue.status,
    score: r.readiness.score,
    band: r.readiness.band,
    gates: r.readiness.gates,
    source: r.source,
    // Whose permissions served the reads (fix round 8): 'user' means every
    // read ran as the viewing user — the permission-filtered claim,
    // verifiable from this field. 'app'/'mixed' means some read fell back
    // to the app identity (see the note in r.readiness.notes).
    identity: r.identity || 'unknown',
    topFindings: top,
    counts: r.readiness.counts,
    notes: r.readiness.notes,
  };
}

export async function getReadinessAction(payload) {
  try {
    const key = keyOf(payload);
    if (!key) return { error: 'Which work item? Give me a key such as SHIP-12.' };
    const r = await collectReadiness(key, contextOf(payload));
    if (!r.ok) return { error: r.error };
    return compactReadiness(r);
  } catch (e) {
    return { error: `ShipCheck could not score this item: ${String(e?.message || e).slice(0, 160)}` };
  }
}

// Pure: the list-blockers MCP contract. Every linked "is blocked by"
// issue, with its full fields — key, summary, status, priority and real
// Jira deep link — never a prose summary.
export function blockersResponse(r) {
  return {
    issueKey: r.issueKey,
    score: r.readiness.score,
    band: r.readiness.band,
    openBlockerCount: r.readiness.counts.openBlockers,
    blockers: (r.input?.blockers || []).map((b) => ({
      key: b.key,
      summary: b.summary || '',
      status: b.status?.name || '',
      priority: b.priority || null,
      url: b.url || null,
    })),
    identity: r.identity || 'unknown',
    notes: r.readiness.notes,
  };
}

// Pure: the list-missing-context MCP contract.
export function missingResponse(r) {
  const missing = r.readiness.findings
    .filter((f) => f.id !== 'open-blockers')
    .map((f) => ({ severity: f.severity, title: f.title, detail: f.detail, action: f.action, url: f.url || null }));
  return {
    issueKey: r.issueKey,
    score: r.readiness.score,
    band: r.readiness.band,
    missing,
    linkedGoals: (r.goals || []).map((g) => g.name),
    identity: r.identity || 'unknown',
    notes: r.readiness.notes,
  };
}

export async function listBlockersAction(payload) {
  try {
    const key = keyOf(payload);
    if (!key) return { error: 'Which work item? Give me a key such as SHIP-12.' };
    const r = await collectReadiness(key, contextOf(payload));
    if (!r.ok) return { error: r.error };
    return blockersResponse(r);
  } catch (e) {
    return { error: `ShipCheck could not list blockers: ${String(e?.message || e).slice(0, 160)}` };
  }
}

export async function listMissingContextAction(payload) {
  try {
    const key = keyOf(payload);
    if (!key) return { error: 'Which work item? Give me a key such as SHIP-12.' };
    const r = await collectReadiness(key, contextOf(payload));
    if (!r.ok) return { error: r.error };
    return missingResponse(r);
  } catch (e) {
    return { error: `ShipCheck could not list missing context: ${String(e?.message || e).slice(0, 160)}` };
  }
}

// Action inputs arrive as comma-separated strings (manifest-safe); Rovo and
// MCP callers may also pass a plain array. Empty input -> [].
const csvList = (v) =>
  Array.isArray(v)
    ? v.map((s) => String(s).trim()).filter(Boolean)
    : String(v || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

export async function simulateWhatIfAction(payload) {
  try {
    const key = keyOf(payload);
    if (!key) return { error: 'Which work item? Give me a key such as SHIP-12.' };
    const assumptions = {
      resolveBlockers: csvList(payload?.resolveBlockers),
      resolveChildren: csvList(payload?.resolveChildren),
      approvePRs: csvList(payload?.approvePRs),
      fixChecks: csvList(payload?.fixChecks),
      linkDecisionPage: payload?.linkDecisionPage === true,
      addTestEvidence: payload?.addTestEvidence === true,
    };
    const hasAny =
      assumptions.resolveBlockers.length > 0 ||
      assumptions.resolveChildren.length > 0 ||
      assumptions.approvePRs.length > 0 ||
      assumptions.fixChecks.length > 0 ||
      assumptions.linkDecisionPage ||
      assumptions.addTestEvidence;
    if (!hasAny) {
      return {
        error:
          'Give me at least one assumption, e.g. resolveBlockers: "SHIP-40" or approvePRs: "pr-9". Keys must exist on the work item; unknown keys are ignored.',
      };
    }
    const r = await collectReadiness(key, contextOf(payload));
    if (!r.ok) return { error: r.error };
    // Same project weights/bands as the server score — the preview must
    // match what the panel shows, not the defaults.
    const sim = simulateWhatIf(r.input, assumptions, r.config?.weights, r.config?.bands);
    return {
      issueKey: r.issueKey,
      summary: r.issue.summary,
      status: r.issue.status,
      source: r.source,
      identity: r.identity || 'unknown',
      ...sim,
    };
  } catch (e) {
    return { error: `ShipCheck could not simulate: ${String(e?.message || e).slice(0, 160)}` };
  }
}
