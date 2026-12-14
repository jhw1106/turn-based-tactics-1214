// EMBER BANNER — static data: terrain, unit classes, weapons, chapters.
// Original names, art direction and numbers; no commercial game content.
(function (root) {
  'use strict';

  // Terrain legend used by the ASCII maps below.
  // move: movement-point cost to enter (99 = impassable)
  // def: flat damage reduction for a defender standing here
  // avo: hit-chance penalty (percent) for attackers shooting into it
  // heal: HP restored at the start of the owner's phase
  var TERRAIN = {
    '.': { name: 'Plain',   move: 1,  def: 0, avo: 0,  heal: 0, glyph: '' },
    'f': { name: 'Forest',  move: 2,  def: 2, avo: 20, heal: 0, glyph: 'forest' },
    'h': { name: 'Hill',    move: 2,  def: 1, avo: 10, heal: 0, glyph: 'hill' },
    '~': { name: 'River',   move: 99, def: 0, avo: 0,  heal: 0, glyph: 'water' },
    '=': { name: 'Bridge',  move: 1,  def: 0, avo: 0,  heal: 0, glyph: 'bridge' },
    '#': { name: 'Ruins',   move: 99, def: 0, avo: 0,  heal: 0, glyph: 'ruin' },
    'F': { name: 'Fort',    move: 2,  def: 3, avo: 15, heal: 4, glyph: 'fort' },
    'v': { name: 'Village', move: 1,  def: 1, avo: 10, heal: 2, glyph: 'village' },
    's': { name: 'Shallows',move: 3,  def: 0, avo: -10,heal: 0, glyph: 'ford' }
  };

  // Weapon triangle: sword > axe > lance > sword. Bow/tome/staff are neutral.
  var TRIANGLE = { sword: 'axe', axe: 'lance', lance: 'sword' };

  // Unit classes. range is [min, max] in Manhattan tiles.
  // skill: a passive that changes how the class plays.
  var CLASSES = {
    knight: {
      name: 'Knight', weapon: 'sword', hp: 32, atk: 12, def: 8, spd: 5,
      move: 5, range: [1, 1], crit: 5, skill: 'Bulwark',
      skillText: 'Takes 2 less damage when it did not move this turn.',
      blurb: 'Armoured anchor of the line. Slow, near-unbreakable.'
    },
    lancer: {
      name: 'Lancer', weapon: 'lance', hp: 27, atk: 13, def: 6, spd: 7,
      move: 6, range: [1, 1], crit: 8, skill: 'Charge',
      skillText: '+3 damage if it moved 3+ tiles before attacking.',
      blurb: 'Long spear, longer stride. Hits hardest at full gallop.'
    },
    archer: {
      name: 'Archer', weapon: 'bow', hp: 23, atk: 12, def: 4, spd: 8,
      move: 5, range: [2, 3], crit: 12, skill: 'High Ground',
      skillText: '+1 range and +2 damage when standing on a hill.',
      blurb: 'Kills from three tiles out. Helpless up close.'
    },
    mage: {
      name: 'Ember Mage', weapon: 'tome', hp: 21, atk: 15, def: 3, spd: 7,
      move: 5, range: [1, 2], crit: 10, skill: 'Splash',
      skillText: 'Hits also scorch enemies adjacent to the target for half.',
      blurb: 'Glass cannon. Ignores half of enemy armour.'
    },
    cleric: {
      name: 'Cleric', weapon: 'staff', hp: 21, atk: 6, def: 4, spd: 8,
      move: 5, range: [1, 2], crit: 0, skill: 'Mend',
      skillText: 'Heals an ally for 12 instead of attacking.',
      blurb: 'Keeps the banner standing. Protect her.'
    },
    rogue: {
      name: 'Rogue', weapon: 'sword', hp: 24, atk: 11, def: 4, spd: 11,
      move: 7, range: [1, 1], crit: 25, skill: 'Backstab',
      skillText: 'Double crit chance when the target has an ally beside it.',
      blurb: 'Fastest feet on the field, sharpest luck.'
    },
    brute: {
      name: 'Brute', weapon: 'axe', hp: 32, atk: 14, def: 5, spd: 4,
      move: 4, range: [1, 1], crit: 5, skill: 'Reckless',
      skillText: 'Hits like a falling tree. Slow to swing back.',
      blurb: 'A wall of meat with an axe.'
    },
    cultist: {
      name: 'Cultist', weapon: 'tome', hp: 19, atk: 13, def: 2, spd: 6,
      move: 5, range: [1, 2], crit: 8, skill: 'Splash',
      skillText: 'Hits also scorch enemies adjacent to the target for half.',
      blurb: 'Chants in a language that burns.'
    },
    warlord: {
      name: 'Warlord', weapon: 'axe', hp: 44, atk: 16, def: 8, spd: 6,
      move: 5, range: [1, 1], crit: 10, skill: 'Dread Aura',
      skillText: 'Enemies beside him deal 2 less damage. Enrages under half HP.',
      blurb: 'The Ashen Standard himself. Bring everyone.'
    }
  };

  var PLAYER_NAMES = {
    knight: 'Ser Brann', lancer: 'Odile', archer: 'Fenwick',
    mage: 'Sable', cleric: 'Mother Ivo', rogue: 'Pip'
  };

  // Three chapters. Maps are 12 wide, 9 tall. Spawns: [class, x, y, levelBonus]
  var CHAPTERS = [
    {
      id: 'ford', title: 'Chapter I — The Ninth Ford',
      objective: 'Rout the raiders holding the bridge',
      kind: 'rout',
      intro: 'Raiders burned the toll-house and took the only bridge north. ' +
             'The Ember Banner crosses here, or not at all.',
      map: [
        '....f..~..f.',
        '.f....h~....',
        '......~..f..',
        '..f...=.....',
        '.....h=..f..',
        '.v....~.....',
        '....f.~..h..',
        '..h...~.....',
        '....f.s..f..'
      ],
      players: [
        ['knight', 1, 4], ['lancer', 1, 3], ['archer', 0, 5],
        ['mage', 0, 3], ['cleric', 0, 4], ['rogue', 2, 5]
      ],
      enemies: [
        ['brute', 8, 4], ['lancer', 9, 3], ['archer', 10, 5],
        ['knight', 8, 2], ['rogue', 9, 6], ['cultist', 11, 4],
        ['lancer', 7, 4]
      ]
    },
    {
      id: 'village', title: 'Chapter II — Ashes of Millow',
      objective: 'Seize the fort (end a unit\'s turn on it) or rout the foe',
      kind: 'seize',
      intro: 'Millow still smoulders. The raiders dug into its old fort ' +
             'and ring the bell for anyone who approaches.',
      map: [
        'f...##....f.',
        '..f.#..f....',
        '....h...##..',
        '.v.....f.#..',
        '....ff...F..',
        '..h..f......',
        '.f.....v..h.',
        '....##......',
        '..f....f..v.'
      ],
      players: [
        ['knight', 1, 4], ['lancer', 1, 5], ['archer', 0, 3],
        ['mage', 0, 5], ['cleric', 0, 4], ['rogue', 2, 3]
      ],
      enemies: [
        ['knight', 8, 4], ['brute', 9, 3], ['archer', 10, 4],
        ['cultist', 9, 5], ['rogue', 7, 6],
        ['archer', 11, 2], ['lancer', 8, 6]
      ],
      reinforcements: { turn: 3, units: [['rogue', 11, 7], ['lancer', 11, 1]],
        note: 'Raider reinforcements ride in from the east!' }
    },
    {
      id: 'standard', title: 'Chapter III — The Ashen Standard',
      objective: 'Defeat Warlord Vesskar',
      kind: 'boss',
      intro: 'Vesskar planted the Ashen Standard in the ruined chapel. ' +
             'Pull it down, and the valley breathes again.',
      map: [
        'f..#....#..f',
        '..h..ff..h..',
        '.#........#.',
        '...f.##.f...',
        '.v...FF...v.',
        '...f.##.f...',
        '.#...hh...#.',
        '..f......f..',
        'f....vv....f'
      ],
      players: [
        ['knight', 1, 4], ['lancer', 2, 3], ['archer', 0, 5],
        ['mage', 0, 3], ['cleric', 1, 5], ['rogue', 2, 5]
      ],
      enemies: [
        ['warlord', 9, 4], ['knight', 8, 3],
        ['cultist', 10, 2], ['cultist', 10, 6], ['archer', 11, 4],
        ['brute', 7, 4], ['rogue', 6, 2], ['rogue', 6, 6]
      ],
      reinforcements: { turn: 4, units: [['cultist', 11, 0], ['rogue', 11, 8]],
        note: 'The Ashen Standard calls more faithful to the chapel!' }
    }
  ];

  var DATA = {
    TERRAIN: TERRAIN, TRIANGLE: TRIANGLE, CLASSES: CLASSES,
    PLAYER_NAMES: PLAYER_NAMES, CHAPTERS: CHAPTERS,
    W: 12, H: 9
  };
  root.EMBER_DATA = DATA;
  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
})(typeof window !== 'undefined' ? window : globalThis);
