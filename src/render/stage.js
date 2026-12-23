// Everything 0.0.07 draws round the action, on 3D_engine pieces: the light of the day going (day_light.js), one fixed pool of
// lamp light (light_pool.js), sun shadows, the roof coming off the building you walk into (roof_lift.js), what guards see
// (sight.js), noise rings (noise.js), marks and talk over heads (overhead.js), shots (shot_fx.js) and the fireworks.
// It reads the sim's state and never decides a rule. main.js calls frame() once a frame, after the people are drawn.
import { TOWN_ROOMS } from '../town/town_rooms.js';
import * as THREE from 'three';
import { createDaySky, DAY_LIGHT } from '../../vendor/3d_engine/day_light.js';
import { createLightPool } from '../../vendor/3d_engine/light_pool.js';
import { roomToWorld } from '../../vendor/3d_engine/roof_lift.js';
import { createRoofLift } from '../../vendor/3d_engine/roof_lift.js';
import { createSightCones, SIGHT } from '../../vendor/3d_engine/sight.js';
import { createNoiseRings } from '../../vendor/3d_engine/noise.js';
import { createOverheadMarks, createSpeechBubbles } from '../../vendor/3d_engine/overhead.js';
import { createShotFx } from '../../vendor/3d_engine/shot_fx.js';
import { lanternSpots } from './town_fx.js';
import { leafMaterial, leafyCrown, plantBushes } from '../../vendor/3d_engine/foliage.js';
import { latheStandIn, createFarSwap } from '../../vendor/3d_engine/lathe_lod.js';
import { createHorizon } from '../../vendor/3d_engine/horizon.js';
import { createBang, BANGS } from '../../vendor/3d_engine/bang.js';
import { createFireworks } from './fireworks.js';
import { makeLooks } from './title.js';
import { placeHouse } from './house_view.js';
import { HOUSE } from '../town/house.js';
import { buildCourtyard } from './courtyard.js';

export const STAGE = {
  lights: { count: 4, lantern: { color: '#ffb45e', intensity: 16, distance: 11 }, lamp: { color: '#ffd08a', intensity: 26, distance: 15, y: 3.6 }, room: { color: '#ffdcae', intensity: 3.6, distance: 9, y: 2.7 } },
  shadows: { on: true, everyFrames: 2, skip: /trash|crate|barrel|handle|latch|lid|bench|sash/, // the map is redrawn every other frame; small things by the walls cast none
     map: 1024, span: 26, near: 1, far: 190, bias: -0.0006, normalBias: 0.05 }, // span: m either side of the hero
  windows: { color: '#ffc36e', strength: 0.85, from: 0.3 }, // building windows glow once the lamps are this lit
  sight: { ...SIGHT, opacity: 0.2 },
  marks: { alarmed: 0.98, wary: 0.12, firstFrom: 4 },
  roofKeys: { tribunal: 'cityhall', jail: 'precinct', kitchen: 'hill', dining: 'hill', telegraph: 'clarion', barracks: 'warehouse', cards: 'backroom', quarters: 'hill', hall: 'hill', ...Object.fromEntries(Object.entries(TOWN_ROOMS).map(([k, r]) => [k, r.place])) }, // drawn room -> the building it stands in
  horizon: { rings: [{ r: 150, h: 12, foot: '#6b5338', top: '#5f5236', haze: 0.22 }, { r: 240, h: 34, foot: '#5e4d44', top: '#514a48', haze: 0.45 }, { r: 360, h: 74, foot: '#5a5058', top: '#565461', haze: 0.64 }] }, // the hills past the wall
  fall: { g: 9.8, room: 'dining', onto: 0.95 }, // the chandelier: how it comes down, m over the floor where the table stops it
  street: { near: 15, gone: 75, lamp: '#26282a', other: '#7a5a3a', everyFrames: 12 }, // scanned street props: real this near (m), a plain stand-in to `gone`
  nightFill: 1.9, // how much more sky light than the engine's dusk by nightfall: you still have to see where you are walking
  halo: { y: 3.35, size: 2.3, color: '#ffcf86', opacity: 0.85 }, // the glow round a street lamp's head once it is lit
  leaves: { tint: '#ffffff', cards: 190, size: 0.85, grow: 1.05, bush: 1.12 },
  hearHead: 14, // m: talk further than this shows no bubble
  tone: { on: true, outdoors: 1.4, night: 1.5, indoors: 0.92, ease: 2.5 }, // the picture's exposure: outside by day, by nightfall, in a room; it follows you in like an eye (per second)
  rooms: { lamps: ['#ffcf96', 3.0], day: 0.55, sky: ['#cfdcec', 2.7], dark: 0.05, cap: 0.5 }, // a room's own light (fine_rooms.js): the lamps' colour and strength, their share by day, the daylight at the windows and what is left of it at night; how far the lid that keeps the sun out reaches past the walls
  shake: { hurt: 0.05, own: 0.03, fade: 7 },
  sounds: { crack: { gain: 0.8, crack: 0.012, tail: 0.18, cut: 9000, low: 430, thump: 0.05, sweep: 140 } }, // added to the engine's: wood giving way
};

