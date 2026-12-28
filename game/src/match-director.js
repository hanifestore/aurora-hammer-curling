// match-director.js — Aurora Hammer: read the wear, call one of four priced
// shots, set line, weight and curl, throw, then spend your sweep crew's arms
// to bend the stone home. Ten ends against a named Kestrel skip, hammer
// passing to whoever did not score, up a ladder of six northern rinks.

import {
  SHEET, STONE_R, TEAM, paintArenaBackdrop, paintIceSheet, paintStone,
  paintBrushTrail, paintSweeper, seededRandom,
} from './ice-sheet-painter.js';
import {
  THROW, makeStone, wearZonesForEnd, stepStone, collideStones, anyStoneMoving,
  removeDeadStones, distanceToButton, previewThrow,
} from './stone-physics-curl.js';
import {
  scoreEnd, nextHammer, throwerOfStone, matchWinner, gradeShot, countingStones,
} from './end-scorer-hammer.js';
import { priceShotCalls, aimForCall, aiThrowPlan, SKIP_PROFILES } from './shot-caller-ai.js';
import {
  makeSweepCrew, sweepStrength, refillCrew, recordTrailPoint,
} from './sweep-crew-stamina.js';
import {
  paintTopBar, paintSidePanel, paintFooter, paintBanner, paintLadder, CARD_RECTS,
} from './broadcast-hud.js';
import {
  ensureAudio, toggleMute, startRumble, setRumble, stopRumble, clack, callBell, crowdSwell,
} from './rumble-sound-synth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';
const SEED = Number(params.get('seed') || 20261229);
const rng = seededRandom(SEED);

const state = {
  end: 1, totalEnds: 10, score: [0, 0], hammer: 0,
  stoneNumber: 1, turnTeam: 1, stones: [], thrownCount: [0, 0], nextId: 1,
  phase: 'aiming', selectedCall: 'draw',
  aim: { angle: 0, speed: THROW.drawSpeed, spin: 0.55 },
  wear: wearZonesForEnd(1, SEED), crew: makeSweepCrew(),
  log: [], ledger: [], endScores: [], rinkIndex: 2,
  career: loadCareer(), message: '', banner: null, bannerUntil: 0,
  sliding: null, aiPlan: null, aiAt: 0, slideStartedAt: 0,
  showHelp: false, showLadder: false, paused: false, staged: false,
  sweepHeld: false, lastTrail: [], throwCall: 'draw', hitTarget: false,
};

function loadCareer() {
  try {
    const raw = localStorage.getItem('aurora-hammer-career');
    if (raw) return { wins: 0, losses: 0, cleared: 2, ...JSON.parse(raw) };
  } catch (e) { /* private mode: career simply does not persist */ }
  return { wins: 0, losses: 0, cleared: 2 };
}
function saveCareer() {
  try { localStorage.setItem('aurora-hammer-career', JSON.stringify(state.career)); } catch (e) { /* ignore */ }
}

function say(line) {
  state.log.push(line);
  if (state.log.length > 24) state.log.shift();
  statusEl.textContent = line;
}

function refreshCards() {
  state.callCards = priceShotCalls(state, state.turnTeam);
  const selected = state.callCards.find((c) => c.key === state.selectedCall);
  if (!selected || selected.make <= 0) {
    const first = state.callCards.find((c) => c.make > 0);
    if (first) state.selectedCall = first.key;
  }
}

function adoptAimForCall() {
  const aim = aimForCall(state, state.turnTeam, state.selectedCall);
  state.aim = { angle: aim.angle, speed: aim.speed, spin: aim.spin };
}

function beginEnd(end, hammer) {
  state.end = end;
  state.hammer = hammer;
  state.stones = [];
  state.thrownCount = [0, 0];
  state.stoneNumber = 1;
  state.wear = wearZonesForEnd(end, SEED);
  state.crew = makeSweepCrew();
  state.lastTrail = [];
  beginStone();
  say(`End ${end}: ${TEAM[hammer].name} holds the hammer.`);
}

