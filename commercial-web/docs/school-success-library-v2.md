# School Success Library v2 · pre-primary proposal

**Status: step 1 for owner review, 2 December 2026.** The first delivery serves LKG and UKG. The model also supports primary books. This PR contains documentation and SQL proposals only. Implementation, migration, backfill, cutover and release require the approvals listed below.

The Library lives in School Success (`/school-success`). It uses that programme’s schools, teachers, classes, students and authorisation through the existing School Success actor. Vision literacy directories, memberships, rosters, competencies and mappings stay separate. Use the existing staff and teacher sign-in paths, including the PIN-verified School Success capability session and archive checks. The independent external School Success portal is outside this proposal. [Programme rules](../CLAUDE.md) · [Library pilot](school-success-library-pilot.md) · [Library v2 prototype](prototypes/library-v2.html)

## 1. Content model

```text
Book
└── Chapter (label set per book: Group, Lesson or Chapter)
    ├── Section
    │   └── Ordered blocks
    └── Topic (optional)
        └── Section
            └── Ordered blocks
```

A chapter can carry sections directly, under topics, or in both places. Chapters and siblings have an explicit position. A section is the reading page and owns its question bank. The book version stores its title, grade, subject, part, shelf (Digital Books, Additional Material or E-Books), template, stage and chapter label. A book, node, block and question each have stable keys. Rename and reorder operations keep the keys. A replacement that changes the underlying learning item gets a new key. A plan or check that cites a release keeps its version number and relevant keys.

Every block has a type, title, position, on/off state, audience and zero or more curriculum tags. `off` retains the draft content and its place. Disabled blocks and enabled placeholders with no renderable content produce no teacher button, tab entry, count, print item or teaching step. A required block with missing content fails the publish check. The editor distinguishes ready, missing and intentionally off.

| Block | Content |
| --- | --- |
| Text | Instruction, explanation or learning focus. A word list can use a text variant. |
| Reading | Learner-facing passage, words or a phonics display such as letters and blends. |
| Image | Media reference, alt text and optional caption. |
| Audio | Playable media, label and transcript where applicable. |
| Video | Media or approved HTTPS video provider link, label and captions where applicable. |
| Activity | Match pairs, Choose options, Fill in blanks or Tap to find targets. Each has instructions, a validated type-specific payload and a teacher-only answer guide. |
| Worksheet | Printable PDF or page with instructions. A Phonics worksheet can render the existing tracing and four-line writing page. |
| Flashcards | Ordered cards with text and optional pictures or audio. Cards explicitly allowed for class use can be projected. |
| Story | Story text or script with optional media. |
| Rhyme | Lyrics or recitation text with optional audio or video. |
| Puppet | Character cue, dialogue and handling directions with optional media. |
| Check / quiz | Label and scope pointing to questions in one section, topic or chapter. The block does not copy question text. |
| Teacher note | Private teaching instructions or preparation note. Always teacher only. |

The Super Admin selects tags from one reviewed School Success catalogue. The catalogue includes NCF curricular goal and competency codes with their source edition, NCERT book/chapter/page mappings with edition, learning outcome IDs and descriptions, and skill IDs with labels. SDG codes can be added from the agreed list if included in the first catalogue. Chapters, topics, sections and questions can also be tagged. A release snapshots the assignment and label, so later catalogue changes affect future drafts. Use verified curriculum codes and permitted content. Curriculum coverage and learning attainment are separate measures.

## 2. Template placement and audience

A version pins both the structural template and `stage`. The book’s grade sets the stage when the draft is created, with an explicit, validated grade-to-stage mapping. LKG and UKG select `pre_primary`. Primary grades select `primary`. The same server-derived presentation policy applies to all three templates, the tabs, Teach this lesson, media links and each edition.

