// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test } from 'vitest'
import App from './App'
import { MemoryStorage } from './storage/memoryStorage'

afterEach(cleanup)

type User = ReturnType<typeof userEvent.setup>

/** Builds a Dwarf Soldier Fighter: Strength 17 (+3), Dexterity 13 (+1), Chain Mail (Armor Class 16). */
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
  const classSkills = within(screen.getByRole('group', { name: /Class skills/ }))
  await user.click(classSkills.getByLabelText('Perception'))
  await user.click(classSkills.getByLabelText('Survival'))
  await user.click(screen.getByLabelText(/^A: Chain Mail/))
}

const sheet = () => within(screen.getByRole('region', { name: 'Character sheet' }))
const armorClass = () => sheet().getByText('Armor class').nextElementSibling?.textContent ?? ''
const styles = () => within(screen.getByRole('group', { name: 'Fighting Style feat' }))
const styleHeading = () => screen.queryByRole('heading', { name: 'Fighting Style' })

describe('the Fighting Style step', () => {
  test('is absent without a class, and for a class that has no Fighting Style', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    expect(styleHeading()).toBeNull()
    await user.selectOptions(screen.getByLabelText('Class'), 'Wizard')
    expect(styleHeading()).toBeNull()
  })

  test('the Fighter has it at level 1, with the four SRD styles and their text', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await user.selectOptions(screen.getByLabelText('Class'), 'Fighter')

    expect(styleHeading()).toBeTruthy()
    expect(styles().getAllByRole('radio').map((radio) => (radio as HTMLInputElement).labels?.[0]?.textContent?.trim())).toEqual([
      'None chosen yet',
      'Archery',
      'Defense',
      'Great Weapon Fighting',
      'Two-Weapon Fighting',
    ])
    expect(screen.getByText('You gain a +2 bonus to attack rolls you make with Ranged weapons.')).toBeTruthy()
  })

  test('the Paladin gets it at level 2, with a note that the cantrip option is not supported', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await user.selectOptions(screen.getByLabelText('Class'), 'Paladin')
    expect(styleHeading()).toBeNull()

    await user.selectOptions(screen.getByLabelText('Level'), '2')
    expect(styleHeading()).toBeTruthy()
    expect(screen.getByText(/Blessed Warrior option.*not supported yet/)).toBeTruthy()
  })

  test('a chosen style is cleared, and the player told, when the level drops below the one that gives it', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await user.selectOptions(screen.getByLabelText('Class'), 'Ranger')
    await user.selectOptions(screen.getByLabelText('Level'), '2')
    await user.click(styles().getByLabelText('Archery'))
    expect((styles().getByLabelText('Archery') as HTMLInputElement).checked).toBe(true)

    await user.selectOptions(screen.getByLabelText('Level'), '1')
    expect(screen.getByText('the Fighting Style "Archery", which the character does not have')).toBeTruthy()
    expect(styleHeading()).toBeNull()
  })
})

describe('Fighting Style effects on the sheet', () => {
  test('Defense raises Armor Class by 1, and choosing another style takes it away', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await buildFighter(user)
    expect(armorClass()).toBe('16')

    await user.click(styles().getByLabelText('Defense'))
    expect(armorClass()).toBe('17')
    await user.click(styles().getByLabelText('Archery'))
    expect(armorClass()).toBe('16')
  })

  test('Archery raises the attack roll of a ranged weapon, and Great Weapon Fighting is noted on a two-handed one', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await buildFighter(user)
    await user.click(screen.getByRole('button', { name: 'Attacks' }))
    await user.selectOptions(screen.getByLabelText('Add a weapon'), 'longbow')
    expect(screen.getByRole('button', { name: 'Roll Longbow attack, +3' })).toBeTruthy() // Dex +1, proficiency +2

    await user.click(styles().getByLabelText('Archery'))
    expect(screen.getByRole('button', { name: 'Roll Longbow attack, +5' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Roll Greatsword attack, +5' })).toBeTruthy() // melee: unchanged

    await user.click(styles().getByLabelText('Great Weapon Fighting'))
    const greatsword = within(screen.getByRole('list', { name: 'Weapons' }).querySelector('li') as HTMLElement)
    expect(greatsword.getByText(/treat a 1 or 2 on a damage die as a 3/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Roll Longbow attack, +3' })).toBeTruthy() // Archery is gone
  })

  test('the chosen style is still there after a reload', async () => {
    const storage = new MemoryStorage()
    const user = userEvent.setup()
    const first = render(<App storage={storage} />)
    await buildFighter(user)
    await user.click(styles().getByLabelText('Defense'))
    first.unmount()

    render(<App storage={storage} />)
    expect((styles().getByLabelText('Defense') as HTMLInputElement).checked).toBe(true)
    expect(armorClass()).toBe('17')
  })
})
