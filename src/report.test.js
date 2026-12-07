// Go/No-Go Confluence report tests (sweep ronde 13 — ShipGate parity).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReportStorage, reportTitle, createReportPage, escapeXml } from './report.js';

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

test('report title is dated and uppercases the key', () => {
  assert.equal(reportTitle('ship-1', new Date('2026-12-08T03:00:00.000Z')), 'ShipCheck Go/No-Go — SHIP-1 — 2026-12-08');
});

test('createReportPage posts storage format to the v2 endpoint and returns the page id', async () => {
  let seen = null;
  const post = async (path, body) => {
    seen = { path, body };
    return { ok: true, status: 200, json: { id: '12345', _links: { webui: '/spaces/DEV/pages/12345' } }, identity: 'user' };
  };
  const r = await createReportPage({ spaceId: '999', title: 'T', storageValue: '<p>x</p>' }, { confluencePostFn: post });
  assert.deepEqual(r, { ok: true, pageId: '12345', webui: '/spaces/DEV/pages/12345', identity: 'user' });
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
