// Saves and loads the player's content packs in the browser, on this device only. The packs are kept as the text of their
// files and read again with the same checks as a pack loaded from a file, because stored text can be old or edited.
import { parsePack, type ContentPack } from '../catalog/pack'
import type { Catalog } from '../catalog/types'
import type { SaveResult, StorageLike } from './characterStorage'

export const PACKS_KEY = 'sheetforge.packs'
const FORMAT_VERSION = 1

export function savePacks(storage: StorageLike | undefined, packs: ContentPack[]): SaveResult {
  if (storage === undefined) return { ok: false, reason: 'browser storage is not available' }
  try {
    if (packs.length === 0) storage.removeItem(PACKS_KEY)
    else storage.setItem(PACKS_KEY, JSON.stringify({ version: FORMAT_VERSION, packs: packs.map((pack) => pack.text) }))
    return { ok: true }
  } catch {
    return { ok: false, reason: 'browser storage is full or blocked' }
  }
}

/** The saved packs that can still be read, and a message for each one that could not. */
export function loadPacks(storage: StorageLike | undefined, builtIn: Catalog): { packs: ContentPack[]; messages: string[] } {
  if (storage === undefined) return { packs: [], messages: [] }

  let stored: string | null
  try {
    stored = storage.getItem(PACKS_KEY)
  } catch {
    return { packs: [], messages: [] }
  }
  if (stored === null) return { packs: [], messages: [] }

  let saved: unknown
  try {
    saved = JSON.parse(stored)
  } catch {
    return { packs: [], messages: ['Your saved content packs could not be read, so none were loaded.'] }
  }
  const list = typeof saved === 'object' && saved !== null && (saved as { version?: unknown }).version === FORMAT_VERSION ? (saved as { packs?: unknown }).packs : undefined
  if (!Array.isArray(list)) return { packs: [], messages: ['Your saved content packs were saved by a different version, so none were loaded.'] }

  const packs: ContentPack[] = []
  const messages: string[] = []
  for (const text of list) {
    const result = typeof text === 'string' ? parsePack(text, builtIn) : undefined
    if (result?.ok && !packs.some((pack) => pack.id === result.pack.id)) packs.push(result.pack)
    else messages.push(`A saved content pack could not be read${result && !result.ok ? ` (${result.reason})` : ''} and was dropped.`)
  }
  return { packs, messages }
}
