-- APPLIED to the live database on 8 December 2026 (Supabase migration growth_functions_fixed_search_path, owner's
-- request "fix the function warning"). Do not run again.
-- Clears the Supabase security advisor warning "Function Search Path Mutable" for the two School Growth 360° functions
-- created by school-growth-360.sql. An empty search path means the functions can only use fully named objects, so a
-- look-alike table or function in another schema cannot be picked up. Neither function changes behaviour:
-- growth_events_append_only uses no tables, and growth_purge_expired already names public.growth_enquiries in full.
-- No data, table, role or policy changes.
-- Undo (only with owner approval): alter function ... reset search_path; for each function.
alter function public.growth_events_append_only() set search_path = '';
alter function public.growth_purge_expired(date) set search_path = '';
