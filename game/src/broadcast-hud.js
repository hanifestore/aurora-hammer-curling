// broadcast-hud.js — the television layer over the ice: scorebug with end,
// hammer and stones left, the four priced shot-call cards, power and curl
// meters, the ice-read, shot percentages, commentary log and scope footer.
// Layout rule learned from the first screenshots: the hammer marker sits
// clear of the scorebug numerals and the ice-read line never runs under
// the shot-percentage column — nothing on this layer may overlap.

import { SHEET, TEAM, roundRect } from './ice-sheet-painter.js';
import { countingStones, shotPercent, endByEndLine } from './end-scorer-hammer.js';
import { staminaLabel } from './sweep-crew-stamina.js';
import { SKIP_PROFILES } from './shot-caller-ai.js';

export const PANEL = { x: 928, y: 76, w: 328, h: 648 };
export const CARD_RECTS = [];

const PAPER = '#eaf6fb';
const DIM = '#9fc3d6';
const GOLD = '#ffc95c';

function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(10,32,48,0.92)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(110,190,225,0.35)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  if (title) {
    ctx.fillStyle = GOLD;
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 14, y + 20);
  }
}

export function paintTopBar(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,24,38,0.94)';
  roundRect(ctx, 24, 12, 1232, 54, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(110,190,225,0.4)';
  roundRect(ctx, 24, 12, 1232, 54, 12); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PAPER;
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('AURORA HAMMER', 42, 40);
  ctx.fillStyle = DIM;
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.fillText('10 ends · 160 stones · 6 rinks · 4 shot calls', 42, 58);

  // Scorebug: both teams, hammer marker, end and stone count.
  const cx = 640;
  ctx.textAlign = 'center';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillStyle = TEAM[0].glow;
  ctx.fillText(`${TEAM[0].short} ${state.score[0]}`, cx - 118, 44);
  ctx.fillStyle = PAPER;
  ctx.fillText('—', cx, 44);
  ctx.fillStyle = TEAM[1].glow;
  ctx.fillText(`${state.score[1]} ${TEAM[1].short}`, cx + 118, 44);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  const hammerX = state.hammer === 0 ? cx - 238 : cx + 238;
  ctx.fillText('🔨 HAMMER', hammerX, 44);
  ctx.fillStyle = DIM;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(state.phase === 'matchEnd' ? 'FULL TIME' : `END ${state.end} OF ${state.totalEnds} · STONE ${Math.min(state.stoneNumber, 16)} OF 16`, cx, 60);

  const rink = SKIP_PROFILES[state.rinkIndex];
  ctx.textAlign = 'right';
  ctx.fillStyle = PAPER;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(rink.rink.toUpperCase(), 1240, 36);
  ctx.fillStyle = DIM;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(`Skip ${rink.skip} · ${rink.style}`, 1240, 55);
  ctx.restore();
}

