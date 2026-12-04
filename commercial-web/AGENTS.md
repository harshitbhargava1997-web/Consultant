# Instructions for coding agents (Codex, Claude and others)

This folder is the live app. Work is done with Claude Code (either of the owner's accounts); ChatGPT Codex is no longer used (owner decision, 3 December 2026). These files are the shared memory.

## Read first
1. `CLAUDE.md` in this folder: the programmes and the safety rules. They bind every agent.
2. `docs/README.md`: then the files it lists, in order (handover, architecture, features, decision log, prototypes).

## Working rules
- Start from the latest `commercial-staging`, on a new branch. One agent per branch at a time.
- Show the owner a mock-up before building a feature. Then branch, test (`node --test tests/*.test.mjs tests/*.cjs`), build, check in a browser, and open a pull request into `commercial-staging`.
- Merge, deploy, change the database, or change credentials **only when the owner explicitly says so** (for releases: "release PR N").
- When reviewing another agent's pull request, report findings on the pull request; do not push to its branch unless the owner asks.
- Never claim a test, review or check that did not actually happen.

## Before you finish
Update the docs for whatever changed, then commit and push:
- `docs/school-success-decision-log.md`: the owner's new decisions, with the date and reason;
- `docs/school-success-handover.md`: "Released" and "Suggested next step";
- `docs/school-success-features.md` and `docs/school-success-architecture.md`: when a feature or the system's shape changed.
