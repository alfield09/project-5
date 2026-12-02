import { describe, expect, test } from 'vitest'
import { catalog } from '../catalog/load'
import { attackRows, buildCustomWeapon, damageText, type CustomWeaponDraft } from './attacks'
import type { Character, CustomWeapon, Derived } from './character'
import { validateCharacter } from '../storage/characterStorage'
import { deriveCharacter } from './derive'
import { isProficient } from './weaponTraining'

// A Dwarf Soldier Fighter with Strength 17 (+3), Dexterity 13 (+1) and proficiency +2, carrying starting package A.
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

function derive(character: Character): Derived {
  const result = deriveCharacter(character, catalog)
  if (!result.ok) throw new Error(`could not derive: ${result.problems.join(', ')}`)
  return result.derived
}

const rows = (character: Character, derived = derive(character)) => attackRows(character, catalog, derived)
const rowOf = (list: ReturnType<typeof rows>, id: string) => {
  const row = list.find((entry) => entry.id === id)
  if (row === undefined) throw new Error(`no row for ${id}`)
  return row
}

describe('damageText', () => {
  test('adds a positive or negative modifier to dice, and leaves dice alone at +0', () => {
    expect(damageText('1d8', 3)).toBe('1d8+3')
    expect(damageText('2d6', -1)).toBe('2d6-1')
    expect(damageText('1d6', 0)).toBe('1d6')
  })

  test('adds up a flat number, never below 0', () => {
    expect(damageText('1', 3)).toBe('4')
    expect(damageText('1', -1)).toBe('0')
    expect(damageText('1', -4)).toBe('0')
  })
})

describe('isProficient', () => {
  test('Simple and Martial training cover their whole category', () => {
    expect(isProficient(['Simple', 'Martial'], 'martial', [])).toBe(true)
    expect(isProficient(['Simple'], 'simple', [])).toBe(true)
    expect(isProficient(['Simple'], 'martial', ['versatile'])).toBe(false)
  })

  test('limited Martial training covers only weapons with the named property', () => {
    const monk = ['Simple', 'Martial weapons that have the Light property']
    const rogue = ['Simple', 'Martial weapons that have the Finesse or Light property']
    expect(isProficient(monk, 'martial', ['finesse', 'light'])).toBe(true) // shortsword
    expect(isProficient(monk, 'martial', ['finesse'])).toBe(false) // rapier
    expect(isProficient(rogue, 'martial', ['finesse'])).toBe(true) // rapier
    expect(isProficient(rogue, 'martial', ['heavy', 'two-handed'])).toBe(false) // greatsword
    expect(isProficient(rogue, 'simple', [])).toBe(true)
  })
})

describe('attackRows: a Fighter with starting package A', () => {
  const list = rows(fighter)

  test('lists the package weapons in order, then the Unarmed Strike', () => {
    expect(list.map((row) => row.id)).toEqual(['greatsword', 'flail', 'javelin', 'unarmed-strike'])
    expect(list.map((row) => row.source)).toEqual(['package', 'package', 'package', 'unarmed'])
    expect(rowOf(list, 'javelin').count).toBe(8)
  })

  test('melee weapons use Strength and add proficiency', () => {
    expect(rowOf(list, 'greatsword')).toMatchObject({ ability: 'str', proficient: true, attackBonus: 5, damage: '2d6+3', damageType: 'slashing', mastery: 'Graze' })
    expect(rowOf(list, 'flail')).toMatchObject({ attackBonus: 5, damage: '1d8+3', mastery: 'Sap' })
  })

  test('a thrown melee weapon keeps its Strength and carries its range', () => {
    expect(rowOf(list, 'javelin')).toMatchObject({ ability: 'str', kind: 'melee', attackBonus: 5, damage: '1d6+3', range: { normal: 30, long: 120 } })
  })

  test('the Unarmed Strike is 1 + Strength, always trained', () => {
    expect(rowOf(list, 'unarmed-strike')).toMatchObject({ ability: 'str', proficient: true, attackBonus: 5, damage: '4', damageType: 'bludgeoning' })
  })
})

describe('attackRows: choosing the ability', () => {
  // Strength 8 (-1), Dexterity 17 (+3).
  const nimble: Character = { ...fighter, baseScores: { str: 8, dex: 15, con: 14, int: 10, wis: 12, cha: 13 }, backgroundBonus: { plusTwo: 'dex', plusOne: 'con' }, weaponIds: ['rapier', 'longsword', 'longbow', 'dart'] }
  const list = rows(nimble)

  test('a Finesse weapon uses the better of Strength and Dexterity', () => {
    expect(rowOf(list, 'rapier')).toMatchObject({ ability: 'dex', attackBonus: 5, damage: '1d8+3' })
    expect(rowOf(list, 'dart')).toMatchObject({ ability: 'dex', kind: 'ranged', damage: '1d4+3' }) // finesse and ranged
  })

  test('a Finesse weapon uses Strength when it is the better one', () => {
    expect(rowOf(rows(fighter, derive(fighter)), 'unarmed-strike').ability).toBe('str')
    const strong: Character = { ...fighter, weaponIds: ['rapier'] }
    expect(rowOf(rows(strong), 'rapier')).toMatchObject({ ability: 'str', attackBonus: 5, damage: '1d8+3' })
  })

  test('a plain melee weapon uses Strength even when Dexterity is higher, and a negative modifier lowers damage', () => {
    expect(rowOf(list, 'longsword')).toMatchObject({ ability: 'str', attackBonus: 1, damage: '1d8-1', versatileDamage: '1d10-1' })
  })

  test('a ranged weapon uses Dexterity', () => {
    expect(rowOf(list, 'longbow')).toMatchObject({ ability: 'dex', kind: 'ranged', attackBonus: 5, damage: '1d8+3' })
  })
})

