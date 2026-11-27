// main.js — Gobble Dash: boot, game loop, state machine, input,
// collisions, scoring, particles, and the deterministic ?shot= scenes
// the screenshots are taken from. The game is a side-view auto-runner:
// the turkey runs right, the farmer chases from the left, and the
// escape runs farmyard → barn → kitchen → the woods.

import { mulberry32, hashSeed } from './rng.js';
import { GameAudio } from './audio.js';
import { buildLevel, stageAt, STAGES, TOTAL_M, TOTAL_PX, PX_PER_M } from './levels.js';
import { drawWorld, GROUND_Y, VIEW_W, VIEW_H } from './world.js';
import { drawTurkey, drawFarmer, drawHayBale, PALETTE } from './sprites.js';
import { createTurkey, updateTurkey, turkeyBox, turkeyJump, turkeyDash, turkeyUnhide, TURKEY_W } from './turkey.js';
import { createFarmer, updateFarmer, farmerCatches } from './farmer.js';
import { drawHUD, drawTitle, drawEndScreen, drawStageBanner, drawPaused } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const SHOT = params.get('shot');
const SEED = params.get('seed') ? hashSeed(params.get('seed')) : (Date.now() % 2147483647);

const audio = new GameAudio();

const game = {
  state: 'title', // title | play | paused | caught | escaped
  time: 0,
  seed: SEED,
  level: null,
  turkey: null,
  farmer: null,
  cameraX: 0,
  score: 0,
  cornScore: 0,
  corn: 0,
  feathers: 0,
  lives: 3,
  maxLives: 3,
  stageIndex: 0,
  banner: null, // {title, sub, t, dur}
  projectiles: [],
  particles: [],
  shakeT: 0,
  shakeMag: 0,
  best: 0,
  stats: null,
  input: { jump: false, dash: false, hide: false },
  keys: {},
  shotReady: false,
};

try {
  game.best = Number(window.localStorage.getItem('gobble-dash-best') || 0) || 0;
} catch (err) {
  game.best = 0;
}

function saveBest() {
  try {
    window.localStorage.setItem('gobble-dash-best', String(game.best));
  } catch (err) {
    /* storage unavailable on the hosted page — best score just does not persist */
  }
}

function distanceM() {
  return Math.max(0, game.turkey.x / PX_PER_M);
}

function currentStage() {
  return stageAt(distanceM());
}

function startRun() {
  const seed = SHOT ? game.seed : (Date.now() % 2147483647);
  game.seed = seed;
  game.level = buildLevel(seed);
  game.turkey = createTurkey();
  game.turkey.x = 0;
  game.farmer = createFarmer(-260);
  game.cameraX = -300;
  game.score = 0;
  game.cornScore = 0;
  game.corn = 0;
  game.feathers = 0;
  game.lives = 3;
  game.stageIndex = 0;
  game.projectiles = [];
  game.particles = [];
  game.shakeT = 0;
  game.state = 'play';
  game.lastHit = null;
  game.input = { jump: false, dash: false, hide: false };
  game.keys = {};
  showBanner(STAGES[0].name, STAGES[0].sub);
  audio.ensure();
  audio.startMusic();
  audio.gobble();
}

function showBanner(title, sub) {
  game.banner = { title, sub, t: 0, dur: 2.4 };
}

function loseLife(source) {
  const t = game.turkey;
  if (t.invulnerable > 0 || t.dashTime > 0 || game.state !== 'play') return;
  game.lives -= 1;
  game.lastHit = source;
  t.invulnerable = 1.6;
  game.shakeT = 0.45;
  game.shakeMag = 10;
  audio.hit();
  burstFeathers(t.x, t.y - 30, 14);
  game.farmer.x -= 280; // the farmer stumbles back after a hit
  if (game.lives <= 0) {
    endRun('caught');
  }
}

function endRun(result) {
  game.state = result;
  game.stats = {
    score: game.score,
    distanceM: distanceM(),
    corn: game.corn,
    feathers: game.feathers,
    stageName: currentStage().stage.name,
    best: Math.max(game.best, game.score),
  };
  if (game.score > game.best) {
    game.best = game.score;
    saveBest();
  }
  audio.stopMusic();
  audio.fanfare(result === 'escaped');
  if (result === 'escaped') audio.gobble();
}

