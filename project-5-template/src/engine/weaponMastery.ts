// Weapon Mastery (SRD "Weapon Mastery"): how many weapon kinds a class lets the character master, and which ones it may pick.
// Pure functions, shared by reconcile (to keep the picks valid), the builder step and the Attacks tab.
import type { Catalog, ClassEntry, ClassOrder, Weapon } from '../catalog/types'
import { isProficient, weaponTraining } from './weaponTraining'

/** How many kinds of weapons the class lets the character master at this level: 0 for a class without the feature. */
export function masteryLimit(classEntry: ClassEntry | undefined, level: number): number {
  const rule = classEntry?.weaponMastery
  if (classEntry === undefined || rule === undefined) return 0
  if (rule.column === undefined) return rule.count
  const fromTable = Number(classEntry.levels[level - 1]?.columns[rule.column])
  return Number.isInteger(fromTable) ? fromTable : rule.count
}

/** The weapons the character may pick for mastery: ones the class is trained with, and melee only for a class that says so. */
export function masteryOptions(classEntry: ClassEntry | undefined, order: ClassOrder | undefined, catalog: Catalog, edition: string): Weapon[] {
  const rule = classEntry?.weaponMastery
  if (classEntry === undefined || rule === undefined) return []
  const training = weaponTraining(classEntry, order)
  return catalog.weapons.filter(
    (weapon) => weapon.edition === edition && (!rule.meleeOnly || weapon.kind === 'melee') && isProficient(training, weapon.category, weapon.properties),
  )
}
