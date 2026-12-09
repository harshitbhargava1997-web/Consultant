# School Growth 360° — Promote kit

Status: built on branch `claude/growth-promote-kit` (9 December 2026). The storage it needs is a **proposal, not applied**
(`migrations/proposed/school-growth-360-promote.sql`). Until the owner approves it, the tab still works: the facts card
is kept only while the screen is open, and replies cannot be kept as drafts.

## Owner decisions (9 December 2026)
- Who sees it: the School Success team, principals, owners and the admissions counsellor (everyone who already uses
  Growth 360° for the school). Teachers do not.
- Save each school's facts card and the drafts: yes (needs the migration above).
- Neutral wording: "Copy for your AI chat". No AI or provider name is shown to schools, and the portal never calls an AI.

## What it does
1. **School facts card** — what the school already publishes: name, board, classes, address, admissions phone,
   office hours, what makes it different, facilities, results or awards it can prove (with their source), what to say
   about fees, principal's message, colours, tone and usual language. Leaders and the School Success team edit it;
   the counsellor uses it. Saves are compare-and-set (two people editing never overwrite each other).
2. **Make something** — 17 kinds of material in four groups:
   - Print: brochure (tri-fold), pamphlet / flyer (A5), poster (A3), hoarding / banner, "Admissions open", open day invitation.
   - Online: social media posts, WhatsApp messages, Google search ad, Facebook / Instagram ad, Google review request.
   - Video: 30-second script, 60-second script, storyboard / shot list, voice-over (English and Hindi).
   - AI pictures and video: picture prompts, video clip prompts.
   Optional: a campaign (adds its playbook, dates and area), the language (English, Hindi or both), one extra note.
3. **Copy for your AI chat** builds the instructions in the browser (`lib/school-success/growth-promote.js`).
4. **Paste the reply** and **Keep as a draft**. Drafts list for the whole school team; open one to edit, copy or archive.
   Any `[placeholder]` still in the text is shown as "Still to fill in".

## Rules inside every prompt
- Use only the facts card. Anything missing becomes a `[placeholder]`; nothing is made up.
- Never invent numbers, results, ranks, awards, toppers, percentages, fees, discounts, scholarships, qualifications,
  quotes or testimonials. A result is used only if it is on the card, in the same words.
- No "best", "No. 1", "top" or comparisons with other schools; no promised outcomes; no false urgency.
- Fees: only what the card says, otherwise `[fees: shared at the admissions desk]`.
- Never name or describe a real student. Pictures are marked `[PHOTO: …]` / `[ILLUSTRATION: …]`; children's photos only
  with written parent consent. AI picture and video prompts never show a real child, person, school or logo.
- Review requests never offer anything in return or suggest a rating. WhatsApp broadcasts carry "Reply STOP".
- Ads never target by religion, caste or income.

## Privacy
Prompts carry only the facts card, the chosen campaign (name, playbook, dates, area) and the season's class list.
Never a family's or student's name, phone number or photo (checked by a test and in the browser run). The extra-note
box says not to type any child's or family's name.

## Storage (proposal)
- `growth_school_facts` (one row per school: `facts` jsonb, `version`).
- `growth_promo_drafts` (kind, language, title, body up to 20,000 characters, optional campaign, version, archived_at).
  Archived drafts stay in the table; nothing is deleted from the portal.
- RLS on, nothing granted to anon or authenticated; service role through the Growth route only, after the actor,
  school assignment and add-on checks. Rollback: `school-growth-360-promote-rollback.sql` (run it before the main
  Growth rollback).

## Route actions (`/api/school-success/growth`)
`promote` (card, version, drafts, `storage`, `canEdit`), `facts-save` (not counsellors), `draft-save`, `draft-archive`.
Audit rows (ids only): "Growth 360° facts card saved", "Growth 360° promote draft archived".

## Tests and checks
- `tests/success-growth-promote.test.mjs` — kinds, prompt contents, placeholders, no family data, request limits.
- `tests/success-growth-route.test.cjs` — who may do what (counsellor cannot edit the card; teachers and other schools
  refused; works before the tables exist).
- `tests/success-growth-promote-pg.test.mjs` — store on a throwaway local PostgreSQL (compare-and-set, per-school,
  archive keeps the row, no grants to anon/authenticated).
- Browser run (Playwright, desktop and phone, real route on a local database): fill and save the card, copy a poster
  prompt (checked contents and that no family data is in it), keep a draft; no overflow, no console errors.

## Next
Phase 3: printable templates (flyer / pamphlet PDF with the school's details and the campaign QR). Needs the owner's
approval for the `qrcode` package.