export function createStage({ scene, camera, renderer, sun, hemi, town, town3d, interiors, sim }, C = STAGE) {
  const day = createDaySky(DAY_LIGHT.dusk.map((k) => ({ ...k, fill: [k.fill[0], k.fill[1], k.fill[2] * (1 + (C.nightFill - 1) * k.night)] })), { sun, hemi, scene }); scene.add(day.dome); scene.background = null;
  const pool = createLightPool({ count: C.lights.count }); scene.add(pool.group);
  const roof = createRoofLift(), cones = createSightCones(C.sight), rings = createNoiseRings(), marks = createOverheadMarks(), talk = createSpeechBubbles(), shots = createShotFx(), works = createFireworks();
  const bang = createBang({ ...BANGS, ...C.sounds }), yard = buildCourtyard(town3d.info.doors, town.objects.map((o) => ({ ...o, y: town.surfaceY(o.x, o.z) })), town.surfaceY), P0 = town.perimeter; let fell = 0;
  const hills = createHorizon({ ...C.horizon, center: { x: (P0.x0 + P0.x1) / 2, z: (P0.z0 + P0.z1) / 2 } });
  scene.add(yard.group, hills.mesh);
  for (const k of ['pointerdown', 'pointerup', 'touchend']) globalThis.addEventListener?.(k, () => bang.resume(), { passive: true }); // Safari only counts some of these as a touch that may start sound
  scene.add(cones.mesh, rings.group, marks.group, talk.group, shots.group, works.group);

  // lamps: the wall lanterns by the street doors and the street lamps; a room's bulbs give up their own lights to the pool
  const L = C.lights; pool.set('street', [...lanternSpots(town3d.info.doors).map((q) => ({ x: q.x, y: q.y + 0.2, z: q.z, ...L.lantern })), ...town.objects.filter((o) => o.kind === 'st_lamp').map((o) => ({ x: o.x, z: o.z, ...L.lamp }))]);
  const doorOf = (k) => town3d.info.doors.find((d) => d.key === C.roofKeys[k]);
  interiors.each((key, g) => { const own = []; g.traverse((o) => { if (o.isLight) own.push(o); }); for (const o of own) o.removeFromParent(); });
  for (const key of interiors.keys) {
    const d = doorOf(key); if (d) interiors.placeAt(key, d, town.surfaceY(d.x - Math.sin(d.heading) * 2, d.z - Math.cos(d.heading) * 2) + 0.02); // the room stands in its building
  }
  const hill = doorOf('hall'), house = interiors.keys.includes('hall') && hill ? placeHouse(interiors, hill, town.surfaceY(hill.x - Math.sin(hill.heading) * 2, hill.z - Math.cos(hill.heading) * 2) + 0.02) : null; // the general's house stands as one place
  const roomLights = (key, high) => { const f = interiors.frame(key), M = interiors.toRoom(key, interiors.middle(key)), [w, dd] = interiors.size(key), up = key === 'hall' && high ? HOUSE.upper : 0; return [[-w / 4, -dd / 4], [w / 4, -dd / 4], [-w / 4, dd / 4], [w / 4, dd / 4]].map(([x, z]) => ({ ...interiors.toWorld(key, { x: M.x + x, z: M.z + z }), y: (f.y ?? 0) + up + L.room.y, ...L.room })); };

  // leaves on the trees and bushes (foliage.js) in place of the plain crowns
  { const leaf = leafMaterial({ tint: C.leaves.tint }), F = C.leaves; town3d.group.traverse((o) => { if (o.name !== 'town_crown') return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; o.geometry = leafyCrown({ rx: (b.max.x - b.min.x) / 2 * F.grow, rz: (b.max.z - b.min.z) / 2 * F.grow, ry: (b.max.y - b.min.y) / 2, y: (b.max.y + b.min.y) / 2, cards: F.cards, size: F.size }); o.material = leaf; if (o.instanceColor) { o.instanceColor.array.fill(1); o.instanceColor.needsUpdate = true; } o.castShadow = true; });
    const bushes = plantBushes(town.objects.filter((o) => o.kind === 'bushes').map((o) => ({ ...o, y: town.surfaceY(o.x, o.z), w: o.w * F.bush, h: o.h * F.bush, d: o.d * F.bush })), leafMaterial({ tint: C.leaves.tint, flowers: true })); bushes.castShadow = true; scene.add(bushes); }

  if (C.shadows.on) {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; const S = C.shadows, c = sun.shadow.camera;
    sun.castShadow = true; sun.shadow.mapSize.set(S.map, S.map); c.left = c.bottom = -S.span; c.right = c.top = S.span; c.near = S.near; c.far = S.far; sun.shadow.bias = S.bias; sun.shadow.normalBias = S.normalBias; scene.add(sun.target);
    town3d.group.traverse((o) => { if (o.isMesh && !o.material?.transparent) o.receiveShadow = true; });
    for (const b of town3d.info.buildings) b.group.traverse((o) => { if (o.isMesh && !o.material?.transparent && o.geometry.type !== 'PlaneGeometry') o.castShadow = true; });
  }
  if (C.tone.on) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = C.tone.outdoors; }
  // the sun does not come through a ceiling: the building is lifted away while you are in it, so an unseen lid shades the people in the room
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); lid.castShadow = true; lid.visible = false; lid.name = 'room_lid'; scene.add(lid);
  const lampC = new THREE.Color(C.rooms.lamps[0]), skyC = new THREE.Color(C.rooms.sky[0]);
  const lightRooms = (interior, night, seen) => {
    lid.visible = !!interior; if (interior) { const F = interiors.frame(interior), m = interiors.middle(interior), k = C.rooms.cap, at = seen && house ? roomToWorld(house, { x: -4, z: -7 }) : m, [w, d] = seen ? [17, 15] : interiors.size(interior); lid.position.set(at.x, seen ? house.y + HOUSE.upper + 3.55 : m.y + 3.55, at.z); lid.rotation.y = seen ? house.turn : F.turn; lid.scale.set(w + k, 1, d + k); }
    for (const key of seen ?? [interior]) for (const light of interiors.fine.get(key)?.lights ?? []) { const f = { light }; f.light.lamps.value.copy(lampC).multiplyScalar(C.rooms.lamps[1] * (C.rooms.day + (1 - C.rooms.day) * night)); f.light.sky.value.copy(skyC).multiplyScalar(C.rooms.sky[1] * Math.max(C.rooms.dark, 1 - night)); }
  };
  const glass = []; for (const b of town3d.info.buildings) b.group.traverse((o) => { const m = o.material; if (m && m.transparent && m.emissive && !glass.includes(m)) { m.emissive.set(C.windows.color); m.emissiveIntensity = 0; glass.push(m); } });

  // the street kit's props are heavy (a lamp post is 30,000 triangles): far ones are swapped for a lathe of their outline
  const swap = createFarSwap(C.street), geoOf = new Map(), plain = new Map(); let swapped = false;
  const swapStreet = () => { const kit = town3d.group.getObjectByName('street_kit'); if (!kit || swapped) return; swapped = true;
    for (const o of [...kit.children]) { const kind = o.name.match(/^street_(lamp|trash|crate|drum|stove|bench)_/)?.[1]; if (!kind) continue; if (kind === 'bench' || kind === 'crate') { swap.add(o); continue; } if (!geoOf.has(kind)) { geoOf.set(kind, latheStandIn(o)); plain.set(kind, new THREE.MeshStandardMaterial({ color: kind === 'lamp' ? C.street.lamp : C.street.other, roughness: 0.8 })); } swap.add(o, geoOf.get(kind), plain.get(kind)); } };
  const haloMat = (() => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.16, 'rgba(255,240,205,.75)'); g.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: C.halo.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); })();
  const halos = new THREE.Group(); if (haloMat) for (const o of town.objects) if (o.kind === 'st_lamp') { const q = new THREE.Sprite(haloMat); q.position.set(o.x, town.surfaceY(o.x, o.z) + C.halo.y, o.z); q.scale.setScalar(C.halo.size); halos.add(q); } scene.add(halos);
  const wallOf = new Map(town3d.info.buildings.map((b) => { let m = null; b.group.traverse((o) => { if (o.name === 'walls') m ??= Array.isArray(o.material) ? o.material[0] : o.material; }); return [b.key, m]; })); // a building's wall material: how solid it is drawn
  let frames = 0, sweep = 0; const thin = () => { if (sweep >= 6) return; sweep++; town3d.group.traverse((o) => { if (o.isMesh && o.castShadow && C.shadows.skip.test(o.name)) o.castShadow = false; }); }; // props arrive after the first frames, so look a few times
  let open = null, shake = 0, night = 0; const v = new THREE.Vector3(), a = new THREE.Vector3();
  const watching = (p) => p.alive && p.conscious && !p.boarded && !p.escaped && !p.hidden && p.role !== 'prisoner';
  return {
    doorOf, house, day, pool, roof, bang, yard, cones, rings, marks, talk, shots, works, get night() { return night; }, get shake() { return shake; },
    /** Behind the loading screen: build the shaders the view, shots and rings need, so firing never stalls. */
    warm(on) { return makeLooks({ renderer, scene, camera, on, show: [shots.group, rings.group, works.group, cones.mesh, marks.group] }); }, // a few at a time (title.js); the rooms' are streamed (streaming.js)
    /**
     * s: the sim's state; f: { dt, now, interior, people (as drawn: x, z, y, id), me, camera, crowd (the real bodies: head, muzzle), first }.
     */
    frame(s, f) {
      if (C.shadows.on) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = frames++ % C.shadows.everyFrames === 0; if (frames % 60 === 1) thin(); }
      if (f.streetReady) swapStreet(); if (frames % C.street.everyFrames === 0) swap.update(f.me);
      const { interior, me, camera, crowd } = f, dt = f.cut ? 10 : f.dt, // cut: the camera has jumped (payoff.js): roof, lights and exposure are there at once
         drawn = new Map(f.people.map((p) => [p.id, p]));
      // the day going, and the lamps coming on
      const now = day.update(Math.min(1, s.clockMin / s.timeline.length), camera.position, me); night = now.night; hills.update(now.low, 0.95 - night * 0.7); pool.level('street', interior ? night * 0.6 : night);
      if (haloMat) { haloMat.opacity = night * C.halo.opacity; halos.visible = night > 0.05; }
      for (const m of glass) m.emissiveIntensity = Math.max(0, night - C.windows.from) * C.windows.strength;
      const at = interior && `${interior}|${f.high ? 1 : 0}`; if (at !== open) { open = at; pool.set('room', interior ? roomLights(interior, f.high) : null); }
      const key = interior ? C.roofKeys[interior] : f.within ?? null; if (key) { const b = town3d.info.buildings.find((q) => q.key === key); if (b) roof.open(key, b.group); } else roof.close(); roof.update(dt);
      pool.update(me, dt); lightRooms(interior, night, f.seen); if (f.through) lightRooms(null, night, [f.through]);
      if (C.tone.on) { const T = C.tone, want = interior ? T.indoors : T.outdoors + (T.night - T.outdoors) * night; renderer.toneMappingExposure += (want - renderer.toneMappingExposure) * Math.min(1, dt * T.ease); }
      // what they see: outdoors on the ground, stopped by walls; inside, everyone sees the room, so no fans
      const lvl = (p) => (p.alarmed ? 1 : p.suspicion), V = sim.config.vision, calm = !!f.shot; // no cones or marks in a close-up
      cones.update(interior || calm ? [] : f.people.filter((p) => watching(p) && p.role && !p.y && !p.room).map((p) => ({ id: p.id, x: p.x, z: p.z, heading: p.heading, range: V.range * 0.62, fovDeg: V.fovDeg * 0.62, level: lvl(p) })), { eye: me, dt, blocked: (x, z) => !town.seesThrough(x, z), groundY: town.surfaceY });
      const headOf = (id) => { const p = drawn.get(id); if (!p) return null; const h = crowd?.head(id, v); return h ? { x: h.x, y: h.y + 0.12, z: h.z } : { x: p.x, y: (p.y ?? 0) + (p.anim === 'sit' ? 1.35 : 1.8), z: p.z }; };
      const list = []; for (const p of f.people) {
        if (!p.role || p.boarded || p.escaped || p.hidden) continue; const h = headOf(p.id); if (!h) continue;
        if (p.alive && !p.conscious) { if (Math.hypot(p.x - me.x, p.z - me.z) < 12) list.push({ id: p.id, ...h, fill: 1, state: 'sleep' }); continue; }
        if (!watching(p)) continue;
        const state = p.challenge ? 'challenge' : p.alarmed ? 'alarm' : p.override === 'search' || p.override === 'investigate' ? 'search' : p.suspicion > C.marks.wary ? 'wary' : null; if (state) list.push({ id: p.id, ...h, fill: p.challenge ? p.challenge.progress : p.alarmed ? 1 : state === 'search' ? 1 : p.suspicion, state });
      }
      marks.update(calm ? [] : f.first ? list.filter((m) => m.state !== 'sleep' && Math.hypot(m.x - me.x, m.z - me.z) > C.marks.firstFrom) : list, camera, dt);
      for (const n of s.noises ?? []) rings.emit({ x: n.x, z: n.z, y: town.surfaceY(n.x, n.z), radius: n.radius, kind: n.kind }); rings.update(dt);
      for (const t of s.talks ?? []) talk.say(t.id, t.text, { seconds: t.seconds }); talk.update(dt, (id) => { const h = headOf(id); return h && Math.hypot(h.x - me.x, h.z - me.z) < C.hearHead ? h : null; }, camera);
      for (const q of s.shots ?? []) {
        const from = crowd?.muzzle(q.by, a) ?? (q.by === 'player' ? a.set(me.x, (me.y ?? 0) + 1.4, me.z) : drawn.get(q.by) ? a.set(drawn.get(q.by).x, 1.4, drawn.get(q.by).z) : null); if (!from) continue;
        let to = q.end ? (interior ? { ...interiors.toWorld(interior, q.end), y: q.end.y + (interiors.frame(interior).y ?? 0) } : q.end) : null;
        if (!to) { const miss = q.hit ? 0 : 0.9; to = { x: me.x + (Math.random() - 0.5) * miss * 2, y: (me.y ?? 0) + 1.2 + (Math.random() - 0.3) * miss, z: me.z + (Math.random() - 0.5) * miss * 2 }; }
        shots.fire(from, to, { hit: q.by === 'player' ? q.hit : q.hit ? 'person' : null }); pool.flash({ x: from.x, y: from.y, z: from.z, intensity: 30, seconds: 0.07 });
        bang.play(q.gun === 'pistol' ? 'pistol' : 'rifle', { distance: q.by === 'player' ? 0 : Math.hypot(from.x - me.x, from.z - me.z) });
        shake = Math.max(shake, q.by === 'player' ? C.shake.own : q.hit ? C.shake.hurt : 0);
      }
      yard.onWalls((k) => { const m = wallOf.get(k); return !m || !m.transparent || m.opacity > 0.55; });
      yard.group.visible = !interior; // indoors the camera can stand out past the front wall, among the posters
      yard.update(dt, night, s, (m, burst) => { // the salute, or the accident
        pool.flash({ x: m.x, y: m.y, z: m.z, intensity: burst ? 90 : 55, seconds: 0.18 }); shots.fire(m, { x: m.x + (m.x - yard.cannon.group.position.x) * 5, y: m.y + 0.4, z: m.z + (m.z - yard.cannon.group.position.z) * 5 }, { hit: 'wall' }); const d = Math.hypot(m.x - me.x, m.z - me.z); bang.play('cannon', { distance: d * 0.5 }); shake = Math.max(shake, d < 25 ? 0.09 : 0.03);
      });
      { const g = interiors.groups[C.fall.room], hung = g?.children.filter((o) => o.name.startsWith('dressing_ceiling')) ?? []; // the chandelier, once it has been loosened and the toast is made
        if (hung.length && (s.sprung ?? []).includes('chandelier')) { const most = 3.4 - 0.75 - C.fall.onto; if (!fell) bang.play('crash', { distance: interior === C.fall.room ? 0 : 30 }); fell = Math.min(1, fell + dt * 1.6); const y = Math.min(most, 0.5 * C.fall.g * (fell / 1.6) ** 2 * 2); for (const o of hung) { o.position.y = -y; o.rotation.z = y >= most ? 0.03 : 0; } } else fell = 0; }
      shots.update(dt); shake *= Math.exp(-C.shake.fade * dt);
      works.update(dt, { on: s.loud && s.timeline.events.find((e) => e.id === 'fireworks')?.at <= s.clockMin && !s.over, around: me, pool });
      return now;
    },
  };
}
