// Undercover: the page. Sets up three.js, runs the sim each frame and draws it: the town, the cast, the player and
// the controls. Game rules live in the sim; this file only reads its state and sends it the player's actions.
import * as THREE from 'three';
import { RENDER } from './config.js';
import { createSim } from '../sim/index.js';
import { gameConfig } from '../sim/config.js';
import { createStage } from './stage.js';
import { tapRay, restRecoil, kickRecoil, stepRecoil } from '../../vendor/3d_engine/shooter.js';
import { toNdc } from '../../vendor/3d_engine/pick.js';
import { createReport, startChoice } from './report.js';
import { makeTown } from '../town/world.js';
import { openTown, residents, TOWN_ROOMS } from '../town/town_rooms.js';
import TOWN_DATA from '../../data/town.json' with { type: 'json' };
import CLOTHES from '../../data/outfits.json' with { type: 'json' };
import { buildTown3D, TOWN3D } from './town3d.js';
import { createTownsfolk } from './townsfolk.js';
import { createSpacing, createSlide } from './personal_space.js';
import { createSurfaces, STREETS } from './surfaces.js';
import { createContacts } from './contact.js';
import { SURFACE_BYTES } from './surface_bytes.js';
import { createCrowd, PEOPLE, makePerson, pose, OUTFITS, hashId } from './people3d.js';
import { loadFigures, createRealCrowd, FIG3D, LATER_HAIR, sewnJobs, sewnNearJobs } from './figures3d.js';
import { bindControls, cameraFor, padVisible, CONTROLS } from './controls.js';
import { buildingWalls, fixedWalls, seeThroughStep, SEE_THROUGH } from './see_through.js';
import { introAt, introHeading, introYaw, introCamYaw, introFade, INTRO, clearTurn } from './intro.js';
import { sceneOf, openAt } from './view_state.js';
import { buildRooms, ROOMS } from './rooms.js';
import { roomGeometry } from '../town/room_walk.js';
import { buildHall, houseScene, inHouse, onBalcony, openInHouse } from './house_view.js';
import { houseFloors, HOUSE } from '../town/house.js';
import { BALCONY_DOOR, peopleThrough, throughDoor } from './balcony_door.js';
import { foldLooks, whiteByDefault } from '../../vendor/3d_engine/fold_looks.js';
import { createPacker } from '../../vendor/3d_engine/pack_textures.js';
import { PRIME } from '../../vendor/3d_engine/prime.js';
import { createAfar, hideFarFolk, farThings } from './afar.js';
import { createHorses, createOutdoor } from './outdoor.js';
import { HORSE_BYTES } from './horse_bytes.js';
import { RIDERS } from './people_bytes.js';
import { createTitle, nearReady, TITLE } from './title.js';
import { createFalls, poseFalls, poseReactions, FALLS } from './falls.js';
import { createFallsFx } from './falls_fx.js';
import { createPayoff, createPayoffSwitch, createPayoffScreen, shotAnchor, shotCamera, shotAge, bodyPoint, viewFrom, PAYOFF } from './payoff.js';
import { createKeeper, rememberPictures } from './pictures.js';
import { aheadOf, workerFile } from './assets.js';
import { PEOPLE_BYTES } from './people_bytes.js';
import { OUTDOOR, outdoorSets } from '../town/outdoor.js';
import { createStreaming, createShelf, pictureOf } from './streaming.js';
import { createBaked } from './baked.js';
import { BAKED_BYTES } from './baked_bytes.js';
import { bufferOf } from './assets.js';
import { clothTexture } from '../../vendor/3d_engine/cloth_weave.js';
import { createFurnisher } from './furnish.js';
import { ROOM_SURFACE_BYTES, ROOM_LIGHT_BYTES } from './room_bytes.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createHud } from './hud.js';
import { createPause, uatOn } from './pause.js';
import { createMinimap } from './minimap.js';
import { createExitMarker } from './exit_marker.js';
import { undercoverCams } from './cams.js';
import { viewAdjust, pickedView, overrideCamera, subjectProjectionShift, nextView, pickCustomView, pickStandardView, saveCustomView } from '../../vendor/3d_engine/camera_views.js';
import { injectCameraAdjustCss, loadCustomViews, saveCustomViews, mountCameraAdjust } from '../../vendor/3d_engine/camera_views_ui.js';
import { flowCount, flowWarmth, createFlowSound } from './flow.js';
import { roadAxes } from '../../vendor/3d_engine/auto_cam.js';
import { createGovernor } from './perf.js';
import { createSpeedLine } from './speed_line.js';
import { itemPickup, animatePickup, buildFx } from './props.js';
import { updateFlames } from '../../vendor/3d_engine/flame.js';
import { updateMotes } from '../../vendor/3d_engine/motes.js';
import { createGroundFollower } from './ground_y.js';
import { updateLiquids } from '../../vendor/3d_engine/liquid.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createStreetKit } from './street_kit.js';
import { STREET_BYTES } from './street_bytes.js';
import { buildChimneys, buildFountain, buildLanterns, buildLines, buildPath, jailDust, TOWN_FX } from './town_fx.js';

const FOLDED = /^room_plain/; // hand-written shaders that may share too
rememberPictures(); // before anything is decoded
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.debug.checkShaderErrors = new URLSearchParams(location.hash.slice(1)).has('uat'); // asking for each shader's log makes the page wait for it: only when testing
const packer = createPacker(renderer); PRIME.pack = packer.on && !new URLSearchParams(location.hash.slice(1)).has('unpacked') ? packer.pack : null; // pictures are kept in the phone's own format, a quarter of the memory (docs/decisions/phone_memory.md); #unpacked: to compare
const pictures = createKeeper({ packer: PRIME.pack ? packer : null, uploaded: (t) => { const q = renderer.properties.has(t) ? renderer.properties.get(t) : null; return !!q?.__webglTexture && q.__version === t.version; } }); // decoded pictures go once the GPU has them, and come back if it loses them
canvas.addEventListener('webglcontextlost', () => { console.warn('graphics lost'); pictures.onLost(); });
canvas.addEventListener('webglcontextrestored', () => { setTimeout(async () => { if (indoorEnv) { const old = indoorEnv; mirrorRoom(); scene.traverse((o) => { for (const m of [o.material].flat()) if (m?.envMap === old) m.envMap = indoorEnv; }); } const bad = await pictures.onRestored(); console.warn(`graphics back, ${bad} pictures missing`); }, 0); });
whiteByDefault(renderer); canvas.addEventListener('webglcontextrestored', () => whiteByDefault(renderer)); const fold = (o) => foldLooks(o, { also: (m) => FOLDED.test(m.name) }); PRIME.before = fold; // plain surfaces share a few shaders (docs/decisions/shaders.md)
const governor = createGovernor(Math.min(devicePixelRatio, RENDER.maxPixelRatio));
renderer.setPixelRatio(governor.ratio);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(RENDER.fog.color, RENDER.fog.near, RENDER.fog.far);
const camera = new THREE.PerspectiveCamera(RENDER.fov, 1, RENDER.near, RENDER.far);
const sun = new THREE.DirectionalLight(RENDER.sun.color, RENDER.sun.intensity);
sun.position.set(...RENDER.sun.pos);
const hemi = new THREE.HemisphereLight(RENDER.hemi.sky, RENDER.hemi.ground, RENDER.hemi.intensity);
scene.add(sun, hemi);

