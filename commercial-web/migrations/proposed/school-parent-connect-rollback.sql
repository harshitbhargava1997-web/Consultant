-- Rollback for school-parent-connect.sql. NOT RUN. Owner approval only.
-- While nothing has been recorded it removes the four parent connect tables and changes nothing else.
-- If any parent contact, log, PTM or class update exists it stops with an error and changes nothing: export the rows
-- first and get the owner's approval to delete them (then run the four drop statements by hand).
-- The 'feature:parentConnect:<school>' switches in success_config are settings, not tables; they are left as they are.
begin;
do $$
begin
 if exists (select 1 from public.parent_connect_logs) or exists (select 1 from public.parent_connect_ptms)
    or exists (select 1 from public.parent_class_updates) or exists (select 1 from public.parent_contacts) then
  raise exception 'Parent connect has recorded data. Export it and get the owner''s approval before removing the tables.';
 end if;
end $$;
drop table if exists public.parent_class_updates;
drop table if exists public.parent_connect_logs;
drop table if exists public.parent_connect_ptms;
drop table if exists public.parent_contacts;
commit;
