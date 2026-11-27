// farmer.js — the farmer's chase AI. Three states, all fair:
// CHASE (runs the turkey down), SEARCH (lost the trail — looks around,
// then sprints back), LUNGE (telegraphed grab when close). The farmer
// never teleports and never outruns the turkey outright: the gap is a
// rubber band with a hard cap, so a good run stays ahead and a sloppy
// one gets caught.

export const FARMER_STATES = ['CHASE', 'SEARCH', 'LUNGE'];

export function createFarmer(startX) {
  return {
    x: startX,
    y: 620, // feet
    state: 'CHASE',
    stateT: 0,
    runPhase: 0,
    throwTimer: 5,
    windup: 0, // knife-throw telegraph
    lungeVx: 0,
    searchDir: 1,
    spotted: false, // set when the turkey is in plain sight and close
  };
}

export function updateFarmer(f, dt, turkey, speed, stageIndex, events) {
  // events: {throwKnife(x, y, vx, vy), alarm()} — callbacks into main.js
  f.stateT += dt;
  f.runPhase += dt * 13;
  f.throwTimer -= dt;

  const gap = turkey.x - f.x; // positive: turkey ahead
  // Pace off the BASE stage speed, never the dashed speed: a dash is
  // the turkey's escape tool, so it must actually earn distance. The
  // farmer still closes any lead eventually (0.96x + gap term), he
  // just cannot match a 2.1x burst while it happens.
  const turkeySpeed = speed;

  if (f.state === 'CHASE') {
    // A hide that ended resets the flush clock: the 5 s countdown
    // only ever counts continuous time spent crouched behind hay.
    if (!turkey.hidden) f.hideTime = 0;
    // Proportional pursuit: the farmer settles ~100 px behind a clean
    // run — close enough to stay on screen and threatening — and sprints
    // (capped) when the gap opens up. He never teleports and never
    // outruns the turkey outright: a good run stays ahead, and a dash
    // buys real breathing room that closes slowly afterwards.
    let pace = turkeySpeed * 0.96 + gap * 0.12;
    pace = Math.min(pace, turkeySpeed * 1.35);
    f.x += pace * dt;

    // Turkey hidden behind hay: farmer loses the trail.
    if (turkey.hidden && gap < 420 && gap > 40) {
      f.state = 'SEARCH';
      f.stateT = 0;
      f.searchDir = gap > 0 ? 1 : -1;
      events.alarm('lost');
      return 'search';
    }
    // Close enough to grab: telegraphed lunge.
    if (gap < 95 && gap > 0 && turkey.onGround) {
      f.state = 'LUNGE';
      f.stateT = 0;
      f.lungeVx = 0;
      events.alarm('close');
      return 'lunge';
    }
    // Knife throw: only at mid range, with a visible wind-up — and
    // only at a grounded turkey. A throw aimed at a mid-air turkey
    // (jumping a fence) could not be dodged: the turkey cannot jump
    // again and its descent drops it back into the arc.
    if (f.throwTimer <= 0 && gap > 170 && gap < 560 && !turkey.hidden && turkey.onGround) {
      f.windup = 0.5;
      f.throwTimer = 4.5 + Math.random() * 2.5;
    }
    if (f.windup > 0) {
      f.windup -= dt;
      if (f.windup <= 0) {
        if (!turkey.onGround) {
          // turkey jumped during the wind-up: hold the throw and retry
          // shortly, rather than firing at an undodgeable target
          f.throwTimer = 0.8;
          return null;
        }
        const fromX = f.x + 40;
        const fromY = f.y - 130;
        const t = Math.max(0.5, gap / 520);
        // Lead the turkey: it keeps running at turkey.vx during the
        // flight, so aim at where it will be, not where it is now.
        const vx = (gap + turkey.vx * t) / t;
        const vy = (turkey.y - 40 - fromY) / t - 0.5 * 900 * t;
        events.throwKnife(fromX, fromY, vx, vy);
        return 'threw';
      }
    }
    f.spotted = gap < 320;
    return null;
  }

  if (f.state === 'SEARCH') {
    // Stands, scratches his head, scans both ways. Then sprints.
    f.searchDir = Math.sin(f.stateT * 2.2) > 0 ? 1 : -1;
    // Hiding forever is not an escape: after 5 s crouched behind the
    // same bale, the farmer walks the bale and flushes the turkey out.
    if (turkey.hidden) {
      f.hideTime = (f.hideTime || 0) + dt;
      if (f.hideTime > 5) {
        f.hideTime = 0;
        f.state = 'LUNGE';
        f.stateT = 0;
        events.found();
        return 'found';
      }
    } else {
      f.hideTime = 0;
    }
    if (f.stateT > 2.4) {
      f.state = 'CHASE';
      f.stateT = 0;
      f.throwTimer = Math.max(f.throwTimer, 2);
      return 'chase';
    }
    // Turkey breaks cover while he searches: back to the chase at once.
    if (!turkey.hidden && gap < 500) {
      f.state = 'CHASE';
      f.stateT = 0;
      events.alarm('spotted');
      return 'chase';
    }
    return null;
  }

  if (f.state === 'LUNGE') {
    // 0.35 s telegraph (rears back), then a fast grab forward.
    if (f.stateT < 0.35) {
      f.lungeVx = 0;
    } else if (f.stateT < 0.7) {
      f.lungeVx = 620;
      f.x += f.lungeVx * dt;
    } else {
      f.state = 'CHASE';
      f.stateT = 0;
      f.throwTimer = Math.max(f.throwTimer, 1.5);
      return 'chase';
    }
    return null;
  }
  return null;
}

// Does the farmer's body overlap the turkey's box right now?
export function farmerCatches(f, turkeyBox) {
  const fw = 44;
  const fh = 150;
  const fx = f.x - fw / 2;
  const fy = f.y - fh;
  return fx < turkeyBox.x + turkeyBox.w && fx + fw > turkeyBox.x
    && fy < turkeyBox.y + turkeyBox.h && fy + fh > turkeyBox.y;
}
