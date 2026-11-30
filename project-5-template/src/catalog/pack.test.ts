import { describe, expect, test } from 'vitest'
import { EXAMPLE_PACK, EXAMPLE_PACK_TEXT } from './examplePack'
import { catalog } from './load'
import { MAX_PACK_BYTES, MAX_PACK_ENTRIES, addPack, mergeCatalog, parsePack, removePack } from './pack'

const text = (value: unknown) => JSON.stringify(value)
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value))

/** The example pack with changes applied, as the text of a file. */
function packText(change: (pack: Record<string, any>) => void): string {
  const pack = clone(EXAMPLE_PACK) as Record<string, any>
  change(pack)
  return text(pack)
}

function load(change: (pack: Record<string, any>) => void) {
  return parsePack(packText(change), catalog)
}

function loaded(change: (pack: Record<string, any>) => void) {
  const result = load(change)
  if (!result.ok) throw new Error(`expected the pack to load: ${result.reason}`)
  return result
}

function refusal(change: (pack: Record<string, any>) => void): string {
  const result = load(change)
  if (result.ok) throw new Error('expected the pack to be refused')
  return result.reason
}

describe('the example pack', () => {
  test('loads with no messages, and every entry has its pack as source and a prefixed id', () => {
    const result = parsePack(EXAMPLE_PACK_TEXT, catalog)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.messages).toEqual([])
    expect(result.pack.subclasses.map((item) => [item.classId, item.subclass.id])).toEqual([['cleric', 'example-pack/lantern-domain']])
    expect(result.pack.species.map((entry) => entry.id)).toEqual(['example-pack/glimmerfolk'])
    expect(result.pack.backgrounds.map((entry) => entry.id)).toEqual(['example-pack/lamplighter'])
    expect(result.pack.spells.map((entry) => entry.id)).toEqual(['example-pack/lantern-burst'])
    for (const entry of [...result.pack.species, ...result.pack.backgrounds, ...result.pack.spells]) {
      expect(entry.source).toBe('example-pack')
      expect(entry.edition).toBe('2024')
    }
    expect(result.pack.source).toMatchObject({ id: 'example-pack', name: 'Example Pack', license: 'CC0-1.0' })
  })

  test('keeps the exact text of the file, so it can be downloaded again unchanged', () => {
    const result = parsePack(EXAMPLE_PACK_TEXT, catalog)
    expect(result.ok && result.pack.text).toBe(EXAMPLE_PACK_TEXT)
  })
})

describe('adding packs to the catalog', () => {
  const pack = loaded(() => {}).pack
  const merged = mergeCatalog(catalog, [pack])

  test('the pack entries are added after the SRD ones, and the SRD entries are untouched', () => {
    expect(merged.species).toHaveLength(catalog.species.length + 1)
    expect(merged.backgrounds).toHaveLength(catalog.backgrounds.length + 1)
    expect(merged.spells).toHaveLength(catalog.spells.length + 1)
    expect(merged.species.slice(0, catalog.species.length)).toEqual(catalog.species)
    expect(merged.species.at(-1)?.name).toBe('Glimmerfolk')
    // The only class that changes is the one the pack's subclass is added to; every other class is the same object.
    for (const entry of merged.classes.filter((candidate) => candidate.id !== 'cleric')) expect(entry).toBe(catalog.classes.find((original) => original.id === entry.id))
  })

  test("the pack's credit is added to the sources, after the SRD's", () => {
    expect(merged.sources.map((source) => source.id)).toEqual(['srd-5.2.1', 'example-pack'])
    expect(merged.sources[1].attribution).toMatch(/CC0/)
  })

  test('a pack entry with an SRD id cannot replace the SRD entry: its id is prefixed', () => {
    const clash = loaded((p) => void (p.species[0].id = 'dwarf')).pack
    const result = mergeCatalog(catalog, [clash])
    expect(result.species.filter((entry) => entry.id === 'dwarf')).toHaveLength(1)
    expect(result.species.find((entry) => entry.id === 'dwarf')?.source).toBe('srd-5.2.1')
    expect(result.species.find((entry) => entry.id === 'example-pack/dwarf')?.name).toBe('Glimmerfolk')
  })

  test('two packs can use the same entry id without clashing', () => {
    const other = loaded((p) => {
      p.pack.id = 'other-pack'
      p.pack.name = 'Other Pack'
    }).pack
    const result = mergeCatalog(catalog, [pack, other])
    expect(result.species.map((entry) => entry.id).slice(-2)).toEqual(['example-pack/glimmerfolk', 'other-pack/glimmerfolk'])
  })

  test('adding a pack with the same id replaces the old one, and removing takes it out', () => {
    const edited = loaded((p) => void (p.species[0].name = 'Glimmer Folk')).pack
    const packs = addPack([pack], edited)
    expect(packs).toHaveLength(1)
    expect(packs[0].species[0].name).toBe('Glimmer Folk')
    expect(addPack(packs, loaded((p) => void (p.pack.id = 'second')).pack).map((entry) => entry.id)).toEqual(['example-pack', 'second'])
    expect(removePack(packs, 'example-pack')).toEqual([])
    expect(removePack(packs, 'nothing')).toEqual(packs)
  })
})

