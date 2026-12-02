import { describe, expect, test } from 'vitest'
import { MAX_CUSTOM_WEAPONS, type Character, type CustomWeapon } from '../engine/character'
import { characterToFileText, parseCharacterFile } from './characterFile'
import { loadCharacter, saveCharacter, validateCharacter } from './characterStorage'
import { MemoryStorage } from './memoryStorage'

const flameTongue: CustomWeapon = {
  id: 'custom-1',
  name: 'Flame Tongue',
  category: 'martial',
  kind: 'melee',
  damage: '1d8',
  damageType: 'slashing',
  properties: ['versatile'],
  versatileDamage: '1d10',
  magicBonus: 1,
}

const fighter: Character = {
  edition: '2024',
  level: 1,
  classId: 'fighter',
  equipmentOptionId: 'A',
  weaponIds: ['rapier'],
  customWeapons: [flameTongue],
  baseScores: {},
  classSkills: [],
  speciesSkills: [],
}

describe('saving the Fighting Style', () => {
  const styled: Character = { ...fighter, fightingStyleId: 'archery' }

  test('it survives a save and a load, and a trip through a character file', () => {
    const storage = new MemoryStorage()
    expect(saveCharacter(storage, styled)).toEqual({ ok: true })
    expect(loadCharacter(storage)).toEqual({ status: 'loaded', character: styled })
    expect(parseCharacterFile(characterToFileText(styled))).toEqual({ ok: true, character: styled })
  })

  test('a style that is not text is refused, and the field is named', () => {
    const result = validateCharacter({ ...fighter, fightingStyleId: 4 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toMatch(/fightingStyleId/)
  })
})

describe('saving weapon mastery picks', () => {
  const mastered: Character = { ...fighter, masteredWeaponIds: ['greatsword', 'rapier'] }

  test('they survive a save and a load, and a trip through a character file', () => {
    const storage = new MemoryStorage()
    expect(saveCharacter(storage, mastered)).toEqual({ ok: true })
    expect(loadCharacter(storage)).toEqual({ status: 'loaded', character: mastered })
    expect(parseCharacterFile(characterToFileText(mastered))).toEqual({ ok: true, character: mastered })
  })

  test('picks that are not a list of text are refused, and the field is named', () => {
    for (const bad of ['greatsword', ['greatsword', 4]]) {
      const result = validateCharacter({ ...fighter, masteredWeaponIds: bad })
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.reason).toMatch(/masteredWeaponIds/)
    }
  })
})

describe('saving added and custom weapons', () => {
  test('they survive a save and a load, and a trip through a character file', () => {
    const storage = new MemoryStorage()
    expect(saveCharacter(storage, fighter)).toEqual({ ok: true })
    expect(loadCharacter(storage)).toEqual({ status: 'loaded', character: fighter })
    expect(parseCharacterFile(characterToFileText(fighter))).toEqual({ ok: true, character: fighter })
  })

  test('a character without them still loads (older saves)', () => {
    const { weaponIds: _ids, customWeapons: _custom, ...older } = fighter
    expect(validateCharacter(older)).toEqual({ ok: true, character: older })
  })

  test('unknown fields on a custom weapon never reach the app', () => {
    const result = validateCharacter({ ...fighter, customWeapons: [{ ...flameTongue, evil: '<script>' }] })
    expect(result).toEqual({ ok: true, character: fighter })
  })

  test.each([
    ['added weapons that are not a list', { weaponIds: 'rapier' }, /weaponIds/],
    ['an added weapon that is not text', { weaponIds: ['rapier', 3] }, /weaponIds/],
    ['custom weapons that are not a list', { customWeapons: flameTongue }, /customWeapons/],
    ['a custom weapon with no name', { customWeapons: [{ ...flameTongue, name: ' ' }] }, /customWeapons/],
    ['a custom weapon with a name over the limit', { customWeapons: [{ ...flameTongue, name: 'x'.repeat(61) }] }, /customWeapons/],
    ['a custom weapon with damage that is not dice', { customWeapons: [{ ...flameTongue, damage: 'lots' }] }, /customWeapons/],
    ['a custom weapon with an unknown category', { customWeapons: [{ ...flameTongue, category: 'exotic' }] }, /customWeapons/],
    ['a custom weapon with an unknown property', { customWeapons: [{ ...flameTongue, properties: ['sharp'] }] }, /customWeapons/],
    ['a versatile custom weapon with no two-handed damage', { customWeapons: [{ ...flameTongue, versatileDamage: undefined }] }, /customWeapons/],
    ['two-handed damage on a weapon that is not versatile', { customWeapons: [{ ...flameTongue, properties: [] }] }, /customWeapons/],
    ['a magic bonus of +4', { customWeapons: [{ ...flameTongue, magicBonus: 4 }] }, /customWeapons/],
    ['a magic bonus that is not a whole number', { customWeapons: [{ ...flameTongue, magicBonus: 1.5 }] }, /customWeapons/],
    ['two custom weapons with the same id', { customWeapons: [flameTongue, flameTongue] }, /customWeapons/],
    ['more custom weapons than the limit', { customWeapons: Array.from({ length: MAX_CUSTOM_WEAPONS + 1 }, (_, n) => ({ ...flameTongue, id: `custom-${n}` })) }, /customWeapons/],
  ])('%s is refused, and the field is named', (_name, change, reason) => {
    const result = validateCharacter({ ...fighter, ...change })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toMatch(reason)
  })
})
