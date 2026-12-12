// Unit tests for the exact JQL assignee-load count (fix round 18 —
// the single source of truth for the "assignee overloaded" signal)
// — run with `npm test` (node:test, no deps). The JQL call is stubbed
// via the injectable searchFn / countFn; the live path pages
// /rest/api/3/search/jql.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jqlCount, assigneeLoadFallback, JQL_COUNT_PAGE_SIZE, JQL_COUNT_MAX_PAGES, jiraPut, putReviewerProperty, putApprovalRequestProperty, fetchUserDisplayName, createIssue, listSubtaskIssueTypes, toBlocker, fetchBlockers, peopleStatusFor } from './jira.js';

const assignees = [
  { accountId: 'a1', displayName: 'Hasan' },
  { accountId: 'a2', displayName: 'Second' },
  { accountId: 'a3', displayName: 'Third' },
];

// --- jqlCount ---

const stubSearch = (pages) => async (jql, fields, maxResults, rc, nextPageToken) => {
  assert.equal(fields, 'id');
  assert.equal(maxResults, JQL_COUNT_PAGE_SIZE);
  const idx = nextPageToken === null ? 0 : Number(nextPageToken);
  const page = pages[idx];
  if (page === undefined) return { ok: false, error: 'no such page' };
  return page;
};
const page = (n, isLast, next) => ({
  ok: true,
  issues: Array.from({ length: n }, (_, i) => ({ id: `${i}` })),
  isLast,
  nextPageToken: next,
});

test('jqlCount: sums pages until isLast and stops there', async () => {
  const r = await jqlCount('assignee = a1 AND statusCategory != Done', {}, stubSearch([
    page(100, false, '1'),
    page(12, true, null),
  ]));
  assert.deepEqual(r, { ok: true, count: 112 });
});

test('jqlCount: a missing nextPageToken ends the walk even when isLast is false', async () => {
  const r = await jqlCount('assignee = a1 AND statusCategory != Done', {}, stubSearch([
    page(3, false, null),
  ]));
  assert.deepEqual(r, { ok: true, count: 3 });
});

test('jqlCount: a short page is NOT treated as the last page — the walk follows isLast only', async () => {
  // Regression guard for the old `total`-less heuristic: a page of
  // 3 items with a nextPageToken must be followed, not mistaken for
  // the end of the list.
  const r = await jqlCount('assignee = a1 AND statusCategory != Done', {}, stubSearch([
    page(3, false, '1'),
    page(0, true, null),
  ]));
  assert.deepEqual(r, { ok: true, count: 3 });
});

test('jqlCount: a failed page fails the count (never a silent 0)', async () => {
  const r = await jqlCount('assignee = a1 AND statusCategory != Done', {}, async () => ({ ok: false, error: 'JQL failed (400)' }));
  assert.deepEqual(r, { ok: false, error: 'JQL failed (400)' });
});

test('jqlCount: the page cap reports a lower bound, never an exact-looking count', async () => {
  const endless = async () => ({ ok: true, issues: [{ id: 'x' }], isLast: false, nextPageToken: '1' });
  const r = await jqlCount('assignee = a1 AND statusCategory != Done', {}, endless);
  assert.equal(r.ok, true);
  assert.equal(r.count, JQL_COUNT_MAX_PAGES);
  assert.equal(r.capped, true);
});

// --- assigneeLoadFallback (the only load path since round 18) ---

const stubCount = (counts) => async (jql) => {
  const id = jql.match(/assignee = (\S+)/)?.[1];
  const c = counts[id];
  if (c === undefined) return { ok: false, error: 'JQL failed (400)' };
  return { ok: true, count: c.count, ...(c.capped ? { capped: true } : {}) };
};

test('assigneeLoadFallback: the live 4 Dec 2026 case — 12 open items counts 12, not 0', async () => {
  // The old fallback read `r.total` from /search/jql, which returns no
  // total — Hasan always scored 0 open items on the JQL path (94),
  // while the graph path scored 12 (89). This is the exact flip.
  const notes = [];
  const load = await assigneeLoadFallback(assignees, notes, {}, stubCount({ a1: { count: 12 }, a2: { count: 0 }, a3: { count: 3 } }));
  assert.deepEqual(load, [
    { accountId: 'a1', displayName: 'Hasan', openCount: 12 },
    { accountId: 'a2', displayName: 'Second', openCount: 0 },
    { accountId: 'a3', displayName: 'Third', openCount: 3 },
  ]);
  assert.equal(notes.length, 0);
});

test('assigneeLoadFallback: a failed count leaves that account out with exactly one note', async () => {
  const notes = [];
  const load = await assigneeLoadFallback(assignees, notes, {}, stubCount({ a1: { count: 12 }, a3: { count: 3 } }));
  assert.deepEqual(load, [
    { accountId: 'a1', displayName: 'Hasan', openCount: 12 },
    { accountId: 'a3', displayName: 'Third', openCount: 3 },
  ]);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /Second/);
});

