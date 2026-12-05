// The game loop: wires input, world and rendering together, owns the screens,
// the pause, the restart, and the ?shot= scenes the screenshots are taken from.
// Nothing here invents rules; it only drives world.js and render.js.
import { VIEW, STEP, EVENT } from './config.js';
import { createWorld, stepWorld, startRun, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createCamera, draw, SCREEN_PAUSED } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam !== 0 ? Math.floor(seedParam) : 20261204;
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

let world = createWorld(seed);
const cam = createCamera();
const input = createInput();
const audio = createAudio();
let screen = SCREEN_TITLE;
let paused = false;
let scanSoundAt = 0;

// A staged screenshot scene plays the real rules forward, then freezes on the
// screen its name asks for. The title scene shows the live system behind it.
if (shot) {
  const staged = stageShot(shot, world);
  world = staged.world;
  screen = staged.screen;
  document.title = `STARLIGHT SURVEY — shot ${shot}`;
}

function showScreen(next) {
  screen = next;
}

function launch() {
  audio.unlock();
  world = startRun(world);
  screen = SCREEN_PLAY;
  input.reset();
  document.title = 'STARLIGHT SURVEY — playing';
}

function restart() {
  launch();
}

function handleEvents(events) {
  if (events & EVENT.SURVEYED) audio.surveyed();
  if (events & EVENT.PICKUP) audio.pickup();
  if (events & EVENT.HIT) audio.hit();
  if (events & EVENT.FLARE_WARN) audio.flareWarn();
  if (events & EVENT.WIN) {
    audio.win();
    document.title = `STARLIGHT SURVEY — mission complete, ${world.score}`;
  }
  if (events & EVENT.OVER) {
    audio.over();
    document.title = `STARLIGHT SURVEY — mission failed, ${world.score}`;
  }
}

window.addEventListener('keydown', (event) => {
  const code = event.code;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) event.preventDefault();
  audio.unlock();
  if (code === 'Enter' && screen === SCREEN_TITLE) {
    launch();
    return;
  }
  if (code === 'KeyR' && (screen === SCREEN_OVER || screen === SCREEN_WIN)) {
    restart();
    return;
  }
  if (code === 'KeyP' && screen === SCREEN_PLAY) {
    paused = !paused;
    return;
  }
  if (code === 'KeyM') {
    const muted = audio.toggleMute();
    document.title = muted ? 'STARLIGHT SURVEY — muted' : 'STARLIGHT SURVEY — playing';
    return;
  }
  input.keydown(code);
});
window.addEventListener('keyup', (event) => input.keyup(event.code));
canvas.addEventListener('click', (event) => {
  if (screen !== SCREEN_PLAY || paused) return;
  const rect = canvas.getBoundingClientRect();
  const sx = ((event.clientX - rect.left) / rect.width) * VIEW.width;
  const sy = ((event.clientY - rect.top) / rect.height) * VIEW.height;
  // Screen point -> world point, through the camera.
  const wx = sx - VIEW.width / 2 + cam.x;
  const wy = sy - VIEW.height / 2 + cam.y;
  input.input.nav = { x: wx, y: wy };
  world.navTarget = { x: wx, y: wy };
});
window.addEventListener('error', (event) => {
  document.title = `STARLIGHT SURVEY — error: ${event.message}`;
});

// Fixed-step loop: the rules advance in exact 1/60 s steps, the frame only draws.
let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shot) {
    // A staged scene is already where it belongs: put the camera on the ship
    // at once (no smoothing: the frame must show the action) and draw it still.
    cam.x = world.ship.x;
    cam.y = world.ship.y;
    draw(ctx, world, cam, screen, 0);
    return;
  }
  if (screen === SCREEN_PLAY && !paused) {
    acc += dt;
    while (acc >= STEP) {
      const events = stepWorld(world, STEP, input.input);
      handleEvents(events);
      if (world.screen === SCREEN_OVER) screen = SCREEN_OVER;
      if (world.screen === SCREEN_WIN) screen = SCREEN_WIN;
      acc -= STEP;
      if (screen !== SCREEN_PLAY) {
        acc = 0;
        break;
      }
    }
    // A soft scan tick while a survey is in progress.
    const scanning = world.planets.some((p) => !p.surveyed && p.scan > 0);
    if (scanning && now - scanSoundAt > 350) {
      scanSoundAt = now;
      audio.scanTick();
    }
  } else if (screen === SCREEN_TITLE) {
    // The title drifts: the system turns behind the menu.
    stepWorldAmbient(world, dt);
  }
  draw(ctx, world, cam, paused && screen === SCREEN_PLAY ? SCREEN_PAUSED : screen, dt);
  requestAnimationFrame(frame);
}

// The title screen's backdrop: orbits turn, nothing else moves.
function stepWorldAmbient(world, dt) {
  world.time += dt;
  for (const p of world.planets) {
    p.angle += p.speed * dt;
    p.x = Math.cos(p.angle) * p.orbit;
    p.y = Math.sin(p.angle) * p.orbit;
  }
  const st = world.station;
  st.angle += st.speed * dt;
  st.x = Math.cos(st.angle) * st.orbit;
  st.y = Math.sin(st.angle) * st.orbit;
}

// Prime the backdrop once so the first title frame is already a live system.
stepWorldAmbient(world, 0);
requestAnimationFrame(frame);
