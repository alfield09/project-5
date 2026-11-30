import { describe, expect, test } from 'vitest'
import { catalog } from './load'

// The expected names and levels below are the headings of "<Class> Subclass: ..." and its "Level N: Feature" sections in
// SRD 5.2.1. The spell tables are the tables printed in the Life Domain, Oath of Devotion, Fiend Patron and Draconic Sorcery
// descriptions. None of it is read from the catalog being tested.

const SRD: Record<string, { id: string; name: string; features: [number, string][] }> = {
  barbarian: { id: 'path-of-the-berserker', name: 'Path of the Berserker', features: [[3, 'Frenzy'], [6, 'Mindless Rage'], [10, 'Retaliation'], [14, 'Intimidating Presence']] },
  bard: { id: 'college-of-lore', name: 'College of Lore', features: [[3, 'Bonus Proficiencies'], [3, 'Cutting Words'], [6, 'Magical Discoveries'], [14, 'Peerless Skill']] },
  cleric: { id: 'life-domain', name: 'Life Domain', features: [[3, 'Disciple of Life'], [3, 'Life Domain Spells'], [3, 'Preserve Life'], [6, 'Blessed Healer'], [17, 'Supreme Healing']] },
  druid: { id: 'circle-of-the-land', name: 'Circle of the Land', features: [[3, 'Circle of the Land Spells'], [3, "Land's Aid"], [6, 'Natural Recovery'], [10, "Nature's Ward"], [14, "Nature's Sanctuary"]] },
  fighter: { id: 'champion', name: 'Champion', features: [[3, 'Improved Critical'], [3, 'Remarkable Athlete'], [7, 'Additional Fighting Style'], [10, 'Heroic Warrior'], [15, 'Superior Critical'], [18, 'Survivor']] },
  monk: { id: 'warrior-of-the-open-hand', name: 'Warrior of the Open Hand', features: [[3, 'Open Hand Technique'], [6, 'Wholeness of Body'], [11, 'Fleet Step'], [17, 'Quivering Palm']] },
  paladin: { id: 'oath-of-devotion', name: 'Oath of Devotion', features: [[3, 'Oath of Devotion Spells'], [3, 'Sacred Weapon'], [7, 'Aura of Devotion'], [15, 'Smite of Protection'], [20, 'Holy Nimbus']] },
  ranger: { id: 'hunter', name: 'Hunter', features: [[3, "Hunter's Lore"], [3, "Hunter's Prey"], [7, 'Defensive Tactics'], [11, "Superior Hunter's Prey"], [15, "Superior Hunter's Defense"]] },
  rogue: { id: 'thief', name: 'Thief', features: [[3, 'Fast Hands'], [3, 'Second-Story Work'], [9, 'Supreme Sneak'], [13, 'Use Magic Device'], [17, "Thief's Reflexes"]] },
  sorcerer: { id: 'draconic-sorcery', name: 'Draconic Sorcery', features: [[3, 'Draconic Resilience'], [3, 'Draconic Spells'], [6, 'Elemental Affinity'], [14, 'Dragon Wings'], [18, 'Dragon Companion']] },
  warlock: { id: 'fiend-patron', name: 'Fiend Patron', features: [[3, "Dark One's Blessing"], [3, 'Fiend Spells'], [6, "Dark One's Own Luck"], [10, 'Fiendish Resilience'], [14, 'Hurl Through Hell']] },
  wizard: { id: 'evoker', name: 'Evoker', features: [[3, 'Evocation Savant'], [3, 'Potent Cantrip'], [6, 'Sculpt Spells'], [10, 'Empowered Evocation'], [14, 'Overchannel']] },
}

const ALWAYS_PREPARED: Record<string, [number, string[]][]> = {
  'life-domain': [[3, ['Aid', 'Bless', 'Cure Wounds', 'Lesser Restoration']], [5, ['Mass Healing Word', 'Revivify']], [7, ['Aura of Life', 'Death Ward']], [9, ['Greater Restoration', 'Mass Cure Wounds']]],
  'oath-of-devotion': [[3, ['Protection from Evil and Good', 'Shield of Faith']], [5, ['Aid', 'Zone of Truth']], [9, ['Beacon of Hope', 'Dispel Magic']], [13, ['Freedom of Movement', 'Guardian of Faith']], [17, ['Commune', 'Flame Strike']]],
  'fiend-patron': [[3, ['Burning Hands', 'Command', 'Scorching Ray', 'Suggestion']], [5, ['Fireball', 'Stinking Cloud']], [7, ['Fire Shield', 'Wall of Fire']], [9, ['Geas', 'Insect Plague']]],
  'draconic-sorcery': [[3, ['Alter Self', 'Chromatic Orb', 'Command', "Dragon's Breath"]], [5, ['Fear', 'Fly']], [7, ['Arcane Eye', 'Charm Monster']], [9, ['Legend Lore', 'Summon Dragon']]],
}

const classOf = (id: string) => catalog.classes.find((entry) => entry.id === id)!
const spellName = (id: string) => catalog.spells.find((spell) => spell.id === id)?.name ?? `(missing ${id})`

