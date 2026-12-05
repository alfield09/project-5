# Project Breakdown

> DRAFT FOR DEVELOPER REVIEW. The Agent drafted this from the project documents, the code, and a test run on 2026-12-05. Every `[DEVELOPER TO FILL]` marks something only the Developer knows or must decide. Rewrite in your own voice, check each claim against the finished project, choose and caption the images, then delete this note and the markers before exporting the PDF.

![Sheetforge logo](../branding/sheetforge-logo-dark-draft.png)

# Sheetforge

[DEVELOPER TO FILL: your name]
AET 330T AI Explorations, Fall 2026
December 2026 [DEVELOPER TO FILL: exact date]

Try it: https://alfield09.github.io/project-5/
Repository: https://github.com/alfield09/project-5

[DEVELOPER TO FILL: hero image, a screenshot of a finished character sheet. Save it in this folder and reference it with a relative path.]

## Overview

Sheetforge is a free website for building Dungeons & Dragons 5e characters. A player picks a species, class, subclass and background from a catalog, and the sheet works out the numbers (ability modifiers, saves, skills, armor class, hit points, spell save DC, attack bonuses) and rolls dice with one click. It keeps several characters in the browser, saves and loads them as files, prints or saves the sheet as a PDF, and lets players load their own species, backgrounds, spells and subclasses from content-pack files. It is for D&D players and Dungeon Masters who are tired of paying to unlock the options they want. [DEVELOPER TO FILL: one sentence in your own words on why you built it; the pitch says the paywall frustration comes from your own play.]

## Goals

**Experience goals (from the pitch):** the player notices a catalog with nothing locked and a clear label for where each option comes from; feels confident the numbers are right and in control of the build; and can build a character quickly, roll with one click at the table on a phone or laptop, keep several characters, and print or save a PDF, all with no account.

**Technical goals (from the pitch):** a data model for both the 2014 and 2024 rules; a calculation engine checked against hand-calculated test characters; a catalog built from openly licensed sources, each entry tagged with its source and license; click-to-roll dice with advantage and disadvantage and a roll history; local multi-character storage with JSON export and import; a homebrew creator with content packs; PDF export.

**How the goals changed after the pitch:**
- The homebrew creator and content packs moved from stretch goal to core scope (Nov 1), because the two SRDs hold only about 9 species and 12 subclasses each.
- The 2014 rules were deferred on Nov 9. The final site has the 2024 rules only.
- The homebrew creator shipped as content-pack files to load, download and remove, with no in-page form (Nov 30).
- An Attacks tab with weapon mastery and fighting styles was added on Dec 2 (see Process).

## Starting point and tech stack

Built from scratch, with content from the SRD 5.2.1 (a Creative Commons release by Wizards of the Coast). Sheetforge is a static site with no server.

| Choice | Why |
|---|---|
| TypeScript | Catches mistakes such as a wrong stat name before the code runs, which matters for character math. |
| React | Rebuilds the sheet when a value changes, so changing a score updates every number. |
| Vite | Bundler and fast local preview. New to the Developer. |
| Vitest | Runs the automated tests, including the calculation tests. |
| Browser storage | Characters stay on the player's device. No account, no database. |
| GitHub Pages | Free public hosting, deployed by a GitHub Actions workflow. |

AI tools: Claude (Claude Code in VS Code) as the Agent for coding and drafting; the draft logo and icon were generated with ChatGPT. [DEVELOPER TO FILL: which models and settings you used across the project, and one line on how you directed the Agent, for example with the written spec and checkpoints.]

## Design

The look is dark steel-gray backgrounds with ember orange for rolls and key actions and cool blue as a secondary highlight, with a sturdy sans for headings and a plain sans for forms. The logo is an ember-orange d20 above an anvil. The tone is crafting: you forge your character. The layout groups information the way the official 5e character sheet does (abilities and key numbers always visible, then saves, skills and detail areas), but the styling is Sheetforge's own.