test('assigneeLoadFallback: a capped count is kept (lower bound) with a note', async () => {
  const notes = [];
  const load = await assigneeLoadFallback([{ accountId: 'a1', displayName: 'Hasan' }], notes, {}, stubCount({ a1: { count: 2000, capped: true } }));
  assert.deepEqual(load, [{ accountId: 'a1', displayName: 'Hasan', openCount: 2000 }]);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /page cap/i);
});

test('assigneeLoadFallback: assignees without an account id are skipped', async () => {
  const notes = [];
  const load = await assigneeLoadFallback([{ displayName: 'Nobody' }, ...assignees], notes, {}, stubCount({ a1: { count: 1 }, a2: { count: 2 }, a3: { count: 3 } }));
  assert.equal(load.length, 3);
  assert.equal(notes.length, 0);
});

// --- fetchLinkedPages: Confluence version read (fix round 19d) -----------

import { fetchLinkedPages, pageHasRollbackSection, parseConfluencePageLink, pickPublishSpace } from './jira.js';

const linkedIssue = {
  key: 'SBOX-33',
  fields: { issuelinks: [] },
};
const remoteLinks = (url) => ({
  ok: true,
  json: [{ object: { url, title: 'Runbook: checkout rollback (ShipCheck proof)' } }],
});
const PAGE_URL = 'https://aldyfitry67.atlassian.net/wiki/spaces/~x/pages/2129924/Runbook+checkout+rollback+ShipCheck+proof';

test('fetchLinkedPages: requests the v2 page WITHOUT expansions and records lastUpdated (fix round 19e)', async () => {
  const requested = [];
  const notes = [];
  const { pages, read } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => remoteLinks(PAGE_URL),
    confluenceGetFn: async (path) => {
      requested.push(path);
      // Fix round 12: a runbook-titled page gets a SECOND call for the
      // body (?body-format=storage) — the rollback-section read. The
      // metadata call stays byte-identical; the body call answers the
      // storage value.
      if (path.includes('body-format=storage')) {
        return { ok: true, status: 200, json: { body: { storage: { representation: 'storage', value: '<h2>Rollback</h2><p>Revert the deploy.</p>' } } } };
      }
      return { ok: true, status: 200, json: { version: { number: 1, createdAt: '2026-12-04T16:41:51.334Z' } } };
    },
  });
  // Fix round 19e: v1 (/rest/api/content) returns HTTP 410 Gone for
  // Forge/OAuth calls — the supported path is v2, no expansion.
  // Fix round 19f: v2 names the version timestamp `createdAt` (v1:
  // `when`) — the fixture uses createdAt; a `when` fallback is also
  // accepted (see the second test below).
  // Fix ronde 12: fetchLinkedPages returns { pages, read } — read.ok
  // says whether the remote-link list itself was readable (the
  // coverage map needs it). The runbook-titled page also gets the
  // second body call (?body-format=storage) for the rollback check.
  assert.deepEqual(requested, ['/wiki/api/v2/pages/2129924', '/wiki/api/v2/pages/2129924?body-format=storage']);
  assert.equal(requested[0].includes('expand='), false);
  assert.equal(requested[0].includes('/rest/api/content'), false);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].lastUpdated, '2026-12-04T16:41:51.334Z');
  assert.equal(pages[0].pageFetch, 'ok');
  assert.equal(pages[0].hasRollbackSection, true);
  assert.deepEqual(read, { ok: true, status: null });
  assert.equal(notes.length, 0);
});

test('fetchLinkedPages: a v2 response with version.when (v1 shape) is also accepted', async () => {
  const notes = [];
  const { pages } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => remoteLinks(PAGE_URL),
    confluenceGetFn: async (path) => {
      if (path.includes('body-format=storage')) {
        return { ok: true, status: 200, json: { body: { storage: { representation: 'storage', value: '<p>Deploy steps only.</p>' } } } };
      }
      return { ok: true, status: 200, json: { version: { when: '2026-12-04T16:41:51.334Z' } } };
    },
  });
  assert.equal(pages[0].lastUpdated, '2026-12-04T16:41:51.334Z');
  assert.equal(pages[0].pageFetch, 'ok');
  assert.equal(pages[0].hasRollbackSection, false);
  assert.equal(notes.length, 0);
});

test('fetchLinkedPages: a refused Confluence GET records http-<status>, never throws, link still counts', async () => {
  const notes = [];
  const { pages } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => remoteLinks(PAGE_URL),
    confluenceGetFn: async () => ({ ok: false, status: 403, json: null }),
  });
  assert.equal(pages.length, 1);
  assert.equal(pages[0].lastUpdated, null);
  assert.equal(pages[0].pageFetch, 'http-403');
});

