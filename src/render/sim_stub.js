// Stand-in for src/sim/index.js until the sim lands: same interface, no game rules. People stand at fixed spots and
// shuffle; the player moves where the stick says. The renderer switches to the real sim by changing one import.
export const STUB = {
  speed: 3.2, // m/s
  start: { x: 41, z: 76 },
  people: [
    { id: 'general', role: 'general', rank: 'general', outfit: 'general', x: 74, z: 118, anim: 'idle' },
    { id: 'officer1', role: 'officer', rank: 'colonel', outfit: 'officer', x: 44, z: 20, anim: 'smoke' },
    { id: 'officer2', role: 'officer', rank: 'major', outfit: 'officer', x: 47, z: 20, anim: 'idle' },
    { id: 'prisoner', role: 'prisoner', rank: '', outfit: 'prisoner', x: 41, z: 82, anim: 'idle' },
    { id: 'exec', role: 'executioner', rank: '', outfit: 'executioner', x: 41, z: 78, anim: 'aim' },
    { id: 'guard1', role: 'bodyguard', rank: '', outfit: 'bodyguard', x: 72, z: 118, anim: 'idle' },
    { id: 'pvt1', role: 'private', rank: 'private', outfit: 'private', x: 30, z: -2, anim: 'march' },
    { id: 'cook', role: 'cook', rank: '', outfit: 'cook', x: 76, z: 112, anim: 'idle' },
    { id: 'waiter', role: 'waiter', rank: '', outfit: 'waiter', x: 78, z: 116, anim: 'walk' },
  ],
};

export function createSim({ seed = 1, config = STUB } = {}) {
  let t = 0, mv = { dx: 0, dz: 0 };
  const player = { x: config.start.x, z: config.start.z, heading: 0, outfit: 'suit', hp: 100, item: null, carrying: null };
  const people = config.people.map((p) => ({ heading: 0, alive: true, conscious: true, hidden: false, suspicion: 0, ...p, x0: p.x, z0: p.z }));
  const state = { clockMin: 0, alert: 'calm', people, player, objectives: [
    { id: 'general', label: 'Eliminate General Bombasto', status: 'open' },
    { id: 'prisoner', label: 'Free the prisoner', status: 'open' },
    { id: 'officers', label: 'Eliminate the officers', status: 'open' },
  ], log: [] };
  return {
    seed,
    tick(dt) {
      t += dt; state.clockMin = Math.min(20, t / 60); state.log = [];
      const m = Math.hypot(mv.dx, mv.dz);
      if (m > 0.01) {
        const s = Math.min(1, m) * config.speed * dt;
        player.x += (mv.dx / m) * s; player.z += (mv.dz / m) * s; player.heading = Math.atan2(mv.dx, mv.dz);
      }
      for (const p of people) if (p.anim === 'walk' || p.anim === 'march') {
        p.x = p.x0 + Math.sin(t * 0.3) * 6; p.heading = Math.cos(t * 0.3) > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      return state;
    },
    act(a) { if (a.type === 'move') mv = { dx: a.dx, dz: a.dz }; else state.log = [`(stub) ${a.type}`]; },
    nearby() { return []; },
    get state() { return state; },
  };
}