[DEVELOPER TO FILL: 2 to 4 screenshots with captions, for example the builder, the sheet, the Spells tab, the Attacks tab, a phone-width view. Say how you kept the look consistent.]

## How the system works

```
 catalog JSON files ──► loader + validator ──┐
 (SRD, plus content packs)                   ▼
                                      rules (2024)
                                             │
 character record ──► calculation engine ◄───┘
 (saved in browser)         │
        ▲                   ▼
        └────────────  React sheet  (display, clicks, rolls)
```

- **Catalog:** the SRD's species, classes, subclasses, backgrounds, armor, weapons and 339 spells are JSON files. Each entry names its source, and each source records its license and credit text. An entry without a source and license fails validation.
- **Character record:** the single source of truth. It holds only the player's choices (scores, class, level, weapons, spells and so on), saved in the browser. Everything calculable is never stored.
- **Calculation engine:** plain functions that take the record and the catalog and return derived numbers. No screen code is in it.
- **React sheet:** shows the numbers, takes input, and runs rolls. The screen does no calculation.
- **Core loop:** the player changes a choice or clicks a roll; a choice updates the record, a roll reads the engine's current bonus and adds a result to the history; the engine recomputes every number; the sheet redraws and the record is saved. After a roll, the Advantage or Disadvantage setting resets to Normal.

How it stayed lean: content lives in JSON and never in code, so adding a class or a species adds data, not logic; edition differences live in one place; and homebrew packs go through the same validators as the SRD data, so bad packs are refused by rules that were already tested. Content was pulled from the SRD PDFs by repeatable scripts in `tools/`, not typed by hand.

## Process and key decisions

The work ran in small checkpoints, each with tests: the project set-up and ability scores, the catalog and validator, derived numbers checked against three test characters whose expected values were calculated by hand and approved before the engine was built, then the screens, rolls and saving, then spells, the other nine classes, levels 1 to 20, printing, JSON export, content packs, subclasses, and the Attacks tab. Each checkpoint is recorded in `plan.md`, and each session has a transcript in `transcripts/`.

**Key decisions** (from `plan.md`, `research.md` and `spec.md`):

1. **One shared character model with a per-edition rules module (Nov 9).** Alternative: two separate models. Chosen because homebrew must work in both editions and the pitch named the two-edition model as the main technical challenge. [DEVELOPER TO FILL: your reason in your words.]
2. **Content in static JSON files, not TypeScript (Nov 9).** Alternative: typed data in code, with better type checking but harder for players to write packs by hand. Chosen so players can author and share packs and the site stays static.
3. **Defer the 2014 rules (Nov 9).** Alternative: build both editions as pitched. You chose 2024 only and the nine remaining classes instead, because you were not sure how to add 2014 efficiently. The `edition` field on every entry keeps the door open. Cost: the pitch promised both editions, and the final site has one.
4. **Homebrew as content-pack files, no in-page form (Nov 30).** Alternative: build the creator form first. Chosen with one week left, because pack import reuses validators that already check the SRD data.
5. **Add the Attacks tab on Dec 2, against the plan.** `plan.md` said "No new features" from Nov 30 to Dec 7. You added the Attacks tab, Weapon Mastery and Fighting Style on Dec 2, after comparing Sheetforge with another D&D sheet site and finding that weapon attacks were missing, which is a core part of a character sheet. The decision was not recorded in `plan.md`, `spec.md` or `research.md` at the time; this breakdown is the first place it is stated. The Developer later delegated the Weapon Mastery and Fighting Style design choices to the Agent ("you decide and implement them"), so those choices are the Agent's, approved by you only by running the work. [DEVELOPER TO FILL: confirm or correct this account.]

**Scope cuts:** the 2014 rules; the in-page homebrew creator form; the Features & Traits tab; PDF export is the browser's print-to-PDF of the whole sheet, not a custom-designed PDF. [DEVELOPER TO FILL: confirm each, and whether the Features & Traits tab was built.]

