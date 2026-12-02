// Calculates every derived number for a character from the choices and the catalog.
// Pure functions only, with no UI code (spec.md, Structure rules). Rules are SRD 5.2.1.
import type { Armor, Catalog } from '../catalog/types'
import { ABILITIES, abilityModifier, type Ability } from './abilityScores'
import type { AbilityImprovement, BackgroundBonus, Character, Derived, DeriveResult } from './character'
import { activeFightingStyle, activeSubclass, baseProficientSkillNames, chosenOrder, proficientSkillNames } from './classOptions'
import { allFeaturesUpTo, alwaysPreparedUpTo, featuresNotCalculated, improvementLevels, invocationLimit, isValidLevel, levelRow, maxHitPoints, subclassHitPoints, subclassRequired } from './classLevels'
import { SKILLS, SKILL_NAMES } from './skills'
import { weaponTraining } from './weaponTraining'

const MAX_ABILITY_SCORE = 20

/** SRD Proficiency Bonus by level: +2 for levels 1 to 4, +3 for 5 to 8, and so on up to +6. */
export function proficiencyBonus(level: number): number {
  return 2 + Math.floor((level - 1) / 4)
}

const ARMOR_TRAINING_NAME = { light: 'Light', medium: 'Medium', heavy: 'Heavy', shield: 'Shields' } as const

type CompleteBonus = { plusTwo: Ability; plusOne: Ability } | { plusOneAll: true }

/** The bonus if it is fully chosen, otherwise undefined. */
function completeBonus(bonus: BackgroundBonus | undefined): CompleteBonus | undefined {
  if (bonus === undefined) return undefined
  if ('plusOneAll' in bonus) return bonus
  return bonus.plusTwo !== undefined && bonus.plusOne !== undefined ? { plusTwo: bonus.plusTwo, plusOne: bonus.plusOne } : undefined
}

function applyBackgroundBonus(base: Record<Ability, number>, bonus: CompleteBonus, allowed: Ability[]): Record<Ability, number> {
  const scores = { ...base }
  const raise = (ability: Ability, amount: number) => {
    scores[ability] = Math.min(MAX_ABILITY_SCORE, scores[ability] + amount) // no score goes above 20
  }
  if ('plusOneAll' in bonus) {
    for (const ability of allowed) raise(ability, 1)
  } else {
    raise(bonus.plusTwo, 2)
    raise(bonus.plusOne, 1)
  }
  return scores
}

/** Raise scores by the Ability Score Improvements gained by this level (in level order). No score goes above 20. */
function applyImprovements(scores: Record<Ability, number>, picks: [number, AbilityImprovement][]): Record<Ability, number> {
  const result = { ...scores }
  for (const [, pick] of picks) {
    const amount = pick.mode === 'plusTwo' ? 2 : 1
    for (const ability of pick.abilities) result[ability] = Math.min(MAX_ABILITY_SCORE, result[ability] + amount)
  }
  return result
}

function armorClassFor(armor: Armor, dexModifier: number): number {
  const dexPart = armor.dex === 'full' ? dexModifier : armor.dex === 'max2' ? Math.min(dexModifier, 2) : 0
  return armor.armorClass + dexPart
}

/** A list with repeats removed, keeping the first of each. */
const unique = (items: string[]) => [...new Set(items)]

