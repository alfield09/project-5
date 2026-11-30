// Content packs: a JSON file of custom species, backgrounds and spells that a player loads into the builder.
// Anyone can write or edit a pack, so a pack file is untrusted input. It is size-limited, every entry is copied field by
// field (unknown fields never reach the catalog) and checked with the same validators as the SRD data, and every id is
// prefixed with the pack's id so a pack can never replace an SRD entry or another pack's entry.
import type { Background, Catalog, SourceRecord, Species, Spell } from './types'
import { validateCatalog } from './validate'

export const PACK_APP = 'sheetforge'
export const PACK_KIND = 'content-pack'
export const PACK_VERSION = 1
export const MAX_PACK_BYTES = 1_000_000
export const MAX_PACK_ENTRIES = 500
const MAX_ENTRY_CHARACTERS = 30_000 // a long spell is a few thousand characters; this stops one entry filling the storage

const PACK_ID = /^[a-z0-9][a-z0-9-]{0,39}$/
const ENTRY_ID = /^[a-z0-9][a-z0-9-]{0,59}$/

/** A pack that loaded: its credit, its entries (with ids already prefixed), and the file text so it can be downloaded again. */
export interface ContentPack {
  id: string
  author?: string
  source: SourceRecord // the pack's name, license, link and attribution; shown in the credits
  species: Species[]
  backgrounds: Background[]
  spells: Spell[]
  text: string
}

export type PackResult =
  | { ok: true; pack: ContentPack; messages: string[] } // messages name the entries that were skipped
  | { ok: false; reason: string; messages: string[] }

type Raw = Record<string, unknown>
const isRecord = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value)

/** An object without the keys whose value is undefined. */
function compact(entry: Raw): Raw {
  return Object.fromEntries(Object.entries(entry).filter(([, value]) => value !== undefined))
}

// ---- Copying only the known fields of each kind of entry ----

const pickSpecies = (raw: Raw): Raw =>
  compact({
    name: raw.name,
    creatureType: raw.creatureType,
    sizes: raw.sizes,
    speed: raw.speed,
    darkvision: raw.darkvision,
    hitPointBonusPerLevel: raw.hitPointBonusPerLevel,
    freeSkillChoices: raw.freeSkillChoices,
    traits: Array.isArray(raw.traits) ? raw.traits.map((trait) => (isRecord(trait) ? { name: trait.name, text: trait.text } : trait)) : raw.traits,
  })

const pickBackground = (raw: Raw): Raw =>
  compact({
    name: raw.name,
    abilityScores: raw.abilityScores,
    feat: raw.feat,
    skillProficiencies: raw.skillProficiencies,
    toolProficiency: raw.toolProficiency,
    equipment: raw.equipment,
  })

const pickSpell = (raw: Raw): Raw =>
  compact({
    name: raw.name,
    level: raw.level,
    school: raw.school,
    classes: raw.classes,
    castingTime: raw.castingTime,
    range: raw.range,
    components: raw.components,
    duration: raw.duration,
    description: raw.description,
  })

const KINDS = [
  { key: 'species', label: 'species', pick: pickSpecies },
  { key: 'backgrounds', label: 'background', pick: pickBackground },
  { key: 'spells', label: 'spell', pick: pickSpell },
] as const

/** Text of a given length limit, or a message naming what is wrong with the pack's details. */
function detail(value: unknown, field: string, max: number): string | undefined {
  if (typeof value !== 'string' || value.trim() === '') return `the pack needs a "${field}"`
  return value.length > max ? `the pack's "${field}" is longer than ${max} characters` : undefined
}

/**
 * Read a content pack from the text of a file. builtIn is the catalog the pack is added to; its class ids are the ones a
 * custom spell can be put on, and its source ids cannot be used as a pack id.
 */