function burstFeathers(x, y, n) {
  for (let i = 0; i < n; i += 1) {
    game.particles.push({
      kind: 'feather',
      x: x + (Math.random() - 0.5) * 40,
      y: y + (Math.random() - 0.5) * 30,
      vx: (Math.random() - 0.5) * 160,
      vy: -40 - Math.random() * 120,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 8,
      size: 4,
      life: 1.1,
      maxLife: 1.1,
    });
  }
}

function burstSparks(x, y, n, kind) {
  for (let i = 0; i < n; i += 1) {
    game.particles.push({
      kind: kind || 'spark',
      x,
      y,
      vx: (Math.random() - 0.5) * 220,
      vy: -60 - Math.random() * 160,
      rot: 0,
      vr: 0,
      size: 2 + Math.random() * 3,
      life: 0.5,
      maxLife: 0.5,
    });
  }
}

function burstDust(x, y) {
  game.particles.push({
    kind: 'dust', x, y, vx: -30 - Math.random() * 40, vy: -10 - Math.random() * 20,
    rot: 0, vr: 0, size: 3 + Math.random() * 3, life: 0.5, maxLife: 0.5,
  });
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function updatePlay(dt) {
  const t = game.turkey;
  const stage = currentStage().stage;
  const speed = stage.speed;

  // stage transitions
  const idx = STAGES.indexOf(stage);
  if (idx !== game.stageIndex) {
    game.stageIndex = idx;
    game.cornScore += 250;
    showBanner(stage.name, stage.sub);
    audio.fanfare(true);
  }

  // hide spot: nearest hay bale within reach while on the ground
  let hideSpot = null;
  for (const e of game.level.entities) {
    if (e.type === 'hay' && Math.abs(e.x - t.x) < 90 && t.onGround) hideSpot = e;
  }
  t.hideSpot = hideSpot;

  const jumped = updateTurkey(t, dt, speed, {
    jump: game.input.jump,
    dash: game.input.dash,
    hide: game.input.hide,
  });
  game.input.jump = false;
  game.input.dash = false;
  if (jumped === 'jumped') audio.jump();
  if (jumped === 'dashed') audio.dash();

  // farmer
  const farmerEvent = updateFarmer(game.farmer, dt, t, speed, idx, {
    throwKnife: (x, y, vx, vy) => {
      game.projectiles.push({ x, y, vx, vy, angle: 0, spin: 9 });
      audio.alarm();
    },
    alarm: (why) => {
      if (why === 'close' || why === 'spotted') audio.alarm(why);
    },
    found: () => {
      // flushed out of hiding: the turkey is exposed, the farmer lunges
      turkeyUnhide(t);
      t.hideCooldown = 1.5;
      audio.alarm();
    },
  });

  // scripted knife throws at level markers: arm the farmer's wind-up
  // and let him throw once when it expires (farmer.js). Pushing a
  // knife here as well would fire a second knife for the same marker.
  // The wind-up is also the "!" telegraph, so it stays.
  for (const e of game.level.entities) {
    if (e.type === 'knifeThrow' && !e.used && t.x > e.x - 40 && t.x < e.x + 500) {
      if (game.farmer.x > t.x - 650 && !t.hidden && t.onGround) {
        e.used = true;
        game.farmer.windup = 0.45;
        audio.alarm();
      }
    }
  }

  // camera follows the turkey
  game.cameraX = t.x - 300;

  // score from distance + pickups
  game.score = Math.floor(distanceM()) * 2 + game.cornScore;

  // entities: collisions + pickups + knife drops + oven fire
  const box = turkeyBox(t);
  const prevBottom = t.y - t.vy * dt;
  for (const e of game.level.entities) {
    const sx = e.x - game.cameraX;
    if (sx < -300 || sx > VIEW_W + 300) continue;

    if (e.type === 'corn' && !e.taken) {
      if (Math.abs(e.x - t.x) < 34 && Math.abs(e.y - (t.y - 30)) < 46) {
        e.taken = true;
        game.corn += 1;
        game.cornScore += e.golden ? 50 : 10;
        burstSparks(e.x, e.y, e.golden ? 10 : 5, 'spark');
        audio.coin(e.golden);
      }
      continue;
    }
    if (e.type === 'feather' && !e.taken) {
      if (Math.abs(e.x - t.x) < 34 && Math.abs(e.y - (t.y - 30)) < 48) {
        e.taken = true;
        game.feathers += 1;
        if (game.feathers >= 3) {
          game.feathers = 0;
          if (game.lives < game.maxLives) {
            game.lives += 1;
          } else {
            game.cornScore += 150;
          }
          audio.coin(true); // golden chime: the 1UP gets its own cue, not the stage-clear fanfare
          burstSparks(t.x, t.y - 40, 12, 'spark');
        } else {
          audio.coin(false);
        }
      }
      continue;
    }
    if (e.type === 'knifeDrop') {
      updateKnifeDrop(e, dt, t);
      if (e.state === 'falling') {
        const kb = { x: e.x - 14, y: e.fallY - 30, w: 28, h: 60 };
        if (rectsOverlap(box, kb) && t.invulnerable <= 0 && t.dashTime <= 0) loseLife('knifeDrop');
        else if (rectsOverlap(box, kb) && t.dashTime > 0) {
          e.state = 'done';
          burstSparks(e.x, e.fallY, 8, 'spark');
        }
      }
      continue;
    }
    if (e.type === 'oven') {
      const cycle = (game.time + e.phase) % e.period;
      e.fireOn = cycle < 1.0;
      e.heat = e.fireOn ? 1 : cycle > e.period - 0.45 ? (cycle - (e.period - 0.45)) / 0.45 : 0;
      const top = GROUND_Y - e.h;
      // landing on the oven is safe; the flames lick the ground in front
      if (t.vy >= 0 && prevBottom <= top + 12 && t.y >= top && Math.abs(t.x - e.x) < e.w / 2 + 16) {
        t.y = top;
        t.vy = 0;
        t.onGround = true;
      } else if (e.fireOn && Math.abs(t.x - e.x) < e.w / 2 + 10 && t.y > GROUND_Y - 70) {
        if (t.invulnerable <= 0 && t.dashTime <= 0) loseLife('oven');
      }
      if (e.fireOn && Math.random() < dt * 20) {
        game.particles.push({
          kind: 'ember', x: e.x + (Math.random() - 0.5) * e.w, y: GROUND_Y - e.h + 10,
          vx: (Math.random() - 0.5) * 30, vy: -60 - Math.random() * 60,
          rot: 0, vr: 0, size: 2 + Math.random() * 2, life: 0.7, maxLife: 0.7,
        });
      }
      continue;
    }
    if (e.type === 'fence' || e.type === 'crate' || e.type === 'pot' || e.type === 'hay') {
      const top = GROUND_Y - e.h;
      const left = e.x - e.w / 2;
      const right = e.x + e.w / 2;
      const overlapsX = t.x + TURKEY_W / 2 - 6 > left && t.x - TURKEY_W / 2 + 6 < right;
      if (!overlapsX) continue;
      if (e.type === 'hay' && t.hidden) continue; // hiding behind this bale
      // landing on top
      if (t.vy >= 0 && prevBottom <= top + 12 && t.y >= top && t.y <= top + 34) {
        t.y = top;
        t.vy = 0;
        t.onGround = true;
        continue;
      }
      // running into it
      if (t.y > top + 12) {
        if (t.dashTime > 0) {
          // dash smashes through crates, not fences — fences still hurt
          if (e.type === 'crate') {
            e.smashed = true;
            burstSparks(e.x, GROUND_Y - 30, 10, 'dust');
            continue;
          }
          if (t.invulnerable <= 0) loseLife(e.type);
        } else if (t.invulnerable <= 0) {
          loseLife(e.type);
        }
      }
      continue;
    }
  }
  // remove smashed crates
  game.level.entities = game.level.entities.filter((e) => !e.smashed);

  // projectiles
  for (const p of game.projectiles) {
    p.vy += 900 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += p.spin * dt;
    const pb = { x: p.x - 14, y: p.y - 8, w: 28, h: 16 };
    if (rectsOverlap(box, pb)) {
      if (t.dashTime > 0) {
        p.dead = true;
        burstSparks(p.x, p.y, 8, 'spark');
      } else if (t.invulnerable <= 0) {
        p.dead = true;
        loseLife('knife');
      }
    }
    if (p.y > GROUND_Y + 10 || p.x < game.cameraX - 120 || p.x > game.cameraX + VIEW_W + 200) p.dead = true;
  }
  game.projectiles = game.projectiles.filter((p) => !p.dead);

  // farmer catches the turkey
  if (farmerCatches(game.farmer, box) && t.invulnerable <= 0 && t.dashTime <= 0) {
    loseLife('farmer');
  }

  // run dust
  if (t.onGround && Math.random() < dt * 14) burstDust(t.x - 20, GROUND_Y - 2);

  // escaped?
  if (distanceM() >= TOTAL_M) {
    endRun('escaped');
    return;
  }

  // banner timer
  if (game.banner) {
    game.banner.t += dt;
    if (game.banner.t >= game.banner.dur) game.banner = null;
  }
}

function updateKnifeDrop(e, dt, t) {
  if (!e.state) e.state = 'idle';
  if (e.state === 'idle') {
    if (t.x > e.x - 560 && t.x < e.x + 40) {
      e.state = 'waiting';
      e.waitT = 0;
    }
    return;
  }
  if (e.state === 'waiting') {
    e.waitT += dt;
    if (e.waitT >= 0.55 + (e.delay || 0)) {
      e.state = 'falling';
      e.fallY = 40;
      e.fallVy = 0;
    }
    return;
  }
  if (e.state === 'falling') {
    e.fallVy += 2600 * dt;
    e.fallY += e.fallVy * dt;
    if (e.fallY >= GROUND_Y - 26) {
      e.fallY = GROUND_Y - 26;
      e.state = 'stuck';
      e.stuckT = 0;
    }
    return;
  }
  if (e.state === 'stuck') {
    e.stuckT += dt;
    if (e.stuckT > 1.4) e.state = 'done';
  }
}

function updateParticles(dt) {
  for (const pt of game.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += pt.kind === 'feather' ? -30 * dt : 160 * dt;
    pt.rot += (pt.vr || 0) * dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
}

function render() {
  ctx.save();
  if (game.shakeT > 0) {
    const s = game.shakeMag * (game.shakeT / 0.45);
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }

  const stage = (game.state === 'title' || game.state === 'escaped') ? STAGES[0] : currentStage().stage;
  const view = {
    cameraX: game.cameraX,
    time: game.time,
    stage,
    entities: (game.level ? game.level.entities : []).filter((e) => e.type !== 'knifeThrow' && e.state !== 'done' && !e.taken && !e.smashed),
    projectiles: game.projectiles,
    particles: game.particles,
  };
  drawWorld(ctx, view);

  if (game.state === 'title') {
    drawTitle(ctx, game.time, game.best);
    ctx.restore();
    return;
  }

  // farmer + turkey — not on the end screens: those paint their own
  // illustration, and the in-game pair would double up behind it
  const t = game.turkey;
  const f = game.farmer;
  if (game.state !== 'caught' && game.state !== 'escaped') {
    const turkeyScreenX = t.x - game.cameraX;
    const farmerScreenX = f.x - game.cameraX;
    const blink = t.invulnerable > 0 && Math.floor(game.time * 12) % 2 === 0;

    if (t.hidden && t.hideSpot) {
      // crouched behind the hay bale: turkey first, bale painted over it
      ctx.globalAlpha = blink ? 0.4 : 1;
      drawTurkey(ctx, turkeyScreenX - 6, GROUND_Y, { scale: 1, runPhase: 0, squash: 0.35, hidden: true });
      ctx.globalAlpha = 1;
      drawHayBale(ctx, t.hideSpot.x - game.cameraX, GROUND_Y, 1);
    } else {
      ctx.globalAlpha = blink ? 0.35 : 1;
      drawTurkey(ctx, turkeyScreenX, t.y, {
        scale: 1, runPhase: t.runPhase, squash: t.squash,
        wingFlap: t.wingFlap, blink: t.blink, hidden: false,
      });
      ctx.globalAlpha = 1;
    }
    drawFarmer(ctx, farmerScreenX, f.y, {
      scale: 1.15, runPhase: f.runPhase,
      lunging: f.state === 'LUNGE',
      searching: f.state === 'SEARCH',
    });
    // knife-throw wind-up telegraph
    if (f.windup > 0) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 30px Georgia, serif';
      ctx.fillText('!', farmerScreenX + 30, f.y - 170);
    }
  }

  if (game.state === 'play' || game.state === 'paused') {
    drawHUD(ctx, {
      score: game.score,
      distanceM: distanceM(),
      lives: game.lives,
      maxLives: game.maxLives,
      stageName: stage.name,
      dashReady: t.dashCooldown <= 0,
      dashFrac: 1 - t.dashCooldown / 1.4,
      farmerGap: t.x - f.x,
      muted: audio.muted,
      feathers: game.feathers,
    });
    if (game.banner) {
      drawStageBanner(ctx, game.banner.title, game.banner.sub, game.banner.t / game.banner.dur);
    }
    if (game.state === 'paused') drawPaused(ctx);
  }

  if (game.state === 'caught' || game.state === 'escaped') {
    drawEndScreen(ctx, game.state, game.stats, game.time);
  }
  ctx.restore();
}

let last = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  const now = ts / 1000;
  let dt = last ? now - last : 0.016;
  last = now;
  dt = Math.min(0.033, Math.max(0.001, dt));
  game.time += dt;
  if (game.shakeT > 0) game.shakeT -= dt;

  if (game.state === 'play' && !SHOT && !window.__simLock) updatePlay(dt);
  updateParticles(dt);
  render();

  if (SHOT && !game.shotReady) {
    // deterministic scenes settle a few frames, then signal the harness
    game.shotReady = true;
    window.__shotReady = true;
  }
}

