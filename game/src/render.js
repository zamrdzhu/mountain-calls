// Rendering: the whole pass at a glance, ASCII only, colour as information.
// Left: the 45x27 map (nine regions). Right: seed, quest, clue, gear, the
// encounter choices, legend and log — everything the brief asks to be legible.

import { GEAR, H, QUESTS, REGIONS, TILE_INFO, W, idx, regionAt } from './world.js';
import { CARRY_LIMIT, encounterChoices, foeAt, regionName } from './rules.js';

const TILE_CLASS = {
  '#': 'rock', T: 'pine', '^': 'scree', '~': 'water', ':': 'ice', '*': 'snow',
  '=': 'path2', '"': 'grass', '.': 'path', '+': 'gate', '<': 'home', '?': 'clue',
  '&': 'curse', O: 'den', '%': 'fall',
};

function esc(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function mapHtml(state) {
  const itemAt = new Map();
  for (const item of state.world.items) {
    if (!item.taken) itemAt.set(idx(item.x, item.y), GEAR[item.kind].key);
  }
  let html = '';
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      let glyph = state.world.tiles[idx(x, y)];
      let cls = TILE_CLASS[glyph] || 'path';
      const key = itemAt.get(idx(x, y));
      if (key) {
        glyph = key;
        cls = 'gear';
      }
      const foe = foeAt(state, x, y);
      if (foe) {
        glyph = foe.glyph;
        cls = foe.kind === 'beast' ? 'beast' : 'foe';
      }
      if (state.bellAt && state.bellAt.x === x && state.bellAt.y === y) {
        glyph = '!';
        cls = 'bell';
      }
      if (state.player.x === x && state.player.y === y) {
        glyph = '@';
        cls = 'player';
      }
      const region = regionAt(x, y);
      const here = region === regionAt(state.player.x, state.player.y);
      html += `<span class="${cls}${here ? ' here' : ''}">${esc(glyph)}</span>`;
    }
    html += '\n';
  }
  return html;
}

function regionStrip(state) {
  const here = regionAt(state.player.x, state.player.y);
  return REGIONS.map((r, i) => {
    const mark = i === here ? '[@]' : i === 8 ? '[*]' : `[${i + 1}]`;
    return `<span class="${i === here ? 'strip-here' : 'strip'}">${mark} ${esc(r.name.split(' ').slice(-1)[0])}</span>`;
  }).join(' ');
}

export function render(state, els) {
  const quest = QUESTS[state.world.questKind];
  const p = state.player;
  els.map.innerHTML = mapHtml(state);
  els.title.textContent = 'WHEN THE MOUNTAIN CALLS — the ASCII roguelike';
  els.meta.innerHTML =
    `<b>Seed</b> ${esc(state.seed)} &nbsp; <b>Turn</b> ${state.turn} &nbsp; ` +
    `<b>${state.phase === 'return' ? 'RETURN — the pass has changed!' : state.phase.toUpperCase()}</b><br>` +
    `<b>${esc(regionName(state))}</b><br>` +
    `<b>HP</b> ${Math.max(0, p.hp)}/${p.maxHp} &nbsp; <b>Stamina</b> ${p.stamina}/10 &nbsp; ` +
    `<b>Kills</b> ${state.kills} <b>Shoves</b> ${state.shoves}`;
  els.regions.innerHTML = regionStrip(state);
  els.quest.innerHTML =
    `<h2>QUEST — ${quest.title}</h2><p>${esc(quest.goal)}</p>` +
    `<p class="clue">${state.clueRead ? esc(quest.clue) : 'Clue: read the ? stone in Region 2. It never lies.'}</p>` +
    (state.questDone ? '<p class="done">Quest done. Return west to the trailhead &lt; — rockfalls %, frozen ice :, harder foes.</p>' : '');
  const gearLines = state.gear.length
    ? state.gear.map((kind) => `<li><b>${GEAR[kind].key}</b> ${GEAR[kind].name} — ${GEAR[kind].use}</li>`).join('')
    : '<li>(empty pack — gear caches show as their key number)</li>';
  els.gear.innerHTML = `<h2>GEAR CARRIED ${state.gear.length}/${CARRY_LIMIT} — decisions come from gear</h2><ul>${gearLines}</ul>` +
    '<p class="hint">E take &nbsp; X drop &nbsp; F+dir shove &nbsp; B brace &nbsp; . wait</p>';
  const choices = encounterChoices(state);
  els.choices.innerHTML = choices.length
    ? `<h2>ENCOUNTER — YOUR CHOICE</h2><ul>${choices.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`
    : '<h2>ENCOUNTER</h2><p>No foe within 6 steps. Cross the gates (+) region by region; gear first, glory second.</p>';
  els.log.innerHTML = `<h2>LOG</h2>${state.log.map((line) => `<p>${esc(line)}</p>`).join('')}`;
  els.legend.innerHTML = '<h2>LEGEND</h2><p>' +
    Object.entries(TILE_INFO).map(([g, info]) => `<b>${esc(g)}</b> ${esc(info)}`).join('<br>') +
    '<br><b>@</b> you &nbsp; <b>w</b> wolf pack &nbsp; <b>a</b> archer &nbsp; <b>G</b> gate golem &nbsp; <b>t</b> gear thief &nbsp; <b>s</b> shade &nbsp; <b>B</b> Beast &nbsp; <b>1-7</b> gear cache</p>' +
    '<p class="credit">Original ASCII art and code; no external assets. Keys: WASD/arrows + QEZC diagonals, 1-7 use gear, R new seed, ? help.</p>';
  if (state.phase === 'won' || state.phase === 'dead') {
    els.banner.hidden = false;
    els.banner.innerHTML = `<div class="banner-card ${state.phase}"><h1>${state.phase === 'won' ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU'}</h1><p>${esc(state.outcome)}</p><p>Seed ${esc(state.seed)} — press R for a new seed, or reload with ?seed=your-seed to replay this pass.</p></div>`;
  } else {
    els.banner.hidden = true;
  }
}
