/* The one 3D renderer of the app (adapted from V1's src/sim/stage.js).
   Holds one or two "panes" (worlds) sharing a clock, so two runs can be compared side by side with
   a single WebGL context. Handles context loss, hidden tabs, adaptive resolution and reduced motion. */
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {clamp, rng, V3, noise} from '../sim/core.js';
import {makeSky, makeTerrain, makeWater, Puffs, Fall, Bolt, Debris} from '../sim/fx.js';
import {Forest} from '../sim/props.js';
import * as snd from '../sim/sound.js';

const disposeGroup = scene => scene.traverse(o => {
  if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
  if (o.isInstancedMesh) o.dispose();
  for (const m of [].concat(o.material || [])) {
    for (const k of ['map', 'normalMap', 'emissiveMap', 'roughnessMap', 'alphaMap']) if (m[k] && !m[k].userData.shared) m[k].dispose();
    m.dispose();
  }
});

export class World {
  constructor(stage) {
    this.stage = stage;
    this.scene = new THREE.Scene();
    this.r = rng(1234);
    this.systems = []; this.hooks = []; this.labels = [];
    this.shake = 0; this.flash = 0; this.sound = {}; this.bloom = {strength: 0, radius: .5, threshold: .9};
    this.exposure = 1;
    this.quality = stage.quality;
    this.skyM = makeSky(); this.scene.add(this.skyM);
    this.sky_ = this.skyM.userData.u;
    this.scene.fog = new THREE.FogExp2('#cfe2f3', .0012);
    this.hemi = new THREE.HemisphereLight('#dbeaff', '#6b5a44', 1.25);
    this.sun = new THREE.DirectionalLight('#fff0d8', 2.4);
    this.sun.castShadow = stage.quality !== 'low';
    const res = stage.quality === 'high' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(res, res);
    this.sun.shadow.bias = -.0005; this.sun.shadow.normalBias = .6;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.waters = [];
    this.env({});
  }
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
  label(pos, text, cls) { const l = {pos, text, cls}; this.labels.push(l); return l; }
  terrain(o) { return this.add(makeTerrain(o)); }
  water(o) { const w = makeWater(this.quality === 'low' ? {...o, seg: Math.min(o.seg || 220, 150)} : o); this.waters.push(w); return this.add(w); }
  puffs(max, o) { const p = new Puffs(this.quality === 'low' ? Math.ceil(max * .6) : max, o); this.scene.add(p.mesh); this.systems.push(p); return p; }
  fall(n, o) { const f = new Fall(this.quality === 'low' ? Math.ceil(n * .5) : n, o); this.scene.add(f.mesh); this.systems.push(f); return f; }
  debris(max, height, o) { const d = new Debris(max, height, o); this.scene.add(d.mesh); this.systems.push(d); return d; }
  forest(spots, kind) { const f = new Forest(spots, kind); if (this.quality !== 'high') f.trunk.castShadow = f.leaf.castShadow = false; this.scene.add(f.group); return f; }
  bolt() { return new Bolt(this.scene); }
  boom(v, o) { if (!this.stage.seeking) snd.boom(v, o); }
  step(dt) {
    const cam = this.stage.camera;
    for (const s of this.systems) {
      if (s instanceof Puffs) s.update(dt, this.stage.seeking ? null : cam, s.force);
      else if (s instanceof Fall) s.update(dt, this.stage.target);
      else s.update(dt, s.force);
    }
  }
  sync(t) {
    const u = this.sky_, fog = this.scene.fog;
    /* lightning flashes and camera shake are opt-in (settings), and never with reduced motion */
    if (this.stage.calm || !this.stage.effects) this.flash = 0;
    u.time.value = t; u.flash.value = this.flash;
    for (const w of this.waters) { const q = w.userData.u; q.time.value = t; q.sky.value.copy(u.horizon.value).lerp(u.top.value, .35); q.sunDir.value.copy(u.sunDir.value); q.sunColor.value.copy(u.sunColor.value); q.fogColor.value.copy(fog.color); q.fogDensity.value = fog.density; }
    for (const s of this.systems) if (s instanceof Puffs) { const q = s.mesh.material.uniforms; q.fogColor.value.copy(fog.color); q.fogDensity.value = fog.density; if (!s.additive) q.light.value.setScalar(clamp(.35 + this.baseHemi * .35 + this.baseSun * .12, .3, 1.15) + this.flash * .8); }
    this.hemi.intensity = this.baseHemi + this.flash * 3.5;
  }
  dispose() { disposeGroup(this.scene); if (this.sun.shadow.map) this.sun.shadow.map.dispose(); this.systems = []; this.hooks = []; }
}

