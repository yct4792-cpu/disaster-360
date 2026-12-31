/* Added lessons about the ground: liquefaction, land subsidence, rockfall and lahar. */
import * as THREE from 'three';
import {V3, clamp, lerp, smooth, noise, col, rockTex} from './core.js';
import {std, patchy, scatter, town, section} from './scenery.js';
import {house, road} from './props.js';
import {lineChart} from '../app/chart.js';

const series = (dur, fn, n = 90) => Array.from({length: n + 1}, (_, i) => [i / n * dur, fn(i / n * dur)]);

/* ================= liquefaction ================= */
const STRENGTH = [.45, .9, 1.5];
const shaking = t => smooth(3, 6, t) * (1 - smooth(18, 22, t));
const ru = (t, L) => { let p = 0; for (let s = 0; s < t; s += .25) p += .25 * (shaking(s) * STRENGTH[L] / 9 - (shaking(s) < .1 ? p * .045 : 0)); return clamp(p); };
const sink = (t, L) => { let y = 0; for (let s = 0; s < t; s += .25) { const r = ru(s, L); if (r > .7) y += .25 * (r - .7) * shaking(s) * STRENGTH[L] * 22; } return y; };   // cm
export const liquefaction = {
  id: 'liquefaction', dur: 34, view: {yaw: .12, pitch: .13, dist: 112, target: [0, -4, 0], minPitch: 0},
  level: {name: ['摇晃强度', 'Shaking'], def: 1, list: [['较弱', 'Weak'], ['中等', 'Moderate'], ['强烈', 'Strong']]},
  stages: [[0, '右边的房子建在松散、泡着水的沙上；左边建在坚实的土上。', 'The house on the right stands on loose, waterlogged sand; the one on the left on firm ground.'],
    [4, '摇晃让沙粒想挤紧，但水一时排不出去，水压升高。', 'Shaking tries to pack the grains together, but the water cannot escape in time, so its pressure rises.'],
    [12, '水压够高时，沙粒不再互相支撑，地面像稠泥浆。房子下沉、倾斜。', 'When the pressure is high enough, grains stop supporting each other and the ground behaves like thick soup. The house sinks and tilts.'],
    [22, '摇晃停止后，水带着沙从地面冒出来，水压慢慢降下。', 'After the shaking, water and sand boil out of the ground while the pressure slowly falls.']],
  build(w, L) {
    const r = w.r;
    w.env({fog: .0004, shadow: 90, sunPos: [.35, .65, .65], hemi: 1.6});
    section(w, {x0: -72, x1: -2, bottom: -44, depth: 34, top: () => 0, grass: '#6f8a46', z: 0, seg: 40});
    const box = (bw, bh, bd, x, y, z, color, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), std({color, ...o})); m.position.set(x, y, z); m.receiveShadow = true; w.add(m); return m; };
    box(70, 6, 34, 34, -41, -17, '#6e5a42');
    box(70, 3, 34, 34, -1.5, -34.5, '#6f8a46');
    /* sand grains and the water between them */
    const n = w.quality === 'low' ? 520 : 900, grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.35, 1), std({color: '#d5b576', roughness: 1}), n);
    const base = [], m4 = new THREE.Matrix4();
    const perRow = Math.round(n / 13);
    for (let i = 0; i < n; i++) { const row = Math.floor(i / perRow); base.push([1.5 + (i % perRow) / perRow * 65 + r.range(-.7, .7) + (row % 2), -36.5 + row * 2.7 + r.range(-.4, .4), r.range(-5, -.6), r() * 6]); }
    grains.frustumCulled = false; w.add(grains);
    const water = box(68, 31, 4, 34, -20.5, -7.5, '#3f8fd0', {transparent: true, opacity: .42, depthWrite: false});
    const firm = house(r, {w: 14, d: 10, h: 7}); firm.position.set(-36, .2, -10); w.add(firm);
    const soft = house(r, {w: 14, d: 10, h: 7}); soft.position.set(32, .2, -10); w.add(soft);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 22, 20), std({color: '#8d99a6', roughness: .4, metalness: .5})); pipe.rotation.z = Math.PI / 2; pipe.position.set(56, -13, -2); w.add(pipe);
    w.label(V3(-36, 18, -10), ['坚实地基', 'Firm ground']); w.label(V3(32, 18, -10), ['松散湿沙', 'Loose wet sand']); w.label(V3(56, -9, 0), ['埋在地下的管道', 'Buried pipe'], 'small');
    const boils = w.puffs(360);
    return {
      update(t, dt, raw) {
        const p = ru(t, L), s = sink(t, L), sh = shaking(t) * STRENGTH[L], tt = raw || t;
        const jx = w.stage.calm ? 0 : Math.sin(tt * 23) * sh * .5;
        for (let i = 0; i < n; i++) {
          const [x, y, z, ph] = base[i], loose = smooth(.55, 1, p);
          m4.makeTranslation(x + Math.sin(tt * 11 + ph) * (sh * .35 + loose * .5) + jx, y - (y + 36) * .045 * smooth(18, 32, t) * p + Math.cos(tt * 9 + ph) * loose * .45, z);
          grains.setMatrixAt(i, m4);
        }
        grains.instanceMatrix.needsUpdate = true;
        water.material.opacity = .3 + p * .32;
        soft.position.set(32 + jx, .2 - s / 100 * 7, -10); soft.rotation.z = -Math.min(.3, s / 300);
        firm.position.x = -36 + jx;
        pipe.position.y = -13 + smooth(.7, 1, p) * 5 * STRENGTH[L] / 1.5 + smooth(10, 24, t) * (p > .7 ? 2 : 0);
        if (dt && p > .65 && t < 30) for (let i = 0; i < dt * 30 * (p - .6) * 3; i++) { const x = r.pick([8, 19, 48]) + r.range(-.8, .8); boils.emit({x, y: .5, z: r.range(-6, -2), vx: r.range(-2, 2), vy: r.range(3, 8), g: 12, life: .9, s0: 1.2, s1: 3.2, a: .75, color: col(r() < .5 ? '#c9a86a' : '#a8c4d4'), ground: .2}); }
        w.shake = sh * .1;
        w.sound = {rumble: clamp(sh), water: p * .5};
      },
      read: t => [['水压比（0–100%）', 'Pore-water pressure ratio', `${Math.round(ru(t, L) * 100)}%`], ['右屋下沉（模型）', 'Right house settles (model)', `${Math.round(sink(t, L))} cm`], ['左屋下沉', 'Left house settles', '0 cm']]
    };
  },
  chart: (t, item) => { const L = item.level ?? 1; return lineChart({series: [{name: ['水压比 %', 'Pressure ratio %'], color: '#1f6fb2', data: series(34, s => ru(s, L) * 100)}, {name: ['下沉 cm', 'Settlement cm'], color: '#d9551f', data: series(34, s => sink(s, L))}], t, xmax: 34, ymax: 130, xLabel: ['秒', 'seconds'], label: ['水压和下沉随时间', 'Pressure and settlement over time']}); }
};

