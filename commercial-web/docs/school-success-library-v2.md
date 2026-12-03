# School Success Library v2 (pre-primary first): architecture note and migration proposal

**Status: design approved by the owner on 3 December 2026 (simpler teacher screens, §2 and §4; answers in §12). The schema, the pilot data copy and each release still need separate approval. Documentation and SQL proposals only.** Nothing here has been run against any database, and no app code has changed. Building it, the schema, the pilot data move, each release and any rollback each need the owner's approval separately.

Read first: [`../CLAUDE.md`](../CLAUDE.md) (two programmes, safety rules) · [Library pilot (live)](school-success-library-pilot.md) · [Teacher direction: `prototypes/library-lessons-simple.html`](prototypes/library-lessons-simple.html) (approved simpler screens; earlier version `prototypes/library-lessons.html`) · [Admin and data model: `prototypes/library-v2.html`](prototypes/library-v2.html) · [Decision log, 1–2 December](school-success-decision-log.md).

Sources: this note keeps the storage and safety design of the Codex draft (PR 75, closed without merging when the owner moved this work to Claude Code), and makes the five changes asked for in the Claude review on that PR: Activities are lesson plans; Use in my plan and Plan whole group; the first prototype's teacher navigation; Story and Rhyme stay available on the projector; rebased on the 2 December docs.

The Library stays inside **School Success** only. It uses School Success schools, teachers, classes, students and the existing `actor(req)` checks (Super Admin, consultant, PIN-verified teacher session). Nothing is joined to Vision literacy (no shared IDs, rosters, memberships or `success_school_mappings`).

---

## 1. In one page

| Who | What changes | What stays the same |
|---|---|---|
| **Teacher (pre-primary)** | Activities tab lists **ready lesson plans**, one per class, each with **View plan**, **▶ Teach this lesson** and **📅 Use in my plan**; **Plan whole group** fills one class per school day | Book cover → **group picker** ("Group 2 · E e ▾") → tabs **Contents · Videos · Activities · Group check**; pages, page icons, teacher strip, projector, letter and group checks, re-check, Class progress, Student 360° |
| **Super Admin** | Books built from **chapters → optional topic → sections → blocks**, plus **lessons**; each block can be switched **off**; curriculum tags; **Excel upload and an editor** both into a draft; publish with a **what changed** list; book access per school | Draft → numbered versions that never change |
| **Reports** | A plan made from the Library is still an ordinary lesson plan, so Lesson reviews, Teacher 360° (planned-day counting), School 360° and PDFs **need no change** | Everything |
| **Data** | Eight new Library content tables (proposal, §9); Library-plan links as append-only rows in the existing `success_entries` table | `libraryChecks:*`, `students:*`, `libraryPilot`, `teacher_records`, R2 originals: untouched |

---

## 2. Teacher flow (the first prototype, kept)

Grade → shelves (**Digital Books**, Additional Material, E-Books) → book → **picker for one chapter at a time** → chapter tabs → section page.

| Template | Chapter label | Picker shows | Tabs (labels set by the template) |
|---|---|---|---|
| **Phonics** (LKG/UKG Reading, Writing) | Group | "Group 2 · E e ▾", letters grouped by Group | Contents · Videos · Activities · **Group check** |
| **Chapter-based** (NCERT-style) | Lesson or Chapter | "Lesson 4 · Plants around us ▾" | Contents · Videos · Activities · **Quiz** |
| **Custom** | Group / Lesson / Chapter (chosen) | as chosen | as chosen |

**Tabs are generated from the content**, never typed twice:

