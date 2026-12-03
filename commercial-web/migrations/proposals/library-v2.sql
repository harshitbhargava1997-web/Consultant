-- PROPOSAL ONLY — School Success Library v2 (pre-primary first). Owner approval is required before execution.
-- Review with ../../docs/school-success-library-v2.md. See library-v2-rollback.sql for the down script.
-- Based on the Codex draft (PR 75, not merged) with the Claude review changes: lessons as ready lesson plans
-- (library_lessons), block placement separate from audience, lesson tags. Tested only on an empty local database.
-- Additive DDL only. The pilot settings, checks, students, grants, and R2 objects are untouched.

begin;

create table public.library_books (
  id text primary key check (btrim(id) <> ''),
  current_version_no integer,
  created_at timestamptz not null default now()
);

create table public.library_versions (
  id uuid primary key default gen_random_uuid(),
  book_id text not null references public.library_books (id),
  state text not null default 'draft' check (state in ('draft', 'published')),
  version_no integer,
  base_version_no integer,
  draft_revision bigint not null default 0 check (draft_revision >= 0),
  title text not null check (btrim(title) <> ''),
  grade text not null check (btrim(grade) <> ''),
  subject text,
  part text,
  shelf text not null check (shelf in ('digital_books', 'additional_material', 'e_books')),
  template text not null check (template in ('phonics', 'chapter_based', 'custom')),
  stage text not null check (stage in ('pre_primary', 'primary')),
  chapter_label text not null check (chapter_label in ('Group', 'Lesson', 'Chapter')),
  template_config jsonb not null default '{}'::jsonb check (jsonb_typeof(template_config) = 'object'),
  change_list jsonb not null default '[]'::jsonb check (jsonb_typeof(change_list) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  published_by uuid,
  unique (book_id, version_no),
  foreign key (book_id, base_version_no) references public.library_versions (book_id, version_no),
  check (base_version_no is null or version_no is null or base_version_no < version_no),
  check (
    (state = 'draft' and version_no is null and published_at is null and published_by is null)
    or (state = 'published' and version_no is not null and version_no > 0
        and published_at is not null and published_by is not null)
  )
);

create unique index library_versions_one_draft on public.library_versions (book_id) where state = 'draft';
create index library_versions_base_idx on public.library_versions (book_id, base_version_no)
  where base_version_no is not null;

alter table public.library_books add constraint library_books_current_version_fk
  foreign key (id, current_version_no) references public.library_versions (book_id, version_no);

-- Keys are stable within a book across versions. The typed parent FK prevents cycles and cross-version links.
create table public.library_nodes (
  version_id uuid not null references public.library_versions (id),
  node_key text not null check (btrim(node_key) <> ''),
  kind text not null check (kind in ('chapter', 'topic', 'section')),
  parent_key text,
  parent_kind text,
  position integer not null check (position > 0),
  title text not null check (btrim(title) <> ''),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  primary key (version_id, node_key),
  unique (version_id, node_key, kind),
  foreign key (version_id, parent_key, parent_kind)
    references public.library_nodes (version_id, node_key, kind),
  check (
    (kind = 'chapter' and parent_key is null and parent_kind is null)
    or (kind = 'topic' and parent_key is not null and parent_kind is not null and parent_kind = 'chapter')
    or (kind = 'section' and parent_key is not null and parent_kind is not null
        and parent_kind in ('chapter', 'topic'))
  )
);

create unique index library_nodes_chapter_order on public.library_nodes (version_id, position)
  where parent_key is null;
create unique index library_nodes_child_order on public.library_nodes (version_id, parent_key, position)
  where parent_key is not null;

create table public.library_blocks (
  version_id uuid not null,
  block_key text not null check (btrim(block_key) <> ''),
  section_key text not null,
  section_kind text generated always as ('section'::text) stored,
  position integer not null check (position > 0),
  kind text not null check (kind in ('text', 'reading', 'image', 'audio', 'video', 'activity',
    'worksheet', 'flashcards', 'story', 'rhyme', 'puppet', 'check', 'teacher_note')),
  activity_kind text check (activity_kind in ('match', 'choose', 'fill_in', 'tap_to_find', 'teacher_led')),
  title text not null check (btrim(title) <> ''),
  enabled boolean not null default true,
  -- Placement is where the teacher finds the block (page or teacher strip); audience is whether children may see it.
  -- A pre-primary story or rhyme sits in the strip but stays class-visible, so the projector can show it when tapped.
  placement text not null default 'page' check (placement in ('page', 'strip')),
  audience text not null check (audience in ('class_and_teacher', 'teacher_only')),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  primary key (version_id, block_key),
  unique (version_id, section_key, position),
  foreign key (version_id, section_key, section_kind)
    references public.library_nodes (version_id, node_key, kind),
  check ((kind = 'activity') = (activity_kind is not null)),
  check (kind not in ('teacher_note', 'check') or audience = 'teacher_only')
);

-- One class as a ready lesson plan (owner decision, 2 December 2026). plan holds the portal's six plan fields, the keys
-- of reflectionPrompts in lib/school-success/teacher-flow.js, each at most 800 characters (reflectionSectionLimit).
-- steps: [{title, minutes, what, section_key?, block_key?}]. resource_block_keys and page_section_keys point into the
-- same version (checked by the server; a lesson may name sections of a companion book through its payload).
-- check_spec: {kind: 'letter'|'section'|'group', skills: [...], question_keys?: [...]}.
create function public.library_v2_plan_ok(plan jsonb)
returns boolean language sql immutable set search_path = pg_catalog as $$
  select jsonb_typeof(plan) = 'object'
    and not exists (select 1 from jsonb_object_keys(plan) k
                    where k not in ('objective', 'materials', 'teacher', 'student', 'practice', 'review'))
    and not exists (select 1 from jsonb_each(plan) e
                    where jsonb_typeof(e.value) <> 'string' or char_length(e.value #>> '{}') > 800)
$$;

create table public.library_lessons (
  version_id uuid not null references public.library_versions (id),
  lesson_key text not null check (btrim(lesson_key) <> ''),
  parent_key text not null,
  parent_kind text not null check (parent_kind in ('chapter', 'topic')),
  position integer not null check (position > 0),
  title text not null check (btrim(title) <> ''),
  minutes integer not null check (minutes between 1 and 240),
  plan jsonb not null default '{}'::jsonb check (public.library_v2_plan_ok(plan)),
  steps jsonb not null default '[]'::jsonb check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) <= 20),
  resource_block_keys text[] not null default '{}',
  page_section_keys text[] not null default '{}',
  check_spec jsonb check (check_spec is null or jsonb_typeof(check_spec) = 'object'),
  enabled boolean not null default true,
  primary key (version_id, lesson_key),
  unique (version_id, parent_key, position),
  foreign key (version_id, parent_key, parent_kind)
    references public.library_nodes (version_id, node_key, kind)
);

-- teacher_led is compatibility-only for the pilot's existing free-text activities and games.
create table public.library_questions (
  version_id uuid not null,
  question_key text not null check (btrim(question_key) <> ''),
  section_key text not null,
  section_kind text generated always as ('section'::text) stored,
  position integer not null check (position > 0),
  kind text not null check (kind in ('oral', 'choose', 'match', 'fill_in', 'tap_to_find', 'demonstration')),
  enabled boolean not null default true,
  prompt jsonb not null check (jsonb_typeof(prompt) = 'object'),
  marking_guide jsonb not null default '{}'::jsonb check (jsonb_typeof(marking_guide) = 'object'),
  primary key (version_id, question_key),
  unique (version_id, section_key, position),
  foreign key (version_id, section_key, section_kind)
    references public.library_nodes (version_id, node_key, kind)
);

-- Each assignment snapshots a code from the approved catalogue, including its source edition and label.
create table public.library_tags (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  node_key text,
  block_key text,
  lesson_key text,
  question_key text,
  scheme text not null check (scheme in ('ncf_goal', 'ncf_competency', 'ncert', 'learning_outcome', 'skill', 'sdg')),
  source_edition text not null check (btrim(source_edition) <> ''),
  code text not null check (btrim(code) <> ''),
  label text not null check (btrim(label) <> ''),
  check (num_nonnulls(node_key, block_key, lesson_key, question_key) = 1),
  foreign key (version_id, node_key) references public.library_nodes (version_id, node_key),
  foreign key (version_id, block_key) references public.library_blocks (version_id, block_key),
  foreign key (version_id, lesson_key) references public.library_lessons (version_id, lesson_key),
  foreign key (version_id, question_key) references public.library_questions (version_id, question_key)
);

create unique index library_tags_node_unique on public.library_tags (version_id, node_key, scheme, source_edition, code)
  where node_key is not null;
create unique index library_tags_block_unique on public.library_tags (version_id, block_key, scheme, source_edition, code)
  where block_key is not null;
create unique index library_tags_lesson_unique on public.library_tags (version_id, lesson_key, scheme, source_edition, code)
  where lesson_key is not null;
create unique index library_tags_question_unique on public.library_tags (version_id, question_key, scheme, source_edition, code)
  where question_key is not null;
create index library_tags_code_idx on public.library_tags (version_id, scheme, source_edition, code);

-- One block may have multiple named assets. Payloads refer to their local slot names.
-- The server verifies the book prefix, digest, content type and ownership before committing references.
create table public.library_media (
  version_id uuid not null,
  block_key text not null,
  slot text not null check (btrim(slot) <> ''),
  object_key text not null check (object_key like 'library/v2/%'),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  mime_type text not null check (btrim(mime_type) <> ''),
  byte_size bigint not null check (byte_size > 0),
  alt_text text,
  primary key (version_id, block_key, slot),
  foreign key (version_id, block_key) references public.library_blocks (version_id, block_key)
);

create index library_media_object_idx on public.library_media (object_key);

create function public.library_v2_guard_version()
returns trigger language plpgsql security invoker set search_path = pg_catalog as $$
begin
  if tg_op = 'INSERT' then
    if new.state <> 'draft' then
      raise exception 'Create a draft before publishing a library version';
    end if;
    return new;
  end if;
  if old.state = 'published' then
    raise exception 'Published library versions are immutable';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if new.id <> old.id or new.book_id <> old.book_id then
    raise exception 'Library version identity is immutable';
  end if;
  return new;
end;
$$;

create function public.library_v2_guard_content()
returns trigger language plpgsql security invoker set search_path = pg_catalog as $$
declare
  target_version uuid;
  target_state text;
begin
  if tg_op = 'DELETE' then
    target_version := old.version_id;
  else
    target_version := new.version_id;
    if tg_op = 'UPDATE' and new.version_id <> old.version_id then
      raise exception 'Copy library rows into drafts instead of moving them';
    end if;
  end if;
  -- Serialize content writes with publication of the same version.
  select v.state into target_state from public.library_versions v where v.id = target_version for update;
  if target_state is distinct from 'draft' then
    raise exception 'Library content can only change in a draft';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger library_versions_guard before insert or update or delete on public.library_versions
  for each row execute function public.library_v2_guard_version();
create trigger library_nodes_guard before insert or update or delete on public.library_nodes
  for each row execute function public.library_v2_guard_content();
create trigger library_blocks_guard before insert or update or delete on public.library_blocks
  for each row execute function public.library_v2_guard_content();
create trigger library_lessons_guard before insert or update or delete on public.library_lessons
  for each row execute function public.library_v2_guard_content();
create trigger library_questions_guard before insert or update or delete on public.library_questions
  for each row execute function public.library_v2_guard_content();
create trigger library_tags_guard before insert or update or delete on public.library_tags
  for each row execute function public.library_v2_guard_content();
create trigger library_media_guard before insert or update or delete on public.library_media
  for each row execute function public.library_v2_guard_content();

-- No client policies. School Success capability sessions and staff assignments are checked in server routes.
-- The server service_role bypasses RLS by design. School, teacher, audience and media scoping belong in those routes.
alter table public.library_books enable row level security;
alter table public.library_versions enable row level security;
alter table public.library_nodes enable row level security;
alter table public.library_blocks enable row level security;
alter table public.library_lessons enable row level security;
alter table public.library_questions enable row level security;
alter table public.library_tags enable row level security;
alter table public.library_media enable row level security;

revoke all on table public.library_books, public.library_versions, public.library_nodes,
  public.library_blocks, public.library_lessons, public.library_questions, public.library_tags, public.library_media
  from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.library_books, public.library_versions, public.library_nodes,
  public.library_blocks, public.library_lessons, public.library_questions, public.library_tags, public.library_media to service_role;

revoke all on function public.library_v2_guard_version(), public.library_v2_guard_content(), public.library_v2_plan_ok(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.library_v2_guard_version(), public.library_v2_guard_content(), public.library_v2_plan_ok(jsonb)
  to service_role;

commit;
