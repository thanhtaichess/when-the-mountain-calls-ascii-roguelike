// main.js — game state and turn flow for When the Mountain Calls: move @
// through the nine regions, find gear before the ground it opens, finish the
// seed's one quest, then cross the changed pass home. Death ends the run.

import { GEAR, GATE_GEAR, REGION_NAMES, changePass, generatePass, regionOf, tileAt } from './world.js';
import { resolveChoice } from './combat.js';
import { makeRng } from './rng.js';
import { renderAll } from './render.js';
import { bindInput } from './input.js';

const els = {
  map: document.getElementById('map'),
  panel: document.getElementById('panel'),
  banner: document.getElementById('banner'),
  log: document.getElementById('log'),
  overlay: document.getElementById('overlay'),
};

let state;

function newRun(seed) {
  const world = generatePass(seed);
  state = {
    world,
    player: {
      x: world.start.x, y: world.start.y, hp: 16, maxHp: 16,
      stamina: 10, maxStamina: 10, setup: false,
      gear: {}, charges: { crampons: 0, lantern: 0, rope: 0, ward: 0 },
    },
    foe: null, outcome: null, objectiveDone: false, passChanged: false,
    banner: '', turns: 0, kills: 0,
    visited: new Set([0]),
    herbsLeft: new Set(world.herbSpots.map((s) => s.x + ',' + s.y)),
    rng: makeRng('play:' + seed),
    log: [`The mountain calls. Seed ${seed}: ${world.questName}.`, 'WASD/arrows move · . wait · bump a foe to fight.'],
  };
  draw();
}

function draw() { renderAll(state, els); }
function say(line) { state.log.push(line); }

function giveGear(gear) {
  state.player.gear[gear] = true;
  state.player.charges[gear] = 2;
  say(`Found ${GEAR[gear].name} [${GEAR[gear].glyph}] — opens ${GEAR[gear].opens}, 2 combat charges.`);
}

function finishObjective(how) {
  state.objectiveDone = true;
  say(how);
  const notes = changePass(state.world);
  state.passChanged = true;
  state.banner = '⚠ THE PASS HAS CHANGED ⚠ ' + notes.join('; ') + '. Get back to < in Region 1.';
  say('THE PASS HAS CHANGED: ' + notes.join('; ') + '.');
}

function checkTile() {
  const { world, player } = state;
  for (const [gear, spot] of Object.entries(world.gearSpots)) {
    if (!player.gear[gear] && player.x === spot.x && player.y === spot.y) giveGear(gear);
  }
  const key = player.x + ',' + player.y;
  if (state.herbsLeft.has(key)) {
    state.herbsLeft.delete(key);
    player.hp = Math.min(player.maxHp, player.hp + 5);
    say('You chew a bitter mountain herb: +5 HP.');
  }
  if (!state.objectiveDone && player.x === world.questSpot.x && player.y === world.questSpot.y) {
    if (world.questKind === 'relic') finishObjective('You lift the Sun Relic from the shrine. It is warm as bread.');
    else if (world.questKind === 'curse') {
      if (!player.gear.ward) { player.hp -= 3; say('The curse knot bites back (-3 HP) — a Ward Charm would have shielded you.'); }
      finishObjective('You untie the curse knot. Somewhere below, bells that never rang stop ringing.');
    }
  }
  if (state.objectiveDone && player.x === world.exit.x && player.y === world.exit.y) {
    state.outcome = 'won';
    say('You step off the pass alive. The mountain closes behind you.');
  }
  if (player.hp <= 0 && !state.outcome) { state.outcome = 'dead'; say('You fall in the snow. The pass keeps its secret.'); }
}

function move(dx, dy) {
  if (state.outcome || state.foe) return;
  const { world, player } = state;
  const nx = player.x + dx, ny = player.y + dy;
  const foe = world.enemies.find((e) => e.hp > 0 && e.x === nx && e.y === ny);
  state.turns++;
  if (foe) {
    state.foe = foe;
    say(`${foe.name} ${foe.glyph} blocks the trail — choose how this fight goes.`);
    draw();
    return;
  }
  const tile = tileAt(world, nx, ny);
  if (tile === '#' || tile === 'T' || tile === 'X') {
    say(tile === 'X' ? 'Broken span — no way across here any more.' : 'Solid mountain. The trail goes another way.');
    draw();
    return;
  }
  const needed = GATE_GEAR[tile];
  if (needed && !player.gear[needed]) {
    say(`'${tile}' ground is deadly without ${GEAR[needed].name}. Find it first — the clue knows the way.`);
    draw();
    return;
  }
  player.x = nx; player.y = ny;
  if (tile === '^') { player.hp -= 1; say('Thorns tear at you (-1 HP).'); }
  if (tile === '~') say('Crampons bite the ice. Safe — because you came prepared.');
  if (tile === ':') say('Your lantern pushes the dark back a step at a time.');
  if (tile === '=') say('Rope clipped, you cross the chasm hand over hand.');
  if (tile === '%') say('The ward charm hums; cursed ground cannot touch you.');
  const region = regionOf(nx, ny);
  if (!state.visited.has(region)) {
    state.visited.add(region);
    say(`Region ${region + 1}/9 — ${REGION_NAMES[region]}.`);
  }
  checkTile();
  draw();
}

