// The Attacks view of the sheet: the weapons the character carries, with attack bonus, damage and a roll button.
// Display and input only; the numbers come from the engine (attacks.ts). Weapons come from the starting package (read
// only here), from the catalog (added with the picker) and from the custom weapon form.
import { useMemo, useState } from 'react'
import { useCatalog } from '../catalog/catalogContext'
import type { WeaponProperty } from '../catalog/types'
import { attackRows, buildCustomWeapon, type AttackRow, type CustomWeaponDraft } from '../engine/attacks'
import { MAX_CUSTOM_WEAPONS, MAX_MAGIC_BONUS, MAX_NAME_LENGTH, WEAPON_PROPERTIES, type Character } from '../engine/character'
import { deriveCharacter } from '../engine/derive'
import { ABILITY_NAMES, MASTERY_SUMMARY, formatModifier, propertyLabel } from './labels'
import type { RollHandler } from './SheetPanel'

interface Props {
  character: Character
  onChange: (patch: Partial<Character>) => void
  onRoll: RollHandler
  printing?: boolean
}

const emptyDraft: CustomWeaponDraft = { name: '', category: 'simple', kind: 'melee', damage: '1d6', damageType: 'slashing', properties: [], versatileDamage: '', magicBonus: 0 }

const SOURCE_LABEL = { package: 'Starting equipment', added: 'Added', custom: 'Custom', unarmed: '' } as const

/** The form for a weapon the catalog does not have: a homebrew or magic weapon. */
function CustomWeaponForm({ character, onChange }: { character: Character; onChange: Props['onChange'] }) {
  const [draft, setDraft] = useState<CustomWeaponDraft>(emptyDraft)
  const [problems, setProblems] = useState<string[]>([])
  const existing = character.customWeapons ?? []
  const set = (patch: Partial<CustomWeaponDraft>) => setDraft({ ...draft, ...patch })
  const toggle = (property: WeaponProperty) =>
    set({ properties: draft.properties.includes(property) ? draft.properties.filter((name) => name !== property) : [...draft.properties, property] })

  function submit(event: React.FormEvent) {
    event.preventDefault()
    const result = buildCustomWeapon(draft, existing)
    if (!result.ok) return setProblems(result.problems)
    onChange({ customWeapons: [...existing, result.weapon] })
    setDraft(emptyDraft)
    setProblems([])
  }

  return (
    <details className="custom-weapon">
      <summary>Add a custom weapon</summary>
      <form onSubmit={submit} noValidate>
        <p>
          <label>
            Weapon name{' '}
            <input type="text" maxLength={MAX_NAME_LENGTH} value={draft.name} onChange={(event) => set({ name: event.target.value })} />
          </label>
        </p>
        <p>
          <label>
            Training{' '}
            <select value={draft.category} onChange={(event) => set({ category: event.target.value as CustomWeaponDraft['category'] })}>
              <option value="simple">Simple</option>
              <option value="martial">Martial</option>
            </select>
          </label>{' '}
          <label>
            Weapon type{' '}
            <select value={draft.kind} onChange={(event) => set({ kind: event.target.value as CustomWeaponDraft['kind'] })}>
              <option value="melee">Melee</option>
              <option value="ranged">Ranged</option>
            </select>
          </label>
        </p>
        <p>
          <label>
            Damage{' '}
            <input type="text" size={6} value={draft.damage} onChange={(event) => set({ damage: event.target.value })} />
          </label>{' '}
          <label>
            Damage type{' '}
            <input type="text" size={12} maxLength={MAX_NAME_LENGTH} value={draft.damageType} onChange={(event) => set({ damageType: event.target.value })} />
          </label>
        </p>
        <fieldset>
          <legend>Properties</legend>
          {WEAPON_PROPERTIES.map((property) => (
            <label key={property} className="choice">
              <input type="checkbox" checked={draft.properties.includes(property)} onChange={() => toggle(property)} />
              {propertyLabel(property)}
            </label>
          ))}
        </fieldset>
        {draft.properties.includes('versatile') && (
          <p>
            <label>
              Two-handed damage{' '}
              <input type="text" size={6} value={draft.versatileDamage} onChange={(event) => set({ versatileDamage: event.target.value })} />
            </label>
          </p>
        )}
        <p>
          <label>
            Magic bonus{' '}
            <select value={draft.magicBonus} onChange={(event) => set({ magicBonus: Number(event.target.value) })}>
              {Array.from({ length: MAX_MAGIC_BONUS + 1 }, (_, bonus) => (
                <option key={bonus} value={bonus}>
                  {bonus === 0 ? 'None' : `+${bonus}`}
                </option>
              ))}
            </select>
          </label>
        </p>
        {problems.length > 0 && (
          <ul role="alert" className="form-problems">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        )}
        <button type="submit" disabled={existing.length >= MAX_CUSTOM_WEAPONS}>
          Add weapon
        </button>
      </form>
    </details>
  )
}