describe('the SRD subclasses in the catalog', () => {
  test('every class has exactly one subclass, from level 3', () => {
    expect(catalog.classes).toHaveLength(12)
    for (const entry of catalog.classes) {
      expect(entry.subclasses, entry.id).toHaveLength(1)
      expect(entry.subclassLevel, entry.id).toBe(3)
    }
  })

  test.each(Object.entries(SRD))('%s: the subclass name and its features match the SRD headings', (classId, expected) => {
    const [subclass] = classOf(classId).subclasses!
    expect(subclass.id).toBe(expected.id)
    expect(subclass.name).toBe(expected.name)
    expect(subclass.features.map((feature) => [feature.level, feature.name])).toEqual(expected.features)
  })

  test('every feature has real text, and no leftover table fragments', () => {
    for (const entry of catalog.classes) {
      for (const feature of entry.subclasses![0].features) {
        expect(feature.text.length, `${entry.id} ${feature.name}`).toBeGreaterThan(40)
        const fragments = feature.text.split('\n').filter((line) => line.length < 30 && !/[.!?:)]$/.test(line) && !line.startsWith('•'))
        expect(fragments, `${entry.id} ${feature.name}`).toEqual([])
        expect(feature.text).not.toMatch(/�/)
      }
    }
  })

  test('each subclass has a description with its tagline first', () => {
    expect(classOf('fighter').subclasses![0].description.split('\n')[0]).toBe('Pursue Physical Excellence in Combat')
    expect(classOf('sorcerer').subclasses![0].description.split('\n')[0]).toBe('Breathe the Magic of Dragons')
    for (const entry of catalog.classes) expect(entry.subclasses![0].description.length, entry.id).toBeGreaterThan(50)
  })
})

describe('the effects on the sheet match the SRD text they come from', () => {
  const draconic = () => classOf('sorcerer').subclasses![0]

  test('Draconic Resilience: +3 hit points when gained and +1 per level after; unarmored AC 10 + Dexterity + Charisma', () => {
    expect(draconic().hitPointBonus).toEqual({ base: 3, perLevelAfter: 1 })
    expect(draconic().unarmoredDefense).toEqual({ ability: 'cha', shieldAllowed: true })
    const text = draconic().features.find((feature) => feature.name === 'Draconic Resilience')!.text
    expect(text).toMatch(/Hit Point maximum increases by 3, and it increases by 1 whenever you gain another Sorcerer level/)
    expect(text).toMatch(/base Armor Class equals 10 plus your Dexterity and Charisma modifiers/)
  })

  test('College of Lore: three skills of the player\'s choice', () => {
    const lore = classOf('bard').subclasses![0]
    expect(lore.bonusSkills).toEqual({ count: 3 })
    expect(lore.features.find((feature) => feature.name === 'Bonus Proficiencies')!.text).toMatch(/proficiency with three skills of your choice/)
  })

  test('no other subclass carries a calculated effect except the four with spell tables', () => {
    for (const entry of catalog.classes) {
      const subclass = entry.subclasses![0]
      if (subclass.id !== 'draconic-sorcery') {
        expect(subclass.hitPointBonus, subclass.id).toBeUndefined()
        expect(subclass.unarmoredDefense, subclass.id).toBeUndefined()
      }
      if (subclass.id !== 'college-of-lore') expect(subclass.bonusSkills, subclass.id).toBeUndefined()
      expect(subclass.alwaysPrepared !== undefined, subclass.id).toBe(subclass.id in ALWAYS_PREPARED)
    }
  })
})

describe('always-prepared spells', () => {
  test.each(Object.entries(ALWAYS_PREPARED))('%s: the table matches the SRD, spell by spell', (subclassId, expected) => {
    const subclass = catalog.classes.flatMap((entry) => entry.subclasses ?? []).find((candidate) => candidate.id === subclassId)!
    expect(subclass.alwaysPrepared!.map((row) => [row.level, row.spells.map(spellName)])).toEqual(expected)
  })

  test('the spell lists in the feature text agree with the data', () => {
    const cleric = classOf('cleric').subclasses![0]
    const text = cleric.features.find((feature) => feature.name === 'Life Domain Spells')!.text
    expect(text).toMatch(/Cleric level 3: Aid, Bless, Cure Wounds, Lesser Restoration\./)
    expect(text).toMatch(/Cleric level 9: Greater Restoration, Mass Cure Wounds\./)
  })

  test("a spell is never of a higher level than the class could cast at that class level (checked against the class's own table)", () => {
    for (const [classId, subclassId] of [['cleric', 'life-domain'], ['paladin', 'oath-of-devotion'], ['warlock', 'fiend-patron'], ['sorcerer', 'draconic-sorcery']]) {
      const entry = classOf(classId)
      const subclass = entry.subclasses!.find((candidate) => candidate.id === subclassId)!
      for (const row of subclass.alwaysPrepared!) {
        const casting = entry.levels[row.level - 1].spellcasting!
        const highest = casting.pact?.slotLevel ?? casting.slots!.length
        for (const id of row.spells) {
          const spell = catalog.spells.find((candidate) => candidate.id === id)!
          expect(spell.level, `${subclassId} level ${row.level} ${spell.name}`).toBeLessThanOrEqual(highest)
          expect(spell.level, `${subclassId} level ${row.level} ${spell.name}`).toBeGreaterThanOrEqual(1)
        }
      }
    }
  })

  test('the land tables of the Circle of the Land are in the text, written out by land type', () => {
    const text = classOf('druid').subclasses![0].features.find((feature) => feature.name === 'Circle of the Land Spells')!.text
    expect(text).toMatch(/Arid Land\. Druid level 3: Blur, Burning Hands, Fire Bolt\. Level 5: Fireball\. Level 7: Blight\. Level 9: Wall of Stone\./)
    expect(text).toMatch(/Tropical Land\. Druid level 3: Acid Splash, Ray of Sickness, Web\./)
    expect(classOf('druid').subclasses![0].alwaysPrepared).toBeUndefined() // the land is chosen after each rest, so it is text only
  })
})
