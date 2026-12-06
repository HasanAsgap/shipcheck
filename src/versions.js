// Release / Version Roll-up (fix round 9) + release-scope rule
// (fix round 29).
//
// The dashboard ranks every epic by score. A release manager thinks in
// versions, not epics: this module groups the dashboard rows by their
// Jira fixVersion so the roll-up answers "which release is the least
// ready?" at a glance. Pure — no Forge calls, no Jira reads. The rows
// come from collectProjectReadiness (src/jira.js), which now returns
// `versions: [name]` per epic (the fixVersion names, as entered in Jira).
//
// An epic with no fixVersion lands in the "Unreleased" group; an epic
// with two fixVersions appears in both (it really does ship in both).
// A version is only as ready as its worst epic: the group score is the
// MINIMUM epic score, and the group band is the WORST epic band — not the
// band of the worst score, because an epic can be Not ready by gate (an
// open critical blocker) while its score is still high. Open blockers /
// open children are summed so a release hiding one blocked epic cannot
// look green.
//
// RELEASE-SCOPE RULE (fix round 29 — the What-If cut): a child issue
// belongs to the epic's release iff the child has NO fixVersions at all
// (unplanned work counts against the epic) OR at least one of its
// fixVersions is also one of the epic's fixVersions (the child really
// ships in that release). A child moved to another version — the cut
// the What-If tool performs — is OUT of scope for this epic and stops
// counting against its score; it is reported as deferred, never hidden.
// The rule is applied in collectReadiness (src/jira.js) so every
// surface — panel, MCP, reviewer, validator — sees the same scope.
// An epic with no fixVersions of its own counts only unversioned
// children as in-scope: the moment a child carries ANY version, it
// names a release the epic does not, and it is deferred.

export const UNRELEASED = 'Unreleased';

// Pure: does a child issue belong to the epic's release? (fix round 29)
// epicVersions / childVersions are arrays of version NAME strings
// (possibly empty / missing). Unversioned children are in scope; a
// versioned child is in scope only when one of its versions is also one
// of the epic's. A child whose versions name a different release is out
// of scope — that is exactly what the What-If cut records.
export function childInScope(epicVersions, childVersions) {
  const child = (Array.isArray(childVersions) ? childVersions : []).map((v) => String(v || '').trim()).filter(Boolean);
  if (child.length === 0) return true;
  const epic = new Set((Array.isArray(epicVersions) ? epicVersions : []).map((v) => String(v || '').trim()).filter(Boolean));
  return child.some((v) => epic.has(v));
}

// Pure: split an epic's children into in-scope and deferred under the
// release-scope rule above. Returns { inScope, deferred } — the caller
// scores only inScope and reports deferred (with their versions) so the
// cut is visible, never hidden.
export function scopeChildren(epicVersions, children) {
  const inScope = [];
  const deferred = [];
  for (const c of Array.isArray(children) ? children : []) {
    if (childInScope(epicVersions, c?.versions)) inScope.push(c);
    else deferred.push(c);
  }
  return { inScope, deferred };
}

const BAND_ORDER = { 'Not ready': 0, 'At risk': 1, Ready: 2 };

// Pure: group dashboard rows by fixVersion.
// Row: { key, summary, score, band, openBlockers, openChildren, versions? }
// Returns [{ name, epics, worstScore, band, openBlockers, openChildren }]
// sorted by worstScore ascending (least ready first), "Unreleased" last
// when it ties with a named release.
export function groupEpicsByVersion(rows) {
  const groups = new Map();
  const add = (name, row) => {
    const g = groups.get(name) || { name, epics: [], worstScore: null, band: null, openBlockers: 0, openChildren: 0 };
    g.epics.push(row);
    g.worstScore = g.worstScore === null ? row.score : Math.min(g.worstScore, row.score);
    const rowBand = BAND_ORDER[row.band] ?? 0;
    g.band = g.band === null || rowBand < BAND_ORDER[g.band] ? row.band : g.band;
    g.openBlockers += Number(row.openBlockers || 0);
    g.openChildren += Number(row.openChildren || 0);
    groups.set(name, g);
  };
  for (const row of Array.isArray(rows) ? rows : []) {
    // An epic that failed to score (score null) is skipped here — it is
    // still listed in the epic table with its error, but it must not drag
    // a release to 0 by arithmetic.
    if (row.score == null) continue;
    const versions = Array.isArray(row.versions) && row.versions.length > 0 ? row.versions : [UNRELEASED];
    for (const name of versions) add(String(name || UNRELEASED), row);
  }
  return [...groups.values()].sort((a, b) => {
    if (a.worstScore !== b.worstScore) return a.worstScore - b.worstScore;
    if (a.name === UNRELEASED) return 1;
    if (b.name === UNRELEASED) return -1;
    return a.name.localeCompare(b.name);
  });
}
