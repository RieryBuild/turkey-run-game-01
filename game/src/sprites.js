// sprites.js — every character and prop is drawn procedurally on canvas:
// rounded multi-part figures with squash-and-stretch, never flat boxes.
// One coherent autumn palette: amber, rust, cream, teal accents.

export const PALETTE = {
  skyTop: '#2e1a4f',
  skyMid: '#b8452e',
  skyLow: '#f2a541',
  hillFar: '#7a4a6b',
  hillNear: '#5d3a4e',
  grass: '#7a8c3f',
  grassDark: '#5c6e2f',
  dirt: '#8a5a33',
  wood: '#7d4f27',
  woodDark: '#5f3a1c',
  hay: '#e0a83c',
  hayDark: '#b57f22',
  cream: '#fff3d6',
  rust: '#c65a2e',
  teal: '#2e7f7a',
  turkeyBody: '#8a5a2b',
  turkeyDark: '#5f3a17',
  turkeyLight: '#c98d4b',
  feather: '#6e4520',
  farmerShirt: '#b03a2e',
  farmerOveralls: '#3e5c8a',
  farmerSkin: '#e8b88a',
  farmerHat: '#d9a441',
  ovenSteel: '#9aa3ad',
  ovenDark: '#4a4f57',
  fire: '#ff7a1a',
  knifeSteel: '#d7dee6',
};

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// --- textures (painted once per frame region, cheap procedural detail) ---

export function drawWoodPlanks(ctx, x, y, w, h, base, dark, horizontal) {
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2;
  const step = 26;
  if (horizontal) {
    for (let yy = y + step; yy < y + h; yy += step) {
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x + w, yy);
      ctx.stroke();
    }
  } else {
    for (let xx = x + step; xx < x + w; xx += step) {
      ctx.beginPath();
      ctx.moveTo(xx, y);
      ctx.lineTo(xx, y + h);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < w * h / 2600; i += 1) {
    const gx = x + ((i * 67) % Math.max(1, w));
    const gy = y + ((i * 131) % Math.max(1, h));
    ctx.fillRect(gx, gy, 3, 2);
  }
}

export function drawGrassTufts(ctx, x, y, w, rng) {
  ctx.strokeStyle = PALETTE.grassDark;
  ctx.lineWidth = 2;
  for (let i = 0; i < w / 14; i += 1) {
    const gx = x + i * 14 + (rng ? rng() * 6 : 3);
    const hgt = 7 + (rng ? rng() * 7 : 4);
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx - 3, y - hgt);
    ctx.moveTo(gx + 2, y);
    ctx.lineTo(gx + 4, y - hgt * 0.8);
    ctx.stroke();
  }
}

// --- the turkey: round body, fanned tail, flapping wings, running legs ---

