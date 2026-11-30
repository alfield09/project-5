# Transcript: content packs, subclasses, and subclasses in packs

Saved 2026-11-30. This continues `2026-11-16_1725-levels-step-1.md`. Messages are labeled `Developer` and `Agent`. Tool calls (file reads, edits, shell commands, web fetches) are summarized in brackets, not reproduced. Text the system added to messages automatically is left out. The session was continued once after the context filled; the Agent's summary of the earlier part is not reproduced, but the messages themselves are.

The Developer's answers to the Agent's questions (which kinds of entry a content pack can hold, what happens to a character when a pack is removed, whether character files carry packs, which subclass effects to calculate, and whether the subclass is required) came through the question tool and are not shown in the messages below; the Agent's replies state them. The log ends with the Developer's "save transcript" request; this file was written in response to it.

---

**Developer:** where should we pick back up?

**Agent:** First I'm checking something. The mutation run was stopped mid-way, and if it was killed while a rule was broken, that file could still be broken. I'm verifying the source is intact before anything else.

[Bash: Check git state and that mutated lines are intact]

[PowerShell: Run tests, lint and build on the current files]

Good news first: the mutation run actually finished, and the source is intact. It shows 1 missed, and I'll read which one. One file also shows as modified in git, so I'm checking what changed in it.

[Bash: Read the missed mutation and the modified file diff]

[Write `scratchpad/mutate-one.mjs`]

[Bash: Re-run the one uncaught mutation by itself]

[Bash: Re-run the mutation with valid code]

That was a real catch: 6 tests fail when that rule is broken. So all 31 mutation checks for the level rules were caught. I'm recording that in `plan.md`.

[Bash: Record the level results and the committed-mutation problem in the plan]

[Bash: Check which files differ from the last commit]

The last commit contains a bug, and the fix is already in your working copy. It needs a commit first.

**1. Commit the fix.** `characterStorage.ts` has the right line now. The committed version has `if (false) return 'abilityImprovements'`, which is one of my deliberate test breakages. It was in the file when you ran your commit. The effect is that a saved or loaded file with a nonsense level key, like "99", would be accepted. All 31 mutation checks passed afterward, and `plan.md` records this. Please commit both files.

**Where the project stands (Nov 30, the first day of Phase 5)**
- **Done and committed:** all 12 classes, spells, saving, export and import, the printed sheet and PDF, the character name, and levels 1 to 20 (492 tests passing).
- **Not started:** the homebrew creator and content packs, multiple saved characters, and subclasses. The homebrew creator is core scope and was planned for last week.
- **Still needed:** deploy, peer-review fixes, final verification, and the breakdown and debrief. There's one week left, to Dec 7.
- **Waiting on you:** checking the four leveled test characters in `test-characters.md`, and a browser check of the level picker and Print.

**Where I'd pick back up.** We can't do everything left in a week, and the plan says Phase 5 adds no new features. The core promise of the pitch that's still missing is homebrew, so I'd cut down to the smallest version that's real. Pick one:

1. **Content-pack import and export only (recommended).** A player can load or save a JSON file of custom species, backgrounds, spells or class options. It uses the loader and validator that already check the SRD data, so bad packs are refused with a message naming the problem. There's no in-page form. This is about 2 days of work. After it, we'd deploy and spend the remaining days on the debrief.
2. **Subclasses first.** The 12 SRD subclasses, which make levels 3 and above complete. About 2 to 3 days. Homebrew would then go in the pitch as "future work".
3. **Deploy and review first.** Put the current build online now, fix what a reviewer finds, and treat homebrew and subclasses as stretch goals.

Which should it be? Whichever you choose, I'd write a short spec and plan for it first and wait for your go-ahead, as before.

**Developer:** Lets start on option 1 and then add the basic subclasses

**Agent:** Before I write the spec, I need to see how the catalog is loaded. Packs mean the catalog can change while the page runs, and right now it's a fixed value.

[Bash: Read the catalog loader, its users, and the validator entry points]

[AskUserQuestion (asked the Developer 3 question(s))]

[Bash: Read entry types, validators, loaders and the credits component]

