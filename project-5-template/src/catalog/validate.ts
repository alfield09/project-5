// Checks catalog entries loaded from JSON. JSON is not type checked, so every entry is verified here.
// A bad entry is skipped with a message that names it; the rest still load (spec.md, item 6).
import { ABILITIES } from '../engine/abilityScores'
import { DAMAGE_PATTERN, WEAPON_PROPERTIES } from '../engine/character'
import { SKILL_NAMES } from '../engine/skills'
import type { Armor, Background, Catalog, ClassEntry, Feat, Invocation, SourceRecord, Species, Spell, Tool, Weapon } from './types'

type Raw = Record<string, unknown>

export interface LoadResult {
  catalog: Catalog
  messages: string[] // one per skipped or problem entry
}

// ---- Small field checks. Each returns an error message, or undefined when the field is fine. ----

function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, field: string): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? undefined : `${field} must be non-empty text`
}

function positiveNumber(value: unknown, field: string): string | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? undefined : `${field} must be a positive number`
}

function textList(value: unknown, field: string, minLength = 1): string | undefined {
  const ok = Array.isArray(value) && value.length >= minLength && value.every((item) => typeof item === 'string' && item.trim() !== '')
  return ok ? undefined : `${field} must be a list of at least ${minLength} text item(s)`
}

function abilityList(value: unknown, field: string, length: number): string | undefined {
  const ok =
    Array.isArray(value) &&
    value.length === length &&
    value.every((item) => (ABILITIES as readonly unknown[]).includes(item))
  return ok ? undefined : `${field} must list exactly ${length} abilities (${ABILITIES.join(', ')})`
}

function skillList(value: unknown, field: string, length?: number): string | undefined {
  const ok =
    Array.isArray(value) &&
    (length === undefined || value.length === length) &&
    value.length > 0 &&
    value.every((item) => typeof item === 'string' && SKILL_NAMES.includes(item))
  return ok ? undefined : `${field} must list known skill names${length ? ` (exactly ${length})` : ''}`
}

/** The fields every entry needs: id, name, edition and a source that exists and carries a license. */
function baseErrors(raw: Raw, sources: SourceRecord[]): string[] {
  const errors = [text(raw.id, 'id'), text(raw.name, 'name')]
  if (raw.edition !== '2014' && raw.edition !== '2024') errors.push('edition must be "2014" or "2024"')

  const source = sources.find((candidate) => candidate.id === raw.source)
  if (source === undefined) errors.push(`source "${String(raw.source)}" is missing or not a known source`)
  else if (text(source.license, 'license')) errors.push(`source "${source.id}" has no license`)

  return errors.filter((error): error is string => error !== undefined)
}

// ---- One validator per entry kind ----

function speciesErrors(raw: Raw): string[] {
  const errors = [
    text(raw.creatureType, 'creatureType'),
    textList(raw.sizes, 'sizes'),
    positiveNumber(raw.speed, 'speed'),
  ]
  if (raw.darkvision !== undefined) errors.push(positiveNumber(raw.darkvision, 'darkvision'))
  if (raw.hitPointBonusPerLevel !== undefined) errors.push(positiveNumber(raw.hitPointBonusPerLevel, 'hitPointBonusPerLevel'))
  if (raw.freeSkillChoices !== undefined) errors.push(positiveNumber(raw.freeSkillChoices, 'freeSkillChoices'))

  const traitsOk =
    Array.isArray(raw.traits) &&
    raw.traits.length > 0 &&
    raw.traits.every((trait) => isRecord(trait) && !text(trait.name, 'name') && !text(trait.text, 'text'))
  if (!traitsOk) errors.push('traits must be a list of {name, text}')

  return errors.filter((error): error is string => error !== undefined)
}

function armorErrors(raw: Raw): string[] {
  const errors = [positiveNumber(raw.armorClass, 'armorClass')]
  if (!['light', 'medium', 'heavy', 'shield'].includes(raw.category as string)) {
    errors.push('category must be light, medium, heavy or shield')
  }
  if (!['full', 'max2', 'none'].includes(raw.dex as string)) errors.push('dex must be full, max2 or none')
  if (raw.strength !== undefined) errors.push(positiveNumber(raw.strength, 'strength'))
  return errors.filter((error): error is string => error !== undefined)
}