test('fetchLinkedPages: an ok response without version records no-version', async () => {
  const notes = [];
  const { pages } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => remoteLinks(PAGE_URL),
    confluenceGetFn: async (path) => {
      // Fix round 12: the body read still runs (metadata was ok) but the
      // stub answers no body — rollback is unknown, visibly, not silent.
      if (path.includes('body-format=storage')) return { ok: true, status: 200, json: { id: '2129924' } };
      return { ok: true, status: 200, json: { id: '2129924' } };
    },
  });
  assert.equal(pages[0].lastUpdated, null);
  assert.equal(pages[0].pageFetch, 'no-version');
  assert.equal(pages[0].hasRollbackSection, null);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /rollback section unknown/i);
});

// --- fetchLinkedPages: runbook body read for the rollback section (fix round 12) ---

test('pageHasRollbackSection matches a heading, spaced and hyphenated forms, but not a bare mention in markup', () => {
  assert.equal(pageHasRollbackSection('<h2>Rollback</h2><p>Steps.</p>'), true);
  assert.equal(pageHasRollbackSection('<p>Roll back the deploy now.</p>'), true);
  assert.equal(pageHasRollbackSection('<p>See the roll-back plan below.</p>'), true);
  assert.equal(pageHasRollbackSection('<p>Deploy steps only.</p>'), false);
  assert.equal(pageHasRollbackSection('<a href="/rollback">link</a>'), false); // tags stripped first
  assert.equal(pageHasRollbackSection(''), false);
  assert.equal(pageHasRollbackSection(null), false);
  assert.equal(pageHasRollbackSection(undefined), false);
});

// --- parseConfluencePageLink + publish-space resolution (fix ronde 17) ----
// Live 10 Dec 2026 (SHIP-1): Publish failed 6x because every linked
// page read spaceId null — the remote-link URL carried no /pages/<id>,
// so the v2 GET never ran. The parser below reads every URL form Jira
// can store; the fetchLinkedPages tests prove the title lookup that
// rescues display URLs and tiny links with a real title.

test('parseConfluencePageLink: canonical, personal-space, viewpage, display, tiny, space-home and unknown forms', () => {
  assert.deepEqual(parseConfluencePageLink('https://aldyfitry67.atlassian.net/wiki/spaces/MFS/pages/3506177/ShipCheck+Release+notes+SHIP-1'), { pageId: '3506177', spaceKey: 'MFS', title: null, linkKind: 'canonical' });
  assert.deepEqual(parseConfluencePageLink('https://aldyfitry67.atlassian.net/wiki/spaces/~x/pages/2129924/Runbook+checkout+rollback+ShipCheck+proof'), { pageId: '2129924', spaceKey: '~x', title: null, linkKind: 'canonical' });
  assert.deepEqual(parseConfluencePageLink('https://aldyfitry67.atlassian.net/wiki/pages/viewpage.action?pageId=3506177'), { pageId: '3506177', spaceKey: null, title: null, linkKind: 'viewpage' });
  assert.deepEqual(parseConfluencePageLink('https://aldyfitry67.atlassian.net/wiki/display/MFS/ShipCheck+Release+notes+SHIP-1'), { pageId: null, spaceKey: 'MFS', title: 'ShipCheck Release notes SHIP-1', linkKind: 'display' });
  assert.deepEqual(parseConfluencePageLink('https://aldyfitry67.atlassian.net/wiki/display/MFS/ShipCheck%20Release%20notes'), { pageId: null, spaceKey: 'MFS', title: 'ShipCheck Release notes', linkKind: 'display' });
  assert.deepEqual(parseConfluencePageLink('https://aldyfitry67.atlassian.net/wiki/x/AbCdEf123'), { pageId: null, spaceKey: null, title: null, linkKind: 'tiny' });
  assert.deepEqual(parseConfluencePageLink('https://aldyfitry67.atlassian.net/wiki/spaces/MFS'), { pageId: null, spaceKey: 'MFS', title: null, linkKind: 'space' });
  assert.deepEqual(parseConfluencePageLink('https://example.com/something'), { pageId: null, spaceKey: null, title: null, linkKind: 'unknown' });
  assert.deepEqual(parseConfluencePageLink(''), { pageId: null, spaceKey: null, title: null, linkKind: 'unknown' });
  assert.deepEqual(parseConfluencePageLink(null), { pageId: null, spaceKey: null, title: null, linkKind: 'unknown' });
});

const displayUrl = (slug) => `https://aldyfitry67.atlassian.net/wiki/display/MFS/${slug}`;
const titleLookupHit = (path) => {
  if (path.startsWith('/wiki/api/v2/pages?title=')) {
    return { ok: true, status: 200, json: { results: [{ id: '3506177', title: 'ShipCheck Release notes SHIP-1', spaceId: '123456' }] } };
  }
  return { ok: true, status: 200, json: { id: '3506177', spaceId: '123456', version: { number: 1, createdAt: '2026-12-10T02:00:00.000Z' } } };
};