[Bash: List every use of the fixed catalog in the screens]

I'm reading the current App to place the pack state and the merged catalog.

[Read `src/App.tsx`]

First the core: the pack loader, which checks and copies everything field by field because pack files are untrusted.

[Write `catalog/pack.ts`]

[Bash: Fix the escaped backticks in a comment]

[Write `catalog/catalogContext.ts`]

[Write `storage/packStorage.ts`]

[Grep `Read a content pack from the text`]

[Edit `catalog/pack.ts`]

Now the example pack that players can download as a starting point. It's invented content, so there are no rights problems, and a test will make sure it always loads.

[Write `catalog/examplePack.ts`]

[Bash: Type-check the new catalog code]

[Edit `catalog/pack.ts`]

[Bash: Type-check again]

Now the tests for the pack loader and its storage, including hostile inputs and the rule that a pack can't override SRD content.

[Write `catalog/pack.test.ts`]

[Write `storage/packStorage.test.ts`]

[PowerShell: Run the new pack tests]

The rule is right and my test was too strict about the wording. A 41-character id is refused by the length rule, which has its own message. I'm splitting that case out.

[Bash: Split out the long pack id test]

[PowerShell: Re-run the pack tests]

Core passes (52 tests). Now the screens: the merged catalog through React context, the Content packs panel, and pack names in the species and background lists.

[Write `ui/PackPanel.tsx`]

[Write `scratchpad/patch-packs-ui.mjs`]

[Bash: Apply the UI wiring and type-check]

Type-check is clean. Two tidy-ups. The helper I exported from the panel file would trip the lint rule, and my Provider wrapper left the page markup badly indented. I'm fixing both.

[Write `scratchpad/patch-packs-ui2.mjs`]

[Bash: Apply the tidy-ups and type-check]

[PowerShell: Run all tests, lint and build]

[Write `src/App.packs.test.tsx`]

[PowerShell: Run the pack page tests]

[Edit `src/App.packs.test.tsx`]

[PowerShell: Run all tests, lint and build]

[PowerShell: Make a separate copy of the project for mutation checks]

[Write `scratchpad/mutate-packs.mjs`]

[Bash: Run the pack mutation checks in the copy]

The mutation checks are running in the copy, so I can keep working on the real project. First the guide for pack creators, so the format is documented.

[Write `project-5-template/content-packs.md`]

[Write `scratchpad/patch-docs6.mjs`]

[Bash: Add spec, README and plan docs for content packs]

While that runs, I'll look at the real page. I'm starting the dev server and taking a screenshot with a pack loaded and a character built from it.

[PowerShell: Start the Vite dev server]

[Write `scratchpad/shot-packs.mjs`]

[Bash: Try writing the example pack file (TypeScript import may fail)]

[Bash: Check why the dev server failed and whether one is already running]

A dev server is already running on that port, so I'll use it. The page's own modules give me the example pack, so no extra file is needed.

[Bash: Screenshot the page with a pack loaded]

[Read `scratchpad/packs-page.png`]

**Agent:** [Bash: Take viewport screenshots of the page and the pack panel]

[Read `scratchpad/packs-page.png`]

[Read `scratchpad/packs-top.png`]

[Bash: Read the mutation run progress]

Content packs are built and working. The mutation checks are still running, in a separate copy this time, so your working files can't be affected and you can commit whenever you like.

**What you'll see.** There's a new "Content packs" box under "Save to a file".
- **Download an example pack:** gives you a working starting file.
- **Load a content pack:** adds the pack's species, backgrounds and spells to the builder, marked with the pack's name.
- **The pack list:** shows each loaded pack with its license, a Download button and a Remove button.
- **Credits:** the pack's credit appears next to the SRD credit, and on the printed sheet.
- **Pack spells:** they appear in the spell picker for the classes they name, and get a save DC like SRD spells.
- **Bad files:** a bad file says why and changes nothing. A pack with some bad entries loads the good ones and lists what was skipped.
- **Removing a pack:** clears whatever used it, with a notice, as you chose.
- **Guide for creators:** `content-packs.md` documents the format. I also added it to the README and `spec.md` (item 12).

