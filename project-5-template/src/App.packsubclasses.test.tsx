// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test } from 'vitest'
import App from './App'
import { EXAMPLE_PACK, EXAMPLE_PACK_TEXT } from './catalog/examplePack'
import { catalog } from './catalog/load'
import { parsePack } from './catalog/pack'
import type { Character } from './engine/character'
import { STORAGE_KEY } from './storage/characterStorage'
import { MemoryStorage } from './storage/memoryStorage'
import { savePacks } from './storage/packStorage'

afterEach(cleanup)

const sheet = () => within(screen.getByRole('region', { name: 'Character sheet' }))
const notice = () => document.querySelector('.notice')?.textContent ?? ''
const saved = (storage: MemoryStorage) => JSON.parse(storage.items.get(STORAGE_KEY) ?? 'null')?.character
const spellsView = () => within(document.getElementById('spells-heading')?.closest('section') as HTMLElement)
const subclassGroup = () => within(screen.getByRole('group', { name: 'Cleric subclass' }))

const lanternPack = () => {
  const result = parsePack(EXAMPLE_PACK_TEXT, catalog)
  if (!result.ok) throw new Error(result.reason)
  return result.pack
}

// The level 5 Human Acolyte Cleric of test-characters.md. DEX 8 is -1, and the proficiency bonus is +3 at level 5.
const cleric: Character = {
  edition: '2024', level: 5, speciesId: 'human', backgroundId: 'acolyte', classId: 'cleric', orderId: 'protector',
  baseScores: { str: 10, dex: 8, con: 13, int: 12, wis: 15, cha: 14 },
  backgroundBonus: { plusTwo: 'wis', plusOne: 'cha' },
  classSkills: ['History', 'Medicine'], speciesSkills: ['Perception'], equipmentOptionId: 'A',
  abilityImprovements: { '4': { mode: 'plusTwo', abilities: ['wis'] } },
}
const lanternCleric: Character = { ...cleric, subclassId: 'example-pack/lantern-domain', subclassSkills: ['Stealth'] }

/** A browser that holds the example pack and this character. */
function openWith(character: Character, withPack = true) {
  const storage = new MemoryStorage()
  if (withPack) savePacks(storage, [lanternPack()])
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, character }))
  render(<App storage={storage} />)
  return storage
}

describe('a subclass from a pack, in the builder', () => {
  test('the picker offers the SRD subclass and the pack one, which carries the pack name', () => {
    openWith(lanternCleric)
    expect(subclassGroup().getByLabelText('Life Domain')).toBeTruthy()
    const lantern = subclassGroup().getByLabelText('Lantern Domain (Example Pack)') as HTMLInputElement
    expect(lantern.checked).toBe(true)
    expect(subclassGroup().getByText('Carry Light into Dark Places')).toBeTruthy()
    expect(subclassGroup().getByText(/Features: Lantern Domain Spells \(level 3\), Keen Watch \(level 3\), Steady Flame \(level 6\)/)).toBeTruthy()
  })

  test("its skill picker appears, and the picked skill is proficient on the sheet", () => {
    openWith(lanternCleric)
    expect(screen.getByRole('group', { name: 'Lantern Domain skills: pick 1 (1 chosen)' })).toBeTruthy()
    // Stealth: Dex -1 + proficiency 3 = +2 (it is not proficient without the subclass's pick: -1).
    expect(sheet().getByRole('button', { name: 'Roll Stealth check, +2' })).toBeTruthy()
  })

  test('the sheet names the subclass and tags its features', () => {
    openWith(lanternCleric)
    expect(sheet().getByText('Subclass: Lantern Domain')).toBeTruthy()
    const features = sheet().getByRole('list', { name: 'Class features' })
    expect(within(features).getAllByText(/Level 3 · Lantern Domain/)).toHaveLength(2)
    expect(within(features).queryByText('Steady Flame')).toBeNull() // level 6
  })

  test("its always-prepared spells appear on the Spells tab, the pack's own spell included", async () => {
    const user = userEvent.setup()
    openWith(lanternCleric)
    await user.click(screen.getByRole('button', { name: 'Spells' }))
    expect(spellsView().getByRole('heading', { name: 'Always prepared (Lantern Domain)' })).toBeTruthy()
    const names = [...spellsView().getByRole('list', { name: 'Always prepared spells' }).querySelectorAll('summary strong')].map((element) => element.textContent)
    expect(names).toEqual(['Bless', 'Lantern Burst'])
    expect(screen.getByText('Lantern Domain always prepares: Bless, Lantern Burst. These do not count against your limits.')).toBeTruthy()
  })
})

