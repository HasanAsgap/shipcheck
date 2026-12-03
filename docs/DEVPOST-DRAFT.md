> **CATATAN: Draf ini sudah tidak berlaku (superseded).**
> Bonus prize telah diganti dari Teamwork Graph ke **Best app with Atlassian MCP**.
> Pakai `docs/DEVPOST-FINAL.md` sebagai draf resmi pengisian Devpost.

# ShipCheck — Devpost submission draft (Codegeist 2026)

Fill the bracketed fields after deploy. Do not submit before the installation link
and the video link exist and have been tested from a clean install.

- Title: **ShipCheck — Release Confidence for Jira**
- Submitter: **HASAN ASGAP** (AL, 26 Nov 15:02 WIB — name must match on ALL non-make.fun
  accounts/projects, incl. Kiro and Devpost) — Devpost account: **aldyfitry67@gmail.com**
  (new account; the existing Codegeist "You're in" registration under
  masaldie71@gmail.com stays as it is — that is Sholeh's lane).
- Tagline: Know in one glance whether an epic is ready to ship — and exactly what is still missing.
- Category: **Apps for Software Teams**
- Bonus prize: **Best apps with Teamwork Graph integration**
  (Rovo agent + MCP are also implemented, but a submission can win at most one
  grand prize and one bonus — TWG is the claimed bonus.)

## Description (paste to Devpost)

Release go/no-go meetings run on gut feel because the context is scattered:
blockers live in Jira, approvals in Bitbucket, decisions in Confluence, and who is
overloaded lives in nobody's head. ShipCheck puts one release-confidence score
(0–100) on every Jira epic, story and task, with a checklist of exactly what is
still missing — open blockers, unapproved or failing pull requests, stale or missing
Confluence decision pages, no test evidence, overloaded assignees, due-date risk.

The score is computed from Atlassian's Teamwork Graph, which connects work, people,
decisions and outcomes, with a graceful fallback to the Jira REST API so the panel
still renders when Teamwork Graph is unavailable. A project dashboard ranks every
epic by score. A Rovo agent answers "is this epic ready to ship?" in chat, and the
same three tools are exposed over MCP for external agents.

Demo: SHIP-12 scores 86 (Ready) while SHIP-27 scores 34 (Not ready) — same project,
same data model, opposite answers, each with evidence you can click into.

## How it meets the technology requirement

Built on Atlassian Forge (manifest.yml, Custom UI, Node.js 24 runtime). Integrates
with Jira (jira:issuePanel, jira:projectPage), Confluence (decision pages),
Teamwork Graph (curated
GraphQL reads: issues, statuses, comments, users, pages, projects, teams, goals)
and Rovo (rovo:agent + 4 rovo:action functions, exposed again via rovo:mcp).
Pull requests are read live from the GitHub API (Jira dev-status is never
called — it 401s for every Forge token).

## Testing instructions (for judges)

1. Open the installation link: https://developer.atlassian.com/console/install/cc9d2c11-d724-4221-b7a9-6d7ff4a09686?signature=AYABeNeizvNcIAvIwTVD7tmsFXMAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB8OwMalr%2F2HUuFX7rRsZ3dwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLLbCjgr97r9t%2Fp3LgIBEIA7sG%2BiYgVLezvH%2F0BKZct5ilcPARXwH1oSdZMYMtahUGkLhUMM3j2AI8TQjRItvWplPC8tjODZnpSOSMsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH7IgIfmXL6tG7oSDGCDYCNAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM%2BsUnXzQXKG3qNgUUAgEQgDsrGR7Pe3So%2ByTupI88qP2cLHlvnU6%2FCtgdQTVJDO4%2Fc%2FAx0RmMZ83sUtNdYmLULDBPnzf1p%2B6zGKJBgwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZiEsZY1qHvkclMM%2FrhgF1MAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzgTvbO4Yjgq64MfdwCARCAO0hwGh%2F2jcdvHwc0KTu%2BCFPAg8Frd9Mh6gAHHreG6RQL1naiYQ6VZ3cOj5VTap5gJEeLAW0y0JdrXBn6AgAAAAAMAAAQAAAAAAAAAAAAAAAAADIWHLtr9%2F3borbF9dbRDev%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADILUcmtlrtsB3CrkivKU6Sbm%2B1I9ZjBp5yXDRbZXmyNi%2BLWrIo0VEeiogEwzdFTzobdG2y6XKRpT4sxlzkkfWhaJZ0%3D&product=jira
2. Install on a Jira site (org admin approves the Teamwork Graph scopes).
3. Open any epic — the ShipCheck panel shows the score and checklist.
   Or use the demo project from docs/DEMO-SEED.md: SHIP-12 (≈86, Ready),
   SHIP-27 (≈34, Not ready). The demo project can be seeded with
   `npm run seed` (scripts/seed-demo.mjs) or built by hand in minutes.
   If the site is empty, the panel's "View demo data" button renders the same
   two epics from bundled fixtures, clearly labelled as sample data.
4. Open the ShipCheck project page for the ranked dashboard.
5. In Rovo Chat ask: "Is SHIP-27 ready to ship?" and "What is blocking SHIP-12?"
   (Rovo needs a paid plan; on a free site the panel runs in Jira-only mode
   and says so — same scores, same checklist.)

## How it was built

Atlassian Forge (Custom UI, React + Vite frontend, Node.js 24 runtime), Jira
REST API, Teamwork Graph (curated GraphQL), Rovo agent + MCP. The scoring model
is a plain published formula in `src/scoring.js` — no black box. Development was
AI-assisted (Muse). Kiro was not used to build ShipCheck.

## Video

- Public YouTube link: https://www.youtube.com/watch?v=mAbREqXRxfk (2:04, public, channel Fitry Aldy18, uploaded 29 Nov 2026; full script in
  docs/VIDEO-SCRIPT.md, target 3:45)
