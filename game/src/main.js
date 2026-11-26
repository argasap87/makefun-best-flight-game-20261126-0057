// CURRENT — Wind-Author Glider. Main loop, input, camera, state machine.
// Plain Canvas 2D, no libraries, no network.
import { WORLD, makeWorld, groundY, drawSky, drawWorld } from './world.js';
import { makeGlider, stepGlider, drawGlider } from './glider.js';
import { makeWind, windAt, windPointerDown, windPointerMove, windPointerUp, stepWind, drawWind } from './wind.js';
import { MISSIONS, makeMissionState, stepMission, dropCanister, drawRings, currentRing } from './missions.js';
import { drawHUD, drawTitle, drawEnd } from './hud.js';
import { buildShotState } from './shots.js';
import { clamp } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');

// --- State ---------------------------------------------------------------
let world, wind, glider, ms, phase, selected, camX, t0;
let input = { left: false, right: false, mouseX: 640, mouseY: 300, mouseDown: false };
let paused = false;
let shotReady = false;

function resetMission(idx) {
  world = makeWorld(seed);
  wind = makeWind();
  glider = makeGlider();
  ms = makeMissionState(MISSIONS[idx]);
  selected = idx;
  phase = 'play';
  camX = 0;
  glider.x = 300; glider.y = 300;
}

if (shot) {
  const s = buildShotState(shot, seed);
  world = s.world; wind = s.wind; glider = s.glider; ms = s.ms;
  phase = s.phase; selected = s.selected; camX = s.camX; t0 = s.now / 1000;
  // Paint the deterministic frame once, then signal readiness.
  render(s.t, s.now);
  window.__shotReady = true;
  shotReady = true;
} else {
  world = makeWorld(seed);
  wind = makeWind();
  glider = makeGlider();
  ms = makeMissionState(MISSIONS[0]);
  phase = 'title';
  selected = 0;
  camX = 600;
  t0 = performance.now() / 1000;
  // Tiny read-only debug probe for headless play tests.
  window.__game = () => ({ phase, x: Math.round(glider.x), y: Math.round(glider.y), atmos: Math.round(wind.atmos), strokes: wind.strokes.length, score: ms.score, status: ms.status });
  requestAnimationFrame(loop);
}

// --- Input ---------------------------------------------------------------
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
}
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e);
  input.mouseX = p.x; input.mouseY = p.y; input.mouseDown = true;
  if (phase === 'title') {
    // Click a mission card.
    const idx = Math.floor((p.x - 250) / 260);
    if (p.y >= 300 && p.y <= 450 && idx >= 0 && idx < 3) { resetMission(idx); return; }
    resetMission(selected);
    return;
  }
  if (phase === 'play' && !paused) windPointerDown(wind, p.x + camX, p.y);
});
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPos(e);
  input.mouseX = p.x; input.mouseY = p.y;
  if (input.mouseDown && phase === 'play' && !paused) windPointerMove(wind, p.x + camX, p.y, 0.016);
});
window.addEventListener('pointerup', () => { input.mouseDown = false; windPointerUp(wind); });
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = true;
  if (e.key === 'w' || e.key === 'W') wind.brush = clamp(wind.brush + 6, 12, 60);
  if (e.key === 's' || e.key === 'S') wind.brush = clamp(wind.brush - 6, 12, 60);
  if (e.key === 'p' || e.key === 'P') paused = !paused;
  if (e.key === 'r' || e.key === 'R') { if (phase !== 'title') resetMission(selected); }
  if (e.key === ' ' && phase === 'play' && !paused) { e.preventDefault(); dropCanister(ms, glider); }
  if (['1', '2', '3'].includes(e.key)) {
    const idx = Number(e.key) - 1;
    if (phase === 'title') selected = idx; else resetMission(idx);
  }
  if (e.key === 'Enter' && phase === 'title') resetMission(selected);
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = false;
});

// --- Loop ----------------------------------------------------------------
let last = performance.now();
function loop(nowMs) {
  requestAnimationFrame(loop);
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!paused) step(dt, now, nowMs);
  render(now, nowMs);
}

function step(dt, t, nowMs) {
  if (phase !== 'play') return;
  const inArc = world.arcs.some((a) => Math.abs(glider.x - a.x) < a.w / 2);
  stepWind(wind, dt, nowMs, inArc);
  const wAt = (x, y) => windAt(wind, x, y, nowMs);
  stepGlider(glider, dt, wAt, input);
  // Canister drops fall.
  for (const c of ms.drops) { c.y += c.vy * dt; c.vy += 120 * dt; }
  ms.drops = ms.drops.filter((c) => c.y < groundY(world, c.x) + 4);
  const events = stepMission(ms, glider, wind, (x) => groundY(world, x), dt);
  if (events.includes('win') || events.includes('crash')) phase = 'end';
  // Camera follows the glider, clamped to the world.
  camX = clamp(glider.x - 380, 0, WORLD.length - WORLD.width);
  // Title-screen drift.
  if (phase === 'title') camX = 600 + Math.sin(t * 0.05) * 120;
}

function render(t, nowMs) {
  const night = ms.mission.night;
  const storm = ms.mission.storm;
  drawSky(ctx, t, night);
  if (phase === 'title') {
    drawWorld(ctx, world, camX + Math.sin(t * 0.05) * 60, t, false, false);
    drawWind(ctx, wind, camX, nowMs);
    // Demo glider cruising the title scene, top-right, clear of the cards.
    const demo = { ...glider, x: 1060, y: 255 + Math.sin(t * 1.2) * 10, angle: -0.08, bank: 0.25, trail: [] };
    drawGlider(ctx, demo, t);
    drawTitle(ctx, world, t, selected);
    return;
  }
  drawWorld(ctx, world, camX, t, night, storm);
  if (storm) { ctx.fillStyle = 'rgba(18,28,52,.16)'; ctx.fillRect(0, 0, 1280, 720); }
  // Fog for Night Courier.
  if (night) {
    const fog = ctx.createLinearGradient(0, 0, 0, 720);
    fog.addColorStop(0, 'rgba(160,180,220,0)'); fog.addColorStop(1, 'rgba(160,180,220,.28)');
    ctx.fillStyle = fog; ctx.fillRect(0, 0, 1280, 720);
  }
  drawRings(ctx, ms, camX, t);
  drawWind(ctx, wind, camX, nowMs);
  // Glider + trail live in world coords; translate to screen space.
  drawGlider(ctx, {
    ...glider,
    x: glider.x - camX,
    trail: glider.trail.map((p) => ({ ...p, x: p.x - camX })),
  }, t);
  ms.atmos = wind.atmos;
  drawHUD(ctx, glider, wind, ms, camX, t);
  if (phase === 'end') drawEnd(ctx, ms, glider, t);
  if (paused && phase === 'play') {
    ctx.fillStyle = 'rgba(6,22,36,.6)'; ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 48px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to fly on', 640, 360);
    ctx.textAlign = 'left';
  }
}
