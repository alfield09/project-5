// A small, valid content pack that players can download and edit as a starting point (spec.md, item 12).
// The content is invented for this example and released as CC0, so anyone can reuse it. A test loads it on every run,
// so the example cannot drift out of step with the pack rules.
import { PACK_APP, PACK_KIND, PACK_VERSION } from './pack'

export const EXAMPLE_PACK = {
  app: PACK_APP,
  kind: PACK_KIND,
  version: PACK_VERSION,
  pack: {
    id: 'example-pack',
    name: 'Example Pack',
    author: 'Your name',
    license: 'CC0-1.0',
    url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    attribution: 'Example content written for Sheetforge and released under CC0 1.0 (public domain). Replace this text with your own credit and license.',
  },
  species: [
    {
      id: 'glimmerfolk',
      name: 'Glimmerfolk',
      creatureType: 'Humanoid',
      sizes: ['Medium'],
      speed: 30,
      darkvision: 60,
      traits: [
        { name: 'Soft Glow', text: 'As a Bonus Action, you can make your skin shed Dim Light in a 10-foot radius, and end it the same way.' },
        { name: 'Lantern Sense', text: 'You have Advantage on Wisdom (Perception) checks that rely on sight while you are in Dim Light.' },
      ],
    },
  ],
  backgrounds: [
    {
      id: 'lamplighter',
      name: 'Lamplighter',
      abilityScores: ['dex', 'int', 'cha'],
      feat: 'Alert',
      skillProficiencies: ['Investigation', 'Persuasion'],
      toolProficiency: "Tinker's Tools",
      equipment: 'A lantern, a flask of oil, a ladder, and 15 GP',
    },
  ],
  spells: [
    {
      id: 'lantern-burst',
      name: 'Lantern Burst',
      level: 1,
      school: 'Evocation',
      classes: ['sorcerer', 'wizard'],
      castingTime: 'Action',
      range: '60 feet',
      components: 'V, S',
      duration: 'Instantaneous',
      description:
        'A burst of warm light erupts at a point you can see within range. Each creature in a 10-foot-radius Sphere centered on that point makes a Dexterity saving throw, taking 2d6 Radiant damage on a failed save or half as much damage on a successful one.\nUsing a Higher-Level Spell Slot. The damage increases by 1d6 for each spell slot level above 1.',
    },
  ],
}

/** The example as the text of a file, ready to download. */
export const EXAMPLE_PACK_TEXT = JSON.stringify(EXAMPLE_PACK, null, 2)
