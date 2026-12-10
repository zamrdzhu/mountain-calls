// World generation: nine connected regions of one seeded mountain pass.
// Regions sit in a 3x3 grid (1-3 north row, 7-9 south row); rock walls divide
// them and seeded gates connect neighbours, so every region can be reached.

import { Rng } from './random.js';

export const W = 45;
export const H = 27;
export const RW = 15;
export const RH = 9;

export const REGIONS = [
  { name: 'Pinefall Steps', ground: '"', obstacle: 'T', note: 'pines break sight lines' },
  { name: 'Saltwind Shelf', ground: '=', obstacle: '^', note: 'scree slides downhill' },
  { name: 'Lantern Hollow', ground: '.', obstacle: 'T', note: 'dark: lantern light matters' },
  { name: 'Coldwater Ford', ground: '.', obstacle: '~', note: 'the stream numbs legs' },
  { name: 'The Listening Cairns', ground: '=', obstacle: '^', note: 'bells carry far here' },
  { name: 'Wolfpine Run', ground: '"', obstacle: 'T', note: 'the pack hunts in pairs' },
  { name: 'Ember Scree', ground: '=', obstacle: '^', note: 'loose stone, hard falls' },
  { name: 'Shadeglass Ice', ground: ':', obstacle: '*', note: 'ice: crampons or slide' },
  { name: 'Summit Shrine', ground: '.', obstacle: '*', note: 'the quest waits here' },
];

export const GEAR = {
  rope: { key: '1', name: 'climbing rope', use: 'pull a foe into danger / cross water dry' },
  lantern: { key: '2', name: 'storm lantern', use: 'blind archers, hold shades back' },
  salt: { key: '3', name: 'grave salt', use: 'throw: shades and wolves flee' },
  bell: { key: '4', name: 'shepherd bell', use: 'lure every foe toward the sound' },
  crampons: { key: '5', name: 'crampons', use: 'sure feet on ice; kick shoves harder' },
  ward: { key: '6', name: 'ash ward', use: 'turn aside one curse or arrow' },
  ration: { key: '7', name: 'trail ration', use: 'eat: +6 HP, +4 stamina' },
};

export const QUESTS = {
  relic: {
    title: 'RECOVER THE RELIC',
    goal: 'Take the Sun Relic (*) in Region 9, then carry it back west to the trailhead.',
    clue: 'The true clue: the relic glints in Region 9, the Summit Shrine. A rope or crampons will earn their weight on the way back.',
  },
  curse: {
    title: 'BREAK THE CURSE',
    goal: 'Reach the curse stone (&) in Region 9 and break it (bump it 3 times, or use salt/ward beside it), then return west.',
    clue: 'The true clue: the curse stone stands in Region 9, the Summit Shrine. Salt or an ash ward breaks it safely; bare hands invite shades.',
  },
  beast: {
    title: 'DRIVE OUT THE BEAST',
    goal: 'Drive the Beast (B) from its den in Region 9: wound it, then bell, salt or shove it toward the den mouth. Then return west.',
    clue: 'The true clue: the Beast dens in Region 9, the Summit Shrine. It fears bells and salt more than blades; shoves toward scree end fights early.',
  },
};

export function regionAt(x, y) {
  const col = Math.min(2, Math.floor(x / RW));
  const row = Math.min(2, Math.floor(y / RH));
  return row * 3 + col;
}

export function idx(x, y) {
  return y * W + x;
}

function carvePath(tiles, rng, x0, y0, x1, y1) {
  let x = x0;
  let y = y0;
  let guard = 0;
  while ((x !== x1 || y !== y1) && guard < 300) {
    guard += 1;
    if (tiles[idx(x, y)] === '#' && x > 0 && x < W - 1 && y > 0 && y < H - 1) {
      tiles[idx(x, y)] = '.';
    }
    if (x !== x1 && (y === y1 || rng.chance(0.6))) x += Math.sign(x1 - x);
    else if (y !== y1) y += Math.sign(y1 - y);
  }
}

