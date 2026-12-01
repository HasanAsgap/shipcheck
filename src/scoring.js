// ShipCheck scoring engine — PURE function, no Forge imports.
// Input: everything known about one epic/story/task and its connected context.
// Output: a 0-100 release-confidence score, a band, and an explainable checklist.
//
// Design: start at 100 and deduct. Every deduction is capped so no single
// signal can zero the score alone, and every finding names the evidence and
// the next action. The weights below are the whole model — see README.md.

export const WEIGHTS = {
  blockerEach: 15, // per open blocker
  blockerCap: 45,
  openChildrenRatioMax: 20, // scaled by fraction of children still open
  prUnapprovedEach: 8, // per open, unapproved pull request
  prUnapprovedCap: 24,
  prFailedChecksEach: 10, // per PR with failing checks
  prFailedChecksCap: 20,
  prTotalCap: 30,
  dueOverdue: 15,
  dueSoon: 8, // due within 3 days while work is still open
  noDecisionPage: 10, // no linked Confluence decision/spec page
  staleDecisionPage: 8, // newest linked page not updated in 180 days
  noTestEvidence: 8,
  overloadedAssigneeEach: 5, // per assignee with >8 open items
  overloadedAssigneeCap: 10,
  staleActivity: 5, // no update/comment in 14 days while work is open
  overloadThreshold: 8, // open items per assignee before "overloaded"
  stalePageDays: 180,
  staleActivityDays: 14,
  dueSoonDays: 3,
};

const DONE_NAMES = new Set(['done', 'closed', 'resolved', 'complete', 'completed']);

export function isDone(status) {
  if (!status) return false;
  if (typeof status === 'object') {
    if (status.done === true) return true;
    if (status.statusCategory && typeof status.statusCategory.key === 'string') {
      return status.statusCategory.key.toLowerCase() === 'done';
    }
    return DONE_NAMES.has(String(status.name || '').trim().toLowerCase());
  }
  return DONE_NAMES.has(String(status).trim().toLowerCase());
}

function daysBetween(a, b) {
  return (new Date(b) - new Date(a)) / (1000 * 60 * 60 * 24);
}

function bandOf(score) {
  if (score >= 80) return 'Ready';
  if (score >= 50) return 'At risk';
  return 'Not ready';
}

const SEVERITY_ORDER = { blocker: 0, high: 1, medium: 2, low: 3 };

/**
 * @param {object} input
 * @param {object} input.issue { key, summary, status, duedate, updated }
 * @param {Array}  input.children [{ key, summary, status, issuetype, assignee, labels, updated }]
 * @param {Array}  input.blockers [{ key, summary, status, priority, url }]
 * @param {Array}  input.pullRequests [{ id, title, state, approved, checksFailed, url }]
 * @param {Array}  input.pages [{ id, title, url, lastUpdated }] (lastUpdated may be null = unknown)
 * @param {Array}  input.assigneeLoad [{ accountId, displayName, openCount }]
 * @param {Array}  input.comments [{ createdAt }]
 * @param {Array}  input.notes [string] — e.g. "Teamwork Graph unavailable"
 * @param {string} [input.now] — ISO date override (tests / determinism)
 */
