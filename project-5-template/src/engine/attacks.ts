// The weapons a character carries and their attack and damage numbers (SRD 5.2.1, "Weapons" and the Monk's Martial Arts).
// A pure calculation from the character record, the catalog and the numbers already derived (modifiers, proficiency, training).
import type { Catalog, Feat, Weapon, WeaponProperty } from '../catalog/types'
import type { Ability } from './abilityScores'
import { activeFightingStyle } from './classOptions'
import { masteryLimit } from './weaponMastery'
import { isProficient } from './weaponTraining'
import { DAMAGE_PATTERN, MAX_CUSTOM_WEAPONS, MAX_MAGIC_BONUS, MAX_NAME_LENGTH, type Character, type CustomWeapon, type Derived } from './character'

export type WeaponSource = 'package' | 'added' | 'custom' | 'unarmed'

/** One line of the Attacks tab: a weapon and what it does for this character. */
export interface AttackRow {
  id: string
  name: string
  source: WeaponSource // where it came from: the starting package, picked from the catalog, entered by hand, or the Unarmed Strike
  count: number // how many the package gives; 1 for the others
  kind: 'melee' | 'ranged'
  ability: Ability // the ability whose modifier the attack and damage use
  proficient: boolean // false: the class is not trained with this weapon, so the attack lacks the proficiency bonus
  attackBonus: number
  damage: string // for example "1d8+3"
  versatileDamage?: string // the two-handed damage of a Versatile weapon, with the same modifier
  damageType: string
  properties: WeaponProperty[]
  range?: { normal: number; long: number }
  mastery?: string // the weapon mastery property, for a catalog weapon of a class that has Weapon Mastery
  mastered?: boolean // true if the character picked this weapon for mastery, so the property can be used
  notes?: string[] // reminders from the Fighting Style that apply to this weapon (Great Weapon Fighting, Two-Weapon Fighting)
  magicBonus?: number
}

const isFlat = (damage: string) => /^\d+$/.test(damage)

/** Average of "NdM" dice, to tell which of two damage dice is bigger. A flat number is its own average. */
function averageDamage(damage: string): number {
  if (isFlat(damage)) return Number(damage)
  const [count, sides] = damage.split('d').map(Number)
  return (count * (sides + 1)) / 2
}

/** The damage as the sheet shows it: dice plus the modifier ("1d8+3", "2d6-1", "1d6"); a flat number is added up ("1" + 3 = "4"). */
export function damageText(damage: string, modifier: number): string {
  if (isFlat(damage)) return String(Math.max(0, Number(damage) + modifier))
  if (modifier === 0) return damage
  return `${damage}${modifier > 0 ? '+' : '-'}${Math.abs(modifier)}`
}

/** The weapon a row is built from: a catalog weapon or a hand-entered one, reduced to what the calculation reads. */
interface WeaponSpec {
  id: string
  name: string
  category: 'simple' | 'martial'
  kind: 'melee' | 'ranged'
  damage: string
  damageType: string
  properties: WeaponProperty[]
  versatileDamage?: string
  range?: { normal: number; long: number }
  mastery?: string
  magicBonus?: number
}

const fromCatalog = (weapon: Weapon): WeaponSpec => weapon
const fromCustom = (weapon: CustomWeapon): WeaponSpec => weapon

/**
 * The attack numbers for one weapon.
 * Ability: Strength for melee, Dexterity for ranged, the better of the two for Finesse. A Monk uses the better of the two
 * for Monk weapons, and may take the Martial Arts die in place of the weapon's damage when it is bigger.
 * (The Monk's other Martial Arts conditions, no armor and no Shield, are not checked: no Monk starting package has either.)
 */
/** What a row needs to know about the character beyond the weapon: the class, the weapons picked for mastery, and the Fighting Style. */
interface RowContext {
  derived: Derived
  isMonk: boolean
  masteredIds: Set<string> | undefined // set only for a class that has Weapon Mastery
  style: Feat | undefined
}

