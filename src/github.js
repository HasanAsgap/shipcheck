// Pull-request signals read DIRECTLY from the GitHub REST API (G2 layer D,
// fix round 6) + the optional read-only PAT that makes those reads reliable.
//
// WHY THIS EXISTS (root cause, proven 4 Des 2026 — see docs/JUDGES.md §6):
// the Forge app CANNOT read PRs through Jira's dev-status endpoint
// (/rest/dev-status/1.0/issue/detail). The Forge product-REST reference
// states an operation must support OAuth 2.0 and "Only /rest/api/3 paths
// are supported" — dev-status is not under /rest/api/3, so the endpoint
// answers every Forge token (asUser AND asApp) with 401 "scope does not
// match" (same error in the Atlassian Community, 2025-04-16). Connecting
// the GitHub org (done 4 Des 2026, "HasanAsgap is now connected!") syncs
// PR data INTO Jira, but it cannot change how the endpoint authenticates
// Forge tokens — the 401 is permanent for this path, not a sync delay.
// The working path is the public GitHub API: the issue already carries a
// remote link to the PR (layer C), which names owner/repo/number, and the
// API returns the PR's real state, reviews and check runs.
//
// RATE LIMIT (honest constraint): unauthenticated GitHub API calls are
// limited to 60/hour PER SHARED IP — and Forge's egress IPs are shared, so
// the quota can be dry in any given hour (observed from this VM 4 Des 2026:
// remaining 0). Every failure degrades to the remote-link UNKNOWN signal,
// never to a guessed state. A site admin can store a fine-grained PAT
// (read-only, public repos — a token with NO scopes still reads public
// data, at 5,000/hour) via the dashboard card; the token is write-only
// (never returned to the client) and lives in Forge KVS (encrypted at
// rest, app-installation scope). With a bad token the API answers 401 and
// the code retries once WITHOUT the token before giving up.

import { kvs } from '@forge/kvs';

const GITHUB_API = 'https://api.github.com';
const PAT_KEY = 'github:pat';
const USER_AGENT = 'ShipCheck-Forge-App';

