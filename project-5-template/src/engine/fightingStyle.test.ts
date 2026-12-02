import { describe, expect, test } from 'vitest'
import { catalog } from '../catalog/load'
import { attackRows } from './attacks'
import type { Character } from './character'
import { activeFightingStyle } from './classOptions'
import { deriveCharacter } from './derive'
import { reconcileCharacter } from './reconcile'

// A Dwarf Soldier Fighter: Strength 17 (+3), Dexterity 13 (+1), proficiency +2, package A (Chain Mail, no Shield).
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
}

function derive(character: Character) {
  const result = deriveCharacter(character, catalog)
  if (!result.ok) throw new Error(result.problems.join(', '))
  return result.derived
}
const rowsFor = (character: Character) => attackRows(character, catalog, derive(character))
const rowOf = (character: Character, id: string) => {
  const row = rowsFor(character).find((entry) => entry.id === id)
  if (row === undefined) throw new Error(`no row for ${id}`)
  return row
}

describe('activeFightingStyle', () => {
  test('the Fighter has the style it chose from level 1', () => {
    expect(activeFightingStyle({ ...fighter, fightingStyleId: 'archery' }, catalog)?.name).toBe('Archery')
    expect(activeFightingStyle(fighter, catalog)).toBeUndefined() // none chosen
  })

  test('the Paladin and Ranger have it only from level 2', () => {
    for (const classId of ['paladin', 'ranger']) {
      const character = { ...fighter, classId, fightingStyleId: 'defense' }
      expect(activeFightingStyle({ ...character, level: 1 }, catalog), classId).toBeUndefined()
      expect(activeFightingStyle({ ...character, level: 2 }, catalog)?.name, classId).toBe('Defense')
    }
  })

  test('a class without Fighting Style, or an unknown style, has none', () => {
    expect(activeFightingStyle({ ...fighter, classId: 'wizard', fightingStyleId: 'archery' }, catalog)).toBeUndefined()
    expect(activeFightingStyle({ ...fighter, fightingStyleId: 'dueling' }, catalog)).toBeUndefined()
  })
})

describe('reconcileCharacter: the Fighting Style', () => {
  test('a style the class has is kept', () => {
    const { character, removed } = reconcileCharacter({ ...fighter, fightingStyleId: 'archery' }, catalog)
    expect(character.fightingStyleId).toBe('archery')
    expect(removed).toEqual([])
  })

  test('is cleared, and named, when the Paladin is below level 2', () => {
    const { character, removed } = reconcileCharacter({ ...fighter, classId: 'paladin', fightingStyleId: 'defense' }, catalog)
    expect(character.fightingStyleId).toBeUndefined()
    expect(removed).toContain('the Fighting Style "Defense", which the character does not have') // the Fighter's class skills go too
  })

  test('is cleared when the class changes to one without it, and for an unknown id', () => {
    expect(reconcileCharacter({ ...fighter, classId: 'wizard', fightingStyleId: 'archery' }, catalog).character.fightingStyleId).toBeUndefined()
    const unknown = reconcileCharacter({ ...fighter, fightingStyleId: 'dueling' }, catalog)
    expect(unknown.character.fightingStyleId).toBeUndefined()
    expect(unknown.removed).toEqual(['the Fighting Style "dueling", which the character does not have'])
  })
})

describe('Defense', () => {
  test('adds 1 to Armor Class while wearing armor', () => {
    const base = derive(fighter).armorClass // Chain Mail: 16
    expect(base).toBe(16)
    expect(derive({ ...fighter, fightingStyleId: 'defense' }).armorClass).toBe(17)
  })

  test('adds nothing without armor, and other styles add nothing to Armor Class', () => {
    const noArmor = { ...fighter, equipmentOptionId: 'C' } // 155 GP: no armor
    expect(derive({ ...noArmor, fightingStyleId: 'defense' }).armorClass).toBe(derive(noArmor).armorClass)
    expect(derive({ ...fighter, fightingStyleId: 'archery' }).armorClass).toBe(16)
  })

  test('does not apply to a Paladin below level 2', () => {
    const paladin: Character = { ...fighter, classId: 'paladin', classSkills: ['Athletics', 'Intimidation'] }
    expect(derive({ ...paladin, fightingStyleId: 'defense' }).armorClass).toBe(derive(paladin).armorClass)
    expect(derive({ ...paladin, level: 2, fightingStyleId: 'defense' }).armorClass).toBe(derive({ ...paladin, level: 2 }).armorClass + 1)
  })
})

