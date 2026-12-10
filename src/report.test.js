// Go/No-Go Confluence report tests (sweep ronde 13 — ShipGate parity).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReportStorage, reportTitle, createReportPage, defaultConfluencePost, escapeXml, normalizeConfluenceWebui } from './report.js';
import * as forgeApi from '@forge/api';

const base = {
  issueKey: 'SHIP-1',
  summary: 'Ship 1.0 <ready> & "go"',
  score: 49,
  band: 'Not ready',
  findings: [
    { id: 'open-blockers', severity: 'blocker', title: '2 open blockers', detail: 'SHIP-9: crash on login', action: 'Resolve the blockers.' },
    { id: 'due-overdue', severity: 'high', title: 'Due date passed', detail: '', action: '' },
  ],
  blockers: [{ key: 'SHIP-9', summary: 'Crash on login' }],
  incidents: [{ key: 'INC-1', severity: 'SEV-1', summary: 'Payments down' }],
  coverage: [{ label: 'Jira', status: 'read', detail: '3 child issue(s)' }],
  issueUrl: 'https://example.atlassian.net/browse/SHIP-1',
  generatedAt: '2026-12-08T00:00:00.000Z',
};

test('report body carries verdict, findings, blockers, incidents and coverage', () => {
  const body = buildReportStorage(base);
  assert.match(body, /ShipCheck Go\/No-Go — SHIP-1/);
  assert.match(body, /Verdict: 49\/100 — Not ready/);
  assert.match(body, /2 open blockers/);
  assert.match(body, /SHIP-9: crash on login/);
  assert.match(body, /Resolve the blockers\./);
  assert.match(body, /INC-1 \(SEV-1\) — Payments down/);
  assert.match(body, /Jira — read: 3 child issue\(s\)/);
  assert.match(body, /href="https:\/\/example\.atlassian\.net\/browse\/SHIP-1"/);
  assert.match(body, /snapshot of the verdict at publish time/);
});

test('report body escapes markup in summaries — no breakout', () => {
  const body = buildReportStorage(base);
  assert.match(body, /Ship 1\.0 &lt;ready&gt; &amp; &quot;go&quot;/);
  assert.doesNotMatch(body, /<ready>/);
  assert.equal(escapeXml('<a href="x">&'), '&lt;a href=&quot;x&quot;&gt;&amp;');
});

test('report body degrades honestly with no findings, blockers or incidents', () => {
  const body = buildReportStorage({ issueKey: 'SHIP-2', score: 95, band: 'Ready' });
  assert.match(body, /95\/100 — Ready/);
  assert.match(body, /No findings — all checks pass\./);
  assert.match(body, /None open\./);
  assert.match(body, /None colliding with this release\./);
  assert.match(body, /Coverage unknown\./);
});

test('report title carries date + UTC time and uppercases the key', () => {
  assert.equal(reportTitle('ship-1', new Date('2026-12-08T03:00:00.000Z')), 'ShipCheck Go/No-Go — SHIP-1 — 2026-12-08 03:00 UTC');
});

test('report titles differ within the same day (duplicate-title fix, 10 Dec 2026)', () => {
  const morning = reportTitle('SHIP-1', new Date('2026-12-10T06:52:00.000Z'));
  const afternoon = reportTitle('SHIP-1', new Date('2026-12-10T15:30:00.000Z'));
  assert.equal(morning, 'ShipCheck Go/No-Go — SHIP-1 — 2026-12-10 06:52 UTC');
  assert.equal(afternoon, 'ShipCheck Go/No-Go — SHIP-1 — 2026-12-10 15:30 UTC');
  assert.notEqual(morning, afternoon);
});

test('report title falls back to undated for an invalid date', () => {
  assert.equal(reportTitle('SHIP-1', new Date('invalid')), 'ShipCheck Go/No-Go — SHIP-1 — undated');
});

