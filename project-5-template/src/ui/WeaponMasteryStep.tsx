// Builder step: which kinds of weapons the character masters (SRD "Weapon Mastery"). Shown only for classes that have it.
// Display and input only; the limits and the allowed weapons come from the engine (weaponMastery.ts).
import { useCatalog } from '../catalog/catalogContext'
import type { Character } from '../engine/character'
import { chosenOrder } from '../engine/classOptions'
import { masteryLimit, masteryOptions } from '../engine/weaponMastery'

interface Props {
  character: Character
  onChange: (patch: Partial<Character>) => void
}

export default function WeaponMasteryStep({ character, onChange }: Props) {
  const catalog = useCatalog()
  const classEntry = catalog.classes.find((entry) => entry.id === character.classId && entry.edition === character.edition)
  const limit = masteryLimit(classEntry, character.level)
  if (classEntry === undefined || limit === 0) return null

  const options = masteryOptions(classEntry, chosenOrder(classEntry, character.orderId), catalog, character.edition)
  const picks = character.masteredWeaponIds ?? []
  const full = picks.length >= limit

  const toggle = (id: string) => onChange({ masteredWeaponIds: picks.includes(id) ? picks.filter((pick) => pick !== id) : [...picks, id] })

  return (
    <section aria-labelledby="mastery-heading">
      <h2 id="mastery-heading">Weapon mastery</h2>
      <p>
        Pick {limit} kinds of weapons whose mastery property you can use ({picks.length} chosen).{' '}
        {classEntry.weaponMastery?.meleeOnly ? 'Melee weapons only.' : 'Weapons you are trained with.'}
      </p>
      <fieldset className="mastery-picks">
        <legend>Weapon mastery picks</legend>
        {options.map((weapon) => (
          <label key={weapon.id} className="choice">
            <input type="checkbox" checked={picks.includes(weapon.id)} disabled={full && !picks.includes(weapon.id)} onChange={() => toggle(weapon.id)} />
            {weapon.name} <span className="tag">{weapon.mastery}</span>
          </label>
        ))}
      </fieldset>
    </section>
  )
}
