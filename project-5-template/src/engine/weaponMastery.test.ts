import { describe, expect, test } from 'vitest'
import { catalog } from '../catalog/load'
import { attackRows } from './attacks'
import type { Character } from './character'
import { deriveCharacter } from './derive'
import { reconcileCharacter } from './reconcile'
import { masteryLimit, masteryOptions } from './weaponMastery'

const classOf = (id: string) => catalog.classes.find((entry) => entry.id === id)
const idsOf = (classId: string) => masteryOptions(classOf(classId), undefined, catalog, '2024').map((weapon) => weapon.id)

describe('masteryLimit', () => {
  test('the Fighter and Barbarian read their level table column', () => {
    expect([1, 3, 4, 9, 10, 15, 16, 20].map((level) => masteryLimit(classOf('fighter'), level))).toEqual([3, 3, 4, 4, 5, 5, 6, 6])
    expect([1, 3, 4, 9, 10, 20].map((level) => masteryLimit(classOf('barbarian'), level))).toEqual([2, 2, 3, 3, 4, 4])
  })

  test('the Paladin, Ranger and Rogue always master two kinds', () => {
    for (const id of ['paladin', 'ranger', 'rogue']) expect([1, 10, 20].map((level) => masteryLimit(classOf(id), level)), id).toEqual([2, 2, 2])
  })

  test('a class without the feature, or no class, has none', () => {
    expect(masteryLimit(classOf('wizard'), 5)).toBe(0)
    expect(masteryLimit(classOf('monk'), 5)).toBe(0)
    expect(masteryLimit(undefined, 1)).toBe(0)
  })
})

describe('masteryOptions', () => {
  test('the Fighter may pick any of the 36 weapons', () => {
    expect(idsOf('fighter')).toHaveLength(36)
  })

  test('the Barbarian may pick only melee weapons', () => {
    const ids = idsOf('barbarian')
    expect(ids).toContain('greataxe')
    expect(ids).toContain('javelin') // thrown, but a melee weapon
    expect(ids).not.toContain('longbow')
    expect(ids).not.toContain('dart')
    expect(ids).toHaveLength(catalog.weapons.filter((weapon) => weapon.kind === 'melee').length)
  })

  test('the Rogue may pick only weapons it is trained with: Simple, and Martial with Finesse or Light', () => {
    const ids = idsOf('rogue')
    expect(ids).toContain('rapier') // finesse
    expect(ids).toContain('hand-crossbow') // light
    expect(ids).toContain('dagger')
    expect(ids).not.toContain('greatsword')
    expect(ids).not.toContain('longbow')
  })

  test('a class without the feature has no options', () => {
    expect(idsOf('wizard')).toEqual([])
  })
})

describe('reconcileCharacter: weapon mastery picks', () => {
  const fighter: Character = {
    edition: '2024',
    level: 1,
    classId: 'fighter',
    baseScores: {},
    classSkills: [],
    speciesSkills: [],
    masteredWeaponIds: ['greatsword', 'longbow', 'rapier'],
  }

  test('keeps picks up to the level limit', () => {
    const { character, removed } = reconcileCharacter(fighter, catalog)
    expect(character.masteredWeaponIds).toEqual(['greatsword', 'longbow', 'rapier'])
    expect(removed).toEqual([])
  })

  test('clears the picks over the limit, naming them, when the level drops', () => {
    const level4 = { ...fighter, level: 4, masteredWeaponIds: ['greatsword', 'longbow', 'rapier', 'flail'] }
    expect(reconcileCharacter(level4, catalog).removed).toEqual([])
    const { character, removed } = reconcileCharacter({ ...level4, level: 3 }, catalog)
    expect(character.masteredWeaponIds).toEqual(['greatsword', 'longbow', 'rapier'])
    expect(removed).toEqual(['weapon mastery picks no longer available: Flail'])
  })

  test('clears a ranged weapon for the Barbarian, and weapons the Rogue is not trained with', () => {
    const barbarian = reconcileCharacter({ ...fighter, classId: 'barbarian' }, catalog)
    expect(barbarian.character.masteredWeaponIds).toEqual(['greatsword', 'rapier'])
    expect(barbarian.removed).toEqual(['weapon mastery picks no longer available: Longbow'])
    const rogue = reconcileCharacter({ ...fighter, classId: 'rogue' }, catalog)
    expect(rogue.character.masteredWeaponIds).toEqual(['rapier'])
    expect(rogue.removed).toEqual(['weapon mastery picks no longer available: Greatsword, Longbow'])
  })

  test('clears every pick when the class has no Weapon Mastery', () => {
    const { character, removed } = reconcileCharacter({ ...fighter, classId: 'wizard' }, catalog)
    expect(character.masteredWeaponIds).toEqual([])
    expect(removed).toEqual(['weapon mastery picks no longer available: Greatsword, Longbow, Rapier'])
  })

  test('clears an id the catalog does not have, and repeats', () => {
    const { character, removed } = reconcileCharacter({ ...fighter, masteredWeaponIds: ['greatsword', 'greatsword', 'vorpal-blade'] }, catalog)
    expect(character.masteredWeaponIds).toEqual(['greatsword'])
    expect(removed).toEqual(['weapon mastery picks no longer available: Greatsword, vorpal-blade'])
  })
})

describe('attackRows: weapon mastery', () => {
  const fighter: Character = {
    edition: '2024',
    level: 1,
    speciesId: 'dwarf',
    backgroundId: 'soldier',
    classId: 'fighter',
    baseScores: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
    backgroundBonus: { plusTwo: 'str', plusOne: 'con' },
    classSkills: ['Perception', 'Survival'],
    speciesSkills: [],
    equipmentOptionId: 'A',
    masteredWeaponIds: ['greatsword'],
  }
  const derived = (() => {
    const result = deriveCharacter(fighter, catalog)
    if (!result.ok) throw new Error(result.problems.join(', '))
    return result.derived
  })()

  test('marks the picked weapons as mastered, and the others not', () => {
    const rows = attackRows(fighter, catalog, derived)
    expect(rows.find((row) => row.id === 'greatsword')).toMatchObject({ mastery: 'Graze', mastered: true })
    expect(rows.find((row) => row.id === 'flail')).toMatchObject({ mastery: 'Sap', mastered: false })
    expect(rows.find((row) => row.id === 'unarmed-strike')?.mastery).toBeUndefined()
  })

  test('a class without Weapon Mastery shows no mastery at all', () => {
    // The Fighter's numbers with the Monk's class: the Monk has no Weapon Mastery.
    const monk: Character = { ...fighter, classId: 'monk', equipmentOptionId: 'A', masteredWeaponIds: ['spear'] }
    const spear = attackRows(monk, catalog, derived).find((row) => row.id === 'spear')
    expect(spear).toBeDefined()
    expect(spear?.mastery).toBeUndefined()
    expect(spear?.mastered).toBeUndefined()
  })
})
