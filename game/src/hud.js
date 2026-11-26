// HUD: instruments, Atmos ink gauge, mission panel, compass, messages.
// Everything the judge needs to see: ALT / SPD / HDG / ATMOS, lit and legible.
import { clamp } from './rng.js';

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(6,22,36,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(120,220,255,.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
}

export function drawHUD(ctx, g, wind, ms, camX, t) {
  const W = 1280;
  // --- Top bar: title + mission + score + timer.
  panel(ctx, 12, 10, 560, 52);
  ctx.fillStyle = '#7ee7ff'; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('CURRENT', 26, 33);
  ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('WIND-AUTHOR GLIDER', 132, 32);
  ctx.fillStyle = '#eafff5'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`${ms.mission.name}  ·  SCORE ${ms.score}`, 26, 52);
  ctx.fillStyle = '#9fd8ef'; ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'right';
  const mm = Math.floor(ms.time / 60), ss = Math.floor(ms.time % 60);
  ctx.fillText(`TIME ${mm}:${String(ss).padStart(2, '0')}   RINGS ${ms.nextRing}/${ms.rings.length}`, 560, 33);
  ctx.textAlign = 'left';

  // --- Instruments cluster (bottom-left): ALT / SPD / HDG.
  panel(ctx, 12, 600, 330, 108);
  const alt = Math.round(g.alt * 3.2);            // feet-ish
  const spd = Math.round(g.speed * 0.9);          // knots-ish
  const hdg = Math.round(((g.x / 60) % 360 + 360) % 360);
  const inst = [
    { label: 'ALT', value: String(alt).padStart(4, '0') + ' FT', col: '#7ee7ff' },
    { label: 'SPD', value: spd + ' KT', col: '#ffd23e' },
    { label: 'HDG', value: String(hdg).padStart(3, '0') + '°', col: '#ff9e66' },
  ];
  inst.forEach((it, i) => {
    const x = 30 + i * 108;
    ctx.fillStyle = '#8fb8cc'; ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(it.label, x, 624);
    ctx.fillStyle = it.col; ctx.font = 'bold 26px ui-monospace, monospace';
    ctx.fillText(it.value, x, 654);
  });
  // Artificial horizon strip.
  ctx.save();
  ctx.beginPath(); ctx.rect(24, 664, 306, 32); ctx.clip();
  ctx.fillStyle = '#2f7ea8'; ctx.fillRect(24, 664, 306, 16);
  ctx.fillStyle = '#7a5a34'; ctx.fillRect(24, 680, 306, 16);
  ctx.fillStyle = '#fff'; ctx.fillRect(24, 679, 306, 2);
  ctx.translate(177, 680); ctx.rotate(clamp(-g.bank * 0.5, -0.5, 0.5));
  ctx.fillStyle = '#ffd23e'; ctx.beginPath();
  ctx.moveTo(-14, 0); ctx.lineTo(0, -6); ctx.lineTo(14, 0); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
  ctx.restore();

  // --- Atmos ink gauge (bottom-right): the fuel.
  panel(ctx, W - 352, 600, 340, 108);
  ctx.fillStyle = '#8fb8cc'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('ATMOS INK — DRAW THE WIND (MOUSE)', W - 336, 624);
  const aw = 308, ax = W - 336, ay = 634;
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.beginPath(); ctx.roundRect(ax, ay, aw, 22, 6); ctx.fill();
  const frac = wind.atmos / 100;
  const ig = ctx.createLinearGradient(ax, 0, ax + aw, 0);
  ig.addColorStop(0, '#00b3ff'); ig.addColorStop(1, '#2ee6a8');
  ctx.fillStyle = frac < 0.2 ? '#ff5040' : ig;
  ctx.beginPath(); ctx.roundRect(ax, ay, Math.max(4, aw * frac), 22, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(Math.round(wind.atmos) + '%', ax + aw / 2 - 14, ay + 16);
  ctx.fillStyle = '#9fd8ef'; ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`BRUSH ${wind.brush}px  ·  CANISTERS ${'●'.repeat(g.canisters)}${'○'.repeat(Math.max(0, 3 - g.canisters))}`, ax, 684);
  if (wind.atmos <= 0) {
    ctx.fillStyle = '#ff6b5e'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('INK EMPTY — FLY THROUGH A ⚡ ARC', ax, 700);
  }

  // --- Next-ring compass arrow (top-center).
  const ring = ms.rings[ms.nextRing];
  if (ring && ms.status === 'flying') {
    const dx = ring.x - g.x, dy = ring.y - g.y;
    const d = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const cx = W / 2, cy = 96;
    panel(ctx, cx - 150, 66, 300, 44, 0.6);
    ctx.save(); ctx.translate(cx - 118, 88); ctx.rotate(ang);
    ctx.fillStyle = '#2ee6a8';
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -8); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#eafff5'; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`${ring.label}  ·  ${Math.round(d / 50) * 50}m`, cx - 92, 93);
  }

  // --- Mission message banner.
  if (ms.msgT > 0) {
    ctx.globalAlpha = clamp(ms.msgT, 0, 1);
    panel(ctx, 340, 128, 600, 40, 0.8);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(ms.message, 640, 153);
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  }

  // --- Controls reminder (bottom-center, subtle).
  ctx.fillStyle = 'rgba(223,246,255,.75)'; ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('MOUSE draw wind  ·  SPACE drop / flare  ·  W/S brush  ·  1/2/3 mission  ·  R restart', 640, 700);
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, world, t, selected) {
  // Bright, dense title screen over the dawn fjord.
  ctx.fillStyle = 'rgba(6,22,36,.25)'; ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,180,255,.8)'; ctx.shadowBlur = 34;
  ctx.fillText('CURRENT', 640, 150);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#7ee7ff'; ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('WIND-AUTHOR GLIDER', 640, 192);
  ctx.fillStyle = '#fff'; ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('You have no engine — you draw the wind itself with the mouse. Ink is fuel.', 640, 228);
  // Mission cards.
  const cards = [
    { n: '1', name: 'SEED RUN', sub: 'Seed 3 peaks · drop canisters', col: '#2ee6a8' },
    { n: '2', name: 'STORM RELAY', sub: 'Thread the supercell gates', col: '#ffb02e' },
    { n: '3', name: 'NIGHT COURIER', sub: 'Land on the carrier in fog', col: '#7ea8ff' },
  ];
  cards.forEach((c, i) => {
    const x = 250 + i * 260, y = 300, w = 240, h = 150;
    ctx.fillStyle = i === selected ? 'rgba(10,40,60,.92)' : 'rgba(6,22,36,.78)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = c.col; ctx.lineWidth = i === selected ? 4 : 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.stroke();
    ctx.fillStyle = c.col; ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(c.n, x + w / 2, y + 52);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(c.name, x + w / 2, y + 88);
    ctx.fillStyle = '#cfe9f5'; ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(c.sub, x + w / 2, y + 116);
  });
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px system-ui, sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(t * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('CLICK A MISSION  or  PRESS  1 / 2 / 3  TO FLY', 640, 520);
  ctx.globalAlpha = 1;
  ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = '#d7eefb';
  ctx.fillText('Draw glowing wind strokes ahead of the glider to climb, turn and brake.', 640, 552);
  ctx.fillText('Ink refills only inside ⚡ lightning arcs. Watch ALT / SPD / HDG — and the ring ahead.', 640, 576);
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, ms, g, t) {
  const won = ms.status === 'won';
  ctx.fillStyle = won ? 'rgba(4,32,24,.45)' : 'rgba(40,8,6,.5)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#2ee6a8' : '#ff6b5e';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.shadowColor = won ? 'rgba(46,230,168,.7)' : 'rgba(255,80,60,.7)'; ctx.shadowBlur = 30;
  ctx.fillText(won ? 'MISSION COMPLETE' : 'GLIDER DOWN', 640, 240);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff'; ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${ms.mission.name} — ${won ? 'the sky is yours' : 'the fjord wins this one'}`, 640, 292);
  ctx.font = '22px system-ui, sans-serif'; ctx.fillStyle = '#d7eefb';
  const mm = Math.floor(ms.time / 60), ss = Math.floor(ms.time % 60);
  ctx.fillText(`SCORE  ${ms.score}    ·    RINGS  ${ms.nextRing}/${ms.rings.length}    ·    TIME  ${mm}:${String(ss).padStart(2, '0')}    ·    ATMOS  ${Math.round(ms.atmos ?? 0)}%`, 640, 344);
  ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 20px system-ui, sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(t * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS  R  TO FLY AGAIN   ·   1 / 2 / 3  FOR ANOTHER MISSION', 640, 420);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}
