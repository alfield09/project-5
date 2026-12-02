// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test } from 'vitest'
import App from './App'
import { MemoryStorage } from './storage/memoryStorage'

afterEach(cleanup)

type User = ReturnType<typeof userEvent.setup>

/** Random values that make each d20 come out as the next number in the list. */
function d20Sequence(values: number[]) {
  let i = 0
  return () => (values[i++] - 1) / 20 + 0.01
}

/** Builds a Dwarf Soldier Fighter: Strength 17 (+3), Dexterity 13 (+1), proficiency +2, starting package A. */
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

const openAttacks = (user: User) => user.click(screen.getByRole('button', { name: 'Attacks' }))
const weaponList = () => within(screen.getByRole('list', { name: 'Weapons' }))
const weaponNames = () => weaponList().getAllByRole('listitem').map((item) => item.querySelector('strong')?.textContent)
const history = () => within(screen.getByRole('list', { name: 'Roll history' })).getAllByRole('listitem').map((item) => item.textContent)

describe('the Attacks tab', () => {
  test('asks the player to finish the sheet first', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await openAttacks(user)
    expect(screen.getByText('Finish the rest of the sheet to see your attack bonuses and damage.')).toBeTruthy()
  })

  test('lists the starting package weapons with their numbers, then the Unarmed Strike', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await buildFighter(user)
    await openAttacks(user)

    expect(weaponNames()).toEqual(['Greatsword', 'Flail', 'Javelin', 'Unarmed Strike'])
    const greatsword = within(weaponList().getByText('Greatsword').closest('li') as HTMLElement)
    expect(greatsword.getByText('2d6+3 slashing', { selector: '.attack-damage' })).toBeTruthy()
    expect(greatsword.getByRole('button', { name: 'Roll Greatsword attack, +5' })).toBeTruthy()
    expect(weaponList().getByText(/×8/)).toBeTruthy() // eight javelins
    expect(screen.getByText(/Weapon training: Simple, Martial/)).toBeTruthy()
  })

  test('a roll button rolls the attack with its bonus, and shows in the roll history', async () => {
    const user = userEvent.setup()
    render(<App storage={null} random={d20Sequence([12])} />)
    await buildFighter(user)
    await openAttacks(user)

    await user.click(screen.getByRole('button', { name: 'Roll Greatsword attack, +5' }))
    expect(history()).toEqual(['Greatsword attack: 17 (d20 12 + 5)'])
  })

  test('changing the starting package changes its weapons and keeps the ones the player added', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await buildFighter(user)
    await openAttacks(user)

    await user.selectOptions(screen.getByLabelText('Add a weapon'), 'rapier')
    expect(weaponNames()).toEqual(['Greatsword', 'Flail', 'Javelin', 'Rapier', 'Unarmed Strike'])

    await user.click(screen.getByLabelText(/^B: Studded Leather/))
    expect(weaponNames()).toEqual(['Scimitar', 'Shortsword', 'Longbow', 'Rapier', 'Unarmed Strike'])
    await user.click(screen.getByLabelText(/^C: 155 GP/))
    expect(weaponNames()).toEqual(['Rapier', 'Unarmed Strike'])
  })

  test('an added weapon can be removed, and goes back into the picker; package weapons have no remove button', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await buildFighter(user)
    await openAttacks(user)

    const picker = screen.getByLabelText('Add a weapon')
    expect(within(picker).queryByRole('option', { name: /^Greatsword/ })).toBeNull() // already carried
    expect(within(picker).getByRole('option', { name: 'Dagger (1d4 piercing)' })).toBeTruthy()

    await user.selectOptions(picker, 'dagger')
    expect(within(picker).queryByRole('option', { name: /^Dagger/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Remove Greatsword' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Remove Dagger' }))
    expect(weaponNames()).not.toContain('Dagger')
    expect(within(screen.getByLabelText('Add a weapon')).getByRole('option', { name: /^Dagger/ })).toBeTruthy()
  })

  test('shows a Finesse weapon using the better ability', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await buildFighter(user)
    await openAttacks(user)

    await user.selectOptions(screen.getByLabelText('Add a weapon'), 'rapier')
    expect(within(weaponList().getByText('Rapier').closest('li') as HTMLElement).getByText(/Melee, Strength/)).toBeTruthy() // Strength 17 beats Dexterity 13
  })

  test("a weapon's mastery effect shows only once the weapon is picked under Weapon mastery", async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await buildFighter(user)
    await openAttacks(user)

    await user.selectOptions(screen.getByLabelText('Add a weapon'), 'rapier')
    const rapier = () => within(weaponList().getByText('Rapier').closest('li') as HTMLElement)
    expect(rapier().getByText('Mastery: Sap')).toBeTruthy()
    expect(rapier().getByText(/Not mastered/)).toBeTruthy()
    expect(rapier().queryByText(/Disadvantage on its next attack roll/)).toBeNull()

    await user.click(within(screen.getByRole('group', { name: 'Weapon mastery picks' })).getByLabelText(/^Rapier/))
    expect(rapier().getByText(/Disadvantage on its next attack roll/)).toBeTruthy()
    expect(rapier().queryByText(/Not mastered/)).toBeNull()
  })

  test('the Weapon mastery step shows for a Fighter with its limit, stops at the limit, and is absent for a Wizard', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    expect(screen.queryByRole('heading', { name: 'Weapon mastery' })).toBeNull() // no class yet
    await buildFighter(user)

    const picks = () => within(screen.getByRole('group', { name: 'Weapon mastery picks' }))
    expect(screen.getByText(/Pick 3 kinds of weapons.*\(0 chosen\)/)).toBeTruthy()
    expect(picks().getAllByRole('checkbox')).toHaveLength(36)
    for (const name of [/^Greatsword/, /^Flail/, /^Longbow/]) await user.click(picks().getByLabelText(name))
    expect(screen.getByText(/\(3 chosen\)/)).toBeTruthy()
    expect((picks().getByLabelText(/^Dagger/) as HTMLInputElement).disabled).toBe(true) // at the limit
    expect((picks().getByLabelText(/^Longbow/) as HTMLInputElement).disabled).toBe(false) // a picked one can still be cleared

    await user.selectOptions(screen.getByLabelText('Class'), 'Wizard')
    expect(screen.queryByRole('heading', { name: 'Weapon mastery' })).toBeNull()
  })
})

