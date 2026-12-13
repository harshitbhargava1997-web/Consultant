-- Parent connect (teachers' contact with families) for School Success schools.
-- APPLIED to the live database on 13 December 2026 (Supabase migration school_parent_connect, owner's approval in words: "yes, create the four tables"). Do not run again.
-- Rollback: school-parent-connect-rollback.sql.
--
-- Rules followed (as for every School Success table):
--   * Additive only: four new tables (parent_contacts, parent_connect_ptms, parent_connect_logs, parent_class_updates). No existing table, row, role, function or policy changes.
--   * Server only: RLS on, no policies, nothing granted to anon or authenticated. All access goes through the service
--     role in API routes that check the School Success actor (teacher session, school leader or staff) and the school.
--   * Schools are keyed by the School Success school name, as in success_config and growth_* tables. No link to
--     Vision literacy tables, teacher_records or success_entries.
--   * Parents' names and mobile numbers are stored, optionally (owner decision, 13 December 2026), in parent_contacts:
--     only a name, relation and one 10-digit Indian mobile number per row. No addresses, no other personal details.
--     With a number saved, the teacher taps Call or WhatsApp in the portal and the phone dials it; the call itself
--     still goes over the teacher's phone. Without one, the teacher logs a call made from their own phone.
--     Numbers are shown only to the class's teachers and the school's leaders, never to the School Success team
--     (enforced in the API routes, which are the only way in). Free-text notes still refuse phone numbers.
--   * A child is the id and first name from the school's existing student list (roll number, first name, class), or
--     a first name typed by the teacher when the school has no list yet.
--   * The whole feature is off for every school until Super Admin switches 'Parent connect' on for that school
--     (success_config 'feature:parentConnect:<school>', lib/school-success/features.js). Switching on asks Super Admin
--     to confirm that the school has parents' consent for these details.
--   * Never deleted from the app: a wrong entry is archived (archived_at) by its author or a school leader.
--   * Scorecard weights and targets are settings (success_config), not tables. Scores are counted when read and are
--     never stored.

begin;

-- 1. Parent-teacher meetings (PTMs) for one class on one day. Who came is recorded as parent_connect_logs rows of
--    kind 'ptm' that point here, so a PTM has no attendance table of its own.
create table public.parent_connect_ptms(
 id uuid primary key default gen_random_uuid(),
 school text not null check (length(trim(school)) between 1 and 200),
 class_label text not null check (length(trim(class_label)) between 1 and 40),   -- 'Grade 3 A', as on the student list
 held_on date not null,
 title text not null default 'PTM' check (length(trim(title)) between 1 and 80),
 created_by text not null check (created_by ~ '^(teacher:.{1,120}|u:[A-Za-z0-9-]{1,64})$'),
 created_at timestamptz not null default now(),
 archived_at timestamptz,
 unique (school, class_label, held_on, title)
);

-- 1b. A parent's name and mobile number for one child (optional). A child may have several (mother, father, guardian);
--     one may be marked primary. A wrong or old number is archived, never deleted, so past call logs still point to it.
create table public.parent_contacts(
 id uuid primary key default gen_random_uuid(),
 school text not null check (length(trim(school)) between 1 and 200),
 class_label text not null check (length(trim(class_label)) between 1 and 40),
 student_id text check (student_id is null or length(student_id) between 1 and 64),  -- id on the school's student list
 student_label text not null check (length(trim(student_label)) between 1 and 40),     -- child's first name
 parent_name text not null check (length(trim(parent_name)) between 1 and 80),
 relation text not null check (relation in ('mother','father','guardian','other')),
 mobile text not null check (mobile ~ '^[6-9][0-9]{9}$'),                              -- 10 digits, no +91 or spaces
 is_primary boolean not null default false,
 added_by text not null check (added_by ~ '^(teacher:.{1,120}|u:[A-Za-z0-9-]{1,64})$'),
 version bigint not null default 1,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 archived_at timestamptz,
 archived_by text,
 constraint parent_contacts_archive check ((archived_at is null) = (archived_by is null))
);
create index parent_contacts_class on public.parent_contacts(school, class_label) where archived_at is null;
create unique index parent_contacts_once on public.parent_contacts(school, class_label, student_label, mobile)
 where archived_at is null;
create unique index parent_contacts_one_primary on public.parent_contacts(school, class_label, student_label)
 where is_primary and archived_at is null;

-- 2. One contact with one family (or a whole-class message): a call, a personal WhatsApp, a meeting, a PTM visit.
create table public.parent_connect_logs(
 id uuid primary key default gen_random_uuid(),
 school text not null check (length(trim(school)) between 1 and 200),
 class_label text not null check (length(trim(class_label)) between 1 and 40),
 author text not null check (author ~ '^(teacher:.{1,120}|u:[A-Za-z0-9-]{1,64})$'),  -- teacher name or staff/leader user id
 kind text not null check (kind in ('call','whatsapp','meeting','ptm')),
 outcome text not null check (outcome in ('spoke','no_answer','message_sent','met','attended')),
 topic text check (topic is null or topic in ('praise','progress','homework','attendance','behaviour','wellbeing',
  'fees','concern','other')),
 student_id text check (student_id is null or length(student_id) between 1 and 64),  -- id on the school's student list
 student_label text not null check (length(trim(student_label)) between 1 and 40),     -- first name shown at the time
 note text check (note is null or (length(note) <= 300 and note !~ '[0-9][0-9 -]{8,}[0-9]')),  -- no phone numbers
 private boolean not null default false,       -- true: hidden from the team's cross-school views; school leaders still see it
 ptm_id uuid references public.parent_connect_ptms(id),
 contact_id uuid references public.parent_contacts(id),  -- which parent, when a saved number was used
 dialled_in_portal boolean not null default false,      -- true: started with the portal's Call or WhatsApp button
 follow_up_on date,
 follow_up_done_at timestamptz,
 happened_on date not null,
 version bigint not null default 1,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 archived_at timestamptz,
 archived_by text,
 constraint parent_connect_logs_ptm check ((kind = 'ptm') = (ptm_id is not null)),
 constraint parent_connect_logs_outcome check (
  (kind = 'call' and outcome in ('spoke','no_answer')) or
  (kind = 'whatsapp' and outcome = 'message_sent') or
  (kind = 'meeting' and outcome = 'met') or
  (kind = 'ptm' and outcome = 'attended')),
 constraint parent_connect_logs_archive check ((archived_at is null) = (archived_by is null))
);
create index parent_connect_logs_school_day on public.parent_connect_logs(school, happened_on);
create index parent_connect_logs_class on public.parent_connect_logs(school, class_label, happened_on);
create index parent_connect_logs_author on public.parent_connect_logs(school, author, happened_on);
create index parent_connect_logs_follow_up on public.parent_connect_logs(school, follow_up_on)
 where follow_up_on is not null and follow_up_done_at is null and archived_at is null;
create unique index parent_connect_logs_ptm_once on public.parent_connect_logs(ptm_id, student_label)
 where ptm_id is not null and archived_at is null;

-- 3. Weekly class update to the class WhatsApp group. The text is filled from the week's lesson plans and edited by
--    the teacher; photos are references to that class's own evidence for the week (never copies, never a public link).
--    The portal records that the teacher pressed Share; it cannot see or confirm what WhatsApp delivered.
create table public.parent_class_updates(
 id uuid primary key default gen_random_uuid(),
 school text not null check (length(trim(school)) between 1 and 200),
 class_label text not null check (length(trim(class_label)) between 1 and 40),
 week_start date not null check (extract(isodow from week_start) = 1),           -- Monday of the school week
 author text not null check (author ~ '^(teacher:.{1,120}|u:[A-Za-z0-9-]{1,64})$'),
 language text not null default 'en' check (language in ('en','hi','both')),
 message text not null check (length(trim(message)) between 1 and 1500),
 evidence_refs text[] not null default '{}' check (cardinality(evidence_refs) <= 3),
 status text not null default 'draft' check (status in ('draft','shared')),
 shared_at timestamptz,
 version bigint not null default 1,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint parent_class_updates_shared check ((status = 'shared') = (shared_at is not null)),
 unique (school, class_label, week_start)
);
create index parent_class_updates_school_week on public.parent_class_updates(school, week_start);

-- 4. Access: service role only.
alter table public.parent_contacts enable row level security;
alter table public.parent_connect_ptms enable row level security;
alter table public.parent_connect_logs enable row level security;
alter table public.parent_class_updates enable row level security;
revoke all on table public.parent_contacts, public.parent_connect_ptms, public.parent_connect_logs,
 public.parent_class_updates from public, anon, authenticated;
grant all on table public.parent_contacts, public.parent_connect_ptms, public.parent_connect_logs,
 public.parent_class_updates to service_role;

commit;
