// Turn rules: every ordinary encounter is a choice, not a dice roll.
// Enemy intents are telegraphed, terrain hurts whoever is shoved into it,
// and each piece of gear opens a different way out of the same fight.

import { Rng } from './random.js';
import { GEAR, H, QUESTS, REGIONS, W, generateWorld, idx, regionAt } from './world.js';

export const CARRY_LIMIT = 4;

const FOES = {
  wolf: { glyph: 'w', name: 'wolf', hp: 5, dmg: 2, speed: 1, intent: 'lunges at you; its packmate flanks' },
  archer: { glyph: 'a', name: 'pass archer', hp: 4, dmg: 3, speed: 1, intent: 'shoots along clear lines; hates cover' },
  golem: { glyph: 'G', name: 'gate golem', hp: 12, dmg: 4, speed: 0.5, intent: 'blocks the gate; slow, shovable' },
  thief: { glyph: 't', name: 'gear thief', hp: 4, dmg: 1, speed: 1, intent: 'steals a carried item, then flees' },
  shade: { glyph: 's', name: 'curse shade', hp: 6, dmg: 3, speed: 1, intent: 'drifts through pines; fears salt and light' },
  beast: { glyph: 'B', name: 'the Beast', hp: 16, dmg: 5, speed: 1, intent: 'charges in straight lines' },
};

export function newGame(seed) {
  const world = generateWorld(seed);
  const rng = new Rng(`${seed}:turns`);
  const state = {
    seed,
    world,
    rng,
    turn: 0,
    phase: 'outward', // outward -> return -> won | dead
    player: { x: world.start.x, y: world.start.y, hp: 20, maxHp: 20, stamina: 10, brace: false },
    gear: ['ration'],
    foes: [],
    log: [],
    clueRead: false,
    questDone: false,
    curseHits: 0,
    beastWounded: false,
    kills: 0,
    shoves: 0,
    gearUsed: 0,
    outcome: '',
    changed: [],
    bellAt: null,
  };
  spawnPassFoes(state);
  say(state, `Seed "${seed}": ${QUESTS[world.questKind].title}. ${QUESTS[world.questKind].goal}`);
  say(state, 'Read the clue stone (?) in Region 2 — it never lies. Carry at most 4 gear.');
  return state;
}

function spawnPassFoes(state) {
  const plan = [
    ['wolf', 1], ['wolf', 5], ['archer', 2], ['golem', 4], ['thief', 3],
    ['wolf', 6], ['archer', 5], ['shade', 7], ['golem', 7], ['archer', 8],
  ];
  for (const [kind, region] of plan) addFoe(state, kind, region);
  if (state.world.questKind === 'beast') {
    const s = state.world.shrine;
    state.foes.push(makeFoe('beast', s.x - 2, s.y));
  }
}

function makeFoe(kind, x, y) {
  const base = FOES[kind];
  return { kind, glyph: base.glyph, name: base.name, x, y, hp: base.hp, maxHp: base.hp, dmg: base.dmg, intent: base.intent, flee: 0, stun: 0, slow: false };
}

function addFoe(state, kind, region) {
  const c = state.world.centres[region];
  for (let tries = 0; tries < 40; tries += 1) {
    const x = c.x + state.rng.int(-5, 5);
    const y = c.y + state.rng.int(-3, 3);
    if (passable(state, x, y) && !foeAt(state, x, y)) {
      state.foes.push(makeFoe(kind, x, y));
      return;
    }
  }
}

export function say(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 7);
}

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return '#';
  return state.world.tiles[idx(x, y)];
}

export function passable(state, x, y) {
  // Pines (T) can be entered — standing in them is cover from arrows.
  return !'#%'.includes(tileAt(state, x, y));
}

export function foeAt(state, x, y) {
  return state.foes.find((f) => f.hp > 0 && f.x === x && f.y === y);
}