test('createReportPage posts storage format to the v2 endpoint and returns the page id', async () => {
  let seen = null;
  const post = async (path, body) => {
    seen = { path, body };
    return { ok: true, status: 200, json: { id: '12345', _links: { webui: '/spaces/DEV/pages/12345' } }, identity: 'user' };
  };
  const r = await createReportPage({ spaceId: '999', title: 'T', storageValue: '<p>x</p>' }, { confluencePostFn: post });
  assert.deepEqual(r, { ok: true, pageId: '12345', webui: '/wiki/spaces/DEV/pages/12345', identity: 'user' });
  assert.equal(seen.path, '/wiki/api/v2/pages');
  assert.equal(seen.body.spaceId, '999');
  assert.equal(seen.body.status, 'current');
  assert.equal(seen.body.body.representation, 'storage');
});

test('createReportPage refuses honestly: no space, no title, blank body, refused create, missing id', async () => {
  const ok = async () => ({ ok: true, status: 200, json: { id: '1', _links: {} } });
  assert.match((await createReportPage({ spaceId: '', title: 'T', storageValue: 'x' }, { confluencePostFn: ok })).error, /No Confluence space/);
  assert.match((await createReportPage({ spaceId: '1', title: ' ', storageValue: 'x' }, { confluencePostFn: ok })).error, /untitled/);
  assert.match((await createReportPage({ spaceId: '1', title: 'T', storageValue: ' ' }, { confluencePostFn: ok })).error, /blank page/);
  const refused = async () => ({ ok: false, status: 403, json: null });
  const r1 = await createReportPage({ spaceId: '1', title: 'T', storageValue: 'x' }, { confluencePostFn: refused });
  assert.equal(r1.ok, false);
  assert.match(r1.error, /HTTP 403/);
  assert.match(r1.error, /write:page:confluence/);
  const noId = async () => ({ ok: true, status: 200, json: {} });
  assert.match((await createReportPage({ spaceId: '1', title: 'T', storageValue: 'x' }, { confluencePostFn: noId })).error, /no page id/);
  const throwing = async () => {
    throw new Error('boom');
  };
  assert.match((await createReportPage({ spaceId: '1', title: 'T', storageValue: 'x' }, { confluencePostFn: throwing })).error, /Confluence publish failed/);
});

// /wiki/ prefix (10 Des 2026): the Confluence v2 API returns `_links.webui`
// WITHOUT the `/wiki/` prefix, so the panel's `siteUrl + webui` link
// opened a Jira dead-link page instead of the Confluence report.
// normalizeConfluenceWebui pins the fix at the source.
test('normalizeConfluenceWebui inserts the missing /wiki/ prefix', () => {
  assert.equal(normalizeConfluenceWebui('/spaces/DEV/pages/12345'), '/wiki/spaces/DEV/pages/12345');
  assert.equal(normalizeConfluenceWebui('/wiki/spaces/DEV/pages/12345'), '/wiki/spaces/DEV/pages/12345');
  assert.equal(normalizeConfluenceWebui('spaces/DEV/pages/12345'), '/wiki/spaces/DEV/pages/12345');
  assert.equal(normalizeConfluenceWebui(''), null);
  assert.equal(normalizeConfluenceWebui(null), null);
  assert.equal(normalizeConfluenceWebui(12345), null);
});

