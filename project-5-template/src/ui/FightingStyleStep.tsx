// Builder step: the Fighting Style feat (SRD "Fighting Style" feature). Shown from the level the class gains it.
// Display and input only; which style counts is decided by the engine (classOptions.ts, reconcile.ts).
import { useCatalog } from '../catalog/catalogContext'
import type { Character } from '../engine/character'

interface Props {
  character: Character
  onChange: (patch: Partial<Character>) => void
}

export default function FightingStyleStep({ character, onChange }: Props) {
  const catalog = useCatalog()
  const classEntry = catalog.classes.find((entry) => entry.id === character.classId && entry.edition === character.edition)
  const rule = classEntry?.fightingStyle
  if (classEntry === undefined || rule === undefined || character.level < rule.level) return null

  const styles = catalog.feats.filter((feat) => feat.edition === character.edition && feat.category === 'fighting-style')
  // The Paladin and Ranger may take a cantrip option instead of a feat. The sheet does not support that yet.
  const alternative = classEntry.id === 'paladin' ? 'Blessed Warrior' : classEntry.id === 'ranger' ? 'Druidic Warrior' : undefined

  return (
    <section aria-labelledby="fighting-style-heading">
      <h2 id="fighting-style-heading">Fighting Style</h2>
      <fieldset>
        <legend>Fighting Style feat</legend>
        <label className="choice">
          <input type="radio" name="fighting-style" checked={character.fightingStyleId === undefined} onChange={() => onChange({ fightingStyleId: undefined })} />
          None chosen yet
        </label>
        {styles.map((feat) => (
          <div key={feat.id}>
            <label className="choice">
              <input type="radio" name="fighting-style" checked={character.fightingStyleId === feat.id} onChange={() => onChange({ fightingStyleId: feat.id })} />
              {feat.name}
            </label>
            <p className="option-text">{feat.description}</p>
          </div>
        ))}
      </fieldset>
      {alternative !== undefined && <p className="option-text">The {alternative} option (two cantrips instead of a feat) is not supported yet.</p>}
    </section>
  )
}
