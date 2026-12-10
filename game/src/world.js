// world.js — generates the seeded pass: nine connected regions (3x3), one quest,
// one true clue, gear that gates danger, enemies, and the changed return pass.

import { makeRng } from './rng.js';

export const MAP_W = 48;
export const MAP_H = 27;
export const REGION_W = 16;
export const REGION_H = 9;

export const REGION_NAMES = [
  'Trailhead Pines', 'Goat Steps', 'Icefall Gate',
  'Howling Shelf', 'Frozen Tarn', 'Lantern Dark',
  'Thorn Hollow', 'Broken Bridge', 'Summit Shrine',
];

export const GEAR = {
  crampons: { glyph: 'c', name: 'Crampons', opens: 'ice ~', combat: 'spiked kick' },
  lantern: { glyph: 'l', name: 'Storm Lantern', opens: 'dark :', combat: 'blinding flash' },
  rope: { glyph: 'r', name: 'Climbing Rope', opens: 'chasm =', combat: 'snare loop' },
  ward: { glyph: 'v', name: 'Ward Charm', opens: 'curse %', combat: 'ward flare' },
};

// Tile legend: # mountain, T pine, . trail, * snow, ~ ice (crampons), : dark (lantern),
// = chasm bridge (rope), % cursed ground (ward), ^ thorns (hazard), X exit / broken span.
export const GATE_GEAR = { '~': 'crampons', ':': 'lantern', '=': 'rope', '%': 'ward' };
export const HAZARDS = new Set(['~', '^', '=', ':', '%']);

export function regionOf(x, y) {
  return Math.floor(y / REGION_H) * 3 + Math.floor(x / REGION_W); // 0..8
}

function idx(x, y) { return y * MAP_W + x; }