test('createReportPage returns the live SHIP-1 webui with /wiki/ so the panel link opens Confluence', async () => {
  const liveWebui = '/spaces/~71202057b019abcc404b0299795e3844a8126a/pages/3506188/ShipCheck+Go+No-Go+SHIP-1+2026-12-09';
  const post = async () => ({ ok: true, status: 200, json: { id: '3506188', _links: { webui: liveWebui } }, identity: 'user' });
  const r = await createReportPage({ spaceId: '~71202057b019abcc404b0299795e3844a8126a', title: 'T', storageValue: '<p>x</p>' }, { confluencePostFn: post });
  assert.equal(r.webui, '/wiki/spaces/~71202057b019abcc404b0299795e3844a8126a/pages/3506188/ShipCheck+Go+No-Go+SHIP-1+2026-12-09');
  // The panel builds siteUrl + webui — the result must open Confluence, not Jira.
  assert.match(`https://aldyfitry67.atlassian.net${r.webui}`, /\/wiki\/spaces\//);
});

// HTTP 0 regression (10 Des 2026): `route` treats each interpolation
// as ONE path segment — passing a whole pre-built path
// ('/wiki/api/v2/pages') as a single interpolation throws
// "Disallowing path manipulation attempt" before any network call.
// defaultConfluencePost used exactly that pattern, so BOTH identities
// threw and every live Publish failed with "Confluence refused the page
// (HTTP 0)". The fix uses assumeTrustedRoute instead — this test pins
// the behaviour so the forbidden pattern never comes back.
test('route tag refuses a whole pre-built path; assumeTrustedRoute accepts it', () => {
  assert.throws(() => forgeApi.route`${'/wiki/api/v2/pages'}`, /Disallowing path manipulation attempt/);
  const rt = forgeApi.assumeTrustedRoute('/wiki/api/v2/pages');
  assert.ok(rt && typeof rt === 'object');
  assert.equal(rt.value_, '/wiki/api/v2/pages');
});

test('defaultConfluencePost builds the route without throwing and posts as the user first', async () => {
  const seen = [];
  const reqs = {
    asUser: async (routeArg, opts) => {
      seen.push({ routeArg, opts });
      return { ok: true, status: 201, json: async () => ({ id: '7', _links: { webui: '/w' } }) };
    },
    asApp: async () => {
      throw new Error('asApp must not be called when asUser succeeds');
    },
  };
  const r = await defaultConfluencePost('/wiki/api/v2/pages', { spaceId: '1', title: 'T' }, reqs);
  assert.equal(r.ok, true);
  assert.equal(r.status, 201);
  assert.equal(r.identity, 'user');
  assert.equal(r.json.id, '7');
  assert.equal(seen.length, 1);
  assert.equal(seen[0].routeArg.value_, '/wiki/api/v2/pages');
  assert.equal(seen[0].opts.method, 'POST');
  assert.equal(JSON.parse(seen[0].opts.body).title, 'T');
});

test('defaultConfluencePost falls back to the app identity when the user call throws', async () => {
  const reqs = {
    asUser: async () => {
      throw new Error('Authentication Required');
    },
    asApp: async () => ({ ok: true, status: 201, json: async () => ({ id: '8' }) }),
  };
  const r = await defaultConfluencePost('/wiki/api/v2/pages', { title: 'T' }, reqs);
  assert.equal(r.ok, true);
  assert.equal(r.identity, 'app');
  assert.equal(r.json.id, '8');
});

test('defaultConfluencePost returns status 0 with the underlying error when both identities throw', async () => {
  const reqs = {
    asUser: async () => {
      throw new Error('Disallowing path manipulation attempt');
    },
    asApp: async () => {
      throw new Error('Disallowing path manipulation attempt');
    },
  };
  const r = await defaultConfluencePost('/wiki/api/v2/pages', { title: 'T' }, reqs);
  assert.equal(r.ok, false);
  assert.equal(r.status, 0);
  assert.match(r.error, /Disallowing path manipulation attempt/);
});

test('createReportPage names the underlying cause when the create throws (HTTP 0)', async () => {
  const post = async () => ({ ok: false, status: 0, json: null, identity: 'app', error: 'Disallowing path manipulation attempt' });
  const r = await createReportPage({ spaceId: '1', title: 'T', storageValue: 'x' }, { confluencePostFn: post });
  assert.equal(r.ok, false);
  assert.match(r.error, /HTTP 0/);
  assert.match(r.error, /Disallowing path manipulation attempt/);
});
