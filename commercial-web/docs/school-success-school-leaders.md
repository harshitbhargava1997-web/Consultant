# School leaders (principals, coordinators and school management) in School Success

22 November 2026. Phase 1 of stakeholder access (owner-approved):
- the CRM is hidden from school leaders;
- leaders may review lessons;
- principals and coordinators have the same access;
- leaders may reset teacher PINs.


## 30 November 2026: consultant user management (owner decision)
- **Super Admin → User management → Consultants** (new tab).
  - Lists every consultant with their schools, each tagged by where it came from: **Allocated** (by Super Admin), **added** (by the consultant) or **import** (from the consultant's usage data). It also shows "Can add new schools" and Access On/Off.
  - **Edit** allocates directory schools, removes a consultant's own school, and switches access or "Can add new schools".
  - **Add consultant** picks a confirmed sign-up account.
  - A "Recently added by consultants" line lists the latest additions.
- **A consultant works on** the schools allocated to them plus the schools they added or imported.
- **"Can add new schools"** is on by default and can be switched off per consultant.
  - With it on, **Add school** works for consultants. The name must be new to School Success, and the school joins their list.
  - Usage imports for school names new to School Success also add those schools to their list (on import, never on the check).
- **A school already in School Success** (allocated to someone else, or to no one) is never claimed by a consultant.
  - Add school refuses it.
  - Import rows for it are not imported and say "Ask Super Admin to allocate it".
- **Storage:** the consultant's grant (`moduleAccess:<user>` in School Success settings) gains `canAddSchools` and `added` (school, how, when). Existing grants read as before, with "Can add new schools" on.
- **Super Admin saves** keep a consultant's own schools unless Super Admin removes them. Super Admin cannot add to that list; allocated schools go in the allocated list.
- **Audit log:** every addition (`consultant-school-added`, `consultant-school-imported`) and removal (`consultant-school-removed`) is recorded.
- **Removing access only removes access.** The school, its teachers and their evidence stay.
- **Unchanged:** school leaders, teacher PIN sign-in, and Super Admin's own access.
- **Create consultant login** (Super Admin, Consultants tab) creates the consultant's sign-in and their School Success access in one step.
  - Super Admin enters a name, an email and an initial password (twice), then allocates schools and sets "Can add new schools".
  - It creates **no Vision literacy school or role**.
  - At first sign-in the consultant must set their own password (the existing School Success sign-in step).
- **Reset password** (Edit consultant) sets a new initial password, which the consultant changes at their next sign-in. It works only for School Success consultants, never for a platform Super Admin.
- Passwords are never returned, shown again or logged. The audit log records `create-consultant-login` and `reset-consultant-password`.
- **Add existing account** still gives consultant access to an account that already exists.
- Code: `lib/school-success/consultant-schools.js`, `lib/school-success/consultant-store.js`, `app/school-success/ui/consultants-admin.jsx`. Tests: `tests/success-consultant-schools.test.mjs`.

## Adding principals and coordinators (Super Admin, inside School Success)
1. Open **School Success → User management**, then **Add school leader** (or the **School leaders** tab). Super Admin only.
2. Choose the school, then enter:
   - full name;
   - role (**Principal**, **Coordinator** or **School management**);
   - **mobile number**;
   - **starting password** (prefilled `123456`).
3. Click **Add school leader**. This:
   - creates a mobile-number sign-in, marked to change its password at first sign-in. A mobile number that already has an account is **refused** ("already registered, please change the details").
   - grants **School leader** access to that school. Super Admin accounts and existing consultants are refused.
4. Share the link `https://schoolsuccess.in/school-success`, the mobile number and the starting password.
5. **First sign-in:**
   - the leader signs in with mobile + password and must set their own password (at least 6 characters, Vision's first-login screen);
   - they then return to School Success automatically.
6. **List and actions:** the list shows each leader's name, role, mobile and status (*Waiting for first sign-in* / *Active*).
   - **Reset password** (back to `123456`, change required again) is offered only for sign-ins created here. Accounts created elsewhere are reset where they were made.
   - **Remove** ends access to that school but keeps the sign-in.
- The Module access page can also grant the School leader role to any existing account.

## What a school leader sees (their assigned school only)
- **School 360°**, including the **Teacher PINs** panel (reset a teacher's PIN; set the school starting PIN).
- **Teacher 360°**: benchmark overview, teacher profiles, lesson records, and report downloads and links for their school.
- **Lesson reviews**: open lessons and record rubric feedback, plus CSV export.
- **Classroom visits** (view).

## What is consultant-only (fails closed for leaders)
Enforced on the server, not just hidden in the menu:
- **CRM:**
  - contacts, connect calls, tickets and their legacy copies are removed from leaders' data;
  - no CRM archive is created for them;
  - CRM templates are refused.
- **Changes through the portal route are all refused:**
  - schools, people, access and school links;
  - directory archive;
  - shared report defaults.
- **Data actions in the gateway:** only `read` and `readLessonReviews` are allowed. Imports, CRM writes, observations, legacy reviews and every teacher lesson/evidence action are refused.
- **Teacher submissions:** the evidence route refuses leaders. Lessons are submitted by teachers, or by consultants on their behalf.
- **Unchanged:** Overview, School CRM, Schools & teachers, Data & imports, the Teacher portal admin view and Media settings stay hidden from leaders.

## Identity
- Leaders keep the staff role internally (`role: 'admin'`) and add `leader: true`, `staffRole: 'leader'`. Read paths, reports, report links, lesson reviews and PIN administration therefore work with the existing school checks (`allowedSchools`, `assertSchool`).
- `assertConsultant()` guards every consultant-only path.

## Not in Phase 1
- Showing reviewer roles to teachers ("Feedback from: Principal / Consultant").
- Grade- or subject-limited coordinators.
- Teacher mobile + password accounts.

## Tests
`tests/success-school-leader.test.cjs` covers:
- grant defaults;
- mobile-number leader identity and school scope;
- CRM stripped for leaders but kept for consultants;
- every write and teacher action refused in the gateway;
- the portal write route refused;
- PIN panel access for their school only.

## Rollback
Revert the PR. Leader grants then behave as consultant grants for the same schools, so **revoke leader grants first** if rolling back.

## 24 November 2026: review dashboard only (owner decision)
School leaders (Principal, Coordinator, School management) now open **one review dashboard** instead of the staff workspace. There is no sidebar, School 360°, Teacher 360°, Classroom visits or Teacher portal for them. Super Admin and consultants are unchanged.
- **Header:** their title and school, for example "Principal · Sunrise Public School".
- **Filters:**
  - dates: This week (Monday to today), Last week, This month, or a date range of up to 100 days. Dates outside the loaded period are loaded on choice.
  - teacher and subject.
- **Numbers:** teachers who planned / all teachers, evidence files shared, and lessons reviewed / lessons.
- **New evidence to review:** lessons with evidence and no feedback, each with **Review**. This opens the existing review window (plan, evidence, Planning and Execution ratings with remarks).
- **No plan yet:** teachers with no lesson plan in the dates (and subject), with their last plan date.
- **Lesson plans:** every lesson in the filters, with plan, evidence, reviewed or awaiting, and teacher-noted status, plus Review / Open.
- **Feedback given:** remarks with date and whether the teacher has noted them.
- **Profile menu:** **Teacher PINs** (opens on their school) and **Sign out**.

Server permissions are unchanged: leaders still read only their own school and can only record reviews and reset PINs. Their job title (`title`) is now included in the signed-in identity. Code: `app/school-success/ui/leader-app.jsx`. Tests: `tests/success-leader-dashboard.test.mjs`.

## 26 November 2026: principal home without repeated lists (owner decision)
The 24 November dashboard showed the same lessons in four lists. It is replaced by one home screen and four bottom tabs. The sections "New evidence to review", "No plan yet", "Lesson plans" and "Feedback given" are gone; their content now lives in the places below.
- **This week (home):**
  - date chips: Today, This week, Dates (up to 100 days) (7 December: Last week and This month removed at the owner's request);
  - three counts: teachers who planned / all teachers, evidence files shared, and subjects awaiting review. The last count has **Review now**, which opens the first subject week still awaiting review;
  - **Your teachers:** one row per teacher with their periods, how many are reviewed, and **Open day**. Their subjects (class and subject, per week) show as chips: amber when awaiting review (or "1 of 3 reviewed"), green when every period is reviewed ("Weekly review done" or "Reviewed"). Tapping a chip opens that subject's week.
  - Teachers without a plan in the dates show a **No plan yet** flag with their last plan date, at the end of the list.
- **Day:** the day-wise review (every period of one teacher's day, each reviewed on the spot).
- **Weekly:** the weekly subject-wise review. One review for the subject's week, and each period can still be reviewed on its own below it.
- **Feedback:** every review given in the dates, each on its own: weekly reviews (once, however many periods they cover) and period reviews ("Period 2 · 23 Nov").
  - Each shows the reviewer, date and whether the teacher has noted it, with **Open week** or **Open day**.
  - Filters: teacher, subject, review type (weekly and period / weekly / period) and noted / not noted.
- The Week overview table stays on the staff screens; on the principal home the teacher card replaces it.
- No server or permission change. Lesson records now also carry each review separately (`reviews`: text, date, reviewer, weekly details, the teacher's noted date) alongside the combined `feedback`.
- Code: `lib/school-success/leader-home.js`, `app/school-success/ui/leader-app.jsx`; `ReviewScreens` takes `tab`, `initial` and `onSelect`. Tests: `tests/success-leader-dashboard.test.mjs`.

## 27 November 2026: editing reviews and yellow highlights (owner decision)
**Editing.** Every saved period review and weekly review has an **Edit** button on the review screens (Day and Weekly) for those allowed. The editor can change the Planning and Execution ratings, the remarks, the weekly focus and the highlights.
- Who may edit (checked on the server, `mayEditReview`):
  - Super Admin: every review.
  - Principal, coordinator and school management: reviews first given by their school's leadership, for their own school only.
  - A School Success consultant: only reviews they gave.
- Nothing is overwritten. An edit is a new stored version (`edits` names the first version). Screens, reports, PDFs and the teacher see the latest version, credited to who first gave it, with "Updated" and who changed it.
- The latest version has its own key, so the teacher's earlier **Noted** no longer applies and they note it again.
- An edit must start from the latest version. If someone else changed the review meanwhile, saving is refused with "changed by someone else, refresh".

**Highlights.** While reviewing (or editing), the reviewer taps a sentence of the lesson plan or written after-class reflection to mark it yellow, and taps again to remove it.
- On the weekly screen, taps go to the weekly review unless a period's own review is open.
- Highlights are saved with the review and must be on the lessons it covers.
- Teachers see each highlighted sentence quoted under the review in Feedback ("Highlighted in your plan"), and in yellow when they open the plan.
- Photos, videos and audio cannot be highlighted.

**Highlights in the lesson documentation PDF** (owner decision, 27 November 2026):
- Sentences highlighted by any reviewer (latest version of each review) are drawn on a yellow band in the lesson plan and written reflections, with the note "Highlighted lines were marked by a reviewer." The Academic Review panel does not list them.
- The option "Reviewer highlights" (Lesson records, on by default) turns this off.
- The older reduced "shareable copy" variant never shows highlights.
- **Teacher 360° export:** next to "Who can open the lesson reports", choose **With highlights** (default) or **Without highlights**. This sets the consolidated lesson reports for that export, including those opened by "Anyone with the link" without sign-in.

Code:
- `lib/school-success/highlights.js`, `lesson-reviews.js` (schemas, `mayEditReview`), `lesson-review-store.js` (`latestVersions`, `readReviewVersions`), `live.js` (`editReview`);
- the `edit` action of `/api/school-success/lesson-reviews`;
- `ui/review-screens.jsx`, `teacher-summary.jsx`, `teacher-app.jsx`.

Tests: `tests/success-review-edit.test.cjs`, `tests/success-review-highlights.test.mjs`.

## 28 November 2026: simpler daily plan; Home marks today or tomorrow (owner decision)
- **Daily plan, period numbers:** there are no "Which period?" buttons. New periods show the day's next free numbers ("Period 1", "Period 3") and are saved without a chosen number, so they take the day's free numbers in save order. The weekly subject plan keeps "Usually period" and its per-day choice.
- **Daily plan, day status:** there are no Present / Half day / Absent buttons. A date already marked (from Home, the weekly strip or the principal) still shows "No lesson plan needed…" or the half-day reminder, with a **Change** link.
- **Home:** **Change** under "Today: …" opens **Mark your days**.
  - It shows the same Mon–Sat strip as the weekly subject plan, with today underlined and selected.
  - **‹ / Next week ›** moves between weeks: up to 8 weeks back and 3 weeks ahead.
  - Any day can be marked, including past days of this week. The sheet stays open after saving, so several days can be marked.
  - The Today line also shows the next school day's mark when one exists, for example "Today: Present · Mon, 30 Nov: Absent".

## 28 November 2026: weekly subject plan first; day status from Home and the weekly plan (owner decision)
- **Plan order:** the Weekly subject plan is the first box and is selected for teachers who have not chosen yet. Daily plan is second. The phone remembers each teacher's last choice.
- **"This week" strip in the weekly plan:** Mon–Sat of the plan's week, each showing that day's status (Present by default).
  - Tapping a day opens the same day-status control as the daily plan: Present, Half day, Absent, or Exam or holiday.
  - Days that need no plan (absent, exam, holiday, vacation) are **skipped** when the plan fills in its days or a day is added.
  - A day not yet written that falls on one moves to the next free day.
  - A written day on such a date shows "No lesson plan needed: …" with **Remove this day**, and cannot be submitted until it is removed or its date changed.
- **Home:** the Today card ends with **"Today: Present · Change"**.
  - Change opens the same control for today, including exams and holidays with From–To dates.
  - Days in Recent lessons that have a status show a small tag next to the date (display only).
- **One record per teacher per day:** Home, the daily plan, the weekly strip and the principal's Week overview all read and write the same day status. It is stored as append-only `day-status` rows, with no new storage. Saved lessons are never changed.

## 28 November 2026: Week overview filters (owner request)
The Week overview has a **Teacher** picker: All teachers, or one teacher.

**Show** offers two choices:
- **All subjects**
- **Subjects awaiting weekly review:** only the class-and-subject rows that have lessons to review and no weekly review yet. Teachers with nothing awaiting are hidden, and substitute-only rows never count as awaiting.

The stats above the grid follow the chosen filters. The Teacher choice resets when the school changes.

## 28 November 2026: real period number (owner decision)
**What the teacher chooses.** Every lesson has a **"Which period?"** choice of **1–7 or Extra**, so P-numbers match the school timetable instead of the order plans were saved.
- **Extra:** zero period, before or after school, or a revision or extra class. It never clashes and a day can have several. It is shown as "Extra", after Period 7, on teacher screens, in lesson reviews, in the Week overview and in the Teacher 360° lesson PDFs.
- **Daily plan:** the lowest free period for that date is filled in, or Extra when 1–7 are all planned. The teacher taps another number if needed. Numbers already chosen that day are grey.
- **Weekly subject plan:** **"Usually period"** at the top applies to every day. A day can be changed on its own, shown as "Changed for this day only".
- **Clashes:** choosing a number already planned on that day shows "Period N is already planned for this day (subject · class). Free on this day: 1 · 3 · 5 · Extra." On a weekly plan only that day is affected. The plan cannot be submitted until it is changed.
- **Switching plan type:** moving between Daily and Weekly clears the chosen numbers. Daily fills free numbers again; Weekly asks for "Usually period".

**Storage.** The number is stored as a "Period number" heading at the start of the saved plan text. There is no database change.

**Where the number is used.**
- Teacher Home, Add evidence and the plan reader.
- The planner's "Already planned" list.
- Day-wise and weekly reviews and the Week overview.
- Principal Home feedback ("Period 4 · Tue 1 Dec").
- Lesson PDFs, including the index and teaching order.

**Older plans** have no number. On their day they keep save order and take the numbers the numbered lessons leave free, so existing days read as before. In the planner they are listed without a period and **never block a number**.

Code: `lib/school-success/period-number.js`. Tests: `tests/success-period-number.test.mjs`.

## 28 November 2026: day status in the Planner (owner decision, option B)
**What the teacher sees.** On a daily plan, under the lesson date:
- Three one-tap buttons: **Present · Half day · Absent**. Present is the default and needs no tap.
- An **"Exam or holiday? Mark it"** link opens big tiles for School examination, Summer vacation, Winter vacation, Festival vacation, National holiday and Additional holiday.

**What each status asks for.**
- **Half day:** which half the teacher was in school.
- **Absent:** an optional note.
- **Examination:** the type (Unit test, Periodic test, Term exam, Half-yearly or Annual) and From–To dates.
- **Vacations:** From–To dates. A festival or national holiday can also have an optional name.
- **Additional holiday:** for any other holiday the school gives, such as a sports day or a local fair. It needs a name, plus From–To dates.

**Effect on planning.**
- On an absent, exam, holiday or vacation day the period forms are hidden, with "No lesson plan needed for this day".
- Periods already planned for that day stay saved.
- On an exam day the teacher can still add a period for a class they take.
- On a half day the teacher is reminded to plan only that half's periods.

**Principal correction.**
- The Week overview has a **"This day"** row under each teacher.
- Principals, coordinators and the School Success team click a day to mark or correct it, with an optional reason.
- The teacher's planner shows "Changed by <name, role> · you marked: …".

**Storage.**
- Append-only `success_entries` rows of kind `day-status`. There is no new table, column or migration.
- Row id: `day-status-<from>-<to>-<teacher hash>-<request id>`.
- The latest row covering a date is that day's status. Earlier rows, such as the teacher's own mark before a correction, are kept.
- Teachers save only their own day; the school and name come from the PIN session.
- Staff and leaders save only for teachers on their school's list.
- Sign-ins are never returned. Who saved a status is shown by name and role.

**Not included.** Moving already-planned periods to another date, the weekly subject plan, the teacher Home screen, the principal Home and the 360° PDFs are unchanged.

Code: `lib/school-success/day-status.js`, `app/api/school-success/day-status/route.js`, `app/school-success/ui/day-status.jsx`. Tests: `tests/success-day-status.test.mjs`.

## 28 November 2026: type of class period — regular, remedial, substitute (owner decision)
**Plan form.** Each period has a switch: **Regular · Remedial · Substitute**. Regular is chosen first and keeps the full plan.
- **Remedial** asks: what you will help with (the topic), how many children (a number or group, no names), and what you will do.
- **Substitute** asks: class, subject, topic, and what was done in the class.

**Storage.** The type is saved inside the plan text as a "Period type" heading, followed by the short answers. There is no database change, and plans without the heading are regular lessons. See `lib/school-success/period-types.js`.

**Counts.**
- A remedial class's plan counts under **Remedial support** in Teacher 360° and School 360°, not as a lesson plan.
- A substitute class is not a lesson plan and is not counted. It is never awaiting review, not part of the academic review counts, not covered by a weekly review, and not on the principal's "This week" chips.

**Labels.**
- Week overview cells show the period number and type: "P1 ✓ ahead", "P4 Remedial ✓", "P1 Substitute · not for review". Hovering gives the period, day, type, topic, submission time and review status.
- Day-wise and weekly period cards show a Remedial or Substitute tag.
- Lesson PDFs name the type on each lesson and in the index. A substitute class shows "Substitute" in the Review column.

The teacher's Home screen is unchanged. Tests: `tests/success-period-types.test.mjs`.

## 28 November 2026: lesson PDFs by planned date, Week overview planning grid, principal lesson PDF (owner decision)
**Lesson PDFs follow the planned date.**
- Applies to the Teacher 360° report's "Open lesson documentation" PDFs, Lesson records, and the principal's download.
- A lesson is included when the day it was planned for falls in the dates, not when it was submitted. A week planned on Sunday shows Monday's lessons under Monday.
- Each lesson carries its whole record: all evidence, reflections and reviews, even those added after the dates. Lessons are in teaching order: planned day, then period.
- Every lesson shows **Planned for**, **Plan submitted** and **Taught**.

**Index.**
- Grouped by planned day, with each lesson's period and when its plan was submitted.
- A **Review** column says Weekly, Period, Weekly + Period, or not reviewed.
- Each weekly review is its own row after the last lesson it covers, with its page.

**Weekly reviews in the PDF.**
- A weekly review is printed once, after the last lesson of that class and subject in the week it covers.
- Each of its other lessons shows one line: "Reviewed in the weekly review … — see page N".
- Period reviews stay with their own lesson.

**Week overview (Lesson reviews).**
- One block per teacher, one row per class and subject, one column per day.
- Each lesson shows when its plan was submitted against its planned day (✓ ahead, = same day, +n days late) and whether it is reviewed (Weekly, Reviewed or Awaiting). Tapping it opens that day.
- Columns: "This week" (planned ahead and reviewed counts) and "Weekly review" (done, or open to write it).
- Summary strip: lessons planned, planned ahead, same day, written after the lesson, lessons reviewed.

**Principal, coordinator and school management.** Profile menu → **Download lesson PDF**:
- teacher, dates (up to 100 days), and one class and subject or all;
- the same PDF, built in the browser from the school's own data.

**Data.**
- The portal read also returns lessons planned for the dates (`recordQuery`).
- Share links accept evidence of either selection, so reports exported earlier still open.
- Code: `lesson-records.js` (scope `planned`, `comparePlanned`), `lesson-report-pdf.js`, `weekly-review.js` (`planningOf`), `review-screens.jsx`, `leader-lesson-pdf.jsx`, `lesson-snapshots.js`, `read-query.js`, `report-shares/route.js`.
- Tests: `tests/success-lesson-pdf-planned.test.mjs`.

## 24 November 2026: sign-in fixes (owner decision)
- **Passwords:** every Vision and School Success account uses one rule, 6 to 128 characters (6 digits are fine), with no uppercase, number or symbol requirement. It covers:
  - first sign-in;
  - password change and reset;
  - starting passwords set by Super Admin, consultants and school management, including bulk import.
  The rule lives in `lib/password-policy.js`.
- **Adding a leader with an existing mobile number** is refused, with "This mobile number is already registered. Please change the details and use a different mobile number." (or "already a school leader for this school"). Previously the existing account was linked, keeping its own password and email, so the leader could not sign in with what was shared.
- **Accounts linked earlier:** they have no Reset password button. Remove them from the school and add the person again with a mobile number that has no account, or reset their password where the account was created.

## 24 November 2026: School Success's own sign-in (owner decision)
School Success and Vision literacy are separate programmes, and School Success staff sign in at **schoolsuccess.in/school-success**.
- **Sign-in page:**
  - School Success branding, mobile number (or email) and password;
  - friendly errors ("The mobile number or password is not correct.").
  It is shown whenever a principal, coordinator, school management member or consultant is not signed in. There is no "Sign in to Vision" button.
- **First sign-in:** "Set your own password" (at least 6 characters), then straight into School Success.
- **No access:** a signed-in account without School Success access sees "No School Success access", with Sign out.
- **Sign out:** stays on School Success's sign-in page.
- **Unchanged:** teachers keep the school link and PIN; Vision's own sign-in page; user management.
- **Accounts:** leader accounts are created in School Success → School leaders. Their access comes from School Success module access, not Vision school memberships, so they do not appear in Vision's user management. The shared sign-in service only checks the password.
- **Code:** `app/school-success/ui/success-sign-in.jsx`, wired in `portal.jsx`.
- **Tests:** `tests/success-sign-in.test.mjs`. A phone browser check of the whole flow was run with a fake sign-in service.

## 24 November 2026: User management and "who gave the review"
- **User management:** "Schools & teachers" is renamed **User management**.
  - Actions at the top: **Add school**, **Add teacher** and **Add school leader** (Super Admin).
  - Two tabs: **Schools & teachers** and **School leaders**.
  - **Add school leader** opens the School leaders tab with the form ready. With a single school, it is preselected.
- **Reviewer on every review:**
  - **Saved with each new review:** the reviewer's name and role (Principal / Coordinator / School management / Consultant / Super Admin), stored with the rubric in the review's existing record. There is no schema change.
  - **Older reviews:** labelled by how the reviewer signed in: "School leader" for mobile sign-ins, otherwise "School Success team".
  - **Where it shows:**
    - teacher Feedback tab ("From Meera Rao, Principal");
    - Lesson reviews list ("Feedback recorded by …");
    - review window and principal "Feedback given" ("— Meera Rao, Principal" under the remarks);
    - lesson documentation text.
- **Tests:** `tests/success-reviewer-name.test.mjs`.
