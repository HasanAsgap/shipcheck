// Per-source coverage map (fix ronde 12) — Ship Confidence vs ShipCheck.
//
// Ship Confidence shows, per source, whether the data was actually read
// (read / empty / not permitted / unsupported), so a silent fallback is
// visible. ShipCheck used to fall back to Jira-only silently: the panel
// footer said "Source: Jira (score) + Teamwork Graph (…)" or "Jira only
// — Teamwork Graph unavailable", and the MCP get-readiness output said
// nothing at all about Confluence, Bitbucket or GitHub. A score built
// from 1 of 5 sources looked identical to a score built from all 5.
//
// This module is PURE (no Forge imports — the Custom UI frontend could
// import it too, but only the backend builds the map; the panel renders
// what the resolver returns). It never throws: missing or malformed
// evidence degrades to 'unknown', never to a crash, and a source that
// could not be read never changes the score — the map is display +
// diagnostics only, exactly like the TWG framing (P0-5: display-only,
// never a scoring input).
//
// Statuses:
//   read          — the source answered and returned ≥1 usable item.
//   empty         — the source answered and returned nothing usable
//                   (no links, no PRs, no comments/goals, …).
//   not-permitted — the read was refused for this identity (HTTP
//                   401/403, a private repo answering 404, a stored
//                   token rejected). The data may exist; we may not see it.
//   unsupported   — the capability itself is not available (HTTP
//                   404/410 on the endpoint, a TWG error saying the
//                   operation is not supported). Retrying will not help.
//   unknown       — not read yet, or the read failed in a way that says
//                   nothing about permission or support (network error,
//                   5xx, rate-limit, no context to attempt the read).
//
// Evidence shape (everything optional — absent fields mean "unknown"):
//   {
//     jira:        { childCount, blockerCount, incidentCount,
//                     childrenOk, incidentsOk },
//     confluence:  { readOk, readStatus, pages: [{ pageFetch }] },
//     github:      { linked, judged, failureReason },
//     bitbucket:   { linked, judged, failureReason },
//     teamworkGraph: { attempted, commentsOk, goalsOk,
//                     commentsError, goalsError,
//                     commentCount, goalCount, teamsFailed },
//   }

export const COVERAGE_STATUSES = ['read', 'empty', 'not-permitted', 'unsupported', 'unknown'];

// Fixed display order — the task's source order, not alphabetical.
export const COVERAGE_ORDER = ['jira', 'confluence', 'bitbucket', 'github', 'teamwork-graph'];

export const COVERAGE_LABELS = {
  jira: 'Jira',
  confluence: 'Confluence',
  bitbucket: 'Bitbucket',
  github: 'GitHub',
  'teamwork-graph': 'Teamwork Graph',
};

// Pure: an HTTP status (or 0 / null when the request threw) -> a
// coverage status. 401/403 is a permission answer; 404/410 on the
// endpoint itself means the capability is not there; anything else
// (429, 5xx, 0) is transient — unknown, not a verdict.
export function classifyHttpStatus(status) {
  const s = Number(status);
  if (s === 401 || s === 403) return 'not-permitted';
  if (s === 404 || s === 410) return 'unsupported';
  return 'unknown';
}

// Pure: a PR-API failure reason (src/github.js / src/bitbucket.js) ->
// a coverage status. 'not-found' is Bitbucket/GitHub hiding a private
// repo (both APIs answer 404 for what the caller may not see), so it
// is not-permitted, not "empty". 'rate-limited' / 'unreachable' are
// transient: unknown.
export function classifyPrFailureReason(reason) {
  switch (String(reason || '')) {
    case 'unauthorized':
    case 'not-found':
      return 'not-permitted';
    case 'rate-limited':
    case 'unreachable':
      return 'unknown';
    default:
      return 'unknown';
  }
}

// Pure: a Teamwork Graph error string -> a coverage status. The graph
// answers HTTP 200 with a DataFetchingException in the body, so the
// error text is all there is to classify on. Permission-shaped text
// is not-permitted; "not supported / not enabled / preview" text is
// unsupported; anything else (rate limit, 5xx, empty) is unknown.
export function classifyTwgError(error) {
  const text = String(error || '').toLowerCase();
  if (/forbidden|unauthori[sz]ed|permission|not permitted|access denied|403|401/.test(text)) return 'not-permitted';
  if (/not supported|unsupported|not enabled|not available|preview|no-connection|no-data/.test(text)) return 'unsupported';
  return 'unknown';
}

function jiraEntry(ev) {
  const childrenOk = ev?.childrenOk !== false;
  const incidentsOk = ev?.incidentsOk !== false;
  const detailParts = [
    `${ev?.childCount ?? 0} child issue(s)`,
    `${ev?.blockerCount ?? 0} blocker(s)`,
    `${ev?.incidentCount ?? 0} open SEV-1/2 incident(s) checked`,
  ];
  if (!childrenOk) detailParts.push('child issues could not be read');
  if (!incidentsOk) detailParts.push('incidents could not be checked');
  return {
    source: 'jira',
    label: COVERAGE_LABELS.jira,
    // The issue itself was read (collectReadiness only continues when
    // fetchIssue succeeds), so Jira is always at least 'read' here —
    // a partial failure is carried in the detail, not hidden.
    status: 'read',
    detail: detailParts.join('; '),
  };
}

