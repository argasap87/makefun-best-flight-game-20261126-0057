// Deterministic shot states for screenshots: ?shot=start|play|end&seed=1.
// Each builds a fixed scene (no randomness beyond the seed) and sets
// window.__shotReady=true once the first frame is painted.
import { makeWorld } from './world.js';
import { makeGlider } from './glider.js';
import { makeWind } from './wind.js';
import { MISSIONS, makeMissionState } from './missions.js';

export function buildShotState(shot, seed) {
  const world = makeWorld(seed);
  const wind = makeWind();
  const glider = makeGlider();
  const mission = makeMissionState(MISSIONS[0]);
  const now = 1000; // fixed clock for determinism
  if (shot === 'start') {
    // Decorative strokes on the title screen show the hook at a glance.
    wind.strokes.push(
      { pts: [{ x: 700, y: 330 }, { x: 820, y: 270 }, { x: 950, y: 230 }, { x: 1080, y: 220 }], born: now - 900, life: 999, strength: 1 },
      { pts: [{ x: 720, y: 390 }, { x: 840, y: 360 }, { x: 960, y: 340 }], born: now - 900, life: 999, strength: 1 },
    );
    return { phase: 'title', world, wind, glider, ms: mission, selected: 0, camX: 600, t: 2.4, now };
  }
  if (shot === 'end') {
    glider.x = 23100; glider.y = 240; glider.speed = 120;
    mission.status = 'won'; mission.score = 2840; mission.time = 96; mission.nextRing = 3;
    mission.rings.forEach((r) => (r.done = true));
    wind.atmos = 62;
    return { phase: 'end', world, wind, glider, ms: mission, selected: 0, camX: 23100 - 560, t: 3.1, now };
  }
  // play: mid-flight, dense — glider LEFT, strokes ahead of it leading to the ring.
  const storm = seed === 7;
  const playMission = makeMissionState(MISSIONS[storm ? 1 : 0]);
  if (storm) {
    playMission.hazards.push({ x: 4700, y: 330, r: 150 });
    glider.x = 4000; glider.y = 370; glider.speed = 230; glider.angle = -0.18; glider.bank = 0.5;
    glider.trail = [];
    for (let i = 0; i < 22; i++) glider.trail.push({ x: 4000 - i * 14, y: 370 + i * 3, a: 0.9 - i * 0.035 });
    const stormStrokes = [
      [[4100, 470], [4250, 380], [4400, 300], [4550, 250]],
      [[4080, 520], [4240, 480], [4420, 450], [4600, 430]],
    ];
    for (const pts of stormStrokes) {
      wind.strokes.push({ pts: pts.map(([x, y]) => ({ x, y })), born: now - 900, life: 6, strength: 1 });
    }
    wind.atmos = 54;
    playMission.score = 500; playMission.time = 63;
    return { phase: 'play', world, wind, glider, ms: playMission, selected: 0, camX: 3620, t: 4.2, now };
  }
  const strokes = [
    [[2320, 470], [2440, 380], [2540, 300], [2620, 262]],
    [[2300, 520], [2440, 490], [2580, 460], [2700, 440]],
    [[2400, 200], [2520, 180], [2620, 200], [2700, 250]],
  ];
  for (const pts of strokes) {
    wind.strokes.push({ pts: pts.map(([x, y]) => ({ x, y })), born: now - 900, life: 6, strength: 1 });
  }
  glider.x = 2250; glider.y = 400; glider.speed = 210; glider.angle = -0.22; glider.bank = 0.55;
  glider.trail = [];
  for (let i = 0; i < 22; i++) {
    glider.trail.push({ x: 2250 - i * 14, y: 400 + i * 4, a: 0.9 - i * 0.035 });
  }
  wind.atmos = 68;
  playMission.score = 600; playMission.time = 41;
  return { phase: 'play', world, wind, glider, ms: playMission, selected: 0, camX: 1900, t: 4.2, now };
}
