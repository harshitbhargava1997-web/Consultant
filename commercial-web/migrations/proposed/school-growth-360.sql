-- PROPOSAL ONLY: School Growth 360° (admissions, renewals and referrals for School Success schools).
-- NOT APPLIED. Do not run without the owner's written approval, a backup and a staging run first.
-- Design and reasons: docs/school-growth-360-migration-proposal.md. Rollback: school-growth-360-rollback.sql.
--
-- Rules followed (as for every School Success table):
--   * Additive only: new growth_* tables and one function. No existing table, row, role or policy changes.
--   * Server only: RLS on, nothing granted to anon or authenticated, all access through the service role in API routes
--     that check the School Success actor and assertSchool. Schools are keyed by the School Success school name, as in
--     success_config and portal_* tables. No link to Vision literacy schools, students or academic records.
--   * Parents never log in. Public enquiry forms write through a server route that accepts a channel token.
--   * Personal data is minimal (parent name, phone, child first name and grade), carries a consent record, and is removed
--     12 months after the enquiry closes (growth_purge_expired, run by a person, never on a schedule until approved).

begin;

-- 1. Seasons and targets ---------------------------------------------------------------------------------------------
create table public.growth_seasons(
 id uuid primary key default gen_random_uuid(),
 school text not null,
 label text not null check (label ~ '^[0-9]{4}-[0-9]{2}$'),                 -- '2027-28'
 starts_on date not null,
 ends_on date not null check (ends_on > starts_on),
 renewal_target_pct numeric(5,2) check (renewal_target_pct between 0 and 100),
 response_target_hours integer not null default 24 check (response_target_hours between 1 and 168),
 created_by text not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (school, label)
);

create table public.growth_grade_targets(
 season_id uuid not null references public.growth_seasons(id) on delete cascade,
 grade text not null check (length(trim(grade)) between 1 and 40),
 seats_target integer not null check (seats_target between 0 and 2000),
 seats_available integer check (seats_available between 0 and 2000),
 updated_by text not null,
 updated_at timestamptz not null default now(),
 primary key (season_id, grade)
);

-- 2. Channels (one per QR code, banner, website, walk-in desk...) ----------------------------------------------------
create table public.growth_channels(
 id uuid primary key default gen_random_uuid(),
 school text not null,
 season_id uuid not null references public.growth_seasons(id) on delete cascade,
 name text not null check (length(trim(name)) between 1 and 80),
 kind text not null check (kind in ('qr','website','walk_in','phone','referral','ad','event','other')),
 -- Public form capability: random, printed on a QR code, not a secret but unguessable. Rotating it retires old prints.
 form_token text unique check (form_token is null or form_token ~ '^[A-Za-z0-9_-]{22,64}$'),
 active boolean not null default true,
 created_by text not null,
 created_at timestamptz not null default now(),
 archived_at timestamptz,
 unique (season_id, name)
);

-- 3. Enquiries --------------------------------------------------------------------------------------------------------
create table public.growth_enquiries(
 id uuid primary key default gen_random_uuid(),
 school text not null,
 season_id uuid not null references public.growth_seasons(id) on delete restrict,
 channel_id uuid references public.growth_channels(id) on delete set null,
 parent_name text not null check (length(trim(parent_name)) between 1 and 120),
 phone text not null check (length(phone) between 7 and 20),
 phone_key text not null check (phone_key ~ '^[0-9]{10}$'),              -- last 10 digits, for duplicates and opt-outs
 child_first_name text not null check (length(trim(child_first_name)) between 1 and 60),
 child_grade text not null check (length(trim(child_grade)) between 1 and 40),
 stage text not null default 'new'
  check (stage in ('new','called','visit_booked','visited','interaction','offer','admitted','lost')),
 lost_reason text check (lost_reason is null or length(trim(lost_reason)) between 1 and 80),
 lost_at_stage text check (lost_at_stage is null or lost_at_stage in ('new','called','visit_booked','visited','interaction','offer')),
 next_follow_up_on date,
 first_contacted_at timestamptz,
 assigned_to text,                                                        -- 'u:<userId>' as in classroom visits
 referral_id uuid,                                                        -- set after growth_referrals exists (below)
 consent_at timestamptz not null,
 consent_source text not null check (consent_source in ('public_form','staff_recorded')),
 consent_version text not null check (length(consent_version) between 1 and 20),
 version bigint not null default 1,                                       -- compare-and-set on every edit
 created_by text not null,                                               -- 'public-form' or 'u:<userId>'
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 closed_at timestamptz,
 purge_after date,
 constraint growth_enquiries_lost_reason check ((stage = 'lost') = (lost_reason is not null)),
 constraint growth_enquiries_open_has_date check (stage in ('admitted','lost') or next_follow_up_on is not null),
 constraint growth_enquiries_closed check ((stage in ('admitted','lost')) = (closed_at is not null and purge_after is not null))
);
create index growth_enquiries_due on public.growth_enquiries(school, next_follow_up_on) where stage not in ('admitted','lost');
create index growth_enquiries_season on public.growth_enquiries(school, season_id, stage);
create index growth_enquiries_phone on public.growth_enquiries(school, season_id, phone_key);
create index growth_enquiries_purge on public.growth_enquiries(purge_after) where purge_after is not null;

