/* 天灾 360: pages, the simulation window and routing. */
import {$, $$, esc, store, lang, setLang, T1, NB, P, DESC, toast, vibrate, LOCKED} from './util.js';
import {popWiki, popMap, popVideo, popImage, photos, closePop} from './popup.js';
import {Stage} from './sim/stage.js';
import {globeScene, lookAt} from './sim/globe.js';
import * as sound from './sim/sound.js';
import {SIMS} from './sim/index.js';
import {CATS, D, GOBAG} from '../data/content.js';

const BY = Object.fromEntries(D.map(d => [d.id, d]));
const THUMB = window.THUMBS || {};
const EVENTS = D.flatMap(d => d.events.map((e, k) => ({d, key: d.id + k, year: e[0], name: e[1], lat: e[2], lon: e[3], toll: e[4], wiki: e[5]}))).sort((a, b) => a.year - b.year);
const view = $('#view'), dlg = $('#sim');
const yr = y => y < -10000 ? T1(`${Math.round(-y / 1e6 * 10) / 10 * 100 / 100} 百万年前`.replace('.0 ', ' '), `${-y / 1e6} million years ago`) : String(y);
const colorOf = d => CATS[d.cat][2];

/* ---------- one 3D view shared by every page ---------- */
let S = null, noGL = false;
function stage() {
  if (S || noGL) return S;
  try { S = new Stage(); } catch (e) { noGL = true; }
  return S;
}
function release() { if (S) { S.onFrame = null; S.afterRender = null; S.detach(); } }
let run = 0;
/* load a scene into an element, showing a note while it is being built */
function mount(el, scn, opts, then) {
  const token = ++run;
  if (!stage()) { el.insertAdjacentHTML('afterbegin', `<img class="fallback" src="${THUMB[scn.id] || ''}" alt=""><p class="loading">${T1('此设备无法显示 3D。', 'This device cannot show 3D.')}</p>`); return; }
  release();
  let note = $('.loading', el);
  if (!note) { note = document.createElement('p'); note.className = 'loading over'; el.appendChild(note); }
  note.textContent = T1('正在生成 3D 场景…', 'Building the 3D scene…');
  setTimeout(() => {
    if (token !== run || !el.isConnected) return;
    try { S.attach(el); S.load(scn, opts); if (then) then(); }
    catch (e) { console.error(e); note.textContent = T1('3D 场景无法生成。', 'The 3D scene could not be built.'); return; }
    note.remove();
  }, 60);
}

/* ---------- home ---------- */
const card = d => `<button type="button" class="card" data-d="${d.id}" style="--c:${colorOf(d)}">${THUMB[d.id] ? `<img class="pic" src="${THUMB[d.id]}" alt="" loading="lazy">` : `<span class="pic emo">${d.icon}</span>`}<span class="tx"><b>${d.icon} ${NB(d.name)}</b><i>${esc(P(d.tag))}</i></span></button>`;
let heroId = 'tornado';
function home() {
  view.innerHTML = `<div class="page">
    <div class="herobox"><div class="stage" id="hero"></div>
      <div class="herocap"><span><b id="heroName"></b><span class="small muted">${T1('拖动可旋转，双指缩放', 'Drag to turn, pinch to zoom')}</span></span><button type="button" class="chip act" id="heroGo">${T1('进入模拟', 'Open it')} ›</button></div></div>
    <div class="scroller heropick">${['tornado', 'volcano', 'tsunami', 'earthquake', 'thunder', 'cyclone', 'wildfire', 'asteroid'].map(id => `<button type="button" class="chip${id === heroId ? ' on' : ''}" data-hero="${id}">${BY[id].icon} ${esc(P(BY[id].name))}</button>`).join('')}</div>
    <p class="lead">${T1(`${D.length} 种天灾，每一种都有可操作的 3D 模拟：调强度、看剖面、换视角。`, `${D.length} natural disasters, each with a 3D simulation you can steer: change the strength, look underground, switch views.`)}</p>
    ${Object.entries(CATS).map(([k, c]) => `<h2 class="sec"><span class="dot" style="--c:${c[2]}"></span> ${NB([c[0], c[1]])}</h2><div class="cards">${D.filter(d => d.cat === k).map(card).join('')}</div>`).join('')}
    <h2 class="sec">${T1('2025–2026 近期大灾', 'Big events of 2025–2026')}</h2>
    <div class="glist">${EVENTS.filter(e => e.year >= 2025).reverse().map(evCard).join('')}</div>
    <p class="note">${T1('说明：3D 场景是按科学原理制作的示意动画，不是物理计算或实景录像。大小、速度和时间为了看清楚而调整过。', 'The 3D scenes are illustrations built on the science, not physics calculations or real footage. Size, speed and timing are adjusted so you can see them.')}</p>
  </div>`;
  const hero = () => {
    const d = BY[heroId];
    $('#heroName').textContent = P(d.name);
    mount($('#hero'), SIMS[heroId], {level: SIMS[heroId].level.def, mode: 'real'}, () => { S.seek({volcano: 14, asteroid: 8, tornado: 17, tsunami: 12, earthquake: 8, thunder: 9.6, cyclone: 9, wildfire: 14}[heroId] || 10); S.cam.dist *= .92; });
  };
  $('#heroGo').onclick = () => openSim(heroId);
  $$('[data-hero]').forEach(b => b.onclick = () => { heroId = b.dataset.hero; $$('[data-hero]').forEach(x => x.classList.toggle('on', x === b)); hero(); });
  hero();
}

