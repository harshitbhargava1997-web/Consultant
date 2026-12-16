# School Success: decision log

Owner decisions in date order, from the Claude Code sessions of 17 November – 1 December 2026. Use this together with `school-success-handover.md` (how we work, what is live, next steps). PR numbers refer to `harshitbhargava1997-web/Consultant`. "Owner" = the product owner; their contact details are private and are not recorded here.

Standing rules the owner set at the start (still in force): branch from `commercial-staging`; no merges, deployments, database migrations, destructive operations or credential changes without explicit approval; never expose secrets or student/teacher details; never claim a test, review or check that did not happen. Merge and deploy only on "release PR N". From mid-November the owner often approved releases without the separate Codex review ("merge and deploy without the codex review").

## 17 November: lesson reporting (PRs 5–9)
- Teacher 360° lesson reporting phases A–D approved: lesson records data layer, lesson documentation PDFs, on-screen lesson records, verification.
- Reporting period ambiguity resolved with tests for evidence submitted outside the chosen dates; PDFs checked with long names.
- Teacher 360° export failure ("Lesson documentation could not be stored") investigated and fixed (PR 9).

## 18 November: uploads, shared reports, capacity (PRs 10–12)
- Teacher lesson-preparation upload failure on iPhone fixed first (PR 10).
- Parent Teacher 360° usage PDF must not include free-text classroom observations (PR 11).
- One complete consolidated lesson report with two access choices: **"Anyone with the link" (default)** or "Require school sign-in". The choice changes only who can open it (PR 12).
- Capacity discussion (10,000 teachers): stay on Supabase + Vercel, Mumbai region; the current cohort (about 250 teachers, 32 schools) fits the current setup. A custom media domain mattered more than paid backups at this stage.
- Brand discussion: literacy programme and School Success kept as separate businesses.

## 21–22 November: one-page planning, PIN, domain (PRs 16–21)
- Planning: **weekly subject plan OR daily plan (next day, several periods)**, the teacher's choice. One single form per period, not step-by-step screens. No sentence-starter buttons; placeholder text inside the boxes instead. Quick buttons and thinking levels dropped. Fields are not labelled "optional".
- Feedback from consultants is visible to the teacher through the school link.
- **Teacher PIN** sign-in: language → teacher name → PIN. Default PIN 123456 set by admin; the teacher then makes her own (PR 18).
- Domain: **schoolsuccess.in** bought from GoDaddy, DNS on Cloudflare, pointed at the Vercel project. Portal name "Vision School Success"; a second domain may come later.
- Upload errors keep the teacher's typed details and files on the page so a retry is possible.
- Usage & reports were merged into **Teacher 360°**; the separate Evidence feed was removed (PR 21).

