// shot-caller-ai.js — the Kestrel skip reads the house and calls one of four
// shots, each priced with a make-percentage, a risk and a stamina cost. The
// same four calls are the player's decision cards: draw, guard, takeout,
// freeze. The AI aims with error that shrinks on the higher rinks.

import { SHEET } from './ice-sheet-painter.js';
import { THROW, distanceToButton, inHouse, inFreeGuardZone } from './stone-physics-curl.js';
import { countingStones, guardIsProtected } from './end-scorer-hammer.js';

export const SHOT_CALLS = [
  { key: 'draw', label: 'DRAW TO BUTTON', verb: 'Draw', baseMake: 68, risk: 'Slides through: 12%', stamina: 18 },
  { key: 'guard', label: 'GUARD THE SHOT', verb: 'Guard', baseMake: 74, risk: 'Too deep: 9%', stamina: 12 },
  { key: 'takeout', label: 'TAKEOUT', verb: 'Take out', baseMake: 61, risk: 'Rolls out: 16%', stamina: 26 },
  { key: 'freeze', label: 'FREEZE ON IT', verb: 'Freeze', baseMake: 52, risk: 'Nudges it in: 14%', stamina: 22 },
];

export function bestOpponentStone(stones, team) {
  const theirs = stones.filter((s) => s.inPlay && s.team !== team && inHouse(s));
  if (theirs.length === 0) return null;
  return theirs.sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
}

export function bestOwnStone(stones, team) {
  const mine = stones.filter((s) => s.inPlay && s.team === team && inHouse(s));
  if (mine.length === 0) return null;
  return mine.sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
}

// Price the four calls for the team about to throw, from the live position.
export function priceShotCalls(state, team) {
  const counting = countingStones(state.stones);
  const target = bestOpponentStone(state.stones, team);
  const own = bestOwnStone(state.stones, team);
  const late = state.stoneNumber >= 13;
  return SHOT_CALLS.map((call) => {
    let make = call.baseMake;
    let note = '';
    if (call.key === 'draw') {
      note = counting.team === team ? 'Add a second counter' : 'Steal the button back';
      if (target) make -= 6;
    }
    if (call.key === 'guard') {
      note = own ? 'Hide your shot stone' : 'Block the centre line';
      if (!own) make -= 8;
    }
    if (call.key === 'takeout') {
      if (!target) { make = 0; note = 'No target in the house'; }
      else if (guardIsProtected(target, state.stoneNumber)) { make = 0; note = 'Free-guard rule protects it'; }
      else { note = `Remove their #${target.number} (${Math.round(distanceToButton(target) / 12.5)} ft out)`; if (late) make += 5; }
    }
    if (call.key === 'freeze') {
      if (!target) { make = 0; note = 'Nothing to freeze against'; }
      else note = `Sit glued to their #${target.number}`;
    }
    return { ...call, make: Math.max(0, Math.min(94, make)), note, targetId: target ? target.id : -1 };
  });
}

// Aim solution for a call: angle, speed, spin from the hack.
export function aimForCall(state, team, callKey) {
  const hack = { x: SHEET.hackX + 30, y: SHEET.centreY };
  const target = bestOpponentStone(state.stones, team);
  const own = bestOwnStone(state.stones, team);
  let aimX = SHEET.houseX, aimY = SHEET.houseY, speed = THROW.drawSpeed, spin = 0.55;
  if (callKey === 'guard') {
    const guardOf = own || { x: SHEET.houseX, y: SHEET.houseY };
    aimX = guardOf.x - 118; aimY = guardOf.y;
    speed = THROW.guardSpeed;
  } else if (callKey === 'takeout' && target) {
    aimX = target.x; aimY = target.y;
    speed = THROW.takeoutSpeed; spin = 0.18;
  } else if (callKey === 'freeze' && target) {
    aimX = target.x - 38; aimY = target.y;
    speed = THROW.drawSpeed + 26; spin = 0.4;
  }
  // Aim a touch wide: the curl will bend the stone back toward the target.
  const angle = Math.atan2(aimY - hack.y, aimX - hack.x) - spin * 0.028;
  return { angle, speed, spin, aimX, aimY };
}

// The AI skip: picks a call from the position, then throws it with error.
export function aiChooseCall(state, team, rng) {
  const priced = priceShotCalls(state, team).filter((c) => c.make > 0);
  const counting = countingStones(state.stones);
  const stonesLeft = 16 - state.stoneNumber;
  let pick;
  if (counting.team !== team && counting.points >= 2 && priced.some((c) => c.key === 'takeout')) {
    pick = priced.find((c) => c.key === 'takeout');
  } else if (counting.team === team && state.stoneNumber < 12 && priced.some((c) => c.key === 'guard')) {
    pick = priced.find((c) => c.key === 'guard');
  } else if (stonesLeft <= 1) {
    pick = priced.find((c) => c.key === 'draw') || priced[0];
  } else {
    const weights = priced.map((c) => c.make);
    let roll = rng() * weights.reduce((a, b) => a + b, 0);
    pick = priced[priced.length - 1];
    for (let i = 0; i < priced.length; i++) {
      roll -= weights[i];
      if (roll <= 0) { pick = priced[i]; break; }
    }
  }
  return pick;
}

export function aiThrowPlan(state, team, skill, rng) {
  const call = aiChooseCall(state, team, rng);
  const aim = aimForCall(state, team, call.key);
  const angleError = (rng() - 0.5) * 0.030 * (1.25 - skill);
  const speedError = (rng() - 0.5) * 46 * (1.25 - skill);
  return {
    call: call.key,
    label: call.label,
    angle: aim.angle + angleError,
    speed: aim.speed + speedError,
    spin: aim.spin * (rng() > 0.5 ? 1 : -1),
    sweepFrom: 1.6 + rng() * 2.2,
    sweepStrength: 0.55 + skill * 0.45,
  };
}

export const SKIP_PROFILES = [
  { rink: 'Harbour Shed', skip: 'M. Vane', style: 'Draws first, asks later', skill: 0.35 },
  { rink: 'Pebble Yard', skip: 'T. Okafor', style: 'Guard-heavy, patient', skill: 0.48 },
  { rink: 'Aurora Dome', skip: 'S. Lindqvist', style: 'Freezes like a surgeon', skill: 0.60 },
  { rink: 'Kestrel Arena', skip: 'R. Kestrel', style: 'Takeout artist', skill: 0.72 },
  { rink: 'Northlight Hall', skip: 'A. Bergström', style: 'Reads wear like print', skill: 0.84 },
  { rink: 'The Button Room', skip: 'E. Hammer', style: 'Never blinks with hammer', skill: 0.95 },
];
