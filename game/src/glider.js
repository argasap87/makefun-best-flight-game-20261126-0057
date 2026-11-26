// Glider physics + drawing. Engineless: gravity always pulls, lift comes from
// speed and from wind strokes the player draws. Banking turns the nose.
import { clamp } from './rng.js';

export function makeGlider() {
  return {
    x: 300, y: 300, vx: 150, vy: 0,
    angle: 0, bank: 0,            // bank -1..1 (left/right roll)
    speed: 150, alt: 420,
    canisters: 3, landed: false, crashed: false,
    trail: [],                    // wingtip vortex points
    flap: 0,
  };
}

// One physics step. `windAt(x,y)` returns {x,y} wind velocity at a point.
// `ink` is the Atmos meter 0..100 (drawing drains it, arcs refill it).
export function stepGlider(g, dt, windAt, input) {
  if (g.crashed || g.landed) return;
  // Steering: A/D or arrows bank; mouse position pulls the nose gently.
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  g.bank = clamp(g.bank + steer * dt * 2.4 - g.bank * dt * 1.2, -1, 1);
  // Mouse pull: nose follows the pointer's vertical offset from the glider.
  const my = input.mouseY - g.y;
  const pull = clamp(my / 260, -1, 1);
  g.angle = clamp(g.angle + (pull * 0.9 - g.angle) * dt * 1.6 + g.bank * dt * 0.9, -0.9, 0.9);

  // Wind at the glider's nose + tail: strokes push, thermals lift.
  const w = windAt(g.x + 26, g.y);
  const wTail = windAt(g.x - 26, g.y + 6);
  const wx = (w.x + wTail.x) / 2, wy = (w.y + wTail.y) / 2;

  // Speed: base glide + tailwind - drag + dive conversion.
  const dive = Math.sin(g.angle) * 260;         // diving gains speed
  g.speed = clamp(g.speed + (dive - (g.speed - 150) * 0.22) * dt + wx * dt * 0.55, 60, 420);
  // Vertical: gravity vs lift (lift grows with speed) vs wind.
  const lift = (g.speed / 150) * 190 - 120;     // +70 at cruise: a gentle sink, not a dive
  g.vy = clamp(g.vy + (96 - lift) * dt * 1.4 + wy * dt * 2.2 - Math.sin(g.angle) * 60 * dt, -260, 300);
  g.vx = Math.cos(g.angle) * g.speed;
  g.x += g.vx * dt;
  g.y += (Math.sin(g.angle) * g.speed * 0.55 + g.vy * 0.55) * dt;
  g.alt = Math.max(0, 640 - g.y);

  // Wingtip vortex trail.
  g.flap += dt;
  g.trail.push({ x: g.x - 24, y: g.y + 10, a: 0.9 });
  if (g.trail.length > 26) g.trail.shift();
  for (const p of g.trail) p.a *= 0.94;
}

export function drawGlider(ctx, g, t) {
  // Vortex trail.
  for (const p of g.trail) {
    ctx.fillStyle = `rgba(180,230,255,${p.a * 0.5})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3 + (1 - p.a) * 7, 0, 6.29); ctx.fill();
  }
  ctx.save();
  ctx.translate(g.x, g.y);
  // Soft halo so the glider reads against bright sky and strokes.
  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 64);
  halo.addColorStop(0, 'rgba(255,255,255,.34)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, 64, 0, 6.29); ctx.fill();
  ctx.rotate(g.angle * 0.7 + g.bank * 0.22);
  const bob = Math.sin(t * 5) * 1.2;
  ctx.translate(0, bob);
  // Fuselage.
  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, '#e8f4ff'); body.addColorStop(0.5, '#9fc8e8'); body.addColorStop(1, '#5b8fb8');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(34, 0); ctx.quadraticCurveTo(18, -7, -6, -6);
  ctx.quadraticCurveTo(-26, -5, -30, 0); ctx.quadraticCurveTo(-26, 5, -6, 6);
  ctx.quadraticCurveTo(18, 7, 34, 0); ctx.fill();
  // Canopy.
  ctx.fillStyle = '#17324a';
  ctx.beginPath(); ctx.ellipse(12, -4, 11, 6, -0.15, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(160,220,255,.85)';
  ctx.beginPath(); ctx.ellipse(13, -5, 7, 3.5, -0.15, 0, 6.29); ctx.fill();
  // Main wing (swept back, visible banking).
  ctx.fillStyle = '#ff5d3a';
  ctx.beginPath();
  ctx.moveTo(6, -2); ctx.lineTo(-14, -30 - g.bank * 14); ctx.lineTo(-20, -28 - g.bank * 14);
  ctx.lineTo(-8, 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(2, 0); ctx.lineTo(-16, 26 + g.bank * 10); ctx.lineTo(-22, 24 + g.bank * 10);
  ctx.lineTo(-6, 4); ctx.closePath(); ctx.fill();
  // Tail.
  ctx.fillStyle = '#ff5d3a';
  ctx.beginPath(); ctx.moveTo(-24, -2); ctx.lineTo(-36, -12); ctx.lineTo(-38, -8); ctx.lineTo(-28, 3); ctx.closePath(); ctx.fill();
  // Wingtip nav lights.
  ctx.fillStyle = '#39ff88'; ctx.beginPath(); ctx.arc(-19, -29 - g.bank * 14, 2.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ff4040'; ctx.beginPath(); ctx.arc(-21, 25 + g.bank * 10, 2.5, 0, 6.29); ctx.fill();
  // Canister rack.
  if (g.canisters > 0) {
    ctx.fillStyle = '#2ee6a8';
    for (let i = 0; i < g.canisters; i++) {
      ctx.fillRect(-14 + i * 8, 5, 6, 9);
    }
  }
  ctx.restore();
}