## 22–24 November: school leaders, teacher app UI (PRs 22–34)
- **School leaders** (principal, coordinator, then owner/school management) added only by Super Admin; starting password then changed by the user; minimum 6 characters; duplicate phone/email is refused with a clear message (all stakeholders).
- Teacher 360° KPI settings: tick/untick for lesson plan and lesson preparation sections; book usage consolidation is not mandatory.
- Evidence categories kept: lesson plan, classroom activities, student written work, remedial support, after-class reflections, student portfolio/assessment. Previous-portal categories (audio notes, phonics evidence, artefacts) removed.
- Teacher home redesign approved (today's lesson plans, read the plan in class, add evidence, month counts, recent plans with date filter, feedback). "Copy previous plan" not needed.
- **"Noted" button** on feedback so reviewers know the teacher read it.
- Principal dashboard: review-focused only (date, teacher filters), not other admin detail.
- Reviews show **who gave the review**. Super Admin manages schools and teachers in User management.
- School Success stays inside the Vision repository but is an independent programme (see CLAUDE.md).

## 25 November: walkthrough video, short links, plan PDFs (PRs 35–39)
- Teacher walkthrough video: portal screens in English, **voice in Hindi**. Voice service: **Sarvam AI** (no Google Cloud card); voice **Neha** chosen after listening to samples. After-class reflection is described as required, not optional.
- Video hosted on YouTube **unlisted**, played inside the portal with our own controls (no YouTube links or sharing). Teachers watch it after first PIN sign-in; Super Admin sees who watched.
- **Short school links** with an auto-generated code per school (PR 37).
- Introduction message for school leaders drafted (owner calls first, then shares).
- **No PDF is generated for each saved lesson plan** any more; plans are stored as text and reports read them from the lesson records (Teacher 360° / School 360° unchanged in content).
- Planning shows saved periods with green ticks; a new period starts at the next number. Editing a saved period: not needed.
- Home "Recent lessons" filters: **Tomorrow, This week, This month, date** (Today is already on home) (PR 39).

## 26 November: pre-primary subjects, reviews (PRs 40–44)
- Review and PDFs use the new plan format (learning outcome, materials, teacher activity, student activity…).
- **Pre-primary subjects**: Phonics / Literacy, Numeracy, EVS, Gross and fine motor activities, Stories and rhymes, Art and craft, Hindi, Playtime (+ extracurricular). "All subjects together" removed (PR 40).
- **Lesson reviews**: single-day review or weekly review (one teacher, one class, one subject for the week). Reviews flow into Teacher 360° and School 360° reports and PDFs (PRs 41–42).
- Written reflections show as text, not as a broken attachment.
- Principal dashboard upgrade with feedback (PRs 43–44).

## 27 November: editing reviews, highlights, AI (discussion) (PRs 45–46)
- Super Admin, principal, coordinator and school owner can **edit feedback and ratings** for planning and execution (PR 45), shown in both 360° reports.
- **Yellow highlights** only inside the lesson documentation text, added by any reviewer; the PDF marks highlighted text. The shareable no-sign-in copy has a highlights on/off choice (PR 46).
- AI lesson-plan drafts from chapter photos, AI review drafting: **discussed, cost estimated, not being built now**.
- Holistic progress card / competency-based assessment: discussion only. Use the official NCF foundational-stage curricular goals and competency list; the owner can provide NEP/NCF documents and NCERT books (nursery–grade 8) for mapping.

## 28 November: planned-day PDFs, period types, day status (PRs 47–53)
- Lesson PDF for reviewers can be built **by planned day** (not submission day), with an index showing review type; a weekly review appears once (PR 47). The planning summary overview belongs in Lesson reviews → week overview, not in Teacher 360°.
- Week overview shows "Period 1, Period 2…" for each day (no merging of weekly views).
- **Period types**: Regular, Remedial (counts under Remedial support), Substitute (one line, not counted, never awaiting review), chosen when selecting the period (PR 48).
- **Day status** from the planner/home: Present, Absent, Half day, exams (unit test, periodic test, term, half-yearly, annual), vacations (summer/winter), plus custom additional holidays (PR 49). Marking works for the whole week and reflects in the weekly plan.
- Weekly plan: the teacher picks the period number per day; no "usual period" to remember. Periods 1–7 plus **8 = "Extra period"** that never clashes and can repeat.
- Lesson reviews week overview: filter by individual teacher.
- PRs 50–53 released one by one.

## 30 November: consultants, CRM, filters, Library pilot (PRs 54–66)
- **Consultant logins** (email + password) for their allocated schools; consultants can add schools, which wait for Super Admin approval; Super Admin sees them (PR 54).
- Overview "My day" and School CRM redesign: weekly connect targets set by Super Admin (consultants can plan more), overdue items, calls, schools to connect; the original CRM school page design kept, with teacher tickets (PRs 55–58).
- Archived schools: select to restore or delete (PR 59).
- **One filter bar** (consultant for Super Admin, school, period) across modules; at most 100 days per range; **defaults to This week** (PR 60). A "this month for 360° pages" change (PR 61) was dropped/reverted.
- AI for reviews (Gemini key etc.): **dropped for now**, maybe later terms.
- **Library pilot**, built from scratch inside School Success (not reusing Vision literacy code), School Success green style:
  - LKG has a Reading Book and a Writing Book; groups → letters → pages (Learn, Find and Read; Big and Small letter).
  - Small icons on the page (sound, video, doodle). **Teacher strip** (story, rhyme, summary video, puppets & flashcards, activity & game, check & answers) is teacher-only: hidden on the projector and in the student edition. Two printed editions: student and teacher.
  - Jolly-Phonics-style flow: story with puppets → action → song → activity → worksheet → writing → check, as a step-by-step **Teach this lesson** mode.
  - **Letter check after each class + group check**, re-check of flagged children only, scores per letter and group, **Student 360°** (admin, opens on This month).
  - Pilot switch per school and per teacher by Super Admin; student user management (roll number, first name, class only).
  - Released as PRs 63–66. Upload is by spreadsheet for now.

## 1 December: training videos, 360° counts, CRM, health, Library architecture (PRs 67–73)
- **Training button** in the teacher top bar (same size as the logo) showing "Training · N pending"; sheet lists Portal walkthrough and Lesson plan training with Pending / Completed (PR 67).
- Videos **resume where left**; going back is free, **going forward only up to what was already watched** (PR 69); earlier viewers resume at their old percentage (PR 70).
- Weekly review test made date-independent (PR 68).
- Updated walkthrough video: opening "Hello teachers! School Success टीचर पोर्टल में आपका स्वागत है…", weekly **or** daily plan as the teacher's choice, Recent lessons tap → plan and camera → evidence. Must not cut mid-way and voice must match the screen: rebuilt sentence by sentence (made, not yet uploaded). Replacing the YouTube link makes every teacher watch again (progress is per video).
- Higgsfield connector is catalog/read-only here; AI video is for promos/intros, never for screen walkthroughs.
- **Teacher 360° / School 360° count lesson plans by planned day**, like Lesson reviews. "Lesson preparation" = app time from the usage import; "Lesson plans" = lesson documentation from the portal; the overview groups the two and adds a Lesson plans column (PR 71).
- **School CRM on one page**: the separate "All records, templates & archive" screen removed; tickets and calls updated in place; archived records read-only on the school page; call script & WhatsApp templates as a card; export per school; **pinned schools saved with each person's account** (follow across devices) and first in the School filter (PR 72).
- **School health** with dates (Today default, This week, Last week, This month, pick dates); health stays "as of today"; the reason is shown under each label (overdue / no connected call in N days / calls short / target met) (PR 73).
- **Library architecture** (discussion, prototypes in `docs/prototypes/`):
  - Teacher: Grade → shelves (Digital Books, Additional Material, E-Books) → book → chapters → chapter tabs (Contents, Videos, Activities, Quiz/Check) → section page.
  - Same structure for admin, with **Excel bulk upload and individual editing**, both into the draft.
  - Not every page has video, rhyme, story, action or summary video: each resource can be **switched off**, and teachers never see empty buttons.
  - Use **topics/chapters, not just letters**, so higher classes and NCERT-mapped books fit later: Book → Chapter → optional Topic → Sections → content blocks, with NCF/NCERT tags.
  - **Pre-primary: resources in the teacher strip. Primary: resources inside the book page.**
  - **Focus first on pre-primary development.** No code yet; next is an architecture note and a migration proposal for approval.
- Account switch: work continues from another Claude account; the repo (CLAUDE.md, handover, this log, prototypes) is the shared memory. At the end of each session, update the handover and this log and push.

## 2 December: Library teacher flow and lessons (PR 74 docs)
- Docs, decision log and `AGENTS.md` merged to `commercial-staging` (PR 74), so Claude (either account) and ChatGPT Codex share the same rules and docs. Codex started the pre-primary Library proposal; Vercel preview builds on its PR are fine (previews never change the live site).
- **Teacher flow: keep the first Library prototype as it is** (https://claude.ai/artifact/RGDBXA3LsyRhcdbHkd6bFk): book cover → picker for one group at a time ("Group 2 · E e ▾") → tabs Contents · Videos · Activities · Group check. Page content (sound/video/doodle icons, find-it, blends, tracing, teacher strip, projector, QR/student edition, flashcards), videos, letter checks, group check, re-check, class progress and Student 360° stay unchanged. v2's data model and admin (chapters/topics/sections/blocks, on/off, tags, Excel upload, editor, versions) sit underneath.
- **Activities are ready lesson plans**, one per class, in the portal's six plan fields (Why – learning objective; Teaching-learning materials; Teacher activity; Student activity; Practice & apply; Review / next step), plus timed steps and resources:
  - **Teach this lesson**: step by step with a timer; the last step is the letter check; then evidence.
  - **Use in my plan**: fills the existing Daily plan for a chosen day and period, all fields editable, tagged "From Library · book · group · topic · version".
  - **Plan whole group**: one class per school day, skipping holidays and exams from day status.
- Prototype saved: `docs/prototypes/library-lessons.html` (sample content; Contents and Videos tabs are simplified there, the real ones are in the first prototype).
- Open: whether an edited Library plan keeps its "From Library" tag (suggested: yes, marked "edited").

## 4 December: teachers edit, cancel or add a note to a saved plan
- Owner question: should a teacher be able to edit or delete a lesson plan she has submitted? Decision: **edit until the lesson day, cancel instead of delete, notes always**. Mock-up first, then built (branch `feature/plan-edit-cancel`).
- **Edit**: allowed up to and including the planned day, while the plan has no review and no evidence. **After the lesson day but before review: blocked** (owner's answer). The first submission time is kept, so "ahead / same day / late" stays true; reviewers see "Edited", the teacher's notes and "View changes" (the first submitted plan).
- **Cancel, never delete**: one tap on a required reason (wrong day or period, wrong class or subject, made twice, class not held, other). Allowed until the plan is reviewed or has evidence. A cancelled plan leaves the teacher's Home and every count; reviewers see it in "Plans cancelled by teachers this week". Real deletion stays a Super Admin matter (not built).
- **Note**: always allowed (also after review), for example "Used the fruit chart instead".
- The saved lesson record is never changed. Each change is its own School Success setting (`planChange:<record id>`) with an audit row, applied when plans are read. No database migration.
- Released as PR 92 (merged and deployed to schoolsuccess.in on 4 December).
- **ChatGPT Codex is no longer used** (owner, 3 December): it could confuse the system and the portal. PR 75 (Codex Library proposal) was closed unmerged. Work continues in Claude only (either account).

## 4 December: teacher stuck on "Choose a teacher from this school"
- Owner report: a manually added teacher opening the school link saw "Choose a teacher from this school" with only "Try again". Cause: the teacher name saved on the phone was no longer on the school's teacher list (imported and manual teachers are both on it), and the app only forgot the saved name when the PIN session ended, so "Try again" repeated the error.
- Fix 1: when the saved name is not on the school's list, the phone forgets it and shows "Choose your name" again.
- Fix 2: manual teachers are stored by email, and adding a teacher with an email that already belonged to another teacher silently replaced that teacher. Now this is refused with a message naming the teacher who has the email. Super Admin editing that same teacher can still rename them.
- Released as PR 94 (4 December). After release: check in User management that the affected teacher's name and school are right and no other teacher shares their email (the live database could not be read from the Claude session).

## 4 December: Experiential phonics, the phoneme master in the Library editor
- Literacy curriculum only for now, and **only the School Success Library, not Vision literacy**. The Nursery PDF was made by the owner outside the app; from now on there is **one master record per phoneme, kept in the Library editor** ("there only we can keep as a repository"). Details: `school-success-library-phonics.md`.
- Framework: the owner's "Experiential Phonics and Integrated Content Development" (ELPS, story with the 10-step experiential sequence as a teacher–child script, chant and rhyme with movements, lesson plan with remediation, resources, storyboards, quality validation). Develop **letter A only** as the prototype; never change approved actions or vocabulary, overwrite content, change databases, deploy or write the whole curriculum without approval.
- Letter A: no brushing the ant away ("cry like a baby or pinching like an ant is better"); **one story** that joins the experience and the picture words (not two); keep the four words apple, ant, axe, arrow (no alligator); action and characters approved: Chiti's pinch leads into cry like a baby; Chiti the ant and Nanaji.
- "go" for the editor change (PR 1 of the plan): sound (IPA), review status and a lock on approved letters, teacher scripts, Super Admin only blocks, the Experiential phonics pages and quality checks (advice only). Teach mode and plans in 11 parts (PR 2) waits for its own go.


## 6 December: classes up to Grade 8
- School Success is moving to Nursery–Grade 8. Lesson plans, students (including roster import) and Library books now offer Grade 6, 7 and 8. Reports, filters, reviews, Teacher 360° and School 360° already show any class.
- Grades 6–8 subjects (owner's choice, the middle-school list): English, English Grammar, Hindi, Sanskrit, Mathematics, Science, Social Science, Computer, General Knowledge (GK), Art and craft, Extracurricular / co-curricular. No EVS or Phonics. Other classes are unchanged.
- Vision literacy's own class list (`lib/teacher-portal/domain.js`) is a separate programme and was not changed.
- Released as PR 99 (6 December).

## 6 December: review drafts from a chat reply (PRs 100–101)
- AI review drafting is **built as copy and paste**, with no API and no cost: the team uses its own Claude, ChatGPT or Gemini subscriptions. Details: `school-success-ai-review-drafts.md`.
- Only Super Admin and consultants see it. **No AI or provider name appears** for teachers, principals, coordinators or owners. Drafts are made only when the button is pressed.
- Names are hidden in the browser before copying. **Photos and videos are never sent.**
- **Execution comes from written reflections only** and must be confirmed before saving. With no reflections, the reply says "Not enough evidence" and Execution is left blank.
- Review notes and the weekly focus are limited to **1,500 characters**.
- First live test (Grade 1 B English, Claude Haiku): about 4 out of 5. PR 101 fixed what it showed: speak to the teacher as "you", use the day and topic instead of codes, name a topic/outcome mismatch, highlight only the teacher's own words.
- Local AI on the owner's laptop: possible with the same copy and paste, but weaker. Stay with the subscriptions.

## 6 December: weekly and monthly reports parked
- Two reports discussed, with a mock-up for each:
  - a short **weekly principal report** (portal, WhatsApp text, one-page PDF);
  - a **monthly 360° report** (a summary page, teacher cards, today's tables as an appendix).
- Owner: **keep as ideas, not being built now**. Saved in `school-success-report-ideas.md`. (Later the same day the owner asked for the weekly report to be built: see below, PR 103. The monthly report stays parked.)
- Owner noticed content (book) usage missing from the 360° report while preparation time shows. Likely cause: activity names in the usage file that the portal skips without saying so. Waiting for the names from the file. No change made.

## 6 December: weekly principal report
- The owner liked the weekly report mock-up and asked for it **in the principal portal and as a WhatsApp message with the full report attached as a PDF**, the PDF looking like the portal, with graphs.
- Weekly report every week; the Teacher 360° combined PDF stays the detailed pack, monthly or on request.
- Prepared and published by the School Success team only; principals, coordinators and owners read it in a new **Report** tab. Numbers are worked out on the server; words are written by the team, by hand or with the masked Copy for AI. No AI or provider name shown to schools.
- Sharing uses the phone's share menu (PDF + message together); otherwise the PDF downloads and the message is copied. The portal does not send WhatsApp messages itself.
- No database change: each report is a School Success setting with earlier versions kept and an audit row per publish. Details: `school-success-weekly-principal-report.md`.
- Released as PR 103 (6 December).

## 6 December: Teacher 360° combined PDF as a school report
- Owner request: the combined PDF downloaded as a "bulk" file; it should come out as a consolidated report with the school name and the review period, easy to send to school owners.
- No separate cover page (the PDF still opens on the consolidated tables). The first page reads "School 360° report · School overview", the school name and "Review period: 1 Nov – 30 Nov 2026 | N teachers | N working days"; every page footer names the school and the period.
- File names: "School 360 report - <school> - 1 Nov to 30 Nov 2026.pdf" (one school selected), "School 360 report - N schools - …" for several, "Teacher 360 report - <teacher> - <school> - …" for one teacher, and the ZIP and KPI workbook to match. The card is now "School report downloads".
- Released as PR 104 (6 December).

## 7 December: academic planner (part 1)
- Owner: enhance the principal portal like the teacher portal. Bottom bar This week · Weekly · Report · Feedback · **More**; More holds the Day-wise review and an **Academic planner** for the whole year (exams, tentative allowed; holidays; festivals; co-curricular activities), which teachers also get.
- Session usually April–March but the start and end dates are chosen. Editors: principal, owner, coordinator, and the School Success team on the school's behalf. Teachers' own day marks stay alongside.
- A new session starts with national holidays, festivals and winter vacation (plus summer vacation and observance days), each marked to check because dates differ by state.
- Planning per NEP stage (Foundational, Preparatory, Middle) or chosen grades; activity kinds shown as chips; Indian context (CBSE-style exam names, Working Saturday).
- Teachers: Home stays as it is (one slim line for the next two days); the calendar is under **More → School calendar**, like the principal's More. The Library tab moved under More too.
- Planner downloads/prints as a PDF and is shared on WhatsApp with teachers (phone share menu; the portal never sends messages).
- Built as part 1. Part 2 (later): planner holidays in report working days and lesson-plan warnings. Details: `school-success-academic-planner.md`.
- Released as PR 105 (7 December).

## 7 December: academic planner (part 2) and principal date filter
- Owner: count planner holidays in the report. Whole-school holidays from published planners are merged with saved school holiday calendars and left out of working days when the report option is on. Stage and grade holidays are not counted (reports are per teacher/school).
- Owner asked how the Super Admin sees it: the staff Academic planner page shows an overview of all schools' planners; opening one allows edit, publish, Download PDF and WhatsApp share.
- Lesson plans for a day with a holiday or exam in the planner show a note; saving is never blocked.
- Owner: principal date filter should be Today · This week · Dates, and Dates did not work. Cause: choosing Dates with no dates yet crashed the screen ("Invalid time value"). Fixed; Last week and This month chips removed.
- Released as PR 106 (7 December).

## 7 December: classroom visits by the team and school leaders
- Owner: principals and coordinators record classroom observations like the team does; the visit reaches the teacher as feedback; PDFs for everyone.
- Owner's answers: everyone at the school (principal, coordinators, owner) and the School Success team see a principal's visit; the teacher sees their own, never colleagues'; shared only when the observer taps Share; the same rubric for everyone; teachers respond with Noted; edits after sharing are allowed; leaders record visits for their own school.
- Structure: Flow of class → High points → Recommendations → Overall feedback, A/B/C rubric (– = not observed), up to three next steps.
- Edits keep earlier versions; the teacher is asked to read the update and tap Noted again.
- Storage option A (no database change): School Success settings per month and school. Earlier visits stay read-only.
- Details: `school-success-classroom-visits.md`.
- Released as PR 108 (7 December).

## 7 December: School Growth 360° (marketing module), design stage
- Owner: a module that helps schools win admissions and keep families, for the principal, owner and an admissions counsellor or front office. Teachers use only a Growth button during campaigns. Parents never log in (WhatsApp and PDF only).
- Owner confirmed eleven playbooks: door to door with teachers, parent referral drive, open day or demo class, public speaking event, society stall, calling, Google reviews, social media and Google ads, feeder play schools, print and outdoor, renewal meetings.
- Door to door, as the owner ran it: teachers give the brochure, take the number with consent, and share the school's WhatsApp community link. The community is an announcement group or channel where only admins post.
- School Success provides guidance, instructions, training, monitoring and optimisation with every playbook.
- Storage is a proposal only (`migrations/proposed/school-growth-360.sql`, merged as files with PR 110 on 7 December), waiting for the owner's decisions; not applied to any database. Playbook content lives in code: `lib/school-success/growth-playbooks.js` (no screens use it yet).

## 8 December: School Growth 360° stage 1
- Owner answered the proposal's decisions: tables approved, **staging first**; teacher Growth button approved; admissions counsellor as a **new role**; Growth 360° is a **paid add-on switched on per school** (Super Admin only, off by default). Retention (3) and bot protection (5) still open.
- Owner: there is one app and one live database; the separate "staging" Supabase project is an old paused copy. So "staging first" means the owner applies the tables with a backup when ready; nothing was run on any live database.
- Built on branch `claude/growth-360-stage-1` (not merged): Growth 360° menu for staff and principals, counsellor sign-in that sees only Growth, teacher Growth button, public bilingual enquiry form. Details and gaps: `school-growth-360-stage-1.md`.
- QR picture deferred: adding the `qrcode` package needs the owner's approval.
- Released stage 1 as PR 112 (8 December) on the owner's "release PR 112". Live check: the public form answers "closed" while the tables are not applied.

## 8 December: School Growth 360° stage 2
- Owner asked for stage 2. Built on branch `claude/growth-360-stage-2` with the already-proposed tables (no new SQL): renewals, referring families, Google review counts, monthly report with PDF and WhatsApp share.
- Choices made while building (owner can change): renewals (student names) are for leaders and the School Success team, not the admissions counsellor; class teachers do not mark renewals yet (would be a new teacher permission); the agreed referral thank-you can be marked only after a friend's child is admitted; nothing past its delete date is removed (retention, decision 3, still open). Details: `school-growth-360-stage-2.md`.

## 8 December: Growth 360° tables applied to live
- Owner said "Apply the Growth tables to live". Applied `migrations/proposed/school-growth-360.sql` unchanged (one transaction) to the live database `amtjvwroaennfypurkji` as Supabase migration `school_growth_360`. There was no staging run first: the owner chose to go straight to live. On the Free plan there is no downloadable backup, and the change only adds new tables.
- Checked after applying: 13 `growth_*` tables, all with RLS on, no policies, no access for anon or authenticated, and service role can write. The two functions run for the service role only. No other table changed. The live public form still answers, and Vercel showed no runtime errors in the hour after.
- Supabase's security check flags the two growth functions for "search_path not fixed" (WARN). Neither is callable by anon or signed-in users. Fixing it is optional and not done.
- The add-on stays off for every school until Super Admin switches it on.

## 8 December: "School Success" in the browser tab
- Owner asked for "School Success" everywhere instead of "Vision". Every page under `/school-success` (staff portal, principal app, counsellor, report and share links, the parent enquiry form) now shows **School Success** in the browser tab (`app/school-success/layout.jsx`). Pages of the Vision literacy programme (`/`, `/teacher-portal/...`) keep their Vision titles, because the two programmes stay separate. The short school links (`schoolsuccess.in/<school>-<code>`) already said "School Success · Teacher portal".
- Same day: the Vercel project was renamed `vision-school-commercial-staging` → **`school-success`** (owner's "Rename Vercel"). The project id, domains (schoolsuccess.in, www.schoolsuccess.in, and the old vision-school-commercial-staging.vercel.app, which R2 upload CORS still uses), environment variables and deployments are unchanged. The GitHub repository keeps its name for now, because it also feeds the old "consultant" Vercel project. The owner renames the Supabase organisation and project in the dashboard; the database address does not change.

## 8 December: old Streamlit app and consultant code removed
- Owner: the old "consultant" project and the Streamlit app are closed; the repository is for the School Success portal and the Vision literacy programme only.
- Removed from `commercial-staging`: the Streamlit Python files, `requirements.txt`, `README_GITHUB.md` and its two CSV files (they remain in git history). The root SQL files are the original Vision literacy schema, already applied to the live database, so they were moved, not deleted, to `commercial-web/migrations/vision-literacy-history/` (marked "do not run again").
- The `main` branch and the old "consultant" Vercel project are not changed by this PR: the owner sets `commercial-staging` as the default branch and deletes the Vercel project in the dashboard.

## 8 December: enquiry form error message, Growth function warning
- Parent enquiry form: if the server has an error, the page now says "This form could not be opened. Please try again later or call the school." instead of going blank (PR 116, live).
- Owner: "fix the function warning". Applied to live (Supabase migration `growth_functions_fixed_search_path`): `growth_events_append_only` and `growth_purge_expired` now run with an empty search path, which clears the Supabase "Function Search Path Mutable" warning. No data, table, role or policy changed. Checked afterwards: the append-only guard still blocks changes (tested on a temporary table that was rolled back), and the purge function still runs. Record: `migrations/proposed/school-growth-360-search-path.sql`.
- Other Supabase advisor notices were left alone: they belong to the Vision literacy programme's older functions and tables, or are dashboard settings (leaked-password protection), and need separate owner decisions.

## 9 December: Growth 360° visual polish
- Look and layout only; no data, route, permission or database change. Growth 360° now has a branded header with the season chip, pill-style tabs, icon stat tiles (with a seats meter), initials avatars on enquiry rows, playbook icons and "when" chips, and a clearer campaign checklist (checkbox beside the text).
- Rows use a grid (avatar, text, stage chip, arrow) so nothing wraps on a phone. Checked with Playwright on a desktop and a phone viewport against the real routes on a throwaway local database: no horizontal overflow on any tab, no console errors. `npm run build` passes; growth tests: 27 pass, 0 fail (the PostgreSQL-backed ones need a database).
- Next (owner order): the Promote prompt kit, then printable templates.

## 9 December: Growth 360° Promote kit
- Owner: the Promote tab is for the School Success team, principals, owners and the admissions counsellor; save each school's facts card and drafts: yes.
- Built: a Promote tab with a school facts card and 17 kinds of material (brochure, flyer, poster, hoarding, admissions-open, open day invite, social posts, WhatsApp, Google and Facebook/Instagram ads, review request, 30 s and 60 s video scripts, storyboard, English/Hindi voice-over, AI picture and video prompts). "Copy for your AI chat" builds the instructions in the browser; the reply is pasted back and kept as a draft. The portal never calls an AI. Counsellors use the card but do not edit it.
- Storage is a proposal only (`migrations/proposed/school-growth-360-promote.sql`), not applied. Until it is approved and run, prompts still work but the card and drafts are not saved. Details: `docs/school-growth-360-promote.md`.

## 9 December: Promote storage applied; printable templates with QR code
- Owner approved the Promote migration; applied to live as Supabase migration `school_growth_360_promote` (two new tables, `growth_school_facts` and `growth_promo_drafts`; RLS on, no grants to anon/authenticated, no policies). Checked afterwards. The facts card and drafts now save. PR 119 is live.
- Owner started phase 3, printable flyer templates with the campaign QR code. The `qrcode` npm package (1.5.4, exact version) was added for it.
- Built: Poster (A4), Flyer (A5 or two per A4) and QR cards (8 per A4), four colours, made in the browser from the facts card and the chosen campaign link. English only on print for now (the PDF font has no Hindi letters). No database change. Details: `docs/school-growth-360-promote.md`.

## 13 December: Parent routine form as a Growth 360° campaign
- Owner: a retention activity for current families. A two-page sheet (My child's day · holistic development / सर्वांगीण विकास, and Parent involvement · this month) goes home with each child, in English and Hindi, in Nursery–KG and Grade 1–5 versions. Owner reviewed three mock versions; their changes are in. The "look at the sun" idea was changed to morning daylight outdoors, never looking at the sun.
- Built as a new playbook, "Parent routine form", with a print panel on the campaign screen (browser print, so Hindi prints correctly). Paper only: nothing about a child is stored. Counts use the existing "Copies printed" and "Forms filled".
- Owner approved the database change; applied to live as Supabase migration `school_growth_360_parent_routine` (adds `parent_routine` to the allowed playbooks; nothing else changed). Released as PR 121. Details: `docs/school-growth-360-parent-routine.md`.


## 13 December: Parent connect and teacher scorecard (proposal)
- Owner: build a renewal front so parents see what happens in class and teachers' contact with families is visible to principals, management and the School Success team. Agreed a four-level design (teacher, principal, management, corporate) from a clickable mock-up.
- Placement (owner): teachers' and principals' tab bars stay as they are, because teachers already use the app. Teacher: More → Parents. Principal and coordinator: More → Teachers. School management: a new first tab, School. Team: Overview → School health and School 360°.
- WhatsApp and the phone carry messages; the portal keeps the record. No parent names or phone numbers are stored in this step.
- Owner plans mobile numbers for teachers and students and later sign-in by mobile number; kept for a separate proposal.
- Design note `docs/school-success-parent-connect.md`; SQL proposal `migrations/proposed/school-parent-connect.sql` (three tables), **not applied**, waiting for the owner's approval.

## 13 December: Teacher scorecard built (step 1)
- Owner: "Keep the weights and build the scorecard first." Default weights Planning 20, Evidence 25, Teaching quality 25, Parent connect 20, Responsiveness 10.
- Built with no database change: counted when read from lesson plans, evidence, weekly and period reviews, shared classroom visits and Noted. Parent connect shows "Coming next" and is left out of the overall until it exists. Areas with fewer than 3 items show "Not enough data"; their weight is shared by the others.
- Placement as agreed: principals and coordinators keep their tab bar and find **More → Teachers**; school management opens on **School · Teachers · Report · More** (This week, Weekly and Feedback moved under More for them); the team gets a **Teacher scorecards** card under School health.
- Wording: below 50 "Low: …", 50–74 "Watch: …", 75 and above "On track".

## 13 December: Everything new off until switched on; parents' numbers and Call from the portal
- **Owner:** "all these things which we have created newly now, it should be off by default from the super admins … toggle option should be there", and "put the scorecard behind a switch".
- **Built:** per-school feature switches in `success_config` (`feature:<feature>:<school>`), a Super Admin route with an audit entry for every change, and a School switches card on Super Admin's Overview. The teacher scorecard is the first switch: off for every school until switched on, including the schools that saw it after the release of PR 123.
- **Owner:** parents' names and phone numbers may be stored (optional), and teachers should call from the portal and then log the call.
- **Decided:** a fourth table, `parent_contacts` (name, relation, one 10-digit mobile number per row, one primary per child, archived not deleted). Call and WhatsApp buttons dial from the teacher's phone; calls inside the browser would need a paid calling provider and are not planned now. Numbers are shown to the class's teachers and school leaders only, not to the School Success team. The note field still refuses phone numbers.
- **Not applied:** the revised SQL waits for the owner's approval in words, because the approval given earlier covered three tables.


## 13 December: Parent connect tables applied; Parents screens built
- **Owner:** "yes, create the four tables and build Parents screen".
- **Applied:** `parent_contacts`, `parent_connect_logs`, `parent_class_updates` and `parent_ptm_sessions` in the live database (Supabase migration `school_parent_connect`). Row-level security is on with no policies, so only the server's service role can read or write them. They hold no rows until a school uses the screens.
- **Built:**
  - **Parent connect switch:** off for every school. Switching it on asks Super Admin to confirm that the school has parents' consent to store names and numbers, and that confirmation is stored with the switch.
  - **Teacher, More → Parents:** classes from their own lesson plans; Call and WhatsApp open the teacher's phone and then ask "How did it go?"; follow-ups; their own log.
  - **School leaders, More → Parent connect:** counts per teacher, open follow-ups, every contact.
- **Not yet:** the weekly class update, PTMs, Parent connect in the scorecard, and the School Success team's counts view. These tables are still empty.

## 14 December: Laptop layout for principals, school management and teachers
- **Owner:** on a laptop the principal, teacher and management dashboards looked like a phone app; they should use the screen the way Super Admin does.
- **Built:**
  - From 1024 px wide, the bottom tab bar becomes a **left menu**, like Super Admin's.
  - Everything that was under **More** is listed in the menu directly, so nothing needs the More sheet.
  - The page uses the screen's width, up to 1180 px of content.
  - Pop-up sheets (profile, More, the parent log) open as centred dialogs.
- **Unchanged:** phones and tablets under 1024 px keep the bottom tabs and More sheet. No screen, data or permission changed.

## 14 December: Principals' Weekly opens on the week overview
- **Owner:** the principal's Weekly screen should look like the School Success team's Lesson reviews → Week overview, with every teacher's classes and subjects across the week.
- **Built:**
  - For principals, coordinators and school management, **Weekly** now opens on the **Week overview** grid: the same grid, filters, counts and School PDF as the team's.
  - **"Awaiting weekly review"** on a subject opens **Review one subject** for it. A teacher's name opens their **Day-wise review**.
  - Two buttons, **Week overview** and **Review one subject**, switch between the two views.
  - A subject tapped on This week still opens straight to its review.
- **No change** to data, routes or permissions: the overview already allowed school leaders for their own school.

## 14 December: One four-area menu for every school leader
- **Owner:** principals and school management saw the same screens in different places, and much of the app sat under More. Agreed design (mock): one app with four areas, **Home, Lessons, Teachers, School**, the same for principals, coordinators and school management, with only the landing page changing by role. Step 1 is the menu.
- **Built:**
  - The menu (bottom tabs on a phone, left sidebar on a laptop) is now **Home · Lessons · Teachers · School** for every leader. More is gone; nothing is hidden.
  - Each area shows its screens as a row of buttons under the title bar:
    - **Lessons:** Week overview, One subject, One day, Reviews given.
    - **Teachers:** Scorecards (when switched on), Classroom visits, Parent connect (when switched on).
    - **School:** Scorecard (when switched on), Weekly report, Academic planner, Growth 360°.
  - Principals and coordinators open on **Home**. School management opens on **School**: the scorecard when it is switched on, otherwise the weekly report.
  - The screens themselves are unchanged. The profile menu keeps Download lesson PDF, Teacher PINs and Sign out.
  - The Week overview / Review one subject buttons added earlier the same day are replaced by the Lessons row.
- **Not changed:** permissions, data, routes, the teacher app and the team (Super Admin) pages.
- **Next steps (each its own PR):** Lessons with a side review panel, the teacher page as a hub, the Home action list, one date control and one downloads area, then People management once the owner approves the mock.

## 14 December: Area buttons fit on a phone
- **Owner:** on a phone, the Lessons buttons ran off the screen ("Reviews given" was hidden). The owner chose one bar of equal parts with short names.
- **Built:**
  - Below 640 px wide, the area buttons are one rounded bar split into equal parts, with short names:
    - **Lessons:** Week · Subject · Day · Reviews.
    - **Teachers:** Scores · Visits · Parents.
    - **School:** Scores · Report · Planner · Growth.
  - Tablets and laptops keep the full names. Screen readers always read the full name.
- **Checked:** Pixel 7 and a 320 px phone: every area fits with no sideways scrolling; the laptop is unchanged.

## 14 December: Lessons reviews open beside the week grid (step 2)
- **Owner:** step 2 of the leader-app design: review lessons without leaving the week overview.
- **Built (school leaders only; the School Success team pages are unchanged):**
  - On **Lessons › Week overview**, tapping a lesson opens that teacher's **day-wise review**. Tapping **Awaiting weekly review** (or **Weekly review done**) opens that subject's **weekly review**. Both open in a panel instead of a new screen.
  - The opened cell or button is outlined in the grid.
  - **Laptop:** the panel sits on the right. From 1400 px wide the page makes room, so the grid stays visible beside it (it scrolls sideways if needed). Between 1024 and 1399 px the panel covers the right of the grid. It closes with ✕ or Esc.
  - **Phone and tablet:** the panel fills the screen, with **← Week** to go back.
  - After a save, the panel stays open with the confirmation, and the grid behind it reloads, so the cell changes to reviewed.
  - **One subject** and **One day** stay as full screens under Lessons, for picking any teacher or date.
- **Not changed:** the review forms, saving, permissions and data.

## 14 December: Laptop menu shrinks to an icon strip
- **Owner:** a menu that can be closed, so the week grid gets more room. Agreed: shrink it to icons rather than hide it.
- **Built (school leaders, laptops only):**
  - A button at the top of the sidebar shrinks the menu from 248 px to a 72 px strip of the four icons, and opens it again.
  - Hovering an icon shows its name, and the Home count stays as a small badge.
  - The choice is remembered on that device.
  - With a review panel open at 1440 px, the grid now shows Monday to Saturday instead of three days.
  - Phones are unchanged: bottom tabs, no button.

## 14 December: Teachers: one page per teacher (step 3)
- **Owner:** step 3 of the leader-app design: everything about a teacher in one place instead of four screens.
- **Built (school leaders):**
  - **Teachers › Teachers** lists every teacher.
    - With the scorecard on: their score and reason, weakest first.
    - With it off: this week's periods and reviews, teachers with no plan first.
  - Tapping a teacher opens their page:
    - **Header:** classes and subjects, score (when on), and buttons for **Classroom visits** (opens visits filtered to them) and **Lesson PDF** (opens the download with them chosen).
    - **This week's lessons:** periods, evidence files and reviews, with each subject as a button that opens its weekly review, and **Open their day**. A teacher with no plan this week is flagged with their last plan date.
    - **Feedback, last 30 days:** how many reviews, how many not yet **Noted**, the latest two, and **All feedback** (the Feedback list filtered to them).
    - **Classroom visits, last 30 days:** shared, drafts, the last visit date and how many are not yet noted.
    - **Scorecard (when on):** the five areas.
  - **Laptop:** the list stays on the left with the page beside it. **Phone:** the list, then the page with ← All teachers.
  - The Teachers screen works whether or not the scorecard is switched on. It replaces the separate Scorecards screen; the School scorecard is unchanged.
  - Opening Teachers loads the last 30 days of lessons if they are not loaded yet.
- **Not changed:** data, permissions and routes. Everything is counted from data the app already loads (`lib/school-success/teacher-hub.js`).
- **Not yet on the page:** per-teacher parent connect numbers. Parent connect stays its own screen under Teachers.

## 14 December: Home shows only what needs acting on (step 4)
- **Owner:** step 4 of the leader-app design: Home becomes an action list; the teacher list lives under Teachers.
- **Built (school leaders):**
  - **Principals and coordinators: "Needs you today".** One line per thing to act on, each with a count, names and a button to the exact screen:
    - subjects awaiting review (last 30 days, oldest week first) → that subject's weekly review;
    - teachers with no plan this week (last week on Monday and Sunday) → Teachers;
    - feedback not yet noted after 3 days → Feedback filtered to "Not noted yet";
    - parent follow-ups due (when parent connect is on) → Parent connect;
    - your classroom visit drafts not shared → Classroom visits;
    - admission enquiries to call back (when Growth 360° is on) → Growth 360°.
  - Underneath: **This week at a glance** (teachers planned, evidence files, lessons reviewed).
  - **School management: "Needs your attention".** Oversight, not daily tasks:
    - reviews waiting more than 5 days → Week overview;
    - evidence or reviews falling two weeks running → the trend card;
    - teachers in red on the scorecard (when on) → Teachers;
    - admission enquiries waiting for a call.
  - Underneath: **Last 3 weeks** (lessons, % with evidence, % reviewed; substitute periods left out).
  - A line with nothing in it is left out; when nothing is left, Home says "Nothing needs you today". A source that fails to load is named and its line left out, never guessed.
  - The date chips and the "Your teachers" list are gone from Home; the chips stay on Feedback.
- **Not changed:** data, permissions and routes. Counted in `lib/school-success/leader-actions.js` from data the app already loads plus the existing visits, parents, growth and scorecard reads.
- **Known gap:** on a Monday "This week at a glance" is mostly zeros, because the week has just started.

## 14 December: One set of dates and one Downloads screen (step 5)
- **Owner:** step 5 of the leader-app design. Each screen had its own date controls (chips on Feedback, the scorecard and Parent connect; From/To on Classroom visits and the lesson PDF), and PDFs were spread over four screens.
- **Built (school leaders):**
  - **One date bar:** This week · Last week · This month · Last 30 days · Dates (up to 100 days). Last 30 days by default, as on Home and Teachers.
    - Used by Reviews given (was Feedback), Classroom visits, Parent connect, the School scorecard and Downloads. Chosen once, it stays as you move between them.
    - Those screens no longer show their own date controls in the leader app. The team (Super Admin) pages keep theirs.
    - Home (last 30 days), Teachers (last 30 days) and the One day / Week screens (their own day or week) are unchanged.
  - **Downloads** (School › Downloads, and the profile menu, which said "Download lesson PDF"), all for the chosen dates:
    - **Lesson PDF:** one teacher, all or one class · subject.
    - **Lesson plan submissions:** the school or one teacher, with review status optional.
    - **Classroom visits:** all or one teacher, shared visits only unless drafts are wanted.
    - **On their own screens:** links to the Weekly report and Academic planner, whose PDFs go by their own week or year.
  - A teacher's **Lesson PDF** button on Teachers now opens Downloads with that teacher chosen.
  - The Week overview's PDF note now says "the week shown" instead of pointing to a filter bar leaders do not have.
- **Not changed:** data, permissions, routes and the PDFs themselves.

## 14 December: People: students and parents (step 6a)
- **Owner:** step 6 of the leader-app design, in three parts: (a) students and parents, (b) teachers, (c) principals and coordinators (last, because it creates sign-in accounts). This entry is part (a).
- **Owner decisions:**
  - Leaders (principal, coordinator, school management) add, edit and archive their school's students, and their parents' names and mobiles, one by one or from an Excel register. Super Admin can too.
  - Class teachers can fix a listed child's first name and change a parent's details, for their own classes.
  - Super Admin and consultants get the same screen, parents included, in **User management › Students and parents** (renamed from Students). Consultants see their assigned schools only. The section keeps the name User management; leaders call the same list People.
  - Children who leave are archived, never deleted. A changed parent archives the old entry and adds a new one.
  - Parents' numbers are kept only where Parent connect is on (the switch records the families' consent).
  - Every change shows who made it ("Last changed"). The audit log holds the action and the settings key only, never a name or a number.
- **Built:**
  - **Teachers › People** (leader app; Super Admin through the same route). It shows:
    - class chips and "N students · M with a parent's number";
    - a table of roll, student, parent, masked mobile (98••••••10) and last changed, each row with Edit;
    - an Add student button and an Archived students view.
  - **Edit sheet:** roll, first name and class; Archive or Restore; and the child's parents (add, edit, remove) with the full number. If Parent connect is off, the sheet says so instead.
  - **Upload register:** Excel (.xlsx, .xls) or CSV, read in the browser.
    - Columns: roll_no, first_name and class. Optional: parent_name, relation and mobile.
    - A preview shows what each line will do. Nothing is saved until the leader confirms.
    - Parents are added only with a valid mobile, a saved child and a name. A number the child already has is skipped. The first parent becomes the main contact.
  - **Teacher Parents screen:**
    - "Fix the name" on a listed child. The child's active parents follow the new name.
    - A pencil to change a parent's details. The old entry is archived.
  - **User management › Students and parents** (Super Admin and consultants): a school picker, then the same People screen. It replaces the old Students screen. "Last changed" shows "School Success team" for Super Admin and "Name · Consultant" for consultants.
  - **Tick and archive many:** tick children (or the whole class) and archive or restore them together, for example at the end of the year. This was on the old team screen; leaders have it now too.
- **Not changed:** no migration (students stay in success_config; parents stay in parent_contacts), the Parent connect switch, and logins and permissions outside People.

## 14 December: People: teachers (step 6b)
- **Owner decisions:**
  - Leaders add teachers, archive the ones who leave and reset PINs.
  - Fixing the spelling of a teacher's name stays with the School Success team, because history is filed under the name.
  - A teacher's mobile is optional, has 10 digits, is visible to leaders and the team only, is shown masked in lists, and is stored in success_config (no migration).
  - The screen keeps the name People, with the tabs Students and parents · Teachers (· Principals and coordinators in step 6c).
- **Built:**
  - **People › Teachers** (leaders; the same route serves Super Admin and consultants). Every teacher of the school is listed, whether they came from usage reports or were added, with:
    - their masked mobile;
    - their sign-in state (own PIN, default PIN, or locked);
    - an Edit button.
    - Archived teachers have their own view. Teachers can be ticked and archived or restored together.
  - **Add teacher:**
    - Full name, plus an optional email and mobile.
    - A name already in the school, including an archived one, is refused; the leader is told to restore the archived teacher instead.
    - The teacher shows on the school link at once and signs in with the school's default PIN.
    - Without an email, they get an internal address ending in @school-portal.invalid. The directory shows it as "No email".
  - **Edit sheet:** set or remove the mobile, Reset PIN (signs them out everywhere), Archive or Restore. The name is read-only, with a note to ask School Success to change it.
- **Same rules as before:**
  - Archiving uses the existing directory archive flags, so archived teachers leave the school link and lists and their records stay.
  - PIN reset is the existing resetPin.
  - Added teachers go into success_members, as the team's Add teacher does.
  - The audit holds only the action and "teachers:[school]", never a name or a number.
- **Not changed:** renaming, the team's directory screen (apart from "No email"), and principals and coordinators (step 6c).

## 14 December: People: principals and coordinators (step 6c)
- **Owner decisions:**
  - School management and principals manage the school's leader sign-ins from People. Admissions counsellors are added here too.
  - Removed sign-ins are archived, never deleted; Super Admin restores them. The audit log holds no names or numbers.
- **Rules (checked on the server, lib/school-success/leaders.js):**
  - School management manages every role: School management, Principal, Coordinator, Admissions counsellor.
  - A principal manages principals, coordinators and admissions counsellors, but not School management.
  - A coordinator sees the list and fixes only their own name. Consultants see the list only; Super Admin keeps the Schools & teachers screen.
  - Nobody removes themselves, resets their own password or changes their own role.
  - The school always keeps at least one Principal or School management sign-in.
  - Someone who is a leader at another school too: only School Success changes their name or password (they are shared between schools, and a reset by one school would let it sign in as them elsewhere). Removing them from this school is allowed.
- **Built:**
  - **People › Principals and coordinators:** name, role, masked mobile and sign-in status; Add a leader (name, role with a one-line description of what each role sees, mobile, starting password 123456 by default, changed at first sign-in); Edit (name, role), Reset password, Remove; "My details" for one's own name.
  - The same sign-ins as Super Admin's screen: the shared code moved to lib/school-success/leader-accounts.js. A mobile number that already has a sign-in is refused.
  - **Super Admin › School leaders:** a "Removed from this school" list (removed by Super Admin or by the school) with Restore. Super Admin's Remove is now restorable too.
  - Removed sign-ins are stored per school in success_config (`leaderArchive:["School"]`: user id, role, date). No migration.
- **Tests:** tests/success-people-leaders.test.cjs (rules; both routes against an in-memory sign-in service: add, edit, reset, remove, last-principal guard, shared leaders, restore, audit without names or numbers, consultant and other-school refusals). Existing School leaders tests unchanged and passing.
- **Not done:** a live check against the real sign-in service; changing a leader's mobile number (stays with School Success).

## 14 December: Teacher sign-in with mobile number + PIN
- **Owner decision:** Option 1. Teachers may sign in at schoolsuccess.in with their mobile number and PIN, as an optional extra; the school link keeps working.
- **Rules (lib/school-success/teacher-mobile.js):**
  - Works only when the school has saved the teacher's mobile in People › Teachers and the teacher has already set their own PIN on the school link. A teacher still on the school's starting PIN must use the link first; otherwise anyone who knew their mobile could sign in with the starting PIN and choose a PIN for them.
  - The screen never reveals whether a number exists: a wrong mobile, a wrong PIN, a locked PIN and a teacher without their own PIN all get the same message. An unknown number still costs one PIN check, so timing does not tell either.
  - The PIN lockout is the school link's own (5 wrong tries, 15 minutes).
  - Archived teachers, archived schools and schools whose teacher link was never shared are refused.
  - One mobile belongs to one teacher within a school: People refuses a second. The same number in two schools is the same teacher, who chooses the school after the PIN; only schools where the PIN matches are offered.
- **Built:**
  - `/api/school-success/teacher-mobile` (login). It returns the school link's own session (the same one the link issues after a PIN), so the phone opens the teacher's school link already signed in. No new session type, nothing logged.
  - Sign-in page: "Teacher sign-in (mobile + PIN)" (also opened directly by `/school-success?teacher=1`), with English and Hindi labels, a school choice for teachers in two schools, and a tip to add the page to the home screen.
  - People › Teachers: mobile labels say it is used for sign-in; a duplicate mobile in the same school is refused.
- **Tests:** tests/success-teacher-mobile.test.cjs (real PIN store, lockout and session sealing on an in-memory table).
- **Not done:** live check against the real database; no extra rate limit beyond the per-teacher PIN lockout.
- **Update (same day, owner decision):** the sign-in page opens with two big cards: "School leaders and School Success team" (mobile or email + password) and "Teacher" (mobile + PIN). `?staff=1` and `?teacher=1` open one directly. The school link stays for existing schools, whose teachers have no mobile saved yet. SMS one-time codes may replace the PIN on the portal later.
- **Update (same day, owner decision: first sign-in with the starting PIN):** a teacher whose mobile the school saved directly, who never used the link, can sign in with the mobile + the school's starting PIN (123456 unless the school set its own). The app then makes them create their own PIN before anything opens (the link's own create step and change ticket), and the starting PIN stops working for them. This replaces the earlier rule "must set their own PIN on the link first". **Accepted risk (owner, while the project is in development):** someone who knows a teacher's mobile and the starting PIN could sign in first and choose the PIN. Planned fix: an SMS one-time code before the PIN is created.

## 14 December: Principal home counts the last 7 days
- **Owner decision:** "This week at a glance" on the principal and coordinator home counted from Monday, so on Monday and Tuesday it showed mostly zeros. It is now "Last 7 days" (today and the six days before): teachers planned, evidence files shared, lessons reviewed. The "Needs you today" list, the owner's "Last 3 weeks" table and the Dates chip screens are unchanged.
- **Not built (owner agreed):** classes on People › Teachers and parents' numbers on the teacher sheet. Parents' numbers stay in Students and parents and in the class teacher's Parent connect.

## 14 December: Principal app in five areas (Home, Classroom, Team, Parents, School)
- **Owner decision (after the clickable mock-up):** the leader menu has five areas instead of four. Each area's tab opens a page of cards, one per screen, with the Home count on a card where one is known; tapping a card opens the screen, which is unchanged.
  - Classroom: Week overview, One subject, One day, Reviews given, Classroom visits.
  - Team: Teacher progress (the old Teachers page), Teachers (names and mobiles), Principals and coordinators, Teacher PINs.
  - Parents: Students and parents, Parent connect (when switched on).
  - School: School scorecard (when on), Weekly report, Academic planner, Growth 360°, Downloads.
- People is split: its staff part goes to Team and Students and parents to Parents. No data or permission change.
- **Next (owner decision):** daily attendance by the class teacher, then exams with a flexible results and report-card template set by the school and marks entered by teachers. Fees to be discussed. Parents' app later.

## 14 December: Super Admin and consultant menu in areas (Today, Schools, Teaching, People and access, Content, Data, Settings)
- **Owner decision (after the mock-up):** the staff menu of 13 items plus two links becomes six areas and a Settings gear. Each area opens a page of cards, one per screen. Every card shows where it used to be ("Was: …"). **No screen, tab or permission changed.** The cards open the same screens as before. The list lives in `lib/school-success/admin-areas.js`, and `tests/success-admin-areas.test.mjs` checks that nothing is lost.
  - **Today:** Overview.
  - **Schools:** School CRM (with the follow-ups due count), School 360°, Academic planner, Growth 360°.
  - **Teaching:** Teacher 360°, Lesson reviews, Classroom visits, Student 360°, Teacher portal.
  - **People and access:** Schools & teachers, Students and parents, School leaders*, Consultants*, Teacher PINs, Module access* (link).
  - **Content:** Library, Library pilot*.
  - **Data:** Data & imports, Database & backup* (link).
  - **Settings (gear):** Media settings*, Teacher video*.
  - \* Super Admin only, as before. A consultant sees the same areas without Settings, and only the cards they saw before.
- **Moved, not removed:**
  - The 6 User management tabs are now cards that open User management on that tab. The tab row is unchanged.
  - Module access and Database & backup were links at the foot of the menu; now they are cards.
  - Teacher PINs was a panel at the top of School 360°; now it is its own card and page.
  - The "← Vision" link stays in the menu.
  - A teacher (non-staff) still sees only the Teacher portal.
- **Next (not in this change):** choose the school once in the top bar, show dates only where they are used, and a view-only "See as principal" (a permission change: needs owner approval first).

## 16 December: Week overview shows the whole plan on hover, and opens reviews beside the grid for the team too
- **Owner request:** on **Lesson reviews › Week overview**, see the teacher's complete lesson plan just by resting the pointer on a lesson, and open the review beside the grid (as principals already can) instead of moving to the Day-wise or Weekly screen.
- **Built:**
  - **Plan on hover (laptops and mice):** resting on a lesson for a moment shows a card beside it. The card has the teacher, period, day, class and subject, the topic, every heading of the plan with its text (learning outcome, I do, we do, you do, check learning, notes), when it was submitted (ahead, same day or late), and whether it is reviewed. The card stays on screen near the edges and can be scrolled for a long plan. It replaces the old one-line tooltip. Phones and tablets have no hover, so a tap opens the review as before.
  - The plan comes from the same read as the Day-wise review, loaded once per teacher and week and refreshed after a save. No new data or permission.
  - **Side panel for the School Success team (Super Admin and consultants):** clicking a lesson opens that teacher's Day-wise review in a panel on the right, and **Awaiting weekly review** opens that subject's Weekly review there. It closes with ✕ or Esc, the grid stays and reloads after a save, and from 1400 px wide the page makes room so the grid stays visible. This is the same panel principals have had since 14 December.
  - Principals and coordinators get the hover card too.
- **Not changed:** the review forms, saving, permissions and data. The Day-wise and Weekly tabs still work as full screens.

## 16 December: Evidence opens inside the page, the hover card shows it, and the week overview PDF follows the week shown

- **Owner request:** "while I'm hovering, I can see the lesson plans, but I cannot see the classroom activities … I need to click on it and I have to go to the different window."
- **Hover card:** below the plan, a "Classroom evidence" part lists what the teacher shared for the lesson, by section, with a count: classroom activities, written work, remedial support, portfolio/assessment and after-class reflection. Photos show as small pictures; other files show as Video, Audio or PDF tiles. Written reflections are shown as text. If nothing was shared, it says so.
- **In-page viewer** (`app/school-success/ui/evidence-viewer.jsx`): clicking a file in the hover card or in the review panel opens it over the page. It shows photos, videos (with controls), voice notes and PDFs. Arrows (or the ← → keys) move through the files of the same section. Esc, ✕ or a click outside closes only the viewer; the review panel behind stays open. "Open in new tab" stays for files the browser cannot show here, and Ctrl/⌘-click still opens a new tab. It covers the whole screen on a phone.
- **Owner report, same day:** "when I try to download the school PDF … if I change the week, but it is not changing into the PDF. Sometimes it is happening, sometimes it is not." Cause: on the staff Lesson reviews page the PDF used the date range of the filter bar at the top, not the week shown in the grid, so "Last week / Earlier / Later" did not change it. It only matched when the two happened to be the same. Now the main PDF button follows the week shown. When the filter-bar range is different, a second link "Or the filter period · dates" makes the PDF for that range (multi-week PDFs stay possible). The principal app's Downloads PDF is unchanged (it uses its own dates).
- No data, permission or server change; signed links are used as before and never logged.

## 16 December: Week overview shows which lessons have classroom evidence

- **Owner request:** "can I see like which plans have the classroom evidences as well?" Then: "go ahead with the camera mark, counts and filter".
- Each lesson in the grid shows a small camera mark with the number of evidence files when the teacher has shared evidence; no mark means none yet. Counted: classroom activities, written work, remedial, portfolio/assessment, after-class reflection files and written reflections. The lesson plan picture is the plan, not evidence, so it is not counted.
- "This week" column: a third line, "x of n with evidence". Top tiles: "Lessons with evidence · x of n". Substitute classes are left out, as for the other counts.
- New "Show" choice: "Lessons without evidence" keeps only the lessons (not substitute) with no evidence yet, so the team can see whom to remind.
- Server: the week overview read now returns `evidence` (a count) per lesson, from the same saved records. Read-only; no database or permission change.
