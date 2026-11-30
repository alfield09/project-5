import { describe, expect, test } from 'vitest'
import type { Character } from '../engine/character'
import { characterToFileText, parseCharacterFile } from './characterFile'
import { loadCharacter, saveCharacter, validateCharacter } from './characterStorage'
import { MemoryStorage } from './memoryStorage'

const bard: Character = {
  edition: '2024',
  level: 3,
  classId: 'bard',
  subclassId: 'college-of-lore',
  subclassSkills: ['Insight', 'Stealth', 'Arcana'],
  baseScores: {},
  classSkills: [],
  speciesSkills: [],
}

describe('saving the subclass and its skills', () => {
  test('they survive a save and a load, and a trip through a character file', () => {
    const storage = new MemoryStorage()
    expect(saveCharacter(storage, bard)).toEqual({ ok: true })
    expect(loadCharacter(storage)).toEqual({ status: 'loaded', character: bard })
    expect(parseCharacterFile(characterToFileText(bard))).toEqual({ ok: true, character: bard })
  })

  test('a character without them still loads (older saves)', () => {
    const { subclassId: _id, subclassSkills: _skills, ...older } = bard
    expect(validateCharacter(older)).toEqual({ ok: true, character: older })
  })

  test.each([
    ['a subclass that is not text', { subclassId: 5 }, /subclassId/],
    ['subclass skills that are not a list', { subclassSkills: 'Insight' }, /subclassSkills/],
    ['subclass skills with a non-text item', { subclassSkills: ['Insight', 3] }, /subclassSkills/],
  ])('%s is refused, and the field is named', (_name, change, reason) => {
    const result = validateCharacter({ ...bard, ...change })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toMatch(reason)
  })

  test('unknown fields next to them never reach the character', () => {
    const result = validateCharacter({ ...bard, subclassAdmin: true })
    expect(result.ok && 'subclassAdmin' in result.character).toBe(false)
  })
})