test('fetchLinkedPages: a display-URL link resolves by exact title lookup and yields spaceId (fix ronde 17)', async () => {
  const requested = [];
  const notes = [];
  const { pages } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => ({ ok: true, json: [{ object: { url: displayUrl('ShipCheck+Release+notes+SHIP-1'), title: 'ShipCheck Release notes SHIP-1' } }] }),
    confluenceGetFn: async (path) => {
      requested.push(path);
      return titleLookupHit(path);
    },
  });
  assert.deepEqual(requested, ['/wiki/api/v2/pages?title=ShipCheck%20Release%20notes%20SHIP-1&limit=10', '/wiki/api/v2/pages/3506177']);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].id, '3506177');
  assert.equal(pages[0].spaceId, '123456');
  assert.equal(pages[0].spaceKey, 'MFS');
  assert.equal(pages[0].linkKind, 'display');
  assert.equal(pages[0].pageFetch, 'ok');
  assert.equal(pages[0].lastUpdated, '2026-12-10T02:00:00.000Z');
  assert.equal(pages[0].spaceNote, null);
});

test('fetchLinkedPages: a display-URL link whose title lookup misses stays unresolvable with a fixable note (fix ronde 17)', async () => {
  const requested = [];
  const notes = [];
  const { pages } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => ({ ok: true, json: [{ object: { url: displayUrl('Missing+Page'), title: 'Missing Page' } }] }),
    confluenceGetFn: async (path) => {
      requested.push(path);
      return { ok: true, status: 200, json: { results: [] } };
    },
  });
  assert.deepEqual(requested, ['/wiki/api/v2/pages?title=Missing%20Page&limit=10']);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].spaceId, null);
  assert.equal(pages[0].linkKind, 'display');
  assert.equal(pages[0].pageFetch, 'title-lookup-miss');
  assert.match(pages[0].spaceNote, /re-link the page with its full URL/i);
});

test('fetchLinkedPages: a tiny link with a generic title makes no page call and says how to fix it (fix ronde 17)', async () => {
  const requested = [];
  const notes = [];
  const { pages } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => ({ ok: true, json: [{ object: { url: 'https://aldyfitry67.atlassian.net/wiki/x/AbCdEf123', title: 'Wiki Page' } }] }),
    confluenceGetFn: async (path) => {
      requested.push(path);
      return { ok: false, status: 500, json: null };
    },
  });
  assert.deepEqual(requested, []);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].spaceId, null);
  assert.equal(pages[0].linkKind, 'tiny');
  assert.equal(pages[0].pageFetch, 'skipped');
  assert.match(pages[0].spaceNote, /short link/i);
});

test('fetchLinkedPages: a tiny link with a real title resolves by title lookup (fix ronde 17)', async () => {
  const notes = [];
  const { pages } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => ({ ok: true, json: [{ object: { url: 'https://aldyfitry67.atlassian.net/wiki/x/AbCdEf123', title: 'ShipCheck Release notes SHIP-1' } }] }),
    confluenceGetFn: async (path) => titleLookupHit(path),
  });
  assert.equal(pages[0].spaceId, '123456');
  assert.equal(pages[0].linkKind, 'tiny');
  assert.equal(pages[0].pageFetch, 'ok');
});

test('fetchLinkedPages: a spaceId resolved by title survives a refused metadata GET (fix ronde 17)', async () => {
  const notes = [];
  const { pages } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => ({ ok: true, json: [{ object: { url: displayUrl('ShipCheck+Release+notes+SHIP-1'), title: 'ShipCheck Release notes SHIP-1' } }] }),
    confluenceGetFn: async (path) => {
      if (path.startsWith('/wiki/api/v2/pages?title=')) {
        return { ok: true, status: 200, json: { results: [{ id: '3506177', title: 'ShipCheck Release notes SHIP-1', spaceId: '123456' }] } };
      }
      return { ok: false, status: 403, json: null };
    },
  });
  assert.equal(pages[0].spaceId, '123456');
  assert.equal(pages[0].pageFetch, 'http-403');
  assert.equal(pages[0].lastUpdated, null);
});

test('pickPublishSpace: first page with a spaceId wins; none yields a per-page diagnosis (fix ronde 17)', () => {
  assert.deepEqual(pickPublishSpace([
    { title: 'Wiki Page', linkKind: 'tiny', pageFetch: 'skipped', spaceNote: 'short link — re-link it' },
    { id: '3506177', title: 'ShipCheck Release notes SHIP-1', spaceId: '123456', linkKind: 'display', pageFetch: 'ok' },
  ]), { spaceId: '123456', pageId: '3506177', diagnosis: null });
  const none = pickPublishSpace([
    { title: 'Wiki Page', linkKind: 'tiny', pageFetch: 'skipped', spaceNote: 'short link — re-link it' },
    { title: 'Missing Page', linkKind: 'display', pageFetch: 'title-lookup-miss', spaceNote: 'title lookup found no page' },
  ]);
  assert.equal(none.spaceId, null);
  assert.equal(none.diagnosis.length, 2);
  assert.match(none.diagnosis[0], /Wiki Page.*tiny.*short link/);
  assert.match(none.diagnosis[1], /Missing Page.*display.*title lookup/);
  assert.deepEqual(pickPublishSpace([]), { spaceId: null, pageId: null, diagnosis: [] });
  assert.deepEqual(pickPublishSpace(null), { spaceId: null, pageId: null, diagnosis: [] });
  // A page without spaceNote falls back to its pageFetch in the diagnosis.
  const fallback = pickPublishSpace([{ title: 'Decision', linkKind: 'canonical', pageFetch: 'http-403' }]);
  assert.match(fallback.diagnosis[0], /http-403/);
});

