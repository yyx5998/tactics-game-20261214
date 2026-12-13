// Moonwell Banner — static game data: terrain, unit classes and the three campaign maps.
export const COLS = 11;
export const ROWS = 8;

export const TERRAIN = {
  '.': { name: 'Moonlit Grass', cost: 1, def: 0, avoid: 0, glyph: '' },
  F: { name: 'Lantern Pines', cost: 2, def: 2, avoid: 18, glyph: '♣' },
  H: { name: 'Watch Hill', cost: 2, def: 1, avoid: 10, glyph: '▲', high: true },
  W: { name: 'Moonwell Water', cost: 99, def: 0, avoid: 0, glyph: '≈', blocked: true },
  S: { name: 'Well Shrine', cost: 1, def: 2, avoid: 8, glyph: '✦', heal: 5 },
  R: { name: 'Old Road', cost: 1, def: 0, avoid: 0, glyph: '·' },
  X: { name: 'Broken Wall', cost: 99, def: 0, avoid: 0, glyph: '▦', blocked: true },
};

// Every class has a distinct silhouette, weapon reach and one signature ability.
export const CLASSES = {
  knight: { label: 'Lantern Knight', icon: '♞', hp: 34, atk: 11, def: 6, move: 4, minR: 1, maxR: 1, spd: 7, hit: 92,
    ability: 'Shield Bash', abilityText: 'Heavy blow; may stun for one turn.', color: '#f2c14e', dark: '#8a5a12' },
  archer: { label: 'Thistledown Archer', icon: '➶', hp: 24, atk: 10, def: 3, move: 5, minR: 2, maxR: 3, spd: 11, hit: 90,
    ability: 'Piercing Volley', abilityText: 'Range 2–4 shot that ignores terrain defence.', color: '#7fd08a', dark: '#245c33' },
  mage: { label: 'Wellwater Mage', icon: '✧', hp: 22, atk: 13, def: 2, move: 4, minR: 1, maxR: 2, spd: 8, hit: 86,
    ability: 'Moon Nova', abilityText: 'Splash magic: full damage + 5 to neighbours.', color: '#8fb7ff', dark: '#2c4a8f' },
  cleric: { label: 'Dawn Cleric', icon: '✚', hp: 26, atk: 7, def: 4, move: 4, minR: 1, maxR: 2, spd: 9, hit: 88,
    ability: 'Mending Light', abilityText: 'Heal an ally in range 3 for 14 HP.', color: '#fff0b8', dark: '#9a7a24' },
  rogue: { label: 'Foxglove Rogue', icon: '♟', hp: 25, atk: 10, def: 3, move: 6, minR: 1, maxR: 1, spd: 13, hit: 95,
    ability: 'Venom Step', abilityText: 'Strike, poison the foe, then slip 2 tiles away.', color: '#e58ac2', dark: '#71305b' },
  brute: { label: 'Cinder Brute', icon: '♜', hp: 36, atk: 12, def: 5, move: 4, minR: 1, maxR: 1, spd: 6, hit: 84,
    ability: 'Ember Slam', abilityText: 'A crushing overhead blow.', color: '#e06c4f', dark: '#6e2417' },
  slinger: { label: 'Ash Slinger', icon: '◎', hp: 23, atk: 9, def: 2, move: 5, minR: 2, maxR: 3, spd: 10, hit: 87,
    ability: 'Cinder Shot', abilityText: 'Hurls burning shot from afar.', color: '#f09a5a', dark: '#7a3c18' },
  cultist: { label: 'Umbral Acolyte', icon: '☾', hp: 24, atk: 12, def: 2, move: 4, minR: 1, maxR: 2, spd: 9, hit: 85,
    ability: 'Dusk Bolt', abilityText: 'Shadow magic that drains resolve.', color: '#b49ae0', dark: '#46306e' },
  hound: { label: 'Briar Hound', icon: '♝', hp: 22, atk: 10, def: 2, move: 7, minR: 1, maxR: 1, spd: 14, hit: 93,
    ability: 'Thorn Rush', abilityText: 'Fast, and bites before you blink.', color: '#c98d5f', dark: '#5f3a1e' },
  warden: { label: 'The Drowned Warden', icon: '♛', hp: 58, atk: 15, def: 7, move: 4, minR: 1, maxR: 2, spd: 8, hit: 90,
    ability: 'Tide Verdict', abilityText: 'Boss of the Moonwell. Guard the shrine!', color: '#ff5d73', dark: '#6e1224' },
};

