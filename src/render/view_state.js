// What the renderer draws from a sim state: pure, so it is tested in node.

/** Who is drawn: people in the player's room (or outdoors when the player is), not those gone through the gate. */
export function visiblePeople(s) {
  return s.people.filter((p) => !p.boarded && !p.escaped && (p.room ?? null) === (s.player.room ?? null)).map((p) => (p.id === s.player.carrying ? { ...p, x: s.player.x - Math.sin(s.player.heading) * 0.9, z: s.player.z - Math.cos(s.player.heading) * 0.9, heading: s.player.heading } : p));
}
