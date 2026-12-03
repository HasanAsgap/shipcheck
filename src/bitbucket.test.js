import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBitbucketPrUrl, mapBitbucketPr } from './bitbucket.js';

// PR #20 live shape (verified 4 Dec 2026 via api.bitbucket.org,
// anonymous): state MERGED, no participants, no build statuses.
const PR20 = {
  id: 20,
  state: 'MERGED',
  title: 'Issue/vpp 243',
  links: { html: { href: 'https://bitbucket.org/atlassian/atlassian-event/pull-requests/20' } },
  participants: [],
  merge_commit: { hash: '30c4710cbc0b' },
};

// PR #1 live shape (verified 4 Dec 2026): state DECLINED, participants
// with approved=false and state=null (no decision).
const PR1 = {
  id: 1,
  state: 'DECLINED',
  title: 'Added an SPI for creating runnables',
  links: { html: { href: 'https://bitbucket.org/atlassian/atlassian-event/pull-requests/1' } },
  participants: [
    { user: { display_name: 'Krystian Brazulewicz' }, role: 'PARTICIPANT', approved: false, state: null, participated_on: '2013-10-31T15:28:06.634688+00:00' },
    { user: { display_name: 'Justin Koke' }, role: 'PARTICIPANT', approved: false, state: null, participated_on: '2013-10-31T16:00:00.000000+00:00' },
  ],
};

test('parseBitbucketPrUrl accepts PR URLs, rejects everything else', () => {
  assert.deepEqual(parseBitbucketPrUrl('https://bitbucket.org/atlassian/atlassian-event/pull-requests/20'), {
    workspace: 'atlassian',
    repo: 'atlassian-event',
    number: 20,
  });
  assert.deepEqual(parseBitbucketPrUrl('https://bitbucket.org/atlassian/atlassian-event/pull-requests/20/diff'), {
    workspace: 'atlassian',
    repo: 'atlassian-event',
    number: 20,
  });
  assert.equal(parseBitbucketPrUrl('https://bitbucket.org/atlassian/atlassian-event/issues/3'), null);
  assert.equal(parseBitbucketPrUrl('https://github.com/HasanAsgap/shipcheck/pull/1'), null);
  assert.equal(parseBitbucketPrUrl('https://bitbucket.org/atlassian/atlassian-event/pull-requests/abc'), null);
  assert.equal(parseBitbucketPrUrl(''), null);
  assert.equal(parseBitbucketPrUrl(null), null);
});

test('mapBitbucketPr: merged PR #20 maps to MERGED, never deducted', () => {
  const mapped = mapBitbucketPr('atlassian', 'atlassian-event', PR20, []);
  assert.equal(mapped.id, 'bitbucket:atlassian/atlassian-event#20');
  assert.equal(mapped.state, 'MERGED');
  assert.equal(mapped.approved, false);
  assert.equal(mapped.checksFailed, false);
  assert.equal(mapped.url, 'https://bitbucket.org/atlassian/atlassian-event/pull-requests/20');
  assert.equal(mapped.source, 'bitbucket-api');
});

test('mapBitbucketPr: open PR, latest deciding participant wins', () => {
  const open = { id: 219, state: 'OPEN', title: 'WIP', links: { html: { href: 'https://bitbucket.org/atlassian/atlassian-event/pull-requests/219' } } };
  const participants = [
    { user: { display_name: 'A' }, role: 'PARTICIPANT', approved: true, state: 'approved', participated_on: '2026-12-04T10:00:00.000000+00:00' },
    { user: { display_name: 'B' }, role: 'PARTICIPANT', approved: false, state: null, participated_on: '2026-12-04T11:00:00.000000+00:00' },
    { user: { display_name: 'C' }, role: 'PARTICIPANT', approved: false, state: 'changes_requested', participated_on: '2026-12-04T12:00:00.000000+00:00' },
  ];
  // Latest DECIDING participant requested changes — the state-null
  // participant in between must not change the verdict.
  assert.equal(mapBitbucketPr('atlassian', 'atlassian-event', { ...open, participants }, []).approved, false);
  assert.equal(mapBitbucketPr('atlassian', 'atlassian-event', { ...open, participants }, []).state, 'OPEN');
  const approved = [
    { user: { display_name: 'C' }, role: 'PARTICIPANT', approved: false, state: 'changes_requested', participated_on: '2026-12-04T10:00:00.000000+00:00' },
    { user: { display_name: 'A' }, role: 'PARTICIPANT', approved: true, state: 'approved', participated_on: '2026-12-04T12:00:00.000000+00:00' },
  ];
  assert.equal(mapBitbucketPr('atlassian', 'atlassian-event', { ...open, participants: approved }, []).approved, true);
  assert.equal(mapBitbucketPr('atlassian', 'atlassian-event', { ...open, participants: [] }, []).approved, false);
  // Participants with state null and approved false decide nothing.
  assert.equal(mapBitbucketPr('atlassian', 'atlassian-event', PR1, []).approved, false);
});

test('mapBitbucketPr: declined + superseded map to DECLINED, never open', () => {
  assert.equal(mapBitbucketPr('atlassian', 'atlassian-event', PR1, []).state, 'DECLINED');
  const superseded = { ...PR1, id: 5, state: 'SUPERSEDED' };
  assert.equal(mapBitbucketPr('atlassian', 'atlassian-event', superseded, []).state, 'DECLINED');
});

test('mapBitbucketPr: FAILED build status sets checksFailed; none means false', () => {
  const open = { id: 219, state: 'OPEN', title: 'WIP', links: { html: { href: 'https://bitbucket.org/atlassian/atlassian-event/pull-requests/219' } }, participants: [] };
  const statuses = [
    { state: 'SUCCESSFUL', key: 'build' },
    { state: 'FAILED', key: 'lint' },
  ];
  assert.equal(mapBitbucketPr('atlassian', 'atlassian-event', open, statuses).checksFailed, true);
  assert.equal(mapBitbucketPr('atlassian', 'atlassian-event', open, []).checksFailed, false);
  // In-progress builds are not failures yet.
  const pending = [{ state: 'INPROGRESS', key: 'build' }];
  assert.equal(mapBitbucketPr('atlassian', 'atlassian-event', open, pending).checksFailed, false);
  // STOPPED (superseded by a newer push) is not a failing build.
  const stopped = [{ state: 'STOPPED', key: 'build' }];
  assert.equal(mapBitbucketPr('atlassian', 'atlassian-event', open, stopped).checksFailed, false);
});
