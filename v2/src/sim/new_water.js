/* Added lessons about water and coasts: rip currents, glacial lake outburst floods, coastal erosion and marine heatwaves. */
import * as THREE from 'three';
import {V3, TAU, clamp, lerp, smooth, noise, col, rockTex} from './core.js';
import {std, patchy, scatter, town, section} from './scenery.js';
import {house} from './props.js';
import {lineChart} from '../app/chart.js';

const series = (dur, fn, n = 90) => Array.from({length: n + 1}, (_, i) => [i / n * dur, fn(i / n * dur)]);
const person = (color = '#ff7a1a') => { const g = new THREE.Group(); const head = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), std({color: '#e0ac86'})); head.position.y = 1.6; const vest = new THREE.Mesh(new THREE.CylinderGeometry(1.1, .9, 1.6, 10), std({color})); vest.position.y = .3; g.add(head, vest); return g; };

/* ================= rip current ================= */
const WAVES = [.6, 1.1, 1.8];               // wave height (m)
const OUT = [.4, .9, 1.6];                  // speed in the rip (m/s)
/* a smooth circulation: onshore over the sandbars, along the beach toward the gap, out through it (z < 0 is sea) */
export const flowAt = (x, z, L) => {
  const zone = smooth(-92, -60, z) * (1 - smooth(-6, 0, z)), jet = Math.exp(-((x / 11) ** 2)), sp = OUT[L];
  const out = jet * sp * smooth(-118, -80, z) * (1 - smooth(-5, 0, z));
  const onshore = (1 - jet) * Math.exp(-(((Math.abs(x) - 45) / 30) ** 2)) * sp * .45 * zone;
  const feeder = -Math.sign(x) * smooth(3, 14, Math.abs(x)) * (1 - smooth(36, 70, Math.abs(x))) * Math.exp(-(((z + 14) / 12) ** 2)) * sp * .7;
  const headSpread = Math.sign(x) * Math.exp(-(((z + 104) / 16) ** 2)) * Math.exp(-((x / 40) ** 2)) * sp * .5;
  return [feeder + headSpread, -out + onshore];
};
/* what happens to a swimmer: fighting straight back fails in the jet; swimming along the beach gets out of it */
export function swimmer(L, plan, seconds) {
  let x = 2, z = -22, drift = 0;
  for (let t = 0; t < seconds; t += .25) {
    const [u, v] = flowAt(x, z, L);
    let su = 0, sv = 0;
    if (t > 8) {
      if (plan === 'fight') sv = .8 * Math.max(.25, 1 - (t - 8) / 40);        // tiring
      else if (plan === 'side') { if (Math.abs(x) < 30) su = .7; else sv = .5; }
    }
    x += (u + su) * .25 * 2.2; z = Math.min(-3, z + (v + sv) * .25 * 2.2);
    drift = Math.max(drift, -z);
  }
  return {x, z, out: -z, drift};
}
const planOf = item => item?.plan || 'side';
export const rip = {
  id: 'rip', dur: 40, view: {yaw: 0, pitch: .78, dist: 200, target: [0, 0, -38], min: 70, max: 420},
  level: {name: ['浪高', 'Waves'], def: 1, list: [['0.6 米', '0.6 m'], ['1.1 米', '1.1 m'], ['1.8 米', '1.8 m']]},
  options: [{key: 'plan', name: ['游泳者选择', 'The swimmer'], def: 'side', list: [['side', '顺着海岸游出离岸流', 'Swims along the beach'], ['fight', '拼命直游回岸', 'Fights straight back'], ['float', '漂浮呼救', 'Floats and waves']]}],
  stages: [[0, '浪冲上沙洲。深色、浪花少的缺口往往就是离岸流。', 'Waves break on sandbars. A darker gap with fewer breaking waves is often a rip.'],
    [8, '水要回海里，集中从缺口冲出去。橙色浮标显示流向。', 'The water heading back out squeezes through the gap. Orange floats show the flow.'],
    [18, '直接逆流很累。离岸流通常很窄，横着游能出去。', 'Swimming straight against it is exhausting. A rip is usually narrow, so swimming sideways gets you out.'],
    [30, '游不动就漂浮、挥手呼救。只在有救生员的海滩下水。', 'If you cannot, float and wave for help. Swim only where lifeguards are on duty.']],
  build(w, L, o) {
    const r = w.r, plan = planOf(o);
    w.env({fog: .0007, cover: .25, shadow: 150, sunPos: [.4, .7, .5], top: '#3c80c8', horizon: '#d2e6f2'});
    const sand = patchy('#e0c992', '#ecdcae', '#c9b183', .08), grass = patchy('#5f8a3c', '#788f48', '#9a8d60', .03);
    const bed = (x, z) => z < 0 ? -2 - smooth(0, 120, -z) * 7 + 2.3 * Math.exp(-(((z + 44) / 13) ** 2)) * smooth(9, 22, Math.abs(x)) : -1 + smooth(0, 14, z) * 2.4 + smooth(40, 160, z) * 10;
    w.terrain({size: 700, seg: w.quality === 'low' ? 160 : 230, height: bed, color: (x, z) => z < 26 ? sand(x, z) : grass(x, z), repeat: 60});
    const water = w.water({size: 700, seg: 220, level: 0, amp: WAVES[L] * .45, deep: '#146a8c', shallow: '#62c3ba', opacity: .74});
    water.userData.u.shoreZ.value = -4;
    w.forest(scatter(110, r, {x0: -130, x1: 130, z0: 30, z1: 90, gap: 6, height: bed}), 'palm');
    const tower = new THREE.Group(); const hut = new THREE.Mesh(new THREE.BoxGeometry(7, 4, 5), std({color: '#d9372b'})); hut.position.y = 9;
    for (const [a, b] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 7, 8), std({color: '#e8e2d4'})); leg.position.set(a, 3.5, b); tower.add(leg); }
    tower.add(hut); tower.position.set(48, bed(48, 15), 15); w.add(tower);
    const foam = w.puffs(700);
    const n = 90, floats = new THREE.InstancedMesh(new THREE.SphereGeometry(1.15, 10, 8), new THREE.MeshBasicMaterial({color: col('#ff7a1a'), toneMapped: false}), n);
    floats.frustumCulled = false; w.add(floats);
    const start = Array.from({length: n}, () => [r.range(-55, 55), r.range(-90, -6)]);
    let fp = start.map(p => p.slice()), lastT = 0;
    const m4 = new THREE.Matrix4(), swim = person('#ffd400'); w.add(swim);
    w.label(V3(0, 16, -80), ['离岸流缺口：浪花少、颜色深', 'Rip gap: darker, fewer waves']); w.label(V3(-46, 9, -44), ['沙洲：浪在这里破碎', 'Sandbar: waves break'], 'small'); w.label(V3(48, 22, 15), ['救生员', 'Lifeguard'], 'small');
    const swimLabel = w.label(V3(0, 0, 0), ['游泳者', 'Swimmer'], 'street');
    let acc = 0;
    return {
      update(t, dt, raw) {
        if (t < lastT) fp = start.map(p => p.slice());
        const step = t - lastT; lastT = t;
        for (let i = 0; i < n; i++) {
          const p = fp[i], [u, v] = flowAt(p[0], p[1], L);
          p[0] += u * step * 2.2; p[1] += v * step * 2.2;
          if (p[1] < -112 || p[1] > -3 || Math.abs(p[0]) > 70) { p[0] = start[i][0] * 1.0; p[1] = -8 - (i % 9) * 2; }
          m4.makeTranslation(p[0], .9, p[1]); floats.setMatrixAt(i, m4);
        }
        floats.instanceMatrix.needsUpdate = true;
        const s = swimmer(L, plan, t);
        swim.position.set(s.x, .2 + Math.sin((raw || t) * 3) * .25, s.z); swim.scale.setScalar(1.5); swimLabel.pos.set(s.x, 8, s.z);
        if (dt) { acc += dt; while (acc > .03) { acc -= .03; const x = r.range(-110, 110); if (Math.abs(x) < 15) continue; foam.emit({x, y: .5, z: -44 + r.range(-7, 7), vz: r.range(5, 10), life: 1.6, s0: 2.5, s1: 6, a: .3 + WAVES[L] * .25, color: col('#ffffff'), ground: -2}); } }
        w.sound = {water: .5 + WAVES[L] * .2, wind: .2};
      },
      read: t => { const s = swimmer(L, plan, t); return [['缺口流速（模型）', 'Rip speed (model)', `${OUT[L].toFixed(1)} m/s`], ['游泳者离岸', 'Swimmer from shore', `${Math.round(s.out)} m`], ['在急流里吗', 'In the fast water?', Math.abs(s.x) < 12 && s.out > 8 ? ['是', 'yes'] : ['否', 'no']]]; }
    };
  },
  chart: (t, item) => { const L = item.level ?? 1; const data = p => series(40, s => swimmer(L, p, s).out, 60); return lineChart({series: [{name: ['横着游', 'Sideways'], color: '#1e7a46', data: data('side')}, {name: ['直游', 'Straight'], color: '#d9551f', data: data('fight')}, {name: ['漂浮', 'Float'], color: '#1f6fb2', data: data('float'), dash: true}], t, xmax: 40, unit: 'm', xLabel: ['秒', 'seconds'], label: ['三种做法离岸距离', 'Distance from shore for three choices']}); }
};

