# Classroom visits (7 December 2026)

Owner decisions (7 December 2026): classroom observations are recorded by the School Success team **and** by school leaders (principal, coordinator, owner) for their own school, and reach the teacher as feedback.

## Who does what
| | Records visits | Sees drafts | Sees shared visits | Edits |
|---|---|---|---|---|
| Super Admin | any school | all | all | any visit |
| Consultant (School Success team) | assigned schools | at their schools | at their schools | own visits |
| Principal / coordinator / owner | own school | own drafts only | all at their school | own visits |
| Teacher | — | — | only their own (never colleagues') | — (taps **Noted**) |

## The visit
- Teacher, date, class, section, subject, topic. Lessons the teacher planned that day show as chips; a tap fills in class, subject and topic.
- **Flow of class → High points → Recommendations → Overall feedback**.
- The same A/B/C rubric for everyone (`lib/school-success/rubrics.js`); "–" means not observed.
- Up to three agreed next steps, each with an optional date to check back.
- While typing, the form is kept on the device (localStorage) so a weak signal or closed tab loses nothing.

## Draft → Share → Noted → Edit
- **Save draft**: only the observer and the School Success team see it.
- **Share with teacher** (needs overall feedback): the teacher sees it in **Feedback → Classroom observations**, counted in the Feedback badge and Home "New feedback", with **Noted**.
- **Edit after sharing** is allowed, by the observer only (or Super Admin). Each edit saves a new version; the earlier versions are kept (last 30). The teacher sees "Updated" and is asked to tap Noted again. A shared visit stays with the same teacher.
- The audit log records draft saved, shared and each edit (actor and record key only).

## Where it shows
- Staff portal → **Classroom visits** (follows the filter bar's school and period; with no school chosen, all schools in scope, and "School for a new visit" to record).
- Principal app → **More → Classroom visits** (own date fields; This month by default).
- Teacher app → **Feedback** tab, above lesson feedback; Hindi labels when the teacher uses Hindi.
- **PDF**: one visit (from the visit), or every visit in the list (Download PDF), each on its own page; the teacher can download their own.
- **Reports**: shared visits join "Classroom observation reports" in Teacher 360° and School 360° (and their PDFs) when that section is on; drafts never do.
- Earlier visits (the old observation table) are shown read-only under "Earlier visits"; teachers do not see them.

## Storage
Option A (no database change): one School Success setting per month and school, `classroomVisits:<YYYY-MM>:["School"]`, saved with compare-and-set and retried, so two observers saving at once both succeed. Reads: one per month for one school, or one prefix read per month for all schools (reports). The owner of a visit is stored as the signed-in account ID and never sent to the browser. Limit: 600 visits per school per month.

## Code
`lib/school-success/classroom-visits.js` (rules, who sees what), `classroom-visits-store.js`, `classroom-visit-pdf.js`, `app/api/school-success/classroom-visits/route.js` (`list`, `save`, `share`, `mine`, `note`), `app/school-success/ui/classroom-visits.jsx` (+ `.css`); wiring in `portal.jsx`, `leader-app.jsx`, `teacher-portal.jsx`; shared visits in reports via `app/api/school-success/portal/route.js`. Tests: `tests/success-classroom-visits.test.mjs`, `tests/success-classroom-visits-route.test.cjs`.

## Not built (ideas from the discussion)
Follow-up reminders on next-step dates, a "due a visit" list for principals, "View changes" between versions, visit counts in the weekly principal report.
