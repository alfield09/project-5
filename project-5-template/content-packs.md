# Content packs

A content pack is a JSON file that adds your own **species**, **backgrounds** and **spells** to Sheetforge. Load it with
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
  "spells": [ ... ]
}
```

- `app`, `kind` and `version` must be exactly as shown.
- `pack` says who the pack is from and under what license. `id`, `name`, `license`, `url` and `attribution` are required;
  `author` is optional. The attribution is shown in the page's credits and on the printed sheet while the pack is loaded.
  Only share content you have the right to share, and put the credit the license asks for in `attribution`.
- The `id` of the pack uses lowercase letters, digits and dashes, up to 40 characters. Loading a pack with the same id as
  one you already have **replaces** it, so you can edit your file and load it again.
- Each of `species`, `backgrounds` and `spells` is optional. A pack needs at least one usable entry.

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

An entry that is not valid is **skipped**, and the message after loading names it and says why. The rest of the pack
still loads.

## Limits

A pack file can be up to 1 MB and hold up to 500 entries, and one entry up to 30,000 characters. Pack text is only ever
shown as plain text. Anything in the file that is not listed above is ignored.

## Not supported yet

Classes, subclasses, armor, tools and invocations cannot be in a pack yet. A character file does not carry the packs it
uses: to open a character that uses pack content on another device, load the pack there too. If a pack is missing or
removed, the choices that used it are cleared, with a notice.
