-- Rollback for school-parent-connect.sql. NOT RUN. Owner approval only.
-- While no family contact has been recorded it removes the three parent_connect_* tables and changes nothing else.
-- If any log, PTM or class update exists it stops with an error and changes nothing: export the rows first and get
-- the owner's approval to delete them (then run the three drop statements by hand).
begin;
do $$
begin
 if exists (select 1 from public.parent_connect_logs) or exists (select 1 from public.parent_connect_ptms)
    or exists (select 1 from public.parent_class_updates) then
  raise exception 'Parent connect has recorded data. Export it and get the owner''s approval before removing the tables.';
 end if;
end $$;
drop table if exists public.parent_class_updates;
drop table if exists public.parent_connect_logs;
drop table if exists public.parent_connect_ptms;
commit;