function beginStone() {
  state.turnTeam = throwerOfStone(state.stoneNumber, state.hammer);
  state.phase = 'aiming';
  state.sliding = null;
  state.aiPlan = null;
  refreshCards();
  adoptAimForCall();
  if (state.turnTeam === 0) {
    state.message = `Stone ${state.stoneNumber}/16 — call it, aim with the mouse, ENTER to throw.`;
  } else {
    state.message = `${SKIP_PROFILES[state.rinkIndex].skip} is reading the house…`;
    state.aiAt = performance.now() + 1100;
  }
}

function throwStone(team, callKey, angle, speed, spin) {
  const stone = makeStone(state.nextId++, team, ++state.thrownCount[team]);
  stone.thrown = true;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.handleAngle = spin >= 0 ? -0.7 : 0.7;
  stone.moving = true;
  state.stones.push(stone);
  state.sliding = stone;
  state.throwCall = callKey;
  state.hitTarget = false;
  state.phase = 'sliding';
  state.slideStartedAt = performance.now();
  state.crew.trail = [{ x: stone.x, y: stone.y }];
  const card = state.callCards.find((c) => c.key === callKey);
  say(`${TEAM[team].name} #${stone.number}: ${card ? card.label.toLowerCase() : callKey} at ${Math.round(speed / 12.5)} ft/s.`);
  state.message = team === 0
    ? 'SWEEP! Hold SPACE to melt the pebble and hold the line.'
    : 'Kestrel sweepers are on it — watch the curl die.';
  startRumble();
  callBell();
}

function finishStone() {
  stopRumble();
  const stone = state.sliding;
  state.lastTrail = state.crew.trail;
  refillCrew(state.crew);
  const removed = removeDeadStones(state.stones);
  for (const { stone: dead, why } of removed) {
    say(`${TEAM[dead.team].name} #${dead.number} removed — ${why}.`);
  }
  const restDist = distanceToButton(stone);
  const grade = gradeShot(state.throwCall, restDist, state.hitTarget, !stone.inPlay);
  state.ledger.push({ team: stone.team, grade, call: state.throwCall });
  if (stone.inPlay && restDist <= 34) crowdSwell(true);
  else if (state.hitTarget) crowdSwell(false);
  say(stone.inPlay
    ? `${TEAM[stone.team].name} #${stone.number} rests ${Math.max(0, Math.round((restDist - STONE_R) / 12.5))} ft from the button (graded ${grade}/4).`
    : `${TEAM[stone.team].name} #${stone.number} is out of play (graded ${grade}/4).`);

  if (state.stoneNumber >= 16) { finishEnd(); return; }
  state.stoneNumber += 1;
  beginStone();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const line = [0, 0];
  if (result.team >= 0) {
    state.score[result.team] += result.points;
    line[result.team] = result.points;
  }
  state.endScores[state.end - 1] = line;
  state.phase = 'endBanner';
  const winner = matchWinner(state.score, state.end, state.totalEnds);
  if (winner >= 0) { finishMatch(winner); return; }
  if (winner === -2) {
    state.totalEnds += 1;
    state.banner = {
      title: 'TIED — EXTRA END',
      lines: [
        `${result.headline}. Score ${state.score[0]}-${state.score[1]} after ${state.end} ends.`,
        'One more end. Hammer to the team that did not score.',
      ],
    };
  } else {
    state.banner = {
      title: result.blank ? 'BLANK END' : `${TEAM[result.team].name} SCORES ${result.points}`,
      lines: [
        `End ${state.end} done: Aurora ${state.score[0]} — ${state.score[1]} Kestrel.`,
        result.blank ? 'No counters: the hammer stays where it is.' : `Hammer passes to ${TEAM[nextHammer(state.hammer, result)].name}.`,
      ],
    };
  }
  state.nextEnd = { end: state.end + 1, hammer: nextHammer(state.hammer, result) };
  state.bannerUntil = performance.now() + 3200;
  state.message = state.banner.title;
  crowdSwell(result.points >= 3);
}

