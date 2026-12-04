// Unit tests for the approval-request module (src/approvalRequest.js) —
// run with `npm test` (node:test, no deps). The poster + store + clock
// are all injected, so no test ever touches the network or Forge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  approvalRequestKey,
  parseApprovalRequest,
  pickSuggestedReviewer,
  buildApprovalRequestComment,
  requestApproval,
  getApprovalRequest,
  resolveApprovalRequest,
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
