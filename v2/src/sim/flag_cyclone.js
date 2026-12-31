/* Tropical cyclone flagship: eye, eyewall, rain, wind and surge all read from model/cyclone.js,
   seen from a coastal town, from high above, or from space. */
import * as THREE from 'three';
import {V3, TAU, clamp, lerp, smooth, noise, col} from './core.js';
import {std, patchy, scatter, town, shatter} from './scenery.js';
import {road, powerLine} from './props.js';
import {cyclone as v1} from './wind.js';
import * as C from '../model/cyclone.js';
import {S} from '../app/core.js';
import {lineChart} from '../app/chart.js';

const DUR = 60, K = C.HOURS / DUR;
const catOf = item => item?.level ?? 3, placeOf = item => item?.place || 'right';
const clock = h => `${Math.floor(h)}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;

function ground(w, L, o) {
  const r = w.r, place = placeOf(o);
  const grass = patchy('#627a42', '#84904f', '#9d947c', .04);
  const hgt = (x, z) => z < -22 ? -2 - smooth(-22, -200, z) * 14 : -2 + smooth(-22, 6, z) * 3.2 + smooth(40, 120, z) * 2.5 + smooth(120, 320, z) * (6 + noise(x * .02, z * .02) * 16);
  w.terrain({size: 800, seg: w.quality === 'low' ? 150 : 200, height: hgt, color: (x, z) => z < 4 ? col('#cdb98c').clone() : grass(x, z), repeat: 70});
  const water = w.water({size: 800, seg: 220, level: 0, amp: 1, deep: '#1c3e49', shallow: '#54807a', len: 1.3});
  const U = water.userData.u; U.shoreZ.value = -10;
  w.add(road(-240, 16, 240, 16, 7, hgt));
  const spots = [];
  for (const z of [30, 48, 68]) for (let x = -60; x <= 60; x += 17) if (r() < .85) spots.push({x: x + r.range(-3, 3), z: z + r.range(-3, 3)});
  const bs = town(w, spots, {height: hgt});
  const palms = w.forest(scatter(60, r, {x0: -90, x1: 90, z0: 4, z1: 28, gap: 6, height: hgt, ok: (x, z) => Math.abs(z - 16) > 4.6}), 'palm');
  const trees = w.forest(scatter(w.quality === 'low' ? 120 : 220, r, {x0: -220, x1: 220, z0: 80, z1: 260, gap: 6, height: hgt}), 'broad');
  w.add(powerLine([-90, -54, -18, 18, 54, 90].map(x => V3(x, 1.6, 21))));
  const debris = w.debris(1500, hgt), mist = w.puffs(600);
  const rain = w.fall(4500, {color: '#d8e2ec', opacity: .42, box: 190, high: 70, streak: 4});
  const post = new THREE.Group();
  for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1, 1.1), std({color: i % 2 ? '#f6f3ea' : '#d9551f'})); b.position.y = i + .5; post.add(b); }
  post.position.set(-26, -.4, -2); w.add(post);
  w.label(V3(-26, 13, -2), ['水位标尺（每格 1 米）', 'Sea-level staff (1 m marks)'], 'small');
  w.label(V3(0, 26, 52), ['沿海小镇', 'Coastal town']);
  let envKey = -1, acc = 0;
  return {
    view: {yaw: 2.35, pitch: .24, dist: 135, target: [0, 6, 22], min: 50, max: 420},
    floor: (x, z) => Math.max(hgt(x, z), 1),
    update(t, dt, raw) {
      const hours = t * K, s = C.station(place, hours, L), k = clamp(s.speed / 62), tt = raw || t;
      /* scene axes: x east, z north (inland) */
      const ux = s.u / Math.max(1, s.speed), uz = s.v / Math.max(1, s.speed);
      const clearEye = smooth(C.RMAX * .65, C.RMAX * .3, s.r), far = smooth(60, 190, s.r), sunny = Math.max(clearEye, far);
      const key = Math.round(sunny * 20) * 100 + Math.round(k * 20);
      if (key !== envKey) { envKey = key; w.env({top: sunny > .5 ? '#5b91c9' : '#3b4651', horizon: sunny > .5 ? '#c7dbe8' : '#87939d', cover: .96 - sunny * .66, cloud: sunny > .5 ? '#eef2f5' : '#7d8894', shade: '#353c46', fog: .0012 + clamp(s.rain / 40) * .004, sun: .9 + sunny * 1.6, hemi: 1.5, shadow: 140, wind: .02 + k * .25, swirl: .4, sunPos: [.4, .7, -.5]}); }
      U.level.value = s.surge; U.amp.value = .3 + k * 2.2; U.foam.value = k * .75; U.shoreZ.value = -10 + Math.max(0, s.surge) * 8;
      rain.amount = clamp(s.rain / 30); rain.v.set(ux * k * 70, -34, uz * k * 70);
      w.shake = k * k * .07;
      w.sound = {wind: k, rain: rain.amount, water: .3 + k * .4};
      const yaw = Math.atan2(ux, uz);
      palms.sway(tt, k * 1.45, yaw); trees.sway(tt, k * .7, yaw);
      if (dt && k > .25) {
        acc += dt;
        while (acc > .03) {
          acc -= .03;
          mist.emit({x: r.range(-100, 100) - ux * 50, y: r.range(1, 10), z: r.range(-30, 80) - uz * 40, vx: ux * k * r.range(25, 55), vz: uz * k * r.range(25, 55), life: r.range(1.2, 2.6), s0: 5, s1: 17, a: .12 + k * .16, color: col('#c3ccd4'), drag: .05, ground: -5});
          if (r() < k * k * (.2 + L * .12)) debris.add({x: r.range(-60, 60) - ux * 40, y: r.range(3, 14), z: r.range(20, 70) - uz * 30, sx: r.range(.3, 1.6), sy: r.range(.08, .22), sz: r.range(.3, 1), vx: ux * k * r.range(18, 40), vy: r.range(0, 8), vz: uz * k * r.range(18, 40), color: r.pick(['#4f6b31', '#8a5142', '#8a8378', '#6b5139', '#c7c2b6']), spin: 12});
        }
      }
      /* roofs go only where the model wind has actually been that strong */
      for (const b of bs) if (!b.down && !b.roofless && s.speed > 38 + b.v * 34 && b.phase < s.speed / 14) { b.roofless = true; shatter(b, debris, r, {roofOnly: true, vx: ux * 18, vy: 7, spread: 3}); w.boom(.45, {freq: 240, dur: 1}); }
    },
    read: t => readFor(o, t)
  };
}

/* high above: the storm's structure moving over the coast, drawn to scale (1 unit = 1 km) */
function cloudTexture() {
  const n = 768, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), img = g.createImageData(n, n), R = 210;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (x - n / 2) / n * 2 * R, dy = (n / 2 - y) / n * 2 * R, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const swirl = a - Math.log(Math.max(8, r) / C.RMAX) * 2.3;
    const tex = noise(Math.cos(swirl) * r * .05 + 9, Math.sin(swirl) * r * .05 + 4) * .65 + noise(dx * .09, dy * .09) * .35;
    const eyewall = Math.exp(-(((r - C.RMAX * 1.15) / 20) ** 2));
    const bands = Math.pow(Math.max(0, .5 + .5 * Math.sin(swirl * 3)), 1.6) * Math.exp(-r / 120);
    let v = clamp(eyewall * 1.15 + Math.exp(-r / 70) * .75 + bands * .9) * smooth(C.RMAX * .5, C.RMAX * .85, r) * smooth(R, R * .7, r);
    v = clamp(v * (.55 + tex * .9));
    const i = (y * n + x) * 4, shade = 205 + tex * 50;
    img.data[i] = shade; img.data[i + 1] = shade; img.data[i + 2] = shade + 4; img.data[i + 3] = v * 250;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function above(w, L, o) {
  const place = placeOf(o);
  w.env({top: '#27496e', horizon: '#9fc0dd', cover: 0, fog: 0, sun: 2, hemi: 1.6, sunPos: [.3, .8, .4], shadow: 300});
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), std({color: '#1c5f86', roughness: .55})); sea.rotation.x = -Math.PI / 2; w.add(sea);
  /* north is -z here, so the storm moves "up" the screen */
  const shore = x => (noise(x * .025, 3) - .5) * 14;
  const landShape = new THREE.Shape(); landShape.moveTo(-450, 450);
  for (let x = -450; x <= 450; x += 9) landShape.lineTo(x, shore(x) * (Math.abs(x - C.TOWNS[place]) < 14 ? 0 : 1));
  landShape.lineTo(450, 450); landShape.closePath();
  const land = new THREE.Mesh(new THREE.ShapeGeometry(landShape), std({color: '#5f8448', roughness: 1})); land.rotation.x = -Math.PI / 2; land.position.y = .6; w.add(land);
  const tx = C.TOWNS[place];
  const pin = new THREE.Mesh(new THREE.ConeGeometry(4, 16, 12), new THREE.MeshBasicMaterial({color: col('#ffb000'), toneMapped: false})); pin.rotation.x = Math.PI; pin.position.set(tx, 20, -C.TOWN_Y - 4); w.add(pin);
  const track = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 1.2, 140), V3(0, 1.2, -90)]), new THREE.LineDashedMaterial({color: '#ffffff', dashSize: 7, gapSize: 5})); track.computeLineDistances(); w.add(track);
  const tex = cloudTexture(), storm = new THREE.Group(); w.add(storm);
  const layers = [[5, .9, 1], [13, .55, .86]].map(([y, op, sc]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(420 * sc, 420 * sc), new THREE.MeshBasicMaterial({map: tex, transparent: true, opacity: op * (.75 + L * .06), depthWrite: false})); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 3; storm.add(m); return m; });
  /* wind arrows on a fixed grid, pointing and scaled by the model */
  const arrowGeo = new THREE.ConeGeometry(2.2, 9, 5); arrowGeo.rotateX(Math.PI / 2);
  const pts = []; for (let x = -150; x <= 150; x += 30) for (let y = -120; y <= 90; y += 30) pts.push([x, y]);
  const arrows = new THREE.InstancedMesh(arrowGeo, new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false, depthTest: false}), pts.length); arrows.renderOrder = 5; arrows.frustumCulled = false; w.add(arrows);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), calm = col('#ffffff'), strong = col('#ff5a2a'), tmp = new THREE.Color();
  const eyeLabel = w.label(V3(0, 24, 0), ['风眼', 'Eye']), wallLabel = w.label(V3(0, 24, 0), ['眼墙：风雨最强', 'Eyewall: strongest wind and rain'], 'small');
  w.label(V3(tx, 32, -C.TOWN_Y - 4), ['小镇', 'Town'], 'street');
  return {
    view: {yaw: 0, pitch: 1.12, dist: 400, target: [0, 0, 5], min: 160, max: 760},
    update(t, dt, raw) {
      const hours = t * K, [cx, cy] = C.centre(hours);
      storm.position.set(cx, 0, -cy);
      layers.forEach((m, i) => { m.rotation.z = (raw || t) * (.12 + i * .03) * (w.stage.calm ? .3 : 1); });
      eyeLabel.pos.set(cx, 24, -cy); wallLabel.pos.set(cx + C.RMAX + 10, 24, -cy + 20);
      pts.forEach(([x, y], i) => {
        const [u, v] = C.windAt(x, y, hours, L), sp = Math.hypot(u, v), sc = sp < 6 ? .001 : .35 + sp / 45;
        q.setFromAxisAngle(V3(0, 1, 0), Math.atan2(u, -v));
        m4.compose(V3(x, 24, -y), q, V3(sc, sc, sc)); arrows.setMatrixAt(i, m4);
        arrows.setColorAt(i, tmp.copy(calm).lerp(strong, smooth(17, 55, sp)));
      });
      arrows.instanceMatrix.needsUpdate = true; arrows.instanceColor.needsUpdate = true;
      w.sound = {wind: clamp(C.station(place, hours, L).speed / 70) * .5};
    },
    read: t => readFor(o, t)
  };
}

function mapSVG(item, t) {
  const L = catOf(item), place = placeOf(item), hours = t * K, [cx, cy] = C.centre(hours), W = 360, H = 230;
  const X = x => 180 + x * .9, Y = y => 90 - y * .9;
  let arrows = '';
  for (let x = -180; x <= 180; x += 36) for (let y = -140; y <= 90; y += 32) {
    const [u, v] = C.windAt(x, y, hours, L), sp = Math.hypot(u, v); if (sp < 6) continue;
    const len = 5 + sp * .22, a = Math.atan2(-v, u), x2 = X(x) + Math.cos(a) * len, y2 = Y(y) + Math.sin(a) * len, c = sp > 45 ? '#c2410c' : sp > 25 ? '#b7791f' : '#33597a';
    arrows += `<path d="M${X(x).toFixed(1)} ${Y(y).toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}m0 0l${(-Math.cos(a - .5) * 4).toFixed(1)} ${(-Math.sin(a - .5) * 4).toFixed(1)}M${x2.toFixed(1)} ${y2.toFixed(1)}l${(-Math.cos(a + .5) * 4).toFixed(1)} ${(-Math.sin(a + .5) * 4).toFixed(1)}" stroke="${c}" stroke-width="1.6" fill="none"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${S(['气旋俯视图：风向和风速', 'Cyclone from above: wind direction and strength'])}" data-diagram="cyclone-map"><rect width="${W}" height="${H}" fill="#cfe4f3"/><rect width="${W}" height="${Y(0)}" fill="#cfdcb8"/><circle cx="${X(cx)}" cy="${Y(cy)}" r="${C.RMAX * 1.15 * .9}" fill="none" stroke="#8796a3" stroke-width="18" opacity=".45"/><circle cx="${X(cx)}" cy="${Y(cy)}" r="7" fill="#fff" stroke="#33597a"/>${arrows}<rect x="${X(C.TOWNS[place]) - 5}" y="${Y(C.TOWN_Y) - 5}" width="10" height="10" fill="#ffb000" stroke="#122d44"/><text x="${X(C.TOWNS[place]) + 8}" y="${Y(C.TOWN_Y) - 6}" font-size="10" font-weight="700" fill="#122d44">${S(['小镇', 'Town'])}</text><text x="8" y="16" font-size="12" font-weight="700" fill="#122d44">${clock(hours)}</text><text x="${W - 6}" y="${H - 8}" text-anchor="end" font-size="10" fill="#122d44">${S(['海', 'Sea'])}</text></svg>`;
}
function chart(t, item) {
  if (item?.mode === 'space') return '';
  const L = catOf(item), place = placeOf(item), data = key => Array.from({length: 145}, (_, i) => [i / 12, C.station(place, i / 12, L)[key]]);
  const common = {t: t * K, xmax: C.HOURS, xLabel: ['小时', 'hours']};
  return lineChart({...common, series: [{name: ['小镇风速', 'Wind at town'], color: '#1f6fb2', data: data('speed').map(([h, v]) => [h, v * 3.6])}], unit: 'km/h', label: ['风速随时间', 'Wind over time']})
    + lineChart({...common, series: [{name: ['气压', 'Pressure'], color: '#6b3fa0', data: data('pressure')}], unit: 'hPa', ymin: 900, ymax: 1015, label: ['气压随时间', 'Pressure over time']})
    + lineChart({...common, series: [{name: ['岸边水位', 'Sea level at coast'], color: '#0f766e', data: data('surge')}], unit: 'm', ymin: Math.min(0, ...data('surge').map(d => d[1])), label: ['风暴潮水位随时间', 'Storm surge over time']});
}
function readFor(item, t) {
  const s = C.station(placeOf(item), t * K, catOf(item)), dir = C.compass(s.from);
  return [['时间', 'Time', [`${clock(t * K)}`, `${clock(t * K)}`]], ['风速', 'Wind', `${Math.round(s.speed * 3.6)} km/h`], ['风从哪里来', 'Wind from', s.speed < 6 ? ['几乎无风', 'nearly calm'] : dir], ['气压', 'Pressure', `${Math.round(s.pressure)} hPa`], ['岸边水位', 'Sea level', `${s.surge >= 0 ? '+' : ''}${s.surge.toFixed(1)} m`], ['雨强', 'Rain', `${Math.round(s.rain)} mm/h`]];
}

