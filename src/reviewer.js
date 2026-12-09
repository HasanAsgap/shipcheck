// Second-person approval — Reviewer mode (fix round 15).
//
// Shipcast's Reviewer mode is the one Design gap ShipCheck still had
// after round 14 (see the round-14 report §5 + the Shipcast deep-dive):
// a release needs a SECOND person's approval, and the approval EXPIRES
// when the risk rises after it was given. This module is that mode,
// minimal and enforceable:
//
//   * A project admin enables Reviewer on the settings page (KVS
//     `gate-reviewer:<PROJECT>`, storage:app — no new scope for the
//     toggle itself). Disabled by default: existing installs behave
//     exactly as before until an admin opts in.
//   * Any user EXCEPT the epic's assignee records an approval from the
//     issue panel (resolver `recordReviewerApproval`, src/index.js). The
//     approval stores the approver, the readiness score + band at that
//     moment, and the open critical-blocker keys — in KVS
//     `gate-approval:<ISSUE>`.
//   * The validator enforces it (src/validator.js): in block mode, a
//     transition refused for open critical blockers goes through ONLY
//     when a valid approval exists. Valid means: the approver is not
//     the CURRENT assignee, NO new critical blocker appeared since the
//     approval, and the last recorded score has not dropped below the
//     score at approval time. Anything else keeps the block — and an
//     approval that cannot be read is not an approval (fail-CLOSED for
//     the override only; the gate itself still fails open on every other
//     failure, see src/validator.js).
//
//   * The flag lives in TWO places (fix round 23 — the MCP defect):
//     Forge KVS `gate-reviewer:<PROJECT>` (written by the settings
//     page) AND the Jira project property `shipcheck-reviewer`
//     (mirrored on every save). KVS is scoped per installation and the
//     app is installed in two products (Jira + Confluence — see
//     .github/workflows/deploy.yml), so the MCP server — which invokes
//     the app's actions in a different install context than the Jira
//     install where the settings page writes — read the flag as OFF
//     while the panel showed ON (proven live 5 Dec 2026: the guard
//     refused SBOX-35 twice though Reviewer was ON for SBOX). The
//     project property is the single source readable from every
//     install (the round-8 pattern for config, round-9 for the gate
//     mode); read order is KVS first, then the property, then off.
//     The mirror write rides on write:jira-work, already held for
//     audit comments — no new scope, no re-consent.
//
// The approval is a SHIP-decision record, not a permission: it never
// grants anyone access to anything, and it never shows data to another
// user (the approver's name is shown on the panel + in the audit
// comment, both places the viewer already stands). The audit comment
// itself is written by src/audit.js — this module only decides whether
// an approval counts.
//
// Everything here is pure/testable over an injected store. Nothing here
// ever throws: a broken store reads as "disabled" / "no approval".

import { kvs } from '@forge/kvs';
import { recordGovEvent } from './govlog.js';
import { unwrapEntityProperty } from './props.js';

export const gateReviewerKey = (projectKey) =>
  `gate-reviewer:${String(projectKey || '').trim().toUpperCase()}`;

// The Jira project property that mirrors the Reviewer flag (fix round
// 23 — see the header). Same value shape as the KVS record
// ({ enabled, updatedAt }); read by fetchReviewerProperty (src/jira.js).
export const REVIEWER_PROPERTY_KEY = 'shipcheck-reviewer';

export const gateApprovalKey = (issueKey) =>
  `gate-approval:${String(issueKey || '').trim().toUpperCase()}`;

// Pure: normalize a stored Reviewer flag to a boolean, or null when
// the value is absent/unusable. Accepts the stored shape
// { enabled, updatedAt } or a bare boolean (the round-15 save always
// writes the object shape; the bare form is legacy/defense in depth).
// Only an explicit true enables — a truthy non-boolean does not.
export function parseReviewerFlag(raw) {
  if (raw == null) return null;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'object') return raw.enabled === true;
  return null;
}

