# Specification

> EDITING DIRECTIVE: DEVELOPER AND AGENT EDIT THIS FILE COLLABORATIVELY. THE DEVELOPER MUST REVIEW AND APPROVE ITS CONTENT.

Purpose: Keep a concise, testable description of what the project should do now and how the system is structured to do it.

## Working agreement

Developer: Approve the intended behavior and the system's structure, test directly, understand each part well enough to explain it in your own words, and update this file whenever either changes.

Agent: Read the project documents and inspect the project. Turn the Developer's decisions into acceptance checks without inventing product choices or freezing details that still need testing. Propose structures suited to the project's scope, with their trade-offs, in plain language. Keep the architecture consistent with the actual project and point out where they have drifted apart. Do not restructure the project without the Developer's approval.

When you begin this step, start a fresh chat so its transcript stays clean. For example:

`Read the project documents, inspect the project, and help me specify what the next version should do.`

## Intended experience

What Users should be able to do and experience in the current version, tied to the goals in your pitch.

Current version (MVP, 2024 rules, level 1, Fighter, Paladin and Sorcerer):
- **Build:** a player chooses the 2024 rules, then species, class and background from the catalog, and sees a complete sheet without paying or making an account. (Goal: a large catalog with nothing locked.)
- **Trust the numbers:** every number on the sheet updates when a choice changes, and matches a hand calculation. (Goal: feel confident the math is right.)
- **Roll:** clicking a skill or save rolls it, with advantage or disadvantage, and the result appears in a history. (Goal: roll with one click at the table, on a phone as well as a laptop.)
- **Keep and edit:** reloading the page brings the character back, and the player can reopen the builder later to change any choice.
- **Not in this version:** second edition, subclasses (confirmed in SRD 5.2.1: Fighter, Paladin and Sorcerer all choose theirs at level 3), multiple characters, homebrew, and PDF export. These come in later phases.

## Behavior and acceptance checks

For each feature or behavior you are building, describe what it should do and what counts as working, including failure cases and accessibility where they apply. Distinguish approved behavior from provisional ideas, and leave untested details open until they are needed.

Approved for the MVP:

1. **Create a character.** Choose edition, species, class and background, and a sheet appears.
   - Works: each of Fighter, Paladin and Sorcerer produces a sheet from any SRD 5.2.1 species and background.
   - Fails safely: with a choice missing, the sheet shows an incomplete state, never numbers computed from nothing.
   - Starting equipment: the player picks one of the class's SRD starting equipment packages (Fighter A, B or C; Paladin A or B; Sorcerer A or B). Worn armor and shield come from the package. The packages that are only gold give no armor until buying equipment is built (Inventory, "Next" group). The SRD says a starting character's gear comes from the class and background packages, with any coins spent on equipment; wearing armor without training is allowed but gives Disadvantage on Strength and Dexterity D20 Tests and blocks spellcasting, and a Shield's bonus needs training.
   - Spells: during building, a Paladin or Sorcerer picks spells from the SRD 5.2.1 spell list. The Spells tab then shows the casting ability, save DC, attack bonus, slots, and the chosen spells with level, casting time, range, duration and full text, with level filter buttons. No search bar.
   - Spells work when: cantrips and level 1 spells appear in one combined picker list, each kind is limited to its own count, the picker refuses more spells than the class allows at that level, offers only spells on the class's list, and the choices survive a reload. Spells can be changed later through the builder (see "Edit later").
   - Level 1 spell numbers from SRD 5.2.1: Paladin has no cantrips, prepares 2 level 1 spells, and has 2 level 1 slots; Sorcerer knows 4 cantrips, prepares 2 level 1 spells, and has 2 level 1 slots. Fighter has no spellcasting. Casting ability is Charisma for both (confirmed in the SRD class text).
