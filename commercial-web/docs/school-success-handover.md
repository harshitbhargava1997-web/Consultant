# School Success: handover for a new Claude session (3 December 2026)

Read `commercial-web/CLAUDE.md` first (two programmes, safety rules). This file is the working context that previously lived only in chat. Start from `docs/README.md` (reading order). Architecture: `school-success-architecture.md`. Features and where their code is: `school-success-features.md`. The full decision history, date by date, is in `school-success-decision-log.md`.

**End of every session (either Claude account):** add the day's decisions to the decision log, update this file's "Released" and "Suggested next step", commit and push. Work in one account at a time and always start from the latest `commercial-staging`.

## How we work
- App: Next.js in `commercial-web/`. Branch `commercial-staging` (never `main`). Vercel project `vision-school-commercial-staging` (team `team_fHHqNVdYsWxTue6yribMawd3`, project `prj_xBPUsY6pGbZYyu7gWao8Q3np2WSm`), live at schoolsuccess.in. Do not touch the separate "consultant" Vercel project.
- Flow for every change: **mock-up first → owner approves → branch from `commercial-staging` → tests + build + browser check → PR**. Merge and deploy **only** when the owner says "release PR N".
- Release: merge with `gh api -X PUT repos/harshitbhargava1997-web/Consultant/pulls/N/merge -f sha=<head> -f merge_method=merge`, then a Vercel production deployment from `commercial-staging` at the merge sha (Vercel connector `create_deployment`, gitSource github, target production); wait ~100 s and check it is READY with the schoolsuccess.in alias. `gh pr create` (GraphQL) is blocked: create PRs with `gh api repos/.../pulls -f title -f head -f base -F body=@file`.
- Local checks: `NEXT_PUBLIC_SUPABASE_URL=https://fixture.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=fixture-anon-key npm run build`, `npx next start -p 3100`, Playwright with mocked `/api/school-success/**` (admin: localStorage `sb-fixture-auth-token`; teacher: `school-success:teacher-session` + `?access=…`). Tests: `node --test tests/*.test.mjs tests/*.cjs` (473 tests, 2 skipped, 0 failing at handover).
- Never: database migrations, destructive DB operations, credential changes, merges without approval; never log tokens, signed URLs or teacher/student details. Owner's email and phone are private.
- Owner writes informally (often voice-typed, sometimes Hindi). Answer plainly; give mock-ups as images or clickable HTML.

## Released (live)
PRs 63–66 Library pilot (pilot switch, students, books/reader, checks, Student 360°) · 67/69/70 training videos (walkthrough + lesson-plan video, resume, no skipping forward, earlier viewers resume at their %) · 68 test fix · 71 Teacher/School 360° count lesson plans by **planned day**, overview groups "Time in the app" vs "Lesson documentation" · 72 School CRM on one page (inline ticket/call updates, archived view, script & WhatsApp card, export) + **pinned schools** saved per account · 73 School health with dates (opens on Today) and a reason under each colour · 78 Library lessons: lesson cards (Teach / Add to plan), Plan whole group Monday–Saturday, Continue, "From Library · edited" link rows (no schema change) · 79 Teacher 360° / School 360° lesson records: "📚 From Library" / "· edited" tags, line in the opened lesson, "From Library" figure (staff only).

## Teacher walkthrough video (Hindi)
Recorded sentence by sentence so voice and screen stay in sync: one Sarvam TTS clip per sentence (bulbul:v3, speaker `neha`; key added by the network proxy, never stored), Playwright records each sentence's action while it plays, ffmpeg composes. Scripts were in the session scratchpad and are not in the repo; rebuild from this description if needed. Changing the YouTube link resets everyone's progress (progress is per video id) and teachers must watch the new one at sign-in.

## Library: decisions so far (next work)
- **Focus first: pre-primary (LKG/UKG).** Pre-primary keeps story, rhyme, puppet, activity and check in the **teacher strip**; for primary classes these go **inside the book page** itself.
- Structure for every book: **Book → Chapter (named by the book: Group / Lesson / Chapter) → optional Topic → Sections → ordered content blocks**. Book templates: Phonics, Chapter-based (NCERT), Custom.
- Blocks: text, reading, image, audio, video, activity (Match, Choose, Fill in, Tap to find), worksheet, flashcards, story, rhyme, check/quiz, teacher note. Each block: **on/off** (off = kept but hidden; teachers never see empty buttons), **who sees it** (class + teacher / teacher only), **tags**.
- Chapter tabs Contents · Videos · Activities · Quiz/Check are **generated from the blocks** (no double entry).
- Curriculum tags from one official list: NCF curricular goals/competencies (e.g. CG9: C9.3), NCERT chapter mapping, learning outcomes, skills, SDG.
- Checks/quizzes become a question bank per section; teacher-led marking (only non-secure children marked), as today.
- Two ways in, both to the **draft**: Excel bulk upload (sheets Structure / Blocks / Questions + media zip, checked before saving) and a Super Admin editor. Draft → published versions that never change, with a "what changed" list; per-school book access.
- Storage: current pilot uses settings rows; scaling needs proper tables (`library_books`, `library_nodes`, `library_blocks`, `library_questions`, `library_tags`, `library_versions`, `library_media`) and R2 media under `library/`. **This is a migration: write a proposal with rollback and get owner approval before any change.**
- Prototypes: `docs/prototypes/library-lessons.html` (current teacher direction: first prototype's flow + Activities as ready lesson plans with Teach this lesson / Use in my plan), `docs/prototypes/library-v2.html` (admin and data model), `docs/prototypes/library-v1-switches.html` (on/off switches). Owner's earlier teacher prototype: https://claude.ai/artifact/RGDBXA3LsyRhcdbHkd6bFk. Use other publishers' books only as UX reference, never their content.
- Proposal (2 December): `docs/school-success-library-v2.md`; it supersedes Codex PR 75 (closed, not merged). Lessons get their own table (`library_lessons`); a Library plan is saved as an ordinary plan and its link is an append-only `library-plan-link` row in `success_entries`; block placement (page/strip) is separate from audience (class/teacher), so story and rhyme stay available on the projector.
- Open questions to confirm with the owner: optional Topic level enough?; first activity types; quizzes teacher-led only?; load NCF/NCERT code list?; approve migration proposal; Hindi versions of text; "Continue" follows today's lesson plan, then where the class stopped.

## Suggested next step
1. **Writing Book lesson plans** (mock-up first), in the same pattern as the Reading Book. Every new book uses this pattern.
2. Optional: show the Library tags to leaders (principals, coordinators). This needs owner approval, as it widens their access to `library-plan-links`.
3. Still open from PR 77: Topic level and templates; first activity types; NCF/NCERT editions; schema, pilot data copy and switch approvals. Hindi lesson text waits until next year.

## Earlier note (Library v2 proposal)
The Library v2 architecture note and migration proposal are written: `docs/school-success-library-v2.md` with `migrations/proposals/library-v2.sql` and `library-v2-rollback.sql` (docs-only PR, not merged; SQL tested only on an empty local PostgreSQL, never on Supabase). On 3 December the owner approved the design with simpler teacher screens (`prototypes/library-lessons-simple.html`) and PR 1. Next: build **PR 1**: lesson cards, Teach this lesson, Use in my plan and Plan whole group on today's pilot books, with no schema change. The schema, the pilot data copy and the first school switch are separate approvals.