describe('adding and removing the pack changes what a character can use', () => {
  test('loading the pack makes its subclass pickable, and choosing it asks for its skill', async () => {
    const user = userEvent.setup()
    openWith({ ...cleric, subclassId: 'life-domain' }, false)
    expect(subclassGroup().queryByLabelText(/Lantern Domain/)).toBeNull()

    await user.upload(screen.getByLabelText('Load a content pack'), new File([EXAMPLE_PACK_TEXT], 'pack.json', { type: 'application/json' }))
    await screen.findByText(/Loaded the pack "Example Pack": 1 species, 1 background, 1 spell, 1 subclass\./)
    await user.click(subclassGroup().getByLabelText('Lantern Domain (Example Pack)'))

    expect(sheet().queryByText('Armor class')).toBeNull() // one skill is still to pick
    expect(sheet().getByText('pick exactly 1 skills for Lantern Domain')).toBeTruthy()
    await user.click(within(screen.getByRole('group', { name: /Lantern Domain skills: pick 1/ })).getByLabelText('Stealth'))
    expect(sheet().getByText('Armor class')).toBeTruthy()
    expect(sheet().getByRole('button', { name: 'Roll Stealth check, +2' })).toBeTruthy()
  })

  test('removing the pack clears the subclass and its skill with a notice, and the sheet asks for a new one', async () => {
    const storage = openWith(lanternCleric)
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Remove Example Pack' }))

    expect(screen.getByText('Cleared because the pack was removed:')).toBeTruthy()
    expect(screen.getByText(/the subclass "example-pack\/lantern-domain", which the class does not offer/)).toBeTruthy()
    expect(screen.queryByLabelText(/Lantern Domain/)).toBeNull()
    expect(screen.queryByRole('group', { name: /Lantern Domain skills/ })).toBeNull()
    expect(sheet().getByText('choose your Cleric subclass')).toBeTruthy()
    expect(saved(storage).subclassId).toBeUndefined()
    expect(saved(storage).subclassSkills).toEqual([])
    expect(notice()).toMatch(/Cleared because the pack was removed/)
  })

  test('removing a pack that adds a subclass nobody uses clears nothing', async () => {
    const user = userEvent.setup()
    openWith({ ...cleric, subclassId: 'life-domain' })
    await user.click(screen.getByRole('button', { name: 'Remove Example Pack' }))
    expect(screen.queryByText(/Cleared because/)).toBeNull()
    expect((subclassGroup().getByLabelText('Life Domain') as HTMLInputElement).checked).toBe(true)
  })

  test('loading a new version without the subclass clears it, with a notice', async () => {
    const user = userEvent.setup()
    openWith(lanternCleric)
    const edited = JSON.parse(JSON.stringify(EXAMPLE_PACK))
    edited.subclasses[0].id = 'renamed-domain'
    await user.upload(screen.getByLabelText('Load a content pack'), new File([JSON.stringify(edited)], 'pack.json', { type: 'application/json' }))
    expect(await screen.findByText('Cleared because the pack was replaced:')).toBeTruthy()
    expect(subclassGroup().getByLabelText('Lantern Domain (Example Pack)')).toBeTruthy() // under its new id, not chosen
    expect((subclassGroup().getByLabelText('Lantern Domain (Example Pack)') as HTMLInputElement).checked).toBe(false)
  })

  test('the pack list says how many subclasses a pack holds', () => {
    openWith(lanternCleric)
    expect(within(screen.getByRole('list', { name: 'Loaded content packs' })).getByText(/1 species, 1 background, 1 spell, 1 subclass/)).toBeTruthy()
  })

  test('the character file keeps the pack subclass id, and a device without the pack clears it', () => {
    openWith(lanternCleric, false) // the same character on a device with no pack
    expect(screen.getByText(/Cleared from your saved character because the catalog no longer offers it/)).toBeTruthy()
    expect(screen.getByText(/the subclass "example-pack\/lantern-domain", which the class does not offer/)).toBeTruthy()
    expect(sheet().getByText('choose your Cleric subclass')).toBeTruthy()
  })
})