// --- input: keyboard + mouse, one set of verbs ---
function pressStart() {
  if (game.state === 'title' || game.state === 'caught' || game.state === 'escaped') {
    startRun();
  }
}

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  game.keys[e.code] = true;
  audio.ensure();
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    if (game.state === 'play') game.input.jump = true;
    else pressStart();
  }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyX') {
    if (game.state === 'play') game.input.dash = true;
  }
  if (e.code === 'ArrowDown' || e.code === 'KeyS') game.input.hide = true;
  if (e.code === 'Enter') pressStart();
  if (e.code === 'KeyR' && (game.state === 'caught' || game.state === 'escaped' || game.state === 'play')) startRun();
  if (e.code === 'KeyM') audio.toggleMute();
  if (e.code === 'KeyP' && game.state === 'play') game.state = 'paused';
  else if (e.code === 'KeyP' && game.state === 'paused') game.state = 'play';
});

window.addEventListener('keyup', (e) => {
  game.keys[e.code] = false;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') game.input.hide = false;
});

canvas.addEventListener('pointerdown', (e) => {
  audio.ensure();
  if (game.state === 'play') {
    // click high = jump, click low = hide; simple and mouse-friendly
    const rect = canvas.getBoundingClientRect();
    const y = (e.clientY - rect.top) * (VIEW_H / rect.height);
    if (y > VIEW_H - 140) game.input.hide = true;
    else game.input.jump = true;
  } else {
    pressStart();
  }
});
canvas.addEventListener('pointerup', () => {
  game.input.hide = false;
});

