/* Fire, heat and life: wildfire, drought, heatwave, locust swarm. */
import * as THREE from 'three';
import {V3, TAU, clamp, lerp, smooth, fbm, noise, col, rng, crackTex, facadeTex} from './core.js';
import {std, patchy, scatter, town, shatter, dust, cars} from './scenery.js';
import {road, house} from './props.js';

/* ================= wildfire ================= */
const hills = (x, z) => fbm(x * .011 + 2, z * .011, 4) * 42 - 18 + smooth(150, 330, Math.hypot(x, z)) * fbm(x * .01, z * .01, 3) * 50;
export const wildfire = {
  id: 'wildfire', dur: 44, view: {yaw: -.25, pitch: .5, dist: 235, target: [0, 6, 0]},
  level: {name: ['风力', 'Wind'], def: 2, list: [['微风', 'Light'], ['中等', 'Moderate'], ['强风', 'Strong'], ['极端', 'Extreme']]},
  stages: [[0, '连续高温干旱，草木干得像火柴。', 'Weeks of heat and drought leave the plants tinder-dry.'],
    [4, '起火。可能是闪电、电线、烟头或人为点火。', 'Ignition: lightning, power lines, a cigarette or arson.'],
    [12, '风把火推向下风处，飞火能跳到几公里外。', 'Wind drives the front, and embers can jump kilometres ahead.'],
    [28, '火借坡势往上蔓延更快。浓烟使能见度和空气质量骤降。', 'Fire races uphill. Smoke wrecks visibility and air quality.'],
    [38, '过火之后：余烬仍可复燃，山坡容易发生泥石流。', 'After the front: embers can reignite, and bare slopes can slide.']],
  build(w, L) {
    const r = w.r;
    const ground = patchy('#758341', '#99914e', '#a98f5f', .035);
    const scorch = patchy('#1d1a17', '#2b241e', '#46403a', .15);
    w.env({fog: .0012, shadow: 180, sunPos: [-.55, .55, .4], cover: .2});
    const land = w.terrain({size: 900, seg: 200, height: hills, color: ground, repeat: 70});
    const cabins = [[58, -10], [74, 18], [40, -52], [92, -30], [66, 52]];
    const bs = town(w, cabins.map(([x, z]) => ({x, z})), {height: hills});
    const spots = scatter(1150, r, {x0: -130, x1: 130, z0: -120, z1: 120, gap: 3.6, height: hills, ok: (x, z) => fbm(x * .03 + 9, z * .03) > .36 && !cabins.some(c => Math.hypot(c[0] - x, c[1] - z) < 10), s: [.7, 1.25]});
    const half = spots.length >> 1;
    const forests = [w.forest(spots.slice(0, half), 'pine'), w.forest(spots.slice(half), 'broad')];
    w.forest(scatter(420, r, {x0: -290, x1: 290, z0: -290, z1: 290, gap: 5, height: hills, ok: (x, z) => Math.abs(x) > 140 || Math.abs(z) > 130}), 'pine');
    const T = spots.map((s, i) => ({x: s.x, z: s.z, y: s.y, f: i < half ? 0 : 1, i: i < half ? i : i - half, state: 0, t: 0, dur: r.range(5, 9), near: []}));
    for (const a of T) for (const b of T) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (a !== b && d < 13) a.near.push({b, d, dx: dx / d, dz: dz / d, up: (b.y - a.y) / d}); }
    const flames = w.puffs(1400, {additive: true, soft: false, order: 7}), smoke = w.puffs(1100, {order: 6});
    w.bloom = {strength: .6, radius: .45, threshold: .88};
    const light = new THREE.PointLight('#ff6a1c', 0, 200, 1.1); w.add(light);
    const black = col('#3a2f2a'), char = col('#4a3a30'), scorched = col('#a3541f');
    const windX = .86, windZ = .5, V = [.15, .45, .75, 1][L];
    let acc = 0, spread = 0, lastPaint = 0, burnt = 0, lit = false;
    const sim = rng(77);
    const ignite = q => { if (q.state === 0) { q.state = 1; q.t = 0; } };
    return {
      floor: hills,
      update(t, dt, raw) {
        if (t >= 4 && !lit) { lit = true; T.slice().sort((a, b) => Math.hypot(a.x + 85, a.z + 50) - Math.hypot(b.x + 85, b.z + 50)).slice(0, 4).forEach(ignite); }
        spread += dt;
        while (spread > .25) {
          spread -= .25;
          const hot = T.filter(q => q.state === 1);
          for (const q of hot) {
            if (q.t < .7) continue;
            for (const n of q.near) if (n.b.state === 0) { const down = n.dx * windX + n.dz * windZ; const p = (.022 + V * .05) * Math.max(.12, 1 + down * (.6 + V * 1.6)) * (1 + clamp(n.up, -.3, .6) * 2) * (1.6 - n.d / 13); if (sim() < p) ignite(n.b); }
            if (L >= 2 && sim() < .004 * (L - 1)) { const tx = q.x + windX * (25 + sim() * 35), tz = q.z + windZ * (25 + sim() * 35) + (sim() - .5) * 20; const far = T.find(o => o.state === 0 && Math.hypot(o.x - tx, o.z - tz) < 8); if (far) ignite(far); }
          }
        }
        const burning = [];
        let count = 0;
        for (const q of T) {
          if (!q.state) continue;
          count++;
          const f = forests[q.f], tr = f.trees[q.i];
          if (q.state === 1) {
            q.t += dt; burning.push(q);
            const k = q.t / q.dur;
            f.tint(q.i, col('#ffffff').lerp(scorched, smooth(0, .3, k)).lerp(black, smooth(.35, .9, k)), k > .4 ? char : null);
            tr.leafScale = 1 - smooth(.3, 1, k) * .68; f.place(q.i);
            if (q.t > q.dur) q.state = 2;
          }
        }
        burnt = count;
        forests.forEach(f => f.dirty());
        if (Math.abs(t - lastPaint) > .6 && count) {
          lastPaint = t;
          const hot = T.filter(q => q.state);
          const cell = new Map();
          for (const q of hot) { const k = (Math.round(q.x / 8)) + ',' + Math.round(q.z / 8); cell.set(k, true); }
          land.userData.recolor((x, z) => {
            const c = ground(x, z);
            const i = x / 8, j = z / 8, i0 = Math.floor(i), j0 = Math.floor(j);
            let v = 0;
            for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) if (cell.has((i0 + a) + ',' + (j0 + b))) v += (a ? i - i0 : 1 - (i - i0)) * (b ? j - j0 : 1 - (j - j0));
            return v > 0 ? c.lerp(scorch(x, z), clamp(v * 1.6)) : c;
          });
        }
        acc += dt;
        while (acc > .05) {
          acc -= .05;
          if (!burning.length) continue;
          const n = Math.min(42, Math.ceil(burning.length * .7));
          for (let i = 0; i < n; i++) {
            const q = burning[Math.floor(r() * burning.length)];
            const heat = Math.sin(Math.PI * clamp(q.t / q.dur, .08, .92));
            flames.emit({x: q.x + r.range(-2.2, 2.2), y: q.y + r.range(1, 6), z: q.z + r.range(-2.2, 2.2), vx: windX * V * 12, vy: r.range(4, 11), vz: windZ * V * 12, life: r.range(.35, .9), s0: r.range(3, 6.8) * (.6 + heat), s1: .8, a: .7, color: col(r() < .45 ? '#ff5a0c' : r() < .8 ? '#ff8c1a' : '#ffc544').multiplyScalar(1.5), drag: .2});
          }
          for (let i = 0; i < Math.min(2, Math.ceil(burning.length / 30)); i++) {
            const q = burning[Math.floor(r() * burning.length)];
            smoke.emit({x: q.x, y: q.y + 9, z: q.z, vx: windX * (3 + V * 20), vy: r.range(9, 16) - V * 4, vz: windZ * (3 + V * 20), life: r.range(6, 10), s0: 6, s1: r.range(22, 40), a: .42, color: col(r() < .5 ? '#6d6663' : '#948a85').multiplyScalar(r.range(.8, 1.2)), drag: .1});
          }
          if (r() < .5 + V) { const q = burning[Math.floor(r() * burning.length)]; flames.emit({x: q.x, y: q.y + 8, z: q.z, vx: windX * (8 + V * 34) + r.range(-6, 6), vy: r.range(3, 16), vz: windZ * (8 + V * 34) + r.range(-6, 6), g: 6, life: r.range(1.2, 3), s0: .9, s1: .2, a: 1, color: col('#ffb347').multiplyScalar(3), drag: .15}); }
        }
        for (const b of bs) {
          if (!b.fire && burning.some(q => Math.hypot(q.x - b.x, q.z - b.z) < 14 + V * 8)) b.fire = t;
          if (b.fire) {
            if (t - b.fire < 9 && r() < dt * 22) flames.emit({x: b.x + r.range(-4, 4), y: b.y + r.range(3, 8), z: b.z + r.range(-3, 3), vx: windX * V * 8, vy: r.range(5, 12), vz: windZ * V * 8, life: r.range(.4, 1), s0: r.range(3, 6), s1: 1, a: .7, color: col('#ff7a14').multiplyScalar(1.6)});
            if (t - b.fire > 4) b.g.userData.top.visible = false;
            if (t - b.fire > 6 && !b.down) { b.down = true; b.g.userData.walls.material.forEach(m => m.color.set('#4a3d36')); b.g.scale.y = .7; }
          }
        }
        if (burning.length) { const c = burning.reduce((a, q) => a.add(V3(q.x, q.y, q.z)), V3()).divideScalar(burning.length); light.position.copy(c).y += 18; }
        light.intensity = Math.min(1600, burning.length * 16) * (1 + .25 * Math.sin((raw || t) * 13));
        const gloom = clamp(count / 420);
        w.env({fog: .001 + gloom * .0012, shadow: 180, sunPos: [-.55, .55, .4], cover: .2 + gloom * .5, top: gloom > .6 ? '#6b5f60' : gloom > .25 ? '#6d7f9c' : '#3f7fcf', horizon: gloom > .6 ? '#c08a62' : gloom > .25 ? '#c9ab92' : '#c3dbf0', cloud: gloom > .25 ? '#b08a72' : '#ffffff', shade: gloom > .25 ? '#5e4a42' : '#9fb0c4', sun: 2.4 - gloom * 1.2, sunColor: gloom > .3 ? '#ffb272' : '#fff0d8', hemi: 1.2 - gloom * .25});
        w.sound = {fire: clamp(burning.length / 90), wind: .15 + V * .6 * smooth(3, 10, t)};
        forests[0].trees.length && !burning.length && t < 4 && forests.forEach(f => f.sway(raw || t, V * .2, Math.atan2(windX, windZ)));
      },
      read: t => [['过火树木（本场景）', 'Trees burnt here', Math.round(burnt / T.length * 100) + '%'], ['风向', 'Wind', ['向右下吹', 'Blowing toward the near right']]]
    };
  }
};