function wait() {
  if (state.outcome || state.foe) return;
  state.turns++;
  state.player.stamina = Math.min(state.player.maxStamina, state.player.stamina + 3);
  say('You rest a turn, breath steaming. +3 stamina.');
  draw();
}

function chooseByKey(key) {
  const ids = ['strike', 'brace', 'lure', 'gear', 'retreat'];
  choose(ids[Number(key) - 1]);
}

function choose(choiceId) {
  if (!state.foe || state.outcome) return;
  state.turns++;
  state.retreated = false;
  const foe = state.foe;
  for (const line of resolveChoice(state, choiceId, state.rng)) say(line);
  if (foe.hp <= 0) {
    state.kills++;
    say(`${foe.name} is beaten and limps into the pines.`);
    state.player.x = foe.x; state.player.y = foe.y;
    state.foe = null;
    if (foe.boss && !state.objectiveDone) finishObjective('The Pale Beast breaks and flees over the summit. Driven out!');
    checkTile();
  } else if (state.retreated) {
    state.foe = null;
  }
  if (state.player.hp <= 0 && !state.outcome) { state.outcome = 'dead'; state.foe = null; }
  draw();
}

// --- Screenshot staging: ?shot=cover|encounter|return|end&seed=N builds a
// real mid-run state of this same game, so screenshots are honest renders.
function stageShot(shot) {
  const { world, player } = state;
  if (shot === 'cover') {
    giveGear('crampons'); giveGear('lantern');
    player.x = world.centre(2).x - 3; player.y = world.centre(2).y;
    state.visited = new Set([0, 1, 2]);
    state.turns = 47;
    say('Region 3/9 — Icefall Gate. Crampons on, lantern lit: gear opens the way.');
  } else if (shot === 'encounter') {
    giveGear('crampons'); giveGear('lantern');
    const foe = world.enemies.find((e) => e.region === 4) || world.enemies[0];
    foe.stance = 'charging';
    player.x = foe.x - 1; player.y = foe.y;
    state.visited = new Set([0, 1, 2, 5, 4]);
    state.turns = 96;
    state.foe = foe;
    say(`${foe.name} ${foe.glyph} blocks the Frozen Tarn trail — choose how this fight goes.`);
  } else if (shot === 'return') {
    for (const g of Object.keys(GEAR)) giveGear(g);
    state.objectiveDone = true;
    const notes = changePass(world);
    state.passChanged = true;
    state.banner = '⚠ THE PASS HAS CHANGED ⚠ ' + notes.join('; ') + '. Get back to < in Region 1.';
    player.x = world.centre(7).x; player.y = world.centre(7).y;
    player.hp = 11;
    state.visited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    state.turns = 188;
    say('Quest done. The road home is not the road you came by: 8 -> 5 -> 4 -> 1.');
  } else if (shot === 'end') {
    for (const g of Object.keys(GEAR)) giveGear(g);
    state.objectiveDone = true;
    changePass(world);
    state.passChanged = true;
    player.x = world.exit.x; player.y = world.exit.y;
    player.hp = 9;
    state.visited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    state.turns = 231; state.kills = 5;
    state.outcome = 'won';
    say('You step off the pass alive. The mountain closes behind you.');
  }
  draw();
}

const params = new URLSearchParams(location.search);
newRun(params.get('seed') || '7317');
if (params.get('shot')) stageShot(params.get('shot'));

bindInput({
  move, wait,
  choose: chooseByKey,
  chooseId: choose,
  restart: () => newRun(String(Math.floor(Math.random() * 90000) + 1000)),
  newSeed: (seed) => newRun(String(seed || '7317').trim() || '7317'),
});