const town = makeTown(openTown(TOWN_DATA, CLOTHES)); // with the town's other buildings open (town/town_rooms.js)
const sim = createSim({ seed: RENDER.seed, town, config: gameConfig(), start: startChoice() }); // first: the town's climb spot is built where the sim puts the entry
const surfaces = createSurfaces(THREE, SURFACE_BYTES, undefined, undefined, STREETS); // the street kit's textures decode after the first frame and swap in (surfaces.js)
const town3d = buildTown3D(town, TOWN3D, { entry: sim.state.entry, surfaces });
scene.add(town3d.group);
const onGround = (list) => list.map((o) => ({ ...o, y: town.surfaceY(o.x, o.z) })); // placed things carry the ground's height
const spacing = createSpacing(), slide = createSlide(); // nobody walks through anybody (personal_space.js)
const townsfolk = createTownsfolk(town); // casual-dressed walkers on the sidewalks: ambience only, not in the sim (townsfolk.js)
const exitMarker = createExitMarker(); scene.add(exitMarker.group);
const fx = buildFx(town3d.info.balconySpot); town3d.group.add(fx); // gate torches and the general's cigar (flame.js, motes.js)
town3d.group.add(buildChimneys(town3d.info.buildings).group); // chimney smoke on a few roofs
const doorLanterns = buildLanterns(town3d.info.doors).group; town3d.group.add(doorLanterns); // wall lanterns by the street doors
town3d.group.add(buildFountain(onGround(town.objects), renderer, undefined, surfaces).group); // the plaza fountain (liquid.js water)
town3d.group.add(buildLines(onGround(town.objects), town3d.info.gate).group); // washing lines in the yards, bunting over the gate (whip_rope.js)
const streetKit = createStreetKit(THREE, { THREE, SkeletonUtils, mergeGeometries, mergeVertices }, STREET_BYTES, onGround(town.objects)); town3d.group.add(streetKit.group); let streetReady = false; streetKit.ready.then(() => { streetReady = true; }); // lamps, benches, bins, crates, drums, stoves and parked horse carts (street kit); they decode after the first frame
town3d.group.add(buildPath(town3d.info.doors, town.surfaceY).group); // the residence's stepping-stone garden path (stepping_stone.js)
// debug views for screenshots: #view=overview | lineup | x,z,height
const view = new URLSearchParams(location.hash.slice(1)).get('view');

// debug: start in a room or spot (#at=kitchen), skipping the intro
const at = new URLSearchParams(location.hash.slice(1)).get('at');
if (at) sim.teleport(at);
if (at || view || new URLSearchParams(location.hash.slice(1)).has('uat')) globalThis.undercoverDebug = { sim, camera, packer, get real() { return realCrowd; }, get stage() { return stage; }, get falls() { return falls; }, get payoff() { return payoff; }, get doors() { return town3d.info.doors; }, get renderer() { return renderer; }, get streaming() { return streaming; }, get outdoor() { return outdoor; }, get pictures() { return pictures; }, get scene() { return scene; }, get gunView() { return gun; }, get controls() { return controls; }, get ready() { return ready && intro.t >= INTRO.seconds; } }; // debug hooks for screenshots and checks only (scripts/uat_start_check.mjs)
const crowd = createCrowd(scene, { ...PEOPLE, wary: { ...PEOPLE.wary, on: false } }); // the marks over heads are the stage's
if (view === 'lineup') Object.keys(OUTFITS).forEach((k, i) => { const f = makePerson(k, i); f.position.set(36 + i * 1.1, 0, 80); pose(f, i % 3 === 1 ? 'smoke' : 'idle', 0.5); scene.add(f); });