describe('custom weapons', () => {
  const fillForm = async (user: User, name: string) => {
    await user.click(screen.getByText('Add a custom weapon'))
    const form = within(screen.getByText('Add a custom weapon').closest('details') as HTMLElement)
    await user.type(form.getByLabelText('Weapon name'), name)
    return form
  }

  test('adds a magic weapon whose bonus counts in the attack roll and the damage', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await buildFighter(user)
    await openAttacks(user)

    const form = await fillForm(user, 'Moonblade')
    await user.selectOptions(form.getByLabelText('Training'), 'martial')
    await user.clear(form.getByLabelText('Damage'))
    await user.type(form.getByLabelText('Damage'), '1d8')
    await user.selectOptions(form.getByLabelText('Magic bonus'), '+2')
    await user.click(form.getByRole('button', { name: 'Add weapon' }))

    expect(weaponNames()).toEqual(['Greatsword', 'Flail', 'Javelin', 'Moonblade', 'Unarmed Strike'])
    const moonblade = within(weaponList().getByText('Moonblade').closest('li') as HTMLElement)
    expect(moonblade.getByRole('button', { name: 'Roll Moonblade attack, +7' })).toBeTruthy() // 3 + 2 trained + 2 magic
    expect(moonblade.getByText('1d8+5 slashing', { selector: '.attack-damage' })).toBeTruthy()
    expect(moonblade.getByText(/\+2 magic/)).toBeTruthy()
  })

  test('a Versatile custom weapon asks for its two-handed damage, and the form lists what is wrong', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await buildFighter(user)
    await openAttacks(user)

    const form = await fillForm(user, ' ')
    await user.click(form.getByLabelText('Versatile'))
    await user.clear(form.getByLabelText('Damage'))
    await user.type(form.getByLabelText('Damage'), 'lots')
    await user.click(form.getByRole('button', { name: 'Add weapon' }))

    const problems = within(screen.getByRole('alert')).getAllByRole('listitem').map((item) => item.textContent)
    expect(problems).toEqual([
      'Give the weapon a name.',
      'Damage must be dice such as 1d8 or 2d6, or a whole number.',
      'A Versatile weapon needs its two-handed damage, such as 1d10.',
    ])
    expect(weaponNames()).toEqual(['Greatsword', 'Flail', 'Javelin', 'Unarmed Strike']) // nothing was added
  })

  test('a custom weapon can be removed', async () => {
    const user = userEvent.setup()
    render(<App storage={null} />)
    await buildFighter(user)
    await openAttacks(user)

    const form = await fillForm(user, 'Club of Doom')
    await user.click(form.getByRole('button', { name: 'Add weapon' }))
    expect(weaponNames()).toContain('Club of Doom')
    await user.click(screen.getByRole('button', { name: 'Remove Club of Doom' }))
    expect(weaponNames()).not.toContain('Club of Doom')
  })
})

describe('saving', () => {
  test('added and custom weapons are still there after a reload', async () => {
    const storage = new MemoryStorage()
    const user = userEvent.setup()
    const first = render(<App storage={storage} />)
    await buildFighter(user)
    await openAttacks(user)
    await user.selectOptions(screen.getByLabelText('Add a weapon'), 'rapier')
    const form = within(screen.getByText('Add a custom weapon').closest('details') as HTMLElement)
    await user.click(screen.getByText('Add a custom weapon'))
    await user.type(form.getByLabelText('Weapon name'), 'Moonblade')
    await user.click(form.getByRole('button', { name: 'Add weapon' }))
    first.unmount()

    render(<App storage={storage} />)
    await openAttacks(userEvent.setup())
    expect(weaponNames()).toEqual(['Greatsword', 'Flail', 'Javelin', 'Rapier', 'Moonblade', 'Unarmed Strike'])
  })
})
