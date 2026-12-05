// STARLIGHT SURVEY — configuration: one clear job, the numbers the whole game shares.
// A 2D top-down space exploration game: pilot a survey ship across one star system,
// scan six original worlds, gather ore, data and relics, mind fuel and hull, and
// fly home to Haven Station. No libraries, no network, plain canvas.
export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60;
export const WORLD_RADIUS = 2100;

// The ship.
export const SHIP = {
  radius: 14,
  thrust: 260, // acceleration, units / s^2
  turn: 3.6, // radians / s
  drag: 0.1, // velocity retained per second is (1 - drag) roughly
  maxSpeed: 430,
  fuelMax: 140,
  hullMax: 100,
  thrustFuel: 3.5, // fuel / s while thrusting
  brakeFuel: 2,
  scanFuel: 0,
};

// Survey rules.
export const SCAN = {
  range: 110, // extra reach beyond a planet's radius
  maxSpeed: 70, // must be this slow (or slower) to hold a scan
  seconds: 1.4, // hold E this long to finish a survey
};

// The six worlds of the Caelum system. Original names, colours and flavours.
// points: survey score. yield: what a finished survey adds to the hold.
export const PLANETS = [
  { name: 'Virelle', kind: 'verdant world', color: '#4ade80', deep: '#166534', radius: 46, orbit: 560, points: 120, yieldOre: 6, yieldData: 0, blurb: 'Rain forests under a green sky. Spore samples glow in the dark.' },
  { name: 'Cinderfall', kind: 'volcanic world', color: '#fb923c', deep: '#7c2d12', radius: 40, orbit: 820, points: 150, yieldOre: 8, yieldData: 0, blurb: 'Rivers of lava, basalt plains. Heat-shielded ore veins everywhere.' },
  { name: 'Glaciem', kind: 'ice world', color: '#a5f3fc', deep: '#155e75', radius: 52, orbit: 1080, points: 180, yieldOre: 4, yieldData: 1, blurb: 'A frozen ocean with lights moving under the ice. Something signals back.' },
  { name: 'Aurelia', kind: 'golden desert', color: '#facc15', deep: '#713f12', radius: 44, orbit: 1360, points: 220, yieldOre: 6, yieldData: 1, blurb: 'Dune seas of gold dust. Buried ruins hum at dusk.' },
  { name: 'Nympha', kind: 'ocean world', color: '#38bdf8', deep: '#0c4a6e', radius: 58, orbit: 1640, points: 260, yieldOre: 2, yieldData: 2, blurb: 'One endless ocean. Tide charts hide a perfect spiral.' },
  { name: 'Umbra', kind: 'shadow world', color: '#c084fc', deep: '#3b0764', radius: 42, orbit: 1920, points: 320, yieldOre: 4, yieldData: 2, blurb: 'The far dark. A silent world that was never meant to be found.' },
];

export const STATION = { name: 'Haven Station', orbit: 380, radius: 30, dockRange: 78, dockSpeed: 55, refuel: 30, repair: 8 };

// The asteroid belt and the drifters scattered through the system.
export const BELT = { inner: 1220, outer: 1500, count: 24 };
export const DRIFTERS = 8;

// Pickups seeded through the system.
export const PICKUPS = { ore: 14, fuel: 8, relic: 2 };
export const SCORE = { ore: 10, data: 25, relic: 120, winBonus: 400 };

// Solar flares from the star: telegraphed, then dangerous near the star.
export const FLARE = { firstAt: 50, every: 45, warnSeconds: 4, activeSeconds: 6, dangerRadius: 900, hullPerSecond: 5 };

// Asteroid hits.
export const HIT = { hull: 10, invulnSeconds: 1.5 };

export const EVENT = { OVER: 1, WIN: 2, HIT: 4, SURVEYED: 8, PICKUP: 16, FLARE_WARN: 32, FLARE_START: 64 };
