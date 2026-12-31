/* Weather: tornado, tropical cyclone, thunderstorm, hail, blizzard, ice storm, sandstorm. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {V3, TAU, clamp, lerp, smooth, fbm, noise, col, rng, facadeTex} from './core.js';
import {std, patchy, scatter, town, shatter, dust, cars} from './scenery.js';
import {road, house, powerLine, drawWire} from './props.js';

/* ================= tornado ================= */
function funnelMesh(seed, opacity, color) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 64, 60, true); g.translate(0, .5, 0);
  const u = {time: {value: 0}, H: {value: 120}, r0: {value: 6}, r1: {value: 34}, sway: {value: 10}, grow: {value: 1}, opacity: {value: opacity}, color: {value: col(color)}, seed: {value: seed}, scale: {value: 1}};
  const m = new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float time,H,r0,r1,sway,grow,seed,scale; varying float t; varying vec2 ang; varying float facing;
void main(){ t=position.y; ang=position.xz;
  float bulge=1.+.14*sin(t*17.-time*5.+seed*3.)+.08*sin(atan(position.z,position.x)*5.+t*30.-time*9.+seed);
  float r=mix(r0,r1,pow(t,2.4))*bulge*scale;
  vec3 p=vec3(position.x*r,0.,position.z*r);
  p.x+=sin(t*3.4+time*.8)*sway*t*(1.-t*.4)+t*t*sway*.9;
  p.z+=cos(t*2.7+time*.6)*sway*.7*t*(1.-t);
  p.y=H-(H*(1.-t))*grow;
  vec4 mv=modelViewMatrix*vec4(p,1.); vec3 n=normalize(normalMatrix*vec3(position.x,-.15,position.z));
  facing=abs(dot(n,normalize(-mv.xyz))); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float time,opacity,seed; uniform vec3 color; varying float t; varying vec2 ang; varying float facing;
float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){ float a=atan(ang.y,ang.x)+t*7.-time*5.5+seed; vec3 q=vec3(cos(a)*2.6,sin(a)*2.6,t*13.-time*1.4);
  float k=n(q)*.55+n(q*2.3+3.)*.3+n(q*5.1)*.15;
  float al=opacity*smoothstep(.0,.75,facing)*smoothstep(.2,.62,k+.12)*smoothstep(0.,.03,t)*smoothstep(1.,.86,t);
  vec3 c=color*(.55+k*.95)*(.85+t*.25);
  gl_FragColor=vec4(c,al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`});
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 6;
  return me;
}
const fields = () => { const A = ['#7e9145', '#a3a04f', '#8c7a4c', '#5f7f3a', '#b5a35c'].map(col), out = new THREE.Color(); return (x, z) => { const i = Math.floor((x + 1000) / 62), j = Math.floor((z + 1000) / 48); return out.copy(A[Math.abs(i * 7 + j * 13) % 5]).multiplyScalar(.85 + fbm(x * .06, z * .25, 3) * .3); }; };
const flatH = (x, z) => (fbm(x * .008, z * .008, 3) - .5) * 3 + smooth(260, 440, Math.hypot(x, z)) * fbm(x * .01, z * .01, 3) * 30;

export const tornado = {
  id: 'tornado', dur: 34, view: {yaw: .15, pitch: .1, dist: 215, target: [0, 40, 0], max: 420},
  level: {name: ['强度', 'Strength'], def: 3, list: ['EF0', 'EF1', 'EF2', 'EF3', 'EF4', 'EF5']},
  stages: [[0, '超级单体雷暴云在旋转。天色发绿发暗。', 'A rotating supercell storm builds. The sky turns dark and greenish.'],
    [6, '漏斗云从云底伸下来。马上进地下室或最里面的小房间。', 'A funnel reaches down. Get to a basement or a small inner room now.'],
    [11, '触地！旋风卷起泥土和碎片，像一台巨大的吸尘器。', 'Touchdown! The vortex pulls up soil and debris.'],
    [28, '漏斗变细、拉长，最后消散。小心碎玻璃和倒下的电线。', 'The funnel thins into a rope and fades. Watch for glass and downed lines.']],
  build(w, L) {
    const r = w.r, R = [3.5, 5, 7, 10, 14, 20][L], P = [.02, .12, .35, .65, .9, 1][L];
    const sky = {top: '#3d4a49', horizon: '#97a08f', cover: .93, cloud: '#77827c', shade: '#232a2b', fog: .0017, sun: 1.5, hemi: 1.2, sunPos: [-.7, .3, .5], shadow: 190, wind: .05, swirl: .7, hemiGround: '#5c5436'};
    w.env(sky);
    const ground = fields();
    w.terrain({size: 1000, seg: 200, height: flatH, color: ground, repeat: 90});
    w.add(road(-280, 24, 280, 24, 7, flatH));
    const spots = [];
    for (const x of [-95, -66, -30, 4, 30, 62, 98]) spots.push({x: x + r.range(-6, 6), z: r.range(-20, 8)});
    for (const x of [-80, -20, 44, 90]) spots.push({x: x + r.range(-6, 6), z: r.range(38, 54)});
    const bs = town(w, spots, {height: flatH});
    for (const [x, z] of [[-48, -26], [46, -30]]) { const silo = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 18, 20), std({color: '#b9bdc0', metalness: .5, roughness: .4})); silo.position.set(x, 9, z); silo.castShadow = true; w.add(silo); }
    const forest = w.forest(scatter(300, r, {x0: -260, x1: 260, z0: -220, z1: 160, gap: 5, height: flatH, ok: (x, z) => (Math.abs(z + 4) > 24 && Math.abs(z - 45) > 18 && Math.abs(z - 24) > 6 && (fbm(x * .03, z * .03) > .5)) || r() < .04}), 'broad');
    const cs = cars(w, [[-52, 22.5], [10, 25.5, Math.PI], [70, 22.5]], flatH);
    w.add(powerLine([-200, -150, -100, -50, 0, 50, 100, 150, 200].map(x => V3(x, 0, 31))));
    const debris = w.debris(1800, flatH), swirl = w.puffs(1100), clouds = w.puffs(260);
    const shells = [funnelMesh(0, .95, '#4a4a46'), funnelMesh(2.1, .5, '#77766e'), funnelMesh(4.7, .9, '#38362f')];
    shells[2].material.uniforms.scale.value = .6; shells[1].material.uniforms.scale.value = 1.45;
    const funnel = new THREE.Group(); funnel.add(...shells); w.add(funnel);
    for (let i = 0; i < 150; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 120; clouds.emit({x: Math.cos(a) * d, y: 118 + r() * 14 - d * .05, z: Math.sin(a) * d - 10, life: 1e6, s0: r.range(34, 66), s1: r.range(34, 66), a: .8, color: col('#4b5450').multiplyScalar(r.range(.75, 1.2)), drag: 0, spin: .1, fadeIn: 1e-9}); }
    const center = V3();
    clouds.force = (q, dt) => { const dx = q.x - center.x * .6, dz = q.z + 10, a = dt * .12; const c = Math.cos(a), s = Math.sin(a); q.x = center.x * .6 + dx * c - dz * s; q.z = -10 + dx * s + dz * c; q.age = q.life * .5; };
    const vortex = (d, dt) => {
      if (this_.power <= 0) return false;
      const dx = d.x - center.x, dz = d.z - center.z, dist = Math.hypot(dx, dz) || .1;
      if (dist > R * 3.2 || d.y > 100) return false;
      const k = this_.power * clamp(1.5 - dist / (R * 2.4)) * (d.ly ?? 1);
      if (k <= 0) return false;
      const spin = 18 + L * 7, rr = d.orbit || (d.orbit = R * r.range(.6, 2.2));
      const vr = (rr - dist) * 1.6, tx = -dz / dist * spin + dx / dist * vr, tz = dx / dist * spin + dz / dist * vr;
      const b = Math.min(1, dt * 3 * k);
      d.vx += (tx + this_.vx - d.vx) * b; d.vz += (tz - d.vz) * b;
      d.vy += (9.8 + (10 + L * 3) * (1 - d.y / 90) - d.vy * .9) * dt * Math.min(1, k * 1.6);
      return true;
    };
    const this_ = {power: 0, vx: 8};
    debris.force = vortex;
    swirl.force = (q, dt) => {
      const dx = q.x - center.x, dz = q.z - center.z, dist = Math.hypot(dx, dz) || .1, spin = 26 + L * 7;
      const rr = q.orbit, vr = (rr - dist) * 2.4;
      q.vx += (-dz / dist * spin + dx / dist * vr + this_.vx - q.vx) * Math.min(1, dt * 4);
      q.vz += (dx / dist * spin + dz / dist * vr - q.vz) * Math.min(1, dt * 4);
      q.orbit += dt * q.out;
    };
    const path = t => V3(-135 + 250 * clamp((t - 8) / 24), 0, -6 + Math.sin(t * .28) * 16);
    let acc = 0;
    return {
      floor: flatH,
      update(t, dt, raw) {
        const tt = raw || t, down = smooth(6, 11, t), life = down * (1 - smooth(29, 33.5, t));
        center.copy(path(t)); this_.vx = t > 8 && t < 32 ? 250 / 24 : 0;
        this_.power = smooth(10, 11.5, t) * (1 - smooth(29, 31.5, t));
        funnel.position.set(center.x, 0, center.z); funnel.visible = life > .02;
        const thin = 1 - smooth(27, 33, t) * .75;
        shells.forEach(s => { const u = s.material.uniforms; u.time.value = tt; u.H.value = 116; u.grow.value = .15 + .85 * down * (1 - smooth(31, 34, t)); u.r0.value = R * .5 * thin; u.r1.value = (R * 2.2 + 14) * thin; u.sway.value = 7 + smooth(27, 32, t) * 18; });
        const dist = Math.hypot(w.stage.camera.position.x - center.x, w.stage.camera.position.z - center.z);
        w.shake = this_.power * clamp(1 - dist / 320) * (.04 + L * .045);
        w.sound = {wind: .25 + life * .75, rumble: this_.power * (.25 + L * .14), rain: .15};
        for (const s of swirl.p) s.ground = 0;
        acc += dt;
        while (acc > .04) {
          acc -= .04;
          if (this_.power > .1) for (let i = 0; i < 2 + (L > 2 ? 1 : 0); i++) { const a = r() * TAU, rr = R * r.range(.5, 1.6); swirl.emit({x: center.x + Math.cos(a) * rr, y: r.range(.5, 4), z: center.z + Math.sin(a) * rr, vy: r.range(3, 10 + L * 3), life: r.range(1.4, 3.2), s0: 3 + L, s1: 8 + L * 2.6, a: .7, color: col('#86745a').multiplyScalar(r.range(.7, 1.25)), drag: .3, spin: 1.5}); const q = swirl.p[swirl.p.length - 1]; q.orbit = rr; q.out = r.range(0, 3); }
          if (this_.power > .5 && r() < .35 + L * .12) debris.add({x: center.x + r.range(-R, R), y: r.range(1, 8), z: center.z + r.range(-R, R), sx: r.range(.3, 2), sy: r.range(.15, .4), sz: r.range(.3, 1.2), vy: r.range(4, 14), color: r.pick(['#6b5139', '#8a7a62', '#4f6b31', '#9b948a']), spin: 9});
        }
        for (const b of bs) {
          const d = Math.hypot(b.x - center.x, b.z - center.z);
          if (this_.power < .6 || d > R * 1.45 + 6) continue;
          if (!b.down && b.v < P) { shatter(b, debris, r, {vy: 6 + L * 2, spread: 5 + L, pieces: 70}); dust(swirl, r, b.x, 1, b.z, {n: 6, size: 8, spread: 8}); swirl.p.slice(-6).forEach(q => { q.orbit = R; q.out = 2; }); w.boom(.6, {freq: 220, dur: 1.3}); }
          else if (!b.down && !b.roofless && L >= 1 && b.v < P + .45) { b.roofless = true; shatter(b, debris, r, {roofOnly: true, vy: 9 + L * 2, spread: 4}); }
        }
        forest.trees.forEach((tr, i) => {
          const d = Math.hypot(tr.x + tr.ox - center.x, tr.z + tr.oz - center.z);
          if (this_.power > .5 && d < R * 1.5 + 4 && !tr.fallen) { tr.fallen = L < 3 ? 'bent' : 'gone'; tr.dir = Math.atan2(tr.x - center.x, tr.z - center.z) + 1.6; }
          if (tr.fallen === 'bent' && tr.lean < (.35 + L * .4)) { tr.lean += dt * 2; forest.place(i); }
          if (tr.fallen === 'gone' && tr.lean < 1.55) { tr.lean = Math.min(1.55, tr.lean + dt * 2.6); if (L > 3) tr.leafScale = Math.max(.25, tr.leafScale - dt); forest.place(i); }
          else if (!tr.fallen && d < R * 5 && this_.power > 0) { tr.dir = Math.atan2(center.x - tr.x, center.z - tr.z); tr.lean = (1 - d / (R * 5)) * .35 + Math.sin(tt * 8 + i) * .04; forest.place(i); }
        });
        forest.dirty();
        for (const c of cs) {
          const d = Math.hypot(c.g.position.x - center.x, c.g.position.z - center.z);
          if (L >= 2 && this_.power > .5 && d < R * 1.3 + 3 && !c.free) { c.free = true; c.vy = 5 + L * 2.5; c.vx = r.range(-12, 12); c.vz = r.range(-12, 12); c.ax = r.range(-4, 4); c.az = r.range(-4, 4); }
          if (c.free && (c.g.position.y > flatH(c.g.position.x, c.g.position.z) + .5 || c.vy > 0)) { c.vy -= 9.8 * dt; c.g.position.x += c.vx * dt; c.g.position.y += c.vy * dt; c.g.position.z += c.vz * dt; c.g.rotation.x += c.ax * dt; c.g.rotation.z += c.az * dt; }
        }
      },
      read: t => [['风速（3 秒阵风）', '3-second gust', ['105–137 km/h', '138–177 km/h', '178–217 km/h', '219–266 km/h', '267–322 km/h', '> 322 km/h'][L]], ['典型破坏', 'Typical damage', [['树枝折断', 'Branches broken'], ['屋瓦掀起', 'Roofs stripped'], ['屋顶掀掉', 'Roofs torn off'], ['墙体倒塌', 'Walls collapse'], ['房屋夷平', 'Houses levelled'], ['地基扫净', 'Swept off foundations']][L]]]
    };
  }
};

/* ================= tropical cyclone ================= */
const KMH = [135, 165, 195, 230, 270];
export const cyclone = {
  id: 'cyclone', dur: 36, view: {yaw: .9, pitch: .22, dist: 130, target: [0, 8, 10]},
  modes: [['real', '地面实景', 'On the ground'], ['space', '卫星视角', 'From space']],
  level: {name: ['级别', 'Category'], def: 3, list: ['1', '2', '3', '4', '5']},
  stages: [[0, '外围雨带到来，风力渐强。', 'The outer rain bands arrive and the wind picks up.'],
    [8, '眼墙经过：全场最猛烈的风和雨。', 'The eyewall passes: the strongest wind and rain.'],
    [17, '风眼：突然风平浪静。别出门，风暴还没走！', 'The eye: sudden calm. Stay inside, it is not over!'],
    [23, '另一侧眼墙到来，风从相反方向猛吹。', 'The other side of the eyewall hits, with wind from the opposite direction.'],
    [31, '风暴远去。小心积水、断电线和塌方。', 'The storm moves off. Watch for flooding, power lines and slips.']],
  build(w, L, o) { return o.mode === 'space' ? cycloneSpace(w, L) : cycloneGround(w, L); }
};
const cWind = t => t < 8 ? lerp(.25, .6, t / 8) : t < 10 ? lerp(.6, 1, (t - 8) / 2) : t < 16 ? 1 : t < 18 ? lerp(1, .06, (t - 16) / 2) : t < 22.5 ? .06 : t < 24 ? lerp(.06, 1, (t - 22.5) / 1.5) : t < 30 ? 1 : lerp(1, .3, clamp((t - 30) / 6));
function cycloneGround(w, L) {
  const r = w.r, P = [.05, .15, .35, .65, .9][L], K = [.45, .6, .75, .9, 1.05][L];
  const ground = patchy('#627a42', '#84904f', '#9d947c', .04);
  const hgt = (x, z) => z < -22 ? -2 - smooth(-22, -200, z) * 14 : -2 + smooth(-22, 6, z) * 3.6 + smooth(80, 300, z) * fbm(x * .02, z * .02) * 14;
  w.terrain({size: 800, seg: 200, height: hgt, color: (x, z) => z < 4 ? col('#cdb98c').clone() : ground(x, z), repeat: 70});
  const water = w.water({size: 800, seg: 260, level: 0, amp: 1, deep: '#1c3e49', shallow: '#54807a', len: 1.3});
  const U = water.userData.u; U.shoreZ.value = -10;
  w.add(road(-240, 16, 240, 16, 7, hgt));
  const spots = [];
  for (const z of [30, 48, 68]) for (let x = -60; x <= 60; x += 17) if (r() < .85) spots.push({x: x + r.range(-3, 3), z: z + r.range(-3, 3)});
  const bs = town(w, spots, {height: hgt});
  const palms = w.forest(scatter(60, r, {x0: -90, x1: 90, z0: 4, z1: 28, gap: 6, height: hgt, ok: (x, z) => Math.abs(z - 16) > 4.6}), 'palm');
  const trees = w.forest(scatter(230, r, {x0: -220, x1: 220, z0: 40, z1: 260, gap: 6, height: hgt, ok: (x, z) => Math.abs(x) > 72 || z > 80}), 'broad');
  w.add(powerLine([-90, -54, -18, 18, 54, 90].map(x => V3(x, 1.6, 21))));
  const debris = w.debris(1500, hgt), mist = w.puffs(600);
  const rain = w.fall(4500, {color: '#d8e2ec', opacity: .42, box: 190, high: 70, streak: 4});
  return {
    floor: (x, z) => Math.max(hgt(x, z), 1),
    update(t, dt, raw) {
      const k = cWind(t) * K, eye = smooth(16, 18, t) * (1 - smooth(22, 23.5, t)), tt = raw || t, dir = t < 20 ? 1 : -1;
      w.env({top: eye > .5 ? '#5b91c9' : '#3b4651', horizon: eye > .5 ? '#c7dbe8' : '#87939d', cover: .95 - eye * .65, cloud: eye > .5 ? '#eef2f5' : '#7d8894', shade: '#353c46', fog: .0016 + k * .004 * (1 - eye), sun: 1 + eye * 1.6, hemi: 1.45, shadow: 140, wind: .02 + k * .22 * dir, swirl: .5, sunPos: [.4, .7, .5]});
      U.level.value = [.4, .9, 1.4, 2, 2.6][L] * smooth(3, 14, t); U.amp.value = .4 + k * (1.3 + L * .25); U.foam.value = k * .7; U.sunColor.value.setScalar(eye);
      rain.amount = (1 - eye) * clamp(.25 + k); rain.v.set(dir * (15 + k * 60), -34, dir * k * 18);
      w.shake = k * k * .08 * (1 - eye);
      w.sound = {wind: k * (1 - eye * .9), rain: rain.amount, water: .4};
      const yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      palms.sway(tt, k * 1.45 * (1 - eye * .9), yaw); trees.sway(tt, k * .75 * (1 - eye * .9), yaw);
      if (k > .3 && eye < .5) {
        for (let i = 0; i < dt * k * 45; i++) mist.emit({x: r.range(-110, 110), y: r.range(1, 10), z: r.range(-40, 80), vx: dir * k * r.range(28, 55), vz: r.range(-4, 8), life: r.range(1.5, 3), s0: 5, s1: 18, a: .2 + k * .14, color: col('#c3ccd4'), drag: .05, ground: -5});
        for (let i = 0; i < dt * k * k * (8 + L * 9); i++) debris.add({x: -dir * r.range(20, 100), y: r.range(3, 16), z: r.range(0, 75), sx: r.range(.3, 1.8), sy: r.range(.08, .22), sz: r.range(.3, 1), vx: dir * k * r.range(18, 40), vy: r.range(0, 9), vz: r.range(-5, 5), color: r.pick(['#4f6b31', '#8a5142', '#8a8378', '#6b5139', '#c7c2b6']), spin: 12});
      }
      for (const b of bs) {
        if (b.down || b.roofless) continue;
        const at = 9.5 + b.phase + (b.phase > 3 ? 13 : 0);
        if (t > at && b.v < P) {
          if (L >= 3 && b.v < P * .55) shatter(b, debris, r, {vx: dir * 14, vy: 4, spread: 4, pieces: 45});
          else { b.roofless = true; shatter(b, debris, r, {roofOnly: true, vx: dir * 18, vy: 7, spread: 3}); }
          w.boom(.45, {freq: 240, dur: 1});
        }
      }
    },
    read: t => [['持续风速', 'Sustained wind', t > 17 && t < 22.5 ? ['风眼内很弱', 'Light inside the eye'] : Math.round(KMH[L] * cWind(t)) + ' km/h'], ['位置', 'Where you are', t < 8 ? ['外围雨带', 'Rain bands'] : t < 17 ? ['前眼墙', 'Front eyewall'] : t < 22.5 ? ['风眼', 'Eye'] : t < 30 ? ['后眼墙', 'Back eyewall'] : ['远离中', 'Leaving']]]
  };
}
function cycloneSpace(w, L) {
  const R = 200;
  w.env({top: '#02040a', horizon: '#050a16', cover: 0, stars: 1, fog: 0, sun: 2.6, hemi: .55, hemiSky: '#8fb4e8', hemiGround: '#0a1020', sunPos: [.55, .7, .45], shadow: 250});
  const globe = new THREE.Group(); w.add(globe);
  const loader = new THREE.TextureLoader();
  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 96), new THREE.MeshStandardMaterial({roughness: .85, color: '#ffffff'}));
  if (window.EARTH) loader.load(window.EARTH, tx => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; earth.material.map = tx; earth.material.needsUpdate = true; w.stage.dirty = true; });
  else earth.material.color.set('#1d4f80');
  globe.add(earth);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 96, 64), new THREE.ShaderMaterial({transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 n; varying vec3 v; void main(){vec4 mv=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=-mv.xyz; gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec3 n; varying vec3 v; void main(){float f=pow(max(0.,dot(normalize(n),normalize(-v))),2.2); gl_FragColor=vec4(vec3(.3,.55,1.)*f*2.2,f);}`}));
  globe.add(atm);
  /* put 16°N 128°E (western Pacific) at the top */
  const lat = 16 * Math.PI / 180, lon = 128 * Math.PI / 180;
  const p = V3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
  const qa = new THREE.Quaternion().setFromUnitVectors(p, V3(0, 1, 0));
  const north = V3(0, 1, 0).applyQuaternion(qa); north.y = 0; north.normalize();
  globe.quaternion.setFromAxisAngle(V3(0, 1, 0), Math.atan2(north.x, north.z) * -1 + Math.PI).multiply(qa);
  const u = {time: {value: 0}, size: {value: .2 + L * .016}, eye: {value: .012 + L * .0025}, sharp: {value: L / 4}, center: {value: new THREE.Vector2()}};
  const storm = new THREE.Mesh(new THREE.SphereGeometry(R * 1.012, 180, 90, 0, TAU, 0, .7), new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 p; void main(){p=position/${(R * 1.012).toFixed(1)}; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float time,size,eye,sharp; uniform vec2 center; varying vec3 p;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 q){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(q);q=q*2.07+13.7;a*=.5;}return s;}
