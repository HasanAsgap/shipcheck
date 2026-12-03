// Pure URL helpers for ShipCheck — no Forge imports, unit-testable.
//
// Jira issue links: the backend never learns the site base URL from the Jira
// REST API, so the frontend passes it in (view.getContext() returns
// `siteUrl`, e.g. https://example.atlassian.net — see
// developer.atlassian.com/platform/forge/custom-ui-bridge/view/).
// Without a site URL every link degrades to null (same as before).

export function issueUrl(siteUrl, key) {
  if (typeof siteUrl !== 'string' || typeof key !== 'string') return null;
  const base = siteUrl.replace(/\/+$/, '');
  const k = key.trim().toUpperCase();
  if (!base || !k) return null;
  if (!/^https?:\/\//i.test(base)) return null;
  return `${base}/browse/${encodeURIComponent(k)}`;
}