test('fetchLinkedPages: a non-runbook page gets NO body call and no rollback field', async () => {
  const requested = [];
  const notes = [];
  const { pages } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => ({ ok: true, json: [{ object: { url: PAGE_URL, title: 'Decision: ship it' } }] }),
    confluenceGetFn: async (path) => {
      requested.push(path);
      return { ok: true, status: 200, json: { version: { createdAt: '2026-12-04T16:41:51.334Z' } } };
    },
  });
  assert.deepEqual(requested, ['/wiki/api/v2/pages/2129924']);
  assert.equal(pages.length, 1);
  assert.equal('hasRollbackSection' in pages[0], false);
  assert.equal(notes.length, 0);
});

test('fetchLinkedPages: a refused body GET leaves rollback unknown with a visible note, never throws', async () => {
  const notes = [];
  const { pages } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => remoteLinks(PAGE_URL),
    confluenceGetFn: async (path) => {
      if (path.includes('body-format=storage')) return { ok: false, status: 403, json: null };
      return { ok: true, status: 200, json: { version: { createdAt: '2026-12-04T16:41:51.334Z' } } };
    },
  });
  assert.equal(pages.length, 1);
  assert.equal(pages[0].pageFetch, 'ok');
  assert.equal(pages[0].lastUpdated, '2026-12-04T16:41:51.334Z');
  assert.equal(pages[0].hasRollbackSection, null);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /rollback section unknown/i);
});

test('fetchLinkedPages: a refused metadata GET skips the body call entirely', async () => {
  const requested = [];
  const notes = [];
  const { pages } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => remoteLinks(PAGE_URL),
    confluenceGetFn: async (path) => {
      requested.push(path);
      return { ok: false, status: 403, json: null };
    },
  });
  assert.deepEqual(requested, ['/wiki/api/v2/pages/2129924']);
  assert.equal(pages[0].pageFetch, 'http-403');
  assert.equal('hasRollbackSection' in pages[0], false);
  assert.equal(notes.length, 0);
});

// --- fetchLinkedPages: read status for the coverage map (fix ronde 12) ---

test('fetchLinkedPages: a refused remote-link list reports read { ok:false, status } and no pages', async () => {
  const notes = [];
  const { pages, read } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => ({ ok: false, status: 403, json: null }),
    confluenceGetFn: async () => { throw new Error('must not be called'); },
  });
  assert.deepEqual(pages, []);
  assert.deepEqual(read, { ok: false, status: 403 });
});

test('fetchLinkedPages: a throwing remote-link read reports read { ok:false, status:null } with a note', async () => {
  const notes = [];
  const { pages, read } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => { throw new Error('boom'); },
  });
  assert.deepEqual(pages, []);
  assert.deepEqual(read, { ok: false, status: null });
  assert.equal(notes.length, 1);
  assert.match(notes[0], /could not be read/);
});

test('fetchLinkedPages: a readable list with no Confluence links reports read ok and zero pages', async () => {
  const notes = [];
  const { pages, read } = await fetchLinkedPages(linkedIssue, notes, {}, {
    jiraGetFn: async () => ({ ok: true, json: [{ object: { url: 'https://example.com/other-page', title: 'Other' } }] }),
  });
  assert.deepEqual(pages, []);
  assert.deepEqual(read, { ok: true, status: null });
  assert.equal(notes.length, 0);
});

// --- jiraPut: asUser-first with asApp fallback on throw (fix round 24) ---
// The Reviewer mirror PUT threw "Authentication Required" from asUser
// in the settings resolver (5 Dec 2026) while the asUser GETs in the
// SAME invocation worked — the user token cannot write from that
// context. The fallback only triggers on a THROW (no usable user
// token); an HTTP error from asUser is a real answer, never retried
// as the app (round-8 rule).

const okRes = (status = 200) => ({ ok: true, status });
const errRes = (status) => ({ ok: false, status });
const putPath = '/rest/api/3/project/SHIP/properties/shipcheck-reviewer';
const putBody = { enabled: true, updatedAt: 1 };