**Evidence**
- **Tests:** 565 of 565 pass, and the build and lint are clean. They include loading hostile files (wrong format, too large, extra fields, `__proto__`, markup in text) and a pack entry trying to take an SRD id.
- **Hand check:** a Glimmerfolk Lamplighter Sorcerer, built from the pack, has AC 12, 8 hit points, spell DC 13 and Persuasion +5. All of those match what I worked out by hand.
- **Browser:** I loaded the page in a real browser with the pack and that character, and it showed the same numbers. The credits line was there.

**Mutation checks.** Six of 29 broken rules have run so far, and all were caught. I'll report the final result and add it to `plan.md` when it finishes.

**Not checked:** I haven't clicked the file picker in a real browser, only simulated uploads in tests, so please try loading the example pack yourself.

Subclasses are next. I'll write a short plan for them first, as before.

**Developer:** can you export a git repo snapshot from the Nov 16th

**Agent:** [Bash: List commits with dates to find the Nov 16 ones]

[Bash: Export the Nov 16 commit as a zip and check its contents]

I exported the snapshot as `C:\Users\alexa\.arduinoIDE\Downloads\sheetforge-snapshot-2026-11-16-66074b7.zip`. It's the state of commit `66074b7` ("another commit", Nov 16 at 17:26), the last commit that day. The zip holds 112 files, about 5 MB, inside a `sheetforge-2026-11-16/` folder. It has the tracked files only, with no `node_modules`, and it sits outside the repo folder.

That snapshot has the bug I mentioned earlier. In `characterStorage.ts` line 100 it reads `if (false) return 'abilityImprovements'`, which is a leftover from my mutation run. The effect is that a saved or loaded file with a nonsense level key like "99" would be accepted. The fix is in your working copy and isn't committed yet. If you're handing this snapshot to someone, treat it as the Nov 16 state including that bug, or let me re-export after you commit the fix.

If you'd rather have the earlier commit that day, `206761d` (15:46, "pdf export"), I can export that one too. Or I can export the full git history as a bundle that restores all commits.

**Developer:** nevermind I figured it out back to where we were before what do you need me to do?

**Agent:** [Bash: Check the mutation run result and the git state]

Mostly commits and a few checks, plus one decision. The mutation run is nearly done. 27 of 30 broken rules have been caught, with none missed so far, and I'll add the final result to `plan.md` when it ends.

**What I need from you**
1. **Commit the packs work.** It's all uncommitted: content packs, the docs, and the `characterStorage.ts` fix for the bug in the Nov 16 snapshot. It's safe to commit now, because the mutation checks run in a separate copy.
2. **Try the packs in your browser.** The dev server is running at http://localhost:5173.
   - Click "Download an example pack", then load that file with "Load a content pack".
   - Build a character with the pack's species and background.
   - Remove the pack and check the notice.
   
   I could only simulate the file picker in tests, so this is the one thing I haven't seen for real.
3. **Check the four leveled test characters** in `test-characters.md`: the Fighter at levels 5 and 20, the Sorcerer at 5 and the Warlock at 5. This check is still outstanding, and it keeps the tests independent.

**One decision, for the deploy.** Where should the site be hosted? It's a static build, so any static host works. GitHub Pages is the simplest if the repo is on GitHub, and Netlify and Vercel also work. I can prepare the build and instructions, but publishing needs your account, so that part is yours.

**What I'll do next, once you say go.** I'll write a short plan for the 12 SRD subclasses at level 3, as I did for packs, and wait for your approval before building. Dec 7 is a week away, so I'd keep it to the numbers and text the SRD gives each subclass.

[Bash: Read the final mutation results]

Add the result to plan.md.

[Bash: Record the content pack results in plan.md]

The mutation run finished. All 30 broken rules were caught, with none missed, and the result is recorded in `plan.md`.

The run happened in a separate copy of the project, so your working files were never touched. The full suite also still passes in the working copy (565 of 565).

