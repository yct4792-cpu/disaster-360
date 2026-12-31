/* From space: asteroid strike and solar storm. */
import * as THREE from 'three';
import {V3, TAU, clamp, lerp, smooth, fbm, noise, col, rng, glowTex} from './core.js';
import {std, patchy, scatter, town, shatter, dust, cars, glowBall} from './scenery.js';
import {road} from './props.js';

function earthGlobe(w, R) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({roughness: .85, color: '#1d4f80'});
  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 72), m);
  if (window.EARTH) new THREE.TextureLoader().load(window.EARTH, tx => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; m.map = tx; m.color.set('#ffffff'); m.needsUpdate = true; w.stage.dirty = true; });
  const atm = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 64, 48), new THREE.ShaderMaterial({transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 n; varying vec3 v; void main(){vec4 mv=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=-mv.xyz; gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec3 n; varying vec3 v; void main(){float f=pow(max(0.,dot(normalize(n),normalize(-v))),2.); gl_FragColor=vec4(vec3(.3,.55,1.)*f*2.,f);}`}));
  g.add(earth, atm); w.add(g);
  return {group: g, earth, mat: m};
}
const spaceEnv = (w, sunPos) => { w.env({top: '#01030a', horizon: '#040812', cover: 0, stars: 1, fog: 0, sun: 2.8, hemi: .4, hemiSky: '#8fb4e8', hemiGround: '#05070f', sunPos, shadow: 100}); w.sun.castShadow = false; };

/* ================= asteroid ================= */
export const asteroid = {
  id: 'asteroid', dur: 30, view: {yaw: .1, pitch: .2, dist: 380, target: [0, 55, -40], max: 700},
  level: {name: ['小行星直径', 'Asteroid size'], def: 1, list: [['20 米', '20 m'], ['60 米', '60 m'], ['500 米', '500 m'], ['10 公里', '10 km']]},
  stages: [[0, '一块太空岩石正以每秒约 20 公里飞来。', 'A space rock is closing at about 20 kilometres a second.'],
    [6, '进入大气层，摩擦和压缩让它变成刺眼的火球。', 'It hits the air and blazes into a blinding fireball.'],
    [12, '小的在空中爆炸，大的直接撞击地面。', 'Small ones explode in mid-air; big ones reach the ground.'],
    [13.5, '冲击波扩散。看到强光别靠近窗户！', 'The shockwave spreads. If you see a bright flash, stay away from windows!'],
    [22, '后果：碎玻璃、倒伏的森林，特大撞击会改变全球气候。', 'Aftermath: broken glass, flattened forest, and for a giant strike, a changed global climate.']],
  build(w, L) { return L === 3 ? impactSpace(w) : impactGround(w, L); }
};
function impactGround(w, L) {
  const r = w.r;
  w.env({fog: .0007, shadow: 220, sunPos: [.7, .35, .4], top: '#2f6fbe', cover: .2});
  const target = [V3(20, 150, -90), V3(0, 95, -80), V3(0, 0, -110)][L];
  const crater = (x, z, k) => { if (L < 2 || !k) return 0; const d = Math.hypot(x - target.x, z - target.z); return k * (d < 80 ? -26 * (1 - (d / 80) ** 2) + 10 * (d / 80) ** 4 : d < 130 ? 10 * (1 - (d - 80) / 50) ** 2 : 0); };
  const base = (x, z) => (fbm(x * .012, z * .012) - .5) * 9 + smooth(330, 500, Math.hypot(x, z)) * fbm(x * .008, z * .008) * 60;
  const green = patchy('#4d6e34', '#69813f', '#8f8456', .025);
  const land = w.terrain({size: 1200, seg: 220, height: base, color: green, repeat: 100});
  const spots = [];
  for (const z of [62, 84, 108]) for (let x = -84; x <= 84; x += 21) if (r() < .85) spots.push({x: x + r.range(-4, 4), z: z + r.range(-4, 4)});
  const bs = town(w, spots, {height: base});
  const forest = w.forest(scatter(1300, r, {x0: -260, x1: 260, z0: -330, z1: 60, gap: 5, height: base, s: [.9, 1.5]}), 'pine');
  w.add(road(-300, 40, 300, 40, 8, base));
  const trail = w.puffs(700), fire = w.puffs(600, {additive: true, soft: false, order: 7}), cloud = w.puffs(900), ejecta = w.debris(800, base, {geometry: new THREE.IcosahedronGeometry(.8, 0)});
  const debris = w.debris(900, base);
  const rock = glowBall(w, V3(), [2.4, 4, 9][L], '#ffc37a', 4);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 128), new THREE.MeshBasicMaterial({color: '#f4efe2', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false})); ring.rotation.x = -Math.PI / 2; ring.position.set(target.x, 4, target.z); w.add(ring);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, TAU, 0, Math.PI / 2), new THREE.MeshBasicMaterial({color: '#fff6e0', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false})); dome.position.set(target.x, 0, target.z); w.add(dome);
  w.bloom = {strength: .9, radius: .6, threshold: .9};
  const from = V3(-520, 430, -420), HIT = 12.6;
  const at = t => from.clone().lerp(target, clamp((t - 4) / (HIT - 4)));
  const reach = [130, 270, 420][L];
  let acc = 0, painted = -1;
  return {
    floor: (x, z) => base(x, z),
    update(t, dt, raw) {
      const flying = t > 4 && t < HIT, since = t - HIT;
      rock.visible = flying;
      if (flying) rock.position.copy(at(t));
      w.sound = {rumble: t > 8 && t < HIT ? (t - 8) / 5 : since > 0 && since < 8 ? 1 - since / 8 : 0, fire: since > 0 && L === 2 ? .4 : 0, wind: .1};
      if (since > 0 && !this.hit) { this.hit = true; w.boom(1, {freq: 70, dur: 5}); if (L < 2) w.boom(.8, {freq: 200, dur: 2, delay: 1}); }
      if (since < 0) this.hit = false;
      w.flash = since > 0 && since < 1.6 ? (1 - since / 1.6) * (1.2 + L * .5) : 0;
      w.exposure = 1 + (since > 0 && since < 1.2 ? (1 - since / 1.2) * (.8 + L * .4) : 0);
      const front = since > 0 ? Math.pow(since, .75) * (70 + L * 25) : 0;
      ring.scale.setScalar(Math.max(1, front)); ring.material.opacity = since > 0 ? clamp(1 - since / 6) * .75 : 0; ring.visible = ring.material.opacity > .01;
      dome.scale.setScalar(Math.max(1, front * .92)); dome.material.opacity = since > 0 ? clamp(1 - since / 3.5) * .22 : 0; dome.visible = dome.material.opacity > .01;
      w.shake = since > 0 && since < 7 ? (.25 + L * .3) * (1 - since / 7) : 0;
      acc += dt;
      while (acc > .04) {
        acc -= .04;
        if (flying) for (let i = 0; i < 5; i++) {
          const p = at(t - i * .012);
          fire.emit({x: p.x + r.range(-2, 2), y: p.y + r.range(-2, 2), z: p.z + r.range(-2, 2), life: r.range(.3, .8), s0: [12, 18, 34][L], s1: 3, a: .9, color: col(r() < .5 ? '#ffb45a' : '#fff0c8').multiplyScalar(2), drag: 0});
          if (i % 2 === 0) trail.emit({x: p.x, y: p.y, z: p.z, vx: r.range(-2, 2), vy: r.range(-1, 2), life: 15, s0: [5, 8, 16][L], s1: [20, 30, 55][L], a: .72, color: col('#cfc8c0').multiplyScalar(r.range(.8, 1.15)), drag: .3, spin: .1});
        }
        if (since > 0 && since < .6) for (let i = 0; i < 26; i++) { const a = r() * TAU, b = Math.acos(r.range(-1, 1)), v = r.range(20, 110 + L * 40); fire.emit({x: target.x, y: target.y + 6, z: target.z, vx: Math.sin(b) * Math.cos(a) * v, vy: Math.abs(Math.cos(b)) * v * (L === 2 ? 1 : .5), vz: Math.sin(b) * Math.sin(a) * v, life: r.range(.6, 2), s0: 20 + L * 14, s1: 46 + L * 20, a: .8, color: col(r() < .5 ? '#ff8a24' : '#ffd070').multiplyScalar(2), drag: 1.6}); }
        if (since > 0 && since < 3.5) for (let i = 0; i < 6; i++) {
          const a = r() * TAU, d = front * r.range(.85, 1);
          cloud.emit({x: target.x + Math.cos(a) * d, y: base(target.x + Math.cos(a) * d, target.z + Math.sin(a) * d) + 3, z: target.z + Math.sin(a) * d, vx: Math.cos(a) * 14, vz: Math.sin(a) * 14, vy: r.range(1, 6), life: r.range(3, 6), s0: 10, s1: 28 + L * 8, a: .55, color: col('#b7a488'), drag: .8, ground: 0});
        }
        if (L === 2 && since > .2 && since < 12) for (let i = 0; i < 4; i++) {
          const head = since > 2.5 && r() < .55;
          cloud.emit({x: target.x + r.range(-18, 18), y: head ? 150 + Math.min(since * 9, 90) + r.range(-25, 25) : r.range(0, 40), z: target.z + r.range(-18, 18), vx: head ? r.range(-22, 22) : r.range(-4, 4), vy: head ? r.range(2, 14) : r.range(30, 58), vz: head ? r.range(-22, 22) : r.range(-4, 4), life: r.range(8, 13), s0: head ? 34 : 18, s1: head ? 92 : 52, a: .88, color: col(since < 3 ? '#9a6a4a' : r() < .5 ? '#8a7a70' : '#5f534e'), drag: .35});
        }
      }
      if (since > 0) {
        for (const b of bs) {
          const d = Math.hypot(b.x - target.x, b.z - target.z);
          if (!b.hit && front >= d) { b.hit = true; b.d0 = d; if (L > 0 && d < reach && b.v < [0, .35, 1][L]) shatter(b, debris, r, {vz: 12 + L * 8, vy: 5, spread: 6, pieces: 40}); else if (L > 0 && d < reach * 1.5) { b.roofless = true; shatter(b, debris, r, {roofOnly: true, vz: 16, vy: 8}); } else b.glass = true; if (b.glass) for (let i = 0; i < 14; i++) debris.add({x: b.x + r.range(-4, 4), y: b.y + r.range(1, 4), z: b.z + b.d / 2 + .2, sx: r.range(.2, .7), sy: r.range(.2, .7), sz: .05, vz: r.range(2, 9), vy: r.range(0, 3), color: '#bfe4ff', spin: 14}); }
        }
        let moved = false;
        forest.trees.forEach((tr, i) => {
          const dx = tr.x - target.x, dz = tr.z - target.z, d = Math.hypot(dx, dz);
          const goal = front >= d ? (d < reach * .55 ? 1.5 : d < reach ? 1.5 * (1 - (d - reach * .55) / (reach * .45)) : .08) * (L === 0 ? .2 : 1) : 0;
          const lean = goal ? Math.min(goal, tr.lean + dt * 4) : 0;
          if (lean !== tr.lean) { tr.lean = lean; tr.dir = Math.atan2(dx, dz); moved = true; if (L === 2 && d < 90) { tr.leafScale = 0; } else tr.leafScale = 1; forest.place(i); }
        });
        if (moved) forest.dirty();
      } else {
        forest.trees.forEach((tr, i) => { if (tr.lean || tr.leafScale !== 1) { tr.lean = 0; tr.leafScale = 1; forest.place(i); } });
        forest.dirty();
      }
      if (L === 2) {
        const k = since > 0 ? smooth(0, .6, since) : 0;
        if (k !== painted && (Math.abs(k - painted) > .15 || k === 1 || k === 0)) {
          painted = k;
          land.userData.reshape((x, z) => base(x, z) + crater(x, z, k));
          land.userData.recolor((x, z) => { const d = Math.hypot(x - target.x, z - target.z); return green(x, z).lerp(col(d < 80 ? '#4a3527' : '#6b5642'), k * smooth(230, 100, d)); });
          if (k === 1) for (let i = 0; i < 500; i++) { const a = r() * TAU, v = r.range(15, 75); ejecta.add({x: target.x + Math.cos(a) * r() * 30, y: 3, z: target.z + Math.sin(a) * r() * 30, sx: r.range(.6, 4), sy: r.range(.6, 3), sz: r.range(.6, 4), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: r.range(20, 75), color: r.pick(['#4a3a2c', '#6e5a44', '#2e241d']), spin: 6}); }
        }
      }
    },
    read: t => [['释放能量（约）', 'Energy (approx.)', [['约 0.4–0.5 百万吨 TNT', 'about 0.4–0.5 Mt TNT'], ['约 5–15 百万吨 TNT', 'about 5–15 Mt TNT'], ['数万百万吨 TNT', 'tens of thousands of Mt']][L]], ['历史对照', 'Compare', [['2013 车里雅宾斯克', '2013 Chelyabinsk'], ['1908 通古斯', '1908 Tunguska'], ['足以毁掉一个地区', 'Enough to destroy a region']][L]]]
  };
}
function impactSpace(w) {
  const r = w.r, R = 70;
  spaceEnv(w, [.6, .45, .65]);
  const E = earthGlobe(w, R);
  const hitDir = V3(-.25, .28, .93).normalize(), hit = hitDir.clone().multiplyScalar(R);
  const u = {time: {value: 0}, age: {value: -1}, dir: {value: hitDir}, soot: {value: 0}};
  const shell = new THREE.Mesh(new THREE.SphereGeometry(R * 1.008, 128, 96), new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 p; void main(){p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float time,age,soot; uniform vec3 dir; varying vec3 p;
float h(vec3 q){return fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5);}
float n(vec3 q){vec3 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){ if(age<0.) discard; float ang=acos(clamp(dot(p,dir),-1.,1.)); float k=n(p*9.)*.6+n(p*23.)*.4;
  float ring=age*.22; float d=ang+(k-.5)*.12;
  float front=exp(-pow((d-ring)/.035,2.))*clamp(1.-age/13.,0.,1.);
  float fire=smoothstep(ring,ring-.25,d)*clamp(1.-(age-ang*3.)/8.,0.,1.)*smoothstep(.45,.75,k);
  float core=smoothstep(.2,0.,d)*clamp(1.-age/14.,0.,1.);
  float veil=soot*smoothstep(ang-.3,ang+.3,soot*3.6)*(.55+n(p*4.+time*.05)*.6);
  vec3 c=vec3(.13,.1,.09); float a=clamp(veil,0.,.93);
  c=mix(c,vec3(3.,1.,.2),clamp(fire,0.,1.)); a=max(a,fire*.9);
  c=mix(c,vec3(5.,3.,1.4),clamp(front+core,0.,1.)); a=max(a,clamp(front+core,0.,1.));
  if(a<.01) discard; gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}));
  w.add(shell);
  const g = new THREE.IcosahedronGeometry(3.6, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = .65 + noise(p.getX(i) * .5 + 9, (p.getY(i) + p.getZ(i)) * .5) * .75; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  g.computeVertexNormals();
  const rock = new THREE.Mesh(g, std({color: '#7a6c60', flatShading: true})); w.add(rock);
  const fire = w.puffs(500, {additive: true, soft: false}), ejecta = w.puffs(500, {additive: true, soft: false});
  w.bloom = {strength: 1, radius: .65, threshold: .88};
  const from = V3(-210, 110, 120), HIT = 12.6;
  return {
    view: {yaw: 0, pitch: .12, dist: 250, target: [0, 0, 0], min: 110, max: 500},
    update(t, dt, raw) {
      const tt = raw || t, since = t - HIT;
      rock.visible = since < 0; rock.position.copy(from).lerp(hit, clamp(t / HIT)); rock.rotation.set(tt, tt * .7, 0);
      u.time.value = tt; u.age.value = since; u.soot.value = smooth(3, 17, since);
      w.shake = since > 0 && since < 3 ? .5 * (1 - since / 3) : 0;
      w.flash = since > 0 && since < 1 ? (1 - since) * .35 : 0;
      w.sound = {rumble: since > 0 ? clamp(1 - since / 10) : t / HIT * .2};
      if (since > 0 && !this.b) { this.b = true; w.boom(1, {freq: 55, dur: 6}); }
      if (since < 0) this.b = false;
      if (since < 0 && t > 8 && r() < dt * 40) fire.emit({x: rock.position.x, y: rock.position.y, z: rock.position.z, life: .7, s0: 11, s1: 2, a: (t - 8) / 4.6, color: col('#ff9a3a').multiplyScalar(2)});
      if (since > 0 && since < 2.2) for (let i = 0; i < dt * 420; i++) { const d = hitDir.clone().add(V3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).multiplyScalar(.8)).normalize(), v = r.range(12, 60); ejecta.emit({x: hit.x, y: hit.y, z: hit.z, vx: d.x * v, vy: d.y * v, vz: d.z * v, life: r.range(1.5, 4.5), s0: r.range(3, 8), s1: 1, a: .85, color: col(r() < .5 ? '#ff7a20' : '#ffd080').multiplyScalar(2), drag: .5}); }
    },
    read: t => [['释放能量（约）', 'Energy (approx.)', ['约 100 万亿吨 TNT', 'about 100 teratons of TNT']], ['历史对照', 'Compare', ['6600 万年前，恐龙灭绝', '66 million years ago, end of the dinosaurs']]]
  };
}

/* ================= solar storm ================= */
export const solar = {
  id: 'solar', dur: 34, view: {yaw: 0, pitch: .3, dist: 275, target: [-34, 0, 0]},
  modes: [['real', '太空视角', 'In space'], ['city', '夜晚城市', 'City at night']],
  level: {name: ['强度', 'Strength'], def: 2, list: [['G1 弱', 'G1 minor'], ['G3 强', 'G3 strong'], ['G5 极端', 'G5 extreme']]},
  stages: [[0, '太阳黑子区域积累磁场能量。', 'Magnetic energy builds up around sunspots.'],
    [6, '日冕物质抛射：数十亿吨带电粒子冲向地球，通常 1 到 3 天到达。', 'A coronal mass ejection hurls billions of tonnes of charged gas, usually arriving in 1 to 3 days.'],
    [15, '撞上地球磁场：磁场被压扁，两极出现极光。', 'It slams into Earth’s magnetic field, which squashes, and auroras light the poles.'],
    [23, '强磁暴会干扰卫星、导航和无线电，感应电流可能烧坏变压器。', 'Big storms upset satellites, GPS and radio, and induced currents can damage transformers.']],
  build(w, L, o) { return o.mode === 'city' ? solarCity(w, L) : solarSpace(w, L); }
};
function solarSpace(w, L) {
  const r = w.r, K = [.45, .75, 1][L];
  spaceEnv(w, [-.95, .2, .25]);
  const sunAt = V3(-150, 0, 0);
  const u = {time: {value: 0}, burst: {value: 0}};
  const sun = new THREE.Mesh(new THREE.SphereGeometry(34, 96, 72), new THREE.ShaderMaterial({uniforms: u,
    vertexShader: `varying vec3 p; varying vec3 n; varying vec3 v; void main(){p=normalize(position); n=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); v=-mv.xyz; gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float time,burst; varying vec3 p; varying vec3 n; varying vec3 v;
float h(vec3 q){return fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5);}
float nz(vec3 q){vec3 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){ float a=nz(p*7.+time*.12)*.55+nz(p*19.-time*.2)*.3+nz(p*47.+time*.3)*.15;
  vec3 c=mix(vec3(.75,.13,.01),vec3(1.7,.75,.1),smoothstep(.3,.7,a));
  c=mix(c,vec3(.16,.04,.01),smoothstep(.2,.06,distance(p,normalize(vec3(.96,.12,.25)))+(nz(p*30.)-.5)*.08));
  c+=vec3(3.,2.,1.)*burst*smoothstep(.45,0.,distance(p,normalize(vec3(1.,.05,.12))));
  c*=.45+.75*pow(max(dot(normalize(n),normalize(v)),0.),.45);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}));
  sun.position.copy(sunAt); w.add(sun);
  const corona = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex(), color: '#ff8a2a', blending: THREE.AdditiveBlending, depthWrite: false, opacity: .75})); corona.scale.setScalar(130); corona.position.copy(sunAt); w.add(corona);
  const earthAt = V3(62, 0, 0), E = earthGlobe(w, 11); E.group.position.copy(earthAt);
  const fields = [];
  for (const L0 of [19, 27, 37, 50]) for (let k = 0; k < 10; k++) {
    const phi = k / 10 * TAU, line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({color: '#59b7ff', transparent: true, opacity: .38, blending: THREE.AdditiveBlending, depthWrite: false}));
    line.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(61 * 3), 3)); line.position.copy(earthAt); line.frustumCulled = false; w.add(line); fields.push({line, L0, phi});
  }
  const shape = push => { for (const f of fields) { const a = f.line.geometry.attributes.position.array, lim = Math.asin(Math.sqrt(11 / f.L0)); for (let i = 0; i <= 60; i++) { const th = lim + (Math.PI - 2 * lim) * i / 60, rad = f.L0 * Math.sin(th) ** 2; let x = rad * Math.sin(th) * Math.cos(f.phi), y = rad * Math.cos(th), z = rad * Math.sin(th) * Math.sin(f.phi); x *= x < 0 ? 1 - push * .5 * (f.L0 / 50 + .3) : 1 + push * .9; a.set([x, y, z], i * 3); } f.line.geometry.attributes.position.needsUpdate = true; } };
  const cme = w.puffs(1300, {additive: true, soft: false}), aur = w.puffs(400, {additive: true, soft: false});
  w.bloom = {strength: .75, radius: .55, threshold: .85};
  let acc = 0;
  cme.force = (q, dt) => { const dx = q.x - earthAt.x, dy = q.y, dz = q.z, d = Math.hypot(dx, dy, dz), shield = 24 - K * 6; if (d < shield) { const push = (shield - d) * dt * 14; q.vx += dx / d * push; q.vy += dy / d * push; q.vz += dz / d * push; } };
  return {
    update(t, dt, raw) {
      const tt = raw || t, arrive = smooth(14, 18, t) * (1 - smooth(29, 34, t));
      u.time.value = tt; u.burst.value = smooth(5.5, 6.3, t) * (1 - smooth(7, 12, t));
      E.earth.rotation.y = tt * .08;
      shape(arrive * K);
      w.sound = {wind: smooth(6, 9, t) * (1 - smooth(27, 33, t)) * .3, rumble: u.burst.value + arrive * .3};
      acc += dt;
      while (acc > .03) {
        acc -= .03;
        if (t > 6 && t < 16) for (let i = 0; i < Math.round(2 + K * 4); i++) { const d = V3(1, r.range(-.3, .3), r.range(-.3, .3)).normalize(); cme.emit({x: sunAt.x + d.x * 36, y: d.y * 36, z: d.z * 36, vx: d.x * r.range(18, 25), vy: d.y * r.range(14, 22), vz: d.z * r.range(14, 22), life: r.range(9, 13), s0: r.range(2, 5), s1: r.range(6, 13), a: .14, color: col(r() < .6 ? '#ff6a20' : '#ffb060'), drag: 0}); }
        if (r() < .5) cme.emit({x: sunAt.x + 34, y: r.range(-60, 60), z: r.range(-60, 60), vx: 38, life: 7, s0: 1.2, s1: 1.2, a: .45, color: col('#ffd9a0'), drag: 0});
        if (arrive > .05) for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const a = r() * TAU, lat = 1.22 - K * .3 + r.range(-.04, .04), R = 11.5; aur.emit({x: earthAt.x + R * Math.cos(lat) * Math.cos(a), y: s * R * Math.sin(lat), z: R * Math.cos(lat) * Math.sin(a), vy: s * r.range(.5, 2), life: r.range(.5, 1.2), s0: 2.4, s1: 3.6, a: arrive * .7, color: col(r() < .75 ? '#3dff8a' : '#d85cff').multiplyScalar(1.4), drag: 0}); }
      }
    },
    read: t => [['到地球距离', 'Sun to Earth', ['约 1.5 亿公里（图中不按比例）', 'about 150 million km (not to scale)']], ['状态', 'Stage', t < 6 ? ['平静', 'Quiet'] : t < 14 ? ['抛射物飞行中', 'Cloud in transit'] : ['地磁暴', 'Geomagnetic storm']]]
  };
}
function solarCity(w, L) {
  const r = w.r;
  w.env({top: '#030817', horizon: '#111c34', cover: .1, stars: 1, fog: .0016, sun: .5, sunColor: '#9fb8e8', hemi: .75, hemiSky: '#6f8fd0', hemiGround: '#151922', shadow: 140, sunPos: [-.4, .6, .5], cloud: '#26314a', shade: '#0b1020'});
  const ground = patchy('#2a3328', '#333b2d', '#3a3a30', .05);
  const land = w.terrain({size: 900, seg: 120, height: (x, z) => z < -150 ? smooth(-150, -300, z) * fbm(x * .012, z * .012) * 55 : 0, color: ground, repeat: 70});
  w.add(road(-200, 18, 200, 18, 8));
  const spots = [];
  for (const z of [-56, -32]) for (let x = -84; x <= 84; x += 21) spots.push({x: x + r.range(-3, 3), z: z + r.range(-3, 3), h: r.range(12, 34)});
  for (const z of [-6, 36]) for (let x = -76; x <= 76; x += 19) spots.push({x: x + r.range(-3, 3), z: z + r.range(-2, 2)});
  const bs = town(w, spots, {towers: 18, night: true});
  for (const b of bs.slice(18)) for (const m of b.g.userData.walls.material) if (m.map) { m.emissiveMap = m.map; m.emissive.set('#ffcf80'); m.emissiveIntensity = .55; m.needsUpdate = true; }
  const lamps = [];
  for (let x = -90; x <= 90; x += 20) { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex(), color: '#ffc56a', blending: THREE.AdditiveBlending, depthWrite: false})); s.scale.setScalar(7); s.position.set(x, 6, 23); w.add(s); const p = new THREE.Mesh(new THREE.CylinderGeometry(.15, .2, 6, 6), std({color: '#3a3f46'})); p.position.set(x, 3, 23); w.add(p); lamps.push({s, x}); }
  const curtains = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.PlaneGeometry(760, 190, 200, 1);
    const u = {time: {value: 0}, amp: {value: 0}, seed: {value: i * 4.3}, red: {value: i === 1 ? 1 : .35}};
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float time,seed; varying vec2 v; void main(){v=uv; vec3 p=position; p.z+=sin(p.x*.018+time*.35+seed)*34.+sin(p.x*.047-time*.6+seed*2.)*12.; p.y+=sin(p.x*.011+time*.2+seed)*18.; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float time,amp,seed,red; varying vec2 v;
float h(float x){return fract(sin(x*127.1)*43758.5);} float n(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
void main(){ float x=v.x*60.+seed; float rays=n(x*1.3+time*.7)*.6+n(x*4.1-time*1.3)*.4; rays=pow(rays,1.6)*1.7;
  float base=.06+n(x*.4+time*.2)*.1; float y=v.y-base;
  float a=smoothstep(0.,.05,y)*exp(-y*3.2)*(.35+rays)*smoothstep(0.,.18,v.x)*smoothstep(1.,.82,v.x)*smoothstep(.3,.55,n(x*.17-time*.12)+.25);
  vec3 c=mix(vec3(.15,1.,.45),mix(vec3(.3,.45,1.),vec3(1.,.15,.35),red),smoothstep(.12,.6,y));
  gl_FragColor=vec4(c*.62,a*amp);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}));
    m.position.set((i - 1) * 90, 150 + i * 14, -250 - i * 45); m.frustumCulled = false; w.add(m); curtains.push(u);
  }
  const sparks = w.puffs(200, {additive: true, soft: false});
  w.bloom = {strength: .5, radius: .45, threshold: .9};
  const K = [.4, .75, 1][L];
  let out = false;
  return {
    view: {yaw: .15, pitch: .02, dist: 205, target: [0, 58, -30], minPitch: -.02},
    update(t, dt, raw) {
      const tt = raw || t, a = smooth(8, 18, t) * (1 - smooth(30, 34, t) * .6);
      curtains.forEach((u, i) => { u.time.value = tt; u.amp.value = a * K * (i === 2 ? .55 : .85) * (L === 0 && i ? .3 : 1); });
      const fail = L === 2 ? 23 : 999;
      const dark = x => t > fail + (x + 100) / 60 && t < 33.9;
      lamps.forEach(l => l.s.material.opacity = dark(l.x) ? 0 : (L >= 1 && t > 22 && t < 23.4 && Math.sin(tt * 30 + l.x) > .4 ? .25 : 1));
      for (const b of bs) { const d = dark(b.x); for (const m of b.g.userData.walls.material) if (m.emissiveMap) m.emissive.setStyle(d ? '#000000' : b.type === 'tower' ? '#ffffff' : '#ffcf80'); }
      if (t > fail && t < fail + 4 && r() < dt * 8) { const x = -90 + (t - fail) * 45; w.boom(.35, {freq: 600, dur: .5}); for (let i = 0; i < 26; i++) sparks.emit({x, y: 7, z: 23, vx: r.range(-14, 14), vy: r.range(2, 18), vz: r.range(-14, 14), g: 18, life: r.range(.3, 1.1), s0: 1.8, s1: .3, a: 1, color: col(r() < .5 ? '#9fd8ff' : '#7dffb0').multiplyScalar(4)}); }
      w.flash = t > fail && t < fail + 3 ? Math.max(0, Math.sin(tt * 25)) * .12 : 0;
      w.sound = {wind: .08};
    },
    read: t => [['极光能看到的地方', 'Aurora can be seen', [['高纬度地区', 'High latitudes'], ['中纬度北部', 'Down to mid latitudes'], ['甚至接近热带', 'Even near the tropics']][L]], ['电网（示意）', 'Power grid (illustrative)', L === 2 && t > 23 ? ['变压器故障停电', 'Transformer failure, blackout'] : L >= 1 && t > 22 ? ['电压波动', 'Voltage swings'] : ['正常', 'Normal']]]
  };
}
