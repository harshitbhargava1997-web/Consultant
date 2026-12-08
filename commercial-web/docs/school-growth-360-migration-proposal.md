# School Growth 360°: storage proposal (applied to live 8 December 2026)

Status: **proposal for the owner's review, 7 December 2026.** Nothing here has been run on staging or production.
Update 8 December: decisions 0, 1, 2 and 4 answered (below); stage 1 code that uses these tables is on a branch
(`school-growth-360-stage-1.md`). The tables were applied to the live database (`amtjvwroaennfypurkji`) on 8 December 2026 as Supabase migration `school_growth_360`, on the owner's approval.

- SQL: `migrations/proposed/school-growth-360.sql`
- Rollback: `migrations/proposed/school-growth-360-rollback.sql`

## What School Growth 360° is

A marketing module for School Success schools. It helps a school win admissions and keep its current families:

- enquiry register with stages, follow-up dates, call scripts and WhatsApp messages (sent by staff from their own phone);
- eleven ready-made **playbooks** (door to door with teachers, parent referral drive, open day or demo class, public
  speaking event, society stall, warm calling, Google reviews and profile, social media and Google ads, feeder play
  schools, print and outdoor, renewal meetings), each started as a **campaign** with a checklist, team, budget, its
  own QR code and results;
- a **Growth button** in the teacher app while a campaign the teacher is on runs, to record families met in the field
  and share the school's WhatsApp community invite (an announcement group or channel, where only admins post);
- one QR code and public enquiry form per channel;
- seat targets per grade, renewals tracker and a monthly growth report.

It is used by the principal, the owner and an admissions counsellor or front-office person; teachers use only the
Growth button during campaigns. Parents never log in. School Success guides and trains the team, monitors the numbers
weekly and improves the plan at a monthly review.

Clickable mock-up and the owner and principal deck were shared in the conversation (sample data only).

## Why tables, not `success_config`

Classroom visits and the planner keep one JSON value per school and month in `success_config`. That suits records
read a month at a time. Enquiries are different:

- they are read by due date ("today's calls") across months;
- they hold personal data that must be deleted on a schedule;
- they need an append-only history.

Separate tables make each of those a simple query or constraint.

## Tables

| Table | One row per | Notes |
| --- | --- | --- |
| `growth_seasons` | school and admission season (`2027-28`) | renewal target, response target (24 hours) |
| `growth_grade_targets` | season and grade | seats to fill |
| `growth_campaigns` | playbook put to work at one school | playbook (fixed list), name, area, dates, budget |
| `growth_campaign_team` | person on a campaign | `teacher:<name>` or `u:<userId>`; decides who sees the Growth button |
| `growth_campaign_steps` | checklist step marked done | step number of the playbook, who, when |
| `growth_campaign_tallies` | +n or −n to a count | homes visited, calls made, ad reach, spend in ₹, community members...; optional channel (spend per placement or platform); append only |
| `growth_channels` | QR code, website, walk-in desk, referral link, partner play school, print or outdoor placement, ad platform | `form_token` for the public form; rotate to retire old prints; archived, never deleted once it has counts |
| `growth_enquiries` | enquiry or prospect | campaign, interest, community invite, stage, next follow-up, consent, closed and purge dates, `version` for compare-and-set |
| `growth_enquiry_events` | change, call or note | append only (a trigger refuses updates) |
| `growth_referrals` | person who referred a family | linked from the enquiry; their personal referral link (a channel); thanked and rewarded dates |
| `growth_renewals` | current student, per season | confirmed / undecided / leaving, manual flags, renewal meeting date, exit reason |
| `growth_contact_optouts` | phone number that asked not to be contacted | checked before showing a message |
| `growth_review_snapshots` | school and date | Google review count and rating, typed in weekly by a person; no connection to Google |

Playbook content (steps, materials, messages, training notes) is the same for every school and lives in code, so it
can be improved without a migration. A **prospect** is a family met in the field or on a calling list who agreed to be
contacted but is not yet an enquiry ("just looking"); prospects are not on Today's calls and expire after 12 months.

Rules in the database, not only in code:

- a lost enquiry must have a reason;
- an open enquiry must have a next follow-up date;
- a closed enquiry has a closed date and a purge date;
- a leaving student must have an exit reason;
- stages, channel kinds, flags and exit reasons are fixed lists.

