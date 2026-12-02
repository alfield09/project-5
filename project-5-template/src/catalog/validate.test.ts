import { describe, expect, test } from 'vitest'
import { validateCatalog } from './validate'

const source = {
  id: 'test-source',
  name: 'Test Source',
  license: 'CC-BY-4.0',
  url: 'https://example.com',
  attribution: 'Credit text',
}

const goodBackground = {
  id: 'good',
  name: 'Good',
  edition: '2024',
  source: 'test-source',
  abilityScores: ['str', 'dex', 'con'],
  feat: 'Alert',
  skillProficiencies: ['Athletics', 'Stealth'],
  toolProficiency: 'Thieves Tools',
  equipment: 'A thing',
}

const goodSpecies = {
  id: 'goodfolk',
  name: 'Goodfolk',
  edition: '2024',
  source: 'test-source',
  creatureType: 'Humanoid',
  sizes: ['Medium'],
  speed: 30,
  traits: [{ name: 'Trait', text: 'Does something.' }],
}

/** The 20-row level table a class needs. Pass spellcasting numbers to give every row the same ones. */
const levelRows = (spellcasting?: unknown) =>
  Array.from({ length: 20 }, (_, index) => ({
    level: index + 1,
    proficiencyBonus: 2 + Math.floor(index / 4),
    features: index === 0 ? ['Trait one'] : [],
    columns: {},
    ...(spellcasting === undefined ? {} : { spellcasting }),
  }))
const goodFeatures = [{ level: 1, name: 'Trait one', text: 'Does something useful for the character.' }]

const goodClass = {
  id: 'goodclass',
  name: 'Goodclass',
  edition: '2024',
  source: 'test-source',
  primaryAbility: 'Strength',
  hitDie: 8,
  savingThrows: ['str', 'con'],
  skillChoices: { count: 2, options: ['Athletics', 'History'] },
  weaponProficiencies: ['Simple'],
  armorTraining: [],
  tools: { fixed: [] },
  startingEquipment: [{ id: 'A', description: 'Stuff' }],
  subclassLevel: 3,
  levels: levelRows(),
  features: goodFeatures,
}

const goodSpell = {
  id: 'goodspell',
  name: 'Good Spell',
  edition: '2024',
  source: 'test-source',
  level: 1,
  school: 'Evocation',
  classes: ['sorcerer'],
  castingTime: 'Action',
  range: '60 feet',
  components: 'V, S',
  duration: 'Instantaneous',
  description: 'Does something.\nUsing a Higher-Level Spell Slot. More.',
}

const goodArmor = {
  id: 'goodarmor',
  name: 'Good Armor',
  edition: '2024',
  source: 'test-source',
  category: 'heavy',
  armorClass: 16,
  dex: 'none',
  strength: 13,
}

const goodWeapon = {
  id: 'goodsword',
  name: 'Good Sword',
  edition: '2024',
  source: 'test-source',
  category: 'martial',
  kind: 'melee',
  damage: '1d8',
  damageType: 'slashing',
  properties: ['versatile'],
  versatileDamage: '1d10',
  mastery: 'Sap',
}

function load(overrides: Partial<Record<'sources' | 'species' | 'backgrounds' | 'classes' | 'armor' | 'weapons' | 'feats' | 'spells' | 'tools' | 'invocations', unknown>> = {}) {
  return validateCatalog({
    sources: [source],
    species: [goodSpecies],
    backgrounds: [goodBackground],
    classes: [goodClass],
    armor: [goodArmor],
    weapons: [goodWeapon],
    feats: [],
    spells: [goodSpell],
    tools: [],
    invocations: [],
    ...overrides,
  })
}

