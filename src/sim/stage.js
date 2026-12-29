/* One shared 3D view: renderer, camera you can drag and pinch, play / pause / seek, and the world a scene is built in. */
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {clamp, lerp, rng, V3, noise} from './core.js';
import {makeSky, makeTerrain, makeWater, Puffs, Fall, Bolt, Debris} from './fx.js';
import {Forest} from './props.js';
import * as snd from './sound.js';

class World {
  constructor(stage) {
    this.stage = stage;
    this.scene = new THREE.Scene();
    this.r = rng(1234);
    this.systems = []; this.hooks = []; this.labels = [];
    this.shake = 0; this.flash = 0; this.sound = {}; this.bloom = {strength: 0, radius: .5, threshold: .9};
    this.exposure = 1;
    this.skyM = makeSky(); this.scene.add(this.skyM);
    this.sky_ = this.skyM.userData.u;
    this.scene.fog = new THREE.FogExp2('#cfe2f3', .0012);
    this.hemi = new THREE.HemisphereLight('#dbeaff', '#6b5a44', 1.25);
    this.sun = new THREE.DirectionalLight('#fff0d8', 2.4);
    this.sun.castShadow = true;
    const res = stage.thumb || Math.min(screen.width, screen.height) >= 700 ? 2048 : 1536;
    this.sun.shadow.mapSize.set(res, res);
    this.sun.shadow.bias = -.0005; this.sun.shadow.normalBias = .6;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.waters = [];
    this.env({});
  }
  /* colours of sky, haze and light; safe to call every frame */
  env({top = '#3f7fcf', horizon = '#c3dbf0', cloud = '#ffffff', shade = '#9fb0c4', cover = .34, fog = .0011, sun = 2.4, sunColor = '#fff0d8', sunPos = [.45, .62, .5], hemi = 1.2, hemiSky = '#dbeaff', hemiGround = '#6b5a44', shadow = 160, stars = 0, wind = .012, swirl = 0, haze}) {
    const u = this.sky_;
    u.top.value.set(top); u.horizon.value.set(horizon); u.cloud.value.set(cloud); u.shade.value.set(shade);
    u.cover.value = cover; u.sunColor.value.set(sunColor).multiplyScalar(clamp(sun / 2.4, 0, 1)); u.stars.value = stars; u.wind.value = wind; u.swirl.value = swirl;
    const sd = V3(...sunPos).normalize(); u.sunDir.value.copy(sd);
    this.scene.fog.color.set(haze || horizon); this.scene.fog.density = fog;
    this.sun.color.set(sunColor); this.sun.intensity = sun; this.sun.position.copy(sd).multiplyScalar(shadow * 2.2); this.baseSun = sun;
    this.hemi.intensity = hemi; this.hemi.color.set(hemiSky); this.hemi.groundColor.set(hemiGround); this.baseHemi = hemi;
    const c = this.sun.shadow.camera;
    if (c.right !== shadow) { c.left = -shadow; c.right = shadow; c.top = shadow; c.bottom = -shadow; c.near = 1; c.far = shadow * 5; c.updateProjectionMatrix(); }
  }
  add(...o) { this.scene.add(...o); return o[0]; }
  onFrame(fn) { this.hooks.push(fn); }
  label(pos, text) { this.labels.push({pos, text}); }
  terrain(o) { return this.add(makeTerrain(o)); }
  water(o) { const w = makeWater(o); this.waters.push(w); return this.add(w); }
  puffs(max, o) { const p = new Puffs(max, o); this.scene.add(p.mesh); this.systems.push(p); return p; }
  fall(n, o) { const f = new Fall(n, o); this.scene.add(f.mesh); this.systems.push(f); return f; }
  debris(max, height, o) { const d = new Debris(max, height, o); this.scene.add(d.mesh); this.systems.push(d); return d; }
  forest(spots, kind) { const f = new Forest(spots, kind); this.scene.add(f.group); return f; }
  bolt() { return new Bolt(this.scene); }
  boom(v, o) { if (!this.stage.seeking) snd.boom(v, o); }
  step(dt, t) {
    const cam = this.stage.camera;
    for (const s of this.systems) {
      if (s instanceof Puffs) s.update(dt, this.stage.seeking ? null : cam, s.force);
      else if (s instanceof Fall) s.update(dt, this.stage.target);
      else s.update(dt, s.force);
    }
  }
  sync(t) {
    const u = this.sky_, fog = this.scene.fog;
    u.time.value = t; u.flash.value = this.flash;
    for (const w of this.waters) { const q = w.userData.u; q.time.value = t; q.sky.value.copy(u.horizon.value).lerp(u.top.value, .35); q.sunDir.value.copy(u.sunDir.value); q.sunColor.value.copy(u.sunColor.value); q.fogColor.value.copy(fog.color); q.fogDensity.value = fog.density; }
    for (const s of this.systems) if (s instanceof Puffs) { const q = s.mesh.material.uniforms; q.fogColor.value.copy(fog.color); q.fogDensity.value = fog.density; if (!s.additive) q.light.value.setScalar(clamp(.35 + this.baseHemi * .35 + this.baseSun * .12, .3, 1.15) + this.flash * .8); }
    this.hemi.intensity = this.baseHemi + this.flash * 3.5;
  }
  dispose() {
    this.scene.traverse(o => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
      for (const m of [].concat(o.material || [])) { for (const k of ['map', 'normalMap', 'emissiveMap']) if (m[k] && !m[k].userData.shared) m[k].dispose(); m.dispose(); }
    });
    if (this.sun.shadow.map) this.sun.shadow.map.dispose();
  }
}

