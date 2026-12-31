/* The world map: a globe with a pin for every recorded event. */
import * as THREE from 'three';
import {V3, col} from './core.js';

export const onGlobe = (lat, lon, r) => { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return V3(Math.cos(a) * Math.cos(o) * r, Math.sin(a) * r, -Math.cos(a) * Math.sin(o) * r); };
export const lookAt = (lat, lon) => { const p = onGlobe(lat, lon, 1); return {yaw: Math.atan2(p.x, p.z), pitch: Math.asin(p.y)}; };

export function globeScene(pins, dark) {
  return {
    id: 'globe', dur: 1e9, level: {def: 0}, view: {...lookAt(14, 108), dist: 30, target: [0, 0, 0], min: 14, max: 48, minPitch: -1.45},
    build(w) {
      w.env({top: dark ? '#0b1420' : '#b9dcff', horizon: dark ? '#111d2c' : '#ffffff', cover: 0, fog: 0, sun: 0, hemi: 0, shadow: 20});
      w.sun.castShadow = false;
      w.stage.renderer.toneMappingExposure = 1;
      const mat = new THREE.MeshBasicMaterial({color: '#2a6f9e', toneMapped: false});
      const earth = new THREE.Mesh(new THREE.SphereGeometry(10, 96, 72), mat);
      w.add(earth);
      if (window.EARTH) new THREE.TextureLoader().load(window.EARTH, tx => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; mat.map = tx; mat.color.setScalar(1.7); mat.needsUpdate = true; w.stage.dirty = true; });
      const g = new THREE.SphereGeometry(1, 16, 12), ringG = new THREE.RingGeometry(1.5, 2.2, 32);
      const meshes = pins.map((p, i) => {
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: col(p.color), toneMapped: false}));
        m.position.copy(onGlobe(p.lat, p.lon, 10.08)); m.scale.setScalar(.17); m.userData.i = i;
        const halo = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false, side: THREE.BackSide})); halo.scale.setScalar(1.35); m.add(halo);
        w.add(m); return m;
      });
      const ring = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({color: '#ffef5a', side: THREE.DoubleSide, toneMapped: false, depthTest: false}));
      ring.visible = false; ring.renderOrder = 9; w.add(ring);
      this.meshes = meshes;
      this.select = i => { meshes.forEach((m, k) => m.scale.setScalar(k === i ? .3 : .17)); ring.visible = i >= 0 && !!meshes[i]; if (ring.visible) { ring.position.copy(meshes[i].position).multiplyScalar(1.004); ring.scale.setScalar(.26); ring.lookAt(ring.position.clone().multiplyScalar(2)); } w.stage.dirty = true; };
      this.pick = (nx, ny, camera) => {
        const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
        let best = -1, bd = .5;
        for (let i = 0; i < meshes.length; i++) { const p = meshes[i].position; if (p.clone().sub(camera.position).dot(p) > 0) continue; const d = ray.ray.distanceToPoint(p); if (d < bd) { bd = d; best = i; } }
        return best;
      };
      return {update() {}};
    }
  };
}