describe('validateCatalog', () => {
  test('loads good entries with no messages', () => {
    const { catalog, messages } = load()
    expect(messages).toEqual([])
    expect(catalog.species).toHaveLength(1)
    expect(catalog.backgrounds).toHaveLength(1)
    expect(catalog.classes).toHaveLength(1)
    expect(catalog.weapons).toHaveLength(1)
  })

  test('rejects weapons with bad damage, a missing versatile damage, or a thrown weapon with no range', () => {
    const badDamage = { ...goodWeapon, id: 'baddamage', damage: 'lots' }
    const noVersatile = { ...goodWeapon, id: 'noversatile', versatileDamage: undefined }
    const noRange = { ...goodWeapon, id: 'norange', properties: ['thrown'], versatileDamage: undefined }
    const { catalog, messages } = load({ weapons: [goodWeapon, badDamage, noVersatile, noRange] })
    expect(catalog.weapons.map((weapon) => weapon.id)).toEqual(['goodsword'])
    expect(messages).toHaveLength(3)
    expect(messages.join('\n')).toMatch(/baddamage.*damage must be dice/)
    expect(messages.join('\n')).toMatch(/noversatile.*versatileDamage/)
    expect(messages.join('\n')).toMatch(/norange.*needs a range/)
  })

  describe('feats', () => {
    const goodFeat = { id: 'goodstyle', name: 'Good Style', edition: '2024', source: 'test-source', category: 'fighting-style', description: 'Does something good.' }

    test('loads a good feat, with its effects', () => {
      const feat = { ...goodFeat, rangedAttackBonus: 2, armorClassBonus: 1, damageNote: { kind: 'melee', anyProperty: ['light'], text: 'A reminder.' } }
      const { catalog, messages } = load({ feats: [goodFeat, { ...feat, id: 'withfx' }] })
      expect(messages).toEqual([])
      expect(catalog.feats.map((entry) => entry.id)).toEqual(['goodstyle', 'withfx'])
    })

    test.each([
      ['an unknown category', { category: 'general' }],
      ['no description', { description: '' }],
      ['a bonus that is not a positive number', { rangedAttackBonus: 0 }],
      ['an armor bonus that is not a number', { armorClassBonus: 'one' }],
      ['a note with no properties', { damageNote: { anyProperty: [], text: 'x' } }],
      ['a note with an unknown property', { damageNote: { anyProperty: ['sharp'], text: 'x' } }],
      ['a note with no text', { damageNote: { anyProperty: ['light'], text: ' ' } }],
      ['a note with an unknown kind', { damageNote: { kind: 'magic', anyProperty: ['light'], text: 'x' } }],
    ])('rejects %s', (_name, change) => {
      const { catalog, messages } = load({ feats: [{ ...goodFeat, ...change }] })
      expect(catalog.feats).toHaveLength(0)
      expect(messages).toHaveLength(1)
    })
  })

  test('rejects an entry with no source and still loads the others', () => {
    const noSource = { ...goodBackground, id: 'nosource', source: undefined }
    const { catalog, messages } = load({ backgrounds: [noSource, goodBackground] })
    expect(catalog.backgrounds.map((entry) => entry.id)).toEqual(['good'])
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('nosource')
    expect(messages[0]).toContain('source')
  })

  test('rejects an entry whose source is not a known source', () => {
    const { catalog, messages } = load({ backgrounds: [{ ...goodBackground, source: 'mystery' }] })
    expect(catalog.backgrounds).toHaveLength(0)
    expect(messages[0]).toContain('mystery')
  })

  test('rejects an entry whose source has no license', () => {
    const unlicensed = { ...source, id: 'unlicensed', license: '' }
    const { catalog, messages } = load({
      sources: [source, unlicensed],
      backgrounds: [{ ...goodBackground, source: 'unlicensed' }],
    })
    expect(catalog.backgrounds).toHaveLength(0)
    expect(messages.join(' ')).toContain('license')
  })

  test('rejects a source that is missing its attribution', () => {
    const { catalog, messages } = load({ sources: [{ ...source, attribution: '' }] })
    expect(catalog.sources).toHaveLength(0)
    expect(catalog.backgrounds).toHaveLength(0) // its entries lose their source too
    expect(messages.join(' ')).toContain('attribution')
  })

  test('rejects an unknown skill name', () => {
    const bad = { ...goodBackground, skillProficiencies: ['Athletics', 'Basketweaving'] }
    expect(load({ backgrounds: [bad] }).catalog.backgrounds).toHaveLength(0)
  })

  test('rejects the wrong number of background abilities', () => {
    const bad = { ...goodBackground, abilityScores: ['str', 'dex'] }
    expect(load({ backgrounds: [bad] }).catalog.backgrounds).toHaveLength(0)
  })

  test('rejects an unknown ability name', () => {
    const bad = { ...goodBackground, abilityScores: ['str', 'dex', 'luck'] }
    expect(load({ backgrounds: [bad] }).catalog.backgrounds).toHaveLength(0)
  })

  test('rejects a duplicate id and keeps the first', () => {
    const { catalog, messages } = load({ backgrounds: [goodBackground, goodBackground] })
    expect(catalog.backgrounds).toHaveLength(1)
    expect(messages[0]).toContain('earlier entry')
  })

  test('rejects an edition that is not 2014 or 2024', () => {
    const bad = { ...goodBackground, edition: '3.5' }
    expect(load({ backgrounds: [bad] }).catalog.backgrounds).toHaveLength(0)
  })

  test('rejects a species with a bad speed or no traits', () => {
    expect(load({ species: [{ ...goodSpecies, speed: -5 }] }).catalog.species).toHaveLength(0)
    expect(load({ species: [{ ...goodSpecies, traits: [] }] }).catalog.species).toHaveLength(0)
  })

  test('rejects a class with an invalid spellcasting block', () => {
    const bad = { ...goodClass, spellcasting: { ability: 'cha', level1: { cantrips: 'four', preparedSpells: 2, slots: [2] } } }
    expect(load({ classes: [bad] }).catalog.classes).toHaveLength(0)
  })

  test('accepts a class with a valid spellcasting block', () => {
    const caster = { ...goodClass, spellcasting: { ability: 'cha', level1: { cantrips: 4, preparedSpells: 2, slots: [2] } }, levels: levelRows({ cantrips: 4, prepared: 2, slots: [2] }) }
    expect(load({ classes: [caster] }).catalog.classes).toHaveLength(1)
  })

  test('reports a data file that is not a list', () => {
    const { catalog, messages } = load({ species: { not: 'a list' } })
    expect(catalog.species).toHaveLength(0)
    expect(messages[0]).toContain('not a list')
  })

  test('skips an entry that is not an object', () => {
    const { catalog, messages } = load({ backgrounds: ['oops', goodBackground] })
    expect(catalog.backgrounds).toHaveLength(1)
    expect(messages[0]).toContain('not an object')
  })

  test('accepts armor with a Strength requirement, and a species with the optional effects', () => {
    const { catalog, messages } = load({
      species: [{ ...goodSpecies, hitPointBonusPerLevel: 1, freeSkillChoices: 1 }],
    })
    expect(messages).toEqual([])
    expect(catalog.armor).toHaveLength(1)
    expect(catalog.species[0].hitPointBonusPerLevel).toBe(1)
  })

  test('rejects armor with a bad category, dex rule or armor class', () => {
    expect(load({ armor: [{ ...goodArmor, category: 'cloth' }] }).catalog.armor).toHaveLength(0)
    expect(load({ armor: [{ ...goodArmor, dex: 'sometimes' }] }).catalog.armor).toHaveLength(0)
    expect(load({ armor: [{ ...goodArmor, armorClass: 0 }] }).catalog.armor).toHaveLength(0)
  })

  test('rejects armor with no source, like every other entry', () => {
    const { catalog, messages } = load({ armor: [{ ...goodArmor, source: undefined }] })
    expect(catalog.armor).toHaveLength(0)
    expect(messages[0]).toContain('goodarmor')
  })

  test('rejects a species optional effect that is not a positive number', () => {
    expect(load({ species: [{ ...goodSpecies, hitPointBonusPerLevel: 'lots' }] }).catalog.species).toHaveLength(0)
    expect(load({ species: [{ ...goodSpecies, freeSkillChoices: 0 }] }).catalog.species).toHaveLength(0)
  })

  describe('spells', () => {
    test('accepts a good spell', () => {
      const { catalog, messages } = load()
      expect(messages).toEqual([])
      expect(catalog.spells).toHaveLength(1)
    })

    test('rejects a spell with a level outside 0 to 9, a missing field, or no classes', () => {
      expect(load({ spells: [{ ...goodSpell, level: 10 }] }).catalog.spells).toHaveLength(0)
      expect(load({ spells: [{ ...goodSpell, level: 1.5 }] }).catalog.spells).toHaveLength(0)
      expect(load({ spells: [{ ...goodSpell, range: '' }] }).catalog.spells).toHaveLength(0)
      expect(load({ spells: [{ ...goodSpell, classes: [] }] }).catalog.spells).toHaveLength(0)
      expect(load({ spells: [{ ...goodSpell, description: undefined }] }).catalog.spells).toHaveLength(0)
    })

    test('rejects a spell with no source, naming it', () => {
      const { catalog, messages } = load({ spells: [{ ...goodSpell, source: undefined }] })
      expect(catalog.spells).toHaveLength(0)
      expect(messages[0]).toContain('goodspell')
    })

    test('a cantrip has level 0', () => {
      expect(load({ spells: [{ ...goodSpell, level: 0 }] }).catalog.spells).toHaveLength(1)
    })
  })

  describe('class features and tools', () => {
    const withClass = (changes: Record<string, unknown>) => load({ classes: [{ ...goodClass, ...changes }] })

    test('a class with no tools object is rejected', () => {
      expect(withClass({ tools: undefined }).catalog.classes).toHaveLength(0)
    })

    test('tool choices must name real kinds and a positive count', () => {
      expect(withClass({ tools: { fixed: [], choice: { count: 3, kinds: ['instrument'] } } }).catalog.classes).toHaveLength(1)
      expect(withClass({ tools: { fixed: [], choice: { count: 0, kinds: ['instrument'] } } }).catalog.classes).toHaveLength(0)
      expect(withClass({ tools: { fixed: [], choice: { count: 1, kinds: ['weapon'] } } }).catalog.classes).toHaveLength(0)
      expect(withClass({ tools: { fixed: [], choice: { count: 1, kinds: [] } } }).catalog.classes).toHaveLength(0)
    })

    test('weapon mastery needs a whole count, a true or false melee flag, and a level table column that holds numbers', () => {
      const rows = levelRows()
      const withColumn = (value: unknown) => rows.map((row) => ({ ...row, columns: { Mastery: value } }))
      expect(withClass({ weaponMastery: { count: 2 } }).catalog.classes).toHaveLength(1)
      expect(withClass({ weaponMastery: { count: 2, meleeOnly: true } }).catalog.classes).toHaveLength(1)
      expect(withClass({ weaponMastery: { count: 2, column: 'Mastery' }, levels: withColumn('3') }).catalog.classes).toHaveLength(1)
      expect(withClass({ weaponMastery: { count: 0 } }).catalog.classes).toHaveLength(0)
      expect(withClass({ weaponMastery: { count: 1.5 } }).catalog.classes).toHaveLength(0)
      expect(withClass({ weaponMastery: { count: 2, meleeOnly: 'yes' } }).catalog.classes).toHaveLength(0)
      expect(withClass({ weaponMastery: 'two' }).catalog.classes).toHaveLength(0)
      expect(withClass({ weaponMastery: { count: 2, column: 'Mastery' } }).catalog.classes).toHaveLength(0) // the table has no such column
      expect(withClass({ weaponMastery: { count: 2, column: 'Mastery' }, levels: withColumn('--') }).catalog.classes).toHaveLength(0) // not a number
    })

    test('a class Fighting Style needs a level from 1 to 20', () => {
      expect(withClass({ fightingStyle: { level: 2 } }).catalog.classes).toHaveLength(1)
      expect(withClass({ fightingStyle: { level: 0 } }).catalog.classes).toHaveLength(0)
      expect(withClass({ fightingStyle: { level: 21 } }).catalog.classes).toHaveLength(0)
      expect(withClass({ fightingStyle: {} }).catalog.classes).toHaveLength(0)
      expect(withClass({ fightingStyle: 2 }).catalog.classes).toHaveLength(0)
    })

    test('a tool entry needs a kind', () => {
      const tool = { id: 'flute', name: 'Flute', edition: '2024', source: 'test-source', kind: 'instrument' }
      expect(load({ tools: [tool] }).catalog.tools).toHaveLength(1)
      expect(load({ tools: [{ ...tool, kind: 'weapon' }] }).catalog.tools).toHaveLength(0)
    })

    test('unarmored defense needs an ability and a shield rule', () => {
      expect(withClass({ unarmoredDefense: { ability: 'con', shieldAllowed: true } }).catalog.classes).toHaveLength(1)
      expect(withClass({ unarmoredDefense: { ability: 'luck', shieldAllowed: true } }).catalog.classes).toHaveLength(0)
      expect(withClass({ unarmoredDefense: { ability: 'con' } }).catalog.classes).toHaveLength(0)
    })

    test('expertise needs a positive count', () => {
      expect(withClass({ expertise: { skills: 2 } }).catalog.classes).toHaveLength(1)
      expect(withClass({ expertise: { skills: 0 } }).catalog.classes).toHaveLength(0)
    })

    test('an order needs at least two options with unique ids, and well-formed effects', () => {
      const option = (id: string, extra: Record<string, unknown> = {}) => ({ id, name: id, description: 'Text.', ...extra })
      const order = (options: unknown[]) => ({ name: 'Divine Order', options })
      expect(withClass({ order: order([option('a'), option('b', { extraCantrips: 1, skillBonus: { skills: ['Arcana'], ability: 'wis', minimum: 1 } })]) }).catalog.classes).toHaveLength(1)
      expect(withClass({ order: order([option('a')]) }).catalog.classes).toHaveLength(0)
      expect(withClass({ order: order([option('a'), option('a')]) }).catalog.classes).toHaveLength(0)
      expect(withClass({ order: order([option('a'), option('b', { skillBonus: { skills: ['Basketweaving'], ability: 'wis', minimum: 1 } })]) }).catalog.classes).toHaveLength(0)
      expect(withClass({ order: order([option('a'), option('b', { extraCantrips: 'one' })]) }).catalog.classes).toHaveLength(0)
    })

    test('invocations: a class may pick them, and an entry needs a description', () => {
      expect(withClass({ invocations: { label: 'Eldritch Invocation', count: 1 } }).catalog.classes).toHaveLength(1)
      expect(withClass({ invocations: { label: '', count: 1 } }).catalog.classes).toHaveLength(0)
      expect(withClass({ invocations: { label: 'Eldritch Invocation', count: 0 } }).catalog.classes).toHaveLength(0)

      const entry = { id: 'armor-of-shadows', name: 'Armor of Shadows', edition: '2024', source: 'test-source', description: 'Mage Armor at will.', unarmoredBaseAc: 13 }
      expect(load({ invocations: [entry] }).catalog.invocations).toHaveLength(1)
      expect(load({ invocations: [{ ...entry, description: '' }] }).catalog.invocations).toHaveLength(0)
      expect(load({ invocations: [{ ...entry, unarmoredBaseAc: 'thirteen' }] }).catalog.invocations).toHaveLength(0)
    })

    describe('the level table and the feature descriptions', () => {
      const messagesFor = (changes: Record<string, unknown>) => withClass(changes).messages.join(' ')

      test('a class needs exactly 20 rows in order', () => {
        expect(withClass({ levels: levelRows().slice(0, 19) }).catalog.classes).toHaveLength(0)
        expect(withClass({ levels: [...levelRows(), levelRows()[0]] }).catalog.classes).toHaveLength(0)
        expect(withClass({ levels: undefined }).catalog.classes).toHaveLength(0)
        expect(messagesFor({ levels: [...levelRows().slice(1), levelRows()[0]] })).toMatch(/levels\[0\]\.level must be 1/)
      })

      test('the proficiency bonus must follow the SRD (+2, rising one every four levels)', () => {
        const rows = levelRows().map((row) => (row.level === 5 ? { ...row, proficiencyBonus: 2 } : row))
        expect(messagesFor({ levels: rows })).toMatch(/levels\[4\]\.proficiencyBonus must be 3/)
        expect(withClass({ levels: rows }).catalog.classes).toHaveLength(0)
      })

      test('a row needs feature names and text column values', () => {
        const rows = levelRows()
        expect(withClass({ levels: [{ ...rows[0], features: [''] }, ...rows.slice(1)] }).catalog.classes).toHaveLength(0)
        expect(withClass({ levels: [{ ...rows[0], columns: { Rages: 2 } }, ...rows.slice(1)] }).catalog.classes).toHaveLength(0)
        expect(withClass({ levels: [{ ...rows[0], columns: { Rages: '2' } }, ...rows.slice(1)] }).catalog.classes).toHaveLength(1)
      })

      test('spellcasting rows are present exactly when the class casts spells', () => {
        const casting = { ability: 'int', level1: { cantrips: 3, preparedSpells: 4, slots: [2] } }
        expect(withClass({ spellcasting: casting }).catalog.classes).toHaveLength(0) // a caster with no spell rows
        expect(withClass({ levels: levelRows({ cantrips: 3, prepared: 4, slots: [2] }) }).catalog.classes).toHaveLength(0) // spell rows with no spellcasting
      })

      test('level 1 of the table must agree with the level 1 spellcasting numbers', () => {
        const casting = { ability: 'int', level1: { cantrips: 3, preparedSpells: 4, slots: [2] } }
        expect(withClass({ spellcasting: casting, levels: levelRows({ cantrips: 3, prepared: 4, slots: [2] }) }).catalog.classes).toHaveLength(1)
        for (const wrong of [{ cantrips: 2, prepared: 4, slots: [2] }, { cantrips: 3, prepared: 5, slots: [2] }, { cantrips: 3, prepared: 4, slots: [3] }]) {
          const result = withClass({ spellcasting: casting, levels: levelRows(wrong) })
          expect(result.catalog.classes).toHaveLength(0)
          expect(result.messages.join(' ')).toMatch(/does not match the level 1 row/)
        }
      })

      test('Pact Magic rows count as slots for the level 1 check, and need a slot level from 1 to 9', () => {
        const warlock = { ability: 'cha', level1: { cantrips: 2, preparedSpells: 2, slots: [1] } }
        expect(withClass({ spellcasting: warlock, levels: levelRows({ cantrips: 2, prepared: 2, pact: { slots: 1, slotLevel: 1 } }) }).catalog.classes).toHaveLength(1)
        expect(withClass({ spellcasting: warlock, levels: levelRows({ cantrips: 2, prepared: 2, pact: { slots: 1, slotLevel: 10 } }) }).catalog.classes).toHaveLength(0)
        expect(withClass({ spellcasting: warlock, levels: levelRows({ cantrips: 2, prepared: 2 }) }).catalog.classes).toHaveLength(0) // neither slots nor pact
      })

      test('a feature description must belong to a feature the table lists at that level', () => {
        expect(withClass({ features: [] }).catalog.classes).toHaveLength(0)
        expect(messagesFor({ features: [{ level: 2, name: 'Trait one', text: 'Does something useful for the character.' }] })).toMatch(/not listed at level 2/)
        expect(withClass({ features: [{ level: 1, name: 'Other', text: 'Does something useful for the character.' }] }).catalog.classes).toHaveLength(0)
        expect(withClass({ features: [{ level: 21, name: 'Trait one', text: 'Does something useful for the character.' }] }).catalog.classes).toHaveLength(0)
        expect(withClass({ features: [{ level: 1, name: 'Trait one', text: 'short' }] }).catalog.classes).toHaveLength(0)
      })

      test('a table note such as "(two uses)" does not stop the description matching', () => {
        const rows = levelRows()
        const withNote = [{ ...rows[0], features: ['Trait one (two uses)'] }, ...rows.slice(1)]
        expect(withClass({ levels: withNote }).catalog.classes).toHaveLength(1)
      })

      test('a spellbook growth must be a positive whole number', () => {
        const casting = (spellbookPerLevel: unknown) => ({ ability: 'int', level1: { cantrips: 3, preparedSpells: 4, slots: [2], spellbookSpells: 6 }, spellbookPerLevel })
        const rows = levelRows({ cantrips: 3, prepared: 4, slots: [2] })
        expect(withClass({ spellcasting: casting(2), levels: rows }).catalog.classes).toHaveLength(1)
        expect(withClass({ spellcasting: casting(0), levels: rows }).catalog.classes).toHaveLength(0)
        expect(withClass({ spellcasting: casting('two'), levels: rows }).catalog.classes).toHaveLength(0)
      })
    })

    describe('subclasses', () => {
      const goodSubclass = {
        id: 'goodpath',
        name: 'Good Path',
        description: 'A tagline\nAbout the path.',
        features: [{ level: 3, name: 'Trait two', text: 'Does something useful for the character.' }],
      }
      const withSubclasses = (subclasses: unknown) => withClass({ subclasses })
      const loads = (subclass: unknown) => withSubclasses([subclass]).catalog.classes.length === 1

      test('a class may have no subclasses, or valid ones', () => {
        expect(withClass({}).catalog.classes).toHaveLength(1)
        expect(loads(goodSubclass)).toBe(true)
        expect(withSubclasses([goodSubclass, { ...goodSubclass, id: 'other', name: 'Other' }]).catalog.classes).toHaveLength(1)
      })

      test('the list must be a non-empty list of objects', () => {
        for (const bad of [[], 'x', {}, [null], ['text']]) expect(withSubclasses(bad).catalog.classes, JSON.stringify(bad)).toHaveLength(0)
        expect(withSubclasses([]).messages.join(' ')).toMatch(/subclasses must be a non-empty list/)
      })

      test('ids use lowercase letters, digits and dashes, and are unique', () => {
        for (const id of ['Upper', 'has space', '', 'a/b', 7]) expect(loads({ ...goodSubclass, id }), String(id)).toBe(false)
        expect(withSubclasses([goodSubclass, goodSubclass]).catalog.classes).toHaveLength(0)
        expect(withSubclasses([goodSubclass, goodSubclass]).messages.join(' ')).toMatch(/is used by an earlier subclass/)
      })

      test('a name and a description are required', () => {
        expect(loads({ ...goodSubclass, name: '' })).toBe(false)
        expect(loads({ ...goodSubclass, description: '' })).toBe(false)
        expect(loads({ ...goodSubclass, description: undefined })).toBe(false)
      })

      test('features need a level from the subclass level to 20, a name and text, and no repeats', () => {
        const feature = goodSubclass.features[0]
        expect(loads({ ...goodSubclass, features: [] })).toBe(false)
        expect(loads({ ...goodSubclass, features: [{ ...feature, level: 2 }] })).toBe(false) // before the class's subclass level (3)
        expect(loads({ ...goodSubclass, features: [{ ...feature, level: 21 }] })).toBe(false)
        expect(loads({ ...goodSubclass, features: [{ ...feature, level: 3.5 }] })).toBe(false)
        expect(loads({ ...goodSubclass, features: [{ ...feature, name: '' }] })).toBe(false)
        expect(loads({ ...goodSubclass, features: [{ ...feature, text: 'short' }] })).toBe(false)
        expect(loads({ ...goodSubclass, features: [feature, feature] })).toBe(false)
        expect(withSubclasses([{ ...goodSubclass, features: [feature, feature] }]).messages.join(' ')).toMatch(/repeats "Trait two" at level 3/)
        expect(loads({ ...goodSubclass, features: [feature, { ...feature, level: 20 }, { ...feature, name: 'Another' }] })).toBe(true)
      })

      test('a hit point bonus needs whole numbers', () => {
        expect(loads({ ...goodSubclass, hitPointBonus: { base: 3, perLevelAfter: 1 } })).toBe(true)
        expect(loads({ ...goodSubclass, hitPointBonus: { base: 0, perLevelAfter: 0 } })).toBe(true)
        for (const bad of [{ base: -1, perLevelAfter: 1 }, { base: 3, perLevelAfter: 1.5 }, { base: '3', perLevelAfter: 1 }, { base: 3 }, 'x']) {
          expect(loads({ ...goodSubclass, hitPointBonus: bad }), JSON.stringify(bad)).toBe(false)
        }
      })

      test('an unarmored defense needs a real ability and a shield rule', () => {
        expect(loads({ ...goodSubclass, unarmoredDefense: { ability: 'cha', shieldAllowed: true } })).toBe(true)
        for (const bad of [{ ability: 'luck', shieldAllowed: true }, { ability: 'cha' }, { ability: 'cha', shieldAllowed: 'yes' }, 'x']) {
          expect(loads({ ...goodSubclass, unarmoredDefense: bad }), JSON.stringify(bad)).toBe(false)
        }
      })

      test('bonus skills need a count from 1 to 6', () => {
        for (const count of [1, 3, 6]) expect(loads({ ...goodSubclass, bonusSkills: { count } }), String(count)).toBe(true)
        for (const count of [0, 7, 2.5, '3', undefined]) expect(loads({ ...goodSubclass, bonusSkills: { count } }), String(count)).toBe(false)
      })

      test('always-prepared spells need a class level and a list of spell ids', () => {
        expect(loads({ ...goodSubclass, alwaysPrepared: [{ level: 3, spells: ['aid', 'bless'] }, { level: 5, spells: ['revivify'] }] })).toBe(true)
        for (const bad of [[], 'x', [{ level: 0, spells: ['aid'] }], [{ level: 21, spells: ['aid'] }], [{ level: 3, spells: [] }], [{ level: 3, spells: [7] }], [{ level: 3, spells: [''] }], [{ spells: ['aid'] }], [null]]) {
          expect(loads({ ...goodSubclass, alwaysPrepared: bad }), JSON.stringify(bad)).toBe(false)
        }
      })

      test('a bad subclass skips the whole class, and the message names the problem', () => {
        const result = withSubclasses([{ ...goodSubclass, bonusSkills: { count: 0 } }])
        expect(result.catalog.classes).toHaveLength(0)
        expect(result.messages.join(' ')).toMatch(/subclasses\[0\]\.bonusSkills needs a count from 1 to 6/)
      })
    })

    test('a spellbook size must be a positive whole number', () => {
      const casting = (spellbookSpells: unknown) => ({ ability: 'int', level1: { cantrips: 3, preparedSpells: 4, slots: [2], spellbookSpells } })
      expect(withClass({ spellcasting: casting(6), levels: levelRows({ cantrips: 3, prepared: 4, slots: [2] }) }).catalog.classes).toHaveLength(1)
      expect(withClass({ spellcasting: casting(0) }).catalog.classes).toHaveLength(0)
      expect(withClass({ spellcasting: casting('six') }).catalog.classes).toHaveLength(0)
    })
  })

  describe('starting equipment options', () => {
    const withOptions = (startingEquipment: unknown) => load({ classes: [{ ...goodClass, startingEquipment }] })

    test('accepts a package that names real armor and a shield', () => {
      const { catalog, messages } = withOptions([
        { id: 'A', description: 'Armor and shield', armorId: 'goodarmor', shield: true },
        { id: 'B', description: '50 GP' },
      ])
      expect(messages).toEqual([])
      expect(catalog.classes).toHaveLength(1)
    })

    test('rejects a package that names armor not in the catalog, and says which', () => {
      const { catalog, messages } = withOptions([{ id: 'A', description: 'Mystery armor', armorId: 'mithral' }])
      expect(catalog.classes).toHaveLength(0)
      expect(messages[0]).toContain('mithral')
    })

    test('rejects a shield named as the worn armor', () => {
      const shield = { ...goodArmor, id: 'goodshield', category: 'shield', armorClass: 2 }
      const { catalog } = load({
        armor: [goodArmor, shield],
        classes: [{ ...goodClass, startingEquipment: [{ id: 'A', description: 'x', armorId: 'goodshield' }] }],
      })
      expect(catalog.classes).toHaveLength(0)
    })

    test('rejects an empty list, a repeated id, or an option with no description', () => {
      expect(withOptions([]).catalog.classes).toHaveLength(0)
      expect(withOptions([{ id: 'A', description: 'x' }, { id: 'A', description: 'y' }]).catalog.classes).toHaveLength(0)
      expect(withOptions([{ id: 'A', description: '' }]).catalog.classes).toHaveLength(0)
      expect(withOptions('A or B').catalog.classes).toHaveLength(0)
    })

    test('accepts a package that names real weapons with a count', () => {
      const { catalog, messages } = withOptions([{ id: 'A', description: 'Swords', weapons: [{ id: 'goodsword', count: 2 }] }])
      expect(messages).toEqual([])
      expect(catalog.classes[0].startingEquipment[0].weapons).toEqual([{ id: 'goodsword', count: 2 }])
    })

    test('rejects a package that names a weapon not in the catalog, or a bad count, and says which', () => {
      const unknown = withOptions([{ id: 'A', description: 'x', weapons: [{ id: 'vorpal-blade', count: 1 }] }])
      expect(unknown.catalog.classes).toHaveLength(0)
      expect(unknown.messages[0]).toContain('vorpal-blade')
      expect(withOptions([{ id: 'A', description: 'x', weapons: [{ id: 'goodsword', count: 0 }] }]).catalog.classes).toHaveLength(0)
      expect(withOptions([{ id: 'A', description: 'x', weapons: 'goodsword' }]).catalog.classes).toHaveLength(0)
    })

    test('rejects a shield flag that is not true or false', () => {
      expect(withOptions([{ id: 'A', description: 'x', shield: 'yes' }]).catalog.classes).toHaveLength(0)
    })
  })
})