| Block or surface | Pre-primary | Primary |
| --- | --- | --- |
| Story, rhyme, puppet, activity and check | Teacher strip on the teacher’s device. The policy enforces effective teacher-only access even if an import requests class visibility. The editor shows the restriction. | Inside the page in authored order. The block’s audience controls whether the whole block is teacher only or its class-safe content can be shared. |
| Other blocks | Class + teacher blocks in the page. Teacher-only blocks in the strip. A summary video or teacher-only flashcards can use the strip. | Inside the teacher page. Projector and student edition receive only class-safe versions of class + teacher blocks. |
| Marking, answer guides and learner records | Private teacher workflow. | Private teacher workflow even when a check prompt is available in the class page. |

Generate projector and student edition responses from a class-safe allowlist **before** serialising content or signing media. Exclude the strip, off blocks, teacher-only titles and counts, notes, answer guides, check marks and rosters. Teacher print uses the authorised teacher projection. Skip an empty strip. The student edition and projector may share the same content projection. Distribution of student editions and any future unauthenticated QR route need their own access decision. No new public route is part of the pilot move.

## 3. Book templates

| Template | Defaults |
| --- | --- |
| Phonics | Chapter label **Group**, topic per letter or sound, Learn / Find / Read / Write starting sections, and Sound / Read / Write check skills. The migrated Reading and Writing books retain their existing section names and ordering. |
| Chapter-based | **Lesson** or **Chapter**, optional topics, sections such as Warm Up, Read and Enjoy, Comprehension, New Words and Practice, with skills selected from the catalogue. Supports NCERT mapping. |
| Custom | Choose Group, Lesson or Chapter and define the sections, optional topics and check skills. Uses the same hierarchy and presentation policy. |

Template defaults seed a draft. A subsequent edit can rename or reorder sections and change draft defaults subject to the hierarchy and grade rules. Publication pins the configuration used to render that release.

## 4. Teacher navigation and generated tabs

From grade and shelf, teachers open an entitled book, pick a chapter and reach its sections. Keep the current pilot entry point, Book → Group → Letter navigation, Teach this lesson and Class progress during the storage move. The prototype’s Continue and plan integration are follow-on decisions.

| Chapter tab | Derived items |
| --- | --- |
| Contents | Topics and sections with renderable blocks, in tree order. A teacher-only strip section can appear in teacher Contents. |
| Videos | Enabled, playable video and audio blocks, matching the prototype’s media tab. Linked media embedded in another block stays with that block. |
| Activities | Enabled activity, worksheet and flashcards blocks. |
| Quiz / Check | Enabled check blocks with available questions or an existing pilot check launcher. Class progress remains a separate reporting view. |

Derive each tab from the same version, entitlement and audience-filtered tree. Sort in tree order, then in block order. Each item opens its source section and focuses its block or strip action. Omit tabs and section buttons with no eligible items. There are no separate tab records or duplicated admin fields. A chapter check or a resource displayed in multiple locations still has one source block and one ID.

## 5. Drafts, publication and access

### Excel and media zip

Import one `.xlsx` with the following three sheets and a media zip when rows reference bundled files. Each import targets one book and specifies its draft revision. Use stable row keys, so changes to order or title cannot duplicate an existing item.

| Sheet | Required data and references |
| --- | --- |
| `Structure` | Node key, type, title, parent key, sibling order and optional tag IDs. Book-level settings come from the selected draft. |
| `Blocks` | Block key, section key, order, type and activity subtype if applicable, title, on/off, audience, format-specific payload, media slot/path or approved video link, tags. |
| `Questions` | Question key, section key, order, type, prompt/options, answer or rubric, enabled state, skill and applicable competency IDs. |

Preflight the entire import server-side before saving. Validate sheet names and headers, required cells, stable key and position uniqueness, parentage and references, template/stage and audience rules, typed payload and marking schemas, canonical tag codes and editions, media presence and safe file paths, size/count limits, MIME/content and checksums, and approved external URLs. Reject unsafe archive entries, unexpected media and formula cells. Show a summary, all row/file errors and the draft diff. Blocking errors anywhere prevent any draft save. Admins can fix the files and recheck. On confirmation revalidate against the current revision. Only attach media after the full preflight. Verified uploads remain unlinked until the database transaction commits. Retrying a failed save reuses verified bytes by checksum. Unreferenced objects can be reviewed for approved cleanup after a retention window.

