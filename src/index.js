// ShipCheck Forge entry point: Custom UI resolvers + Rovo agent actions.
//
// Resolvers (Custom UI, via @forge/resolver):
//   getReadiness        — full score + checklist for one issue key
//   getProjectReadiness — scores for every epic in a project
// Rovo actions (all GET, small payloads, never throw):
//   getReadinessAction, listBlockersAction, listMissingContextAction,
//   simulateWhatIfAction
// The same four actions are also exposed as MCP tools via rovo:mcp.
import Resolver from '@forge/resolver';
import { collectReadiness, collectProjectReadiness } from './jira.js';
import { simulateWhatIf } from './scoring.js';

const resolver = new Resolver();

resolver.define('getReadiness', async ({ payload }) => {
  const r = await collectReadiness(payload?.issueKey, payload?.context || {});
  return r;
});

resolver.define('getProjectReadiness', async ({ payload }) => {
  const r = await collectProjectReadiness(payload?.projectKey, payload?.context || {});
  return r;
});

export const handler = resolver.getDefinitions();

// Rovo puts the person chatting in payload.context.accountId, the site in
// payload.context.cloudId, and the open work item in context.jira.issueKey.
const keyOf = (payload) =>
  String(payload?.issueKey || payload?.context?.jira?.issueKey || '').trim().toUpperCase();
const contextOf = (payload) => ({
  cloudId: payload?.context?.cloudId || null,
  accountId: payload?.context?.accountId || null,
  // Site base URL for deep links (panel passes it from view.getContext();
  // Rovo/MCP calls do not carry it, so blocker URLs stay null there).
  siteUrl: payload?.context?.siteUrl || null,
});

function compactReadiness(r) {
  const top = r.readiness.findings.slice(0, 5).map((f) => `${f.severity}: ${f.title}`);
  return {
    issueKey: r.issueKey,
    summary: r.issue.summary,
    status: r.issue.status,
    score: r.readiness.score,
    band: r.readiness.band,
    gates: r.readiness.gates,
    source: r.source,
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

export async function listBlockersAction(payload) {
  try {
    const key = keyOf(payload);
    if (!key) return { error: 'Which work item? Give me a key such as SHIP-12.' };
    const r = await collectReadiness(key, contextOf(payload));
    if (!r.ok) return { error: r.error };
    const blockers = r.readiness.findings.filter((f) => f.id === 'open-blockers');
    return {
      issueKey: r.issueKey,
      score: r.readiness.score,
      band: r.readiness.band,
      openBlockerCount: r.readiness.counts.openBlockers,
      blockers: blockers.map((f) => ({ title: f.title, detail: f.detail, action: f.action })),
      notes: r.readiness.notes,
    };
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
    const missing = r.readiness.findings
      .filter((f) => f.id !== 'open-blockers')
      .map((f) => ({ severity: f.severity, title: f.title, detail: f.detail, action: f.action, url: f.url || null }));
    return {
      issueKey: r.issueKey,
      score: r.readiness.score,
      band: r.readiness.band,
      missing,
      linkedGoals: (r.goals || []).map((g) => g.name),
      notes: r.readiness.notes,
    };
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
    const sim = simulateWhatIf(r.input, assumptions);
    return {
      issueKey: r.issueKey,
      summary: r.issue.summary,
      status: r.issue.status,
      source: r.source,
      ...sim,
    };
  } catch (e) {
    return { error: `ShipCheck could not simulate: ${String(e?.message || e).slice(0, 160)}` };
  }
}
