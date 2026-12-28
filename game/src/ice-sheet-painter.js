// ice-sheet-painter.js — paints the whole rink from above: pebbled ice with
// aurora light pooled on it, the house, hog lines, hacks, boards, crowd rows,
// worn glide tracks and the glossy brush trail a swept stone leaves behind.
// Everything is drawn, nothing is loaded: the sheet is the same every visit
// except the wear pattern, which the match seeds per end.

export const SHEET = {
  x: 24, y: 76, w: 888, h: 648,          // the ice rectangle on the 1280x800 stage
  houseX: 748, houseY: 400,              // the button (tee) the stones hunt
  ring12: 150, ring8: 100, ring4: 54, button: 19,
  hackX: 104, hogNearX: 252, hogFarX: 588, backX: 912 - 24,
  centreY: 400,
};
export const STONE_R = 17;

const INK = '#0b2233';
export const TEAM = [
  { key: 'aurora', name: 'AURORA', short: 'AUR', handle: '#0e9b8a', handleDark: '#076b5f', glow: '#37e0c4' },
  { key: 'kestrel', name: 'KESTREL', short: 'KES', handle: '#e8862a', handleDark: '#a85a10', glow: '#ffb35c' },
];

// Deterministic speckle so screenshots and replays match pixel for pixel.
export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { roundRect };

export function paintArenaBackdrop(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1e30');
  g.addColorStop(0.55, '#071826');
  g.addColorStop(1, '#050f1a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Aurora ribbons drifting over the dark end of the hall.
  const ribbons = [
    ['rgba(55,224,196,0.16)', 26, 54],
    ['rgba(120,90,255,0.13)', 58, 40],
    ['rgba(55,180,255,0.10)', 92, 30],
  ];
  for (const [colour, baseY, amp] of ribbons) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = baseY + Math.sin(x / 190 + baseY) * amp * 0.4 + Math.sin(x / 57) * 5;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.lineTo(W, 0); ctx.lineTo(0, 0); ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  }
}