vec2 rot(vec2 q,float a){return mat2(cos(a),-sin(a),sin(a),cos(a))*q;}
float dens(vec2 q){ float r=length(q)+1e-4; float a=atan(q.y,q.x);
  float wind=time*.35/(1.+r/size*4.);
  float spiral=a+log(r/size+.05)*2.6+wind;
  vec2 w=rot(q,log(r/size+.05)*2.6+wind);
  float tex=fb(w*34.+fb(w*16.)*1.6);
  float arms=.5+.5*sin(spiral*3.+fb(w*12.)*2.4);
  float core=smoothstep(size*.62,size*.12,r);
  float band=smoothstep(size*1.55,size*.35,r)*smoothstep(.25,.85,arms*.75+tex*.55);
  float d=clamp(core*(.82+tex*.45)+band*(.45+tex),0.,1.);
  float rim=exp(-pow((r-eye*1.9)/(eye*.9),2.))*sharp;
  d=max(d,rim);
  d*=smoothstep(eye*(.75+.35*n(vec2(a*4.,time))),eye*1.5,r);
  return clamp(d,0.,1.); }
void main(){ vec2 q=p.xz-center; float d=dens(q);
  float sh=dens(q+vec2(.006,.004));
  float scattered=smoothstep(.56,.8,fb(p.xz*14.+time*.02))*smoothstep(.9,.3,length(q))*.6;
  vec3 c=vec3(.93,.95,.98)*(.78+.34*clamp(d-sh+.35,0.,1.))*(.8+.3*fb(q*60.));
  float a=max(d,scattered*(1.-smoothstep(0.,eye*3.,eye*3.-length(q))));
  if(a<.01) discard; gl_FragColor=vec4(c,a*.97);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}));
  w.add(storm);
  globe.position.y = -R; storm.position.y = -R; w.sun.castShadow = false;
  return {
    view: {yaw: 0, pitch: 1.42, dist: 190, target: [0, 0, 0], min: 60, max: 620},
    update(t, dt, raw) {
      u.time.value = raw || t;
      u.center.value.set(.12 - t / 36 * .2, .03 - t / 36 * .07);
      w.sound = {wind: .25 + L * .08};
    },
    read: () => [['持续风速', 'Sustained wind', ['119–153', '154–177', '178–208', '209–251', '≥ 252'][L] + ' km/h'], ['不同地区的叫法', 'Also called', ['台风 · 飓风 · 气旋', 'Typhoon · hurricane · cyclone']]]
  };
}

