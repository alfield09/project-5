// Weapon training: what the class is trained with, and whether that covers a given weapon (SRD "Weapon Proficiency").
// Shared by derive (the sheet's training list), attacks (the proficiency bonus) and weaponMastery (which weapons can be mastered).
import type { ClassEntry, ClassOrder, WeaponProperty } from '../catalog/types'

/** The weapon training the class gives, plus what the Cleric's or Druid's order adds. Each entry once. */
export function weaponTraining(classEntry: ClassEntry, order: ClassOrder | undefined): string[] {
  return [...new Set([...classEntry.weaponProficiencies, ...(order?.weaponProficiencies ?? [])])]
}

/**
 * True if the class's weapon training covers a weapon. Training reads "Simple", "Martial", or a limit such as
 * "Martial weapons that have the Finesse or Light property" (Rogue; the Monk's has only Light).
 */
export function isProficient(training: string[], category: 'simple' | 'martial', properties: WeaponProperty[]): boolean {
  if (training.includes(category === 'simple' ? 'Simple' : 'Martial')) return true
  if (category === 'simple') return false
  return training.some((entry) => {
    const limit = /^Martial weapons that have the (.+) property$/i.exec(entry)
    return limit !== null && limit[1].split(/ or /i).some((property) => properties.includes(property.trim().toLowerCase() as WeaponProperty))
  })
}
