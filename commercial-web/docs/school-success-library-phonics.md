# School Success Library: phoneme master (Experiential phonics)

Owner decisions of 4 December 2026. This is for the **School Success Library only**; Vision literacy (`literacy_*`) is out of scope and is not read or changed.

## The idea
- **One master record per phoneme, inside the Library editor.** Each letter of a Reading Book *is* that phoneme's master record. The book's draft, published versions and restore give the history; no separate files and no database change.
- The owner's Nursery Phonics Book (PDF) is the source of the approved actions and vocabulary until they are entered in the Library; after that the Library is the master.
- Content follows the owner's framework "Experiential Phonics and Integrated Content Development": ELPS (Experience → Language → Pictures → Symbols), **one story per phoneme** that starts from a familiar experience and brings in every picture word (owner, 4 December: one story, not two), a teacher–child script, chant and rhyme with movements, lesson plan with remediation, resources, animation storyboards and assessment.

## What the editor has (PR "phoneme master in the Library editor")
| Part | What it does | Code |
|---|---|---|
| Sound (IPA) | Per letter, between slashes, for example `/æ/`. Column `ipa` | `lib/school-success/library.js` (`MASTER_COLS`) |
| Review status | Draft · Ready for review · Approved. Column `status` | same |
| Lock | An **approved** letter is read only in the editor, and the server refuses a draft save (editor or spreadsheet) that changes or deletes it. Setting the status back to Draft or Ready for review unlocks it, in the same save if wanted | `lockedChange` in `library.js`; form `disabled` in `ui/library-editor.jsx` |
| Teacher script | A block kind: one line each `T:` teacher, `C:` children, `P:` puppet (or a name), `(action)`. Up to 80 lines of 400 characters; `|` is kept inside a line. Always teacher only; drawn with the speaker in bold | `library-layout.js` (`script`), `ui/library-reader.jsx` |
| Super Admin only blocks | A tick on any added block. Saved with the book, **never sent to teachers or consultants**: the Library route removes those blocks and their values from the published book before pictures are signed (`stripAdmin`). Never required; left out of Chapter book plans | `library-layout.js`, `api/school-success/library/route.js`, `library-lessons.js` |
| Experiential phonics pages | One button in *Pages · whole book*: adds an **Experience** page before Learn (Experience picture, Say it right note, Story · teacher script), **Rhyme movements** on Learn, and a Super Admin only **Phoneme master** page (Picture briefs, Animation storyboard, Resource specifications, Review notes). Only adds what is missing; nothing is removed, renamed or moved | `addPhonicsLayout` |
| Quality checks | Advice while editing, never a block on saving: sound written as IPA; has a story; every picture word is in the story (and teacher script); every picture word is in the rhyme; every script line says who speaks; blends and word lists use only letters taught so far | `lib/school-success/library-phonics.js` |

Spreadsheets: `ipa` and `status` are two more columns at the end of a Reading Book sheet; a sheet without them keeps what the book has (like pictures). Scripts use ` // ` between lines in the sheet.

## Letter A (prototype, not entered in the Library yet)
- Approved by the owner on 4 December: the four words apple, ant, axe, arrow (alligator not added); the action **cry like a baby** with Chiti's pinch as its lead-in (no brushing the ant away); the characters **Chiti the ant (चींटी)** and **Nanaji**, told as the teacher's own childhood memory.
- One story, "Chiti and the apple": the objects come in the order they matter (axe → apple → ant → arrow).
- Still a draft for the owner's review as a whole; the review document was shared in the Claude session. B–Z follow only after A is approved, one group at a time.

## Next
- **PR 2:** Teach mode and plans follow the framework's 11 parts and show the IPA (`/æ/`, not `/a/`).
- Open from the owner's PDF: "gel" for G (starts with /dʒ/) and "keg" for K: replace with goat and kite?

## Simple mode and Print book (4 December 2026, awaiting release)
- Reading books open in **Simple mode**: one letter as six steps (Experience · Story · Sound and action · Picture words · Rhyme · Find and Read), each tagged **Print + App** or **App only**, with a live preview of the printed page and the app screen. The old editor stays under **Advanced**.
- **Print book** opens the whole book in the owner's PDF design (cover, then a Learn page and a Find and Read page per letter) ready to print or save as PDF. Print shows /a/ for parents; the IPA stays in teacher notes. Code: `lib/school-success/library-print.js`, `app/school-success/ui/library-simple.jsx`.
- Pictures: realistic and age appropriate (owner, 4 December); uploaded only after the owner approves them.
