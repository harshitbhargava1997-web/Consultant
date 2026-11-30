# School Success — independent Vision module

23 October 2026. This supersedes the mapping-based first-stage integration and the later restriction that disabled School Success school links.

Performance follow-up: the deployed runtime is now `c5ecb0659dceabb8698a876cf72ef1d630049960`. See [portal-performance.md](portal-performance.md) for the later loading improvements, measurements and final regression checks. The release validation below records the original independent-module release.

Open https://vision-school-commercial-staging.vercel.app/school-success from **School Success folder** in Vision. It runs within the existing Next.js application and Vercel staging project.

## Programme boundary

| Workspace | Directory and records | Teacher workflow |
| --- | --- | --- |
| Vision literacy | Native `literacy_*` schools, classes, memberships, published competencies, assessments and reports | Native **Teacher Portal**, private Supabase Storage and separate signing key |
| School Success module | Copied `teacher_records`, `portal_*`, `success_*` configuration, own school/teacher directory, CRM, imports, archives, report settings and templates | Own school links, preparation, voice/text reflections, retained PDFs, later evidence and Teacher 360° reporting; existing R2 media |
| Original School Success site | Original Supabase/D1 records and settings | Continues independently at its existing URL |

Shared hosting and verified Vision sign-in do not merge the two programmes. No runtime School Success authorization or record assignment uses `success_school_mappings`, `success_teacher_mappings`, Vision school selections, classes or teacher memberships. Historical mapping rows are retained in the backup. No source customer records, source credentials or source deployment were changed for this release. There is no automatic synchronization between the original site and this module.

## Access and school links

Super Admin has full module access. **Module access** at `/school-success/access` assigns an existing, confirmed authentication user ID to explicitly selected School Success schools. It does not modify that account's Vision literacy roles or assignments. Consultants see only those selected module schools; revocation is enforced on the next request. Matching school names, teacher names or email addresses grants no protected access.

In **Teacher portal → School management sharing links**, management can generate or refresh a school link using the module's own active teacher directory. No Vision mapping is required. The school link opens without sign-in and permits selecting only that school's active teachers. School and individual teacher archives are rechecked on every request. Public school capabilities cannot read CRM, administrative settings, backups, or native Vision teacher APIs.

Fresh module tokens are stable once generated. Uploader identities are derived from the exact capability and selected module teacher; saved preparations, date lookup and return grants retain that identity. Source-site return tokens need not work here, as agreed. Device-saved links now use the correct `/school-success` path and module-specific storage keys.

All database service credentials, R2 credentials, signing and encryption keys remain server-side. Existing R2 configuration is decrypted with the established transfer key. This release does not rotate keys or move existing media.

## Original feature inventory and verification

The original source implementation remains the basis for the module. “Live API” below means the deployed application was exercised with temporary accounts and module-only schools. “Regression” means actual business/report code tests; it does not imply physical-device or signed-in browser acceptance.

| Feature | Status and evidence |
| --- | --- |
| Dashboard, overview, school/search/date filters | Original UI/calculations retained; live scoped data and roster checked |
| CRM tickets, follow-ups, notes; open/due/resolved | Live create, revision and resolution passed; date/status calculations regression passed |
| Pending/completed stakeholder connect calls | Live writes passed; unanswered calls excluded from two-connected-calls weekly KPI |
| Historical CRM archive and CSV downloads | Copied archive membership and legacy snapshots retained; export path preserved; every historical CSV not clicked in browser |
| Reusable editable call scripts and WhatsApp templates | Live save/reload/reuse and stale revision rejection passed |
| School/contact and teacher directory | Own module roster used; protected consultant school isolation passed |
| School/teacher archive and restore | Live passed; restoring a school keeps individually archived teachers archived; same public link resumes after restoration |
| Excel/CSV user metrics and deduplication | Same XLSX imported twice skipped existing session; new session retained; CSV normalization and validation regression passed |
| Usage and Teacher 360° reports | Original report UI and settings preserved; actual deployed data used for bulk generation |
| Consolidated opening and preparation sessions/minutes | Generated PDF text regression passed |
| Separate dated period comparison | Generated PDF text regression passed |
| Disabled KPI sections omitted from PDFs | Generated PDF text regression passed for cover, tables and comparison |
| Teacher evidence and consultant observations separately selected | Regression passed for all four toggle combinations; consultant observations remain excluded by default |
| Separate Book, E-book, Additional Materials | Aggregation regression passed |
| Individual/combined PDFs, school PDF ZIPs, workbook exports | Existing paths retained; actual deployed data generated combined PDF, two school PDFs in ZIP, and workbook summary; not every signed-in download button clicked live |
| Multi-period teacher preparation and structured reflection/TLM | Live API two-period save passed; real public browser form saved a typed preparation and generated its retained PDF |
| Voice recording and transcription choice | Original recording and browser speech workflow retained without an “optional” label; valid WAV retention/download tested; live speech and physical microphones untested |
| Preparation separate from post-teaching evidence | Live teacher/date lookup and direct return link passed; actual browser reopened saved preparation for later evidence |
| Successive evidence submissions / My Evidence | Live two updates retained earlier PDF/audio/photo/video links and separate dated events; browser displayed preparation and evidence history |
| School-specific public teacher links | Live anonymous access, foreign-teacher rejection, archive enforcement and administrative denial passed without Vision mappings |
| Large media uploads, R2 permissions and CORS | Live PDF, WAV, PNG and 6 MiB MP4 transport through direct R2 PUT passed; exact canonical-origin preflight passed; all saved URLs returned successful downloads |
| Super Admin database export | Live authenticated streaming NDJSON backup passed: 61,652 rows while fixtures were present; includes configuration, templates, archives and encrypted media settings |
| Vision data isolation | All native schools, memberships, lessons, public links and historical mapping rowsets compared unchanged before/after module writes; School Success capability denied on native Vision API |
| Original application independence | Original database still contains 61,523 source usage/lesson records; this release made no source writes |
| Mobile usability | Responsive source retained; physical iPhone Safari / Android Chrome and microphone/speech tests remain outstanding |