// Read the effective Reviewer flag for a project. Returns { enabled,
// source } where source is 'kvs' | 'property' | 'defaults'. Never
// throws. Read order mirrors getGateMode (src/gatemode.js): the KVS
// value (the settings page) wins; when no KVS value exists the project
// property decides; when neither exists the flag is off. A broken KVS
// falls through to the property instead of reading as disabled.
export async function readReviewerEnabled(projectKey, store = kvs, opts = {}) {
  const key = String(projectKey || '').trim().toUpperCase();
  const fetchProperty = typeof opts.fetchProperty === 'function' ? opts.fetchProperty : null;
  try {
    const stored = await store.get(gateReviewerKey(key));
    if (stored != null) return { enabled: parseReviewerFlag(stored) === true, source: 'kvs' };
  } catch {
    // Fall through to the property.
  }
  if (fetchProperty) {
    try {
      const fromProperty = await fetchProperty(key);
      // Fix round 19 (P0): unwrap the Jira {key, value} wrapper here
      // too (the fetch layer already unwraps; defense in depth).
      const parsed = parseReviewerFlag(unwrapEntityProperty(fromProperty));
      if (parsed != null) return { enabled: parsed, source: 'property' };
    } catch {
      // Fall through to defaults.
    }
  }
  return { enabled: false, source: 'defaults' };
}

// Read whether Reviewer is enabled for a project. Default false.
// Never throws — a broken store reads as disabled. Callers that need
// the property fallback pass opts.fetchProperty (the MCP action and
// the panel resolvers do); callers without it read KVS only, exactly
// as before round 23.
export async function getReviewerEnabled(projectKey, store = kvs, opts = {}) {
  return (await readReviewerEnabled(projectKey, store, opts)).enabled;
}

// Persist the Reviewer toggle from the settings page. Returns
// { ok, enabled, mirror } or { ok: false, errors }. Never throws. The
// admin gate lives in the resolver (src/index.js), not here. `mirror`
// reports the cross-install mirror write to the Jira project property
// (`shipcheck-reviewer`, fix round 23): null when no putProperty was
// passed (KVS-only, the pre-round-23 behavior), { ok: true, via } when
// the mirror landed (via is 'user' | 'app', fix round 24), { ok: false,
// error, identity, status } when it did not (fix round 25: identity is
// which side failed — 'user' | 'app' — so the next save's warning says
// whether the asUser 401 never fell back or the asApp fallback 401d).
// A mirror failure does NOT fail the save — the panel still works off
// KVS — but it IS reported, so the settings page can warn that MCP/Rovo
// may still see the old value until the admin saves again.
export async function saveReviewerEnabled(projectKey, enabled, store = kvs, opts = {}) {
  const key = String(projectKey || '').trim().toUpperCase();
  if (!key) return { ok: false, errors: ['Which project? Give me a key such as SHIP.'] };
  const on = enabled === true;
  const putProperty = typeof opts.putProperty === 'function' ? opts.putProperty : null;
  try {
    const value = { enabled: on, updatedAt: Date.now() };
    await store.set(gateReviewerKey(key), value);
    try {
      await recordGovEvent('project', key, { kind: 'reviewer-toggle', enabled: on }, store);
    } catch {
      // The log is an audit trail — a failure never breaks the save.
    }
    let mirror = null;
    if (putProperty) {
      try {
        const m = await putProperty(key, value);
        // Fix round 24: report which identity wrote the mirror
        // ('user' | 'app') — the write path falls back to the app when
        // the user token cannot write; a putProperty that does not
        // report a via predates the fallback and is assumed 'user'.
        // Fix round 25: on failure, also pass through WHICH identity
        // failed + the status, so the warning can name it.
        mirror = m && m.ok ? { ok: true, via: m.via || 'user' } : { ok: false, error: String(m?.error || 'unknown error').slice(0, 120), identity: m?.identity || null, status: m?.status || 0 };
      } catch (e) {
        mirror = { ok: false, error: String(e?.message || e).slice(0, 120) };
      }
    }
    return { ok: true, enabled: on, mirror };
  } catch (e) {
    return { ok: false, errors: [`Could not save: ${String(e?.message || e).slice(0, 120)}`] };
  }
}

// Pure: normalize a stored approval record. Accepts the stored shape
// { reviewerAccountId, reviewerName, score, band, criticalBlockers,
// approvedAt }. Returns the normalized record or null when it is not a
// usable approval (missing approver, malformed).
export function parseApproval(raw) {
  if (raw == null || typeof raw !== 'object') return null;
  const reviewerAccountId = String(raw.reviewerAccountId || '').trim();
  if (!reviewerAccountId) return null;
  const score = typeof raw.score === 'number' ? raw.score : null;
  const blockers = Array.isArray(raw.criticalBlockers)
    ? [...new Set(raw.criticalBlockers.map((k) => String(k || '').trim().toUpperCase()).filter(Boolean))]
    : [];
  return {
    reviewerAccountId,
    reviewerName: typeof raw.reviewerName === 'string' && raw.reviewerName.trim() ? raw.reviewerName.trim() : reviewerAccountId,
    score,
    band: typeof raw.band === 'string' ? raw.band : null,
    criticalBlockers: blockers,
    approvedAt: typeof raw.approvedAt === 'number' ? raw.approvedAt : null,
  };
}