export function paintIceSheet(ctx, wear) {
  const { x, y, w, h } = SHEET;
  ctx.save();
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 18);
  ctx.fillStyle = '#12344a';
  ctx.fill();
  roundRect(ctx, x, y, w, h, 14);
  ctx.clip();

  // Ice body: pale blue-white, colder and darker toward the hack end.
  const ice = ctx.createLinearGradient(x, y, x + w, y + h);
  ice.addColorStop(0, '#cfe6f2');
  ice.addColorStop(0.45, '#e8f4fa');
  ice.addColorStop(0.8, '#d9edf7');
  ice.addColorStop(1, '#c4dfef');
  ctx.fillStyle = ice;
  ctx.fillRect(x, y, w, h);

  // Aurora light pooled on the ice — the rink's namesake reflection.
  const pools = [
    [300, 210, 340, 'rgba(55,224,196,0.13)'],
    [640, 590, 380, 'rgba(120,90,255,0.10)'],
    [820, 180, 300, 'rgba(55,180,255,0.12)'],
    [180, 620, 280, 'rgba(55,224,196,0.09)'],
  ];
  for (const [px, py, pr, colour] of pools) {
    const rg = ctx.createRadialGradient(px, py, 10, px, py, pr);
    rg.addColorStop(0, colour);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }

  // Pebble: thousands of frozen droplets catching the light.
  const rnd = seededRandom(20261229);
  for (let i = 0; i < 2600; i++) {
    const px = x + rnd() * w, py = y + rnd() * h, r = 0.7 + rnd() * 1.5;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(140,180,205,0.35)';
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  }
  // Skate scratches and old glide tracks, worn shiny down the middle.
  for (let i = 0; i < 90; i++) {
    const sx = x + rnd() * w, sy = y + 60 + rnd() * (h - 120);
    const len = 30 + rnd() * 130, bend = (rnd() - 0.5) * 26;
    ctx.strokeStyle = `rgba(255,255,255,${0.10 + rnd() * 0.16})`;
    ctx.lineWidth = 1 + rnd() * 1.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + len / 2, sy + bend, sx + len, sy + bend * 0.4);
    ctx.stroke();
  }
  // Wear zones: dull, slow patches the skip must read (friction lives in physics).
  for (const zone of wear) {
    const rg = ctx.createRadialGradient(zone.x, zone.y, 6, zone.x, zone.y, zone.r);
    rg.addColorStop(0, `rgba(120,155,180,${0.10 + zone.rough * 0.16})`);
    rg.addColorStop(1, 'rgba(120,155,180,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(zone.x - zone.r, zone.y - zone.r, zone.r * 2, zone.r * 2);
  }

  paintSheetMarkings(ctx);
  paintHouse(ctx);
  paintBoardsAndCrowd(ctx, rnd);
  ctx.restore();

  // Sheet edge and distance ticks.
  ctx.strokeStyle = 'rgba(120,200,230,0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function paintSheetMarkings(ctx) {
  const { x, y, w, h, centreY, hackX, hogNearX, hogFarX, houseX } = SHEET;
  ctx.save();
  // Centre line and tee line.
  ctx.strokeStyle = 'rgba(30,90,140,0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(x + 14, centreY); ctx.lineTo(x + w - 14, centreY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(houseX, y + 96); ctx.lineTo(houseX, y + h - 96); ctx.stroke();
  // Hog lines: a stone must fully cross the far one to count.
  for (const hx of [hogNearX, hogFarX]) {
    ctx.fillStyle = 'rgba(200,48,64,0.75)';
    ctx.fillRect(hx - 3, y + 92, 6, h - 184);
    ctx.fillStyle = 'rgba(140,20,36,0.9)';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOG LINE', hx, y + 84);
  }
  // Back line behind the house.
  ctx.fillStyle = 'rgba(30,90,140,0.55)';
  ctx.fillRect(houseX + SHEET.ring12 + 8, y + 92, 4, h - 184);
  // The hack: rubber footholds the thrower pushes from.
  ctx.fillStyle = '#20303e';
  roundRect(ctx, hackX - 26, centreY - 34, 16, 68, 5); ctx.fill();
  ctx.fillStyle = '#31485c';
  roundRect(ctx, hackX - 23, centreY - 30, 10, 24, 4); ctx.fill();
  roundRect(ctx, hackX - 23, centreY + 6, 10, 24, 4); ctx.fill();
  ctx.fillStyle = 'rgba(11,34,51,0.75)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', hackX - 18, centreY + 56);
  // Side lines.
  ctx.strokeStyle = 'rgba(30,90,140,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 92); ctx.lineTo(x + w - 12, y + 92);
  ctx.moveTo(x + 12, y + h - 92); ctx.lineTo(x + w - 12, y + h - 92);
  ctx.stroke();
  ctx.restore();
}

function paintHouse(ctx) {
  const { houseX: cx, houseY: cy, ring12, ring8, ring4, button } = SHEET;
  const rings = [
    [ring12, '#1d5f9e', '#2b78bd'],
    [ring8, '#f4f9fc', '#e2eef6'],
    [ring4, '#c83040', '#e04a58'],
    [button, '#f4f9fc', '#ffffff'],
  ];
  // Soft shadow the painted house casts into the ice.
  ctx.beginPath(); ctx.arc(cx + 5, cy + 7, ring12 + 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,60,90,0.18)'; ctx.fill();
  for (const [r, dark, light] of rings) {
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, light);
    g.addColorStop(1, dark);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(11,34,51,0.35)';
    ctx.lineWidth = 1.5; ctx.stroke();
  }
  // Ring labels a broadcast would paint: 12 / 8 / 4 feet.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('12 ft', cx, cy - ring12 + 20);
  ctx.fillStyle = 'rgba(11,34,51,0.65)';
  ctx.fillText('8 ft', cx, cy - ring8 + 20);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillText('4 ft', cx, cy - ring4 + 19);
  // The button pin.
  ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#0b2233'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx - 1.4, cy - 1.4, 1.6, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
}