test('jiraPut: asUser success writes as the user, no fallback', async () => {
  const calls = [];
  const r = await jiraPut(putPath, putBody, {
    asUser: async () => { calls.push('user'); return okRes(200); },
    asApp: async () => { calls.push('app'); return okRes(200); },
  });
  assert.deepEqual(r, { ok: true, status: 200, identity: 'user' });
  assert.deepEqual(calls, ['user']);
});

test('jiraPut: asUser throwing "Authentication Required" falls back to asApp', async () => {
  const calls = [];
  const r = await jiraPut(putPath, putBody, {
    asUser: async () => { calls.push('user'); throw new Error('Authentication Required'); },
    asApp: async () => { calls.push('app'); return okRes(200); },
  });
  assert.deepEqual(r, { ok: true, status: 200, identity: 'app' });
  assert.deepEqual(calls, ['user', 'app']);
});

test('jiraPut: an HTTP error from asUser is a real answer — no fallback', async () => {
  const calls = [];
  const r = await jiraPut(putPath, putBody, {
    asUser: async () => { calls.push('user'); return errRes(403); },
    asApp: async () => { calls.push('app'); return okRes(200); },
  });
  assert.deepEqual(r, { ok: false, status: 403, identity: 'user' });
  assert.deepEqual(calls, ['user']);
});

test('jiraPut: both identities throwing reports the app error', async () => {
  const r = await jiraPut(putPath, putBody, {
    asUser: async () => { throw new Error('Authentication Required'); },
    asApp: async () => { throw new Error('app down'); },
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 0);
  assert.equal(r.identity, 'app');
  assert.match(r.error, /app down/);
});

test('putReviewerProperty: surfaces which identity wrote the mirror', async () => {
  const r = await putReviewerProperty('SHIP', putBody, {
    asUser: async () => { throw new Error('Authentication Required'); },
    asApp: async () => okRes(200),
  });
  assert.deepEqual(r, { ok: true, via: 'app' });
});

// --- jiraPut: asUser HTTP 401 also falls back (fix round 25) --------
// A 401 is "no usable user token", not a permission decision — the
// resolver already verified ADMINISTER_PROJECTS via an asUser GET that
// succeeded in the same invocation, so a 401 on the PUT cannot mean
// "this user may not do it". 403/404 stay final (round-8 rule).

test('jiraPut: asUser HTTP 401 falls back to asApp', async () => {
  const calls = [];
  const r = await jiraPut(putPath, putBody, {
    asUser: async () => { calls.push('user'); return errRes(401); },
    asApp: async () => { calls.push('app'); return okRes(200); },
  });
  assert.deepEqual(r, { ok: true, status: 200, identity: 'app' });
  assert.deepEqual(calls, ['user', 'app']);
});

test('jiraPut: asUser 401 then asApp 401 reports the app 401 with identity', async () => {
  const r = await jiraPut(putPath, putBody, {
    asUser: async () => errRes(401),
    asApp: async () => errRes(401),
  });
  assert.deepEqual(r, { ok: false, status: 401, identity: 'app' });
});

test('putReviewerProperty: failure names which identity failed (round 25)', async () => {
  const r = await putReviewerProperty('SHIP', putBody, {
    asUser: async () => { throw new Error('Authentication Required'); },
    asApp: async () => errRes(401),
  });
  assert.equal(r.ok, false);
  assert.equal(r.identity, 'app');
  assert.equal(r.status, 401);
  assert.match(r.error, /401 as app/);
});

test('putReviewerProperty: a bad project key never reaches the network', async () => {
  let called = false;
  const r = await putReviewerProperty('SHIP-1', putBody, {
    asUser: async () => { called = true; return okRes(200); },
    asApp: async () => { called = true; return okRes(200); },
  });
  assert.equal(r.ok, false);
  assert.equal(called, false);
});

// --- putApprovalRequestProperty (fix round 27) -----------------------
// The approval-request mirror on the Jira ISSUE property — the single
// source readable from every install. Same jiraPut contract as the
// Reviewer flag mirror (asUser-first, asApp fallback on throw/401).
// The GET side (fetchApprovalRequestProperty) rides on jiraGet, which
// has no injectable path — it is covered by the live verification.

const requestRecord = { issueKey: 'SHIP-1', reviewerAccountId: 'acct:reviewer-1', status: 'pending', requestedAt: 1764900000000 };

test('putApprovalRequestProperty: surfaces which identity wrote the mirror', async () => {
  const r = await putApprovalRequestProperty('SHIP-1', requestRecord, {
    asUser: async () => { throw new Error('Authentication Required'); },
    asApp: async () => okRes(200),
  });
  assert.deepEqual(r, { ok: true, via: 'app' });
});

test('putApprovalRequestProperty: failure names which identity failed (round 25)', async () => {
  const r = await putApprovalRequestProperty('SHIP-1', requestRecord, {
    asUser: async () => { throw new Error('Authentication Required'); },
    asApp: async () => errRes(401),
  });
  assert.equal(r.ok, false);
  assert.equal(r.identity, 'app');
  assert.equal(r.status, 401);
  assert.match(r.error, /401 as app/);
});

test('putApprovalRequestProperty: a bad issue key never reaches the network', async () => {
  let called = false;
  const never = {
    asUser: async () => { called = true; return okRes(200); },
    asApp: async () => { called = true; return okRes(200); },
  };
  assert.equal((await putApprovalRequestProperty('SHIP', requestRecord, never)).ok, false);
  assert.equal((await putApprovalRequestProperty('SHIP-1x', requestRecord, never)).ok, false);
  assert.equal((await putApprovalRequestProperty('', requestRecord, never)).ok, false);
  assert.equal(called, false);
});

// --- fetchUserDisplayName (fix ronde 11) ---------------------------------
// An explicit reviewerAccountId must resolve to a display name for
// requestedReviewer.name; a failed lookup returns null (the caller falls
// back to the accountId) and never throws.

test('fetchUserDisplayName: resolves the display name via the Jira user API', async () => {
  const name = await fetchUserDisplayName('712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273', {
    jiraGetFn: async (path) => {
      assert.equal(path, '/rest/api/3/user?accountId=712020%3A8a552c05-abc6-4c48-b74f-2f11fc1a7273');
      return { ok: true, json: { accountId: '712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273', displayName: 'Test User 1' } };
    },
  });
  assert.equal(name, 'Test User 1');
});

test('fetchUserDisplayName: a failed lookup returns null, never throws', async () => {
  const name = await fetchUserDisplayName('712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273', {
    jiraGetFn: async () => ({ ok: false, status: 404, json: null }),
  });
  assert.equal(name, null);
  assert.equal(await fetchUserDisplayName(''), null);
  assert.equal(await fetchUserDisplayName('712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273', {
    jiraGetFn: async () => { throw new Error('no user context'); },
  }), null);
});

// --- createIssue + listSubtaskIssueTypes (fix ronde 12) --------------
// The refinement sub-task create: POST /rest/api/3/issue via jiraPost
// (asUser-first, asApp fallback on throw/401 — same contract as
// jiraPut), and the sub-task type lookup via createmeta (deps.jiraGetFn
// seam, same pattern as fetchUserDisplayName). jiraPost parses the
// created issue's key from the response JSON, so the stubs carry a
// json() fn.

const createdRes = (key) => ({ ok: true, status: 201, json: async () => ({ id: '10100', key, self: `https://aldyfitry67.atlassian.net/rest/api/3/issue/10100` }) });
const subtaskFields = {
  project: { key: 'SBOX' },
  parent: { key: 'SBOX-11' },
  issuetype: { id: '10003' },
  summary: 'Refine SBOX-11: Child SBOX-11',
};

test('createIssue: posts the fields and returns the created key', async () => {
  const calls = [];
  const r = await createIssue(subtaskFields, {
    // jiraPost wraps the path with assumeTrustedRoute before calling
    // the request fn, so the stub receives a route object, not the
    // string — assert the body (the meaningful part), not the path.
    asUser: async (path, opts) => { calls.push(['user', JSON.parse(opts.body)]); return createdRes('SBOX-12'); },
    asApp: async () => { calls.push(['app']); return createdRes('SBOX-12'); },
  });
  assert.deepEqual(r, { ok: true, key: 'SBOX-12', id: '10100', identity: 'user' });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0][1], { fields: subtaskFields });
});

