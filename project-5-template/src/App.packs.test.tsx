// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test } from 'vitest'
import App from './App'
import { EXAMPLE_PACK, EXAMPLE_PACK_TEXT } from './catalog/examplePack'
import { STORAGE_KEY } from './storage/characterStorage'
import { MemoryStorage } from './storage/memoryStorage'
import { PACKS_KEY } from './storage/packStorage'

afterEach(cleanup)

type User = ReturnType<typeof userEvent.setup>

const sheet = () => within(screen.getByRole('region', { name: 'Character sheet' }))
const stat = (label: string) => sheet().getByText(label).nextElementSibling?.textContent ?? ''
const packInput = () => screen.getByLabelText('Load a content pack') as HTMLInputElement
const file = (text: string) => new File([text], 'pack.json', { type: 'application/json' })
const savedCharacter = (storage: MemoryStorage) => JSON.parse(storage.items.get(STORAGE_KEY) ?? 'null')?.character
const speciesOptions = () => [...(screen.getByLabelText('Species') as HTMLSelectElement).options].map((option) => option.text)
const loadedPacks = () => screen.queryByRole('list', { name: 'Loaded content packs' })

/** The example pack with changes applied, as the text of a file. */
function packWith(change: (pack: Record<string, any>) => void): string {
  const pack = JSON.parse(EXAMPLE_PACK_TEXT)
  change(pack)
  return JSON.stringify(pack)
}

async function loadPack(user: User, text = EXAMPLE_PACK_TEXT) {
  await user.upload(packInput(), file(text))
}

/** Builds a Glimmerfolk Lamplighter Sorcerer (all from the example pack but the class) through the page controls. */
async function buildGlimmerfolkSorcerer(user: User) {
  await user.selectOptions(screen.getByLabelText('Species'), 'Glimmerfolk (Example Pack)')
  await user.selectOptions(screen.getByLabelText('Background'), 'Lamplighter (Example Pack)')
  await user.selectOptions(screen.getByLabelText('Class'), 'Sorcerer')
  await user.selectOptions(screen.getByLabelText('Strength'), '8')
  await user.selectOptions(screen.getByLabelText('Dexterity'), '13')
  await user.selectOptions(screen.getByLabelText('Constitution'), '14')
  await user.selectOptions(screen.getByLabelText('Intelligence'), '10')
  await user.selectOptions(screen.getByLabelText('Wisdom'), '12')
  await user.selectOptions(screen.getByLabelText('Charisma'), '15')
  await user.selectOptions(screen.getByLabelText('+2 to'), 'Charisma')
  await user.selectOptions(screen.getByLabelText('+1 to'), 'Dexterity')
  const skills = within(screen.getByRole('group', { name: /Class skills/ }))
  await user.click(skills.getByLabelText('Arcana'))
  await user.click(skills.getByLabelText('Deception'))
  await user.click(screen.getByLabelText(/^A: Spear/))
}

describe('the example pack', () => {
  test('can be downloaded as a starting point', async () => {
    const downloads: { name: string; text: string }[] = []
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} download={(name, text) => downloads.push({ name, text })} />)
    await user.click(screen.getByRole('button', { name: 'Download an example pack' }))
    expect(downloads).toEqual([{ name: 'example-pack.json', text: EXAMPLE_PACK_TEXT }])
  })

  test('loads, is listed, and its species and background appear in the lists with the pack name', async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    expect(loadedPacks()).toBeNull()
    expect(speciesOptions()).not.toContain('Glimmerfolk (Example Pack)')

    await loadPack(user)

    expect((await screen.findByText(/Loaded the pack "Example Pack": 1 species, 1 background, 1 spell, 1 subclass\./)).textContent).toBeTruthy()
    const list = within(loadedPacks() as HTMLElement)
    expect(list.getByText('Example Pack')).toBeTruthy()
    expect(list.getByText(/by Your name/)).toBeTruthy()
    expect(list.getByText(/License: CC0-1.0/)).toBeTruthy()
    expect(speciesOptions()).toContain('Glimmerfolk (Example Pack)')
    expect(speciesOptions()).toContain('Dwarf') // the SRD ones are unchanged and carry no pack name
    expect([...(screen.getByLabelText('Background') as HTMLSelectElement).options].map((option) => option.text)).toContain('Lamplighter (Example Pack)')
  })

  test("its credit is added to the page's credits", async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    const credits = () => document.querySelector('footer')?.textContent ?? ''
    expect(credits()).not.toMatch(/CC0 1.0/)
    await loadPack(user)
    await screen.findByText(/Loaded the pack/)
    expect(credits()).toMatch(/System Reference Document 5.2.1/)
    expect(credits()).toMatch(/Example content written for Sheetforge and released under CC0 1.0/)
  })
})