/* ================= glacial lake outburst flood ================= */
const BREACH = [8, 18, 34];                 // final breach width (m)
const AREA = 120000, H0 = 24;               // lake surface (m²) and water depth above the breach floor (m)
export function breach(L) {
  const out = []; let h = H0, q = 0; const dt = 2;
  for (let t = 0; t <= 1800; t += dt) {
    const b = BREACH[L] * Math.min(1, Math.max(0, t - 120) / 420);
    q = 1.7 * b * Math.pow(Math.max(0, h), 1.5);                // weir flow through the gap
    q = Math.min(q, h * AREA / dt);
    out.push({t, h, q, b, volume: h * AREA});
    h = Math.max(0, h - q * dt / AREA);
  }
  return out;
}
const lakes = {};
const lakeFor = L => lakes[L] || (lakes[L] = breach(L));
const GDUR = 40, lakeAt = (L, t) => { const s = lakeFor(L); return s[Math.min(s.length - 1, Math.round(t / GDUR * (s.length - 1)))]; };
const glofH = (x, z) => {
  const d = Math.abs(x - Math.sin(z / 60) * 10 * smooth(-60, -20, z));
  let y = z < -150 ? 36 + smooth(-150, -300, z) * 58 : z < -60 ? 36 : 36 - (z + 60) * .13;
  y += smooth(14, 62, d) * (30 + noise(x * .018 + 5, z * .018) * 34) + (noise(x * .04, z * .04) - .5) * 5;
  if (z > -70 && z < -56) y = Math.max(y, 52 - smooth(0, 6, Math.abs(z + 63)) * 6 - (Math.abs(x) < 7 ? 10 : 0));   // moraine dam
  return y;
};
export const glof = {
  id: 'glof', dur: GDUR, view: {yaw: .36, pitch: .56, dist: 265, target: [0, 36, -20]},
  level: {name: ['缺口大小', 'Breach size'], def: 1, list: [['小', 'Small'], ['中', 'Medium'], ['大', 'Large']]},
  stages: [[0, '冰川融水在松散的冰碛坝后面积成湖。', 'Meltwater collects in a lake behind a dam of loose glacial rubble.'],
    [3, '冰崩、大雨或渗水让坝体出现缺口。', 'An ice fall, heavy rain or seepage opens a gap in the dam.'],
    [9, '缺口越冲越大，湖水迅速涌出，带着石块和泥沙。', 'The gap erodes wider and the lake pours out, carrying rock and mud.'],
    [26, '洪水可以传到很远的下游。监测和预警能争取撤离时间。', 'The flood can travel far downstream. Monitoring and warnings buy time to move.']],
  build(w, L) {
    const r = w.r;
    w.env({fog: .0008, cover: .3, shadow: 200, sunPos: [.45, .65, .4], top: '#3a72b8', horizon: '#d6e6f2'});
    const snow = col('#eef3f7'), rock = patchy('#6f685f', '#827a6e', '#575048', .05), grass = patchy('#5b7442', '#6f8750', '#8b8560', .03);
    w.terrain({size: 800, seg: w.quality === 'low' ? 180 : 250, height: glofH, color: (x, z, h) => h > 76 + noise(x * .08, z * .08) * 14 ? snow.clone() : (z < -40 || h > 52) ? rock(x, z) : grass(x, z), repeat: 70, normal: 1.1});
    const ice = new THREE.Mesh(new THREE.BoxGeometry(46, 12, 90), std({color: '#d5ecf7', roughness: .3, metalness: .05})); ice.position.set(0, 46, -185); ice.rotation.x = .2; w.add(ice);
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(64, 88), std({color: '#3fb3c4', roughness: .08, metalness: .2, transparent: true, opacity: .93})); lake.rotation.x = -Math.PI / 2; w.add(lake);
    const n = 150, across = 8, geo = new THREE.BufferGeometry(), pos = new Float32Array((n + 1) * (across + 1) * 3), idx = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < across; j++) { const a = i * (across + 1) + j; idx.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
    const flood = new THREE.Mesh(geo, std({color: '#8b8268', roughness: .3, metalness: .12})); flood.frustumCulled = false; w.add(flood);
    const vx = Math.sin(120 / 60) * 10;
    town(w, scatter(14, r, {x0: vx - 34, x1: vx + 34, z0: 100, z1: 150, gap: 11, height: glofH, ok: (x, z) => Math.abs(x - Math.sin(z / 60) * 10) > 11}).map(p => ({x: p.x, z: p.z})), {height: glofH});
    w.forest(scatter(w.quality === 'low' ? 200 : 360, r, {x0: -130, x1: 130, z0: -20, z1: 250, gap: 6, height: glofH, ok: (x, z) => Math.abs(x - Math.sin(z / 60) * 10) > 38}), 'pine');
    const spray = w.puffs(500);
    w.label(V3(0, 78, -180), ['冰川', 'Glacier'], 'small'); w.label(V3(0, 58, -105), ['冰湖', 'Glacial lake']); w.label(V3(16, 62, -63), ['冰碛坝', 'Moraine dam']); w.label(V3(vx, glofH(vx, 120) + 30, 125), ['下游村庄', 'Village downstream']);
    let acc = 0;
    return {
      floor: glofH,
      update(t, dt, raw) {
        const s = lakeAt(L, t), tt = raw || t;
        const level = 37 + s.h / H0 * 10.5;
        lake.position.set(0, level, -107);
        const start = GDUR * 120 / 1800, front = t < start ? -63 : Math.min(250, -63 + (t - start) * (11 + L * 4));
        const depth = Math.min(11, Math.pow(s.q, .4) * .35), tail = Math.min(11, Math.pow(Math.max(...lakeFor(L).map(f => f.q)), .4) * .35);
        for (let i = 0; i <= n; i++) {
          const z = lerp(-66, 250, i / n), wet = z <= front, here = wet ? Math.max(1.4, lerp(tail, depth, smooth(-66, 40, -z)) * smooth(0, 24, front - z)) : 0;
          const cx = Math.sin(z / 60) * 10 * smooth(-60, -20, z), floorY = glofH(cx, z), half = 5 + here * 1.9;
          for (let j = 0; j <= across; j++) {
            const k = (i * (across + 1) + j) * 3, u = j / across * 2 - 1;
            pos[k] = cx + u * half; pos[k + 1] = wet && s.q > 1 ? floorY + here + (w.stage.calm ? 0 : Math.sin(z * .25 - tt * 6 + u * 2) * .4) : floorY - 4; pos[k + 2] = z;
          }
        }
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
        if (dt && s.q > 40) { acc += dt; while (acc > .03) { acc -= .03; const z = r() < .5 ? -60 + r.range(0, 8) : Math.min(front, 240) - r.range(0, 6), cx = Math.sin(z / 60) * 10 * smooth(-60, -20, z); spray.emit({x: cx + r.range(-6, 6), y: glofH(cx, z) + r.range(2, 9), z, vx: r.range(-3, 3), vy: r.range(3, 9), vz: r.range(4, 12), g: 14, life: .9, s0: 2, s1: 6, a: .65, color: col('#e4e4da'), ground: -10}); } }
        w.sound = {water: clamp(s.q / 400), rumble: s.q > 200 ? .6 : 0};
      },
      read: t => { const s = lakeAt(L, t); return [['模型时间', 'Model time', [`${Math.round(s.t / 60)} 分钟`, `${Math.round(s.t / 60)} min`]], ['缺口宽度', 'Gap width', `${Math.round(s.b)} m`], ['出水量', 'Outflow', `${Math.round(s.q).toLocaleString('en-US')} m³/s`], ['湖里剩下', 'Water left in lake', `${Math.round(s.volume / (H0 * AREA) * 100)}%`]]; }
    };
  },
  chart: (t, item) => { const L = item.level ?? 1; return lineChart({series: [{name: ['出水量 m³/s', 'Outflow m³/s'], color: '#1f6fb2', data: lakeFor(L).filter((f, i) => i % 10 === 0).map(f => [f.t / 60, f.q])}], t: t / GDUR * 30, xmax: 30, xLabel: ['分钟（模型）', 'model minutes'], label: ['湖水流出量', 'Outflow from the lake']}); }
};

