// Unit tests for the approval-request module (src/approvalRequest.js) —
// run with `npm test` (node:test, no deps). The poster + store + clock
// are all injected, so no test ever touches the network or Forge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  approvalRequestKey,
  APPROVAL_REQUEST_PROPERTY_KEY,
  parseApprovalRequest,
  pickSuggestedReviewer,
  buildApprovalRequestComment,
  requestApproval,
  getApprovalRequest,
  readApprovalRequest,
  resolveApprovalRequest,
  resolveApprovalRequestNames,
  MAX_REQUEST_REASON_CHARS,
} from './approvalRequest.js';

const fakeStore = () => {
  const map = new Map();
  return {
    map,
    get: async (k) => (map.has(k) ? map.get(k) : undefined),
    set: async (k, v) => {
      map.set(k, v);
    },
  };
};
const NOW = 1764900000000;
const baseArgs = {
  issueKey: 'SHIP-1',
  reviewerAccountId: 'acct:reviewer-1',
  reviewerName: 'Rani Reviewer',
  requestedByAccountId: 'acct:caller-1',
  requestedByName: 'Hasan Asgap',
  reason: 'Release 2.4 ships Friday — needs a second pair of eyes.',
  score: 49,
  band: 'Not ready',
  criticalBlockers: ['SHIP-5'],
};

test('approvalRequestKey namespaces per issue', () => {
  assert.equal(approvalRequestKey('ship-1'), 'gate-approval-request:SHIP-1');
});

test('parseApprovalRequest normalizes the stored shape, null on garbage', () => {
  const parsed = parseApprovalRequest({ ...baseArgs, requestedAt: NOW, status: 'pending', commentId: '10001' });
  assert.equal(parsed.issueKey, 'SHIP-1');
  assert.equal(parsed.reviewerName, 'Rani Reviewer');
  assert.equal(parsed.status, 'pending');
  assert.equal(parsed.requestedAt, NOW);
  assert.deepEqual(parsed.criticalBlockers, ['SHIP-5']);
  assert.equal(parseApprovalRequest(null), null);
  assert.equal(parseApprovalRequest({ issueKey: 'SHIP-1' }), null);
  assert.equal(parseApprovalRequest({ reviewerAccountId: 'x' }), null);
  // Unknown status falls back to pending (a future kind must not break old readers).
  assert.equal(parseApprovalRequest({ ...baseArgs, status: 'weird' }).status, 'pending');
});

test('pickSuggestedReviewer skips the assignee and the caller', () => {
  const suggestions = [
    { accountId: 'acct:assignee', displayName: 'Assignee' },
    { accountId: 'acct:caller-1', displayName: 'Caller' },
    { accountId: 'acct:reviewer-1', displayName: 'Rani Reviewer' },
  ];
  const pick = pickSuggestedReviewer({ suggestions, excludeAccountIds: ['acct:assignee', 'acct:caller-1'] });
  assert.equal(pick.accountId, 'acct:reviewer-1');
  assert.equal(
    pickSuggestedReviewer({ suggestions, excludeAccountIds: ['acct:assignee', 'acct:caller-1', 'acct:reviewer-1'] }),
    null,
  );
  assert.equal(pickSuggestedReviewer({ suggestions: [], excludeAccountIds: [] }), null);
});

test('buildApprovalRequestComment mentions the reviewer and states score + blockers + the never-approves line', () => {
  const adf = buildApprovalRequestComment(baseArgs);
  assert.equal(adf.type, 'doc');
  assert.equal(adf.version, 1);
  const text = JSON.stringify(adf);
  assert.match(text, /SHIP-1/);
  assert.match(text, /Rani Reviewer/);
  assert.match(text, /Score 49 \(Not ready\)/);
  assert.match(text, /SHIP-5/);
  assert.match(text, /Release 2\.4 ships Friday/);
  assert.match(text, /never approves anything by itself/);
  // The @-mention node carries the reviewer account id so Jira notifies them.
  const mention = adf.content[0].content.find((n) => n.type === 'mention');
  assert.equal(mention.attrs.id, 'acct:reviewer-1');
  assert.equal(mention.attrs.text, '@Rani Reviewer');
});

