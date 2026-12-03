-- PROPOSAL ONLY — destructive schema rollback for library-v2.sql. Owner approval is required before execution.
-- First switch every school's Library reads back to the legacy settings rows and verify the reader, checks and
-- Student 360°. Stop v2 writes, export and verify all v2 drafts, releases, lessons and media metadata, and remove
-- code that reads these tables. A read-path rollback leaves these tables in place; this script removes them.
-- Not touched: R2 objects, legacy settings rows (libraryIndex, libraryBook:*, libraryChecks:*, students:*,
-- libraryPilot), library-plan-link rows in success_entries, and teacher_records.

begin;

alter table public.library_books drop constraint library_books_current_version_fk;
drop table public.library_media;
drop table public.library_tags;
drop table public.library_questions;
drop table public.library_lessons;
drop table public.library_blocks;
drop table public.library_nodes;
drop table public.library_versions;
drop table public.library_books;
drop function public.library_v2_plan_ok(jsonb);
drop function public.library_v2_guard_content();
drop function public.library_v2_guard_version();

commit;
