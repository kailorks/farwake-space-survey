// Keyboard and mouse: WASD or arrows fly, Space or right-click scans, E surveys, M opens the chart, wheel zooms.

export function makeInput(canvas) {
  const input = { keys: new Set(), pressed: new Set(), mouse: { x: 0, y: 0, down: false, clicked: false, right: false }, wheel: 0 };
  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * canvas.width, y: ((e.clientY - rect.top) / rect.height) * canvas.height };
  };
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (!input.keys.has(e.code)) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => Object.assign(input.mouse, toCanvas(e)));
  canvas.addEventListener('mousedown', (e) => {
    Object.assign(input.mouse, toCanvas(e));
    if (e.button === 2) input.mouse.right = true;
    else { input.mouse.down = true; input.mouse.clicked = true; }
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 2) input.mouse.right = false; else input.mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); input.wheel += Math.sign(e.deltaY); }, { passive: false });
  return input;
}

export function held(input, ...codes) {
  return codes.some((c) => input.keys.has(c));
}

export function tapped(input, ...codes) {
  return codes.some((c) => input.pressed.has(c));
}

/** Call once per frame after the game has read this frame's taps and clicks. */
export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
  input.wheel = 0;
}
