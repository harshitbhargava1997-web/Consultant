-- APPLIED to the live database on 9 December 2026 with the owner's approval (Supabase migration
-- `school_growth_360_promote`). Do not run it again. School Growth 360° "Promote" kit (owner's answer, 9 December 2026:
-- save each school's facts card and the drafts made from it).
-- Rollback: school-growth-360-promote-rollback.sql (run it BEFORE school-growth-360-rollback.sql: drafts reference
-- growth_campaigns). Design: docs/school-growth-360-promote.md.
--
-- Rules followed (as for every School Success table):
--   * Additive only: two new growth_* tables. No existing table, row, role or policy changes.
--   * Server only: RLS on, nothing granted to anon or authenticated; all access through the service role in the Growth
--     API route, which checks the School Success actor, assertSchool and the school's Growth add-on switch.
--   * No personal data about families or students: the facts card holds what the school already publishes (address,
--     admissions phone, classes, facilities). Drafts are marketing text the team pasted back from their own AI chat.
--   * Until this runs, the Promote tab still builds prompts; it only cannot save the card or drafts.

begin;

-- 1. One facts card per school (what the school wants every brochure, post and script to say). Compare-and-set on
--    version, so two people editing at once never overwrite each other.
create table public.growth_school_facts(
 school text primary key,
 facts jsonb not null check (jsonb_typeof(facts) = 'object' and pg_column_size(facts) < 40000),
 version integer not null default 1 check (version >= 1),
 updated_by text not null,
 updated_at timestamptz not null default now()
);

-- 2. Drafts: a reply the team pasted back for one kind of material (brochure, poster, 30-second script...). Kept until
--    archived; archived drafts stay in the table (nothing is deleted from the portal).
create table public.growth_promo_drafts(
 id uuid primary key default gen_random_uuid(),
 school text not null,
 campaign_id uuid references public.growth_campaigns(id) on delete set null,
 kind text not null check (kind ~ '^[a-z0-9_]{2,40}$'),
 language text not null check (language in ('en','hi','both')),
 title text not null check (length(trim(title)) between 1 and 120),
 body text not null check (length(body) between 1 and 20000),
 version integer not null default 1 check (version >= 1),
 created_by text not null,
 created_at timestamptz not null default now(),
 updated_by text not null,
 updated_at timestamptz not null default now(),
 archived_at timestamptz
);
create index growth_promo_drafts_school on public.growth_promo_drafts(school, created_at desc) where archived_at is null;

-- 3. Access: server only, exactly as the other School Success tables.
alter table public.growth_school_facts enable row level security;
alter table public.growth_promo_drafts enable row level security;
revoke all on table public.growth_school_facts, public.growth_promo_drafts from anon, authenticated;
grant all on table public.growth_school_facts, public.growth_promo_drafts to service_role;

commit;