function weaponErrors(raw: Raw): string[] {
  const errors = [text(raw.damageType, 'damageType'), text(raw.mastery, 'mastery')]
  if (raw.category !== 'simple' && raw.category !== 'martial') errors.push('category must be simple or martial')
  if (raw.kind !== 'melee' && raw.kind !== 'ranged') errors.push('kind must be melee or ranged')
  if (typeof raw.damage !== 'string' || !DAMAGE_PATTERN.test(raw.damage)) errors.push('damage must be dice such as "1d8" or a whole number')

  const properties = raw.properties
  if (!Array.isArray(properties) || !properties.every((name) => (WEAPON_PROPERTIES as readonly string[]).includes(name as string))) {
    errors.push(`properties must be a list of: ${WEAPON_PROPERTIES.join(', ')}`)
  } else {
    // Versatile weapons need the two-handed damage, and nothing else may have it.
    const versatile = properties.includes('versatile')
    if (versatile !== (raw.versatileDamage !== undefined)) errors.push('versatileDamage must be given exactly when the weapon has the versatile property')
    if (versatile && (typeof raw.versatileDamage !== 'string' || !DAMAGE_PATTERN.test(raw.versatileDamage))) errors.push('versatileDamage must be dice such as "1d8"')
    // Ammunition and Thrown weapons have a range.
    if ((properties.includes('ammunition') || properties.includes('thrown')) && raw.range === undefined) errors.push('a weapon with ammunition or thrown needs a range')
  }
  if (raw.range !== undefined) {
    const range = raw.range
    if (!isRecord(range) || positiveNumber(range.normal, 'range.normal') || positiveNumber(range.long, 'range.long')) errors.push('range needs positive numbers normal and long')
  }
  return errors.filter((error): error is string => error !== undefined)
}

function featErrors(raw: Raw): string[] {
  const errors = [text(raw.description, 'description')]
  if (raw.category !== 'fighting-style') errors.push('category must be fighting-style')
  if (raw.rangedAttackBonus !== undefined) errors.push(positiveNumber(raw.rangedAttackBonus, 'rangedAttackBonus'))
  if (raw.armorClassBonus !== undefined) errors.push(positiveNumber(raw.armorClassBonus, 'armorClassBonus'))
  if (raw.damageNote !== undefined) {
    const note = raw.damageNote
    const propertiesOk = isRecord(note) && Array.isArray(note.anyProperty) && note.anyProperty.length > 0 && note.anyProperty.every((name) => (WEAPON_PROPERTIES as readonly unknown[]).includes(name))
    if (!isRecord(note) || !propertiesOk || text(note.text, 'text') || (note.kind !== undefined && note.kind !== 'melee' && note.kind !== 'ranged')) {
      errors.push('damageNote needs text, a list of weapon properties, and optionally kind melee or ranged')
    }
  }
  return errors.filter((error): error is string => error !== undefined)
}

function spellErrors(raw: Raw): string[] {
  const errors = [
    text(raw.school, 'school'),
    textList(raw.classes, 'classes'),
    text(raw.castingTime, 'castingTime'),
    text(raw.range, 'range'),
    text(raw.components, 'components'),
    text(raw.duration, 'duration'),
    text(raw.description, 'description'),
  ]
  if (!Number.isInteger(raw.level) || (raw.level as number) < 0 || (raw.level as number) > 9) errors.push('level must be a whole number from 0 to 9')
  return errors.filter((error): error is string => error !== undefined)
}

function backgroundErrors(raw: Raw): string[] {
  return [
    abilityList(raw.abilityScores, 'abilityScores', 3),
    text(raw.feat, 'feat'),
    skillList(raw.skillProficiencies, 'skillProficiencies', 2),
    text(raw.toolProficiency, 'toolProficiency'),
    text(raw.equipment, 'equipment'),
  ].filter((error): error is string => error !== undefined)
}

