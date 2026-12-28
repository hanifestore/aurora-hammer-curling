// end-scorer-hammer.js — the rules that turn sixteen stones into a score:
// who counts, the hammer passing to the team that did not score, blank ends,
// the free-guard protection, extra ends, and the shot-percentage ledger.

import { distanceToButton, inHouse, inFreeGuardZone } from './stone-physics-curl.js';

export const STONES_PER_TEAM = 8;
export const STONES_PER_END = 16;
export const FREE_GUARD_UNTIL = 5; // first five stones: guards are protected

export function countingStones(stones) {
  const inPlay = stones.filter((s) => s.inPlay && inHouse(s));
  if (inPlay.length === 0) return { team: -1, stones: [], points: 0 };
  const sorted = [...inPlay].sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const bestTeam = sorted[0].team;
  const bestOther = sorted.find((s) => s.team !== bestTeam);
  const limit = bestOther ? distanceToButton(bestOther) : Infinity;
  const counting = sorted.filter((s) => s.team === bestTeam && distanceToButton(s) < limit);
  return { team: bestTeam, stones: counting, points: counting.length };
}

export function scoreEnd(stones) {
  const result = countingStones(stones);
  return {
    ...result,
    blank: result.points === 0,
    headline: result.points === 0
      ? 'Blank end — hammer stays'
      : `${result.points} point${result.points > 1 ? 's' : ''} on the board`,
  };
}

// The hammer (last stone) goes to the team that did not score; a blank keeps it.
export function nextHammer(currentHammer, endResult) {
  if (endResult.blank) return currentHammer;
  return 1 - endResult.team;
}

// Who throws stone N (1-based) of an end: teams alternate, hammer team last.
export function throwerOfStone(stoneNumber, hammerTeam) {
  const firstTeam = 1 - hammerTeam;
  return stoneNumber % 2 === 1 ? firstTeam : hammerTeam;
}

export function guardIsProtected(stone, stoneNumber) {
  return stoneNumber <= FREE_GUARD_UNTIL && inFreeGuardZone(stone);
}

export function matchWinner(score, endsPlayed, totalEnds) {
  if (endsPlayed < totalEnds) return -1;
  if (score[0] === score[1]) return -2; // tied: extra end
  return score[0] > score[1] ? 0 : 1;
}

// Shot ledger: every throw graded 0-4 like a real skip's chart.
export function gradeShot(call, restDist, hitTarget, removedOwn) {
  if (removedOwn) return 0;
  if (call === 'takeout') return hitTarget ? 4 : 1;
  if (call === 'guard') return restDist > 150 && restDist < 320 ? 4 : restDist <= 150 ? 2 : 1;
  if (restDist <= 30) return 4;
  if (restDist <= 70) return 3;
  if (restDist <= 130) return 2;
  if (restDist <= 190) return 1;
  return 0;
}

export function shotPercent(ledger, team) {
  const mine = ledger.filter((e) => e.team === team);
  if (mine.length === 0) return 0;
  const earned = mine.reduce((sum, e) => sum + e.grade, 0);
  return Math.round((earned / (mine.length * 4)) * 100);
}

export function endByEndLine(endScores, totalEnds) {
  const line = [];
  for (let e = 0; e < totalEnds; e++) {
    const s = endScores[e];
    line.push(s ? `${s[0]}-${s[1]}` : '·-·');
  }
  return line.join('  ');
}