/* ================= thunderstorm and lightning ================= */
export const thunder = {
  id: 'thunder', dur: 32, view: {yaw: .25, pitch: .14, dist: 165, target: [0, 34, 0]},
  level: {name: ['雷暴强度', 'Storm strength'], def: 1, list: [['一般', 'Ordinary'], ['强', 'Strong'], ['超强', 'Severe']]},
  stages: [[0, '暖湿空气快速上升，堆成高耸的积雨云。', 'Warm, moist air races upward into a towering cumulonimbus cloud.'],
    [6, '云里冰粒互相碰撞，正负电荷分开。听到雷声就进室内。', 'Ice particles collide and split the charges. When thunder roars, go indoors.'],
    [10, '闪电！空气瞬间加热到约 3 万 °C，膨胀发出雷声。', 'Lightning! The air flashes to about 30,000 °C and expands as thunder.'],
    [20, '孤立的大树、空地和水面最危险。', 'Lone trees, open ground and water are the most dangerous places.']],
  build(w, L) {
    const r = w.r;
    const sky = {top: '#10151f', horizon: '#3b4453', cover: .97, cloud: '#3a4252', shade: '#0e1118', fog: .0024, sun: .55, sunColor: '#8fa6d8', hemi: .85, hemiSky: '#7f93c0', hemiGround: '#20242a', shadow: 150, wind: .06};
    w.env(sky);
    const ground = patchy('#3e5731', '#536838', '#66613f', .04);
    w.terrain({size: 800, seg: 120, color: ground, repeat: 70});
    w.add(road(-200, 36, 200, 36, 7));
    const spots = [];
    for (let x = -82; x <= 82; x += 20) if (Math.abs(x - 6) > 16) spots.push({x: x + r.range(-3, 3), z: r.range(-8, 16)});
    for (let x = -72; x <= 72; x += 24) spots.push({x: x + r.range(-3, 3), z: r.range(48, 60)});
    const bs = town(w, spots);
    for (const b of bs) for (const m of b.g.userData.walls.material) if (m.map && r() < .7) { const win = facadeTex(b.wall, {cols: 4, rows: 2, lit: true}); m.emissiveMap = win; m.emissive.set('#ffffff'); m.emissiveIntensity = .9; m.needsUpdate = true; }
    const big = w.forest([{x: 8, z: 6, y: 0, s: 2.6}], 'broad');
    w.forest(scatter(200, r, {x0: -220, x1: 220, z0: -200, z1: 200, gap: 6, ok: (x, z) => z < -28 || z > 74 || Math.abs(x) > 98}), 'broad');
    const clouds = w.puffs(240);
    for (let i = 0; i < 190; i++) { const tall = i > 120; const a = r() * TAU, d = Math.sqrt(r()) * (tall ? 55 : 140); clouds.emit({x: Math.cos(a) * d, y: tall ? 130 + r() * 90 : 112 + r() * 18, z: Math.sin(a) * d - 40, life: 1e6, s0: r.range(38, 74), s1: r.range(38, 74), a: .9, color: col(tall ? '#525c70' : '#2c3444').multiplyScalar(r.range(.8, 1.25)), drag: 0, spin: .06, fadeIn: 1e-9, vx: .8}); }
    clouds.force = q => { q.age = q.life * .5; };
    const rain = w.fall(2400, {color: '#9fb4d6', opacity: .26, box: 220, high: 100, streak: 3}); rain.v.set(7, -62, 3);
    const bolt = w.bolt(), fire = w.puffs(160, {additive: true, soft: false}), smoke = w.puffs(150);
    w.bloom = {strength: .9, radius: .6, threshold: .85};
    const treeTop = V3(8, 16.5, 6);
    const times = [[10, treeTop], [15.5, V3(-64, 0, -46)], [21, V3(52, 10, 2)], [26.5, V3(-30, 0, 70)]];
    if (L >= 1) times.push([13, V3(80, 0, -80)], [24, V3(-90, 0, -20)]);
    if (L >= 2) times.push([8, V3(-20, 0, -120)], [18, V3(30, 0, -60)], [29, V3(70, 0, 40)], [31, V3(-55, 8, 6)]);
    times.sort((a, b) => a[0] - b[0]);
    let next = 0, burnT = 0, acc = 0, last = null;
    const thunderAt = [];
    return {
      update(t, dt, raw) {
        rain.amount = smooth(2, 10, t) * (.55 + L * .22);
        if (t < (this.prev || 0)) { next = 0; last = null; }
        this.prev = t;
        while (next < times.length && t >= times[next][0]) {
          const [at, p] = times[next++];
          if (t - at < .6) {
            bolt.strike(V3(p.x + r.range(-25, 25), 126, p.z + r.range(-25, 25)), p.clone());
            const dist = w.stage.camera.position.distanceTo(p);
            last = {at, d: dist};
            w.boom(1.1 - clamp(dist / 700), {freq: 170, dur: 3.5, delay: Math.min(3, dist / 343)});
            dust(fire, r, p.x, p.y, p.z, {n: 8, size: 2, spread: 2, color: '#b9ccff', a: .9, life: .5, up: 9, ground: -99});
          }
        }
        w.flash = bolt.update(dt) * .9;
        w.shake = last && t - last.at < .35 ? .12 : 0;
        const burning = t > 10.2;
        const tr = big.trees[0];
        if (burning) { tr.lean = smooth(10.2, 12, t) * .12; big.tint(0, col('#ffffff').lerp(col('#3a2a1e'), smooth(11, 24, t))); tr.leafScale = 1 - smooth(14, 30, t) * .4; }
        else { tr.lean = 0; tr.leafScale = 1; big.tint(0, col('#ffffff')); }
        big.place(0); big.dirty();
        acc += dt;
        while (acc > .06) {
          acc -= .06;
          if (burning && t < 31) {
            fire.emit({x: 8 + r.range(-3, 3), y: r.range(7, 15), z: 6 + r.range(-3, 3), vx: 2, vy: r.range(4, 9), life: r.range(.4, 1), s0: r.range(2, 4), s1: .6, a: .85, color: col(r() < .5 ? '#ff7a18' : '#ffb436').multiplyScalar(1.8), drag: .2});
            if (r() < .35) smoke.emit({x: 8, y: 16, z: 6, vx: 4, vy: r.range(4, 8), life: 5, s0: 4, s1: 18, a: .45, color: col('#4b4a4c'), drag: .2});
          }
        }
        w.sound = {rain: rain.amount, wind: .25 + L * .15, fire: burning ? .25 : 0};
      },
      read: t => [['闪电到你的距离', 'Distance to strike', last && t - last.at < 5 ? (last.d / 1000).toFixed(2) + ' km' : '—'], ['雷声晚到', 'Thunder arrives after', last && t - last.at < 5 ? (last.d / 343).toFixed(1) + ' s' : ['每 3 秒 ≈ 1 公里', '3 s ≈ 1 km']]]
    };
  }
};

