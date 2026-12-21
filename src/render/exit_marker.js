// The exit marker in the 3D view: a ring on the ground and a thin pole of light topped by a diamond at the sim's `state.entry` {x, z}.
import * as THREE from 'three';
import { EXIT_MARKER } from './config.js';

export function createExitMarker(C = EXIT_MARKER) {
  const group = new THREE.Group(); group.name = 'exit_marker';
  const mat = (opacity, side) => new THREE.MeshBasicMaterial({ color: C.color, transparent: true, opacity, depthWrite: false, side, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(C.ringInner, C.ringOuter, 32), mat(C.ringOpacity, THREE.DoubleSide));
  ring.rotation.x = -Math.PI / 2; ring.position.y = C.ringY;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(C.beam.radius, C.beam.radius, C.beam.height, 8, 1, true), mat(C.beam.opacity, THREE.DoubleSide));
  beam.position.y = C.beam.height / 2;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(C.gem.radius), mat(C.gem.opacity, THREE.DoubleSide)); gem.position.y = C.gem.y; gem.scale.y = 1.5;
  group.add(ring, beam, gem); group.visible = false;
  return {
    group,
    /** Put it at entry ({ x, z } or null: hidden). t: seconds, for the breathing glow. eye: the camera's position (pole and diamond fade when it is close). */
    update(entry, t = 0, show = true, eye = null) {
      group.visible = !!entry && show;
      if (!entry) return;
      group.position.set(entry.x, 0, entry.z);
      const k = 1 + C.pulse.amount * Math.sin(t * C.pulse.hz * Math.PI * 2) * 0.5;
      ring.material.opacity = C.ringOpacity * k; const near = eye ? Math.min(1, Math.max(0, (Math.hypot(eye.x - entry.x, eye.z - entry.z) - C.fade.near) / (C.fade.far - C.fade.near))) : 1;
      beam.material.opacity = C.beam.opacity * k * near; gem.material.opacity = C.gem.opacity * k * near; beam.visible = gem.visible = near > 0.01; gem.rotation.y = t * C.gem.spinHz * Math.PI * 2;
    },
  };
}
