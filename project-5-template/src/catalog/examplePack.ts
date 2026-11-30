// A small, valid content pack that players can download and edit as a starting point (spec.md, item 12): one species, one
// background, one spell and one subclass.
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
  // A subclass says which class it is added to. Its features are text; the sheet also calculates the four effects shown here:
  // bonusSkills (skills of the player's choice), alwaysPrepared (spells by class level; an SRD spell by its id, or a spell of
  // this pack by the id written above), and, not used here, hitPointBonus and unarmoredDefense.
  subclasses: [
    {
      id: 'lantern-domain',
      class: 'cleric',
      name: 'Lantern Domain',
      description:
        'Carry Light into Dark Places\nClerics of the Lantern Domain tend the small lights that guide travelers home, and they share that light with the people around them.',
      features: [
        {
          level: 3,
          name: 'Lantern Domain Spells',
          text: 'Your lantern always has certain spells ready. When you reach a Cleric level specified below, you thereafter always have the listed spells prepared.\nCleric level 3: Bless, Lantern Burst.',
        },
        { level: 3, name: 'Keen Watch', text: 'You gain proficiency with one skill of your choice.' },
        { level: 6, name: 'Steady Flame', text: 'When you cast a spell that restores Hit Points, the creature also sheds Dim Light in a 10-foot radius for 1 minute.' },
      ],
      bonusSkills: { count: 1 },
      alwaysPrepared: [{ level: 3, spells: ['bless', 'lantern-burst'] }],
    },
  ],
}

/** The example as the text of a file, ready to download. */
export const EXAMPLE_PACK_TEXT = JSON.stringify(EXAMPLE_PACK, null, 2)