My list of what I need from you stands as I gave it:
1. **Commit.** That's the packs work and the `characterStorage.ts` fix. The `plan.md` entry I just added is also uncommitted, so include it.
2. **Try the file picker yourself.** Download the example pack, load it, build a character from it, and remove it.
3. **Check the four leveled test characters** in `test-characters.md`.
4. **Tell me where to host the site.** GitHub Pages is simplest if the repo is on GitHub.

Say "go" and I'll write the short plan for the subclasses.

**Developer:** is it possible to make it to where you can input pdfs to add the custom things

**Agent:** Yes, but only partly reliably. The hard part is reading the PDF, not loading it into the builder.

**What works.** A PDF can be read in the browser with the pdf.js library, so the file never leaves the player's device. The text then has to be turned into entries and saved as a content pack, so the validators, the license fields and the cleanup rules would all apply as they do now.

**What's hard.** A PDF has no structure, only text placed on a page.
- **Spells in the SRD layout work well.** The SRD's spells follow a strict pattern ("Level 3 Evocation (Wizard)", then "Casting Time: … Range: …", then the description). I already wrote a script that reads all 339 of them. Many homebrew spell PDFs copy that layout.
- **Species, backgrounds and anything else don't.** Every author lays them out differently, in columns, boxes or tables, so guesses would often be wrong.
- **Scanned PDFs can't be read.** Those are images and would need OCR, which I'd leave out.

**How I'd build it.** A review screen is essential: "I found 12 spells. Check them, fix any mistakes, then add them to a pack." The player must also enter the pack's license and credit before it's saved, so nothing is added without them. I could test the reader against the SRD's 339 spells, whose correct answers I already have, so that accuracy would be measured, not guessed.

**Cost.** About 2 days for spells only, including the tests. It adds the pdf.js library, which makes the site download noticeably larger. It would take time from the subclasses and the deploy, so it would sit in the week's plan between those two.

I need two answers before I'd plan it:
1. **Which PDFs do you have in mind?** For example the SRD, a homebrew spell booklet, a D&D Beyond export, or a character sheet.
2. **Should it come before the subclasses, after them, or go on the "future work" list?** My recommendation is after the subclasses, as a spells-only importer, if there's time before the deploy.

**Developer:** lets work on the subclasses first

**Agent:** Subclasses is the next step. First I'm reading what the SRD actually gives each one, so the plan is grounded in real text and I can see which parts change numbers.

[Bash: List the 12 SRD subclasses and their features by level]

There are exactly 12, with 4 to 6 features each. Next I'm reading the texts that look like they touch the numbers, to see what would really need modeling.

[Bash: Read the text of the number-affecting subclass features]

[AskUserQuestion (asked the Developer 2 question(s))]

[Bash: Read the four always-prepared spell tables in raw text]

The four tables are clean. Before writing the extractor I need to know where the last subclass (the Evoker) ends, because the Wizard is the final class in the book.

[Bash: See what follows the last features of a few subclasses]

[Write `tools/extract-subclasses.mjs`]

[Bash: Run the subclass extractor on a copy of the class data]

[Bash: Inspect the table-bearing subclass texts and scan all for leftovers]

[Bash: Read the Circle of the Land tables from the raw text]

[Bash: Patch the extractor to write the table features cleanly]

[Edit `tools/extract-subclasses.mjs`]

[Edit `tools/extract-subclasses.mjs`]

[Bash: Re-run the extractor and check the table features and flags]

Clean: 58 subclass features, none flagged, and the tables read properly. I'm applying it to the real class data and confirming nothing else in the file changed.

[Bash: Apply subclass extraction and check it is safe and repeatable]

Class data is intact and the extractor is repeatable. Now the types, the validator and the engine. First the helper that lists proficient skills, because the Lore picks must join it.

[Bash: Read the skill helper and where it is used]

The next step is the engine side: the types, the validator, the character fields, and the rules in derive and the cleanup. I'm writing it as one patch with exact-match checks on every edit.

[Write `scratchpad/patch-sub-engine.mjs`]

[Bash: Apply part 1 of the subclass engine patch]

Part 1 is applied. Now derive, the cleanup rule and saving. I'm reading the exact lines to change in derive.

[Bash: Find the lines in derive.ts to change]