## Validation and limitations

- `node --test tests/vision-teacher-portal.test.mjs tests/success-*.test.mjs`: **45 passed**.
- Next.js production build passed.
- Active runtime commit: `73337e4a578347d824253ad36fe27944fb7104d4`; Vercel staging project `vision-school-commercial-staging`, production environment, Next.js. Deployment `dpl_BJ3g9vW3jVQPVNMRvV7NFwvkMpJ8` is **READY**, with the canonical `vision-school-commercial-staging.vercel.app` alias confirmed. A final error/fatal runtime-log scan returned no matching entries; this is a point-in-time check, not continuous monitoring.
- Deployed acceptance covered the boundaries above with disposable module schools and real temporary Supabase sessions. No native Vision school or teacher mapping was created for these tests.
- The 6 MiB MP4 test used synthetic bytes: it verifies transport, not movie playback. Audio used a valid WAV tone, not recorded speech.
- A protected, signed-in administrative browser session was unavailable; administrative workflows were tested through the deployed APIs. The public teacher workflow was exercised in the actual browser.
- The original baseline contains 61,523 usage/lesson records, not 61,523 teachers. The original site remains https://school-success-portal.harshitbhargava1997.chatgpt.site.

![Public module preparation saved in the browser](school-success-module-receipt.jpg)

![Final independent module with reopened preparation](school-success-module-final.jpg)

Cleanup completed: five disposable R2 objects, all four fixture accounts, module records, templates, links, grants and fixture state were removed by their exact run identity. The verification function now returns disabled status and requires JWT verification. Final read-only counts: 8 Vision schools, 43 Vision memberships, 2 native public link records, 2 historical implementation entries, no native lessons, 1 historical mapping row, and 61,523 copied School Success records. QA user/record/member/template/link/state counts are all zero. No QA credential values belong in source or documentation.

## My day on the Overview (30 November 2026)

The Overview opens on "My day" for consultants and Super Admin (school leaders keep their own dashboard).

- **Four numbers:** Overdue, Due today, Open tickets, Connected calls this week (against two per school).
- **Action list:** Overdue / Today / Later this week, built from tickets with a next-action date, agreed follow-up actions, and calls still to make. Each row has Call and WhatsApp (from the school's saved contacts), Log call, Open, ✓ Done (follow-ups) and Snooze (Tomorrow / In 3 days / Next week). Done and Snooze save through the existing CRM save, so the usual checks and history apply.
- **To connect this week:** schools still below the target of two connected calls.
- **School health:** red = an overdue item or no connected call in 7 days; amber = below this week's target; green = on track. "Teachers active" = teachers who planned at least one lesson for this week (Monday–Sunday), read by `GET /api/school-success/my-day` (school, teacher and planned date only, within the caller's schools).
- **Super Admin:** a Consultant filter (including Unassigned schools), one card per consultant (Overdue, Today, Calls), and a page per consultant (Overdue, To connect, Calls made this week, Open tickets, their schools). Consultants come from School Success grants (allocated + own schools); a school can show more than one consultant.
- **Known limits:** calls are not stored with who logged them, so a consultant's "Calls made" are the calls logged at their schools. The weekly target is fixed at two until Connect targets are added. Holiday weeks are not yet excluded.

## Connect targets (30 November 2026)

- **Super Admin → My day → "Connect targets":** one minimum of connected calls per school per week (0–10; before anything is saved it is 2, the earlier rule), plus special schools with their own minimum and an optional "Until" date (inclusive). Saved as the School Success setting `connectTargets`, with an audit row `connect-targets-saved`.
- **Consultant → My day → "My call plan":** for this week (Monday–Sunday) only, a number per school that starts at the minimum; "−" stops at the minimum. Only schools planned above the minimum are stored, as `callPlan:<Monday>:<userId>`, with an audit row `call-plan-saved`. The server checks the week, the schools (theirs only) and the minimum again.
- **A school's target this week** = the higher of its minimum and the largest plan made for it. My day (numbers, To connect, School health), the CRM "Today" list and the CRM "Connect calls" table all use it. Super Admin's consultant cards and consultant pages show "Plan N · minimum M".
- **Who sees plans:** a consultant sees their own plan, and from other consultants' plans only the schools they share, without who made them. Super Admin sees all plans.
- **Not yet:** pausing targets in holiday weeks; planning next week ahead.