export function drawTurkey(ctx, x, y, opts) {
  const o = opts || {};
  const scale = o.scale || 1;
  const runPhase = o.runPhase || 0;
  const squash = o.squash || 0; // -0.2..0.25, squash & stretch on jump/land
  const wingFlap = o.wingFlap || 0; // 0..1, wing raised while jumping
  const hidden = !!o.hidden;
  const facing = o.facing || 1;
  const blink = o.blink || 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale * (1 + squash * 0.4), scale * (1 - squash * 0.5));
  if (hidden) ctx.globalAlpha = 0.92;

  const legSwing = Math.sin(runPhase) * 10;
  const legSwing2 = Math.sin(runPhase + Math.PI) * 10;

  // tail fan — layered feathers behind the body
  for (let i = -2; i <= 2; i += 1) {
    const ang = -Math.PI / 2 + i * 0.42;
    const tx = Math.cos(ang) * 34;
    const ty = Math.sin(ang) * 30 - 6;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(ang + Math.PI / 2);
    ellipse(ctx, 0, 0, 8, 20, i % 2 === 0 ? PALETTE.feather : '#7d5326');
    ellipse(ctx, 0, -12, 4, 7, '#e8c37a');
    ctx.restore();
  }

  // legs — separate tapered legs, mid-stride
  ctx.strokeStyle = '#d98a2b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.lineTo(-6 + legSwing * 0.6, 30);
  ctx.moveTo(6, 12);
  ctx.lineTo(6 + legSwing2 * 0.6, 30);
  ctx.stroke();
  // feet
  ctx.fillStyle = '#e8a83c';
  ctx.fillRect(-10 + legSwing * 0.6, 28, 9, 4);
  ctx.fillRect(2 + legSwing2 * 0.6, 28, 9, 4);

  // body — big round ellipse with belly patch
  const bodyGrad = ctx.createRadialGradient(-8, -14, 6, 0, 0, 34);
  bodyGrad.addColorStop(0, PALETTE.turkeyLight);
  bodyGrad.addColorStop(0.55, PALETTE.turkeyBody);
  bodyGrad.addColorStop(1, PALETTE.turkeyDark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, -6, 30, 26, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ellipse(ctx, 2, 4, 20, 14, '#a9713a'); // belly
  // body feather scallops
  ctx.fillStyle = 'rgba(94,58,23,0.55)';
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.ellipse(-18 + i * 9, -2 + (i % 2) * 6, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // wing — raised when flapping, tucked while running
  ctx.save();
  ctx.translate(-4, -10);
  ctx.rotate(-0.5 - wingFlap * 1.1 + Math.sin(runPhase * 2) * 0.12);
  ellipse(ctx, -12, 0, 17, 9, PALETTE.feather);
  ellipse(ctx, -20, 2, 9, 5, PALETTE.turkeyDark);
  ctx.restore();

  // neck + head
  ctx.fillStyle = PALETTE.turkeyBody;
  ctx.beginPath();
  ctx.ellipse(20, -28, 9, 14, 0.25, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, 26, -42, 12, '#9c6a35'); // head
  // snood + wattle (the red bits)
  ctx.fillStyle = '#c0392b';
  ellipse(ctx, 30, -34, 3, 7, '#c0392b');
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath();
  ctx.ellipse(24, -30, 4, 6, 0.3, 0, Math.PI * 2);
  ctx.fill();
  // beak
  ctx.fillStyle = '#e8a83c';
  ctx.beginPath();
  ctx.moveTo(34, -46);
  ctx.lineTo(46, -41);
  ctx.lineTo(34, -37);
  ctx.closePath();
  ctx.fill();
  // eye (blinks)
  if (blink < 0.85) {
    circle(ctx, 28, -45, 3.4, '#fff');
    circle(ctx, 29, -45, 1.8, '#1a1a1a');
  } else {
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(25, -45);
    ctx.lineTo(31, -45);
    ctx.stroke();
  }
  ctx.restore();
}

// --- the farmer: straw hat, red shirt, blue overalls, pitchfork ---

export function drawFarmer(ctx, x, y, opts) {
  const o = opts || {};
  const scale = o.scale || 1;
  const runPhase = o.runPhase || 0;
  const lunging = !!o.lunging;
  const searching = !!o.searching;
  const facing = o.facing || 1;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);
  if (lunging) ctx.rotate(0.12);

  const legSwing = Math.sin(runPhase) * 12;
  const legSwing2 = Math.sin(runPhase + Math.PI) * 12;

  // legs — overalls, separate tapered legs mid-stride
  ctx.strokeStyle = PALETTE.farmerOveralls;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, -34);
  ctx.lineTo(-7 + legSwing * 0.7, 0);
  ctx.moveTo(7, -34);
  ctx.lineTo(7 + legSwing2 * 0.7, 0);
  ctx.stroke();
  // boots
  ctx.fillStyle = '#4a2f1a';
  roundRect(ctx, -13 + legSwing * 0.7, -4, 13, 7, 3, '#4a2f1a');
  roundRect(ctx, 1 + legSwing2 * 0.7, -4, 13, 7, 3, '#4a2f1a');

  // torso — red shirt with overall straps
  const torsoGrad = ctx.createLinearGradient(0, -78, 0, -30);
  torsoGrad.addColorStop(0, '#c94a3a');
  torsoGrad.addColorStop(1, PALETTE.farmerShirt);
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.roundRect(-17, -78, 34, 46, 12);
  ctx.fill();
  // overall bib + straps
  ctx.fillStyle = PALETTE.farmerOveralls;
  ctx.fillRect(-13, -78, 7, 22);
  ctx.fillRect(6, -78, 7, 22);
  ctx.beginPath();
  ctx.roundRect(-14, -58, 28, 16, 4);
  ctx.fill();
  circle(ctx, 0, -50, 2.5, '#d9a441'); // overall button

  // arms — one pumping, one gripping the pitchfork
  const armSwing = Math.sin(runPhase) * 8;
  ctx.strokeStyle = '#c94a3a';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -70);
  ctx.lineTo(-24, -48 + armSwing);
  ctx.stroke();
  circle(ctx, -24, -48 + armSwing, 5, PALETTE.farmerSkin);
  ctx.beginPath();
  ctx.moveTo(14, -70);
  ctx.lineTo(30, -52 - armSwing * 0.5);
  ctx.stroke();
  circle(ctx, 30, -52 - armSwing * 0.5, 5, PALETTE.farmerSkin);

  // pitchfork in the right hand
  ctx.save();
  ctx.translate(30, -52 - armSwing * 0.5);
  ctx.rotate(0.5);
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -52);
  ctx.stroke();
  ctx.strokeStyle = '#c8ccd2';
  ctx.lineWidth = 3;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 6, -52);
    ctx.lineTo(i * 6, -64);
    ctx.stroke();
  }
  ctx.restore();

  // head + straw hat
  circle(ctx, 0, -92, 14, PALETTE.farmerSkin);
  // angry brows + eyes
  ctx.strokeStyle = '#3a2415';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-9, -98);
  ctx.lineTo(-2, -95);
  ctx.moveTo(9, -98);
  ctx.lineTo(2, -95);
  ctx.stroke();
  circle(ctx, -5, -92, 1.8, '#1a1a1a');
  circle(ctx, 5, -92, 1.8, '#1a1a1a');
  // moustache + beard stubble
  ctx.fillStyle = '#6e4520';
  ctx.beginPath();
  ctx.ellipse(0, -82, 8, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // straw hat: wide brim + dome + band
  ctx.fillStyle = PALETTE.farmerHat;
  ctx.beginPath();
  ctx.ellipse(0, -100, 24, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -104, 13, 9, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#7d4f27';
  ctx.fillRect(-13, -106, 26, 4);
  // searching: a "?" floats above the hat
  if (searching) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText('?', 16, -128);
  }
  ctx.restore();
}

