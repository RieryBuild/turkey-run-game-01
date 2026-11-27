// turkey.js — the player: a turkey that runs, jumps, dashes and hides.
// Physics are tuned so every obstacle in levels.js is clearable:
// jump apex ≈ 160 px, dash covers ≈ 200 px, coyote time forgives late jumps.

import { GROUND_Y } from './world.js';

export const TURKEY_W = 46;
export const TURKEY_H = 64;

export function createTurkey() {
  return {
    x: 0, // world x (feet centre)
    y: GROUND_Y, // feet y
    vx: 0,
    vy: 0,
    onGround: true,
    coyote: 0,
    jumpBuffer: 0,
    dashTime: 0,
    dashCooldown: 0,
    invulnerable: 0,
    hidden: false,
    hideSpot: null,
    hideCooldown: 0, // after being flushed out, no re-hiding for a moment
    runPhase: 0,
    squash: 0,
    wingFlap: 0,
    blink: 0,
    blinkTimer: 2,
    dead: false,
  };
}

export function turkeyJump(t) {
  t.jumpBuffer = 0.12;
}

export function turkeyDash(t) {
  if (t.dashCooldown > 0 || t.dashTime > 0) return false;
  t.dashTime = 0.45;
  t.dashCooldown = 1.4;
  return true;
}

export function turkeyHide(t, spot) {
  // Crouch behind a hay bale. Only works standing on the ground.
  if (!t.onGround) return false;
  t.hidden = true;
  t.hideSpot = spot;
  return true;
}

export function turkeyUnhide(t) {
  t.hidden = false;
  t.hideSpot = null;
  // Stepping out from behind a bale leaves the turkey overlapping it
  // for a frame or two: a brief grace window so the bale's own side
  // collision cannot punish the unhide itself.
  t.invulnerable = Math.max(t.invulnerable, 1.0);
}

export function updateTurkey(t, dt, speed, input) {
  // input: {jump, dash, hide}
  if (input.jump) t.jumpBuffer = 0.12;
  if (input.dash) turkeyDash(t);

  t.coyote = t.onGround ? 0.1 : Math.max(0, t.coyote - dt);
  t.jumpBuffer = Math.max(0, t.jumpBuffer - dt);
  t.dashCooldown = Math.max(0, t.dashCooldown - dt);
  t.invulnerable = Math.max(0, t.invulnerable - dt);
  t.hideCooldown = Math.max(0, (t.hideCooldown || 0) - dt);

  // jump: buffered + coyote, one jump per press
  if (t.jumpBuffer > 0 && (t.onGround || t.coyote > 0) && !t.hidden) {
    t.vy = -800;
    t.onGround = false;
    t.coyote = 0;
    t.jumpBuffer = 0;
    t.squash = -0.22;
    t.wingFlap = 1;
    return 'jumped';
  }

  // hide: hold Down near a hay bale while on the ground
  if (input.hide && t.onGround && t.hideSpot && t.hideCooldown <= 0) {
    t.hidden = true;
  } else if (t.hidden && (!input.hide || !t.hideSpot)) {
    turkeyUnhide(t); // also grants the brief post-unhide grace window
  }

  // horizontal: world scrolls at `speed`; dash multiplies it.
  // A hidden turkey stays crouched behind its bale — the world stops.
  const dashing = t.dashTime > 0;
  if (dashing) t.dashTime -= dt;
  const runSpeed = dashing ? speed * 2.1 : speed;
  if (!t.hidden) {
    t.x += runSpeed * dt;
  }
  t.vx = t.hidden ? 0 : runSpeed;

  // vertical
  if (!t.onGround) {
    t.vy += 2000 * dt;
    t.y += t.vy * dt;
    if (t.y >= GROUND_Y) {
      t.y = GROUND_Y;
      t.vy = 0;
      t.onGround = true;
      t.squash = 0.25;
    }
  }

  // animation state
  t.runPhase += dt * (dashing ? 26 : 15);
  t.squash += (0 - t.squash) * Math.min(1, dt * 10);
  t.wingFlap = Math.max(0, t.wingFlap - dt * 2.2);
  t.blinkTimer -= dt;
  if (t.blinkTimer <= 0) {
    t.blink = 0.12;
    t.blinkTimer = 2 + Math.random() * 3;
  }
  t.blink = Math.max(0, t.blink - dt);

  return dashing ? 'dashed' : null;
}

// AABB of the turkey in world coords (feet at y, body above).
export function turkeyBox(t) {
  const h = t.hidden ? 34 : TURKEY_H;
  return { x: t.x - TURKEY_W / 2, y: t.y - h, w: TURKEY_W, h };
}