/* ================= drought ================= */
const farmH = (x, z) => { const d = Math.hypot((x + 46) * .85, z + 6); return -smooth(48, 16, d) * 9 + smooth(150, 320, Math.hypot(x, z)) * fbm(x * .012, z * .012) * 26 + (fbm(x * .03, z * .03) - .5) * .7 * smooth(40, 60, d); };
export const drought = {
  id: 'drought', dur: 36, view: {yaw: .2, pitch: .5, dist: 160, target: [-6, 0, 2]},
  level: {name: ['持续时间', 'How long'], def: 1, list: [['6 个月', '6 months'], ['1 年', '1 year'], ['3 年', '3 years']]},
  stages: [[0, '正常年份：水库满，庄稼绿。', 'A normal year: full reservoir, green fields.'],
    [8, '降雨长期偏少，水位下降。', 'Rain stays below normal for months and water levels fall.'],
    [18, '土壤干裂，作物枯萎，实行限水。', 'The soil cracks, crops wither and water is rationed.'],
    [28, '长期干旱会引发粮食危机、山火和尘暴。', 'A long drought brings food shortages, wildfires and dust storms.']],
  build(w, L) {
    const r = w.r, K = [.45, .72, 1][L], months = [6, 12, 36][L];
    const plot = (x, z) => Math.abs(Math.floor((x + 1000) / 30) * 5 + Math.floor((z + 1000) / 26) * 3) % 4;
    const G = ['#5d8a35', '#6f9a3d', '#8ea047', '#4f7f34'].map(col), D = ['#b99a66', '#c8ab74', '#a9854f', '#b39563'].map(col), mud = col('#7a6248');
    let dry = 0;
    const paint = (x, z, h) => { const i = plot(x, z), n = .82 + fbm(x * .08, z * .3, 3) * .36; if (h < -.8) return mud.clone().lerp(col('#b79a72'), dry).multiplyScalar(n); return G[i].clone().lerp(D[i], clamp(dry * 1.25 + (fbm(x * .02 + 5, z * .02) - .5) * dry)).multiplyScalar(n); };
    w.env({fog: .001, cover: .25});
    const land = w.terrain({size: 800, seg: 220, height: farmH, color: paint, repeat: 80});
    const water = w.water({size: 120, seg: 40, level: -1.2, amp: .1, deep: '#1e5066', shallow: '#4c92a0', opacity: .94, len: .4});
    water.position.set(-46, 0, -6);
    const ct = crackTex().clone(); ct.needsUpdate = true; ct.repeat.set(9, 9);
    const crackG = new THREE.PlaneGeometry(170, 150, 200, 180); crackG.rotateX(-Math.PI / 2);
    { const p = crackG.attributes.position, alpha = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const x = p.getX(i) - 30, z = p.getZ(i); p.setXYZ(i, x, farmH(x, z) + .16, z); const d = Math.hypot((x + 46) * .85, z + 6), a = Math.max(smooth(56, 40, d), smooth(.5, .66, fbm(x * .035, z * .035, 4)) * .85) * smooth(85, 55, Math.abs(x + 30)) * smooth(75, 50, Math.abs(z)); alpha.set([1, 1, 1, a], i * 4); } crackG.setAttribute('color', new THREE.BufferAttribute(alpha, 4)); crackG.computeVertexNormals(); }
    const cracks = new THREE.Mesh(crackG, std({map: ct, transparent: true, vertexColors: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2})); cracks.receiveShadow = true; w.add(cracks);
    town(w, [{x: 26, z: -40}, {x: 44, z: -34}, {x: 34, z: -56}, {x: 62, z: -50}], {height: farmH});
    const crops = [];
    for (let x = -2; x < 80; x += 2.6) for (let z = -18; z < 56; z += 1.9) if (plot(x, z) !== 3) crops.push({x: x + r.range(-.4, .4), z: z + r.range(-.3, .3), v: r()});
    const cg = new THREE.ConeGeometry(.55, 1.9, 5); cg.translate(0, .95, 0);
    const field = new THREE.InstancedMesh(cg, std({color: '#ffffff'}), crops.length); field.castShadow = true; w.add(field);
    const forest = w.forest(scatter(150, r, {x0: -200, x1: 200, z0: -150, z1: 150, gap: 6, height: farmH, ok: (x, z) => Math.hypot(x + 46, z + 6) > 62 && !(x > -8 && x < 84 && z > -64 && z < 60)}), 'broad');
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), green = col('#78a63c'), straw = col('#c9a85a'), dead = col('#8a6c45');
    const cows = [[-6, 62], [8, 66], [20, 60]].map(([x, z]) => { const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 2.2, 6, 12), std({color: '#6b4a34'})); body.rotation.z = Math.PI / 2; body.position.y = 2.2; const head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, .9), std({color: '#5a3d2b'})); head.position.set(2.4, 2.6, 0); g.add(body, head); for (const [lx, lz] of [[-1.2, .6], [-1.2, -.6], [1.2, .6], [1.2, -.6]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.22, .2, 1.8, 6), std({color: '#4a3224'})); leg.position.set(lx, .9, lz); g.add(leg); } g.position.set(x, 0, z); g.rotation.y = r() * TAU; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); w.add(g); return {g, head}; });
    const dustP = w.puffs(300);
    let last = -1;
    return {
      floor: farmH,
      update(t, dt, raw) {
        dry = smooth(5, 30, t) * K;
        water.userData.u.level.value = -1.2 - dry * 8.2; water.visible = dry < .93;
        cracks.material.opacity = smooth(.28, .7, dry);
        if (Math.abs(t - last) > .5) {
          last = t;
          land.userData.recolor(paint);
          crops.forEach((c, i) => { const k = clamp(dry * 1.35 - c.v * .3); e.set(k * (c.v - .5) * 1.8, c.v * 6, k * (noise(i, 2) - .5) * 1.8); q.setFromEuler(e); const s = 1 - k * .6 - (dry > .85 && c.v < .4 ? .35 : 0); m.compose(V3(c.x, farmH(c.x, c.z), c.z), q, V3(1 - k * .5, Math.max(.05, s), 1 - k * .5)); field.setMatrixAt(i, m); field.setColorAt(i, green.clone().lerp(straw, clamp(k * 1.8)).lerp(dead, smooth(.6, 1, k))); });
          field.instanceMatrix.needsUpdate = true; field.instanceColor.needsUpdate = true;
          forest.trees.forEach((tr, i) => { tr.leafScale = 1 - clamp(dry * 1.3 - noise(tr.phase, 3) * .5) * .75; forest.tint(i, col('#ffffff').lerp(col('#d9a45a'), dry)); forest.place(i); });
          forest.dirty();
        }
        cows.forEach(c => c.head.position.y = 2.6 - smooth(.4, .9, dry) * 1.4);
        w.env({fog: .0009 + dry * .0012, cover: .3 * (1 - dry), top: dry > .5 ? '#4f8fd0' : '#3f7fcf', horizon: dry > .5 ? '#e3d3b4' : '#c3dbf0', sun: 2.3 + dry * .9, sunColor: '#fff0d0', hemiGround: dry > .5 ? '#a07c50' : '#6b5a44', sunPos: [.3, .85, .35], shadow: 160});
        if (dry > .6 && r() < dt * 6) dustP.emit({x: r.range(-90, 80), y: 1, z: r.range(-60, 70), vx: r.range(4, 10), vy: r.range(.5, 3), life: 4, s0: 3, s1: 14, a: .35, color: col('#c9a878'), drag: .1});
        w.sound = {wind: .1 + dry * .25};
      },
      read: t => [['经过时间', 'Time passed', [Math.round(smooth(5, 30, t) * months) + ' 个月', Math.round(smooth(5, 30, t) * months) + ' months']], ['水库蓄水（示意）', 'Reservoir (illustrative)', Math.max(0, Math.round(100 - dry * 105)) + '%']]
    };
  }
};

