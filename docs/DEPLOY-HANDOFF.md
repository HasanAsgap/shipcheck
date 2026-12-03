# ShipCheck — Deploy handoff (for whoever runs the deploy)

For: AL (or whoever AL names to run the deploy).
Status 3 Des 2026: app deployed to production 29 Nov 2026 (run 46181963215) + installed on Jira and Confluence at aldyfitry67.atlassian.net; installation link exists (docs/DEVPOST-FINAL.md Field 11). This handoff now covers REDEPLOY after code changes + the remaining pre-submit checks.
Deadline: submit on Devpost by 22 Dec 2026 12:00 PT = 23 Dec 03:00 WIB. Target: 18 Dec.

Email rule (AL, 26 Nov 14:13 WIB): any NEW account/registration for this project uses
**aldyfitry67@gmail.com** (Atlassian/Forge, Devpost). Do NOT use masaldie71@gmail.com
for new registrations — that is Sholeh's lane. The existing Codegeist "You're in"
registration under masaldie71@gmail.com stays as it is unless AL says otherwise.

## 0. What you need first

- Atlassian account aldyfitry67@gmail.com, logged in.
- Free Atlassian Cloud Developer License + a dev site (Jira). For the Rovo agent and
  Teamwork Graph install, the site needs a Standard/Premium trial and you need org-admin
  rights (graph scopes are admin-approved).
- Forge CLI 16 + Node 22+ on the machine that deploys.

## 1. VM quirk — read this first (Forge CLI fails without it)

On this VM plain `forge` fails with `EPERM chown .../.config/@forge/cli-nodejs/config.json.tmp-*`.
Workaround (run at the start of every shell session):

```sh
export XDG_CONFIG_HOME=/tmp/forge-config
forge settings set usage-analytics false --non-interactive
```

`/tmp` is wiped when the VM is replaced (~hourly), so re-export each session.
Source code lives in `~/workspace/goals/codegeist-2026-forge-app/files/shipcheck/` — never in /tmp.

## 2. Login (pick ONE — never paste a token in chat)

- Interactive: `forge login` (browser OAuth), or
- Non-interactive: set `FORGE_EMAIL` + `FORGE_API_TOKEN`
  (API token created at id.atlassian.com → Security → API tokens).
- Then verify: `forge whoami` should show the account.

## 3. Register the app + lint (must pass before deploy)

```sh
cd ~/workspace/goals/codegeist-2026-forge-app/files/shipcheck
forge register          # replaces the placeholder app id (zero-UUID) in manifest.yml
forge lint              # must be 0 errors; the local validator is NOT a substitute
npm test                # expect 12/12 pass
cd static/shipcheck && npm run build && cd ../..
```

If `forge lint` complains about a scope or module, fix manifest.yml and re-run — do not
deploy with lint errors, judges test the installed app.

## 4. Deploy + installation link

```sh
forge deploy -e production
```

Then in the developer console: Distribution → Sharing → share for **Jira**
(NOT "within organization"). Copy the installation link — that link goes on the
Devpost submission form, and judges install from it.

## 5. Demo data (so the video and the judges see the story)

Follow `docs/DEMO-SEED.md`: create a demo Jira project with two epics —
SHIP-12 (expected score ≈ 86, Ready) and SHIP-27 (expected ≈ 34, Not ready) —
with linked issues, PRs and Confluence pages as described there.

## 6. Send back to the Codegeist chat

- The installation link
- `forge lint` output (0 errors)
- The dev-site URL + confirmation the panel renders on SHIP-12 and SHIP-27
- Any scope the site admin refused (Rovo/TWG) — the panel still works in Jira-only mode,
  but the bonus claim changes if TWG could not be demonstrated.

## 7. Still after deploy

- Video: public YouTube, under 5 minutes (script outline in README.md).
  Current video 2:04 (mAbREqXRxfk) still needs the MCP re-cut (clip + remove
  "Jira-only") — see docs/VIDEO-SCRIPT.md addendum.
- Devpost submit: final text in docs/DEVPOST-FINAL.md (DEVPOST-DRAFT.md is
  superseded) — Category: Apps for Software Teams, Bonus: **Best app with
  Atlassian MCP** (decision 1 Dec 2026; TWG stays in the architecture but the
  bonus slot is MCP).
