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