### Super Admin editor and release

The editor uses the same validators and draft revision as the import. Super Admin can add and order nodes and blocks, toggle blocks, set allowed audiences, tag items, manage questions and preview teacher and class output. The draft remains private. A stale revision returns a conflict and prompts reload. Draft saves are atomic. Use one transaction for the content patch and revision update, with consistent row locks for draft edits and publishing.

Publish requires Super Admin and an explicit confirmation with a **what changed** list. Compare stable IDs against the currently active release. Summarise added, removed, reordered, enabled/disabled and changed nodes, blocks, questions, audiences, tags and media by content path. Store that list in the published version. Lock the book and draft, verify the expected draft revision and active release, allocate the next version number, freeze the snapshot, and update the book’s active pointer in the same transaction. Later edits clone a release to a new draft. Selecting an earlier release changes the active pointer and records an audit event. Historical plan links still resolve to their pinned releases, subject to current entitlement. Audit stable identifiers and actions, with no personal details or signed links.

### Book access

- Keep `pilotOpen` as the outer gate for teacher Library entry. A published book also needs a per-book rule for the teacher’s active school. Super Admin can choose **Off**, **all active teachers**, or **selected active teachers** for each school. Proposed settings key `libraryV2Access:<bookId>` uses the same School Success school and scoped teacher identities as `libraryPilot`. Where the existing directory identifies a teacher by name, resolve through that same active directory and its existing identity semantics. A Vision identity or a cross-programme name/email match never grants access.
- Missing book rules deny access to new books. Each imported pilot book starts with an explicit `inherit_pilot` rule. That rule follows future changes to `libraryPilot` and preserves today’s visibility until Super Admin replaces it. A school or teacher removed from the pilot loses teacher access even if a book rule still allows them.
- Resolve the verified actor and school server-side on every catalogue, direct book/version, media and check request. Apply the same grant before attempting either read path. Reject archived identities and fail closed on unreadable grants. Super Admin manages all draft, publishing and access actions. Preserve existing staff access for pilot books. For new books, consultants preview entitled published content read-only in an assigned school’s context. Preserve the current scoped staff checks/report workflows and exclusions for school leaders. The rollout selector controls storage reads separately from these grants.

## 6. Question banks, marking and history

Each section has an ordered, versioned bank. An enabled section check uses the section’s enabled questions. A topic or chapter/group check collects eligible questions from descendant sections in tree order, once per question ID. The check can select an ordered subset by stable key within that scope. Imports and publication validate scope, dependencies and referenced skills. Prompts, choices, rubrics, tags and availability are content. Results are separate School Success records. A book or question revision never rewrites a result.

Keep teacher-led marking. For a confirmed check, the assessed cohort starts Secure and the teacher marks only Developing and Needs help. Before submission there is no result. Persist the assessed cohort and skill scope so absent or out-of-scope children do not acquire results from a later roster change. A correction or re-check appends a timestamped event, retaining the prior marks. Re-checks target only the learners and skills that were not secure. Each new event pins the book version and applicable question/skill IDs. Use an idempotency key so retrying a save creates one event.

For pilot lessons, preserve Learn → Sound and Find and Read → Read and Write, current group numbers, flagged letters, correction and re-check behaviour, and the 100/50/0 scoring rules. Preserve the `libraryChecks:[school,class,book]` key, response shape and existing class/Student 360° calculations, including latest scores, date counts and group-check timing. Keep the original `students:[school]` keys and stored student IDs. Student 360° currently reads the legacy index, book versions, roster and check rows directly. Keep those inputs available for all migrated pilot titles until a separate reporting change demonstrates parity. New section-bank metrics can enter Student 360° through that later reporting change. [Checks route](../app/api/school-success/library-checks/route.js) · [Student 360° route](../app/api/school-success/student360/route.js)