export function generateWorld(seed) {
  const rng = new Rng(seed);
  const questKind = ['relic', 'curse', 'beast'][Math.abs(hashCode(seed)) % 3];
  const tiles = new Array(W * H).fill('.');

  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const region = REGIONS[regionAt(x, y)];
      let tile = region.ground;
      if (rng.chance(0.13)) tile = region.obstacle;
      if (rng.chance(0.03)) tile = '^';
      tiles[idx(x, y)] = tile;
    }
  }

  // Rock walls between regions, with two seeded gates in each wall segment.
  const gates = [];
  for (let y = 0; y < H; y += 1) {
    for (const x of [RW - 1, 2 * RW - 1]) tiles[idx(x, y)] = '#';
  }
  for (let x = 0; x < W; x += 1) {
    for (const y of [RH - 1, 2 * RH - 1]) tiles[idx(x, y)] = '#';
  }
  for (let row = 0; row < 3; row += 1) {
    for (const x of [RW - 1, 2 * RW - 1]) {
      for (let g = 0; g < 2; g += 1) {
        const y = row * RH + rng.int(1, RH - 3);
        tiles[idx(x, y)] = '+';
        gates.push({ x, y });
      }
    }
  }
  for (let col = 0; col < 3; col += 1) {
    for (const y of [RH - 1, 2 * RH - 1]) {
      for (let g = 0; g < 2; g += 1) {
        const x = col * RW + rng.int(1, RW - 3);
        tiles[idx(x, y)] = '+';
        gates.push({ x, y });
      }
    }
  }
  for (let x = 0; x < W; x += 1) {
    tiles[idx(x, 0)] = '#';
    tiles[idx(x, H - 1)] = '#';
  }
  for (let y = 0; y < H; y += 1) {
    tiles[idx(0, y)] = '#';
    tiles[idx(W - 1, y)] = '#';
  }

  const centres = REGIONS.map((_, i) => ({
    x: (i % 3) * RW + 7,
    y: Math.floor(i / 3) * RH + 4,
  }));
  // Guarantee the pass is connected: carve centre-to-centre through the gates.
  const links = [[0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [0, 3], [3, 6], [1, 4], [4, 7], [2, 5], [5, 8]];
  for (const [a, b] of links) {
    carvePath(tiles, rng, centres[a].x, centres[a].y, centres[b].x, centres[b].y);
  }
  for (const gate of gates) tiles[idx(gate.x, gate.y)] = '+';

  const start = { x: 2, y: 4 };
  const shrine = { x: 2 * RW + 11, y: 2 * RH + 4 };
  const clueStone = { x: RW + 7, y: 4 };
  tiles[idx(start.x, start.y)] = '<';
  tiles[idx(shrine.x, shrine.y)] = questKind === 'curse' ? '&' : questKind === 'relic' ? '*' : 'O';
  tiles[idx(clueStone.x, clueStone.y)] = '?';

  // Gear caches: one useful choice per few regions; carry limit forces trade-offs.
  const gearOrder = rng.shuffle(Object.keys(GEAR));
  const items = [];
  const itemRegions = [0, 1, 3, 4, 5, 6, 7];
  itemRegions.forEach((region, i) => {
    const c = centres[region];
    const x = c.x + rng.int(-4, 4);
    const y = c.y + rng.int(-2, 2);
    items.push({ kind: gearOrder[i % gearOrder.length], x, y, taken: false });
    if ('#T^'.includes(tiles[idx(x, y)])) tiles[idx(x, y)] = '.';
  });

  return { seed, questKind, tiles, gates, centres, start, shrine, clueStone, items, rngState: rng.state };
}

function hashCode(text) {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
  return h;
}

export const TILE_INFO = {
  '#': 'rock wall — blocks sight and arrows',
  T: 'pine — cover: arrows and sight stop here',
  '^': 'scree — shoved foes take fall damage',
  '~': 'cold stream — crossing costs stamina (rope avoids it)',
  ':': 'ice — you slide without crampons',
  '*': 'deep snow / the relic glint',
  '=': 'loose scree path',
  '"': 'pine-needle ground',
  '.': 'worn path',
  '+': 'a gate between regions',
  '<': 'trailhead — bring the quest home here',
  '?': 'clue stone — read it (step beside it)',
  '&': 'the curse stone',
  O: 'the beast den',
};
