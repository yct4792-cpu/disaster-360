/* Sky, water, terrain, billboard particles, rain, lightning and flying debris. */
import * as THREE from 'three';
import {clamp, lerp, rng, V3, TAU, grainTex, groundNormal, waterNormal, puffTex, glowTex} from './core.js';

const NOISE_GLSL = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
`;

/* ---------- sky dome with moving cloud layers ---------- */
export function makeSky() {
  const u = {top: {value: new THREE.Color('#4a86cf')}, horizon: {value: new THREE.Color('#cfe2f3')}, sunDir: {value: V3(.4, .6, .5).normalize()},
    sunColor: {value: new THREE.Color('#fff2d6')}, cloud: {value: new THREE.Color('#ffffff')}, shade: {value: new THREE.Color('#9fb0c4')},
    cover: {value: .35}, time: {value: 0}, flash: {value: 0}, stars: {value: 0}, wind: {value: .012}, swirl: {value: 0}};
  const m = new THREE.ShaderMaterial({uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 d; void main(){d=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p.xyww;}`,
    fragmentShader: `uniform vec3 top,horizon,sunDir,sunColor,cloud,shade; uniform float cover,time,flash,stars,wind,swirl; varying vec3 d; ${NOISE_GLSL}
void main(){ vec3 n=normalize(d); float h=n.y;
  vec3 c=mix(horizon,top,pow(clamp(h,0.,1.),.55));
  float s=max(dot(n,normalize(sunDir)),0.); c+=sunColor*(pow(s,1400.)*5.+pow(s,40.)*.22+pow(s,5.)*.07);
  if(stars>0.){ vec2 sp=n.xz/(abs(h)+.35)*220.; float st=step(.996,h21(floor(sp))); c+=stars*st*smoothstep(0.,.2,h)*vec3(.9)*h21(floor(sp)+3.); }
  if(h>0.){ vec2 q=n.xz/(h+.14)*1.1;
    if(swirl>0.){ float r=length(q); float a=swirl*time*.25/(.6+r); q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; }
    q+=time*wind*vec2(1.,.35);
    float a=fb(q*1.3+vec2(fb(q*2.1)*.9)), b=fb(q*3.7+9.);
    float k=smoothstep(1.02-cover-.25,1.02-cover+.22,a*.78+b*.3);
    vec3 cc=mix(cloud,shade,smoothstep(.35,.75,fb(q*2.6+vec2(.12,-.07))));
    cc+=sunColor*pow(s,6.)*.25*(1.-k*.6);
    c=mix(c,cc,k*smoothstep(0.,.16,h)); }
  c=mix(c,horizon,smoothstep(.09,-.01,h));
  c+=flash*vec3(.55,.6,.8)*(.4+.6*fb(n.xz*3./(abs(h)+.3)));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`});
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  mesh.userData.u = u;
  return mesh;
}

/* ---------- terrain ---------- */
export function makeTerrain({size = 700, seg = 180, height = () => 0, color = () => new THREE.Color('#6d8a4a'), repeat = 60, roughness = .96, normal = .7} = {}) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const c = color(p.getX(i), p.getZ(i), p.getY(i), 1 - n.getY(i));
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const map = grainTex().clone(); map.needsUpdate = true; map.repeat.set(repeat, repeat);
  const nm = groundNormal().clone(); nm.needsUpdate = true; nm.repeat.set(repeat * .7, repeat * .7);
  const m = new THREE.MeshStandardMaterial({vertexColors: true, map, normalMap: nm, normalScale: new THREE.Vector2(normal, normal), roughness, metalness: 0});
  m.color.setScalar(1.45);
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.userData.height = height;
  mesh.userData.recolor = fn => { for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getZ(i), p.getY(i), 1 - n.getY(i)); colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b; } g.attributes.color.needsUpdate = true; };
  mesh.userData.reshape = fn => { for (let i = 0; i < p.count; i++) p.setY(i, fn(p.getX(i), p.getZ(i))); p.needsUpdate = true; g.computeVertexNormals(); };
  return mesh;
}