export const cyclone = {
  id: 'cyclone', dur: DUR, view: {yaw: 2.35, pitch: .24, dist: 135, target: [0, 6, 22]},
  modes: [['real', '海边小镇', 'Coastal town'], ['above', '从高空看结构', 'Structure from above'], ['space', '卫星视角', 'From space']],
  level: {name: ['级别', 'Category'], def: 3, list: ['1', '2', '3', '4', '5']},
  options: [{key: 'place', name: ['小镇在路径的', 'Town is'], def: 'right', list: [['left', '西边 40 公里', '40 km west'], ['on', '正中（经过风眼）', 'on the track'], ['right', '东边 40 公里', '40 km east']]}],
  stages: [[0, '气旋从南边的海上移来。外围雨带先到。', 'A cyclone approaches from the sea to the south. Outer rain bands arrive first.'],
    [24, '靠近眼墙，风雨最强；向岸风把海水推上岸。', 'Near the eyewall wind and rain peak; onshore wind pushes the sea inland.'],
    [36, '如果经过风眼，会突然平静。别出门，另一边的风马上就到。', 'If the eye passes over, it goes calm. Stay inside: wind from the other side is coming.'],
    [46, '风暴登陆后逐渐远去，洪水和断电线仍然危险。', 'The storm moves inland. Floodwater and fallen lines are still dangerous.']],
  build(w, L, o) { if (o.mode === 'space') return v1.build(w, L, {mode: 'space'}); return o.mode === 'above' ? above(w, L, o) : ground(w, L, o); },
  read2d: (t, item) => readFor(item, t),
  linked: (t, item) => item.mode === 'space' ? '' : mapSVG(item, t),
  views2d: [['从上往下看风场', 'Wind map from above']],
  draw2d: (v, t, items) => mapSVG(items[0], t),
  chart
};
