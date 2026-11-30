import { describe, expect, test } from 'vitest'
import { EXAMPLE_PACK } from './examplePack'
import { catalog } from './load'
import { MAX_PACK_ENTRIES, mergeCatalog, parsePack, removePack } from './pack'

// Subclasses in a content pack: each names the class it is added to (spec.md, item 12).

type Raw = Record<string, any>
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value))

function load(change: (pack: Raw) => void) {
  const pack = clone(EXAMPLE_PACK) as Raw
  change(pack)
  return parsePack(JSON.stringify(pack), catalog)
}

function loaded(change: (pack: Raw) => void) {
  const result = load(change)
  if (!result.ok) throw new Error(`expected the pack to load: ${result.reason}`)
  return result
}

const sub = (pack: Raw) => pack.subclasses[0]

describe('a subclass from a pack', () => {
  test("the example's subclass is added with a prefixed id, its pack as source, and its spells resolved", () => {
    const { pack, messages } = loaded(() => {})
    expect(messages).toEqual([])
    expect(pack.subclasses).toHaveLength(1)
    const [{ classId, subclass }] = pack.subclasses
    expect(classId).toBe('cleric')
    expect(subclass).toMatchObject({ id: 'example-pack/lantern-domain', name: 'Lantern Domain', source: 'example-pack', bonusSkills: { count: 1 } })
    expect(subclass.features.map((feature) => `${feature.level}:${feature.name}`)).toEqual(['3:Lantern Domain Spells', '3:Keen Watch', '6:Steady Flame'])
    // 'bless' is an SRD spell and stays as it is; 'lantern-burst' is this pack's own, so it becomes its prefixed id.
    expect(subclass.alwaysPrepared).toEqual([{ level: 3, spells: ['bless', 'example-pack/lantern-burst'] }])
  })

  test('it is added to its class after the SRD subclass, and no other class changes', () => {
    const merged = mergeCatalog(catalog, [loaded(() => {}).pack])
    const cleric = merged.classes.find((entry) => entry.id === 'cleric')!
    expect(cleric.subclasses!.map((item) => item.id)).toEqual(['life-domain', 'example-pack/lantern-domain'])
    expect(catalog.classes.find((entry) => entry.id === 'cleric')!.subclasses).toHaveLength(1) // the SRD catalog itself is untouched
    for (const entry of merged.classes.filter((candidate) => candidate.id !== 'cleric')) {
      expect(entry).toBe(catalog.classes.find((original) => original.id === entry.id))
    }
  })

  test('two packs can each add a subclass to the same class', () => {
    const other = loaded((p) => {
      p.pack.id = 'other-pack'
      p.pack.name = 'Other Pack'
    }).pack
    const merged = mergeCatalog(catalog, [loaded(() => {}).pack, other])
    expect(merged.classes.find((entry) => entry.id === 'cleric')!.subclasses!.map((item) => item.id)).toEqual(['life-domain', 'example-pack/lantern-domain', 'other-pack/lantern-domain'])
  })

  test('removing the pack takes its subclass away again', () => {
    const pack = loaded(() => {}).pack
    expect(mergeCatalog(catalog, removePack([pack], 'example-pack')).classes).toBe(catalog.classes)
  })

  test('a pack subclass with an SRD id cannot replace the SRD subclass', () => {
    const { pack } = loaded((p) => void (sub(p).id = 'life-domain'))
    const cleric = mergeCatalog(catalog, [pack]).classes.find((entry) => entry.id === 'cleric')!
    expect(cleric.subclasses!.map((item) => item.id)).toEqual(['life-domain', 'example-pack/life-domain'])
    expect(cleric.subclasses![0].name).toBe('Life Domain')
  })

  test('a pack can hold only subclasses', () => {
    const result = loaded((p) => {
      p.species = []
      p.backgrounds = []
      p.spells = []
      sub(p).alwaysPrepared = [{ level: 3, spells: ['aid'] }]
    })
    expect(result.messages).toEqual([])
    expect(result.pack.subclasses).toHaveLength(1)
    expect(result.pack.spells).toEqual([])
  })
})

