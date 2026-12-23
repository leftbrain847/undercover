// The soft dark where a person meets the ground. Shadows from the sun are redrawn every other frame and are thin at noon and gone indoors; without this, people look
// pasted on. One draw for everyone. Drawing only.
export const CONTACT = { most: 40, y: 0.014, size: [0.95, 0.72], lying: [2.0, 0.9], strength: 0.62 };

export function createContacts(THREE, C = CONTACT) {
  let map = null; if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.35, 'rgba(0,0,0,.62)'); g.addColorStop(0.7, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); map = new THREE.CanvasTexture(c); }
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, color: '#000000', transparent: true, opacity: C.strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false }), C.most);
  mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.name = 'contacts'; mesh.count = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    mesh,
    /** people: as drawn ({ x, y, z, heading, standing?, alive, conscious, hidden, anim }); skip: an id left out. */
    update(people, skip = null) { let n = 0; for (const p of people) { if (n >= C.most) break; if (p.hidden || p.id === skip || p.anim === 'climb' || p.anim === 'sit') continue; const down = !p.alive || !p.conscious, [w, d] = down ? C.lying : C.size; m.compose(at.set(p.x, (p.y ?? 0) + C.y, p.z), q.setFromAxisAngle(up, (p.heading ?? 0) + (down ? Math.PI / 2 : 0)), s.set(w, 1, d)); mesh.setMatrixAt(n++, m); } mesh.count = n; mesh.instanceMatrix.needsUpdate = true; return n; },
  };
}