describe('Archery', () => {
  const withArchery = { ...fighter, fightingStyleId: 'archery', weaponIds: ['longbow', 'dart', 'javelin'] }
  const without = { ...fighter, weaponIds: ['longbow', 'dart', 'javelin'] }

  test('adds 2 to attack rolls with ranged weapons', () => {
    expect(rowOf(without, 'longbow').attackBonus).toBe(3) // Dex +1, proficiency +2
    expect(rowOf(withArchery, 'longbow').attackBonus).toBe(5)
    expect(rowOf(withArchery, 'dart')).toMatchObject({ kind: 'ranged', ability: 'str', attackBonus: 7 }) // Finesse takes Strength +3, plus proficiency 2 and Archery 2
  })

  test('does not add to melee weapons, even a thrown one, or to damage', () => {
    expect(rowOf(withArchery, 'javelin').attackBonus).toBe(rowOf(without, 'javelin').attackBonus)
    expect(rowOf(withArchery, 'longbow').damage).toBe(rowOf(without, 'longbow').damage)
    expect(rowOf(withArchery, 'greatsword').attackBonus).toBe(rowOf(without, 'greatsword').attackBonus)
  })
})

describe('Great Weapon Fighting and Two-Weapon Fighting notes', () => {
  const gwf = { ...fighter, fightingStyleId: 'great-weapon-fighting', weaponIds: ['longsword', 'longbow', 'dagger'] }
  const twf = { ...fighter, fightingStyleId: 'two-weapon-fighting', weaponIds: ['scimitar', 'dagger', 'longsword'] }

  test('Great Weapon Fighting is noted on melee Two-Handed and Versatile weapons only', () => {
    expect(rowOf(gwf, 'greatsword').notes?.[0]).toMatch(/^Great Weapon Fighting/) // two-handed
    expect(rowOf(gwf, 'longsword').notes?.[0]).toMatch(/^Great Weapon Fighting/) // versatile
    expect(rowOf(gwf, 'flail').notes).toBeUndefined() // one-handed
    expect(rowOf(gwf, 'longbow').notes).toBeUndefined() // two-handed, but ranged
    expect(rowOf(gwf, 'dagger').notes).toBeUndefined()
  })

  test('Two-Weapon Fighting is noted on Light weapons only', () => {
    expect(rowOf(twf, 'scimitar').notes?.[0]).toMatch(/^Two-Weapon Fighting/)
    expect(rowOf(twf, 'dagger').notes?.[0]).toMatch(/^Two-Weapon Fighting/)
    expect(rowOf(twf, 'longsword').notes).toBeUndefined()
    expect(rowOf(twf, 'unarmed-strike').notes).toBeUndefined()
  })

  test('the notes do not change the numbers', () => {
    expect(rowOf(gwf, 'greatsword')).toMatchObject({ attackBonus: 5, damage: '2d6+3' })
  })

  test('a custom weapon gets a note from its properties', () => {
    const custom = { ...twf, customWeapons: [{ id: 'custom-1', name: 'Fang', category: 'simple' as const, kind: 'melee' as const, damage: '1d4', damageType: 'piercing', properties: ['light' as const] }] }
    expect(rowOf(custom, 'custom-1').notes?.[0]).toMatch(/^Two-Weapon Fighting/)
  })

  test('no style chosen, no notes', () => {
    expect(rowsFor({ ...fighter, weaponIds: ['dagger'] }).every((row) => row.notes === undefined)).toBe(true)
  })
})
