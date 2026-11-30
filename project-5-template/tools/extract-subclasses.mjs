// Adds the SRD 5.2.1 subclass of each class to src/catalog/data/2024/classes.json, from the SRD PDF text.
// This is how the data was produced, kept so the result can be checked and repeated. It is not part of the app.
//
// Usage (needs the `pdftotext` tool):
//   pdftotext SRD_CC_v5.2.1.pdf srd.txt     # one paragraph per line
//   node tools/extract-subclasses.mjs srd.txt src/catalog/data/2024/classes.json src/catalog/data/2024/spells.json
//
// For each class it writes `subclasses`: one subclass { id, name, description, features, ... } where the features are the
// "Level N: Name" sections that follow the "<Class> Subclass: <Name>" heading. Three kinds of effect on the sheet's numbers are
// written by hand below (the SRD prints them as text and as small tables): extra hit points, an unarmored armor class,
// skills of the player's choice, and spells that are always prepared. The spell names are checked against the spell catalog.
import fs from 'node:fs'

const [, , textPath, classesPath, spellsPath] = process.argv
if (!textPath || !classesPath || !spellsPath) throw new Error('usage: node tools/extract-subclasses.mjs <text> <classes json> <spells json>')

const text = fs.readFileSync(textPath, 'utf8').split('\n').map((line) => line.replace(/\f/g, '').trim())
const classes = JSON.parse(fs.readFileSync(classesPath, 'utf8'))
const spells = JSON.parse(fs.readFileSync(spellsPath, 'utf8'))

const slug = (name) => name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const CLASS_NAMES = classes.map((entry) => entry.name)

// ---- Effects on the numbers, entered by hand from the SRD text (checked against the text quoted in each comment) ----
const EFFECTS = {
  // "Your Hit Point maximum increases by 3, and it increases by 1 whenever you gain another Sorcerer level."
  // "While you aren't wearing armor, your base Armor Class equals 10 plus your Dexterity and Charisma modifiers."
  'draconic-sorcery': {
    hitPointBonus: { base: 3, perLevelAfter: 1 },
    unarmoredDefense: { ability: 'cha', shieldAllowed: true },
    alwaysPrepared: [
      { level: 3, spells: ['Alter Self', 'Chromatic Orb', 'Command', "Dragon's Breath"] },
      { level: 5, spells: ['Fear', 'Fly'] },
      { level: 7, spells: ['Arcane Eye', 'Charm Monster'] },
      { level: 9, spells: ['Legend Lore', 'Summon Dragon'] },
    ],
  },
  // "You gain proficiency with three skills of your choice."
  'college-of-lore': { bonusSkills: { count: 3 } },
  'life-domain': {
    alwaysPrepared: [
      { level: 3, spells: ['Aid', 'Bless', 'Cure Wounds', 'Lesser Restoration'] },
      { level: 5, spells: ['Mass Healing Word', 'Revivify'] },
      { level: 7, spells: ['Aura of Life', 'Death Ward'] },
      { level: 9, spells: ['Greater Restoration', 'Mass Cure Wounds'] },
    ],
  },
  'oath-of-devotion': {
    alwaysPrepared: [
      { level: 3, spells: ['Protection from Evil and Good', 'Shield of Faith'] },
      { level: 5, spells: ['Aid', 'Zone of Truth'] },
      { level: 9, spells: ['Beacon of Hope', 'Dispel Magic'] },
      { level: 13, spells: ['Freedom of Movement', 'Guardian of Faith'] },
      { level: 17, spells: ['Commune', 'Flame Strike'] },
    ],
  },
  'fiend-patron': {
    alwaysPrepared: [
      { level: 3, spells: ['Burning Hands', 'Command', 'Scorching Ray', 'Suggestion'] },
      { level: 5, spells: ['Fireball', 'Stinking Cloud'] },
      { level: 7, spells: ['Fire Shield', 'Wall of Fire'] },
      { level: 9, spells: ['Geas', 'Insect Plague'] },
    ],
  },
}

// Tables the PDF prints jumbled. They are written here as plain lines, copied from the clean raw text of the PDF
// (pdftotext -raw), and appended to the first paragraph of the feature.
const TABLE_TEXT = {
  'Circle of the Land Spells': [
    'Arid Land. Druid level 3: Blur, Burning Hands, Fire Bolt. Level 5: Fireball. Level 7: Blight. Level 9: Wall of Stone.',
    'Polar Land. Druid level 3: Fog Cloud, Hold Person, Ray of Frost. Level 5: Sleet Storm. Level 7: Ice Storm. Level 9: Cone of Cold.',
    'Temperate Land. Druid level 3: Misty Step, Shocking Grasp, Sleep. Level 5: Lightning Bolt. Level 7: Freedom of Movement. Level 9: Tree Stride.',
    'Tropical Land. Druid level 3: Acid Splash, Ray of Sickness, Web. Level 5: Stinking Cloud. Level 7: Polymorph. Level 9: Insect Plague.',
  ],
  "Nature's Ward": ["Nature's Ward table. Arid: Fire. Polar: Cold. Temperate: Lightning. Tropical: Poison."],
}