// the real bodies load behind a loading screen; the stand-ins stay if they fail
const loading = document.getElementById('loading') ?? Object.assign(document.createElement('div'), { id: 'loading', textContent: 'Loading the town…' });
const title = createTitle(loading, { skip: at || view || new URLSearchParams(location.hash.slice(1)).has('uat') }); // title.js: the start is made ready behind it
document.body.appendChild(loading);
let realCrowd = null, ready = false, holding = false, drawing = false; // holding: nobody plays yet, but the surroundings are coming in; drawing: a picture behind the title
const noReal = new URLSearchParams(location.hash.slice(1)).has('standins'); // debug: compare without the real bodies
// then the cast is built under the same screen (3D_engine crowd preload, a slice a frame so the text can paint)
// The end of loading: the rooms, one a tick; then one frame worked out but not drawn (staging), so everything stands where it will be; then its
// shaders, all at once and in the background; then the first real frame, still behind the screen, since it sends everything to the GPU.
let kitDressed = false, staging = null, streaming = null, outdoor = null, indoorEnv = null; const frameDone = () => new Promise((ok) => { staging = ok; }), nextTick = () => new Promise((ok) => setTimeout(ok, 0));
function mirrorRoom() { const pm = new THREE.PMREMGenerator(renderer), rm = new RoomEnvironment(); indoorEnv = pm.fromScene(rm, 0.04).texture; rm.dispose?.(); pm.dispose(); } // what polished things indoors mirror
const finishLoading = async (kit = null) => {
  try {
    mirrorRoom();
    renderer.initTexture(clothTexture()); await nextTick(); // the weaves of the sewn clothes (drawn once, ~50 ms), so that putting them on costs no frame
    for (const k of interiors.keys) { if (TOWN_ROOMS[k]) continue; /* built when you come near (streaming.js) */ interiors.build(k); if (ROOMS.rooms[k]) roomGeometry(ROOMS.rooms[k].rooms[0]); else houseFloors().path(HOUSE.inside, { x: 0.5, y: HOUSE.upper, z: 0.9 }); /* the first way through the house is the slow one */ await nextTick(); }
    const fineBaked = createBaked({ assets: BAKED_BYTES, bufferOf, pictureOf }); streaming = createStreaming({ renderer, scene, camera, interiors, doorOf: stage.doorOf, folk: townsfolk, kit, riders: RIDERS, sewn: { jobs: sewnJobs, near: sewnNearJobs }, fine: { baked: fineBaked, furnisher: createFurnisher(typeof __FURNISH_WORKER__ === 'undefined' ? null : () => new Worker(new URL(workerFile(__FURNISH_WORKER__), document.baseURI), { type: 'module' })), shelf: createShelf(THREE, ROOM_SURFACE_BYTES), light: ROOM_LIGHT_BYTES, env: () => indoorEnv } });
    { const baked = fineBaked, plain = (o) => (o.kind.startsWith('st_') ? streetKit.group.getObjectByName(o.kind === 'st_cart' ? `street_cart_${town.objects.filter((q) => q.kind === 'st_cart').findIndex((q) => q.id === o.id) + 1}` : o.id) : town3d.group.getObjectByName(`plain_${o.kind}`)); streetKit.ready.then(() => { outdoor = createOutdoor({ S: streaming.S, baked, horses: createHorses(HORSE_BYTES, { bufferOf, pictureOf }), renderer, scene, camera, objects: onGround(town.objects), surfaceY: town.surfaceY, env: () => indoorEnv, plain, has: (n) => streaming.has(n), crowd: () => realCrowd }); }).catch((e) => console.warn('outdoor pieces failed', e)); } // the yards, the carriages and the horses: they stream in (outdoor.js)
    await Promise.race([Promise.all([surfaces.ready, streetKit.ready]), new Promise((ok) => setTimeout(ok, LOADING.patienceMs))]); title.at('town', 1);
    await frameDone(); fold(scene); if (PRIME.pack) await packer.packAll(scene, { progress: (k) => title.at('town', k) }); await stage.warm((k) => title.at('looks', k));
    holding = true; const until = performance.now() + TITLE.holdMs; await frameDone(); // what is around you, while nobody is playing
    while (performance.now() < until) { const q = nearReady(streaming.S); title.at('near', q.k); if (q.done && outdoor && (!realCrowd || realCrowd.canAct(OUTDOOR.riders[0].act))) break; await frameDone(); }
    drawing = true; await frameDone(); await frameDone(); drawing = false; // the first two pictures send everything up: nobody sees them
  } catch (e) { console.warn('warm-up skipped', e); }
  holding = false; speedLine?.started(performance.now()); await title.start(); ready = true; await frameDone(); title.done();
  aheadOf([...outdoorSets().flatMap((s) => [`${s}.glb`, ...['color', 'normal', 'orm'].map((m) => `${s}_${m}.s.webp`)].map((f) => BAKED_BYTES[f])), ...Object.values(HORSE_BYTES), ...RIDERS.flatMap((n) => [PEOPLE_BYTES[`${n}.glb`], PEOPLE_BYTES[`${n}.webp`]])].filter(Boolean)); // so nothing outdoors turns up late
  if (kit?.dressed) for (const h of LATER_HAIR) kit.person({ hair: h }).catch((e) => console.warn('hair failed', e)); // the few who wear it get it when it lands
};
const LOADING = { patienceMs: 12000 }; // how long the town's textures and street things may hold the start on a bad line; late ones swap in
setTimeout(() => (noReal ? Promise.resolve(null) : loadFigures())
  .then((kit) => {
    kitDressed = !!kit?.dressed; if (!kit) return finishLoading();
    const lod = new URLSearchParams(location.hash.slice(1)).get('lod');
    realCrowd = createRealCrowd(scene, kit, lod ? { ...FIG3D, forceLevel: Number(lod) } : FIG3D);
    const pre = realCrowd.preload([...sim.state.people, ...(kit.dressed ? [] : townsfolk.people(0))], hashId);
    const tick = () => {
      try { const k = pre.step(); title.at('people', k); } catch (e) { console.warn('preload failed, keeping stand-ins', e); try { realCrowd.clear(); } catch { /* already broken */ } realCrowd = null; return finishLoading(kit); }
      if (pre.done) finishLoading(kit); else requestAnimationFrame(tick);
    };
    tick();
  })
  .catch((e) => { console.warn('real bodies failed, keeping stand-ins', e); finishLoading(); }), 30);

let afar = null; const streetOnly = [doorLanterns].filter(Boolean); town3d.group.traverse((o) => { if (/^town_fence/.test(o.name)) streetOnly.push(o); });
renderer.localClippingEnabled = true; // rooms cut away the wall a camera stands behind (rooms.js view)
const houseOn = !!sim.config.house?.on, interiors = buildRooms(undefined, { lazy: true, hall: houseOn ? buildHall : null }); interiors.texture(surfaces); // built one a tick behind the loading screen; what they cost the GPU streams in as you near them (streaming.js)
interiors.each((k, g) => { scene.add(g); if (k === TOWN_FX.jailDust.room) g.add(jailDust()); }); // dust in the cell block
const stage = createStage({ scene, camera, renderer, sun, hemi, town, town3d, interiors, sim }); // dusk, lamps, shadows, roofs, cones, marks, talk, shots (stage.js)
const falls = createFalls(), fallsFx = createFallsFx({ hands: (id, out) => !!realCrowd?.hands(id, out), head: (id, out) => realCrowd?.head(id, out), piece: town3d.info.balconyPiece, base: town3d.info.balconyBase, cigar: fx.userData.cigar, surfaceY: () => town.surfaceY(town3d.info.balconySpot.x, town3d.info.balconySpot.z), rooms: interiors.groups, scene, gun: () => stage.yard.cannon?.group, ground: town.surfaceY }); // how the accidents are seen (falls.js)
let accidentAt = new Map(); // where each sprung one is, for its noise
const contacts = createContacts(THREE); scene.add(contacts.mesh); // the soft dark under everyone's feet
const ground = createGroundFollower(); // people, the hero and dropped items stand on the ground's height (ground_y.js)
const pickups = new Map(); // item id -> group, for items lying in the open town
function syncItems(s, t) {
  const seen = new Set();
  for (const it of s.items ?? []) {
    if (it.room) continue;
    seen.add(it.id);
    if (!pickups.has(it.id)) { const g = itemPickup(it.kind); g.position.set(it.x, town.surfaceY(it.x, it.z), it.z); scene.add(g); pickups.set(it.id, g); }
    animatePickup(pickups.get(it.id), t);
  }
  for (const [id, g] of pickups) if (!seen.has(id)) { scene.remove(g); pickups.delete(id); }
  const pan = interiors.groups.kitchen?.userData.pan; if (pan) pan.visible = (s.items ?? []).some((i) => i.id === pan.userData.itemId);
}

