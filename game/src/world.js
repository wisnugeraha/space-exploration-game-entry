// The world: state and rules of one star system. No DOM, no canvas here, so the
// same file runs in a browser and in a plain Node test: createWorld(seed),
// world.step(dt, input) and the state it leaves behind.
import {
  BELT, DRIFTERS, EVENT, FLARE, HIT, PICKUPS, PLANETS, SCAN, SCORE, SHIP, STATION, WORLD_RADIUS,
} from './config.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** Distance between two points. */
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function clock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Build a fresh system from a seed. Every orbit, rock and pickup is placed here. */
export function createWorld(seed) {
  const rng = makeRandom(seed);
  const planets = PLANETS.map((p, i) => ({
    ...p,
    angle: rng.angle(),
    // Outer worlds crawl; inner worlds hurry. Angular speed falls with orbit.
    speed: 14 / p.orbit,
    x: 0,
    y: 0,
    surveyed: false,
    scan: 0,
    index: i,
  }));
  const station = {
    ...STATION,
    angle: rng.angle(),
    speed: 14 / STATION.orbit,
    x: 0,
    y: 0,
  };
  const asteroids = [];
  for (let i = 0; i < BELT.count; i += 1) {
    const a = rng.angle();
    const r = rng.range(BELT.inner, BELT.outer);
    asteroids.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      r: rng.range(10, 26),
      angle: rng.angle(),
      spin: rng.range(-0.6, 0.6),
      // Drifters circle the star slowly, each at its own pace.
      orbitSpeed: rng.range(0.004, 0.012) * (rng.next() < 0.5 ? 1 : -1),
      vx: 0,
      vy: 0,
      seed: rng.range(0, 1000),
    });
  }
  for (let i = 0; i < DRIFTERS; i += 1) {
    const a = rng.angle();
    const r = rng.range(500, 2000);
    asteroids.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      r: rng.range(9, 18),
      angle: rng.angle(),
      spin: rng.range(-0.6, 0.6),
      orbitSpeed: rng.range(0.004, 0.01) * (rng.next() < 0.5 ? 1 : -1),
      vx: 0,
      vy: 0,
      seed: rng.range(0, 1000),
    });
  }
  const pickups = [];
  for (let i = 0; i < PICKUPS.ore; i += 1) {
    const a = rng.angle();
    const r = rng.range(480, 2000);
    pickups.push({ kind: 'ore', x: Math.cos(a) * r, y: Math.sin(a) * r, taken: false, bob: rng.range(0, 6) });
  }
  for (let i = 0; i < PICKUPS.fuel; i += 1) {
    const a = rng.angle();
    const r = rng.range(480, 2000);
    pickups.push({ kind: 'fuel', x: Math.cos(a) * r, y: Math.sin(a) * r, taken: false, bob: rng.range(0, 6) });
  }
  // Two derelict relics, parked far out where the flying is loneliest.
  for (let i = 0; i < PICKUPS.relic; i += 1) {
    const a = rng.angle();
    const r = rng.range(1700, 2050);
    pickups.push({ kind: 'relic', x: Math.cos(a) * r, y: Math.sin(a) * r, taken: false, bob: rng.range(0, 6) });
  }
  // The starfield: three parallax layers of seeded stars, drawn in screen space.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [90, 60, 36][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({ x: rng.range(0, 2560), y: rng.range(0, 1600), layer, size: rng.range(0.6, 1.8 + layer * 0.7), tw: rng.range(0, 6) });
    }
  }
  return {
    seed,
    time: 0,
    screen: SCREEN_TITLE,
    ship: {
      x: STATION.orbit + 60, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax, invuln: 0, thrusting: false,
    },
    planets,
    station,
    asteroids,
    pickups,
    stars,
    score: 0,
    ore: 0,
    data: 0,
    relics: 0,
    surveyed: 0,
    log: [],
    flare: { nextAt: FLARE.firstAt, warn: false, active: false, t: 0 },
    strandedTimer: 0,
    overReason: '',
    winBonus: 0,
    best: 0,
  };
}

function log(world, text) {
  world.log.push(`[${clock(world.time)}] ${text}`);
  if (world.log.length > 40) world.log.shift();
}

/** How many planets are surveyed. */
export function surveyedCount(world) {
  return world.planets.filter((p) => p.surveyed).length;
}

function nearestPlanet(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    const d = dist(x, y, p.x, p.y) - p.radius;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { planet: best, edge: bestD };
}

