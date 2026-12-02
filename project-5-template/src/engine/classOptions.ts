// Small lookups for the choices a class can have at level 1. Pure functions, no UI code.
import type { Catalog, ClassEntry, ClassOrder, Feat, Subclass } from '../catalog/types'
import type { Character } from './character'
import { SKILLS } from './skills'

/** The Cleric's Divine Order or the Druid's Primal Order the player picked, if the class has one and it is valid. */
export function chosenOrder(classEntry: ClassEntry | undefined, orderId: string | undefined): ClassOrder | undefined {
  return classEntry?.order?.options.find((option) => option.id === orderId)
}

/** The subclass the character has: a valid one, from the class's subclass level on. Otherwise undefined. */
export function activeSubclass(character: Character, catalog: Catalog): Subclass | undefined {
  const classEntry = catalog.classes.find((entry) => entry.id === character.classId && entry.edition === character.edition)
  if (classEntry === undefined || character.level < classEntry.subclassLevel) return undefined
  return classEntry.subclasses?.find((subclass) => subclass.id === character.subclassId)
}

/** The Fighting Style feat the character has: a valid one, from the level the class gains Fighting Style. Otherwise undefined. */
export function activeFightingStyle(character: Character, catalog: Catalog): Feat | undefined {
  const classEntry = catalog.classes.find((entry) => entry.id === character.classId && entry.edition === character.edition)
  if (classEntry?.fightingStyle === undefined || character.level < classEntry.fightingStyle.level) return undefined
  return catalog.feats.find((feat) => feat.id === character.fightingStyleId && feat.edition === character.edition && feat.category === 'fighting-style')
}

/** The skills the background, the class picks and the species picks make proficient: not counting a subclass's. */
export function baseProficientSkillNames(character: Character, catalog: Catalog): string[] {
  const background = catalog.backgrounds.find((entry) => entry.id === character.backgroundId && entry.edition === character.edition)
  const all = new Set([...(background?.skillProficiencies ?? []), ...character.classSkills, ...character.speciesSkills])
  return SKILLS.map((skill) => skill.name).filter((name) => all.has(name))
}

/**
 * Every skill the character is proficient in: the background's two, the class skills picked, the species skills picked,
 * and the skills a subclass gives (College of Lore). In the order of the skill list. A skill granted twice counts once.
 */
export function proficientSkillNames(character: Character, catalog: Catalog): string[] {
  const subclassSkills = activeSubclass(character, catalog)?.bonusSkills === undefined ? [] : (character.subclassSkills ?? [])
  const all = new Set([...baseProficientSkillNames(character, catalog), ...subclassSkills])
  return SKILLS.map((skill) => skill.name).filter((name) => all.has(name))
}
