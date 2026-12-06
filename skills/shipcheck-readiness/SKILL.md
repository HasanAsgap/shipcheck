---
name: shipcheck-readiness
description: Audits a Jira work item or release for ship-readiness with a deterministic 0-100 score, hard gates, and a what-if simulation — before approving, merging, or releasing.
---

# ShipCheck Release Readiness Protocol

Use this skill whenever a developer, tech lead, release manager, or external coding agent (via Atlassian MCP) needs to verify whether a Jira work item is truly safe to ship.

## When to Invoke
- Before approving a pull request, merging a release branch, or moving a Jira issue to Done/Released.
- When triaging hidden blockers, missing test evidence, unreviewed PRs, or open child work on an epic.
- When a release verdict is disputed — re-score it and simulate the fixes instead of arguing from memory.

## Tools (ShipCheck MCP server)
- `get-readiness` — 0-100 score, band, hard gates, top findings for one issue key.
- `list-blockers` — every linked blocker with key, summary, status, priority and deep link.
- `list-missing-context` — everything that is missing (tests, PR approvals, checks, decision links, goals).
- `simulate-what-if` — re-score under stated assumptions (resolve blockers, approve PRs, fix checks, link a decision page, add test evidence).
- `get-release-readiness` — release roll-up for one project: every fixVersion with its worst epic score and band, plus the scored epics; pass a version name to score one release alone.
- `request-reviewer-approval` — asks a second person to review a work item before it can ship: records a pending approval request and posts a comment on the issue naming the reviewer, the score and the open critical blockers. Pass `reviewerAccountId` to ask someone specific, or leave it empty to ask the top person from the "Who to ask" shortlist. The request NEVER approves anything by itself — the reviewer approves in the Jira panel, and the approval expires if a new critical blocker appears or the score drops. Reviewer Mode must be enabled for the project first; the epic's assignee can never be the reviewer.
- `cut-open-children-to-version` — moves an epic's OPEN child issues to a fixVersion and re-scores live (the What-If cut as a real write: cutting SBOX-1's 3 open children to "1.0" moves it 89 → 95). Dry run by default: call it once with no flags to get the preview (children, target version, score before/after) and write nothing; only then call it again with `dryRun: false` AND `confirm: true` to execute. Pass `childKeys` to cut only named children, or leave it empty to cut all open children; pass `targetVersion`, or leave it empty for the project's single open version ("1.0", created, when the project has no versions). `restore: true` undoes a cut. The cut is announced on the epic with a key-only audit comment.

## Standard Operating Sequence
1. **Score first, never guess.** Call `get-readiness` with the exact issue key (e.g. `SHIP-27`). Never state a score, band, or verdict without running the tool.
2. **Read the gates, not just the score.** Bands: score >= 80 `Ready`, >= 50 `At risk`, < 50 `Not ready`. A Highest/Critical-priority open blocker is a hard gate that forces `Not ready` no matter the score; any other open gate caps `Ready` down to `At risk`. Report the gate and the blocker key that triggered it.
3. **List what is missing.** Call `list-blockers` and `list-missing-context` and report each finding with its evidence and its next action. Cite real issue keys, PR identifiers, and check names from the tool output — never invent them.
4. **Simulate the fix before promising a date.** Call `simulate-what-if` with at least one assumption (e.g. `resolveBlockers: "SHIP-40"`, `approvePRs: "pr-9"`). Report before/after score and band. Example from the demo data: resolving SHIP-40 moves SHIP-27 from 34 (`Not ready`) to 57 (`At risk`). Live example (real Jira data, SHIP-1, baseline 49): resolving SHIP-5 moves SHIP-1 from 49 (`Not ready`) to 64 (`At risk`), delta +15, critical-blocker gate clears.
5. **Roll up to the release before promising a date.** Call `get-release-readiness` with the project key (e.g. `SHIP`) to see every fixVersion with its worst epic score and band — a release is only as ready as its least-ready epic. Pass `version` (e.g. `"2.4"`) to score one release alone. Report the worst epic per version, not the average.
6. **Close the loop with the human.** A `Not ready` verdict is a NO-GO: name the single highest-leverage fix (the one with the biggest simulated gain) and who owns it. Do not approve, waive, or override a hard gate on your own — a human decides.
7. **Ask for the second pair of eyes — never approve for them.** When a release needs a second-person approval, call `request-reviewer-approval` with the issue key (and a `reviewerAccountId`, or leave it empty to ask the top person from the "Who to ask" shortlist). Report who was asked, the score at request time, and the comment id. The request is only a request: the reviewer approves in the Jira panel, and the approval expires if a new critical blocker appears or the score drops. If the tool errors that Reviewer Mode is not enabled, say so and stop — do not invent an approval.
8. **Cut scope only as a guarded two-step, never in one call.** When the what-if shows that deferring open children to the next version lifts the score (e.g. SBOX-1 89 → 95), first call `cut-open-children-to-version` with NO flags to get the dry-run preview and report the children, the target version and the before/after score. Only after the human confirms, call it again with `dryRun: false` and `confirm: true` — and then re-score with `get-readiness` to verify the live score matches the preview. If the live score does not match, say so and do not claim the cut worked. A cut can be undone with `restore: true` (same two-step guard).

## Grounding Rules
- Every number in your answer must come from a tool call in this conversation. If a tool returns an error (e.g. the issue does not exist), say so and stop — do not fall back to a guessed score.
- Issue keys are case-insensitive but must be exact. If the key is unknown, ask for it instead of guessing.
- The score is deterministic: same Jira state, same score. If the score changed since the last check, something in Jira changed — find what changed via `list-blockers` / `list-missing-context` before explaining the delta.
- If a tool note says PR links were found but their review status is unknown (e.g. "1 PR link(s) found on the issue — review status unknown (GitHub API: rate-limited)"), the PR checks are UNKNOWN — do not report "0 PRs" as if there were no pull requests. Say the PR state could not be read and name the note.
- A pull request reported with state UNKNOWN came from a remote link on the issue (the PR exists and is linked, but its review state was never verified). Never call it "open", "unapproved", or "failing" — say "linked, review status unknown".
- Scores may use the project's own weights and bands (get-readiness returns `config.customized`). Never assume the default weights (blocker 15, Ready ≥ 80) when explaining a score — read `config` first.
- A project may also enforce the gate with the ShipCheck ship-gate workflow validator: in block mode it refuses the Done transition while a Highest/Critical blocker is still open. In note mode it allows the transition and records the override in the Forge log + last-run marker as the audit trail (the validator has no write scope, so the admin records the reason as a comment on the epic manually). The validator never overrides a human — a project admin changes its mode (off/warn/note/block).
