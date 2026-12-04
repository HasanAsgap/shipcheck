// Five-minute sweeper for pending audit comments (fix round 18).
//
// WHY: a refused (block) transition fires NO Jira issue event, so
// before round 18 its audit comment only landed on the next touch of
// the issue — proven live 4 Dec 2026: the block decision at 13:25:11
// UTC posted its comment at 13:38:20 UTC (13m08s later), right after
// an unrelated unlink event; panel loads at 13:28 and 13:33 never
// flushed it, because nothing flushed on READ. Round 18 added a
// flush on every readiness read (src/jira.js) for the interactive
// case; this sweeper is the backstop for when NOBODY reads the issue:
// it runs every five minutes (scheduledTrigger, manifest.yml —
// `fiveMinute` is the SHORTEST interval the Forge platform offers;
// there is no one-minute interval, and a `trigger` entry with
// `schedule.cron` is invalid — deploy run 47352213492 failed lint on
// exactly that) and flushes every registered pending audit, so a block
// comment lands within ~5 min of the decision even with no further
// user action. The ≤60 s guarantee rests on the flush-on-read path.
//
// HOW IT FINDS THEM: KVS has no key listing, so the validator
// registers each pending issue key in `audit-pending-registry`
// (src/audit.js) when it saves the record. The sweeper reads that
// list, flushes each key through flushPendingAudit (the SOLE poster —
// claim-by-delete + claim fencing + post-verification, so concurrent
// flushes from the trigger / panel reads / a duplicated sweeper
// invocation can never double-post), and drops the registry entry
// once the record is consumed. A failed post keeps its entry: the
// record was re-saved for retry.
//
// COST: one KVS read per tick when the registry is empty (the common
// case — silent, no log line), so ~288 tiny ticks a day. Each flush
// can take ~2-3 s (comment POST + 1.5 s verification grace), and a
// scheduled trigger function defaults to a 55 s budget, so a tick
// flushes at most 5 keys; leftovers get the next tick. The handler
// never throws (the platform does not retry a throwing scheduled
// trigger — it just waits for the next tick). It returns
// `{ statusCode: 204 }`, the documented success response for a
// scheduled trigger function; the per-tick summary lives in the
// `ship-audit-sweep` log line, not the return value.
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
  // The platform ignores a scheduled trigger function's return value,
  // but the function reference requires the response shape — 204 is
  // the documented success. The per-tick summary is logged, not
  // returned (see `ship-audit-sweep` below).
  if (keys.length === 0) return { statusCode: 204 };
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
  return { statusCode: 204 };
}