/* ================= land subsidence ================= */
const PUMP = [.35, 1, 1.8];                 // metres of settlement in the long run
const YEARS = 40, yr = t => t / 34 * YEARS;
const settle = (y, L) => PUMP[L] * (1 - Math.exp(-Math.max(0, y - 2) / 16));
export const subsidence = {
  id: 'subsidence', dur: 34, view: {yaw: .1, pitch: .12, dist: 140, target: [0, -14, 0], minPitch: 0},
  level: {name: ['抽水量', 'Pumping'], def: 1, list: [['少', 'Little'], ['多', 'Much'], ['非常多', 'Very much']]},
  stages: [[0, '地下的含水层和黏土层撑着地面。河水在堤内。', 'Water-bearing and clay layers underground hold up the land. The river stays behind its bank.'],
    [6, '长期抽地下水，水位下降，黏土层里的水也慢慢被挤出。', 'Long-term pumping lowers the water level and slowly squeezes water out of the clay.'],
    [16, '黏土层变薄，地面一年下沉一点，很难察觉。', 'The clay gets thinner and the ground sinks a little each year, hard to notice.'],
    [26, '地面比以前低，更容易淹水。停止抽水通常也不能完全恢复。', 'The land is now lower and floods more easily. Stopping pumping usually does not fully undo it.']],
  build(w, L) {
    const r = w.r;
    w.env({fog: .0004, shadow: 110, sunPos: [.35, .65, .65], hemi: 1.6});
    const flat = (color, o = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), std({color, ...o})); w.add(m); return m; };
    const rock = flat('#6b6560'), sand = flat('#cfae72'), clay = flat('#9a6a55'), soil = flat('#7d6445'), grass = flat('#6f8a46');
    const table = flat('#3f8fd0', {transparent: true, opacity: .55, depthWrite: false});
    const put = (m, x0, x1, y0, y1, z0 = -30, z1 = 0) => { m.scale.set(x1 - x0, Math.max(.05, y1 - y0), z1 - z0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
    const homes = [-38, -18, 4, 24].map(x => { const h = house(r, {w: 11, d: 9, h: 6}); h.position.set(x, 0, -14); w.add(h); return h; });
    /* the well and its pipe */
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 34, 12), std({color: '#56636f', metalness: .6, roughness: .35})); pipe.position.set(44, -15, 1); w.add(pipe);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(5, 4, 4), std({color: '#2f6f9e'})); pump.position.set(44, 3, -1); w.add(pump);
    const flow = w.puffs(160);
    /* river behind a bank that does not sink as much */
    const bank = flat('#8a8378'); const river = flat('#2f7fa0', {transparent: true, opacity: .9});
    /* a mark on a deep pile stays put, showing how far the ground has dropped */
    const mark = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 44, 10), std({color: '#e8e2d4'})); mark.position.set(-52, -20, 1); w.add(mark);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(6, .5, 1), new THREE.MeshBasicMaterial({color: col('#ffb000'), toneMapped: false})); tick.position.set(-52, 2, 1.6); w.add(tick);
    w.label(V3(-52, 8, 2), ['固定标记', 'Fixed mark'], 'small'); w.label(V3(44, 9, 2), ['抽水井', 'Well']); w.label(V3(-6, -26, 2), ['含水层', 'Water-bearing sand'], 'small'); w.label(V3(-6, -14, 2), ['黏土层：被压实', 'Clay: compacting'], 'small'); w.label(V3(60, 10, 0), ['河与堤', 'River and bank'], 'small');
    const EX = 6;    // settlement is drawn 6 times larger
    return {
      update(t, dt) {
        const d = settle(yr(t), L) * EX, head = -8 - settle(yr(t), L) * 7;
        put(rock, -58, 58, -48, -34); put(sand, -58, 58, -34, -20); put(clay, -58, 58, -20, -6 - d); put(soil, -58, 58, -6 - d, -.8 - d); put(grass, -58, 58, -.8 - d, -d);
        put(table, -57, 57, -34, Math.min(head, -d - 1), -29, .4);
        for (const h of homes) h.position.y = -d;
        homes[3].rotation.z = -Math.min(.09, d * .01);
        pump.position.y = 2 - d;
        put(bank, 54, 58, -d - 1, -d * .35 + 3.5, -30, 0); put(river, 58, 72, -20, 1.6, -30, 0);
        if (dt && t > 4 && t < 33) { if (w.r() < dt * (8 + L * 8)) flow.emit({x: 46.5, y: 3 - d, z: 0, vx: w.r.range(4, 7), vy: w.r.range(0, 2), g: 9, life: .7, s0: .8, s1: 2, a: .8, color: col('#9fd0ee'), ground: -d}); }
        w.sound = {water: .2};
      },
      read: t => [['年份', 'Year', [`第 ${Math.round(yr(t))} 年`, `year ${Math.round(yr(t))}`]], ['地面下沉（模型）', 'Land has sunk (model)', `${Math.round(settle(yr(t), L) * 100)} cm`], ['河面比地面高', 'River above the land', `${Math.round((settle(yr(t), L) + .27) * 100)} cm`]]
    };
  },
  chart: (t, item) => { const L = item.level ?? 1; return lineChart({series: [{name: ['下沉 cm', 'Sinking cm'], color: '#8a4b2a', data: series(YEARS, y => settle(y, L) * 100)}], t: yr(t), xmax: YEARS, ymax: 190, xLabel: ['年', 'years'], label: ['地面累计下沉', 'Total land sinking']}); }
};