function finishMatch(winner) {
  state.phase = 'matchEnd';
  if (winner === 0) {
    state.career.wins += 1;
    state.career.cleared = Math.min(5, Math.max(state.career.cleared, state.rinkIndex + 1));
  } else {
    state.career.losses += 1;
  }
  saveCareer();
  state.banner = {
    title: winner === 0 ? 'AURORA TAKES THE RINK' : 'KESTREL HOLDS THE ICE',
    lines: [
      `Final: Aurora ${state.score[0]} — ${state.score[1]} Kestrel over ${state.end} ends.`,
      winner === 0
        ? `Next rink unlocked: ${SKIP_PROFILES[Math.min(5, state.rinkIndex + 1)].rink}. Press L for the ladder.`
        : `${SKIP_PROFILES[state.rinkIndex].skip} keeps the sheet. Press R to run it back.`,
      'R — new match · L — ladder of 6 rinks',
    ],
  };
  state.message = state.banner.title;
  crowdSwell(winner === 0);
}

function newMatch(rinkIndex) {
  state.rinkIndex = rinkIndex;
  state.score = [0, 0];
  state.totalEnds = 10;
  state.endScores = [];
  state.ledger = [];
  state.log = [];
  state.banner = null;
  state.showLadder = false;
  beginEnd(1, rng() > 0.5 ? 0 : 1);
  say(`Welcome to ${SKIP_PROFILES[rinkIndex].rink}. ${SKIP_PROFILES[rinkIndex].skip} skips Kestrel.`);
}

// ---- staged positions for screenshots: real game state, frozen mid-drama ----
function placeStone(team, number, x, y) {
  const stone = makeStone(state.nextId++, team, number);
  stone.x = x; stone.y = y; stone.thrown = true;
  stone.handleAngle = (number % 3 - 1) * 0.8;
  state.stones.push(stone);
  state.thrownCount[team] = Math.max(state.thrownCount[team], number);
  return stone;
}