export function generatePass(seedText) {
  const rng = makeRng('pass:' + seedText);
  const tiles = new Array(MAP_W * MAP_H).fill('#');

  // Scatter terrain region by region so each region has its own flavour.
  const flavour = [
    ['T', 'T', '.', '*'], ['.', '^', 'T', '*'], ['*', '~', '.', '#'],
    ['.', '^', 'T', '*'], ['~', '.', '*', 'T'], [':', '.', '#', 'T'],
    ['^', 'T', '.', '*'], ['.', '=', '^', '#'], ['*', '.', '%', '#'],
  ];
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const r = regionOf(x, y);
      const edge = x % REGION_W === 0 || y % REGION_H === 0;
      tiles[idx(x, y)] = edge && rng.chance(0.55) ? '#' : rng.pick(flavour[r]);
    }
  }

  // Carve the snake trail 1-2-3-6-5-4-7-8-9 through region centres: always connected.
  const centre = (r) => ({ x: (r % 3) * REGION_W + 8, y: Math.floor(r / 3) * REGION_H + 4 });
  const snake = [0, 1, 2, 5, 4, 3, 6, 7, 8];
  const carved = new Set();
  const carve = (x, y, ch = '.') => {
    if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) {
      tiles[idx(x, y)] = ch;
      if (ch !== '#') carved.add(idx(x, y));
    }
  };
  const carvePath = (a, b, ch = '.') => {
    let { x, y } = a;
    carve(x, y, ch);
    while (x !== b.x) { x += Math.sign(b.x - x); carve(x, y, ch); carve(x, y + 1, ch); }
    while (y !== b.y) { y += Math.sign(b.y - y); carve(x, y, ch); carve(x + 1, y, ch); }
  };
  for (let i = 0; i < snake.length - 1; i++) carvePath(centre(snake[i]), centre(snake[i + 1]));

  // Gear gates sit ON the snake trail, each gear placed in an earlier region:
  // ice before region 3, dark before region 6, chasm before region 5, curse before region 7.
  const gateRuns = [
    { from: centre(1), to: centre(2), ch: '~', at: 0.72 },
    { from: centre(2), to: centre(5), ch: ':', at: 0.55 },
    { from: centre(5), to: centre(4), ch: '=', at: 0.5 },
    { from: centre(3), to: centre(6), ch: '%', at: 0.55 },
  ];
  for (const g of gateRuns) {
    const gx = Math.round(g.from.x + (g.to.x - g.from.x) * g.at);
    const gy = Math.round(g.from.y + (g.to.y - g.from.y) * g.at);
    for (let d = -2; d <= 2; d++) {
      if (g.from.y === g.to.y) { carve(gx + d, gy, g.ch); carve(gx + d, gy + 1, g.ch); }
      else { carve(gx, gy + d, g.ch); carve(gx + 1, gy + d, g.ch); }
    }
    // The dangerous ground spans the whole region: a wall line with only the
    // gated tiles passable, so the right gear is the only way through.
    if (g.from.y === g.to.y) {
      const top = Math.floor(gy / REGION_H) * REGION_H;
      for (let y = top; y < top + REGION_H; y++) for (let d = -2; d <= 2; d++) {
        if (y !== gy && y !== gy + 1) tiles[idx(gx + d, y)] = '#';
      }
    } else {
      const left = Math.floor(gx / REGION_W) * REGION_W;
      for (let x = left; x < left + REGION_W; x++) for (let d = -2; d <= 2; d++) {
        if (x !== gx && x !== gx + 1) tiles[idx(x, gy + d)] = '#';
      }
    }
  }

  // A snowdrift shortcut 1<->4 starts buried; it opens when the pass changes.
  const drift = [];
  for (let y = centre(0).y; y <= centre(3).y; y++) {
    carve(centre(0).x, y, y > REGION_H - 2 && y < REGION_H + 2 ? '#' : '.');
    if (y > REGION_H - 2 && y < REGION_H + 2) drift.push({ x: centre(0).x, y });
  }

  // Region borders are mountain wall except where the carved trail crosses,
  // so a gear gate on the trail really gates the way onward.
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const border = x % REGION_W === 0 || y % REGION_H === 0 || x === MAP_W - 1 || y === MAP_H - 1;
    if (border && !carved.has(idx(x, y))) tiles[idx(x, y)] = '#';
  }

  const freeSpot = (region, avoid = []) => {
    for (let tries = 0; tries < 300; tries++) {
      const x = (region % 3) * REGION_W + rng.int(2, REGION_W - 3);
      const y = Math.floor(region / 3) * REGION_H + rng.int(1, REGION_H - 2);
      const t = tiles[idx(x, y)];
      if ((t === '.' || t === '*') && !avoid.some((a) => Math.abs(a.x - x) + Math.abs(a.y - y) < 4)) return { x, y };
    }
    return centre(region);
  };

  // Exactly one quest per seed.
  const questKind = rng.pick(['relic', 'curse', 'beast']);
  const questNames = {
    relic: 'RECOVER THE SUN RELIC',
    curse: 'BREAK THE SUMMIT CURSE',
    beast: 'DRIVE OUT THE PALE BEAST',
  };
  const questSpot = freeSpot(8);
  const gearSpots = {
    crampons: freeSpot(0, [centre(0)]),
    lantern: freeSpot(2),
    rope: freeSpot(5),
    ward: freeSpot(4),
  };
  const herbSpots = [freeSpot(1), freeSpot(4), freeSpot(7)];

  // Ordinary enemies haunt the middle regions; the beast waits at the shrine.
  const kinds = [
    { glyph: 'w', name: 'Snow Wolf', hp: 9, dmg: 3 },
    { glyph: 'b', name: 'Toll Bandit', hp: 11, dmg: 3 },
    { glyph: 'g', name: 'Crag Goat', hp: 8, dmg: 2 },
    { glyph: 'W', name: 'Pale Wraith', hp: 10, dmg: 4 },
  ];
  const enemies = [];
  for (const region of [1, 2, 3, 4, 5, 6, 7]) {
    const spot = freeSpot(region);
    const kind = kinds[rng.int(0, kinds.length - 1)];
    enemies.push({ ...kind, maxHp: kind.hp, x: spot.x, y: spot.y, region, stance: rng.pick(['charging', 'guarding', 'stalking']), id: enemies.length });
  }
  if (questKind === 'beast') {
    enemies.push({ glyph: 'B', name: 'The Pale Beast', hp: 16, maxHp: 16, dmg: 5, x: questSpot.x, y: questSpot.y, region: 8, stance: 'stalking', id: enemies.length, boss: true });
  }

  // Connect every important spot to its region centre (and the start/exit row
  // to the trail), so no seed can bury gear, quest or foe inside solid rock.
  // Gate tiles keep their glyph: the connection never punches through a gate.
  const connectSpot = (spot) => {
    const c = centre(regionOf(spot.x, spot.y));
    let { x, y } = spot;
    const step = () => { if (!GATE_GEAR[tiles[idx(x, y)]]) tiles[idx(x, y)] = '.'; };
    step();
    while (x !== c.x) { x += Math.sign(c.x - x); step(); }
    while (y !== c.y) { y += Math.sign(c.y - y); step(); }
  };
  for (const spot of [questSpot, ...Object.values(gearSpots), ...herbSpots, ...enemies]) connectSpot(spot);
  for (let x = centre(0).x - 6; x <= centre(0).x; x++) tiles[idx(x, centre(0).y)] = '.';

  const clueGear = { relic: 'crampons', curse: 'ward', beast: 'lantern' }[questKind];
  const clue = `True clue: ${{ relic: 'the Sun Relic glints', curse: 'the curse knot pulses', beast: 'the Pale Beast dens' }[questKind]}`
    + ` in Region 9 (${REGION_NAMES[8]}). Find the ${GEAR[clueGear].name} in Region ${regionOf(gearSpots[clueGear].x, gearSpots[clueGear].y) + 1} — gear opens the dangerous ground.`;

  return {
    seed: String(seedText), tiles, drift, questKind, questName: questNames[questKind],
    questSpot, gearSpots, herbSpots, enemies, clue,
    start: { x: centre(0).x - 4, y: centre(0).y },
    exit: { x: centre(0).x - 6, y: centre(0).y },
    centre,
  };
}

