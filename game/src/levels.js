// levels.js — the three stages of the escape (farmyard → barn → kitchen)
// and the deterministic hazard spawner. One metre is 30 px of world;
// the whole escape is 2,100 m, about three minutes at full tilt.

import { mulberry32, rangeRandom } from './rng.js';

export const PX_PER_M = 30;

export const STAGES = [
  {
    id: 'farmyard',
    name: 'THE FARMYARD',
    sub: 'Dawn — the farmer is up, and you are dinner.',
    startM: 0,
    lengthM: 800,
    speed: 300,
    sky: ['#3a2358', '#c65a2e', '#f2a541'],
    hillFar: '#7a4a6b',
    hillNear: '#5d3a4e',
    ground: '#7a8c3f',
    groundDark: '#5c6e2f',
    dirt: '#8a5a33',
    accent: '#e0a83c',
    hazards: ['fence', 'hay', 'corn', 'knifeThrow'],
    hazardGap: [420, 620],
  },
  {
    id: 'barn',
    name: 'THE BARN',
    sub: 'Dark, dusty, and full of sharp things.',
    startM: 800,
    lengthM: 650,
    speed: 350,
    sky: ['#241a2e', '#6e2e1e', '#8a5a2e'],
    hillFar: '#4a2a3a',
    hillNear: '#3a2230',
    ground: '#6e5a33',
    groundDark: '#54432a',
    dirt: '#5f4630',
    accent: '#d9a441',
    hazards: ['crate', 'hay', 'knifeDrop', 'corn', 'knifeThrow'],
    hazardGap: [380, 560],
  },
  {
    id: 'kitchen',
    name: 'THE KITCHEN',
    sub: 'The oven is lit. The knife block is empty. RUN.',
    startM: 1450,
    lengthM: 650,
    speed: 400,
    sky: ['#1e1426', '#7a2e1e', '#b8452e'],
    hillFar: '#3a2230',
    hillNear: '#2e1a26',
    ground: '#8a6a4a',
    groundDark: '#6e5238',
    dirt: '#7a5a3a',
    accent: '#ff7a1a',
    hazards: ['oven', 'pot', 'knifeDrop', 'corn', 'knifeThrow', 'crate'],
    hazardGap: [360, 540],
  },
];

export const TOTAL_M = STAGES.reduce((sum, s) => sum + s.lengthM, 0);
export const TOTAL_PX = TOTAL_M * PX_PER_M;

export function stageAt(distanceM) {
  let acc = 0;
  for (const s of STAGES) {
    if (distanceM < acc + s.lengthM) return { stage: s, stageStartM: acc };
    acc += s.lengthM;
  }
  return { stage: STAGES[STAGES.length - 1], stageStartM: acc - STAGES[STAGES.length - 1].lengthM };
}

// Build the whole level from a seed: every obstacle, pickup and hazard.
// Entities are plain data; main.js turns them into live objects.
export function buildLevel(seed) {
  const rng = mulberry32(seed);
  const entities = [];
  let x = 500; // first 500 px are a safe runway
  let featherCount = 0;

  while (x < TOTAL_PX - 900) {
    const m = x / PX_PER_M;
    const { stage } = stageAt(m);
    const kind = stage.hazards[Math.floor(rng() * stage.hazards.length)];

    if (kind === 'fence') {
      entities.push({ type: 'fence', x, w: 46, h: 64 });
      maybeCornRow(entities, rng, x + 130, 1);
    } else if (kind === 'crate') {
      const stacked = rng() < 0.3;
      entities.push({ type: 'crate', x, w: 54, h: stacked ? 108 : 54 });
      maybeCornRow(entities, rng, x + 140, 1);
    } else if (kind === 'hay') {
      entities.push({ type: 'hay', x, w: 84, h: 56, hide: true });
      if (rng() < 0.5) maybeCornRow(entities, rng, x + 150, 1);
    } else if (kind === 'oven') {
      entities.push({ type: 'oven', x, w: 130, h: 96, period: rangeRandom(rng, 2.0, 2.8), phase: rng() * 2 });
      maybeCornRow(entities, rng, x + 190, 1);
    } else if (kind === 'pot') {
      entities.push({ type: 'pot', x, w: 52, h: 40 });
      maybeCornRow(entities, rng, x + 120, 1);
    } else if (kind === 'knifeDrop') {
      entities.push({ type: 'knifeDrop', x: x + 60, w: 30, h: 90, delay: rangeRandom(rng, 0.2, 0.6) });
      maybeCornRow(entities, rng, x + 170, 0);
    } else if (kind === 'knifeThrow') {
      entities.push({ type: 'knifeThrow', x: x + 40 });
      maybeCornRow(entities, rng, x + 160, 1);
    } else if (kind === 'corn') {
      cornArc(entities, x, rng);
    }

    // A feather every ~450 m: three feathers = one extra heart.
    if (m - featherCount * 450 > 450) {
      featherCount += 1;
      entities.push({ type: 'feather', x: x + 240, y: 420 });
    }

    const gap = rangeRandom(rng, stage.hazardGap[0], stage.hazardGap[1]);
    x += gap + 120;
  }

  return { entities, totalPx: TOTAL_PX };
}

function maybeCornRow(entities, rng, x, chance) {
  if (rng() > 0.55 * chance + 0.25) return;
  const golden = rng() < 0.12;
  const n = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i += 1) {
    entities.push({ type: 'corn', x: x + i * 44, y: 575, golden: golden && i === 1 });
  }
}

function cornArc(entities, x, rng) {
  const golden = rng() < 0.15;
  const heights = [575, 500, 460, 500, 575];
  for (let i = 0; i < heights.length; i += 1) {
    entities.push({ type: 'corn', x: x + i * 46, y: heights[i], golden: golden && i === 2 });
  }
}