/* ================= heatwave ================= */
export const heatwave = {
  id: 'heatwave', dur: 32, view: {yaw: .6, pitch: .48, dist: 160, target: [0, 4, 0]},
  modes: [['real', '正常视角', 'Normal view'], ['thermal', '热成像', 'Thermal camera']],
  level: {name: ['最高气温', 'Peak air temperature'], def: 1, list: ['38 °C', '43 °C', '48 °C']},
  stages: [[0, '高气压像锅盖一样罩住城市。', 'A high-pressure dome sits over the city like a lid.'],
    [7, '气温节节上升，沥青和屋顶吸热后远比气温烫。', 'The air heats up, and asphalt and roofs get far hotter than the air.'],
    [16, '热射病风险：多喝水，避开中午日晒，照顾老人小孩，绝不把人留在车里。', 'Heatstroke risk: drink water, avoid midday sun, check on the old and young, never leave anyone in a car.'],
    [25, '夜里也不降温时最危险。公园和树荫明显更凉（打开热成像看）。', 'Hot nights are the deadliest. Parks and shade stay much cooler (try the thermal camera).']],
  build(w, L, o) {
    const r = w.r, PEAK = [38, 43, 48][L], thermal = o.mode === 'thermal';
    const inPark = (x, z) => x > -34 && x < 34 && z > 6 && z < 46;
    const ramp = [[24, '#14105a'], [30, '#3b1a8c'], [36, '#8b1e9b'], [43, '#cf3370'], [50, '#ee6030'], [58, '#f7a81e'], [66, '#fbe04a'], [74, '#fffbe0']];
    const hot = T => { let i = 1; while (i < ramp.length - 1 && T > ramp[i][0]) i++; return col(ramp[i - 1][1]).lerp(col(ramp[i][1]), clamp((T - ramp[i - 1][0]) / (ramp[i][0] - ramp[i - 1][0]))); };
    const paving = patchy('#b6b0a6', '#c2bcb0', '#a8a298', .1), lawn = patchy('#6f9a44', '#83a54e', '#98a45c', .1);
    w.env({fog: .0011, cover: .12});
    const land = w.terrain({size: 700, seg: 200, color: (x, z) => inPark(x, z) ? lawn(x, z) : paving(x, z), repeat: 100});
    const roads = [road(-200, -2, 200, -2, 11), road(-200, 54, 200, 54, 9), road(-44, -200, -44, 200, 9, () => 0, .16), road(44, -200, 44, 200, 9, () => 0, .16)];
    roads.forEach(m => w.add(m));
    const spots = [];
    for (const z of [-46, -24]) for (let x = -86; x <= 86; x += 19) if (Math.abs(Math.abs(x) - 44) > 9) spots.push({x, z, h: r.range(8, 30)});
    for (const z of [12, 36, 74]) for (const x of [-80, -62, 62, 80]) spots.push({x, z, h: r.range(8, 24)});
    for (let x = -26; x <= 26; x += 18) spots.push({x, z: 74, h: r.range(8, 20)});
    const bs = town(w, spots, {towers: 22, face: false});
    bs.forEach(b => b.g.rotation.y = 0);
    const park = w.forest(scatter(46, r, {x0: -32, x1: 32, z0: 9, z1: 44, gap: 6, ok: (x, z) => Math.hypot(x, z - 27) > 10}), 'broad');
    const pond = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshStandardMaterial({color: '#3d7f8f', roughness: .08, metalness: .4})); pond.rotation.x = -Math.PI / 2; pond.position.set(0, .2, 27); w.add(pond);
    const cs = cars(w, [[-60, .8], [-20, .8], [16, -4.6, Math.PI], [56, -4.6, Math.PI], [72, 52], [-30, 56, Math.PI], [-44, 30, Math.PI / 2], [44, -16, Math.PI / 2]]);
    const haze = w.puffs(260);
    let last = -1;
    const flatten = () => {
      const mats = new Map();
      const paintObj = (obj, T, jitter = 0) => obj.traverse(o => { if (!o.isMesh) return; const key = Math.round(T + noise(o.id, 3) * jitter) + (o.isInstancedMesh ? 'i' : ''); if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({color: '#000000', emissive: hot(parseInt(key))})); o.material = mats.get(key); });
      return paintObj;
    };
    let paintT = null, thermalMats = null;
    if (thermal) {
      w.env({fog: 0, cover: 0, top: '#0b0a30', horizon: '#1d1458', sun: 1, hemi: 1, shadow: 120});
      thermalMats = {roof: new THREE.MeshLambertMaterial({color: '#222222'}), wall: new THREE.MeshLambertMaterial({color: '#222222'}), tree: new THREE.MeshLambertMaterial({color: '#111111'}), road: new THREE.MeshLambertMaterial({color: '#222222'}), water: new THREE.MeshLambertMaterial({color: '#111111'}), car: new THREE.MeshLambertMaterial({color: '#222222'}), ground: new THREE.MeshLambertMaterial({color: '#000000', emissive: '#ffffff'})};
      for (const b of bs) b.g.traverse(o => { if (o.isMesh) o.material = o.position.y >= b.h ? thermalMats.roof : thermalMats.wall; });
      for (const m of roads) { m.material = thermalMats.road; m.children.forEach(c => c.visible = false); }
      for (const c of cs) c.g.traverse(o => { if (o.isMesh) o.material = thermalMats.car; });
      park.trunk.material = park.leaf.material = thermalMats.tree; park.trees.forEach((tr, i) => park.tint(i, col('#ffffff'), col('#ffffff'))); park.trunk.geometry.deleteAttribute('color'); park.leaf.geometry.deleteAttribute('color'); park.trunk.geometry.userData.x = 1;
      pond.material = thermalMats.water;
      land.material.vertexColors = false; land.material.map = null; land.material.normalMap = null; land.material.color.set('#000000'); land.material.needsUpdate = true;
      const attr = land.geometry.attributes.color;
      land.material.emissive.set('#ffffff'); land.material.onBeforeCompile = s => { s.vertexShader = 'attribute vec3 color; varying vec3 vT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=color;'); s.fragmentShader = 'varying vec3 vT;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=vT;'); };
    }
    return {
      update(t, dt, raw) {
        const k = smooth(3, 22, t), air = lerp(31, PEAK, k), over = air - 31;
        if (thermal) {
          const set = (m, T) => m.emissive.copy(hot(T)).multiplyScalar(.9);
          set(thermalMats.road, air + 8 + k * 20); set(thermalMats.roof, air + 6 + k * 16); set(thermalMats.wall, air + 2 + k * 8); set(thermalMats.tree, air - 4 + over * -.1); set(thermalMats.water, air - 9); set(thermalMats.car, air + 10 + k * 18);
          if (Math.abs(t - last) > .5) { last = t; land.userData.recolor((x, z) => hot(inPark(x, z) ? air - 2 + fbm(x * .1, z * .1) * 3 : air + 5 + k * 14 + (fbm(x * .06, z * .06) - .5) * 6)); }
        } else {
          w.exposure = .9 + k * .12;
          w.env({fog: .001 + k * (.0016 + L * .0005), cover: .12, top: k > .5 ? '#5f97cf' : '#3f7fcf', horizon: k > .5 ? '#eed9b6' : '#c3dbf0', sun: 2 + k, sunColor: k > .5 ? '#fff0c4' : '#fff6e4', sunPos: [.25, .92, .25], hemiGround: '#9a7c5c', shadow: 130});
          if (r() < dt * k * 16) haze.emit({x: r.range(-110, 110), y: 1, z: r() < .5 ? -2 + r.range(-4, 4) : 54 + r.range(-3, 3), vy: r.range(2, 5), vx: r.range(-1, 1), life: r.range(2, 3.5), s0: 4, s1: 12, a: .09 + L * .02, color: col('#fff2d0'), drag: .1, ground: -4});
        }
        w.sound = {};
      },
      read: t => { const k = smooth(3, 22, t), air = lerp(31, PEAK, k); return [['气温', 'Air', Math.round(air) + ' °C'], ['沥青路面（示意）', 'Asphalt (illustrative)', Math.round(air + 8 + k * 20) + ' °C']]; }
    };
  }
};

