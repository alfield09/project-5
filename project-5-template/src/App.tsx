import { useEffect, useMemo, useState } from 'react'
import sheetforgeIcon from '../branding/sheetforge-icon-draft.png'
import { flushSync } from 'react-dom'
import { CatalogContext } from './catalog/catalogContext'
import { catalog as builtInCatalog } from './catalog/load'
import { addPack, mergeCatalog, removePack, type ContentPack } from './catalog/pack'
import type { Catalog } from './catalog/types'
import { MAX_NAME_LENGTH, type Character } from './engine/character'
import { MAX_LEVEL } from './engine/classLevels'
import { addToHistory, rollCheck, type RandomSource, type RollMode, type RollResult } from './engine/dice'
import { reconcileCharacter } from './engine/reconcile'
import { browserStorage, loadCharacter, saveCharacter, type StorageLike } from './storage/characterStorage'
import { loadPacks, savePacks } from './storage/packStorage'
import AbilityScoreStep from './ui/AbilityScoreStep'
import AttacksTab from './ui/AttacksTab'
import Attribution from './ui/Attribution'
import CatalogStep from './ui/CatalogStep'
import ChoicesStep from './ui/ChoicesStep'
import { browserDownload, type DownloadFile } from './ui/download'
import FightingStyleStep from './ui/FightingStyleStep'
import FilePanel from './ui/FilePanel'
import PackPanel from './ui/PackPanel'
import RollPanel from './ui/RollPanel'
import SheetPanel from './ui/SheetPanel'
import SpellsStep from './ui/SpellsStep'
import SpellsTab from './ui/SpellsTab'
import WeaponMasteryStep from './ui/WeaponMasteryStep'

const newCharacter: Character = {
  edition: '2024',
  level: 1,
  baseScores: {},
  classSkills: [],
  speciesSkills: [],
}

type SaveStatus = { kind: 'idle' } | { kind: 'saved' } | { kind: 'not-saved'; reason: string }

/** Choices that were cleared, with the sentence that explains why. */
interface Cleared {
  heading: string
  items: string[]
}

interface Start {
  character: Character
  cleared?: Cleared // choices dropped because the catalog no longer offers them
  notice?: string // something the player should know about the saved character
  saveStatus: SaveStatus
}

/** The character to start with: the saved one if there is a usable one, otherwise a new one. */
function startFrom(storage: StorageLike | undefined, catalog: Catalog): Start {
  const loaded = loadCharacter(storage)

  if (loaded.status === 'loaded') {
    const { character, removed } = reconcileCharacter(loaded.character, catalog)
    const cleared = removed.length > 0 ? { heading: 'Cleared from your saved character because the catalog no longer offers it:', items: removed } : undefined
    return { character, cleared, saveStatus: { kind: 'idle' } }
  }
  if (loaded.status === 'unreadable') {
    return {
      character: newCharacter,
      notice: `Your saved character could not be read (${loaded.reason}), so a new one was started. The old save is replaced as soon as you make a change.`,
      saveStatus: { kind: 'idle' },
    }
  }
  if (loaded.status === 'unavailable') {
    return { character: newCharacter, saveStatus: { kind: 'not-saved', reason: 'browser storage is not available' } }
  }
  return { character: newCharacter, saveStatus: { kind: 'idle' } }
}

function saveMessage(status: SaveStatus): string {
  if (status.kind === 'saved') return 'Saved in this browser.'
  if (status.kind === 'not-saved') return `Not saved: ${status.reason}. Your character is kept only while this page is open.`
  return 'Your character is saved in this browser as you make changes.'
}