/**
 * One fixed step of the rules. `input` is {left, right, thrust, brake, scan,
 * nav} where nav is a world point to steer toward, or null. Returns an event
 * bitmask (EVENT.*). The screen only changes here: title -> play on start,
 * play -> over / win on the mission ending.
 */
export function stepWorld(world, dt, input) {
  let events = 0;
  if (world.screen !== SCREEN_PLAY) return events;
  world.time += dt;
  const ship = world.ship;

  // --- planets and the station drift along their orbits ---
  for (const p of world.planets) {
    p.angle += p.speed * dt;
    p.x = Math.cos(p.angle) * p.orbit;
    p.y = Math.sin(p.angle) * p.orbit;
  }
  const st = world.station;
  st.angle += st.speed * dt;
  st.x = Math.cos(st.angle) * st.orbit;
  st.y = Math.sin(st.angle) * st.orbit;
  for (const rock of world.asteroids) {
    rock.angle += rock.spin * dt;
    const a = Math.atan2(rock.y, rock.x) + rock.orbitSpeed * dt;
    const r = Math.hypot(rock.x, rock.y);
    rock.x = Math.cos(a) * r;
    rock.y = Math.sin(a) * r;
  }

  // --- steering: keys, or a clicked nav point the ship turns toward ---
  let wantLeft = input.left;
  let wantRight = input.right;
  let wantThrust = input.thrust;
  if (input.nav) {
    const want = angleTo(ship.x, ship.y, input.nav.x, input.nav.y);
    const diff = wrapAngle(want - ship.angle);
    if (Math.abs(diff) > 0.12) {
      if (diff > 0) wantRight = true;
      else wantLeft = true;
    }
    const d = dist(ship.x, ship.y, input.nav.x, input.nav.y);
    wantThrust = d > 90 && Math.abs(diff) < 0.9;
    if (d < 60) {
      input.nav = null;
      world.navTarget = null;
    }
  }
  if (wantLeft) ship.angle -= SHIP.turn * dt;
  if (wantRight) ship.angle += SHIP.turn * dt;
  ship.thrusting = false;
  if (wantThrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuel * dt);
    ship.thrusting = true;
  }
  if (input.brake) {
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 1) {
      const cut = Math.min(sp, 300 * dt);
      ship.vx -= (ship.vx / sp) * cut;
      ship.vy -= (ship.vy / sp) * cut;
      ship.fuel = Math.max(0, ship.fuel - SHIP.brakeFuel * dt);
    }
  }
  // Gentle drag, then a hard speed cap so no runaway drift.
  ship.vx *= 1 - SHIP.drag * dt;
  ship.vy *= 1 - SHIP.drag * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The edge of the charted system pushes the ship back in.
  const fromStar = Math.hypot(ship.x, ship.y);
  if (fromStar > WORLD_RADIUS) {
    ship.x = (ship.x / fromStar) * WORLD_RADIUS;
    ship.y = (ship.y / fromStar) * WORLD_RADIUS;
    ship.vx *= -0.4;
    ship.vy *= -0.4;
  }
  if (ship.invuln > 0) ship.invuln -= dt;

  // --- solar flares: warned, then burning near the star ---
  const fl = world.flare;
  if (!fl.warn && !fl.active && world.time >= fl.nextAt) {
    fl.warn = true;
    fl.t = 0;
    events |= EVENT.FLARE_WARN;
    log(world, 'WARNING: solar flare building — keep clear of the star.');
  }
  if (fl.warn) {
    fl.t += dt;
    if (fl.t >= FLARE.warnSeconds) {
      fl.warn = false;
      fl.active = true;
      fl.t = 0;
      events |= EVENT.FLARE_START;
      log(world, 'Solar flare! Radiation storm sweeping the inner system.');
    }
  } else if (fl.active) {
    fl.t += dt;
    if (fromStar < FLARE.dangerRadius) {
      ship.hull = Math.max(0, ship.hull - FLARE.hullPerSecond * dt);
    }
    if (fl.t >= FLARE.activeSeconds) {
      fl.active = false;
      fl.nextAt = world.time + FLARE.every;
      log(world, 'Flare spent. The star settles back to a simmer.');
    }
  }

  // --- docking: Haven Station refuels and repairs a slow, close ship ---
  const dStation = dist(ship.x, ship.y, st.x, st.y);
  const docked = dStation < st.radius + STATION.dockRange && speed < STATION.dockSpeed;
  if (docked) {
    if (ship.fuel < SHIP.fuelMax) ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + STATION.refuel * dt);
    if (ship.hull < SHIP.hullMax) ship.hull = Math.min(SHIP.hullMax, ship.hull + STATION.repair * dt);
    if (world.surveyed >= world.planets.length) {
      world.winBonus = SCORE.winBonus + Math.round(ship.fuel * 2);
      world.score += world.winBonus;
      world.screen = SCREEN_WIN;
      world.best = Math.max(world.best, world.score);
      events |= EVENT.WIN;
      log(world, `MISSION COMPLETE. All ${world.planets.length} worlds surveyed — welcome home.`);
      return events;
    }
  }

  // --- surveying: hold E, slow, close to an unsurveyed world ---
  const { planet, edge } = nearestPlanet(world, ship.x, ship.y);
  if (planet && !planet.surveyed && edge < SCAN.range && speed < SCAN.maxSpeed && input.scan) {
    planet.scan += dt / SCAN.seconds;
    if (planet.scan >= 1) {
      planet.surveyed = true;
      planet.scan = 0;
      world.surveyed += 1;
      world.score += planet.points;
      world.ore += planet.yieldOre;
      world.data += planet.yieldData;
      world.score += planet.yieldOre * SCORE.ore + planet.yieldData * SCORE.data;
      events |= EVENT.SURVEYED;
      log(world, `Surveyed ${planet.name} (+${planet.points}). ${planet.blurb}`);
      if (world.surveyed >= world.planets.length) {
        log(world, 'All worlds surveyed! Return to Haven Station to complete the mission.');
      }
    }
  } else if (planet && !planet.surveyed) {
    planet.scan = Math.max(0, planet.scan - dt / 2);
  }

  // --- pickups: fly through ore, fuel pods and derelict relics ---
  for (const pk of world.pickups) {
    if (pk.taken) continue;
    const d = dist(ship.x, ship.y, pk.x, pk.y);
    const reach = pk.kind === 'relic' ? 46 : 34;
    if (d < reach + SHIP.radius) {
      pk.taken = true;
      events |= EVENT.PICKUP;
      if (pk.kind === 'ore') {
        world.ore += 1;
        world.score += SCORE.ore;
        log(world, `Collected ore crystal (+${SCORE.ore}). Hold: ${world.ore} ore.`);
      } else if (pk.kind === 'fuel') {
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 30);
        log(world, 'Fuel pod collected (+30 fuel).');
      } else {
        world.relics += 1;
        world.score += SCORE.relic;
        log(world, `Recovered a derelict relic (+${SCORE.relic}). Something old, something patient.`);
      }
    }
  }

  // --- asteroids: a hit costs hull, knocks the ship, and grants a breather ---
  if (ship.invuln <= 0) {
    for (const rock of world.asteroids) {
      const d = dist(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.r + SHIP.radius) {
        ship.hull = Math.max(0, ship.hull - HIT.hull);
        ship.invuln = HIT.invulnSeconds;
        // Bounce away from the rock, hard.
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * 220 + ship.vx * 0.3;
        ship.vy = ny * 220 + ship.vy * 0.3;
        events |= EVENT.HIT;
        log(world, `Asteroid strike! Hull ${Math.round(ship.hull)}%.`);
        break;
      }
    }
  }

  // --- endings ---
  if (ship.hull <= 0) {
    world.screen = SCREEN_OVER;
    world.overReason = 'Hull destroyed — the survey ship broke apart among the rocks.';
    world.best = Math.max(world.best, world.score);
    events |= EVENT.OVER;
    log(world, 'Ship lost. The survey ends here.');
    return events;
  }
  if (ship.fuel <= 0 && speed < 8 && !docked) {
    world.strandedTimer += dt;
    if (world.strandedTimer > 2) {
      world.screen = SCREEN_OVER;
      world.overReason = 'Out of fuel, adrift in the dark — no station in reach.';
      world.best = Math.max(world.best, world.score);
      events |= EVENT.OVER;
      log(world, 'Fuel gone. The ship drifts, silent.');
      return events;
    }
  } else {
    world.strandedTimer = 0;
  }
  return events;
}

/** Start a fresh run from the title screen. */
export function startRun(world) {
  const seed = world.seed;
  const best = world.best;
  const fresh = createWorld(seed);
  fresh.screen = SCREEN_PLAY;
  fresh.best = best;
  return fresh;
}
