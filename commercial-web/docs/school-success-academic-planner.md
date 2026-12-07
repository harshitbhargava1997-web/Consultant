# School Success: academic planner and School calendar

Owner decision, 7 December 2026. Part 1 of 2. Mock-up: https://claude.ai/artifact/3wtnKXUqwTD464swwTYptZ

## What it does
- **Principal, coordinator or owner** (leader app): the bottom bar is now This week · Weekly · Report · Feedback · **More**. More holds **Day-wise review** (the old Day tab; "Open day" links still go there) and the **Academic planner**.
- **School Success team** (staff portal): new **Academic planner** page for the school chosen in the filter bar; the team can plan on the school's behalf. School leaders who use the staff portal also see it.
- **Teachers** (teacher app): the bottom bar is Home · Plan · Evidence · Feedback · **More**. More holds **School calendar** (and the Library for pilot schools; it was its own tab). Home is unchanged except one slim line when something for the teacher's classes is today, tomorrow or the day after ("Tomorrow: Grade 2 class assembly"), which opens the calendar.

## Planner
- One planner per school and **session**. A session is usually 1 April to 31 March, but the start and end dates are chosen (at most 13 months). Earlier sessions stay; a session switcher appears when there is more than one.
- Starting a session can fill in suggestions (on by default): national holidays (26 Jan, 15 Aug, 2 Oct, 25 Dec), festivals from the Central Government (DoPT) lists for 2026 and 2027, summer vacation (15 May – 30 Jun), winter vacation (26 Dec – 5 Jan) and observance days (Teachers' Day, Children's Day, Hindi Diwas and others) as activities. Every suggestion is marked **Check date** for editors only, because festival dates differ by state; saving an entry or "Mark all checked" clears it. Years without a festival list (2028 onwards) get only fixed dates and a note.
- Entries: **Activity** (Special day, Festival celebration, Assembly, Competition, Sports and games, Art and craft, Music and dance, Field trip, Club activity, Workshop or guest talk, Health and safety, Parent activity, Assessment week, Other), **Exam** (Unit test, Periodic test, Term exam, Half-yearly, Annual, Other; can be **tentative**), **Holiday**, **Event** (PTM, Annual day, Sports day, …), **Working Saturday**. Each has dates (at most 92 days), a name, an optional note, and who it is for: whole school, a NEP stage (Foundational Nursery–Grade 2, Preparatory Grade 3–5, Middle Grade 6–8) or chosen grades.
- Views: Month (grid with a dot per kind, holidays tinted, tap a day) and Whole year; stage chips filter to that stage plus whole-school entries.
- **Draft and publish.** Every change saves the draft; teachers see only what was last published. The publish bar lists the changes in plain words ("Moved: Half-yearly exams to 14 Dec – 21 Dec (was 14 Dec – 19 Dec)") before publishing. Earlier published versions are kept (last 10).
- **Download PDF** (A4, month by month, whole school or the chosen stage; a draft PDF says "Draft") and **Share on WhatsApp** (published only): the phone's share menu with the PDF and a message (what changed, the next 30 days, "More → School calendar"); otherwise the PDF downloads and the message is copied. The portal never sends messages itself.

## Teacher calendar
- What the school last published for the current session, Month or Whole year, **My classes** (whole-school entries plus those for the grades in the teacher's own lesson plans) or **Whole school**, Hindi labels, "The calendar was updated" with the change list when a newer version arrives. Teachers' own day marks (holiday, exam, absent) stay as they are, alongside.

## Storage and access
- No database change. Each planner is a School Success setting (`academicPlanner:[school,start]`) saved with compare-and-set; a second editor's stale save is refused with "Someone else changed this planner just now". A list of the school's sessions is a second setting. Start and publish add an audit row; records store the editor's name only.
- Editors: signed-in School Success admins (team and school leaders) for schools in their assignment (`assertSchool`). Teachers (PIN session) only call `calendar`, which returns the published planner of their own school; drafts, versions and suggestion flags are not sent to them.

## Code
`lib/school-success/academic-planner.js` (rules, suggestions, publish, message), `academic-planner-store.js`, `academic-planner-pdf.js`, `app/api/school-success/academic-planner/route.js`, `app/school-success/ui/academic-planner.jsx` (editor), `school-calendar.jsx` (grid, list, teacher calendar), `academic-planner.css`; wiring in `leader-app.jsx`, `portal.jsx`, `teacher-app.jsx` (TabBar), `teacher-portal.jsx`. Tests: `tests/success-academic-planner.test.mjs`, `tests/success-academic-planner-route.test.cjs`.

## Part 2 (not built)
Use planner holidays in report working days and warn on lesson plans made for a holiday. Start when the owner asks.
