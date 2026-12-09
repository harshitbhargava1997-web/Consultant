-- Rollback for school-growth-360-promote.sql. NOT RUN. Deletes every school's facts card and all Promote drafts:
-- owner approval only, after exporting the two tables. Touches nothing else.
begin;
drop table if exists public.growth_promo_drafts;
drop table if exists public.growth_school_facts;
commit;
