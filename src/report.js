// One-click Confluence Go/No-Go report (sweep ronde 13 — ShipGate parity).
//
// ShipGate (Codegeist 2026, Devpost published 5 Dec 2026) advertises
// one-click publishing of a Go/No-Go release report to Confluence, with
// an executive summary and a blast-radius matrix. ShipCheck had the
// verdict, the score and the findings — but the only way to get them
// into Confluence was to copy them by hand. This module closes that
// gap: one call from the panel publishes the current readiness verdict
// as a Confluence page in the space of the first Confluence page
// already linked to the issue.
//
// SCOPE (verified against the Atlassian scope reference, 8 Dec 2026):
// the Confluence v2 API uses ONLY granular scopes, so creating a page
// needs `write:page:confluence` — the classic `write:confluence-content`
// covers v1 only and does NOT authorise a v2 POST. The manifest gains
// exactly that one scope (17 total); like every earlier scope addition
// it is a major version and the site admin re-consents once at install
// time. Until then the publish call fails honestly (see below) and
// nothing else changes.
//
// FAILURE MODE: a failed publish NEVER changes the score, the gate or
// the release — it returns { ok: false, error } and the panel shows the
// reason (no linked page, no space, Confluence refused, scope not yet
// consented). The report is a snapshot of the verdict at publish time:
// the page title carries the date and UTC time (HH:MM), and the body
// states the score, the band and the generation time, so a stale report
// cannot be mistaken for a live verdict. The HH:MM stamp matters:
// Confluence refuses a second page with the same title in a space
// (HTTP 400), so a date-only title broke the second Publish of the
// same day (10 Dec 2026: the 13:52 WIB page already held
// "… — 2026-12-10" when the panel tried again). Two publishes on the
// same day now get different titles.
//
// The body is Confluence STORAGE format (XHTML) — the same format the
// runbook-freshness read already parses (see pageHasRollbackSection in
// src/jira.js). Every interpolated value is XML-escaped: an issue
// summary must never be able to break out of the page markup.

// Namespace import + explicit property reads (NOT `import api, { route }`).
// Same bundler-interop bug as @forge/resolver (see src/index.js and
// src/jira.js): the Forge bundler (CLI 16) can bind a default import to
// the module namespace object instead of the exports, which makes
// `api.asApp()` / `route` throw at call time. require('@forge/api') is
// the API object itself, reachable as namespace.default, and
// `assumeTrustedRoute` is a named export on the namespace — both are
// direct property reads, bundler-proof.
import * as forgeApi from '@forge/api';
const api = forgeApi.default;
const assumeTrustedRoute = forgeApi.assumeTrustedRoute;

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Pure: the storage-format body of the Go/No-Go report. Findings are
// the engine's own (id, severity, title, detail, action) — the same
// rows the panel renders — so the page can never disagree with the
// panel about why the score is what it is.
export function buildReportStorage({
  issueKey = '',
  summary = '',
  score = null,
  band = '',
  findings = [],
  blockers = [],
  incidents = [],
  coverage = [],
  issueUrl = null,
  generatedAt = null,
} = {}) {
  const key = String(issueKey || '').trim().toUpperCase();
  const when = generatedAt || new Date().toISOString();
  const rows = (Array.isArray(findings) ? findings : [])
    .map((f) => {
      const title = escapeXml(f?.title || f?.id || 'Finding');
      const detail = escapeXml(f?.detail || '');
      const action = escapeXml(f?.action || '');
      return `<tr><td>${escapeXml(f?.severity || '')}</td><td><strong>${title}</strong>${detail ? `<br/>${detail}` : ''}${action ? `<br/><em>${action}</em>` : ''}</td></tr>`;
    })
    .join('');
  const blockerList = (Array.isArray(blockers) ? blockers : [])
    .filter((b) => b?.key)
    .map((b) => `<li>${escapeXml(b.key)} — ${escapeXml(b.summary || '')}</li>`)
    .join('');
  const incidentList = (Array.isArray(incidents) ? incidents : [])
    .filter((i) => i?.key)
    .map((i) => `<li>${escapeXml(i.key)} (${escapeXml(i.severity || 'SEV-?')}) — ${escapeXml(i.summary || '')}</li>`)
    .join('');
  const coverageList = (Array.isArray(coverage) ? coverage : [])
    .map((c) => `<li>${escapeXml(c?.label || c?.source || '?')} — ${escapeXml(c?.status || 'unknown')}${c?.detail ? `: ${escapeXml(c.detail)}` : ''}</li>`)
    .join('');
  const verdict = typeof score === 'number' ? `${score}/100 — ${band || 'no band'}` : 'score unavailable';
  return (
    `<h1>ShipCheck Go/No-Go — ${escapeXml(key)}</h1>` +
    `<p><strong>Verdict: ${escapeXml(verdict)}</strong></p>` +
    (summary ? `<p>${escapeXml(summary)}</p>` : '') +
    (issueUrl ? `<p><a href="${escapeXml(issueUrl)}">Open ${escapeXml(key)} in Jira</a></p>` : '') +
    `<p>Generated by ShipCheck on ${escapeXml(when)}. This is a snapshot of the verdict at publish time — re-run the check in Jira for the live verdict.</p>` +
    `<h2>Findings</h2>` +
    (rows ? `<table><tbody>${rows}</tbody></table>` : '<p>No findings — all checks pass.</p>') +
    `<h2>Open blockers</h2>` +
    (blockerList ? `<ul>${blockerList}</ul>` : '<p>None open.</p>') +
    `<h2>Colliding SEV-1/2 incidents</h2>` +
    (incidentList ? `<ul>${incidentList}</ul>` : '<p>None colliding with this release.</p>') +
    `<h2>Source coverage</h2>` +
    (coverageList ? `<ul>${coverageList}</ul>` : '<p>Coverage unknown.</p>')
  );
}