const hud = document.getElementById('hud');
// #stats: fps, draw calls, triangles, how many people animate this frame
const stats = new URLSearchParams(location.hash.slice(1)).has('stats') ? { el: Object.assign(document.createElement('div'), { id: 'hud-stats', style: 'position:fixed;left:8px;bottom:8px;font:11px monospace;color:#fff;background:#0008;padding:3px 6px' }), n: 0, at: 0 } : null;
if (stats) hud.appendChild(stats.el); const speedLine = createSpeedLine({ hash: location.hash, renderer, parent: hud });
const hudView = createHud(hud, { onRestart: () => location.reload() }); const report = createReport(hud, { town });
const minimap = createMinimap(hud, town.view);
const flowSound = createFlowSound();
let paused = false, speed = 1; // speed: the pause sheet's 1x / 2x / 4x, applied to the time fed to the sim
// Camera views (3D_engine camera_views.js): the three presets, Custom 1-3 saved on this phone, and the Adjust mode
const CAMS = undercoverCams();
const store = (() => { try { return localStorage; } catch { return null; } })();
let views = loadCustomViews(store, CAMS), liveAdjust = null;
const keepViews = () => saveCustomViews(store, views, CAMS);
const camView = {
  list: () => [...CONTROLS.camOrder.map((m) => ({ id: m, label: CONTROLS.camLabels[m], on: views.pick === null && controls.mode === m })),
    ...views.slots.flatMap((v, i) => (v ? [{ id: `custom${i}`, label: CAMS.labels[i], on: views.pick === i }] : []))],
  pick(id) {
    const m = /^custom(\d)$/.exec(id);
    if (m) { views = pickCustomView(views, +m[1]); controls.setMode(views.slots[+m[1]].preset, false); } else { views = pickStandardView(views); controls.setMode(id, false); }
    keepViews();
  },
  next() { if (sim.state.player.gun?.drawn && gun.first) { gun.first = false; return; } if (sim.state.player.gun?.drawn && controls.mode === CONTROLS.camOrder.at(-1)) { gun.first = true; return; } const n = nextView(controls.mode, views, CAMS); camView.pick(n.kind === 'custom' ? `custom${n.slot}` : n.preset); },
  adjust() { pauseSheet.hide(); adjustUi.open(liveAdjust = viewAdjust(pickedView(views), CAMS)); },
};
// the payoff shot (payoff.js): holds the sim and cuts to an accident's victim; falls are done when it ends
const payoffSwitch = createPayoffSwitch(store);
const payoff = createPayoff({ sim, enabled: () => payoffSwitch.on && !view, onEnd: (id) => falls.finish(id),
  ready: (id) => { const q = PAYOFF.shots[id]; return !q.room || !!interiors.groups[q.key] && (!streaming || streaming.S.level(q.need) >= 0); }, // never an empty room
  pin: (ids, on) => { for (const id of ids) streaming?.S.pin(id, on ? 0 : null); } });
const payoffScreen = createPayoffScreen(() => payoff.skip());
const shotWorld = { door: (k) => stage.doorOf(k === 'hill' ? 'hall' : k), room: (k) => interiors.frame(k), object: (id) => town.objects.find((o) => o.id === id), ground: town.surfaceY };
let lastShot = null, lastT = 0, shotBodies = new Map(); // the shot's clock a frame ago, and the drawn bodies a view may follow
const introWall = town3d.info.breach ?? town3d.info.retaining; // gives the way into town at the entry (the opening has no climb: intro.js)
const controls = bindControls(hud, { onAct: (a) => { if (intro.t >= INTRO.seconds && !payoff.shot) { if (a.type === 'pass' || a.type === 'enter') enterYaw = true; sim.act(a); } }, onTap: (x, y) => { if (!payoff.shot) shootAt(x, y); }, yaw: introYaw(introWall, sim.state.player), onPause: () => pauseSheet.toggle(), onCamNext: () => camView.next() });
const pauseSheet = createPause(hud, { info: () => sim.state, controls, cams: camView, objectives: () => sim.state.objectives, speed: { get: () => speed, set: (n) => { speed = n; } },
  payoffs: payoffSwitch, rewind: uatOn(location.search) && typeof sim.rewind === 'function' ? { now: () => sim.state.clockMin * 60, to: (t) => sim.rewind(t) } : null, onResume: () => { paused = false; } });
injectCameraAdjustCss(document);
const adjustUi = mountCameraAdjust(hud, {
  views: () => views,
  save: (i, a) => { views = saveCustomView(views, i, { preset: controls.mode, yawDeg: 0, ...a }, CAMS); views = pickCustomView(views, i); keepViews(); },
  change: (a) => { liveAdjust = a; },
  done: () => { adjustUi.close(); liveAdjust = null; pauseSheet.open(); },
}, CAMS);
const openPause = pauseSheet.open; pauseSheet.open = () => { paused = true; openPause(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && ready) pauseSheet.open(); });
const W = town3d.info.wall, R = town3d.info.retaining, PH = W.height;
const camWalls = [{ a: R.a, b: R.b, height: R.height },
  { a: { x: W.x0, z: W.z0 }, b: { x: W.x1, z: W.z0 }, height: PH }, { a: { x: W.x1, z: W.z0 }, b: { x: W.x1, z: W.z1 }, height: PH },
  { a: { x: W.x1, z: W.z1 }, b: { x: W.x0, z: W.z1 }, height: PH }, { a: { x: W.x0, z: W.z1 }, b: { x: W.x0, z: W.z0 }, height: PH }];
// the free camera: buildings and room walls in the way fade (see_through.js, 3D_engine wall_cam); the perimeter and
// retaining walls can't fade, so they pull the camera in
const see = {
  town: { fade: buildingWalls(town3d.info.buildings), fixed: fixedWalls(camWalls), obj: new Map(town3d.info.buildings.map((b) => [b.key, b.group])) },
  rooms: { made: new Map(), get(k) { if (k === 'hall') return this.none ??= { fade: [], fixed: [], obj: new Map() }; if (!this.made.has(k) && interiors.groups[k]) this.made.set(k, { fade: interiors.walls(k), fixed: [], obj: new Map(Object.entries(interiors.groups[k].userData.walls)) }); return this.made.get(k); } },
  st: null, at: null,
};
function setOpacity(obj, v) {
  obj.traverse((o) => {
    const m = o.material; if (!m || m.opacity === v) return;
    const t = v < 0.999; m.opacity = v; if (m.transparent !== t) { m.transparent = t; m.depthWrite = !t; m.needsUpdate = true; }
  });
}
function seeThrough(key, wantEye, head, dt, pullIn) {
  const S = key === 'town' ? see.town : see.rooms.get(key);
  if (see.at !== key) { const old = see.at === 'town' ? see.town : see.rooms.get(see.at); if (old) for (const o of old.obj.values()) setOpacity(o, 1); see.st = null; see.at = key; }
  const r = seeThroughStep(see.st, S.fade, pullIn ? S.fixed : [], wantEye, head, dt); see.st = r.st;
  for (const [id, v] of Object.entries(r.values)) { const o = S.obj.get(id); if (o) setOpacity(o, v); }
  return r.pos;
}
const fadeIn = Object.assign(document.createElement('div'), { id: 'fade-in' }); fadeIn.style.cssText = 'position:fixed;inset:0;background:#2a1d14;pointer-events:none;z-index:9;opacity:' + (view || at ? 0 : 1); document.body.appendChild(fadeIn);
let prevHero = null, camV = null; const roads = roadAxes(town.plan); // the town's streets, once
const intro = { t: view || at ? INTRO.seconds : 0, wall: introWall, turn: 0, yawAt: () => introCamYaw(intro.t, introWall, sim.state.player) + intro.turn, heading: introHeading(introWall, sim.state.player) };
intro.turn = clearTurn(intro.yawAt(), sim.state.player, town3d.info.buildings.map((b) => b.rect)); intro.heading += intro.turn; if (!view && !at) controls.setYaw(intro.yawAt()); // nothing between the camera and him in the first picture

