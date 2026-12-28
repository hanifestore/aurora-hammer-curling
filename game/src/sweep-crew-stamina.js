// sweep-crew-stamina.js — the two sweepers and the budget they burn. Holding
// sweep melts the pebble ahead of the stone (less friction, straighter line)
// but drains a stamina pool that only refills between stones, so the skip
// must choose which metres of ice are worth the brush.

export const SWEEP = {
  maxStamina: 100,
  drainPerSecond: 26,
  refillPerStone: 34,
  minToSweep: 8,
};

export function makeSweepCrew() {
  return { stamina: SWEEP.maxStamina, sweeping: false, metresBrushed: 0, trail: [] };
}

export function sweepStrength(crew, wantSweep, dt) {
  if (wantSweep && crew.stamina > SWEEP.minToSweep) {
    crew.stamina = Math.max(0, crew.stamina - SWEEP.drainPerSecond * dt);
    crew.sweeping = true;
    crew.metresBrushed += dt * 3.2;
    return crew.stamina > 30 ? 1 : 0.55;
  }
  crew.sweeping = false;
  return 0;
}

export function refillCrew(crew) {
  crew.stamina = Math.min(SWEEP.maxStamina, crew.stamina + SWEEP.refillPerStone);
  crew.trail = [];
}

export function recordTrailPoint(crew, x, y) {
  const last = crew.trail[crew.trail.length - 1];
  if (!last || Math.hypot(x - last.x, y - last.y) > 9) {
    crew.trail.push({ x, y });
    if (crew.trail.length > 90) crew.trail.shift();
  }
}

export function staminaLabel(crew) {
  if (crew.stamina > 70) return 'Fresh brushes';
  if (crew.stamina > 40) return 'Working hard';
  if (crew.stamina > SWEEP.minToSweep) return 'Arms burning';
  return 'Spent — let it curl';
}