// --- props ---

export function drawFence(ctx, x, groundY, w) {
  ctx.save();
  ctx.translate(x, groundY);
  drawWoodPlanks(ctx, 0, -58, w, 12, PALETTE.wood, PALETTE.woodDark, true);
  drawWoodPlanks(ctx, 0, -30, w, 12, PALETTE.wood, PALETTE.woodDark, true);
  for (let px = 4; px < w; px += 44) {
    drawWoodPlanks(ctx, px, -64, 9, 64, '#8a5f31', PALETTE.woodDark, false);
  }
  ctx.restore();
}

export function drawHayBale(ctx, x, groundY, scale) {
  // A rectangular bale with a flat top and loose straw — not a golden dome.
  const s = scale || 1;
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(s, s);
  const grad = ctx.createLinearGradient(0, -56, 0, 0);
  grad.addColorStop(0, '#f0c04e');
  grad.addColorStop(1, PALETTE.hayDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-42, -56, 84, 56, 10);
  ctx.fill();
  // straw strokes: horizontal bands + sticking-out strands
  ctx.strokeStyle = 'rgba(120,80,10,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const yy = -46 + i * 13;
    ctx.beginPath();
    ctx.moveTo(-40, yy);
    ctx.bezierCurveTo(-14, yy + 3, 14, yy - 3, 40, yy);
    ctx.stroke();
  }
  ctx.strokeStyle = '#8a5f1a';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i += 1) {
    const sx = -36 + i * 12;
    ctx.beginPath();
    ctx.moveTo(sx, -56);
    ctx.lineTo(sx + (i % 2 === 0 ? 5 : -5), -64);
    ctx.stroke();
  }
  // binding twine
  ctx.strokeStyle = '#6e4a22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, -56);
  ctx.lineTo(-14, 0);
  ctx.moveTo(14, -56);
  ctx.lineTo(14, 0);
  ctx.stroke();
  ctx.restore();
}

export function drawCrate(ctx, x, groundY, size) {
  const s = size || 54;
  ctx.save();
  ctx.translate(x, groundY);
  drawWoodPlanks(ctx, -s / 2, -s, s, s, '#a8763e', '#6e4a22', true);
  ctx.strokeStyle = '#6e4a22';
  ctx.lineWidth = 3;
  ctx.strokeRect(-s / 2, -s, s, s);
  ctx.beginPath();
  ctx.moveTo(-s / 2, -s);
  ctx.lineTo(s / 2, 0);
  ctx.moveTo(s / 2, -s);
  ctx.lineTo(-s / 2, 0);
  ctx.stroke();
  ctx.restore();
}