[Bash: Read the exact anchor text in derive.ts and reconcile.ts]

[Write `scratchpad/patch-sub-engine2.mjs`]

[Bash: Apply part 2 and type-check]

[PowerShell: Run all tests to list the ones the new rule breaks]

[Bash: Read the Spells tab list and the sheet feature tag lines]

[Bash: Read the skills and expertise fieldsets in ChoicesStep to match their style]

Now the screens: the subclass picker and Lore's skill picker in the builder, the subclass name on the sheet, and the always-prepared spells on the Spells tab and the spell step.

[Write `scratchpad/patch-sub-ui.mjs`]

[Bash: Apply the subclass screens patch and type-check]

[Bash: Check the extracted renderSpell function reads well]

[Write `scratchpad/patch-sub-tests.mjs`]

[Bash: Update the level tests to choose a subclass]

[PowerShell: Run all tests after the update]

[Bash: Update the two test expectations]

[PowerShell: Run all tests, lint and build]

[Edit `src/App.levels.test.tsx`]

[PowerShell: Run all tests again]

[Bash: Read fixture facts for the subclass tests]

[Write `catalog/subclasses.test.ts`]

[PowerShell: Run the subclass data tests]

[Write `engine/subclasses.test.ts`]

[PowerShell: Run the subclass engine tests]

A few of my test titles contain apostrophes inside single quotes, which is a syntax error. I'm fixing those.

[Write `scratchpad/fix-quotes.mjs`]

[Bash: Fix the quoted test titles]

[PowerShell: Run the subclass engine tests again]

[Grep `worn armor is used instead of the scales|features that chang`]

[Bash: Find the two weak tests]

[Read `engine/subclasses.test.ts`]

[Read `engine/subclasses.test.ts`]

[Edit `engine/subclasses.test.ts`]

[Edit `engine/subclasses.test.ts`]

[PowerShell: Run the subclass engine tests]

[Write `scratchpad/patch-sub-validate-tests.mjs`]

[Write `storage/subclassFields.test.ts`]

[Bash: Add the validator tests]

[PowerShell: Run the validator and saving tests]

Now the page tests for subclasses.

[Write `src/App.subclasses.test.tsx`]

[PowerShell: Run the subclass page tests]

[Bash: Fix the two page test mistakes]

[PowerShell: Run the whole suite, lint and build]

[Edit `engine/subclasses.test.ts`]

[PowerShell: Run the new test and refresh the mutation copy]

[Write `scratchpad/mutate-subclasses.mjs`]

[Bash: Run the subclass mutation checks in the copy]

While that runs in the copy, I'm adding a hand-checked test for the Cleric at level 5, so the numbers I'm about to put in `test-characters.md` are tested, not just written down.

[Edit `engine/subclasses.test.ts`]

[PowerShell: Run the subclass engine tests]

The Cleric's numbers match. Now the docs. I'm updating `test-characters.md`, including the Sorcerer's changed numbers, and `spec.md`.

[Write `scratchpad/patch-docs7.mjs`]

[Bash: Update the test characters and spec]

While the mutation checks run, I'll look at the new screens in a real browser: the Life Domain Cleric's Spells tab, and the College of Lore picker.

[Write `scratchpad/shot-subclasses.mjs`]

[Bash: Take screenshots of the subclass screens]

[Read `scratchpad/sub-cleric-spells.png`]

[Read `scratchpad/sub-bard-lore.png`]

[Bash: Read the mutation run progress]

The run is moving, with 6 of about 37 done and all caught so far. While it continues, I'm adding the credit note for the subclass data to `research.md`.

[Bash: Add the subclass credit note and list the changed files]

Subclasses are built and working. The last piece is the mutation checks, which are still running in a separate copy. Your packs work is already committed, so this is all new and uncommitted.

