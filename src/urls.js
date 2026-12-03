// Navigation path for a Jira issue, for @forge/bridge router.navigate.
//
// A plain <a target="_blank"> inside the Forge Custom UI iframe renders
// but its click does nothing — the iframe is sandboxed (no allow-popups /
// allow-top-navigation). Verified in the browser 3 Dec 2026: the anchor
// href was correct (https://<site>/browse/SHIP-5, direct navigation works)
// yet clicks on it in the banner and in findings opened nothing. The fix
// is the official bridge router, which navigates the HOST Jira tab:
// developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/router/
// — router.navigate(url) with a relative URL (starts with `/`) navigates
// in the same tab and never prompts the user. The same call shape is in
// the installed @forge/bridge v4.5.3 types (router.navigate: (location:
// string | NavigationLocation) => Promise<void>). Community confirmation:
// "Custom UI renders the links right, but a click does nothing, because
// <iframe sandbox> prevents it" — bridge.router.navigate is the fix.
export function issueBrowsePath(key) {
  if (typeof key !== 'string') return null;
  const k = key.trim().toUpperCase();
  if (!k) return null;
  return `/browse/${encodeURIComponent(k)}`;
}

// Same-site URL -> relative path for router.navigate(url), or null when the
// URL is external, malformed, or has no usable path.
export function sameSitePath(url, siteUrl) {
  if (typeof url !== 'string' || typeof siteUrl !== 'string') return null;
  let u;
  let base;
  try {
    u = new URL(url);
    base = new URL(siteUrl);
  } catch {
    return null;
  }
  if (u.origin !== base.origin) return null;
  const path = `${u.pathname}${u.search}${u.hash}`;
  return path.startsWith('/') ? path : null;
}

// Classify an evidence URL for the panel: a link on the same site becomes
// a relative path (router.navigate, same tab, no prompt); anything else
// parseable is external (router.open, new tab, user prompted first).
// Returns null for junk input.
export function evidenceNav(url, siteUrl) {
  const path = sameSitePath(url, siteUrl);
  if (path) return { kind: 'path', path };
  if (typeof url !== 'string') return null;
  try {
    new URL(url);
    return { kind: 'external', url };
  } catch {
    return null;
  }
}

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