The current check rows are mutable latest-result projections with bounded edit and re-check lists. Preserve all history still available at the start of the history upgrade. Earlier data already trimmed by the pilot cannot be reconstructed from these rows. Before introducing new section results or promising full retention, add a separately reviewed append-only journal and an atomic School Success write path. The proposal is insert-only event rows under a dedicated settings key prefix, separate from `libraryChecks:*`, with a server-only transaction that creates the event and compare-and-sets the legacy projection for pilot writes. Existing `configStore` calls are individually atomic. A batch that reports a compare-and-set miss without aborting would allow partial commits and is insufficient. Keep the pilot projection readable after rollback and retain the journal. Confirm retention, event access and whether a dedicated results table is preferable before building that PR.

## 7. Moving the current pilot

| Existing key | Proposed action |
| --- | --- |
| `libraryIndex` | Copy stable book IDs, version numbers, active release and draft status into the new model. Keep the index available to legacy readers and reports. |
| `libraryBook:*` | Convert every indexed published LKG snapshot and each active draft into versioned content. Keep source rows intact. Resolve any dangling or orphaned rows in a read-only inventory before deciding whether to import them. |
| `libraryChecks:*` | Keep the existing keys as the live pilot projection and preserve all available history. Read through the same compatibility contract during the move. The separate history upgrade snapshots available history and journals future events. |
| `students:*` | Keep the School Success roster source in place and read it through the existing scoped interface. Do not copy student records into the new content tables. |

1. **Inventory and prepare.** After approval, record source revisions, content digests, book IDs and version numbers, check and roster key counts, and existing pilot grants. Back up the source rows and media manifest in approved private storage. Report discrepancies through redacted counts and identifiers. Rehearse with synthetic fixtures before touching pilot data.
2. **Prepare storage with v2 reads off.** After separate approval, apply the additive schema to the approved environment. Keep `libraryPilot` as the access source and create the two pilot books’ explicit inherit rules. A separate per-school read selector defaults to legacy. During the final snapshot and enablement window, pause Super Admin publishing and editing of the existing pilot books. Teachers can continue to read, check and report throughout.
3. **Backfill content without changing the live reader.** Preserve `libraryIndex` IDs, version numbers, titles and publishing timestamps. Record the approved School Success import actor as the recorder of imported releases and retain original attribution in the protected legacy rows. Group number → chapter, legacy letter key → topic, and `learn`, `find`, `big`, `small` → sections. Preserve page numbers, letter order, media links, all legacy data needed by the compatibility renderer, and Learn/Find teaching sequences across both books. Map existing free-text activities to the compatibility-only `teacher_led` subtype. Phonics letter, blend and find-and-read page displays retain their renderer variants in the compatibility path. They are distinct from newly authored Tap to find blocks. Store reproducible stable keys and an import manifest keyed by book, source row and digest. Promote published snapshots in number order, then import the active draft if present. Reruns verify a matching digest and skip it. A mismatch fails for review and never alters a frozen snapshot. Keep legacy assets available. Copy only verified assets that require a v2 object and retain the originals.
4. **Verify parity before routing users.** Compare v2-to-pilot reader responses for both titles and each source version, book and page order, visible resources and navigation, lesson links, active pilot access, classroom and projector workflows, and version-labelled plan links. Check teacher saves, corrections and re-checks against the same settings keys. Compare Student 360° totals, latest scores and period counts, including an archived roster entry and historical checks from a school with the pilot switched off. Test allowed, excluded and cross-school teachers. Compare content inventory revisions at the cutover point and verify that concurrent check and roster writes remain visible through both read paths.
5. **Switch reads for one approved school, then widen.** Use a compatibility adapter from the v2 snapshot to the unchanged pilot reader contract. Keep the same URLs, Book → Group → Letter flow, version numbers, class selection and check endpoints. Watch parity mismatches and read errors with redacted diagnostics. Until a separate authoring switch, the legacy index determines the active pilot release. If it advances, serve that release from legacy until its v2 copy passes parity checks. A missing or failed v2 content read can use a verified, equivalent pilot snapshot after the same access check. Reject authorisation failures and version requests without an equivalent legacy snapshot. Reconcile source changes before enabling each additional school. Reader cutover and visible v2 UI adoption are separate approvals.
6. **Roll back at the read selector.** Switch affected schools back to legacy reads and verify Library, checks and Student 360°. Keep the legacy content snapshot and live check/roster writes throughout, so rollback requires no data replay. Keep the history journal writer or explicitly verify its replacement before any later rollback of the checks route. Keep v2-only releases and drafts for export or recovery. Before allowing v2-only edits to titles still in the pilot, approve a verified compatibility export or a separate adoption plan for those releases. The schema rollback is separate and destructive. Use it only with approval after restoring the read path, quiescing v2 writes, exporting and verifying v2 data, and removing consumers of the proposed tables. Keep R2 objects and legacy settings intact. [Rollback SQL proposal](../migrations/proposals/library-v2-rollback.sql)