**What you'll see**
- **Level 3 and up:** a subclass picker appears, and the sheet waits for it, as you chose. Each class has its one SRD subclass, with its tagline and an "About" section.
- **Sheet:** it shows "Subclass: Champion" and so on. The subclass's features appear in the feature list in level order, tagged with the subclass name.
- **Draconic Sorcery:** adds 3 hit points at level 3 and 1 per level after. With no armor, AC is 10 + Dex + Cha, and worn armor is used instead.
- **College of Lore:** a picker for three skills. Skills the character already has are greyed out and marked "(already proficient)".
- **Always-prepared spells:** the Life Domain, Oath of Devotion, Fiend Patron and Draconic Sorcery spells appear under "Always prepared (…)" on the Spells tab. The builder says they don't count against your limits.
- **Not calculated:** Second-Story Work, Additional Fighting Style, Evocation Savant and Circle of the Land Spells stay as text and are named in the warning. The land tables are written out in the Circle's text.
- **Cleanup:** going below level 3, or changing class, clears the subclass with a notice.

**Evidence**
- **Tests:** 667 pass, and the build and lint are clean (100 new, 1 added since).
- **Data check:** I checked every subclass name, its feature list and the four spell tables against the SRD text. I also checked that no always-prepared spell is higher than the class could cast at that level.
- **Hand check:** a level 3 Sorcerer, a Bard and a Cleric all match the numbers I worked out by hand.
- **Browser:** I looked at the Cleric's Spells tab and the Bard's Lore picker in a real browser, and both match.

**One change to know about.** A Sorcerer can only be Draconic, so my drafted level 5 Sorcerer test character's numbers changed. HP is now 37, and AC is 15, up from 12. I updated `test-characters.md`, which also gains a drafted Bard and Cleric. Those characters are still marked as not verified by you.

Mutation results and the `plan.md` log come when the run finishes.

**Developer:** are players still able to add custom subclasses to the normal given classes?

**Agent:** Not yet. A content pack can only hold species, backgrounds and spells, which was your choice for the first version. The subclass data is already built to take more than one subclass per class, so it's a small step to add.

**What's already ready**
- Each class holds a list of subclasses, and the loader already checks every field of a subclass: features, hit point bonus, unarmored AC, bonus skills and always-prepared spells.
- The builder's picker already shows every subclass a class offers.
- Removing a pack clears a subclass that came from it, with the usual notice.

**What I'd add**
- A `subclasses` list in the pack file, where each entry names the class it belongs to, for example `"class": "fighter"`. The loader would prefix its id with the pack's id and run it through the same checks. The merged catalog would then add it to that class's list, next to the SRD one.
- Packs could also carry the four number effects that subclasses can have: extra hit points, unarmored AC, bonus skills and always-prepared spells. A pack spell can be one of the always-prepared spells.
- Everything else a subclass does would be text in its features, shown on the sheet but not calculated, as with the SRD subclasses.
- I'd update `content-packs.md` and the example pack, and add tests for the pack rules.

I'd guess about a day of work with the tests and checks. It's also a good fit for the "homebrew" part of the pitch, since subclasses are what players most often create. Want me to add it after the subclass work is committed?

**Developer:** yes

**Agent:** First I'm checking whether the subclass work has been committed and where the mutation run stands.

[Bash: Check commits, git status and the mutation run]

[Bash: Read the current subclass validator]

I'm splitting the validator so one function checks a single subclass, which the pack loader can call.

[Write `scratchpad/patch-packsub-1.mjs`]

[Bash: Split the subclass validator and check nothing changed]

The validator split changes nothing (55 tests pass). Now the pack loader: it accepts a `subclasses` list, resolves spell ids, and merges the subclasses into the right classes.

[Write `scratchpad/patch-packsub-2.mjs`]

[Bash: Apply the pack subclass loader and type-check]

[Write `scratchpad/patch-packsub-3.mjs`]

[Bash: Apply the UI, label and example pack changes]

[PowerShell: Run all tests to see what the example pack change affects]

[Write `scratchpad/patch-packsub-tests1.mjs`]

[Bash: Update the four affected tests]

[PowerShell: Run all tests]

All 668 pass. Now the new tests for subclasses in packs, covering the loader rules and hostile cases, then the page.

[Bash: Add the pack subclass tests and run them]

The subclass mutation run has finished. The shell choked on that long heredoc again, so I'm checking the mutation results first, then writing the new tests as a separate file with the file tool.