// --- deterministic screenshot scenes (?shot=title|farm|kitchen|escaped|caught) ---
function setupShot() {
  const rng = mulberry32(game.seed);
  if (SHOT === 'title') {
    game.state = 'title';
    game.level = buildLevel(game.seed);
    game.cameraX = 0;
    return;
  }
  if (SHOT === 'escaped' || SHOT === 'caught') {
    game.level = buildLevel(game.seed);
    game.turkey = createTurkey();
    game.turkey.x = SHOT === 'escaped' ? TOTAL_PX : TOTAL_PX - 100;
    game.farmer = createFarmer(game.turkey.x - (SHOT === 'escaped' ? 900 : 60));
    // escaped: the backdrop is the farmyard/woods the turkey ran to,
    // not the kitchen it escaped from
    game.cameraX = SHOT === 'escaped' ? 800 : game.turkey.x - 300;
    game.score = SHOT === 'escaped' ? 6840 : 2310;
    game.corn = SHOT === 'escaped' ? 47 : 18;
    game.feathers = SHOT === 'escaped' ? 2 : 1;
    game.lives = SHOT === 'escaped' ? 2 : 0;
    game.state = SHOT;
    game.stats = {
      score: game.score,
      distanceM: distanceM(),
      corn: game.corn,
      feathers: game.feathers,
      stageName: currentStage().stage.name,
      best: Math.max(game.best, game.score),
    };
    return;
  }
  // play scenes: farm (stage 1 chase) or kitchen (stage 3 oven + knives)
  game.level = buildLevel(game.seed);
  game.turkey = createTurkey();
  game.farmer = createFarmer(0);
  if (SHOT === 'kitchen') {
    game.turkey.x = 1500 * PX_PER_M + 600;
    game.stageIndex = 2;
    game.score = 4860;
    game.corn = 31;
    // the flaming oven, posed centre-right in frame with its fire on,
    // and a knife mid-fall beside it
    const oven = game.level.entities.find((e) => e.type === 'oven' && e.x > game.turkey.x + 100 && e.x < game.turkey.x + 900);
    if (oven) {
      oven.x = game.turkey.x + 380;
      oven.phase = 0;
      oven.period = 2.4;
      oven.fireOn = true; // shot mode freezes the sim, so pose the flames by hand
      oven.heat = 1;
    }
    const drop = game.level.entities.find((e) => e.type === 'knifeDrop' && e.x > game.turkey.x + 150 && e.x < game.turkey.x + 2000);
    if (drop) {
      drop.x = game.turkey.x + 520;
      drop.state = 'falling';
      drop.fallY = 220;
      drop.fallVy = 500;
    }
    game.farmer.x = game.turkey.x - 170;
    game.farmer.state = 'LUNGE';
    game.farmer.stateT = 0.45;
    game.turkey.y = GROUND_Y - 110;
    game.turkey.vy = -260;
    game.turkey.onGround = false;
    game.turkey.wingFlap = 0.8;
  } else {
    // farm: mid-chase, turkey jumping a fence, farmer close behind
    game.turkey.x = 380 * PX_PER_M;
    game.stageIndex = 0;
    game.score = 1240;
    game.corn = 12;
    game.turkey.y = GROUND_Y - 95;
    game.turkey.vy = -180;
    game.turkey.onGround = false;
    game.turkey.wingFlap = 0.7;
    game.farmer.x = game.turkey.x - 190;
    game.farmer.state = 'CHASE';
    const fence = game.level.entities.find((e) => e.type === 'fence' && e.x > game.turkey.x && e.x < game.turkey.x + 200);
    if (fence) fence.x = game.turkey.x + 90;
  }
  game.cameraX = game.turkey.x - 300;
  game.state = 'play';
  game.lives = 3;
  game.feathers = 2;
  // let the scene breathe for a second of simulated time so particles,
  // flames and poses settle — deterministic because the seed is fixed
  for (let i = 0; i < 45; i += 1) {
    game.time += 1 / 45;
    updateParticles(1 / 45);
  }
  game.state = 'play';
}

