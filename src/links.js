// Jira "Blocks" link-direction normalisation (fix round 13).
//
// A "Blocks" link has two faces: inward "is blocked by" and outward
// "blocks". The SAME physical link looks different depending on which
// side created it:
//   - Created from the epic: epic "is blocked by" bug → the epic's
//     issuelinks carry { inwardIssue: bug, type.inward: 'is blocked by' }.
//   - Created from the bug: bug "is blocked by" epic → the epic's
//     issuelinks carry { outwardIssue: bug, type.outward: 'blocks' }.
// The Jira UI offers both directions from either side, so a user (or a
// judge following the demo procedure) can easily create the link
// "backwards" while meaning the same thing. Before round 13 the gate
// only read the inward face, so a backwards-created link sailed through
// Block mode with no error at all — the gate silently allowed (proven
// live on the demo site, 4 Dec 2026 08:55 WIB: SHIP-10 linked from the
// bug side, mode block, transition went through, decision "allow").
// The gate, the panel, the scoring engine and the MCP list-blockers
// tool now all read BOTH faces through blockerLinkIssue() below.
//
// Trade-off, stated plainly: an outward "blocks" link is ambiguous —
// it can also mean the epic genuinely blocks the other issue (the bug
// waits on the epic). Treating it as a blocker is fail-CLOSED for that
// key: the transition is refused and the error names the key, so the
// direction can be corrected (or the mode set to warn). A silent allow
// in Block mode is worse than a visible, correctable refusal — the
// gate's whole promise is that it stops the move. The correct direction
// is still "from the epic" (see docs/JUDGES.md §9); the second face
// exists so a backwards-created link can never silently disarm the gate.

// The linked issue when `link` is a blocker of the issue that carries
// it, in EITHER direction — the inward "is blocked by" face or the
// outward "blocks" face. Returns null for any other link type
// ("relates to", "duplicates", ...) or a malformed entry.
export function blockerLinkIssue(link) {
  if (!link || typeof link !== 'object') return null;
  if (link.type?.inward === 'is blocked by' && link.inwardIssue) return link.inwardIssue;
  if (link.type?.outward === 'blocks' && link.outwardIssue) return link.outwardIssue;
  return null;
}

// Every blocker link on an issue's /rest/api/3/issue response, as
// { link, issue } pairs (the linked issue in either direction).
export function blockerLinks(issueJson) {
  const links = Array.isArray(issueJson?.fields?.issuelinks) ? issueJson.fields.issuelinks : [];
  const out = [];
  for (const l of links) {
    const issue = blockerLinkIssue(l);
    if (issue) out.push({ link: l, issue });
  }
  return out;
}
