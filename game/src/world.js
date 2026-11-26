// World: fjord terrain, sky, clouds, lightning arcs, sea. All geometry is a
// pure function of (seed, x) so any camera position renders consistently.
import { mulberry32, clamp, lerp } from './rng.js';

export const WORLD = {
  width: 1280, height: 720,
  groundBase: 640,          // sea level y
  length: 26000,            // world length in px
};

export function makeWorld(seed) {
  const rand = mulberry32(seed * 7919 + 13);
  // Ridge control points every 420px: smooth fjord cliffs.
  const pts = [];
  const n = Math.ceil(WORLD.length / 420) + 2;
  let h = 420;
  for (let i = 0; i < n; i++) {
    h = clamp(h + (rand() - 0.5) * 260, 180, 560);
    pts.push({ x: i * 420, y: h });
  }
  // Named peaks for missions (plateau tops).
  const peaks = [
    { x: 2600, y: 300, name: 'PEAK AURORA' },
    { x: 7400, y: 240, name: 'PEAK STORMHEAD' },
    { x: 12900, y: 270, name: 'PEAK EMBER' },
    { x: 18300, y: 220, name: 'PEAK NIGHTFALL' },
    { x: 23100, y: 290, name: 'PEAK HOMECOMING' },
  ];
  // Flatten terrain near peaks so rings sit on plateaus.
  for (const p of peaks) {
    for (const q of pts) {
      const d = Math.abs(q.x - p.x);
      if (d < 520) q.y = lerp(q.y, p.y, 1 - d / 520);
    }
  }
  // Clouds: soft blobs drifting slowly.
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: rand() * WORLD.length, y: 60 + rand() * 260,
      r: 40 + rand() * 90, speed: 4 + rand() * 10, a: 0.5 + rand() * 0.4,
    });
  }
  // Lightning arcs: vertical recharge columns. Flying through one refills Atmos.
  const arcs = [];
  for (let i = 0; i < 9; i++) {
    arcs.push({ x: 1800 + i * 2600 + rand() * 900, w: 90 + rand() * 40, phase: rand() * 6.28 });
  }
  // Birds for life.
  const birds = [];
  for (let i = 0; i < 14; i++) birds.push({ x: rand() * WORLD.length, y: 120 + rand() * 240, s: 0.6 + rand() * 0.8, ph: rand() * 6.28 });
  return { pts, peaks, clouds, arcs, birds, seed };
}

// Smooth ridge height at world x (catmull-ish via cosine interpolation).
export function groundY(world, x) {
  const pts = world.pts;
  const i = clamp(Math.floor(x / 420), 0, pts.length - 2);
  const t = clamp((x - pts[i].x) / 420, 0, 1);
  const s = (1 - Math.cos(t * Math.PI)) / 2;
  return lerp(pts[i].y, pts[i + 1].y, s);
}

export function drawSky(ctx, t, night) {
  const W = WORLD.width, H = WORLD.height;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (night) {
    g.addColorStop(0, '#060d24'); g.addColorStop(0.45, '#12244d');
    g.addColorStop(0.75, '#3a2b55'); g.addColorStop(1, '#0a1420');
  } else {
    g.addColorStop(0, '#7ec8f2'); g.addColorStop(0.4, '#a8dcf7');
    g.addColorStop(0.68, '#ffd9a0'); g.addColorStop(0.85, '#ff9e66'); g.addColorStop(1, '#2c4a63');
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Sun / moon.
  const sx = 1010, sy = night ? 110 : 118;
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 150);
  glow.addColorStop(0, night ? 'rgba(220,230,255,.95)' : 'rgba(255,244,200,.98)');
  glow.addColorStop(0.35, night ? 'rgba(180,200,255,.35)' : 'rgba(255,210,130,.55)');
  glow.addColorStop(1, 'rgba(255,210,130,0)');
  ctx.fillStyle = glow; ctx.fillRect(sx - 160, sy - 160, 320, 320);
  ctx.fillStyle = night ? '#e8efff' : '#fff6d8';
  ctx.beginPath(); ctx.arc(sx, sy, night ? 26 : 34, 0, 6.29); ctx.fill();
  if (night) {
    ctx.fillStyle = '#0a1420';
    ctx.beginPath(); ctx.arc(sx + 12, sy - 6, 22, 0, 6.29); ctx.fill();
  }
  // Stars at night.
  if (night) {
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 90; i++) {
      const x = (i * 137.5) % W, y = (i * 89.3) % 300;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + i));
      ctx.globalAlpha = tw * 0.9;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

