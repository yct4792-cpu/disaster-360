/* The single boundary between a lesson and what is drawn.
   One replaceable render layer (3D canvas OR one SVG diagram), one status region, one state object.
   Controls live outside the layer, so a failed 3D start never leaves dead buttons or stacked messages. */
import {$, L, h, reducedMotion, store} from '../app/core.js';
import {drawDiagram, DIAGRAMS} from '../app/diagrams.js';

let Stage = null;          // Stage3D class, loaded on first use
let stage = null;          // the one instance
let glState = null;        // 'ok' | 'none'

export function webglAvailable() {
  try { const c = document.createElement('canvas'); const g = c.getContext('webgl2'); if (!g) return false; g.getExtension('WEBGL_lose_context')?.loseContext(); return true; }
  catch (e) { return false; }
}
export const stage3d = () => stage;
export function disposeStage() { if (stage) { try { stage.dispose(); } catch (e) {} stage = null; } }

const MSG = {
  build: ['正在生成 3D 场景…', 'Building the 3D scene…'],
  nogl: ['这台设备暂时无法显示 3D，已改用可操作的示意图。', '3D is not available here, so this is the interactive diagram.'],
  fail: ['3D 场景没有生成成功，已改用示意图。', 'The 3D scene could not be built, so this is the diagram.'],
  lost: ['3D 画面中断了，已改用示意图。课程进度已保留。', 'The 3D view was interrupted, so this is the diagram. Your place is kept.'],
  retry: ['重试 3D', 'Try 3D again']
};

