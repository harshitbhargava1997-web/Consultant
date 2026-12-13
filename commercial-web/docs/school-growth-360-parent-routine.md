# School Growth 360° — Parent routine form campaign

Status: live (PR 121, 13 December 2026). Its database change was approved and **applied** on 13 December 2026
(Supabase migration `school_growth_360_parent_routine`, file
`migrations/proposed/school-growth-360-parent-routine.sql`): `parent_routine` is now an allowed playbook. Checked
afterwards: the constraint lists all twelve playbooks, existing campaigns unchanged, RLS still on.

## What it is (owner, 9–13 December 2026)
A retention activity for current families. Every child takes home a two-page A4 sheet, in English and Hindi:
- **Page 1 · My child's day · Holistic development (सर्वांगीण विकास).** A "Why this form?" box, eight areas with
  icons (physical, social-emotional, communication, learning habits, classwork and homework, other activities, sleep,
  at school), hourly rows with one filled example row, "most time" and "least time" today, a healthy-day guide for
  the age (sleep, active play, learning, useful time) and one reflection question.
- **Page 2 · Parent involvement · This month.** Week 1: learn together, one small habit. Week 2: same bedtime in a
  dark room, morning daylight (optional; "never look at the sun"). Weeks 3 and 4: chosen by the school from a bank of
  ready activities, typed as one line, or left blank for the class teacher. Mon–Sat ticks, Sunday optional; "What we
  noticed" each week; a teacher's note; one "Share with the class group" box; an optional QR code ("Friends looking
  for a school? Scan.") that opens one of the campaign's enquiry form links.
- Two age versions: Nursery–KG and Grade 1–5.
- Safety: the owner's first idea (children looking at the sun to raise cortisol) was changed to morning daylight
  outdoors, never looking at the sun. No hormone claims are printed.

## In Growth 360°
Campaigns → "Parent routine form" playbook (8 steps, 3 messages to copy in English and Hindi, 4 rules). Counts:
"Copies printed" and "Forms filled" (existing tally metrics). On the campaign screen, **The parent form** panel sets
the age groups, colour, QR link and weeks 3–4, then **Print or save as PDF** (browser print) or **Open in a new tab**.
The school's name comes from the facts card (Promote tab). Week 3–4 choices are remembered on that device only.

## Privacy
Nothing about a child or family is entered or stored. The sheet is printed and filled on paper; the portal keeps the
campaign, checklist ticks and two counts. The sheet is built in the browser; nothing is sent to a server or an AI.

## Files
- `lib/school-success/growth-routine.js` — content, activity bank, `routineFormHtml` (pure; escapes text, checks the
  colour and the QR markup).
- `app/school-success/ui/growth-routine.jsx` — `RoutinePanel`, shown in `CampaignDetail` for this playbook.
- `lib/school-success/growth-playbooks.js` — the `parent_routine` playbook.
- `lib/school-success/growth-store.js` — a clear message while the database change is not applied.
- `migrations/proposed/school-growth-360-parent-routine.sql` (+ `-rollback.sql`): widens
  `growth_campaigns_playbook_check` only. The rollback stops, changing nothing, while any campaign uses the playbook.
- Font: the existing `public/fonts/Lesson-Devanagari.ttf` (Noto Sans Devanagari, OFL).

## Tests and checks
- `tests/success-growth-routine.test.mjs` (6), `tests/success-growth-playbooks.test.mjs` (updated: 12 playbooks;
  ids match the proposal plus this migration).
- Local PostgreSQL: before the change a parent-routine campaign is refused (23514); after it, it is saved and the
  other playbooks still work; rollback refuses while one exists and works when none do.
- Playwright against the real route on a local database (desktop and phone): message before the change; campaign
  started after it (8 steps, two counts); link added; weeks 3–4 chosen; the form opened with the Devanagari font
  loaded, 4 pages, no overflow; QR code decoded back to the campaign's enquiry link; no overflow or console errors.
- Not done: a real printer, a phone camera scan, and a native Hindi speaker's check.