function buildRow(spec: WeaponSpec, source: WeaponSource, count: number, { derived, isMonk, masteredIds, style }: RowContext): AttackRow {
  const { modifiers, proficiencyBonus, training } = derived
  const monkWeapon = isMonk && spec.kind === 'melee' && (spec.category === 'simple' || spec.properties.includes('light'))
  const flexible = spec.properties.includes('finesse') || monkWeapon
  const ability: Ability = flexible ? (modifiers.dex > modifiers.str ? 'dex' : 'str') : spec.kind === 'ranged' ? 'dex' : 'str'

  const proficient = isProficient(training.weapons, spec.category, spec.properties)
  const magic = spec.magicBonus ?? 0
  const styleAttack = spec.kind === 'ranged' ? (style?.rangedAttackBonus ?? 0) : 0 // Archery
  const note = style?.damageNote
  const noteApplies = note !== undefined && (note.kind === undefined || note.kind === spec.kind) && note.anyProperty.some((property) => spec.properties.includes(property))
  const modifier = modifiers[ability] + magic

  // A Monk weapon's damage die can be replaced by the Martial Arts die, if that is bigger.
  const martialArts = derived.classColumns['Martial Arts']
  const swapDie = (dice: string) => (monkWeapon && martialArts !== undefined && /^\d+d\d+$/.test(martialArts) && averageDamage(martialArts) > averageDamage(dice) ? martialArts : dice)

  return {
    id: spec.id,
    name: spec.name,
    source,
    count,
    kind: spec.kind,
    ability,
    proficient,
    attackBonus: modifiers[ability] + (proficient ? proficiencyBonus : 0) + magic + styleAttack,
    damage: damageText(swapDie(spec.damage), modifier),
    ...(spec.versatileDamage === undefined ? {} : { versatileDamage: damageText(swapDie(spec.versatileDamage), modifier) }),
    damageType: spec.damageType,
    properties: spec.properties,
    ...(spec.range === undefined ? {} : { range: spec.range }),
    // The mastery property matters only to a class with Weapon Mastery (masteredIds is then set), and only on weapons picked for it.
    ...(noteApplies ? { notes: [note.text] } : {}),
    ...(spec.mastery === undefined || masteredIds === undefined ? {} : { mastery: spec.mastery, mastered: masteredIds.has(spec.id) }),
    ...(magic === 0 ? {} : { magicBonus: magic }),
  }
}

/** The Unarmed Strike: 1 + Strength bludgeoning damage, always trained; a Monk uses the Martial Arts die and the better ability. */
function unarmedRow(derived: Derived, isMonk: boolean): AttackRow {
  const { modifiers, proficiencyBonus } = derived
  const martialArts = derived.classColumns['Martial Arts']
  const ability: Ability = isMonk && modifiers.dex > modifiers.str ? 'dex' : 'str'
  const dice = isMonk && martialArts !== undefined && /^\d+d\d+$/.test(martialArts) ? martialArts : '1'
  return {
    id: 'unarmed-strike',
    name: 'Unarmed Strike',
    source: 'unarmed',
    count: 1,
    kind: 'melee',
    ability,
    proficient: true,
    attackBonus: modifiers[ability] + proficiencyBonus,
    damage: damageText(dice, modifiers[ability]),
    damageType: 'bludgeoning',
    properties: [],
  }
}

/**
 * Every row of the Attacks tab, in order: the starting package's weapons, then the weapons added from the catalog, then
 * the hand-entered ones, then the Unarmed Strike. A weapon the package already gives is listed once, even if also added.
 * Weapons the catalog no longer has are skipped.
 */
