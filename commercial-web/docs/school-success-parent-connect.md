# Parent connect and teacher scorecard: design note

**Status:** 13 December 2026.
- **Step 1, the scorecard, is built and released.** It is off for every school until Super Admin switches it on (School switches, below).
- **The four tables are applied to the live database** (Supabase migration `school_parent_connect`, owner's approval in words: "yes, create the four tables").
- **The Parents screens are built** (step 2, first part): teacher More → Parents and the school leaders' More → Parent connect, behind the **Parent connect** switch. They are not released yet.
- **Not built yet:** the weekly class update, PTMs, Parent connect in the scorecard, and counts for the School Success team.
**Mock-up agreed with the owner:** https://claude.ai/artifact/2q3kohPMh9yGEYdBTzzF6m (four screens, sample data).

## Why
School Success has a strong academic front (plans, evidence, reviews, visits) and a marketing front (Growth 360°). The third front is **renewal**: existing parents should see what happens in class, through the channels they already use, and principals, management and the School Success team should see that this contact is happening.

On 13 December the live portal had, over 30 days: 554 lesson plans from 40 teachers in 8 schools, 48 of them with evidence, 45 lesson reviews (read-only count, totals only). Parents see none of this today. The weekly class update turns the week's plans and evidence into a message for the class group, which also gives teachers a reason to add evidence.

## One rule for every channel
**WhatsApp and the phone carry the message; the portal keeps the record.** The portal cannot read WhatsApp or see calls. Every contact therefore starts from a button in the portal, so recording it is part of doing it:
- **Class update:** Share opens WhatsApp (with the picture when the phone allows sharing files) and the portal records "Shared".
- **Call:** when a parent's number is saved, the teacher taps **Call** (or **WhatsApp**) in the portal and the phone dials it; when they come back, the portal asks "How did it go?" with one-tap answers. Without a saved number the teacher logs a call made from their own phone. The call itself always goes over the teacher's phone and SIM.
- **Personal WhatsApp, meeting:** logged in a few taps.
- **PTM:** tick the families who came.
- **Principal to teacher:** unchanged: reviews and visits in the portal, Noted by the teacher.

## Where it sits (owner decision, 13 December)
Teachers already use the app, so their bars do not change.

| Who | Place | Unchanged |
|---|---|---|
| Teacher | **More → Parents** | Home · Plan · Evidence · Feedback · More |
| Principal, Coordinator | **More → Teachers** | This week · Weekly · Report · Feedback · More |
| School management (owners) | New first tab **School**: School · Teachers · Report · More | |
| School Success team | Staff portal: **Overview → School health** and **School 360°** | No new menu |

## Screens
**Teacher, More → Parents** (for the classes on their lesson plans in the last 30 days)
- *Weekly class update:* filled from the week's lesson plans for that class (subject and topic per day) and up to 3 of the class's own evidence photos chosen by the teacher. English, Hindi or both. Edit, then Share. One update per class per week; whoever shares first records it, others see "Shared by …".
- *Call a parent:* the class's children (from the student list), with the last contact date; never-contacted families first. Each child shows the saved parents (name, relation) with **Call** and **WhatsApp** buttons; **Add parent** saves a name, relation and 10-digit mobile number (optional). After the call: outcome (Spoke / No answer), topic, one line, optional follow-up date.
- *PTM:* create the day, tick who came, note a concern against a child.
- *My parent connects:* own log, newest first; follow-ups due.

**Principal and coordinator, More → Teachers**
- Teachers worst first, overall score and the reason ("Low: evidence, parent connect").
- Teacher page: scorecard, recent parent connects (including private ones), open follow-ups, a "student results: later" card, and **Give feedback** (saved as feedback the teacher sees in Feedback and marks Noted, as today). An optional WhatsApp nudge only links back to the portal.
- This week gets one line: "Class updates sent: N of M classes".

**School management, School tab**
- School score, the five areas, last 4 weeks, every teacher's scorecard, the principal's feedback to teachers. Read-only: owners do not give feedback to teachers.
- Weights and targets for the school (management or principal can change them; every change is recorded).

**School Success team**
- Overview → School health shows each school's scorecard (colours and reasons as today).
- School 360° gets a Parent connect section and a monthly meeting pack (one PDF for all chosen schools).

## The scorecard
Counted when read, for the chosen period (default: this month). Nothing is typed in as a rating and no score is stored. Proposed rules, for the owner to confirm:

| Area | Counted as | Data today |
|---|---|---|
| Planning | Share of the teacher's lessons planned ahead or on the day (same timing rule as the weekly report) | Yes |
| Evidence | Share of their lessons before today with classroom evidence (substitute periods not counted) | Yes |
| Teaching quality | Average of weekly review levels (planning and execution) and classroom-visit rubric marks: A = 100, B = 70, C = 40 | Yes |
| Parent connect | Half: weeks with a class update shared, out of school weeks in the period. Half: children on the class list with at least one contact this term, out of all children (capped at 100) | New |
| Responsiveness | Half: feedback marked Noted within 7 days. Half: follow-ups done by their date | Partly |

- **Overall** = weighted average. Default weights: Planning 20, Evidence 25, Quality 25, Parent connect 20, Responsiveness 10. Each school can change them (stored as a setting in `success_config`, no table).
- **Colours:** 75 and above green, 50–74 amber, below 50 red. The reason underneath names the areas: "Low: …" for areas below 50, otherwise "Watch: …" for areas below 75, otherwise "On track".
- **Not enough data:** an area with fewer than 3 items (lessons, ratings, weeks) shows "Not enough data", is left out of the overall and its weight is spread over the others. A teacher on leave is not marked red for having no plans.
- **What it is not:** it measures teaching work, not children's learning. Student results join later, when marks are uploaded (a separate step).
- Holidays and exam days from the academic planner are not counted as school weeks.

## What is stored (the proposed SQL)
Four new tables, server only (RLS on, no grants to anon or authenticated, no policies), keyed by the School Success school name like every School Success table:

| Table | One row is | Notes |
|---|---|---|
| `parent_connect_logs` | One contact with one family | kind (call, whatsapp, meeting, ptm), outcome, topic, child id + first name, note up to 300 characters, private flag, follow-up date, happened on. Archived, never deleted |
| `parent_connect_ptms` | One PTM for one class on one day | Who came = logs of kind `ptm` pointing to it (once per child) |
| `parent_class_updates` | One class's update for one week | Message up to 1,500 characters, up to 3 evidence references (not copies), draft or shared |

| `parent_contacts` | One parent of one child (optional) | Parent's name, relation (mother, father, guardian, other), one 10-digit Indian mobile number, primary or not, who added it. One number once per child; one primary per child. Archived, never deleted |

Call logs record which saved parent was called (`contact_id`) and whether the call started from the portal's button (`dialled_in_portal`).

**Not stored:** addresses, health details, scores. Notes still refuse anything that looks like a phone number, so numbers live only in `parent_contacts`, where access can be controlled. The database cannot see what WhatsApp delivered; "Shared" means the teacher pressed Share.

Checked on a throwaway local Postgres 16 on 13 December: the SQL applies; wrong combinations are refused (a call marked "met", a PTM row without a PTM, a phone number in a note, a week not starting on Monday, a shared update without a time, more than 3 photos, the same child twice at one PTM). The revised version was checked again the same day: a mobile number not starting 6–9, a number with +91, an unknown relation, the same number twice for one child, a second primary parent, archiving without saying who, and a call log pointing to a parent that does not exist are all refused; a second, non-primary parent and a call logged against a saved parent are accepted. RLS is on for all four tables and only `service_role` has grants; the rollback refuses while any row exists, removes the four tables when empty, and the SQL applies again afterwards. A read-only check of the live database found no existing table with these names.

## Who sees what
| | Logs and PTMs | Private notes | Class updates | Parents' numbers | Scorecards |
|---|---|---|---|---|---|
| Teacher | Own | Own | Their classes | Their classes | Not shown (owner to decide) |
| Principal, Coordinator | Whole school | Yes | Whole school | Whole school | Whole school |
| School management | Whole school | Yes | Whole school | Whole school | Whole school |
| Consultant | Their schools | No | Their schools | No: counts only | Their schools |
| Super Admin | All schools | No | All schools | No: counts only | All schools |

## Switches: everything new is off until switched on
Owner decision, 13 December 2026: new features are off for every school until Super Admin switches them on for that school, as School Growth 360° is. **Built:** a per-school switch store (`success_config` key `feature:<feature>:<school>`, `lib/school-success/features.js`), a Super Admin route (`api/school-success/features`, every change in the audit log) and a **School switches** card on Super Admin's Overview listing every school in the directory. The first switch is **Teacher scorecard**:
- off: principals and coordinators do not see More → Teachers, school management keeps the principal's tabs (This week · Weekly · Report · Feedback · More), the scorecard route refuses the school, and the team's Teacher scorecards card lists the school by name as switched off;
- on: as described in Screens.

**Parent connect** has its own switch (built with the Parents screen). Switching it on asks Super Admin to confirm the school has parents' consent for storing their names and numbers. The academic planner and School 360° have no switch today and stay on for every school; they can be put behind a switch later if the owner wants.

"Private" is for family matters a teacher wants only school leaders to read (the note is hidden from the School Success team; the count still shows). Wrong entries are archived by their author or a school leader, never deleted. Nothing is ever sent to an AI; photos stay the school's evidence.

## Things that need care
- **Children's data.** Only the id and first name already on the student list (owner decision 30 November) or a typed first name. Under India's DPDP Act 2023 schools must have parents' consent for children's data; they usually collect it at admission. The school confirms this when the feature is switched on.
- **Photos in class groups** go to every parent in the group. The screen says: choose photos of the class at work, no close-ups of one child. A per-school switch can turn photos off.
- **Student lists.** Families-connected needs the class list (roll number, first name, class), which today only pilot schools have uploaded. Without a list, teachers type a first name and only the class-update half of Parent connect is counted.
- **Class teacher.** The portal does not know who the class teacher is; a teacher's classes are those on their lesson plans. Any teacher of a class can share its update.
- **Switch.** Off by default; Super Admin turns it on per school (see Switches above).
- **Parents' numbers.** Stored only in `parent_contacts`, shown only to the class's teachers and the school's leaders, never in exports to the School Success team. The school confirms parents' consent when Parent connect is switched on. Numbers are archived, not deleted, when a family leaves.
- **Calling inside the browser** (number hidden from the teacher, call recorded) would need a paid calling provider (for example Exotel or Knowlarity, charged per minute). Not part of this proposal; `dialled_in_portal` and `contact_id` already record which calls started from the portal.

## Mobile numbers and phone sign-in (later, separate proposal)
The owner plans to add mobile numbers for teachers and students in User Management, and later let teachers sign in with their mobile number, as principals, coordinators, management and Super Admin already sign in with accounts. This is **not** part of this proposal, because it changes sign-in and stores personal numbers. It needs its own note covering:
- a student's number is in practice a parent's number: consent, who can see it, and archiving when a child leaves;
- sign-in by one-time code: Supabase phone sign-in needs an SMS provider, and SMS in India needs DLT registration of the sender and templates (a WhatsApp code is an alternative); cost per message;
- how it sits beside today's school link + name + PIN, which keeps working;
- parents' numbers for calling are already covered by `parent_contacts` above (owner decision, 13 December); this later note is about teachers' and students' own numbers and sign-in.

## Build order (after approval, each a PR released only on "release PR N")
1. **Built (13 December):** the scorecard from today's data, no database change: principal and coordinator More → Teachers, school management's School tab, a Teacher scorecards card under School health on the team's Overview (loaded on request, up to 40 schools). Not yet: weight settings per school, the scorecard in School 360°, the monthly meeting pack.
2. **SQL applied (13 December).** **Built (13 December):** the Parent connect switch (asks Super Admin to confirm parents' consent), teacher More → Parents (their plan classes, children from the student list or typed, parents' numbers with Call and WhatsApp buttons, a log after every contact, follow-ups, their own log) and school leaders' More → Parent connect (per-teacher counts, open follow-ups, every contact including private notes). **Still to build in this step:** the weekly class update, PTMs, and the principal's teacher page showing parent connects.
3. Parent connect in the scorecard, This week line, weekly report section, School 360° section and monthly meeting pack.
4. Later: link to Growth 360° renewals (families with no contact or an open concern shown as at risk), student results, mobile numbers.

## Questions for the owner
1. Approve the revised **four** tables (with `parent_contacts`)? The first three were approved on 13 December before parents' numbers were added.
2. The scorecard rules and default weights above: keep or change?
3. Should teachers see their own scorecard?
4. Who may share a class update: any teacher of the class (proposed) or only a chosen class teacher?
5. Keep logs for how long? Proposed: the current and previous academic session, then archived from screens.
6. Should the School Success team read non-private notes (proposed) or only counts?

## What is built (13 December 2026)
**Teacher, More → Parents.** This entry shows only when Parent connect is switched on for the school.
- **Classes.** The teacher's classes come from their own lesson plans in the last 120 days. A plan with no section (for example "Nursery") covers every listed section of that grade.
- **Children.** Children come from the school's student list. Those never contacted are shown first, with "Last: date · kind · result" for the rest. If a class has no list, the teacher types a first name.
- **Parents.** **Add parent** saves a name, relation, a 10-digit mobile number (+91, spaces and dashes are accepted) and whether this is the main contact.
- **Call and WhatsApp.** These open the teacher's phone. The number is shown masked on screen (98••••••10).
- **After a contact.** "How did it go?" opens with: what it was (Call, WhatsApp, Meeting), the result, a topic, one line (no phone numbers), the date (last 30 days), an optional follow-up date and a Private tick box.
- **Follow-ups and log.** Open follow-ups have a **Done** button. The teacher's own contacts from the last 100 days are listed, and each can be removed (archived).

**Principal, coordinator, school management: More → Parent connect.** This entry also shows only when Parent connect is switched on.
- **Dates:** last 30 days, this month or last month.
- **Teachers table:** contacts, calls, spoke, WhatsApp, families reached and open follow-ups. Tapping a teacher filters the lists.
- **Open follow-ups**, and every contact with its note. Private notes are included and marked.

**Server** (`api/school-success/parents`, `lib/parent-connect.js`, `lib/parent-connect-store.js`):
- When the switch is off, every action except `status` is refused.
- A teacher can use only their own plan classes. A child picked from the list must be on that class's list.
- A teacher changes only their own entries, though any teacher of the class can remove a wrong number.
- School leaders see their school only. The School Success team and consultants get 403 until the team view is built.
- Saves are sent once, so a dropped connection cannot log the same call twice. Nothing is deleted, and names, numbers and notes are never written to logs.

**Checked:**
- Unit tests (`tests/success-parent-connect.test.mjs`).
- A phone-sized browser run of the real route and storage code on a throwaway local Postgres with the applied SQL. It covered: add a parent, Call, log with a follow-up, a phone number in the note refused, follow-up Done, the principal's view, another class refused, the team refused. There were no page errors and no sideways scrolling.

**Not checked:** a click-through on the live site.
