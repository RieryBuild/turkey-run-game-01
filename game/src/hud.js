// hud.js — the HUD, the title screen, the stage banners and the end
// screens. All drawn on the same canvas as the world, in one committed
// autumn type system: cream panels, rust accents, Georgia display type.

import { VIEW_W, VIEW_H, GROUND_Y } from './world.js';
import { STAGES, TOTAL_M } from './levels.js';
import { drawTurkey, drawFarmer, PALETTE } from './sprites.js';

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(26,16,10,${alpha ?? 0.72})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,150,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function heart(ctx, x, y, filled, scale) {
  const s = scale || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = filled ? '#e74c3c' : 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.bezierCurveTo(-12, -2, -8, -12, 0, -5);
  ctx.bezierCurveTo(8, -12, 12, -2, 0, 8);
  ctx.fill();
  ctx.restore();
}

export function drawHUD(ctx, hud) {
  const { score, distanceM, lives, maxLives, stageName, dashReady, dashFrac, farmerGap, muted, feathers } = hud;

  // top bar
  panel(ctx, 16, 14, 300, 64, 0.66);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('SCORE', 32, 34);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(String(score).padStart(5, '0'), 32, 62);

  // distance progress: the whole escape, with stage markers
  const barX = 336;
  const barW = VIEW_W - 336 - 320;
  panel(ctx, barX, 14, barW, 64, 0.66);
  const frac = Math.min(1, distanceM / TOTAL_M);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(barX + 16, 44, barW - 32, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#f2a541';
  ctx.beginPath();
  ctx.roundRect(barX + 16, 44, (barW - 32) * frac, 12, 6);
  ctx.fill();
  // stage boundaries
  let acc = 0;
  for (const s of STAGES) {
    acc += s.lengthM;
    const mx = barX + 16 + (barW - 32) * (acc / TOTAL_M);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(mx - 1, 40, 2, 20);
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText(`${stageName}  ·  ${Math.floor(distanceM)} m / ${TOTAL_M} m`, barX + 16, 34);
  // turkey marker on the bar
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(barX + 16 + (barW - 32) * frac, 50, 5, 0, Math.PI * 2);
  ctx.fill();

  // lives + feathers + dash, right side — two clean rows
  panel(ctx, VIEW_W - 304, 14, 288, 64, 0.66);
  for (let i = 0; i < maxLives; i += 1) {
    heart(ctx, VIEW_W - 282 + i * 30, 38, i < lives, 1.15);
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`FEATHERS ${feathers}/3`, VIEW_W - 32, 42);
  ctx.textAlign = 'left';
  // dash bar with its label, mute state at the far right
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 282, 56, 150, 9, 4);
  ctx.fill();
  ctx.fillStyle = dashReady ? '#2e7f7a' : '#f2a541';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 282, 56, 150 * dashFrac, 9, 4);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText('DASH', VIEW_W - 124, 65);
  ctx.fillStyle = muted ? '#ff9a7a' : 'rgba(255,255,255,0.6)';
  ctx.textAlign = 'right';
  ctx.fillText(muted ? 'MUTED (M)' : '♪ ON (M)', VIEW_W - 32, 65);
  ctx.textAlign = 'left';

  // farmer proximity: the closer he is, the louder the warning —
  // on a dark pill so it reads over any backdrop
  if (farmerGap !== null && farmerGap < 260) {
    const panic = farmerGap < 130;
    const label = panic ? 'HE IS RIGHT BEHIND YOU!' : 'THE FARMER IS CLOSING IN…';
    ctx.font = 'bold 24px Georgia, serif';
    const w = ctx.measureText(label).width + 40;
    const pulse = 0.6 + Math.sin(Date.now() / 130) * 0.4;
    ctx.fillStyle = `rgba(26,10,10,${panic ? 0.85 * pulse + 0.15 : 0.72})`;
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - w / 2, 94, w, 40, 20);
    ctx.fill();
    ctx.strokeStyle = panic ? '#ff6a4a' : 'rgba(255,220,150,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = panic ? '#ff9a7a' : '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(label, VIEW_W / 2, 122);
    ctx.textAlign = 'left';
  }
}

