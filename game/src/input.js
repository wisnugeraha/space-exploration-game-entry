// Keyboard and mouse: one clear job, the raw controls. The game reads these each
// step; nothing here knows about the world.
export function createInput() {
  const keys = new Set();
  const input = {
    left: false,
    right: false,
    thrust: false,
    brake: false,
    scan: false,
    nav: null, // a world point the ship steers toward, set by clicking
    mouse: { x: 0, y: 0, clicked: false },
  };
  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'thrust', KeyW: 'thrust',
    ArrowDown: 'brake', KeyS: 'brake',
    KeyE: 'scan', Space: 'brake',
  };
  function sync() {
    input.left = keys.has('left');
    input.right = keys.has('right');
    input.thrust = keys.has('thrust');
    input.brake = keys.has('brake');
    input.scan = keys.has('scan');
  }
  return {
    input,
    keydown(code) {
      const name = KEYMAP[code];
      if (name) {
        keys.add(name);
        sync();
        return true; // handled: a game key, not the page's
      }
      return false;
    },
    keyup(code) {
      const name = KEYMAP[code];
      if (name) {
        keys.delete(name);
        sync();
      }
    },
    // A click on the star map sets a nav target; a second click clears it.
    click(x, y) {
      input.mouse.x = x;
      input.mouse.y = y;
      input.mouse.clicked = true;
    },
    clearNav() {
      input.nav = null;
    },
    reset() {
      keys.clear();
      sync();
      input.nav = null;
    },
  };
}