export class Stage {
  constructor({thumb = false, ratio} = {}) {
    this.renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: thumb});
    this.ratio = ratio || (thumb ? 1 : Math.min(1.75, window.devicePixelRatio || 1));
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.canvas = this.renderer.domElement; this.canvas.className = 'gl';
    this.camera = new THREE.PerspectiveCamera(46, 1, 1, 3000);
    this.cam = {yaw: 0, pitch: .3, dist: 200}; this.target = V3(); this.home = null;
    this.t = 0; this.playing = true; this.speed = 1; this.running = false; this.world = null; this.thumb = thumb;
    this.shakeT = 0; this.visible = true;
    this.bind();
    if (!thumb && 'IntersectionObserver' in window) this.io = new IntersectionObserver(es => { this.visible = es[es.length - 1].isIntersecting; this.dirty = true; });
    if ('ResizeObserver' in window) this.ro = new ResizeObserver(() => this.resize());
  }
  makeComposer() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4});
    this.composer = new EffectComposer(this.renderer, rt);
    this.renderPass = new RenderPass(new THREE.Scene(), this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), .6, .5, .9);
    this.composer.addPass(this.renderPass); this.composer.addPass(this.bloomPass); this.composer.addPass(new OutputPass());
  }
  attach(el) {
    if (this.host !== el) { this.host = el; el.prepend(this.canvas); if (this.ro) { this.ro.disconnect(); this.ro.observe(el); } }
    if (this.io) { this.io.disconnect(); this.visible = true; this.io.observe(el); }
    this.resize(); this.start();
  }
  detach() { this.stop(); snd.quiet(); this.canvas.remove(); this.host = null; if (this.ro) this.ro.disconnect(); }
  resize() {
    if (!this.host) return;
    const w = this.host.clientWidth || 320, h = this.host.clientHeight || 320;
    this.renderer.setSize(w, h, false);
    if (this.composer) { this.composer.setPixelRatio(this.ratio); this.composer.setSize(w, h); }
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1 ? 58 : 46;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }
  load(scn, opts = {}) {
    this.scn = scn; this.opts = opts;
    this.build();
    this.resetCamera(opts.view);
    this.playing = true;
    this.dirty = true;
  }
  build() {
    if (this.world) this.world.dispose();
    this.world = new World(this);
    this.t = 0;
    this.inst = this.scn.build(this.world, this.opts.level ?? this.scn.level.def, this.opts);
    this.inst.update(0, 0);
    this.world.sync(0);
  }
  restart() { this.build(); this.playing = true; }
  resetCamera(view) {
    const v = view || this.inst.view || this.scn.view;
    this.home = v;
    this.cam = {yaw: v.yaw ?? 0, pitch: v.pitch ?? .28, dist: v.dist ?? 200};
    this.target.set(...(v.target || [0, 10, 0]));
    this.dirty = true;
  }
  zoom(f) { const v = this.home; this.cam.dist = clamp(this.cam.dist * f, v.min ?? v.dist * .25, v.max ?? v.dist * 2.6); this.dirty = true; }
  bind() {
    const c = this.canvas, pts = new Map();
    let pinch = 0, lastTap = 0;
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); try { c.setPointerCapture(e.pointerId); } catch (_) {} pinch = 0; const now = performance.now(); if (now - lastTap < 280 && pts.size === 1) this.resetCamera(this.home); lastTap = now; });
    const up = e => { pts.delete(e.pointerId); pinch = 0; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId);
      if (!p || !this.home) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) { this.cam.yaw -= dx * .006; this.cam.pitch = clamp(this.cam.pitch + dy * .004, this.home.minPitch ?? .02, 1.45); }
      else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom(pinch / d); pinch = d; }
      this.dirty = true;
    });
    c.addEventListener('wheel', e => { e.preventDefault(); if (this.home) this.zoom(Math.exp(e.deltaY * .0012)); }, {passive: false});
  }
  placeCamera() {
    const {yaw, pitch, dist} = this.cam, t = this.target;
    const cp = Math.cos(pitch);
    this.camera.position.set(t.x + Math.sin(yaw) * cp * dist, t.y + Math.sin(pitch) * dist, t.z + Math.cos(yaw) * cp * dist);
    const floor = (this.inst && this.inst.floor ? this.inst.floor(this.camera.position.x, this.camera.position.z) : 0) + 2.5;
    if (this.camera.position.y < floor) this.camera.position.y = floor;
    this.camera.lookAt(t);
    const s = this.world.shake;
    if (s > .001) {
      const k = this.shakeT * 17;
      this.camera.position.x += (noise(k, 1) - .5) * s * 3.4; this.camera.position.y += (noise(k, 7) - .5) * s * 2.6;
      this.camera.rotateZ((noise(k * .8, 13) - .5) * s * .05);
    }
    this.camera.updateMatrixWorld();
  }
  /* advance the story by dt seconds */
  advance(dt) {
    const dur = this.scn.dur;
    this.t += dt;
    this.world.shake = 0; this.world.flash = 0;
    this.inst.update(Math.min(this.t, dur), dt, this.t);
    this.world.step(dt, this.t);
  }
  /* jump to a moment by replaying from the start */
  seek(t) {
    const target = clamp(t, 0, this.scn.dur);
    this.seeking = true;
    if (target < this.t) this.build();
    this.placeCamera();
    const h = 1 / 20;
    while (this.t < target - 1e-6) { this.advance(Math.min(h, target - this.t)); for (const f of this.world.hooks) f(h, this.t); }
    this.seeking = false;
    this.advance(1e-4);
    this.dirty = true;
  }
  render() {
    const w = this.world;
    w.sync(this.t);
    this.placeCamera();
    this.renderer.toneMappingExposure = w.exposure;
    if (w.bloom.strength > 0) {
      if (!this.composer) { this.makeComposer(); this.resize(); this.placeCamera(); }
      this.renderPass.scene = w.scene;
      Object.assign(this.bloomPass, w.bloom);
      this.composer.render();
    } else this.renderer.render(w.scene, this.camera);
    if (this.afterRender) this.afterRender();
  }
  start() {
    if (this.running) return;
    this.running = true;
    let last = performance.now();
    const loop = now => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      const real = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
      if (!this.world) return;
      if (!this.visible) { snd.levels({}, 0); return; }
      if (this.playing) {
        const dt = real * this.speed;
        this.shakeT += dt;
        this.advance(dt);
        for (const f of this.world.hooks) f(dt, this.t);
        snd.levels(this.world.sound, this.t);
        if (this.onFrame) this.onFrame(Math.min(this.t, this.scn.dur), this.scn.dur);
        this.render();
      } else {
        snd.levels({}, 0);
        if (this.dirty) { this.world.systems.forEach(s => s instanceof Puffs && s.update(0, this.camera)); this.render(); }
      }
      this.dirty = false;
    };
    requestAnimationFrame(loop);
  }
  stop() { this.running = false; }
}
