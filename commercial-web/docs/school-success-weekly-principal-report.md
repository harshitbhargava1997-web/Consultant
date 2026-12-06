# Weekly principal report (owner decision, 6 December 2026)

One short report per school per week, written by the School Success team and read by the school's principal, coordinator and owner. It is shown in two places that look the same:
- **Principal's app:** a new **Report** tab (This week · Day · Weekly · **Report** · Feedback).
- **WhatsApp:** a short message with the **full report attached as a PDF**. The PDF is drawn like the portal: number tiles, bars and the teacher table.

The weekly report is the regular update. The Teacher 360° combined PDF stays the detailed evidence pack, sent monthly or on request.

## Who
- **Prepares and publishes:** the School Success team (Super Admin and consultants, for their assigned schools). Principals, coordinators and owners cannot build or publish.
- **Reads:** the team, and the school's own leaders (principal, coordinator, owner). Teachers cannot see it. Other schools are refused.

## What is in it
**Numbers (worked out on the server, never sent by the browser):**
- lessons planned (substitute periods left out), planned ahead / same day / after the lesson;
- lessons with a reflection, lessons with classroom evidence;
- subjects reviewed in a weekly review, out of all subjects taught;
- Planning and Execution ratings from the week's weekly reviews (each class and subject's latest review);
- one row per teacher on the school's list: lessons, % planned ahead, % with a reflection, % with evidence, and their usual Planning and Execution rating (a tie goes to the lower rating). Teachers with no plans show "No lesson plans this week".

**Words (written by the team):**
- What went well (up to 3 points) and Needs attention (up to 3), at least one point in all;
- Teachers to support this week (up to 5, each with a note);
- Focus for next week (required).
- Each point up to 300 characters, the focus up to 500, 3,000 in all.

## How the team makes it
Lesson reviews → **Principal report** tab (team only):
1. Choose the school and the week. The numbers and a live preview appear. A warning shows if no weekly reviews were saved that week.
2. Write the points by hand, or use **Copy for AI**: the copied text hides every teacher name (T1, T2 …), the school (S1), children's names, emails and phone numbers. Paste the reply and press **Fill the form**; the codes are turned back into names. Always read and edit before publishing.
3. **Publish.** Publishing again replaces what the principal sees (it asks first); the earlier versions are kept.
4. **Share on WhatsApp** opens the phone's share menu with the PDF and the message together. Where a device cannot share a file with a message (most computers), the PDF is downloaded and the message is copied, to paste into WhatsApp and attach. **Download PDF** and **Copy text** are also there. The portal never sends a message itself.

The principal's Report tab has the same three buttons, so a principal can forward it too.

PDF file name: `Weekly report - <school> - 30 Nov to 6 Dec 2026.pdf` (plain characters only, so every browser keeps the name).

## Privacy
- No AI or provider name is shown to schools. "Copy for AI" is only in the team's editor.
- Nothing is sent to an AI by the portal; the team copies masked text themselves. No photos or videos are included.
- The stored report keeps the publisher's name only (no email). Super Admin also sees whether the words came from a pasted reply and whether they were edited; nobody else does.
- The PDF footer reads "Confidential: for the school's leadership".

## Storage
No database change.
- Each report is a School Success setting: `principalReport:["<school>","<week start>"]`, saved with compare-and-set (a clash says someone else published just now). It holds the numbers at publish time, the words, version, the last 10 earlier versions, publisher and time.
- A list of weeks per school: `principalReports:["<school>"]` (newest first, up to 200).
- Each publish adds an audit row: "Principal report published" or "Principal report republished".

## Code
| Part | File |
|---|---|
| Numbers, masking, AI text and reply parsing, WhatsApp text, file name, stored record | `lib/school-success/principal-report.js` |
| Read and publish (compare-and-set, audit, week list) | `lib/school-success/principal-report-store.js` |
| API (`build`, `publish`, `read`) | `app/api/school-success/principal-report/route.js` |
| Tiles, bars and colours shared by the screen and the PDF | `lib/school-success/principal-report-view-model.js` |
| PDF | `lib/school-success/principal-report-pdf.js` |
| Report view and Share / Download / Copy | `app/school-success/ui/principal-report-view.jsx`, `principal-report.css` |
| Team editor | `app/school-success/ui/principal-report-editor.jsx` (tab in `review-screens.jsx`) |
| Principal's Report tab | `app/school-success/ui/leader-report.jsx` (in `leader-app.jsx`) |
| Tests | `tests/success-principal-report.test.mjs`, `tests/success-principal-report-route.test.cjs` |

## Not built
- Automatic weekly sending, or sending from the portal through a WhatsApp business account.
- The monthly report (parked: `school-success-report-ideas.md` once PR 102 is merged).
- Content usage in the 360° PDF (open question: which activity names the usage file uses).