function dist(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

function has(state, kind) {
  return state.gear.includes(kind);
}

function lineClear(state, a, b) {
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  for (let i = 1; i < steps; i += 1) {
    const x = Math.round(a.x + ((b.x - a.x) * i) / steps);
    const y = Math.round(a.y + ((b.y - a.y) * i) / steps);
    if ('#T'.includes(tileAt(state, x, y))) return false;
  }
  return true;
}

// The choices an ordinary encounter offers right now, shown in the side panel.
// This list is the heart of the game: strike, shove, lure, blind, salt, brace,
// break line of sight, or spend gear — each ends the same fight differently.
export function encounterChoices(state) {
  const near = state.foes.filter((f) => f.hp > 0 && dist(f, state.player) <= 6);
  if (near.length === 0) return [];
  const choices = [];
  const adjacent = near.find((f) => dist(f, state.player) === 1);
  if (adjacent) {
    choices.push(`BUMP ${adjacent.glyph} — strike the ${adjacent.name} (3 dmg)`);
    const hazard = hazardBeyond(state, adjacent);
    choices.push(`F + direction — SHOVE the ${adjacent.name}${hazard ? ` onto ${hazard} (fall dmg + stun)` : ' back a step'}`);
  }
  choices.push('. WAIT — let it commit: wolves overshoot, archers waste a shot on cover');
  choices.push('B BRACE — halve the next hit, regain stamina');
  if (has(state, 'bell')) choices.push('4 RING BELL — lure every foe to the sound, walk the other way');
  if (has(state, 'salt')) choices.push('3 THROW SALT — nearest foe flees 3 turns (shades take 4 dmg)');
  if (has(state, 'lantern')) choices.push('2 RAISE LANTERN — blind archers, hold shades at 2 steps');
  if (has(state, 'rope')) choices.push('1 ROPE — pull a foe into hazard / tie a golem still');
  if (has(state, 'ward')) choices.push('6 ASH WARD — turn aside the next arrow or curse');
  choices.push('STEP behind T/# — break the archer\'s line; pines are cover');
  return choices.slice(0, 7);
}

function hazardBeyond(state, foe) {
  const dx = Math.sign(foe.x - state.player.x);
  const dy = Math.sign(foe.y - state.player.y);
  const tile = tileAt(state, foe.x + dx, foe.y + dy);
  if (tile === '^') return 'scree ^';
  if (tile === '~') return 'the stream ~';
  if (tile === ':') return 'ice :';
  if (tile === '#') return 'the rock wall';
  return '';
}

export function act(state, action) {
  if (state.phase === 'won' || state.phase === 'dead') return state;
  state.turn += 1;
  state.player.brace = false;

  if (action.type === 'move') movePlayer(state, action.dx, action.dy);
  else if (action.type === 'wait') say(state, 'You wait, weight low. Let them commit first.');
  else if (action.type === 'brace') {
    state.player.brace = true;
    state.player.stamina = Math.min(10, state.player.stamina + 3);
    say(state, 'You brace behind your pack. Next hit is halved.');
  } else if (action.type === 'shove') shove(state, action.dx, action.dy);
  else if (action.type === 'gear') useGear(state, action.kind);
  else if (action.type === 'take') takeItem(state);
  else if (action.type === 'drop') dropItem(state);

  checkQuestTiles(state);
  if (state.phase !== 'won' && state.phase !== 'dead') foeTurn(state);
  if (state.player.hp <= 0 && state.phase !== 'dead') die(state);
  return state;
}

function movePlayer(state, dx, dy) {
  const p = state.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  const foe = foeAt(state, nx, ny);
  if (foe) {
    strike(state, foe, 3, 'Your blade');
    return;
  }
  if (!passable(state, nx, ny)) {
    say(state, 'Rock. The gates (+) are the way through; pines (T) are cover you can stand in.');
    return;
  }
  p.x = nx;
  p.y = ny;
  const tile = tileAt(state, nx, ny);
  if (tile === '~' && !has(state, 'rope')) {
    p.stamina = Math.max(0, p.stamina - 2);
    say(state, 'Cold water numbs your legs (-2 stamina). A rope would cross dry.');
  }
  if (tile === ':' && !has(state, 'crampons')) {
    const sx = nx + dx;
    const sy = ny + dy;
    if (passable(state, sx, sy) && !foeAt(state, sx, sy)) {
      p.x = sx;
      p.y = sy;
      say(state, 'Ice! You slide an extra step. Crampons would hold.');
    }
  }
  if (tile === '^') say(state, 'Scree shifts underfoot. Shove foes here; do not be shoved.');
  const item = state.world.items.find((i) => !i.taken && i.x === p.x && i.y === p.y);
  if (item) say(state, `Here: ${GEAR[item.kind].name} — ${GEAR[item.kind].use}. Press E to take (${state.gear.length}/${CARRY_LIMIT} carried).`);
}

function strike(state, foe, dmg, label) {
  foe.hp -= dmg;
  if (foe.kind === 'beast') state.beastWounded = true;
  if (foe.hp <= 0) {
    state.kills += 1;
    say(state, `${label} ends the ${foe.name}. The pass is quieter.`);
    if (foe.kind === 'beast') completeQuest(state, 'The Beast falls. The den is empty — now get home.');
  } else {
    say(state, `${label} hits the ${foe.name} for ${dmg} (HP ${foe.hp}/${foe.maxHp}). It intends: ${foe.intent}.`);
  }
}

function shove(state, dx, dy) {
  const p = state.player;
  const foe = foeAt(state, p.x + dx, p.y + dy);
  if (!foe) {
    say(state, 'You shove empty air. F then a direction, into a foe.');
    return;
  }
  state.shoves += 1;
  const power = has(state, 'crampons') ? 2 : 1;
  let moved = 0;
  for (let i = 0; i < power; i += 1) {
    const nx = foe.x + dx;
    const ny = foe.y + dy;
    if (!passable(state, nx, ny) || foeAt(state, nx, ny)) break;
    foe.x = nx;
    foe.y = ny;
    moved += 1;
  }
  const tile = tileAt(state, foe.x, foe.y);
  let dmg = moved === 0 ? 2 : 1;
  if (tile === '^') dmg += 4;
  if (tile === '~') dmg += 2;
  if (tile === ':') dmg += 2;
  foe.stun = Math.max(foe.stun, 1);
  say(state, `SHOVE! The ${foe.name} staggers ${moved} step(s)${tile === '^' ? ' onto scree' : ''} and loses its turn.`);
  strike(state, foe, dmg, 'The fall');
  if (foe.kind === 'beast' && state.beastWounded && foe.x < state.world.shrine.x - 4) {
    completeQuest(state, 'Shoved from its den, the Beast bolts into the high rocks. Driven out!');
  }
}

function useGear(state, kind) {
  if (!has(state, kind)) {
    say(state, `You carry no ${GEAR[kind].name}. Gear found in the pass gates danger — pick it up with E.`);
    return;
  }
  state.gearUsed += 1;
  const p = state.player;
  const near = state.foes.filter((f) => f.hp > 0).sort((a, b) => dist(a, p) - dist(b, p));
  if (kind === 'bell') {
    state.bellAt = { x: p.x, y: p.y, turns: 3 };
    for (const foe of near) if (dist(foe, p) <= 8) foe.flee = 0;
    say(state, 'You ring the shepherd bell and step away: every foe turns toward the sound for 3 turns.');
    const beast = near.find((f) => f.kind === 'beast');
    if (beast && state.beastWounded && dist(beast, p) <= 6) {
      completeQuest(state, 'Wounded and bell-mad, the Beast flees its den. Driven out!');
    }
  } else if (kind === 'salt') {
    const foe = near[0];
    consume(state, kind);
    if (foe && dist(foe, p) <= 4) {
      foe.flee = 3;
      say(state, `Salt in its eyes: the ${foe.name} flees for 3 turns.`);
      if (foe.kind === 'shade') strike(state, foe, 4, 'The salt');
      if (foe.kind === 'beast' && state.beastWounded) completeQuest(state, 'Salt-blind, the Beast abandons its den. Driven out!');
    } else say(state, 'Salt scattered on empty stone. Throw it within 4 steps of a foe.');
    if (nearCurse(state)) breakCurse(state, 'Salt cracks the curse stone safely.');
  } else if (kind === 'lantern') {
    for (const foe of near) {
      if (dist(foe, p) <= 6 && (foe.kind === 'archer' || foe.kind === 'shade')) foe.stun = Math.max(foe.stun, 2);
    }
    say(state, 'Lantern raised: archers are blinded, shades hold back for 2 turns.');
  } else if (kind === 'rope') {
    const foe = near.find((f) => dist(f, p) <= 3);
    if (foe && foe.kind === 'golem') {
      foe.stun = Math.max(foe.stun, 3);
      say(state, 'Rope around the golem\'s ankles: it is tied still for 3 turns. Walk past.');
    } else if (foe) {
      foe.x = p.x + Math.sign(foe.x - p.x);
      foe.y = p.y + Math.sign(foe.y - p.y);
      foe.stun = Math.max(foe.stun, 1);
      say(state, `You rope the ${foe.name} in close and off-balance — now shove it somewhere bad.`);
    } else say(state, 'Rope ready: it pulls foes within 3 steps, ties golems, crosses streams dry.');
  } else if (kind === 'ward') {
    consume(state, kind);
    p.brace = true;
    p.hp = Math.min(p.maxHp, p.hp + 2);
    say(state, 'Ash ward burned: the next curse or arrow turns aside (+2 HP).');
    if (nearCurse(state)) breakCurse(state, 'The ward drinks the curse and the stone splits.');
  } else if (kind === 'crampons') {
    say(state, 'Crampons bite: ice cannot slide you, and your shoves carry 2 steps.');
  } else if (kind === 'ration') {
    consume(state, kind);
    p.hp = Math.min(p.maxHp, p.hp + 6);
    p.stamina = Math.min(10, p.stamina + 4);
    say(state, 'You eat on the move: +6 HP, +4 stamina.');
  }
}

function consume(state, kind) {
  const i = state.gear.indexOf(kind);
  if (i >= 0) state.gear.splice(i, 1);
}

function nearCurse(state) {
  return state.world.questKind === 'curse' && !state.questDone && dist(state.player, state.world.shrine) <= 1;
}

function breakCurse(state, how) {
  state.world.tiles[idx(state.world.shrine.x, state.world.shrine.y)] = '.';
  completeQuest(state, `${how} The curse is broken — now get home.`);
}

function takeItem(state) {
  const p = state.player;
  const item = state.world.items.find((i) => !i.taken && i.x === p.x && i.y === p.y);
  if (!item) {
    say(state, 'Nothing to take here. Gear caches glint as their key number on the map.');
    return;
  }
  if (state.gear.length >= CARRY_LIMIT) {
    say(state, `Pack full (${CARRY_LIMIT}). Press X to drop ${GEAR[state.gear[0]].name}, or leave the ${GEAR[item.kind].name}. Choosing is the game.`);
    return;
  }
  item.taken = true;
  state.gear.push(item.kind);
  say(state, `Took the ${GEAR[item.kind].name}: ${GEAR[item.kind].use}. (${state.gear.length}/${CARRY_LIMIT})`);
}

function dropItem(state) {
  if (state.gear.length === 0) return;
  const kind = state.gear.shift();
  state.world.items.push({ kind, x: state.player.x, y: state.player.y, taken: false });
  say(state, `Dropped the ${GEAR[kind].name} here. It will wait — if the pass lets you back.`);
}

function checkQuestTiles(state) {
  const p = state.player;
  const world = state.world;
  if (!state.clueRead && dist(p, world.clueStone) <= 1) {
    state.clueRead = true;
    say(state, QUESTS[world.questKind].clue);
  }
  if (world.questKind === 'relic' && !state.questDone && p.x === world.shrine.x && p.y === world.shrine.y) {
    world.tiles[idx(p.x, p.y)] = '.';
    completeQuest(state, 'You lift the Sun Relic. It is heavier than it looks — and the pass has noticed.');
  }
  if (world.questKind === 'curse' && !state.questDone && dist(p, world.shrine) <= 1 && state.turn > 0) {
    // Bare-handed breaking is allowed but costly; salt/ward beside it is safe.
    if (state._curseTouch !== state.turn) {
      state._curseTouch = state.turn;
      state.curseHits += 1;
      if (state.curseHits >= 3) breakCurse(state, 'Third blow: the curse stone splits.');
      else {
        say(state, `You strike the curse stone (${state.curseHits}/3). Shades stir — salt or a ward would be safer.`);
        addFoe(state, 'shade', 8);
      }
    }
  }
  if (state.phase === 'return' && p.x === world.start.x && p.y === world.start.y) {
    state.phase = 'won';
    state.outcome = `QUEST COMPLETE in ${state.turn} turns — ${QUESTS[world.questKind].title.toLowerCase()}, and home alive. Kills ${state.kills}, shoves ${state.shoves}, gear used ${state.gearUsed}.`;
    say(state, state.outcome);
  }
}

// The return journey: the pass changes. Storm, rockfall, frozen stream,
// hungrier foes — the way back is not the way out.
function completeQuest(state, how) {
  if (state.questDone) return;
  state.questDone = true;
  state.phase = 'return';
  say(state, how);
  const rng = state.rng;
  let falls = 0;
  for (let i = 0; i < 90 && falls < 14; i += 1) {
    const x = rng.int(2, W - 3);
    const y = rng.int(2, H - 3);
    const tile = tileAt(state, x, y);
    if ('.=":'.includes(tile) && dist({ x, y }, state.player) > 3 && dist({ x, y }, state.world.start) > 2) {
      state.world.tiles[idx(x, y)] = '%';
      state.changed.push({ x, y, what: 'rockfall' });
      falls += 1;
    }
  }
  let frozen = 0;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (state.world.tiles[idx(x, y)] === '~') {
        state.world.tiles[idx(x, y)] = ':';
        frozen += 1;
      }
    }
  }
  for (const foe of state.foes) if (foe.hp > 0) foe.dmg += 1;
  addFoe(state, 'wolf', 4);
  addFoe(state, 'archer', 3);
  addFoe(state, 'shade', 6);
  say(state, `THE PASS CHANGES: storm rises, ${falls} rockfalls (%) block old paths, the stream freezes to ice (:), foes hit harder. Return west to < .`);
}