**Projector compatibility decision.** The current pilot reader hides the strip but offers direct Story and Rhyme buttons in its projector toolbar. The storage cutover retains the legacy renderer. The v2 projector omits those actions and the underlying content, per the pre-primary rule. Approve the timing of this visible change before the v2 UI replaces the pilot renderer. [Current reader source](../app/school-success/ui/library-reader.jsx)

## 8. Storage and security proposal

[Forward SQL proposal](../migrations/proposals/library-v2.sql) · [Rollback SQL proposal](../migrations/proposals/library-v2-rollback.sql)

| Table | Columns and keys | Index and constraint intent |
| --- | --- | --- |
| `library_books` | `id`, `current_version_no`, `created_at`. Stable book key is the PK. | Composite FK from book and active version number to its own published version. |
| `library_versions` | UUID `id`, `book_id`, state, version/base numbers, draft revision, title/grade/subject/part/shelf, template/stage/chapter label/config, change list, timestamps and publisher ID. | Unique book/version and one draft per book. Base release FK. Only numbered releases can be selected as active. |
| `library_nodes` | `version_id`, `node_key`, kind, typed parent key, title, position, metadata. PK `(version_id,node_key)`. | Typed same-version parent FK enforces hierarchy. Unique chapter and child positions support ordered reads. |
| `library_blocks` | `version_id`, `block_key`, section key, position, kind/subtype, title, enabled, audience and typed JSON payload. PK `(version_id,block_key)`. | Typed section FK and unique section positions. Payload, audience and reference rules also validated by the server. |
| `library_questions` | `version_id`, `question_key`, section key, position, kind, enabled, prompt and private marking guide. PK `(version_id,question_key)`. | Typed section FK and unique section positions. |
| `library_tags` | UUID `id`, version and exactly one node/block/question key, scheme, source edition, code and snapshotted label. | Same-version target FKs, unique tag per target and code lookup within a release. The canonical list can start in a private School Success setting. |
| `library_media` | `version_id`, `block_key`, local slot, R2 object key, SHA-256, MIME type, byte count and alt text. PK `(version_id,block_key,slot)`. | Same-version block FK and object key index for reference checks. |

Draft and published content use the same schema. Each content row belongs to a version. Database triggers reject updates and deletes on published versions and their content rows, and lock the version during a draft content write so it cannot race publishing. The transactional app writer must acquire locks before reading or changing draft state, apply a consistent lock order and gate the complete publish operation. A separately reviewed implementation must provide that transaction boundary, for example via a server-only database function. The draft write/publish function, permissions config, check journal, data backfill and R2 actions are outside this DDL.