## School CRM: one page per school (30 November 2026)

School CRM opens on **School page**; **All records, templates & archive** keeps the earlier view (ticket and call lists, the editor, templates, archive) one tap away.

- **Left:** the consultant's schools (Super Admin: all), red/amber/green health from My day and the number of items due today or overdue; search; on phones a school picker.
- **Middle:**
  - **Header:** school, teachers, active this week, last connected, open items.
  - **Buttons:** + Log call, + Ticket (a short form: title, what is needed, priority, next action date), + Note.
  - **Timeline:** calls (with the agreed follow-up and ✓ Done), tickets, notes (pinned on top) and classroom visits, filtered All / Calls / Tickets / Notes / Visits. "Open" on a call or ticket opens it in the earlier editor.
- **Right:**
  - **School WhatsApp group:** a name and the group invite link, which must be `https://chat.whatsapp.com/…` and is cleaned and checked again when read. Buttons: Open group, Copy link, Edit or Remove, and a ready message (editable) with "Copy message & open group". WhatsApp does not allow a website to post into a group, so the message is copied for the consultant to paste and send.
  - **Contacts:** one-tap Call and WhatsApp, and Add or Edit.
  - **Log a call:** Who, Outcome, Note, Next action, Follow up (Tomorrow / In 3 days / Next week / Pick date). It saves through the existing CRM save with its checks.
- **Storage:** the group link and notes are kept in the School Success setting `crmSchool:<school>`, with a compare-and-set revision (a concurrent save is retried) and an audit row for each change (`crm-whatsapp-group-saved` / `-removed`, `crm-note-added` / `-pinned` / `-unpinned` / `-archived`). Notes are never deleted; Archive hides one and keeps it. API: `GET/POST /api/school-success/school-crm`, for consultants (their schools) and Super Admin only.

## Archived schools: select, restore, remove (30 November 2026)

- **User management → Schools & teachers → Archived:**
  - **Schools:** tick boxes on archived schools, with Select all, Clear and **Restore N schools**.
  - **Archived teachers:** tick boxes and **Restore N teachers**, for teachers whose school is active.
  - **Super Admin:** also gets **Remove N schools…**.
- **Remove** (Super Admin, archived schools only, confirmed by typing the number of schools):
  - **Stays archived:** the school keeps its archive record, now marked `removed`, so teacher links, PINs and default reports stay closed.
  - **Left out:** the portal read leaves it out of every list and report (including "include archived"), My day and the CRM, and it is no longer offered when allocating schools to consultants. Existing allocations are left as they are.
  - **Nothing is erased:** lesson plans, evidence, usage, calls and tickets stay stored.
- **Removed tab** (Super Admin): who removed each school and when, with **Bring back to Archived**. A removed school cannot be restored or archived again until it is brought back.
- **API:** `POST /api/school-success/portal` with `{action:'directoryBulk', op:'archive'|'restore'|'remove'|'bringBack', target:'school'|'teacher', items:[{school, teacher?}]}`, up to 200 items. Each school is checked against the caller's schools. The rules are in `directoryChanges` (lib/school-success/directory.js), which the single archive and restore buttons now use too. Each change writes an audit row: `archive-directory`, `restore-directory`, `remove-directory-school` or `bring-back-directory-school`.

## One filter bar on every page (30 November 2026)

For Super Admin and consultants (the principals' dashboard is unchanged), every page has one bar: **Consultant** (Super Admin only), **School**, **Period** and Search.

- **Period:**
  - **Default:** **This week** (Monday to Sunday) on every page except **Teacher 360° and School 360°**, which open on **This month**. Once someone picks a period in the bar, it stays on every page until they leave the portal.
  - **Quick choices:** This week, Last week, This month, Last month, Last 3 months.
  - **Custom:** up to 100 days, the data limit (`lib/school-success/periods.js`).
  - Choosing a period loads it straight away; there is no separate "Apply" step.
- **Consultant:** narrows the School list and every page except My day to that consultant's schools (or "Unassigned schools"), in one place (`lib/school-success/scope.js`, applied in portal.jsx). My day takes the same choice and keeps its consultant cards and pages.
- **School 360°, Teacher 360° and the lesson list:** their own date boxes are replaced by a line showing the bar's period. PDFs and exports follow it. Teacher 360° keeps "Compare with".
- **Lesson reviews (day-wise, weekly, overview):** open on today's week when it is inside the period, otherwise on the nearest end of the period.
- **Classroom visits:** only visits in the period, with a count.
- **School CRM page:** the timeline shows the period, pinned notes always show, and "Show all history" shows everything. Weekly call targets stay weekly.
- **My day:** always shows today and this week; the page says so.