function spellcastingErrors(value: unknown): string[] {
  if (!isRecord(value)) return ['spellcasting must be an object']
  const level1 = value.level1
  const errors: (string | undefined)[] = [
    (ABILITIES as readonly unknown[]).includes(value.ability) ? undefined : 'spellcasting.ability must be an ability',
  ]
  if (!isRecord(level1)) {
    errors.push('spellcasting.level1 must be an object')
  } else {
    const countsOk = [level1.cantrips, level1.preparedSpells].every((n) => Number.isInteger(n) && (n as number) >= 0)
    const slotsOk = Array.isArray(level1.slots) && level1.slots.every((n) => Number.isInteger(n) && n >= 0)
    if (!countsOk) errors.push('spellcasting.level1 cantrips and preparedSpells must be whole numbers')
    if (level1.spellbookSpells !== undefined && !(Number.isInteger(level1.spellbookSpells) && (level1.spellbookSpells as number) > 0)) errors.push('spellcasting.level1.spellbookSpells must be a positive whole number')
    if (!slotsOk) errors.push('spellcasting.level1.slots must be a list of whole numbers')
    if (value.spellbookPerLevel !== undefined && !(Number.isInteger(value.spellbookPerLevel) && (value.spellbookPerLevel as number) > 0)) {
      errors.push('spellcasting.spellbookPerLevel must be a positive whole number')
    }
  }
  return errors.filter((error): error is string => error !== undefined)
}

function equipmentErrors(value: unknown, armor: Armor[], weapons: Weapon[]): string[] {
  if (!Array.isArray(value) || value.length === 0) return ['startingEquipment must be a list of options']
  const errors: string[] = []
  const seen = new Set<string>()
  for (const option of value) {
    if (!isRecord(option) || text(option.id, 'id') || text(option.description, 'description')) {
      errors.push('each starting equipment option needs an id and a description')
      continue
    }
    if (seen.has(option.id as string)) errors.push(`starting equipment option ${option.id} appears twice`)
    seen.add(option.id as string)
    if (option.armorId !== undefined) {
      const found = armor.find((entry) => entry.id === option.armorId)
      if (found === undefined || found.category === 'shield') errors.push(`starting equipment option ${option.id}: unknown armor "${String(option.armorId)}"`)
    }
    if (option.shield !== undefined && typeof option.shield !== 'boolean') errors.push(`starting equipment option ${option.id}: shield must be true or false`)
    if (option.weapons !== undefined) {
      if (!Array.isArray(option.weapons)) {
        errors.push(`starting equipment option ${option.id}: weapons must be a list of { id, count }`)
        continue
      }
      for (const item of option.weapons) {
        const known = isRecord(item) && weapons.some((weapon) => weapon.id === item.id)
        if (!known) errors.push(`starting equipment option ${option.id}: unknown weapon "${isRecord(item) ? String(item.id) : String(item)}"`)
        else if (!Number.isInteger(item.count) || (item.count as number) < 1) errors.push(`starting equipment option ${option.id}: weapon "${String(item.id)}" needs a count of 1 or more`)
      }
    }
  }
  return errors
}

function invocationErrors(raw: Raw): string[] {
  const errors = [text(raw.description, 'description')]
  if (raw.unarmoredBaseAc !== undefined) errors.push(positiveNumber(raw.unarmoredBaseAc, 'unarmoredBaseAc'))
  return errors.filter((error): error is string => error !== undefined)
}

function toolErrors(raw: Raw): string[] {
  return raw.kind === 'artisan' || raw.kind === 'instrument' ? [] : ['kind must be "artisan" or "instrument"']
}

const isAbility = (value: unknown) => (ABILITIES as readonly unknown[]).includes(value)

function orderErrors(value: unknown): string[] {
  if (!isRecord(value)) return ['order must be an object']
  const errors: (string | undefined)[] = [text(value.name, 'order.name')]
  if (!Array.isArray(value.options) || value.options.length < 2) {
    errors.push('order.options must list at least two options')
  } else {
    const ids = new Set<string>()
    for (const option of value.options) {
      if (!isRecord(option)) {
        errors.push('each order option must be an object')
        continue
      }
      errors.push(text(option.id, 'order option id'), text(option.name, 'order option name'), text(option.description, 'order option description'))
      if (typeof option.id === 'string') {
        if (ids.has(option.id)) errors.push(`order option ${option.id} appears twice`)
        ids.add(option.id)
      }
      if (option.weaponProficiencies !== undefined) errors.push(textList(option.weaponProficiencies, 'order option weaponProficiencies'))
      if (option.armorTraining !== undefined) errors.push(textList(option.armorTraining, 'order option armorTraining'))
      if (option.extraCantrips !== undefined) errors.push(positiveNumber(option.extraCantrips, 'order option extraCantrips'))
      if (option.skillBonus !== undefined) {
        const bonus = option.skillBonus
        if (!isRecord(bonus)) errors.push('order option skillBonus must be an object')
        else {
          errors.push(skillList(bonus.skills, 'order option skillBonus.skills'), positiveNumber(bonus.minimum, 'order option skillBonus.minimum'))
          if (!isAbility(bonus.ability)) errors.push('order option skillBonus.ability must be an ability')
        }
      }
    }
  }
  return errors.filter((error): error is string => error !== undefined)
}