/* ================= rockfall ================= */
const MASS = [200, 2000, 12000];            // kg
const cliffY = x => x < -18 ? 62 + (noise(x * .2, 1) - .5) * 4 : x < -2 ? lerp(62, 18, (x + 18) / 16) : x < 46 ? lerp(18, 0, smooth(-2, 46, x)) : 0;
function fall(L) {
  const dt = .05, out = []; let x = -17.5, y = cliffY(-17.5) + 3, vx = 2, vy = 0, stopped = false, caught = false;
  const radius = [1.3, 2.4, 3.8][L], e = .34;
  for (let t = 0; t <= 26.001; t += dt) {
    if (t > 5 && !stopped) {
      vy -= 9.8 * dt; x += vx * dt; y += vy * dt;
      const g = cliffY(x) + radius;
      if (y < g) {
        const sl = (cliffY(x + .6) - cliffY(x - .6)) / 1.2, len = Math.hypot(sl, 1), nx = -sl / len, ny = 1 / len;
        const vn = vx * nx + vy * ny;
        if (vn < 0) { const tx = vx - vn * nx, ty = vy - vn * ny; const keep = x > 24 ? .93 : .985; vx = tx * keep - vn * nx * e; vy = ty * keep - vn * ny * e; }
        y = g;
      }
      /* the fence at x = 52 holds rocks up to its rating; a very large one breaks through, slower */
      if (x + radius >= 52 && !caught) { caught = true; if (L < 2) { x = 52 - radius; stopped = true; vx = vy = 0; } else vx *= .45; }
      if (x > 34 && Math.hypot(vx, vy) < 1.2) stopped = true;
      if (x > 74) stopped = true;
    }
    out.push({t, x, y, speed: stopped ? 0 : Math.hypot(vx, vy)});
  }
  return {frames: out, radius};
}
const falls = {};
const fallFor = L => falls[L] || (falls[L] = fall(L));
const fallAt = (L, t) => fallFor(L).frames[Math.min(fallFor(L).frames.length - 1, Math.round(t / .05))];
export const rockfall = {
  id: 'rockfall', dur: 26, view: {yaw: .08, pitch: .16, dist: 165, target: [6, 22, 0], minPitch: 0},
  level: {name: ['石块大小', 'Rock size'], def: 1, list: [['约 200 公斤', 'about 200 kg'], ['约 2 吨', 'about 2 t'], ['约 12 吨', 'about 12 t']]},
  stages: [[0, '陡崖上的裂缝里渗进雨水，树根也在撑开缝隙。', 'Rain seeps into cracks in the cliff, and roots push them wider.'],
    [5, '石块松脱，落下、弹跳、越滚越快。', 'A block breaks loose, falls, bounces and gathers speed.'],
    [9, '缓冲带和防护网吸收能量。太大的石头可能冲破防护网。', 'A buffer zone and a catch fence absorb energy. A very large rock can break through.'],
    [18, '远离崖脚，留意新的小石子掉落和裂缝。', 'Stay away from the cliff foot and watch for new cracks or small stones.']],
  build(w, L) {
    const r = w.r, run = fallFor(L);
    w.env({fog: .0007, shadow: 130, sunPos: [.55, .6, .5]});
    section(w, {x0: -75, x1: 95, bottom: -20, depth: 60, top: cliffY, grass: '#8a8272', z: 6, seg: 170});
    w.terrain({size: 700, seg: 90, height: (x, z) => (noise(x * .02, z * .02) - .5) * 3 - 21, color: patchy('#5d7a3a', '#748944', '#8a8055', .03)});
    w.forest(scatter(50, r, {x0: -72, x1: -26, z0: -50, z1: 0, gap: 5, height: cliffY, s: [.7, 1.1]}), 'pine');
    w.forest(scatter(16, r, {x0: 82, x1: 94, z0: -50, z1: 0, gap: 4, height: () => 0, s: [.7, 1]}), 'broad');
    const h = house(r, {w: 10, d: 9, h: 6}); h.position.set(70, 0, -8); w.add(h);
    w.add(road(62, -55, 62, 6, 6, () => .1));
    for (let z = -26; z <= 6; z += 6.4) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 8, 8), std({color: '#555f68', metalness: .6})); p.position.set(52, 4, z); w.add(p); }
    const net = new THREE.Mesh(new THREE.PlaneGeometry(32, 7, 26, 6), new THREE.MeshBasicMaterial({color: '#2e3a44', wireframe: true})); net.rotation.y = Math.PI / 2; net.position.set(52, 4, -10); w.add(net);
    const rockMat = std({map: rockTex(), color: '#b9aea0', roughness: 1, flatShading: true});
    const geo = new THREE.IcosahedronGeometry(run.radius, 1); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = .78 + noise(p.getX(i) * 1.7 + 3, p.getY(i) * 1.7 + p.getZ(i)) * .5; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, rockMat); rock.castShadow = true; w.add(rock);
    w.label(V3(-18, 72, 0), ['松动的石块', 'Loose block'], 'small'); w.label(V3(52, 13, 6), ['防护网', 'Catch fence']); w.label(V3(24, 14, 6), ['缓冲带', 'Buffer zone'], 'small');
    const dust = w.puffs(260);
    let lastV = 0;
    return {
      update(t, dt) {
        const f = fallAt(L, t);
        rock.position.set(f.x, f.y, -2);
        rock.rotation.z = -(f.x + 17.5) / run.radius; rock.rotation.x = (f.x + 17.5) * .13;
        if (dt && t > 5 && Math.abs(f.speed - lastV) > 3) { for (let i = 0; i < 6 + L * 6; i++) dust.emit({x: f.x + r.range(-2, 2), y: cliffY(f.x) + 1, z: r.range(-5, 2), vx: r.range(-4, 5), vy: r.range(1, 6), g: 3, life: 1.6, s0: 2, s1: 6 + L * 2, a: .5, color: col('#b7a892'), ground: cliffY(f.x)}); w.boom(.25 + L * .15, {freq: 200, dur: .6}); }
        lastV = f.speed;
        w.sound = {rumble: f.speed > 3 ? .5 : 0};
      },
      read: t => { const f = fallAt(L, t); return [['速度（模型）', 'Speed (model)', `${Math.round(f.speed * 3.6)} km/h`], ['下落高度', 'Height dropped', `${Math.round(Math.max(0, cliffY(-17.5) + 3 - f.y))} m`], ['运动能量', 'Energy of motion', `${Math.round(.5 * MASS[L] * f.speed ** 2 / 1000)} kJ`]]; }
    };
  },
  chart: (t, item) => { const L = item.level ?? 1; return lineChart({series: [{name: ['石块速度 km/h', 'Rock speed km/h'], color: '#6b625b', data: fallFor(L).frames.filter((f, i) => i % 4 === 0).map(f => [f.t, f.speed * 3.6])}], t, xmax: 26, xLabel: ['秒', 'seconds'], label: ['石块速度随时间', 'Rock speed over time']}); }
};

