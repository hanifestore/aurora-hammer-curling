// stone-physics-curl.js — how a 19.1 kg granite stone actually travels:
// pebble friction that grows as it slows, the curl a turning handle bends
// into the path, stone-on-stone collisions with restitution, hog-line and
// out-of-play removal, and the wear zones that make one lane run slower.

import { SHEET, STONE_R } from './ice-sheet-painter.js';

export const STONE_MASS_KG = 19.1;
export const THROW = {
  minSpeed: 150,          // px/s leaving the hack: a soft guard
  maxSpeed: 560,          // px/s: a firm takeout weight
  drawSpeed: 332,         // weight that dies on the button from the hack
  guardSpeed: 288,
  takeoutSpeed: 452,
};

export function makeStone(id, team, number) {
  return {
    id, team, number,
    x: SHEET.hackX + 30, y: SHEET.centreY,
    vx: 0, vy: 0, spin: 0, handleAngle: -0.6,
    moving: false, inPlay: true, thrown: false, swept: 0,
  };
}

// Wear zones for one end: dull patches, seeded so both skips read the same ice.
export function wearZonesForEnd(end, seed) {
  let s = (seed + end * 7919) >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const zones = [];
  for (let i = 0; i < 5; i++) {
    zones.push({
      x: 300 + rnd() * 520,
      y: 190 + rnd() * 420,
      r: 70 + rnd() * 90,
      rough: 0.25 + rnd() * 0.75,
    });
  }
  return zones;
}

export function frictionAt(wear, x, y) {
  let extra = 0;
  for (const zone of wear) {
    const d = Math.hypot(x - zone.x, y - zone.y);
    if (d < zone.r) extra += zone.rough * 26 * (1 - d / zone.r);
  }
  return 62 + extra; // px/s^2 of pebble drag on clean ice
}

// One physics step. `sweep` is 0..1: brushing melts a film, cutting friction
// and straightening the curl — the whole reason sweepers exist.
export function stepStone(stone, dt, wear, sweep) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed <= 0) { stone.moving = false; return 0; }
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const drag = frictionAt(wear, stone.x, stone.y) * (1 - 0.34 * sweep);
  // Curl: lateral bend grows as the stone slows and the handle bites.
  const curlAccel = stone.spin * (speed < 130 ? 21 : 8.5) * (1 - 0.55 * sweep);
  const ax = -ux * drag + (-uy) * curlAccel;
  const ay = -uy * drag + ux * curlAccel;
  stone.vx += ax * dt;
  stone.vy += ay * dt;
  const newSpeed = Math.hypot(stone.vx, stone.vy);
  if (newSpeed < 7 && drag * dt > newSpeed) {
    stone.vx = 0; stone.vy = 0; stone.moving = false;
  } else {
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.handleAngle += stone.spin * dt * 0.9;
    stone.moving = newSpeed >= 7;
  }
  return Math.hypot(stone.vx, stone.vy);
}

// Elastic-ish collision: equal masses swap the velocity component along the
// line of centres, losing a little to the clack. Returns impact speed.
export function collideStones(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = STONE_R * 2;
  if (dist === 0 || dist >= minDist) return 0;
  const nx = dx / dist, ny = dy / dist;
  const overlap = (minDist - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const rvx = a.vx - b.vx, rvy = a.vy - b.vy;
  const along = rvx * nx + rvy * ny;
  if (along <= 0) return 0;
  const restitution = 0.92;
  const impulse = along * ((1 + restitution) / 2);
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  b.spin += (a.spin - b.spin) * 0.35;
  a.moving = Math.hypot(a.vx, a.vy) >= 7;
  b.moving = Math.hypot(b.vx, b.vy) >= 7;
  return along;
}

export function anyStoneMoving(stones) {
  return stones.some((s) => s.inPlay && s.moving);
}

// After everything stops: hog-line, side-line and back-line removals.
export function removeDeadStones(stones) {
  const removed = [];
  for (const s of stones) {
    if (!s.inPlay || !s.thrown) continue;
    const shortOfHog = s.x + STONE_R < SHEET.hogFarX;
    const offSide = s.y - STONE_R < SHEET.y + 92 || s.y + STONE_R > SHEET.y + SHEET.h - 92;
    const throughBack = s.x - STONE_R > SHEET.houseX + SHEET.ring12 + 10;
    if (shortOfHog || offSide || throughBack) {
      s.inPlay = false;
      removed.push({ stone: s, why: shortOfHog ? 'short of the hog line' : offSide ? 'off the side line' : 'through the back line' });
    }
  }
  return removed;
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y - SHEET.houseY);
}

export function inHouse(stone) {
  return distanceToButton(stone) <= SHEET.ring12 + STONE_R;
}

export function inFreeGuardZone(stone) {
  return stone.inPlay && !inHouse(stone) &&
    stone.x > SHEET.hogFarX && stone.x < SHEET.houseX &&
    Math.abs(stone.y - SHEET.centreY) < SHEET.ring12;
}

// Simulate a throw on a clone to preview where it dies (the ghost line).
export function previewThrow(stones, wear, angle, speed, spin, sweepPlan) {
  const ghost = makeStone(-1, 0, 0);
  ghost.thrown = true;
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  const others = stones.filter((s) => s.inPlay).map((s) => ({ ...s, vx: 0, vy: 0 }));
  const path = [{ x: ghost.x, y: ghost.y }];
  const dt = 1 / 60;
  for (let t = 0; t < 14; t += dt) {
    const sweep = sweepPlan && t > sweepPlan.from && t < sweepPlan.to ? sweepPlan.strength : 0;
    stepStone(ghost, dt, wear, sweep);
    for (const o of others) collideStones(ghost, o);
    for (const o of others) if (o.moving) stepStone(o, dt, wear, 0);
    if (Math.round(t / dt) % 4 === 0) path.push({ x: ghost.x, y: ghost.y });
    if (!ghost.moving && !others.some((o) => o.moving)) break;
    if (ghost.x > SHEET.x + SHEET.w + 40) break;
  }
  path.push({ x: ghost.x, y: ghost.y });
  return { path, restX: ghost.x, restY: ghost.y, restDist: distanceToButton(ghost) };
}