describe('a file that is not a usable pack is refused, and the reason says why', () => {
  test.each([
    ['text that is not JSON', 'not json', /not readable/],
    ['an empty file', '', /not readable/],
    ['a list', '[]', /does not hold a content pack/],
    ['null', 'null', /does not hold a content pack/],
  ])('%s', (_name, content, reason) => {
    const result = parsePack(content, catalog)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toMatch(reason)
  })

  test('another kind of Sheetforge file (a character) is not a pack', () => {
    expect(refusal((p) => void (p.kind = 'character'))).toBe('this is not a Sheetforge content pack')
    expect(refusal((p) => void (p.app = 'other'))).toBe('this is not a Sheetforge content pack')
  })

  test('a different format version is refused', () => {
    expect(refusal((p) => void (p.version = 2))).toBe('the pack was made by a different version of Sheetforge')
  })

  test('a file over 1 MB is refused before it is read', () => {
    const result = parsePack(EXAMPLE_PACK_TEXT + ' '.repeat(MAX_PACK_BYTES), catalog)
    expect(result).toMatchObject({ ok: false, reason: 'the file is too large to be a content pack' })
  })

  test('the pack must say who it is from and under what license', () => {
    expect(refusal((p) => void delete p.pack)).toMatch(/needs a "pack" section/)
    for (const field of ['id', 'name', 'license', 'url', 'attribution']) {
      expect(refusal((p) => void delete p.pack[field]), field).toBe(`the pack needs a "${field}"`)
      expect(refusal((p) => void (p.pack[field] = '   ')), field).toBe(`the pack needs a "${field}"`)
      expect(refusal((p) => void (p.pack[field] = 7)), field).toBe(`the pack needs a "${field}"`)
    }
    expect(refusal((p) => void (p.pack.author = 5))).toBe('the pack needs a "author"')
  })

  test('details have length limits', () => {
    expect(refusal((p) => void (p.pack.name = 'x'.repeat(81)))).toMatch(/"name" is longer than 80/)
    expect(refusal((p) => void (p.pack.attribution = 'x'.repeat(2001)))).toMatch(/"attribution" is longer than 2000/)
    expect(loaded((p) => void (p.pack.attribution = 'x'.repeat(2000))).ok).toBe(true)
  })

  test.each([['Example'], ['has space'], ['a/b'], ['-start'], ['café']])('the pack id %j is refused', (id) => {
    expect(refusal((p) => void (p.pack.id = id))).toMatch(/pack id may use only lowercase letters, digits and dashes/)
  })

  test('a pack id longer than 40 characters is refused, and 40 is allowed', () => {
    expect(refusal((p) => void (p.pack.id = 'x'.repeat(41)))).toMatch(/"id" is longer than 40/)
    expect(loaded((p) => void (p.pack.id = 'x'.repeat(40))).ok).toBe(true)
  })

  test('the id of a built-in source is reserved', () => {
    expect(refusal((p) => void (p.pack.id = 'srd-5.2.1'))).toMatch(/pack id may use only/) // the dot already keeps it out
    const withSource = { ...catalog, sources: [...catalog.sources, { ...catalog.sources[0], id: 'taken' }] }
    expect(parsePack(packText((p) => void (p.pack.id = 'taken')), withSource)).toMatchObject({ ok: false, reason: 'the pack id "taken" is reserved' })
  })

  test('a list that is not a list is refused', () => {
    expect(refusal((p) => void (p.species = { not: 'a list' }))).toBe('"species" must be a list')
  })

  test('more than 500 entries are refused', () => {
    const spells = Array.from({ length: MAX_PACK_ENTRIES + 1 }, (_, index) => ({ ...EXAMPLE_PACK.spells[0], id: `spell-${index}` }))
    expect(refusal((p) => void (p.spells = spells))).toBe(`the pack has more than ${MAX_PACK_ENTRIES} entries`)
    // The example's species, background and subclass take 3 places, so this is exactly the limit.
    expect(loaded((p) => void (p.spells = spells.slice(0, MAX_PACK_ENTRIES - 3))).pack.spells).toHaveLength(MAX_PACK_ENTRIES - 3)
  })
})