export function paintSidePanel(ctx, state) {
  const { x, y, w } = PANEL;
  ctx.save();
  panelBox(ctx, x, y, w, PANEL.h, null);

  const counting = countingStones(state.stones);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(state.phase === 'endScore' ? 'END MEASURED' : state.turnTeam === 0 ? 'YOUR CALL, SKIP' : 'KESTREL IS CALLING…', x + 16, y + 26);
  ctx.fillStyle = PAPER;
  ctx.font = '700 13.5px system-ui, sans-serif';
  const situation = counting.points === 0
    ? 'House is open. First counter takes the end.'
    : `${TEAM[counting.team].name} counting ${counting.points} — ${counting.team === 0 ? 'protect it or add one.' : 'you must change this.'}`;
  wrapText(ctx, situation, x + 16, y + 46, w - 32, 17, 2);

  // Four priced decision cards.
  CARD_RECTS.length = 0;
  let cy = y + 84;
  state.callCards.forEach((card, i) => {
    const rect = { x: x + 14, y: cy, w: w - 28, h: 66, key: card.key };
    CARD_RECTS.push(rect);
    const selected = state.selectedCall === card.key;
    const dead = card.make <= 0;
    ctx.fillStyle = selected ? 'rgba(14,90,80,0.95)' : 'rgba(16,48,70,0.95)';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10); ctx.fill();
    ctx.strokeStyle = selected ? TEAM[0].glow : 'rgba(110,190,225,0.35)';
    ctx.lineWidth = selected ? 2.6 : 1.3;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10); ctx.stroke();
    ctx.fillStyle = dead ? '#7d97a8' : PAPER;
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillText(`${i + 1}  ${card.label}`, rect.x + 13, rect.y + 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = dead ? '#7d97a8' : card.make >= 65 ? '#5ee8b0' : card.make >= 55 ? GOLD : '#ff9d7a';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(dead ? '—' : `${card.make}%`, rect.x + rect.w - 13, rect.y + 25);
    ctx.textAlign = 'left';
    ctx.fillStyle = DIM;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(card.note, rect.x + 13, rect.y + 43);
    ctx.fillStyle = '#c8a86a';
    ctx.font = '600 11.5px system-ui, sans-serif';
    ctx.fillText(`${card.risk} · brush cost ${card.stamina}`, rect.x + 13, rect.y + 59);
    cy += 74;
  });

  // Aim meters: weight and handle.
  cy += 2;
  meter(ctx, x + 16, cy, w - 32, 'WEIGHT', (state.aim.speed - 150) / (560 - 150),
    `${Math.round(state.aim.speed / 12.5)} ft/s · ${weightWord(state.aim.speed)}`, TEAM[0].glow);
  cy += 34;
  meter(ctx, x + 16, cy, w - 32, 'CURL (Q/E)', (state.aim.spin + 1) / 2,
    state.aim.spin > 0.15 ? 'In-turn ↷ bends right late' : state.aim.spin < -0.15 ? 'Out-turn ↶ bends left late' : 'Dead straight handle', '#b79cff');
  cy += 34;
  meter(ctx, x + 16, cy, w - 32, 'SWEEP CREW (HOLD SPACE)', state.crew.stamina / 100,
    `${Math.round(state.crew.stamina)}% · ${staminaLabel(state.crew)}`, GOLD);
  cy += 42;

  // Ice read + shot percentages, side by side.
  ctx.fillStyle = GOLD;
  ctx.font = '800 11.5px system-ui, sans-serif';
  ctx.fillText('ICE READ — WEAR ZONES', x + 16, cy);
  ctx.fillText('SHOT %', x + 214, cy);
  ctx.fillStyle = PAPER;
  ctx.font = '700 12.5px system-ui, sans-serif';
  const rough = state.wear.reduce((a, z) => a + z.rough, 0) / state.wear.length;
  ctx.fillText(`Pebble drag ${Math.round(62 + rough * 14)} · ${rough > 0.62 ? 'lane slow' : 'lane keen'}`, x + 16, cy + 18);
  ctx.fillStyle = TEAM[0].glow;
  ctx.fillText(`AUR ${shotPercent(state.ledger, 0)}%`, x + 214, cy + 18);
  ctx.fillStyle = TEAM[1].glow;
  ctx.fillText(`KES ${shotPercent(state.ledger, 1)}%`, x + 272, cy + 18);
  cy += 30;
  ctx.fillStyle = DIM;
  ctx.font = '600 11.5px system-ui, sans-serif';
  ctx.fillText(`Ends: ${endByEndLine(state.endScores, state.totalEnds)}`, x + 16, cy + 12);
  cy += 24;

  // Commentary log.
  ctx.fillStyle = GOLD;
  ctx.font = '800 11.5px system-ui, sans-serif';
  ctx.fillText('FROM THE HACK', x + 16, cy + 4);
  ctx.font = '600 12.5px system-ui, sans-serif';
  state.log.slice(-4).forEach((line, i) => {
    ctx.fillStyle = i === Math.min(3, state.log.length - 1) ? PAPER : DIM;
    wrapText(ctx, line, x + 16, cy + 24 + i * 19, w - 32, 15, 1);
  });
  ctx.restore();
}

