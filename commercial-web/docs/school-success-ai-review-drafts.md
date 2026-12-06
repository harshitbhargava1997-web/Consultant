# Review drafts from a chat reply (copy and paste)

Released 6 December 2026: PR 100 (feature) and PR 101 (wording fix).

## What it is
The School Success team can draft a weekly review or a single-period review with the team's own Claude, ChatGPT or Gemini subscription. The portal never calls an AI service, and there is no API key and no cost.

1. In the weekly review form or the period review form, press **Draft from a chat reply**, then **Copy for AI**.
2. Paste the copied text into a new chat. The text contains the instructions and that week's or period's plans and written reflections.
3. Paste the chat's reply back into the portal and press **Fill the form**.
4. The portal fills in Planning, Execution, the notes, the focus for next week and up to 3 highlighted lines. The reviewer checks and edits everything, then saves.

## Rules (owner decisions)
- **Who sees it:** Super Admin and consultants only (`isTeam`: admin role and not a school leader). Principals, coordinators, owners and teachers never see the panel or any AI wording.
- **Names are hidden before copying**, in the browser: the teacher becomes T1, the school S1, other teachers "a colleague", children "a student", emails "[email]" and phone numbers "[number]". The children's names come from the school's student list. If the school has no list, the panel warns the reviewer to check the text.
- **Photos, videos and recordings are never included.** Lessons with only a recording count as having no written reflection.
- **Execution comes from written reflections only.** A drafted Execution rating appears in a dashed box with a note to check the photos, videos and student work. The review can't be saved until the reviewer presses **Confirm Execution rating** or changes the rating. If there are no written reflections, the reply says "Not enough evidence" and Execution is left blank.
- **Length limits:** review notes and the weekly focus are limited to 1,500 characters (this was 500 before).
- **Highlights:** a line is highlighted only if it is found word for word in the teacher's own plan or reflection. Lines that aren't found are listed and not highlighted. Suggested highlights have a dashed outline; tapping one removes it.
- **Internal record:** each review saved this way stores `assist: {fromReply: true, edited}`, kept only for team saves. Only Super Admin sees the tag "Filled from a pasted reply · edited before saving / saved unchanged". `mapLive` and `weekGroups` keep it away from schools.
- Substitute periods are left out of the copy.

## PR 101 wording fix (after the first live test)
- The reply speaks to the teacher as "you", names a lesson by its day and topic, and never explains the rules.
- The topic must match the learning outcome and activities, and the student activity must say what students do. A mismatch is named, and Planning cannot then be A.
- The lines to highlight must be the teacher's own words, never portal labels such as "Not submitted".
- Lesson codes in brackets, such as "(L1, L3)", are removed from the notes. A bare code becomes "the Monday lesson (P2)".

## Code
- `lib/school-success/ai-draft.js`: instructions, name hiding, copy text, reply parser, highlight matching. Pure functions with no network or database access.
- `app/school-success/ui/ai-draft-panel.jsx`: the panel.
- `app/school-success/ui/review-screens.jsx`: form filling, the confirm step, the Super Admin tag.
- `lib/school-success/lesson-reviews.js` (`assistNote`, the 1,500 limits), `lesson-review-store.js`, `live.js` (`teamAssist`), `api/school-success/weekly-reviews/route.js` (`assist` only for Super Admin).
- Tests: `tests/success-ai-draft.test.mjs` and the lesson-review and weekly-review route tests.

## Not included
- The panel is not in the older lesson-list review pop-up (`LessonReviewDialog`) or in edit mode. It could be added there if the owner asks.
- Local AI on the owner's laptop works with the same copy and paste, but replies are weaker on an i5 with 8 GB of RAM, so the subscriptions are recommended.