/* ================= hail ================= */
export const hail = {
  id: 'hail', dur: 30, view: {yaw: .5, pitch: .34, dist: 72, target: [0, 4, 4]},
  level: {name: ['冰雹直径', 'Hailstone size'], def: 2, list: [['1 厘米（豌豆）', '1 cm (pea)'], ['2.5 厘米（硬币）', '2.5 cm (coin)'], ['4.5 厘米（高尔夫球）', '4.5 cm (golf ball)'], ['10 厘米（葡萄柚）', '10 cm (grapefruit)']]},
  stages: [[0, '强烈上升气流让雨滴在云里反复冻结，层层长大。', 'Strong updrafts keep tossing droplets back up to freeze, layer on layer.'],
    [6, '冰雹落下。马上进室内，远离窗户。', 'Hail begins. Get indoors and away from windows.'],
    [14, '大冰雹时速可超过 100 公里，砸坏车、屋顶和庄稼。', 'Big stones fall at over 100 km/h and wreck cars, roofs and crops.'],
    [24, '雨过天晴，地上一层冰。', 'The storm passes and leaves a layer of ice.']],
  build(w, L) {
    const r = w.r, size = [.16, .28, .48, .85][L], speed = [14, 22, 30, 44][L];
    w.env({top: '#44515c', horizon: '#97a5ab', cover: .93, cloud: '#8f9ba3', shade: '#2e3742', fog: .004, sun: 1.3, hemi: 1.4, shadow: 80, wind: .05});
    const ground = patchy('#58743c', '#6f8444', '#8a8460', .08);
    w.terrain({size: 500, seg: 80, color: ground, repeat: 60});
    w.add(road(-120, 10, 120, 10, 9));
    const spots = [{x: -24, z: -10}, {x: -6, z: -13}, {x: 14, z: -10}, {x: 32, z: -12}, {x: -38, z: 30}, {x: 36, z: 28}];
    const bs = town(w, spots);
    const cs = cars(w, [[-14, 8], [4, 12, Math.PI], [20, 8], [-2, 1, Math.PI / 2]]);
    w.forest(scatter(60, r, {x0: -90, x1: 90, z0: -70, z1: 70, gap: 6, ok: (x, z) => (z < -24 || z > 40 || Math.abs(x) > 48)}), 'broad');
    const crops = [];
    for (let x = -22; x <= 22; x += 1.7) for (let z = 20; z <= 36; z += 2.2) crops.push({x: x + r.range(-.3, .3), z: z + r.range(-.3, .3)});
    const cg = new THREE.ConeGeometry(.5, 2.2, 5); cg.translate(0, 1.1, 0);
    const field = new THREE.InstancedMesh(cg, std({color: '#8fb14a'}), crops.length); field.castShadow = true; w.add(field);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const setCrop = (c, i, flat) => { e.set(flat * 1.4 * c.dx, 0, flat * 1.4 * c.dz); q.setFromEuler(e); m.compose(V3(c.x, 0, c.z), q, V3(1, 1 - flat * .5, 1)); field.setMatrixAt(i, m); };
    crops.forEach((c, i) => { c.dx = r.range(-1, 1); c.dz = r.range(-1, 1); c.at = 9 + r() * 14; setCrop(c, i, 0); });
    const stones = w.debris(2200, () => 0, {geometry: new THREE.IcosahedronGeometry(.62, 1), material: new THREE.MeshStandardMaterial({color: '#f4fbff', roughness: .15, metalness: .15, emissive: '#3a4a58'})});
    const streaks = w.fall(2200, {color: '#eef7ff', opacity: .65, box: 110, high: 60, streak: .7 + L * .9}); streaks.v.set(3, -speed * 1.5, 1);
    const marks = [];
    const dentM = new THREE.MeshStandardMaterial({color: '#1c1f24', roughness: .4, metalness: .6, polygonOffset: true, polygonOffsetFactor: -3});
    const crackM = new THREE.LineBasicMaterial({color: '#ffffff', transparent: true, opacity: .9});
    const dent = new THREE.SphereGeometry(1, 10, 6);
    if (L >= 1) cs.forEach(c => {
      for (let i = 0; i < 4 + L * 7; i++) { const d = new THREE.Mesh(dent, dentM); const onRoof = r() < .5; d.position.set(onRoof ? r.range(-.95, .2) : r.range(1.1, 2), onRoof ? 1.8 : 1.13 - r() * .03, r.range(-.75, .75)); d.scale.set(size * r.range(.18, .34), .025, size * r.range(.18, .34)); d.visible = false; c.g.add(d); marks.push({o: d, at: 9 + r() * 14}); }
      if (L >= 2) { const pts = []; for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; pts.push(V3(0, 0, 0), V3(Math.cos(a) * r.range(.15, .55), Math.sin(a) * r.range(.12, .42), 0)); } const web = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), crackM); web.position.set(.7, 1.45, .4); web.rotation.set(0, Math.PI / 2, 0); web.rotation.order = 'YXZ'; web.position.x = .88; web.visible = false; c.g.add(web); marks.push({o: web, at: 12 + r() * 8}); }
    });
    if (L >= 2) bs.forEach(b => { for (let i = 0; i < 5 + L * 3; i++) { const d = new THREE.Mesh(dent, std({color: '#14100d'})); const s = r.sign(), u = r.range(.15, .85); d.position.set(r.range(-.45, .45) * b.w, b.g.userData.rh * (1 - u) + .12, s * u * (b.d / 2 + .5)); d.scale.set(size * r.range(.5, .9), .06, size * r.range(.5, .9)); d.rotation.x = s * Math.atan2(b.g.userData.rh, b.d / 2 + .5); d.visible = false; b.g.userData.top.add(d); marks.push({o: d, at: 10 + r() * 13}); } });
    let acc = 0, tick = 0;
    return {
      update(t, dt) {
        const on = smooth(5, 9, t) * (1 - smooth(23, 27, t));
        streaks.amount = on * (.35 + L * .18);
        w.sound = {rain: on * .9, wind: .25, rumble: on * L * .1};
        acc += dt * on * [140, 100, 70, 40][L];
        while (acc > 1) { acc -= 1; const x = r.range(-48, 48), z = r.range(-34, 46); if (!bs.some(b => Math.abs(x - b.x) < b.w / 2 + 1 && Math.abs(z - b.z) < b.d / 2 + 1)) stones.add({x, y: r.range(20, 45), z, sx: size * r.range(.6, 1.2), sy: size * r.range(.6, 1.1), sz: size * r.range(.6, 1.2), vy: -speed, vx: 3, color: '#ffffff', spin: 8}); }
        tick += dt * on; if (tick > .25) { tick = 0; if (L > 0) w.boom(.08 + L * .06, {freq: 500 - L * 90, dur: .25}); }
        for (const k of marks) k.o.visible = t > k.at;
        let ch = false; crops.forEach((c, i) => { const flat = L ? clamp((t - c.at) / 1.2) * [0, .35, .75, 1][L] : 0; if (flat !== c.f) { c.f = flat; setCrop(c, i, flat); ch = true; } }); if (ch) field.instanceMatrix.needsUpdate = true;
      },
      read: () => [['下落速度（约）', 'Fall speed (approx.)', ['30–50', '60–90', '90–120', '150+'][L] + ' km/h'], ['图中大小', 'Size on screen', ['已放大以便看清', 'Enlarged so you can see it']]]
    };
  }
};