test('createIssue: asUser throwing falls back to asApp', async () => {
  const r = await createIssue(subtaskFields, {
    asUser: async () => { throw new Error('Authentication Required'); },
    asApp: async () => createdRes('SBOX-12'),
  });
  assert.equal(r.ok, true);
  assert.equal(r.identity, 'app');
});

test('createIssue: an HTTP error from asUser is a real answer — no fallback', async () => {
  let appCalled = false;
  const r = await createIssue(subtaskFields, {
    asUser: async () => errRes(400),
    asApp: async () => { appCalled = true; return createdRes('SBOX-12'); },
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 400);
  assert.equal(appCalled, false);
});

test('createIssue: a 201 without a key refuses to claim a sub-task exists', async () => {
  const r = await createIssue(subtaskFields, {
    asUser: async () => ({ ok: true, status: 201, json: async () => ({ id: '10100' }) }),
    asApp: async () => createdRes('SBOX-12'),
  });
  assert.equal(r.ok, false);
  assert.match(r.error, /no issue key/);
});

test('listSubtaskIssueTypes: filters createmeta to sub-task types only', async () => {
  const r = await listSubtaskIssueTypes('SBOX', {
    jiraGetFn: async (path) => {
      assert.equal(path, '/rest/api/3/issue/createmeta/SBOX/issuetypes');
      return { ok: true, json: { issueTypes: [
        { id: '10001', name: 'Story', subtask: false },
        { id: '10003', name: 'Sub-task', subtask: true },
        { id: '10004', name: 'Bug', subtask: false },
      ], total: 3 } };
    },
  });
  assert.deepEqual(r, { ok: true, subtaskTypes: [{ id: '10003', name: 'Sub-task' }] });
});

test('listSubtaskIssueTypes: no sub-task type is an empty list, not an error', async () => {
  const r = await listSubtaskIssueTypes('SBOX', {
    jiraGetFn: async () => ({ ok: true, json: { issueTypes: [{ id: '10001', name: 'Story', subtask: false }], total: 1 } }),
  });
  assert.deepEqual(r, { ok: true, subtaskTypes: [] });
});

test('listSubtaskIssueTypes: a failed createmeta read is an error', async () => {
  const r = await listSubtaskIssueTypes('SBOX', {
    jiraGetFn: async () => ({ ok: false, status: 403, json: null }),
  });
  assert.equal(r.ok, false);
  assert.match(r.error, /403/);
});

// --- Blocker components for the blast radius (fix ronde 20, cacat juri #2) ---

// The issuelink payload only carries summary/status/issuetype/priority
// for the linked issue — never components (Atlassian) — so SHIP-5 with
// component Payments in Jira used to map to [] and land in the
// "No component" blast-radius row. fetchBlockers now fetches the blocker
// issue itself (ISSUE_FIELDS already includes components).
const blockerLink = (key, fields = {}) => ({
  type: { inward: 'is blocked by', outward: 'blocks', name: 'Blocks' },
  inwardIssue: { key, fields: { summary: `${key} summary`, status: { name: 'To Do' }, priority: { name: 'Highest' }, ...fields } },
});

test('toBlocker: components carried by the link payload itself are mapped as-is', () => {
  const b = toBlocker(blockerLink('SHIP-5', { components: [{ name: 'Payments' }] }), null);
  assert.equal(b.key, 'SHIP-5');
  assert.deepEqual(b.components, ['Payments']);
});

test('toBlocker: fetched components land on the blocker when the payload carries none (live SHIP-5 / Payments)', () => {
  const b = toBlocker(blockerLink('SHIP-5'), null, ['Payments']);
  assert.deepEqual(b.components, ['Payments']);
});

test('toBlocker: a blocker with no components anywhere maps to [] (stays "No component")', () => {
  const b = toBlocker(blockerLink('SHIP-5'), null);
  assert.deepEqual(b.components, []);
  assert.equal(b.summary, 'SHIP-5 summary');
  assert.equal(b.priority, 'Highest');
});

test('fetchBlockers: fetches each blocker without payload components once, never fetches one that already carries them', async () => {
  const fetchedKeys = [];
  const fetchIssueFn = async (key) => {
    fetchedKeys.push(key);
    return { ok: true, issue: { key, fields: { components: [{ name: 'Payments' }] } } };
  };
  const issue = { fields: { issuelinks: [
    blockerLink('SHIP-5'),
    blockerLink('SHIP-9', { components: [{ name: 'Webhooks' }] }),
    blockerLink('SHIP-5'),
  ] } };
  const notes = [];
  const out = await fetchBlockers(issue, notes, null, {}, fetchIssueFn);
  assert.deepEqual(fetchedKeys, ['SHIP-5']);
  assert.equal(out.length, 3);
  assert.deepEqual(out[0].components, ['Payments']);
  assert.deepEqual(out[1].components, ['Webhooks']);
  assert.deepEqual(out[2].components, ['Payments']);
  assert.deepEqual(notes, []);
});

test('fetchBlockers: a failed blocker fetch degrades to [] + a note, never throws', async () => {
  const fetchIssueFn = async () => ({ ok: false, error: 'SHIP-5 does not exist or you cannot see it.' });
  const issue = { fields: { issuelinks: [blockerLink('SHIP-5')] } };
  const notes = [];
  const out = await fetchBlockers(issue, notes, null, {}, fetchIssueFn);
  assert.deepEqual(out[0].components, []);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /SHIP-5/);
});

test('peopleStatusFor: no assignees is a successful empty read, not a failure (audit 12 Dec 2026)', () => {
  // Live SHIP-1: epic + children unassigned, Teamwork Graph coverage read,
  // yet peopleStatus was attempted=false/ok=false — indistinguishable
  // from a broken graph read.
  assert.deepEqual(peopleStatusFor({ cloudId: 'c1', assigneeCount: 0 }),
    { attempted: true, ok: true, error: null, reason: 'no-assignees' });
  assert.deepEqual(peopleStatusFor({ cloudId: null, assigneeCount: 2 }),
    { attempted: false, ok: false, error: null, reason: 'no-teamwork-graph-context' });
  assert.equal(peopleStatusFor({ cloudId: 'c1', assigneeCount: 2, failedCount: 1, error: 'x' }).ok, false);
  assert.equal(peopleStatusFor({ cloudId: 'c1', assigneeCount: 2 }).reason, 'read');
});