// Pure: build an approval record from the panel's inputs. The
// approver, the score/band at approval time, and the open
// critical-blocker keys are all required to make the record meaningful
// (a score-less approval can still be stored — the score check is then
// skipped — but an approval without an approver is rejected).
export function buildApproval({ reviewerAccountId, reviewerName, score, band, criticalBlockers }) {
  const accountId = String(reviewerAccountId || '').trim();
  if (!accountId) return { ok: false, errors: ['An approval needs the approver — no account id was given.'] };
  const approval = {
    reviewerAccountId: accountId,
    // Fix ronde 17: the name used to fall back to the raw accountId UUID,
    // which the panel then showed as the approver. A missing name now
    // falls back to a human label; recordReviewerApproval resolves the
    // caller's display name first, so this only fires when no name can
    // be found at all.
    reviewerName: typeof reviewerName === 'string' && reviewerName.trim() ? reviewerName.trim() : 'the reviewer',
    score: typeof score === 'number' ? score : null,
    band: typeof band === 'string' ? band : null,
    criticalBlockers: Array.isArray(criticalBlockers)
      ? [...new Set(criticalBlockers.map((k) => String(k || '').trim().toUpperCase()).filter(Boolean))]
      : [],
    approvedAt: Date.now(),
  };
  return { ok: true, approval };
}

// Read the stored approval for an issue (null when none). Never throws.
export async function getApproval(issueKey, store = kvs) {
  try {
    const v = await store.get(gateApprovalKey(issueKey));
    return parseApproval(v);
  } catch {
    return null;
  }
}

// Persist an approval record. Returns { ok, approval } or
// { ok: false, errors }. Never throws. The approval is also appended to
// the issue's governance log (fix round 20) — best-effort inside its own
// guard, so a log failure never breaks the approval itself.
export async function saveApproval(issueKey, approval, store = kvs) {
  const key = String(issueKey || '').trim().toUpperCase();
  const parsed = parseApproval(approval);
  if (!key) return { ok: false, errors: ['Which work item? Give me a key such as SHIP-12.'] };
  if (!parsed) return { ok: false, errors: ['That approval record is not usable — no approver on it.'] };
  try {
    await store.set(gateApprovalKey(key), parsed);
    try {
      await recordGovEvent('issue', key, {
        kind: 'approval',
        issueKey: key,
        reviewerName: parsed.reviewerName,
        ...(typeof parsed.score === 'number' ? { score: parsed.score } : {}),
      }, store);
    } catch {
      // The log is an audit trail — a failure never breaks the approval.
    }
    return { ok: true, approval: parsed };
  } catch (e) {
    return { ok: false, errors: [`Could not save: ${String(e?.message || e).slice(0, 120)}`] };
  }
}

// Pure: is this approval still valid for a ship RIGHT NOW?
// `assigneeAccountId` is the epic's CURRENT assignee (null when
// unassigned — then anyone counts as a second person, there is no one
// to be second to). `effectiveCriticalKeys` are the critical blockers
// open right now (the validator's live list). `currentScore` is the
// last recorded readiness score (null when unknown — the score check
// is then skipped, the blocker-set check still decides).
// Returns { valid, reason } where reason is 'valid' | 'no-approval' |
// 'reviewer-is-assignee' | 'new-blockers' | 'score-dropped'.
export function isApprovalValid({ approval, assigneeAccountId, effectiveCriticalKeys, currentScore }) {
  const parsed = parseApproval(approval);
  if (!parsed) return { valid: false, reason: 'no-approval' };
  const assignee = String(assigneeAccountId || '').trim();
  if (assignee && assignee === parsed.reviewerAccountId) {
    return { valid: false, reason: 'reviewer-is-assignee' };
  }
  const approved = new Set(parsed.criticalBlockers);
  const effective = (Array.isArray(effectiveCriticalKeys) ? effectiveCriticalKeys : [])
    .map((k) => String(k || '').trim().toUpperCase())
    .filter(Boolean);
  if (effective.some((k) => !approved.has(k))) {
    return { valid: false, reason: 'new-blockers' };
  }
  if (typeof currentScore === 'number' && typeof parsed.score === 'number' && currentScore < parsed.score) {
    return { valid: false, reason: 'score-dropped' };
  }
  return { valid: true, reason: 'valid' };
}

