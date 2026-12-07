// Blast radius for the ShipCheck panel — pure function, no Forge imports.
//
// ShipGate (Codegeist 2026, Devpost published 5 Dec 2026 — the strongest
// new lane rival since the 4 Dec bedah) advertises a "Blast-Radius" view:
// which downstream services a release touches and what is open against
// each. ShipCheck already HAD every input that view needs — the open
// children, the open blockers and the colliding SEV-1/2 incidents the
// scorer derives (rule 9/9b) — but it showed them only as flat lists and
// an issue-level dependency graph, never grouped by the surface they
// hit. A release touching `payments-api` with 2 open SEV-1s on it read
// exactly like a release touching it with none.
//
// This module groups the same engine input by component (the Jira
// component name — the closest thing to "service" the data has) and
// reports, per component, the open children, the open blockers and the
// colliding SEV-1/2 incidents on it. Display only — exactly like the
// Teamwork Graph framing (P0-5): it never changes the score, and a
// component with nothing open still shows, so "quiet" is visible and
// not confused with "unread".
//
// The SEV column takes the scorer's OWN colliding subset
// (readiness.incidents from computeReadiness) as its input, so the blast
// radius can never disagree with the score about which incidents
// collide: re-deriving the collision here would be a second source of
// truth (fix round 18's lesson). Children and blockers come from the
// same input object.
//
// A child / blocker / incident with no components lands in the
// "No component" row — never dropped, never silently attributed to a
// component it does not have. Rows sort by SEV-1 hits, then open
// blockers, then open children, then name ("No component" sorts last),
// so the most dangerous surface is always on top.

import { isDone } from './scoring.js';

export const NO_COMPONENT = 'No component';

function componentNames(item) {
  const list = Array.isArray(item?.components) ? item.components.map((c) => String(c || '').trim()).filter(Boolean) : [];
  return list.length > 0 ? [...new Set(list)] : [NO_COMPONENT];
}

function isSev1(incident) {
  return /^sev-1$/i.test(String(incident?.severity || '').trim());
}

function isSev2(incident) {
  return /^sev-2$/i.test(String(incident?.severity || '').trim());
}

// Build the blast-radius rows for one readiness read. Never throws:
// missing or malformed input degrades to an empty map, never to a
// crash, and a source that could not be read is already absent from
// the input (the coverage map says so) — this module never guesses.
export function buildBlastRadius(input = {}, collidingIncidents = []) {
  const children = Array.isArray(input?.children) ? input.children : [];
  const blockers = Array.isArray(input?.blockers) ? input.blockers : [];
  const incidents = Array.isArray(collidingIncidents) ? collidingIncidents : [];

  const rowsByComponent = new Map();
  const rowFor = (component) => {
    if (!rowsByComponent.has(component)) {
      rowsByComponent.set(component, { component, openChildren: [], blockers: [], sev1: [], sev2: [] });
    }
    return rowsByComponent.get(component);
  };

  const openChildren = children.filter((c) => !isDone(c?.status));
  for (const child of openChildren) {
    const key = String(child?.key || '').trim();
    if (!key) continue;
    for (const component of componentNames(child)) rowFor(component).openChildren.push(key);
  }

  const openBlockers = blockers.filter((b) => !isDone(b?.status));
  for (const blocker of openBlockers) {
    const key = String(blocker?.key || '').trim();
    if (!key) continue;
    for (const component of componentNames(blocker)) rowFor(component).blockers.push(key);
  }

  for (const incident of incidents) {
    const key = String(incident?.key || '').trim();
    if (!key) continue;
    // Only SEV-1/2 incidents ever reach this list (it IS the scorer's
    // colliding subset) — anything else is ignored, never displayed as
    // a SEV hit. An incident with an unrecognised severity is not
    // silently promoted to either column.
    const bucket = isSev1(incident) ? 'sev1' : isSev2(incident) ? 'sev2' : null;
    if (!bucket) continue;
    for (const component of componentNames(incident)) rowFor(component)[bucket].push(key);
  }

  const rows = [...rowsByComponent.values()].map((row) => ({
    component: row.component,
    openChildren: [...new Set(row.openChildren)],
    blockers: [...new Set(row.blockers)],
    sev1: [...new Set(row.sev1)],
    sev2: [...new Set(row.sev2)],
  }));
  rows.sort((a, b) => {
    if (a.component === NO_COMPONENT && b.component !== NO_COMPONENT) return 1;
    if (b.component === NO_COMPONENT && a.component !== NO_COMPONENT) return -1;
    return (
      b.sev1.length - a.sev1.length ||
      b.blockers.length - a.blockers.length ||
      b.openChildren.length - a.openChildren.length ||
      a.component.localeCompare(b.component)
    );
  });

  const distinct = (lists) => new Set(lists.flat()).size;
  return {
    rows,
    totals: {
      components: rows.length,
      openChildren: distinct(rows.map((r) => r.openChildren)),
      openBlockers: distinct(rows.map((r) => r.blockers)),
      sev1: distinct(rows.map((r) => r.sev1)),
      sev2: distinct(rows.map((r) => r.sev2)),
    },
    // True when the release had any work at all to group. False means
    // "nothing to show", not "everything is safe" — the panel renders
    // the honest empty state instead of an empty table.
    hasWork: children.length > 0 || blockers.length > 0 || incidents.length > 0,
  };
}

// One-line summary of a blast-radius map, for log lines.
export function summarizeBlastRadius(blastRadius) {
  if (!blastRadius || !Array.isArray(blastRadius.rows)) return '';
  return blastRadius.rows
    .map((r) => `${r.component}: ${r.openChildren.length} open, ${r.blockers.length} blocker(s), ${r.sev1.length} SEV-1, ${r.sev2.length} SEV-2`)
    .join('; ');
}