describe('attackRows: training', () => {
  test('an untrained weapon has no proficiency bonus, and is marked', () => {
    const derived = derive(fighter)
    const untrained = { ...derived, training: { ...derived.training, weapons: ['Simple'] } }
    const list = rows(fighter, untrained)
    expect(rowOf(list, 'greatsword')).toMatchObject({ proficient: false, attackBonus: 3 }) // Martial, but only Simple trained
    expect(rowOf(list, 'javelin')).toMatchObject({ proficient: true, attackBonus: 5 })
  })
})

describe('attackRows: where weapons come from', () => {
  test('changing the starting package changes the package weapons, and keeps the added ones', () => {
    const added: Character = { ...fighter, weaponIds: ['rapier'] }
    expect(rows({ ...added, equipmentOptionId: 'B' }).map((row) => row.id)).toEqual(['scimitar', 'shortsword', 'longbow', 'rapier', 'unarmed-strike'])
    expect(rows({ ...added, equipmentOptionId: 'C' }).map((row) => row.id)).toEqual(['rapier', 'unarmed-strike']) // 155 GP: no weapons
  })

  test('a weapon the package already gives is listed once, as the package weapon', () => {
    const list = rows({ ...fighter, weaponIds: ['flail', 'dagger'] })
    expect(list.filter((row) => row.id === 'flail')).toHaveLength(1)
    expect(rowOf(list, 'flail')).toMatchObject({ source: 'package', count: 1 })
    expect(rowOf(list, 'dagger').source).toBe('added')
  })

  test('a weapon id the catalog does not have is skipped', () => {
    expect(rows({ ...fighter, weaponIds: ['vorpal-blade'] }).map((row) => row.id)).toEqual(['greatsword', 'flail', 'javelin', 'unarmed-strike'])
  })

  test('with no class there is only the Unarmed Strike', () => {
    const derived = derive(fighter)
    expect(attackRows({ ...fighter, classId: undefined, equipmentOptionId: undefined }, catalog, derived).map((row) => row.id)).toEqual(['unarmed-strike'])
  })
})

describe('attackRows: custom weapons', () => {
  const flameTongue: CustomWeapon = {
    id: 'custom-1',
    name: 'Flame Tongue',
    category: 'martial',
    kind: 'melee',
    damage: '1d8',
    damageType: 'slashing',
    properties: ['versatile'],
    versatileDamage: '1d10',
    magicBonus: 2,
  }

  test('a magic bonus adds to both the attack roll and the damage', () => {
    const row = rowOf(rows({ ...fighter, customWeapons: [flameTongue] }), 'custom-1')
    expect(row).toMatchObject({ name: 'Flame Tongue', source: 'custom', attackBonus: 7, damage: '1d8+5', versatileDamage: '1d10+5', magicBonus: 2 })
    expect(row.mastery).toBeUndefined()
  })

  test('a custom weapon with no bonus has none, and its category decides training', () => {
    const plain: CustomWeapon = { ...flameTongue, magicBonus: undefined, category: 'simple', properties: [], versatileDamage: undefined }
    const derived = derive(fighter)
    const wizardLike = { ...derived, training: { ...derived.training, weapons: ['Simple'] } }
    expect(rowOf(rows({ ...fighter, customWeapons: [plain] }, wizardLike), 'custom-1')).toMatchObject({ proficient: true, attackBonus: 5, damage: '1d8+3' })
    expect(rowOf(rows({ ...fighter, customWeapons: [flameTongue] }, wizardLike), 'custom-1').proficient).toBe(false)
  })

  test('custom weapons come after the added ones and before the Unarmed Strike', () => {
    const ids = rows({ ...fighter, weaponIds: ['dagger'], customWeapons: [flameTongue] }).map((row) => row.id)
    expect(ids).toEqual(['greatsword', 'flail', 'javelin', 'dagger', 'custom-1', 'unarmed-strike'])
  })
})

