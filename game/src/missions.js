// Missions: three contracts with different goals, rings and win conditions.
// Every mission is a list of rings (world x, y, radius) plus a finish rule.
import { clamp } from './rng.js';

export const MISSIONS = [
  {
    id: 1, key: '1', name: 'SEED RUN', sub: 'Deliver canisters to the peaks',
    color: '#2ee6a8', night: false, storm: false,
    brief: 'Draw updrafts to climb, downdrafts to brake. Press SPACE over a green ring to drop a canister. Seed all 3 peaks.',
    rings: [
      { x: 2600, y: 250, r: 70, label: 'PEAK AURORA', done: false },
      { x: 12900, y: 220, r: 70, label: 'PEAK EMBER', done: false },
      { x: 23100, y: 240, r: 70, label: 'PEAK HOMECOMING', done: false },
    ],
    deck: null,
  },
  {
    id: 2, key: '2', name: 'STORM RELAY', sub: 'Pierce the supercell, thread the microbursts',
    color: '#ffb02e', night: false, storm: true,
    brief: 'Fly the corridor rings through the storm. Red microburst zones shove you down — sketch around them, never through. Reach the relay mast.',
    rings: [
      { x: 4200, y: 300, r: 70, label: 'GATE 1', done: false },
      { x: 9800, y: 220, r: 65, label: 'GATE 2', done: false },
      { x: 15600, y: 300, r: 65, label: 'GATE 3', done: false },
      { x: 20800, y: 240, r: 70, label: 'RELAY MAST', done: false },
    ],
    hazards: [
      { x: 7000, y: 330, r: 150 }, { x: 12800, y: 300, r: 170 }, { x: 18200, y: 320, r: 150 },
    ],
    deck: null,
  },
  {
    id: 3, key: '3', name: 'NIGHT COURIER', sub: 'Land on the carrier deck in fog, instruments only',
    color: '#7ea8ff', night: true, storm: false,
    brief: 'Fog hides the fjord — trust the instruments. Thread the beacon rings, then put her down gently on the carrier deck. Speed under 120 on touchdown.',
    rings: [
      { x: 5200, y: 280, r: 70, label: 'BEACON 1', done: false },
      { x: 11800, y: 260, r: 65, label: 'BEACON 2', done: false },
      { x: 17900, y: 300, r: 65, label: 'BEACON 3', done: false },
    ],
    deck: { x: 22400, y: 300, w: 420 },
  },
];

export function makeMissionState(mission) {
  return {
    mission,
    rings: mission.rings.map((r) => ({ ...r, done: false })),
    hazards: (mission.hazards || []).map((h) => ({ ...h })),
    deck: mission.deck ? { ...mission.deck } : null,
    score: 0, delivered: 0, nextRing: 0,
    status: 'flying',           // flying | won | crashed
    message: mission.brief,
    msgT: 0,
    time: 0,
    drops: [],
  };
}

export function currentRing(ms) { return ms.rings[ms.nextRing] || null; }

// Step mission logic. Returns events for the HUD.
export function stepMission(ms, g, wind, groundY, dt) {
  const events = [];
  if (ms.status !== 'flying') return events;
  ms.time += dt;
  const ring = currentRing(ms);
  if (ring) {
    const d = Math.hypot(g.x - ring.x, g.y - ring.y);
    if (d < ring.r) {
      if (ms.mission.id === 1) {
        ms.message = 'OVER THE RING — press SPACE to drop the canister!';
        ms.msgT = 2;
      } else {
        ring.done = true; ms.nextRing++; ms.score += 500;
        ms.message = `RING CLEARED  +500  —  ${ms.nextRing >= ms.rings.length ? 'FINAL STRETCH!' : 'next ring ahead'}`;
        ms.msgT = 2.5;
        events.push('ring');
        if (ms.nextRing >= ms.rings.length && !ms.deck) {
          ms.status = 'won'; ms.score += 1000 + Math.max(0, Math.round(120 - ms.time)) * 10;
          events.push('win');
        }
      }
    }
  }
  // Storm hazards shove the glider down.
  for (const h of ms.hazards || []) {
    const d = Math.hypot(g.x - h.x, g.y - h.y);
    if (d < h.r) {
      g.vy += 420 * dt; g.speed = Math.max(70, g.speed - 60 * dt);
      if (ms.msgT <= 0) { ms.message = 'MICROBURST! Sketch a corridor around it!'; ms.msgT = 1.5; }
    }
  }
  // Carrier deck landing.
  if (ms.deck) {
    const d = ms.deck;
    const gy = groundY(d.x);
    if (g.x > d.x - d.w / 2 && g.x < d.x + d.w / 2 && g.y > d.y - 40 && g.y < gy + 4) {
      if (g.speed < 150 && Math.abs(g.vy) < 120) {
        g.landed = true; ms.status = 'won';
        ms.score += 1500 + Math.round(wind.atmos) * 5;
        events.push('win');
      } else {
        g.crashed = true; ms.status = 'crashed';
        ms.message = 'TOO HOT ON TOUCHDOWN — the deck is unforgiving.';
        events.push('crash');
      }
    }
  }
  // Terrain collision.
  const gy = groundY(g.x);
  if (g.y + 8 >= gy) {
    g.crashed = true; ms.status = 'crashed';
    ms.message = 'TERRAIN STRIKE — the fjord wins this one. Press R.';
    events.push('crash');
  }
  // Out of ink warning.
  if (wind.atmos <= 1 && ms.msgT <= 0) {
    ms.message = 'ATMOS EMPTY — fly through a ⚡ arc to recharge!';
    ms.msgT = 2;
  }
  if (ms.msgT > 0) ms.msgT -= dt;
  return events;
}

