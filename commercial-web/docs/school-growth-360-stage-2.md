# School Growth 360°: stage 2 (built on a branch, 8 December 2026)

Status: **code on branch `claude/growth-360-stage-2`, not merged.** Uses the same proposed `growth_*` tables as stage 1
(`migrations/proposed/school-growth-360.sql`); **no new SQL**. The tables were **applied to the live database on 8 December 2026** (Supabase migration `school_growth_360`, owner's approval). Stage 1: `school-growth-360-stage-1.md`.

## What is built
Two new tabs in Growth 360° (staff portal, principal app More → School Growth 360°, counsellor app):

| Tab | Who | What |
|---|---|---|
| **Families → Renewals** | Principal, coordinator, owner, School Success team. **Not the admissions counsellor** | Current students for the season: **Add from student list** (the school's School Success student list, active students only, class + section) or type/paste "Name, Class, Parent". Mark each **Confirmed / Undecided / Leaving / Not asked yet**; leaving needs a reason; flags (fee overdue, complaint, sibling elsewhere, moving, transport, academic concern); renewal meeting date; note. Counts against the season's renewal target. Renewal meeting invite and reminder messages (English / Hindi) to copy |
| **Families → Referring families** | Everyone above and the counsellor | Add a happy family; each gets a **personal form link**. Copy the referral message with the link filled in (child taken from the brackets: "Neha Singh (Kabir, Grade 1 A)"). Enquiries through the link are tied to the family. **Thanked** only after a friend enquires; **Thank-you given** only after a friend's child is admitted (playbook rule; the server refuses earlier) |
| **Report** | Everyone above (the counsellor's report has no renewals) | Month picker (last 12 months). Enquiries (month and season), school visits, admitted, lost and why, first call within the target hours, where enquiries came from, campaigns running that month with spend and cost per enquiry, seats filled per class, renewals, referrals, Google review count. **Share on WhatsApp** (PDF + message through the phone's share menu), **Download PDF**, **Copy text**. Record the Google review count and rating weekly (read from the school's profile; no connection to Google) |

Super Admin also sees how many enquiries are past their delete date. **Nothing is deleted**: removing them waits for the
owner's retention decision (3) and is a separate, manual step.

## Rules
- Counts only in the report, text and PDF: no parent, child, student or teacher names. A number that cannot be worked out
  shows "–", never a guess. "Per enquiry" in the summary line is spend ÷ all of the month's enquiries; per campaign it is
  spend ÷ that campaign's enquiries.
- Renewal changes use the row version (two people editing cannot overwrite each other).
- Audit rows hold ids only.

## Code
- Rules: `lib/school-success/growth.js` (stage 2 section: `renewalChange`, `rosterRows`, `renewalSummary`,
  `referralResults`, `referralMarkError`), report: `lib/school-success/growth-report.js`, PDF:
  `lib/school-success/growth-report-pdf.js`.
- Store: `lib/school-success/growth-store.js` (renewals, referrals, review snapshots, stage events, expired count; an
  enquiry through a referral channel gets `referral_id`).
- Route: `app/api/school-success/growth/route.js` (actions `renewals`, `renewal-add`, `renewal-roster`, `renewal-update`,
  `referrals`, `referral-add`, `referral-mark`, `review-save`, `report`).
- Screens: `app/school-success/ui/growth-families.jsx`.

## Tested (8 December 2026)
- Full suite: 628 tests, 624 pass, 4 skipped (the two local-database tests skip without one), 0 fail. Build passes.
- Store on a throwaway local PostgreSQL 16 with the proposal SQL (`tests/success-growth-stage2-pg.test.mjs`; run with
  `--test-concurrency=1` alongside the stage 1 file): pass.
- Browser check, real routes and store on that database: Super Admin adds students from the list and by paste, marks
  leaving and confirmed, adds a referring family; a friend fills the referral link on a phone; the principal on a phone
  gives both thank-yous, records the review count, opens the report and downloads the PDF; the counsellor sees referring
  families only and a report without renewals. 18 steps, no errors, no sideways scrolling. PDF page checked by eye.

## Known gaps
- Class teachers do not mark renewals themselves yet (the playbook suggests it): that would be a new teacher permission.
- The counsellor does not see renewals; widen only if the owner decides.
- The delete-date clean-up is not built (waits for decision 3).
- The report reads up to 5,000 enquiries per season.