describe('attackRows: a Monk', () => {
  // The Fighter's derived numbers with a Monk's Dexterity, training and Martial Arts column.
  const monkDerived = (martialArts: string): Derived => {
    const base = derive(fighter)
    return {
      ...base,
      modifiers: { ...base.modifiers, str: 0, dex: 3 },
      training: { ...base.training, weapons: ['Simple', 'Martial weapons that have the Light property'] },
      classColumns: { 'Martial Arts': martialArts },
    }
  }
  const monk: Character = { ...fighter, classId: 'monk', equipmentOptionId: 'A', weaponIds: ['greatsword', 'shortsword'] }

  test('Monk weapons use Dexterity, and take the Martial Arts die when it is bigger', () => {
    const list = attackRows(monk, catalog, monkDerived('1d8'))
    expect(rowOf(list, 'spear')).toMatchObject({ ability: 'dex', attackBonus: 5, damage: '1d8+3', versatileDamage: '1d8+3' }) // d6 becomes d8; the d8 stays
    expect(rowOf(list, 'dagger')).toMatchObject({ ability: 'dex', damage: '1d8+3' })
    expect(rowOf(list, 'shortsword')).toMatchObject({ ability: 'dex', proficient: true, damage: '1d8+3' }) // Martial with Light
  })

  test('the die is not replaced when the weapon already does as well', () => {
    const list = attackRows(monk, catalog, monkDerived('1d6'))
    expect(rowOf(list, 'spear')).toMatchObject({ damage: '1d6+3', versatileDamage: '1d8+3' })
    expect(rowOf(list, 'dagger').damage).toBe('1d6+3') // d4 becomes d6
  })

  test('a weapon that is not a Monk weapon is untouched: Strength, its own die, not trained', () => {
    const list = attackRows(monk, catalog, monkDerived('1d8'))
    expect(rowOf(list, 'greatsword')).toMatchObject({ ability: 'str', proficient: false, attackBonus: 0, damage: '2d6' })
  })

  test('the Unarmed Strike uses the Martial Arts die and Dexterity', () => {
    expect(rowOf(attackRows(monk, catalog, monkDerived('1d10')), 'unarmed-strike')).toMatchObject({ ability: 'dex', attackBonus: 5, damage: '1d10+3' })
  })

  test('a non-Monk is not affected by a Martial Arts column', () => {
    const odd = monkDerived('1d12')
    const list = attackRows({ ...fighter, weaponIds: ['dagger'] }, catalog, { ...odd, modifiers: { ...odd.modifiers, str: 3, dex: 3 } })
    expect(rowOf(list, 'dagger').damage).toBe('1d4+3')
    expect(rowOf(list, 'unarmed-strike').damage).toBe('4')
  })
})

describe('buildCustomWeapon', () => {
  const draft: CustomWeaponDraft = { name: ' Moonblade ', category: 'martial', kind: 'melee', damage: '1d8', damageType: 'radiant', properties: ['versatile', 'finesse'], versatileDamage: '1d10', magicBonus: 1 }

  test('makes a weapon from a good draft, trimming the text, and the weapon is one the save accepts', () => {
    const result = buildCustomWeapon(draft, [])
    expect(result).toEqual({
      ok: true,
      weapon: { id: 'custom-1', name: 'Moonblade', category: 'martial', kind: 'melee', damage: '1d8', damageType: 'radiant', properties: ['versatile', 'finesse'], versatileDamage: '1d10', magicBonus: 1 },
    })
    if (result.ok) expect(validateCharacter({ ...fighter, customWeapons: [result.weapon] }).ok).toBe(true)
  })

  test('leaves out the two-handed damage when not Versatile, and a bonus of 0', () => {
    const result = buildCustomWeapon({ ...draft, properties: ['light'], versatileDamage: '1d10', magicBonus: 0 }, [])
    expect(result.ok && result.weapon).toEqual({ id: 'custom-1', name: 'Moonblade', category: 'martial', kind: 'melee', damage: '1d8', damageType: 'radiant', properties: ['light'] })
  })

  test('the id is above the highest in use', () => {
    const first = buildCustomWeapon(draft, [])
    const third = { ...(first.ok ? first.weapon : (undefined as never)), id: 'custom-3' }
    const next = buildCustomWeapon(draft, [third])
    expect(next.ok && next.weapon.id).toBe('custom-4')
  })

  test('lists every problem in plain language', () => {
    const result = buildCustomWeapon({ ...draft, name: '  ', damage: 'lots', damageType: '', versatileDamage: '', magicBonus: 5 }, [])
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.problems).toEqual([
        'Give the weapon a name.',
        'Damage must be dice such as 1d8 or 2d6, or a whole number.',
        'Give the damage type, for example slashing.',
        'A Versatile weapon needs its two-handed damage, such as 1d10.',
        'The magic bonus must be from 0 to 3.',
      ])
    }
  })

  test('refuses a name over the limit and a twenty-first weapon', () => {
    const long = buildCustomWeapon({ ...draft, name: 'x'.repeat(61) }, [])
    expect(!long.ok && long.problems).toEqual(['The name can be at most 60 characters.'])
    const full = Array.from({ length: 20 }, (_, n): CustomWeapon => ({ id: `custom-${n + 1}`, name: 'W', category: 'simple', kind: 'melee', damage: '1d4', damageType: 'piercing', properties: [] }))
    const over = buildCustomWeapon(draft, full)
    expect(!over.ok && over.problems[0]).toMatch(/up to 20 custom weapons/)
  })
})
