// render.js — draws the ASCII pass, the 3x3 region minimap, the quest panel,
// encounter choices and the outcome report. Big type, high contrast: the map
// and quest must read at a glance, even shrunk into a contact sheet.

import { GEAR, MAP_H, MAP_W, REGION_NAMES, regionOf, tileAt } from './world.js';
import { STANCE_INTENT, encounterChoices } from './combat.js';

const TILE_CLASS = {
  '#': 'mountain', T: 'pine', '.': 'trail', '*': 'snow', '~': 'ice',
  ':': 'dark', '=': 'chasm', '%': 'curse', '^': 'thorn', X: 'broken',
};

function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

export function renderMap(state) {
  const { world, player } = state;
  const foeAt = new Map(world.enemies.filter((e) => e.hp > 0).map((e) => [e.x + ',' + e.y, e]));
  const gearAt = new Map(Object.entries(world.gearSpots)
    .filter(([g]) => !player.gear[g]).map(([g, s]) => [s.x + ',' + s.y, GEAR[g].glyph]));
  const herbAt = new Set(world.herbSpots.map((s) => s.x + ',' + s.y));
  let html = '';
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const key = x + ',' + y;
      let ch = tileAt(world, x, y);
      let cls = TILE_CLASS[ch] || 'trail';
      if (x === world.exit.x && y === world.exit.y) { ch = '<'; cls = 'exit'; }
      if (herbAt.has(key) && state.herbsLeft.has(key)) { ch = '+'; cls = 'herb'; }
      if (gearAt.has(key)) { ch = gearAt.get(key); cls = 'gear'; }
      if (!state.objectiveDone && x === world.questSpot.x && y === world.questSpot.y && world.questKind !== 'beast') {
        ch = world.questKind === 'relic' ? '!' : '&'; cls = 'quest';
      }
      if (foeAt.has(key)) { ch = foeAt.get(key).glyph; cls = foeAt.get(key).boss ? 'boss' : 'foe'; }
      if (x === player.x && y === player.y) { ch = '@'; cls = 'hero'; }
      html += `<span class="${cls}">${esc(ch)}</span>`;
    }
    html += '\n';
  }
  return html;
}

export function renderMinimap(state) {
  const here = regionOf(state.player.x, state.player.y);
  let rows = '';
  for (let r = 0; r < 9; r++) {
    const seen = state.visited.has(r);
    rows += `<span class="mini${r === here ? ' here' : ''}${seen ? ' seen' : ''}">${r + 1}</span>`;
    if (r % 3 === 2) rows += '<br>';
  }
  return rows;
}

export function renderPanel(state) {
  const { world, player } = state;
  const region = regionOf(player.x, player.y);
  const gearLines = Object.keys(GEAR).map((g) => player.gear[g]
    ? `<div class="gear-on">[${GEAR[g].glyph}] ${GEAR[g].name} — opens ${GEAR[g].opens} · ${player.charges[g]} charges</div>`
    : `<div class="gear-off">[ ] ${GEAR[g].name} — not found (opens ${GEAR[g].opens})</div>`).join('');
  const questState = state.objectiveDone
    ? 'DONE — get back to the exit &lt; in Region 1!'
    : { relic: 'Reach ! in Region 9, take it, return to &lt;', curse: 'Reach &amp; in Region 9, break it (ward helps), return to &lt;', beast: 'Face B in Region 9 and drive it out, return to &lt;' }[world.questKind];
  return `
    <div class="seed-row">SEED <b>${esc(world.seed)}</b>
      <input id="seed-input" value="${esc(world.seed)}" aria-label="seed">
      <button id="seed-go">New pass</button></div>
    <div class="region-row"><div>REGION <b>${region + 1} / 9</b><br><span class="region-name">${REGION_NAMES[region]}</span></div>
      <div class="minimap">${renderMinimap(state)}</div></div>
    <div class="quest"><div class="label">QUEST — ${world.questName}</div>${questState}</div>
    <div class="clue"><div class="label">CLUE</div>${esc(world.clue)}</div>
    <div class="label">GEAR (gates danger)</div>${gearLines}
    <div class="vitals">HP <b>${Math.max(0, player.hp)}/${player.maxHp}</b> ${'█'.repeat(Math.max(0, Math.ceil(player.hp / 2)))}${'░'.repeat(Math.max(0, 8 - Math.ceil(player.hp / 2)))}
      · Stamina <b>${player.stamina}/${player.maxStamina}</b> · Turn ${state.turns}</div>
    <div class="legend">@ you · &lt; exit · !/&amp;/B quest · c l r v gear · + herb · w b g W foes<br>
      ~ ice · : dark · = chasm · % curse · ^ thorns · # mountain · T pine</div>`;
}

export function renderEncounter(state) {
  const foe = state.foe;
  const choices = encounterChoices(state).map((c) =>
    `<button class="choice" data-choice="${c.id}"><b>${c.key}. ${c.label}</b><span>${esc(c.detail)}</span></button>`).join('');
  return `<div class="encounter">
    <div class="enc-title">⚔ ENCOUNTER — ${esc(foe.name)} ${foe.glyph} · HP ${foe.hp}/${foe.maxHp}</div>
    <div class="intent">INTENT: ${STANCE_INTENT[foe.stance]}</div>
    ${choices}
    <div class="enc-hint">Press 1–5. Every choice changes how this ends.</div></div>`;
}

export function renderOutcome(state) {
  const won = state.outcome === 'won';
  return `<div class="outcome">
    <div class="outcome-title">${won ? '★ THE MOUNTAIN LETS YOU GO ★' : '✝ THE MOUNTAIN KEEPS YOU ✝'}</div>
    <div class="outcome-body">
      OUTCOME: <b>${won ? 'QUEST COMPLETE — you returned alive' : 'DEATH ENDS THE RUN'}</b><br>
      Quest: ${state.world.questName} · Seed: ${esc(state.world.seed)}<br>
      Turns: ${state.turns} · Regions visited: ${state.visited.size}/9 · Foes beaten: ${state.kills}<br>
      Gear carried: ${Object.keys(GEAR).filter((g) => state.player.gear[g]).map((g) => GEAR[g].name).join(', ') || 'none'}<br>
      HP left: ${Math.max(0, state.player.hp)}/${state.player.maxHp} · Pass changed: ${state.passChanged ? 'yes — and you crossed it' : 'no'}
    </div>
    <div class="outcome-hint">Press <b>R</b> for a new seed and a new pass.</div></div>`;
}

export function renderAll(state, els) {
  els.map.innerHTML = renderMap(state);
  els.panel.innerHTML = renderPanel(state);
  els.banner.style.display = state.banner ? 'block' : 'none';
  els.banner.textContent = state.banner || '';
  els.log.innerHTML = state.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join('');
  els.overlay.innerHTML = state.outcome ? renderOutcome(state)
    : state.foe ? renderEncounter(state) : '';
  els.overlay.style.display = (state.outcome || state.foe) ? 'block' : 'none';
}
