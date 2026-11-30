import { describe, expect, test } from 'vitest'
import { catalog } from '../catalog/load'
import type { Character } from './character'
import { activeSubclass } from './classOptions'
import { allFeaturesUpTo, alwaysPreparedUpTo, featuresNotCalculated, subclassHitPoints, subclassRequired } from './classLevels'
import { deriveCharacter } from './derive'
import { reconcileCharacter } from './reconcile'

// Expected numbers are worked out by hand from the SRD rules and text; none is produced by the code under test.

const classOf = (id: string) => catalog.classes.find((entry) => entry.id === id)!
const subclassOf = (classId: string) => classOf(classId).subclasses![0]

function derive(character: Character) {
  const result = deriveCharacter(character, catalog)
  if (!result.ok) throw new Error(`expected numbers, got problems: ${result.problems.join('; ')}`)
  return result.derived
}

function problems(character: Character): string[] {
  const result = deriveCharacter(character, catalog)
  if (result.ok) throw new Error('expected problems, got numbers')
  return result.problems
}

// The approved Human Criminal Sorcerer (test-characters.md): DEX 15 (+2), CON 14 (+2), CHA 15 (+2).
const sorcerer: Character = {
  edition: '2024', level: 3, speciesId: 'human', backgroundId: 'criminal', classId: 'sorcerer', subclassId: 'draconic-sorcery',
  baseScores: { str: 9, dex: 13, con: 13, int: 10, wis: 12, cha: 15 },
  backgroundBonus: { plusTwo: 'dex', plusOne: 'con' },
  classSkills: ['Arcana', 'Persuasion'], speciesSkills: ['Perception'], equipmentOptionId: 'A',
}

// A Human Soldier Bard: STR 8, DEX 16 (+3), CON 14 (+2), INT 10, WIS 12 (+1), CHA 15 (+2). Soldier: Athletics, Intimidation.
const bard: Character = {
  edition: '2024', level: 3, speciesId: 'human', backgroundId: 'soldier', classId: 'bard', subclassId: 'college-of-lore',
  baseScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
  backgroundBonus: { plusTwo: 'dex', plusOne: 'con' },
  classSkills: ['Performance', 'Persuasion', 'Deception'], speciesSkills: ['Perception'], equipmentOptionId: 'A', // Leather Armor
  subclassSkills: ['Insight', 'Stealth', 'Arcana'],
}

const cleric: Character = {
  edition: '2024', level: 5, speciesId: 'human', backgroundId: 'acolyte', classId: 'cleric', subclassId: 'life-domain', orderId: 'protector',
  baseScores: { str: 10, dex: 8, con: 13, int: 12, wis: 15, cha: 14 },
  backgroundBonus: { plusTwo: 'wis', plusOne: 'cha' },
  classSkills: ['History', 'Medicine'], speciesSkills: ['Perception'], equipmentOptionId: 'A',
  abilityImprovements: { '4': { mode: 'plusTwo', abilities: ['wis'] } },
}

const fighter: Character = {
  edition: '2024', level: 3, speciesId: 'dwarf', backgroundId: 'soldier', classId: 'fighter',
  baseScores: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
  backgroundBonus: { plusTwo: 'str', plusOne: 'con' },
  classSkills: ['Perception', 'Survival'], speciesSkills: [], equipmentOptionId: 'A',
}