describe('what a pack subclass can set', () => {
  test('every effect is kept, and only the known fields', () => {
    const { pack } = loaded((p) => {
      Object.assign(sub(p), {
        hitPointBonus: { base: 2, perLevelAfter: 1, extra: 'x' },
        unarmoredDefense: { ability: 'wis', shieldAllowed: false, extra: 'x' },
        bonusSkills: { count: 2, extra: 'x' },
        admin: true,
        source: 'srd-5.2.1',
      })
      sub(p).features[0].secret = 'x'
    })
    const { subclass } = pack.subclasses[0]
    expect(subclass.hitPointBonus).toEqual({ base: 2, perLevelAfter: 1 })
    expect(subclass.unarmoredDefense).toEqual({ ability: 'wis', shieldAllowed: false })
    expect(subclass.bonusSkills).toEqual({ count: 2 })
    expect(subclass.source).toBe('example-pack') // not the source the entry claimed
    expect(subclass).not.toHaveProperty('admin')
    expect(subclass).not.toHaveProperty('class')
    expect(subclass.features[0]).toEqual({ level: 3, name: 'Lantern Domain Spells', text: expect.any(String) })
    expect(Object.keys(subclass).sort()).toEqual(['alwaysPrepared', 'bonusSkills', 'description', 'features', 'hitPointBonus', 'id', 'name', 'source', 'unarmoredDefense'])
  })

  test('text that looks like markup is kept as plain text', () => {
    const { pack } = loaded((p) => void (sub(p).features[1].text = '<img src=x onerror=alert(1)> <b>bold</b>'))
    expect(pack.subclasses[0].subclass.features[1].text).toBe('<img src=x onerror=alert(1)> <b>bold</b>')
  })
})

