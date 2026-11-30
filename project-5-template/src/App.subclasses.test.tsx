// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test } from 'vitest'
import App from './App'
import type { Character } from './engine/character'
import { STORAGE_KEY } from './storage/characterStorage'
import { MemoryStorage } from './storage/memoryStorage'

afterEach(cleanup)

type User = ReturnType<typeof userEvent.setup>

const sheet = () => within(screen.getByRole('region', { name: 'Character sheet' }))
const stat = (label: string) => sheet().getByText(label).nextElementSibling?.textContent ?? ''
const notice = () => document.querySelector('.notice')?.textContent ?? ''
const saved = (storage: MemoryStorage) => JSON.parse(storage.items.get(STORAGE_KEY) ?? 'null')?.character
const setLevel = (user: User, level: number) => user.selectOptions(screen.getByLabelText('Level'), String(level))
const subclassGroup = (className: string) => screen.queryByRole('group', { name: `${className} subclass` })
const spellsView = () => within(document.getElementById('spells-heading')?.closest('section') as HTMLElement)

/** A browser that already holds this character, as it would after the player built it and closed the page. */
function openWith(character: Character) {
  const storage = new MemoryStorage()
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, character }))
  render(<App storage={storage} />)
  return storage
}

async function buildFighter(user: User) {
  await user.selectOptions(screen.getByLabelText('Species'), 'Dwarf')
  await user.selectOptions(screen.getByLabelText('Background'), 'Soldier')
  await user.selectOptions(screen.getByLabelText('Class'), 'Fighter')
  await user.selectOptions(screen.getByLabelText('Strength'), '15')
  await user.selectOptions(screen.getByLabelText('Dexterity'), '13')
  await user.selectOptions(screen.getByLabelText('Constitution'), '14')
  await user.selectOptions(screen.getByLabelText('Intelligence'), '10')
  await user.selectOptions(screen.getByLabelText('Wisdom'), '12')
  await user.selectOptions(screen.getByLabelText('Charisma'), '8')
  await user.selectOptions(screen.getByLabelText('+2 to'), 'Strength')
  await user.selectOptions(screen.getByLabelText('+1 to'), 'Constitution')
  await user.click(screen.getByLabelText('Perception'))
  await user.click(screen.getByLabelText('Survival'))
  await user.click(screen.getByLabelText(/^A: Chain Mail/))
}

const bard: Character = {
  edition: '2024', level: 3, speciesId: 'human', backgroundId: 'soldier', classId: 'bard', subclassId: 'college-of-lore',
  baseScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
  backgroundBonus: { plusTwo: 'dex', plusOne: 'con' },
  classSkills: ['Performance', 'Persuasion', 'Deception'], speciesSkills: ['Perception'], equipmentOptionId: 'A',
}

const cleric: Character = {
  edition: '2024', level: 5, speciesId: 'human', backgroundId: 'acolyte', classId: 'cleric', subclassId: 'life-domain', orderId: 'protector',
  baseScores: { str: 10, dex: 8, con: 13, int: 12, wis: 15, cha: 14 },
  backgroundBonus: { plusTwo: 'wis', plusOne: 'cha' },
  classSkills: ['History', 'Medicine'], speciesSkills: ['Perception'], equipmentOptionId: 'A',
  abilityImprovements: { '4': { mode: 'plusTwo', abilities: ['wis'] } },
}

