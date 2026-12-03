# School Success Library pilot

Owner decisions, 30 November 2026. The Library is built inside School Success from scratch. It does not reuse the Vision literacy code, classes, rosters or student records, and it is not joined to them (see CLAUDE.md, "Two programmes, one portal").

Prototypes agreed with the owner:
- Teacher side: book view, letter screen, page icons, teacher strip, projector, QR view, Teach this lesson, letter and group checks, re-check.
- Admin side: Student 360° pilot overview, Class view and Students & pilot, opening on **This month**.

## Delivery plan (one PR each, each usable on its own)

| PR | What | State |
|---|---|---|
| 1 | Pilot switch (Super Admin, per school and per teacher) and Students in User Management | released (PR #63) |
| 2 | Library content model, Super Admin publishing (draft → numbered versions) and the teacher reader (book → group → letter → page, strip, projector) | released (PR #64) |
| 3 | Teach this lesson, letter checks, group checks, re-checks and Class progress / Student 360° in the teacher app | released (PR #65) |
| 4 | Student 360° admin page (Pilot overview, Class, child panel), opening on This month | this PR |

## 1. Pilot switch

- One School Success setting, `libraryPilot`: `{schools: {[school]: {on, teachers: 'all' | [names], updatedAt, updatedBy}}}`.
- Only Super Admin changes it (User Management → Library pilot). Consultants can read the switch for their own schools.
- Per school: every teacher, or chosen active teachers.
- Turning a school off hides the Library for its teachers. Students, checks and results are kept.
- Every change writes an audit row: `library-pilot-on`, `library-pilot-teachers` or `library-pilot-off`.
- `pilotOpen(pilot, school, teacher)` in `lib/school-success/library-pilot.js` is the single check. Every Library route and screen uses it from PR 2 onwards.

## 2. Students (User Management → Students)

- One School Success setting per school: `students:["<school>"]` → `{students: [{id, roll, name, grade, section, archived, addedAt, archivedAt?}]}`.
- **Only** roll number, first name and class are stored:
  - Other spreadsheet columns are ignored.
  - Names with digits, `@` or `+` are refused, so phone numbers and emails can't slip in.
  - Only the first word of a name is kept.
- **Upload:** a CSV with `roll_no, first_name, class`.
  - The upload is checked in the browser first. Each row shows as New / Name update / Already on the list / Not added (with the reason). Nothing is saved until confirmed.
  - The server checks every row again.
  - A child already in the class with the same roll number keeps their record and id. Only a changed first name is updated.
- **Archive and restore:** children are archived, never deleted. A restore is refused if another child now uses the same roll number in that class.
- **Who:** Super Admin, plus consultants for their assigned schools. School leaders are not included in this PR.
- **Audit log:** stores the action and the setting key only, never children's names.
- **Limits:** 2,000 children per school, 500 per upload.
- **Why settings rows and not new tables:**
  - The pilot needs no database migration.
  - Records go through the same compare-and-set store as PINs and the School CRM (`configStore`, three retries on a clash).
  - If the pilot grows beyond a few thousand children per school, the data moves to dedicated tables. That migration would be proposed for approval first.

## 3. Library architecture (PRs 2–4)

### Content model

Books are data. Super Admin publishes books; no code changes for a new book.

```
Book            {id, title, grade, kind: reading|writing, levels: ['Group','Letter'], sectionTemplate}
  Level 1       Group 1..5                      (names come from the book: "Group", "Unit", …)
    Level 2     Letter E                        {letter, action, words, blends}
      Page      {id, book, number, section: learn|find|big|small, blocks:[…], strip:{story, rhyme, summaryVideo, puppet, flashcards, activity, check}}
Class (lesson)  {id, title, kind: learn|find|group-check, pages:[pageIds across both books], steps:[{title, minutes, what, screen}]}
```

- **Section template:** each book says which sections a letter has, for example Learn, Find and Read for the Reading Book, and Big letter, Small letter for the Writing Book. The reader renders from the template.
- **Blocks:** heading, picture-word grid, find-it grid, blends, trace letter, four lines, story, rhyme, video. The reader renders any page from its blocks. A new kind of page is a new block type, written once.
- **Teacher strip:** stored with the page and shown only in the teacher view. It is left out of the projector, the QR view and the student edition by the renderer, not by hiding.
- **Media:** in the existing Cloudflare R2 bucket under `library/<book>/<version>/…`. The app sends signed links, as for evidence today.

### Publishing

- **Draft → Published v1, v2, …** A published version never changes. A fix is a new version.
- A lesson plan made from the Library stores the book version it used (Curriculum: `Reading Book · Group 2 · v1`).
- **Import:** a zip of page images and media plus one spreadsheet (one row per page and per class). It is checked like the student upload: preview, problems listed, nothing saved until confirmed.
- **QR codes:** each printed page carries a permanent short link (`/l/<code>`). It opens the simple view (page and videos, no strip, no sign-in) of the latest published version.

### Checks and results (PR 3)

- **Letter check (after each class):**
  - The Learn class checks Sound. The Find class checks Read and Write.
  - Everyone starts Secure. The teacher marks only the exceptions: ✓ Secure, ~ Developing, ✗ Needs help.
- **Group check (after a group):** Sound, Read and Write for every child, plus the letters a child is unsure of. Children not secure in a letter check are listed first.
- **Re-check:** only children not yet Secure, only the skills they missed. History is kept as "Needs help → Re-check · Developing".
- **Score:** ✓ 100, ~ 50, ✗ 0, averaged over the skills checked. A letter score and a group score are kept per child.
- **Storage:** one setting per class and letter, and one per class and group. Results are never overwritten: a re-check adds a history entry.

### Who sees what

| Role | Library | Students and results |
|---|---|---|
| Teacher (pilot on for them) | Library tab in the teacher app | Their own class, in the teacher app |
| Principal / coordinator | — | Their school (PR 4) |
| Consultant | Read only | Their assigned schools |
| Super Admin | Publish, pilot switch | Every school |
| Parents | QR simple view only | Not in the pilot |

Child names never appear in logs, exports, the projector or the QR view.

## What PR 2 builds

- **School Success → Library** (Super Admin):
  - New book: title, class, and kind. A Reading Book has Learn and Find and Read sections; a Writing Book has Big letter and Small letter.
  - A template download per kind.
  - Upload a spreadsheet with one row per letter. Every row is checked before anything is saved, and the problems are listed. Then Save draft.
  - **Preview draft** in the real reader, then **Publish vN**, with a confirmation step.
  - Consultants open published books read only. School leaders don't see the Library.
- **Storage** (settings rows, no migration):
  - `libraryIndex` holds the list of books, their versions and the draft.
  - `libraryBook:<id>:draft` holds the draft. Each save replaces it.
  - `libraryBook:<id>:v<n>` holds a published version. It is insert-only, so a version can never be overwritten.
  - Every change is audited: `library-book-created`, `library-draft-saved` or `library-published`.
- **Teacher app:**
  - A fifth tab, **Library**, appears only when `pilotOpen(pilot, school, teacher)` is true. The server checks this again on every Library request.
  - **Shelf:** the published books.
  - **Book:** a letter picker grouped by Group, with Contents, Videos and Activities tabs.
  - **Page:** drawn from the section template. It has sound buttons (the phone's voice), video buttons, the find-it grid, blends, and trace and four-line writing.
  - **Teacher strip:** Story and Rhyme (Learn pages), Summary video, Puppets & flashcards, Activity or Game, and Check & answers.
  - **Projector view:** the strip is not drawn at all. Flashcards show full screen.
- **Columns:**
  - Reading: `group, letter, action, words, blends, story, rhyme, activity, game, check_learn, check_find, puppet, action_video, summary_video, rhyme_video`.
  - Writing: `group, letter, activity, check, big_video, small_video`.
  - Lists are separated by `|`, and story and rhyme lines by `//`. Video links must be `https://` and open in a new tab.
- **Not in PR 2:**
  - Page pictures and the media zip: picture words show as words for now.
  - QR short links and the QR simple view.
  - Teach this lesson, and checks (PR 3).

## What PR 3 builds

- **Your class:** in a Reading Book, the teacher picks their class once; the choice is remembered on the phone. Only classes of the book's grade that have children appear.
- **Activities:** each class card has **▶ Teach this lesson** and **📝 Letter check**. Once done, the button reads "✓ done 30 Nov · 2 not secure".
- **Teach this lesson:**
  - The Learn class has 7 steps: Revision, Story with puppets, Song & action, Physical activity, Worksheet, Writing, Check. The Find class follows the same shape.
  - Each step has a timer and step dots.
  - **Show on class screen** shows only class-safe content, with no teacher notes and no children's names.
  - The Check step holds the letter check. **Finish lesson** saves it, then offers 📷 Add evidence now.
- **Group check tab:**
  - **Record child by child:** Sound, Read and Write for every child. Children not secure in a letter check come first, under a 🚩 filter. Tap a name to mark the letters the child is unsure of.
  - **Edit results:** a correction keeps the earlier marks.
  - **🔁 Re-check:** only children not yet Secure, only the skills they missed. A history line is added.
- **Class progress tab:**
  - **To revisit** with Re-check now.
  - **Groups or Letters:** scores out of 100, with class averages.
  - Tap a child for their **Student 360°:** level, letter and group scores, all letters, group marks, unsure letters, history, and a re-check button.
- **Storage:**
  - One settings row per school, class and book: `libraryChecks:["<school>","<class>","<book>"]`.
  - Only marks other than Secure are stored.
  - Corrections keep up to 5 earlier versions, and history keeps the last 12 lines.
  - Audit rows (`library-letter-check`, `library-group-check`, `library-recheck`, `…-corrected`) record the key only, never children's names.
- **Who:**
  - Teachers with the pilot on, for their own school.
  - Consultants and Super Admin, for their schools (used by PR 4).
  - School leaders: not yet.

## What PR 4 builds

- **School Success → Student 360°** (sidebar) for consultants and Super Admin. It follows the filter bar: Consultant, School and Period.
- **Opens on This month:** if the bar is on its default (This week), opening the page switches the period to This month.
- **Scores are always each child's latest result.** The period only decides which checks are counted.
- **Pilot overview:**
  - Headline: % secure in the latest group check.
  - Key figures: children, letter-check score, group-check score, to re-check, and checks in the period.
  - Latest group check by class: a stacked bar plus the class score for each group, G1–G5.
  - Letters that need attention: a strip of every letter for every class.
  - To re-check across classes, Needs help first.
  - Group checks on time.
- **Class:**
  - Figures for the class, and a child-by-child table switching between Groups and Letters G1, G2…
  - To re-check, with unsure letters, and the checks in the period.
- **Child panel:** level, letter and group scores, all letters, group marks, unsure letters and history.
- **On time** means the group check was done within 3 school days (Monday–Saturday) of the group's last Find and Read check.
- **Read only:** one GET route reads the books, the pilot switch, students and checks. Nothing is written.
- **Not yet:**
  - A Student 360° view for principals and coordinators, who use the Leader app.
  - The Student 360° PDF.
  - Teacher 360° "checks on time".

## What the Library lessons PR builds (owner decisions, 2–3 December 2026)

Decisions are recorded in PR 77 (`docs/school-success-library-v2.md` §4 and §12). The simpler screens are in `docs/prototypes/library-lessons-simple.html`. This works on the pilot books as they are: no new content, no schema change.

- **Activities → one short card per class.** Each letter has two classes: "Learn E e + Big E" and "Find and Read E e + Small e". A card shows the minutes, the steps and the check, with two buttons: **▶ Teach** and **📅 Add to plan**. Tap the card to read the full plan. Below the cards: "Letter check only", and **Plan whole Group N** (or "Plan the rest of Group N from E e").
- **Every class is a ready lesson plan** in the portal's six plan fields. The text is drawn from the letter's data (`lib/school-success/library-lessons.js`) and kept within the form's 650 characters per field. The group check has its own plan.
- **Add to plan:**
  - The teacher chooses a day (next school day, the day after, or a date) and a period (1–7 or Extra).
  - Warnings appear for a Sunday, a no-plan day (day status) and a period already planned that day.
  - "Plan filled: 6 of 6 parts · Edit" opens the six fields to change.
  - The plan is saved through the existing save path (prepare → commit) as an ordinary lesson plan: subject Phonics / Literacy, with the class from the Library's class picker. It is saved as a one-day weekly plan, so the chosen period number is kept.
- **Plan whole group:**
  - One class per school day, Monday–Saturday, from the chosen letter to the end of the group, then the group check.
  - Days marked holiday, exam, vacation or absent in day status are skipped and shown.
  - Each day can be changed. Saving is blocked while a day clashes with a planned period, falls on a no-plan day, or two classes share a day.
  - Plans are saved one by one ("Saving 3 of 7"). After a failure, "Save the rest" continues without repeating what was saved.
- **From Library tag:**
  - After saving, the app records which Library lesson each plan came from, as one append-only `success_entries` row per plan (kind `library-plan-link`, id `library-plan-link-<submission id>`).
  - **"Edited"** is worked out on the server by comparing the saved plan's six fields with the lesson. The browser's word is never used.
  - Route: `api/school-success/library-plan-links`. GET returns the signed-in teacher's own links; School Success staff (not leaders) pass `?school&teacher`. POST is for teachers only, with the pilot open and the plan already saved.
  - The audit row records the action and the link id only.
- **Continue** (on the book screen) opens today's Library lesson if today's plan came from this book. Otherwise it opens the class after the last letter check.
- **Only teachers signed in with their PIN** see Add to plan and Plan whole group. The staff preview of the Library is unchanged.
- **Not yet (next PRs):**
  - Showing the "From Library · edited" tag in Teacher 360° and on the teacher's Home.
  - Hindi lesson text.
  - Lessons for Writing Books.

## Teacher 360° Library tags (owner decision, 3 December 2026)

- **Lesson records in Teacher 360° and School 360°** show **📚 From Library** (blue, saved as in the book) or **📚 From Library · edited** (orange) on lesson plans saved from the Library.
- **Inside the opened lesson**, one line names the book, version, group (for a group check) and lesson.
- **A "📚 From Library · N edited" figure** sits beside the existing figures.
- **When tags appear:** only when a Library link exists for that exact plan (same school, teacher and submission id). Plans written in the Plan tab never show a tag. A school that has not used the Library sees no tag and no new figure.
- **Who sees them:** School Success staff (consultants, Super Admin) through `GET library-plan-links?school=…`. Leaders (principals, coordinators) do not see the tags yet.
- **Unchanged:** lesson PDFs, evidence, Academic Review and the teacher's screens.

## Rollback

- **PR 1** adds two routes, two User Management tabs and settings rows (`libraryPilot`, `students:*`). Nothing existing changes.
- **PR 2** adds one route, the Library page, the reader and the teacher Library tab, which only shows for pilot teachers. Reverting it hides the Library; the `library*` settings rows can stay.
- **PR 3** adds one route (`library-checks`) and the checks screens inside the Library. Reverting it removes the checks screens; the `libraryChecks:*` rows can stay.
- **PR 4** adds one read-only route and one page. Reverting it removes the page.
- **Library lessons PR** adds one route (`library-plan-links`) and the lesson screens. Reverting it brings back the earlier Activities tab. Plans already saved stay ordinary lesson plans; the `library-plan-link` rows can stay.
- **Teacher 360° tags PR** changes only the lesson records screen and the staff read of `library-plan-links`. Reverting it removes the tags; nothing is stored.
- **To roll back,** revert the PR. The settings rows can stay: nothing reads them without the code.