function meter(ctx, x, y, w, label, frac, value, colour) {
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = PAPER;
  ctx.font = '700 11.5px system-ui, sans-serif';
  ctx.fillText(value, x + w, y);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y + 6, w, 9, 4.5); ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, x, y + 6, Math.max(9, w * Math.max(0, Math.min(1, frac))), 9, 4.5); ctx.fill();
}

function weightWord(speed) {
  if (speed < 270) return 'guard weight';
  if (speed < 330) return 'draw weight';
  if (speed < 395) return 'firm draw / freeze';
  if (speed < 480) return 'takeout weight';
  return 'peel weight — clears the house';
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return;
      line = word;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

export function paintFooter(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,24,38,0.94)';
  roundRect(ctx, 24, 736, 1232, 52, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(110,190,225,0.35)';
  roundRect(ctx, 24, 736, 1232, 52, 12); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PAPER;
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText(state.message, 42, 758);
  ctx.fillStyle = DIM;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('1-4 call · mouse aim · ←/→ line · ↑/↓ weight · Q/E curl · ENTER throw · hold SPACE sweep · H help · M sound · R new match', 42, 778);
  ctx.textAlign = 'right';
  ctx.fillStyle = GOLD;
  ctx.font = '800 12.5px system-ui, sans-serif';
  ctx.fillText('6 rinks · 10 ends · 160 stones · 4 calls · 1 hammer', 1240, 758);
  ctx.fillStyle = DIM;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(`Career: ${state.career.wins}W-${state.career.losses}L · rinks cleared ${state.career.cleared}/6`, 1240, 778);
  ctx.restore();
}

export function paintBanner(ctx, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,18,30,0.72)';
  ctx.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);
  const bw = 560, bh = 92 + lines.length * 30;
  const bx = SHEET.x + (SHEET.w - bw) / 2, by = SHEET.y + (SHEET.h - bh) / 2;
  ctx.fillStyle = 'rgba(9,34,52,0.97)';
  roundRect(ctx, bx, by, bw, bh, 16); ctx.fill();
  ctx.strokeStyle = accent || GOLD;
  ctx.lineWidth = 2.4;
  roundRect(ctx, bx, by, bw, bh, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(title, bx + bw / 2, by + 52);
  ctx.font = '700 16.5px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  lines.forEach((line, i) => ctx.fillText(line, bx + bw / 2, by + 92 + i * 30));
  ctx.restore();
}

export function paintLadder(ctx, state) {
  ctx.save();
  const bw = 620, bh = 470;
  const bx = SHEET.x + (SHEET.w - bw) / 2, by = SHEET.y + 70;
  ctx.fillStyle = 'rgba(5,18,30,0.66)';
  ctx.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);
  ctx.fillStyle = 'rgba(9,34,52,0.97)';
  roundRect(ctx, bx, by, bw, bh, 16); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
  roundRect(ctx, bx, by, bw, bh, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('THE NORTHLIGHT LADDER', bx + bw / 2, by + 46);
  ctx.fillStyle = DIM;
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillText('Win a 10-end match to climb. Keys 1-6 pick a rink you have reached.', bx + bw / 2, by + 70);
  SKIP_PROFILES.forEach((rink, i) => {
    const ry = by + 92 + i * 56;
    const reached = i <= state.career.cleared;
    const current = i === state.rinkIndex;
    ctx.fillStyle = current ? 'rgba(14,90,80,0.9)' : 'rgba(16,48,70,0.9)';
    roundRect(ctx, bx + 28, ry, bw - 56, 46, 10); ctx.fill();
    ctx.strokeStyle = current ? TEAM[0].glow : 'rgba(110,190,225,0.3)';
    roundRect(ctx, bx + 28, ry, bw - 56, 46, 10); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = reached ? PAPER : '#7d97a8';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${rink.rink}`, bx + 46, ry + 29);
    ctx.textAlign = 'right';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = reached ? DIM : '#5d7688';
    ctx.fillText(reached ? `${rink.skip} · ${rink.style}` : 'locked — win the rink below', bx + bw - 46, ry + 29);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText('ENTER — play this rink      L — close ladder', bx + bw / 2, by + bh - 22);
  ctx.restore();
}