function paintBoardsAndCrowd(ctx, rnd) {
  const { x, y, w, h } = SHEET;
  // Sponsor boards along both long sides, painted like arena hoardings.
  const boards = ['AURORA ICE', 'KESTREL COFFEE', 'PEBBLE & CO', 'NORTHLIGHT BANK', 'SWEEP!', 'HAMMER TIME'];
  const bw = w / boards.length;
  for (let side = 0; side < 2; side++) {
    const by = side === 0 ? y + 34 : y + h - 62;
    boards.forEach((label, i) => {
      const bx = x + i * bw;
      const hues = ['#0e3a56', '#7a3c10', '#0b4f46', '#27356e', '#6e1f30', '#14506e'];
      ctx.fillStyle = hues[(i + side * 3) % hues.length];
      ctx.fillRect(bx + 2, by, bw - 4, 28);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.strokeRect(bx + 2.5, by + 0.5, bw - 5, 27);
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + bw / 2, by + 19);
    });
    // Two rows of crowd heads behind the boards.
    for (let row = 0; row < 2; row++) {
      const cy = side === 0 ? y + 12 + row * 13 : y + h - 12 - row * 13;
      for (let hx = x + 14; hx < x + w - 10; hx += 17) {
        const jx = hx + (rnd() - 0.5) * 6, jy = cy + (rnd() - 0.5) * 4;
        const coats = ['#274b63', '#5c3a5e', '#71552a', '#2e5e4e', '#63323c', '#33506e'];
        ctx.fillStyle = coats[Math.floor(rnd() * coats.length)];
        ctx.beginPath(); ctx.arc(jx, jy + 3, 6.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = ['#e8c39a', '#c98d5f', '#8a5a3b', '#f0d4b0'][Math.floor(rnd() * 4)];
        ctx.beginPath(); ctx.arc(jx, jy - 2, 4.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

// A granite stone seen from above: speckled body, coloured handle, soft shadow,
// its number, and a highlight that sells the polished running band.
export function paintStone(ctx, stone, opts = {}) {
  const team = TEAM[stone.team];
  const { x, y } = stone;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(x + 4, y + 6, STONE_R + 2, STONE_R - 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,45,70,0.30)'; ctx.fill();
  const body = ctx.createRadialGradient(x - 6, y - 7, 3, x, y, STONE_R + 2);
  body.addColorStop(0, '#8d99a4');
  body.addColorStop(0.55, '#5d6a75');
  body.addColorStop(1, '#39454f');
  ctx.beginPath(); ctx.arc(x, y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(10,25,38,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  // Granite speckle, fixed per stone so it never shimmers.
  const rnd = seededRandom(9000 + stone.id * 137);
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * (STONE_R - 3);
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(230,238,244,0.5)' : 'rgba(20,30,40,0.45)';
    ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.6, 1.6);
  }
  // Coloured top disc and the handle the thrower turned.
  const disc = ctx.createRadialGradient(x - 4, y - 5, 2, x, y, 11.5);
  disc.addColorStop(0, team.glow);
  disc.addColorStop(1, team.handleDark);
  ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.fillStyle = disc; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.stroke();
  const ha = stone.handleAngle ?? -0.6;
  ctx.strokeStyle = '#f2f6f9';
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(ha) * 8.5, y + Math.sin(ha) * 8.5);
  ctx.lineTo(x + Math.cos(ha) * 2.5, y + Math.sin(ha) * 2.5);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 3.1, 0, Math.PI * 2);
  ctx.fillStyle = '#f2f6f9'; ctx.fill();
  // Stone number on the granite rim.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '800 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(stone.number), x, y + STONE_R - 3.5);
  if (opts.counting) {
    ctx.beginPath(); ctx.arc(x, y, STONE_R + 5, 0, Math.PI * 2);
    ctx.strokeStyle = team.glow; ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
  }
  if (opts.target) {
    ctx.beginPath(); ctx.arc(x, y, STONE_R + 8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,80,90,0.95)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - STONE_R - 14, y); ctx.lineTo(x - STONE_R - 4, y);
    ctx.moveTo(x + STONE_R + 4, y); ctx.lineTo(x + STONE_R + 14, y);
    ctx.stroke();
  }
  ctx.restore();
}

// The brush trail: a glossy melted ribbon where the sweepers worked, with
// broom streaks across it. This is the shot the brief asks to see.
export function paintBrushTrail(ctx, trail, strength) {
  if (!trail || trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, colour] of [
    [34, `rgba(140,220,235,${0.16 * strength})`],
    [22, `rgba(210,245,252,${0.30 * strength})`],
    [11, `rgba(255,255,255,${0.42 * strength})`],
  ]) {
    ctx.beginPath();
    trail.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  // Broom streaks: short cross-hatches along the ribbon.
  ctx.strokeStyle = `rgba(255,255,255,${0.55 * strength})`;
  ctx.lineWidth = 1.6;
  for (let i = 2; i < trail.length; i += 2) {
    const p = trail[i], q = trail[i - 2];
    const dx = p.x - q.x, dy = p.y - q.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 13, ny = (dx / len) * 13;
    ctx.beginPath();
    ctx.moveTo(p.x - nx, p.y - ny);
    ctx.lineTo(p.x + nx, p.y + ny);
    ctx.stroke();
  }
  ctx.restore();
}

// A sweeper at work beside the stone: boots, team jacket, broom head on the ice.
export function paintSweeper(ctx, x, y, teamIndex, phase, flip) {
  const team = TEAM[teamIndex];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -1 : 1, 1);
  const sway = Math.sin(phase) * 4;
  // Shadow and boots.
  ctx.beginPath(); ctx.ellipse(2, 16, 13, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,45,70,0.28)'; ctx.fill();
  ctx.fillStyle = '#1c2b38';
  roundRect(ctx, -9, 9, 8, 6, 2); ctx.fill();
  roundRect(ctx, 3, 10, 8, 6, 2); ctx.fill();
  // Legs and jacket, leaning into the brush.
  ctx.strokeStyle = '#24384a';
  ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, 10); ctx.lineTo(-1, -2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, 11); ctx.lineTo(3, -2); ctx.stroke();
  const jacket = ctx.createLinearGradient(0, -20, 0, 2);
  jacket.addColorStop(0, team.glow);
  jacket.addColorStop(1, team.handleDark);
  ctx.fillStyle = jacket;
  roundRect(ctx, -8, -19, 17, 19, 6); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-8, -8, 17, 3);
  // Head with a team cap.
  ctx.beginPath(); ctx.arc(1, -25, 6.4, 0, Math.PI * 2);
  ctx.fillStyle = '#e8c39a'; ctx.fill();
  ctx.beginPath(); ctx.arc(1, -27, 6.4, Math.PI, Math.PI * 2);
  ctx.fillStyle = team.handleDark; ctx.fill();
  ctx.fillRect(4, -28, 8, 2.6);
  // Arms driving the broom, head scrubbing the ice ahead of the stone.
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(6, -14); ctx.lineTo(17 + sway, -2); ctx.stroke();
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(15 + sway, -4); ctx.lineTo(27 + sway, 13); ctx.stroke();
  ctx.fillStyle = '#e8b13c';
  roundRect(ctx, 19 + sway, 11, 17, 7, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 5; i++) ctx.fillRect(21 + sway + i * 3.2, 16.5, 1.6, 3.4);
  ctx.restore();
}

export { INK };