export function dropCanister(ms, g) {
  if (ms.status !== 'flying' || ms.mission.id !== 1) return false;
  const ring = currentRing(ms);
  if (!ring || g.canisters <= 0) return false;
  const d = Math.hypot(g.x - ring.x, g.y - ring.y);
  if (d > ring.r + 40) {
    ms.message = 'No ring in range — line up over the green ring first!';
    ms.msgT = 2;
    return false;
  }
  g.canisters--;
  ring.done = true; ms.nextRing++; ms.delivered++;
  ms.score += 600;
  ms.drops.push({ x: g.x, y: g.y + 12, vy: 60, ring });
  ms.message = `CANISTER AWAY — ${ring.label} seeded! +600`;
  ms.msgT = 2.5;
  if (ms.nextRing >= ms.rings.length) {
    ms.status = 'won'; ms.score += 1200;
    ms.message = 'ALL PEAKS SEEDED — Seed Run complete!';
  }
  return true;
}

export function drawRings(ctx, ms, camX, t) {
  for (const r of ms.rings) {
    const sx = r.x - camX;
    if (sx < -140 || sx > 1420) continue;
    const pulse = 1 + Math.sin(t * 4) * 0.08;
    ctx.save();
    ctx.translate(sx, r.y);
    ctx.scale(pulse, pulse);
    if (r.done) {
      ctx.strokeStyle = 'rgba(46,230,168,.9)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, r.r, 0, 6.29); ctx.stroke();
      ctx.fillStyle = '#2ee6a8'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('✓', 0, 8);
    } else {
      const grad = ctx.createRadialGradient(0, 0, r.r * 0.4, 0, 0, r.r);
      grad.addColorStop(0, 'rgba(46,230,168,0)');
      grad.addColorStop(0.75, 'rgba(46,230,168,.14)');
      grad.addColorStop(1, 'rgba(46,230,168,.35)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, r.r, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#2ee6a8'; ctx.lineWidth = 5;
      ctx.setLineDash([18, 10]); ctx.lineDashOffset = -t * 40;
      ctx.beginPath(); ctx.arc(0, 0, r.r, 0, 6.29); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#eafff5'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(r.label, 0, r.r + 22);
      ctx.fillStyle = '#2ee6a8'; ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText('◎', 0, 9);
    }
    ctx.restore();
  }
  // Hazards.
  for (const h of ms.hazards || []) {
    const sx = h.x - camX;
    if (sx < -220 || sx > 1500) continue;
    const grad = ctx.createRadialGradient(sx, h.y, 10, sx, h.y, h.r);
    grad.addColorStop(0, 'rgba(255,60,40,.34)'); grad.addColorStop(1, 'rgba(255,60,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(sx, h.y, h.r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,80,50,.7)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(sx, h.y, h.r, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffd9d0'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('▼ MICROBURST ▼', sx, h.y - h.r - 8);
  }
  // Carrier deck.
  if (ms.deck) {
    const d = ms.deck;
    const sx = d.x - camX;
    if (sx > -d.w && sx < 1280 + d.w) {
      ctx.fillStyle = '#22303e';
      ctx.fillRect(sx - d.w / 2, d.y, d.w, 26);
      ctx.fillStyle = '#ffb02e';
      ctx.fillRect(sx - d.w / 2, d.y, d.w, 5);
      ctx.fillStyle = '#eafff5'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('CARRIER DECK — LAND SLOW', sx, d.y - 12);
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2;
      ctx.strokeRect(sx - d.w / 2 + 8, d.y + 10, d.w - 16, 10);
    }
  }
  // Falling canisters.
  for (const c of ms.drops) {
    ctx.fillStyle = '#2ee6a8';
    ctx.fillRect(c.x - camX - 4, c.y - 6, 8, 12);
    ctx.fillStyle = '#fff';
    ctx.fillRect(c.x - camX - 4, c.y - 2, 8, 2);
  }
}
