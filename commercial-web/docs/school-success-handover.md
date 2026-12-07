# School Success: handover for a new Claude session (updated 7 December 2026)

Read `commercial-web/CLAUDE.md` first (two programmes, safety rules). This file is the working context that previously lived only in chat. Start from `docs/README.md` (reading order). Architecture: `school-success-architecture.md`. Features and where their code is: `school-success-features.md`. The full decision history, date by date, is in `school-success-decision-log.md`.

**End of every session (either Claude account):** add the day's decisions to the decision log, update this file's "Released" and "Suggested next step", commit and push. Work in one account at a time and always start from the latest `commercial-staging`.

## How we work
- App: Next.js in `commercial-web/`. Branch `commercial-staging` (never `main`). Vercel project `vision-school-commercial-staging` (team `team_fHHqNVdYsWxTue6yribMawd3`, project `prj_xBPUsY6pGbZYyu7gWao8Q3np2WSm`), live at schoolsuccess.in. Do not touch the separate "consultant" Vercel project.
- Flow for every change: **mock-up first → owner approves → branch from `commercial-staging` → tests + build + browser check → PR**. Merge and deploy **only** when the owner says "release PR N".
- Release: merge with `gh api -X PUT repos/harshitbhargava1997-web/Consultant/pulls/N/merge -f sha=<head> -f merge_method=merge`, then a Vercel production deployment from `commercial-staging` at the merge sha (Vercel connector `create_deployment`, gitSource github, target production); wait ~100 s and check it is READY with the schoolsuccess.in alias. `gh pr create` (GraphQL) is blocked: create PRs with `gh api repos/.../pulls -f title -f head -f base -F body=@file`.
- Local checks: `NEXT_PUBLIC_SUPABASE_URL=https://fixture.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=fixture-anon-key npm run build`, `npx next start -p 3100`, Playwright with mocked `/api/school-success/**` (admin: localStorage `sb-fixture-auth-token`; teacher: `school-success:teacher-session` + `?access=…`). Tests: `node --test tests/*.test.mjs tests/*.cjs` (585 tests, 2 skipped, 0 failing on 7 December).
- Wait for the PR's CI checks ("Unit tests and Next.js build" and the `vision-school-commercial-staging` Vercel check) to finish green before merging. The "Vercel – consultant" check is the separate old project and always fails; ignore it.
- Never: database migrations, destructive DB operations, credential changes, merges without approval; never log tokens, signed URLs or teacher/student details. Owner's email and phone are private.
- Owner writes informally (often voice-typed, sometimes Hindi). Answer plainly; give mock-ups as images or clickable HTML.

## Released (live)
PRs 63–66 Library pilot (pilot switch, students, books/reader, checks, Student 360°) · 67/69/70 training videos (walkthrough + lesson-plan video, resume, no skipping forward, earlier viewers resume at their %) · 68 test fix · 71 Teacher/School 360° count lesson plans by **planned day**, overview groups "Time in the app" vs "Lesson documentation" · 72 School CRM on one page (inline ticket/call updates, archived view, script & WhatsApp card, export) + **pinned schools** saved per account · 73 School health with dates (opens on Today) and a reason under each colour. · 92 teachers **edit / cancel / add a note** to a saved lesson plan (edit up to the lesson day with no review or evidence; cancel with a one-tap reason, never delete; notes always; reviewers see Edited, notes, View changes and cancelled plans). PR 75 (Codex Library proposal) closed without merging. · 94 school link: a phone whose saved teacher name is no longer on the school's list goes back to "Choose your name" (was stuck on "Choose a teacher from this school"); adding a teacher with an email that belongs to another teacher is refused instead of silently replacing them. · 96 Library phoneme master (sound/IPA, review status, lock on approved letters, teacher scripts, Experiential phonics pages, quality checks). · 99 classes up to **Grade 8** (Grades 6–8 subjects, students, Library books). · 100 **review drafts from a chat reply** for the School Success team (copy and paste with the team's own AI subscription, names hidden, no photos or videos, Execution must be confirmed, 1,500-character notes; `school-success-ai-review-drafts.md`) · 101 wording fix for those drafts ("you", day and topic instead of codes, topic/outcome mismatch named). · 103 **weekly principal report**: the team prepares and publishes it (Lesson reviews → Principal report); principals, coordinators and owners read it in a new Report tab; Share on WhatsApp sends the PDF and message together (`school-success-weekly-principal-report.md`). · 104 Teacher 360° combined PDF named and headed for the school and the review period ("School 360 report - <school> - 1 Nov to 30 Nov 2026.pdf"). · 102 docs (report ideas, review drafts note).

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
- Open questions to confirm with the owner: optional Topic level enough?; first activity types; quizzes teacher-led only?; load NCF/NCERT code list?; approve migration proposal; Hindi versions of text; "Continue" follows today's lesson plan, then where the class stopped.

## In review (not merged)
- Academic planner part 1 (`school-success-academic-planner.md`): principal More tab (Day-wise review + Academic planner), staff Academic planner page, teacher More → School calendar and the Home line. PR 105.

## Parked (owner's ideas, not being built)
- Academic planner part 2: planner holidays in report working days; warn on lesson plans for a holiday.
- Monthly 360° redesign: `school-success-report-ideas.md` (mock-up linked there). Start only when the owner asks. (The weekly principal report was built: PR 103.)

## Suggested next step
**Open:**
- Content (book) usage missing from Teacher 360°: likely activity names in the usage file that the portal skips (`school-success-report-ideas.md`, last section). Waiting for the owner to send the activity names from the file.
- Weekly principal report (PR 103): owner to try Share on WhatsApp once on a real phone (not testable in a headless browser).
- Offered, not answered: add the review-draft panel to the lesson-list review pop-up; re-run the Grade 1 B week after PR 101 and check the reply.
- Phoneme master (PR 96) is live. Next: make the Nursery Reading Book's draft use the Experiential phonics pages and enter letter A from the approved prototype (owner approves the wording first). Then PR 2 (Teach mode and plans in the framework's 11 parts, with the IPA) on the owner's go, and the gel/keg question.
Earlier: architecture note + migration proposal for the pre-primary Library (structure, blocks, on/off, teacher strip, Excel upload, editor), for owner approval. No code until approved.