describe('a bad subclass is skipped and named, and the rest of the pack still loads', () => {
  test.each([['artificer'], [''], [undefined], [7], [['cleric']]])('the class %j must be a real class', (bad) => {
    const result = loaded((p) => void (sub(p).class = bad))
    expect(result.pack.subclasses).toEqual([])
    expect(result.pack.species).toHaveLength(1) // the rest loads
    expect(result.messages.join(' ')).toMatch(/subclass lantern-domain: skipped, "class" must be one of/)
  })

  test.each([['Upper'], ['has space'], ['a/b'], ['__proto__'], [''], ['x'.repeat(61)], [undefined]])('the id %j is refused', (id) => {
    const result = loaded((p) => void (sub(p).id = id))
    expect(result.pack.subclasses).toEqual([])
    expect(result.messages.join(' ')).toMatch(/skipped, its id may use only/)
  })

  test('the same id twice: the second is skipped', () => {
    const result = loaded((p) => void p.subclasses.push({ ...sub(p), name: 'Copy' }))
    expect(result.pack.subclasses).toHaveLength(1)
    expect(result.messages.join(' ')).toMatch(/subclass lantern-domain: skipped, id is used by an earlier subclass/)
  })

  test("its features must start at the class's subclass level (3) and have text", () => {
    const early = loaded((p) => void (sub(p).features[1].level = 2))
    expect(early.pack.subclasses).toEqual([])
    expect(early.messages.join(' ')).toMatch(/subclass lantern-domain: skipped.*needs a level from 3 to 20/)
    expect(loaded((p) => void (sub(p).features[2].level = 21)).pack.subclasses).toEqual([])
    expect(loaded((p) => void (sub(p).features[0].text = 'short')).pack.subclasses).toEqual([])
    expect(loaded((p) => void (sub(p).features = [])).pack.subclasses).toEqual([])
    expect(loaded((p) => void sub(p).features.push({ ...sub(p).features[0] })).pack.subclasses).toEqual([]) // the same feature twice
  })

  test('a name and a description are required', () => {
    expect(loaded((p) => void (sub(p).name = '')).pack.subclasses).toEqual([])
    expect(loaded((p) => void delete sub(p).description).pack.subclasses).toEqual([])
  })

  test.each([
    ['hitPointBonus', { base: -1, perLevelAfter: 1 }],
    ['hitPointBonus', { base: 3 }],
    ['unarmoredDefense', { ability: 'luck', shieldAllowed: true }],
    ['unarmoredDefense', { ability: 'cha' }],
    ['bonusSkills', { count: 0 }],
    ['bonusSkills', { count: 7 }],
    ['alwaysPrepared', []],
    ['alwaysPrepared', [{ level: 0, spells: ['aid'] }]],
    ['alwaysPrepared', [{ level: 3, spells: [] }]],
    ['alwaysPrepared', [{ level: 3, spells: [7] }]],
  ])('an invalid %s (%j) skips the subclass and says which part', (field, value) => {
    const result = loaded((p) => void (sub(p)[field] = value))
    expect(result.pack.subclasses).toEqual([])
    expect(result.messages.join(' ')).toMatch(new RegExp(`subclass lantern-domain: skipped.*${field}`))
  })

  test('an entry that is not an object is skipped, and "subclasses" must be a list', () => {
    const result = loaded((p) => void p.subclasses.push('text', null, 3))
    expect(result.pack.subclasses).toHaveLength(1)
    expect(result.messages.filter((message) => /not an object/.test(message))).toHaveLength(3)
    const refused = load((p) => void (p.subclasses = { not: 'a list' }))
    expect(refused).toMatchObject({ ok: false, reason: '"subclasses" must be a list' })
  })

  test('subclasses count toward the 500 entries, and one subclass cannot be huge', () => {
    const many = Array.from({ length: MAX_PACK_ENTRIES }, (_, index) => ({ ...EXAMPLE_PACK.subclasses[0], id: `sub-${index}` }))
    expect(load((p) => void (p.subclasses = many))).toMatchObject({ ok: false, reason: `the pack has more than ${MAX_PACK_ENTRIES} entries` })
    const long = loaded((p) => void (sub(p).features[0].text = 'x'.repeat(31_000)))
    expect(long.pack.subclasses).toEqual([])
    expect(long.messages.join(' ')).toMatch(/subclass lantern-domain: skipped, the entry is too long/)
  })

  test('a pack whose only entry is a bad subclass is refused, with the reason', () => {
    const result = load((p) => {
      p.species = []
      p.backgrounds = []
      p.spells = []
      sub(p).class = 'artificer'
    })
    expect(result).toMatchObject({ ok: false, reason: 'the pack has no usable entries' })
    if (!result.ok) expect(result.messages.join(' ')).toMatch(/"class" must be one of/)
  })
})

describe('the spells a pack subclass names', () => {
  test('an SRD spell by its id, or a spell in this pack by the id written in the pack: anything else skips the subclass', () => {
    const result = loaded((p) => void (sub(p).alwaysPrepared = [{ level: 3, spells: ['bless', 'moonbeam-of-doom', 'example-pack/lantern-burst'] }]))
    expect(result.pack.subclasses).toEqual([])
    // The prefixed id is not accepted: a pack is written with its own ids, and the loader adds the prefix.
    expect(result.messages.join(' ')).toMatch(/no spell with the id "moonbeam-of-doom", "example-pack\/lantern-burst"/)
  })

  test("a pack's own spell is used before an SRD spell with the same id", () => {
    const result = loaded((p) => {
      p.spells.push({ ...p.spells[0], id: 'aid', name: 'My Aid' })
      sub(p).alwaysPrepared = [{ level: 3, spells: ['aid'] }]
    })
    expect(result.pack.subclasses[0].subclass.alwaysPrepared).toEqual([{ level: 3, spells: ['example-pack/aid'] }])
  })

  test('a spell the pack lost (it was skipped as invalid) cannot be named, so the subclass is skipped with it', () => {
    const result = loaded((p) => void (p.spells[0].level = 12))
    expect(result.pack.spells).toEqual([])
    expect(result.pack.subclasses).toEqual([])
    expect(result.messages.join(' ')).toMatch(/spell example-pack\/lantern-burst: skipped/)
    expect(result.messages.join(' ')).toMatch(/subclass lantern-domain: skipped, no spell with the id "lantern-burst"/)
  })
})