const P = (cls, name, x, y) => ({ cls, name, x, y, side: 'player' });
const E = (cls, name, x, y) => ({ cls, name, x, y, side: 'enemy' });

export const MISSIONS = [
  {
    title: 'I · The Lantern Road',
    objective: 'Defeat every raider on the road.',
    intro: 'Raiders have snuffed the road lanterns. Relight them — with steel.',
    map: [
      '..F....F...',
      '.F..RR...H.',
      '...FRR.F...',
      '..H.RR..F..',
      '.F..RR...F.',
      '...FRR.H...',
      '.H..RR..F..',
      '..F....S...',
    ],
    units: [
      P('knight', 'Bram', 1, 3), P('archer', 'Wren', 0, 2), P('mage', 'Sella', 1, 5),
      P('cleric', 'Odile', 0, 4), P('rogue', 'Fenn', 2, 4),
      E('brute', 'Ghor', 8, 3), E('slinger', 'Pell', 9, 1), E('hound', 'Snarl', 8, 5),
      E('cultist', 'Vex', 9, 4), E('brute', 'Marn', 9, 6), E('slinger', 'Ivo', 10, 2),
    ],
  },
  {
    title: 'II · Pines of the Hollow Bell',
    objective: 'Break the ambush among the pines.',
    intro: 'The bell tolls with no hand on the rope. Something hunts between the trees.',
    map: [
      '.FF...H.FF.',
      'F..W...W..F',
      '..F.WW.F.H.',
      '.H..SS...F.',
      '..F.SS.W...',
      '.F...W..HF.',
      'H..F...F..H',
      '.FF..H...F.',
    ],
    units: [
      P('knight', 'Bram', 1, 4), P('archer', 'Wren', 0, 3), P('mage', 'Sella', 1, 6),
      P('cleric', 'Odile', 0, 5), P('rogue', 'Fenn', 2, 3),
      E('hound', 'Briar', 8, 2), E('hound', 'Thorn', 8, 5), E('cultist', 'Vex', 9, 3),
      E('slinger', 'Pell', 10, 1), E('brute', 'Ghor', 9, 5), E('cultist', 'Noct', 10, 6),
      E('brute', 'Marn', 8, 7),
    ],
  },
  {
    title: 'III · The Drowned Warden',
    objective: 'Defeat the Warden and free the Moonwell.',
    intro: 'At the well’s heart the Warden rises, crowned in black water. End the drowning.',
    map: [
      '..F.H...F..',
      '.H..WWW..H.',
      'F..WWSWW..F',
      '...WSSSW...',
      '.F.WSSSW.F.',
      '...WWWWW...',
      '.H...R...H.',
      '..F..R..F..',
    ],
    units: [
      P('knight', 'Bram', 4, 7), P('archer', 'Wren', 2, 6), P('mage', 'Sella', 6, 7),
      P('cleric', 'Odile', 5, 7), P('rogue', 'Fenn', 8, 6),
      E('warden', 'Warden', 5, 3), E('cultist', 'Vex', 2, 2), E('cultist', 'Noct', 8, 2),
      E('brute', 'Ghor', 1, 4), E('brute', 'Marn', 9, 4), E('slinger', 'Pell', 0, 1),
      E('slinger', 'Ivo', 10, 1), E('hound', 'Snarl', 5, 0),
    ],
  },
];

export const HELP_LINES = [
  'Units act in speed order — watch the turn ribbon at the top.',
  'Blue tiles: where the active unit can move (forest & hills cost 2).',
  'Red rings: foes in weapon range. Hover one for a damage forecast.',
  'Forest gives +2 defence and +18 avoid. Hills extend ranged reach by 1.',
  'Stand on a shrine ✦ to mend 5 HP at the start of your turn.',
  'Each hero’s ability (key 2) needs 2 turns to recharge.',
  'Defeat every enemy to clear the map. If all heroes fall, the banner falls.',
];