function classFeatureErrors(raw: Raw): string[] {
  const errors: (string | undefined)[] = []

  const tools = raw.tools
  if (!isRecord(tools)) errors.push('tools must be an object')
  else {
    errors.push(textList(tools.fixed, 'tools.fixed', 0))
    if (tools.choice !== undefined) {
      const choice = tools.choice
      if (!isRecord(choice)) errors.push('tools.choice must be an object')
      else {
        errors.push(positiveNumber(choice.count, 'tools.choice.count'))
        const kindsOk = Array.isArray(choice.kinds) && choice.kinds.length > 0 && choice.kinds.every((kind) => kind === 'artisan' || kind === 'instrument')
        if (!kindsOk) errors.push('tools.choice.kinds must list "artisan" and/or "instrument"')
      }
    }
  }

  if (raw.unarmoredDefense !== undefined) {
    const defense = raw.unarmoredDefense
    if (!isRecord(defense) || !isAbility(defense.ability) || typeof defense.shieldAllowed !== 'boolean') {
      errors.push('unarmoredDefense needs an ability and shieldAllowed true or false')
    }
  }
  if (raw.invocations !== undefined) {
    const invocations = raw.invocations
    if (!isRecord(invocations)) errors.push('invocations must be an object')
    else errors.push(text(invocations.label, 'invocations.label'), positiveNumber(invocations.count, 'invocations.count'))
  }
  if (raw.fightingStyle !== undefined) {
    errors.push(isRecord(raw.fightingStyle) && Number.isInteger(raw.fightingStyle.level) && (raw.fightingStyle.level as number) >= 1 && (raw.fightingStyle.level as number) <= 20 ? undefined : 'fightingStyle needs a level from 1 to 20')
  }
  if (raw.expertise !== undefined) {
    errors.push(isRecord(raw.expertise) ? positiveNumber(raw.expertise.skills, 'expertise.skills') : 'expertise must be an object')
  }
  if (raw.weaponMastery !== undefined) {
    const mastery = raw.weaponMastery
    if (!isRecord(mastery)) errors.push('weaponMastery must be an object')
    else {
      errors.push(Number.isInteger(mastery.count) && (mastery.count as number) >= 1 ? undefined : 'weaponMastery.count must be a whole number of 1 or more')
      if (mastery.meleeOnly !== undefined && typeof mastery.meleeOnly !== 'boolean') errors.push('weaponMastery.meleeOnly must be true or false')
      if (mastery.column !== undefined) {
        // Every row of the level table must carry a whole number in that column, or the count at some level would be unknown.
        const levels = Array.isArray(raw.levels) ? raw.levels : []
        const rowsOk = levels.length > 0 && levels.every((row) => isRecord(row) && isRecord(row.columns) && /^\d+$/.test(String(row.columns[mastery.column as string])))
        if (typeof mastery.column !== 'string' || !rowsOk) errors.push('weaponMastery.column must name a level table column that holds a whole number at every level')
      }
    }
  }
  const found = errors.filter((error): error is string => error !== undefined)
  if (raw.order !== undefined) found.push(...orderErrors(raw.order))
  return found
}

const wholeNumber = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= 0