[Bash: Read final mutation results and check pack.test.ts is untouched]

The subclass mutation run finished: all 37 broken rules were caught, none missed, and none left invalid code. `pack.test.ts` is untouched, so I'm writing the pack subclass tests as their own file.

[Write `catalog/packSubclasses.test.ts`]

[PowerShell: Run the pack subclass tests]

All 39 pass first time. Now the page tests for pack subclasses, which start from a browser holding the example pack and a Cleric who uses its subclass.

[Write `src/App.packsubclasses.test.tsx`]

[PowerShell: Run the pack subclass page tests]

All 10 pass first time. Now a fresh copy for the mutation checks on the pack subclass rules, run in the background, while I write the docs.

[PowerShell: Refresh the mutation copy with the current source]

[Write `scratchpad/mutate-packsub.mjs`]

[Bash: Run the pack subclass mutation checks in the copy]

Now the docs: the creator guide, the spec, and the README line.

[Write `scratchpad/patch-docs8.mjs`]

[Bash: Update the pack guide and spec]

While the mutation checks run, I'll check the pack subclass in a real browser: the picker with the pack's subclass, its skill pick, and the Spells tab.

[Write `scratchpad/shot-packsub.mjs`]

[Bash: Screenshot the pack subclass in a real browser]

[Read `scratchpad/packsub-picker.png`]

[Read `scratchpad/packsub-spells.png`]

[Bash: Record subclasses and pack subclasses in plan.md]

[PowerShell: Run the whole suite, lint and build]

The type-check build caught an unused declaration in my new test file. Removing it.

[Edit `src/App.packsubclasses.test.tsx`]

[PowerShell: Re-run lint, build and the pack subclass page tests]

Lint and build are clean again. I'm checking on the mutation run.

[Bash: Read the mutation run progress]

Players can now add custom subclasses to the SRD classes through a content pack. All 717 tests pass, and the build and lint are clean. The mutation checks are still running in a separate copy, with 6 of 18 done and all caught so far, so your working files are safe to commit.

**How it works.** A pack gets a `subclasses` list.
- **Class:** each entry says which class it belongs to, for example `"class": "fighter"`.
- **Features:** they start at level 3 and run up to 20.
- **Effects:** it can use the four effects the sheet calculates: extra hit points, an unarmored AC, bonus skills, and always-prepared spells.
- **In the builder:** the pack's subclass shows next to the SRD one, marked with the pack's name. The sheet asks for a choice from level 3 and shows the subclass's features, tagged with its name.
- **Always-prepared spells:** they can be an SRD spell by its id, or one of the pack's own spells. A pack spell's save DC is worked out automatically.

**The rules that keep it safe**
- **Ids are prefixed.** A pack subclass can never replace an SRD one, and two packs can't clash.
- **Bad subclasses are skipped.** If it names a class that doesn't exist, features before level 3, or a spell that doesn't exist, it's skipped with a message, and the rest of the pack still loads.
- **Removing or replacing a pack clears it.** The character loses the subclass and its skill pick, with the usual notice.
- **The checks are shared.** A pack goes through the same subclass checks as the SRD data.

**Checked.** A Cleric using the example pack's new "Lantern Domain" subclass in a real browser shows the picker, the skill pick, and the always-prepared spells (Bless and the pack's Lantern Burst) on the Spells tab. The example pack now has this subclass as a working model, and `content-packs.md` and `spec.md` explain it.

**Not checked.** I haven't clicked the file picker for a pack with a subclass myself, only simulated it in tests.

The final mutation count and the `plan.md` line for it come when the run finishes. Both pieces of work are logged in `plan.md`, including the earlier subclass result of 37 of 37 broken rules caught.

**Developer:** save transcript

**Agent:** [Bash: Find the session log and existing transcripts]

The pack subclass mutation run has finished. I'm reading the result before saving the transcript.

[Bash: Read the final mutation results]

All 18 were caught and none missed. I'm updating the `plan.md` entry, then saving the transcript.

[Write `scratchpad/patch-plan-final.mjs`]

[Bash: Record the final mutation result in plan.md]

[Bash: Prepare the transcript script for this stretch]