export function drawWorld(ctx, world, camX, t, night, storm) {
  const W = WORLD.width, H = WORLD.height;
  // Far mountain silhouettes (parallax 0.3).
  ctx.save();
  for (let layer = 0; layer < 2; layer++) {
    const par = layer === 0 ? 0.25 : 0.45;
    const off = camX * par;
    ctx.fillStyle = layer === 0 ? (night ? '#1a2c4e' : '#6f9cc4') : (night ? '#14213d' : '#4d7ba6');
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let sx = -40; sx <= W + 40; sx += 40) {
      const wx = sx + off;
      const y = 300 + layer * 70 + Math.sin(wx * 0.004 + layer * 2.1) * 90 + Math.sin(wx * 0.011 + layer) * 40;
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Clouds.
  for (const c of world.clouds) {
    const sx = ((c.x - camX * 0.6 + t * c.speed) % (WORLD.length * 0.6)) - camX * 0.0;
    const cx = (((c.x + t * c.speed) % WORLD.length) - camX);
    if (cx < -220 || cx > W + 220) continue;
    ctx.fillStyle = storm ? 'rgba(52,58,84,.85)' : (night ? 'rgba(120,130,170,.5)' : `rgba(255,255,255,${c.a})`);
    ctx.beginPath();
    ctx.ellipse(cx, c.y, c.r, c.r * 0.42, 0, 0, 6.29);
    ctx.ellipse(cx - c.r * 0.55, c.y + 8, c.r * 0.6, c.r * 0.32, 0, 0, 6.29);
    ctx.ellipse(cx + c.r * 0.55, c.y + 6, c.r * 0.65, c.r * 0.34, 0, 0, 6.29);
    ctx.fill();
  }

  // Lightning arcs (recharge columns).
  for (const a of world.arcs) {
    const sx = a.x - camX;
    if (sx < -120 || sx > W + 120) continue;
    const flick = 0.55 + 0.45 * Math.sin(t * 6 + a.phase);
    const grad = ctx.createLinearGradient(sx, 60, sx, WORLD.groundBase);
    grad.addColorStop(0, `rgba(140,220,255,${0.10 * flick})`);
    grad.addColorStop(0.5, `rgba(120,200,255,${0.22 * flick})`);
    grad.addColorStop(1, `rgba(120,200,255,${0.05 * flick})`);
    ctx.fillStyle = grad;
    ctx.fillRect(sx - a.w / 2, 40, a.w, WORLD.groundBase - 40);
    // Jagged bolt.
    ctx.strokeStyle = `rgba(190,235,255,${0.75 * flick})`;
    ctx.lineWidth = 2.5; ctx.beginPath();
    let bx = sx, by = 60;
    ctx.moveTo(bx, by);
    while (by < WORLD.groundBase - 20) {
      bx += (Math.sin(by * 0.05 + a.phase + t * 3) * 22);
      by += 34;
      ctx.lineTo(bx, by);
    }
    ctx.stroke();
    ctx.fillStyle = `rgba(200,240,255,${0.8 * flick})`;
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚡ ATMOS RECHARGE', sx, 56);
  }

  // Terrain ridge.
  ctx.beginPath(); ctx.moveTo(-10, H);
  for (let sx = -10; sx <= W + 10; sx += 8) {
    ctx.lineTo(sx, groundY(world, sx + camX));
  }
  ctx.lineTo(W + 10, H); ctx.closePath();
  const tg = ctx.createLinearGradient(0, 180, 0, H);
  if (night) { tg.addColorStop(0, '#2c3a55'); tg.addColorStop(1, '#0d1626'); }
  else if (storm) { tg.addColorStop(0, '#4a5a6e'); tg.addColorStop(1, '#1d2c3c'); }
  else { tg.addColorStop(0, '#5d7d4e'); tg.addColorStop(0.5, '#3d5c33'); tg.addColorStop(1, '#22331e'); }
  ctx.fillStyle = tg; ctx.fill();
  // Snow caps on high ground.
  ctx.fillStyle = night ? 'rgba(200,215,240,.5)' : 'rgba(255,255,255,.85)';
  ctx.beginPath();
  for (let sx = -10; sx <= W + 10; sx += 8) {
    const gy = groundY(world, sx + camX);
    if (gy < 330) { ctx.moveTo(sx, gy); ctx.lineTo(sx + 8, gy); ctx.lineTo(sx + 8, gy + 14); ctx.lineTo(sx, gy + 14); ctx.closePath(); }
  }
  ctx.fill();
  // Ridge highlight line.
  ctx.strokeStyle = night ? 'rgba(160,180,220,.35)' : 'rgba(255,255,255,.35)';
  ctx.lineWidth = 2; ctx.beginPath();
  for (let sx = -10; sx <= W + 10; sx += 8) ctx.lineTo(sx, groundY(world, sx + camX));
  ctx.stroke();

  // Sea at the bottom.
  const sea = ctx.createLinearGradient(0, WORLD.groundBase, 0, H);
  sea.addColorStop(0, night ? '#16283f' : '#2f7ea8');
  sea.addColorStop(1, night ? '#0a1626' : '#14486b');
  ctx.fillStyle = sea; ctx.fillRect(0, WORLD.groundBase, W, H - WORLD.groundBase);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    const yy = WORLD.groundBase + 12 + i * 10;
    ctx.beginPath();
    for (let sx = 0; sx <= W; sx += 24) ctx.lineTo(sx, yy + Math.sin(sx * 0.02 + t * 1.4 + i * 2) * 2.5);
    ctx.stroke();
  }

  // Birds.
  ctx.strokeStyle = night ? 'rgba(220,230,255,.7)' : 'rgba(30,50,70,.7)';
  ctx.lineWidth = 1.6;
  for (const b of world.birds) {
    const bx = ((b.x + t * 26) % WORLD.length) - camX;
    if (bx < -20 || bx > W + 20) continue;
    const flap = Math.sin(t * 7 + b.ph) * 5 * b.s;
    ctx.beginPath();
    ctx.moveTo(bx - 8 * b.s, b.y - flap); ctx.quadraticCurveTo(bx, b.y + 3, bx + 8 * b.s, b.y - flap);
    ctx.stroke();
  }
}