/* ================= blizzard ================= */
export const blizzard = {
  id: 'blizzard', dur: 34, view: {yaw: .65, pitch: .26, dist: 95, target: [0, 6, 6]},
  level: {name: ['风速', 'Wind'], def: 1, list: ['55 km/h', '75 km/h', '100 km/h']},
  stages: [[0, '冷暖气团相遇，雪开始下。', 'Cold and warm air meet and snow begins.'],
    [8, '强风卷起雪花，能见度急剧下降。', 'Strong wind whips up the snow and visibility plunges.'],
    [17, '白矇天：分不清天地。别开车，别步行外出。', 'Whiteout: ground and sky merge. Do not drive or walk out.'],
    [28, '积雪掩埋车辆道路。注意失温和冻伤，别在室内烧炭取暖。', 'Drifts bury cars and roads. Watch for hypothermia and frostbite, and never burn charcoal indoors.']],
  build(w, L) {
    const r = w.r, V = [55, 75, 100][L];
    const hg = (x, z) => (fbm(x * .03, z * .03) - .5) * .8;
    const drift = (x, z) => hg(x, z) + .5 + fbm(x * .07 + 4, z * .05, 3) * 3.4 * (.6 + L * .25);
    const snowC = patchy('#e9eff6', '#f7fafd', '#d9e3ee', .05);
    const base = patchy('#6d7358', '#8a8a72', '#a8a492', .06);
    const ground = w.terrain({size: 500, seg: 150, height: hg, color: (x, z) => base(x, z).clone().lerp(snowC(x, z), .35), repeat: 60, normal: .35});
    w.add(road(-150, 18, 150, 18, 8, hg));
    const roadM = w.scene.children[w.scene.children.length - 1];
    const spots = [];
    for (let x = -56; x <= 56; x += 19) spots.push({x: x + r.range(-3, 3), z: r.range(-8, 3)});
    for (let x = -46; x <= 46; x += 23) spots.push({x: x + r.range(-3, 3), z: r.range(34, 42)});
    const bs = town(w, spots, {height: hg});
    const cs = cars(w, [[-24, 16], [2, 20, Math.PI], [26, 16.5, .3]], hg);
    const pines = w.forest(scatter(180, r, {x0: -150, x1: 150, z0: -130, z1: 130, gap: 5, height: hg, ok: (x, z) => z < -20 || z > 56 || Math.abs(x) > 68}), 'pine');
    const caps = [];
    const snowM = std({color: '#f6f9fc', roughness: .75});
    for (const b of bs) for (const s of [-1, 1]) { const rh = b.g.userData.rh, run = b.d / 2 + .5, len = Math.hypot(run, rh), c = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.1, 1, len), snowM); c.rotation.x = s * Math.atan2(rh, run); c.position.set(0, rh / 2 + .12, s * run / 2); c.castShadow = true; c.receiveShadow = true; b.g.userData.top.add(c); caps.push(c); }
    const mounds = [];
    const mg = new THREE.SphereGeometry(1, 20, 12);
    for (const o of [...cs.map(c => ({x: c.x + 1, z: c.z - 1, rx: 2.8, rz: 1.8, h: 1.9})), ...bs.map(b => ({x: b.x - b.w / 2, z: b.z + b.d * .2, rx: 3.4, rz: 4.4, h: 2.4}))]) { const me = new THREE.Mesh(mg, snowM); me.position.set(o.x, hg(o.x, o.z), o.z); me.receiveShadow = true; w.add(me); mounds.push({me, ...o}); }
    const flakes = w.fall(7000, {color: '#ffffff', size: .42, opacity: .92, box: 130, high: 55}); flakes.flutter = 2.4;
    const gusts = w.puffs(420);
    let lastSnow = -1, acc = 0;
    return {
      floor: () => 3,
      update(t, dt, raw) {
        const storm = smooth(4, 20, t) * (1 - smooth(31, 34, t) * .5), depth = smooth(3, 32, t), tt = raw || t;
        w.env({top: '#7d8a99', horizon: '#bcc6d1', cover: .92, cloud: '#cbd3dc', shade: '#7b8695', fog: .0035 + storm * storm * (.008 + L * .0035), sun: 1.1, hemi: 1.75, hemiSky: '#e4eefc', hemiGround: '#9aa4b2', shadow: 100, wind: .1});
        flakes.amount = .2 + smooth(0, 14, t) * .8; flakes.v.set(5 + storm * V * .32, -5 - (1 - storm) * 3, 2 + storm * 4);
        pines.sway(tt, storm * (.25 + L * .2), Math.PI / 2);
        w.shake = storm * L * .03;
        w.sound = {wind: .2 + storm * (.6 + L * .2)};
        caps.forEach(c => { c.scale.y = .05 + depth * (.5 + L * .2); c.visible = depth > .03; });
        for (const m of mounds) { const g = smooth(8, 30, t); m.me.scale.set(m.rx * (.3 + g * .7), m.h * g * (.6 + L * .25) + .01, m.rz * (.3 + g * .7)); }
        if (Math.abs(t - lastSnow) > .4) {
          lastSnow = t;
          ground.userData.reshape((x, z) => lerp(hg(x, z), drift(x, z), depth * .55));
          ground.userData.recolor((x, z) => base(x, z).clone().lerp(snowC(x, z), clamp(depth * 1.6 + .2 - (1 - fbm(x * .2, z * .2)) * .5 * (1 - depth))));
        }
        roadM.visible = depth < .4 + fbm(t, 1) * .02;
        acc += dt * storm * 24;
        while (acc > 1) { acc -= 1; gusts.emit({x: r.range(-90, 40), y: r.range(1, 9), z: r.range(-40, 60), vx: V * .34 + r.range(-4, 4), vz: r.range(-2, 5), life: r.range(2, 3.6), s0: 6, s1: 20, a: .2 + L * .08, color: col('#f2f6fa'), drag: .03, ground: -4}); }
      },
      read: t => { const storm = smooth(4, 20, t), v = Math.max(8, V * storm), T = -12, wc = 13.12 + .6215 * T - 11.37 * v ** .16 + .3965 * T * v ** .16; return [['能见度（示意）', 'Visibility (illustrative)', storm > .75 ? ['不到 400 米', 'under 400 m'] : storm > .35 ? ['约 1 公里', 'about 1 km'] : ['数公里', 'several km']], ['气温 -12°C 时体感', 'Feels like at -12°C', Math.round(wc) + ' °C']]; }
    };
  }
};