if (at && !sim.state.player.room) { const W = town.perimeter, t = 1, walls = [[W.x0 - t, W.z0 - t, W.x1 + t, W.z0 + t], [W.x0 - t, W.z1 - t, W.x1 + t, W.z1 + t], [W.x0 - t, W.z0 - t, W.x0 + t, W.z1 + t], [W.x1 - t, W.z0 - t, W.x1 + t, W.z1 + t]], y = controls.yaw; controls.setYaw(y + clearTurn(y, sim.state.player, [...town3d.info.buildings.map((b) => b.rect), ...walls], { most: Math.PI })); } // a test spot by a wall: look along it, not into it

/** What a person of the sim holds, for the crowd: at the shoulder when he aims, across the chest on alert, else slung. */
const npcShots = new Map();
function withGun(p, s, now) {
  for (const q of s.shots ?? []) if (q.by === p.id) npcShots.set(p.id, { at: now, n: (npcShots.get(p.id)?.n ?? 0) + 1 });
  const kind = p.weapon ?? p.sidearm, shot = npcShots.get(p.id); if (!kind || !p.role) return { ...p, standing: p.alive && p.conscious };
  const alert = p.weapon && (s.stage === 'hunting' || s.stage === 'lockdown' || p.override === 'search' || p.anim === 'ready'), up = p.alive && p.conscious;
  return { ...p, standing: up, anim: p.anim === 'ready' ? 'idle' : p.anim, gun: { kind, state: !up || !alert && p.anim !== 'aim' ? 'stow' : shot && now - shot.at < 60 ? 'fire' : p.anim === 'aim' ? 'aim' : 'ready', shotAt: shot?.n ?? 0 } };
}

/** the auto camera's pull-back: the eye moves out from the look point by its distance scale */
const followed = (v) => (camV && camV.distanceScale !== 1 ? { eye: { x: v.look.x + (v.eye.x - v.look.x) * camV.distanceScale, y: v.look.y + (v.eye.y - v.look.y) * camV.distanceScale, z: v.look.z + (v.eye.z - v.look.z) * camV.distanceScale }, look: v.look } : v);

// Fill the screen either way up: size from what the canvas actually covers (CSS: the whole dynamic viewport), and
// look again on every resize, rotation and viewport change (iOS sends rotation before the new size settles).
function resize() {
  const r = canvas.getBoundingClientRect(), w = Math.round(r.width) || innerWidth, h = Math.round(r.height) || innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => { resize(); setTimeout(resize, 250); });
visualViewport?.addEventListener('resize', resize);
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(canvas);
resize();