function levelSpellcastingErrors(value: unknown, label: string): string[] {
  if (!isRecord(value)) return [`${label}.spellcasting must be an object`]
  const errors: string[] = []
  if (!wholeNumber(value.cantrips) || !wholeNumber(value.prepared)) errors.push(`${label}.spellcasting cantrips and prepared must be whole numbers`)
  if (value.slots !== undefined && !(Array.isArray(value.slots) && value.slots.length <= 9 && value.slots.every(wholeNumber))) {
    errors.push(`${label}.spellcasting.slots must be up to nine whole numbers`)
  }
  if (value.pact !== undefined) {
    const pact = value.pact
    const levelOk = isRecord(pact) && Number.isInteger(pact.slotLevel) && (pact.slotLevel as number) >= 1 && (pact.slotLevel as number) <= 9
    if (!isRecord(pact) || !wholeNumber(pact.slots) || !levelOk) errors.push(`${label}.spellcasting.pact must have slots and a slot level from 1 to 9`)
  }
  if (value.slots === undefined && value.pact === undefined) errors.push(`${label}.spellcasting needs slots or pact`)
  return errors
}

/** A feature name as the table lists it can carry a note ("Indomitable (two uses)"); the description is named without it. */
const baseFeatureName = (name: string) => name.replace(/ \(.*\)$/, '').toLowerCase()

/** The 20-row level table and the feature descriptions of a class (SRD "<Class> Features"). */
function levelErrors(raw: Raw): string[] {
  const errors: string[] = []
  const levels = raw.levels
  if (!Array.isArray(levels) || levels.length !== 20) return ['levels must hold exactly 20 rows (levels 1 to 20)']

  levels.forEach((row, index) => {
    const label = `levels[${index}]`
    if (!isRecord(row)) {
      errors.push(`${label} must be an object`)
      return
    }
    if (row.level !== index + 1) errors.push(`${label}.level must be ${index + 1}`)
    // The SRD's proficiency bonus is +2 at level 1 and rises by 1 every four levels. A table row that disagrees is a data error.
    if (row.proficiencyBonus !== 2 + Math.floor(index / 4)) errors.push(`${label}.proficiencyBonus must be ${2 + Math.floor(index / 4)}`)
    if (!Array.isArray(row.features) || !row.features.every((name) => typeof name === 'string' && name !== '')) errors.push(`${label}.features must be a list of names`)
    if (!isRecord(row.columns) || !Object.values(row.columns).every((value) => typeof value === 'string')) errors.push(`${label}.columns must be text values`)
    if (row.spellcasting !== undefined) errors.push(...levelSpellcastingErrors(row.spellcasting, label))
  })
  if (errors.length > 0) return errors

  const rows = levels as { features: string[]; spellcasting?: Raw }[]
  const casts = raw.spellcasting !== undefined
  rows.forEach((row, index) => {
    if (casts !== (row.spellcasting !== undefined)) errors.push(`levels[${index}].spellcasting must be present exactly when the class casts spells`)
  })

  // Level 1 of the table must agree with the level 1 numbers the class already carries.
  if (casts && isRecord(raw.spellcasting) && isRecord(raw.spellcasting.level1) && isRecord(rows[0].spellcasting)) {
    const level1 = raw.spellcasting.level1
    const table = rows[0].spellcasting
    const tableSlots = Array.isArray(table.slots) ? table.slots : isRecord(table.pact) ? [table.pact.slots] : []
    if (level1.cantrips !== table.cantrips || level1.preparedSpells !== table.prepared || JSON.stringify(level1.slots) !== JSON.stringify(tableSlots)) {
      errors.push('spellcasting.level1 does not match the level 1 row of levels')
    }
  }

  // Every description must belong to a feature the table lists at that level.
  const features = raw.features
  if (!Array.isArray(features) || features.length === 0) return [...errors, 'features must be a non-empty list']
  features.forEach((feature, index) => {
    const valid =
      isRecord(feature) &&
      Number.isInteger(feature.level) &&
      (feature.level as number) >= 1 &&
      (feature.level as number) <= 20 &&
      typeof feature.name === 'string' &&
      typeof feature.text === 'string' &&
      feature.text.length >= 20
    if (!valid) {
      errors.push(`features[${index}] needs a level from 1 to 20, a name and its text`)
      return
    }
    const listed = rows[(feature.level as number) - 1].features.map(baseFeatureName)
    if (!listed.includes(baseFeatureName(feature.name as string))) errors.push(`features[${index}] "${feature.name}" is not listed at level ${feature.level}`)
  })
  return errors
}