/* ================= locust swarm ================= */
export const locust = {
  id: 'locust', dur: 34, view: {yaw: .3, pitch: .3, dist: 105, target: [0, 8, 0]},
  level: {name: ['虫群规模', 'Swarm size'], def: 1, list: [['小群', 'Small'], ['大群', 'Large'], ['超大群', 'Huge']]},
  stages: [[0, '雨后植被茂盛，蝗虫大量繁殖并由独居变为群居。', 'After good rains locusts breed fast and switch from loners to swarmers.'],
    [7, '虫群像一朵乌云飞来。', 'The swarm arrives like a dark cloud.'],
    [14, '它们落地啃食。一平方公里的虫群一天能吃掉约 3.5 万人的口粮。', 'They land and feed. A swarm of one square kilometre can eat as much in a day as about 35,000 people.'],
    [27, '飞走时只剩光秆。早期监测和喷药是主要办法。', 'They leave bare stalks. Early monitoring and spraying are the main defences.']],
  build(w, L) {
    const r = w.r, N = [1800, 4500, 8000][L];
    w.env({fog: .0022, cover: .2, sunPos: [.5, .7, .3], shadow: 110, horizon: '#d8d4c2'});
    const soil = patchy('#96815a', '#a8905f', '#7f7048', .08);
    w.terrain({size: 600, seg: 100, color: soil, repeat: 70});
    town(w, [{x: -34, z: -34}, {x: -16, z: -40}, {x: 30, z: -36}]);
    const crops = [];
    for (let x = -50; x <= 50; x += 1.8) for (let z = -18; z <= 34; z += 2.6) crops.push({x: x + r.range(-.4, .4), z: z + r.range(-.3, .3), left: 1, v: r()});
    const stalk = new THREE.CylinderGeometry(.07, .09, 2.2, 5); stalk.translate(0, 1.1, 0);
    const leaf = new THREE.ConeGeometry(.62, 1.9, 6); leaf.translate(0, 1.35, 0);
    const stalks = new THREE.InstancedMesh(stalk, std({color: '#a99256'}), crops.length), leaves = new THREE.InstancedMesh(leaf, std({color: '#ffffff'}), crops.length);
    leaves.castShadow = true; w.add(stalks, leaves);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), green = col('#6da03a'), brown = col('#b79a52');
    const put = i => { const c = crops[i]; e.set(0, c.v * 6, 0); q.setFromEuler(e); m.compose(V3(c.x, 0, c.z), q, V3(1, .85 + c.v * .3, 1)); stalks.setMatrixAt(i, m); m.compose(V3(c.x, 0, c.z), q, V3(c.left, (.85 + c.v * .3) * (.3 + c.left * .7), c.left)); leaves.setMatrixAt(i, m); leaves.setColorAt(i, brown.clone().lerp(green, c.left)); };
    crops.forEach((c, i) => put(i));
    const trees = w.forest(scatter(70, r, {x0: -130, x1: 130, z0: -100, z1: 100, gap: 8, ok: (x, z) => Math.abs(x) > 60 || z < -50 || z > 48}), 'broad');
    /* one locust: a body and two wings */
    const bug = new THREE.BufferGeometry();
    bug.setAttribute('position', new THREE.Float32BufferAttribute([0, .06, .5, .09, 0, -.45, -.09, 0, -.45, 0, .06, .15, .75, .1, -.3, .05, .06, -.25, 0, .06, .15, -.05, .06, -.25, -.75, .1, -.3], 3));
    bug.computeVertexNormals();
    const swarm = new THREE.InstancedMesh(bug, new THREE.MeshLambertMaterial({color: '#ffffff', side: THREE.DoubleSide}), N);
    swarm.frustumCulled = false; swarm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); w.add(swarm);
    const cloud = w.puffs(160);
    const bugs = Array.from({length: N}, (_, i) => { swarm.setColorAt(i, col(r.pick(['#5a4a10', '#7a641c', '#3e3010', '#8c7426', '#2e250c']))); const a = r() * TAU, b = Math.acos(r.range(-1, 1)), d = Math.cbrt(r()); return {x: Math.sin(b) * Math.cos(a) * d, y: Math.cos(b) * d, z: Math.sin(b) * Math.sin(a) * d, p: r() * TAU, s: r.range(.7, 1.25), lands: r() < .45, lx: r.range(-48, 48), lz: r.range(-16, 32), ly: r.range(.2, 2.2)}; });
    let lastEat = -1;
    return {
      update(t, dt, raw) {
        const tt = raw || t;
        const cx = lerp(-190, 6, smooth(3, 17, t)) + smooth(27, 34, t) * 190, cy = lerp(34, 13, smooth(9, 18, t)) + smooth(27, 34, t) * 20;
        const feed = smooth(13, 19, t) * (1 - smooth(26, 29, t));
        for (let i = 0; i < N; i++) {
          const b = bugs[i];
          let x = cx + b.x * (46 + L * 8) + Math.sin(tt * 2.2 + b.p) * 3 + Math.sin(tt * .5 + b.y * 4) * 6, y = cy + b.y * (11 + L * 3) + Math.sin(tt * 3.1 + b.p * 2) * 1.6, z = b.z * (36 + L * 6) + Math.cos(tt * 1.7 + b.p) * 3;
          let settle = 0;
          if (b.lands && feed > 0) { settle = clamp(feed * 1.6 - noise(b.p, 1) * .6); x = lerp(x, b.lx, settle); y = lerp(y, b.ly, settle); z = lerp(z, b.lz, settle); }
          const flap = settle > .9 ? .25 : .45 + Math.abs(Math.sin(tt * 26 + b.p)) * .9;
          e.set(Math.sin(tt * 2 + b.p) * .15, Math.PI / 2 + Math.sin(tt + b.p) * .5 + (settle > .9 ? b.p : 0), 0); q.setFromEuler(e);
          m.compose(V3(x, y, z), q, V3(b.s * flap * 1.8, b.s * 1.8, b.s * 1.8));
          swarm.setMatrixAt(i, m);
        }
        swarm.instanceMatrix.needsUpdate = true;
        if (t > 4 && t < 30 && r() < dt * 14) cloud.emit({x: cx + r.range(-35, 35), y: cy + r.range(-5, 8), z: r.range(-26, 26), life: 2.4, s0: 14, s1: 22, a: .1 + L * .05, color: col('#6e5a22'), drag: 0, ground: -10});
        if (Math.abs(t - lastEat) > .4) {
          lastEat = t;
          const eaten = smooth(13, 30, t) * (.55 + L * .22);
          crops.forEach((c, i) => { const left = clamp(1 - clamp(eaten * 1.8 - c.v * .7 - noise(c.x * .06, c.z * .06) * .5)); if (Math.abs(left - c.left) > .02) { c.left = left; put(i); } });
          leaves.instanceMatrix.needsUpdate = true; leaves.instanceColor.needsUpdate = true;
        }
        w.sound = {swarm: smooth(4, 14, t) * (1 - smooth(29, 34, t)) * (.4 + L * .3), wind: .08};
      },
      read: t => { const left = crops.reduce((a, c) => a + c.left, 0) / crops.length; return [['田里剩下的叶子', 'Leaves left in field', Math.round(left * 100) + '%'], ['一大群可达', 'A big swarm can be', ['每平方公里数千万只', 'tens of millions per km²']]]; }
    };
  }
};