- Shows: panel on SHIP-12 and SHIP-27, dashboard, demo mode (bundled fixtures, labelled DEMO DATA). Rovo/MCP section cut in this cut — video states Jira-only mode (Rovo needs a paid plan).

## Links

- Installation link: https://developer.atlassian.com/console/install/cc9d2c11-d724-4221-b7a9-6d7ff4a09686?signature=AYABeNeizvNcIAvIwTVD7tmsFXMAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB8OwMalr%2F2HUuFX7rRsZ3dwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLLbCjgr97r9t%2Fp3LgIBEIA7sG%2BiYgVLezvH%2F0BKZct5ilcPARXwH1oSdZMYMtahUGkLhUMM3j2AI8TQjRItvWplPC8tjODZnpSOSMsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH7IgIfmXL6tG7oSDGCDYCNAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM%2BsUnXzQXKG3qNgUUAgEQgDsrGR7Pe3So%2ByTupI88qP2cLHlvnU6%2FCtgdQTVJDO4%2Fc%2FAx0RmMZ83sUtNdYmLULDBPnzf1p%2B6zGKJBgwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZiEsZY1qHvkclMM%2FrhgF1MAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzgTvbO4Yjgq64MfdwCARCAO0hwGh%2F2jcdvHwc0KTu%2BCFPAg8Frd9Mh6gAHHreG6RQL1naiYQ6VZ3cOj5VTap5gJEeLAW0y0JdrXBn6AgAAAAAMAAAQAAAAAAAAAAAAAAAAADIWHLtr9%2F3borbF9dbRDev%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADILUcmtlrtsB3CrkivKU6Sbm%2B1I9ZjBp5yXDRbZXmyNi%2BLWrIo0VEeiogEwzdFTzobdG2y6XKRpT4sxlzkkfWhaJZ0%3D&product=jira (didapat 29 Nov 2026 15:35 WIB, Sharing with anyone, product Jira)
- App ID: cc9d2c11-d724-4221-b7a9-6d7ff4a09686. Deployed to production + installed on Jira and Confluence at aldyfitry67.atlassian.net (Jira installation ID 0a05adf4-55bb-441c-b2f2-39a82475db77).
- Source: https://github.com/HasanAsgap/shipcheck (public). Local docs: README.md,
  docs/DEMO-SEED.md, docs/DEPLOY-HANDOFF.md, docs/VIDEO-SCRIPT.md
