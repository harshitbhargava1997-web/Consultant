# School Growth 360°: stage 1 (built on a branch, 8 December 2026)

Status: **released 8 December 2026 (PR 112).** Stage 2: `school-growth-360-stage-2.md`. The `growth_*` tables it needs
(`migrations/proposed/school-growth-360.sql`) were **applied to the live database on 8 December 2026** (Supabase migration `school_growth_360`, owner's approval). The add-on is still off for every school until Super Admin
switches it on.

## Owner's decisions (8 December 2026)
- Tables: approved, **staging first** (the owner runs them with a backup; nothing is run automatically).
- Teacher Growth button: approved (decision 0).
- Admissions counsellor: approved as a **new role** (decision 2).
- Package: a **paid add-on, switched on per school** by Super Admin (decision 4). Off by default.
- Still open: retention (12 months proposed, decision 3) and bot protection (decision 5; basic checks only for now).

## What is built
| Who | Where | What |
|---|---|---|
| Super Admin | Staff portal → **Growth 360°** → Setup | Add-on switch per school (off by default; screens say "not switched on" until on) |
| Super Admin, consultants (their schools), principal, coordinator, owner | Staff portal **Growth 360°**; principal app **More → School Growth 360°** | Tabs **Today** (calls due, late follow-ups, funnel), **Enquiries** (add, filter, stage, call, WhatsApp, messages, opt-out, history, duplicates), **Campaigns** (start from the eleven playbooks, checklist, team, daily counts, form links, messages, rules, archive), **Setup** (season, seats per class, school-wide form links) |
| Admissions counsellor | Signs in with email and password like a school leader; Super Admin adds them in School leaders with the title "Admissions counsellor" | Sees **only** Growth 360° for their school(s); every other School Success API refuses them |
| Teacher | Home line **Growth: <campaign>** while a campaign they are on is running and the add-on is on | Counts homes visited and families met; records a family only after ticking "The family said yes" (consent text shown first); sees only the families they recorded |
| Parent | Public form `/school-success/enquire/<link>` (English / Hindi) | Name, mobile, child's first name, class, consent. Same thank-you for new, duplicate and opted-out numbers |

## Rules in code
- Pure rules: `lib/school-success/growth.js` (stages, consent text and version, request shapes, duplicates by mobile,
  funnel, today's calls, what a teacher may see).
- Storage: `lib/school-success/growth-store.js` over the `growth_*` tables (enquiry updates use the row version, so two
  people editing at once cannot overwrite each other; every change adds a history event).
- Server: `app/api/school-success/growth/route.js` (signed-in users) and `.../growth/form/route.js` (public form).
- Counsellor fence: `identify()` in `lib/school-success/server.js` returns a `growth` actor for a counsellor grant;
  `actor()` refuses any path outside `/api/school-success/growth`.
- Add-on switch: setting `growthAddon:<school>` (`{enabled, at, by}`), changed only by Super Admin, audited.
- Audit rows hold ids only; no parent, child or teacher names. Nothing is sent to WhatsApp from the server (the phone's
  own share opens) and no provider or AI sees the data.
- Public form: hidden honeypot field, at least 4 seconds to fill, 5 sends per 10 minutes per address and link (per
  server instance), opted-out numbers never re-added.

## Tested
- Unit and route tests: `tests/success-growth-rules.test.mjs`, `tests/success-growth-route.test.cjs`, counsellor test
  in `tests/success-school-leaders-admin.test.cjs`.
- Store against a real PostgreSQL 16 (throwaway local database with the proposal SQL applied, not Supabase):
  `tests/success-growth-store-pg.test.mjs` (runs only when `GROWTH_PG_URL` is set).
- Browser check (local build, real routes and store on the throwaway database): Super Admin switch, setup, campaign,
  teacher counts and family, parent form in Hindi, principal on a phone, counsellor sign-in and opt-out; 86 steps, no
  errors, no sideways scrolling.
- Full suite on 8 December: 624 tests, 621 pass, 3 skipped, 0 fail. `npm run build` passes.

## Known gaps
- **QR picture** not drawn yet: adding the `qrcode` package needs the owner's approval. Links show with Copy and Open.
- Tables applied to live on 8 December 2026 without a staging run (owner's decision; Free plan, so no downloadable backup; the change only added new tables).
- **Bot protection** is basic (decision 5 still open). The rate limit is per server instance.
- An enquiry change and its history event are two writes, not one transaction (the version check prevents overwrites;
  a failure between them can leave a change without its event).
- Stage 2 (renewals, referral links, review counts, monthly report): `school-growth-360-stage-2.md`. The purge is still not built.