function foeTurn(state) {
  const p = state.player;
  for (const foe of state.foes) {
    if (foe.hp <= 0) continue;
    if (foe.stun > 0) {
      foe.stun -= 1;
      continue;
    }
    foe.slow = !foe.slow;
    if (foe.kind === 'golem' && foe.slow) continue; // golems move every other turn
    const d = dist(foe, p);
    if (d > 9 && !state.bellAt) continue;

    if (foe.flee > 0) {
      foe.flee -= 1;
      stepFoe(state, foe, Math.sign(foe.x - p.x), Math.sign(foe.y - p.y));
      continue;
    }
    if (state.bellAt && foe.kind !== 'beast') {
      stepToward(state, foe, state.bellAt);
      continue;
    }
    if (foe.kind === 'archer') {
      if (d >= 3 && d <= 6 && lineClear(state, foe, p)) {
        hurt(state, foe, 'An arrow finds you');
        continue;
      }
      if (d < 3) stepFoe(state, foe, Math.sign(foe.x - p.x), Math.sign(foe.y - p.y));
      else stepToward(state, foe, p);
      continue;
    }
    if (foe.kind === 'thief') {
      if (d === 1 && state.gear.length > 0) {
        const stolen = state.gear.splice(state.rng.int(0, state.gear.length - 1), 1)[0];
        foe.flee = 4;
        say(state, `The thief snatches your ${GEAR[stolen].name} and runs! Chase it, bell it, or let it go.`);
        continue;
      }
      stepToward(state, foe, p);
      continue;
    }
    if (d === 1) {
      hurt(state, foe, `The ${foe.name} hits you`);
      continue;
    }
    // Wolves flank: the second wolf aims beside you, not at you.
    const target = foe.kind === 'wolf' && state.foes.some((f) => f !== foe && f.kind === 'wolf' && f.hp > 0 && dist(f, p) <= 3)
      ? { x: p.x + Math.sign(foe.x - p.x), y: p.y }
      : p;
    stepToward(state, foe, target);
  }
  if (state.bellAt) {
    state.bellAt.turns -= 1;
    if (state.bellAt.turns <= 0) state.bellAt = null;
  }
}