// play-test / harness hooks
window.__game = game;
window.__shotReady = false;
// Deterministic single-step: advance the simulation by dt seconds and
// render once. Lets a harness play minutes of game time in seconds,
// without depending on the display's frame rate.
window.__step = function stepGame(dt) {
  dt = Math.min(0.033, Math.max(0.001, dt)); // same clamp as the rAF loop: a harness must not tunnel physics
  game.time += dt;
  if (game.shakeT > 0) game.shakeT -= dt;
  if (game.state === 'play') updatePlay(dt);
  updateParticles(dt);
  render();
};
// Simulation-only step (no render): fast-forward the logic for
// play-testing. Set window.__simLock = true first so the rAF loop
// does not simulate the same time twice.
window.__sim = function simGame(dt) {
  dt = Math.min(0.033, Math.max(0.001, dt)); // same clamp as the rAF loop: a harness must not tunnel physics
  game.time += dt;
  if (game.shakeT > 0) game.shakeT -= dt;
  if (game.state === 'play') updatePlay(dt);
  updateParticles(dt);
};

if (SHOT) {
  setupShot();
  // render a few frames, then signal readiness
  for (let i = 0; i < 3; i += 1) render();
  window.__shotReady = true;
  game.shotReady = true;
}
requestAnimationFrame(loop);