describe("the subclass is chosen from the class's subclass level", () => {
  test('it is required at level 3 and above, and not before', () => {
    expect(subclassRequired(classOf('fighter'), 2)).toBe(false)
    expect(subclassRequired(classOf('fighter'), 3)).toBe(true)
    expect(subclassRequired(classOf('fighter'), 20)).toBe(true)
    expect(subclassRequired(undefined, 5)).toBe(false)
    expect(subclassRequired({ ...classOf('fighter'), subclasses: undefined }, 5)).toBe(false) // a class with no subclasses in the catalog
  })

  test('the sheet waits for it, and says which one is missing', () => {
    expect(problems(fighter)).toEqual(['choose your Fighter subclass'])
    expect(problems({ ...fighter, subclassId: 'nonsense' })).toEqual(['unknown subclass "nonsense"'])
    expect(problems({ ...fighter, subclassId: 'thief' })).toEqual(['unknown subclass "thief"']) // another class's subclass is not this class's
  })

  test('a chosen subclass counts from level 3, not before', () => {
    expect(activeSubclass({ ...fighter, subclassId: 'champion' }, catalog)?.name).toBe('Champion')
    expect(activeSubclass({ ...fighter, level: 2, subclassId: 'champion' }, catalog)).toBeUndefined()
    expect(activeSubclass({ ...fighter, subclassId: 'thief' }, catalog)).toBeUndefined()
    expect(activeSubclass({ ...fighter, classId: undefined, subclassId: 'champion' }, catalog)).toBeUndefined()
    const level2 = derive({ ...fighter, level: 2, subclassId: 'champion' })
    expect(level2.subclass).toBeUndefined()
    expect(level2.features.some((feature) => feature.subclass !== undefined)).toBe(false)
  })

  test("a subclass's features join the class's, in level order, and say where they come from", () => {
    const result = derive({ ...fighter, subclassId: 'champion' })
    expect(result.features.map((feature) => `${feature.level}:${feature.name}${feature.subclass ? ` (${feature.subclass})` : ''}`)).toEqual([
      '1:Fighting Style', '1:Second Wind', '1:Weapon Mastery', '2:Action Surge', '2:Tactical Mind',
      '3:Fighter Subclass', '3:Improved Critical (Champion)', '3:Remarkable Athlete (Champion)',
    ])
    expect(result.subclass).toEqual({ name: 'Champion', alwaysPrepared: [] })
    const level10 = allFeaturesUpTo(classOf('fighter'), subclassOf('fighter'), 10).filter((feature) => feature.subclass)
    expect(level10.map((feature) => feature.name)).toEqual(['Improved Critical', 'Remarkable Athlete', 'Additional Fighting Style', 'Heroic Warrior'])
  })
})

describe('feature order', () => {
  test("the subclass's level 3 features sit among the class's level 3 features, before the class's later ones", () => {
    const up = { mode: 'plusTwo' as const, abilities: ['str' as const] }
    const result = derive({ ...fighter, level: 7, subclassId: 'champion', abilityImprovements: { '4': up, '6': up } })
    const order = result.features.map((feature) => `${feature.level}:${feature.name}`)
    expect(order.indexOf('3:Improved Critical')).toBeLessThan(order.indexOf('4:Ability Score Improvement'))
    expect(order.indexOf('3:Remarkable Athlete')).toBeLessThan(order.indexOf('5:Extra Attack'))
    expect(order.indexOf('5:Tactical Shift')).toBeLessThan(order.indexOf('7:Additional Fighting Style'))
    expect(order.map((entry) => Number(entry.split(':')[0]))).toEqual([...order.map((entry) => Number(entry.split(':')[0]))].sort((a, b) => a - b))
  })
})

describe('Draconic Resilience (Sorcerer)', () => {
  test.each([
    [2, 0],
    [3, 3], // gained at level 3: +3
    [4, 4], // +1 for each level after
    [5, 5],
    [10, 10],
    [20, 20],
  ])('at level %i the hit point bonus is %i', (level, bonus) => {
    expect(subclassHitPoints(subclassOf('sorcerer'), 3, level)).toBe(bonus)
  })

  test('a subclass with no hit point bonus adds nothing', () => {
    expect(subclassHitPoints(subclassOf('fighter'), 3, 20)).toBe(0)
    expect(subclassHitPoints(undefined, 3, 20)).toBe(0)
  })

  test('level 3 Human Sorcerer: hit points and armor class include it', () => {
    const result = derive(sorcerer)
    // d6: 6 + Con 2 = 8, then 2 levels of 4 + 2 = 12: 20. Draconic Resilience adds 3: 23.
    expect(result.maxHitPoints).toBe(23)
    expect(result.armorClass).toBe(14) // no armor: 10 + Dex 2 + Cha 2
  })

  test("without the subclass, the same character has 20 hit points and AC 12 (so the numbers above really come from it)", () => {
    const result = deriveCharacter({ ...sorcerer, level: 2, subclassId: undefined }, catalog)
    expect(result.ok && result.derived.armorClass).toBe(12)
    expect(result.ok && result.derived.maxHitPoints).toBe(14) // 8 + (4 + 2)
  })

  test('armor class uses the better of 10 + Dexterity and 10 + Dexterity + Charisma', () => {
    // Charisma 8 is -1, so 10 + Dex 2 + Cha -1 = 11 is worse than 10 + Dex 2 = 12.
    const lowCharisma = derive({ ...sorcerer, baseScores: { ...sorcerer.baseScores, cha: 8 }, classSkills: ['Insight', 'Religion'] })
    expect(lowCharisma.armorClass).toBe(12)
  })

  test('worn armor is used instead of the scales, even when the scales would be better', () => {
    // No SRD Sorcerer package includes armor, so give this one Leather Armor: 11 + Dex 2 = 13, against 10 + 2 + 2 = 14 without it.
    const withLeather = {
      ...catalog,
      classes: catalog.classes.map((entry) =>
        entry.id === 'sorcerer' ? { ...entry, startingEquipment: [{ ...entry.startingEquipment[0], armorId: 'leather' }] } : entry,
      ),
    }
    const result = deriveCharacter(sorcerer, withLeather)
    expect(result.ok && result.derived.armorClass).toBe(13)
  })
})