2. **Choose ability scores.** The player picks one method first (standard array, point buy, roll or manual entry), then assigns scores to the six abilities.
   - Standard array: 15, 14, 13, 12, 10, 8, each used once.
   - Point buy: 27 points, scores from 8 to 15, with these costs from the SRD 5.2.1 "Ability Score Point Costs" table: 8 = 0, 9 = 1, 10 = 2, 11 = 3, 12 = 4, 13 = 5, 14 = 7, 15 = 9.
   - Roll: roll four d6 and total the highest three dice, six times (SRD 5.2.1 "Random Generation"). The six results are then assigned to abilities. The results are saved in the character record, so a reload never re-rolls.
   - Manual entry: the player types each score, a whole number from 1 to 20.
   - Switching methods: clears the six scores, and asks for confirmation first if any are assigned. Switching to manual entry keeps the current numbers, since manual entry accepts any value.
   - Works: a roll produces six values between 3 and 18 (tests use a fixed random source); a reload keeps them; switching methods with scores assigned asks first, and cancelling leaves everything unchanged; standard array refuses a repeated value; point buy shows points spent and remaining and blocks any change that would exceed 27 or leave the 8 to 15 range; manual entry rejects anything that is not a whole number from 1 to 20; each ability shows its modifier as soon as its score changes. The modifier is calculated by the engine (score minus 10, divided by 2, rounded down), and tests check it against the SRD's modifier table.
   - 2024 rules: the background's bonuses are added after assignment, and the sheet shows base, bonus and final for each ability.
3. **Derived numbers are correct.** Ability modifiers, proficiency bonus, saves, skills, passive scores, initiative, AC, HP and speed.
   - Works: for one test character per class, each number equals the hand-calculated value. The expected values are written down before the code that produces them, in `plan.md` under Testing and evidence, and checked by automated tests.
4. **Click to roll.** Clicking a skill, a saving throw, an ability check or initiative rolls a d20 plus the bonus shown.
   - Advantage and disadvantage: a Normal, Advantage or Disadvantage setting applies to the next roll (two d20s, keep the higher or lower) and then returns to Normal by itself.
   - History: each roll appears in a history, newest first, showing the name, the dice, the bonus and the total. The history keeps the last 20 rolls, and a Clear button empties it.
   - Works: the roll uses the shown bonus; the setting resets after each roll; the result is announced to screen readers; the rollable items are real buttons that work by keyboard and are large enough to tap. Tests use a fixed random source so results are repeatable.
   - Not rolled yet: nothing before the sheet is complete (no numbers, so nothing to roll).
   - Spell attacks (approved Nov 9): in the Spells view only, each chosen spell whose SRD text calls for a spell attack roll has a "Roll attack" button next to its name. It rolls a d20 plus the spell attack bonus into the same Rolls panel, so Advantage, Disadvantage and the history all apply. The test is the words "spell attack" in the spell's text: 25 of the 339 SRD spells (for the MVP classes, 6 Sorcerer cantrips and 3 Sorcerer level 1 spells; none for the Paladin). Spells that use a saving throw have no button; the spell save DC is shown instead. There is no button in the builder's picker, and none until the sheet has its numbers. Rolling damage is not included (stretch goal).
   - Save DC on each spell (approved Nov 9): in the Spells view only, each chosen spell whose SRD text calls for a saving throw against the caster's spell save DC shows the ability and the DC next to its name, for example "Dexterity save, DC 12", so the player does not have to work it out. The DC is the same spell save DC shown at the top of the Spells view, so it changes with the character. A spell with several kinds of saves lists each ability (for example "Dexterity / Constitution / Wisdom save"). A spell can show both a save DC and an attack button (for example Ice Knife). 133 of the 339 SRD spells call for one (for the MVP classes: Sorcerer Acid Splash, Burning Hands, Charm Person, Color Spray, Grease, Ice Knife, Sleep and Thunderwave; Paladin Command and Searing Smite). Saving throws that are only benefits ("Advantage on Dexterity saving throws") or that have a fixed DC ("make a DC 15 Intelligence saving throw") get no DC. Nothing is shown until the sheet has its numbers.