export function attackRows(character: Character, catalog: Catalog, derived: Derived): AttackRow[] {
  const weaponById = (id: string) => catalog.weapons.find((weapon) => weapon.id === id && weapon.edition === character.edition)
  const classEntry = catalog.classes.find((entry) => entry.id === character.classId && entry.edition === character.edition)
  const isMonk = classEntry?.id === 'monk'
  const masteredIds = masteryLimit(classEntry, character.level) > 0 ? new Set(character.masteredWeaponIds ?? []) : undefined
  const context: RowContext = { derived, isMonk, masteredIds, style: activeFightingStyle(character, catalog) }
  const rows: AttackRow[] = []

  const packageWeapons = classEntry?.startingEquipment.find((option) => option.id === character.equipmentOptionId)?.weapons ?? []
  for (const item of packageWeapons) {
    const weapon = weaponById(item.id)
    if (weapon !== undefined) rows.push(buildRow(fromCatalog(weapon), 'package', item.count, context))
  }
  for (const id of character.weaponIds ?? []) {
    const weapon = weaponById(id)
    if (weapon !== undefined && !rows.some((row) => row.id === id)) rows.push(buildRow(fromCatalog(weapon), 'added', 1, context))
  }
  for (const weapon of character.customWeapons ?? []) rows.push(buildRow(fromCustom(weapon), 'custom', 1, context))

  rows.push(unarmedRow(derived, isMonk))
  return rows
}

/** What the "add a custom weapon" form holds: text as typed, before it is checked. */
export interface CustomWeaponDraft {
  name: string
  category: 'simple' | 'martial'
  kind: 'melee' | 'ranged'
  damage: string
  damageType: string
  properties: WeaponProperty[]
  versatileDamage: string // used only when `properties` includes 'versatile'
  magicBonus: number // 0 for none
}

export type CustomWeaponResult = { ok: true; weapon: CustomWeapon } | { ok: false; problems: string[] }

/**
 * Check what the player typed and make the weapon, with an id not used by the weapons already entered.
 * Returns every problem at once, in plain language, so the form can list them.
 */
export function buildCustomWeapon(draft: CustomWeaponDraft, existing: CustomWeapon[]): CustomWeaponResult {
  const problems: string[] = []
  const name = draft.name.trim()
  const damage = draft.damage.trim()
  const damageType = draft.damageType.trim()
  const versatileDamage = draft.versatileDamage.trim()
  const versatile = draft.properties.includes('versatile')

  if (existing.length >= MAX_CUSTOM_WEAPONS) problems.push(`You can add up to ${MAX_CUSTOM_WEAPONS} custom weapons. Remove one first.`)
  if (name === '') problems.push('Give the weapon a name.')
  else if (name.length > MAX_NAME_LENGTH) problems.push(`The name can be at most ${MAX_NAME_LENGTH} characters.`)
  if (!DAMAGE_PATTERN.test(damage)) problems.push('Damage must be dice such as 1d8 or 2d6, or a whole number.')
  if (damageType === '') problems.push('Give the damage type, for example slashing.')
  else if (damageType.length > MAX_NAME_LENGTH) problems.push(`The damage type can be at most ${MAX_NAME_LENGTH} characters.`)
  if (versatile && !DAMAGE_PATTERN.test(versatileDamage)) problems.push('A Versatile weapon needs its two-handed damage, such as 1d10.')
  if (!Number.isInteger(draft.magicBonus) || draft.magicBonus < 0 || draft.magicBonus > MAX_MAGIC_BONUS) problems.push(`The magic bonus must be from 0 to ${MAX_MAGIC_BONUS}.`)
  if (problems.length > 0) return { ok: false, problems }

  // Ids are custom-1, custom-2 ... The next one is above the highest in use, so a removed weapon's id is never reused by accident.
  const used = existing.map((weapon) => Number(/^custom-(\d+)$/.exec(weapon.id)?.[1] ?? 0))
  return {
    ok: true,
    weapon: {
      id: `custom-${Math.max(0, ...used) + 1}`,
      name,
      category: draft.category,
      kind: draft.kind,
      damage,
      damageType,
      properties: [...draft.properties],
      ...(versatile ? { versatileDamage } : {}),
      ...(draft.magicBonus > 0 ? { magicBonus: draft.magicBonus } : {}),
    },
  }
}
