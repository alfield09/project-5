// Load a content pack from a file, see the packs that are loaded, download or remove them, and get an example to start from.
// Display and input only: the checking is done by parsePack (src/catalog/pack.ts), and what a removed pack leaves behind is
// cleaned up by App through the same cleanup rule as every other edit.
import { useState } from 'react'
import { catalog as builtIn } from '../catalog/load'
import { EXAMPLE_PACK_TEXT } from '../catalog/examplePack'
import { MAX_PACK_BYTES, parsePack, type ContentPack } from '../catalog/pack'
import type { DownloadFile } from './download'
import { describePack } from './labels'

type Outcome = { kind: 'loaded'; text: string; skipped: string[] } | { kind: 'refused'; text: string; skipped: string[] }

export default function PackPanel({
  packs,
  onAdd,
  onRemove,
  download,
  storageProblem,
}: {
  packs: ContentPack[]
  onAdd: (pack: ContentPack) => void
  onRemove: (id: string) => void
  download: DownloadFile
  storageProblem?: string // set when the packs could not be saved in the browser
}) {
  const [outcome, setOutcome] = useState<Outcome | undefined>(undefined)

  async function chooseFile(file: File | undefined) {
    setOutcome(undefined)
    if (file === undefined) return
    if (file.size > MAX_PACK_BYTES) {
      setOutcome({ kind: 'refused', text: 'That file is too large to be a content pack.', skipped: [] })
      return
    }
    const result = parsePack(await file.text(), builtIn)
    if (!result.ok) {
      setOutcome({ kind: 'refused', text: `That file could not be used: ${result.reason}.`, skipped: result.messages })
      return
    }
    const replaced = packs.some((pack) => pack.id === result.pack.id)
    onAdd(result.pack)
    setOutcome({
      kind: 'loaded',
      text: `${replaced ? 'Replaced' : 'Loaded'} the pack "${result.pack.source.name}": ${describePack(result.pack)}.`,
      skipped: result.messages,
    })
  }

  return (
    <fieldset className="file-panel">
      <legend>Content packs</legend>
      <p>Add your own species, backgrounds and spells from a pack file. They appear in the lists below, marked with the pack&apos;s name. Packs are stored in this browser only.</p>
      <div className="filters">
        <label>
          Load a content pack
          <input type="file" accept="application/json,.json" onChange={(event) => void chooseFile(event.target.files?.[0])} />
        </label>
        <button type="button" onClick={() => download('example-pack.json', EXAMPLE_PACK_TEXT)}>
          Download an example pack
        </button>
      </div>

      {outcome !== undefined && (
        <div role={outcome.kind === 'refused' ? 'alert' : 'status'} className="notice">
          <p>{outcome.text}</p>
          {outcome.skipped.length > 0 && (
            <>
              <p>Skipped:</p>
              <ul>
                {outcome.skipped.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {storageProblem !== undefined && (
        <p role="alert" className="notice">
          Your packs could not be saved ({storageProblem}). They stay loaded only while this page is open.
        </p>
      )}

      {packs.length > 0 && (
        <ul aria-label="Loaded content packs">
          {packs.map((pack) => (
            <li key={pack.id}>
              <strong>{pack.source.name}</strong>
              {pack.author !== undefined && ` by ${pack.author}`}: {describePack(pack)}. License: {pack.source.license}.{' '}
              <button type="button" aria-label={`Download ${pack.source.name}`} onClick={() => download(`${pack.id}.json`, pack.text)}>
                Download
              </button>{' '}
              <button type="button" aria-label={`Remove ${pack.source.name}`} onClick={() => onRemove(pack.id)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  )
}