/* ---------- water ----------
   level = still-water height; amp = wave height; front = tsunami / surge wall travelling toward +z. */
export function makeWater({size = 700, seg = 220, level = 0, amp = .5, deep = '#0f4a63', shallow = '#2f8c93', opacity = .93, len = 1} = {}) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const u = {time: {value: 0}, level: {value: level}, amp: {value: amp}, len: {value: len}, opacity: {value: opacity},
    deep: {value: new THREE.Color(deep)}, shallow: {value: new THREE.Color(shallow)}, sky: {value: new THREE.Color('#bcd7ee')},
    sunDir: {value: V3(.4, .6, .5).normalize()}, sunColor: {value: new THREE.Color('#fff2d6')}, nmap: {value: waterNormal()},
    frontZ: {value: -9999}, frontH: {value: 0}, frontW: {value: 14}, back: {value: 0}, foam: {value: 0}, muddy: {value: 0},
    shoreZ: {value: 9999}, fogColor: {value: new THREE.Color()}, fogDensity: {value: 0}};
  const m = new THREE.ShaderMaterial({uniforms: u, transparent: true,
    vertexShader: `uniform float time,level,amp,len,frontZ,frontH,frontW,back,shoreZ; varying vec3 wp; varying vec3 nrm; varying float crest; varying float dep; ${NOISE_GLSL}
float hgt(vec2 p){ float t=time, L=len;
  float y=sin(p.y*.11/L-t*1.3)*.45+sin((p.x*.07+p.y*.05)/L-t*1.05)*.35+sin((p.x*.19-p.y*.13)/L+t*2.1)*.18+sin((p.x*.33+p.y*.27)/L-t*2.7)*.09;
  y=level+y*amp;
  if(frontH>0.){ float wob=(vn(vec2(p.x*.035,time*.35))-.5)*frontW*1.3; float d=frontZ+wob-p.y;
    float face=smoothstep(-frontW*.35,frontW*.15,d);
    float body=mix(1.,back,smoothstep(frontW*.3,frontW*4.5,d));
    float lip=exp(-pow(d/(frontW*.55),2.))*.28;
    y+=frontH*(face*body+lip*face); }
  return y; }
void main(){ vec3 p=position; float e=2.;
  float y=hgt(p.xz), yx=hgt(p.xz+vec2(e,0.)), yz=hgt(p.xz+vec2(0.,e));
  nrm=normalize(vec3(y-yx,e,y-yz));
  float wob=(vn(vec2(p.x*.035,time*.35))-.5)*frontW*1.3; float d=frontZ+wob-p.z;
  crest=frontH>0.?exp(-pow(d/(frontW*.6),2.))+.45*smoothstep(0.,frontW*.5,d)*(1.-smoothstep(frontW,frontW*7.,d)):0.;
  dep=smoothstep(-160.,0.,p.z-shoreZ);
  p.y=y; vec4 w=modelMatrix*vec4(p,1.); wp=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 deep,shallow,sky,sunDir,sunColor,fogColor; uniform float time,opacity,foam,muddy,fogDensity; uniform sampler2D nmap; varying vec3 wp; varying vec3 nrm; varying float crest; varying float dep; ${NOISE_GLSL}
void main(){
  vec3 a=texture2D(nmap,wp.xz*.031+time*vec2(.021,.014)).xyz*2.-1.; vec3 b=texture2D(nmap,wp.xz*.083-time*vec2(.017,.031)).xyz*2.-1.;
  vec3 n=normalize(nrm+vec3(a.x+b.x,0.,a.y+b.y)*.42);
  vec3 v=normalize(cameraPosition-wp);
  float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);
  vec3 body=mix(deep,shallow,clamp(dep+nrm.z*.6+(wp.y)*.03,0.,1.));
  vec3 c=mix(body,sky,clamp(f,0.,1.)*(1.-muddy*.65));
  vec3 hv=normalize(v+normalize(sunDir));
  c+=sunColor*pow(max(dot(n,hv),0.),220.)*2.2*(1.-muddy*.7);
  float fn=fb(wp.xz*.23+time*vec2(.4,.9)); float fn2=vn(wp.xz*1.4-time);
  float fm=clamp(crest*1.25+foam*smoothstep(.55,.85,fb(wp.xz*.06+time*.35)),0.,1.);
  fm*=smoothstep(.22,.72,fn*.75+fn2*.35);
  c=mix(c,mix(vec3(.82,.86,.86),vec3(.62,.52,.4),muddy*.65),fm);
  float fd=1.-exp(-pow(fogDensity*length(cameraPosition-wp),2.));
  c=mix(c,fogColor,clamp(fd,0.,1.));
  gl_FragColor=vec4(c,max(opacity,fm));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`});
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.userData.u = u;
  return mesh;
}