/** `printing` is true while the browser prints: every weapon shows its details, and the forms and buttons are left out. */
export default function AttacksTab({ character, onChange, onRoll, printing = false }: Props) {
  const catalog = useCatalog()
  const result = useMemo(() => deriveCharacter(character, catalog), [character, catalog])
  const rows = useMemo(() => (result.ok ? attackRows(character, catalog, result.derived) : []), [character, catalog, result])

  if (!result.ok) {
    if (printing) return null
    return (
      <section aria-labelledby="attacks-heading" className="sheet attacks-sheet">
        <h2 id="attacks-heading">Attacks</h2>
        <p>Finish the rest of the sheet to see your attack bonuses and damage.</p>
      </section>
    )
  }

  const { derived } = result
  const shownIds = new Set(rows.map((row) => row.id))
  const addable = catalog.weapons.filter((weapon) => weapon.edition === character.edition && !shownIds.has(weapon.id))

  const remove = (row: AttackRow) =>
    row.source === 'custom'
      ? onChange({ customWeapons: (character.customWeapons ?? []).filter((weapon) => weapon.id !== row.id) })
      : onChange({ weaponIds: (character.weaponIds ?? []).filter((id) => id !== row.id) })

  const renderRow = (row: AttackRow) => (
    <li key={row.id} className="spell-row attack-row">
      <details open={printing ? true : undefined}>
        <summary>
          <strong>{row.name}</strong>
          {row.count > 1 && ` ×${row.count}`}{' '}
          <span className="tag">
            {row.kind === 'melee' ? 'Melee' : 'Ranged'}, {ABILITY_NAMES[row.ability]}
            {SOURCE_LABEL[row.source] !== '' && `, ${SOURCE_LABEL[row.source]}`}
            {row.magicBonus !== undefined && `, ${formatModifier(row.magicBonus)} magic`}
          </span>
          {row.mastered && <span className="tag"> Mastery: {row.mastery}</span>}
          {!row.proficient && <span className="tag warn"> Not proficient</span>}
        </summary>
        <dl className="attack-details">
          <div>
            <dt>Damage</dt>
            <dd>
              {row.damage} {row.damageType}
              {row.versatileDamage !== undefined && ` (${row.versatileDamage} two-handed)`}
            </dd>
          </div>
          {row.properties.length > 0 && (
            <div>
              <dt>Properties</dt>
              <dd>{row.properties.map(propertyLabel).join(', ')}</dd>
            </div>
          )}
          {row.range !== undefined && (
            <div>
              <dt>Range</dt>
              <dd>
                {row.range.normal}/{row.range.long} ft.
              </dd>
            </div>
          )}
          {row.notes !== undefined && (
            <div>
              <dt>Fighting Style</dt>
              <dd>{row.notes.join(' ')}</dd>
            </div>
          )}
          {row.mastery !== undefined && (
            <div>
              <dt>Mastery: {row.mastery}</dt>
              <dd>{row.mastered ? (MASTERY_SUMMARY[row.mastery] ?? '') : 'Not mastered. Pick this weapon under Weapon mastery to use it.'}</dd>
            </div>
          )}
        </dl>
      </details>
      <span className="attack-damage">
        {row.damage} {row.damageType}
      </span>
      <button
        type="button"
        className="roll-attack"
        aria-label={`Roll ${row.name} attack, ${formatModifier(row.attackBonus)}`}
        onClick={() => onRoll(`${row.name} attack`, row.attackBonus)}
      >
        Roll attack {formatModifier(row.attackBonus)}
      </button>
      {!printing && (row.source === 'added' || row.source === 'custom') && (
        <button type="button" className="attack-remove" aria-label={`Remove ${row.name}`} onClick={() => remove(row)}>
          Remove
        </button>
      )}
    </li>
  )

  return (
    <section aria-labelledby="attacks-heading" className="sheet attacks-sheet">
      <h2 id="attacks-heading">Attacks</h2>

      <dl className="stats">
        <div>
          <dt>Proficiency bonus</dt>
          <dd>{formatModifier(derived.proficiencyBonus)}</dd>
        </div>
        <div>
          <dt>Strength modifier</dt>
          <dd>{formatModifier(derived.modifiers.str)}</dd>
        </div>
        <div>
          <dt>Dexterity modifier</dt>
          <dd>{formatModifier(derived.modifiers.dex)}</dd>
        </div>
      </dl>
      <p>Weapon training: {derived.training.weapons.length > 0 ? derived.training.weapons.join(', ') : 'none'}.</p>

      <ul className="spell-list" aria-label="Weapons">
        {rows.map(renderRow)}
      </ul>

      {!printing && (
        <>
          <p>
            <label>
              Add a weapon{' '}
              <select
                value=""
                onChange={(event) => event.target.value !== '' && onChange({ weaponIds: [...(character.weaponIds ?? []), event.target.value] })}
              >
                <option value="">Choose a weapon</option>
                {(['simple', 'martial'] as const).map((category) => (
                  <optgroup key={category} label={category === 'simple' ? 'Simple weapons' : 'Martial weapons'}>
                    {addable
                      .filter((weapon) => weapon.category === category)
                      .map((weapon) => (
                        <option key={weapon.id} value={weapon.id}>
                          {weapon.name} ({weapon.damage} {weapon.damageType})
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
          </p>
          <CustomWeaponForm character={character} onChange={onChange} />
        </>
      )}
    </section>
  )
}
