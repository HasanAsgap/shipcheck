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

export const gateReviewerKey = (projectKey) =>
  `gate-reviewer:${String(projectKey || '').trim().toUpperCase()}`;

export const gateApprovalKey = (issueKey) =>
  `gate-approval:${String(issueKey || '').trim().toUpperCase()}`;

// Read whether Reviewer is enabled for a project. Default false.
// Never throws — a broken store reads as disabled.
export async function getReviewerEnabled(projectKey, store = kvs) {
  try {
    const v = await store.get(gateReviewerKey(projectKey));
    if (v == null) return false;
    if (typeof v === 'boolean') return v;
    if (typeof v === 'object') return v.enabled === true;
    return false;
  } catch {
    return false;
  }
}

// Persist the Reviewer toggle from the settings page. Returns
// { ok, enabled } or { ok: false, errors }. Never throws. The admin
// gate lives in the resolver (src/index.js), not here.
export async function saveReviewerEnabled(projectKey, enabled, store = kvs) {
  const key = String(projectKey || '').trim().toUpperCase();
  if (!key) return { ok: false, errors: ['Which project? Give me a key such as SHIP.'] };
  const on = enabled === true;
  try {
    await store.set(gateReviewerKey(key), { enabled: on, updatedAt: Date.now() });
    return { ok: true, enabled: on };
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
    reviewerName: typeof reviewerName === 'string' && reviewerName.trim() ? reviewerName.trim() : accountId,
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
// { ok: false, errors }. Never throws.
export async function saveApproval(issueKey, approval, store = kvs) {
  const key = String(issueKey || '').trim().toUpperCase();
  const parsed = parseApproval(approval);
  if (!key) return { ok: false, errors: ['Which work item? Give me a key such as SHIP-12.'] };
  if (!parsed) return { ok: false, errors: ['That approval record is not usable — no approver on it.'] };
  try {
    await store.set(gateApprovalKey(key), parsed);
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
