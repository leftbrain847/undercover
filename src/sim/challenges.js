// The challenges on the end report: what each asks, and which a finished run met. Pure. Finished ones open other ways in
// (data/day.json starts: need = how many).
export const CHALLENGES = [
  { id: 'silent', label: 'Silent Assassin: nobody saw, nobody found, nobody hurt who was not a target', met: (r) => r.over.score.clean },
  { id: 'accident', label: 'The general has a terrible accident', met: (r) => r.people.some((p) => p.id === 'general' && !p.alive && p.accident) },
  { id: 'comrade', label: 'Free your comrade and get him over the wall', met: (r) => r.people.some((p) => p.id === 'prisoner' && p.escaped) },
  { id: 'all_three', label: 'All three targets in one run', met: (r) => r.people.filter((p) => p.role === 'target').every((p) => !p.alive || !p.conscious) },
  { id: 'wardrobe', label: 'Wear three uniforms', met: (r) => r.worn.size >= 4 }, // your own clothes count as one
  { id: 'cover_noise', label: 'Fire a shot that nobody hears', met: (r) => r.coveredShots > 0 && r.stats.alarms === 0 },
  { id: 'balcony', label: 'Shoot the general off his balcony', met: (r) => r.balconyShot },
  { id: 'early', label: 'Out over the wall before minute 10 with the general down', met: (r) => r.over.reason === 'exfil' && r.over.minute < 10 && r.over.result === 'complete' },
];
export function challengesDone(run) { return CHALLENGES.map((c) => ({ id: c.id, label: c.label, done: run.over.reason !== 'player_killed' && !!c.met(run) })); }