// Pure: parse a GitHub PR URL into { owner, repo, number }.
// Accepts https://github.com/<owner>/<repo>/pull/<n> (+ trailing path,
// query or fragment). Anything else -> null (never guessed).
export function parseGithubPrUrl(url) {
  const m = String(url || '')
    .trim()
    .match(/^https?:\/\/github\.com\/([^/\s]+)\/([^/\s]+)\/pull\/(\d+)(?:[/?#]|$)/i);
  if (!m) return null;
  return { owner: m[1], repo: m[2], number: Number(m[3]) };
}

// Pure: validate a PAT candidate WITHOUT calling GitHub. Accepts the
// token prefixes GitHub issues (classic ghp_, fine-grained github_pat_,
// OAuth gho_, user-to-server ghu_, server-to-server ghs_, refresh ghr_,
// GitHub App user token ghx_) + at least 10 more token characters.
// Returns { ok, token } or { ok: false, error }.
export function validatePat(raw) {
  const token = String(raw || '').trim();
  if (!token) return { ok: false, error: 'Empty token.' };
  if (/\s/.test(token)) return { ok: false, error: 'The token contains whitespace.' };
  if (token.length > 255) return { ok: false, error: 'The token is too long (max 255 characters).' };
  if (!/^(ghp_|github_pat_|gho_|ghu_|ghs_|ghr_|ghx_)[A-Za-z0-9_]{10,}$/.test(token)) {
    return { ok: false, error: 'Does not look like a GitHub personal access token (expected ghp_… or github_pat_…).' };
  }
  return { ok: true, token };
}

export async function getGithubPat() {
  try {
    const stored = await kvs.get(PAT_KEY);
    return typeof stored === 'string' && stored.length > 0 ? stored : null;
  } catch {
    return null;
  }
}

// Status only — the token value is NEVER returned to the client.
export async function getGithubPatStatus() {
  const pat = await getGithubPat();
  return { configured: pat !== null };
}

export async function saveGithubPat(raw) {
  const v = validatePat(raw);
  if (!v.ok) return { ok: false, configured: false, errors: [v.error] };
  try {
    await kvs.set(PAT_KEY, v.token);
    return { ok: true, configured: true, errors: [] };
  } catch (e) {
    return { ok: false, configured: false, errors: [`Could not save: ${String(e?.message || e).slice(0, 120)}`] };
  }
}

export async function clearGithubPat() {
  try {
    await kvs.delete(PAT_KEY);
  } catch {
    // Already absent — still "not configured".
  }
  return { ok: true, configured: false, errors: [] };
}

// Pure: map the three GitHub API responses to the engine's PR shape
// ({ id, title, state, approved, checksFailed, url, source }).
// State mapping (must match the engine's openPRs filter in scoring.js,
// which excludes MERGED and DECLINED): GitHub 'open' -> OPEN; closed +
// merged -> MERGED; closed without merge -> DECLINED (a closed PR is not
// an open one, so it must never deduct as "unapproved").
// approved: the LATEST review that actually decides (APPROVED or
// CHANGES_REQUESTED) wins; COMMENTED reviews never change the verdict; no
// deciding review -> false. checksFailed: any completed check run with
// conclusion 'failure'. No check runs at all -> false (no checks
// configured is not a failing check).
export function mapGithubPr(owner, repo, pr, reviews, checkRuns) {
  const number = pr?.number;
  const state = pr?.merged === true ? 'MERGED' : pr?.state === 'open' ? 'OPEN' : 'DECLINED';
  const deciding = (Array.isArray(reviews) ? reviews : [])
    .filter((r) => r?.state === 'APPROVED' || r?.state === 'CHANGES_REQUESTED')
    .sort((a, b) => String(a.submitted_at || '').localeCompare(String(b.submitted_at || '')));
  const latest = deciding.length > 0 ? deciding[deciding.length - 1] : null;
  const checksFailed = (Array.isArray(checkRuns) ? checkRuns : []).some(
    (c) => c?.status === 'completed' && c?.conclusion === 'failure',
  );
  return {
    id: `github:${owner}/${repo}#${number}`,
    title: pr?.title || `PR #${number}`,
    state,
    approved: latest !== null && latest.state === 'APPROVED',
    checksFailed,
    url: pr?.html_url || null,
    source: 'github-api',
  };
}

async function githubGet(path, pat, withAuth) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': USER_AGENT };
  if (withAuth && pat) headers.Authorization = `Bearer ${pat}`;
  try {
    const res = await fetch(`${GITHUB_API}${path}`, { headers });
    if (!res.ok) return { ok: false, status: res.status, json: null };
    return { ok: true, status: res.status, json: await res.json() };
  } catch (e) {
    return { ok: false, status: 0, json: null, error: String(e?.message || e) };
  }
}

// Read one PR's live state from the GitHub API. Returns
// { ok: true, pr } or { ok: false, reason } where reason is
// 'rate-limited' (HTTP 403 — the 60/hour shared-IP quota is dry),
// 'unauthorized' (the stored PAT is rejected and the anonymous retry
// also failed), 'not-found' (HTTP 404) or 'unreachable' (network/other).
// NEVER throws; NEVER guesses a state.
export async function fetchGithubPr(url, pat) {
  const parsed = parseGithubPrUrl(url);
  if (!parsed) return { ok: false, reason: 'not-a-github-pr' };
  const { owner, repo, number } = parsed;
  const base = `/repos/${owner}/${repo}/pulls/${number}`;
  // If the stored PAT is rejected (401), retry once WITHOUT it (public
  // repos) and use the anonymous path for the follow-up calls too.
  let detail = await githubGet(base, pat, true);
  let authPat = pat;
  if (!detail.ok && detail.status === 401 && pat) {
    authPat = null;
    detail = await githubGet(base, pat, false);
    if (!detail.ok) return { ok: false, reason: detail.status === 403 ? 'rate-limited' : 'unauthorized' };
  }
  if (!detail.ok) {
    if (detail.status === 403) return { ok: false, reason: 'rate-limited' };
    if (detail.status === 404) return { ok: false, reason: 'not-found' };
    return { ok: false, reason: 'unreachable' };
  }
  const pr = detail.json;
  const [reviews, checks] = await Promise.all([
    githubGet(`${base}/reviews`, authPat, true),
    githubGet(`/repos/${owner}/${repo}/commits/${pr.head?.sha}/check-runs`, authPat, true),
  ]);
  if (!reviews.ok || !checks.ok) {
    const status = !reviews.ok ? reviews.status : checks.status;
    if (status === 403) return { ok: false, reason: 'rate-limited' };
    return { ok: false, reason: 'unreachable' };
  }
  const checkRuns = Array.isArray(checks.json?.check_runs) ? checks.json.check_runs : [];
  return { ok: true, pr: mapGithubPr(owner, repo, pr, reviews.json, checkRuns) };
}