Enable RLS on all seven tables, with no direct client grants or policies for `anon` or `authenticated`. The server-only `service_role` explicitly receives the needed DML privileges and bypasses RLS. Server routes therefore enforce School Success role, school, book, version and audience checks before fetching or projecting data and signing media. Staff draft previews require Super Admin. School leaders and public school links without a verified teacher PIN receive no new access. Keep teacher-only answers and media slots out of class-safe responses. Validate these permissions with synthetic actors for each surface before any migration or release is approved.

Use the existing private Cloudflare R2 bucket under `library/`. Proposed new objects use `library/v2/<book-key>/<sha256>` with validated content type. A release references immutable bytes by digest. Verify uploads before committing references and avoid overwriting an existing object. Sign short-lived links only for assets in the authorised version and audience projection. Never persist signed URLs or put teacher/student information in object keys. Keep R2 originals through cutover and rollback. Garbage collection is a separately approved operation after checking references across published versions, drafts and legacy data.

## 9. Build plan after approval

Each PR has a usable outcome and keeps the current pilot available on its existing route. Owner approval applies separately to merge, deployment, any schema or data operation, and pilot enablement.

| PR | Usable outcome | Acceptance and rollback |
| --- | --- | --- |
| 1 · Teacher-facing preview | A gated LKG/UKG shelf and section reader using synthetic or existing pilot-derived fixtures, with Phonics navigation, generated tabs, teacher strip and class-safe projector/edition. No storage dependency. | Verify lesson flow on phone and projector, empty resources, audience restrictions and the primary placement rule with fixtures. Turn off preview to return to the pilot. |
| 2 · Storage and pilot parity | Reviewed forward/down migration, importer and compatibility read path. One approved school can read the migrated LKG books through the unchanged pilot reader. | Rehearse backfill and rollback first. Require version, permission, checks, Student 360° and content parity. Select legacy reads to roll back. |
| 3 · Editor and book access | Super Admin can draft and preview Phonics, Chapter-based and Custom books, see changes, publish frozen versions, and grant books per school or teacher. | Verify concurrent draft edits, pinned releases, denied direct URLs and access changes. Keep old active releases selectable. |
| 4 · Excel and R2 media | Super Admin can preflight and confirm a complete workbook plus media zip into the same draft. | Test blocked imports leaving the draft intact, concurrent revisions, media verification, safe signing and retries. Manual editing works independently. |
| 5 · Question banks and durable checks | Teachers can run checks from section banks with append-only history. Existing pilot checks and Student 360° continue through the same compatibility projection. | Verify corrections, re-checks, concurrent writes, retry deduplication, old history and rollback of the new UI without losing events. |
| 6 · Pilot teacher adoption | Approved LKG cohort can use the v2 reader UI with live content and checks. Add UKG when reviewed content is ready. | Compare the accepted teacher workflow and verify privacy in projector mode. Revert the teacher UI flag independently of the stored versions. |

## 10. Owner decisions needed

1. Is one optional Topic level enough for all first books? Shall Phonics, Chapter-based and Custom use the defaults above?
2. Which activity types should ship first across Match, Choose, Fill in and Tap to find? Should guided free-text activities be limited to migrated books?
3. Should the first checks stay teacher-led only? Confirm how to handle absences, the retention policy for check events, and whether to use a settings journal or a dedicated results table.
4. Which official NCF and NCERT editions and permitted sources should seed the catalogue? Should SDG and Hindi/bilingual content be in the first load?
5. Confirm book access defaults, the consultant preview rule for new books, and the intended distribution for student editions and any QR view.
6. Should Continue open today’s matching lesson plan first, then the class’s last position? Should Use in my plan be included in the first teacher release or follow the reader?
7. Confirm when the v2 projector should replace the legacy projector Story/Rhyme controls, the first pilot cohort, and what counts as successful cutover.
8. Approve implementation scope and, separately when ready, the schema, pilot backfill and cutover. Merge, deployment and any later cleanup or destructive rollback remain separate release decisions.