export function drawStageBanner(ctx, title, sub, progress) {
  // progress 0..1: slides in, holds, slides out
  const alpha = progress < 0.15 ? progress / 0.15 : progress > 0.8 ? (1 - progress) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = 'rgba(26,16,10,0.78)';
  ctx.fillRect(0, 250, VIEW_W, 150);
  ctx.fillStyle = '#f2a541';
  ctx.fillRect(0, 250, VIEW_W, 4);
  ctx.fillRect(0, 396, VIEW_W, 4);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW_W / 2, 320);
  ctx.fillStyle = '#fff';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText(sub, VIEW_W / 2, 362);
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, time, best) {
  // dusk sky + big type + the two rivals facing off
  ctx.fillStyle = 'rgba(20,10,24,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  drawTurkey(ctx, 200, 620, { scale: 1.7, runPhase: time * 6, squash: Math.sin(time * 6) * 0.06 });
  drawFarmer(ctx, 1080, 620, { scale: 1.25, runPhase: time * 6, searching: false });

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillText('GOBBLE DASH', VIEW_W / 2 + 4, 179);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('GOBBLE DASH', VIEW_W / 2, 175);
  ctx.fillStyle = '#ff7a1a';
  ctx.font = 'italic bold 34px Georgia, serif';
  ctx.fillText('— A Thanksgiving Escape —', VIEW_W / 2, 222);

  panel(ctx, VIEW_W / 2 - 330, 268, 660, 124, 0.8);
  ctx.fillStyle = '#fff';
  ctx.font = '20px Georgia, serif';
  ctx.fillText('You are the turkey. Tonight you are dinner.', VIEW_W / 2, 304);
  ctx.fillText('Outrun the farmer. Dodge the oven and the carving knife.', VIEW_W / 2, 334);
  ctx.fillText('Farmyard → Barn → Kitchen → the woods. Three lives. Go.', VIEW_W / 2, 364);

  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 20px Georgia, serif';
  const blink = Math.sin(time * 4) > -0.2;
  if (blink) ctx.fillText('CLICK  or  press  ENTER  to run', VIEW_W / 2, 440);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '17px Georgia, serif';
  ctx.fillText('SPACE / ↑ / CLICK — jump      SHIFT / X — dash      ↓ / S — hide behind hay      M — mute      R — restart', VIEW_W / 2, 478);
  if (best > 0) {
    ctx.fillStyle = '#f2a541';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText(`BEST ESCAPE: ${best} pts`, VIEW_W / 2, 508);
  }
  ctx.textAlign = 'left';
}

export function drawEndScreen(ctx, result, stats, time) {
  // result: 'caught' | 'escaped'
  ctx.fillStyle = result === 'escaped' ? 'rgba(20,40,20,0.55)' : 'rgba(40,10,10,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (result === 'escaped') {
    drawTurkey(ctx, 230, 620, { scale: 1.8, runPhase: time * 7 });
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('♪', 150, 470);
    ctx.fillText('♪', 320, 450);
  } else {
    drawFarmer(ctx, 200, 620, { scale: 1.5, runPhase: 0 });
    drawTurkey(ctx, 1080, 620, { scale: 1.1, runPhase: 0, squash: 0.2 });
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText(result === 'escaped' ? 'ESCAPED!' : 'CAUGHT!', VIEW_W / 2 + 4, 184);
  ctx.fillStyle = result === 'escaped' ? '#ffe9a8' : '#ff9a7a';
  ctx.fillText(result === 'escaped' ? 'ESCAPED!' : 'CAUGHT!', VIEW_W / 2, 180);
  ctx.fillStyle = '#fff';
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText(
    result === 'escaped'
      ? 'You made it to the woods. No turkey dinner tonight.'
      : 'The farmer got you… this time. Thanksgiving is not over yet.',
    VIEW_W / 2, 228,
  );

  panel(ctx, VIEW_W / 2 - 260, 480, 520, 120, 0.85);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText(`SCORE  ${stats.score}`, VIEW_W / 2, 516);
  ctx.fillStyle = '#fff';
  ctx.font = '20px Georgia, serif';
  ctx.fillText(
    result === 'escaped'
      ? `Distance ${Math.floor(stats.distanceM)} m  ·  Corn ${stats.corn}  ·  Feathers ${stats.feathers}/3`
      : `Distance ${Math.floor(stats.distanceM)} m  ·  Corn ${stats.corn}  ·  Stage: ${stats.stageName}`,
    VIEW_W / 2, 550,
  );
  ctx.fillText(
    result === 'escaped' ? 'Farmyard → Barn → Kitchen — all cleared' : `Best: ${stats.best} pts`,
    VIEW_W / 2, 578,
  );

  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 22px Georgia, serif';
  if (Math.sin(time * 4) > -0.2) ctx.fillText('Press R or CLICK to run again', VIEW_W / 2, 650);
  ctx.textAlign = 'left';
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(20,10,24,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('Press P to keep running', VIEW_W / 2, VIEW_H / 2 + 44);
  ctx.textAlign = 'left';
}