describe('building a character from a pack', () => {
  test('a Glimmerfolk Lamplighter Sorcerer matches the hand calculation', async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await loadPack(user)
    await screen.findByText(/Loaded the pack/)
    await buildGlimmerfolkSorcerer(user)

    // Scores: DEX 13 + 1 = 14 (+2), CON 14 (+2), CHA 15 + 2 = 17 (+3). Proficiency +2.
    expect(screen.getByText(/Glimmerfolk Sorcerer, level 1/)).toBeTruthy()
    expect(stat('Armor class')).toBe('12') // 10 + Dex 2, no armor
    expect(stat('Hit points (max)')).toBe('8') // d6 + Con 2
    expect(stat('Speed')).toBe('30 ft.') // from the pack's species
    expect(stat('Darkvision')).toBe('60 ft.') // from the pack's species
    expect(stat('Spell save DC')).toBe('13') // 8 + 2 + 3
    // Persuasion and Investigation are the Lamplighter's skills: 3 + 2 = +5 and 0 + 2 = +2.
    expect(sheet().getByRole('button', { name: 'Roll Persuasion check, +5' })).toBeTruthy()
    expect(sheet().getByRole('button', { name: 'Roll Investigation check, +2' })).toBeTruthy()
    expect(sheet().getByText('Tools:', { exact: false }).textContent).toMatch(/Tinker's Tools/)
  })

  test("a pack spell is offered to the classes it names, and gets a save DC like any spell", async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await loadPack(user)
    await screen.findByText(/Loaded the pack/)
    await buildGlimmerfolkSorcerer(user)

    await user.click(within(screen.getByRole('list', { name: 'Sorcerer spells' })).getByLabelText('Lantern Burst'))
    await user.click(screen.getByRole('button', { name: 'Spells' }))
    const spells = within(document.getElementById('spells-heading')?.closest('section') as HTMLElement)
    expect(spells.getByText('Lantern Burst')).toBeTruthy()
    expect(spells.getByText('Dexterity save, DC 13')).toBeTruthy()
  })

  test('a pack spell is not offered to a class it does not name', async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await loadPack(user)
    await screen.findByText(/Loaded the pack/)
    await user.selectOptions(screen.getByLabelText('Class'), 'Warlock')
    expect(within(screen.getByRole('list', { name: 'Warlock spells' })).queryByLabelText('Lantern Burst')).toBeNull()
  })

  test('the saved character refers to the pack entry by its prefixed id', async () => {
    const storage = new MemoryStorage()
    const user = userEvent.setup()
    render(<App storage={storage} />)
    await loadPack(user)
    await screen.findByText(/Loaded the pack/)
    await user.selectOptions(screen.getByLabelText('Species'), 'Glimmerfolk (Example Pack)')
    expect(savedCharacter(storage).speciesId).toBe('example-pack/glimmerfolk')
  })
})