export function drawOven(ctx, x, groundY, w, fireOn, heat) {
  const h = 150;
  ctx.save();
  ctx.translate(x, groundY);
  // body
  const grad = ctx.createLinearGradient(0, -h, 0, 0);
  grad.addColorStop(0, '#c3cbd4');
  grad.addColorStop(0.5, PALETTE.ovenSteel);
  grad.addColorStop(1, '#6e7680');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ovenDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  // stovetop + pots
  ctx.fillStyle = '#3c4048';
  ctx.fillRect(-w / 2 + 8, -h - 4, w - 16, 8);
  circle(ctx, -w / 4, -h - 6, 14, '#2c2f36');
  circle(ctx, w / 5, -h - 6, 11, '#2c2f36');
  // control knobs
  for (let i = 0; i < 3; i += 1) {
    circle(ctx, -w / 2 + 22 + i * 18, -h + 16, 5, '#2c2f36');
    ctx.fillStyle = '#e8b83c';
    ctx.fillRect(-w / 2 + 21 + i * 18, -h + 10, 2, 6);
    ctx.fillStyle = '#2c2f36';
  }
  // oven window — fire glow inside when hot
  ctx.fillStyle = '#14161a';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 14, -h + 34, w - 28, 62, 8);
  ctx.fill();
  if (fireOn) {
    const fg = ctx.createRadialGradient(0, -h + 65, 4, 0, -h + 65, 46);
    fg.addColorStop(0, 'rgba(255,220,80,0.95)');
    fg.addColorStop(0.5, `rgba(255,122,26,${0.55 + heat * 0.4})`);
    fg.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 14, -h + 34, w - 28, 62, 8);
    ctx.fill();
    // flame tongues on the stovetop
    ctx.fillStyle = PALETTE.fire;
    for (let i = 0; i < 3; i += 1) {
      const fx = -w / 4 + i * (w / 4);
      const fh = 18 + Math.sin(heat * 22 + i * 2.1) * 7;
      ctx.beginPath();
      ctx.moveTo(fx - 9, -h - 4);
      ctx.quadraticCurveTo(fx, -h - 4 - fh, fx + 9, -h - 4);
      ctx.closePath();
      ctx.fill();
    }
  }
  // door handle
  ctx.fillStyle = '#2c2f36';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 10, -h + 104, w - 20, 8, 4);
  ctx.fill();
  ctx.restore();
}

export function drawKnife(ctx, x, y, angle, scale) {
  const s = scale || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s, s);
  // blade
  const bladeGrad = ctx.createLinearGradient(0, -6, 0, 6);
  bladeGrad.addColorStop(0, '#f2f6fa');
  bladeGrad.addColorStop(1, '#9aa3ad');
  ctx.fillStyle = bladeGrad;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(34, -3);
  ctx.lineTo(40, 0);
  ctx.lineTo(34, 3);
  ctx.lineTo(0, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6e7680';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(34, 0);
  ctx.stroke();
  // handle
  ctx.fillStyle = '#4a2f1a';
  ctx.beginPath();
  ctx.roundRect(-20, -6, 22, 12, 5);
  ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(-2, -6, 3, 12);
  ctx.restore();
}

export function drawCorn(ctx, x, y, golden, bob) {
  ctx.save();
  ctx.translate(x, y + (bob || 0));
  // husk leaves
  ctx.fillStyle = '#5c8a3c';
  ctx.beginPath();
  ctx.moveTo(-8, 12);
  ctx.quadraticCurveTo(-16, -4, -6, -12);
  ctx.quadraticCurveTo(-2, 0, -8, 12);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, 12);
  ctx.quadraticCurveTo(16, -4, 6, -12);
  ctx.quadraticCurveTo(2, 0, 8, 12);
  ctx.fill();
  // cob
  const grad = ctx.createLinearGradient(-8, 0, 8, 0);
  grad.addColorStop(0, golden ? '#ffe066' : '#f2c14e');
  grad.addColorStop(1, golden ? '#f2a541' : '#d99a26');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, -2, 9, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,70,0,0.4)';
  for (let r = -1; r <= 1; r += 1) {
    for (let c = -1; c <= 1; c += 1) {
      circle(ctx, c * 5, r * 8 - 2, 1.6, 'rgba(120,70,0,0.4)');
    }
  }
  if (golden) {
    ctx.strokeStyle = 'rgba(255,240,150,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -2, 17, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawFeatherPickup(ctx, x, y, bob) {
  ctx.save();
  ctx.translate(x, y + (bob || 0));
  ctx.rotate(0.5);
  ellipse(ctx, 0, 0, 6, 14, '#c98d4b');
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(0, 13);
  ctx.stroke();
  ctx.restore();
}
