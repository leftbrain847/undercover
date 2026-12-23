// What people do with their hands while they are somewhere (3D_engine acts.js): the cook stirs and tastes, guests eat and drink, the major tries the soup, the general lights
// a cigar on the balcony, the telegraphist keys, the card players play, guards salute the general. Drawing only: the sim says who is where and nothing here changes it.
import { KITCHEN_ACTS } from '../../vendor/3d_engine/acts_kitchen.js';
import { TABLE_ACTS } from '../../vendor/3d_engine/acts_table.js';
import { DUTY_ACTS } from '../../vendor/3d_engine/acts_duty.js';
import { tool } from '../../vendor/3d_engine/acts.js';
import { EVERYDAY_ACTS } from '../../vendor/3d_engine/acts_everyday.js';
import { RIDE_ACTS } from '../../vendor/3d_engine/acts_ride.js';
import { OUTDOOR } from '../town/outdoor.js';

const EAT = [['eat_spoon', 9], ['drink', 5], ['cut_food', 10], ['seated', 5], ['toast', 5]], COOK = [['stir', 14], ['season', 6], ['taste', 5], ['lift_lid', 5]], BAR = [['pour_wine', 6], ['talk_easy', 7], ['listen', 6]];
export const ACTING = {
  // room -> who (first that fits: ids, roles, outfits; sit: only when he is on a chair, or only when he is not) -> what he goes through, [act, seconds] round and round
  rooms: {
    kitchen: [{ roles: ['target'], sit: false, acts: [['taste', 5], ['listen', 6], ['taste', 5], ['talk_order', 6]] }, { outfits: ['chef'], acts: COOK }, { outfits: ['line_cook'], acts: [['chop', 13], ['knead', 11], ['plate_food', 8]] }, { outfits: ['bus_boy'], acts: [['wash_dishes', 16], ['wipe_brow', 4]] }],
    dining_room: [{ sit: true, roles: ['target'], acts: EAT }, { outfits: ['server'], acts: [['hold_tray_up', 12], ['pour_wine', 6]] }, { outfits: ['bus_boy'], acts: [['hold_tray_up', 14]] }],
    tribunal_room: [{ ids: ['general'], sit: true, acts: [['seated', 9], ['bang_gavel', 4], ['seated', 7], ['write', 9]] }, { roles: ['target'], sit: true, acts: [['seated', 9], ['write', 10]] }, { roles: ['clerk'], sit: true, acts: [['write', 14], ['stamp_papers', 8]] }],
    telegraph_office: [{ roles: ['telegraphist'], sit: true, acts: [['telegraph_key', 15], ['write', 9]] }],
    barracks: [{ sit: true, acts: [['eat_spoon', 10], ['drink', 5], ['seated', 5]] }], card_room: [{ sit: true, acts: [['hold_cards', 11], ['play_card', 4], ['hold_cards', 8], ['drink', 5]] }, { roles: ['barman'], acts: BAR }],
    general_quarters: [{ sit: true, acts: [['write', 13], ['read_paper', 12]] }], balcony: [{ ids: ['general'], acts: [['light_cigar', 6], ['smoke_cigar', 16], ['lean_rail', 9]] }, { outfits: ['server'], acts: [['hold_tray_up', 20]] }], jail_office: [{ roles: ['jailer'], sit: false, acts: [['check_watch', 5], ['at_ease', 14]] }],
    // the town's other buildings, by what each person is there (town/town_rooms.js)
    '*': [{ roles: ['teller'], acts: [['listen', 8], ['talk_easy', 7]] }, { roles: ['clerk'], sit: true, acts: [['write', 14], ['stamp_papers', 7]] }, { roles: ['waiter'], acts: [['hold_tray_up', 12], ['listen', 6]] }, { roles: ['cook'], acts: COOK }, { roles: ['bartender'], acts: BAR }, { roles: ['singer'], acts: [['talk_easy', 9], ['laugh', 4], ['talk_order', 6]] }, { roles: ['guest', 'host', 'drinker'], sit: true, acts: EAT.slice(0, 4) }, { roles: ['faithful'], sit: true, acts: [['seated', 30]] }, { roles: ['customer'], acts: [['talk_easy', 8], ['listen', 9]] }],
  },
  salute: { act: 'salute_hold', to: 'general', within: 5.5, roles: ['guard', 'escort', 'executioner', 'jailer'] },
  still: new Set(['idle', 'sit', 'work', 'serve', 'smoke']), calm: 0.12, // the drawn states an act may take the place of; more suspicious than this and he stops to look
  seat: 0.08, stool: new Set(['drinker']), // an act's chair stands this far behind him; on a high stool the engine's own sit is right
};
// the general after the chandelier (falls.js): face down over the table, arms flat out. The engine's seated act, bent over
const SEATED = TABLE_ACTS.find((a) => a.name === 'seated');
const HIGH = tool('right', 'glass', { at: [-0.25, 1.52, 0.36], along: [0.05, 1, 0.05], palm: [0.95, 0, -0.3] });
export const ACCIDENT_ACTS = [{ ...SEATED, name: 'toast_high', seconds: 1, in: 0.3, loop: [[0, {}]], grips: { left: 'relaxed', right: 'glass' }, pose: { ...SEATED.pose, ...HIGH, back: [2, 0, 0], neck: [-4, -6, 0], head: [-8, -8, 0] } },
  { ...SEATED, name: 'slump', loop: [[0, {}]], seconds: 1, in: 0.3, pose: { ...SEATED.pose, back: [34, 0, 6], spine: [16, 0, 0], chest: [14, 0, 4], neck: [14, 18, 0], head: [20, 24, 8], handL: [0.36, 0.8, 0.46], handR: [-0.38, 0.8, 0.42], palmL: [0, 0, 1, 0, -1, 0, 1], palmR: [0, 0, 1, 0, -1, 0, 1] } }];