describe('packs are kept between visits', () => {
  test('a reload brings back the pack and the character that uses it', async () => {
    const storage = new MemoryStorage()
    const user = userEvent.setup()
    const first = render(<App storage={storage} />)
    await loadPack(user)
    await screen.findByText(/Loaded the pack/)
    await buildGlimmerfolkSorcerer(user)
    first.unmount()

    render(<App storage={storage} />)
    expect(within(loadedPacks() as HTMLElement).getByText('Example Pack')).toBeTruthy()
    expect((screen.getByLabelText('Species') as HTMLSelectElement).value).toBe('example-pack/glimmerfolk')
    expect(stat('Darkvision')).toBe('60 ft.')
    expect(document.querySelector('.notice')).toBeNull() // nothing was cleared
  })

  test('removing the pack takes it away for good, and clears what used it, with a notice', async () => {
    const storage = new MemoryStorage()
    const user = userEvent.setup()
    const first = render(<App storage={storage} />)
    await loadPack(user)
    await screen.findByText(/Loaded the pack/)
    await buildGlimmerfolkSorcerer(user)

    await user.click(screen.getByRole('button', { name: 'Remove Example Pack' }))

    expect(loadedPacks()).toBeNull()
    expect(speciesOptions()).not.toContain('Glimmerfolk (Example Pack)')
    expect(screen.getByText('Cleared because the pack was removed:')).toBeTruthy()
    expect(screen.getByText(/species "example-pack\/glimmerfolk", which the catalog does not offer/)).toBeTruthy()
    expect(screen.getByText(/background "example-pack\/lamplighter", which the catalog does not offer/)).toBeTruthy()
    expect((screen.getByLabelText('Species') as HTMLSelectElement).value).toBe('')
    expect((screen.getByLabelText('Class') as HTMLSelectElement).value).toBe('sorcerer') // the rest of the character stays
    expect(savedCharacter(storage).speciesId).toBeUndefined()
    expect(storage.items.has(PACKS_KEY)).toBe(false)
    expect(document.querySelector('footer')?.textContent).not.toMatch(/CC0 1.0/)
    first.unmount()

    render(<App storage={storage} />) // and it stays gone after a reload
    expect(loadedPacks()).toBeNull()
  })

  test('removing a pack nothing uses clears nothing', async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await user.selectOptions(screen.getByLabelText('Class'), 'Fighter')
    await loadPack(user)
    await screen.findByText(/Loaded the pack/)
    await user.click(screen.getByRole('button', { name: 'Remove Example Pack' }))
    expect(screen.queryByText(/Cleared because/)).toBeNull()
    expect((screen.getByLabelText('Class') as HTMLSelectElement).value).toBe('fighter')
  })

  test('a saved pack that has become unreadable is dropped with a message, and the character that used it is cleared', async () => {
    const storage = new MemoryStorage()
    const user = userEvent.setup()
    const first = render(<App storage={storage} />)
    await loadPack(user)
    await screen.findByText(/Loaded the pack/)
    await user.selectOptions(screen.getByLabelText('Species'), 'Glimmerfolk (Example Pack)')
    first.unmount()
    storage.setItem(PACKS_KEY, JSON.stringify({ version: 1, packs: ['damaged'] }))

    render(<App storage={storage} />)
    expect(screen.getByText(/A saved content pack could not be read/)).toBeTruthy()
    expect(loadedPacks()).toBeNull()
    expect(screen.getByText(/Cleared from your saved character because the catalog no longer offers it/)).toBeTruthy()
    expect((screen.getByLabelText('Species') as HTMLSelectElement).value).toBe('')
  })

  test('if the packs cannot be saved, the player is told they last only while the page is open', async () => {
    const full = new MemoryStorage()
    const real = full.setItem.bind(full)
    full.setItem = (key, value) => {
      if (key === PACKS_KEY) throw new Error('quota')
      real(key, value)
    }
    const user = userEvent.setup()
    render(<App storage={full} />)
    await loadPack(user)
    expect((await screen.findByText(/Your packs could not be saved \(browser storage is full or blocked\)/)).textContent).toBeTruthy()
    expect(speciesOptions()).toContain('Glimmerfolk (Example Pack)') // it still works for now
  })
})

