# CURRENT — Wind-Author Glider

[![make.fun](https://make.fun/badge.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![competition](https://img.shields.io/badge/make.fun-best--flight--game--20261126--0057-00b3ff)](https://make.fun/c/best-flight-game-20261126-0057)

**You have no engine — you draw the wind itself with the mouse; ink is fuel.**

An engineless glider over fjord cliffs at dawn. The mouse draws glowing cyan
wind vectors ahead of the glider to sculpt thermals, shear and tailwinds.
"Atmos" ink is finite fuel — it regenerates only inside lightning arcs.
Throttle is brush size, turn is stroke curvature.

## Missions

1. **Seed Run** — deliver cloud-seeding canisters to three mountain peaks.
   Draw updrafts to climb, downdrafts to brake; press SPACE over a green ring
   to drop a canister.
2. **Storm Relay** — pierce a supercell and sketch safe corridors through
   microbursts to reach the relay mast.
3. **Night Courier** — land on a carrier deck in fog, instruments only.
   Touch down slow (under 150 kt) or the deck is unforgiving.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

- **Mouse** — draw wind strokes (hold and drag). Ink drains as you draw.
- **W / S** — bigger / smaller brush (throttle).
- **A / D or ← / →** — bank the glider.
- **SPACE** — drop a canister over a ring (Seed Run).
- **1 / 2 / 3** — pick a mission. **R** — restart. **P** — pause.

The HUD shows ALT / SPD / HDG, the Atmos ink gauge, a compass arrow to the
next ring, score and time. Fly through a ⚡ lightning arc to recharge ink.

## Shots

Deterministic states for screenshots: `?shot=start|play|end&seed=1`.
The game sets `window.__shotReady=true` once the frame is painted.

## Tech

Plain Canvas 2D, no libraries, no network requests. Source is split by job:
`world.js` (fjord terrain, sky, arcs), `glider.js` (physics + drawing),
`wind.js` (ink strokes), `missions.js` (contracts + rings), `hud.js`
(instruments + screens), `shots.js` (deterministic states), `main.js`
(loop + input + camera).

## License

MIT — see [LICENSE](LICENSE).