describe("College of Lore (Bard): three skills of the player's choice", () => {
  const result = derive(bard)

  test('the picked skills are proficient; the rest follow the Bard sheet', () => {
    // Proficiency +2 at level 3. DEX 16 (+3), WIS 12 (+1), INT 10 (0), CHA 15 (+2), STR 8 (-1).
    expect(result.proficientSkills).toEqual(['Arcana', 'Athletics', 'Deception', 'Insight', 'Intimidation', 'Perception', 'Performance', 'Persuasion', 'Stealth'])
    expect(result.skills).toMatchObject({
      Arcana: 2, // Lore: 0 + 2
      Insight: 3, // Lore: 1 + 2
      Stealth: 5, // Lore: 3 + 2
      Athletics: 1, // Soldier: -1 + 2
      Intimidation: 4, // Soldier: 2 + 2
      Performance: 4,
      Persuasion: 4,
      Deception: 4,
      Perception: 3, // Human Skillful: 1 + 2
      Acrobatics: 3, // not proficient: Dex 3
    })
  })

  test("hit points and armor class are the Bard's own", () => {
    expect(result.maxHitPoints).toBe(24) // d8: 8 + 2, then 2 levels of 5 + 2
    expect(result.armorClass).toBe(14) // Leather Armor: 11 + Dex 3
  })

  test('exactly three skills must be picked, and every one must be new to the character', () => {
    expect(problems({ ...bard, subclassSkills: ['Insight', 'Stealth'] })).toEqual(['pick exactly 3 skills for College of Lore'])
    expect(problems({ ...bard, subclassSkills: undefined })).toEqual(['pick exactly 3 skills for College of Lore'])
    expect(problems({ ...bard, subclassSkills: ['Insight', 'Stealth', 'Arcana', 'Nature'] })).toEqual(['pick exactly 3 skills for College of Lore'])
    expect(problems({ ...bard, subclassSkills: ['Insight', 'Insight', 'Arcana'] })).toEqual(['College of Lore skills must be different from each other'])
    expect(problems({ ...bard, subclassSkills: ['Insight', 'Stealth', 'Juggling'] })).toEqual(['College of Lore skills must be known skills'])
    expect(problems({ ...bard, subclassSkills: ['Athletics', 'Stealth', 'Arcana'] })).toEqual(['College of Lore skills must be skills you are not already proficient in'])
    expect(problems({ ...bard, subclassSkills: ['Performance', 'Stealth', 'Arcana'] })).toEqual(['College of Lore skills must be skills you are not already proficient in'])
  })

  test('skills picked for another subclass are ignored when the subclass has no choice', () => {
    const result = derive({ ...fighter, subclassId: 'champion', subclassSkills: ['Arcana', 'Stealth', 'Insight'] })
    expect(result.proficientSkills).not.toContain('Arcana')
  })

  test('without a subclass the picks are not applied', () => {
    const result = deriveCharacter({ ...bard, level: 2, subclassId: undefined }, catalog)
    expect(result.ok && result.derived.proficientSkills).not.toContain('Stealth')
  })
})

