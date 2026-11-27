// world.js — paints the farmyard, the barn and the kitchen: layered
// parallax, textured ground, stage scenery, and every entity the spawner
// placed. The palette stays one warm autumn mood across all three stages;
// only the light and the props change.
//
// PERFORMANCE: the expensive painting (sky, sun, hills, plank walls,
// kitchen tiles, lanterns) is baked once per stage into offscreen
// canvases. Per frame the game only blits those, draws the scrolling
// ground strip, the entities in view, the characters and the HUD —
// software rendering (headless Chrome / swiftshader) stays playable.

import { PALETTE, drawFence, drawHayBale, drawCrate, drawOven, drawKnife, drawCorn, drawFeatherPickup, drawWoodPlanks, drawGrassTufts } from './sprites.js';
import { stageAt, PX_PER_M } from './levels.js';

export const GROUND_Y = 620;
export const VIEW_W = 1280;
export const VIEW_H = 720;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// --- static background, baked once per stage ---

const staticBgCache = {};

function bakeStaticBg(stage) {
  if (staticBgCache[stage.id]) return staticBgCache[stage.id];
  const c = makeCanvas(VIEW_W, VIEW_H);
  const ctx = c.getContext('2d');

  // sky
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  g.addColorStop(0, stage.sky[0]);
  g.addColorStop(0.55, stage.sky[1]);
  g.addColorStop(1, stage.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 4);

  if (stage.id === 'farmyard') {
    // low sun + glow, baked
    const sx = 1050;
    const sy = 150;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 150);
    glow.addColorStop(0, 'rgba(255,220,140,0.9)');
    glow.addColorStop(0.4, 'rgba(255,170,60,0.35)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 160, sy - 160, 320, 320);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(sx, sy, 44, 0, Math.PI * 2);
    ctx.fill();
    // far hills barely move (0.15x) — bake them into the static layer
    ctx.fillStyle = stage.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let sx2 = 0; sx2 <= VIEW_W; sx2 += 20) {
      const y = 520 + Math.sin(sx2 * 0.004 + 1.7) * 46 + Math.sin(sx2 * 0.011 + 3.4) * 23;
      ctx.lineTo(sx2, y);
    }
    ctx.lineTo(VIEW_W, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  if (stage.id === 'barn') {
    // plank wall + top shade + hanging lanterns (baked, no flicker)
    drawWoodPlanks(ctx, 0, 0, VIEW_W, GROUND_Y, '#4a3423', '#33230f', true);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, 0, VIEW_W, 90);
    for (let i = 0; i < 3; i += 1) {
      const lx = 260 + i * 380;
      const glow = ctx.createRadialGradient(lx, 150, 4, lx, 150, 120);
      glow.addColorStop(0, 'rgba(255,200,90,0.4)');
      glow.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 130, 20, 260, 260);
      ctx.strokeStyle = '#1a1208';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lx, 60);
      ctx.lineTo(lx, 132);
      ctx.stroke();
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.roundRect(lx - 12, 130, 24, 30, 6);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.fillRect(lx - 7, 136, 14, 18);
    }
  }

  if (stage.id === 'kitchen') {
    // tiled wall + window + hanging pans + background ovens
    const tile = 46;
    for (let ty = 0; ty < GROUND_Y; ty += tile) {
      for (let tx = 0; tx < VIEW_W + tile; tx += tile) {
        const off = (Math.floor(ty / tile) % 2) * (tile / 2);
        ctx.fillStyle = ((Math.floor(tx / tile) + Math.floor(ty / tile)) % 2 === 0) ? '#7a4a3a' : '#8a5a44';
        ctx.fillRect(tx + off - tile, ty, tile - 2, tile - 2);
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 0, VIEW_W, 70);
    // window with night sky
    ctx.fillStyle = '#1e2a4a';
    ctx.beginPath();
    ctx.roundRect(880, 90, 220, 150, 10);
    ctx.fill();
    ctx.strokeStyle = '#d9c9a8';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(990, 90);
    ctx.lineTo(990, 240);
    ctx.moveTo(880, 165);
    ctx.lineTo(1100, 165);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(950, 130, 18, 0, Math.PI * 2);
    ctx.fill();
    // hanging pans
    for (let i = 0; i < 4; i += 1) {
      const px = 180 + i * 90;
      ctx.strokeStyle = '#2c2f36';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, 70);
      ctx.lineTo(px, 110);
      ctx.stroke();
      ctx.fillStyle = '#3c4048';
      ctx.beginPath();
      ctx.arc(px, 132, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#565d68';
      ctx.beginPath();
      ctx.arc(px, 132, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    // more hanging utensils: spatulas and ladles
    for (let i = 0; i < 3; i += 1) {
      const ux = 560 + i * 70;
      ctx.strokeStyle = '#2c2f36';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ux, 70);
      ctx.lineTo(ux, 130);
      ctx.stroke();
      ctx.fillStyle = '#8a6a3a';
      ctx.beginPath();
      ctx.roundRect(ux - 10, 130, 20, 34, 6);
      ctx.fill();
      ctx.fillStyle = '#c8ccd2';
      ctx.beginPath();
      ctx.arc(ux, 176, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    // wall clock
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(700, 200, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3c4048';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(700, 200);
    ctx.lineTo(700, 178);
    ctx.moveTo(700, 200);
    ctx.lineTo(716, 206);
    ctx.stroke();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(700, 200, 3, 0, Math.PI * 2);
    ctx.fill();
    // shelf with jars and plates — fills the middle band
    ctx.fillStyle = '#5f3a1c';
    ctx.fillRect(120, 316, 500, 12);
    ctx.fillStyle = '#7d4f27';
    ctx.fillRect(120, 308, 500, 8);
    const jarColors = ['#c65a2e', '#2e7f7a', '#d9a441', '#7a4a6b', '#e8b88a'];
    for (let i = 0; i < 5; i += 1) {
      const jx = 150 + i * 92;
      ctx.fillStyle = jarColors[i];
      ctx.beginPath();
      ctx.roundRect(jx, 258, 44, 50, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(jx + 6, 264, 8, 38);
      ctx.fillStyle = '#3c4048';
      ctx.fillRect(jx + 8, 250, 28, 10);
    }
    // framed pie poster on the right wall
    ctx.fillStyle = '#d9c9a8';
    ctx.fillRect(1150, 300, 90, 110);
    ctx.fillStyle = '#7a4a3a';
    ctx.fillRect(1158, 308, 74, 94);
    ctx.fillStyle = '#e8b83c';
    ctx.beginPath();
    ctx.arc(1195, 348, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c65a2e';
    ctx.beginPath();
    ctx.arc(1195, 348, 22, Math.PI, 0);
    ctx.fill();
    // background ovens (scenery, not hazards)
    for (let i = 0; i < 2; i += 1) {
      const ox = 60 + i * 900;
      ctx.fillStyle = 'rgba(40,36,44,0.85)';
      ctx.beginPath();
      ctx.roundRect(ox, 380, 190, 240, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,122,26,0.28)';
      ctx.beginPath();
      ctx.roundRect(ox + 24, 430, 142, 90, 6);
      ctx.fill();
    }
  }

  staticBgCache[stage.id] = c;
  return c;
}

// --- parallax strips, baked once, tiled per frame ---

const stripCache = {};

function bakeHillStrip(color, baseY, amp, seedOff) {
  const key = `hill-${color}-${baseY}-${amp}-${seedOff}`;
  if (stripCache[key]) return stripCache[key];
  const c = makeCanvas(2560, VIEW_H);
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  for (let sx = 0; sx <= 2560; sx += 20) {
    const y = baseY + Math.sin(sx * 0.004 + seedOff) * amp + Math.sin(sx * 0.011 + seedOff * 2) * amp * 0.5;
    ctx.lineTo(sx, y);
  }
  ctx.lineTo(2560, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  stripCache[key] = c;
  return c;
}

function bakeFarmSceneryStrip() {
  const key = 'farm-scenery';
  if (stripCache[key]) return stripCache[key];
  const c = makeCanvas(2560, VIEW_H);
  const ctx = c.getContext('2d');
  // distant barn silhouette
  ctx.fillStyle = '#4a2438';
  ctx.fillRect(900, 430, 180, 130);
  ctx.beginPath();
  ctx.moveTo(888, 432);
  ctx.lineTo(990, 360);
  ctx.lineTo(1092, 432);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2a541';
  ctx.fillRect(978, 480, 24, 40);
  // trees
  for (let i = 0; i < 6; i += 1) {
    const tx = i * 430 + 60;
    ctx.fillStyle = '#3a2a3a';
    ctx.fillRect(tx - 4, 470, 8, 90);
    ctx.beginPath();
    ctx.arc(tx, 440, 46, 0, Math.PI * 2);
    ctx.arc(tx - 30, 460, 30, 0, Math.PI * 2);
    ctx.arc(tx + 30, 460, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  stripCache[key] = c;
  return c;
}

function bakeBarnBeamsStrip() {
  const key = 'barn-beams';
  if (stripCache[key]) return stripCache[key];
  const c = makeCanvas(1600, VIEW_H);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2e1f10';
  for (let i = 0; i < 5; i += 1) {
    const bx = i * 320;
    ctx.save();
    ctx.translate(bx, 0);
    ctx.rotate(0.5);
    ctx.fillRect(-14, -40, 28, 260);
    ctx.restore();
  }
  stripCache[key] = c;
  return c;
}

function drawStrip(ctx, strip, cameraX, factor) {
  // Sample only the visible 1280 px window of the strip (9-arg drawImage):
  // a full 2560 px blit per strip per frame is what made software
  // rendering crawl. Wrap with a second draw only when the window straddles
  // the strip's end.
  const w = strip.width;
  let off = Math.floor(cameraX * factor) % w;
  if (off < 0) off += w;
  if (off + VIEW_W <= w) {
    ctx.drawImage(strip, off, 0, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
  } else {
    const first = w - off;
    ctx.drawImage(strip, off, 0, first, VIEW_H, 0, 0, first, VIEW_H);
    ctx.drawImage(strip, 0, 0, VIEW_W - first, VIEW_H, first, 0, VIEW_W - first, VIEW_H);
  }
}

function drawLeaves(ctx, cameraX, time) {
  ctx.fillStyle = 'rgba(242,165,65,0.8)';
  for (let i = 0; i < 14; i += 1) {
    const lx = ((i * 173 - cameraX * 0.85 + time * 30) % 1400 + 1400) % 1400 - 60;
    const ly = 120 + ((i * 97) % 380) + Math.sin(time * 1.4 + i) * 14;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(time * 0.8 + i);
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
  // birds crossing the dusk sky
  ctx.strokeStyle = 'rgba(30,16,30,0.75)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i += 1) {
    const bx = ((i * 520 - cameraX * 0.2 + time * 46) % 1500 + 1500) % 1500 - 100;
    const by = 90 + i * 46 + Math.sin(time * 0.9 + i * 2) * 8;
    const flap = Math.sin(time * 7 + i * 3) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap);
    ctx.quadraticCurveTo(bx, by - 3, bx, by);
    ctx.quadraticCurveTo(bx, by - 3, bx + 9, by + flap);
    ctx.stroke();
  }
}

function drawGround(ctx, stage, cameraX) {
  // dirt strip + grass/tile top, textured
  ctx.fillStyle = stage.dirt;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 16; i += 1) {
    const px = ((i * 197 - cameraX) % 1400 + 1400) % 1400 - 60;
    ctx.fillRect(px, GROUND_Y + 18 + ((i * 53) % 70), 26, 5);
  }
  ctx.fillStyle = stage.ground;
  ctx.fillRect(0, GROUND_Y - 6, VIEW_W, 12);
  ctx.fillStyle = stage.groundDark;
  ctx.fillRect(0, GROUND_Y + 4, VIEW_W, 4);
  if (stage.id !== 'kitchen') {
    drawGrassTufts(ctx, 0, GROUND_Y - 4, VIEW_W, null);
  } else {
    // checkered kitchen floor
    for (let tx = 0; tx < VIEW_W; tx += 40) {
      const off = Math.floor((tx - cameraX) / 40) % 2 === 0;
      ctx.fillStyle = off ? '#c9b18a' : '#a8895f';
      ctx.fillRect(tx, GROUND_Y + 12, 40, VIEW_H - GROUND_Y - 12);
    }
  }
  if (stage.id === 'barn') {
    // hay scattered on the floor
    ctx.fillStyle = '#8a6a2a';
    for (let i = 0; i < 10; i += 1) {
      const hx = ((i * 211 - cameraX) % 1400 + 1400) % 1400 - 60;
      ctx.beginPath();
      ctx.ellipse(hx, GROUND_Y - 4, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawWorld(ctx, view) {
  const { cameraX, time, stage, entities, projectiles, particles } = view;
  ctx.drawImage(bakeStaticBg(stage), 0, 0);
  if (stage.id === 'farmyard') {
    drawStrip(ctx, bakeHillStrip(stage.hillNear, 560, 34, 4.2), cameraX, 0.35);
    drawStrip(ctx, bakeFarmSceneryStrip(), cameraX, 0.6);
    drawLeaves(ctx, cameraX, time);
  }
  if (stage.id === 'barn') {
    drawStrip(ctx, bakeBarnBeamsStrip(), cameraX, 0.3);
  }
  drawGround(ctx, stage, cameraX);

  // entities, back to front
  for (const e of entities) {
    const sx = e.x - cameraX;
    if (sx < -260 || sx > VIEW_W + 260) continue;
    if (e.type === 'fence') drawFence(ctx, sx, GROUND_Y, e.w);
    else if (e.type === 'hay') drawHayBale(ctx, sx, GROUND_Y, 1);
    else if (e.type === 'crate') drawCrate(ctx, sx, GROUND_Y, e.w);
    else if (e.type === 'oven') drawOven(ctx, sx, GROUND_Y, e.w, e.fireOn, e.heat || 0);
    else if (e.type === 'pot') drawPot(ctx, sx, GROUND_Y);
    else if (e.type === 'knifeDrop') drawKnifeDrop(ctx, sx, e);
    else if (e.type === 'corn') drawCorn(ctx, sx, e.y, e.golden, Math.sin(time * 3 + e.x) * 4);
    else if (e.type === 'feather') drawFeatherPickup(ctx, sx, e.y, Math.sin(time * 2.4 + e.x) * 5);
  }

  // thrown / falling knives in flight
  for (const p of projectiles) {
    const sx = p.x - cameraX;
    if (sx < -80 || sx > VIEW_W + 80) continue;
    drawKnife(ctx, sx, p.y, p.angle, 1);
  }

  // particles: dust, feathers, embers, sparks
  for (const pt of particles) {
    const sx = pt.x - cameraX;
    if (sx < -20 || sx > VIEW_W + 20) continue;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    if (pt.kind === 'feather') {
      ctx.fillStyle = '#e8c37a';
      ctx.save();
      ctx.translate(sx, pt.y);
      ctx.rotate(pt.rot);
      ctx.fillRect(-5, -2, 10, 4);
      ctx.restore();
    } else if (pt.kind === 'ember') {
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.arc(sx, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'spark') {
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(sx, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#d9c9a8';
      ctx.beginPath();
      ctx.arc(sx, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawPot(ctx, x, groundY) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.fillStyle = '#3c4048';
  ctx.beginPath();
  ctx.ellipse(0, -16, 28, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#565d68';
  ctx.beginPath();
  ctx.ellipse(0, -30, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.arc(0, -34, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKnifeDrop(ctx, sx, e) {
  // telegraph shadow + glint while waiting, then the falling blade
  if (e.state === 'waiting') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(sx, GROUND_Y - 2, 26, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('!', sx - 5, 120 + Math.sin(e.waitT * 10) * 4);
    return;
  }
  if (e.state === 'falling' || e.state === 'stuck') {
    const y = e.state === 'stuck' ? GROUND_Y - 26 : e.fallY;
    drawKnife(ctx, sx, y, Math.PI / 2 + 0.15, 1.15);
    if (e.state === 'stuck') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(sx, GROUND_Y - 2, 20, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function stageProgress(distanceM) {
  const { stage, stageStartM } = stageAt(distanceM);
  const inStage = (distanceM - stageStartM) / stage.lengthM;
  return { stage, inStage };
}