/* ================= lahar ================= */
const valleyX = z => Math.sin(z / 55) * 16;
const laharH = (x, z) => {
  const d = Math.abs(x - valleyX(z));
  const down = z < -60 ? 16 + (-60 - z) * .42 : 16 - (z + 60) * .06;
  return down + smooth(7, 34, d) * 16 + smooth(60, 200, d) * 10 + (noise(x * .05, z * .05) - .5) * 2.4;
};
const laharFront = (t, L) => t < 6 ? -230 : Math.min(230, -230 + (t - 6) * (13 + L * 4));
export const lahar = {
  id: 'lahar', dur: 36, view: {yaw: .75, pitch: .4, dist: 200, target: [0, 14, 20]},
  level: {name: ['降雨', 'Rain'], def: 1, list: [['小雨', 'Light'], ['大雨', 'Heavy'], ['暴雨', 'Torrential']]},
  stages: [[0, '以前的喷发在山坡上留下厚厚的松散火山灰。', 'An earlier eruption left thick loose ash on the slopes.'],
    [4, '大雨冲刷火山灰，变成像湿混凝土一样的泥流。', 'Heavy rain turns the ash into a flow as thick as wet concrete.'],
    [12, '泥流沿河谷冲下，带着石头和树木，可能走很远。', 'It rushes down the river valley carrying rocks and trees, and can travel far.'],
    [24, '听到警报要离开河谷，往两边高处走。', 'When the warning sounds, leave the valley and climb the sides.']],
  build(w, L) {
    const r = w.r;
    w.env({fog: .001, cover: .85, sun: 1.3, hemi: 1.5, top: '#596e85', horizon: '#b7c2cc', cloud: '#c3ccd4', shade: '#545e69', shadow: 180, sunPos: [-.4, .6, .5]});
    const green = patchy('#47652f', '#5d7636', '#77714a', .03), ashc = patchy('#8d8780', '#9d978e', '#6d665f', .05);
    w.terrain({size: 800, seg: w.quality === 'low' ? 190 : 260, height: laharH, color: (x, z) => z < -40 + noise(x * .04, 2) * 30 ? ashc(x, z) : Math.abs(x - valleyX(z)) < 10 ? col('#8a7a5c').clone() : green(x, z), repeat: 70});
    const vx = valleyX(70);
    town(w, scatter(16, r, {x0: vx - 26, x1: vx + 26, z0: 52, z1: 96, gap: 11, height: laharH, ok: (x, z) => Math.abs(x - valleyX(z)) > 9 && Math.abs(x - valleyX(z)) < 22}).map(p => ({x: p.x, z: p.z})), {height: laharH});
    town(w, [{x: vx + 62, z: 70}, {x: vx + 76, z: 92}], {height: laharH});
    w.forest(scatter(w.quality === 'low' ? 260 : 480, r, {x0: -200, x1: 200, z0: -30, z1: 220, gap: 6, height: laharH, ok: (x, z) => Math.abs(x - valleyX(z)) > 24}), 'broad');
    const bx = valleyX(40), deck = new THREE.Mesh(new THREE.BoxGeometry(34, 1.4, 6), std({color: '#8b8f96'})); deck.position.set(bx, laharH(bx, 40) + 6, 40); deck.castShadow = true; w.add(deck);
    /* the flow: a ribbon down the valley that grows behind its front */
    const n = 200, across = 10, geo = new THREE.BufferGeometry(), pos = new Float32Array((n + 1) * (across + 1) * 3), cols = new Float32Array((n + 1) * (across + 1) * 3), idx = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < across; j++) { const a = i * (across + 1) + j; idx.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.setIndex(idx);
    const mud = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .42, metalness: .08})); mud.frustumCulled = false; w.add(mud);
    const depthMax = [2.2, 4.2, 7][L];
    const rocks = w.debris(260, () => -100), splash = w.puffs(420), rain = w.fall(3400, {color: '#d3dee8', opacity: .4, box: 220, high: 90, streak: 3});
    const c1 = col('#6b5538'), c2 = col('#8f7a58'), tmp = new THREE.Color();
    const boulders = Array.from({length: 40}, () => ({o: r() * 90, x: r.range(-.6, .6), s: r.range(.8, 2.4)}));
    for (const b of boulders) rocks.add({x: 0, y: -100, z: 0, sx: b.s, sy: b.s * .8, sz: b.s, color: r() < .3 ? '#4a3a28' : '#57514b', spin: 3, fly: true});
    w.label(V3(vx, laharH(vx, 70) + 22, 70), ['河谷里的村庄', 'Village in the valley']); w.label(V3(vx + 70, laharH(vx + 70, 80) + 16, 80), ['高处', 'Higher ground'], 'small'); w.label(V3(0, laharH(0, -150) + 16, -150), ['山坡上的松散火山灰', 'Loose ash on the slope'], 'small');
    return {
      floor: laharH,
      update(t, dt, raw) {
        const front = laharFront(t, L), tt = raw || t;
        for (let i = 0; i <= n; i++) {
          const z = lerp(-230, 230, i / n), behind = front - z, depth = behind > 0 ? depthMax * smooth(0, 22, behind) * (1 - smooth(120, 300, behind) * .5) : 0;
          const x0 = valleyX(z), half = 6 + depth * 2.4, floorY = laharH(x0, z);
          for (let j = 0; j <= across; j++) {
            const k = (i * (across + 1) + j) * 3, u = j / across * 2 - 1, x = x0 + u * half;
            const surf = floorY + depth + (w.stage.calm ? 0 : Math.sin(z * .2 - tt * 5 + u * 3) * .35 * Math.min(1, depth));
            pos[k] = x; pos[k + 1] = depth > .1 ? Math.max(surf, floorY - 1) : floorY - 3; pos[k + 2] = z;
            tmp.copy(c1).lerp(c2, noise(u * 4 + 7, z * .06 - tt * 2.2)); cols[k] = tmp.r; cols[k + 1] = tmp.g; cols[k + 2] = tmp.b;
          }
        }
        geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
        rocks.list.forEach((d, i) => { const b = boulders[i], z = front - 4 - b.o, x = valleyX(z) + b.x * 14; d.x = x; d.z = z; d.y = front > z && z > -225 ? laharH(valleyX(z), z) + depthMax * .9 : -100; d.rx = tt * 2 + i; d.rz = tt + i; rocks.place(i, d); });
        rocks.mesh.instanceMatrix.needsUpdate = true;
        rain.amount = smooth(2, 5, t) * [.35, .65, 1][L];
        if (dt && front > -200 && front < 225) for (let i = 0; i < dt * 45; i++) { const x = valleyX(front) + r.range(-9, 9); splash.emit({x, y: laharH(valleyX(front), front) + r.range(1, depthMax + 1), z: front + r.range(-3, 2), vx: r.range(-4, 4), vy: r.range(2, 7), vz: r.range(2, 8), g: 12, life: .9, s0: 1.5, s1: 4, a: .6, color: col('#8a755a'), ground: -10}); }
        w.sound = {rain: rain.amount, rumble: front > -100 && front < 200 ? .7 : 0, water: .4};
      },
      read: t => { const f = laharFront(t, L), km = v => ((v + 230) * 40 / 1000); return [['泥流前缘（模型）', 'Flow front (model)', `${km(f).toFixed(1)} km`], ['到村庄还有', 'Distance to village', f >= 70 ? ['已到达', 'arrived'] : `${(km(70) - km(f)).toFixed(1)} km`], ['谷底泥深', 'Depth in the valley', `${depthMax.toFixed(1)} m`]]; }
    };
  },
  chart: (t, item) => { const L = item.level ?? 1; return lineChart({series: [{name: ['泥流前缘 km', 'Flow front km'], color: '#7a5c34', data: series(36, s => (laharFront(s, L) + 230) * .04)}], t, xmax: 36, xLabel: ['秒（动画时间）', 'animation seconds'], label: ['泥流前进距离', 'Lahar travel distance'], marks: [{x: 6 + 300 / (13 + L * 4), name: ['到村庄', 'at village']}]}); }
};
