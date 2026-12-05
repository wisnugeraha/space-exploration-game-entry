// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by a simple
// autopilot (turn toward the nearest unsurveyed world, thrust when lined up,
// brake and hold E to survey, detour to the station when fuel runs low), so
// the frame is what a real game looks like and the same seed always gives the
// same frame. The end scene surveys everything and flies home: a mission
// complete screen with a final score and a full ship log.
import { STEP, EVENT, SCAN } from './config.js';
import { createWorld, stepWorld, startRun, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN } from './world.js';

const SAMPLE = STEP;

/** The autopilot's next move: steer, thrust, brake and scan, from the state. */
function autopilot(world) {
  const ship = world.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  // Low fuel and not docked: head for Haven Station early, with margin to get
  // home from the far worlds — a dry tank far from help ends the mission.
  const st = world.station;
  const dStation = Math.hypot(ship.x - st.x, ship.y - st.y);
  const needFuel = ship.fuel < 60 && dStation > 120;
  let target = null;
  if (needFuel) {
    target = { x: st.x, y: st.y };
  } else {
    // Nearest unsurveyed world; when all are done, the station.
    let best = null;
    let bestD = Infinity;
    for (const p of world.planets) {
      if (p.surveyed) continue;
      const d = Math.hypot(ship.x - p.x, ship.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    target = best ? { x: best.x, y: best.y } : { x: st.x, y: st.y };
  }
  const want = Math.atan2(target.y - ship.y, target.x - ship.x);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const d = Math.hypot(target.x - ship.x, target.y - ship.y);
  const input = { left: false, right: false, thrust: false, brake: false, scan: false, nav: null };
  if (Math.abs(diff) > 0.1) {
    if (diff > 0) input.right = true;
    else input.left = true;
  }
  // Brake when close and fast, so the ship can hold still enough to survey.
  if (d < 260 && speed > 60) input.brake = true;
  else if (d > 80 && Math.abs(diff) < 0.9) input.thrust = true;
  // Hold E when a world is in survey reach and the ship is slow.
  for (const p of world.planets) {
    if (p.surveyed) continue;
    const edge = Math.hypot(ship.x - p.x, ship.y - p.y) - p.radius;
    if (edge < SCAN.range && speed < SCAN.maxSpeed) input.scan = true;
  }
  return input;
}

/** Run the world forward with the autopilot until `stop` says enough. */
function runWith(world, maxSeconds, stop) {
  for (let i = 0; i < maxSeconds / SAMPLE; i += 1) {
    const events = stepWorld(world, SAMPLE, autopilot(world));
    if (events & (EVENT.OVER | EVENT.WIN)) break;
    if (stop && stop(world)) break;
  }
}

/**
 * Set `world` to the named scene and return the world and the screen to draw
 * over it. Any unknown name is the title scene.
 */
export function stageShot(name, world) {
  const fresh = createWorld(world.seed);
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    // Title: let the system turn for a few seconds behind the menu.
    fresh.screen = SCREEN_TITLE;
    for (let i = 0; i < 5 / SAMPLE; i += 1) {
      fresh.time += SAMPLE;
      for (const p of fresh.planets) {
        p.angle += p.speed * SAMPLE;
        p.x = Math.cos(p.angle) * p.orbit;
        p.y = Math.sin(p.angle) * p.orbit;
      }
      const st = fresh.station;
      st.angle += st.speed * SAMPLE;
      st.x = Math.cos(st.angle) * st.orbit;
      st.y = Math.sin(st.angle) * st.orbit;
    }
    return { world: fresh, screen: SCREEN_TITLE };
  }
  const run = startRun(fresh);
  if (name === 'play') {
    // Mid-flight: two worlds charted, a third being surveyed, hold filling up.
    runWith(run, 120, (w) => w.surveyed >= 2);
    return { world: run, screen: SCREEN_PLAY };
  }
  if (name === 'survey') {
    // Deep in the run: three worlds charted, hold full of ore, log full.
    runWith(run, 240, (w) => w.surveyed >= 3);
    return { world: run, screen: SCREEN_PLAY };
  }
  // End: the whole mission, flown home.
  runWith(run, 600, null);
  if (run.screen === SCREEN_WIN) return { world: run, screen: SCREEN_WIN };
  if (run.screen === SCREEN_OVER) return { world: run, screen: SCREEN_OVER };
  return { world: run, screen: SCREEN_PLAY };
}
