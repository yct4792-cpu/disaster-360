/* Added lessons about the air: transboundary haze, downbursts (beside a tornado for contrast) and waterspouts. */
import * as THREE from 'three';
import {V3, TAU, clamp, lerp, smooth, noise, col} from './core.js';
import {std, patchy, scatter, town} from './scenery.js';
import {road} from './props.js';
import {lineChart} from '../app/chart.js';

const series = (dur, fn, n = 90) => Array.from({length: n + 1}, (_, i) => [i / n * dur, fn(i / n * dur)]);

/* ================= haze ================= */
const HAZE_DAYS = 6, day = t => t / 34 * HAZE_DAYS;
const FIRE = [.45, 1, 1.9], WINDS = {toward: 1, away: .06};
const pm = (t, L, wind) => 14 + 190 * FIRE[L] * WINDS[wind] * smooth(1.2, 3.2, day(t)) * (1 - .75 * smooth(4.6, 5.6, day(t)));   // µg/m³, made-up teaching values
const seeing = v => Math.min(20, 320 / v);
const hazeOf = item => item?.wind || 'toward';
export const haze = {
  id: 'haze', dur: 34, view: {yaw: .42, pitch: .22, dist: 215, target: [28, 14, 0]},
  level: {name: ['火场规模', 'Fire size'], def: 1, list: [['小', 'Small'], ['大', 'Large'], ['很大', 'Very large']]},
  options: [{key: 'wind', name: ['风向', 'Wind'], def: 'toward', list: [['toward', '吹向城市', 'Toward the city'], ['away', '吹离城市', 'Away from it']]}],
  stages: [[0, '干旱的季节里，远处的泥炭地和林地着了火。', 'In a dry season, peatland and forest burn far away.'],
    [7, '细小的烟尘升上天，跟着风越过海峡。', 'Fine smoke particles rise and ride the wind across the strait.'],
    [16, '城市能见度下降。老人、小孩和有气喘的人要特别留意。', 'Visibility drops in the city. Children, older people and people with asthma need extra care.'],
    [28, '下雨或风向改变后，烟霾才减轻。看官方的空气污染指数。', 'Haze eases when it rains or the wind changes. Check the official air pollution index.']],
  build(w, L, o) {
    const r = w.r, wind = hazeOf(o);
    const green = patchy('#46682f', '#5c7a38', '#85774c', .03), burnt = col('#2b241f');
    const h = x => x < -55 ? 1 + (noise(x * .04, 2) - .5) * 3 : x < 5 ? -6 : 1.2 + smooth(120, 260, x) * 26;
    w.terrain({size: 900, seg: 170, height: h, color: (x, z) => x < -55 && Math.hypot((x + 130) * .8, z) < 52 ? burnt.clone() : x > -62 && x < 12 ? col('#cbb98d').clone() : green(x, z), repeat: 70});
    const sea = w.water({size: 900, seg: 100, level: -1, amp: .3, deep: '#1d5a74', shallow: '#4b8f95'});
    const spots = [];
    for (let x = 26; x <= 104; x += 15) for (let z = -54; z <= 54; z += 17) if (r() < .82) spots.push({x: x + r.range(-3, 3), z: z + r.range(-3, 3)});
    town(w, [{x: 60, z: -20, h: 40}, {x: 76, z: 4, h: 54}, {x: 62, z: 28, h: 34}, {x: 92, z: -26, h: 30}, ...spots.filter(p => Math.abs(p.x - 66) > 14 || Math.abs(p.z) > 34)], {height: h, towers: 4});
    w.add(road(18, -90, 18, 90, 6, h));
    w.forest(scatter(w.quality === 'low' ? 280 : 480, r, {x0: -250, x1: -60, z0: -130, z1: 130, gap: 5, height: h, ok: (x, z) => Math.hypot((x + 130) * .8, z) > 50}), 'broad');
    const fire = w.puffs(360, {additive: true}), smoke = w.puffs(900), pall = w.puffs(320);
    w.label(V3(-130, 30, 0), ['火场', 'Fires']); w.label(V3(76, 66, 4), ['城市', 'City']); w.label(V3(-24, 10, 40), ['海峡', 'Strait'], 'small');
    for (let i = 0; i < 90; i++) pall.emit({x: r.range(-10, 150), y: r.range(6, 55), z: r.range(-100, 100), life: 1e9, s0: 46, s1: 46, a: 0, color: col('#c4a678'), drag: 0, spin: .02, fadeIn: 1e-9});
    let acc = 0, key = -1;
    const dirx = wind === 'toward' ? 1 : -1;
    return {
      update(t, dt) {
        const v = pm(t, L, wind), thick = clamp((v - 20) / 300);
        const k = Math.round(thick * 30);
        if (k !== key) { key = k; w.env({fog: .0007 + thick * .0075, horizon: thick > .25 ? '#c9b08a' : '#d6e4ee', top: thick > .4 ? '#a39478' : '#5b92c8', haze: thick > .12 ? '#c2a87f' : '#d6e4ee', cover: .2 + thick * .4, sun: 2.3 - thick * 1.5, sunColor: thick > .3 ? '#ffb46a' : '#fff0d8', hemi: 1.35, shadow: 180, sunPos: [-.3, .5, .6]}); }
        for (const p of pall.p || []) p.a = thick * .28;
        if (dt) { acc += dt; while (acc > .05) { acc -= .05;
          const x = -130 + r.range(-34, 34), z = r.range(-36, 36), s = [.7, 1, 1.35][L];
          fire.emit({x, y: h(x) + 1, z, vy: r.range(3, 8) * s, life: .9, s0: 4 * s, s1: 1.5, a: .85, color: col(r() < .5 ? '#ff8a1e' : '#ffd25a').multiplyScalar(1.6)});
          smoke.emit({x, y: h(x) + 6, z, vx: dirx * r.range(12, 22), vy: r.range(2, 8), vz: r.range(-5, 5), drag: .02, life: 13, s0: 7 * s, s1: 46 * s, a: .42, color: col('#8f857a').multiplyScalar(r.range(.8, 1.2)), spin: .1});
        } }
        w.sound = {fire: .25, wind: .2};
      },
      read: t => { const v = pm(t, L, wind); return [['时间', 'Time', [`第 ${day(t).toFixed(1)} 天`, `day ${day(t).toFixed(1)}`]], ['细颗粒（模型值）', 'Fine particles (model)', `${Math.round(v)} µg/m³`], ['能看多远（模型）', 'How far you can see (model)', `${seeing(v).toFixed(1)} km`]]; }
    };
  },
  chart: (t, item) => { const L = item.level ?? 1, wind = hazeOf(item); return lineChart({series: [{name: ['城市细颗粒 µg/m³（模型值）', 'City fine particles µg/m³ (model)'], color: '#8a6d3b', data: series(HAZE_DAYS, d => pm(d / HAZE_DAYS * 34, L, wind))}], t: day(t), xmax: HAZE_DAYS, ymax: 400, xLabel: ['天', 'days'], label: ['城市空气中的细颗粒', 'Fine particles in city air']}); }
};