describe('bad entries are skipped and named, and the rest of the pack still loads', () => {
  test('an entry with an invalid field is skipped with its id and the field in the message', () => {
    const result = loaded((p) => void (p.species.push({ ...p.species[0], id: 'broken', speed: 'fast' })))
    expect(result.pack.species.map((entry) => entry.id)).toEqual(['example-pack/glimmerfolk'])
    expect(result.messages).toHaveLength(1)
    expect(result.messages[0]).toMatch(/species example-pack\/broken: skipped.*speed/)
  })

  test('an entry id may use only lowercase letters, digits and dashes', () => {
    for (const id of ['Upper', 'has space', 'a/b', '__proto__', '', 'x'.repeat(61)]) {
      const result = loaded((p) => void p.species.push({ ...p.species[0], id }))
      expect(result.pack.species, id).toHaveLength(1)
      expect(result.messages.join(' '), id).toMatch(/skipped, its id may use only/)
    }
  })

  test('an entry with no id, or that is not an object, is skipped', () => {
    const result = loaded((p) => {
      delete p.species[0].id
      p.backgrounds.push('text', null, 3)
    })
    expect(result.pack.species).toEqual([])
    expect(result.pack.backgrounds).toHaveLength(1)
    expect(result.messages.filter((message) => /not an object/.test(message))).toHaveLength(3)
    expect(result.messages.join(' ')).toMatch(/species #1: skipped, its id/)
  })

  test('the same id twice: the second is skipped', () => {
    const result = loaded((p) => void p.spells.push({ ...p.spells[0], name: 'Copy' }))
    expect(result.pack.spells).toHaveLength(1)
    expect(result.messages.join(' ')).toMatch(/id is used by an earlier entry/)
  })

  test('a spell goes only on the lists of real classes', () => {
    const result = loaded((p) => void p.spells.push({ ...p.spells[0], id: 'bad-class', classes: ['wizard', 'artificer'] }))
    expect(result.pack.spells).toHaveLength(1)
    expect(result.messages.join(' ')).toMatch(/spell bad-class: skipped, classes must be class ids .*not artificer/)
  })

  test('a spell level above 9, and a background with unknown skills, are skipped', () => {
    const result = loaded((p) => {
      p.spells.push({ ...p.spells[0], id: 'too-high', level: 10 })
      p.backgrounds.push({ ...p.backgrounds[0], id: 'odd', skillProficiencies: ['Juggling', 'Stealth'] })
    })
    expect(result.pack.spells).toHaveLength(1)
    expect(result.pack.backgrounds).toHaveLength(1)
    expect(result.messages).toHaveLength(2)
  })

  test('one entry cannot be huge', () => {
    const result = loaded((p) => void p.spells.push({ ...p.spells[0], id: 'long', description: 'x'.repeat(31_000) }))
    expect(result.pack.spells).toHaveLength(1)
    expect(result.messages.join(' ')).toMatch(/spell long: skipped, the entry is too long/)
  })

  test('a pack whose every entry is bad is refused, with the messages', () => {
    const result = load((p) => {
      p.species = [{ ...p.species[0], speed: 0 }]
      p.backgrounds = []
      p.spells = []
    })
    expect(result).toMatchObject({ ok: false, reason: 'the pack has no usable entries' })
    if (!result.ok) expect(result.messages.join(' ')).toMatch(/speed/)
  })

  test('a pack with no entry lists is refused', () => {
    expect(refusal((p) => {
      delete p.species
      delete p.backgrounds
      delete p.spells
    })).toBe('the pack has no usable entries')
  })

  test('kinds of content a pack cannot hold yet are ignored with a message', () => {
    const result = loaded((p) => {
      p.classes = [{ id: 'artificer' }]
      p.armor = [{ id: 'cloth' }]
    })
    expect(result.messages).toEqual(['"classes" is not supported in a content pack yet and was ignored', '"armor" is not supported in a content pack yet and was ignored'])
    expect(mergeCatalog(catalog, [result.pack]).classes.map((entry) => entry.id)).toEqual(catalog.classes.map((entry) => entry.id)) // no new class
    expect(mergeCatalog(catalog, [result.pack]).armor).toBe(catalog.armor)
  })
})

describe('what a pack entry can and cannot set', () => {
  test('only the known fields are kept: an entry cannot add fields or claim another edition or source', () => {
    const result = loaded((p) => {
      Object.assign(p.species[0], { edition: '2014', source: 'srd-5.2.1', extra: 'x', admin: true })
      p.species[0].traits[0].secret = 'x'
    })
    const [species] = result.pack.species
    expect(species.edition).toBe('2024')
    expect(species.source).toBe('example-pack')
    expect(species).not.toHaveProperty('extra')
    expect(species).not.toHaveProperty('admin')
    expect(species.traits[0]).toEqual({ name: 'Soft Glow', text: expect.any(String) })
    expect(Object.keys(species).sort()).toEqual(['creatureType', 'darkvision', 'edition', 'id', 'name', 'sizes', 'source', 'speed', 'traits'])
  })

  test('a "__proto__" key in the file does not change how entries behave', () => {
    const file = text(EXAMPLE_PACK).replace('"species":', '"__proto__": {"polluted": true}, "species":')
    const result = parsePack(file, catalog)
    expect(result.ok).toBe(true)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    if (result.ok) expect(result.messages.join(' ')).toMatch(/__proto__/)
  })

  test('an optional field that is absent stays absent', () => {
    const result = loaded((p) => {
      delete p.species[0].darkvision
    })
    expect(Object.keys(result.pack.species[0])).not.toContain('darkvision')
  })

  test('text that looks like markup is kept as plain text for the screens to show as text', () => {
    const result = loaded((p) => void (p.species[0].traits[0].text = '<img src=x onerror=alert(1)> <b>bold</b>'))
    expect(result.pack.species[0].traits[0].text).toBe('<img src=x onerror=alert(1)> <b>bold</b>')
  })
})