function stageShot(name) {
  state.staged = true;
  state.rinkIndex = 2;
  if (name === 'mid') {
    state.end = 7; state.score = [5, 4]; state.hammer = 0; state.stoneNumber = 13;
    state.endScores = [[1, 0], [0, 2], [2, 0], [0, 1], [1, 0], [1, 1]];
    state.wear = wearZonesForEnd(7, SEED);
    placeStone(0, 5, 736, 388); placeStone(0, 7, 763, 425); placeStone(0, 3, 701, 440);
    placeStone(1, 6, 757, 371); placeStone(1, 4, 715, 361); placeStone(1, 8, 794, 403);
    placeStone(0, 2, 612, 366); placeStone(1, 3, 630, 438);
    placeStone(0, 4, 666, 316); placeStone(1, 5, 832, 454);
    placeStone(0, 6, 862, 338); placeStone(1, 7, 578, 298);
    const sliding = placeStone(0, 8, 468, 384);
    sliding.moving = true; sliding.vx = 150; sliding.spin = 0.55;
    state.sliding = sliding;
    state.phase = 'sliding'; state.turnTeam = 0; state.throwCall = 'draw';
    state.crew.stamina = 62;
    state.crew.trail = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      state.crew.trail.push({ x: 134 + t * 334, y: 400 - Math.sin(t * 2.4) * 26 - t * 8 });
    }
    state.ledger = [
      ...Array.from({ length: 20 }, () => ({ team: 0, grade: 3 })),
      ...Array.from({ length: 20 }, () => ({ team: 1, grade: 3 })),
    ];
    state.log = [
      'End 7: Aurora holds the hammer, up 5-4.',
      'Kestrel #6 sits shot, 2 ft off the button.',
      'AURORA #8: draw to button at 27 ft/s.',
      'Sweepers on it — the curl is holding…',
    ];
    state.message = 'SWEEP! Hold SPACE — melt the pebble, hold the line, bite the button.';
  } else if (name === 'aim') {
    state.end = 3; state.score = [2, 2]; state.hammer = 1; state.stoneNumber = 9;
    state.endScores = [[2, 0], [0, 2]];
    state.wear = wearZonesForEnd(3, SEED);
    placeStone(1, 4, 742, 394); placeStone(0, 3, 770, 428);
    placeStone(1, 2, 618, 372); placeStone(0, 4, 700, 330);
    placeStone(1, 5, 806, 356); placeStone(0, 2, 640, 452);
    placeStone(1, 3, 668, 478); placeStone(0, 5, 848, 430);
    state.turnTeam = 0; state.phase = 'aiming';
    state.lastTrail = [];
    for (let i = 0; i <= 22; i++) {
      const t = i / 22;
      state.lastTrail.push({ x: 134 + t * 566, y: 400 + Math.sin(t * 2.1) * 30 + t * 28 });
    }
    state.ledger = [
      ...Array.from({ length: 8 }, () => ({ team: 0, grade: 3 })),
      ...Array.from({ length: 8 }, () => ({ team: 1, grade: 2 })),
    ];
    state.log = [
      'End 3: Kestrel holds the hammer, 2-2.',
      'Their #4 is shot stone on the button.',
      'Guard is up; the centre line is a wall.',
      'Your call: freeze it or peel the guard?',
    ];
    state.message = 'Stone 9/16 — pick a call (1-4), bend the ghost line, ENTER to throw.';
  } else if (name === 'score') {
    state.end = 8; state.score = [6, 4]; state.hammer = 1; state.stoneNumber = 16;
    state.endScores = [[1, 0], [0, 2], [1, 0], [0, 1], [0, 0], [1, 1], [0, 0]];
    state.wear = wearZonesForEnd(8, SEED);
    placeStone(0, 8, 744, 396); placeStone(0, 6, 766, 420); placeStone(0, 5, 724, 428);
    placeStone(1, 7, 786, 348); placeStone(1, 4, 706, 366);
    placeStone(0, 3, 620, 380); placeStone(1, 3, 636, 442);
    placeStone(0, 4, 664, 318); placeStone(1, 6, 836, 448);
    placeStone(0, 7, 858, 336); placeStone(1, 8, 792, 452);
    placeStone(1, 5, 584, 306); placeStone(0, 2, 598, 486);
    state.turnTeam = 1; state.phase = 'endScore';
    state.lastTrail = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      state.lastTrail.push({ x: 134 + t * 610, y: 400 - Math.sin(t * 2.6) * 22 - t * 4 });
    }
    state.ledger = [
      ...Array.from({ length: 24 }, () => ({ team: 0, grade: 3 })),
      ...Array.from({ length: 24 }, () => ({ team: 1, grade: 3 })),
    ];
    state.log = [
      'End 8 measured: three Aurora counters.',
      'Closest Kestrel stone is 3 ft out.',
      'Aurora scores 3 and leads 6-4.',
      'Hammer passes to Kestrel for end 9.',
    ];
    state.message = 'End 8: AURORA SCORES 3 — dashed stones count, hammer to Kestrel.';
  } else if (name === 'matchpoint') {
    state.end = 10; state.score = [6, 6]; state.hammer = 0; state.stoneNumber = 16;
    state.endScores = [[1, 0], [0, 2], [2, 0], [0, 1], [1, 0], [1, 1], [1, 0], [0, 1], [0, 0]];
    state.wear = wearZonesForEnd(10, SEED);
    placeStone(1, 8, 750, 392); placeStone(0, 7, 772, 424); placeStone(1, 6, 718, 368);
    placeStone(0, 5, 704, 442); placeStone(1, 4, 798, 398);
    placeStone(0, 3, 614, 374); placeStone(1, 3, 632, 440);
    placeStone(0, 4, 662, 314); placeStone(1, 7, 840, 452);
    placeStone(0, 6, 864, 334); placeStone(1, 5, 580, 302);
    const sliding = placeStone(0, 8, 566, 408);
    sliding.moving = true; sliding.vx = 96; sliding.spin = -0.5;
    state.sliding = sliding;
    state.phase = 'sliding'; state.turnTeam = 0; state.throwCall = 'draw';
    state.crew.stamina = 34;
    state.crew.trail = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      state.crew.trail.push({ x: 134 + t * 432, y: 400 + Math.sin(t * 2.8) * 24 + t * 8 });
    }
    state.ledger = [
      ...Array.from({ length: 30 }, () => ({ team: 0, grade: 3 })),
      ...Array.from({ length: 30 }, () => ({ team: 1, grade: 3 })),
    ];
    state.log = [
      'End 10, 6-6. Last stone of the match.',
      'Kestrel #8 is shot. Aurora holds hammer.',
      'AURORA #8: draw for the rink at 26 ft/s.',
      'Crew is spent — this one curls on its own…',
    ];
    state.message = 'MATCH STONE — sweep the last metres or trust the curl.';
  }
  refreshCards();
  adoptAimForCall();
  if (name === 'aim') state.selectedCall = 'freeze';
  refreshCards();
  adoptAimForCall();
}