/* ================= coastal erosion ================= */
const RATE = [.35, .8, 1.5];                // metres of cliff lost a year with no protection
const SHIELD = {none: 1, mangrove: .4, wall: .12};
const YEARS = 30, years = t => t / 36 * YEARS;
const retreat = (y, L, guard) => RATE[L] * SHIELD[guard] * y;
const guardOf = item => item?.guard || 'none';
export const erosion = {
  id: 'erosion', dur: 36, view: {yaw: 2.6, pitch: .2, dist: 140, target: [0, 8, 6]},
  level: {name: ['海浪能量', 'Wave energy'], def: 1, list: [['较小', 'Low'], ['中等', 'Medium'], ['很强', 'High']]},
  options: [{key: 'guard', name: ['岸边保护', 'Protection'], def: 'none', list: [['none', '没有', 'None'], ['mangrove', '红树林', 'Mangroves'], ['wall', '石堤', 'Rock wall']]}],
  stages: [[0, '海浪一下一下拍打海崖脚下。', 'Waves pound the foot of the cliff, again and again.'],
    [8, '崖脚被掏空，上面的土石失去支撑。', 'The foot is hollowed out and the ground above loses its support.'],
    [16, '土石塌落，海岸线向陆地后退。', 'Blocks collapse and the shoreline moves inland.'],
    [28, '红树林能消减浪能；石堤能挡住这里，但可能影响旁边的海岸。', 'Mangroves take energy out of waves. A wall protects this spot but can affect the coast next to it.']],
  build(w, L, o) {
    const r = w.r, guard = guardOf(o);
    w.env({fog: .0008, cover: .45, shadow: 160, sunPos: [-.4, .6, -.6], hemi: 1.6});
    w.water({size: 700, seg: 240, level: 0, amp: [.35, .7, 1.2][L] * (guard === 'mangrove' ? .55 : 1), deep: '#155a78', shallow: '#4fa0a0', opacity: .9});
    w.terrain({size: 700, seg: 90, height: (x, z) => z < 0 ? -3 - smooth(0, 80, -z) * 8 : -6, color: patchy('#c9b283', '#d8c393', '#a89272', .05)});
    /* the land: slabs across the beach, each pushed back as the cliff is eaten */
    const soil = std({color: '#a97c50', roughness: 1}), dark = std({color: '#8a603c', roughness: 1}), top = std({color: '#5f8a3f', roughness: 1});
    const slabs = Array.from({length: 26}, (_, i) => {
      const x = -130 + i * 10, g = new THREE.Group(), wob = .7 + noise(i * .6, 3) * .6;
      const low = new THREE.Mesh(new THREE.BoxGeometry(10.2, 8, 120), dark), high = new THREE.Mesh(new THREE.BoxGeometry(10.2, 9, 120), soil), cap = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1, 120), top);
      low.position.set(0, 2, 60); high.position.set(0, 10.5, 60); cap.position.set(0, 15.5, 60);
      for (const m of [low, high, cap]) { m.castShadow = m.receiveShadow = true; g.add(m); }
      g.position.x = x; w.add(g); return {g, low, wob, x};
    });
    const h = house(r, {w: 11, d: 9, h: 6}); h.position.set(2, 16, 24); w.add(h);
    w.forest(scatter(90, r, {x0: -120, x1: 120, z0: 46, z1: 110, gap: 6, height: () => 16, ok: x => Math.abs(x) > 12 || true}), 'broad');
    if (guard === 'mangrove') w.forest(scatter(w.quality === 'low' ? 160 : 280, r, {x0: -125, x1: 125, z0: -30, z1: -4, gap: 3.6, height: () => -1.2, s: [.35, .6]}), 'broad');
    if (guard === 'wall') { const rm = std({map: rockTex(), color: '#8d8a86', roughness: 1, flatShading: true}), geo = new THREE.DodecahedronGeometry(2.6); for (let i = 0; i < 130; i++) { const m = new THREE.Mesh(geo, rm); m.position.set(-130 + (i % 65) * 4 + r.range(-1, 1), i < 65 ? 0 : 2.6, -5 + (i < 65 ? 0 : 2.4) + r.range(-.8, .8)); m.rotation.set(r() * 6, r() * 6, r() * 6); m.castShadow = true; w.add(m); } }
    const debris = w.debris(500, () => -3), foam = w.puffs(500);
    w.label(V3(2, 30, 24), ['海崖上的房子', 'House on the cliff']); if (guard === 'mangrove') w.label(V3(-40, 8, -20), ['红树林', 'Mangroves']); if (guard === 'wall') w.label(V3(-40, 10, -5), ['石堤', 'Rock wall']);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(260, .5, .9), new THREE.MeshBasicMaterial({color: col('#ffb000'), toneMapped: false})); mark.position.set(0, 16.4, .5); w.add(mark);
    w.label(V3(48, 21, 0), ['原来的崖边', 'Original cliff edge'], 'small');
    let dropped = 0, acc = 0;
    return {
      update(t, dt) {
        const d = retreat(years(t), L, guard);
        for (const s of slabs) { const q = Math.floor(d * s.wob / 1.6) * 1.6; s.g.position.z = q; s.low.position.z = 60 + Math.min(2.6, (d * s.wob % 1.6) * 1.8); s.low.scale.z = 1 - Math.min(2.6, (d * s.wob % 1.6) * 1.8) / 120; }
        if (t < 1) { dropped = 0; debris.list.length = 0; debris.mesh.count = 0; }
        while (dt && d > (dropped + 1) * .8) { dropped++; const s = slabs[Math.floor(r() * slabs.length)]; for (let i = 0; i < 8; i++) debris.add({x: s.x + r.range(-5, 5), y: r.range(6, 15), z: d * s.wob + r.range(-1, 1), sx: r.range(1, 3), sy: r.range(1, 2.4), sz: r.range(1, 3), vz: -r.range(2, 8), color: r() < .5 ? '#a97c50' : '#7d5636', spin: 4}); w.boom(.25, {freq: 180, dur: .7}); }
        h.rotation.x = d > 22 ? -Math.min(1.1, (d - 22) / 6) : 0; h.position.y = d > 26 ? Math.max(1, 16 - (d - 26) * 4) : 16;
        if (dt) { acc += dt; while (acc > .045) { acc -= .045; const x = r.range(-120, 120); foam.emit({x, y: .5, z: guard === 'wall' ? r.range(-12, -7) : d - r.range(1, 6), vy: r.range(2, 4 + L * 4), g: 8, life: .9, s0: 2, s1: 4 + L * 2, a: guard === 'mangrove' ? .3 : .65, color: col('#eef4f4'), ground: -2}); } }
        w.sound = {water: .35 + L * .2, wind: .25};
      },
      read: t => [['年份', 'Year', [`第 ${Math.round(years(t))} 年`, `year ${Math.round(years(t))}`]], ['崖边后退（模型）', 'Cliff has retreated (model)', `${retreat(years(t), L, guard).toFixed(1)} m`], ['离房子还有', 'Left before the house', `${Math.max(0, 24 - retreat(years(t), L, guard)).toFixed(1)} m`]]
    };
  },
  chart: (t, item) => { const L = item.level ?? 1; const line = g => series(YEARS, y => retreat(y, L, g), 30); return lineChart({series: [{name: ['无保护', 'No protection'], color: '#d9551f', data: line('none')}, {name: ['红树林', 'Mangroves'], color: '#1e7a46', data: line('mangrove')}, {name: ['石堤', 'Wall'], color: '#55636f', data: line('wall')}], t: years(t), xmax: YEARS, unit: 'm', xLabel: ['年', 'years'], label: ['三种情况的后退距离', 'Retreat in three cases']}); }
};