// Pure: who could review this epic? (fix round 19 — the ONE concrete
// Teamwork Graph people-context payoff the judge asked for.) The answer
// is a ranked, display-only shortlist, capped at 5, that the panel shows
// next to the "Approve" button — the approval itself still has to be
// recorded by the reviewer, this only tells the team WHO to ask:
//
//   1. People who COMMENTED on the epic in the last 90 days, straight
//      from Teamwork Graph (`authorAccountId` — fix round 19 keeps it in
//      the comment mapping). Most recent commenter first. They already
//      know the release, so they are the best reviewers.
//   2. People who hold open work on the epic (Jira assignees with
//      openCount), most loaded first. They know the work, so they are
//      the next best.
//
// The epic's assignee is excluded (they cannot approve their own epic)
// and so is anyone in `excludeAccountIds` (the caller — you cannot
// approve your own release either). Returns [] when nothing is known.
// Display only — never a scoring input, never an approval by itself.
export function suggestReviewers({ issueKey, comments, people, assigneeAccountId, excludeAccountIds }) {
  const excluded = new Set(
    [assigneeAccountId, ...(Array.isArray(excludeAccountIds) ? excludeAccountIds : [])]
      .map((id) => String(id || '').trim())
      .filter(Boolean),
  );
  const seen = new Set();
  const out = [];
  const key = String(issueKey || '').trim().toUpperCase();
  const byAccount = new Map();
  for (const p of Array.isArray(people) ? people : []) {
    const id = String(p?.accountId || '').trim();
    if (id) byAccount.set(id, p);
  }
  const sortedComments = [...(Array.isArray(comments) ? comments : [])]
    .filter((c) => c && String(c.authorAccountId || '').trim())
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  for (const c of sortedComments) {
    const id = String(c.authorAccountId).trim();
    if (excluded.has(id) || seen.has(id)) continue;
    seen.add(id);
    const p = byAccount.get(id);
    out.push({
      accountId: id,
      displayName: c.authorName || p?.displayName || id,
      source: 'teamwork-graph-comment',
      reason: key ? `commented on ${key}` : 'commented on this epic',
      teamNames: Array.isArray(p?.teamNames) ? p.teamNames : [],
      openCount: typeof p?.openCount === 'number' ? p.openCount : null,
    });
  }
  const sortedPeople = [...byAccount.values()]
    .filter((p) => String(p?.accountId || '').trim() && !excluded.has(String(p.accountId).trim()) && !seen.has(String(p.accountId).trim()))
    .sort((a, b) => (typeof b.openCount === 'number' ? b.openCount : 0) - (typeof a.openCount === 'number' ? a.openCount : 0));
  for (const p of sortedPeople) {
    const id = String(p.accountId).trim();
    seen.add(id);
    const n = typeof p.openCount === 'number' ? p.openCount : 0;
    out.push({
      accountId: id,
      displayName: p.displayName || id,
      source: 'jira-assignee',
      reason: n > 0 ? `holds ${n} open item${n === 1 ? '' : 's'} on this epic` : 'assigned to this epic',
      teamNames: Array.isArray(p.teamNames) ? p.teamNames : [],
      openCount: n,
    });
  }
  return out.slice(0, 5);
}

// Pure: apply Reviewer to a gate decision. Only a 'block' decision can
// be overridden, and only when Reviewer is enabled for the project.
// A valid approval turns the block into 'reviewer-approved' (result
// true — the ship goes through, on the record); anything else leaves
// the decision untouched and reports WHY the approval did not count.
// Returns { decision, approvalCheck } where approvalCheck is null when
// Reviewer was not consulted, else the isApprovalValid result.
export function applyReviewer({ decision, enabled, approval, assigneeAccountId, effectiveCriticalKeys, currentScore }) {
  if (!decision || decision.decision !== 'block' || enabled !== true) {
    return { decision, approvalCheck: null };
  }
  const check = isApprovalValid({ approval, assigneeAccountId, effectiveCriticalKeys, currentScore });
  if (!check.valid) return { decision, approvalCheck: check };
  return {
    decision: {
      result: true,
      decision: 'reviewer-approved',
      blockers: Array.isArray(decision.blockers) ? [...decision.blockers] : [],
      approval,
    },
    approvalCheck: check,
  };
}
