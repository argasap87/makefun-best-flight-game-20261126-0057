// Wind / ink: the core mechanic. Mouse strokes become glowing cyan wind
// vectors. Drawing drains Atmos ink; flying through a lightning arc refills it.
// Strokes push the glider and fade after a few seconds.
import { clamp, dist2 } from './rng.js';

export function makeWind() {
  return {
    strokes: [],      // {pts:[{x,y}], born, life, strength}
    drawing: false,
    atmos: 100,       // ink 0..100
    brush: 26,        // brush size (throttle)
  };
}

// Begin / extend / end a stroke. World coords (already camera-adjusted).
export function windPointerDown(wind, x, y) {
  wind.drawing = true;
  wind.strokes.push({ pts: [{ x, y }], born: performance.now(), life: 6, strength: 1 });
}
export function windPointerMove(wind, x, y, dt) {
  if (!wind.drawing || wind.atmos <= 0) return;
  const s = wind.strokes[wind.strokes.length - 1];
  if (!s) return;
  const last = s.pts[s.pts.length - 1];
  const d = Math.hypot(x - last.x, y - last.y);
  if (d < 6) return;
  s.pts.push({ x, y });
  if (s.pts.length > 90) s.pts.shift();
  // Ink cost scales with stroke length and brush size.
  wind.atmos = clamp(wind.atmos - d * 0.045 * (wind.brush / 26), 0, 100);
}
export function windPointerUp(wind) { wind.drawing = false; }

// Wind velocity at a world point: sum of nearby stroke segments (direction
// of the stroke) + a gentle ambient breeze. Strokes fade with age.
export function windAt(wind, x, y, now) {
  let vx = 26, vy = -6; // ambient dawn breeze
  for (const s of wind.strokes) {
    const age = (now - s.born) / 1000;
    if (age > s.life) continue;
    const fade = 1 - age / s.life;
    for (let i = 1; i < s.pts.length; i++) {
      const a = s.pts[i - 1], b = s.pts[i];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const d2 = dist2(x, y, mx, my);
      const R = wind.brush * 2.4;
      if (d2 > R * R) continue;
      const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const w = fade * s.strength * (1 - Math.sqrt(d2) / R);
      vx += ((b.x - a.x) / segLen) * 260 * w;
      vy += ((b.y - a.y) / segLen) * 260 * w;
    }
  }
  return { x: vx, y: vy };
}

export function stepWind(wind, dt, now, inArc) {
  // Prune dead strokes.
  wind.strokes = wind.strokes.filter((s) => (now - s.born) / 1000 < s.life);
  // Slow passive regen, fast regen inside a lightning arc.
  wind.atmos = clamp(wind.atmos + dt * (inArc ? 55 : 2.2), 0, 100);
}

export function drawWind(ctx, wind, camX, now) {
  for (const s of wind.strokes) {
    const age = (now - s.born) / 1000;
    if (age > s.life || s.pts.length < 2) continue;
    const fade = 1 - age / s.life;
    // Glow pass.
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(0,229,255,${0.28 * fade})`;
    ctx.lineWidth = wind.brush * 1.5;
    ctx.beginPath();
    s.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x - camX, p.y) : ctx.lineTo(p.x - camX, p.y)));
    ctx.stroke();
    // Core pass.
    ctx.strokeStyle = `rgba(190,250,255,${0.9 * fade})`;
    ctx.lineWidth = Math.max(2, wind.brush * 0.32);
    ctx.stroke();
    // Arrowheads along the stroke showing flow direction.
    ctx.fillStyle = `rgba(210,250,255,${0.9 * fade})`;
    for (let i = 6; i < s.pts.length; i += 12) {
      const a = s.pts[i - 1], b = s.pts[i];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.save();
      ctx.translate(b.x - camX, b.y); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-5, -5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}
