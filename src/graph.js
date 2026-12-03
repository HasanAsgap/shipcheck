// Dependency graph for the ShipCheck panel — pure function, no Forge imports.
//
// Builds nodes + edges from the same engine input that produces the score:
// the epic, its children, and its blockers. Layout is deterministic
// (rows by kind, spread across a fixed 800-wide canvas, no force layout)
// so the SVG is stable across renders. The panel renders this as an SVG
// (see DependencyGraph in static/shipcheck/src/App.jsx); node clicks use
// the same router.navigate deep links as the finding rows.
//
// Node kinds: 'epic' (centre), 'blocker' (above, red edge — holds the
// release back), 'child' (below). A node is capped at MAX_NODES_PER_KIND
// per row; the remainder is reported in `truncated` so the graph never
// claims to show work it does not.
import { isDone } from './scoring.js';

export const GRAPH_WIDTH = 800;
export const MAX_NODES_PER_KIND = 6;

function labelFor(item) {
  const summary = String(item?.summary || '').trim();
  return summary.length > 42 ? `${summary.slice(0, 39)}…` : summary;
}

function rowNodes(items, kind, y, doneOf) {
  const shown = items.slice(0, MAX_NODES_PER_KIND);
  const n = shown.length;
  return shown.map((item, i) => ({
    key: item.key,
    label: labelFor(item),
    kind,
    status: item.status?.name || '',
    done: doneOf(item),
    // Spread evenly; a single node sits in the centre.
    x: Math.round(GRAPH_WIDTH * ((i + 1) / (n + 1))),
    y,
  }));
}

export function buildGraph(input) {
  const issue = input?.issue || {};
  const children = Array.isArray(input?.children) ? input.children : [];
  const blockers = Array.isArray(input?.blockers) ? input.blockers : [];
  const openBlockers = blockers.filter((b) => !isDone(b.status));

  const nodes = [];
  const edges = [];
  const truncated = {
    blockers: Math.max(0, openBlockers.length - MAX_NODES_PER_KIND),
    children: Math.max(0, children.length - MAX_NODES_PER_KIND),
  };

  // Blockers above the epic (they hold it back); children below.
  const blockerNodes = rowNodes(openBlockers, 'blocker', 34, () => false);
  const childNodes = rowNodes(children, 'child', 206, (c) => isDone(c.status));
  const epicNode = {
    key: issue.key || 'EPIC',
    label: labelFor(issue),
    kind: 'epic',
    status: issue.status?.name || '',
    done: isDone(issue.status),
    x: Math.round(GRAPH_WIDTH / 2),
    y: 120,
  };
  nodes.push(...blockerNodes, epicNode, ...childNodes);
  for (const b of blockerNodes) edges.push({ from: b.key, to: epicNode.key, kind: 'blocks' });
  for (const c of childNodes) edges.push({ from: epicNode.key, to: c.key, kind: 'child' });

  return { nodes, edges, truncated, height: 250 };
}
