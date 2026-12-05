// Rendering: one clear job, everything the eye sees. Canvas 2D, drawn fresh every
// frame from the world state: the starfield, the system, the ship, the HUD with
// its score, fuel, hull, resources and discovery log, the minimap, and the
// title / pause / game-over / mission-complete screens.
import { VIEW, WORLD_RADIUS, SHIP, SCAN, FLARE } from './config.js';
import { SCREEN_TITLE, SCREEN_OVER, SCREEN_WIN, surveyedCount } from './world.js';

export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

// The camera follows the ship, smoothed, and never shows far past the charted edge.
export function createCamera() {
  return { x: 0, y: 0 };
}

function updateCamera(cam, ship, dt) {
  const k = 1 - Math.exp(-4 * dt);
  cam.x += (ship.x - cam.x) * k;
  cam.y += (ship.y - cam.y) * k;
  const pad = 120;
  const lim = WORLD_RADIUS + pad;
  cam.x = Math.max(-lim, Math.min(lim, cam.x));
  cam.y = Math.max(-lim, Math.min(lim, cam.y));
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, bg = '#1e293b') {
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, 4);
  ctx.fill();
  const f = Math.max(0, Math.min(1, frac));
  if (f > 0) {
    ctx.fillStyle = fill;
    rr(ctx, x, y, w * f, h, 4);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, h, 4);
  ctx.stroke();
}

