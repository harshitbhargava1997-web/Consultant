-- PROPOSAL ONLY — destructive schema rollback. Owner approval is required before execution.
-- First switch pilot reads to the legacy path and verify reads, checks and Student 360°.
-- Stop v2 writes, export and verify all v2 drafts, releases and media metadata, and retire database consumers.
-- A read-path rollback can leave these tables in place. This script removes the entire proposed schema.
-- R2 objects, legacy settings, grants and check history are outside this script.

begin;

alter table public.library_books drop constraint library_books_current_version_fk;
drop table public.library_media;
drop table public.library_tags;
drop table public.library_questions;
drop table public.library_blocks;
drop table public.library_nodes;
drop table public.library_versions;
drop table public.library_books;
drop function public.library_v2_guard_content();
drop function public.library_v2_guard_version();

commit;
