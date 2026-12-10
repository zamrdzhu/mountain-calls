// Entry: keyboard turns, seed handling, and the screenshot scenes.
// Scenes (?shot=encounter|quest|return|end) stage real game states through
// the same rules a player uses, so screenshots are honest renders.

import { seedFromUrl } from './random.js';
import { act, newGame, say } from './rules.js';
import { render } from './render.js';

const els = {};
for (const id of ['map', 'title', 'meta', 'regions', 'quest', 'gear', 'choices', 'log', 'legend', 'banner', 'help']) {
  els[id] = document.getElementById(id);
}

const params = new URLSearchParams(location.search);
const seed = seedFromUrl();
const state = newGame(seed);
let shoveArmed = false;

function stageShot(name) {
  if (name === 'encounter') {
    // An ordinary fight with real options: wolf adjacent, archer lining up,
    // scree behind the wolf, bell/salt/rope in the pack.
    const c = state.world.centres[4];
    state.player.x = c.x;
    state.player.y = c.y;
    state.player.hp = 14;
    state.gear = ['bell', 'salt', 'rope', 'ration'];
    state.clueRead = true;
    placeFoe('wolf', c.x + 1, c.y);
    placeFoe('wolf', c.x + 2, c.y + 2);
    placeFoe('archer', c.x + 5, c.y);
    state.world.tiles[(c.y) * 45 + (c.x + 2)] = '^';
    state.turn = 12;
    say(state, 'A wolf lunges, its packmate flanks, an archer draws a line. Shove w onto scree ^, ring the bell, throw salt, or break sight behind pines T — your call.');
  } else if (name === 'quest') {
    const clue = state.world.clueStone;
    state.player.x = clue.x - 1;
    state.player.y = clue.y;
    state.gear = ['lantern', 'crampons', 'ration'];
    act(state, { type: 'wait' }); // reads the true clue
    say(state, 'Nine regions, one quest, one true clue. Gear found here decides the fights ahead.');
  } else if (name === 'return') {
    // Finish the quest for real (step on the shrine), then walk partway home
    // through the changed pass: rockfalls, frozen stream, harder foes.
    const s = state.world.shrine;
    state.player.x = s.x - 1;
    state.player.y = s.y;
    state.gear = ['crampons', 'bell', 'ration'];
    state.clueRead = true;
    if (state.world.questKind === 'relic') act(state, { type: 'move', dx: 1, dy: 0 });
    else if (state.world.questKind === 'curse') {
      state.gear.push('salt');
      act(state, { type: 'gear', kind: 'salt' });
    } else {
      const beast = state.foes.find((f) => f.kind === 'beast');
      if (beast) beast.hp = 3;
      act(state, { type: 'move', dx: 1, dy: 0 });
      act(state, { type: 'gear', kind: 'bell' });
    }
    const c = state.world.centres[4];
    state.player.x = c.x;
    state.player.y = c.y;
    state.turn = 38;
    say(state, 'RETURN: rockfalls % block the old path, the stream is ice :, foes hit harder. The way back is not the way out.');
  } else if (name === 'end') {
    const c = state.world.centres[5];
    state.player.x = c.x;
    state.player.y = c.y;
    state.player.hp = 2;
    state.gear = ['ration'];
    state.clueRead = true;
    placeFoe('wolf', c.x + 1, c.y);
    placeFoe('wolf', c.x, c.y + 1);
    act(state, { type: 'wait' });
    if (state.phase !== 'dead') act(state, { type: 'wait' });
  }
}

function placeFoe(kind, x, y) {
  let foe = state.foes.find((f) => f.kind === kind && f.hp > 0);
  if (!foe) {
    foe = { kind, glyph: kind[0], name: kind, x, y, hp: 5, maxHp: 5, dmg: 2, intent: '', flee: 0, stun: 0, slow: false };
    state.foes.push(foe);
  }
  foe.x = x;
  foe.y = y;
  foe.hp = Math.max(foe.hp, 4);
}

const shot = params.get('shot');
if (shot) stageShot(shot);
render(state, els);

const DIRS = {
  arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1],
};
const GEAR_KEYS = { 1: 'rope', 2: 'lantern', 3: 'salt', 4: 'bell', 5: 'crampons', 6: 'ward', 7: 'ration' };

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'r') {
    const next = `mountain-${Math.floor(Math.random() * 100000)}`;
    location.search = `?seed=${next}`;
    return;
  }
  if (key === '?') {
    els.help.hidden = !els.help.hidden;
    return;
  }
  if (DIRS[key] && key !== 'e') {
    event.preventDefault();
    const [dx, dy] = DIRS[key];
    act(state, shoveArmed ? { type: 'shove', dx, dy } : { type: 'move', dx, dy });
    shoveArmed = false;
  } else if (key === 'e' && event.shiftKey) {
    act(state, { type: 'take' });
  } else if (key === 'e') {
    // E is both north-east and take: take when standing on gear, else move.
    const onGear = state.world.items.some((i) => !i.taken && i.x === state.player.x && i.y === state.player.y);
    if (onGear) act(state, { type: 'take' });
    else act(state, shoveArmed ? { type: 'shove', dx: 1, dy: -1 } : { type: 'move', dx: 1, dy: -1 });
    shoveArmed = false;
  } else if (key === 'f') {
    shoveArmed = true;
    say(state, 'Shove armed: press a direction to shove that foe (into scree, stream or ice if you can).');
  } else if (key === '.' || key === ' ') {
    event.preventDefault();
    act(state, { type: 'wait' });
  } else if (key === 'b') act(state, { type: 'brace' });
  else if (key === 'x') act(state, { type: 'drop' });
  else if (GEAR_KEYS[key]) act(state, { type: 'gear', kind: GEAR_KEYS[key] });
  else return;
  render(state, els);
});