function hurt(state, foe, label) {
  let dmg = foe.dmg;
  if (state.player.brace) dmg = Math.ceil(dmg / 2);
  if (foe.kind === 'shade' && has(state, 'lantern')) dmg = Math.max(1, dmg - 1);
  state.player.hp -= dmg;
  say(state, `${label} for ${dmg}. HP ${Math.max(0, state.player.hp)}/${state.player.maxHp}. Brace (B), break sight, or spend gear.`);
}

function stepToward(state, foe, target) {
  const dx = Math.sign(target.x - foe.x);
  const dy = Math.sign(target.y - foe.y);
  if (stepFoe(state, foe, dx, dy)) return;
  if (dx !== 0 && stepFoe(state, foe, dx, 0)) return;
  if (dy !== 0) stepFoe(state, foe, 0, dy);
}

function stepFoe(state, foe, dx, dy) {
  const nx = foe.x + dx;
  const ny = foe.y + dy;
  if (nx === state.player.x && ny === state.player.y) return false;
  const tile = tileAt(state, nx, ny);
  const canEnter = foe.kind === 'shade' ? tile !== '#' : passable(state, nx, ny);
  if (!canEnter || foeAt(state, nx, ny)) return false;
  foe.x = nx;
  foe.y = ny;
  if (tile === '^' && foe.kind !== 'golem') foe.hp -= 1;
  return true;
}

function die(state) {
  state.phase = 'dead';
  const region = REGIONS[regionAt(state.player.x, state.player.y)].name;
  state.outcome = `YOU DIED in ${region} on turn ${state.turn}. Quest: ${QUESTS[state.world.questKind].title} — ${state.questDone ? 'done, but the return killed you' : 'unfinished'}. Death ends the run. Press R for a new seed.`;
  say(state, state.outcome);
}

export function regionName(state) {
  const i = regionAt(state.player.x, state.player.y);
  return `Region ${i + 1}/9 — ${REGIONS[i].name} (${REGIONS[i].note})`;
}