// The one character record. Every edit goes through change(), which keeps the choices consistent,
// reports anything it had to clear (spec.md, "Edit later"), and saves the result.
// `random` and `storage` are replaceable so tests can fix the dice and use a stand-in for the browser's storage.
export default function App({
  random = Math.random,
  storage: storageProp,
  download = browserDownload,
}: {
  random?: RandomSource
  storage?: StorageLike | null // null means no storage; leave out to use the browser's
  download?: DownloadFile
}) {
  const [storage] = useState<StorageLike | undefined>(() => (storageProp === undefined ? browserStorage() : (storageProp ?? undefined)))
  const [loadedPacks] = useState(() => loadPacks(storage, builtInCatalog)) // the packs saved in this browser, read once
  const [packs, setPacks] = useState<ContentPack[]>(loadedPacks.packs)
  const [packProblem, setPackProblem] = useState<string | undefined>(undefined) // why the packs could not be saved, if so
  const catalog = useMemo(() => mergeCatalog(builtInCatalog, packs), [packs]) // the SRD plus the packs; every screen reads this
  const [start] = useState<Start>(() => startFrom(storage, mergeCatalog(builtInCatalog, loadedPacks.packs)))

  const [character, setCharacter] = useState<Character>(start.character)
  const [cleared, setCleared] = useState<Cleared | undefined>(start.cleared)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(start.saveStatus)
  const [rollMode, setRollMode] = useState<RollMode>('normal')
  const [rolls, setRolls] = useState<RollResult[]>([]) // newest first; not saved (spec.md, provisional)
  const [view, setView] = useState<'sheet' | 'attacks' | 'spells'>('sheet') // which part of the sheet is showing
  const [printing, setPrinting] = useState(false) // true only while the browser prints; then every part of the sheet is shown

  // A printout holds every part of the sheet, whichever one is showing. The page switches to all of them just before the
  // browser takes its snapshot (flushSync makes the change land first) and back afterwards. This covers Ctrl+P too.
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true))
    const after = () => setPrinting(false)
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [])

  function change(patch: Partial<Character>) {
    const result = reconcileCharacter({ ...character, ...patch }, catalog)
    setCharacter(result.character)
    setCleared(result.removed.length > 0 ? { heading: 'Cleared because of your last change:', items: result.removed } : undefined)

    const saved = saveCharacter(storage, result.character)
    setSaveStatus(saved.ok ? { kind: 'saved' } : { kind: 'not-saved', reason: saved.reason })
  }

  /** Add, replace or remove a pack: save the packs, then tidy the character against the new catalog like any other edit. */
  function changePacks(next: ContentPack[], heading: string) {
    setPacks(next)
    const savedPacks = savePacks(storage, next)
    setPackProblem(savedPacks.ok ? undefined : savedPacks.reason)

    const result = reconcileCharacter(character, mergeCatalog(builtInCatalog, next))
    if (result.removed.length === 0) return
    setCharacter(result.character)
    setCleared({ heading, items: result.removed })
    const saved = saveCharacter(storage, result.character)
    setSaveStatus(saved.ok ? { kind: 'saved' } : { kind: 'not-saved', reason: saved.reason })
  }

  /** Use a character loaded from a file: tidy it like any edit, show what was cleared, and save it. */
  function replaceCharacter(loaded: Character) {
    const result = reconcileCharacter(loaded, catalog)
    setCharacter(result.character)
    setCleared(result.removed.length > 0 ? { heading: 'Cleared from the loaded file because the catalog does not offer it:', items: result.removed } : undefined)
    const saved = saveCharacter(storage, result.character)
    setSaveStatus(saved.ok ? { kind: 'saved' } : { kind: 'not-saved', reason: saved.reason })
  }

  function roll(label: string, bonus: number) {
    setRolls(addToHistory(rolls, rollCheck(label, bonus, rollMode, random)))
    setRollMode('normal') // advantage and disadvantage apply to one roll only
  }

  const page = (
    <main>
      <h1 className="brand-heading"><img src={sheetforgeIcon} alt="" aria-hidden="true" />Sheetforge</h1>
      <p>Free D&amp;D character builder.</p>

      <div className="layout">
        <div className="builder">
          {start.notice && (
            <div role="alert" className="notice">
              <p>{start.notice}</p>
            </div>
          )}
          {loadedPacks.messages.length > 0 && (
            <div role="alert" className="notice">
              {loadedPacks.messages.map((message) => (
                <p key={message}>{message}</p>
              ))}
            </div>
          )}
          {cleared && (
            <div role="status" className="notice">
              <p>{cleared.heading}</p>
              <ul>
                {cleared.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
          <p role="status" className="save-status">
            {saveMessage(saveStatus)}
          </p>

          <section aria-labelledby="name-heading">
            <h2 id="name-heading">Name and level</h2>
            <label>
              Character name
              <input
                type="text"
                maxLength={MAX_NAME_LENGTH}
                value={character.name ?? ''}
                onChange={(event) => change({ name: event.target.value === '' ? undefined : event.target.value })}
              />
            </label>
            <p>
              <label htmlFor="character-level">Level </label>
              <select id="character-level" value={character.level} onChange={(event) => change({ level: Number(event.target.value) })}>
                {Array.from({ length: MAX_LEVEL }, (_, index) => index + 1).map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </p>
          </section>

          <CatalogStep
            speciesId={character.speciesId}
            backgroundId={character.backgroundId}
            classId={character.classId}
            onChange={change}
          />
          <AbilityScoreStep
            method={character.scoreMethod ?? 'standardArray'}
            rolled={character.rolledScores ?? []}
            scores={character.baseScores}
            onChange={change}
            random={random}
          />
          <ChoicesStep character={character} onChange={change} />
          <FightingStyleStep character={character} onChange={change} />
          <WeaponMasteryStep character={character} onChange={change} />
          <SpellsStep character={character} onChange={change} />
          <FilePanel character={character} onReplace={replaceCharacter} download={download} />
          <PackPanel
            packs={packs}
            onAdd={(pack) => changePacks(addPack(packs, pack), 'Cleared because the pack was replaced:')}
            onRemove={(id) => changePacks(removePack(packs, id), 'Cleared because the pack was removed:')}
            download={download}
            storageProblem={packProblem}
          />
        </div>

        <div className="sheet-pane">
          <RollPanel mode={rollMode} onModeChange={setRollMode} history={rolls} onClear={() => setRolls([])} />
          <div role="group" aria-label="Sheet view" className="filters">
            <button type="button" aria-pressed={view === 'sheet'} onClick={() => setView('sheet')}>
              Stats
            </button>
            <button type="button" aria-pressed={view === 'attacks'} onClick={() => setView('attacks')}>
              Attacks
            </button>
            <button type="button" aria-pressed={view === 'spells'} onClick={() => setView('spells')}>
              Spells
            </button>
          </div>
          {printing ? (
            <>
              <SheetPanel character={character} onRoll={roll} printing />
              <AttacksTab character={character} onChange={change} onRoll={roll} printing />
              <SpellsTab character={character} onRoll={roll} printing />
            </>
          ) : view === 'sheet' ? (
            <SheetPanel character={character} onRoll={roll} />
          ) : view === 'attacks' ? (
            <AttacksTab character={character} onChange={change} onRoll={roll} />
          ) : (
            <SpellsTab character={character} onRoll={roll} />
          )}
        </div>
      </div>

      <Attribution />
    </main>
  )
  return <CatalogContext.Provider value={catalog}>{page}</CatalogContext.Provider>
}