describe('choosing a subclass', () => {
  test('there is no picker before level 3, and one from level 3', async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await buildFighter(user)
    expect(subclassGroup('Fighter')).toBeNull()
    await setLevel(user, 2)
    expect(subclassGroup('Fighter')).toBeNull()

    await setLevel(user, 3)
    const group = within(subclassGroup('Fighter') as HTMLElement)
    expect(group.getByLabelText('Champion')).toBeTruthy()
    expect(group.getByText('Pursue Physical Excellence in Combat')).toBeTruthy()
    expect(group.getByText(/Features: Improved Critical \(level 3\), Remarkable Athlete \(level 3\), Additional Fighting Style \(level 7\)/)).toBeTruthy()
  })

  test('the sheet waits for it, then shows the subclass and its features', async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await buildFighter(user)
    await setLevel(user, 3)
    expect(sheet().queryByText('Armor class')).toBeNull()
    expect(sheet().getByText('choose your Fighter subclass')).toBeTruthy()

    await user.click(screen.getByLabelText('Champion'))

    expect(stat('Armor class')).toBe('16')
    expect(sheet().getByText('Subclass: Champion')).toBeTruthy()
    const features = sheet().getByRole('list', { name: 'Class features' })
    const names = [...features.querySelectorAll('summary strong')].map((element) => element.textContent)
    expect(names.slice(-2)).toEqual(['Improved Critical', 'Remarkable Athlete'])
    expect(within(features).getAllByText(/Level 3 · Champion/)).toHaveLength(2)
  })

  test('the choice is saved and comes back after a reload', async () => {
    const storage = new MemoryStorage()
    const user = userEvent.setup()
    const first = render(<App storage={storage} />)
    await buildFighter(user)
    await setLevel(user, 3)
    await user.click(screen.getByLabelText('Champion'))
    expect(saved(storage).subclassId).toBe('champion')
    first.unmount()

    render(<App storage={storage} />)
    expect((screen.getByLabelText('Champion') as HTMLInputElement).checked).toBe(true)
    expect(sheet().getByText('Subclass: Champion')).toBeTruthy()
  })

  test('going below level 3 removes the subclass, with a notice', async () => {
    const storage = new MemoryStorage()
    const user = userEvent.setup()
    render(<App storage={storage} />)
    await buildFighter(user)
    await setLevel(user, 3)
    await user.click(screen.getByLabelText('Champion'))

    await setLevel(user, 2)
    expect(notice()).toMatch(/the Champion subclass, which the character does not have until level 3/)
    expect(subclassGroup('Fighter')).toBeNull()
    expect(saved(storage).subclassId).toBeUndefined()
    expect(stat('Armor class')).toBe('16') // the sheet is fine without one at level 2
    expect(sheet().queryByText(/Subclass:/)).toBeNull()
  })

  test("changing class clears the old class's subclass and offers the new class's", async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await buildFighter(user)
    await setLevel(user, 3)
    await user.click(screen.getByLabelText('Champion'))

    await user.selectOptions(screen.getByLabelText('Class'), 'Barbarian')
    expect(notice()).toMatch(/the subclass "champion", which the class does not offer/)
    expect(screen.queryByLabelText('Champion')).toBeNull()
    expect(within(subclassGroup('Barbarian') as HTMLElement).getByLabelText('Path of the Berserker')).toBeTruthy()
  })
})

describe('Draconic Sorcery on the page', () => {
  test('a level 3 Human Criminal Sorcerer has Draconic Resilience: hit points and armor class', async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await user.selectOptions(screen.getByLabelText('Species'), 'Human')
    await user.selectOptions(screen.getByLabelText('Background'), 'Criminal')
    await user.selectOptions(screen.getByLabelText('Class'), 'Sorcerer')
    for (const [label, value] of [['Strength', '8'], ['Dexterity', '14'], ['Constitution', '13'], ['Intelligence', '10'], ['Wisdom', '12'], ['Charisma', '15']]) {
      await user.selectOptions(screen.getByLabelText(label), value)
    }
    await user.selectOptions(screen.getByLabelText('+2 to'), 'Dexterity')
    await user.selectOptions(screen.getByLabelText('+1 to'), 'Constitution')
    const skills = within(screen.getByRole('group', { name: /Class skills/ }))
    await user.click(skills.getByLabelText('Arcana'))
    await user.click(skills.getByLabelText('Persuasion'))
    await user.click(within(screen.getByRole('group', { name: /Human skill/ })).getByLabelText('Perception'))
    await user.click(screen.getByLabelText(/^A: Spear/))
    expect(stat('Armor class')).toBe('13') // level 1: 10 + Dex 3
    expect(stat('Hit points (max)')).toBe('8')

    await setLevel(user, 3)
    await user.click(screen.getByLabelText('Draconic Sorcery'))

    // Dex 16 (+3), Con 14 (+2), Cha 15 (+2). Hit points: 6 + 2 + 2 x (4 + 2) = 20, plus 3 from Draconic Resilience.
    expect(stat('Hit points (max)')).toBe('23')
    expect(stat('Armor class')).toBe('15') // 10 + Dex 3 + Cha 2
    expect(stat('Spell save DC')).toBe('12') // 8 + 2 + 2
  })
})