/* ---------- billboard particles: smoke, ash, dust, snow cloud, fire, spray ---------- */
export class Puffs {
  constructor(max = 900, {additive = false, soft = true, map, order = 5} = {}) {
    this.max = max; this.n = 0; this.additive = additive;
    this.p = [];
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const attr = (name, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.aPos = attr('iPos', 3); this.aData = attr('iData', 4); this.aCol = attr('iCol', 4);
    g.instanceCount = 0;
    const atlas = map ? 1 : (additive ? 1 : 2);
    const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {map: {value: map || (additive ? glowTex() : puffTex())}, fogColor: {value: new THREE.Color()}, fogDensity: {value: 0}, atlas: {value: atlas}, soft: {value: soft ? 1 : 0}, light: {value: new THREE.Color(1, 1, 1)}},
      vertexShader: `attribute vec3 iPos; attribute vec4 iData; attribute vec4 iCol; uniform float atlas; varying vec2 vUv; varying vec4 vC; varying float vD; varying float vH; varying float vS;
void main(){ float s=iData.x, r=iData.y, k=iData.z; vec2 q=position.xy*s; q=mat2(cos(r),sin(r),-sin(r),cos(r))*q;
  vec4 mv=viewMatrix*vec4(iPos,1.); mv.xy+=q; vH=iPos.y+viewMatrix[1][0]*q.x+viewMatrix[1][1]*q.y-iData.w; vS=s;
  vec2 uv=position.xy+.5; if(atlas>1.){ uv=(uv+vec2(mod(k,2.),floor(k/2.)))*.5; } vUv=uv; vC=iCol; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 fogColor,light; uniform float fogDensity,soft; varying vec2 vUv; varying vec4 vC; varying float vD; varying float vH; varying float vS;
void main(){ vec4 t=texture2D(map,vUv); float a=t.a*vC.a; if(soft>0.) a*=smoothstep(-.02,.28,vH/vS+.06); a*=smoothstep(1.,1.+vS*.5,vD); if(a<.004) discard;
  vec3 c=vC.rgb*${additive ? 't.rgb' : '(.45+t.r*1.05)*light'};
  float f=1.-exp(-pow(fogDensity*vD,2.)); c=${additive ? 'c*(1.-f*.8)' : 'mix(c,fogColor,clamp(f,0.,1.))'};
  gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`});
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
    this.r = rng(91);
  }
  /* life in seconds; s0→s1 size; a = peak opacity */
  emit({x, y, z, vx = 0, vy = 0, vz = 0, life = 4, s0 = 2, s1 = 8, a = .7, color, drag = .2, g = 0, ground = -999, spin = .25, fadeIn = .12}) {
    if (this.p.length >= this.max) this.p.shift();
    this.p.push({x, y, z, vx, vy, vz, age: 0, life, s0, s1, a, c: color, drag, g, ground, rot: this.r() * TAU, vr: (this.r() - .5) * spin, k: Math.floor(this.r() * 4), fadeIn});
  }
  clear() { this.p.length = 0; }
  update(dt, camera, force) {
    const p = this.p;
    let j = 0;
    for (let i = 0; i < p.length; i++) {
      const q = p[i]; q.age += dt;
      if (q.age >= q.life) continue;
      if (force) force(q, dt);
      const d = Math.max(0, 1 - q.drag * dt);
      q.vx *= d; q.vy *= d; q.vz *= d; q.vy -= q.g * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rot += q.vr * dt;
      p[j++] = q;
    }
    p.length = j;
    if (!camera) return;
    if (!this.additive) { const e = camera.matrixWorldInverse.elements; for (const q of p) q.depth = e[2] * q.x + e[6] * q.y + e[10] * q.z + e[14]; p.sort((a, b) => a.depth - b.depth); }
    const P = this.aPos.array, D = this.aData.array, C = this.aCol.array;
    for (let i = 0; i < p.length; i++) {
      const q = p[i], t = q.age / q.life, fade = Math.min(1, t / q.fadeIn) * Math.min(1, (1 - t) / .35);
      P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z;
      D[i * 4] = lerp(q.s0, q.s1, 1 - (1 - t) * (1 - t)); D[i * 4 + 1] = q.rot; D[i * 4 + 2] = q.k; D[i * 4 + 3] = q.ground;
      C[i * 4] = q.c.r; C[i * 4 + 1] = q.c.g; C[i * 4 + 2] = q.c.b; C[i * 4 + 3] = q.a * fade;
    }
    this.mesh.geometry.instanceCount = p.length;
    this.aPos.needsUpdate = this.aData.needsUpdate = this.aCol.needsUpdate = true;
  }
}