/* ================= ice storm ================= */
function bareTree(seed) {
  const r = rng(seed), wood = [], ice = [];
  const branch = (from, dir, len, rad, depth) => {
    const to = from.clone().addScaledVector(dir, len);
    for (const [list, extra] of [[wood, 0], [ice, .13]]) { const g = new THREE.CylinderGeometry(rad * .7 + extra, rad + extra, len, 5, 1); g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir)); g.translate(from.x, from.y, from.z); list.push(g); }
    if (depth <= 0) { for (let i = 0; i < 2; i++) { const g = new THREE.ConeGeometry(.09, r.range(.4, 1), 5); g.rotateX(Math.PI); const p = from.clone().lerp(to, r()); g.translate(p.x, p.y - .5, p.z); ice.push(g); } return; }
    for (let i = 0; i < 3; i++) { const d = dir.clone().add(V3(r.range(-1, 1), r.range(-.25, .8), r.range(-1, 1))).normalize(); branch(i ? from.clone().lerp(to, r.range(.55, 1)) : to, d, len * r.range(.62, .78), rad * .62, depth - 1); }
  };
  branch(V3(), V3(0, 1, 0), 3.2, .34, 3);
  return [mergeGeometries(wood), mergeGeometries(ice)];
}
export const icestorm = {
  id: 'icestorm', dur: 32, view: {yaw: .8, pitch: .2, dist: 72, target: [0, 8, 4]},
  level: {name: ['积冰厚度', 'Ice thickness'], def: 1, list: [['6 毫米', '6 mm'], ['13 毫米', '13 mm'], ['25 毫米以上', '25 mm or more']]},
  stages: [[0, '高空是暖层，雪融成雨；地面低于 0°C。', 'Warm air aloft melts snow into rain, while the ground is below 0°C.'],
    [6, '过冷雨一碰到物体立刻结冰。', 'Supercooled rain freezes the moment it touches anything.'],
    [15, '冰越来越重，树枝折断。', 'The ice grows heavier and branches snap.'],
    [21, '电线被压断，大范围停电。远离垂落的电线！', 'Power lines break and whole areas go dark. Keep away from fallen wires!']],
  build(w, L) {
    const r = w.r, K = [.4, .7, 1][L];
    w.env({top: '#4b586c', horizon: '#a3afbd', cover: .93, cloud: '#99a5b5', shade: '#465064', fog: .004, sun: 1.1, hemi: 1.3, hemiSky: '#cfe0f8', hemiGround: '#7b8696', shadow: 90, sunPos: [-.6, .35, .5]});
    const gc = patchy('#8f9886', '#aab3a6', '#c3ccd0', .08);
    w.terrain({size: 500, seg: 80, color: gc, repeat: 60, roughness: .35, normal: .2});
    const rd = road(-120, 16, 120, 16, 8); rd.material.roughness = .18; rd.material.metalness = .35; w.add(rd);
    const spots = [{x: -28, z: -8}, {x: -8, z: -11}, {x: 14, z: -8}, {x: 34, z: -10}, {x: -30, z: 34}, {x: -6, z: 36}, {x: 22, z: 34}];
    const bs = town(w, spots);
    const lights = [];
    for (const b of bs) for (const m of b.g.userData.walls.material) if (m.map) { m.emissiveMap = facadeTex(b.wall, {cols: 4, rows: 2, lit: true}); m.emissive.set('#ffffff'); m.emissiveIntensity = 1.3; m.needsUpdate = true; lights.push({m, x: b.x}); }
    cars(w, [[-18, 14], [8, 18, Math.PI], [30, 14]]);
    const [wg, ig] = bareTree(5);
    const spotsT = [{x: -18, z: 5}, {x: 4, z: 6}, {x: 25, z: 4}, {x: -40, z: 8}, {x: 44, z: 24}, {x: -16, z: 28}, {x: 10, z: 27}, {x: -44, z: 28}];
    for (let i = 0; i < 30; i++) spotsT.push({x: r.range(-90, 90), z: r() < .5 ? r.range(-60, -22) : r.range(46, 80)});
    const wood = new THREE.InstancedMesh(wg, std({color: '#4a3b30'}), spotsT.length);
    const iceM = new THREE.MeshPhysicalMaterial({color: '#dff1ff', roughness: .06, metalness: .1, transparent: true, opacity: .45, clearcoat: 1, depthWrite: false, emissive: '#31485c', emissiveIntensity: .25});
    const ice = new THREE.InstancedMesh(ig, iceM, spotsT.length);
    wood.castShadow = true;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), ax = V3(0, 1, 0);
    spotsT.forEach((p, i) => { q.setFromAxisAngle(ax, r() * TAU); const s = r.range(.8, 1.2); m.compose(V3(p.x, 0, p.z), q, V3(s, s, s)); wood.setMatrixAt(i, m); ice.setMatrixAt(i, m); });
    w.add(wood, ice);
    const line = powerLine([-72, -48, -24, 0, 24, 48, 72].map(x => V3(x, 0, 23)), {sag: .7});
    w.add(line);
    const iw = [];
    for (const wr of line.userData.wires) { const me = new THREE.Mesh(new THREE.BufferGeometry(), iceM); w.add(me); iw.push(me); }
    const debris = w.debris(400, () => 0), sparks = w.puffs(300, {additive: true, soft: false});
    const rain = w.fall(2200, {color: '#d5e6f8', opacity: .35, box: 120, high: 60, streak: 1.6}); rain.v.set(2, -32, 1);
    w.bloom = {strength: .55, radius: .4, threshold: .9};
    let lastIce = -1, broke = false;
    return {
      update(t, dt) {
        const grow = smooth(5, 24, t) * K;
        rain.amount = smooth(2, 7, t) * (1 - smooth(27, 31, t));
        iceM.opacity = .1 + grow * .55; ice.visible = grow > .04;
        ice.scale.set(1, 1, 1);
        const brk = L === 0 ? 99 : L === 1 ? 23 : 21;
        if (Math.abs(t - lastIce) > .3) {
          lastIce = t;
          line.userData.wires.forEach((wr, i) => {
            wr.broken = t > brk && (wr.span === 2 || (L === 2 && wr.span === 3));
            wr.sag = .7 + grow * 2.4; wr.thick = .05 + grow * .03; drawWire(wr);
            iw[i].geometry.dispose(); const g = wr.mesh.geometry.parameters; iw[i].geometry = new THREE.TubeGeometry(g.path, 14, .08 + grow * .22, 6); iw[i].visible = grow > .05;
          });
        }
        if (t > brk && !broke) { broke = true; w.boom(1, {freq: 320, dur: 1.2}); }
        if (t < brk) broke = false;
        w.flash = t > brk && t < brk + 1 ? Math.max(0, Math.sin(t * 38)) * .5 : 0;
        if (t > brk && t < brk + 6 && r() < dt * 14) for (let i = 0; i < 14; i++) sparks.emit({x: -4 + r.range(-1, 1), y: .6, z: 23 + r.range(-2, 2), vx: r.range(-8, 8), vy: r.range(3, 12), vz: r.range(-8, 8), g: 20, life: r.range(.3, 1), s0: .9, s1: .2, a: 1, color: col('#9fd0ff').multiplyScalar(4), ground: -5});
        lights.forEach(l => { l.m.emissiveIntensity = t > brk && (L === 2 || l.x < 12) ? 0 : 1.3; });
        if (L > 0 && t > 15 && t < 29 && r() < dt * L * 3) { const p = spotsT[Math.floor(r() * 16)]; for (let i = 0; i < 9; i++) debris.add({x: p.x + r.range(-2, 2), y: r.range(4, 8), z: p.z + r.range(-2, 2), sx: r.range(.1, .25), sy: r.range(.1, .25), sz: r.range(.6, 2.4), color: r() < .5 ? '#d8ecff' : '#57463a', spin: 5}); w.boom(.25, {freq: 500, dur: .5}); }
        w.sound = {rain: rain.amount * .7, wind: .2};
      },
      read: t => [['冰重（示意）', 'Ice load', ['树枝下垂', '树枝折断、电线受损', '电线杆倒塌、长时间停电'].map((z, i) => [z, ['Branches droop', 'Branches and lines break', 'Poles fail, long blackouts'][i]])[L]], ['气温', 'Air temperature', '≈ -2 °C']]
    };
  }
};