const SLUG = /^[a-z0-9][a-z0-9-]*$/

/**
 * The problems with one subclass: its id, name, description, features at or after the class's subclass level, and the
 * optional effects. An id used by two subclasses is not found here, because only the whole list can tell.
 */
export function subclassProblems(subclass: Raw, label: string, subclassLevel: number): string[] {
  const errors: string[] = []
  if (typeof subclass.id !== 'string' || !SLUG.test(subclass.id)) errors.push(`${label}.id must use lowercase letters, digits and dashes`)
  for (const field of ['name', 'description']) {
    const problem = text(subclass[field], `${label}.${field}`)
    if (problem) errors.push(problem)
  }

  const features = subclass.features
  if (!Array.isArray(features) || features.length === 0) errors.push(`${label}.features must be a non-empty list`)
  else {
    const names = new Set<string>()
    features.forEach((feature, at) => {
      const valid =
        isRecord(feature) &&
        Number.isInteger(feature.level) &&
        (feature.level as number) >= subclassLevel &&
        (feature.level as number) <= 20 &&
        typeof feature.name === 'string' &&
        feature.name !== '' &&
        typeof feature.text === 'string' &&
        feature.text.length >= 20
      if (!valid) return void errors.push(`${label}.features[${at}] needs a level from ${subclassLevel} to 20, a name and its text`)
      const key = `${feature.level}:${feature.name}`
      if (names.has(key)) errors.push(`${label}.features[${at}] repeats "${feature.name}" at level ${feature.level}`)
      names.add(key)
    })
  }

  const hp = subclass.hitPointBonus
  if (hp !== undefined && !(isRecord(hp) && wholeNumber(hp.base) && wholeNumber(hp.perLevelAfter))) errors.push(`${label}.hitPointBonus needs whole numbers base and perLevelAfter`)
  const defense = subclass.unarmoredDefense
  if (defense !== undefined && !(isRecord(defense) && isAbility(defense.ability) && typeof defense.shieldAllowed === 'boolean')) {
    errors.push(`${label}.unarmoredDefense needs an ability and a shieldAllowed true or false`)
  }
  const skills = subclass.bonusSkills
  if (skills !== undefined && !(isRecord(skills) && Number.isInteger(skills.count) && (skills.count as number) >= 1 && (skills.count as number) <= 6)) {
    errors.push(`${label}.bonusSkills needs a count from 1 to 6`)
  }
  const spells = subclass.alwaysPrepared
  if (spells !== undefined) {
    const ok =
      Array.isArray(spells) &&
      spells.length > 0 &&
      spells.every(
        (row) => isRecord(row) && Number.isInteger(row.level) && (row.level as number) >= 1 && (row.level as number) <= 20 && Array.isArray(row.spells) && row.spells.length > 0 && row.spells.every((id) => typeof id === 'string' && id !== ''),
      )
    if (!ok) errors.push(`${label}.alwaysPrepared must be a list of { level, spells } with spell ids`)
  }
  return errors
}

/** The subclasses of a class: each one checked, and no id used twice. */
function subclassErrors(raw: Raw): string[] {
  if (raw.subclasses === undefined) return []
  if (!Array.isArray(raw.subclasses) || raw.subclasses.length === 0) return ['subclasses must be a non-empty list']

  const errors: string[] = []
  const subclassLevel = typeof raw.subclassLevel === 'number' ? raw.subclassLevel : 1
  const seen = new Set<string>()
  raw.subclasses.forEach((subclass, index) => {
    const label = `subclasses[${index}]`
    if (!isRecord(subclass)) {
      errors.push(`${label} must be an object`)
      return
    }
    errors.push(...subclassProblems(subclass, label, subclassLevel))
    if (typeof subclass.id === 'string' && SLUG.test(subclass.id)) {
      if (seen.has(subclass.id)) errors.push(`${label}.id "${subclass.id}" is used by an earlier subclass`)
      else seen.add(subclass.id)
    }
  })
  return errors
}