/* ================= marine heatwave ================= */
const EXTRA = [1.2, 2, 3];                  // peak °C above the usual warmest month
const MDUR = 36, WEEKS = 20, week = t => t / MDUR * WEEKS;
export const anomaly = (wk, L) => EXTRA[L] * smooth(2, 7, wk) * (1 - smooth(13, 18, wk));
/* degree heating weeks: add up each week that is at least 1 °C too warm, over the last 12 weeks */
export function dhw(wk, L) { let s = 0; for (let k = Math.max(0, wk - 12); k < wk; k += .25) { const a = anomaly(k, L); if (a >= 1) s += a * .25; } return s; }
export const bleached = (wk, L) => { let worst = 0; for (let k = 0; k <= wk; k += .5) worst = Math.max(worst, dhw(k, L)); return clamp((worst - 3) / 9) * (1 - .25 * smooth(16, 20, wk)); };
export const marineheat = {
  id: 'marineheat', dur: MDUR, view: {yaw: .22, pitch: .2, dist: 92, target: [0, 6, 0], minPitch: .02, min: 40, max: 200},
  level: {name: ['比平时热', 'Warmer than usual'], def: 1, list: [['+1.2 °C', '+1.2 °C'], ['+2 °C', '+2 °C'], ['+3 °C', '+3 °C']]},
  stages: [[0, '健康的珊瑚礁：珊瑚体内住着提供食物和颜色的小藻类。', 'A healthy reef: tiny algae living inside the coral give it food and colour.'],
    [8, '海水连续几周偏热，热量一点点累积。', 'The water stays too warm for weeks and the heat adds up.'],
    [16, '珊瑚把藻类赶走，变白。变白不等于马上死亡。', 'Corals lose their algae and turn white. Bleached is not yet dead.'],
    [28, '水温降下来，有些能恢复；热太久的会死。', 'When the water cools some recover; those heated too long die.']],
  build(w, L) {
    const r = w.r;
    w.env({fog: .006, haze: '#2f7f9a', cover: 0, sun: 1.9, hemi: 2, hemiSky: '#aee4f0', hemiGround: '#1d4a55', top: '#8fd8e8', horizon: '#2f7f9a', shadow: 90, sunPos: [.2, .9, .35]});
    const floorH = (x, z) => -2 + noise(x * .07, z * .07) * 4 - smooth(30, 90, -z) * 8;
    w.terrain({size: 500, seg: 120, height: floorH, color: patchy('#d8c99a', '#c3b285', '#8f9678', .07)});
    const palette = ['#c4623a', '#b7507a', '#8a62b0', '#c99a2e', '#4f8a5b', '#b5483f'];
    const shapes = [
      () => { const g = new THREE.Group(); const br = (len, rad) => new THREE.CylinderGeometry(rad * .5, rad, len, 7); for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(br(r.range(3, 7), .55)); m.position.set(r.range(-1.6, 1.6), r.range(1.6, 3.2), r.range(-1.6, 1.6)); m.rotation.set(r.range(-.7, .7), 0, r.range(-.7, .7)); g.add(m); } return g; },
      () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.IcosahedronGeometry(3, 3)); const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (noise(p.getX(i) * 2.2, p.getY(i) * 2.2 + p.getZ(i) * 2) - .5) * .3; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .62, p.getZ(i) * k); } m.geometry.computeVertexNormals(); m.position.y = 1.3; g.add(m); return g; },
      () => { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(3.2 - i * .5, 1.2, .5, 14)); m.position.set(r.range(-1, 1), 1 + i * 1.1, r.range(-1, 1)); g.add(m); } return g; }
    ];
    const corals = [];
    for (let i = 0; i < (w.quality === 'low' ? 70 : 110); i++) {
      const g = shapes[i % 3](), color = col(palette[i % palette.length]), mat = std({color, roughness: .85});
      g.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = true; } });
      const x = r.range(-52, 52), z = r.range(-38, 24); g.position.set(x, floorH(x, z), z); g.scale.setScalar(r.range(.7, 1.35)); w.add(g);
      corals.push({mat, color, tough: r()});
    }
    const fishGeo = new THREE.ConeGeometry(.7, 2.6, 6); fishGeo.rotateZ(-Math.PI / 2);
    const nf = 90, fish = new THREE.InstancedMesh(fishGeo, std({color: '#ffd04a', roughness: .5}), nf); fish.frustumCulled = false; w.add(fish);
    const paths = Array.from({length: nf}, () => ({rad: r.range(8, 45), y: r.range(5, 18), ph: r() * TAU, sp: r.range(.12, .3), cz: r.range(-20, 8)}));
    const bubbles = w.puffs(160);
    const post = new THREE.Group(); const stem = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 22, 8), std({color: '#dfe6ea'})); stem.position.y = 11; post.add(stem);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, 1, 10), new THREE.MeshBasicMaterial({color: col('#ff6a3d'), toneMapped: false})); post.add(bar); post.position.set(36, 0, 10); w.add(post);
    w.label(V3(36, 25, 10), ['累积热量', 'Heat added up'], 'small'); w.label(V3(0, 20, -20), ['珊瑚礁（水下）', 'Coral reef (underwater)']);
    const white = col('#f2f0e6'), dead = col('#7d7a63'), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V3(0, 1, 0);
    let acc = 0;
    return {
      floor: floorH,
      update(t, dt, raw) {
        const wk = week(t), b = bleached(wk, L), heat = dhw(wk, L), tt = raw || t;
        for (const c of corals) {
          const pale = clamp((b * 1.25 - c.tough * .8) * 2.5), gone = heat > 8 || b > .55 ? clamp((b - .55 - c.tough * .4) * 4) * smooth(12, 18, wk) : 0;
          c.mat.color.copy(c.color).lerp(white, pale).lerp(dead, gone);
        }
        paths.forEach((p, i) => { const a = p.ph + tt * p.sp; const x = Math.cos(a) * p.rad, z = p.cz + Math.sin(a) * p.rad * .45; q.setFromAxisAngle(up, -a - Math.PI / 2); const s = i / nf > b * .75 ? 1 : .001; m4.compose(V3(x, p.y + Math.sin(tt * 1.3 + p.ph), z), q, V3(s, s, s)); fish.setMatrixAt(i, m4); });
        fish.instanceMatrix.needsUpdate = true;
        const hh = Math.max(.1, Math.min(20, heat * 1.6)); bar.scale.y = hh; bar.position.y = hh / 2;
        if (dt) { acc += dt; while (acc > .2) { acc -= .2; bubbles.emit({x: r.range(-40, 40), y: 1, z: r.range(-30, 20), vy: r.range(3, 6), life: 4, s0: .5, s1: .9, a: .5, color: col('#e8fbff'), ground: -10}); } }
        w.sound = {water: .5};
      },
      read: t => { const wk = week(t); return [['第几周', 'Week', String(Math.round(wk))], ['比平时热（模型）', 'Above usual (model)', `+${anomaly(wk, L).toFixed(1)} °C`], ['热量累积', 'Heating weeks', `${dhw(wk, L).toFixed(1)} °C·wk`], ['变白的珊瑚（模型）', 'Coral bleached (model)', `${Math.round(bleached(wk, L) * 100)}%`]]; }
    };
  },
  chart: (t, item) => { const L = item.level ?? 1; return lineChart({series: [{name: ['热量累积 °C·周', 'Heating °C·weeks'], color: '#d9551f', data: series(WEEKS, k => dhw(k, L), 60)}], t: week(t), xmax: WEEKS, ymax: 30, xLabel: ['周', 'weeks'], label: ['热量累积随时间', 'Accumulated heat over time']}); }
};