// The return journey: avalanche, broken bridge, new wolves — and the drift shortcut opens.
export function changePass(world) {
  const notes = [];
  for (const d of world.drift) { world.tiles[idx(d.x, d.y)] = '.'; }
  notes.push('the buried Trailhead shortcut (1<->4) is blown clear');
  // Break the 4->7 cursed bridge span: those tiles become impassable broken ground.
  let broken = 0;
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (world.tiles[idx(x, y)] === '%' && regionOf(x, y) === 6) { world.tiles[idx(x, y)] = 'X'; broken++; }
  }
  if (broken) notes.push('the cursed bridge into Thorn Hollow has snapped (X)');
  // Avalanche buries part of the Frozen Tarn trail.
  const c = world.centre(4);
  for (let d = -3; d <= 3; d++) { world.tiles[idx(c.x + d, c.y - 2)] = '#'; world.tiles[idx(c.x + d, c.y + 3)] = '*'; }
  notes.push('an avalanche has buried the north Tarn trail');
  // Avalanche snow also bridges Broken Bridge (8) up to the Frozen Tarn (5):
  // the way home is 9 -> 8 -> 5 -> 4 -> 1, not the road you came by.
  const a = world.centre(7), b = world.centre(4);
  for (let y = b.y; y <= a.y; y++) { world.tiles[idx(a.x, y)] = '*'; world.tiles[idx(a.x + 1, y)] = '.'; }
  notes.push('avalanche snow bridges Region 8 up to Region 5');
  // Fresh wolves move into regions 5 and 2 for the walk home.
  const rng = makeRng('return:' + world.seed);
  for (const region of [4, 1]) {
    const spot = { x: (region % 3) * REGION_W + rng.int(4, 11), y: Math.floor(region / 3) * REGION_H + rng.int(2, 6) };
    world.tiles[idx(spot.x, spot.y)] = '.';
    world.enemies.push({ glyph: 'w', name: 'Avalanche Wolf', hp: 9, maxHp: 9, dmg: 3, x: spot.x, y: spot.y, region, stance: 'charging', id: world.enemies.length });
  }
  notes.push('avalanche wolves now hunt Regions 5 and 2');
  return notes;
}

export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
  return world.tiles[idx(x, y)];
}