function drawStarfield(ctx, world, cam) {
  ctx.fillStyle = '#040718';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const t = world.time;
  for (const s of world.stars) {
    const par = [0.15, 0.35, 0.6][s.layer];
    let x = (s.x - cam.x * par) % 2560;
    let y = (s.y - cam.y * par) % 1600;
    if (x < 0) x += 2560;
    if (y < 0) y += 1600;
    // Wrap the tile into view: the field is bigger than the screen, so a star
    // at the far edge must also appear from the near one.
    for (const ox of [-2560, 0, 2560]) {
      for (const oy of [-1600, 0, 1600]) {
        const px = x + ox - 640;
        const py = y + oy - 400;
        if (px < -4 || px > VIEW.width + 4 || py < -4 || py > VIEW.height + 4) continue;
        const tw = 0.55 + 0.45 * Math.sin(t * 0.8 + s.tw);
        ctx.globalAlpha = tw * (0.5 + s.layer * 0.22);
        ctx.fillStyle = s.layer === 2 ? '#c7d2fe' : '#e2e8f0';
        ctx.beginPath();
        ctx.arc(px, py, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
  // A faint nebula wash, fixed to the world, for depth.
  const neb = ctx.createRadialGradient(-cam.x * 0.2 + 900, -cam.y * 0.2 + 300, 50, -cam.x * 0.2 + 900, -cam.y * 0.2 + 300, 700);
  neb.addColorStop(0, 'rgba(76,29,149,0.16)');
  neb.addColorStop(1, 'rgba(76,29,149,0)');
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawStar(ctx, x, y) {
  const g = ctx.createRadialGradient(x, y, 4, x, y, 130);
  g.addColorStop(0, '#fef9c3');
  g.addColorStop(0.25, '#fde047');
  g.addColorStop(0.6, 'rgba(249,115,22,0.55)');
  g.addColorStop(1, 'rgba(249,115,22,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7cc';
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlanet(ctx, p, cam, time) {
  const x = p.x - cam.x + VIEW.width / 2;
  const y = p.y - cam.y + VIEW.height / 2;
  if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
  // Orbit path.
  ctx.strokeStyle = 'rgba(148,163,184,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(VIEW.width / 2 - cam.x, VIEW.height / 2 - cam.y, p.orbit, 0, Math.PI * 2);
  ctx.stroke();
  const g = ctx.createRadialGradient(x - p.radius * 0.35, y - p.radius * 0.4, p.radius * 0.1, x, y, p.radius);
  g.addColorStop(0, p.color);
  g.addColorStop(1, p.deep);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // A slow-turning band, so the world feels alive.
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, p.radius * 0.62, time * 0.15, time * 0.15 + 2.4);
  ctx.stroke();
  if (p.kind === 'golden desert') {
    ctx.strokeStyle = 'rgba(250,204,21,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, p.radius * 1.35, p.radius * 0.32, -0.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Surveyed worlds wear a gold ring; the next target pulses.
  if (p.surveyed) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, p.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', x, y - p.radius - 16);
  } else if (p.scan > 0) {
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, p.radius + 12, -Math.PI / 2, -Math.PI / 2 + p.scan * Math.PI * 2);
    ctx.stroke();
  }
  // Name label.
  ctx.fillStyle = p.surveyed ? '#fde68a' : '#e2e8f0';
  ctx.font = `${p.surveyed ? 'bold' : ''} 14px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(p.surveyed ? `${p.name} ✓` : p.name, x, y + p.radius + 20);
  ctx.fillStyle = 'rgba(226,232,240,0.6)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(p.kind, x, y + p.radius + 36);
}

function drawStation(ctx, st, cam, time) {
  const x = st.x - cam.x + VIEW.width / 2;
  const y = st.y - cam.y + VIEW.height / 2;
  ctx.strokeStyle = 'rgba(148,163,184,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(VIEW.width / 2 - cam.x, VIEW.height / 2 - cam.y, st.orbit, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.25);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-26, -6, 52, 12);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-8, -14, 16, 28);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Haven Station', x, y + 34);
  ctx.fillStyle = 'rgba(56,189,248,0.8)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('dock to refuel + repair', x, y + 50);
}

function drawAsteroid(ctx, rock, cam, time) {
  const x = rock.x - cam.x + VIEW.width / 2;
  const y = rock.y - cam.y + VIEW.height / 2;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rock.angle);
  ctx.fillStyle = '#78716c';
  ctx.strokeStyle = '#57534e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const n = 7;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const rr2 = rock.r * (0.78 + 0.22 * Math.sin(rock.seed + i * 2.7));
    const px = Math.cos(a) * rr2;
    const py = Math.sin(a) * rr2;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.arc(-rock.r * 0.25, -rock.r * 0.2, rock.r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPickup(ctx, pk, cam, time) {
  if (pk.taken) return;
  const x = pk.x - cam.x + VIEW.width / 2;
  const y = pk.y - cam.y + VIEW.height / 2 + Math.sin(time * 2 + pk.bob) * 3;
  if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) return;
  if (pk.kind === 'ore') {
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 9);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x, y + 9);
    ctx.lineTo(x - 7, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pk.kind === 'fuel') {
    ctx.fillStyle = '#22c55e';
    rr(ctx, x - 7, y - 9, 14, 18, 3);
    ctx.fill();
    ctx.fillStyle = '#052e16';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('F', x, y + 4);
  } else {
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e9d5ff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◆', x, y + 4);
  }
}

function drawShip(ctx, world, cam) {
  const ship = world.ship;
  const x = ship.x - cam.x + VIEW.width / 2;
  const y = ship.y - cam.y + VIEW.height / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.invuln > 0 && Math.floor(world.time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  // Engine flame.
  if (ship.thrusting) {
    const fl = 16 + Math.sin(world.time * 40) * 5;
    const g = ctx.createLinearGradient(-14, 0, -14 - fl, 0);
    g.addColorStop(0, 'rgba(251,191,36,0.95)');
    g.addColorStop(1, 'rgba(249,115,22,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-14 - fl, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart with cyan trim and a gold nose.
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(8, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Nav target marker.
  if (world.navTarget) {
    const nx = world.navTarget.x - cam.x + VIEW.width / 2;
    const ny = world.navTarget.y - cam.y + VIEW.height / 2;
    ctx.strokeStyle = 'rgba(103,232,249,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(nx, ny, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(nx - 18, ny);
    ctx.lineTo(nx - 6, ny);
    ctx.moveTo(nx + 6, ny);
    ctx.lineTo(nx + 18, ny);
    ctx.moveTo(nx, ny - 18);
    ctx.lineTo(nx, ny - 6);
    ctx.moveTo(nx, ny + 6);
    ctx.lineTo(nx, ny + 18);
    ctx.stroke();
  }
}

function drawHud(ctx, world) {
  const ship = world.ship;
  // Top bar.
  ctx.fillStyle = 'rgba(2,6,23,0.55)';
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.strokeStyle = 'rgba(148,163,184,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(VIEW.width, 64);
  ctx.stroke();
  // Left: fuel + hull.
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FUEL', 18, 22);
  bar(ctx, 70, 12, 150, 13, ship.fuel / SHIP.fuelMax, ship.fuel < 25 ? '#ef4444' : '#22c55e');
  ctx.fillText('HULL', 18, 48);
  bar(ctx, 70, 38, 150, 13, ship.hull / 100, ship.hull < 30 ? '#ef4444' : '#38bdf8');
  // Centre: score + objective.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`SCORE ${world.score}`, VIEW.width / 2, 30);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px system-ui, sans-serif';
  const total = world.planets.length;
  const done = surveyedCount(world);
  const objective = done >= total
    ? 'All worlds surveyed — return to Haven Station!'
    : `Survey the worlds: ${done}/${total} found`;
  ctx.fillText(objective, VIEW.width / 2, 52);
  // Right: resources.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`◆ ORE ${world.ore}    ⬡ DATA ${world.data}    ✦ RELIC ${world.relics}`, VIEW.width - 18, 26);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`WORLDS ${done}/${total}`, VIEW.width - 18, 50);
  // Flare warning banner.
  if (world.flare.warn) {
    const blink = Math.floor(world.time * 4) % 2 === 0;
    if (blink) {
      ctx.fillStyle = 'rgba(239,68,68,0.9)';
      rr(ctx, VIEW.width / 2 - 260, 76, 520, 30, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ SOLAR FLARE INCOMING — KEEP CLEAR OF THE STAR ⚠', VIEW.width / 2, 96);
    }
  } else if (world.flare.active) {
    ctx.fillStyle = 'rgba(249,115,22,0.85)';
    rr(ctx, VIEW.width / 2 - 200, 76, 400, 30, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('☀ SOLAR FLARE ACTIVE — RADIATION NEAR THE STAR', VIEW.width / 2, 96);
  }
}

function drawLog(ctx, world) {
  const lines = world.log.slice(-5);
  const x = 16;
  const y = VIEW.height - 16 - lines.length * 20 - 26;
  ctx.fillStyle = 'rgba(2,6,23,0.6)';
  rr(ctx, x - 6, y - 4, 480, lines.length * 20 + 30, 8);
  ctx.fill();
  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('— SHIP LOG —', x, y + 14);
  ctx.font = '12px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#f1f5f9' : 'rgba(226,232,240,0.65)';
    ctx.fillText(line.length > 62 ? line.slice(0, 62) + '…' : line, x, y + 36 + i * 20);
  });
}

function drawMinimap(ctx, world) {
  const cx = VIEW.width - 96;
  const cy = VIEW.height - 108;
  const R = 78;
  const scale = R / WORLD_RADIUS;
  ctx.fillStyle = 'rgba(2,6,23,0.6)';
  ctx.beginPath();
  ctx.arc(cx, cy, R + 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148,163,184,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  // Star.
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Belt ring.
  ctx.strokeStyle = 'rgba(120,113,108,0.6)';
  ctx.beginPath();
  ctx.arc(cx, cy, 1360 * scale, 0, Math.PI * 2);
  ctx.stroke();
  for (const p of world.planets) {
    ctx.fillStyle = p.surveyed ? '#facc15' : p.color;
    ctx.beginPath();
    ctx.arc(cx + p.x * scale, cy + p.y * scale, p.surveyed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const st = world.station;
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(cx + st.x * scale - 3, cy + st.y * scale - 3, 6, 6);
  // The ship, always visible.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx + world.ship.x * scale, cy + world.ship.y * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx + world.ship.x * scale, cy + world.ship.y * scale, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STAR CHART', cx, cy + R + 20);
}

function panel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(2,6,23,0.78)';
  rr(ctx, VIEW.width / 2 - 330, 190, 660, 340, 14);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  rr(ctx, VIEW.width / 2 - 330, 190, 660, 340, 14);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW.width / 2, 250);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, 292 + i * 28);
  });
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(2,6,23,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STARLIGHT SURVEY', VIEW.width / 2, 210);
  ctx.fillStyle = '#67e8f9';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Six worlds. One ship. A whole system to chart.', VIEW.width / 2, 250);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '17px system-ui, sans-serif';
  const lines = [
    'Fly with W A S D or arrow keys — thrust, turn, brake with S / ↓.',
    'Hold E beside a world, slow and close, to survey it.',
    'Collect ore ◆, fuel pods F and derelict relics ✦. Dodge the rocks.',
    'Solar flares burn near the star — heed the warning.',
    'Survey all six worlds, then dock at Haven Station to come home.',
    'Click the star map to set a nav target. M mutes sound.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 310 + i * 30));
  // Blink with a phase that is lit at the staged title frame (t = 5 s), so the
  // cover screenshot carries the call to launch.
  const blink = (world.time % 1.6) < 1.0;
  if (blink) {
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('— PRESS ENTER TO LAUNCH —', VIEW.width / 2, 530);
  }
  if (world.best > 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`Best survey so far: ${world.best}`, VIEW.width / 2, 570);
  }
}

/** Draw one frame. `screen` is the screen to show over the world. Every helper
 *  takes the camera and works out its own screen position, so this function
 *  never translates the context: one convention, no double offset. */
export function draw(ctx, world, cam, screen, dt) {
  updateCamera(cam, world.ship, dt);
  drawStarfield(ctx, world, cam);
  // The star's screen position: everything orbits around it.
  const sx = VIEW.width / 2 - cam.x;
  const sy = VIEW.height / 2 - cam.y;
  // Flare ring, expanding from the star while active.
  if (world.flare.active) {
    const r = FLARE.dangerRadius * (0.4 + 0.6 * (world.flare.t / FLARE.activeSeconds));
    const g = ctx.createRadialGradient(sx, sy, r * 0.7, sx, sy, r);
    g.addColorStop(0, 'rgba(249,115,22,0)');
    g.addColorStop(1, 'rgba(249,115,22,0.35)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawStar(ctx, sx, sy);
  for (const p of world.planets) drawPlanet(ctx, p, cam, world.time);
  drawStation(ctx, world.station, cam, world.time);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock, cam, world.time);
  for (const pk of world.pickups) drawPickup(ctx, pk, cam, world.time);
  drawShip(ctx, world, cam);
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, world);
    return;
  }
  drawHud(ctx, world);
  drawLog(ctx, world);
  drawMinimap(ctx, world);
  if (screen === SCREEN_PAUSED) {
    panel(ctx, 'PAUSED', ['The survey waits. The stars do not hurry.', '', 'Press P to keep flying.'], '#67e8f9');
  } else if (screen === SCREEN_OVER) {
    panel(ctx, 'MISSION FAILED', [
      world.overReason,
      '',
      `Final score: ${world.score}  ·  Worlds surveyed: ${surveyedCount(world)}/${world.planets.length}`,
      `Ore ${world.ore}  ·  Data ${world.data}  ·  Relics ${world.relics}`,
      '',
      'Press R to fly again.',
    ], '#ef4444');
  } else if (screen === SCREEN_WIN) {
    panel(ctx, 'MISSION COMPLETE', [
      'All six worlds surveyed. The Caelum system is charted.',
      '',
      `Final score: ${world.score}  (homecoming bonus +${world.winBonus})`,
      `Worlds surveyed: ${surveyedCount(world)}/${world.planets.length}  ·  Ore ${world.ore}  ·  Data ${world.data}  ·  Relics ${world.relics}`,
      '',
      'Press R to survey it all again.',
    ], '#facc15');
  }
}