export class Viewport {
  /* host: empty element. meta: {id, scenes:[scene modules], dur, stages} */
  constructor(host, {state, onTick, onState} = {}) {
    this.host = host; this.state = state; this.onTick = onTick; this.onState = onState;
    host.classList.add('vp');
    host.innerHTML = '<div class="vp-layer"></div><div class="vp-labels" aria-hidden="true"></div><div class="vp-status" role="status"></div>';
    this.layer = $('.vp-layer', host); this.labelBox = $('.vp-labels', host); this.status = $('.vp-status', host);
    this.token = 0; this.raf = 0; this.items = null; this.kind = null;
  }
  setStatus(msg, {retry = false, alert = false, busy = false} = {}) {
    const s = this.status;
    s.setAttribute('role', alert ? 'alert' : 'status');
    s.className = 'vp-status' + (msg ? ' show' : '') + (busy ? ' busy' : '') + (retry ? ' retry' : '');
    s.innerHTML = msg ? `<span>${L(msg)}</span>${retry ? `<button type="button" class="btn small">${L(MSG.retry)}</button>` : ''}` : '';
    if (retry) $('button', s).onclick = () => this.retry();
  }
  /* items = [{scn, level, mode}] for 3D; one or two panes */
  async load(items, {view} = {}) {
    const token = ++this.token;
    this.items = items; this.view = view;
    this.stopLoops();
    if (this.state.mode3d === '2d') return this.showDiagram(null);
    if (glState === null) glState = webglAvailable() ? 'ok' : 'none';
    if (glState === 'none') return this.showDiagram('nogl');
    this.setStatus(MSG.build, {busy: true});
    try {
      if (!Stage) ({Stage3D: Stage} = await import('./stage3d.js'));
      await new Promise(r => setTimeout(r, 30));
      if (token !== this.token || !this.host.isConnected) return;
      if (!stage) stage = new Stage({quality: store.get('quality', 'auto'), calm: reducedMotion()});
      stage.calm = reducedMotion();
      stage.effects = !!store.get('effects', false);
      stage.onLost = () => { this.fail('lost'); };
      stage.attach(this.layerFor('3d'));
      stage.load(items, {view});
      if (this.state.time > 0.01) stage.seek(this.state.time);
      stage.speed = this.state.speed;
      stage.onTap = null;
      stage.playing = !this.state.paused;
      stage.onFrame = (t, dur) => { this.state.time = t; if (t >= dur && stage.playing) { stage.playing = false; this.state.paused = true; } this.tick(); };
      stage.afterRender = () => this.placeLabels();
      stage.render();
      stage.start();
      this.kind = '3d';
      this.setStatus(null);
      this.tick(true);
      this.onState?.();
    } catch (e) {
      console.warn('3D scene failed', e);
      if (token === this.token) this.fail(stage ? 'fail' : 'nogl');
    }
  }
  layerFor(kind) {
    if (this.kind !== kind) { this.layer.innerHTML = ''; this.labelBox.innerHTML = ''; this.kind = kind; }
    this.layer.className = 'vp-layer ' + (kind === '3d' ? 'gl3d' : 'flat');
    this.host.classList.toggle('is2d', kind === '2d');
    return this.layer;
  }
  fail(why) {
    this.stopLoops();
    disposeStage();
    this.kind = null;
    this.showDiagram(why);
  }
  retry() {
    glState = null; disposeStage(); this.kind = null;
    this.state.mode3d = '3d';
    this.load(this.items, {view: this.view});
  }
  showDiagram(why) {
    this.stopLoops();
    const el = this.layerFor('2d');
    el.innerHTML = '';
    this.svgBox = h('<div class="diagram" tabindex="0"></div>'); el.appendChild(this.svgBox);
    this.draw();
    this.setStatus(why ? MSG[why] : null, {retry: !!why, alert: !!why});
    let last = performance.now(), drawn = 0;
    const loop = now => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      if (this.state.paused || document.hidden) return;
      const dur = this.dur;
      this.state.time = Math.min(dur, this.state.time + dt * this.state.speed);
      if (this.state.time >= dur) this.state.paused = true;
      if (now - drawn > 90 || this.state.paused) { drawn = now; this.draw(); this.tick(); }
    };
    this.raf = requestAnimationFrame(loop);
    this.tick(true);
    this.onState?.();
  }
  get scn() { return this.items?.[0]?.scn; }
  get dur() { return this.scn?.dur || 30; }
  draw() {
    if (this.kind !== '2d' || !this.svgBox) return;
    const own = this.items?.[0]?.draw2d || this.scn?.draw2d;
    const id = this.state.id, p = this.state.time / this.dur, lv = this.items?.[0]?.level ?? 0;
    this.svgBox.innerHTML = own ? own(this.state.dview, this.state.time, this.items) : drawDiagram(id, this.state.dview, p, lv);
  }
  diagramViews() { return this.items?.[0]?.views2d || this.scn?.views2d || (DIAGRAMS[this.state.id] || DIAGRAMS.generic).views; }
  placeLabels() {
    if (this.kind !== '3d' || !stage?.world) return;
    if (stage.panes.length > 1) {
      /* side by side: just name each half */
      const box = this.labelBox, rects = stage.rects();
      if (this.labelFor !== stage.world) { this.labelFor = stage.world; box.innerHTML = stage.panes.map((p, i) => `<span class="pane">${L(this.items?.[i]?.title || '')}</span>`).join(''); }
      rects.forEach(([x, y, w, hh], i) => { if (box.children[i]) box.children[i].style.transform = `translate(${x + 6}px, ${stage.H - y - hh + 6}px)`; });
      return;
    }
    const box = this.labelBox, list = stage.world.labels.filter(l => l.text);
    if (box.childElementCount !== list.length || this.labelFor !== stage.world) { this.labelFor = stage.world; box.innerHTML = list.map(l => `<span class="${l.cls || ''}">${L(l.text)}</span>`).join(''); }
    const w = this.host.clientWidth, hh = this.host.clientHeight;
    list.forEach((l, i) => { const p = l.pos.clone().project(stage.camera), el = box.children[i]; el.hidden = l.hidden || p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05; const half = el.offsetWidth / 2 + 4; el.style.transform = `translate(${Math.min(w - half, Math.max(half, (p.x + 1) / 2 * w))}px, ${(1 - p.y) / 2 * hh}px) translate(-50%,-50%)`; });
  }
  tick(force) { this.onTick?.(force); }
  readout() {
    if (this.kind === '3d' && stage?.inst?.read) return stage.inst.read(Math.min(stage.t, this.dur));
    return null;
  }
  setPaused(v) {
    if (!v && this.state.time >= this.dur - .05) return this.replay();
    this.state.paused = v;
    if (this.kind === '3d' && stage) { stage.playing = !v; stage.dirty = true; }
    this.tick(true);
  }
  replay() {
    this.state.time = 0; this.state.paused = false;
    if (this.kind === '3d' && stage) { stage.rebuild(); stage.playing = true; }
    else this.draw();
    this.tick(true);
  }
  seek(t) {
    this.state.time = Math.max(0, Math.min(this.dur, t));
    if (this.kind === '3d' && stage) { stage.seek(this.state.time); stage.render(); }
    else this.draw();
    this.tick(true);
  }
  setSpeed(v) { this.state.speed = v; if (stage) stage.speed = v; }
  setDiagramView(i) { this.state.dview = i; this.draw(); this.tick(true); }
  zoom(f) { stage?.zoom(f); }
  orbit(dx, dy) { stage?.orbit(dx, dy); }
  flyTo(view, sec) { if (this.kind === '3d' && stage) stage.fly(view, sec); }
  onTap(fn) { if (stage) stage.onTap = fn; }
  get camera() { return stage?.camera; }
  resetView() { stage?.resetCamera(stage.home); }
  stopLoops() {
    cancelAnimationFrame(this.raf); this.raf = 0;
    if (stage) { stage.stop(); stage.onFrame = null; stage.afterRender = null; }
  }
  /* leave the lesson: stop loops and release the scene (the renderer itself is kept and reused) */
  destroy() {
    this.token++;
    this.stopLoops();
    if (stage) { stage.unload(); stage.canvas.remove(); stage.onTap = null; }
    this.host.innerHTML = '';
  }
}
export const glStatus = () => glState;
/* diagnostics used by the tests and the performance report; reads only */
if (typeof window !== 'undefined') window.__d360 = {info: () => stage ? {quality: stage.quality, ratio: stage.ratio, fps: stage.stats.fps, panes: stage.panes.length, calls: stage.renderer.info.render.calls, triangles: stage.renderer.info.render.triangles, ...stage.memory()} : null};
export const _resetGl = () => { glState = null; disposeStage(); };