// ---- input ----
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (800 / rect.height),
  };
}

canvas.addEventListener('pointermove', (event) => {
  if (state.phase !== 'aiming' || state.turnTeam !== 0 || state.staged) return;
  const p = canvasPoint(event);
  if (p.x > SHEET.x && p.x < SHEET.x + SHEET.w && p.y > SHEET.y && p.y < SHEET.y + SHEET.h) {
    const hack = { x: SHEET.hackX + 30, y: SHEET.centreY };
    const angle = Math.atan2(p.y - hack.y, p.x - hack.x);
    state.aim.angle = Math.max(-0.22, Math.min(0.22, angle));
  }
});

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  if (state.staged) return;
  const p = canvasPoint(event);
  const card = CARD_RECTS.find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
  if (card && state.phase === 'aiming' && state.turnTeam === 0) {
    const priced = state.callCards.find((c) => c.key === card.key);
    if (priced && priced.make > 0) {
      state.selectedCall = card.key;
      adoptAimForCall();
      callBell();
    }
    return;
  }
  if (state.phase === 'sliding') { state.sweepHeld = true; return; }
  if (state.phase === 'aiming' && state.turnTeam === 0 &&
      p.x > SHEET.x && p.x < SHEET.x + SHEET.w && p.y > SHEET.y && p.y < SHEET.y + SHEET.h) {
    throwStone(0, state.selectedCall, state.aim.angle, state.aim.speed, state.aim.spin);
  }
});
window.addEventListener('pointerup', () => { state.sweepHeld = false; });
canvas.addEventListener('wheel', (event) => {
  if (state.phase !== 'aiming' || state.turnTeam !== 0) return;
  event.preventDefault();
  state.aim.speed = clamp(state.aim.speed - Math.sign(event.deltaY) * 7, THROW.minSpeed, THROW.maxSpeed);
}, { passive: false });

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  ensureAudio();
  if (key === ' ') { state.sweepHeld = true; event.preventDefault(); return; }
  if (key === 'm') { say(toggleMute() ? 'Sound off.' : 'Sound on.'); return; }
  if (key === 'h') { state.showHelp = !state.showHelp; return; }
  if (key === 'l') { state.showLadder = !state.showLadder; return; }
  if (key === 'p') { state.paused = !state.paused; return; }
  if (key === 'r' && !state.staged) { newMatch(state.rinkIndex); return; }
  if (state.showLadder && /^[1-6]$/.test(key)) {
    const idx = Number(key) - 1;
    if (idx <= state.career.cleared) newMatch(idx);
    return;
  }
  if (state.phase !== 'aiming' || state.turnTeam !== 0 || state.staged) return;
  if (/^[1-4]$/.test(key)) {
    const card = state.callCards[Number(key) - 1];
    if (card && card.make > 0) { state.selectedCall = card.key; adoptAimForCall(); callBell(); }
  } else if (key === 'arrowleft') state.aim.angle = clamp(state.aim.angle - 0.006, -0.22, 0.22);
  else if (key === 'arrowright') state.aim.angle = clamp(state.aim.angle + 0.006, -0.22, 0.22);
  else if (key === 'arrowup') state.aim.speed = clamp(state.aim.speed + 7, THROW.minSpeed, THROW.maxSpeed);
  else if (key === 'arrowdown') state.aim.speed = clamp(state.aim.speed - 7, THROW.minSpeed, THROW.maxSpeed);
  else if (key === 'q') state.aim.spin = clamp(state.aim.spin - 0.12, -1, 1);
  else if (key === 'e') state.aim.spin = clamp(state.aim.spin + 0.12, -1, 1);
  else if (key === 'enter') throwStone(0, state.selectedCall, state.aim.angle, state.aim.speed, state.aim.spin);
  if (key.startsWith('arrow')) event.preventDefault();
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') state.sweepHeld = false;
});

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// ---- simulation ----
let lastTime = performance.now();
function update(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  if (!state.paused && !state.staged) {
    if (state.phase === 'aiming' && state.turnTeam === 1 && now >= state.aiAt) {
      const skill = SKIP_PROFILES[state.rinkIndex].skill;
      state.aiPlan = aiThrowPlan(state, 1, skill, rng);
      state.selectedCall = state.aiPlan.call;
      refreshCards();
      throwStone(1, state.aiPlan.call, state.aiPlan.angle, state.aiPlan.speed, state.aiPlan.spin);
    }
    if (state.phase === 'sliding') {
      const elapsed = (now - state.slideStartedAt) / 1000;
      const wantSweep = state.turnTeam === 0
        ? state.sweepHeld
        : state.aiPlan && elapsed > state.aiPlan.sweepFrom;
      const steps = 3;
      for (let i = 0; i < steps; i++) {
        const sweep = state.sliding && state.sliding.moving
          ? sweepStrength(state.crew, wantSweep, dt / steps) * (state.turnTeam === 1 && state.aiPlan ? state.aiPlan.sweepStrength : 1)
          : 0;
        for (const stone of state.stones) {
          if (stone.inPlay && stone.moving) {
            stepStone(stone, dt / steps, state.wear, stone === state.sliding ? sweep : 0);
          }
        }
        for (let a = 0; a < state.stones.length; a++) {
          for (let b = a + 1; b < state.stones.length; b++) {
            const sa = state.stones[a], sb = state.stones[b];
            if (!sa.inPlay || !sb.inPlay) continue;
            const impact = collideStones(sa, sb);
            if (impact > 24) {
              clack(impact);
              if (sa === state.sliding || sb === state.sliding) {
                const other = sa === state.sliding ? sb : sa;
                if (other.team !== state.turnTeam) state.hitTarget = true;
              }
            }
          }
        }
      }
      if (state.sliding) {
        recordTrailPoint(state.crew, state.sliding.x, state.sliding.y);
        const speed = Math.hypot(state.sliding.vx, state.sliding.vy);
        setRumble(speed / THROW.maxSpeed, state.crew.sweeping);
      }
      if (!anyStoneMoving(state.stones)) finishStone();
    }
    if (state.phase === 'endBanner' && now >= state.bannerUntil && state.nextEnd) {
      const { end, hammer } = state.nextEnd;
      state.banner = null;
      state.nextEnd = null;
      beginEnd(end, hammer);
    }
  }
  render(now);
  requestAnimationFrame(update);
}