export function deriveCharacter(character: Character, catalog: Catalog): DeriveResult {
  const problems: string[] = []

  if (!isValidLevel(character.level)) problems.push('the level must be a whole number from 1 to 20')

  // ---- Look up the chosen entries ----
  const inEdition = <T extends { id: string; edition: string }>(list: T[], id: string | undefined) =>
    list.find((entry) => entry.id === id && entry.edition === character.edition)

  const species = inEdition(catalog.species, character.speciesId)
  const background = inEdition(catalog.backgrounds, character.backgroundId)
  const classEntry = inEdition(catalog.classes, character.classId)
  if (species === undefined) problems.push(character.speciesId ? `unknown species "${character.speciesId}"` : 'choose a species')
  if (background === undefined) problems.push(character.backgroundId ? `unknown background "${character.backgroundId}"` : 'choose a background')
  if (classEntry === undefined) problems.push(character.classId ? `unknown class "${character.classId}"` : 'choose a class')

  // ---- The subclass: required from the class's subclass level. Only a valid one counts. ----
  const subclass = activeSubclass(character, catalog)
  if (classEntry !== undefined && subclassRequired(classEntry, character.level)) {
    if (character.subclassId === undefined) problems.push(`choose your ${classEntry.name} subclass`)
    else if (subclass === undefined) problems.push(`unknown subclass "${character.subclassId}"`)
  }

  // Worn armor and shield come from the class's starting equipment package (SRD: "Choose Starting Equipment").
  // A package with only gold gives none; buying gear is not modeled yet.
  const equipment = classEntry?.startingEquipment.find((option) => option.id === character.equipmentOptionId)
  if (classEntry !== undefined && equipment === undefined) {
    problems.push(character.equipmentOptionId ? `unknown starting equipment "${character.equipmentOptionId}"` : 'choose starting equipment')
  }
  const armor = equipment?.armorId === undefined ? undefined : inEdition(catalog.armor, equipment.armorId)
  const shield = equipment?.shield ? catalog.armor.find((entry) => entry.category === 'shield' && entry.edition === character.edition) : undefined
  if (equipment?.armorId !== undefined && armor === undefined) problems.push(`unknown armor "${equipment.armorId}"`)
  if (equipment?.shield && shield === undefined) problems.push('no shield in the catalog')

  // ---- Level 1 choices that change the numbers: the order, and the Warlock's invocation ----
  const orderRule = classEntry?.order
  const orderOption = chosenOrder(classEntry, character.orderId)
  if (orderRule !== undefined && orderOption === undefined) {
    problems.push(character.orderId ? `unknown ${orderRule.name} "${character.orderId}"` : `choose your ${orderRule.name}`)
  }

  const invocationRule = classEntry?.invocations
  const invocationIds = character.invocationIds ?? []
  const invocations = invocationIds.map((id) => inEdition(catalog.invocations, id))
  const offered = catalog.invocations.filter((entry) => entry.edition === character.edition).length
  const invocationCount = invocationLimit(classEntry, character.level, offered)
  if (invocationRule !== undefined) {
    const { label } = invocationRule
    const { count } = invocationCount
    if (invocationIds.length !== count) problems.push(count === 1 ? `choose your ${label}` : `choose ${count} ${label}s`)
    else if (invocations.some((entry) => entry === undefined)) problems.push(`unknown ${label}`)
    else if (new Set(invocationIds).size !== count) problems.push(`the ${label}s must be different from each other`)
  }

  // ---- Scores and the background bonus ----
  const base = {} as Record<Ability, number>
  for (const ability of ABILITIES) {
    const score = character.baseScores[ability]
    if (score === undefined) problems.push(`assign a score to ${ability.toUpperCase()}`)
    else base[ability] = score
  }

  const bonus = completeBonus(character.backgroundBonus)
  if (bonus === undefined) {
    problems.push('choose how to apply the background bonus')
  } else if (background !== undefined && !('plusOneAll' in bonus)) {
    const abilities = [bonus.plusTwo, bonus.plusOne]
    if (!abilities.every((ability) => background.abilityScores.includes(ability))) {
      problems.push(`the background bonus must go to ${background.abilityScores.join(', ')}`)
    }
    if (bonus.plusTwo === bonus.plusOne) problems.push('the +2 and the +1 must go to different abilities')
  }

  // ---- Ability Score Improvements: each one the class has given by this level must be chosen ----
  const improvementPicks: [number, AbilityImprovement][] = []
  for (const at of improvementLevels(classEntry, character.level)) {
    const pick = character.abilityImprovements?.[String(at)]
    const needed = pick?.mode === 'plusTwo' ? 1 : 2
    if (pick === undefined || pick.abilities.length !== needed) problems.push(`choose your level ${at} Ability Score Improvement`)
    else if (new Set(pick.abilities).size !== needed) problems.push(`the two abilities of your level ${at} improvement must be different`)
    else improvementPicks.push([at, pick])
  }

  // The skills a subclass lets the player choose (College of Lore): exactly the count, known, different, and new to the character.
  if (subclass?.bonusSkills !== undefined) {
    const picks = character.subclassSkills ?? []
    const { count } = subclass.bonusSkills
    if (picks.length !== count) problems.push(`pick exactly ${count} skills for ${subclass.name}`)
    if (picks.some((skill) => !SKILL_NAMES.includes(skill))) problems.push(`${subclass.name} skills must be known skills`)
    if (new Set(picks).size !== picks.length) problems.push(`${subclass.name} skills must be different from each other`)
    const already = baseProficientSkillNames(character, catalog)
    if (picks.some((skill) => already.includes(skill))) problems.push(`${subclass.name} skills must be skills you are not already proficient in`)
  }

  // ---- Skill choices ----
  if (classEntry !== undefined) {
    const picks = character.classSkills
    const { count, options } = classEntry.skillChoices
    if (picks.length !== count) problems.push(`pick exactly ${count} class skills`)
    if (picks.some((skill) => !options.includes(skill))) problems.push(`class skills must come from: ${options.join(', ')}`)
    if (new Set(picks).size !== picks.length) problems.push('class skills must be different from each other')
  }
  if (species !== undefined) {
    const picks = character.speciesSkills
    const count = species.freeSkillChoices ?? 0
    if (picks.length !== count) problems.push(`pick exactly ${count} species skill(s)`)
    if (picks.some((skill) => !SKILL_NAMES.includes(skill))) problems.push('species skills must be known skills')
    if (new Set(picks).size !== picks.length) problems.push('species skills must be different from each other')
  }

  // Expertise (Rogue): the proficiency bonus counts twice for skills the character is already proficient in.
  const proficientNames = proficientSkillNames(character, catalog)
  const expertisePicks = character.expertiseSkills ?? []
  if (classEntry?.expertise !== undefined) {
    const { skills: count } = classEntry.expertise
    if (expertisePicks.length !== count) problems.push(`pick exactly ${count} skills for Expertise`)
    if (expertisePicks.some((skill) => !proficientNames.includes(skill))) problems.push('Expertise must be in skills you are proficient in')
    if (new Set(expertisePicks).size !== expertisePicks.length) problems.push('Expertise skills must be different from each other')
  }

  if (problems.length > 0 || species === undefined || background === undefined || classEntry === undefined || bonus === undefined) {
    return { ok: false, problems }
  }

  // ---- Calculate ----
  const warnings: string[] = []
  const finalScores = applyImprovements(applyBackgroundBonus(base, bonus, background.abilityScores), improvementPicks)
  const modifiers = {} as Record<Ability, number>
  for (const ability of ABILITIES) modifiers[ability] = abilityModifier(finalScores[ability])

  const proficiency = proficiencyBonus(character.level)

  const savingThrows = {} as Record<Ability, number>
  for (const ability of ABILITIES) {
    savingThrows[ability] = modifiers[ability] + (classEntry.savingThrows.includes(ability) ? proficiency : 0)
  }

  const expertiseNames = classEntry.expertise === undefined ? [] : expertisePicks
  const skills: Record<string, number> = {}
  for (const skill of SKILLS) {
    let bonusTotal = modifiers[skill.ability]
    if (proficientNames.includes(skill.name)) bonusTotal += proficiency
    if (expertiseNames.includes(skill.name)) bonusTotal += proficiency // Expertise counts the proficiency bonus a second time
    const orderBonus = orderOption?.skillBonus
    if (orderBonus?.skills.includes(skill.name)) bonusTotal += Math.max(orderBonus.minimum, modifiers[orderBonus.ability])
    skills[skill.name] = bonusTotal
  }

  // Training: the class's, plus anything the order adds (the Cleric's Protector, the Druid's Warden).
  const armorTraining = unique([...classEntry.armorTraining, ...(orderOption?.armorTraining ?? [])])
  const weaponTrainingNames = weaponTraining(classEntry, orderOption)

  // Armor class. With armor, the armor decides. With none, the best of: 10 + Dexterity, the class's Unarmored Defense
  // (a Monk loses it with a Shield), and a feature like Armor of Shadows (Mage Armor: 13 + Dexterity). A trained Shield adds 2.
  let armorClass: number
  if (armor !== undefined) {
    armorClass = armorClassFor(armor, modifiers.dex)
    if (!armorTraining.includes(ARMOR_TRAINING_NAME[armor.category])) {
      warnings.push(`${classEntry.name} has no training with ${armor.category} armor`)
    }
  } else {
    const candidates = [10 + modifiers.dex]
    const defense = classEntry.unarmoredDefense
    if (defense !== undefined && (shield === undefined || defense.shieldAllowed)) candidates.push(10 + modifiers.dex + modifiers[defense.ability])
    for (const invocation of invocations) {
      if (invocation?.unarmoredBaseAc !== undefined) candidates.push(invocation.unarmoredBaseAc + modifiers.dex)
    }
    const subclassDefense = subclass?.unarmoredDefense
    if (subclassDefense !== undefined && (shield === undefined || subclassDefense.shieldAllowed)) candidates.push(10 + modifiers.dex + modifiers[subclassDefense.ability])
    armorClass = Math.max(...candidates)
  }
  // A Fighting Style like Defense adds to Armor Class while armor is worn.
  if (armor !== undefined) armorClass += activeFightingStyle(character, catalog)?.armorClassBonus ?? 0
  if (shield !== undefined) {
    if (armorTraining.includes(ARMOR_TRAINING_NAME.shield)) armorClass += shield.armorClass
    else warnings.push(`${classEntry.name} has no training with shields, so the shield adds no AC`)
  }

  let speed = species.speed
  if (armor?.strength !== undefined && finalScores.str < armor.strength) {
    speed -= 10
    warnings.push(`${armor.name} needs Strength ${armor.strength}, so Speed drops by 10 feet`)
  }

  // Spell slots for this level. A Warlock's Pact Magic slots are all of one level; they are shown at that level.
  const casting = classEntry.spellcasting
  const castingRow = levelRow(classEntry, character.level)?.spellcasting
  const slotsAtLevel = (): number[] => {
    if (castingRow?.pact !== undefined) {
      const slots = new Array<number>(castingRow.pact.slotLevel).fill(0)
      slots[castingRow.pact.slotLevel - 1] = castingRow.pact.slots
      return slots
    }
    return castingRow?.slots ?? []
  }
  const spellcasting = casting && {
    ability: casting.ability,
    saveDc: 8 + modifiers[casting.ability] + proficiency,
    attackBonus: modifiers[casting.ability] + proficiency,
    slots: slotsAtLevel(),
    ...(castingRow?.pact !== undefined ? { pact: true } : {}),
  }

  // Tools: the background's, the class's fixed ones, and the ones the player picked (only valid picks of an allowed kind).
  const toolChoice = classEntry.tools.choice
  const chosenTools = toolChoice === undefined
    ? []
    : unique(character.toolIds ?? [])
        .map((id) => inEdition(catalog.tools, id))
        .filter((tool) => tool !== undefined && toolChoice.kinds.includes(tool.kind))
        .slice(0, toolChoice.count)
        .map((tool) => tool?.name ?? '')

  if (invocationCount.short) warnings.push(`The catalog holds only ${offered} Eldritch Invocations, fewer than the Warlock gets at level ${character.level}`)
  const uncalculated = featuresNotCalculated(classEntry, character.level, subclass)
  if (uncalculated.length > 0) warnings.push(`These features can change numbers but are not calculated yet: ${uncalculated.join(', ')}`)

  const derived: Derived = {
    finalScores,
    modifiers,
    proficiencyBonus: proficiency,
    savingThrows,
    skills,
    passive: {
      perception: 10 + skills.Perception,
      investigation: 10 + skills.Investigation,
      insight: 10 + skills.Insight,
    },
    initiative: modifiers.dex,
    armorClass,
    maxHitPoints: maxHitPoints(classEntry.hitDie, character.level, modifiers.con, species.hitPointBonusPerLevel ?? 0) + subclassHitPoints(subclass, classEntry.subclassLevel, character.level),
    speed,
    darkvision: species.darkvision,
    proficientSaves: ABILITIES.filter((ability) => classEntry.savingThrows.includes(ability)),
    proficientSkills: proficientNames,
    expertiseSkills: SKILLS.map((skill) => skill.name).filter((name) => expertiseNames.includes(name)),
    training: {
      armor: armorTraining,
      weapons: weaponTrainingNames,
      tools: unique([background.toolProficiency, ...classEntry.tools.fixed, ...chosenTools]),
    },
    spellcasting,
    level: character.level,
    hitDie: classEntry.hitDie,
    features: allFeaturesUpTo(classEntry, subclass, character.level),
    ...(subclass === undefined ? {} : { subclass: { name: subclass.name, alwaysPrepared: alwaysPreparedUpTo(subclass, character.level) } }),
    classColumns: levelRow(classEntry, character.level)?.columns ?? {},
    warnings,
  }
  return { ok: true, derived }
}
