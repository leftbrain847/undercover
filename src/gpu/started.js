// The renderer that is running, handed over between the page's start (boot.js) and the game. On its own so that `three` (three.js here) imports nothing of the
// game's materials, which import `three`.
let started = null;
export const setStarted = (r) => { started = r; };
/** `new THREE.WebGLRenderer()` in the game: the one that is running. */
export function GameRenderer() { if (!started) throw new Error('the WebGPU renderer is not started'); return started; }
