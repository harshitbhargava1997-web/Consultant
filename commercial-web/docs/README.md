# Docs: start here

For anyone picking up this project: a person, a Claude session on any account or machine, or ChatGPT Codex. Codex reads `AGENTS.md` (repo root and `commercial-web/`), which points here.

## Read in this order
1. `../CLAUDE.md`: what this app is, the two programmes, the safety rules. Always first.
2. `school-success-handover.md`: how we work and release, what is live, what is next.
3. `school-success-architecture.md`: how School Success is built (code layout, roles, data, media, deploy).
4. `school-success-features.md`: every School Success feature, where its code is, and its detailed note.
5. `school-success-decision-log.md`: the owner's decisions in date order, with the reasons.
6. `school-success-library-v2.md`: the Library v2 architecture note and migration proposal (pre-primary first), awaiting the owner's approval.
7. `prototypes/`: clickable HTML prototypes agreed with the owner (open in a browser). For the Library: `library-lessons.html` is the current teacher direction (Activities as lesson plans); `library-v2.html` shows the admin and data model.

## Keeping these files true
At the end of every working session, on either Claude account:
- add the day's decisions to `school-success-decision-log.md`;
- update `school-success-handover.md` (Released, Next step);
- when a feature is added or changed, update its row in `school-success-features.md` and, if the shape of the system changed, `school-success-architecture.md`;
- commit and push.

Work in one account at a time on the same branch, and start from the latest `commercial-staging`.

## Other notes in this folder
- **School Success feature notes:** `school-success-*.md`, `school360-portfolio.md`, `teacher-360-duration-reports.md`, `teacher-recording-and-lesson-reports.md`, `teacher-topic-and-closure.md` (linked from the feature catalogue).
- **Vision literacy** (the other programme, separate): `vision-overview-school-lifecycle.md`, `vision-teacher-portal.md`.
- **History:** `school-success-integration-audit.md` is an early baseline, not current status. `school-success-release.md` records early releases.
- **Images** (`*.jpg`): screenshots that the notes refer to.