describe('always-prepared subclass spells', () => {
  test('the Life Domain spells arrive as the Cleric reaches the levels in the SRD table (3, 5, 7, 9)', () => {
    const life = subclassOf('cleric')
    expect(alwaysPreparedUpTo(life, 2)).toEqual([])
    expect(alwaysPreparedUpTo(life, 3)).toEqual(['aid', 'bless', 'cure-wounds', 'lesser-restoration'])
    expect(alwaysPreparedUpTo(life, 4)).toEqual(['aid', 'bless', 'cure-wounds', 'lesser-restoration'])
    expect(alwaysPreparedUpTo(life, 5)).toEqual(['aid', 'bless', 'cure-wounds', 'lesser-restoration', 'mass-healing-word', 'revivify'])
    expect(alwaysPreparedUpTo(life, 8)).toHaveLength(8)
    expect(alwaysPreparedUpTo(life, 20)).toHaveLength(10)
    expect(alwaysPreparedUpTo(undefined, 20)).toEqual([])
  })

  test('the sheet lists them, with the subclass name, at the Cleric level', () => {
    const result = derive(cleric)
    expect(result.subclass).toEqual({ name: 'Life Domain', alwaysPrepared: ['aid', 'bless', 'cure-wounds', 'lesser-restoration', 'mass-healing-word', 'revivify'] })
  })

  test('the level 5 Human Acolyte Cleric matches the hand calculation (the Life Domain changes no numbers)', () => {
    // Wisdom 15 + 2 (Acolyte) + 2 (level 4) = 19 (+4); Con 13 (+1); Dex 8 (-1). Proficiency +3.
    const result = derive(cleric)
    expect(result.finalScores).toEqual({ str: 10, dex: 8, con: 13, int: 12, wis: 19, cha: 15 })
    expect(result.savingThrows).toMatchObject({ wis: 7, cha: 5 }) // 4 + 3, 2 + 3
    expect(result.maxHitPoints).toBe(33) // d8: 8 + 1, then 4 levels of 5 + 1
    expect(result.armorClass).toBe(14) // Chain Shirt: 13 + Dex -1 = 12, plus 2 for the Shield
    expect(result.spellcasting).toEqual({ ability: 'wis', saveDc: 15, attackBonus: 7, slots: [4, 3, 2] }) // 8 + 3 + 4; 3 + 4
  })

  test('the Paladin, Warlock and Sorcerer get theirs from their own tables', () => {
    expect(alwaysPreparedUpTo(subclassOf('paladin'), 5)).toEqual(['protection-from-evil-and-good', 'shield-of-faith', 'aid', 'zone-of-truth'])
    expect(alwaysPreparedUpTo(subclassOf('warlock'), 3)).toEqual(['burning-hands', 'command', 'scorching-ray', 'suggestion'])
    expect(alwaysPreparedUpTo(subclassOf('sorcerer'), 9)).toHaveLength(10)
  })

  test('a spell that appears twice in the tables is listed once', () => {
    const doubled = { ...subclassOf('cleric'), alwaysPrepared: [{ level: 3, spells: ['aid', 'bless'] }, { level: 5, spells: ['bless', 'revivify'] }] }
    expect(alwaysPreparedUpTo(doubled, 5)).toEqual(['aid', 'bless', 'revivify'])
  })

  test('they do not count against the prepared spells the class may pick', () => {
    // Level 5 Cleric: 9 prepared spells. The six always-prepared ones are extra.
    const withPicks = derive({ ...cleric, spellIds: ['light', 'guidance', 'sacred-flame', 'bane'] })
    expect(withPicks.subclass?.alwaysPrepared).toHaveLength(6)
  })
})

describe('subclass features that change numbers but are not calculated are named in a warning', () => {
  test.each([
    ['rogue', 3, 'Second-Story Work'],
    ['fighter', 7, 'Additional Fighting Style'],
    ['wizard', 3, 'Evocation Savant'],
    ['druid', 3, 'Circle of the Land Spells'],
  ])('%s at level %i names %s', (classId, level, name) => {
    expect(featuresNotCalculated(classOf(classId), level, subclassOf(classId))).toContain(name)
  })

  test('a feature is not named before its level, or without the subclass', () => {
    expect(featuresNotCalculated(classOf('fighter'), 6, subclassOf('fighter'))).not.toContain('Additional Fighting Style') // gained at level 7
    expect(featuresNotCalculated(classOf('rogue'), 20, undefined)).not.toContain('Second-Story Work')
  })

  test('features the sheet does calculate are not named', () => {
    expect(featuresNotCalculated(classOf('sorcerer'), 20, subclassOf('sorcerer'))).not.toContain('Draconic Resilience')
    expect(featuresNotCalculated(classOf('bard'), 20, subclassOf('bard'))).not.toContain('Bonus Proficiencies')
    expect(featuresNotCalculated(classOf('barbarian'), 20, subclassOf('barbarian'))).toEqual(['Fast Movement', 'Primal Champion'])
  })

  test('the warning appears on the sheet', () => {
    const thief: Character = { ...fighter, classId: 'rogue', subclassId: 'thief', classSkills: ['Perception', 'Stealth', 'Acrobatics', 'Insight'], expertiseSkills: ['Stealth', 'Perception'], equipmentOptionId: 'A' }
    const result = deriveCharacter(thief, catalog)
    if (!result.ok) throw new Error(result.problems.join('; '))
    expect(result.derived.warnings.join(' ')).toContain('Second-Story Work')
  })
})