test('buildApprovalRequestComment omits the reason paragraph when none is given', () => {
  const adf = buildApprovalRequestComment({ ...baseArgs, reason: '' });
  assert.equal(adf.content.length, 3);
  assert.doesNotMatch(JSON.stringify(adf), /Reason:/);
});

test('buildApprovalRequestComment (ronde 19, 4d): an unresolved reviewer name renders as "@the reviewer", never the raw account id', () => {
  const adf = buildApprovalRequestComment({
    ...baseArgs,
    reviewerName: '712020:8a552c05-aaa',
    reviewerAccountId: '712020:8a552c05-aaa',
  });
  const mention = adf.content[0].content.find((n) => n.type === 'mention');
  assert.equal(mention.attrs.id, '712020:8a552c05-aaa');
  assert.equal(mention.attrs.text, '@the reviewer');
  const visibleText = adf.content.flatMap((p) => (p.content || []).filter((n) => n.type === 'text').map((n) => n.text)).join(' ');
  assert.doesNotMatch(visibleText, /712020/);
});

test('requestApproval happy path posts one comment, stores the record, logs the gov event', async () => {
  const store = fakeStore();
  const posts = [];
  const events = [];
  const res = await requestApproval(baseArgs, {
    store,
    postFn: async (key, adf) => {
      posts.push({ key, adf });
      return { id: '10001' };
    },
    nowFn: () => NOW,
    govEventFn: async (scope, key, event) => {
      events.push({ scope, key, event });
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.status, 'requested');
  assert.equal(res.selfRequest, false);
  assert.equal(res.request.commentId, '10001');
  assert.equal(res.request.requestedAt, NOW);
  assert.equal(res.request.status, 'pending');
  assert.equal(posts.length, 1);
  assert.equal(posts[0].key, 'SHIP-1');
  const stored = await getApprovalRequest('SHIP-1', store);
  assert.equal(stored.reviewerName, 'Rani Reviewer');
  assert.equal(stored.commentId, '10001');
  assert.equal(events.length, 1);
  assert.equal(events[0].event.kind, 'approval-requested');
});

test('requestApproval is idempotent for the same reviewer — no second comment', async () => {
  const store = fakeStore();
  let posts = 0;
  const deps = {
    store,
    postFn: async () => {
      posts += 1;
      return { id: `c${posts}` };
    },
    nowFn: () => NOW,
  };
  const first = await requestApproval(baseArgs, deps);
  assert.equal(first.status, 'requested');
  const second = await requestApproval(baseArgs, deps);
  assert.equal(second.status, 'already-pending');
  assert.equal(second.request.commentId, 'c1');
  assert.equal(posts, 1);
});

// Fix ronde 20 (cacat juri #7), explicit path: the explicit --request
// still returns the stored pending request unchanged — the live SBOX-1
// shape (Test User 1, commentId 10075) — and posts no second comment.
test('requestApproval: explicit --request returns the live SBOX-1 already-pending record, no second comment', async () => {
  const store = fakeStore();
  let posts = 0;
  const sbox1 = {
    issueKey: 'SBOX-1',
    reviewerAccountId: '712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273',
    reviewerName: 'Test User 1',
    requestedByAccountId: '712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273',
    requestedByName: 'the agent',
    score: 74,
    band: 'At risk',
    criticalBlockers: [],
    requestedAt: 1796573242579,
    status: 'pending',
    commentId: '10075',
  };
  await store.set(approvalRequestKey('SBOX-1'), sbox1);
  const res = await requestApproval(
    { issueKey: 'SBOX-1', reviewerAccountId: '712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273', reviewerName: 'Test User 1', requestedByAccountId: '712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273', requestedByName: 'the agent', score: 74, band: 'At risk', criticalBlockers: [] },
    { store, postFn: async () => { posts += 1; return { id: 'must-not-post' }; }, nowFn: () => NOW },
  );
  assert.equal(res.ok, true);
  assert.equal(res.status, 'already-pending');
  assert.equal(res.request.commentId, '10075');
  assert.equal(res.request.reviewerName, 'Test User 1');
  assert.equal(res.request.requestedAt, 1796573242579);
  assert.equal(posts, 0);
});

test('requestApproval for a different reviewer supersedes the pending one and posts again', async () => {
  const store = fakeStore();
  let posts = 0;
  const deps = {
    store,
    postFn: async () => {
      posts += 1;
      return { id: `c${posts}` };
    },
    nowFn: () => NOW,
    govEventFn: async () => {},
  };
  await requestApproval(baseArgs, deps);
  const res = await requestApproval(
    { ...baseArgs, reviewerAccountId: 'acct:reviewer-2', reviewerName: 'Budi Second' },
    deps,
  );
  assert.equal(res.status, 'requested');
  assert.equal(res.request.reviewerName, 'Budi Second');
  assert.equal(posts, 2);
  const stored = await getApprovalRequest('SHIP-1', store);
  assert.equal(stored.reviewerAccountId, 'acct:reviewer-2');
});

test('requestApproval flags a self-request (single-user site) but still records it', async () => {
  const store = fakeStore();
  const res = await requestApproval(
    { ...baseArgs, reviewerAccountId: 'acct:caller-1', reviewerName: 'Hasan Asgap' },
    { store, postFn: async () => ({ id: '10002' }), nowFn: () => NOW, govEventFn: async () => {} },
  );
  assert.equal(res.ok, true);
  assert.equal(res.selfRequest, true);
  // The request never creates an approval: getApproval lives elsewhere
  // and nothing here writes the approval key.
  assert.equal(store.map.has('gate-approval:SHIP-1'), false);
});

test('requestApproval rejects bad input and never posts', async () => {
  const store = fakeStore();
  let posts = 0;
  const deps = { store, postFn: async () => { posts += 1; return { id: 'x' }; }, nowFn: () => NOW };
  assert.equal((await requestApproval({ ...baseArgs, issueKey: '' }, deps)).ok, false);
  assert.equal((await requestApproval({ ...baseArgs, reviewerAccountId: '' }, deps)).ok, false);
  assert.equal(posts, 0);
});

test('requestApproval returns an error (no throw) when the post fails or the store is broken', async () => {
  const store = fakeStore();
  const failPost = await requestApproval(baseArgs, {
    store,
    postFn: async () => {
      throw new Error('comment POST 403');
    },
    nowFn: () => NOW,
  });
  assert.equal(failPost.ok, false);
  assert.match(failPost.errors.join(' '), /403/);
  assert.equal(await getApprovalRequest('SHIP-1', store), null);
  const brokenStore = {
    get: async () => {
      throw new Error('kvs down');
    },
    set: async () => {},
  };
  const failRead = await requestApproval(baseArgs, {
    store: brokenStore,
    postFn: async () => ({ id: 'x' }),
    nowFn: () => NOW,
  });
  assert.equal(failRead.ok, false);
  assert.match(failRead.errors.join(' '), /not posting a duplicate/);
});

test('requestApproval trims a long reason to 280 chars', async () => {
  const store = fakeStore();
  const res = await requestApproval(
    { ...baseArgs, reason: 'x'.repeat(500) },
    { store, postFn: async () => ({ id: '10003' }), nowFn: () => NOW, govEventFn: async () => {} },
  );
  assert.equal(res.request.reason.length, MAX_REQUEST_REASON_CHARS);
});

test('resolveApprovalRequest only transitions a pending request', async () => {
  const store = fakeStore();
  await requestApproval(baseArgs, {
    store,
    postFn: async () => ({ id: '10001' }),
    nowFn: () => NOW,
    govEventFn: async () => {},
  });
  assert.equal(await resolveApprovalRequest('SHIP-1', 'approved', store), true);
  assert.equal((await getApprovalRequest('SHIP-1', store)).status, 'approved');
  // A second resolve is a no-op (no longer pending).
  assert.equal(await resolveApprovalRequest('SHIP-1', 'approved', store), false);
  // Unknown issue / bad status are no-ops, never throws.
  assert.equal(await resolveApprovalRequest('SHIP-99', 'approved', store), false);
  assert.equal(await resolveApprovalRequest('SHIP-1', 'bogus', store), false);
});

test('getApprovalRequest never throws on a broken store', async () => {
  const broken = {
    get: async () => {
      throw new Error('kvs down');
    },
  };
  assert.equal(await getApprovalRequest('SHIP-1', broken), null);
});

// --- Fix round 27: the Jira issue-property mirror --------------------
// The MCP tool and the Jira panel read different KVS partitions, so the
// record must also live on the issue itself (`shipcheck-approval-
// request`), or the panel never sees an MCP request (live 5 Dec 2026).

test('APPROVAL_REQUEST_PROPERTY_KEY is the issue-property key', () => {
  assert.equal(APPROVAL_REQUEST_PROPERTY_KEY, 'shipcheck-approval-request');
});

test('requestApproval mirrors the record to the issue property and reports it', async () => {
  const store = fakeStore();
  const mirrors = [];
  const res = await requestApproval(baseArgs, {
    store,
    postFn: async () => ({ id: '10001' }),
    nowFn: () => NOW,
    govEventFn: async () => {},
    putIssueProperty: async (issueKey, value) => {
      mirrors.push({ issueKey, value });
      return { ok: true, via: 'app' };
    },
  });
  assert.equal(res.ok, true);
  assert.deepEqual(res.mirror, { ok: true, via: 'app' });
  assert.equal(mirrors.length, 1);
  assert.equal(mirrors[0].issueKey, 'SHIP-1');
  assert.equal(mirrors[0].value.reviewerName, 'Rani Reviewer');
  assert.equal(mirrors[0].value.status, 'pending');
  assert.equal(mirrors[0].value.commentId, '10001');
});

test('requestApproval still succeeds when the mirror fails — the failure is reported, the request stands', async () => {
  const store = fakeStore();
  const res = await requestApproval(baseArgs, {
    store,
    postFn: async () => ({ id: '10001' }),
    nowFn: () => NOW,
    govEventFn: async () => {},
    putIssueProperty: async () => ({ ok: false, error: 'Issue property write failed (401 as app).' }),
  });
  assert.equal(res.ok, true);
  assert.equal(res.status, 'requested');
  assert.equal(res.mirror.ok, false);
  assert.match(res.mirror.error, /401 as app/);
  assert.equal((await getApprovalRequest('SHIP-1', store)).status, 'pending');
});

test('requestApproval without putIssueProperty reports mirror null', async () => {
  const store = fakeStore();
  const res = await requestApproval(baseArgs, {
    store,
    postFn: async () => ({ id: '10001' }),
    nowFn: () => NOW,
    govEventFn: async () => {},
  });
  assert.equal(res.ok, true);
  assert.equal(res.mirror, null);
});

test('requestApproval never breaks when the mirror throws', async () => {
  const store = fakeStore();
  const res = await requestApproval(baseArgs, {
    store,
    postFn: async () => ({ id: '10001' }),
    nowFn: () => NOW,
    govEventFn: async () => {},
    putIssueProperty: async () => {
      throw new Error('property down');
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.mirror.ok, false);
  assert.match(res.mirror.error, /property down/);
});

test('readApprovalRequest falls back to the issue property when KVS is empty', async () => {
  const store = fakeStore();
  const propertyRecord = { ...baseArgs, requestedAt: NOW, status: 'pending', commentId: '10001' };
  const { request, source } = await readApprovalRequest('SHIP-1', store, {
    fetchProperty: async (issueKey) => {
      assert.equal(issueKey, 'SHIP-1');
      return propertyRecord;
    },
  });
  assert.equal(source, 'property');
  assert.equal(request.reviewerName, 'Rani Reviewer');
  assert.equal(request.commentId, '10001');
  // getApprovalRequest returns the record itself through the same path.
  assert.equal((await getApprovalRequest('SHIP-1', store, { fetchProperty: async () => propertyRecord })).reviewerName, 'Rani Reviewer');
});

test('readApprovalRequest prefers KVS over the property', async () => {
  const store = fakeStore();
  await store.set(approvalRequestKey('SHIP-1'), { ...baseArgs, requestedAt: NOW, status: 'pending', reviewerName: 'KVS Reviewer' });
  let propertyReads = 0;
  const { request, source } = await readApprovalRequest('SHIP-1', store, {
    fetchProperty: async () => {
      propertyReads += 1;
      return { ...baseArgs, requestedAt: NOW, status: 'pending', reviewerName: 'Property Reviewer' };
    },
  });
  assert.equal(source, 'kvs');
  assert.equal(request.reviewerName, 'KVS Reviewer');
  assert.equal(propertyReads, 0);
});

test('readApprovalRequest returns null when both are empty; a broken KVS falls through to the property', async () => {
  const empty = fakeStore();
  assert.deepEqual(await readApprovalRequest('SHIP-1', empty, { fetchProperty: async () => null }), { request: null, source: null });
  const broken = {
    get: async () => {
      throw new Error('kvs down');
    },
  };
  const propertyRecord = { ...baseArgs, requestedAt: NOW, status: 'pending', commentId: '10001' };
  const { request, source } = await readApprovalRequest('SHIP-1', broken, {
    fetchProperty: async () => propertyRecord,
  });
  assert.equal(source, 'property');
  assert.equal(request.reviewerName, 'Rani Reviewer');
});

test('resolveApprovalRequest reads property-aware and mirrors the resolved record', async () => {
  const store = fakeStore();
  const propertyRecord = { ...baseArgs, requestedAt: NOW, status: 'pending', commentId: '10001' };
  const mirrors = [];
  const opts = {
    fetchProperty: async () => propertyRecord,
    putIssueProperty: async (issueKey, value) => {
      mirrors.push({ issueKey, value });
      return { ok: true, via: 'app' };
    },
  };
  // The KVS is empty (panel partition) — the record comes from the
  // property, and the resolve must still transition it.
  assert.equal(await resolveApprovalRequest('SHIP-1', 'approved', store, opts), true);
  assert.equal(mirrors.length, 1);
  assert.equal(mirrors[0].value.status, 'approved');
  assert.equal(mirrors[0].value.reviewerName, 'Rani Reviewer');
  // A second resolve is a no-op (no longer pending).
  assert.equal(await resolveApprovalRequest('SHIP-1', 'approved', store, opts), false);
  assert.equal(mirrors.length, 1);
});

// Display-name fallbacks (fix ronde 17): a stored record must never show
// a raw accountId UUID in the panel.
test('parseApprovalRequest: a missing name falls back to a human label, never the raw account id', () => {
  const parsed = parseApprovalRequest({ issueKey: 'SHIP-1', reviewerAccountId: '712020:abc-def', requestedByAccountId: '712020:xyz' });
  assert.equal(parsed.reviewerName, 'the reviewer');
  assert.equal(parsed.requestedByName, 'the agent');
  assert.notEqual(parsed.reviewerName, '712020:abc-def');
  assert.notEqual(parsed.requestedByName, '712020:xyz');
});

test('resolveApprovalRequestNames: resolves a UUID name via the fetcher; keeps the stored value on lookup failure', async () => {
  const stored = parseApprovalRequest({ issueKey: 'SHIP-1', reviewerAccountId: '712020:abc-def', reviewerName: '712020:abc-def', requestedByAccountId: '712020:xyz', requestedByName: '712020:xyz' });
  const resolved = await resolveApprovalRequestNames(stored, async (id) => (id === '712020:abc-def' ? 'Rani Reviewer' : null));
  assert.equal(resolved.reviewerName, 'Rani Reviewer');
  assert.equal(resolved.requestedByName, '712020:xyz', 'a failed lookup keeps the stored value');
  assert.equal(stored.reviewerName, '712020:abc-def', 'the input record is not mutated');

  const failing = await resolveApprovalRequestNames(stored, async () => { throw new Error('down'); });
  assert.equal(failing.reviewerName, '712020:abc-def');
  assert.equal(await resolveApprovalRequestNames(null, async () => 'x'), null);

  const named = parseApprovalRequest({ ...baseArgs });
  const untouched = await resolveApprovalRequestNames(named, async () => { throw new Error('must not be called'); });
  assert.equal(untouched.reviewerName, 'Rani Reviewer');
});
