# School Success Library pilot

Owner decisions, 30 November 2026. The Library is built inside School Success from scratch. It does not reuse the Vision literacy code, classes, rosters or student records, and it is not joined to them (see CLAUDE.md, "Two programmes, one portal").

Prototypes agreed with the owner:
- Teacher side: book view, letter screen, page icons, teacher strip, projector, QR view, Teach this lesson, letter and group checks, re-check.
- Admin side: Student 360° pilot overview, Class view and Students & pilot, opening on **This month**.

## Delivery plan (one PR each, each usable on its own)

| PR | What | State |
|---|---|---|
| 1 | Pilot switch (Super Admin, per school and per teacher) and Students in User Management | this PR |
| 2 | Library content model, Super Admin publishing (draft → numbered versions) and the teacher reader (book → group → letter → page, strip, projector, QR view) | next |
| 3 | Teach this lesson, letter checks, group checks and re-checks in the teacher app | after 2 |
| 4 | Student 360° admin pages (Pilot overview, Class, child panel, PDF) and Teacher 360° "checks on time" | after 3 |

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

## Rollback

- **PR 1** adds two routes, two User Management tabs and settings rows (`libraryPilot`, `students:*`). Nothing existing changes.
- **To roll back,** revert the PR. The settings rows can stay: nothing reads them without the code.