export function reportTitle(issueKey, date = new Date()) {
  const key = String(issueKey || '').trim().toUpperCase();
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
  const stamp = d ? `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)} UTC` : 'undated';
  return `ShipCheck Go/No-Go — ${key} — ${stamp}`;
}

// Default Confluence POST: asUser first (the page is then authored by
// the person who clicked Publish, under their own permissions), asApp
// fallback on throw — the same identity rule as confluenceGet in
// src/jira.js. Exported only so tests can inject a stub.
//
// Fix HTTP 0 (10 Des 2026): this used `route`${path}`` with the whole
// pre-built path ('/wiki/api/v2/pages') as ONE interpolation — `route`
// treats each interpolation as one path segment and throws
// "Disallowing path manipulation attempt" BEFORE any network call, for
// BOTH identities, which surfaced as "Confluence refused the page
// (HTTP 0)". The GET path (confluenceGet, src/jira.js) already knew
// this (3 Dec 2026) and uses assumeTrustedRoute — this POST now does
// the same. `reqs` is the test seam (injected request fns, same pattern
// as jiraPut in src/jira.js): production callers pass nothing.
export async function defaultConfluencePost(path, body, reqs = null) {
  const asUserReq = reqs?.asUser || ((p, opts) => api.asUser().requestConfluence(p, opts));
  const asAppReq = reqs?.asApp || ((p, opts) => api.asApp().requestConfluence(p, opts));
  const opts = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
  try {
    const res = await asUserReq(assumeTrustedRoute(path), opts);
    return { ok: res.ok, status: res.status, json: res.ok ? await res.json() : null, identity: 'user' };
  } catch {
    try {
      const res = await asAppReq(assumeTrustedRoute(path), opts);
      return { ok: res.ok, status: res.status, json: res.ok ? await res.json() : null, identity: 'app' };
    } catch (e) {
      return { ok: false, status: 0, json: null, identity: 'app', error: String(e?.message || e) };
    }
  }
}

// Normalize a Confluence v2 `_links.webui` value into a path the panel
// can safely append to the site URL. The v2 API returns the path WITHOUT
// the `/wiki/` prefix (e.g. `/spaces/<KEY>/pages/<ID>/...`), and the
// panel builds `siteUrl + webui` — without the prefix that lands on a
// Jira dead-link page instead of the Confluence page (10 Des 2026:
// the live SHIP-1 report link opened "Oops, you've found a dead link").
// Already prefixed → unchanged; absolute without prefix → insert
// `/wiki`; relative → prefix `/wiki/`; empty / non-string → null.
export function normalizeConfluenceWebui(webui) {
  if (typeof webui !== 'string' || !webui.trim()) return null;
  if (webui.startsWith('/wiki/')) return webui;
  if (webui.startsWith('/')) return `/wiki${webui}`;
  return `/wiki/${webui}`;
}

// Create the report page in one Confluence space. The space comes from
// a page already linked to the issue (its spaceId, read by
// fetchLinkedPages) — the report lands next to the team's own runbook
// and decision pages instead of a space the app guessed. Returns
// { ok, pageId, webui, identity } or { ok: false, error } — never
// throws, and never claims a page exists when the create failed.
export async function createReportPage({ spaceId, title, storageValue }, deps = {}) {
  const space = String(spaceId || '').trim();
  if (!space) return { ok: false, error: 'No Confluence space to publish into — link a Confluence page to the issue first.' };
  if (!String(title || '').trim()) return { ok: false, error: 'No report title — refusing to create an untitled page.' };
  if (!String(storageValue || '').trim()) return { ok: false, error: 'Empty report body — refusing to create a blank page.' };
  const post = typeof deps.confluencePostFn === 'function' ? deps.confluencePostFn : defaultConfluencePost;
  let res;
  try {
    res = await post('/wiki/api/v2/pages', {
      spaceId: space,
      status: 'current',
      title: String(title).trim(),
      body: { representation: 'storage', value: String(storageValue) },
    });
  } catch (e) {
    return { ok: false, error: `Confluence publish failed: ${String(e?.message || e).slice(0, 160)}` };
  }
  if (!res?.ok) {
    const status = typeof res?.status === 'number' ? res.status : 0;
    // Fix HTTP 0 (10 Des 2026): status 0 means the request THREW and
    // never reached Confluence — the old message hid the cause
    // entirely, which is why the "Disallowing path manipulation
    // attempt" throw read as a Confluence refusal. Surface the
    // underlying error so the panel names it next time.
    const detail = status === 0 && res?.error ? `: ${String(res.error).slice(0, 160)}` : '';
    const hint =
      status === 401 || status === 403
        ? ' (check the app has the write:page:confluence scope consented, and that you can create pages in this space)'
        : '';
    return { ok: false, error: `Confluence refused the page (HTTP ${status}${detail})${hint}.` };
  }
  const pageId = res.json?.id != null ? String(res.json.id) : '';
  if (!pageId) return { ok: false, error: 'Confluence accepted the create but returned no page id — refusing to claim the report exists.' };
  return {
    ok: true,
    pageId,
    webui: normalizeConfluenceWebui(res.json?._links?.webui),
    identity: res.identity || null,
  };
}