-- History of every change, call and note. Append only: never edited; removed only with its enquiry.
create table public.growth_enquiry_events(
 id bigint generated by default as identity primary key,
 enquiry_id uuid not null references public.growth_enquiries(id) on delete cascade,
 school text not null,
 kind text not null check (kind in ('created','stage','call','note','follow_up','message_copied','assigned','merged')),
 from_stage text,
 to_stage text,
 note text check (note is null or length(note) <= 1000),
 actor text not null,
 created_at timestamptz not null default now()
);
create index growth_enquiry_events_enquiry on public.growth_enquiry_events(enquiry_id, created_at);
create function public.growth_events_append_only() returns trigger language plpgsql as $$
begin raise exception 'growth_enquiry_events is append only'; end $$;
create trigger growth_enquiry_events_no_update before update on public.growth_enquiry_events
 for each row execute function public.growth_events_append_only();

-- 4. Referrals --------------------------------------------------------------------------------------------------------
create table public.growth_referrals(
 id uuid primary key default gen_random_uuid(),
 school text not null,
 season_id uuid not null references public.growth_seasons(id) on delete cascade,
 referrer_name text not null check (length(trim(referrer_name)) between 1 and 120),
 referrer_kind text not null check (referrer_kind in ('current_parent','alumni','staff','community','other')),
 thanked_at timestamptz,
 note text check (note is null or length(note) <= 500),
 created_by text not null,
 created_at timestamptz not null default now()
);
alter table public.growth_enquiries add constraint growth_enquiries_referral_fkey
 foreign key (referral_id) references public.growth_referrals(id) on delete set null;

-- 5. Renewals (current students: will they return next season?) ----------------------------------------------------
-- Kept apart from academic records: student_label is the name as shown on the School Success roster, copied at the
-- time of entry; no foreign key into teacher_records, success_entries or Vision tables. Risk flags shown from
-- attendance or progress are worked out when read and are not stored here.
create table public.growth_renewals(
 id uuid primary key default gen_random_uuid(),
 school text not null,
 season_id uuid not null references public.growth_seasons(id) on delete cascade,
 student_label text not null check (length(trim(student_label)) between 1 and 120),
 class_label text not null check (length(trim(class_label)) between 1 and 40),
 parent_name text check (parent_name is null or length(trim(parent_name)) between 1 and 120),
 status text not null default 'unknown' check (status in ('unknown','confirmed','undecided','leaving')),
 manual_flags text[] not null default '{}'
  check (manual_flags <@ array['fee_overdue','parent_complaint','sibling_elsewhere','moving','transport']::text[]),
 exit_reason text check (exit_reason is null or exit_reason in ('fees','moving_city','transport','academic','other_school','other')),
 note text check (note is null or length(note) <= 500),
 version bigint not null default 1,
 updated_by text not null,
 updated_at timestamptz not null default now(),
 constraint growth_renewals_exit check ((status = 'leaving') = (exit_reason is not null)),
 unique (season_id, class_label, student_label)
);
create index growth_renewals_status on public.growth_renewals(school, season_id, status);

-- 6. Opt-outs: a family who asks not to be contacted is never messaged again by this school.
create table public.growth_contact_optouts(
 school text not null,
 phone_key text not null check (phone_key ~ '^[0-9]{10}$'),
 opted_out_at timestamptz not null default now(),
 recorded_by text not null,
 primary key (school, phone_key)
);

-- 7. Retention: removes enquiries (and their history) whose purge date has passed. Run by a person only.
create function public.growth_purge_expired(p_today date) returns integer language plpgsql as $$
declare n integer;
begin
 delete from public.growth_enquiries where purge_after is not null and purge_after < p_today;
 get diagnostics n = row_count;
 return n;
end $$;

-- 8. Access: server only, exactly as the other School Success tables.
alter table public.growth_seasons enable row level security;
alter table public.growth_grade_targets enable row level security;
alter table public.growth_channels enable row level security;
alter table public.growth_enquiries enable row level security;
alter table public.growth_enquiry_events enable row level security;
alter table public.growth_referrals enable row level security;
alter table public.growth_renewals enable row level security;
alter table public.growth_contact_optouts enable row level security;
revoke all on table public.growth_seasons, public.growth_grade_targets, public.growth_channels, public.growth_enquiries,
 public.growth_enquiry_events, public.growth_referrals, public.growth_renewals, public.growth_contact_optouts
 from anon, authenticated;
grant all on table public.growth_seasons, public.growth_grade_targets, public.growth_channels, public.growth_enquiries,
 public.growth_enquiry_events, public.growth_referrals, public.growth_renewals, public.growth_contact_optouts
 to service_role;
grant usage, select on sequence public.growth_enquiry_events_id_seq to service_role;
revoke all on function public.growth_purge_expired(date) from public, anon, authenticated;
grant execute on function public.growth_purge_expired(date) to service_role;
revoke all on function public.growth_events_append_only() from public, anon, authenticated;

commit;