// ---- rendering ----
function render(now) {
  ctx.clearRect(0, 0, 1280, 800);
  paintArenaBackdrop(ctx, 1280, 800);
  paintTopBar(ctx, state);
  paintIceSheet(ctx, state.wear);

  const trail = state.phase === 'sliding' ? state.crew.trail : state.lastTrail;
  paintBrushTrail(ctx, trail, state.phase === 'sliding' ? 1 : 0.55);

  if (state.phase === 'aiming' && state.turnTeam === 0) paintAimGhost();
  if (state.phase === 'aiming') paintHackStone();

  const counting = countingStones(state.stones);
  const countingIds = new Set(counting.stones.map((s) => s.id));
  const selected = state.callCards ? state.callCards.find((c) => c.key === state.selectedCall) : null;
  const sorted = [...state.stones].filter((s) => s.inPlay).sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    paintStone(ctx, stone, {
      counting: countingIds.has(stone.id),
      target: state.phase === 'aiming' && selected && selected.targetId === stone.id &&
        (state.selectedCall === 'takeout' || state.selectedCall === 'freeze'),
    });
  }

  if (state.phase === 'sliding' && state.sliding) {
    const s = state.sliding;
    const phase = now / 90;
    paintSweeper(ctx, s.x + 26, s.y - 34, s.team, phase, false);
    paintSweeper(ctx, s.x + 26, s.y + 36, s.team, phase + 2.4, false);
    paintSpeedTag(s);
  }
  if (state.phase === 'endScore') paintMeasureLines(counting);

  paintSidePanel(ctx, state);
  paintFooter(ctx, state);
  if (state.banner && (state.phase === 'endBanner' || state.phase === 'matchEnd')) {
    paintBanner(ctx, state.banner.title, state.banner.lines, TEAM[0].glow);
  }
  if (state.showLadder) paintLadder(ctx, state);
  if (state.showHelp) {
    paintBanner(ctx, 'HOW TO SKIP', [
      '1-4 pick a priced call: draw, guard, takeout, freeze.',
      'Mouse sets the line, wheel or ↑/↓ sets weight, Q/E turns the handle.',
      'ENTER or click throws. Hold SPACE while it runs to sweep:',
      'brushing melts the pebble — straighter, farther — but arms tire.',
      'Closest stone counts; every stone inside theirs adds a point.',
      'Hammer (last stone) passes to whoever did not score. L: ladder.',
    ], '#ffc95c');
  }
  if (state.paused) paintBanner(ctx, 'PAUSED', ['Press P to resume. The ice waits.'], '#ffc95c');
}

