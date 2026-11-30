import { describe, expect, test } from 'vitest'
import { EXAMPLE_PACK, EXAMPLE_PACK_TEXT } from '../catalog/examplePack'
import { catalog } from '../catalog/load'
import { parsePack, type ContentPack } from '../catalog/pack'
import { MemoryStorage } from './memoryStorage'
import { PACKS_KEY, loadPacks, savePacks } from './packStorage'

function pack(id = 'example-pack'): ContentPack {
  const file = JSON.stringify({ ...EXAMPLE_PACK, pack: { ...EXAMPLE_PACK.pack, id } })
  const result = parsePack(file, catalog)
  if (!result.ok) throw new Error(result.reason)
  return result.pack
}

describe('saving content packs', () => {
  test('packs survive a save and a load, as the same entries and the same file text', () => {
    const storage = new MemoryStorage()
    const packs = [pack('first'), pack('second')]
    expect(savePacks(storage, packs)).toEqual({ ok: true })
    const loaded = loadPacks(storage, catalog)
    expect(loaded.messages).toEqual([])
    expect(loaded.packs).toEqual(packs)
    expect(loaded.packs.map((entry) => entry.text)).toEqual(packs.map((entry) => entry.text))
  })

  test('nothing saved gives no packs and no message', () => {
    expect(loadPacks(new MemoryStorage(), catalog)).toEqual({ packs: [], messages: [] })
  })

  test('saving an empty list removes the saved packs', () => {
    const storage = new MemoryStorage()
    savePacks(storage, [pack()])
    expect(storage.items.has(PACKS_KEY)).toBe(true)
    savePacks(storage, [])
    expect(storage.items.has(PACKS_KEY)).toBe(false)
  })

  test('without browser storage nothing is saved, and the reason is given', () => {
    expect(savePacks(undefined, [pack()])).toEqual({ ok: false, reason: 'browser storage is not available' })
    expect(loadPacks(undefined, catalog)).toEqual({ packs: [], messages: [] })
  })

  test('storage that throws when full is reported, not crashed on', () => {
    const full = { getItem: () => null, setItem: () => { throw new Error('quota') }, removeItem: () => {} }
    expect(savePacks(full, [pack()])).toEqual({ ok: false, reason: 'browser storage is full or blocked' })
    const broken = { getItem: () => { throw new Error('blocked') }, setItem: () => {}, removeItem: () => {} }
    expect(loadPacks(broken, catalog)).toEqual({ packs: [], messages: [] })
  })
})

describe('reading saved packs back', () => {
  test('damaged saved text is reported, and nothing loads', () => {
    const storage = new MemoryStorage()
    storage.setItem(PACKS_KEY, '{not json')
    expect(loadPacks(storage, catalog)).toEqual({ packs: [], messages: ['Your saved content packs could not be read, so none were loaded.'] })
  })

  test.each([['a different version', { version: 2, packs: [EXAMPLE_PACK_TEXT] }], ['no list', { version: 1 }], ['a list that is not a list', { version: 1, packs: 'x' }], ['null', null]])(
    'saved text with %s loads nothing and says so',
    (_name, saved) => {
      const storage = new MemoryStorage()
      storage.setItem(PACKS_KEY, JSON.stringify(saved))
      const result = loadPacks(storage, catalog)
      expect(result.packs).toEqual([])
      expect(result.messages).toHaveLength(1)
    },
  )

  test('a pack that can no longer be read is dropped with a message, and the others still load', () => {
    const storage = new MemoryStorage()
    storage.setItem(PACKS_KEY, JSON.stringify({ version: 1, packs: [pack('good').text, 'garbage', 7, JSON.stringify({ app: 'sheetforge', kind: 'content-pack', version: 9 })] }))
    const result = loadPacks(storage, catalog)
    expect(result.packs.map((entry) => entry.id)).toEqual(['good'])
    expect(result.messages).toHaveLength(3)
    expect(result.messages[0]).toMatch(/not readable text/)
  })

  test('two saved packs with the same id load once', () => {
    const storage = new MemoryStorage()
    const text = pack('same').text
    storage.setItem(PACKS_KEY, JSON.stringify({ version: 1, packs: [text, text] }))
    const result = loadPacks(storage, catalog)
    expect(result.packs).toHaveLength(1)
    expect(result.messages).toHaveLength(1)
  })

  test('a saved pack is checked again on load, so an edited one cannot slip in a bad entry', () => {
    const edited = JSON.parse(pack('edited').text)
    edited.species[0].speed = 'fast'
    const storage = new MemoryStorage()
    storage.setItem(PACKS_KEY, JSON.stringify({ version: 1, packs: [JSON.stringify(edited), pack('fine').text] }))
    const result = loadPacks(storage, catalog)
    expect(result.packs.map((entry) => entry.id)).toEqual(['edited', 'fine']) // the pack loads; its bad entry is skipped
    expect(result.packs[0].species).toEqual([])
  })
})