// a gun in hand: first person by default (the camera button still offers the other views), tap the view to shoot
const gun = { first: true, had: false, recoil: restRecoil(), firedAt: -Infinity, shots: 0 }; let enterYaw = false, lastPeople = [], heroAt = null;
function shootAt(x, y) {
  const s = sim.state, g = s.player.gun; if (!g?.drawn || paused || intro.t < INTRO.seconds) return;
  const r = tapRay(camera, toNdc(x, y, canvas.getBoundingClientRect())), room = lastRoom; let ray = r, targets = lastPeople.filter((p) => p.role && p.alive).map((p) => ({ id: p.id, x: p.x, y: p.y ?? 0, z: p.z }));
  // from behind the hero the tap picks the spot, and the bullet leaves from him
  if (!firstPerson(s)) { const h = { x: s.player.x, y: 1.45, z: s.player.z }, up = s.player.room === 'balcony' ? town3d.info.balconySpot : null, w = room ? interiors.toWorld(room, s.player.at ?? { x: 0, z: 0 }) : up ?? h; const t = aimPoint(r, targets); const o = { x: w.x, y: (room ? interiors.frame(room).y : up ? up.y : town.surfaceY(h.x, h.z)) + 1.45, z: w.z }, d = { x: t.x - o.x, y: t.y - o.y, z: t.z - o.z }, L = Math.hypot(d.x, d.y, d.z) || 1; ray = { o, d: { x: d.x / L, y: d.y / L, z: d.z / L } }; }
  if (room) { const f = interiors.frame(room), o = interiors.toRoom(room, ray.o), q = interiors.toRoom(room, { x: ray.o.x + ray.d.x, z: ray.o.z + ray.d.z }); ray = { o: { x: o.x, y: ray.o.y - f.y, z: o.z }, d: { x: q.x - o.x, y: ray.d.y, z: q.z - o.z } }; targets = targets.map((t) => { const p = interiors.toRoom(room, t); return { id: t.id, x: p.x, y: 0, z: p.z }; }); }
  if (sim.act({ type: 'fire', ray, targets })) { gun.recoil = kickRecoil(gun.recoil); gun.firedAt = performance.now(); gun.shots++; }
}
/** Where a tap from behind the hero points: the person under it, else the ground, else far off. */
function aimPoint(r, targets) {
  let best = null; for (const t of targets) { const k = (t.x - r.o.x) * r.d.x + (t.y + 1.1 - r.o.y) * r.d.y + (t.z - r.o.z) * r.d.z; if (k < 0) continue; const q = { x: r.o.x + r.d.x * k, y: r.o.y + r.d.y * k, z: r.o.z + r.d.z * k }, off = Math.hypot(q.x - t.x, q.z - t.z); if (off < 0.6 && q.y > t.y - 0.2 && q.y < t.y + 2.1 && (!best || k < best.k)) best = { k, x: t.x, y: Math.max(t.y + 0.3, Math.min(t.y + 1.7, q.y)), z: t.z }; }
  if (best) return best; const k = r.d.y < -0.02 ? Math.min(60, -r.o.y / r.d.y) : 60; return { x: r.o.x + r.d.x * k, y: r.o.y + r.d.y * k, z: r.o.z + r.d.z * k };
}
const firstPerson = (s) => gun.first && !!s.player.gun?.drawn && !s.player.dead && !s.player.busy && !s.player.carrying && !s.player.hiding && s.player.room !== 'balcony' && !view;
let lastRoom = null, atHome = false, outUp = false, overAt = null; const END_WAIT_MS = 1600;
const eye = new THREE.Vector3(), look = new THREE.Vector3();
let inTheWay = []; const s0room = () => !!sim.state.player.room; // the carriage's body, last frame
let last = performance.now(), first = true; const seen = { dir: new THREE.Vector3(), at: {} };
renderer.setAnimationLoop((now) => {
  if (!ready && !staging && !view) { last = now; return; } // nothing to see behind the loading screen: the time goes to loading
  const ms = now - last, dt = Math.min(0.1, ms / 1000); last = now;
  const r = governor.frame(ms); if (r) renderer.setPixelRatio(r); if (ready) speedLine?.frame(ms, now);
  const started = ready && intro.t >= INTRO.seconds, playing = started && !paused && !payoff.shot; // started: the camera keeps the player's view while paused
  const push = playing ? controls.frame(dt) : { dx: 0, dz: 0 }, mv = playing && heroAt && !sim.state.player.busy ? slide.move(push, heroAt, [...lastPeople.filter((p) => !p.act && Math.abs((p.y ?? 0) - (heroAt.y ?? 0)) < 1), ...(s0room() ? [] : inTheWay)], dt) : push;
  { const k = lastRoom ? interiors.frame(lastRoom).turn : outUp ? stage.house.turn : 0, c = Math.cos(k), sn = Math.sin(k); if (!paused && !payoff.shot) sim.act({ type: 'move', dx: mv.dx * c - mv.dz * sn, dz: mv.dx * sn + mv.dz * c }); } // in a room the sim walks in the room's own frame
  const T0 = performance.now();
  const s = paused ? { ...sim.state, shots: [], noises: [], talks: [] } : payoff.tick(playing ? dt * speed : 0, dt); // paused, or in a payoff shot: the sim isn't ticked
  // in a shot everything below is drawn from the victim (v) in slow motion; the player's own view state is left as it was
  const shot = payoff.shot, cut = (shot?.id ?? null) !== lastShot; if (cut) { lastT = 0; shotBodies = new Map(); } const adt = shot ? Math.max(0, shotAge(shot.id, shot.t) - shotAge(shot.id, lastT)) : dt; lastShot = shot?.id ?? null; lastT = shot?.t ?? 0; payoffScreen.show(!!shot && !paused); // in a shot everyone moves by the shot's clock
  const anchor = shot ? shotAnchor(shot.id, shotWorld, shot.felled) : null, v = shot ? viewFrom(s, shot.id, anchor) : s;
  const aim = () => { const c = shotCamera(shot.id, anchor, camera.aspect, PAYOFF, shot.t, (who) => shotBodies.get(who === 'victim' ? shot.felled[0].id : who)); camera.fov = c.fov; camera.updateProjectionMatrix(); camera.position.set(...c.pos); camera.lookAt(...c.at); };
  if (shot) { aim(); if (cut) for (const S of [see.town, ...see.rooms.made.values()]) for (const o of S.obj.values()) setOpacity(o, 1); }
  else if (cut) { camera.fov = RENDER.fov; camera.updateProjectionMatrix(); see.st = null; }
  const T1 = performance.now();
  const moving = Math.hypot(mv.dx, mv.dz) > 0.05;
  // the player: climbs over the retaining wall at the start, then follows the sim
  if (moving) intro.moved = true;
  let me = { id: 'player', outfit: v.player.outfit, x: v.player.x, z: v.player.z, y: 0, heading: intro.moved ? v.player.heading : intro.heading, busy: v.player.busy, carrying: v.player.carrying, anim: v.player.carrying ? 'drag' : v.player.gait ?? 'idle', alive: !s.player.dead, conscious: true };
  if (intro.t < INTRO.seconds) { intro.t += ready && !paused ? dt : 0; me = { ...me, ...introAt(intro.t, intro.wall, s.player), heading: intro.heading }; }
  if (fadeIn) { if (intro.t >= INTRO.seconds) { fadeIn.style.opacity = 0; } else if (ready) fadeIn.style.opacity = introFade(intro.t); }
  // the auto camera (3D_engine v2), in the engine town's frame: the hero's velocity from his sim spot, focus from state.focus
  const off = town.off, hv = prevHero && dt > 0 ? { vx: (s.player.x - prevHero.x) / dt, vz: (s.player.z - prevHero.z) / dt } : { vx: 0, vz: 0 }; prevHero = { x: s.player.x, z: s.player.z };
  if (!started) camV = null; // paused keeps the last view
  const fp = started && !shot && firstPerson(s); if (!!s.player.gun?.drawn !== gun.had) { gun.had = !!s.player.gun?.drawn; gun.first = true; controls.setPitch(0); if (gun.had) controls.setYaw(me.heading + Math.PI + (lastRoom ? interiors.frame(lastRoom).turn : 0)); }
  if (playing && !fp) {
    const c = controls.follow(dt, now, { x: s.player.x + off, z: s.player.z + off, ...(s.player.room ? { vx: moving ? mv.dx * 2 : 0, vz: moving ? mv.dz * 2 : 0 } : hv), heading: moving ? Math.atan2(mv.dx, mv.dz) : s.player.heading }, roads, s.focus ? { x: s.focus.x + off, z: s.focus.z + off } : null);
    if (c) camV = { distanceScale: c.distanceScale, look: { x: c.look.x - off, z: c.look.z - off } };
  }
  const home = houseOn && stage.house && inHouse(v.player.room) && v.player.room !== 'balcony', sc = home ? houseScene(v, interiors, stage.house) : sceneOf(v, town3d.info.balconySpot, interiors), up = houseOn && v.player.room === 'balcony' && !!stage.house; if (!shot) outUp = up;
  if (up) sc.people = sc.people.map((p) => (p.room === 'balcony' && p.at ? { ...p, ...onBalcony(stage.house, p.at, p.heading) } : p));
  if (home) me = { ...me, ...sc.spot, anim: v.player.carrying ? 'drag' : v.player.gait ?? 'idle' };
  else if (up) me = { ...me, ...onBalcony(stage.house, s.player.at ?? { x: 0, z: 0 }, s.player.heading), anim: s.player.gait ?? 'idle' };
  else if (sc.interior) me = { ...me, ...interiors.player(sc.interior, v.player.at, v.player.heading), anim: v.player.carrying ? 'drag' : v.player.gait ?? 'idle' }; // walks round the room on the sim's spot
  else if (sc.me) me = { ...me, ...sc.me, anim: 'idle' };
  if (sc.interior && !home) me.y = interiors.frame(sc.interior).y;
  if (shot) { me.hidden = true; if (s.player.carrying) sc.people = sc.people.filter((p) => p.id !== s.player.carrying); }
  else { const wasHome = atHome; atHome = home || outUp; if (atHome && wasHome) { lastRoom = sc.interior; enterYaw = false; } // from room to room of the house the camera just comes along
  if (sc.interior !== lastRoom || enterYaw) { if (sc.interior) controls.setYaw(me.heading + Math.PI); else if (sc.me && enterYaw) controls.setYaw(me.heading + Math.PI); lastRoom = sc.interior; enterYaw = false; } } // walking in: the camera comes round behind you
  if (fp) me.heading = controls.yaw + Math.PI;
  if (s.player.hiding) me.hidden = true;
  me.gun = v.player.gun ? { kind: v.player.gun.gun, state: !v.player.gun.drawn ? 'stow' : now - gun.firedAt < 60 ? 'fire' : fp || now - gun.firedAt < 1800 ? 'aim' : 'ready', shotAt: gun.shots, pitch: fp ? controls.pitch : 0 } : null; me.noHead = fp;
  const way = stage.house ? throughDoor(v.player.room, stage.house, camera.position) : { room: false, balcony: !sc.interior }, beyond = stage.house && houseOn && (way.room || home && way.balcony) ? peopleThrough(v, interiors, stage.house) : []; town3d.info.balconyGroup.visible = way.balcony && (!sc.interior || home); { const D = town3d.info.balconyDoor; D.recess.visible = !way.room; D.flank.visible = way.room; for (const m of D.plug) m.visible = !way.room; }
  interiors.show(way.room ? [BALCONY_DOOR.drawn] : sc.seen ?? sc.interior); if (way.room) { const h = stage.house, c = Math.cos(h.turn), n = Math.sin(h.turn), u = town3d.info.balconyDoor.left; interiors.view(BALCONY_DOOR.drawn, interiors.middle(BALCONY_DOOR.drawn)); interiors.trim({ x: h.x + c * u, z: h.z - n * u }, { x: c, z: -n }); } // the room stands in its building; the roof lifts off it (stage.js)
  syncItems(s, now / 1000);
  // feet on the ground: outdoors everyone stands at the surface's height (eased at a curb); a room's floor and the balcony keep their own y
  const inside = new Set([...sc.interior ? sc.people.map((p) => p.id) : [], ...beyond.map((p) => p.id)]), stand = (p) => (inside.has(p.id) || sc.interior && p === me || sc.me && p === me ? p : { ...p, y: (p.y ?? 0) + ground.step(p.id, town.surfaceY(p.x, p.z), dt) });
  const cdir = camera.getWorldDirection(seen.dir), at3 = Object.assign(seen.at, { x: me.x, z: me.z, y: me.y ?? 0, vx: hv.vx, vz: hv.vz, dirX: cdir.x, dirZ: cdir.z, fov: camera.fov, unseen: !ready });
  if ((ready || holding) && !paused && !shot && streaming) { streaming.wearers([s.player, ...s.people], at3); streaming.update(at3, dt, holding ? TITLE.nearFrameMs : undefined); }
  const all = townsfolk.people(now / 1000, sc.interior ? null : me), out = outdoor?.frame(paused || !ready ? 0 : adt, { eye: camera.position, view: at3, people: [...(sc.interior ? [] : [me]), ...lastPeople.filter((p) => !p.room && !p.act)] }) ?? { riders: [], body: [] }, strollers = (streaming ? streaming.walkers(outdoor ? [...all, ...outdoor.waiting()] : all, at3).filter((p) => !p.act) : kitDressed ? [] : all).filter((p) => !sc.interior || !interiors.covers(sc.interior, p)), lodgers = sc.interior && TOWN_ROOMS[sc.interior] && streaming ? interiors.seat(sc.interior, residents(sc.interior).filter((p) => streaming.has(p.person))) : [], own = new Set(strollers.map((p) => p.id)), target = s.player.busy?.targetId;
  const placed = spacing.update([...sc.people, ...(sc.interior ? [] : [...strollers, ...out.body])], me.y && !sc.interior || me.hidden ? null : me, paused ? 0 : adt, home ? openInHouse(stage.house, me.y) : openAt(sc.interior, s.player.room, interiors, town), (p) => p.id === target || p.id.startsWith('carriage_') || !!sc.interior && !p.at, sc.interior ? me.y ?? 0 : 0).filter((p) => !p.id.startsWith('carriage_')), folk = (sc.interior ? strollers.filter((p) => !lodgers.some((q) => q.person === p.person)) : placed.filter((p) => own.has(p.id))).map(stand);
  const mine = stand(me); if (!shot) heroAt = { x: me.x, z: me.z, y: mine.y ?? 0 };
  for (const e of falls.update(s, paused ? 0 : dt, shot && { id: shot.id, age: shotAge(shot.id, shot.t) })) { const q = accidentAt.get(e.id) ?? town3d.info.balconySpot, d = shot ? 0 : Math.hypot(q.x - me.x, q.z - me.z); stage.bang.play(e.kind, { distance: d }); if (e.shake && d < FALLS.chandelier.shakeWithin) stage.jolt(e.shake); }
  let everyone; const fallen = poseFalls(hideFarFolk([...placed.filter((p) => !own.has(p.id)).map(stand).map((p) => withGun(p, s, now)), ...folk, ...lodgers, ...beyond.map((p) => withGun(p, s, now)), ...out.riders, mine], me, !!sc.interior), s, falls, { balcony: town3d.info.balconySpot, half: TOWN3D.balcony.depth / 2, ground: town.surfaceY, cannon: shotWorld.object(FALLS.cannon.object) }); everyone = poseReactions(fallen.people, s, falls, fallen.heardAt); accidentAt = fallen.heardAt; lastPeople = everyone.filter((p) => p !== me && p.id !== 'player');
  if (shot) { shotBodies = new Map(everyone.map((p) => [p.id, bodyPoint(p)])); aim(); // followed bodies: where they are drawn this frame
    const near = PAYOFF.shots[shot.id].clear; if (near) { const down = new Set(shot.felled.map((e) => e.id)); everyone = everyone.filter((p) => down.has(p.id) || p.soot || Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > near); } } // nobody's back in the lens
  const flash = FALLS.cannon.flash, since = (falls.age('cannon') ?? -1) - FALLS.cannon.boom; payoffScreen.flash(shot?.id === 'cannon' && since >= 0 ? Math.max(0, 1 - since / flash.fade) : 0, flash.color);
  crowd.sync(everyone, camera.position, cut ? 10 : adt, now / 1000); // cut: stand-ins are where they belong at once
  const T2 = performance.now();
  if (realCrowd) {
    try { for (const id of realCrowd.sync(everyone, crowd.figs, camera.position, adt, hashId, camera.fov)) crowd.figs.get(id).root.visible = false; }
    catch (e) { console.warn('real bodies failed mid-game, back to stand-ins', e); realCrowd.clear(); realCrowd = null; }
  }
  const T3 = performance.now();
  inTheWay = out.body; contacts.update(everyone.filter((p) => !p.act && !p.air), fp ? 'player' : null);
  const where = new Map(everyone.map((p) => [p.id, p]));
  controls.update(s.player, playing ? sim.nearby() : [], s.people, where); // sim spots; where: drawn spots for the facing test
  exitMarker.update(s.entry, now / 1000, !sc.interior && !fp, camera.position);
  const flow = flowCount(s); if (playing) flowSound.onFlow(flow);
  controls.draw(now, padVisible(ready, paused || !!s.over), flowWarmth(flow)); // the pad, stick and camera button show from load; the pad does nothing until the opening ends
  if (s.over && overAt == null) overAt = now; const sHud = s.over && s.player.dead && now - overAt < END_WAIT_MS ? { ...s, over: null } : s; // shot: he falls before the card comes up
  hudView.update(sHud, now, { side: controls.side, first: fp }); minimap.update(s, started ? controls.yaw : intro.yawAt()); report.update(sHud);

  if (view === 'overview') { camera.position.set(140, 120, 175); camera.lookAt(45, 0, 65); }
  else if (view === 'lineup') { camera.position.set(42, 1.6, 85.5); camera.lookAt(42, 1.1, 80); }
  else if (view && view.includes(',')) { const [x, z, h] = view.split(',').map(Number); camera.position.set(x, h, z + h * 1.1); camera.lookAt(x, 0, z); }
  else if (shot) { if (stage.shake > 0.001) { camera.position.x += (Math.random() - 0.5) * stage.shake; camera.position.y += (Math.random() - 0.5) * stage.shake; } } // the shot's camera was set above
  else {
    const where0 = sc.interior ?? 'town', fit = null; if (view || at) first ||= where0 !== see.at;
    const yaw = started ? controls.yaw : intro.yawAt();
    const view0 = fit ? { eye: fit.eye, look: fit.look } : followed(cameraFor(camV && !sc.interior ? { ...me, x: camV.look.x, z: camV.look.z } : me, yaw, !started ? 'raised' : sc.interior ? `in_${controls.mode}` : controls.mode)), adj = started && !fit ? (liveAdjust ?? viewAdjust(pickedView(views), CAMS)) : null;
    const want = adj ? { eye: overrideCamera(view0.eye, view0.look, adj, CAMS), look: view0.look } : view0;
    camera.updateProjectionMatrix(); if (adj) camera.projectionMatrix.elements[9] += subjectProjectionShift(adj.subjectPct, CAMS) - subjectProjectionShift(CAMS.adjust.subject.default, CAMS); // the presets frame at the default; the slider moves the player from there
    const k = first ? 1 : Math.min(1, dt * CONTROLS.camEase);
    eye.lerp(new THREE.Vector3(want.eye.x, want.eye.y, want.eye.z), k); look.lerp(new THREE.Vector3(want.look.x, want.look.y, want.look.z), k);
    const head = { x: me.x, y: (me.y ?? 0) + SEE_THROUGH.headY, z: me.z };
    const pos = seeThrough(where0, { x: eye.x, y: eye.y, z: eye.z }, head, dt, started && !me.y && !sc.interior); // first: settle at once
    gun.recoil = stepRecoil(gun.recoil, dt);
    if (fp) { // your own eyes: the hero's body stays, without its head, so the arms and the gun are his
      const h = { x: me.x, y: (mine.y ?? 0) + CONTROLS.first.eye * (s.player.gait === 'crouch' ? 0.8 : 1), z: me.z }, yw = controls.yaw + gun.recoil.yaw, pt = controls.pitch + gun.recoil.pitch, bob = s.player.gait ? Math.sin(now / 1000 * (s.player.gait === 'walk' ? 7 : 11)) * 0.018 : 0;
      const F = CONTROLS.first; camera.position.set(h.x - Math.sin(yw) * F.ahead + Math.cos(yw) * F.right, h.y + bob, h.z - Math.cos(yw) * F.ahead - Math.sin(yw) * F.right); camera.lookAt(camera.position.x - Math.sin(yw) * Math.cos(pt), camera.position.y + Math.sin(pt), camera.position.z - Math.cos(yw) * Math.cos(pt)); first = true;
    } else { camera.position.set(pos.x, pos.y, pos.z); camera.lookAt(look); first = false; }
    const dbg = globalThis.undercoverDebug?.look; if (dbg) { camera.position.set(...dbg.pos); camera.lookAt(...dbg.at); } // screenshots only
    if (stage.shake > 0.001) { camera.position.x += (Math.random() - 0.5) * stage.shake; camera.position.y += (Math.random() - 0.5) * stage.shake; }
  }
  if (sc.interior) interiors.view(sc.interior, camera.position, sc.seen); if (home) { const up = interiors.groups.hall.getObjectByName('hall_up'); up.visible = camera.position.y < stage.house.y + HOUSE.upper - 0.4 || me.y > stage.house.y + 2.2; }
  fallsFx.update(falls, fallen.cigar, s.people.some((p) => p.id === 'general' && p.room === 'balcony' && p.alive && p.conscious), s, everyone.find((p) => p.id === 'general'), shot ? PAYOFF.shots[shot.id].hide ?? null : null, fallen.smoke); // his railing, and his cigar: in his hand, or wherever it fell
  for (const o of streetOnly) o.visible = !sc.interior; // fences and door lanterns would stand in the doorway
  if (streetReady && !afar) afar = createAfar(farThings(town3d.group, streetKit.group)); afar?.update(me, !!sc.interior);
  stage.frame(v, { shot: !!shot, cut, dt: paused ? 0 : adt, now, hold: (falls.age('cannon') ?? Infinity) < FALLS.cannon.boom, interior: sc.interior, seen: sc.seen, high: sc.high, through: way.room ? BALCONY_DOOR.drawn : null, within: outUp && !shot && !way.room ? HOUSE.place : null, people: lastPeople, me: mine, camera, crowd: realCrowd, first: fp, streetReady });
  const T4 = performance.now();
  updateFlames(now / 1000, dt, renderer); updateMotes(now / 1000, renderer); updateLiquids(now / 1000); streetKit.update(dt);
  if (ready || view || drawing) renderer.render(scene, camera);
  if (ready || holding) pictures.sweep(scene, dt);
  if (staging) { const ok = staging; staging = null; ok(); }
  const T5 = performance.now();
  if (stats) { const P = stats.p ??= { sim: 0, crowd: 0, real: 0, rest: 0, draw: 0 }; P.sim += T1 - T0; P.crowd += T2 - T1; P.real += T3 - T2; P.rest += T4 - T3; P.draw += T5 - T4; }
  if (stats) { stats.n++; if (now - stats.at > 1000) { stats.el.textContent = `${Math.round(stats.n * 1000 / (now - stats.at))} fps · ${renderer.info.render.calls} draws · ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris · ${crowd.stats.animated}/${crowd.stats.drawn} animated · ${realCrowd?.stats.real ?? 0} real · x${renderer.getPixelRatio()} · ms/frame ${Object.entries(stats.p ?? {}).map(([k, v]) => `${k} ${(v / stats.n).toFixed(1)}`).join(' ')}`; stats.p = null; stats.n = 0; stats.at = now; } }
});