function classErrors(raw: Raw, armor: Armor[], weapons: Weapon[]): string[] {
  const errors = [
    text(raw.primaryAbility, 'primaryAbility'),
    positiveNumber(raw.hitDie, 'hitDie'),
    abilityList(raw.savingThrows, 'savingThrows', 2),
    textList(raw.weaponProficiencies, 'weaponProficiencies'),
    textList(raw.armorTraining, 'armorTraining', 0),
    positiveNumber(raw.subclassLevel, 'subclassLevel'),
  ]

  const choices = raw.skillChoices
  if (!isRecord(choices)) errors.push('skillChoices must be an object')
  else {
    errors.push(positiveNumber(choices.count, 'skillChoices.count'), skillList(choices.options, 'skillChoices.options'))
  }

  const result = errors.filter((error): error is string => error !== undefined)
  result.push(...equipmentErrors(raw.startingEquipment, armor, weapons),...classFeatureErrors(raw), ...levelErrors(raw), ...subclassErrors(raw))
  if (raw.spellcasting !== undefined) result.push(...spellcastingErrors(raw.spellcasting))
  return result
}

// ---- Loading a list of entries ----

function loadEntries<T>(
  kind: string,
  rawList: unknown,
  sources: SourceRecord[],
  extraErrors: (raw: Raw) => string[],
  messages: string[],
): T[] {
  if (!Array.isArray(rawList)) {
    messages.push(`${kind}: the data file is not a list`)
    return []
  }

  const entries: T[] = []
  const seenIds = new Set<string>()

  rawList.forEach((raw, index) => {
    if (!isRecord(raw)) {
      messages.push(`${kind} #${index + 1}: skipped, entry is not an object`)
      return
    }
    const name = typeof raw.id === 'string' && raw.id ? raw.id : `#${index + 1}`
    const errors = [...baseErrors(raw, sources), ...extraErrors(raw)]
    if (typeof raw.id === 'string' && seenIds.has(raw.id)) errors.push('id is used by an earlier entry')

    if (errors.length > 0) {
      messages.push(`${kind} ${name}: skipped. ${errors.join('; ')}`)
      return
    }
    seenIds.add(raw.id as string)
    entries.push(raw as unknown as T)
  })
  return entries
}

function loadSources(rawList: unknown, messages: string[]): SourceRecord[] {
  if (!Array.isArray(rawList)) {
    messages.push('sources: the data file is not a list')
    return []
  }
  const sources: SourceRecord[] = []
  rawList.forEach((raw, index) => {
    const errors = isRecord(raw)
      ? [text(raw.id, 'id'), text(raw.name, 'name'), text(raw.license, 'license'), text(raw.url, 'url'), text(raw.attribution, 'attribution')].filter(
          (error): error is string => error !== undefined,
        )
      : ['entry is not an object']
    if (errors.length > 0) messages.push(`source #${index + 1}: skipped. ${errors.join('; ')}`)
    else sources.push(raw as unknown as SourceRecord)
  })
  return sources
}

/** Validate the raw JSON lists. Bad entries are skipped and reported; good ones load. */
export function validateCatalog(raw: {
  sources: unknown
  species: unknown
  backgrounds: unknown
  classes: unknown
  armor: unknown
  weapons: unknown
  feats: unknown
  spells: unknown
  tools: unknown
  invocations: unknown
}): LoadResult {
  const messages: string[] = []
  const sources = loadSources(raw.sources, messages)

  const armor = loadEntries<Armor>('armor', raw.armor, sources, armorErrors, messages)
  const weapons = loadEntries<Weapon>('weapon', raw.weapons, sources, weaponErrors, messages)

  const catalog: Catalog = {
    sources,
    species: loadEntries<Species>('species', raw.species, sources, speciesErrors, messages),
    backgrounds: loadEntries<Background>('background', raw.backgrounds, sources, backgroundErrors, messages),
    classes: loadEntries<ClassEntry>('class', raw.classes, sources, (entry) => classErrors(entry, armor, weapons), messages),
    armor,
    weapons,
    feats: loadEntries<Feat>('feat', raw.feats, sources, featErrors, messages),
    spells: loadEntries<Spell>('spell', raw.spells, sources, spellErrors, messages),
    tools: loadEntries<Tool>('tool', raw.tools, sources, toolErrors, messages),
    invocations: loadEntries<Invocation>('invocation', raw.invocations, sources, invocationErrors, messages),
  }
  return { catalog, messages }
}
