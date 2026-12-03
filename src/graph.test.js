import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph, GRAPH_WIDTH, MAX_NODES_PER_KIND } from './graph.js';

const input = (over = {}) => ({
  issue: { key: 'SHIP-1', summary: 'Payment provider sandbox migration', status: { name: 'Backlog' } },
  children: [
    { key: 'SHIP-2', summary: 'Migrate sandbox credentials', status: { name: 'To Do' } },
    { key: 'SHIP-3', summary: 'Update webhook endpoints', status: { name: 'To Do' } },
    { key: 'SHIP-4', summary: 'Verify sandbox payouts', status: { name: 'Done' } },
  ],
  blockers: [
    { key: 'SHIP-5', summary: 'Payment provider sandbox down', status: { name: 'Backlog' }, priority: 'Highest' },
  ],
  ...over,
});

test('epic in the centre, blockers above, children below', () => {
  const g = buildGraph(input());
  const epic = g.nodes.find((n) => n.kind === 'epic');
  assert.equal(epic.key, 'SHIP-1');
  assert.equal(epic.x, Math.round(GRAPH_WIDTH / 2));
  assert.equal(epic.y, 120);
  const blocker = g.nodes.find((n) => n.kind === 'blocker');
  assert.equal(blocker.key, 'SHIP-5');
  assert.ok(blocker.y < epic.y);
  const children = g.nodes.filter((n) => n.kind === 'child');
  assert.equal(children.length, 3);
  assert.ok(children.every((c) => c.y > epic.y));
  // Done child flagged done; open children not.
  assert.equal(children.find((c) => c.key === 'SHIP-4').done, true);
  assert.equal(children.find((c) => c.key === 'SHIP-2').done, false);
});

test('edges link blockers to the epic and the epic to children', () => {
  const g = buildGraph(input());
  assert.deepEqual(g.edges, [
    { from: 'SHIP-5', to: 'SHIP-1', kind: 'blocks' },
    { from: 'SHIP-1', to: 'SHIP-2', kind: 'child' },
    { from: 'SHIP-1', to: 'SHIP-3', kind: 'child' },
    { from: 'SHIP-1', to: 'SHIP-4', kind: 'child' },
  ]);
});

test('empty issue still yields the epic node alone', () => {
  const g = buildGraph({ issue: { key: 'SHIP-9', summary: 'Empty', status: { name: 'To Do' } }, children: [], blockers: [] });
  assert.equal(g.nodes.length, 1);
  assert.equal(g.edges.length, 0);
  assert.deepEqual(g.truncated, { blockers: 0, children: 0 });
});

test('rows cap at MAX_NODES_PER_KIND and report the remainder', () => {
  const many = Array.from({ length: 9 }, (_, i) => ({
    key: `SHIP-1${i}`, summary: `child ${i}`, status: { name: 'To Do' },
  }));
  const g = buildGraph(input({ children: many }));
  assert.equal(g.nodes.filter((n) => n.kind === 'child').length, MAX_NODES_PER_KIND);
  assert.equal(g.truncated.children, 3);
});