| Tab | Shows | Built from |
|---|---|---|
| Contents | Topics and sections with something to show, in book order | nodes + enabled blocks |
| Videos | Enabled video and audio blocks | video/audio blocks |
| **Activities** | **Lesson cards** (one per class), then **Plan whole group** | **lessons** (§4) |
| Group check / Quiz | The chapter check (today's Group check screen for Phonics) | check blocks + question banks |

A tab, button or icon with nothing behind it is not shown. A teacher never sees an empty button.

Pages, page icons (sound, video, doodle), find-it, blends, tracing and four lines, the teacher strip, the projector, flashcards full screen, letter checks, group check, re-check, Class progress and Student 360° behave as in the live pilot and the first prototype (https://claude.ai/artifact/RGDBXA3LsyRhcdbHkd6bFk).

**Simpler teacher screens (owner decision, 3 December 2026; prototype `prototypes/library-lessons-simple.html`):**
- A dark **Continue** bar above the tabs: "Next for LKG A · Period 2 · Learn E e + Big E ▶ Continue". It opens today's Library lesson if the teacher's plan for today came from the Library; otherwise the next lesson after the one the class last finished.
- All four tabs fit on a phone (no "Group che…" cut-off).

---

## 3. Content model

```text
Book version (title, grade, stage, template, shelf, chapter label)
└── Chapter          e.g. Group 2  /  Lesson 4
    ├── Topic        optional, one level only, e.g. Letter E
    │   ├── Section  the page, e.g. Learn · Find and Read · Big letter · Small letter
    │   │   ├── ordered blocks
    │   │   └── question bank
    │   └── Lesson   one class, e.g. "Learn E e + Big E"   ← new compared with PR 75
    └── Section / Lesson can also sit directly under the chapter
```

- **Stable keys.** Book, node, block, lesson and question keys stay the same across versions when renamed or moved. A plan, check or link records the version number and keys it used.
- **Stage.** LKG/UKG → `pre_primary`; Class 1+ → `primary`. Set from the grade, stored on the version.

### Blocks

Text, reading, image, audio, video, activity (Match, Choose, Fill in, Tap to find; `teacher_led` only for migrated pilot text), worksheet, flashcards, story, rhyme, puppet, check, teacher note.

Every block has: **on/off** (off = kept in the draft, never shown), **placement** (page or teacher strip), **audience** (class + teacher, or teacher only), tags. A block that is on but empty is not shown; a block marked required but empty stops publishing.

### Placement is not privacy (change from PR 75)

Placement says *where the teacher finds it*. Audience says *whether children may see it*. Kept apart so the pre-primary projector keeps working as today:

| Item | Pre-primary placement | Audience | On the projector |
|---|---|---|---|
| Story, rhyme | Teacher strip | Class + teacher | **Yes, when the teacher taps Story / Rhyme** (as in the live pilot) |
| Summary video, flashcards | Teacher strip | Class + teacher | Yes, when tapped (flashcards full screen) |
| Puppet cues, activity/game instructions | Teacher strip | Teacher only | No |
| Check & answers, marks, children's names, teacher notes | Teacher strip / check screens | Teacher only (always) | **Never** |
| Picture words, find-it, blends, tracing | Page | Class + teacher | Yes |
| **Primary books** | Inside the page, in authored order | per block | class-safe blocks only |

The projector, QR simple view and student edition are built on the server from a **class-safe list before anything is sent or any media link is signed**: off blocks, teacher-only blocks, answer guides, check marks and rosters are never in the response. Teacher notes and check blocks are teacher-only by rule (enforced in the database and on the server).

### Curriculum tags

From one reviewed School Success list: NCF curricular goals and competencies (e.g. CG9 → C9.3) with edition, NCERT book/chapter/page with edition, learning outcomes, skills, optionally SDG. Chapters, topics, sections, blocks, lessons and questions can be tagged. A published version keeps a copy of each tag's code and label. Tags record coverage, not learning.

---

## 4. Lessons: Activities as ready lesson plans

A **lesson** is one class. It belongs to a chapter or topic and has:

| Part | Content | Notes |
|---|---|---|
| Title, minutes | "Learn E e + Big E", 35 | |
| **Plan: the portal's six fields** | Why – learning objective · Teaching-learning materials / resources · Teacher activity – how · Student activity · Practice & apply · Review / next step | Exactly the keys of `reflectionPrompts` in `lib/school-success/teacher-flow.js` (`objective, materials, teacher, student, practice, review`), each at most 800 characters (`reflectionSectionLimit`) |
| **Timed steps** | e.g. Revision 5 · Story with puppet 6 · Song & action 5 · Picture words 6 · Writing 8 · Letter check 5 | Each step: title, minutes, what to do, optional page/block to show |
| **Resources** | Links to its blocks: story, rhyme, action video, flashcards, puppet, game | Same blocks as the page; one source, no copies |
| **Pages** | e.g. Reading Book p.12 · Writing Book p.12 | A lesson can point to sections in a companion book (Reading + Writing) |
| **Check** | Letter check (Sound / Read / Write) or section/group check | The last step of Teach this lesson |

Lesson card in **Activities** (simpler, approved 3 December): title, "35 min · 6 steps · Check: Sound", **Plan ›** (tap the card to read the plan), and two big buttons **▶ Teach** and **📅 Add to plan**; status underneath ("✓ Taught · letter check saved"). Resource chips (story, rhyme, puppet…) are shown inside the plan and the Teach steps, not on the card, so two lessons fit on one screen.

### View lesson plan
The six fields, the steps, the resources (teacher only), then **Teach this lesson** and **Use in my plan**.

### ▶ Teach this lesson
Step by step with step dots and a timer; **Show on class screen** shows only class-safe content; the last step is the letter check; **Finish lesson** saves the check, then offers 📷 Add evidence now. This is today's Teach mode, with the steps read from the lesson instead of being generated in code.

### 📅 Use in my plan (button: "Add to plan")
1. The teacher picks **day** (Tomorrow, next school days, pick date) and **period** (1–7 or Extra). Class (their class for this book), subject (**Phonics / Literacy** for Phonics books; set per book otherwise) and **Regular** are filled in.
2. The app fills one period of the Daily plan: *Lesson number and topic* = "LP E · Learn E e + Big E", and the six fields from the lesson, shown folded as **"✅ Plan filled: 6 of 6 parts · Edit"** so Submit is visible without scrolling. **Every field stays editable** (Edit opens them). A blue line shows "📚 From Library · Reading Book · Group 2 · E · v2".
3. The teacher saves through the **existing save path**. The saved plan is an ordinary lesson record with the same six headings in the plan text, so Lesson reviews, Teacher 360° / School 360° (counted by planned day), Read plan in class and lesson PDFs **need no change**.
4. **Where the Library reference is stored.** Not in the plan text (that would change how reviews and PDFs read it) and not in a new `teacher_records` column (no change to that table). After the plan saves, the app adds one **append-only row in `success_entries`**, the same pattern as day status:
   - `kind` = `library-plan-link`, `id` = `library-plan-link-<submissionId>-<period block id>`; insert-if-absent (retries make one row).
   - payload: `{teacher, bookId, version, chapterKey, topicKey, lessonKey, filledDigest}`, where `filledDigest` = SHA-256 of the six fields as filled.
   - The server checks the teacher's session and that the submission belongs to that teacher and school before writing. No children's details. Audited as `library-plan-linked`.
5. **"From Library · edited"** (owner decision, 3 December): when the saved plan's six fields no longer match `filledDigest`, the tag reads *edited*. Shown on the teacher's Recent lessons and on the reviewer's lesson screen; PDFs unchanged in the first release.

### 📅 Plan whole group
- From a chosen start day and period, one lesson per **school day** (Monday–Saturday) in book order, then the group check.
- Days the teacher has marked **absent, exam, holiday or vacation** in day status (`NO_PLAN` in `lib/school-success/day-status.js`) are skipped and shown as skipped. A day where that period is already planned is flagged so the teacher can pick another period.
- The teacher can change any day before **Save as plans**. Each day is saved as its own Daily plan through the same path as Use in my plan, each with its own link row. Saving is one plan at a time with its own submission id, so a retry never duplicates and a stopped save can continue.
- At most 20 classes at once (Group 2 = 14 classes + group check).

---

## 5. Book templates

| Template | Defaults (editable in the draft) |
|---|---|
| **Phonics** | Chapter = **Group**; topic per letter/sound; sections Learn, Find and Read (Reading) or Big letter, Small letter (Writing); two lessons per letter (Learn → check Sound; Find and Read → check Read, Write); a group check per group |
| **Chapter-based** | Chapter = **Lesson** or **Chapter**; optional topics; sections such as Warm up, Read and enjoy, New words, Practice; lessons per section or topic; Quiz per chapter; NCERT mapping |
| **Custom** | Chosen label, sections, lessons and check skills |

A published version keeps the template settings it was drawn with.

---

## 6. Super Admin: drafts, Excel, editor, publishing, access

### Excel bulk upload (into the draft)
One `.xlsx` per book, plus a media zip when rows name files. Four sheets, each row with a stable key:

| Sheet | Columns |
|---|---|
| `Structure` | key, type (chapter/topic/section), title, parent key, order, tags |
| `Blocks` | key, section key, order, type (+ activity type), title, on/off, placement, audience, content, media file or https video link, tags |
| `Lessons` | key, parent key, order, title, minutes, objective, materials, teacher, student, practice, review, steps (`title | minutes | what` per line), resources (block keys), pages (section keys), check type, check skills, tags |
| `Questions` | key, section key, order, type, prompt/options, answer or rubric, on/off, skill, competency codes |

Checked in full on the server **before anything is saved**: headings, required cells, unique keys and order, parents and references (a lesson's resources must be blocks of the same book), template and audience rules, six-field lengths, tag codes, media files (type, size, checksum, safe paths), https links, no formulas. Every problem is listed by sheet and row with a summary of what would change; one blocking problem saves nothing. Media are uploaded only after the check passes and are linked when the draft saves.

### Editor
Same checks and same draft. Add and order chapters, topics, sections, blocks and lessons; switch blocks on/off; set placement, audience and tags; write the six lesson fields and steps; manage questions; **preview as teacher and as projector**. If two people edit at once, the second save is refused with "reload" (draft revision).

### Publish
Super Admin only, with a **what changed** list (added, removed, moved, switched on/off, changed: nodes, blocks, lessons, questions, tags, media) stored with the version. Publishing freezes the version; later edits start a new draft from it. Choosing an earlier version as current is audited. Old plan links still open the version they used.

### Book access
- `libraryPilot` stays the outer switch (pilot on for this school and teacher).
- Each book then has a rule per school: **Off · all teachers · chosen teachers** (setting `libraryAccess:<bookId>`). The two migrated pilot books start on **"same as pilot"**, so nobody gains or loses access on day one.
- Checked on the server for every book, version, media and check request. Consultants read published books for their schools. School leaders: no Library access (as today).

---

## 7. Checks and results

- **No change in the first steps.** Letter checks, group checks, re-checks, scores (✓ 100, ~ 50, ✗ 0), `libraryChecks:[school,class,book]` rows and Student 360° stay exactly as they are and keep reading the same keys.
- Teacher-led marking stays: everyone starts Secure, the teacher marks only children not secure.
- **Later, separate approval:** question banks per section, and an append-only check history (today's rows keep 5 corrections and 12 history lines). Proposed as insert-only rows under their own key prefix, written together with today's row in one server-side transaction. Not part of the first PRs.

---

## 8. Moving the live pilot (LKG Reading Book and Writing Book)

| Today | Becomes |
|---|---|
| `libraryIndex` | `library_books` (same book ids, same version numbers, same current version) |
| `libraryBook:<id>:v<n>` | one published version each; `:draft` → the draft |
| Group n | chapter "Group n" |
| Letter (E) | topic "E e" (letter, action, words, blends kept) |
| Sections learn / find / big / small | sections, same names and page numbers |
| story, rhyme, puppet, activity, game, check_* , videos | blocks with today's placement and audience (story and rhyme: strip, class + teacher) |
| Teach steps generated in `library-checks-ui.jsx` (`teachSteps`) | **lessons** "Learn E e + Big E" and "Find and Read E e + Small e" per letter, steps copied from what the code generates today; six plan fields drafted from the letter's data and **shown to the owner for approval before publishing** |
| `libraryChecks:*`, `students:*`, `libraryPilot` | **unchanged, not copied** |

**Steps (each one needs its own go-ahead):**
1. **Rehearse** on a local or staging database with synthetic books: schema, import, parity checks, rollback.
2. **Inventory (read only):** count rows and record content digests of the pilot settings; back up those rows and the media list privately. No names in any report.
3. **Schema:** apply the additive SQL (§9). Nothing reads the new tables yet. The live site is unaffected.
4. **Copy content:** import each published version in order, then the draft. Re-running checks digests and skips; a mismatch stops for review. Source rows are never changed or deleted. Pause publishing of the two pilot books during this window (teachers keep reading and checking).
5. **Parity:** for every version, the reader output from the new tables must match today's (pages, order, buttons, videos, strip, projector, Teach steps), and checks and Student 360° must give the same numbers. Tested with allowed, excluded and other-school teachers.
6. **Switch reads for one school**, chosen by the owner, with a per-school setting (default: old path). Then widen.
7. **New teacher screens** (lesson cards, Use in my plan, Plan whole group) switched on per school after their own approval.

**Rollback.**
- *Reads:* set the school back to the old path; old rows were never touched, and checks and rosters were always written to the same keys, so nothing needs replaying.
- *Teacher screens:* switch off per school; plans already saved stay ordinary plans; link rows stay (harmless).
- *Schema:* `library-v2-rollback.sql` drops only the new tables. **Destructive; only with approval**, after reads are back on the old path, new writes stopped and new content exported. R2 objects and settings rows are never deleted by it.

---

## 9. Storage proposal

[Forward SQL](../migrations/proposals/library-v2.sql) · [Rollback SQL](../migrations/proposals/library-v2-rollback.sql). Additive only. Tested by Claude on an empty local PostgreSQL 16 database (create, guard triggers, rollback); **never run on Supabase**.

| Table | Holds |
|---|---|
| `library_books` | book id, current published version |
| `library_versions` | draft or published version: title, grade, subject, shelf, template, stage, chapter label, template settings, what-changed list, draft revision, published at/by |
| `library_nodes` | chapters, topics, sections (key, parent, order, title, details) |
| `library_blocks` | blocks (section, order, type, title, on/off, **placement**, audience, content) |
| `library_lessons` | **new**: lessons (parent chapter/topic, order, title, minutes, **six plan fields**, steps, resource block keys, page section keys, check, on/off) |
| `library_questions` | question bank per section (prompt, private marking guide) |
| `library_tags` | curriculum tags on a node, block, lesson or question, with edition and a copy of the label |
| `library_media` | R2 object per block slot: key under `library/v2/`, SHA-256, type, size, alt text |

- **Published versions never change:** database triggers refuse any update or delete of a published version or its rows; content can be written only into a draft, and the draft row is locked during a write so publishing cannot race it.
- **Rules in the database:** teacher notes and checks are teacher-only; plan fields at most 800 characters; one draft per book; keys and order unique; parents in the same version.
- **Security:** RLS on with **no** client access; only the server (service role) reads and writes, after the School Success checks. Signed media links only for what the person may see; never stored or logged.
- **R2:** new objects at `library/v2/<book>/<sha256>`, never overwritten; existing objects kept.

---

## 10. Build plan after approval (one PR each, each usable)

| PR | Outcome | Needs DB? |
|---|---|---|
| 1 | **Lessons in today's pilot:** Activities as lesson cards with View plan, Teach this lesson, **Use in my plan** and **Plan whole group**, plus the `library-plan-link` rows; lesson text from today's book rows (letter data + the generated steps) | No (uses existing `success_entries`) |
| 2 | Schema + importer + parity read path; one school reads the pilot books from the new tables | **Yes**: schema approval |
| 3 | Editor + publish with what changed + book access | Yes (tables from PR 2) |
| 4 | Excel (4 sheets) + media zip into the draft | Yes |
| 5 | UKG and new books; on/off, placement and tags in use | Yes |
| 6 | Question banks and check history | Yes, separate approval |

PR 1 gives teachers the agreed lesson flow on the live pilot books without waiting for the migration.

---

## 11. Risks

| Risk | How it is handled |
|---|---|
| Library plan breaks reports | It is saved as an ordinary plan through the existing path; link kept outside the plan text |
| Whole-group save half done | One plan per request, each idempotent by submission id; the screen shows which days saved |
| Day status changes after planning | Plans stay ordinary and editable; the planner already shows the day status |
| Content differs after the move | Parity checks per version before any school switches; old path kept |
| Child-visible leak on projector | Class-safe list built on the server before sending or signing; teacher notes and checks teacher-only in the database |
| Large book / slow import | Full server check first; limits on rows, file sizes and media count |

---

## 12. Owner decisions

**Answered on 3 December 2026:**
- **Design and PR 1: approved, with the simpler teacher screens** (Continue bar, short lesson cards with Teach / Add to plan, all tabs visible, plan shown as "6 of 6 parts · Edit").
- **Edited Library plans:** keep the tag, shown as "From Library · edited".
- **Plan whole group:** Monday–Saturday school days, skipping days marked absent, exam, holiday or vacation in day status; the group check on the last day; every day changeable before saving.
- **Continue:** today's Library lesson first, otherwise the next lesson after where the class stopped.

**Still open:**

1. **Lesson text for the pilot books:** the six fields for each letter's two lessons will be drafted from the book data for your review. Who approves the wording? Hindi versions now or later?
2. One optional Topic level and the three templates: enough?
3. First activity types (Match, Choose, Fill in, Tap to find): which first? Quizzes teacher-led only for now?
4. Curriculum list: which NCF and NCERT editions to load; SDG now or later?
5. **Separately, when ready:** the schema (§9), the pilot data copy, the first school for the switch. Merge, deployment and any destructive rollback stay separate decisions.
