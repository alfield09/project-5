// Display names shared by the screens.
import type { ContentPack } from '../catalog/pack'
import type { Catalog, Spell } from '../catalog/types'
import type { Ability } from '../engine/abilityScores'

export const ABILITY_NAMES: Record<Ability, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
}

/** A modifier with its sign, for example +3, +0 or -1. */
export function formatModifier(modifier: number): string {
  return modifier >= 0 ? `+${modifier}` : `${modifier}`
}

/** "Cantrip" or "Level 1", for spell labels. */
export function levelLabel(spell: Spell): string {
  return spell.level === 0 ? 'Cantrip' : `Level ${spell.level}`
}

/** "level 1 spells" while the highest spell level is 1, otherwise "level 1+ spells" (the class has slots of several levels). */
export function leveledSpellsLabel(maxSpellLevel: number): string {
  return maxSpellLevel <= 1 ? 'level 1 spells' : 'level 1+ spells'
}

const SRD_SOURCE = 'srd-5.2.1'

/** A species or background name for a list: plain for the SRD's, followed by the pack's name for a pack's. */
export function entryLabel(entry: { name: string; source: string }, catalog: Catalog): string {
  if (entry.source === SRD_SOURCE) return entry.name
  return `${entry.name} (${catalog.sources.find((source) => source.id === entry.source)?.name ?? entry.source})`
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** "2 species, 1 background, 3 spells", leaving out the kinds the pack does not have. */
export function describePack(pack: ContentPack): string {
  const parts = [
    pack.species.length > 0 && `${pack.species.length} species`,
    pack.backgrounds.length > 0 && plural(pack.backgrounds.length, 'background'),
    pack.spells.length > 0 && plural(pack.spells.length, 'spell'),
    pack.subclasses.length > 0 && `${pack.subclasses.length} ${pack.subclasses.length === 1 ? 'subclass' : 'subclasses'}`,
  ]
  return parts.filter(Boolean).join(', ')
}

/**
 * One-line summaries of the weapon mastery properties, shown on the Attacks tab. These are short paraphrases for quick
 * reference, not the SRD's wording; the full text is in the SRD 5.2.1 "Mastery Properties". The Developer checks them against the PDF.
 */
export const MASTERY_SUMMARY: Record<string, string> = {
  Cleave: 'After a melee hit, you can attack a second creature within 5 feet of the first (once per turn; no ability modifier on that damage).',
  Graze: 'When you miss, the target still takes damage equal to the ability modifier you attacked with.',
  Nick: 'The extra attack from the Light property can be part of the Attack action instead of a Bonus Action (once per turn).',
  Push: 'When you hit, you can push a Large or smaller target up to 10 feet straight away from you.',
  Sap: 'When you hit, the target has Disadvantage on its next attack roll before the start of your next turn.',
  Slow: "When you hit and deal damage, you can reduce the target's Speed by 10 feet until the start of your next turn.",
  Topple: 'When you hit, the target must succeed on a Constitution save (DC 8 + the ability modifier you attacked with + your Proficiency Bonus) or be Prone.',
  Vex: 'When you hit and deal damage, you have Advantage on your next attack roll against that target before the end of your next turn.',
}

/** "Two-handed" for the property id "two-handed", for display. */
export function propertyLabel(property: string): string {
  return property.charAt(0).toUpperCase() + property.slice(1)
}