describe('College of Lore on the page', () => {
  test('three skills must be picked, and the sheet waits for them', async () => {
    const user = userEvent.setup()
    openWith(bard)
    expect(sheet().queryByText('Armor class')).toBeNull()
    expect(sheet().getByText('pick exactly 3 skills for College of Lore')).toBeTruthy()

    const lore = within(screen.getByRole('group', { name: /College of Lore skills: pick 3/ }))
    for (const skill of ['Insight', 'Stealth', 'Arcana']) await user.click(lore.getByLabelText(skill))

    // Proficiency +2. DEX 16 (+3), WIS 12 (+1), INT 10 (0).
    expect(sheet().getByRole('button', { name: 'Roll Stealth check, +5' })).toBeTruthy()
    expect(sheet().getByRole('button', { name: 'Roll Insight check, +3' })).toBeTruthy()
    expect(sheet().getByRole('button', { name: 'Roll Arcana check, +2' })).toBeTruthy()
    expect(sheet().getByRole('button', { name: 'Roll Acrobatics check, +3' })).toBeTruthy() // not proficient
    expect(stat('Hit points (max)')).toBe('24') // d8: 8 + 2 + 2 x (5 + 2)
  })

  test('once three are picked the rest are locked, and skills the character already has cannot be picked', async () => {
    const user = userEvent.setup()
    openWith({ ...bard, subclassSkills: ['Insight', 'Stealth'] })
    const lore = () => within(screen.getByRole('group', { name: /College of Lore skills: pick 3/ }))
    expect((lore().getByLabelText('Nature') as HTMLInputElement).disabled).toBe(false)
    expect((lore().getByLabelText(/Athletics/) as HTMLInputElement).disabled).toBe(true) // from the Soldier background
    expect(lore().getByLabelText('Athletics (already proficient)')).toBeTruthy()
    expect((lore().getByLabelText('Performance (already proficient)') as HTMLInputElement).disabled).toBe(true) // a Bard skill pick
    expect((lore().getByLabelText('Perception (already proficient)') as HTMLInputElement).disabled).toBe(true) // the Human's

    await user.click(lore().getByLabelText('Arcana'))
    expect((lore().getByLabelText('Nature') as HTMLInputElement).disabled).toBe(true)
    await user.click(lore().getByLabelText('Arcana')) // taking one back frees the others
    expect((lore().getByLabelText('Nature') as HTMLInputElement).disabled).toBe(false)
  })

  test('no skill picker appears for a subclass that does not give skills', async () => {
    const user = userEvent.setup()
    render(<App storage={new MemoryStorage()} />)
    await buildFighter(user)
    await setLevel(user, 3)
    await user.click(screen.getByLabelText('Champion'))
    expect(screen.queryByRole('group', { name: /College of Lore skills/ })).toBeNull()
    expect(screen.getByRole('group', { name: /Class skills: pick 2/ })).toBeTruthy() // the ordinary class skills are still there
  })

  test('the picks are saved, and dropped with a notice when a class skill now takes one', async () => {
    const storage = openWith({ ...bard, subclassSkills: ['Insight', 'Stealth', 'Arcana'] })
    const user = userEvent.setup()
    expect(saved(storage).subclassSkills).toEqual(['Insight', 'Stealth', 'Arcana']) // as seeded
    const classSkills = within(screen.getByRole('group', { name: /Class skills/ }))
    await user.click(classSkills.getByLabelText('Persuasion')) // free a slot
    await user.click(classSkills.getByLabelText('Insight')) // and take Insight, which Lore had

    expect(notice()).toMatch(/subclass skills no longer available: Insight/)
    expect(saved(storage).subclassSkills).toEqual(['Stealth', 'Arcana'])
  })
})

describe('always-prepared spells on the page', () => {
  test('a Life Domain Cleric at level 5 lists the six spells on the Spells tab, in spell level order', async () => {
    const user = userEvent.setup()
    openWith(cleric)
    await user.click(screen.getByRole('button', { name: 'Spells' }))

    expect(spellsView().getByRole('heading', { name: 'Always prepared (Life Domain)' })).toBeTruthy()
    const list = spellsView().getByRole('list', { name: 'Always prepared spells' })
    const names = [...list.querySelectorAll('summary strong')].map((element) => element.textContent)
    expect(names).toEqual(['Bless', 'Cure Wounds', 'Aid', 'Lesser Restoration', 'Mass Healing Word', 'Revivify'])
  })

  test('they follow the Cleric level: four at level 4, and none at level 2 (the subclass is gone)', async () => {
    const user = userEvent.setup()
    openWith(cleric)
    await setLevel(user, 4)
    await user.click(screen.getByRole('button', { name: 'Spells' }))
    const names = () => [...spellsView().getByRole('list', { name: 'Always prepared spells' }).querySelectorAll('summary strong')].map((element) => element.textContent)
    expect(names()).toEqual(['Bless', 'Cure Wounds', 'Aid', 'Lesser Restoration'])

    await setLevel(user, 2)
    expect(spellsView().queryByRole('heading', { name: /Always prepared/ })).toBeNull()
  })

  test('the spell step says they are extra and do not count against the limits', () => {
    openWith(cleric)
    expect(screen.getByText('Life Domain always prepares: Bless, Cure Wounds, Aid, Lesser Restoration, Mass Healing Word, Revivify. These do not count against your limits.')).toBeTruthy()
    expect(document.querySelector('.pick-counts')?.textContent).toMatch(/Level 1\+ spells: 0 of 9 chosen/) // the Cleric still picks all 9
  })

  test('a subclass with no spell table shows nothing extra', async () => {
    const user = userEvent.setup()
    openWith({ ...cleric, level: 2, subclassId: undefined })
    await user.click(screen.getByRole('button', { name: 'Spells' }))
    expect(spellsView().queryByRole('heading', { name: /Always prepared/ })).toBeNull()
  })

  test('printing includes the always-prepared spells with their text', async () => {
    openWith(cleric)
    act(() => void window.dispatchEvent(new Event('beforeprint')))
    const list = spellsView().getByRole('list', { name: 'Always prepared spells' })
    const details = [...list.querySelectorAll('details')] as HTMLDetailsElement[]
    expect(details).toHaveLength(6)
    expect(details.every((element) => element.open)).toBe(true)
    act(() => void window.dispatchEvent(new Event('afterprint')))
  })
})