function confluenceEntry(ev) {
  const pages = Array.isArray(ev?.pages) ? ev.pages : [];
  if (ev?.readOk !== true) {
    // The remote-link list itself could not be read: no page was even
    // attempted. readStatus null = the call threw (unknown); a status
    // classifies the refusal.
    return {
      source: 'confluence',
      label: COVERAGE_LABELS.confluence,
      status: ev?.readStatus ? classifyHttpStatus(ev.readStatus) : 'unknown',
      detail:
        ev?.readStatus
          ? `linked pages could not be listed (HTTP ${ev.readStatus})`
          : 'linked pages could not be listed',
    };
  }
  if (pages.length === 0) {
    return {
      source: 'confluence',
      label: COVERAGE_LABELS.confluence,
      status: 'empty',
      detail: 'no Confluence pages linked to this issue',
    };
  }
  const stale = pages.filter((p) => p?.pageFetch && p.pageFetch !== 'ok');
  const detailParts = [`${pages.length} page(s) linked`];
  if (stale.length > 0) {
    detailParts.push(
      `freshness unknown for ${stale.length} page(s) (${[...new Set(stale.map((p) => p.pageFetch))].join(', ')})`,
    );
  }
  return {
    source: 'confluence',
    label: COVERAGE_LABELS.confluence,
    status: 'read',
    detail: detailParts.join('; '),
  };
}

function prEntry(source, ev) {
  const label = COVERAGE_LABELS[source];
  // No evidence at all for this host (the caller never read the
  // remote links) is 'unknown', not 'empty' — "no PR links" is a
  // claim that needs the actual list.
  if (!ev || typeof ev !== 'object') {
    return {
      source,
      label,
      status: 'unknown',
      detail: `${label} PR links not read in this call`,
    };
  }
  const linked = typeof ev?.linked === 'number' ? ev.linked : 0;
  const judged = typeof ev?.judged === 'number' ? ev.judged : 0;
  if (linked === 0) {
    return {
      source,
      label,
      status: 'empty',
      detail: `no ${label} PR links on this issue`,
    };
  }
  if (judged > 0) {
    return {
      source,
      label,
      status: 'read',
      detail:
        `${judged} of ${linked} linked PR(s) read live` +
        (judged < linked ? `; ${linked - judged} still unread — review status unknown` : ''),
    };
  }
  // Links exist but none could be read live: the reason decides
  // between not-permitted and unknown — never "empty", and never a
  // guessed review state.
  return {
    source,
    label,
    status: classifyPrFailureReason(ev?.failureReason),
    detail: `${linked} PR link(s) found, none readable live (${ev?.failureReason || 'unreadable'}) — review status unknown`,
  };
}

function twgEntry(ev) {
  if (ev?.attempted !== true) {
    return {
      source: 'teamwork-graph',
      label: COVERAGE_LABELS['teamwork-graph'],
      status: 'unknown',
      detail: 'not read in this call (no Teamwork Graph context)',
    };
  }
  const commentsOk = ev?.commentsOk === true;
  const goalsOk = ev?.goalsOk === true;
  const commentCount = typeof ev?.commentCount === 'number' ? ev.commentCount : 0;
  const goalCount = typeof ev?.goalCount === 'number' ? ev.goalCount : 0;
  if (!commentsOk && !goalsOk) {
    // Both queries failed: classify the first informative error.
    const err = ev?.commentsError || ev?.goalsError || null;
    return {
      source: 'teamwork-graph',
      label: COVERAGE_LABELS['teamwork-graph'],
      status: classifyTwgError(err),
      detail: `comments and goals could not be read${err ? ` (${String(err).slice(0, 120)})` : ''}`,
    };
  }
  const detailParts = [];
  if (commentsOk) detailParts.push(`${commentCount} comment(s)`);
  else detailParts.push(`comments unread${ev?.commentsError ? ` (${String(ev.commentsError).slice(0, 80)})` : ''}`);
  if (goalsOk) detailParts.push(`${goalCount} goal(s)`);
  else detailParts.push(`goals unread${ev?.goalsError ? ` (${String(ev.goalsError).slice(0, 80)})` : ''}`);
  if (typeof ev?.teamsFailed === 'number' && ev.teamsFailed > 0) {
    detailParts.push(`team membership unread for ${ev.teamsFailed} ${ev.teamsFailed > 1 ? 'people' : 'person'}`);
  }
  const anyItems = commentCount > 0 || goalCount > 0;
  return {
    source: 'teamwork-graph',
    label: COVERAGE_LABELS['teamwork-graph'],
    status: anyItems ? 'read' : 'empty',
    detail: detailParts.join('; ') + (anyItems ? '' : ' — nothing linked in the graph'),
  };
}

// Build the per-source coverage map for one readiness read. Never
// throws: any missing or malformed evidence degrades that source to
// 'unknown' (the jira entry defaults to 'read' with zero counts only
// when the caller got far enough to call this builder at all —
// collectReadiness only builds the map after fetchIssue succeeded).
export function buildCoverageMap(evidence = {}) {
  const ev = evidence && typeof evidence === 'object' ? evidence : {};
  return [
    jiraEntry(ev.jira),
    confluenceEntry(ev.confluence),
    prEntry('bitbucket', ev.bitbucket),
    prEntry('github', ev.github),
    twgEntry(ev.teamworkGraph),
  ];
}

// One-line summary of a coverage map, for log lines and MCP clients
// that want the shape without rendering rows: "Jira: read; Confluence:
// empty; Bitbucket: empty; GitHub: read; Teamwork Graph: unknown".
export function summarizeCoverage(map) {
  if (!Array.isArray(map)) return '';
  return map.map((e) => `${e?.label || e?.source || '?'}: ${e?.status || 'unknown'}`).join('; ');
}
