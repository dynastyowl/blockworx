// Battle of the Blocks, "Blue vs Red" view (battle.html#jets): the same live battle as js/battle.js, drawn as an air battle.
// battle.js owns the feeds, rounds, walls and calls. It loads this file when the view is first picked and passes in `api`.
// What means what: jets in the dogfight = share of the last minute's trading. Missiles = trades of $1,000 or more; $10,000 or more
// brings a jet down. Stacks = the biggest walls battle.js has spotted, one block per $100,000, one patrol jet per $750,000.
// Ground contours = bitcoin waiting at each price. Ground blasts = liquidations. Flight paths themselves are only for show.
window.BWJets = api => {
const T = window.THREE, {HALF, still, usd, btcT} = api, SHOT = 1000, KILL = 1e4, BLOCK = 1e5, PATROL = 7.5e5;
const $ = i => document.getElementById(i), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pickOne = a => a[Math.floor(Math.random() * a.length)];
const BLUE = '#6bb0ff', RED = '#ff6b6b', OR = '#f7931a', GH = '#c3c9ea', col = s => s > 0 ? RED : BLUE, team = s => s > 0 ? 'Blue' : 'Red', wn = s => s > 0 ? 'sell wall' : 'buy wall';
let paused = still, down = [0, 0], posts = [];        // posts: the walls on show, {b, s, z, q, peak, show, hit}. s: 1 = sellers, -1 = buyers
const X = b => (b - api.center() + .5) * K, size = (w, q) => clamp(Math.round(q * api.mid() / BLOCK), 1, 36);

/* ---------- which walls to show: the three biggest on each side, matched by price so a new round keeps them standing ---------- */
let opened = 0, clock = 0;
function sync(dt) {
  clock += dt; const all = api.walls(), edge = o => Math.abs(o.b - api.center() + .5) >= HALF;
  for (const o of [...posts]) { const w = all.find(w => w.b === o.b && w.side === o.s); if (w && !edge(o)) { if (w.q < o.q * .995 && Math.abs(o.b - api.front()) <= 2) o.hitAt = clock; o.q = w.q; o.peak = w.peak; o.gone = 0; o.hit = clock - (o.hitAt || -9) < 2.5; } else if ((o.gone += dt) > .8 || edge(o)) leave(o, 0); }
  for (const w of all) {
    if (posts.some(o => o.b === w.b && o.s === w.side) || Math.abs(w.b - api.center() + .5) >= HALF - 1) continue; const mine = posts.filter(o => o.s === w.side), low = mine.reduce((a, o) => !a || o.q < a.q ? o : a, null);
    if (mine.some(o => Math.abs(o.b - w.b) < 3 && o.q >= w.q)) continue; const close = mine.find(o => Math.abs(o.b - w.b) < 3); if (close) { if (w.q > close.q * 1.4) leave(close, 0); else continue; } else if (mine.length >= 3) { if (w.q > low.q * 1.5) leave(low, 0); else continue; }
    const near = posts.filter(o => Math.abs(o.b - w.b) < 11).map(o => o.z), gap = z => Math.min(99, ...near.map(n => Math.abs(n - z)));
    posts.push({b: w.b, s: w.side, z: [-11, 0, 11].sort((a, c) => gap(c) - gap(a))[0], q: w.q, peak: w.peak, show: 0, gone: 0, hit: false, t: clock});
  }
  for (const o of posts) if (!o.told && clock - o.t > 10) { o.told = true; if (clock - opened > 20) api.log(`New ${wn(o.s)}`, `${btcT(o.q)} BTC at ${usd(o.b * api.step())}`, col(o.s)); }
  const m = Math.max(1e-9, api.median() * 6); for (let i = 0; i < HALF * 2; i++) DEPTH[i] += ((api.over() ? 0 : Math.min(1, api.Q(api.center() - HALF + i) / m)) - DEPTH[i]) * Math.min(1, dt * 3);
}
function leave(o, how) { posts.splice(posts.indexOf(o), 1); wallEnds(o, how); }

/* ---------- the air battle ---------- */
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), K = 2, UP = V(0, 1, 0);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .5, 600); scene.background = new T.Color('#07080c'); scene.fog = new T.Fog('#07080c', 130, 260);
scene.add(new T.HemisphereLight('#dfe8ff', '#30303c', 1.7)); const sun = new T.DirectionalLight('#fff', 2.4); sun.position.set(-30, 60, 40); scene.add(sun);
// ground: a contour map of the order book. Hills stand under the walls, and each team's side is tinted
const DEPTH = new Float32Array(HALF * 2), HU = Array.from({length: 8}, () => new T.Vector4(0, 0, 0, 0)), ground = new T.ShaderMaterial({transparent: true, uniforms: {f: {value: 0}, h: {value: HU}, d: {value: DEPTH}}, vertexShader: 'varying vec2 q;void main(){vec4 w=modelMatrix*vec4(position,1.);q=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `
varying vec2 q;uniform float f;uniform vec4 h[8];uniform float d[50];
float r(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(r(i),r(i+vec2(1,0)),u.x),mix(r(i+vec2(0,1)),r(i+vec2(1,1)),u.x),u.y);}
void main(){float a=n(q*.09)*.6+n(q*.2+7.)*.3+n(q*.42)*.1;float u=q.x*.5+24.5,z=floor(u);int j=int(z);if(j>=0&&j<49)a+=mix(d[j],d[j+1],smoothstep(0.,1.,u-z))*(.25+.75*n(q*.11+31.))*.8;for(int i=0;i<8;i++){vec2 g=(q-h[i].xy)/vec2(4.,6.);a+=h[i].z*exp(-dot(g,g)*.5);}
float e=a*9.,w=fwidth(e),c=1.-smoothstep(0.,1.4,abs(fract(e-.5)-.5)/w);vec2 g=abs(fract(q/12.-.5)-.5)/fwidth(q/12.);float l=1.-min(min(g.x,g.y),1.);
float s=smoothstep(-.25,.25,q.x-f);vec3 t=mix(vec3(.05,.17,.36),vec3(.36,.07,.09),s),k=mix(vec3(.42,.69,1.),vec3(1.,.42,.42),s);
vec3 o=t*(.35+a*.95)+k*c*.3+k*l*.1;float m=smoothstep(66.,48.,abs(q.x))*smoothstep(44.,26.,abs(q.y));gl_FragColor=vec4(o,m);}`});
const floor = new T.Mesh(new T.PlaneGeometry(140, 96), ground); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const cvs = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return new T.CanvasTexture(c); };
const fade = cvs(4, 64, g => { const l = g.createLinearGradient(0, 0, 0, 64); l.addColorStop(0, '#000'); l.addColorStop(1, '#fff'); g.fillStyle = l; g.fillRect(0, 0, 4, 64); }), puff = cvs(64, 64, g => { const l = g.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, '#fff'); l.addColorStop(.35, '#ffffffaa'); l.addColorStop(1, '#ffffff00'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); });
function curtain(c, o, hgt) { const m = new T.Mesh(new T.PlaneGeometry(56, hgt), new T.MeshBasicMaterial({color: c, alphaMap: fade, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, fog: false})); m.rotation.y = Math.PI / 2; m.position.y = hgt / 2; scene.add(m); return m; }
const front = curtain(OR, .5, 15), beam = new T.Mesh(new T.BoxGeometry(.35, .2, 56), new T.MeshBasicMaterial({color: OR, fog: false})); scene.add(beam); curtain(BLUE, .4, 12).position.x = HALF * K; curtain(RED, .4, 12).position.x = -HALF * K;

// one simple original jet, nose along +x
const jetGeo = new T.BufferGeometry(); { const t = [], a = (...q) => { for (const o of q) t.push(...o); }, m = q => [q[0], q[1], -q[2]], N = [2.3, 0, 0], tp = [.5, .36, 0], bt = [.2, -.24, 0], L = [.3, 0, .34], E = [-1.7, .16, .26], F = [-1.7, -.14, .26];
  for (const g of [q => q, m]) a(N, g(L), tp, N, bt, g(L), tp, g(L), g(E), bt, g(F), g(L), g(L), g(F), g(E), tp, g(E), [-1.7, .16, 0], bt, [-1.7, -.14, 0], g(F), g([.75, .02, .28]), g([-1.05, .02, 1.75]), g([-1.3, .02, .26]), g([-1.05, .02, 1.75]), g([-1.45, .02, 1.7]), g([-1.3, .02, .26]), g([-1.2, 0, .24]), g([-2.05, 0, .95]), g([-1.95, 0, .2]), g([-.85, .16, .26]), g([-1.95, .95, .5]), g([-1.75, .14, .26]));
  jetGeo.setAttribute('position', new T.Float32BufferAttribute(t, 3)); jetGeo.computeVertexNormals(); }
const mat = c => new T.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: .28, roughness: .5, metalness: .15, side: T.DoubleSide, flatShading: true}), jetMat = {1: mat('#5aa6ff'), '-1': mat('#ff5a5a')};
let jets = [], shots = [], shake = 0, seen = null;
function jet(side, role, w) { const m = new T.Mesh(jetGeo, jetMat[side]); m.scale.setScalar(1.25); scene.add(m); const j = {m, side, role, w, d: V(side, 0, rnd(-.3, .3)).normalize(), u: V(0, 1, 0), pos: V(-side * 60, rnd(8, 14), w ? w.z : rnd(-16, 16)), sp: rnd(12, 14.5), a: rnd(0, 6), alt: rnd(7, 15), dodge: 0, tr: [], r: V(0, 0, 1)}; jets.push(j); return j; }
function lose(j) { if (j.role === 'down') return; j.role = 'down'; j.fall = 0; down[j.side > 0 ? 0 : 1]++; boom(j.pos, 3.2); }
function trade(side, v) {              // a real trade of v dollars: side 1 bought, -1 sold
  if (v < SHOT || shots.length > 26) return; const kill = v >= KILL, w = kill ? null : posts.find(o => o.s === side && Math.abs(o.b - api.front()) <= 2);
  const mine = jets.filter(j => j.side === side && j.role === 'front'), foes = jets.filter(j => j.side === -side && j.role === 'front' && !j.marked); if (!mine.length) return;
  for (let i = 0, n = v >= 1e6 ? 4 : 1; i < n; i++) { const a = pickOne(mine); let to = null; if (w) to = V(X(w.b), rnd(1, 3), w.z); else if (foes.length) { foes.sort((x, y) => x.pos.distanceTo(a.pos) - y.pos.distanceTo(a.pos)); to = foes.shift(); if (kill) to.marked = true; } if (to) shots.push({pos: a.pos.clone(), d: a.d.clone(), to, kill: kill && !!to.pos, side, t: -i * .25, tr: [], r: V(0, 1, 0)}); }
}
function liq(side, v) { const x = clamp(api.pos() * K + side * rnd(3, 16), -48, 48); boom(V(x, 1, rnd(-18, 18)), clamp(2 + Math.log10(v / 1000) * 2.2, 2, 8)); }   // closed shorts land on Red, closed longs on Blue
function wallEnds(w, how) { for (const j of jets) if (j.w === w) { if (how === 1) lose(j); else j.role = 'home'; j.w = null; } if (!how) return; const n = Math.min(24, size(w, w.peak)); for (let i = 0; i < n; i++) bits.push({p: spot(w, i), v: how === 1 ? V(w.s * rnd(2, 14), rnd(5, 17), rnd(-9, 9)) : V(0, rnd(3, 7), 0), how, c: how === 1 ? col(w.s) : GH, t: 0}); if (how === 1) { boom(V(X(w.b), 2.5, w.z), 7); shake = still ? 0 : 1; } }

// smoke and flashes, trails, stems and blocks each share one buffer
const PF = 170, puffs = Array.from({length: PF}, () => { const s = new T.Sprite(new T.SpriteMaterial({map: puff, transparent: true, depthWrite: false, fog: false})); s.visible = false; scene.add(s); return {s, t: 1, l: 1}; }); let pi = 0;
function emit(pos, c, a, b, l, o, glow) { const f = puffs[pi = (pi + 1) % PF]; f.s.position.copy(pos); f.s.material.color.set(c); f.s.material.blending = glow ? T.AdditiveBlending : T.NormalBlending; f.a = a; f.b = b; f.l = l; f.o = o; f.t = 0; f.s.visible = true; }
function boom(q, s) { emit(q, '#fff1cf', s * .5, s * 1.5, .3, 1, true); emit(q, '#ff9a2e', s * .4, s * 2, .7, .9, true); for (let i = 0; i < 3; i++) emit(q.clone().add(V(rnd(-1, 1), rnd(-.5, 1), rnd(-1, 1))), '#55565f', s * .4, s * 1.4, 1.6, .5); }
const TN = 34, TM = 80, tg = new T.BufferGeometry(), tp = new Float32Array(TM * TN * 6), tc = new Float32Array(TM * TN * 6), ti = []; for (let i = 0; i < TM; i++) for (let k = 0; k < TN - 1; k++) { const a = (i * TN + k) * 2; ti.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
tg.setAttribute('position', new T.BufferAttribute(tp, 3)); tg.setAttribute('color', new T.BufferAttribute(tc, 3)); tg.setIndex(ti); const trails = new T.Mesh(tg, new T.MeshBasicMaterial({vertexColors: true, blending: T.AdditiveBlending, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false})); trails.frustumCulled = false; scene.add(trails);
const sg = new T.BufferGeometry(), sp = new Float32Array(60 * 6); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); const stems = new T.LineSegments(sg, new T.LineBasicMaterial({color: '#fff', transparent: true, opacity: .16})); stems.frustumCulled = false; scene.add(stems);
const BN = 420, blocks = new T.InstancedMesh(new T.BoxGeometry(1.5, 1.5, 1.5), new T.MeshStandardMaterial({roughness: .45, emissive: '#fff', emissiveIntensity: .04}), BN); blocks.frustumCulled = false; scene.add(blocks); let bits = [];
function spot(w, i) { const L = Math.floor(i / 6), k = i % 6; return V(X(w.b) + (k % 2 - .5) * 1.65, .8 + L * 1.62, w.z + (Math.floor(k / 2) - 1) * 1.65); }
const M4 = new T.Matrix4(), QT = new T.Quaternion(), CO = new T.Color(), t1 = V(), t2 = V(), t3 = V();

function fly(dt) {
  const f = api.pos() * K, want = {1: clamp(Math.round(11 * api.share()), 3, 8)}; want[-1] = 11 - want[1];
  for (const s of [1, -1]) { const a = jets.filter(j => j.side === s && j.role === 'front'); if (a.length < want[s]) { if ((fly.t = (fly.t || 0) - dt) < 0) { jet(s, 'front'); fly.t = .35; } } else if (a.length > want[s] + 1) a[0].role = 'home'; }
  for (const w of posts) { const a = jets.filter(j => j.w === w && j.role === 'wall'), n = clamp(Math.ceil(w.q * api.mid() / PATROL), 1, 5); if (a.length < n && jets.length < 44) jet(-w.s, 'wall', w); else if (a.length > n) { const j = a[0]; j.w = null; if (w.hit) lose(j); else j.role = 'home'; } }
  const act = jets.filter(j => j.role === 'front');
  for (const j of [...jets]) {
    const q = j.pos;
    if (j.role === 'down') { j.fall += dt; j.d.y -= dt * .9; j.d.normalize(); j.u.applyAxisAngle(j.d, dt * 7); if (Math.random() < dt * 26) emit(q, Math.random() < .4 ? '#ff9a2e' : '#4a4b54', .7, 2.4, 1.3, .6); q.addScaledVector(j.d, j.sp * dt); if (q.y < .4) { boom(q, 3.5); off(j); continue; } }
    else {
      const g = t1; let turn = 1.5;
      if (j.role === 'home') g.set(-j.side * 90, 12, q.z);
      else if (j.role === 'wall') { j.a += dt * 1.55; g.set(X(j.w.b) + Math.cos(j.a) * 5.5, j.alt * .55 + 5, j.w.z + Math.sin(j.a) * 5.5); turn = 2.6; }
      else {
        let e = null, best = 1e9; for (const o of act) if (o.side !== j.side) { const d = o.pos.distanceToSquared(q) * (o === j.e ? .5 : 1); if (d < best) { best = d; e = o; } } j.e = e; j.dodge -= dt;
        if (e && best < 14 && j.dodge < 0) { j.dodge = rnd(.7, 1.5); j.ds = Math.random() < .5 ? 1 : -1; }
        if (Math.abs(q.x - f) > 15 || Math.abs(q.z) > 19) g.set(f + j.side * -2, j.alt, clamp(q.z, -8, 8)); else if (j.dodge > 0) g.copy(q).addScaledVector(j.d, 5).addScaledVector(j.r, j.ds * 9).setY(j.alt); else if (e) g.copy(e.pos).addScaledVector(e.d, 3); else g.set(f, j.alt, 0);
        g.y = clamp(g.y, 5.5, 17);
      }
      g.sub(q).normalize(); const ang = j.d.angleTo(g), k = ang > .001 ? Math.min(1, turn * dt / ang) : 1; t2.copy(j.d); if (ang > 3) g.add(j.r).normalize(); j.d.lerp(g, k).normalize(); t2.subVectors(j.d, t2).divideScalar(Math.max(dt, .001)); t2.y *= .3; t3.copy(UP).addScaledVector(t2, 1.1); j.u.lerp(t3.normalize(), Math.min(1, dt * 5)).normalize();
      q.addScaledVector(j.d, j.sp * (j.role === 'wall' ? .8 : 1) * dt); if (j.role === 'home' && Math.abs(q.x) > 64) { off(j); continue; }
    }
    j.r.crossVectors(j.d, j.u).normalize(); t3.crossVectors(j.r, j.d).normalize(); M4.makeBasis(j.d, t3, j.r); j.m.quaternion.setFromRotationMatrix(M4); j.m.position.copy(q); track(j, dt, .42);
  }
  for (const s of [...shots]) { s.t += dt; if (s.t < 0) continue; const to = s.to.pos || s.to; t1.subVectors(to, s.pos); const dist = t1.length(), sp = 24 + s.t * 16; if (dist < sp * dt + 1.1 || s.t > 4) { shots.splice(shots.indexOf(s), 1); if (s.to.pos && (s.kill ? jets.includes(s.to) : false)) lose(s.to); else boom(s.pos, s.to.pos ? .9 : 1.8); continue; } t1.normalize(); s.d.lerp(t1, Math.min(1, dt * (3 + s.t * 5))).normalize(); s.pos.addScaledVector(s.d, sp * dt); track(s, dt, .16); }
}
function off(j) { scene.remove(j.m); jets.splice(jets.indexOf(j), 1); if (seen === j) seen = null; }
function track(o, dt, w) { o.tt = (o.tt || 0) - dt; if (o.tt < 0) { o.tt = .045; o.tr.unshift([o.pos.clone(), o.r.clone().multiplyScalar(w)]); if (o.tr.length > TN) o.tr.pop(); } }
function paint(dt) {
  let i = 0; tc.fill(0); for (const o of jets.concat(shots.filter(s => s.t >= 0))) { if (i >= TM) break; const n = o.tr.length, shot = !o.role; CO.set(shot ? '#ffe2ae' : o.side > 0 ? '#3f8dff' : '#ff4040'); for (let k = 0; k < TN; k++) { const q = o.tr[Math.min(k, n - 1)], a = (i * TN + k) * 6; if (!q) { tp.fill(o.pos.x, a, a + 6); tp[a + 1] = tp[a + 4] = o.pos.y; tp[a + 2] = tp[a + 5] = o.pos.z; continue; } const c = k ? q[0] : o.pos, r = q[1], h = k < n ? (1 - k / TN) ** 1.6 * (shot ? .9 : .62) : 0; tp[a] = c.x - r.x; tp[a + 1] = c.y - r.y; tp[a + 2] = c.z - r.z; tp[a + 3] = c.x + r.x; tp[a + 4] = c.y + r.y; tp[a + 5] = c.z + r.z; tc[a] = tc[a + 3] = CO.r * h; tc[a + 1] = tc[a + 4] = CO.g * h; tc[a + 2] = tc[a + 5] = CO.b * h; } i++; }
  tg.setDrawRange(0, i * (TN - 1) * 6); tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = true;
  let n = 0; for (const j of jets) if (n < 60) { const a = n++ * 6; sp[a] = sp[a + 3] = j.pos.x; sp[a + 1] = j.pos.y; sp[a + 4] = 0; sp[a + 2] = sp[a + 5] = j.pos.z; } sg.setDrawRange(0, n * 2); sg.attributes.position.needsUpdate = true;
  let b = 0; const put = (q, s, c, r) => { if (b >= BN) return; QT.setFromAxisAngle(t3.set(.5, .7, .5).normalize(), r); M4.compose(q, QT, t2.set(s, s, s)); blocks.setMatrixAt(b, M4); blocks.setColorAt(b++, CO.set(c)); };
  for (const w of posts) { w.show = Math.min(1, w.show + dt * 1.4); for (let i = 0, m = size(w, w.q); i < m; i++) put(spot(w, i), w.show, col(w.s), 0); }
  bits = bits.filter(o => { o.t += dt; if (o.how === 1) { o.v.y -= 24 * dt; if (o.p.y < .5 && o.v.y < 0) { o.p.y = .5; o.v.y *= -.35; o.v.x *= .6; o.v.z *= .6; } } o.p.addScaledVector(o.v, dt); put(o.p, Math.max(0, 1 - o.t / 2.2), o.c, o.how === 1 ? o.t * 5 : 0); return o.t < 2.2; });
  blocks.count = b; blocks.instanceMatrix.needsUpdate = true; if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
  HU.forEach((h, i) => { const w = posts[i]; if (w) h.set(X(w.b), w.z, (.25 + size(w, w.q) / 36 * .6) * w.show, 0); else h.z = 0; }); ground.uniforms.f.value = front.position.x = beam.position.x = api.pos() * K; beam.position.y = .1;
  for (const o of puffs) if (o.t < 1) { o.t += dt / o.l; const k = Math.min(1, o.t); o.s.scale.setScalar(o.a + (o.b - o.a) * Math.sqrt(k)); o.s.material.opacity = o.o * (1 - k); if (o.t >= 1) o.s.visible = false; }
}


/* ---------- camera, labels and the words under the battle ---------- */
let mode = 'wide', cx = 0, sway = 0; const eye = V(0, 60, 90), look = V();
function camera(dt, snap) {
  const {W, H, az, pitch} = api.view();
  const asp = W / H; if (cam.aspect !== asp) { cam.aspect = asp; cam.updateProjectionMatrix(); } const slim = asp < 1.05, half = slim ? 27 : 54, tan = Math.tan(cam.fov * Math.PI / 360), dist = half / (tan * asp); cx += ((slim ? clamp(api.pos() * K, -30, 30) : 0) - cx) * Math.min(1, dt * 2 + (snap ? 1 : 0)); if (!paused && !still) sway += dt * .12;
  let k = Math.min(1, dt * (mode === 'chase' ? 9 : 4)); const e = t1, l = t2;
  if (mode === 'chase') { if (!seen || seen.role === 'home') { seen = pickOne(jets.filter(j => j.role === 'front')) || null; snap = true; } if (seen) { e.copy(seen.pos).addScaledVector(seen.d, -13).add(t3.set(0, 4.2, 0)); e.y = Math.max(2.5, e.y); l.copy(seen.pos).addScaledVector(seen.d, 9); } else { e.copy(eye); l.copy(look); } }
  else if (mode === 'top') { const d = Math.max(dist, 32 / tan); e.set(cx, d, 1); l.set(cx, 0, 0); }
  else { const d = Math.max(dist * 1.02, slim ? 0 : 62), a = az + Math.sin(sway) * .1; e.set(cx + Math.sin(a) * Math.cos(pitch) * d, Math.sin(pitch) * d + 4, Math.cos(a) * Math.cos(pitch) * d); l.set(cx, slim ? 2 : -5, 0); }
  if (snap) k = 1; eye.lerp(e, k); look.lerp(l, k); cam.position.copy(eye); if (shake > .02) { cam.position.add(t3.set(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(shake * .7)); shake *= Math.pow(.03, dt); } cam.lookAt(look);
}
let mk = [], mkFor = ''; const wt = new Map();
function tag(html) { const d = document.createElement('div'); d.className = 'bj-tag'; d.innerHTML = html; $('btTags').append(d); return d; }
function put(d, x, y, z) { const {W, H} = api.view(); t1.set(x, y, z).project(cam); const w = d.w || (d.w = d.offsetWidth / 2), a = (t1.x + 1) / 2 * W, b = (1 - t1.y) / 2 * H, ok = t1.z < 1 && a > -w && a < W + w && b > (W < 700 ? 150 : 110) && b < H - (innerWidth > 900 ? 140 : 30); d.style.visibility = ok ? 'visible' : 'hidden'; if (ok) d.style.transform = `translate(${clamp(a, w + 6, W - w - 6)}px,${b}px) translate(-50%,0)`; }
function labels() {
  const key = api.center() + '/' + api.step(), at = b => usd(b * api.step()), hide = mode === 'chase' || api.over();
  if (key !== mkFor) { mkFor = key; mk.forEach(m => m.d.remove()); mk = [-18, -12, -6, 6, 12, 18].map(s => ({s, d: tag(at(api.center() + s))})).concat([[1, 'Blue wins', BLUE], [-1, 'Red wins', RED]].map(([s, t, c]) => ({s: s * HALF, d: tag(`<b style="color:${c}">${t}</b>${at(api.center() + s * HALF)}`)}))); }
  for (const m of mk) { put(m.d, m.s * K, 0, 22); if (hide || (api.view().W < 760 && Math.abs(m.s) === 12)) m.d.style.visibility = 'hidden'; }
  for (const [w, d] of wt) if (!posts.includes(w)) { d.remove(); wt.delete(w); }
  for (const w of posts) { let d = wt.get(w); if (!d) wt.set(w, d = tag('')); const t = `<b style="color:${col(w.s)}">${btcT(w.q)} BTC</b>${at(w.b)}`; if (d.t !== t) { d.t = t; d.innerHTML = t; d.w = 0; } put(d, X(w.b), 0, w.z + 3.4); if (hide) d.style.visibility = 'hidden'; }
}
let zone = null;
function words() {
  const p = api.pos(), st = api.step(), at = b => usd(b * st), f = Math.round(api.share() * 100), dir = f >= 50 ? 1 : -1, won = api.wins(), lead = won[0] - won[1];
  const force = s => { const a = posts.filter(w => w.s === s); if (!a.length) return 'No large walls standing nearby.'; const m = a.reduce((x, y) => y.q > x.q ? y : x); return `${a.length} big wall${a.length > 1 ? 's' : ''} holding ${btcT(a.reduce((x, y) => x + y.q, 0))} BTC. ${a.length > 1 ? 'The biggest is ' + btcT(m.q) + ' BTC at' : 'It’s at'} ${at(m.b)}.`; };
  const k = posts.filter(w => w.s === dir).sort((a, b) => Math.abs(X(a.b) - p * K) - Math.abs(X(b.b) - p * K))[0], left = s => usd(Math.max(0, (api.center() + s * HALF) * st - api.mid()) * (s > 0 ? 1 : 0) + Math.max(0, api.mid() - (api.center() + s * HALF) * st) * (s < 0 ? 1 : 0));
  $('bjSit').innerHTML = [['Score', !api.day() ? `Blue ${won[0]}, Red ${won[1]} this visit.` : lead ? `${team(lead)} leads the last 24 hours, ${Math.max(...won)} rounds to ${Math.min(...won)}.` : `Tied at ${won[0]} rounds each over the last 24 hours.`], ['Blue', force(-1), 'bl'], ['Red', force(1), 'rd'], ['Next wall', k ? `${team(dir)} faces ${btcT(k.q)} BTC at ${at(k.b)}, ${usd(Math.max(1, Math.abs(k.b * st - api.mid())))} away.` : `Nothing big on show between ${team(dir)} and ${at(api.center() + dir * HALF)}.`], ['To win', `Blue needs ${left(1)} more, Red needs ${left(-1)}. ${team(dir)} has ${dir > 0 ? f : 100 - f}% of the last minute’s trading.`], ['Jets lost', `Blue ${down[0]}, Red ${down[1]} this round.`]].map(x => `<div><dt class="${x[2] || ''}">${x[0]}</dt><dd>${x[1]}</dd></div>`).join('');
  $('bjWalls').innerHTML = [...posts].sort((a, b) => b.b - a.b).map(w => `<tr style="--c:${col(w.s)}"><td><b>${team(-w.s)}</b></td><td>${at(w.b)}</td><td>${btcT(w.q)}<div><i style="width:${Math.min(100, w.q / w.peak * 100)}%"></i></div></td><td>${w.hit ? 'Under attack' : 'Holding'}</td></tr>`).join('') || '<tr><td colspan="4">No big walls near the price right now</td></tr>';
  const M = [-18, -12, -6, 6, 12, 18], id = api.center() + '/' + st; if (!zone || zone.id !== id) zone = {id, z: M.filter(m => p > m).length}; let z = zone.z; if (z < 6 && p > M[z] + .5) z++; else if (z > 0 && p < M[z - 1] - .5) z--;
  if (z !== zone.z && !api.over()) { const up = z > zone.z; api.log(`${up ? 'Blue' : 'Red'} gains ground`, `Price ${up ? 'above' : 'below'} ${at(api.center() + M[up ? zone.z : zone.z - 1])}`, up ? BLUE : RED); zone.z = z; }
}
let wT = 0, first = true;
return {
  scene, cam, trade, liq, down: () => down,
  frame(dt, real) {                    // dt slows down for whales, real doesn't
    sync(real); if (!paused) fly(dt); paint(paused ? 0 : dt); if (first) { first = false; for (let i = 0; i < 160; i++) { fly(.05); paint(.05); } down = [0, 0]; camera(1, true); }
    camera(real); labels(); if ((wT -= real) < 0) { wT = 1; words(); }
  },
  wallEnd(w, smashed) { const o = posts.find(o => o.b === w.b && o.s === w.side); if (o) { o.peak = w.peak; leave(o, smashed ? 1 : 2); } },
  round() { down = [0, 0]; }, open() { opened = clock; wT = 0; for (const [, d] of wt) d.w = 0; mk.forEach(m => m.d.w = 0); },
  view(m) { mode = m === 'front' ? 'chase' : m; seen = null; camera(.01, true); }, pause(x) { return paused = x === undefined ? !paused : x; },
  at(b) { const {W, H} = api.view(), o = posts.find(o => o.b === b); t1.set(X(b), 9, o ? o.z : 0).project(cam); return [(t1.x + 1) / 2 * W, (1 - t1.y) / 2 * H]; }
};
};