const problems = []
const isNoise = (line) => line === '' || /^\d{1,3}$/.test(line) || /^(\d{1,3}\s+)?System Reference Document 5\.2\.1(\s+\d{1,3})?$/.test(line)
const repair = (value) => value.replace(/(\d) � (\d)/g, '$1 × $2').replace(/�/g, '•')
const isFragment = (line) => line.length < 30 && !/[.!?:)]$/.test(line) && !line.startsWith('•')
const droppedTables = []

/** Join a line that clearly continues the paragraph before it (it ran across a page break). */
function joinBroken(lines) {
  const joined = []
  for (const line of lines) {
    const previous = joined[joined.length - 1]
    const unfinished = previous !== undefined && !/[.!?:;)"”•]$/.test(previous)
    if (unfinished && /^[a-z(]/.test(line)) joined[joined.length - 1] = /[a-z]-$/.test(previous) ? previous.slice(0, -1) + line : `${previous} ${line}`
    else joined.push(line)
  }
  return joined
}

/** Remove runs of short fragment lines (a table the PDF printed one cell per line) and report them. */
function dropTables(lines, label) {
  for (let at = 0; at < lines.length; ) {
    let run = at
    while (run < lines.length && isFragment(lines[run])) run++
    if (run - at >= 4) {
      droppedTables.push(`${label}: dropped ${run - at} fragment lines starting "${lines[at]}"`)
      lines.splice(at, run - at)
    } else at = Math.max(run, at + 1)
  }
  return lines
}

const spellIdByName = new Map(spells.map((spell) => [spell.name, spell.id]))

for (const entry of classes) {
  const heading = text.findIndex((line) => line.startsWith(`${entry.name} Subclass: `) && !line.includes('....'))
  if (heading < 0) {
    problems.push(`${entry.id}: subclass heading not found`)
    continue
  }
  const name = text[heading].slice(`${entry.name} Subclass: `.length).trim()
  const id = slug(name)

  // The subclass runs until the next class begins (its name on a line by itself) or the next chapter of the book.
  let end = heading + 1
  while (end < text.length && !CLASS_NAMES.includes(text[end]) && text[end] !== 'Character Origins' && !/^Core .+ Traits$/.test(text[end]) && !/ Spell List$/.test(text[end])) end++
  const section = text.slice(heading + 1, end).filter((line) => !isNoise(line))

  const first = section.findIndex((line) => /^Level \d+: /.test(line))
  if (first < 0) {
    problems.push(`${entry.id}: no features found`)
    continue
  }
  const description = joinBroken(section.slice(0, first)).map(repair).join('\n')

  const features = []
  for (const line of section.slice(first)) {
    const match = /^Level (\d+): (.+)$/.exec(line)
    if (match) features.push({ level: Number(match[1]), name: match[2], lines: [] })
    else features[features.length - 1].lines.push(line)
  }

  const subclass = {
    id,
    name,
    description,
    features: [],
  }

  const effects = EFFECTS[id]
  subclass.features = features.map((feature) => {
    const lines = joinBroken(dropTables(feature.lines, `${name} L${feature.level} ${feature.name}`))
    // A feature that is mostly a table keeps its first paragraph, then the table as plain lines.
    const rows =
      effects?.alwaysPrepared !== undefined && feature.name.endsWith(' Spells')
        ? effects.alwaysPrepared.map((row) => `${entry.name} level ${row.level}: ${row.spells.join(', ')}.`)
        : TABLE_TEXT[feature.name]
    const body = rows === undefined ? lines : [lines[0], ...rows]
    return { level: feature.level, name: feature.name, text: repair(body.join('\n')) }
  })
  if (effects !== undefined) {
    if (effects.hitPointBonus) subclass.hitPointBonus = effects.hitPointBonus
    if (effects.unarmoredDefense) subclass.unarmoredDefense = effects.unarmoredDefense
    if (effects.bonusSkills) subclass.bonusSkills = effects.bonusSkills
    if (effects.alwaysPrepared) {
      subclass.alwaysPrepared = effects.alwaysPrepared.map((row) => ({
        level: row.level,
        spells: row.spells.map((spellName) => {
          const spellId = spellIdByName.get(spellName)
          if (spellId === undefined) problems.push(`${id}: no spell named "${spellName}" in the catalog`)
          return spellId
        }),
      }))
    }
  }
  entry.subclasses = [subclass]
  console.log(`${entry.id}: ${name} (${id}), ${subclass.features.length} features: ${subclass.features.map((f) => `${f.level}:${f.name}`).join('; ')}`)
}

if (problems.length > 0) {
  console.error('problems:')
  for (const problem of problems) console.error('  ' + problem)
  process.exit(1)
}

console.log('table fragments dropped from a feature (check these):')
for (const dropped of droppedTables) console.log('  ' + dropped)
fs.writeFileSync(classesPath, JSON.stringify(classes, null, 2) + '\n')