/* ================= downburst, with a tornado for contrast ================= */
const kindOf = item => item?.kind || 'down';
const PEAK = [90, 130, 170];                // km/h near the ground
const gust = (rad, t, L, kind) => {
  const on = smooth(8, 12, t) * (1 - smooth(24, 30, t)), R = kind === 'down' ? 24 + smooth(8, 24, t) * 46 : 12;
  const shape = kind === 'down' ? (rad / R) * Math.exp(1 - rad / R) : rad < R ? rad / R : Math.pow(R / rad, 1.3);
  return PEAK[L] * on * Math.max(0, shape);
};
export const downburst = {
  id: 'downburst', dur: 32, view: {yaw: .5, pitch: .42, dist: 215, target: [0, 18, 0]},
  level: {name: ['强度', 'Strength'], def: 1, list: [['一般', 'Moderate'], ['强', 'Strong'], ['猛烈', 'Violent']]},
  options: [{key: 'kind', name: ['比较', 'Compare'], def: 'down', list: [['down', '下击暴流', 'Downburst'], ['tor', '龙卷风', 'Tornado']]}],
  stages: [[0, '雷雨云里积着大量雨水和冰。', 'A thunderstorm holds a great load of rain and ice.'],
    [6, '冷空气带着雨猛地下沉。', 'A column of cool, heavy air and rain plunges down.'],
    [11, '撞到地面后向四面八方冲开。龙卷风则是旋转着向中心吸。', 'On hitting the ground it bursts outward. A tornado instead spins and pulls inward.'],
    [23, '看树倒的方向：向外散开，还是绕着转？科学家用它来判断。', 'Look at how trees fell: fanned outward, or swirled? Scientists use this to tell them apart.']],
  build(w, L, o) {
    const r = w.r, kind = kindOf(o);
    w.env({fog: .001, cover: .9, sun: 1.2, hemi: 1.5, top: '#4b5866', horizon: '#aab4bd', cloud: '#8f99a3', shade: '#3d444d', shadow: 170, sunPos: [.5, .6, .4]});
    const grass = patchy('#5d7a3a', '#748944', '#8f855c', .03);
    w.terrain({size: 800, seg: 120, height: () => 0, color: grass});
    w.add(road(-230, 40, 230, 40, 7, () => .1));
    town(w, [[-44, 24], [-28, 56], [34, 22], [46, 54], [6, 58]].map(([x, z]) => ({x, z})), {height: () => 0});
    const spots = scatter(w.quality === 'low' ? 200 : 320, r, {x0: -110, x1: 110, z0: -110, z1: 110, gap: 7, height: () => 0, ok: (x, z) => Math.abs(z - 40) > 8 && !(Math.abs(x) < 52 && z > 10 && z < 66)});
    const forest = w.forest(spots, 'pine');
    const cloud = w.puffs(260), shaft = w.puffs(800), dust = w.puffs(600), rain = w.fall(2200, {color: '#d5dfe8', opacity: .35, box: 120, high: 90, streak: 4});
    for (let i = 0; i < 150; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 90; cloud.emit({x: Math.cos(a) * d, y: 92 + r.range(-8, 16), z: Math.sin(a) * d, life: 1e9, s0: r.range(30, 52), s1: 40, a: .7, color: col('#59636e').multiplyScalar(r.range(.8, 1.25)), drag: 0, spin: .02, fadeIn: 1e-9}); }
    const arrowGeo = new THREE.ConeGeometry(2, 9, 6); arrowGeo.rotateX(Math.PI / 2);
    const arrows = Array.from({length: 24}, (_, i) => { const m = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({color: col('#ffb000'), toneMapped: false})); m.userData = {a: (i % 12) / 12 * TAU, d: i < 12 ? 30 : 58}; w.add(m); return m; });
    w.label(V3(0, 112, 0), ['雷雨云', 'Thunderstorm cloud'], 'small'); w.label(V3(0, 4, 0), kind === 'down' ? ['气流向外', 'Air spreads outward'] : ['旋转向内', 'Air spins inward']);
    let acc = 0;
    return {
      update(t, dt) {
        const fall = smooth(5, 11, t), on = smooth(8, 12, t) * (1 - smooth(24, 30, t));
        for (const m of arrows) {
          const {a, d} = m.userData, v = gust(d, t, L, kind);
          const dirA = kind === 'down' ? a : a + Math.PI * .72;       // mostly around, a little inward
          m.visible = v > 25; m.position.set(Math.cos(a) * d, 9, Math.sin(a) * d); m.rotation.y = Math.atan2(Math.cos(dirA), Math.sin(dirA)); m.scale.setScalar(.5 + v / 150);
        }
        forest.trees.forEach((tr, i) => {
          const d = Math.hypot(tr.x, tr.z), a = Math.atan2(tr.z, tr.x), dirA = kind === 'down' ? a : a + Math.PI * .72, v = gust(d, t, L, kind);
          if (t < 1) tr.fell = 0;
          if (v > 95 + (tr.phase % 1.5) * 30) tr.fell = 1;
          const want = tr.fell ? 1.4 : v / 320;
          tr.lean = lerp(tr.lean, want, Math.min(1, (dt || 0) * 5)); tr.dir = Math.atan2(Math.cos(dirA), Math.sin(dirA)); forest.place(i);
        });
        forest.dirty();
        rain.amount = fall * (1 - smooth(25, 31, t));
        if (dt) { acc += dt; while (acc > .03) { acc -= .03;
          const a = r() * TAU;
          if (kind === 'down') {
            if (t > 5 && t < 24) shaft.emit({x: r.range(-11, 11), y: 88, z: r.range(-11, 11), vy: -r.range(40, 60), life: 1.7, s0: 8, s1: 20, a: .5, color: col('#c3ced8'), ground: 2});
            if (on > .1) dust.emit({x: Math.cos(a) * 14, y: r.range(1, 6), z: Math.sin(a) * 14, vx: Math.cos(a) * r.range(20, 45), vz: Math.sin(a) * r.range(20, 45), vy: r.range(0, 7), drag: .4, life: 2.6, s0: 6, s1: 20, a: .45 * on, color: col('#b9ae9a')});
          } else if (t > 6 && t < 29) {
            const y = r.range(0, 86), rad = 4 + Math.pow(y / 86, 1.6) * 20;
            shaft.emit({x: Math.cos(a) * rad, y, z: Math.sin(a) * rad, vx: -Math.sin(a) * 30, vz: Math.cos(a) * 30, vy: r.range(4, 12), life: .9, s0: 6, s1: 9, a: .6 * fall, color: col('#8d96a0').multiplyScalar(r.range(.8, 1.2)), ground: -5});
            if (on > .1) dust.emit({x: Math.cos(a) * r.range(8, 20), y: 2, z: Math.sin(a) * r.range(8, 20), vx: -Math.sin(a) * 25, vz: Math.cos(a) * 25, vy: r.range(3, 10), life: 1.4, s0: 5, s1: 12, a: .5 * on, color: col('#8a7a62')});
          }
        } }
        w.sound = {wind: on, rain: rain.amount * .7};
      },
      read: t => { const near = kind === 'down' ? 24 + smooth(8, 24, t) * 46 : 12; return [['型态', 'Type', kind === 'down' ? ['下击暴流', 'Downburst'] : ['龙卷风', 'Tornado']], ['最强阵风（模型）', 'Peak gust (model)', `${Math.round(gust(near, t, L, kind))} km/h`], ['强风圈半径', 'Radius of strongest wind', t > 8 && t < 30 ? `${Math.round(near * 10)} m` : '—']]; }
    };
  },
  chart: (t, item) => { const L = item.level ?? 1, kind = kindOf(item); return lineChart({series: [{name: ['距中心 300 米处阵风', 'Gust 300 m from the centre'], color: '#1f6fb2', data: series(32, s => gust(30, s, L, kind))}], t, xmax: 32, ymax: 190, unit: 'km/h', xLabel: ['秒（动画时间）', 'animation seconds'], label: ['阵风随时间', 'Gusts over time']}); }
};