**A moment you redirected or corrected the Agent:** [DEVELOPER TO FILL: the project documents do not record a specific example I can quote. Pick one you remember, with what the Agent proposed, what was wrong, and what you told it. The Nov 16 request that the printed sheet include every tab, not just the view showing, may be one.]

## Testing and results

**Automated:** on 2026-12-05, `npm test` passed 837 of 837 tests in 38 files, and `npm run lint` reported no problems. The engine's tests compare against the hand-calculated test characters in `test-characters.md`. On Nov 9 the Agent also checked that the tests can fail by breaking the engine four ways and watching a test fail each time.

**Your own checks:** you compared a dagger attack for a character from a sheet you already had against Sheetforge, locally and on the public site, and the numbers matched. That check was only able to confirm; you did not change inputs to try to make it fail. You also checked that the logo and saving work on the public site. [DEVELOPER TO FILL: anything else you checked, with what you did and what you saw.]

**Peer review:** one fellow D&D player looked at the site after you explained your goals. They called it straightforward and easy to use. They did not build a character, so this shows a friendly first impression, not how new players cope. [DEVELOPER TO FILL: what the Nov 30 peer review revealed and what you changed in response; the project documents do not record it.]

**Against the goals:**

| Goal | Status |
|---|---|
| Catalog with nothing locked, source labelled | Done for the SRD 5.2.1 and homebrew packs. The catalog is the SRD's size: about 9 species and 12 subclasses. Larger catalogs depend on packs players add. |
| Correct automatic math | Tested against hand-calculated characters and your dagger comparison. Weapon Mastery wording, Fighting Style wording and the weapon table are not yet checked against the SRD PDF. |
| One-click rolls with advantage and a history | Done. History is session-only. |
| Several characters, JSON export and import | Done. |
| Print or PDF | Done through the browser's print-to-PDF. |
| Two editions | Not done. 2024 only. |
| Phone use | Not tested on a phone. |
| Keyboard and screen reader use | Designed (rollable items are buttons; the latest roll is announced), but not tested by you. |
| Stretch goals (dice animation, level-up helper, damage rolls and conditions) | [DEVELOPER TO FILL: none appear to be built; confirm.] |

**Still open at submission:** the phone and keyboard tests; a no-explanation test with a new player; re-reading the SRD license and confirming the credit text appears on the live page; checking the OpenAI terms for the draft logo and the icon at favicon size; the SRD check of the weapon table and Weapon Mastery text.

## Reflection

[DEVELOPER TO FILL: what you learned, what you would do differently, where the project goes next. Points the evidence supports, to take or leave: a check should be able to fail; record scope changes when they happen, not afterward; test with someone you do not explain it to; re-verify licenses yourself instead of relying on an earlier read. Likely next steps from the plan: the 2014 rules, the in-page homebrew creator, more catalog content, a custom PDF layout.]

## Credits and sources

- **SRD 5.2.1** (species, classes, subclasses, backgrounds, armor, weapons, spells, tools): Wizards of the Coast, CC-BY-4.0. https://www.dndbeyond.com/srd, license https://creativecommons.org/licenses/by/4.0/legalcode. Credit text, which also appears in the app:
  > This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
  
  The Agent read the license text; [DEVELOPER TO FILL: confirm that you re-read it and saw the credit on the live site].
- **SRD 5.1 (2014 rules):** license read, not used in the shipped catalog.
- **Rejected sources:** D&D Wiki (license varies by page) and an unlicensed name list. Open5e was considered and not used at runtime.
- **Logo and icon:** drafts generated with ChatGPT. OpenAI's terms are not yet recorded in `research.md`. [DEVELOPER TO FILL: result of the check.]
- **Code:** React, React DOM, TypeScript, Vite, Vitest, Testing Library, jsdom, oxlint. [DEVELOPER TO FILL: confirm licenses (all are open source) from each package, and record them if the course requires it.]
- **Reference image:** `reference/official-5e-character-sheet.png`, used only for grouping the sheet; not part of the site.
- **Fan content:** the site may say it is "compatible with fifth edition"; it does not imply endorsement by Wizards of the Coast.