/* ---------- all disasters ---------- */
let F = {cat: '', q: ''};
function all() {
  view.innerHTML = `<div class="page"><h1>${T1('灾害图鉴', 'All disasters')}</h1>
    <div class="tools"><input id="q" type="search" placeholder="${T1('搜索：台风、volcano…', 'Search: flood, 台风…')}" value="${esc(F.q)}"></div>
    <div class="scroller filters">${[['', T1('全部', 'All')], ...Object.entries(CATS).map(([k, c]) => [k, lang() === 'en' ? c[1] : c[0]])].map(([k, n]) => `<button type="button" class="chip${F.cat === k ? ' on' : ''}" data-cat="${k}">${esc(n)}</button>`).join('')}</div>
    <div class="cards" id="list"></div></div>`;
  const draw = () => {
    const q = F.q.trim().toLowerCase();
    const list = D.filter(d => (!F.cat || d.cat === F.cat) && (!q || [d.name, d.tag, d.what].flat().join(' ').toLowerCase().includes(q)));
    $('#list').innerHTML = list.map(card).join('') || `<p class="muted">${T1('没有找到。', 'Nothing found.')}</p>`;
  };
  $('#q').oninput = e => { F.q = e.target.value; draw(); };
  $$('[data-cat]').forEach(b => b.onclick = () => { F.cat = b.dataset.cat; $$('[data-cat]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  draw();
}

/* ---------- map ---------- */
let mapType = '', mapSel = null;
function evCard(e) {
  return `<button type="button" class="gcard" data-ev="${e.key}" style="--c:${colorOf(e.d)}"><b>${e.d.icon} ${yr(e.year)} · ${NB(e.name)}</b><span>${esc(P(e.toll))}</span></button>`;
}
function eventDetail(e) {
  return `<div class="site on"><h4>${e.d.icon} ${yr(e.year)} · ${NB(e.name)}</h4><p class="small">${T1('影响', 'Impact')}：${esc(P(e.toll))}</p>
    <div class="chips"><button type="button" class="chip" data-wiki="${esc(e.wiki)}">📚 ${T1('维基百科', 'Wikipedia')}</button><button type="button" class="chip" data-osm="${e.key}">🗺️ ${T1('详细地图', 'Street map')}</button><button type="button" class="chip act" data-d="${e.d.id}">▶ ${T1('看模拟', 'Simulate')}</button></div></div>`;
}
function mapPage() {
  const list = EVENTS.filter(e => !mapType || e.d.id === mapType);
  view.innerHTML = `<div class="page"><h1>${T1('灾害地图', 'Disaster map')}</h1>
    <div class="scroller filters">${[`<button type="button" class="chip${mapType ? '' : ' on'}" data-mt="">${T1('全部', 'All')}</button>`, ...D.map(d => `<button type="button" class="chip${mapType === d.id ? ' on' : ''}" data-mt="${d.id}">${d.icon} ${esc(P(d.name))}</button>`)].join('')}</div>
    <div class="stage" id="gStage"></div>
    <p class="small muted">${T1('拖动转动地球，点圆点看事件。', 'Drag to spin the globe; tap a dot.')}</p>
    <div id="sel"></div>
    <div class="glist">${list.map(evCard).join('')}</div></div>`;
  $$('[data-mt]').forEach(b => b.onclick = () => { mapType = b.dataset.mt; mapSel = null; mapPage(); });
  const scn = globeScene(list.map(e => ({lat: e.lat, lon: e.lon, color: colorOf(e.d)})), document.documentElement.classList.contains('dark'));
  const choose = (i, turn) => {
    const e = list[i]; if (!e) return;
    mapSel = e.key; $('#sel').innerHTML = eventDetail(e);
    if (S && scn.select) { scn.select(i); if (turn) Object.assign(S.cam, lookAt(e.lat, e.lon)); S.dirty = true; }
  };
  mapPage.choose = key => { const i = list.findIndex(e => e.key === key); choose(i, true); view.scrollTo({top: 0, behavior: 'smooth'}); };
  mount($('#gStage'), scn, {level: 0}, () => {
    const c = S.canvas;
    let down = null;
    c.onpointerdown = ev => down = [ev.clientX, ev.clientY];
    c.onpointerup = ev => {
      if (!down || S.scn !== scn || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 8) return;
      const r = c.getBoundingClientRect(), i = scn.pick((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1, S.camera);
      if (i >= 0) { vibrate(8); choose(i); }
    };
    if (mapSel) { const i = list.findIndex(e => e.key === mapSel); if (i >= 0) choose(i, true); }
  });
}

/* ---------- history ---------- */
const RECORDS = [['1931', ['中国江淮大水', 'China floods'], '422,000–4,000,000'], ['1887', ['黄河决口', 'Yellow River flood'], '2,000,000'], ['1970', ['博拉气旋', 'Bhola cyclone'], '500,000'], ['2010', ['海地地震', 'Haiti earthquake'], '316,000'], ['1976', ['唐山大地震', 'Tangshan earthquake'], '300,000+'], ['526', ['安条克地震', 'Antioch earthquake'], '300,000'], ['1839', ['科林加气旋', 'Coringa cyclone'], '≈300,000'], ['1920', ['海原地震', 'Haiyuan earthquake'], '273,407']];
let histCat = '';
function history_() {
  const list = EVENTS.filter(e => !histCat || e.d.cat === histCat);
  const era = y => y < 1800 ? T1('1800 年以前', 'Before 1800') : y < 1900 ? '1800–1899' : y < 1950 ? '1900–1949' : y < 2000 ? '1950–1999' : y < 2020 ? '2000–2019' : T1('2020 至今', '2020 to now');
  let html = '', last = '';
  for (const e of [...list].reverse()) {
    const g = era(e.year);
    if (g !== last) { html += `<h3 class="era">${g}</h3>`; last = g; }
    html += `<div class="ev" style="--c:${colorOf(e.d)}"><span class="yr">${yr(e.year)}</span> <b>${e.d.icon} ${NB(e.name)}</b><p>${esc(P(e.toll))}</p><div class="chips"><button type="button" class="chip" data-wiki="${esc(e.wiki)}">📚 ${T1('详情', 'Read')}</button><button type="button" class="chip" data-d="${e.d.id}">▶ ${T1('模拟', 'Simulate')}</button></div></div>`;
  }
  view.innerHTML = `<div class="page"><h1>${T1('灾害历史', 'History')}</h1>
    <details class="records"><summary>${T1('记录上死亡最多的天灾（不含饥荒和瘟疫）', 'Deadliest on record (famines and epidemics excluded)')}</summary><table><tbody>${RECORDS.map(r => `<tr><td>${r[0]}</td><td>${NB(r[1])}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table><p class="src">${T1('数字来自维基百科列表（2026 年 12 月读取），古代数字出入很大。', 'Figures from Wikipedia’s list (read December 2026); old figures vary widely.')}</p></details>
    <div class="scroller filters">${[['', T1('全部', 'All')], ...Object.entries(CATS).map(([k, c]) => [k, lang() === 'en' ? c[1] : c[0]])].map(([k, n]) => `<button type="button" class="chip${histCat === k ? ' on' : ''}" data-hc="${k}">${esc(n)}</button>`).join('')}</div>
    <div class="etl">${html}</div></div>`;
  $$('[data-hc]').forEach(b => b.onclick = () => { histCat = b.dataset.hc; history_(); });
}

/* ---------- safety: go-bag, numbers, quiz ---------- */
let quiz = null;
function newQuiz() { quiz = {i: 0, score: 0, qs: [...D].sort(() => Math.random() - .5).slice(0, 8).map(d => ({d, order: [0, 1, 2].sort(() => Math.random() - .5)})), picked: null}; }
function quizDraw() {
  const box = $('#quiz');
  if (quiz.i >= quiz.qs.length) {
    const best = Math.max(store.get('best', 0), quiz.score); store.set('best', best);
    box.innerHTML = `<div class="site"><h4>${T1('得分', 'Score')} ${quiz.score} / ${quiz.qs.length}</h4><p class="small muted">${T1('最高分', 'Best')} ${best}</p><button type="button" class="chip act" id="again">${T1('再来一次', 'Play again')}</button></div>`;
    $('#again').onclick = () => { newQuiz(); quizDraw(); };
    return;
  }
  const {d, order} = quiz.qs[quiz.i], done = quiz.picked !== null;
  box.innerHTML = `<div class="site"><p class="small muted">${quiz.i + 1} / ${quiz.qs.length} · ${d.icon} ${esc(P(d.name))}</p><h4>${NB(d.quiz.q)}</h4>
    ${order.map(k => `<button type="button" class="opt${done && k === 0 ? ' right' : done && k === quiz.picked ? ' wrong' : ''}" data-opt="${k}">${done && k === 0 ? '✓ ' : done && k === quiz.picked ? '✗ ' : ''}${NB(d.quiz.a[k])}</button>`).join('')}
    ${done ? `<button type="button" class="chip act" id="next">${T1('下一题', 'Next')} ›</button>` : ''}</div>`;
  $$('[data-opt]', box).forEach(b => b.onclick = () => { if (quiz.picked !== null) return; quiz.picked = +b.dataset.opt; if (quiz.picked === 0) quiz.score++; vibrate(10); quizDraw(); });
  const n = $('#next'); if (n) n.onclick = () => { quiz.i++; quiz.picked = null; quizDraw(); };
}
function safety() {
  const have = new Set(store.get('bag', []));
  view.innerHTML = `<div class="page"><h1>${T1('防灾自救', 'Be ready')}</h1>
    <div class="callout" style="--c:#c4302b"><b>${T1('紧急电话', 'Emergency numbers')}</b>${T1('马来西亚 999 · 中国 110 / 119 / 120 · 欧盟 112 · 美国 911', 'Malaysia 999 · China 110 / 119 / 120 · EU 112 · USA 911')}</div>
    <h2 class="sec">${T1('应急包清单', 'Go-bag checklist')} <span class="muted small" id="bagN"></span></h2>
    <div class="bag">${GOBAG.map((g, i) => `<label class="bi"><input type="checkbox" data-bag="${i}" ${have.has(i) ? 'checked' : ''}><span>${g[2]} ${NB([g[0], g[1]])}</span></label>`).join('')}</div>
    <h2 class="sec">${T1('各种灾害怎么办', 'What to do, by disaster')}</h2>
    <div class="chips">${D.map(d => `<button type="button" class="chip" data-safe="${d.id}">${d.icon} ${esc(P(d.name))}</button>`).join('')}</div>
    <h2 class="sec">${T1('小测验', 'Quick quiz')}</h2><div id="quiz"></div>
    <p class="note">${T1('这里是一般常识。灾害发生时，以当地政府和气象、消防部门的指示为准。', 'This is general guidance. In a real event, follow your local authorities, weather service and fire service.')}</p></div>`;
  const count = () => $('#bagN').textContent = `${have.size} / ${GOBAG.length}`;
  $$('[data-bag]').forEach(c => c.onchange = () => { c.checked ? have.add(+c.dataset.bag) : have.delete(+c.dataset.bag); store.set('bag', [...have]); count(); if (have.size === GOBAG.length) toast(T1('应急包齐了！', 'Your go-bag is complete!')); });
  count();
  $$('[data-safe]').forEach(b => b.onclick = () => { tab = 'safe'; openSim(b.dataset.safe); });
  if (!quiz) newQuiz();
  quizDraw();
}

/* ---------- the simulation window ---------- */
let cur = null, tab = 'know', scrubbing = false;
const prefs = {level: {}, mode: {}};
const stageText = (scn, t) => { let s = scn.stages[0], i = 0; scn.stages.forEach((x, k) => { if (t >= x[0]) { s = x; i = k; } }); return [s, i]; };
function drawSim(id) {
  const d = BY[id], scn = SIMS[id];
  if (!d || !scn) return;
  cur = d;
  const level = prefs.level[id] ?? scn.level.def, mode = prefs.mode[id] ?? (scn.modes ? scn.modes[0][0] : 'real');
  dlg.hidden = false;
  $('#sName').innerHTML = `${d.icon} ${NB(d.name)}`;
  $('#sWrap').innerHTML = `<div class="stage" id="sStage">
      <div id="labels"></div><div id="readout"></div>
      <div class="zoom"><button type="button" data-z="in" aria-label="${T1('放大', 'Zoom in')}">＋</button><button type="button" data-z="out" aria-label="${T1('缩小', 'Zoom out')}">－</button><button type="button" data-z="reset" aria-label="${T1('还原视角', 'Reset view')}">⟲</button><button type="button" data-z="full" aria-label="${T1('全屏', 'Full screen')}">⛶</button></div>
    </div>
    <p id="caption" aria-live="polite"></p>
    <div class="player"><button type="button" id="play" class="pbtn" aria-label="${T1('播放或暂停', 'Play or pause')}">⏸</button><button type="button" id="again2" class="pbtn" aria-label="${T1('重播', 'Replay')}">↻</button>
      <div class="track"><input type="range" id="seek" min="0" max="${scn.dur}" step="0.1" value="0" aria-label="${T1('进度', 'Timeline')}"><div class="ticks">${scn.stages.slice(1).map(s => `<i style="left:${s[0] / scn.dur * 100}%"></i>`).join('')}</div></div>
      <button type="button" id="speed" class="pbtn txt">1×</button></div>
    <div class="ctrls">
      ${scn.modes ? `<div class="seg" role="group">${scn.modes.map(m => `<button type="button" data-mode="${m[0]}" aria-pressed="${m[0] === mode}">${esc(T1(m[1], m[2]))}</button>`).join('')}</div>` : ''}
      <div class="scroller"><span class="lbl">${esc(P(scn.level.name))}</span>${scn.level.list.map((l, i) => `<button type="button" class="chip${i === level ? ' on' : ''}" data-level="${i}">${esc(Array.isArray(l) ? P(l) : l)}</button>`).join('')}</div>
    </div>`;
  info();
  $('#sInfo').scrollTop = 0;
  const host = $('#sStage');
  const cap = $('#caption'), seek = $('#seek'), play = $('#play');
  let lastStage = -1, lastRead = 0;
  const readouts = () => { if (!S.inst.read) return; $('#readout').innerHTML = S.inst.read(Math.min(S.t, scn.dur)).map(r => `<div><span>${esc(T1(r[0], r[1]))}</span><b>${esc(Array.isArray(r[2]) ? P(r[2]) : r[2])}</b></div>`).join(''); };
  const hud = (force) => {
    const t = Math.min(S.t, scn.dur), [s, i] = stageText(scn, t);
    if (i !== lastStage || force) { lastStage = i; cap.innerHTML = `<b>${i + 1}/${scn.stages.length}</b> ${esc(T1(s[1], s[2]))}${lang() === 'bi' ? `<span class="enp">${esc(s[2])}</span>` : ''}`; }
    if (!scrubbing) seek.value = t;
    play.textContent = S.playing ? '⏸' : '▶';
    const now = performance.now();
    if (force || now - lastRead > 250) { lastRead = now; readouts(); }
  };
  const labels = () => {
    const box = $('#labels'), list = S.world.labels;
    if (box.childElementCount !== list.length) box.innerHTML = list.map(l => `<span>${esc(P(l.text))}</span>`).join('');
    const w = host.clientWidth, h = host.clientHeight;
    list.forEach((l, i) => { const p = l.pos.clone().project(S.camera), el = box.children[i]; el.hidden = p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1; const half = el.offsetWidth / 2 + 4; el.style.transform = `translate(${Math.min(w - half, Math.max(half, (p.x + 1) / 2 * w))}px, ${(1 - p.y) / 2 * h}px) translate(-50%,-50%)`; });
  };
  const load = () => mount(host, scn, {level: prefs.level[id] ?? scn.level.def, mode: prefs.mode[id] ?? (scn.modes ? scn.modes[0][0] : 'real')}, () => {
    S.speed = +$('#speed').textContent.replace('×', '') || 1;
    S.onFrame = () => hud(false); S.afterRender = labels;
    lastStage = -1; hud(true);
  });
  play.onclick = () => { if (!S || !S.world) return; if (!S.playing && S.t >= scn.dur) S.restart(); else S.playing = !S.playing; S.dirty = true; hud(true); };
  $('#again2').onclick = () => { if (!S || !S.world) return; S.restart(); lastStage = -1; hud(true); };
  $('#speed').onclick = e => { const next = {'1×': '2×', '2×': '0.5×', '0.5×': '1×'}[e.target.textContent]; e.target.textContent = next; if (S) S.speed = parseFloat(next); };
  let seekT, was = true;
  seek.onpointerdown = () => { scrubbing = true; was = S && S.playing; if (S) S.playing = false; };
  seek.oninput = () => { clearTimeout(seekT); seekT = setTimeout(() => { if (!S || !S.world) return; S.seek(+seek.value); hud(true); }, 120); };
  seek.onchange = () => { clearTimeout(seekT); if (!S || !S.world) return; S.seek(+seek.value); S.playing = was; scrubbing = false; hud(true); };
  seek.onpointerup = () => { scrubbing = false; if (S) S.playing = was; };
  $$('[data-level]').forEach(b => b.onclick = () => { prefs.level[id] = +b.dataset.level; $$('[data-level]').forEach(x => x.classList.toggle('on', x === b)); load(); });
  $$('[data-mode]').forEach(b => b.onclick = () => { prefs.mode[id] = b.dataset.mode; $$('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); load(); });
  $$('[data-z]').forEach(b => b.onclick = () => { if (b.dataset.z === 'full') { dlg.classList.toggle('full'); setTimeout(() => S && S.resize(), 60); return; } if (!S || !S.home) return; if (b.dataset.z === 'in') S.zoom(.8); else if (b.dataset.z === 'out') S.zoom(1.25); else S.resetCamera(S.home); });
  load();
}
const list = items => `<ul>${items.map(x => `<li>${NB(x)}</li>`).join('')}</ul>`;
function info() {
  const d = cur, box = $('#sInfo');
  const tabs = [['know', '认识', 'About'], ['safe', '自救', 'Safety'], ['past', '记录', 'Records'], ['real', '对照实景', 'Real world']];
  const body = {
    know: () => `${DESC(d.what)}<h3>${T1('怎么形成', 'How it happens')}</h3><ol>${d.how.map(x => `<li>${NB(x)}</li>`).join('')}</ol><h3>${T1('预兆', 'Warning signs')}</h3>${list(d.warn)}
      <h3>${NB(d.scale.title)}</h3><table class="scale"><tbody>${d.scale.rows.map(r => `<tr><th>${esc(r[0])}</th><td>${NB(r[1])}</td></tr>`).join('')}</tbody></table>
      <h3>${T1('你知道吗', 'Did you know')}</h3>${d.facts.map(f => `<div class="callout">${NB(f)}</div>`).join('')}
      <p><button type="button" class="chip" data-wiki="${esc(d.wiki)}">📚 ${T1('维基百科全文', 'Full Wikipedia article')}</button></p>`,
    safe: () => [['before', '之前', 'Before'], ['during', '发生时', 'During'], ['after', '之后', 'After']].map(([k, zh, en]) => `<div class="safe ${k}"><h3>${T1(zh, en)}</h3>${list(d.safety[k])}</div>`).join('') + `<p class="note">${T1('以当地政府指示为准。', 'Follow your local authorities.')}</p>`,
    past: () => `<div class="glist">${EVENTS.filter(e => e.d === d).reverse().map(e => `<div class="ev" style="--c:${colorOf(d)}"><span class="yr">${yr(e.year)}</span> <b>${NB(e.name)}</b><p>${esc(P(e.toll))}</p><div class="chips"><button type="button" class="chip" data-wiki="${esc(e.wiki)}">📚 ${T1('详情', 'Read')}</button><button type="button" class="chip" data-osm="${e.key}">🗺️ ${T1('地图', 'Map')}</button></div></div>`).join('')}</div>`,
    real: () => `<p>${T1('把上面的模拟和真实照片、影像对照着看。', 'Compare the simulation above with real photographs and footage.')}</p>
      ${d.video ? `<p><button type="button" class="chip act" data-video="${d.video}">▶ ${T1('看讲解视频（YouTube）', 'Watch an explainer (YouTube)')}</button></p>` : ''}
      <h3>${T1('真实照片', 'Real photographs')}</h3><div id="photos" class="photos"></div>
      <div class="chips">${EVENTS.filter(e => e.d === d).slice(-4).reverse().map(e => `<button type="button" class="chip" data-wiki="${esc(e.wiki)}">${yr(e.year)} ${esc(P(e.name))}</button>`).join('')}</div>
      <div class="callout" style="--c:#c98a1c"><b>${T1('哪些是示意', 'What is illustration')}</b>${T1('3D 场景由程序手工搭建：建筑、树木和地形是虚构的；大小、速度、时间经过调整；气体、冲击波等看不见的东西用颜色画出来。它帮助理解过程，不能用来预测破坏程度。', 'The 3D scenes are built by hand in code: the buildings, trees and land are invented; size, speed and timing are adjusted; unseen things like gas or shockwaves are drawn in colour. They show how it works and cannot predict damage.')}</div>`
  };
  box.innerHTML = `<div class="tabs" role="tablist">${tabs.map(([k, zh, en]) => `<button type="button" role="tab" aria-selected="${tab === k}" data-tab="${k}">${T1(zh, en)}</button>`).join('')}</div><div class="tbody">${body[tab]()}</div>`;
  $$('[data-tab]', box).forEach(b => b.onclick = () => { tab = b.dataset.tab; info(); });
  if (tab === 'real') showPhotos(d);
}
function showPhotos(d) {
  const box = $('#photos');
  if (LOCKED) { box.innerHTML = `<p class="small muted">${T1('此预览页不能加载外部图片；安装后的应用或网页版可以显示。', 'This preview cannot load outside pictures. They show in the installed app or web address.')}</p>`; return; }
  box.innerHTML = `<p class="small muted">${T1('正在载入…', 'Loading…')}</p>`;
  photos(d.wiki).then(list => {
    if (cur !== d || !box.isConnected) return;
    if (!list.length) throw new Error('none');
    box.innerHTML = list.map((p, i) => `<button type="button" data-ph="${i}"><img src="${esc(p.src)}" alt="${esc(p.name)}" loading="lazy"></button>`).join('');
    $$('[data-ph]', box).forEach(b => b.onclick = () => { const p = list[+b.dataset.ph]; popImage(p.src, p.name, p.page); });
  }).catch(() => { if (box.isConnected) box.innerHTML = `<p class="small muted">${T1('照片暂时无法载入，请检查网络。', 'The photos could not be loaded. Check your connection.')}</p>`; });
}

/* ---------- routing ---------- */
const PAGES = {home, all, map: mapPage, history: history_, safety};
let basePath = null, opened = 0;
function openSim(id) { const h = '#/d/' + id; if (location.hash === h) return drawSim(id); opened++; location.hash = h; }
function closeSim() { if (opened > 0) { opened = 0; history.back(); } else location.hash = basePath || '#/all'; }
$('#sClose').onclick = closeSim;
function show(hash) {
  const p = hash.replace(/^#\//, ''), key = PAGES[p] ? p : 'home';
  basePath = hash; run++; release();
  PAGES[key]();
  view.scrollTop = 0;
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === key));
}
function route() {
  const parts = location.hash.replace(/^#\//, '').split('/');
  closePop();
  if (parts[0] === 'd' && BY[parts[1]]) {
    if (basePath === null) { basePath = '#/all'; view.innerHTML = ''; }
    run++; release(); drawSim(parts[1]); return;
  }
  const wasOpen = !dlg.hidden;
  if (wasOpen) { dlg.hidden = true; dlg.classList.remove('full'); opened = 0; cur = null; run++; release(); $('#sWrap').innerHTML = ''; tab = 'know'; }
  const hash = location.hash || '#/home';
  if (wasOpen && hash === basePath) { const top = view.scrollTop; show(hash); view.scrollTop = top; }
  else show(hash);
}
window.addEventListener('hashchange', route);
document.addEventListener('click', e => {
  const t = e.target.closest('[data-d],[data-wiki],[data-video],[data-osm],[data-ev]');
  if (!t) return;
  if (t.dataset.d) openSim(t.dataset.d);
  else if (t.dataset.wiki) popWiki(t.dataset.wiki, 'en', true);
  else if (t.dataset.video) popVideo(t.dataset.video, cur ? P(cur.name) : 'Video');
  else if (t.dataset.osm) { const ev = EVENTS.find(x => x.key === t.dataset.osm); popMap(ev.lat, ev.lon, 8, P(ev.name)); }
  else if (t.dataset.ev) {
    if (location.hash === '#/map') mapPage.choose(t.dataset.ev);
    else { mapSel = t.dataset.ev; mapType = ''; location.hash = '#/map'; }
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.hidden) closeSim(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) sound.quiet(); });

/* ---------- language, theme, sound ---------- */
function chrome_() {
  document.documentElement.lang = lang() === 'en' ? 'en' : 'zh-CN';
  $$('#langs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang())));
  $$('#nav span').forEach(s => s.textContent = T1(s.dataset.zh, s.dataset.en));
  $('.brand b').textContent = T1('天灾 360', 'Disaster 360');
  $('.brand small').textContent = lang() === 'zh' ? '3D 自然灾害百科' : lang() === 'en' ? '3D encyclopedia' : 'Natural Disaster 3D';
}
$$('#langs button').forEach(b => b.onclick = () => { setLang(b.dataset.lang); chrome_(); closePop(); if (!dlg.hidden && cur) drawSim(cur.id); else show(basePath); });
const setTheme = d => { document.documentElement.classList.toggle('dark', d); store.set('dark', d); };
$('#btnTheme').onclick = () => { setTheme(!document.documentElement.classList.contains('dark')); if (location.hash === '#/map' && dlg.hidden) mapPage(); };
$('#sSound').onclick = e => { const on = sound.setSound(!sound.soundOn()); e.currentTarget.textContent = on ? '🔊' : '🔇'; e.currentTarget.setAttribute('aria-pressed', String(on)); toast(on ? T1('声音开', 'Sound on') : T1('声音关', 'Sound off')); };
setTheme(store.get('dark', false));
if (THUMB.logo) { const l = $('#logo'); l.textContent = ''; l.style.backgroundImage = `url(${THUMB.logo})`; }
chrome_();
route();
window.__ready = true;
window.__stage = () => S;
window.__sims = {SIMS};