export function computeReadiness(input) {
  const w = WEIGHTS;
  const now = input.now ? new Date(input.now) : new Date();
  const issue = input.issue || {};
  const children = Array.isArray(input.children) ? input.children : [];
  const blockers = Array.isArray(input.blockers) ? input.blockers : [];
  const pullRequests = Array.isArray(input.pullRequests) ? input.pullRequests : [];
  const pages = Array.isArray(input.pages) ? input.pages : [];
  const assigneeLoad = Array.isArray(input.assigneeLoad) ? input.assigneeLoad : [];
  const comments = Array.isArray(input.comments) ? input.comments : [];
  const notes = Array.isArray(input.notes) ? [...input.notes] : [];

  const openChildren = children.filter((c) => !isDone(c.status));
  const hasWork = children.length > 0 || !isDone(issue.status);
  const findings = [];
  const breakdown = [];
  let score = 100;

  const deduct = (rule, amount, finding) => {
    if (amount <= 0) return;
    const d = Math.min(amount, score); // never below 0 via one rule; floor applied at end too
    score -= d;
    breakdown.push({ rule, deduction: d });
    if (finding) findings.push(finding);
  };

  // 1. Open blockers — the strongest signal. Each open "is blocked by" link.
  const openBlockers = blockers.filter((b) => !isDone(b.status));
  if (openBlockers.length > 0) {
    const amount = Math.min(openBlockers.length * w.blockerEach, w.blockerCap);
    deduct('open-blockers', amount, {
      id: 'open-blockers',
      severity: 'blocker',
      title: `${openBlockers.length} open blocker${openBlockers.length > 1 ? 's' : ''}`,
      detail: openBlockers.slice(0, 3).map((b) => `${b.key}: ${b.summary || ''}`).join(' | '),
      url: openBlockers[0]?.url || null,
      action: `Resolve or re-scope ${openBlockers[0]?.key || 'the blockers'} before shipping.`,
    });
  }

  // 2. Share of child work still open.
  if (children.length > 0 && openChildren.length > 0) {
    const amount = Math.round(w.openChildrenRatioMax * (openChildren.length / children.length));
    deduct('open-children', amount, {
      id: 'open-children',
      severity: openChildren.length / children.length > 0.5 ? 'high' : 'medium',
      title: `${openChildren.length} of ${children.length} child issues still open`,
      detail: openChildren.slice(0, 3).map((c) => c.key).join(', '),
      url: null,
      action: 'Close, defer or split the remaining child issues.',
    });
  }

  // 3. Pull requests: unapproved + failing checks.
  const openPRs = pullRequests.filter((pr) => String(pr.state || '').toUpperCase() !== 'MERGED' && String(pr.state || '').toUpperCase() !== 'DECLINED');
  const unapproved = openPRs.filter((pr) => !pr.approved);
  const failed = openPRs.filter((pr) => pr.checksFailed);
  let prDeduction = 0;
  prDeduction += Math.min(unapproved.length * w.prUnapprovedEach, w.prUnapprovedCap);
  prDeduction += Math.min(failed.length * w.prFailedChecksEach, w.prFailedChecksCap);
  prDeduction = Math.min(prDeduction, w.prTotalCap);
  if (prDeduction > 0) {
    deduct('pull-requests', prDeduction, {
      id: 'pull-requests',
      severity: failed.length > 0 ? 'high' : 'medium',
      title: `${unapproved.length} unapproved PR${unapproved.length === 1 ? '' : 's'}${failed.length > 0 ? `, ${failed.length} with failing checks` : ''}`,
      detail: openPRs.slice(0, 3).map((pr) => pr.title || pr.id).join(' | '),
      url: openPRs[0]?.url || null,
      action: 'Get reviews on the open PRs and fix failing checks.',
    });
  }

  // 4. Due-date risk.
  if (issue.duedate && !isDone(issue.status)) {
    const daysToDue = daysBetween(now, new Date(issue.duedate));
    if (daysToDue < 0) {
      deduct('due-overdue', w.dueOverdue, {
        id: 'due-overdue',
        severity: 'blocker',
        title: `Due date passed (${issue.duedate})`,
        detail: `Was due ${Math.ceil(-daysToDue)} day(s) ago and is still open.`,
        url: null,
        action: 'Re-plan the date or cut scope to meet it.',
      });
    } else if (daysToDue <= w.dueSoonDays && openChildren.length > 0) {
      deduct('due-soon', w.dueSoon, {
        id: 'due-soon',
        severity: 'high',
        title: `Due in ${Math.ceil(daysToDue)} day(s) with ${openChildren.length} open child issue(s)`,
        detail: `Due ${issue.duedate}.`,
        url: null,
        action: 'Confirm the date is still realistic with the team.',
      });
    }
  }

  // 5. Decision context: linked Confluence page, and its freshness.
  if (hasWork) {
    if (pages.length === 0) {
      deduct('no-decision-page', w.noDecisionPage, {
        id: 'no-decision-page',
        severity: 'medium',
        title: 'No linked Confluence decision or spec page',
        detail: 'Nothing in the graph links this work to a written decision.',
        url: null,
        action: 'Link the decision/spec page, or write one.',
      });
    } else {
      const known = pages.filter((p) => p.lastUpdated);
      if (known.length > 0) {
        const newest = known.reduce((a, b) => (new Date(a.lastUpdated) > new Date(b.lastUpdated) ? a : b));
        if (daysBetween(new Date(newest.lastUpdated), now) > w.stalePageDays) {
          deduct('stale-decision-page', w.staleDecisionPage, {
            id: 'stale-decision-page',
            severity: 'medium',
            title: `Newest linked page is ${Math.floor(daysBetween(new Date(newest.lastUpdated), now))} days old`,
            detail: newest.title || newest.url || '',
            url: newest.url || null,
            action: 'Re-confirm the decision is still current.',
          });
        }
      }
    }
  }

  // 6. Test evidence: a child issue or page that mentions test/QA.
  if (hasWork) {
    const hasTestChild = children.some((c) => {
      const hay = `${c.summary || ''} ${(c.labels || []).join(' ')} ${c.issuetype || ''}`.toLowerCase();
      return /\btest(s|ing|ed)?\b|\bqa\b/.test(hay);
    });
    const hasTestPage = pages.some((p) => /test|qa/i.test(p.title || ''));
    if (!hasTestChild && !hasTestPage) {
      deduct('no-test-evidence', w.noTestEvidence, {
        id: 'no-test-evidence',
        severity: 'medium',
        title: 'No test evidence linked',
        detail: 'No child issue or page mentions testing/QA.',
        url: null,
        action: 'Add a test plan or link the test results.',
      });
    }
  }

  // 7. Assignee overload (from Teamwork Graph assigned-work counts).
  const overloaded = assigneeLoad.filter((a) => a.openCount > w.overloadThreshold);
  if (overloaded.length > 0) {
    const amount = Math.min(overloaded.length * w.overloadedAssigneeEach, w.overloadedAssigneeCap);
    deduct('assignee-overload', amount, {
      id: 'assignee-overload',
      severity: 'medium',
      title: `${overloaded.length} assignee${overloaded.length > 1 ? 's' : ''} overloaded (>${w.overloadThreshold} open items)`,
      detail: overloaded.map((a) => `${a.displayName || a.accountId}: ${a.openCount} open`).join(' | '),
      url: null,
      action: 'Rebalance work before the release.',
    });
  }

  // 8. Stale activity: nothing updated or commented in 14 days while open.
  if (hasWork) {
    const lastActivity = [
      issue.updated ? new Date(issue.updated) : null,
      ...children.map((c) => (c.updated ? new Date(c.updated) : null)),
      ...comments.map((c) => (c.createdAt ? new Date(c.createdAt) : null)),
    ].filter(Boolean);
    if (lastActivity.length > 0) {
      const newest = new Date(Math.max(...lastActivity.map((d) => d.getTime())));
      if (daysBetween(newest, now) > w.staleActivityDays) {
        deduct('stale-activity', w.staleActivity, {
          id: 'stale-activity',
          severity: 'low',
          title: `No activity in ${Math.floor(daysBetween(newest, now))} days`,
          detail: 'Last update was over two weeks ago.',
          url: null,
          action: 'Check whether this work is still active.',
        });
      }
    }
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  return {
    score,
    band: bandOf(score),
    findings,
    breakdown,
    counts: {
      children: children.length,
      openChildren: openChildren.length,
      openBlockers: openBlockers.length,
      openPullRequests: openPRs.length,
      linkedPages: pages.length,
    },
    notes,
  };
}