/* ---------- rain streaks, snow flakes, sand grains in a box around the view ---------- */
export class Fall {
  constructor(n, {box = 200, high = 90, color = '#cfd9e6', opacity = .45, streak = 2.4, size = 0} = {}) {
    this.n = n; this.box = box; this.high = high; this.streak = streak;
    const r = rng(12);
    this.p = Float32Array.from({length: n * 3}, (_, i) => i % 3 === 1 ? r() * high : (r() - .5) * box);
    this.sp = Float32Array.from({length: n}, () => .75 + r() * .5);
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * (size ? 3 : 6));
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.points = !!size;
    this.mesh = size ? new THREE.Points(g, new THREE.PointsMaterial({color, size, map: glowTex(), transparent: true, opacity, depthWrite: false, sizeAttenuation: true}))
      : new THREE.LineSegments(g, new THREE.LineBasicMaterial({color, transparent: true, opacity, depthWrite: false}));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
    this.v = V3(0, -40, 0); this.amount = 1; this.flutter = 0; this.t = 0;
  }
  update(dt, center) {
    this.t += dt;
    const {p, pos, box, high} = this, v = this.v, m = Math.floor(this.n * clamp(this.amount));
    const len = Math.hypot(v.x, v.y, v.z) || 1, lx = v.x / len * this.streak, ly = v.y / len * this.streak, lz = v.z / len * this.streak;
    for (let i = 0; i < m; i++) {
      const j = i * 3, s = this.sp[i], fl = this.flutter ? Math.sin(this.t * 2 + i) * this.flutter : 0;
      p[j] += (v.x * s + fl) * dt; p[j + 1] += v.y * s * dt; p[j + 2] += (v.z * s + (this.flutter ? Math.cos(this.t * 1.7 + i * .7) * this.flutter : 0)) * dt;
      if (p[j + 1] < 0) p[j + 1] += high;
      if (p[j + 1] > high) p[j + 1] -= high;
      for (const k of [0, 2]) { if (p[j + k] > box / 2) p[j + k] -= box; else if (p[j + k] < -box / 2) p[j + k] += box; }
      const x = p[j] + center.x, y = p[j + 1], z = p[j + 2] + center.z;
      if (this.points) { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; }
      else { const k = i * 6; pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; pos[k + 3] = x - lx * s; pos[k + 4] = y - ly * s; pos[k + 5] = z - lz * s; }
    }
    this.mesh.geometry.setDrawRange(0, this.points ? m : m * 2);
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}