/* ================= sandstorm ================= */
export const sandstorm = {
  id: 'sandstorm', dur: 34, view: {yaw: .5, pitch: .13, dist: 150, target: [0, 24, -10]},
  level: {name: ['风暴规模', 'Storm size'], def: 1, list: [['较小', 'Small'], ['大型', 'Large'], ['特大沙尘暴', 'Giant']]},
  stages: [[0, '干燥地面，烈日。远处出现一道褐色的墙。', 'Dry ground and hot sun. A brown wall appears in the distance.'],
    [8, '雷暴下冲气流把沙土卷起，形成“哈布沙暴”。进室内、关门窗。', 'A thunderstorm downdraft lifts a wall of dust, a haboob. Get inside and shut everything.'],
    [17, '沙墙吞没城市，能见度几乎为零。开车要靠边停、关灯。', 'The wall swallows the town. Drivers should pull off the road and switch off lights.'],
    [28, '风沙渐弱，细尘仍悬浮数小时。戴口罩保护呼吸道。', 'It eases but fine dust hangs for hours. Protect your lungs with a mask.']],
  build(w, L) {
    const r = w.r, H = [45, 80, 125][L];
    const dune = (x, z) => { const flat = smooth(60, 150, Math.hypot(x, z * 1.4)); return flat * (Math.pow(Math.abs(Math.sin(x * .025 + fbm(x * .01, z * .01) * 5)), 1.6) * 9 + fbm(x * .02, z * .02) * 6); };
    const sand = patchy('#c79d64', '#d6b079', '#b88a55', .03);
    w.terrain({size: 1100, seg: 260, height: dune, color: sand, repeat: 90, normal: .5});
    w.add(road(-200, 34, 200, 34, 7, dune));
    const walls = ['#d9c49c', '#c9a97a', '#e4d6b4', '#b89870', '#e9e1cd'];
    const blocks = [];
    for (const z of [-26, -6, 14, 52]) for (let x = -62; x <= 62; x += 17) if (r() < .84) {
      const h = r.range(5, 12) + (r() < .12 ? 12 : 0), bw = r.range(8, 13), bd = r.range(8, 11), c = r.pick(walls);
      const tx = facadeTex(c, {cols: 4, rows: h > 9 ? 3 : 2}), side = std({map: tx}), top = std({color: c});
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, h, bd), [side, side, top, top, side, side]); b.position.set(x + r.range(-2, 2), h / 2, z + r.range(-2, 2)); b.castShadow = b.receiveShadow = true; w.add(b);
      const par = new THREE.Mesh(new THREE.BoxGeometry(bw + .4, .8, bd + .4), top); par.position.set(b.position.x, h + .4, b.position.z); w.add(par);
      blocks.push(b);
      if (r() < .12) { const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(bw, bd) * .32, 24, 12, 0, TAU, 0, Math.PI / 2), std({color: '#4f8f93', roughness: .4, metalness: .3})); dome.position.set(b.position.x, h + .8, b.position.z); w.add(dome); }
    }
    const palms = w.forest(scatter(60, r, {x0: -90, x1: 90, z0: -40, z1: 70, gap: 7, ok: (x, z) => !blocks.some(b => Math.abs(b.position.x - x) < 9 && Math.abs(b.position.z - z) < 8) && Math.abs(z - 34) > 5}), 'palm');
    cars(w, [[-24, 32.3], [30, 35.7, Math.PI]]);
    const wall = w.puffs(1100), ground = w.puffs(500);
    const c1 = col('#a9713c'), c2 = col('#c7945a'), c3 = col('#7d5230');
    const parts = [];
    for (let i = 0; i < 700; i++) {
      const u = r(), y = Math.pow(r(), 1.25), x = r.range(-330, 330);
      parts.push({x, y: y * H * (.75 + .45 * fbm(x * .02, 3)) + 4, z: -Math.pow(u, 2) * 120 + y * -18 + fbm(x * .03, 9) * 30, s: r.range(.28, .55) * H + 6, c: c1.clone().lerp(r() < .5 ? c2 : c3, r()).multiplyScalar(.75 + y * .5), rot: r() * TAU, vr: r.range(-.35, .35), k: Math.floor(r() * 4), bob: r() * TAU});
    }
    const grains = w.fall(4200, {color: '#e2b77c', size: .5, opacity: .75, box: 120, high: 35}); grains.flutter = 6;
    let acc = 0;
    return {
      floor: dune,
      update(t, dt, raw) {
        const tt = raw || t, front = t < 6 ? -430 + t * 6 : -394 + (t - 6) * (30 + L * 3), inside = smooth(-70, 30, front), out = smooth(28, 34, t);
        w.env({top: inside > .5 ? '#9a6b40' : '#5f96cf', horizon: inside > .5 ? '#b98a55' : '#dcc9a6', cover: .15 + inside * .6, cloud: inside > .5 ? '#a2754a' : '#ffffff', shade: '#8a603a', fog: .0006 + inside * (.0055 + L * .0022) * (1 - out * .7), sun: 2.7 - inside * 1.8, sunColor: inside > .5 ? '#ff9a4a' : '#fff0d0', hemi: 1.25, hemiSky: inside > .5 ? '#e0a96a' : '#dbeaff', hemiGround: '#8a6a44', shadow: 120, sunPos: [.5, .55, .5]});
        wall.p.length = 0;
        for (const q of parts) {
          const z = q.z + Math.min(front, 190 + q.z * .2) + Math.sin(tt * .7 + q.bob) * 5;
          const roll = Math.sin(tt * .9 + q.bob + q.y * .08) * 4;
          wall.p.push({x: q.x + roll, y: q.y + roll * .6 + dune(q.x, z) * .6, z, vx: 0, vy: 0, vz: 0, age: .5, life: 1, s0: q.s, s1: q.s, a: .9 * (1 - smooth(27, 34, t) * .75), c: q.c, drag: 0, g: 0, ground: dune(q.x, z) - 4, rot: q.rot + tt * q.vr, vr: 0, k: q.k, fadeIn: .1});
        }
        const k = clamp(inside + smooth(8, 16, t) * .3);
        grains.amount = k * (1 - out * .7); grains.v.set(6 + k * 10, -3, 18 + k * 22);
        palms.sway(tt, .08 + k * (.4 + L * .2), 0);
        w.shake = inside * (1 - out) * .05 * (L + 1);
        w.sound = {wind: .15 + k * .85, rumble: inside * .25};
        acc += dt * k * 30;
        while (acc > 1) { acc -= 1; ground.emit({x: r.range(-90, 90), y: r.range(.5, 5), z: r.range(-90, 60), vx: r.range(2, 12), vz: r.range(20, 42), life: r.range(1.6, 3), s0: 5, s1: 20, a: .4, color: c2, drag: .05, ground: 0}); }
      },
      read: t => [['沙墙高度（示意）', 'Wall height (illustrative)', '≈ ' + Math.round(H * 12 / 100) * 100 + ' m'], ['能见度', 'Visibility', t < 14 ? ['良好', 'Good'] : t < 29 ? ['几乎为零', 'Near zero'] : ['慢慢好转', 'Slowly clearing']]]
    };
  }
};
