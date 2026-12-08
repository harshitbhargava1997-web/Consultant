# School Success: architecture

How the School Success module is built, as of 1 December 2026. For the rules, read `../CLAUDE.md` first; for each feature, `school-success-features.md`.

## 1. Where it lives
- One Next.js 15 / React 19 app in `commercial-web/` (repo `harshitbhargava1997-web/Consultant`, branch `commercial-staging`), deployed on Vercel (project `school-success`, renamed from `vision-school-commercial-staging` on 8 December 2026) at **schoolsuccess.in** (domain from GoDaddy, DNS on Cloudflare).
- The app holds two programmes. **Vision literacy** is at `/`. **School Success** is at `/school-success`, with its own schools, teachers, access, data and reports. They are not joined: never mix their IDs or make one's access depend on the other (CLAUDE.md, "Two programmes").

## 2. Code layout (School Success only)
| Place | What is there |
|---|---|
| `app/school-success/` | Pages: the portal (`page.jsx`, staff and teachers), `report/[id]`, shared lesson reports (`shared/[id]` for anyone with the link, `secure/[id]` for school sign-in), `access`, `migration`. Teachers' short school links (`schoolsuccess.in/<school>-<code>`) are served by `app/[code]/page.jsx` |
| `app/school-success/ui/` | All screens. `portal.jsx` is the staff shell (sidebar, filter bar, pages); `teacher-portal.jsx` + `teacher-app.jsx` the teacher phone app; `leader-app.jsx` principals and coordinators; one file per feature (e.g. `school-crm-page.jsx`, `my-day.jsx`, `report-workspace.jsx`, `library-reader.jsx`) |
| `app/school-success/success.css`, `library.css`, … | Styles. School Success green (#2b6d55) |
| `app/api/school-success/<name>/route.js` | Server routes, one folder per area (portal, evidence, lesson-reviews, weekly-reviews, my-day, school-crm, crm-pins, library, students, onboarding-video, teacher-pin…) |
| `lib/school-success/` | Logic shared by routes and screens. Pure functions (tested) for reports, reviews, CRM, library, etc.; `server.js` for access checks; `live.js` + `live-mapping.js` for reading lesson records; `r2-*.js` for media |
| `tests/` | `node --test` tests (`*.test.mjs`, `*.cjs`) |
| `migrations/school-success.sql` | The School Success database schema (Supabase). Changes need owner approval |
| `docs/` | These notes and prototypes |

## 3. Who can do what (roles)
Every route builds an **actor** with `actor(req)` in `lib/school-success/server.js`, then checks it.
| Role | How they sign in | What they reach |
|---|---|---|
| **Super Admin** | Email + password (Supabase auth) | Everything; the only one who adds schools, teachers, leaders, consultants, publishes Library books |
| **Consultant** | Email + password; module access granted by Super Admin (`moduleAccess:<userId>` setting) | Their allocated schools plus schools they add (which wait for Super Admin); CRM, reviews, 360° reports |
| **School leader** (principal, coordinator, school owner) | Login added by Super Admin with a starting password (at least 6 characters), which they then change | Their own school's reviews, reports and teacher PINs, through the Leader app. Never the CRM (`assertConsultant` blocks leaders) |
| **Teacher** | School short link → language → name → **PIN** (default 123456, then their own) | Their own plans, evidence, feedback, training videos, Library (when the pilot is on for them) |
| **Admissions counsellor** (Growth 360°) | Email + password, added by Super Admin in School leaders with the title "Admissions counsellor" | Only `/api/school-success/growth*` for their school(s); `actor()` refuses everything else. Parents use a public form link with no sign-in |

Helpers every route uses: `assertSchool(a, school)` (school in the actor's scope), `assertConsultant(a)`, `checkOrigin(req)` (no cross-site posts), `failure(e)` (maps `403:`/`409:` errors to status codes).

## 4. Data
- **Lesson records** (plans, evidence, reflections): Supabase table `teacher_records`. Read through `lib/school-success/live.js` (`gateway` → `read`, with date queries in `read-query.js`) and turned into report rows by `live-mapping.js`. Each lesson gives a "preparation" row (dated by when it was saved, with the planned day kept) and evidence rows (dated by upload).
- **Portal records** (CRM calls, tickets, contacts, members, audit): `portal_entries`, `portal_members`, `portal_audit`, written through one database function (`vision_success_local_batch`).
- **Settings rows** (`success_config`, key → JSON value with a revision): used for most newer features, written with compare-and-set through `configStore` (retry up to 3 times on a clash). Examples: `moduleAccess:*`, `reportSettings`, `crmSchool:<school>`, `crmPins:<hash of email>`, `libraryPilot`, `students:*`, `libraryIndex`, `libraryBook:*`, `libraryChecks:*`, `onboardingVideo`, `trainingVideo:lessonPlan`, `videoProgress:*`. `growthAddon:<school>` (Growth 360° add-on switch). Search the code for `configStore` / `success_config` for the full list.
- **Growth 360° tables** (`growth_*`, proposal in `migrations/proposed/school-growth-360.sql`, applied to live on 8 December 2026 as migration `school_growth_360`): seasons, enquiries with an append-only history, campaigns, teams, tallies, channels, opt-outs, renewals, referrals, Google review counts. Read and written by `lib/school-success/growth-store.js`; the monthly report is worked out in `growth-report.js` (counts only).
- **Audit**: important changes write a `portal_audit` row with the action and the setting key, never children's or teachers' names.
- **Reporting rule**: lesson plans count by the **day they are planned for**; evidence by the day it was uploaded (see the decision log, 1 December).

## 5. Media and links
- Photos, PDFs, audio and video uploads go to **Cloudflare R2**. Screens get short-lived signed links; links are never logged.
- Teacher walkthrough and training videos are **unlisted YouTube** videos played in our own player (no sharing, no skipping forward). Progress is stored per video.
- Each school has an auto-generated **short link** for teachers; shared lesson reports have their own links (anyone with the link, or school sign-in).

## 6. Environment variables (names only; values live in Vercel, never in code or chat)
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SCHOOL_SUCCESS_SIGNING_KEY`, `SCHOOL_SUCCESS_TRANSFER_KEY`, `SUCCESS_R2_ENDPOINT_URL`, `SUCCESS_R2_BUCKET_NAME`, `SUCCESS_R2_PUBLIC_BASE_URL`, `SUCCESS_R2_ACCESS_KEY_ID`, `SUCCESS_R2_SECRET_ACCESS_KEY` (see `lib/school-success/environment.js`). The Sarvam AI key for Hindi voice is not in the app; it is a network secret on the Claude environment.

## 7. Build, test, release
- Local: build with fixture Supabase values, run on port 3100, check screens with Playwright and mocked `/api/school-success/**` (details in `school-success-handover.md`).
- Tests: `node --test tests/*.test.mjs tests/*.cjs`.
- Release only on the owner's "release PR N": merge the PR into `commercial-staging`, then a Vercel production deployment of that commit; check it is READY on schoolsuccess.in.

## 7b. Library phoneme master (built, 4 December 2026)
Each Reading Book letter is its phoneme's master record, in the same settings rows (`libraryBook:*`): `ipa` and `status` on the letter, teacher scripts and Super Admin only blocks in the book's layout. Super Admin only blocks are removed on the server (`stripAdmin`) before a published book reaches teachers or consultants. Approved letters are locked by the draft step (`lockedChange`). No new tables. See `school-success-library-phonics.md`.

## 8. Library: planned architecture (not built yet)
Pre-primary first. Book → Chapter (named per book) → optional Topic → Sections → ordered content blocks, each with on/off, who sees it, and curriculum tags; chapter tabs (Videos, Activities, Quiz) built from the blocks; Excel bulk upload and a Super Admin editor both write to a draft; published versions never change. Today's pilot stores books in settings rows; growing it needs new tables (`library_books`, `library_nodes`, `library_blocks`, `library_questions`, `library_tags`, `library_versions`, `library_media`): a **migration that needs the owner's approval first**. Prototype: `prototypes/library-v2.html`.