## Access and safety

- **Server only, like every School Success table:**
  - RLS enabled;
  - nothing granted to `anon` or `authenticated`;
  - `service_role` used by API routes that check the School Success actor and `assertSchool`.
- **Schools** are keyed by the School Success school name, as in `success_config` and `portal_*`. No link to Vision
  literacy schools, memberships or students.
- **Kept apart from academic data:**
  - renewals copy the student's name and class label at entry, with no foreign key to `teacher_records`,
    `success_entries` or Vision tables;
  - attendance or progress risk flags are worked out when read and never stored here.
- **Public form:**
  - the form posts to a server route with the channel's `form_token`;
  - it needs rate limiting and a bot check before launch (to be designed with the route);
  - the token is unguessable but printed on posters, so it only allows creating an enquiry.
- **Audit:** changes are also written to the existing `portal_audit` table, as classroom visits do.

## Personal data (DPDP Act 2023)

- **Minimal fields:** parent name, phone, child's first name and grade. No date of birth, address, photo or documents.
- **Consent:** every enquiry stores when consent was given, how (public form or recorded by staff) and the consent text
  version. The form shows what the data is for and how long it is kept.
- **Opt-out:** a family can ask not to be contacted. Their number goes in `growth_contact_optouts` and no message is
  offered for it.
- **Retention:**
  - when an enquiry closes (admitted or lost), `purge_after` is set to 12 months later;
  - `growth_purge_expired(date)` deletes expired enquiries with their history;
  - the purge is run by a person until a schedule is approved.
- **Reports** show counts and reasons, never names, outside the school.
- **Not stored:** no WhatsApp content is sent from the server, and no provider or AI sees the data.

## Decisions needed from the owner

Answered 8 December 2026: **0 approved; 1 approved, staging first; 2 approved, new role "Admissions counsellor"
(built as a School Success leader grant with its own role, not a `success_members` row); 4 paid add-on, switched on per
school.** Still open: 3 and 5.

0. **Teachers record families (Growth button).** A signed-in teacher could add families only to a campaign they are on,
   while it runs, and see only what they added. This is a new permission for teachers and needs approval.

1. **Approve the tables.** Then run them on staging first, then production, with a backup. Nothing is run until approved.
2. **New role: admissions counsellor / front office.** Needed before the counsellor can sign in.
   - Proposal: a `success_members` role that sees only Growth 360° for one school.
   - This is a permissions change and is not in this SQL.
3. **Retention period.** The proposal is 12 months after an enquiry closes.
4. **Paid add-on or in the package.** Doesn't change storage, but decides who gets the menu.
5. **Bot protection for the public form.** Choose the approach before the form goes live.

## Checked

The proposal was applied, tested and rolled back on a throwaway local PostgreSQL 16 database in the development
container (not Supabase, staging or production):

- the tables were created;
- a lost enquiry without a reason was refused;
- an update to the history was refused;
- `anon` could not read enquiries;
- a campaign with its team, a checklist step, a tally and a teacher-recorded prospect were saved;
- an unknown playbook, a badly formed team member and an update to the tallies were refused;
- the purge removed an expired enquiry with its history, and an expired prospect;
- the rollback left no `growth_` tables.

After the playbooks were written in full (7 December 2026), the proposal gained what they need: personal referral
links and a rewarded date, partner, print and outdoor channels, spend per channel, the weekly review count and rating,
and the renewal meeting date. Checked again the same way on a throwaway local PostgreSQL 16:

- a referral link, a partner channel, an outdoor placement with spend, a review snapshot and a renewal with a meeting
  date and the academic concern flag were saved;
- a rating above 5, a second referrer on the same link and an unknown channel kind were refused;
- `anon` could not read review snapshots; an update to the tallies was still refused;
- a channel with counts could not be deleted, but archiving it worked, and deleting a whole season removed its
  campaigns, channels, tallies and referrals together;
- the rollback left no `growth_` tables.

The purge function is unchanged and was not re-run in this second pass.

## Rollback

`school-growth-360-rollback.sql` drops only the `growth_*` tables and functions. It deletes all School Growth 360° data,
so export the tables first. Nothing outside the module is touched.