export function parsePack(text: string, builtIn: Catalog): PackResult {
  const fail = (reason: string, messages: string[] = []): PackResult => ({ ok: false, reason, messages })
  if (text.length > MAX_PACK_BYTES) return fail('the file is too large to be a content pack')

  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return fail('the file is not readable text in the expected format')
  }
  if (!isRecord(data)) return fail('the file does not hold a content pack')
  if (data.app !== PACK_APP || data.kind !== PACK_KIND) return fail('this is not a Sheetforge content pack')
  if (data.version !== PACK_VERSION) return fail('the pack was made by a different version of Sheetforge')

  // ---- The pack's own details: who made it and under what license ----
  const details = data.pack
  if (!isRecord(details)) return fail('the pack needs a "pack" section with its id, name, license, url and attribution')
  const problem = [
    detail(details.id, 'id', 40),
    detail(details.name, 'name', 80),
    detail(details.license, 'license', 200),
    detail(details.url, 'url', 300),
    detail(details.attribution, 'attribution', 2000),
    details.author === undefined ? undefined : detail(details.author, 'author', 100),
  ].find((message) => message !== undefined)
  if (problem !== undefined) return fail(problem)

  const id = details.id as string
  if (!PACK_ID.test(id)) return fail('the pack id may use only lowercase letters, digits and dashes, and must be at most 40 characters')
  if (builtIn.sources.some((source) => source.id === id)) return fail(`the pack id "${id}" is reserved`)

  const source: SourceRecord = {
    id,
    name: details.name as string,
    license: details.license as string,
    url: details.url as string,
    attribution: details.attribution as string,
  }

  const messages: string[] = []
  for (const key of Object.keys(data)) {
    if (!['app', 'kind', 'version', 'pack', 'species', 'backgrounds', 'spells'].includes(key)) {
      messages.push(`"${key}" is not supported in a content pack yet and was ignored`)
    }
  }

  // ---- The entries: copy the known fields, give each entry its pack's source and a prefixed id ----
  const classIds = builtIn.classes.map((entry) => entry.id)
  const prepared: Record<string, Raw[]> = { species: [], backgrounds: [], spells: [] }
  let total = 0
  for (const kind of KINDS) {
    const list = data[kind.key]
    if (list === undefined) continue
    if (!Array.isArray(list)) return fail(`"${kind.key}" must be a list`)
    total += list.length
    if (total > MAX_PACK_ENTRIES) return fail(`the pack has more than ${MAX_PACK_ENTRIES} entries`)

    list.forEach((raw, index) => {
      const label = `${kind.label} #${index + 1}`
      if (!isRecord(raw)) return void messages.push(`${label}: skipped, the entry is not an object`)
      if (typeof raw.id !== 'string' || !ENTRY_ID.test(raw.id)) {
        return void messages.push(`${label}: skipped, its id may use only lowercase letters, digits and dashes (at most 60 characters)`)
      }
      const entry: Raw = { ...kind.pick(raw), id: `${id}/${raw.id}`, edition: '2024', source: id }
      if (JSON.stringify(entry).length > MAX_ENTRY_CHARACTERS) return void messages.push(`${kind.label} ${raw.id}: skipped, the entry is too long`)
      if (kind.key === 'spells') {
        const unknown = (Array.isArray(entry.classes) ? entry.classes : []).filter((name) => !classIds.includes(name as string))
        if (unknown.length > 0) return void messages.push(`spell ${raw.id}: skipped, classes must be class ids (${classIds.join(', ')}), not ${unknown.join(', ')}`)
      }
      prepared[kind.key].push(entry)
    })
  }

  // ---- The same checks the SRD data goes through ----
  const checked = validateCatalog({ sources: [source], species: prepared.species, backgrounds: prepared.backgrounds, classes: [], armor: [], spells: prepared.spells, tools: [], invocations: [] })
  messages.push(...checked.messages)

  const pack: ContentPack = {
    id,
    ...(details.author === undefined ? {} : { author: details.author as string }),
    source,
    species: checked.catalog.species,
    backgrounds: checked.catalog.backgrounds,
    spells: checked.catalog.spells,
    text,
  }
  if (pack.species.length + pack.backgrounds.length + pack.spells.length === 0) return fail('the pack has no usable entries', messages)
  return { ok: true, pack, messages }
}

/** The built-in catalog with the packs' entries and credits added after it. */
export function mergeCatalog(builtIn: Catalog, packs: ContentPack[]): Catalog {
  return {
    ...builtIn,
    sources: [...builtIn.sources, ...packs.map((pack) => pack.source)],
    species: [...builtIn.species, ...packs.flatMap((pack) => pack.species)],
    backgrounds: [...builtIn.backgrounds, ...packs.flatMap((pack) => pack.backgrounds)],
    spells: [...builtIn.spells, ...packs.flatMap((pack) => pack.spells)],
  }
}

/** The packs with this one added; a pack with the same id is replaced, so a creator can edit a file and load it again. */
export function addPack(packs: ContentPack[], pack: ContentPack): ContentPack[] {
  const at = packs.findIndex((existing) => existing.id === pack.id)
  return at < 0 ? [...packs, pack] : packs.map((existing, index) => (index === at ? pack : existing))
}

export const removePack = (packs: ContentPack[], id: string): ContentPack[] => packs.filter((pack) => pack.id !== id)
