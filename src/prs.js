// Pull-request signals from Jira issue remote links (G2 layer C, fix round 4).
//
// When the dev-status API cannot be read (401 asUser/asApp — verified 3 Dec
// 2026, panel + MCP alike) and the GitHub-for-Jira integration is not
// installed (diagnostic run 47133321341, 3 Dec 22:00 WIB: UPM github apps
// []), the issue's remote links are the only PR evidence the app can see
// with its existing read:jira-work scope. This module parses those links
// into PR signals WITHOUT calling dev-status.
//
// HONESTY RULE (gap-hunt G2/G5 — do NOT copy ShipGuard's hardcode):
// a parsed link proves a PR EXISTS and is linked to the issue. It proves
// NOTHING about review state. So every parsed signal has state 'UNKNOWN',
// approved false, checksFailed false — the engine must NOT deduct for an
// "unapproved PR" it cannot see (see scoring.js §3). The panel renders
// these as "linked from the issue — review status unknown", never as
// OPEN/approved. A link that does not match a known PR URL pattern is
// ignored, never guessed into a PR.
const PR_PATTERNS = [
  {
    // https://github.com/<owner>/<repo>/pull/<number>
    re: /^https?:\/\/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)(?:[/?#]|$)/i,
    title: (m) => `PR #${m[2]} (${m[1]})`,
  },
  {
    // https://bitbucket.org/<workspace>/<repo>/pull-requests/<number>
    re: /^https?:\/\/bitbucket\.org\/([^/]+\/[^/]+)\/pull-requests\/(\d+)(?:[/?#]|$)/i,
    title: (m) => `PR #${m[2]} (${m[1]})`,
  },
  {
    // https://gitlab.com/<group>/<project>/-/merge_requests/<number>
    re: /^https?:\/\/gitlab\.com\/(.+)\/-\/merge_requests\/(\d+)(?:[/?#]|$)/i,
    title: (m) => `MR !${m[2]} (${m[1]})`,
  },
];

// Pure: remote links (the /remotelink API shape: [{ object: { url, title } }])
// -> PR signals. Deduplicated by URL; unknown URLs ignored.
export function parsePrSignalsFromRemoteLinks(remoteLinks) {
  const seen = new Set();
  const signals = [];
  for (const rl of Array.isArray(remoteLinks) ? remoteLinks : []) {
    const url = String(rl?.object?.url || '').trim();
    if (!url || seen.has(url)) continue;
    for (const p of PR_PATTERNS) {
      const m = url.match(p.re);
      if (!m) continue;
      seen.add(url);
      signals.push({
        id: `remote-link:${url}`,
        title: rl?.object?.title || p.title(m),
        state: 'UNKNOWN',
        approved: false,
        checksFailed: false,
        url,
        source: 'remote-link',
      });
      break;
    }
  }
  return signals;
}