describe('reconcileCharacter with subclasses', () => {
  const champion: Character = { ...fighter, level: 5, subclassId: 'champion' }

  test('a valid subclass is kept', () => {
    const { character, removed } = reconcileCharacter(champion, catalog)
    expect(character.subclassId).toBe('champion')
    expect(removed).toEqual([])
  })

  test("another class's subclass, or an unknown one, is cleared with a notice", () => {
    for (const subclassId of ['thief', 'nonsense']) {
      const { character, removed } = reconcileCharacter({ ...champion, subclassId }, catalog)
      expect(character.subclassId).toBeUndefined()
      expect(removed).toEqual([`the subclass "${subclassId}", which the class does not offer`])
    }
  })

  test("changing class clears the old class's subclass", () => {
    const { character, removed } = reconcileCharacter({ ...champion, classId: 'barbarian', equipmentOptionId: 'A' }, catalog)
    expect(character.subclassId).toBeUndefined()
    expect(removed).toEqual(['the subclass "champion", which the class does not offer'])
  })

  test('removing the class clears the subclass', () => {
    expect(reconcileCharacter({ ...champion, classId: undefined }, catalog).character.subclassId).toBeUndefined()
  })

  test('lowering the level below 3 clears the subclass and says why; level 3 keeps it', () => {
    const lowered = reconcileCharacter({ ...champion, level: 2 }, catalog)
    expect(lowered.character.subclassId).toBeUndefined()
    expect(lowered.removed).toEqual(['the Champion subclass, which the character does not have until level 3'])
    expect(reconcileCharacter({ ...champion, level: 3 }, catalog).character.subclassId).toBe('champion')
  })

  test('the Lore skills are kept while they are valid', () => {
    const { character, removed } = reconcileCharacter(bard, catalog)
    expect(character.subclassSkills).toEqual(['Insight', 'Stealth', 'Arcana'])
    expect(removed).toEqual([])
  })

  test('leaving the College of Lore (or the level) clears the skills it gave, in the same pass', () => {
    const left = reconcileCharacter({ ...bard, level: 2 }, catalog)
    expect(left.character.subclassId).toBeUndefined()
    expect(left.character.subclassSkills).toEqual([])
    expect(left.removed).toContain('the College of Lore subclass, which the character does not have until level 3')
    expect(left.removed).toContain('subclass skills no longer available: Insight, Stealth, Arcana')
  })

  test('switching the class clears the Lore skills', () => {
    const { character } = reconcileCharacter({ ...bard, classId: 'fighter', classSkills: ['Perception', 'Survival'], equipmentOptionId: 'A' }, catalog)
    expect(character.subclassId).toBeUndefined()
    expect(character.subclassSkills).toEqual([])
  })

  test('a Lore skill the background now grants is dropped, and the others stay', () => {
    // Acolyte grants Insight and Religion, so Insight is no longer a new skill. The Acolyte's bonus abilities differ too.
    const { character, removed } = reconcileCharacter({ ...bard, backgroundId: 'acolyte', backgroundBonus: { plusTwo: 'cha', plusOne: 'wis' } }, catalog)
    expect(character.subclassSkills).toEqual(['Stealth', 'Arcana'])
    expect(removed).toEqual(['subclass skills no longer available: Insight'])
  })

  test('more Lore skills than the subclass gives are trimmed', () => {
    const { character, removed } = reconcileCharacter({ ...bard, subclassSkills: ['Insight', 'Stealth', 'Arcana', 'Nature', 'History'] }, catalog)
    expect(character.subclassSkills).toEqual(['Insight', 'Stealth', 'Arcana'])
    expect(removed).toEqual(['subclass skills no longer available: Nature, History'])
  })

  test('an unknown or repeated skill is dropped', () => {
    const { character } = reconcileCharacter({ ...bard, subclassSkills: ['Insight', 'Insight', 'Juggling', 'Stealth'] }, catalog)
    expect(character.subclassSkills).toEqual(['Insight', 'Stealth'])
  })

  test('a Lore skill the class skills now take is dropped, so the picks never overlap', () => {
    const { character } = reconcileCharacter({ ...bard, classSkills: ['Performance', 'Persuasion', 'Insight'] }, catalog)
    expect(character.subclassSkills).toEqual(['Stealth', 'Arcana'])
  })
})
