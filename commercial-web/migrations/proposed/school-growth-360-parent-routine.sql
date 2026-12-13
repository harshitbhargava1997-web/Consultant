-- APPLIED to the live database on 13 December 2026 with the owner's approval (Supabase migration
-- `school_growth_360_parent_routine`). Do not run it again. School Growth 360° "Parent routine form" playbook (owner,
-- 13 December 2026: make the parent routine form a campaign in Growth 360°).
-- Rollback: school-growth-360-parent-routine-rollback.sql. Design: docs/school-growth-360-parent-routine.md.
--
-- What it changes: one CHECK constraint. growth_campaigns.playbook may also be 'parent_routine'. Nothing else:
--   * No table, column, row, grant, role or policy changes. RLS stays as it is.
--   * The playbook's counts ("Copies printed", "Forms filled") already exist in growth_campaign_tallies.metric.
--   * No data about children or families: the form is printed and filled on paper; the portal stores only the campaign
--     (name, dates, checklist ticks) and the two counts.
-- Checked before writing (9 Dec live schema): the constraint is named growth_campaigns_playbook_check.
begin;
alter table public.growth_campaigns drop constraint growth_campaigns_playbook_check;
alter table public.growth_campaigns add constraint growth_campaigns_playbook_check
 check (playbook in ('door_to_door','referral_drive','open_day','public_speaking','society_stall',
  'warm_calling','google_reviews','online_ads','feeder_partners','print_outdoor','renewal_meetings','parent_routine'));
commit;