5. **Save and reload.** The character is saved on every change and restored on reload.
   - Fails safely: if browser storage is unavailable or full, the sheet keeps working for the session and tells the user it is not being saved.
6. **Catalog loading.** Entries load from the JSON files with their source and license.
   - Fails safely: an entry that fails validation is skipped with a message that names it, and the rest still load.
7. **Accessibility and layout.** Everything usable by keyboard, roll results announced to screen readers, and the sheet readable on a phone-width screen.
8. **Edit later.** The player can reopen the builder for a saved character and change any choice: ability score method and scores, species, class, background, skill picks and spells.
   - Works: after an edit, every derived number is recomputed and matches a hand calculation for the new choices; the edit is saved; cancelling leaves the saved character unchanged.
   - Choices that no longer apply are handled by one rule: when a change makes an earlier choice invalid (for example, spells from a class the character no longer has, or skill picks the new class doesn't offer), the invalid choice is cleared and the builder lists what was removed. Current HP is clamped to the new maximum.

9. **All twelve classes at level 1 (approved Nov 9; 2024 rules only for now).** Barbarian, Bard, Cleric, Druid, Fighter, Monk, Paladin, Ranger, Rogue, Sorcerer, Warlock and Wizard each offer their SRD 5.2.1 core traits and starting equipment packages. Level 1 choices appear only for the classes that have them, and the sheet shows no numbers until the ones that change them are made:
   - **Unarmored Defense** (no choice): with no armor, Barbarian AC is 10 + Dexterity + Constitution (a Shield is allowed); Monk AC is 10 + Dexterity + Wisdom (a Shield cancels it).
   - **Expertise** (Rogue): pick two skills the character is proficient in; the proficiency bonus counts twice.
   - **Divine Order** (Cleric: Protector or Thaumaturge) and **Primal Order** (Druid: Magician or Warden): Protector and Warden add Martial weapons and Heavy or Medium armor training; Thaumaturge and Magician add one cantrip and a bonus to Arcana and Religion (Cleric) or Arcana and Nature (Druid) checks equal to the Wisdom modifier, at least +1.
   - **Eldritch Invocation** (Warlock, pick one of the five with no level requirement): Armor of Shadows makes unarmored AC 13 + Dexterity; the other four show their text and change no numbers (Pact of the Tome's extra cantrips and rituals are not added to the spell list).
   - **Tool proficiencies** (Bard: three musical instruments; Monk: one artisan's tool or instrument): a picker appears only for those classes. It changes no numbers and never blocks the sheet; the tools appear under Training.
   - **Wizard spellbook**: pick six level 1 spells for the spellbook, then prepare four from it. Cantrips come from the whole Wizard list.
   - The other level 1 features (Rage, Sneak Attack, Martial Arts, Bardic Inspiration and so on) are not shown yet; they belong with a Features & Traits tab.
   - Works: each choice is cleared with a notice when a change makes it invalid (for example the Cleric's order when the class changes), and all of them are saved and restored.

10. **Printed sheet and character name (approved Nov 16: "yes and implement it").** A "Print or save as PDF" button prints only the sheet, black on white, on one page. The printed sheet follows the order of the reference sheet in `reference/official-5e-character-sheet.png` (information grouping only; Sheetforge's own styling, no logo or art from it):
   - Header: character name, species, class and level, background.
   - Left side: each ability's tile with its saving throw and its skills beside it (Strength: Athletics; Dexterity: Acrobatics, Sleight of Hand, Stealth; Constitution: none; Intelligence: Arcana, History, Investigation, Nature, Religion; Wisdom: Animal Handling, Insight, Medicine, Perception, Survival; Charisma: Deception, Intimidation, Performance, Persuasion).
   - Key numbers (proficiency bonus, armor class, initiative, speed, hit points, darkvision, and spell numbers for casters) in a band under the header; passive scores and training on the right.
   - A **Character name** field is added to the character (up to 60 characters, optional, saved, and included in character files). Player name, alignment and experience points are not added yet.
   - On screen the sheet does not change except for showing the name and background.
   - Not yet on the printed sheet: attacks, equipment, features and traits, hit dice, death saves, personality fields (these have no data in Sheetforge yet).

11. **Levels 1 to 20 (approved Nov 16; built in steps).** The player picks a level from 1 to 20 for any class. The Developer's decisions: all 20 levels, fixed-average hit points, ability score points only (no feats), and the one SRD subclass per class at level 3. Built so far (step 1): everything except the subclass.
   - The numbers come from each class's "Features" table in SRD 5.2.1, stored in the catalog as `levels` (20 rows per class: proficiency bonus, features gained, the class's own columns, and spell numbers) with the text of each feature in `features`. The loader refuses a class whose table has the wrong proficiency bonus, whose level 1 spell numbers disagree with its table, or whose feature text is not listed in its table.
   - Hit points: the highest roll on the hit die at level 1; each later level adds the die's average (half the die, plus 1) and the Constitution modifier. A later Constitution increase counts for every level. The Dwarf's Toughness adds 1 per level.
   - Ability Score Improvement: at each level the class gives one (4, 8, 12 and 16 for every class; the Fighter also at 6 and 14, the Rogue also at 10), the player chooses +2 to one ability or +1 to two different abilities. No score goes above 20. The sheet shows no numbers until every improvement gained so far is chosen. Epic Boon (level 19) is shown as text only.
   - Spellcasting follows the table: cantrips, prepared spells, spell slots, and the highest spell level offered in the picker (a Warlock's is its Pact Magic slot level). A Wizard's spellbook holds 6 spells at level 1 and 2 more at each level after.
   - Eldritch Invocations: the number follows the Warlock table, but the player can pick only the five invocations the catalog holds, and the sheet says so when the table allows more.
   - The sheet lists the class's features with their SRD text (collapsed on screen, expanded in print) and the class's own numbers (Rages, Sneak Attack and so on), plus hit dice.
   - Lowering the level, or changing class, removes the choices that no longer fit (improvements, spells, invocations, spellbook) with a notice. Everything is saved and kept in character files.
   - Known limits: class features that change numbers are shown as text but not added (the sheet names them in a warning): Fighting Style, Expertise gained after the Rogue's level 1, Jack of All Trades, Aura of Protection, Fast Movement, Unarmored Movement, Reliable Talent, Slippery Mind, Disciplined Survivor, Primal Champion, Body and Mind, Scholar. The Sorcerer's "Creating Spell Slots" table and the Druid's "Beast Shapes" table are not in the feature text. Mystic Arcanum is text only.
   - Subclasses are in (item 13). Not built yet: the numbers the features above change.

12. **Content packs (approved Nov 30: option 1, import and export only).** A player can load a JSON file of custom species, backgrounds, spells and subclasses. The Developer's decisions: those kinds only (subclasses were added the same day, at the Developer's request); removing a pack, or opening a character without its pack, clears the choices that used it with a notice; character files do not carry packs. The format and limits are in `content-packs.md`.
   - A pack says who it is from and under what license (id, name, license, url and attribution are required). The loader refuses a pack without them, and the attribution is shown in the credits and on the printed sheet while the pack is loaded.
   - Entries go through the same validators as the SRD data. An invalid entry is skipped with a message that names it and the field, and the rest of the pack loads; a pack with nothing usable is refused.
   - A pack file is untrusted: up to 1 MB, 500 entries, 30,000 characters per entry; only the known fields of each entry are copied; the edition and source are set by the loader; pack text is shown as text only.
   - Every entry id is prefixed with the pack's id, so a pack can never replace an SRD entry or another pack's entry. A custom spell can be put only on the lists of real classes.
   - Loading a pack with the same id replaces the old one. Packs are kept in the browser, can be removed, and a pack can be downloaded again as the same file. A "Download an example pack" button gives a working starting point (a test loads it on every run).
   - The builder lists show a pack's species and backgrounds with the pack's name. Pack spells appear in the spell picker for the classes they name and get the save DC and attack button like any spell.
   - A pack subclass names the class it is added to, and is added after that class's SRD subclass from the class's subclass level, so the player can choose it like any other. Its features are text. The four effects the sheet calculates for SRD subclasses are also available to a pack (extra hit points, an unarmored armor class, bonus skills of the player's choice, always-prepared spells); a spell is named by an SRD id or by the id of a spell in the same pack. A pack subclass is added only to the SRD's classes. A subclass that is invalid, names an unknown class, or names a spell that does not exist is skipped with a message; removing or replacing the pack clears it from a character with the usual notice.
   - Not in packs yet: classes, armor, tools, invocations, and an in-page form for creating entries.

13. **Subclasses (approved Nov 30).** From level 3 the player must choose the class's subclass; the sheet shows no numbers until they do. The SRD has exactly one subclass per class (Path of the Berserker, College of Lore, Life Domain, Circle of the Land, Champion, Warrior of the Open Hand, Oath of Devotion, Hunter, Thief, Draconic Sorcery, Fiend Patron, Evoker), so the choice is one click; the catalog holds each class's subclasses as a list so more (homebrew) can be added later. The Developer's decisions: calculate all three kinds of effect, and require the choice.
   - Each subclass has a tagline and description, and its features with their SRD text. They are listed with the class's features in level order, marked with the subclass's name, and the sheet shows "Subclass: <name>".
   - Calculated: **Draconic Resilience** (Sorcerer) adds 3 to the Hit Point maximum at level 3 and 1 for each level after, and with no armor sets armor class to 10 + Dexterity + Charisma (the better of that and 10 + Dexterity; worn armor is used instead). **College of Lore** (Bard) lets the player pick three skills they are not already proficient in, which become proficient. **Always-prepared spells** (Life Domain, Oath of Devotion, Fiend Patron, Draconic Sorcery) are listed under "Always prepared (<subclass>)" on the Spells tab, as the class reaches the levels in the SRD's tables, and the spell step says they do not count against the limits.
   - Text only, and named in the "not calculated yet" warning when they could change a number: Second-Story Work (Climb Speed), Additional Fighting Style, Evocation Savant (free spellbook spells) and Circle of the Land Spells (the land type is chosen after each rest; its four tables are written out in the feature text).
   - Lowering the level below 3, or changing class, clears the subclass (and Lore's skills) with a notice. A subclass and its skills are saved and kept in character files.
   - Not in packs yet.

Provisional (not yet approved): roll history survives a reload; the sheet uses three columns on wide screens and one column on a phone.

Open questions:
- Spells: picking spells while building is in the MVP (decided Nov 9). The level 1 counts are now read from the SRD (see item 1). Decided: cantrips and level 1 spells are picked from one combined list in the same builder step, with the limits still counted separately (a Sorcerer can't use up the 4 cantrip picks on level 1 spells, or the reverse). Later: the Use button spending slots, with rests restoring them; computed hit/DC and effect columns; upcasting; search. Reference: a D&D Beyond Spells tab screenshot, used only for what information appears.

## Architecture

How the system works and the structural decisions that keep it coherent, consistent, and easy to change. Adapt these sections to your project and tech stack.

### Overview

The main parts of the system, what each is responsible for, and how they connect. Include a simple diagram.

```
 catalog JSON files ──► loader + validator ──┐
 (SRD, later homebrew)                       ▼
                                      rules modules (2024 now, 2014 later)
                                             │
 character record ──► calculation engine ◄───┘
 (saved in browser)         │
        ▲                   ▼
        └────────────  React sheet  (display, clicks, rolls)
```

- **Catalog loader and validator:** reads the JSON files, checks each entry, and exposes read-only species, classes, backgrounds and spells.
- **Rules modules:** one per edition. They hold only what differs between editions, such as where ability score bonuses come from.
- **Calculation engine:** pure functions. Character record and catalog in, derived numbers out. No UI code.
- **React sheet:** shows the numbers, takes user input, and runs rolls.
- **Storage:** saves and restores the character record in the browser.

### Data and state

What information the system keeps, where each piece lives, and how it moves and changes. Name the single source of truth for each important piece of state.

- **Character record** (single source of truth, saved in the browser): edition, name, level, species, class, background, the chosen score method, any rolled scores, base ability scores, the user's choices (such as skill picks), current HP and temp HP.
- **Derived numbers** (modifiers, bonuses, AC, max HP, and so on): computed by the engine each time, never stored, so they cannot go out of date.
- **Catalog** (read-only, loaded from JSON files in `src/catalog/data/`): every entry has an id, name, edition and a source. The source is a record, stored once in `sources.json`, with its name, license, URL and attribution text; an entry whose source is missing or has no license fails validation. The entry shapes are in `src/catalog/types.ts`. So far: armor (the SRD Armor table and the shield: category, base AC, how much Dexterity applies, Strength requirement), species (sizes, speed, darkvision, traits as name and text, plus the two effects that change numbers: the Dwarf's HP per level and the Human's free skill), backgrounds (three ability options, feat, two skills, tool, equipment), and classes (hit die, saves, skill choices, proficiencies, starting equipment packages that name any armor and shield, subclass level, and level 1 spellcasting numbers). The character record stores the chosen package id, not the armor; armor and shield follow from it. Spells (339 SRD entries, with the classes whose lists include them) are in the catalog and the chosen ones are saved in the character record. Not yet modeled: species choices that change numbers (for example the Wood Elf's 35-foot speed), class features, subclasses, spells, and numbers beyond level 1.
- **Roll history:** session state only for now (see Provisional).

### Interaction loop

How User input or other events lead to changes in state and then to what the User sees, hears, or receives.

1. The user changes a choice or clicks a roll.
2. A choice updates the character record. A roll reads the engine's current bonus and adds a result to the history.
3. The engine recomputes every derived number from the record and the catalog.
4. The sheet re-renders, and the record is saved to the browser.

### Visual and content rules

The shared rules that establish the art style and keep the presentation consistent, such as branding, layout, color, type, motion, sound, and asset conventions.

- **Branding:** Sheetforge, as described in `pitch.md`: dark steel-gray backgrounds, ember orange for rolls and key actions, cool blue as a secondary highlight, a sturdy sans for headings and a plain sans for forms. Draft logo files are in `branding/`. Exact color and type values are decided when the first screens are built and recorded here.
- **Layout:** abilities and key numbers always visible, then saves, skills and the detail areas. Information grouping follows the reference sheet; the styling does not.
- **Credits on the site:** the SRD attribution text from `research.md` appears in the app, once per edition used.

### Structure rules

The conventions that keep the system lean: how files and code are organized, where new features belong, and the general rules that handle cases by design instead of one-off fixes.

- **Folders:** `catalog` (JSON files, loader, validator), `rules` (one module per edition), `engine` (calculation), `storage`, and `ui` (React). Tests sit next to the engine.
- **Edition differences live only in the rules modules.** Nothing else checks which edition a character uses.
- **Content lives in JSON, never in code.** Adding a species, class or background means adding a catalog entry, not changing the engine.
- **No UI code in the engine** and no calculation in the UI. The UI only displays what the engine returns.
- **Every catalog entry carries its source and license.** An entry without them fails validation.

### Decisions and changes

Consequential structural decisions, the alternatives considered, and why you chose as you did, including later changes to the structure.

**Nov 9: one shared character model with per-edition rules modules.**
- Decision: a character stores its edition (2014 or 2024). Small edition-specific modules compute the differences, for example where ability score bonuses come from (species in 2014, background in 2024). Everything else is shared.
- Alternative: two separate models. Simpler at first, but it duplicates code and doubles the work for homebrew entries.
- Why: homebrew species and subclasses must work in both editions, and the pitch names the two-edition data model as the main technical challenge.

**Nov 9: catalog data lives in static JSON files in the repo.**
- Decision: one catalog per edition. Each entry is tagged with its source and license. Homebrew content packs use the same format, so the loader handles SRD and homebrew entries identically.
- Alternative: typed data in TypeScript files. Better type checking, but harder for users to write packs by hand.
- Why: users must be able to author and share packs, and the site stays fully static. Entries are validated when loaded, since JSON isn't type checked.

**Nov 30: content packs, import and export only; then the basic subclasses.**
- Decision: the homebrew creator is delivered as content-pack files that players load, download and remove, with no in-page form; the SRD's 12 subclasses follow as a separate step.
- Why: one week is left. The pack loader reuses the validators that already check the SRD data, so bad packs are refused by rules that are already tested, and the page work is small. A form for writing entries comes later if time allows.

**Nov 16: levels 1 to 20.**
- Decision: all 20 levels for all twelve classes, fixed-average hit points, ability points only for the level 4 improvement, and the SRD's one subclass per class at level 3.
- Why: levels are the main reason to use a builder, and the engine reads each class's SRD table instead of special-casing levels, so adding all 20 costs data, not code. Spell numbers were folded into the first step because the same table row holds them; splitting them would have left casters wrong above level 1.

**Nov 9: all twelve classes at level 1, 2024 rules only.**
- Decision: the nine other SRD classes are added at level 1. The 2014 rules (the pitch's "second edition") are deferred; the shared model with an `edition` field on every entry stays, so they can be added later. See research.md, Scope changes.
- Why: the project is behind the pitch's schedule, and more classes make the one edition useful sooner.

**Nov 9: sheet scope in three groups.**
- Core (MVP): header (name, species, class, level), six abilities, proficiency bonus, speed, initiative, AC, HP (current, max, temp), saves, skills, passive scores, senses, proficiencies, and click-to-roll on skills and saves.
- Next: Actions (weapon attacks, with equipped gear affecting to-hit and AC), Features & Traits, Inventory.
- Later or stretch: rests and limited-use tracking, Defenses and Conditions, Background and Notes.
- Spells (changed later on Nov 9): all spell information sits on the Spells tab, and the tab is needed for Paladin and Sorcerer. Picking spells while building is in the MVP (decided later on Nov 9).
- Reference: a D&D Beyond sheet screenshot, used only for what information goes where. Its look is not copied; Sheetforge keeps its own visual identity.

**Nov 9: calculation engine is a pure-function layer.**
- Decision: character data in, derived numbers out, with no UI code. React only displays the results.
- Why: hand-calculated test characters become plain automated tests, and both editions share the same checks.

**Nov 9: characters save to browser localStorage.**
- Decision: localStorage for the MVP, with JSON export and import as the backup. Move to IndexedDB only if a limit is hit.
- Why: simplest option, no accounts, and each character is small.

**Nov 9: MVP covers three or four classes; the rest follow in Phase 3.**
- Decision: start with one martial, one half-caster and one full caster to prove the model, then add the rest of the 12 SRD classes.
- Classes: Fighter (martial), Paladin (half-caster), Sorcerer (full caster). The 2024 rules come first; 2014 is added in Phase 3.

**Nov 9: characters stay editable through the builder.**
- Decision: a saved character can be reopened in the builder and any choice changed, including spells. Nothing is locked after creation.
- Why: players change their minds, and the 2024 rules let spellcasters swap prepared spells after a rest, so locking spells at creation would not match the rules.
- Consequence: the character record stores choices, not results, and one rule clears invalid choices when an edit makes them invalid (see item 8 under Behavior and acceptance checks).
