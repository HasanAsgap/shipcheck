// Blast-radius tests (sweep ronde 13 — ShipGate parity).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBlastRadius, summarizeBlastRadius, NO_COMPONENT } from './blastradius.js';

const child = (key, components, status = 'In Progress') => ({
  key,
  summary: key,
  status: { name: status },
  components,
});
const doneChild = (key, components) => child(key, components, 'Done');
const blocker = (key, components, status = 'Open') => ({
  key,
  summary: key,
  status: { name: status },
  components,
});
const incident = (key, severity, components) => ({ key, severity, components });

test('groups open children, blockers and colliding SEV incidents by component', () => {
  const r = buildBlastRadius(
    {
      children: [child('SHIP-2', ['payments-api']), child('SHIP-3', ['payments-api', 'auth-gateway'])],
      blockers: [blocker('SHIP-9', ['payments-api'])],
    },
    [incident('INC-1', 'SEV-1', ['payments-api']), incident('INC-2', 'SEV-2', ['auth-gateway'])],
  );
  assert.equal(r.rows.length, 2);
  // payments-api first: 1 SEV-1 beats 0.
  assert.equal(r.rows[0].component, 'payments-api');
  assert.deepEqual(r.rows[0].openChildren, ['SHIP-2', 'SHIP-3']);
  assert.deepEqual(r.rows[0].blockers, ['SHIP-9']);
  assert.deepEqual(r.rows[0].sev1, ['INC-1']);
  assert.deepEqual(r.rows[0].sev2, []);
  assert.equal(r.rows[1].component, 'auth-gateway');
  assert.deepEqual(r.rows[1].openChildren, ['SHIP-3']);
  assert.deepEqual(r.rows[1].sev2, ['INC-2']);
  assert.deepEqual(r.totals, { components: 2, openChildren: 2, openBlockers: 1, sev1: 1, sev2: 1 });
  assert.equal(r.hasWork, true);
});

test('done children and done blockers never appear in the open columns', () => {
  const r = buildBlastRadius(
    { children: [doneChild('SHIP-2', ['payments-api']), child('SHIP-3', ['payments-api'])], blockers: [blocker('SHIP-9', ['payments-api'], 'Done')] },
    [],
  );
  assert.equal(r.rows.length, 1);
  assert.deepEqual(r.rows[0].openChildren, ['SHIP-3']);
  assert.deepEqual(r.rows[0].blockers, []);
  assert.equal(r.totals.openChildren, 1);
  assert.equal(r.totals.openBlockers, 0);
});

test('work without components lands in the "No component" row, sorted last', () => {
  const r = buildBlastRadius(
    { children: [child('SHIP-2', []), child('SHIP-3', ['auth-gateway'])], blockers: [] },
    [incident('INC-1', 'SEV-1', [])],
  );
  assert.equal(r.rows.length, 2);
  assert.equal(r.rows[0].component, 'auth-gateway');
  assert.equal(r.rows[1].component, NO_COMPONENT);
  assert.deepEqual(r.rows[1].openChildren, ['SHIP-2']);
  assert.deepEqual(r.rows[1].sev1, ['INC-1']);
});

test('an incident with an unrecognised severity is never shown as a SEV hit', () => {
  const r = buildBlastRadius({ children: [child('SHIP-2', ['payments-api'])], blockers: [] }, [
    incident('INC-1', 'SEV-3', ['payments-api']),
    incident('INC-2', null, ['payments-api']),
  ]);
  assert.deepEqual(r.rows[0].sev1, []);
  assert.deepEqual(r.rows[0].sev2, []);
  assert.equal(r.totals.sev1, 0);
  assert.equal(r.totals.sev2, 0);
});

test('empty and malformed input degrades to an empty map, never a crash', () => {
  for (const bad of [undefined, null, {}, { children: null, blockers: 'nope' }]) {
    const r = buildBlastRadius(bad, null);
    assert.deepEqual(r.rows, []);
    assert.deepEqual(r.totals, { components: 0, openChildren: 0, openBlockers: 0, sev1: 0, sev2: 0 });
    assert.equal(r.hasWork, false);
  }
  assert.equal(summarizeBlastRadius(null), '');
  assert.equal(summarizeBlastRadius(buildBlastRadius({ children: [child('SHIP-2', ['a'])] }, [])), 'a: 1 open, 0 blocker(s), 0 SEV-1, 0 SEV-2');
});

test('two blockers on two different components build two rows, no "No component" row', () => {
  const r = buildBlastRadius(
    { children: [], blockers: [blocker('SHIP-5', ['Payments']), blocker('SHIP-9', ['Webhooks'])] },
    [],
  );
  assert.equal(r.rows.length, 2);
  assert.deepEqual(r.rows.map((row) => row.component), ['Payments', 'Webhooks']);
  assert.deepEqual(r.rows[0].blockers, ['SHIP-5']);
  assert.deepEqual(r.rows[1].blockers, ['SHIP-9']);
  assert.equal(r.rows.some((row) => row.component === NO_COMPONENT), false);
  assert.deepEqual(r.totals, { components: 2, openChildren: 0, openBlockers: 2, sev1: 0, sev2: 0 });
});
