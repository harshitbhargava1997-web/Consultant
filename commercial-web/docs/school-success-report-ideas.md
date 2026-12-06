# Weekly and monthly reports for principals and owners

Status (6 December 2026): the **weekly report was built and released** (PR 103; what was built: `school-success-weekly-principal-report.md`). The **monthly 360° report stays an idea, not being built**; pick it up only when the owner asks. The weekly section below is the original proposal, kept for the record.

## Mock-ups

- Weekly principal report: https://claude.ai/artifact/DzLizXvmK7XzwV35c2CRYp
- Monthly 360° report redesign: https://claude.ai/artifact/MqQZ6bwHTpHzbYR1ybZgZL

Both use a made-up school and made-up numbers.

## Two reports, two jobs

| | Weekly report | Monthly 360° report |
|---|---|---|
| Question | What happened this week, and who needs help now? | Is teaching getting better, and what do we do next month? |
| Length | About 3,000 characters: WhatsApp text, the portal, one PDF page | About 10–15 pages: a summary page, a card per teacher, then the appendix |
| When | Every Saturday or Monday | First week of each month |
| Content | The week's numbers, what went well, needs attention, teachers to support, one focus | Four weeks of ratings, each teacher's change since last month, actions with a person and a date, and whether last month's actions were done |
| Source | That week's saved weekly reviews | The month's weekly reviews and weekly reports, plus app time, evidence and classroom visits |
| Sharing | WhatsApp text, the portal, a one-page PDF | Discussed in a 20–30 minute meeting with the principal; the PDF is left with them |
| Team time | About 10 minutes per school | About 30–45 minutes per school |

Owners would later get a one-page report each term, built from three monthly summaries.

Suggested order: weekly first, because the monthly trends come from the weekly reviews and reports.

## Weekly report: proposed decisions

- **Formats:** portal, WhatsApp text and a one-page PDF. Publishing puts it in the portal; WhatsApp and PDF are buttons after that. The portal never sends messages itself.
- **Teachers to support:** named in the portal and PDF; names only, with no reasons, in WhatsApp.
- **Who publishes:** consultants for their own schools, Super Admin for all.
- **Drafting:** the same Copy for AI and paste-back method as the reviews. The words are drafted only from saved weekly reviews; the numbers always come from the portal. About 3,000 characters.
- **No AI label** anywhere the school sees. The report reads "Prepared by <name>, School Success".
- **WhatsApp emoji:** three small ones on the number lines, easy to remove.
- **Storage idea:** `success_config` through `configStore`, as plan changes use, plus an audit row. Earlier versions are kept.

## Monthly 360° report: proposed layout

What the current Teacher 360° PDF looks like, from a rendered sample:
- Every page is a table.
- App minutes come first and take the most space.
- Review quality comes last.
- Modules the school doesn't use show rows of "0 min · No recorded usage".
- There is no comparison by default, and no finding or next step.

The proposal reorders the same data into three layers.

1. **Summary page:**
   - one sentence with the finding;
   - five numbers, each with its change since last month: lessons planned, planned ahead, written reflections, classroom evidence, lessons reviewed;
   - Planning and Execution ratings week by week;
   - one row per teacher, with ratings, reflections, evidence and a trend;
   - what went well and what needs attention;
   - actions, each with a person and a date;
   - a line saying how many of last month's actions were done.
2. **Teacher card, one page each:**
   - weekly ratings;
   - the key numbers in one line;
   - one strength quoted from the teacher's reviews and one focus;
   - the consultant's visit;
   - a comparison with last month;
   - later, children's learning from the Library letter checks.
3. **Appendix:** today's tables and file links, unchanged. Modules the school doesn't use are left out.

Principles:
- Never show a number alone: put it next to last month, the target or the school average.
- Keep effort (app time, submissions), quality (ratings) and learning (children's results) apart.
- Write for the reader: the principal acts on teachers; the owner wants the term's direction; a teacher sees only their own card.
- In the meeting, start with what went well, then the concerns, then agree the actions.

Proposed decisions:
- App time moves to the appendix, with one line on each teacher card.
- Each teacher sees their own card in the Feedback tab.
- Build the summary page and teacher cards inside the existing PDF first. Nothing the portal saves changes.

## Open question found on the way: content (book) usage

Content usage in Teacher 360° comes only from the imported app-usage file.

`normalizeUsage` (`lib/school-success/domain.js`) recognises content rows only when the activity type is one of: content, book, content/book, book usage, content usage. Any other name, such as "Content Viewed", is skipped. The skipped rows are counted in `otherActivities` (`live-mapping.js`), but that count is not shown anywhere.

The owner reported that preparation time shows but content usage does not. The live data was not checked: the database tool was not reachable. Next step: get the activity type names used in the usage file, then decide whether to:
- recognise those names;
- show a "rows skipped: names not recognised" line after each import.