const used = new Set(['slump', 'toast_high', 'seated', ...OUTDOOR.riders.map((r) => r.act), ACTING.salute.act, ...Object.values(ACTING.rooms).flat().flatMap((r) => r.acts.map((a) => a[0]))]);
/** The acts the game uses, for the loader. */
export const GAME_ACTS = [...KITCHEN_ACTS, ...TABLE_ACTS, ...DUTY_ACTS, ...EVERYDAY_ACTS, ...RIDE_ACTS, ...ACCIDENT_ACTS].filter((a) => used.has(a.name)).sort((a, b) => (b.name === 'seated') - (a.name === 'seated')); // sitting first: every act at a table comes back to it
const BY_NAME = new Map(GAME_ACTS.map((a) => [a.name, a]));
export const actOf = (name) => BY_NAME.get(name) ?? null;

/** What someone does now, or null for how he always stood: p: a drawn person (with room, role, outfit, anim), n: a number from his id, t: seconds, boss: the drawn general or null. Pure. */
export function actFor(p, n, t, boss = null, C = ACTING) {
  if (!p.alive || !p.conscious || p.id === 'player' || p.seized || p.climb || p.speed || (p.suspicion ?? 0) > C.calm || !C.still.has(p.anim ?? 'idle') || (p.gun && p.gun.state !== 'stow')) return null;
  const sit = p.anim === 'sit', S = C.salute; if (p.talking) return sit ? 'seated' : null; if (!sit && boss && boss.id !== p.id && S.roles.includes(p.role) && Math.hypot(boss.x - p.x, boss.z - p.z) < S.within && Math.abs((boss.y ?? 0) - (p.y ?? 0)) < 2) return S.act;
  if (!p.room || C.stool.has(p.role)) return null; const row = (C.rooms[p.room] ?? C.rooms['*']).find((r) => (r.ids?.includes(p.id) ?? true) && (r.roles?.includes(p.role) ?? true) && (r.outfits?.includes(p.outfit) ?? true) && (r.sit == null || r.sit === sit)); if (!row) return null;
  const round = row.acts.reduce((s, a) => s + a[1], 0); let u = (t + (n % 97) * 0.61) % round; for (const [name, s] of row.acts) { if (u < s) return name; u -= s; } return row.acts[0][0];
}
