# Content packs

A content pack is a JSON file that adds your own **species**, **backgrounds**, **spells** and **subclasses** to Sheetforge. Load it with
"Load a content pack" in the builder. Your entries then appear in the lists, marked with the pack's name. Packs are
stored in your browser only, and you can remove them at any time.

The quickest way to start is the **Download an example pack** button: it gives you a small working pack to edit.

## What goes in the file

```json
{
  "app": "sheetforge",
  "kind": "content-pack",
  "version": 1,
  "pack": {
    "id": "my-pack",
    "name": "My Pack",
    "author": "Your name",
    "license": "CC-BY-4.0",
    "url": "https://example.com/my-pack",
    "attribution": "Text that credits the people whose work this is, as the license requires."
  },
  "species": [ ... ],
  "backgrounds": [ ... ],
  "spells": [ ... ],
  "subclasses": [ ... ]
}
```

- `app`, `kind` and `version` must be exactly as shown.
- `pack` says who the pack is from and under what license. `id`, `name`, `license`, `url` and `attribution` are required;
  `author` is optional. The attribution is shown in the page's credits and on the printed sheet while the pack is loaded.
  Only share content you have the right to share, and put the credit the license asks for in `attribution`.
- The `id` of the pack uses lowercase letters, digits and dashes, up to 40 characters. Loading a pack with the same id as
  one you already have **replaces** it, so you can edit your file and load it again.
- Each of `species`, `backgrounds`, `spells` and `subclasses` is optional. A pack needs at least one usable entry.

## Entries

Every entry has an `id` (lowercase letters, digits and dashes, up to 60 characters) and a `name`. Sheetforge prefixes
each id with the pack's id (for example `my-pack/moon-elf`), so an entry can never replace one from the SRD or from
another pack. Every entry is shown as belonging to its pack.

**Species**: `creatureType`, `sizes` (a list), `speed` (feet), `traits` (a list of `{ "name", "text" }`). Optional:
`darkvision` (feet), `hitPointBonusPerLevel`, `freeSkillChoices` (skills of the player's choice, like the Human's).

**Backgrounds**: `abilityScores` (exactly three of `str`, `dex`, `con`, `int`, `wis`, `cha`), `feat`,
`skillProficiencies` (exactly two skill names, spelled as on the sheet, for example "Sleight of Hand"),
`toolProficiency`, `equipment`.

**Spells**: `level` (0 to 9), `school`, `classes` (a list of class ids such as `"wizard"` or `"cleric"`; a spell is offered
to the classes it names), `castingTime`, `range`, `components`, `duration`, `description` (paragraphs separated by line
breaks). If the description says a creature "makes a Dexterity saving throw" or the spell needs a "spell attack",
the sheet adds the save DC and the attack button as it does for SRD spells.

**Subclasses**: `class` (the id of the class it is added to: `barbarian`, `bard`, `cleric`, `druid`, `fighter`, `monk`,
`paladin`, `ranger`, `rogue`, `sorcerer`, `warlock` or `wizard`), `name`, `description` (a short tagline on the first line,
then any paragraphs), and `features`, a list of `{ "level", "name", "text" }`. The first feature level must be the class's
subclass level (3 for every SRD class), and the levels run up to 20. The subclass appears next to the SRD one in that class's
subclass list from level 3, and the player must choose one, as for the SRD subclasses. A feature is shown on the sheet with
its text; the sheet does not apply its effect, except for these four optional effects, which it does calculate:

- `hitPointBonus`: `{ "base": 3, "perLevelAfter": 1 }` adds `base` to the Hit Point maximum at the subclass level and
  `perLevelAfter` for each level after (Draconic Sorcery's Draconic Resilience).
- `unarmoredDefense`: `{ "ability": "cha", "shieldAllowed": true }` sets armor class with no armor worn to
  10 + Dexterity + that ability, when that is better than 10 + Dexterity.
- `bonusSkills`: `{ "count": 3 }` lets the player choose that many skills they are not yet proficient in (College of Lore).
- `alwaysPrepared`: `[ { "level": 3, "spells": ["aid", "bless"] } ]` lists spells that are always prepared once the class
  reaches each level. They do not count against the class's prepared spells, and appear on the Spells tab. Name an SRD spell by
  its id (lowercase, dashes: `cure-wounds`) or a spell of the same pack by the id you gave it; if both exist, the pack's wins.
  A subclass that names a spell that does not exist is skipped.

The example pack has a Cleric subclass, "Lantern Domain", that uses the last two.

An entry that is not valid is **skipped**, and the message after loading names it and says why. The rest of the pack
still loads.

## Limits

A pack file can be up to 1 MB and hold up to 500 entries, and one entry up to 30,000 characters. Pack text is only ever
shown as plain text. Anything in the file that is not listed above is ignored.

## Not supported yet

Classes, armor, tools and invocations cannot be in a pack yet, and a subclass cannot add features that change numbers other than the four effects above. A character file does not carry the packs it
uses: to open a character that uses pack content on another device, load the pack there too. If a pack is missing or
removed, the choices that used it are cleared, with a notice.