/* ---------- forked lightning ---------- */
export class Bolt {
  constructor(scene) {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g);
    this.core = new THREE.MeshBasicMaterial({color: new THREE.Color(9, 9.5, 12), fog: false, transparent: true});
    this.halo = new THREE.MeshBasicMaterial({color: '#8fa8ff', transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false});
    this.age = 9; this.r = rng(5);
  }
  strike(from, to) {
    for (const c of this.g.children) c.geometry.dispose();
    this.g.clear();
    const r = this.r;
    const path = (a, b, jag, depth) => {
      let pts = [a, b];
      for (let k = 0, off = jag; k < 6; k++, off *= .52) {
        const next = [pts[0]];
        for (let i = 1; i < pts.length; i++) { const m = pts[i - 1].clone().lerp(pts[i], .5); m.x += (r() - .5) * off; m.z += (r() - .5) * off; m.y += (r() - .5) * off * .35; next.push(m, pts[i]); }
        pts = next;
      }
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0);
      this.g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length, depth ? .12 : .34, 4), this.core));
      if (!depth) this.g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 1.6, 6), this.halo));
      if (depth < 2) for (let i = 0; i < (depth ? 1 : 5); i++) {
        const s = pts[Math.floor(r.range(.15, .8) * pts.length)];
        path(s, s.clone().add(V3(r.range(-35, 35), -r.range(8, 45), r.range(-35, 35))), jag * .45, depth + 1);
      }
    };
    path(from, to, from.distanceTo(to) * .22, 0);
    this.age = 0; this.g.visible = true;
  }
  /* returns the brightness of the flash, 0..1 */
  update(dt) {
    this.age += dt;
    const a = this.age;
    const f = a < .09 ? 1 : a < .16 ? .15 : a < .26 ? .85 : a < .5 ? Math.max(0, .5 - (a - .26) * 2) : 0;
    this.g.visible = f > .08; this.core.opacity = f; this.halo.opacity = .28 * f;
    return f;
  }
}

/* ---------- pieces of broken things, thrown around with simple physics ---------- */
export class Debris {
  constructor(max = 900, height = () => 0, {geometry, material, shadow = true} = {}) {
    this.max = max; this.height = height; this.list = []; this.next = 0;
    this.mesh = new THREE.InstancedMesh(geometry || new THREE.BoxGeometry(1, 1, 1), material || new THREE.MeshStandardMaterial({roughness: .9}), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = true;
    this.mesh.count = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.r = rng(33);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  }
  add({x, y, z, sx = 1, sy = 1, sz = 1, vx = 0, vy = 0, vz = 0, color = '#8a7a68', spin = 6, fly = false}) {
    const i = this.list.length < this.max ? this.list.length : this.next++ % this.max, r = this.r;
    const d = {x, y, z, sx, sy, sz, vx, vy, vz, rx: 0, ry: r() * TAU, rz: 0, ax: (r() - .5) * spin, ay: (r() - .5) * spin, az: (r() - .5) * spin, rest: false, fly};
    this.list[i] = d;
    this.mesh.setColorAt(i, color.isColor ? color : new THREE.Color(color));
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.count = this.list.length;
    this.place(i, d);
    return d;
  }
  place(i, d) { this.e.set(d.rx, d.ry, d.rz); this.q.setFromEuler(this.e); this.m.compose(V3(d.x, d.y, d.z), this.q, V3(d.sx, d.sy, d.sz)); this.mesh.setMatrixAt(i, this.m); }
  update(dt, force) {
    for (let i = 0; i < this.list.length; i++) {
      const d = this.list[i];
      if (d.rest && !force) continue;
      if (force && force(d, dt)) d.rest = false;
      if (d.rest) continue;
      d.vy -= 9.8 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      d.rx += d.ax * dt; d.ry += d.ay * dt; d.rz += d.az * dt;
      const g = this.height(d.x, d.z) + Math.min(d.sx, d.sy, d.sz) / 2;
      if (d.y <= g) {
        d.y = g;
        if (Math.abs(d.vy) > 3) d.vy = -d.vy * .25; else d.vy = 0;
        d.vx *= .72; d.vz *= .72; d.ax *= .6; d.ay *= .6; d.az *= .6;
        d.rx *= .7; d.rz *= .7;
        if (Math.hypot(d.vx, d.vy, d.vz) < .5) d.rest = true;
      }
      this.place(i, d);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
