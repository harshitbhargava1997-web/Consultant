-- Rollback for school-growth-360.sql (applied to live 8 December 2026). NOT RUN. Deletes all Growth data: owner approval only.
-- Removes every growth_* table and function, and with them ALL School Growth 360° data (enquiries, history,
-- renewals, referrals, opt-outs). Before running: export the tables (owner approval needed for both steps).
-- Touches nothing outside School Growth 360°.
begin;
drop function if exists public.growth_purge_expired(date);
drop table if exists public.growth_review_snapshots;
drop table if exists public.growth_contact_optouts;
drop table if exists public.growth_renewals;
alter table if exists public.growth_enquiries drop constraint if exists growth_enquiries_referral_fkey;
drop table if exists public.growth_referrals;
drop table if exists public.growth_enquiry_events;
drop table if exists public.growth_enquiries;
alter table if exists public.growth_campaign_tallies drop constraint if exists growth_campaign_tallies_channel_fkey;
drop table if exists public.growth_channels;
drop table if exists public.growth_campaign_tallies;
drop table if exists public.growth_campaign_steps;
drop table if exists public.growth_campaign_team;
drop table if exists public.growth_campaigns;
drop table if exists public.growth_grade_targets;
drop table if exists public.growth_seasons;
drop function if exists public.growth_events_append_only();
commit;