function paintHackStone() {
  const ghost = makeStone(-9, state.turnTeam, state.thrownCount[state.turnTeam] + 1);
  paintStone(ctx, ghost, {});
  ctx.fillStyle = 'rgba(11,34,51,0.8)';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.turnTeam === 0 ? 'YOUR STONE' : 'KESTREL STONE', ghost.x, ghost.y - STONE_R - 10);
}

function paintAimGhost() {
  const preview = previewThrow(state.stones, state.wear, state.aim.angle, state.aim.speed, state.aim.spin, null);
  ctx.save();
  ctx.strokeStyle = 'rgba(14,155,138,0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 8]);
  ctx.beginPath();
  preview.path.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  // Rest marker with the predicted distance to the button.
  ctx.beginPath(); ctx.arc(preview.restX, preview.restY, STONE_R, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(14,155,138,0.9)'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = 'rgba(7,60,52,0.92)';
  const label = preview.restDist <= SHEET.ring12 + STONE_R
    ? `rests ${Math.max(0, Math.round((preview.restDist - STONE_R) / 12.5))} ft out`
    : 'rests outside the house';
  ctx.font = '800 12px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 18;
  ctx.beginPath();
  ctx.roundRect(clamp(preview.restX - w / 2, SHEET.x + 8, SHEET.x + SHEET.w - w - 8), preview.restY - 46, w, 22, 7);
  ctx.fill();
  ctx.fillStyle = '#d9fff4';
  ctx.textAlign = 'center';
  ctx.fillText(label, clamp(preview.restX, SHEET.x + 8 + w / 2, SHEET.x + SHEET.w - 8 - w / 2), preview.restY - 31);
  ctx.restore();
}

function paintSpeedTag(stone) {
  const speed = Math.hypot(stone.vx, stone.vy);
  ctx.save();
  ctx.font = '800 12px system-ui, sans-serif';
  const label = `${TEAM[stone.team].short} #${stone.number} · ${(speed / 12.5).toFixed(1)} ft/s${state.crew.sweeping || state.staged ? ' · SWEEPING' : ''}`;
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(7,32,48,0.9)';
  ctx.beginPath();
  ctx.roundRect(clamp(stone.x - w / 2, SHEET.x + 8, SHEET.x + SHEET.w - w - 8), stone.y - 78, w, 23, 7);
  ctx.fill();
  ctx.fillStyle = '#eaf6fb';
  ctx.textAlign = 'center';
  ctx.fillText(label, clamp(stone.x, SHEET.x + 8 + w / 2, SHEET.x + SHEET.w - 8 - w / 2), stone.y - 62);
  ctx.restore();
}

function paintMeasureLines(counting) {
  ctx.save();
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const stone of counting.stones) {
    ctx.strokeStyle = 'rgba(14,155,138,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(stone.x, stone.y);
    ctx.lineTo(SHEET.houseX, SHEET.houseY);
    ctx.stroke();
    ctx.setLineDash([]);
    const label = `${Math.max(0, Math.round((distanceToButton(stone) - STONE_R) / 12.5))} ft`;
    ctx.fillStyle = 'rgba(7,60,52,0.92)';
    const w = ctx.measureText(label).width + 14;
    ctx.beginPath();
    ctx.roundRect((stone.x + SHEET.houseX) / 2 - w / 2, (stone.y + SHEET.houseY) / 2 - 24, w, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#d9fff4';
    ctx.fillText(label, (stone.x + SHEET.houseX) / 2, (stone.y + SHEET.houseY) / 2 - 10);
  }
  ctx.restore();
}

// ---- boot ----
if (SHOT) stageShot(SHOT);
else newMatch(2);
requestAnimationFrame(update);