describe('loading a second version of a pack, and bad files', () => {
  test('a pack with the same id replaces the old one, and a character keeps what is still there', async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await loadPack(user)
    await screen.findByText(/Loaded the pack/)
    await user.selectOptions(screen.getByLabelText('Species'), 'Glimmerfolk (Example Pack)')

    await loadPack(user, packWith((pack) => void (pack.species[0].speed = 35)))
    expect((await screen.findByText(/Replaced the pack "Example Pack"/)).textContent).toBeTruthy()
    expect(within(loadedPacks() as HTMLElement).getAllByRole('listitem')).toHaveLength(1)
    expect((screen.getByLabelText('Species') as HTMLSelectElement).value).toBe('example-pack/glimmerfolk')
  })

  test('a replacement that no longer has an entry clears the choice that used it, with a notice', async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await loadPack(user)
    await screen.findByText(/Loaded the pack/)
    await user.selectOptions(screen.getByLabelText('Species'), 'Glimmerfolk (Example Pack)')

    await loadPack(user, packWith((pack) => void (pack.species[0].id = 'renamed')))
    expect(await screen.findByText('Cleared because the pack was replaced:')).toBeTruthy()
    expect((screen.getByLabelText('Species') as HTMLSelectElement).value).toBe('')
    expect(speciesOptions()).toContain('Glimmerfolk (Example Pack)') // under its new id
  })

  test.each([
    ['not JSON', 'hello', /not readable/],
    ['a character file', JSON.stringify({ app: 'sheetforge', kind: 'character', version: 1, character: {} }), /not a Sheetforge content pack/],
    ['no license', packWith((pack) => void delete pack.pack.license), /needs a "license"/],
    [
      'no usable entries',
      packWith((pack) => {
        pack.species[0].speed = 0
        pack.backgrounds = []
        pack.spells = []
      }),
      /no usable entries/,
    ],
  ])('a bad file (%s) is refused, says why, and changes nothing', async (_name, text, reason) => {
    const storage = new MemoryStorage()
    const user = userEvent.setup()
    render(<App storage={storage} />)
    await user.selectOptions(screen.getByLabelText('Class'), 'Wizard')

    await loadPack(user, text)

    expect((await screen.findByRole('alert')).textContent).toMatch(reason)
    expect(loadedPacks()).toBeNull()
    expect(storage.items.has(PACKS_KEY)).toBe(false)
    expect((screen.getByLabelText('Class') as HTMLSelectElement).value).toBe('wizard')
  })

  test('a pack with some bad entries loads the good ones and lists what was skipped', async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await loadPack(user, packWith((pack) => void pack.species.push({ ...pack.species[0], id: 'broken', speed: 'fast' })))

    const outcome = await screen.findByText(/Loaded the pack "Example Pack": 1 species/)
    const notice = outcome.closest('.notice') as HTMLElement
    expect(within(notice).getByText('Skipped:')).toBeTruthy()
    expect(within(notice).getByText(/species example-pack\/broken: skipped.*speed/)).toBeTruthy()
    expect(speciesOptions()).toContain('Glimmerfolk (Example Pack)')
    expect(speciesOptions().filter((text) => /broken/i.test(text))).toEqual([])
  })

  test('pack text with markup is shown as text, not as markup', async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await loadPack(user, packWith((pack) => void (pack.species[0].traits[0].text = '<img src=x onerror=alert(1)>')))
    await screen.findByText(/Loaded the pack/)
    await user.selectOptions(screen.getByLabelText('Species'), 'Glimmerfolk (Example Pack)')
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeTruthy()
    // No image was made from the pack's text. (The page has its own brand icon, so look for the pack's `src=x` image, not any image.)
    expect(document.querySelector('img[src="x"]')).toBeNull()
  })

  test('a downloaded pack is the same file that was loaded', async () => {
    const downloads: { name: string; text: string }[] = []
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} download={(name, text) => downloads.push({ name, text })} />)
    const text = JSON.stringify(EXAMPLE_PACK)
    await loadPack(user, text)
    await screen.findByText(/Loaded the pack/)
    await user.click(screen.getByRole('button', { name: 'Download Example Pack' }))
    expect(downloads).toEqual([{ name: 'example-pack.json', text }])
  })
})