/* ================= waterspout ================= */
const SIZE = [.6, 1, 1.6];
const spoutPos = t => V3(lerp(-70, 36, smooth(4, 30, t)), 0, lerp(-130, -48, smooth(4, 30, t)));
const reach = t => smooth(5, 11, t) * (1 - smooth(26, 31, t));
export const waterspout = {
  id: 'waterspout', dur: 32, view: {yaw: .2, pitch: .13, dist: 210, target: [0, 36, -40]},
  level: {name: ['大小', 'Size'], def: 1, list: [['细小', 'Thin'], ['中等', 'Medium'], ['粗大', 'Wide']]},
  stages: [[0, '温暖的海面上空，云在长高。海面出现一块暗斑。', 'Cloud towers grow over warm sea. A dark spot appears on the water.'],
    [6, '旋转的空气把漏斗从云底伸向海面。', 'Spinning air draws a funnel down from the cloud base.'],
    [12, '海面卷起水花环。看到的主要是云里的小水滴，不是被吸上去的海水。', 'A spray ring forms. What you see is mostly cloud droplets, not seawater sucked up.'],
    [25, '多数很快消散，但靠近时很危险。船和游泳的人要远离，马上上岸。', 'Most fade quickly but are dangerous up close. Boats and swimmers should keep away and get ashore.']],
  build(w, L) {
    const r = w.r, s = SIZE[L];
    w.env({fog: .0009, cover: .78, sun: 1.5, hemi: 1.6, top: '#5b7690', horizon: '#c6d3dc', cloud: '#c9d0d8', shade: '#56606b', shadow: 140, sunPos: [.6, .45, .5]});
    const sand = patchy('#d5c295', '#e2d3a8', '#bfae85', .08), grass = patchy('#5f7c3c', '#788c48', '#9a8d60', .03);
    const h = (x, z) => z < 30 ? -8 : -2 + smooth(30, 52, z) * 3.6 + smooth(100, 260, z) * 20;
    w.terrain({size: 900, seg: 140, height: h, color: (x, z) => z < 58 ? sand(x, z) : grass(x, z), repeat: 70});
    w.water({size: 900, seg: 240, level: 0, amp: .55, deep: '#1a4d66', shallow: '#4c8a8c'});
    town(w, scatter(14, r, {x0: -90, x1: 90, z0: 66, z1: 110, gap: 16, height: h}).map(p => ({x: p.x, z: p.z})), {height: h});
    w.forest(scatter(60, r, {x0: -150, x1: 150, z0: 50, z1: 66, gap: 6, height: h}), 'palm');
    const cloud = w.puffs(240), ring = w.puffs(700), H = 96;
    for (let i = 0; i < 130; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 56, off = [Math.cos(a) * d, r.range(-6, 14), Math.sin(a) * d * .7]; cloud.emit({x: 0, y: H, z: 0, life: 1e9, s0: r.range(24, 40), s1: 32, a: .8, color: col('#77828e').multiplyScalar(r.range(.85, 1.3)), drag: 0, spin: .02, fadeIn: 1e-9}); cloud.p[cloud.p.length - 1].off = off; }
    /* the funnel: rings from the cloud base down, narrowing, with a slight bend */
    const rows = 48, seg = 26, geo = new THREE.CylinderGeometry(1, 1, 1, seg, rows, true);
    const funnel = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: '#cfd7de', transparent: true, opacity: .74, roughness: 1, side: THREE.DoubleSide, depthWrite: false})); funnel.frustumCulled = false; funnel.renderOrder = 3; w.add(funnel);
    const p = geo.attributes.position, base = Float32Array.from(p.array);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({color: '#0e2b3a', transparent: true, opacity: .45, depthWrite: false})); spot.rotation.x = -Math.PI / 2; w.add(spot);
    const boatM = new THREE.Mesh(new THREE.BoxGeometry(9, 2.2, 3.4), std({color: '#c0392b'})); w.add(boatM);
    const label = w.label(V3(0, 40, 0), ['漏斗（水龙卷）', 'Funnel (waterspout)']);
    let acc = 0;
    return {
      update(t, dt, raw) {
        const c = spoutPos(t), k = reach(t), tt = raw || t, bottom = H - (H - 1) * k;
        for (const q of cloud.p) if (q.off) { q.x = c.x + q.off[0]; q.y = H + q.off[1]; q.z = c.z + q.off[2]; }
        for (let i = 0; i < p.count; i++) {
          const bx = base[i * 3], v = base[i * 3 + 1] + .5, bz = base[i * 3 + 2], a = Math.atan2(bz, bx);
          const y = lerp(bottom, H, v), rad = (1.3 + Math.pow(v, 2.6) * 9) * s * (1 + noise(a * 2 + tt * 5 - y * .08, y * .12) * .35);
          const bend = Math.sin(v * 3.1 + tt * .7) * 5 * (1 - v);
          p.setXYZ(i, c.x + Math.cos(a) * rad + bend, y, c.z + Math.sin(a) * rad);
        }
        p.needsUpdate = true; geo.computeVertexNormals();
        funnel.visible = k > .02; funnel.material.opacity = .74 * smooth(0, .25, k);
        label.pos.set(c.x + 14, 42, c.z); label.hidden = k < .3;
        spot.position.set(c.x, .7, c.z); spot.scale.setScalar(9 * s * (.5 + k)); spot.visible = t > 2 && t < 30;
        boatM.position.set(lerp(c.x + 34, c.x + 95, smooth(8, 20, t)), .7 + Math.sin(tt * 1.7) * .3, lerp(c.z + 20, 6, smooth(8, 20, t)));
        if (dt && k > .75) { acc += dt; while (acc > .02) { acc -= .02; const a = r() * TAU, rad = r.range(3, 10) * s; ring.emit({x: c.x + Math.cos(a) * rad, y: 1, z: c.z + Math.sin(a) * rad, vx: -Math.sin(a) * 18, vz: Math.cos(a) * 18, vy: r.range(2, 11), g: 9, life: 1.1, s0: 3, s1: 8 * s, a: .65, color: col('#e8eff2'), ground: -2}); } }
        w.sound = {wind: k * .7, water: .4};
      },
      read: t => [['漏斗', 'Funnel', reach(t) < .05 ? ['未形成', 'not formed'] : reach(t) < .95 ? (t < 18 ? ['向下伸', 'reaching down'] : ['消散中', 'fading']) : ['接触海面', 'touching the sea']], ['离海岸（模型）', 'From shore (model)', `${Math.round((34 - spoutPos(t).z) * 10)} m`], ['水花环直径', 'Spray ring width', reach(t) > .75 ? `${Math.round(SIZE[L] * 100)} m` : '—']]
    };
  },
  chart: t => lineChart({series: [{name: ['离海岸距离（米）', 'Distance from shore (m)'], color: '#1f6fb2', data: series(32, s => (34 - spoutPos(s).z) * 10)}], t, xmax: 32, ymax: 1800, unit: 'm', xLabel: ['秒（动画时间）', 'animation seconds'], label: ['水龙卷离海岸的距离', 'Distance of the spout from shore']})
};