export class Stage3D {
  /* throws if WebGL is not available */
  constructor({quality = 'auto', calm = false, onLost, onFrame} = {}) {
    const low = quality === 'low' || (quality === 'auto' && (Math.min(screen.width, screen.height) < 700));
    this.quality = quality === 'auto' ? (low ? 'medium' : 'high') : quality;
    this.calm = calm; this.onLost = onLost; this.onFrame = onFrame;
    this.renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
    this.maxRatio = Math.min(this.quality === 'high' ? 2 : 1.5, window.devicePixelRatio || 1);
    this.ratio = this.maxRatio;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.shadowMap.enabled = this.quality !== 'low'; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.canvas = this.renderer.domElement; this.canvas.className = 'gl';
    this.canvas.setAttribute('tabindex', '0');
    this.camera = new THREE.PerspectiveCamera(46, 1, 1, 3000);
    this.cam = {yaw: 0, pitch: .3, dist: 200}; this.target = V3(); this.home = null;
    this.t = 0; this.playing = true; this.speed = 1; this.running = false; this.panes = [];
    this.shakeT = 0; this.visible = true; this.lost = false; this.raf = 0;
    this.stats = {frames: 0, ms: 0, fps: 0};
    this.bind();
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.stop(); if (this.onLost) this.onLost(); });
    this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
    this.onVis = () => { if (document.hidden) { snd.quiet(); this.pausedByHide = this.running; this.stop(); } else if (this.pausedByHide) { this.pausedByHide = false; this.start(); } };
    document.addEventListener('visibilitychange', this.onVis);
    if ('IntersectionObserver' in window) this.io = new IntersectionObserver(es => { this.visible = es[es.length - 1].isIntersecting; this.dirty = true; });
    if ('ResizeObserver' in window) this.ro = new ResizeObserver(() => this.resize());
  }
  get world() { return this.panes[0]?.world; }
  get inst() { return this.panes[0]?.inst; }
  get scn() { return this.panes[0]?.scn; }
  attach(el) {
    this.host = el; el.appendChild(this.canvas);
    if (this.ro) { this.ro.disconnect(); this.ro.observe(el); }
    if (this.io) { this.io.disconnect(); this.visible = true; this.io.observe(el); }
    this.resize();
  }
  resize() {
    if (!this.host) return;
    const w = this.host.clientWidth || 320, h = this.host.clientHeight || 320;
    this.W = w; this.H = h;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    if (this.composer) { this.composer.setPixelRatio(this.ratio); this.composer.setSize(w, h); }
    this.dirty = true;
  }
  /* list = [{scn, level, mode, ...}] ; one or two entries */
  load(list, {view} = {}) {
    this.unload();
    this.panes = list.map(opts => ({scn: opts.scn, opts}));
    this.t = 0;
    for (const p of this.panes) this.buildPane(p);
    this.resetCamera(view);
    this.dirty = true;
  }
  buildPane(p) {
    if (p.world) p.world.dispose();
    p.world = new World(this);
    /* two scenes side by side cost twice as much, so each one is built lighter */
    const pair = this.panes.length > 1;
    if (pair) p.world.quality = 'low';
    p.inst = p.scn.build(p.world, p.opts.level ?? p.scn.level.def, p.opts);
    if (pair && p.world.sun) p.world.sun.castShadow = false;
    p.inst.update(0, 0, 0);
    p.world.sync(0);
  }
  rebuild() { this.t = 0; for (const p of this.panes) this.buildPane(p); this.dirty = true; }
  unload() { for (const p of this.panes) p.world?.dispose(); this.panes = []; this.renderer.renderLists.dispose(); }
  resetCamera(view) {
    const p = this.panes[0]; if (!p) return;
    const v = view || p.inst.view || p.scn.view;
    this.home = v;
    this.cam = {yaw: v.yaw ?? 0, pitch: v.pitch ?? .28, dist: v.dist ?? 200};
    this.target.set(...(v.target || [0, 10, 0]));
    this.dirty = true;
  }
  /* smooth move to another viewpoint */
  fly(view, seconds = 1.6) {
    if (this.calm || seconds <= 0) { this.resetCamera(view); return; }
    const from = {...this.cam}, t0 = this.target.clone(), t1 = V3(...(view.target || [0, 10, 0]));
    this.flight = {from, t0, t1, to: view, k: 0, seconds};
    this.home = view;
  }
  zoom(f) { const v = this.home; if (!v) return; this.flight = null; this.cam.dist = clamp(this.cam.dist * f, v.min ?? v.dist * .25, v.max ?? v.dist * 2.6); this.dirty = true; }
  orbit(dx, dy) { if (!this.home) return; this.flight = null; this.cam.yaw -= dx; this.cam.pitch = clamp(this.cam.pitch + dy, this.home.minPitch ?? .02, 1.45); this.dirty = true; }
  bind() {
    const c = this.canvas, pts = new Map();
    let pinch = 0, lastTap = 0, down = null;
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); down = pts.size === 1 ? [e.clientX, e.clientY] : null; try { c.setPointerCapture(e.pointerId); } catch (_) {} pinch = 0; const now = performance.now(); if (now - lastTap < 280 && pts.size === 1) this.resetCamera(this.home); lastTap = now; });
    c.addEventListener('pointerup', e => {
      pts.delete(e.pointerId); pinch = 0;
      if (down && this.onTap && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) { const r = c.getBoundingClientRect(); this.onTap((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); }
      down = null;
    });
    c.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = 0; });
    c.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId);
      if (!p || !this.home) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) this.orbit(dx * .006, dy * .004);
      else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom(pinch / d); pinch = d; }
    });
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * .0012)); }, {passive: false});
    c.addEventListener('keydown', e => {
      const k = {ArrowLeft: () => this.orbit(-.12, 0), ArrowRight: () => this.orbit(.12, 0), ArrowUp: () => this.orbit(0, .08), ArrowDown: () => this.orbit(0, -.08), '+': () => this.zoom(.85), '=': () => this.zoom(.85), '-': () => this.zoom(1.18), '0': () => this.resetCamera(this.home)}[e.key];
      if (k) { e.preventDefault(); k(); }
    });
  }
  place(p) {
    const {yaw, pitch, dist} = this.cam, t = this.target;
    const cp = Math.cos(pitch), cam = this.camera;
    cam.position.set(t.x + Math.sin(yaw) * cp * dist, t.y + Math.sin(pitch) * dist, t.z + Math.cos(yaw) * cp * dist);
    const floor = (p.inst?.floor ? p.inst.floor(cam.position.x, cam.position.z) : 0) + 2.5;
    if (cam.position.y < floor) cam.position.y = floor;
    cam.lookAt(t);
    const s = this.calm || !this.effects ? 0 : p.world.shake;
    if (s > .001) {
      const k = this.shakeT * 17;
      cam.position.x += (noise(k, 1) - .5) * s * 2; cam.position.y += (noise(k, 7) - .5) * s * 1.6;
      cam.rotateZ((noise(k * .8, 13) - .5) * s * .03);
    }
    cam.updateMatrixWorld();
  }
  get duration() { return this.panes[0]?.scn.dur || 1; }
  advance(dt) {
    const dur = this.duration;
    this.t += dt;
    for (const p of this.panes) {
      p.world.shake = 0; p.world.flash = 0;
      p.inst.update(Math.min(this.t, dur), dt, this.t);
      p.world.step(dt);
    }
  }
  seek(t) {
    const target = clamp(t, 0, this.duration);
    if (!this.panes.length) return;
    this.seeking = true;
    if (target < this.t - 1e-6) this.rebuild();
    for (const p of this.panes) this.place(p);
    /* long timelines use bigger steps so a jump stays quick */
    const h = Math.max(1 / 20, this.duration / 900);
    while (this.t < target - 1e-6) { const d = Math.min(h, target - this.t); this.advance(d); for (const p of this.panes) for (const f of p.world.hooks) f(d, this.t); }
    this.seeking = false;
    this.advance(1e-4);
    this.dirty = true;
  }
  rects() {
    const n = this.panes.length, W = this.W, H = this.H;
    if (n < 2) return [[0, 0, W, H]];
    return H >= W ? [[0, H / 2, W, H / 2], [0, 0, W, H / 2]] : [[0, 0, W / 2, H], [W / 2, 0, W / 2, H]];
  }
  render() {
    const rects = this.rects(), R = this.renderer;
    this.panes.forEach((p, i) => {
      const [x, y, w, h] = rects[i], world = p.world;
      this.camera.aspect = w / h; this.camera.fov = w / h < 1 ? 58 : 46; this.camera.updateProjectionMatrix();
      world.sync(this.t);
      this.place(p);
      R.toneMappingExposure = world.exposure;
      if (this.panes.length > 1) { R.setScissorTest(true); R.setViewport(x, y, w, h); R.setScissor(x, y, w, h); R.render(world.scene, this.camera); }
      else {
        R.setScissorTest(false); R.setViewport(0, 0, this.W, this.H);
        if (world.bloom.strength > 0 && this.quality !== 'low') {
          if (!this.composer) this.makeComposer();
          this.renderPass.scene = world.scene;
          Object.assign(this.bloomPass, world.bloom);
          this.composer.render();
        } else R.render(world.scene, this.camera);
      }
    });
    if (this.afterRender) this.afterRender();
  }
  makeComposer() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: 4});
    this.composer = new EffectComposer(this.renderer, rt);
    this.renderPass = new RenderPass(new THREE.Scene(), this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), .6, .5, .9);
    this.composer.addPass(this.renderPass); this.composer.addPass(this.bloomPass); this.composer.addPass(new OutputPass());
    this.composer.setPixelRatio(this.ratio); this.composer.setSize(this.W, this.H);
  }
  /* lower the resolution before anything else if frames are slow (labels are HTML, so stay sharp) */
  adapt(ms) {
    const s = this.stats;
    s.frames++; s.ms += ms;
    if (s.frames < 40) return;
    const avg = s.ms / s.frames; s.fps = Math.round(1000 / avg); s.frames = 0; s.ms = 0;
    const want = avg > 40 ? Math.max(.7, this.ratio - .25) : avg < 19 ? Math.min(this.maxRatio, this.ratio + .25) : this.ratio;
    if (want !== this.ratio) { this.ratio = want; this.resize(); }
  }
  start() {
    if (this.running || this.lost) return;
    this.running = true;
    let last = performance.now();
    const loop = now => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const real = Math.max(0, (now - last) / 1000), dtReal = Math.min(.05, real); last = now;
      if (!this.panes.length) return;
      if (!this.visible) { snd.levels({}, 0); return; }
      if (this.flight) {
        const f = this.flight; f.k = Math.min(1, f.k + dtReal / f.seconds);
        const e = f.k * f.k * (3 - 2 * f.k);
        this.cam.yaw = f.from.yaw + ((f.to.yaw ?? 0) - f.from.yaw) * e;
        this.cam.pitch = f.from.pitch + ((f.to.pitch ?? .28) - f.from.pitch) * e;
        this.cam.dist = f.from.dist + ((f.to.dist ?? 200) - f.from.dist) * e;
        this.target.lerpVectors(f.t0, f.t1, e);
        this.dirty = true;
        if (f.k >= 1) this.flight = null;
      }
      if (this.playing) {
        const dt = dtReal * this.speed;
        this.shakeT += dt;
        this.advance(dt);
        for (const p of this.panes) for (const f of p.world.hooks) f(dt, this.t);
        snd.levels(this.panes[0].world.sound, this.t);
        this.render();
        if (this.onFrame) this.onFrame(Math.min(this.t, this.duration), this.duration);
        if (real > 0 && real < .5) this.adapt(real * 1000);
      } else {
        snd.levels({}, 0);
        if (this.dirty) { for (const p of this.panes) p.world.systems.forEach(s => s instanceof Puffs && s.update(0, this.camera)); this.render(); }
      }
      this.dirty = false;
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); snd.quiet(); }
  memory() { const m = this.renderer.info.memory; return {geometries: m.geometries, textures: m.textures, programs: this.renderer.info.programs?.length || 0}; }
  dispose() {
    this.stop(); this.unload();
    document.removeEventListener('visibilitychange', this.onVis);
    this.ro?.disconnect(); this.io?.disconnect();
    this.composer?.dispose(); this.composer = null;
    this.renderer.dispose(); this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
