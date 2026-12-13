-- Rollback for school-growth-360-parent-routine.sql: puts back the eleven-playbook CHECK constraint.
-- It refuses to run (and changes nothing) while any campaign uses 'parent_routine'. Such campaigns are not deleted
-- here; the owner decides what happens to them (archive in the portal first, then decide).
begin;
do $$ begin
 if exists (select 1 from public.growth_campaigns where playbook='parent_routine') then
  raise exception 'Campaigns use the parent_routine playbook; rollback stopped. Nothing was changed.';
 end if;
end $$;
alter table public.growth_campaigns drop constraint growth_campaigns_playbook_check;
alter table public.growth_campaigns add constraint growth_campaigns_playbook_check
 check (playbook in ('door_to_door','referral_drive','open_day','public_speaking','society_stall',
  'warm_calling','google_reviews','online_ads','feeder_partners','print_outdoor','renewal_meetings'));
commit;
