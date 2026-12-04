// Minute sweeper for pending audit comments (fix round 18).
//
// WHY: a refused (block) transition fires NO Jira issue event, so
// before round 18 its audit comment only landed on the next touch of
// the issue — proven live 4 Dec 2026: the block decision at 13:25:11
// UTC posted its comment at 13:38:20 UTC (13m08s later), right after
// an unrelated unlink event; panel loads at 13:28 and 13:33 never
// flushed it, because nothing flushed on READ. Round 18 added a
// flush on every readiness read (src/jira.js) for the interactive
// case; this sweeper is the backstop for when NOBODY reads the issue:
// it runs every minute (scheduled trigger, manifest.yml) and flushes
// every registered pending audit, so a block comment lands within
// ~1 min of the decision even with no further user action.
//
// HOW IT FINDS THEM: KVS has no key listing, so the validator
// registers each pending issue key in `audit-pending-registry`
// (src/audit.js) when it saves the record. The sweeper reads that
// list, flushes each key through flushPendingAudit (the SOLE poster —
// claim-by-delete + claim fencing + post-verification, so concurrent
// flushes from the trigger / panel reads can never double-post), and
// drops the registry entry once the record is consumed. A failed post
// keeps its entry: the record was re-saved for retry.
//
// COST: one KVS read per tick when the registry is empty (the common
// case — silent, no log line), so 1,440 tiny ticks a day. Each flush
// can take ~2-3 s (comment POST + 1.5 s verification grace), and a
// Forge invocation is budgeted at 25 s, so a tick flushes at most 5
// keys; leftovers get the next tick. The handler never throws.
import { kvs } from '@forge/kvs';
import { flushPendingAudit, readPendingRegistry, removeFromPendingRegistry } from './audit.js';

const log = (event, data) => console.log(JSON.stringify({ shipcheck: event, ...data }));

// Max issues flushed per tick (see header: ~2-3 s per flush, 25 s budget).
export const SWEEP_MAX_KEYS_PER_TICK = 5;

// Flush outcomes after which the pending record is gone — the registry
// entry can go too. 'failed' is NOT terminal: the record was re-saved
// for retry, so its entry stays.
const TERMINAL_OUTCOMES = new Set(['none', 'posted', 'skipped', 'stale', 'duplicate-removed']);

export async function handler(event, deps = {}) {
  const store = deps.store || kvs;
  const logFn = typeof deps.log === 'function' ? deps.log : log;
  const flush = typeof deps.flushPendingAudit === 'function' ? deps.flushPendingAudit : flushPendingAudit;
  const flushOpts = { store, log: logFn, ...(typeof deps.postFn === 'function' ? { postFn: deps.postFn } : {}) };
  let keys = [];
  try {
    keys = await readPendingRegistry(store);
  } catch {
    keys = [];
  }
  if (keys.length === 0) return { ok: true, checked: 0, posted: 0, failed: 0, remaining: 0 };
  const batch = keys.slice(0, SWEEP_MAX_KEYS_PER_TICK);
  let posted = 0;
  let failed = 0;
  for (const key of batch) {
    let outcome = { ok: false, outcome: 'failed' };
    try {
      outcome = await flush(key, flushOpts);
    } catch {
      outcome = { ok: false, outcome: 'failed' };
    }
    if (outcome.outcome === 'posted' || outcome.outcome === 'duplicate-removed') posted += 1;
    if (outcome.outcome === 'failed') failed += 1;
    if (TERMINAL_OUTCOMES.has(outcome.outcome)) {
      await removeFromPendingRegistry(key, store);
    }
  }
  let remaining = 0;
  try {
    remaining = (await readPendingRegistry(store)).length;
  } catch {
    remaining = Math.max(0, keys.length - batch.length);
  }
  logFn('ship-audit-sweep', { checked: batch.length, posted, failed, remaining });
  return { ok: true, checked: batch.length, posted, failed, remaining };
}
