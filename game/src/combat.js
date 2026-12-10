// combat.js — ordinary encounters as a real tactical choice. Every enemy
// telegraphs a stance (charging / guarding / stalking); Strike, Brace, Lure
// to hazard, Spend a gear charge and Retreat each win or lose differently
// against that stance, the ground underfoot, and the gear you carry.

import { GEAR, HAZARDS, tileAt } from './world.js';

export const STANCE_INTENT = {
  charging: 'CHARGING — a heavy hit is coming. Brace it, lure it, or strike first and take the counter.',
  guarding: 'GUARDING — plain strikes bounce off. Lure it, snare it with gear, or brace to build a heavy blow.',
  stalking: 'STALKING — it will slip a plain strike and bite from the side. Flash, lure, or brace and wait.',
};

export function hazardNear(world, x, y) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const t = tileAt(world, x + dx, y + dy);
    if (HAZARDS.has(t)) return t;
  }
  return null;
}

export function bestGearFor(player, enemy) {
  const want = { charging: 'crampons', guarding: 'rope', stalking: 'lantern' }[enemy.stance];
  if (enemy.glyph === 'W' || enemy.glyph === 'B') {
    if (player.gear.ward && player.charges.ward > 0) return 'ward';
  }
  if (player.gear[want] && player.charges[want] > 0) return want;
  return Object.keys(GEAR).find((g) => player.gear[g] && player.charges[g] > 0) || null;
}

// The five choices with their expected consequences, shown before you commit.
export function encounterChoices(state) {
  const { world, player, foe } = state;
  const hazard = hazardNear(world, foe.x, foe.y) || hazardNear(world, player.x, player.y);
  const gear = bestGearFor(player, foe);
  const setup = player.setup ? ' (+2 from your brace)' : '';
  return [
    {
      key: '1', id: 'strike', label: 'STRIKE',
      detail: foe.stance === 'guarding' ? `only 1 dmg through its guard${setup}`
        : foe.stance === 'stalking' ? `may miss entirely${setup}`
        : `4 dmg${setup}, but eat its charge (${foe.dmg + 2})`,
    },
    {
      key: '2', id: 'brace', label: 'BRACE',
      detail: foe.stance === 'charging' ? 'take 1 instead of ' + (foe.dmg + 2) + ', gain +2 next strike, +2 stamina'
        : 'take 0-1, gain +2 next strike, +2 stamina',
    },
    {
      key: '3', id: 'lure', label: foe.lured ? 'LURE TO HAZARD (SPENT)' : 'LURE TO HAZARD',
      detail: foe.lured ? 'hazard spent — it has learned the trick: only 1 dmg, and it hits back'
        : hazard ? `drag it onto '${hazard}' ground: 6 dmg, stance broken, you take 0 (once per foe)`
        : 'no hazard beside it here: only 2 dmg — move the fight near ~ ^ = : % first',
    },
    {
      key: '4', id: 'gear', label: gear ? `SPEND GEAR: ${GEAR[gear].name.toUpperCase()}` : 'SPEND GEAR (none ready)',
      detail: gear ? `${GEAR[gear].combat}: ${gearDamage(gear, foe)} dmg, you take 0 (${player.charges[gear]} charges left)`
        : 'find gear in the pass; its charges are combat tools too',
    },
    {
      key: '5', id: 'retreat', label: 'RETREAT',
      detail: foe.stance === 'charging' ? 'it clips you for 2 as you break away (-2 stamina)'
        : 'break away clean (-2 stamina); it keeps its ground',
    },
  ];
}

function gearDamage(gear, foe) {
  const counter = { crampons: 'charging', rope: 'guarding', lantern: 'stalking' }[gear];
  if (gear === 'ward' && (foe.glyph === 'W' || foe.glyph === 'B')) return 7;
  return counter === foe.stance ? 6 : 3;
}

const NEXT_STANCE = { charging: 'guarding', guarding: 'stalking', stalking: 'charging' };

// Resolve one chosen action. Returns log lines; mutates player/foe.
export function resolveChoice(state, choiceId, rng) {
  const { world, player, foe } = state;
  const lines = [];
  let hurt = 0;
  const hitFoe = (dmg, how) => { foe.hp -= dmg; lines.push(`${how} — ${foe.name} takes ${dmg} (HP ${Math.max(0, foe.hp)}/${foe.maxHp}).`); };

  if (choiceId === 'strike') {
    if (foe.stance === 'guarding') hitFoe(1 + (player.setup ? 2 : 0), 'Your strike clangs off its guard');
    else if (foe.stance === 'stalking' && rng.chance(0.55)) lines.push('It slips your strike and circles behind you.');
    else hitFoe(4 + (player.setup ? 2 : 0), 'Your strike lands clean');
    player.setup = false;
    if (foe.hp > 0) hurt = foe.stance === 'charging' ? foe.dmg + 2 : foe.dmg;
  } else if (choiceId === 'brace') {
    hurt = foe.stance === 'charging' ? 1 : rng.int(0, 1);
    player.setup = true;
    player.stamina = Math.min(player.maxStamina, player.stamina + 2);
    lines.push('You brace behind your pack, watching its feet. Next strike +2.');
  } else if (choiceId === 'lure') {
    const hazard = hazardNear(world, foe.x, foe.y) || hazardNear(world, player.x, player.y);
    if (foe.lured) { hitFoe(1, 'It has learned the trick and sidesteps the hazard'); hurt = foe.dmg; }
    else if (hazard) { hitFoe(6, `You bait it onto the '${hazard}' ground and it crashes down`); foe.stance = 'guarding'; foe.lured = true; }
    else { hitFoe(2, 'You feint toward bare rock; it only stumbles'); hurt = foe.dmg; }
    player.setup = false;
  } else if (choiceId === 'gear') {
    const gear = bestGearFor(player, foe);
    if (!gear) { lines.push('No gear charge ready — the moment passes.'); hurt = foe.dmg; }
    else {
      player.charges[gear]--;
      hitFoe(gearDamage(gear, foe), `You spend a ${GEAR[gear].name} charge (${GEAR[gear].combat})`);
    }
    player.setup = false;
  } else if (choiceId === 'retreat') {
    player.stamina = Math.max(0, player.stamina - 2);
    hurt = foe.stance === 'charging' ? 2 : 0;
    lines.push('You break away down the trail.');
    state.retreated = true;
  }

  if (hurt > 0 && foe.hp > 0) {
    player.hp -= hurt;
    lines.push(`${foe.name} hits you for ${hurt} (HP ${Math.max(0, player.hp)}/${player.maxHp}).`);
  }
  if (foe.hp > 0 && choiceId !== 'lure') foe.stance = NEXT_STANCE[foe.stance];
  return lines;
}
