# School Success: feature catalogue

Every School Success feature as of 1 December 2026: what it does, who uses it, where the code is, and the detailed note. PR numbers are in `harshitbhargava1997-web/Consultant`. Decisions and reasons are in `school-success-decision-log.md`.

Short paths: `ui/…` = `app/school-success/ui/…`, `api/…` = `app/api/school-success/…`, `lib/…` = `lib/school-success/…`. Notes are in `docs/`.

## Teacher app (phone)
| Feature | What it does | Code | Note |
|---|---|---|---|
| Sign-in with PIN | School short link → language → name → PIN (default 123456, then own). Admin can reset | `ui/teacher-login.jsx`, `ui/teacher-portal.jsx`, `api/teacher-pin`, `lib/teacher-pin.js`, `lib/teacher-session.js` | `school-success-teacher-pin.md`, `school-success-short-links.md` |
| Home | Today's lessons, mark the day (present, half day, absent, exams, holidays, whole week), recent lessons by day with Period 1…N (Tomorrow / This week / This month / date, class and subject filters), month counts, feedback | `ui/teacher-app.jsx`, `ui/teacher-summary.jsx`, `ui/day-status.jsx`, `lib/day-status.js`, `lib/day-periods.js` | `school-success-teacher-app.md`, `school-success-day-periods.md` |
| Lesson planning | Classes Nursery–Grade 8 (6–8 use the middle-school subject list, 6 December). One page: **weekly subject plan or daily plan** (teacher's choice); period number 1–7 plus 8 = extra; period type Regular / Remedial / Substitute; pre-primary subjects; placeholder text instead of starters; voice typing | `ui/lesson-plan-form.jsx`, `lib/plan-text.js`, `lib/period-types.js`, `lib/period-number.js` | `school-success-guided-planning.md`, `school-success-plan-format.md` |
| Read plan in class | Big text, A+ size, reviewer highlights shown in yellow | `ui/teacher-app.jsx`, `lib/highlights.js` | `school-success-teacher-app.md` |
| Edit / cancel / note a saved plan | Teacher edits topic and plan sections up to the lesson day (no review, no evidence); cancels with a one-tap reason (until review or evidence); adds notes any time. Reviewers see Edited, notes, View changes and a cancelled list in the week overview. Saved record never changed | `lib/plan-changes.js` (rules), `lib/plan-change-store.js`, `api/plan-changes/route.js`, `ui/teacher-app.jsx` (PlanReader), `ui/review-screens.jsx` | decision log, 4 December |
| After class: evidence | Choose type (classroom activity, written work, remedial, portfolio), photo or files, **after-class reflection required** (typed or spoken) | `ui/lesson-evidence.jsx`, `ui/written-reflection.jsx`, `ui/voice-reflection.jsx`, `api/evidence`, `lib/r2-upload.js`, `lib/shrink-photo.js` | `school-success-evidence-picker.md`, `school-success-save-speed.md`, `school-success-upload-diagnostics.md` |
| Feedback | Reviews from principal / coordinator / consultant, weekly reviews, yellow highlights, **Noted** button, filters | `ui/teacher-app.jsx`, `lib/feedback-notes.js`, `lib/feedback-filters.js` | `school-success-feedback-noted.md` |
| Training videos | Top-bar **Training · N pending**: portal walkthrough (shown once after first sign-in) and lesson-plan training; resume where left, no skipping forward; unlisted YouTube in our own player | `ui/onboarding-video.jsx`, `api/onboarding-video`, `lib/onboarding-video.js` | `school-success-teacher-video.md` |
| Library (pilot) | Reading and Writing Books (LKG), letter pages, teacher strip, projector view, Teach this lesson, letter and group checks, re-checks, class progress. Only for pilot schools/teachers | `ui/library-reader.jsx`, `ui/library-checks-ui.jsx`, `api/library`, `api/library-checks`, `lib/library*.js` | `school-success-library-pilot.md` |

## Staff portal (Super Admin, consultants)
| Feature | What it does | Code | Note |
|---|---|---|---|
| Filter bar | Consultant (Super Admin), school (📌 pinned first), period (default This week, max 100 days), search; shared by every page | `ui/filter-bar.jsx`, `lib/periods.js` | decision log 30 Nov |
| Overview · My day | Overdue / today / this week actions, schools to connect, **School health** with dates (Today default) and the reason for each colour, connect targets | `ui/my-day.jsx`, `ui/connect-targets.jsx`, `lib/my-day.js`, `lib/connect-targets.js`, `api/my-day`, `api/connect-targets` | decision log 30 Nov, 1 Dec |
| School CRM | One page per school: timeline of calls, tickets, notes, visits; update tickets and calls in place; Archived view; header counts; WhatsApp group; contacts; call script & WhatsApp templates; export; **pinned schools** per person | `ui/school-crm-page.jsx`, `ui/crm-templates.jsx`, `lib/school-crm.js`, `lib/crm.js`, `lib/crm-pins.js`, `api/school-crm`, `api/crm-pins`, `api/crm-templates` | decision log 1 Dec |
| User management | Schools, teachers, archive (restore/delete), school leaders, consultants, teacher PINs, teacher video links, Students, Library pilot switch | `ui/school-directory.jsx`, `ui/school-leaders.jsx`, `ui/consultants-admin.jsx`, `ui/teacher-pin-admin.jsx`, `ui/students-admin.jsx`, `ui/library-pilot-admin.jsx` | `school-success-school-leaders.md` |
| Teacher 360° | Per-teacher report: app time (usage import) vs **lesson plans counted by planned day**, evidence, reviews, lesson records; Teacher PDF; consolidated lesson report with shareable link | `ui/report-workspace.jsx`, `ui/lesson-records.jsx`, `lib/reports.js`, `lib/lesson-records.js`, `lib/report-pdf.js` | `teacher-360-duration-reports.md`, `school-success-lesson-documentation.md`, `school-success-consolidated-lesson-reports.md`, `school-success-shared-lesson-links.md` |
| School 360° | School portfolio: usage, lesson plans, evidence, reviews, teacher drill-down, PDF | `ui/school-portfolio.jsx`, `lib/school-portfolio.js`, `lib/school-portfolio-pdf.js` | `school360-portfolio.md` |
| Lesson reviews | Day-wise (period by period), weekly subject-wise, week overview (planned ahead/on time/late, reviewed); edit reviews; highlights; older list of lessons by date | `ui/review-screens.jsx`, `ui/lesson-review.jsx`, `api/lesson-reviews`, `api/weekly-reviews`, `lib/weekly-review.js`, `lib/lesson-reviews.js` | `school-success-review-screens.md`, `school-success-weekly-review.md` |
| Weekly principal report | Lesson reviews → **Principal report** (team only): school + week, numbers from the server, points written by hand or with Copy for AI (names hidden) and Fill the form, publish (earlier versions kept), Share on WhatsApp with the PDF, Download PDF, Copy text | `ui/principal-report-editor.jsx`, `ui/principal-report-view.jsx`, `lib/principal-report*.js`, `api/principal-report` | `school-success-weekly-principal-report.md` |
| Lesson PDFs | Lesson documentation PDF by planned day with index; written reflections as text | `lib/lesson-report-pdf.js`, `ui/leader-lesson-pdf.jsx` | `school-success-direct-lesson-pdfs.md` |
| Student 360° (pilot) | Library pilot overview, class view, child panel; opens on This month | `ui/student360-admin.jsx`, `lib/student360.js`, `api/student360` | `school-success-library-pilot.md` |
| Library admin (pilot) | New book, spreadsheet upload (checked before saving), preview draft, publish versions | `ui/library-admin.jsx`, `lib/library.js` | `school-success-library-pilot.md` |
| Library phoneme master | Each Reading Book letter is its phoneme's master record: sound (IPA), review status, lock on approved letters, teacher scripts, Super Admin only blocks, Experiential phonics pages, quality checks while editing | `ui/library-editor.jsx`, `lib/library.js`, `lib/library-layout.js`, `lib/library-phonics.js` | `school-success-library-phonics.md` |
| Data & imports | Usage import (app time) in batches | `ui/usage-import.jsx`, `lib/usage-import.js`, `lib/usage-import-batches.js` | `school-success-import-batches.md` |
| Media settings | Media domain and upload settings | `ui/media-settings.jsx`, `api/media-settings` | `school-success-media-domain.md` |

## School leaders (Leader app)
| Feature | What it does | Code | Note |
|---|---|---|---|
| Principal home and reviews | This week, day and weekly reviews, feedback, download lesson PDF; their school only | `ui/leader-app.jsx`, `lib/leader-home.js`, `ui/leader-lesson-pdf.jsx` | `school-success-school-leaders.md` |
| Weekly report | **Report** tab: the team's published weekly report (tiles, bars, teacher table, points, teachers to support, focus), earlier weeks, Share on WhatsApp / Download PDF / Copy text | `ui/leader-report.jsx`, `ui/principal-report-view.jsx`, `lib/principal-report-pdf.js` | `school-success-weekly-principal-report.md` |

## Not built yet (agreed direction)
- **Library v2, pre-primary first:** Book → Chapter → optional Topic → Sections → blocks with on/off, teacher strip for pre-primary (inside the page for primary), curriculum tags, Excel upload + editor, versions. Needs a migration proposal approved first. See `school-success-architecture.md` §8 and `prototypes/library-v2.html`.
- **Discussed and parked:** AI lesson-plan drafts and AI review drafting; holistic progress card; Student 360° for principals; Student 360° PDF.
