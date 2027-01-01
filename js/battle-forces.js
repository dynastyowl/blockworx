// Battle of the Blocks, service branch views: Navy, Coast Guard, Army, Marines and Space Force.
// Takes the same `api` and gives back the same methods as js/battle-jets.js, so js/battle.js can drive it with live data.
// What means what: units at the front = share of the last minute's trading. Shots = trades of $1,000 or more; $10,000 or more
// puts a unit out. Stacks = the biggest walls, one block per $100,000, one patrol per $750,000. Rough water, high ground or a
// raised grid = bitcoin waiting at that price. Big blasts = liquidations. Movement is only for show. Bigger trades take out bigger units
// (`tier`). Call render(renderer) in place of renderer.render(scene, cam): it adds the haze, bloom and color grade from battle-cine.js.
window.BWForces = (api, branch) => {
const T = window.THREE, {HALF, still, usd, btcT} = api, MODEL = BWForces.models || (BWForces.models = window.BWModels(T)), CINE = BWForces.cine || (BWForces.cine = window.BWCine(T)), ren = api.ren;
const SHOT = 1000, KILL = 1e4, BLOCK = 1e5, PATROL = 7.5e5, K = 2, TAU = Math.PI * 2;
const $ = i => document.getElementById(i), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pickOne = a => a[Math.floor(Math.random() * a.length)];
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const BLUE = '#6bb0ff', RED = '#ff6b6b', OR = '#f7931a', GH = '#c3c9ea', col = s => s > 0 ? RED : BLUE, mine = s => s > 0 ? BLUE : RED, team = s => s > 0 ? 'Blue' : 'Red', wn = s => s > 0 ? 'sell wall' : 'buy wall';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), lite = matchMedia('(pointer:coarse)').matches;
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - w) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * w; };
const X = b => (b - api.center() + .5) * K, size = (w, q) => clamp(Math.round(q * api.mid() / BLOCK), 1, 36), LX = () => api.pos() * K;

/* ---------- what each unit is. `on`: sea, land, air, space or both (swims and drives) ---------- */
const wig = z => Math.sin(z * .11) * 1.3 + Math.sin(z * .27 + 1) * .6, BEACH = 9, tide = z => LX() - BEACH + wig(z);      // Marines: the waterline sits just on Blue's side of the price and moves with it
const KIND = {
  // hold: how far behind the price a ship keeps its station. tier: the size of trade it takes to put it out
  battleship: {name: 'battleship', lost: 'sunk', on: 'sea', hold: [19, 27], tier: 4, speed: .42, turn: .05, r: 8.4, scale: 1, guns: [['gun3', 4.5, 2.1, 0], ['gun3', 2.55, 2.5, 0], ['gun3', -5.1, 1.9, 0]], hi: 6.9, big: 'missile', small: 'shell', end: 'sink'},
  destroyer: {name: 'destroyer', lost: 'sunk', on: 'sea', hold: [11, 20], tier: 3, speed: .5, turn: .07, r: 5.6, scale: .92, guns: [['gun', 2.9, 1.1, 0]], hi: 4.6, big: 'missile', small: 'shell', end: 'sink'},
  frigate: {name: 'frigate', lost: 'sunk', on: 'sea', hold: [6, 13], tier: 2, speed: .6, turn: .1, r: 4, scale: .86, guns: [['gun', 2.3, .98, 0]], hi: 3.5, big: 'missile', small: 'shell', end: 'sink'},
  boat: {name: 'boarding boat', lost: 'sunk', on: 'sea', hold: [3, 9], roam: 3.5, tier: 1, speed: 1.5, turn: .7, r: 2.4, scale: .72, hi: 2.2, big: 'burst', small: 'burst', end: 'sink'},
  escort: {model: 'destroyer', name: 'gunship', lost: 'sunk', on: 'sea', hold: [22, 31], tier: 4, speed: .5, turn: .07, r: 5.6, scale: .9, guns: [['gun', 2.9, 1.1, 0]], hi: 4.6, big: 'missile', small: 'shell', end: 'sink'},
  bigcutter: {name: 'large cutter', lost: 'turns back', on: 'sea', hold: [15, 23], tier: 4, speed: .45, turn: .06, r: 6.8, scale: .96, hi: 5.4, big: 'burst', small: 'burst', end: 'stop'},
  cutter: {name: 'cutter', lost: 'turns back', on: 'sea', hold: [9, 17], tier: 3, speed: .55, turn: .09, r: 4.8, scale: .8, hi: 4.2, big: 'burst', small: 'burst', end: 'stop'},
  pboat: {name: 'patrol boat', lost: 'turns back', on: 'sea', hold: [6, 12], tier: 2, speed: .8, turn: .16, r: 3.2, scale: .8, hi: 2.9, big: 'burst', small: 'burst', end: 'stop'},
  guardboat: {name: 'boarding boat', lost: 'turns back', on: 'sea', hold: [3, 8], roam: 3.5, tier: 1, speed: 1.9, turn: .8, r: 2.4, scale: .74, hi: 2.2, big: 'burst', small: 'burst', end: 'stop'},
  mothership: {model: 'cutter', name: 'mothership', lost: 'stopped', on: 'sea', hold: [16, 24], tier: 4, speed: .35, turn: .05, r: 7.4, scale: 1.45, hi: 4.2, big: 'burst', small: 'burst', end: 'stop'},
  trawler: {model: 'cutter', name: 'smuggler ship', lost: 'stopped', on: 'sea', hold: [9, 17], tier: 3, speed: .5, turn: .08, r: 4.8, scale: .85, hi: 4.2, big: 'burst', small: 'burst', end: 'stop'},
  lowboat: {name: 'low-profile boat', lost: 'stopped', on: 'sea', hold: [6, 14], tier: 2, speed: .7, turn: .14, r: 3.4, scale: .9, hi: 2, big: 'burst', small: 'burst', end: 'stop'},
  fast: {model: 'rib', name: 'speedboat', lost: 'stopped', on: 'sea', hold: [3, 9], roam: 4.5, tier: 1, speed: 2.3, turn: .8, r: 2.6, scale: .8, hi: 2, big: 'burst', small: 'burst', end: 'stop'},
  rescueheli: {name: 'helicopter', lost: 'turns back', on: 'air', tier: 4, speed: 2.6, r: 4, scale: .8, y: 8, rotor: [[-.3, 1.28, 2.5]], hi: 2.2, big: 'burst', small: 'burst', end: 'leave'},
  squad: {name: 'squad', lost: 'falls back', on: 'both', tier: 1, speed: 1.5, turn: 1.8, r: 2.7, scale: 1, hi: 2.3, big: 'rocket', small: 'burst', end: 'leave', squad: 9},
  ifv: {name: 'fighting vehicle', lost: 'knocked out', on: 'land', tier: 2, speed: 2, turn: .8, r: 3, scale: .88, guns: [['autoturret', -.25, 1.24, 0]], hi: 2.5, big: 'shell', small: 'burst', end: 'burn'},
  scout: {model: 'truck', name: 'scout vehicle', lost: 'knocked out', on: 'land', tier: 2, speed: 2.6, turn: 1.1, r: 2.5, scale: .84, hi: 2.5, big: 'rocket', small: 'burst', end: 'burn'},
  truck: {name: 'patrol truck', lost: 'knocked out', on: 'land', tier: 2, speed: 2.2, turn: 1.1, r: 2.6, scale: .8, hi: 2.5, end: 'burn'},
  tank: {name: 'tank', lost: 'knocked out', on: 'land', tier: 3, speed: 1.7, turn: .6, r: 3.5, scale: 1, guns: [['turret', -.15, 1, 0]], hi: 2.6, big: 'shell', small: 'shell', end: 'burn'},
  attackheli: {name: 'helicopter', lost: 'shot down', on: 'air', tier: 4, speed: 4.5, r: 4, scale: .9, y: 9.5, rotor: [[-.3, 1.2, 2.6]], hi: 2.2, big: 'rocket', small: 'burst', end: 'crash'},
  liftheli: {name: 'helicopter', lost: 'shot down', on: 'air', tier: 4, speed: 4, r: 4, scale: .9, y: 9, rotor: [[1.1, 1.3, 1.9], [-1.8, 1.75, 1.9]], hi: 2.6, big: 'rocket', small: 'burst', end: 'crash'},
  amtrac: {name: 'landing vehicle', lost: 'knocked out', on: 'both', tier: 2, speed: 2, turn: .8, r: 3.2, scale: .88, hi: 2.6, big: 'shell', small: 'burst', end: 'burn'},
  lander: {name: 'landing craft', lost: 'sunk', on: 'sea', tier: 2, speed: 2.2, turn: .5, r: 4, scale: .92, hi: 2.8, big: 'rocket', small: 'burst', end: 'sink'},
  // real orbits: a = size in Earth radii, e = how stretched, i = tilt in degrees
  satleo: {name: 'low-orbit satellite', lost: 'offline', on: 'orbit', zone: 'LEO', tier: 1, a: 1.13, e: 0, i: [52, 98], r: 2.4, scale: .62, hi: 1.8, big: 'beam', small: 'beam', end: 'dark'},
  satmeo: {name: 'navigation satellite', lost: 'offline', on: 'orbit', zone: 'MEO', tier: 2, a: 4.17, e: 0, i: [55, 56], r: 3, scale: .66, hi: 1.8, big: 'missile', small: 'beam', end: 'dark'},
  satheo: {name: 'warning satellite', lost: 'offline', on: 'orbit', zone: 'HEO', tier: 2, a: 4.17, e: .73, i: [63.4, 63.4], r: 3, scale: .7, hi: 2.4, big: 'missile', small: 'beam', end: 'dark'},
  satgeo: {name: 'GEO satellite', lost: 'offline', on: 'orbit', zone: 'GEO', tier: 3, a: 6.61, e: 0, i: [0, 0], r: 5, scale: .68, hi: 1.9, big: 'missile', small: 'beam', end: 'dark'},
  satcis: {name: 'cislunar satellite', lost: 'offline', on: 'orbit', zone: 'Cislunar', tier: 4, a: 51, e: 0, i: [0, 0], r: 5, scale: 1.5, hi: 1.9, big: 'missile', small: 'beam', end: 'dark'},
  probe: {name: 'guard satellite', lost: 'offline', on: 'space', tier: 1, speed: 1.1, r: 3, scale: .85, hi: 1.8, big: 'beam', small: 'beam', end: 'dark'}
};
const many = o => Object.entries(o).flatMap(([k, n]) => Array(n).fill(k));
const S = {
  navy: {total: 18, blue: many({battleship: 1, destroyer: 2, frigate: 3, boat: 3}), red: many({battleship: 1, destroyer: 2, frigate: 3, boat: 3}), water: true, sea: () => true, patrol: () => 'frigate', amp: .8, smoke: .8,
    sky: ['.10,.20,.31', '.27,.16,.17', '.025,.05,.10', '.55,.34,.18'], deep: ['.018,.075,.135', '.085,.045,.065'], lift: ['.07,.24,.36', '.25,.125,.14'], ridge: [[.018, .030, .9, .62], [.006, .022, 2.2, .5]], look: {fog: .007, exposure: 1.75, night: .38}},
  coast: {total: 18, blue: many({bigcutter: 1, cutter: 1, pboat: 2, guardboat: 3, rescueheli: 1}), red: many({mothership: 1, trawler: 1, lowboat: 2, fast: 3}), water: true, land: true, sea: (x, z) => z > -31, patrol: s => s > 0 ? 'pboat' : 'lowboat', amp: .45, smoke: .6,
    sky: ['.16,.34,.42', '.42,.25,.17', '.035,.085,.15', '.85,.5,.22'], deep: ['.02,.13,.17', '.10,.07,.075'], lift: ['.08,.36,.38', '.34,.20,.15'], dirt: ['.10,.16,.15', '.17,.13,.10', '.20,.25,.20', '.28,.22,.15', '.34,.31,.24'], ridge: [[.05, .10, .8, .55], [.02, .07, 1.7, .35]], look: {fog: .009, exposure: 1.4, night: .32},
    base: (x, z) => { const d = -z - 35 - Math.sin(x * .06) * 4 - Math.sin(x * .17) * 1.6; return d < 0 ? Math.max(-3, d * .35) : Math.min(1.4, d * .28) + sm(5, 26, d) * (2 + vn(x * .05, z * .06) * 9 + vn(x * .17, z * .17) * 2); }},
  army: {total: 20, blue: many({squad: 4, ifv: 2, scout: 1, tank: 2, attackheli: 1}), red: many({squad: 4, ifv: 2, scout: 1, tank: 2, attackheli: 1}), land: true, sea: () => false, patrol: () => 'truck', road: true, relief: true, smoke: 1,
    sky: ['.15,.22,.29', '.34,.22,.16', '.05,.075,.12', '.60,.40,.20'], dirt: ['.075,.125,.15', '.18,.115,.075', '.14,.20,.20', '.29,.195,.125', '.36,.33,.27'], ridge: [[.10, .16, .7, .6], [.05, .11, 1.5, .42], [.02, .06, 3, .25]], look: {fog: .007, exposure: 1.95, night: .32},
    base: (x, z) => { const ridge = 1 - Math.abs(vn(x * .04 + 3, z * .045 + 9) * 2 - 1), fine = vn(x * .15, z * .15) * .6 + vn(x * .36 + 5, z * .36) * .4, back = sm(25, 60, -z), wide = sm(62, 98, Math.abs(x)) * .6, r = Math.abs(z - roadZ(x)); return (.3 + ridge * ridge * 1.5 + fine * .8) * (1 + (back * 3.4 + wide * 2) * (.5 + ridge)) * (.25 + .75 * sm(1.2, 5, r)); }},
  marines: {total: 22, blue: many({squad: 4, amtrac: 2, lander: 1, tank: 1, escort: 1, liftheli: 1, attackheli: 1}), red: many({squad: 4, ifv: 2, scout: 1, tank: 2, attackheli: 1}), land: true, water: true, sea: (x, z) => x < tide(z) - .3, patrol: s => s > 0 ? 'boat' : 'truck', amp: .45, relief: true, beach: true, smoke: 1,
    sky: ['.14,.29,.38', '.38,.25,.18', '.04,.08,.14', '.80,.48,.22'], deep: ['.018,.11,.16', '.10,.07,.075'], lift: ['.08,.33,.38', '.34,.20,.15'], dirt: ['.10,.17,.12', '.17,.15,.085', '.17,.25,.15', '.27,.23,.125', '.58,.49,.34'], ridge: [[.03, .10, .8, .55], [.0, .07, 1.8, .36]], look: {fog: .0075, exposure: 1.45, night: .36},
    base: (x, z) => (.5 + vn(x * .07 + 2, z * .07) * 2.6 + vn(x * .2, z * .2) * .8) * (1 + sm(18, 50, -z) * 2.4)},
  space: {total: 18, blue: many({satleo: 3, satmeo: 2, satheo: 1, satgeo: 2, satcis: 1}), red: many({satleo: 3, satmeo: 2, satheo: 1, satgeo: 2, satcis: 1}), space: true, sea: () => false, patrol: () => 'probe', smoke: 0, look: {fog: 0, exposure: 1.35, night: .15, bloom: .5}}
}[branch];
function roadZ(x) { return 5 + Math.sin(x * .055) * 5; }
const unitOf = (k, s) => MODEL(KIND[k].model || k, s);

let paused = still, down = [0, 0], posts = [], units = [], shots = [], beamsOn = [], seen = null, shake = 0, ids = 1, clock = 0, opened = 0, later = [], smokers = [], glow = 0, sparks = [], bits = [], syms = true;

/* ---------- which walls to show: the three biggest on each side, matched by price so a new round keeps them standing ---------- */
const DEPTH = new Float32Array(HALF * 2), dTex = new T.DataTexture(DEPTH, HALF * 2, 1, T.RedFormat, T.FloatType); dTex.needsUpdate = true;
const depthAt = x => { const u = clamp(x / K + HALF - .5, 0, HALF * 2 - 1.001), k = Math.floor(u); return DEPTH[k] + (DEPTH[k + 1] - DEPTH[k]) * (u - k); };
let ctr = null, stp = 0, lx0 = 0, slow = 0, carry = 0, lastX = 0;      // slow: the front as the fleets see it, so they don't chase every tick
function shift(d) { for (const u of units) if (u.k.on !== 'orbit') { u.pos.x += d; u.wp.x += d; for (const p of u.tr) p.x += d; } for (const o of bits) o.p.x += d; for (const o of smokers) o.p.x += d; slow += d; lastX += d; }
function sync(dt) {
  if (ctr !== null && (stp !== api.step() || ctr !== api.center())) shift(LX() - lx0); ctr = api.center(); stp = api.step(); lx0 = LX();      // a new round moves the price line back to the middle, so everything moves with it
  const gapf = LX() - slow; slow += clamp(gapf, -1, 1) * Math.min(Math.abs(gapf), dt * (Math.abs(gapf) > 9 ? 2.4 : .5));
  clock += dt; const all = api.walls(), edge = o => Math.abs(o.b - api.center() + .5) >= HALF;
  for (const o of [...posts]) {
    const w = all.find(w => w.b === o.b && w.side === o.s);
    if (w && !edge(o)) { if (w.q < o.q * .995 && Math.abs(o.b - api.front()) <= 2) o.hitAt = clock; o.q = w.q; o.peak = w.peak; o.gone = 0; o.hit = clock - (o.hitAt || -9) < 2.5; } else if ((o.gone += dt) > .8 || edge(o)) leave(o, 0);
  }
  for (const w of all) {
    if (posts.some(o => o.b === w.b && o.s === w.side) || Math.abs(w.b - api.center() + .5) >= HALF - 2) continue;
    const own = posts.filter(o => o.s === w.side), low = own.reduce((a, o) => !a || o.q < a.q ? o : a, null), close = own.find(o => Math.abs(o.b - w.b) < 3);
    if (close) { if (w.q > close.q * 1.4) leave(close, 0); else continue; } else if (own.length >= 3) { if (w.q > low.q * 1.5) leave(low, 0); else continue; }
    const near = posts.filter(o => Math.abs(o.b - w.b) < 11).map(o => o.z), gap = z => Math.min(99, ...near.map(n => Math.abs(n - z)));
    posts.push({b: w.b, s: w.side, z: [-12, 0, 12].sort((a, c) => gap(c) - gap(a))[0], q: w.q, peak: w.peak, show: 0, gone: 0, hit: false, t: clock, turn: rnd(0, 6)});
  }
  for (const o of posts) if (!o.told && clock - o.t > 10) { o.told = true; if (clock - opened > 20) api.log(`New ${wn(o.s)}`, `${btcT(o.q)} BTC at ${usd(o.b * api.step())}`, col(o.s)); }
  const m = Math.max(1e-9, api.median() * 6); for (let i = 0; i < HALF * 2; i++) DEPTH[i] += ((api.over() ? 0 : Math.min(1, api.Q(api.center() - HALF + i) / m)) - DEPTH[i]) * Math.min(1, dt * 3); dTex.needsUpdate = true;
}
function leave(o, how) { posts.splice(posts.indexOf(o), 1); wallEnds(o, how); }

/* ---------- scene, light and sky ---------- */
const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .5, 1600), SUN = V(-.5, .5, -.35).normalize(); scene.background = new T.Color('#0a0d15'); if (!S.space) scene.fog = new T.Fog('#1b2530', 130, 420);
// three-point lighting: a cool key that casts the shadows, a soft fill from the other side, and a warm rim from behind
const aimAt = (c, i, x, y, z) => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l, l.target); return l; };
const sun = S.space ? aimAt('#fff4e6', 3.4, -95, 60, 45) : aimAt('#cfdcff', 2.7, -46, 66, 40); aimAt(S.space ? '#3f6fb5' : '#7f9cc8', S.space ? .5 : .55, 60, 24, 50); aimAt('#ffb27a', S.space ? .7 : 2.1, 34, 20, -80);
if (!lite) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -64, right: 64, top: 40, bottom: -40, near: 1, far: 220}); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; }
const flash = new T.PointLight('#ff9a3c', 0, 60, 1.4); scene.add(flash);
const DN = 'gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));', NOISE = 'float r1(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}float n1(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(r1(i),r1(i+vec2(1,0)),u.x),mix(r1(i+vec2(0,1)),r1(i+vec2(1,1)),u.x),u.y);}float fb(vec2 p){return n1(p)*.5+n1(p*2.1+3.)*.27+n1(p*4.3+7.)*.15+n1(p*8.7)*.08;}';
const DIRV = 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const gu = {t: {value: 0}, w: {value: 0}, f: {value: 0}, push: {value: 0}, dm: {value: dTex}, sun: {value: SUN}, fx: {value: new T.Vector4(0, 0, 0, 20)}, hm: {value: null}, a: {value: 1}};
const vec = a => `vec3(${a})`, mixS = (p, s = 's') => `mix(${vec(p[0])},${vec(p[1])},${s})`;
const sky = new T.Mesh(new T.SphereGeometry(900, 32, 20), new T.ShaderMaterial({side: T.BackSide, depthWrite: false, fog: false, uniforms: {t: gu.t}, vertexShader: DIRV, fragmentShader: NOISE + (S.space
  ? `varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.010,.016,.035),vec3(.030,.014,.026),smoothstep(-.6,.6,n.x));vec2 p=vec2(atan(n.z,n.x)*3.,n.y*5.);float m=fb(p*1.1+4.)*fb(p*2.3);float band=exp(-pow((n.y-.25-n.x*.3)*3.2,2.));c+=band*(vec3(.06,.07,.13)+m*vec3(.34,.25,.38));for(int i=0;i<3;i++){float k=float(i);vec2 q=vec2(atan(n.z,n.x)*(70.+k*60.),n.y*(90.+k*70.));vec2 g=floor(q);float h=r1(g+k*17.);vec2 o=fract(q)-.5;c+=2.2*step(.985-.01*band,h)*smoothstep(.19,.0,length(o))*(.2+.8*pow(fract(h*91.),3.))*mix(vec3(.75,.85,1.),vec3(1.,.86,.7),fract(h*37.));}gl_FragColor=vec4(c,1.);${DN}}`
  : `uniform float t;varying vec3 d;void main(){vec3 n=normalize(d);float y=max(n.y,0.),s=smoothstep(-.7,.7,n.x);vec3 hz=mix(${vec(S.sky[0])},${vec(S.sky[1])},s);vec3 c=mix(hz,${vec(S.sky[2])},pow(min(y*1.8,1.),.6));vec3 sd=normalize(vec3(.42,.10,-1.));float a=max(dot(n,sd),0.);c+=${vec(S.sky[3])}*(pow(a,6.)*.45+pow(a,60.)*.7+pow(a,900.)*2.6);
float c1=fb(n.xz/(y+.1)*1.5+t*.006),c2=fb(n.xz/(y+.1)*1.5+vec2(.10,-.16)+t*.006),cm=smoothstep(.44,.72,c1)*smoothstep(.015,.16,y);c=mix(c,c*.42+vec3(.05),cm*.85);c+=${vec(S.sky[3])}*clamp((c1-c2)*3.,0.,1.)*cm*(.25+a*.9);vec2 g=floor(vec2(atan(n.z,n.x)*150.,n.y*170.));c+=step(.9975,r1(g))*smoothstep(.3,.6,y)*(1.-cm)*.5;
float az=atan(n.z,n.x);${(S.ridge || []).map(([lo, hi, k, m], i) => `{float h=${lo.toFixed(3)}+${hi.toFixed(3)}*pow(fb(vec2(az*${(k * 4).toFixed(2)}+${i * 7}.,${i}.5)),1.7)*1.6${branch === 'navy' ? `-${i ? '.016' : '.026'}` : ''};float q=smoothstep(h+.0016,h-.0016,n.y);vec3 rc=mix(hz*${m.toFixed(2)},hz*${(m * 1.5).toFixed(2)},smoothstep(h,0.,n.y))*(.85+.3*fb(vec2(az*40.,n.y*160.)));c=mix(c,rc,q);}`).join('')}gl_FragColor=vec4(c,1.);${DN}}`)})); sky.renderOrder = -5; scene.add(sky);
const HZ = S.sky ? mixS(S.sky, 's') : '';

/* ---------- ground. H() gives the land height anywhere, W() the water's ---------- */
const TW = 230, TD = 150, TZ = -22, GX = lite ? 101 : 155, GZ = lite ? 67 : 101, base = new Float32Array(GX * GZ), hgt = new Float32Array(GX * GZ), half = new Uint16Array(GX * GZ * 2), padw = new Float32Array(GX * GZ), PAD = .7;
function H(x, z) {
  const u = clamp((x / TW + .5) * (GX - 1), 0, GX - 1.001), v = clamp(((z - TZ) / TD + .5) * (GZ - 1), 0, GZ - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, n = j * GX + i, get = A => (A[n] * (1 - a) + A[n + 1] * a) * (1 - b) + (A[n + GX] * (1 - a) + A[n + GX + 1] * a) * b;
  let h = get(hgt); if (S.beach) { const d = x - tide(z); h = d < 0 ? Math.max(-3, d * .2) : Math.min(.8, d * .09) + sm(17, 36, d) * h; h += (PAD - .15 - h) * get(padw) * sm(5, 10, d); } return h;
}
const LH = `vec2 tuv(vec2 q){return (((q-vec2(0.,${TZ}.))/vec2(${TW}.,${TD}.)+.5)*vec2(${GX - 1}.,${GZ - 1}.)+.5)/vec2(${GX}.,${GZ}.);}float LH(vec2 q){vec2 k=texture2D(hm,tuv(q)).rg;${S.beach ? `float d=q.x-(f-${BEACH}.+sin(q.y*.11)*1.3+sin(q.y*.27+1.)*.6);float h=d<0.?max(-3.,d*.2):min(.8,d*.09)+smoothstep(17.,36.,d)*k.r;return mix(h,${(PAD - .15).toFixed(2)},k.g*smoothstep(5.,10.,d));` : 'return k.r;'}}`;
// shadows from the key light, for the hand-written ground and water shaders
const SHV = '#include <common>\n#include <shadowmap_pars_vertex>\n', SHW = 'vec3 transformedNormal=normalMatrix*vec3(0.,1.,0.);vec4 worldPosition=w;\n#include <shadowmap_vertex>\n', SHF = '#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n', lit = () => Object.assign(T.UniformsUtils.clone(T.UniformsLib.lights), gu);
const calm = (x, z) => S.beach ? clamp((tide(z) - x) / 9, .12, 1) : S.base ? clamp((z + 33) / 10, .12, 1) : 1;
function W(x, z) { const t = gu.t.value, a = S.amp * (.5 + 1.7 * depthAt(x)) * calm(x, z); return a * (.34 * Math.sin(x * .33 + t * 1.1) + .24 * Math.sin(z * .47 - t * .9 + x * .14) + .13 * Math.sin((x + z) * .8 + t * 1.8)); }
const top = (x, z) => S.space ? 0 : S.beach ? Math.max(W(x, z), H(x, z)) : S.water && S.sea(x, z) ? W(x, z) : H(x, z);
const wet = w => S.beach ? w.s < 0 : S.water && S.sea(X(w.b), w.z);
function relief() {
  for (let j = 0; j < GZ; j++) { const z = (j / (GZ - 1) - .5) * TD + TZ, inz = 1 - sm(20, 34, Math.abs(z)); for (let i = 0; i < GX; i++) {
    const n = j * GX + i, x = (i / (GX - 1) - .5) * TW; let h = base[n];
    if (S.relief && inz > 0 && Math.abs(x) < HALF * K) { const in2 = S.beach ? 1 : .25 + .75 * sm(1.5, 6, Math.abs(z - roadZ(x))); if (in2 > 0) h += depthAt(x) * 2.5 * (.4 + .8 * vn(x * .2, z * .2)) * inz * in2; }
    let pw = 0; for (const w of posts) if (!wet(w)) { const dx = x - X(w.b), dz = z - w.z, q = dx * dx + dz * dz; if (q < 90) pw = Math.max(pw, 1 - sm(5.6, 9.2, Math.sqrt(q))); } if (!S.beach) h += (PAD - .15 - h) * pw;
    hgt[n] = h; padw[n] = pw; half[n * 2] = T.DataUtils.toHalfFloat(h); half[n * 2 + 1] = T.DataUtils.toHalfFloat(pw); } }
  hTex.needsUpdate = true;
}
const hTex = new T.DataTexture(half, GX, GZ, T.RGFormat, T.HalfFloatType); hTex.minFilter = hTex.magFilter = T.LinearFilter; gu.hm.value = hTex;
const LINES = `float x=q.x-f,m=abs(push),ps=sign(push),zf=abs(fract(q.y/9.)-.5)*9.,bk=-x*ps;float ch=fract((bk+zf*.9)/5.+t*(.25+m*.8));float on=smoothstep(.0,.06,ch)*(1.-smoothstep(.2,.26,ch))*smoothstep(1.,2.5,bk)*(1.-smoothstep(9.,17.,bk))*(1.-smoothstep(20.,25.,abs(q.y)))*step(zf,3.);
vec3 tk=mix(vec3(.45,.72,1.),vec3(1.,.47,.42),s);vec2 g=abs(fract(q/12.-.5)-.5)/fwidth(q/12.);float inb=step(abs(q.x),48.5)*(1.-smoothstep(24.,29.,abs(q.y)));o+=tk*(1.-min(min(g.x,g.y),1.))*.11*inb;
o+=(ps>0.?vec3(.35,.65,1.):vec3(1.,.36,.33))*on*(.12+min(m,.6)*.42);o+=vec3(1.,.55,.12)*(exp(-abs(x)*.55)*.42+exp(-abs(x)*3.)*.75)*step(abs(q.y),29.);vec2 fd=q-fx.xy;o+=vec3(1.,.5,.16)*fx.z*exp(-dot(fd,fd)/fx.w);`;
if (S.land) {
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) base[j * GX + i] = S.base((i / (GX - 1) - .5) * TW, (j / (GZ - 1) - .5) * TD + TZ); hgt.set(base);
  const D = S.dirt, mat = new T.ShaderMaterial({transparent: true, lights: true, uniforms: lit(), vertexShader: SHV + `uniform sampler2D hm;uniform float f;varying vec2 q;varying float hh;${LH}void main(){vec4 w=modelMatrix*vec4(position,1.);hh=LH(w.xz);w.y+=hh;q=w.xz;${SHW}gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: SHF + NOISE + `
uniform sampler2D hm,dm;uniform float f,t,push;uniform vec3 sun;uniform vec4 fx;varying vec2 q;varying float hh;${LH}
void main(){vec2 e=vec2(${(TW / (GX - 1)).toFixed(3)},${(TD / (GZ - 1)).toFixed(3)});float l=LH(q-vec2(e.x,0.)),r=LH(q+vec2(e.x,0.)),d=LH(q-vec2(0.,e.y)),u=LH(q+vec2(0.,e.y)),sh=getShadowMask();
float a=n1(q*1.3),b=n1(q*3.7+4.),c=fb(q*.16+9.),e2=n1(q*9.),nr=1.-smoothstep(.02,.14,length(fwidth(q)));vec2 mb=vec2(fb(q*2.6+.06)-fb(q*2.6),fb(q*2.6+vec2(0.,.11))-fb(q*2.6))*6.;vec3 n=normalize(vec3((l-r)/(2.*e.x)*1.4+(a-.5)*.2+mb.x*(.5+nr),1.,(d-u)/(2.*e.y)*1.4+(b-.5)*.18+mb.y*(.5+nr)));
float s=smoothstep(-.5,.5,q.x-f),sl=1.-n.y;vec3 lo=${mixS([D[0], D[1]])},hi=${mixS([D[2], D[3]])},sand=${vec(D[4])};
vec3 o=mix(lo,hi,smoothstep(.3,.68,c+(a-.5)*.25+hh*.03));float peb=smoothstep(.70,.86,n1(q*6.5+7.))*nr;o=mix(o,o*1.7+.03,peb*.6);o=mix(o,o*.55+vec3(.02),smoothstep(.10,.34,sl));o*=.72+.3*a+.22*b*e2+.14*e2;
${S.beach || branch === 'coast' ? 'float be=1.-smoothstep(.75,1.5,hh+(a-.5)*.5);vec3 sd=sand*(.8+.2*a+.12*e2)*mix(vec3(.72,.82,.95),vec3(1.,.86,.76),s);sd*=mix(.42,1.,smoothstep(.0,.4,hh));sd*=.93+.07*sin(q.x*5.+q.y*1.3+a*5.);o=mix(o,sd,be);' : ''}
${S.road ? 'float rz=abs(q.y-(5.+sin(q.x*.055)*5.));float rd=1.-smoothstep(1.,1.5,rz+(a-.5)*.4);o=mix(o,sand*(.62+.2*b)*mix(vec3(.7,.82,.95),vec3(1.,.84,.74),s),rd*.75);o*=1.-.35*smoothstep(.16,.0,abs(rz-.5))*rd;vec2 cr=floor(q/5.5);vec2 co=fract(q/5.5)-.5-(vec2(r1(cr),r1(cr+9.))-.5)*.5;float cd=length(co);float ck=step(.68,r1(cr+3.));o*=1.-ck*.5*smoothstep(.16,.05,cd);o+=ck*.05*smoothstep(.04,.0,abs(cd-.17));' : ''}
o*=vec3(.34,.38,.46)+vec3(1.02,1.08,1.2)*max(dot(n,normalize(vec3(-.5,.72,.43))),0.)*mix(.12,1.,sh)+vec3(.95,.55,.28)*max(dot(n,normalize(vec3(.38,.24,-.9))),0.)*.75;
${LINES}
float ds=length(q-vec2(0.,-5.));o=mix(o,${HZ},smoothstep(45.,112.,ds)*.82);gl_FragColor=vec4(o,smoothstep(114.,98.,abs(q.x))*smoothstep(52.,42.,q.y)*smoothstep(-96.,-82.,q.y));${DN}}`});
  const g = new T.PlaneGeometry(TW, TD, GX - 1, GZ - 1); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); const m = new T.Mesh(g, mat); m.position.z = TZ; m.frustumCulled = false; m.renderOrder = -3; m.receiveShadow = true; scene.add(m);
}
if (S.water) {
  const nx = lite ? 130 : 230, nz = lite ? 90 : 150, g = new T.PlaneGeometry(2, 2, nx, nz), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i); p.setXYZ(i, u * 74 + u ** 5 * 420, 0, -12 - v * 46 - v ** 5 * 420); } g.setIndex([...g.index.array]);
  const shl = S.land, mat = new T.ShaderMaterial({transparent: true, side: T.DoubleSide, lights: true, uniforms: lit(), vertexShader: SHV + `uniform sampler2D dm;uniform float t,f;varying vec3 p;varying float am,wy;void main(){p=position;float dd=texture2D(dm,vec2((p.x/2.+24.)/48.,.5)).r*step(abs(p.x),48.);float cm=${S.beach ? `clamp((f-${BEACH}.+sin(p.z*.11)*1.3+sin(p.z*.27+1.)*.6-p.x)/9.,.12,1.)` : S.base ? 'clamp((p.z+33.)/10.,.12,1.)' : '1.'};am=${S.amp.toFixed(2)}*(.5+1.7*dd)*cm;wy=.34*sin(p.x*.33+t*1.1)+.24*sin(p.z*.47-t*.9+p.x*.14)+.13*sin((p.x+p.z)*.8+t*1.8);p.y=wy*am;vec4 w=vec4(p,1.);${SHW}gl_Position=projectionMatrix*modelViewMatrix*w;}`, fragmentShader: SHF + NOISE + `
uniform sampler2D hm,dm;uniform float f,t,push;uniform vec4 fx;varying vec3 p;varying float am,wy;${LH}
void main(){vec2 q=p.xz;float sh=getShadowMask();float s=smoothstep(-.5,.5,q.x-f);float ds=length(q-vec2(0.,-5.)),far=smoothstep(40.,160.,ds);
float n0=n1(q*.9+vec2(t*.5,t*.3)),n2=n1(q*2.3-vec2(t*.7,-t*.4)),n3=n1(q*5.5+t*.9);
vec3 n=normalize(vec3(-am*(.112*cos(q.x*.33+t*1.1)+.034*cos(q.y*.47-t*.9+q.x*.14)+.10*cos((q.x+q.y)*.8+t*1.8))*1.6+((n0-.5)*.35+(n2-.5)*.3+(n3-.5)*.2)*(1.-far*.7),1.,-am*(.113*cos(q.y*.47-t*.9+q.x*.14)+.10*cos((q.x+q.y)*.8+t*1.8))*1.6+((n1(q*.9+40.-t*.3)-.5)*.35+(n1(q*2.3+20.+t*.5)-.5)*.3)*(1.-far*.7)));
vec3 v=normalize(cameraPosition-p);float fr=pow(1.-max(dot(n,v),0.),4.);vec3 dp=${mixS(S.deep)},li=${mixS(S.lift)};
vec3 o=mix(dp,li,smoothstep(-.5,.75,wy*(.5+am))*.55+n0*.12);vec3 hz=${HZ};o=mix(o,hz*.95,fr*.55);
o+=li*1.5*pow(clamp(dot(v,-normalize(vec3(.42,.2,-1.)))*.5+.5,0.,1.),4.)*smoothstep(.1,.8,wy*am)*.5;o*=mix(.5,1.,sh);vec3 k2=normalize(v+normalize(vec3(-.46,.66,.4)));o+=vec3(.6,.75,1.)*pow(max(dot(n,k2),0.),160.)*.5*sh;vec3 h=normalize(v+normalize(vec3(.42,.28,-1.)));o+=${vec(S.sky[3])}*(pow(max(dot(n,h),0.),90.)*.42+pow(max(dot(n,h),0.),14.)*.07);
float fo=smoothstep(.40,.78,wy*am*.75+(n2-.5)*.6+(n3-.5)*.35+(fb(q*.11+t*.02)-.5)*1.1)*(1.-far);o=mix(o,mix(vec3(.62,.76,.86),vec3(.86,.72,.68),s),fo*.55);
float al=1.;${shl ? `float lh=LH(q);float de=p.y-lh;if(abs(q.x)<${TW / 2 - 2}.&&abs(q.y+${-TZ}.)<${TD / 2 - 2}.){al=smoothstep(-.02,.75,de);float sf=smoothstep(.9,.1,de+sin(t*.9+q.y*.35)*.18)*step(0.,de);o=mix(o,vec3(.9,.93,.95),sf*smoothstep(.25,.6,n2*.6+n3*.5)*.9);al=max(al,sf*.75*step(0.,de));}${S.beach ? 'al*=1.-smoothstep(30.,46.,q.x-f);' : ''}` : ''}
${LINES}
o=mix(o,hz,smoothstep(60.,330.,ds));gl_FragColor=vec4(o,al);${DN}}`}), m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = -2; m.receiveShadow = true; scene.add(m);
}
/* ---------- orbits. Periods are true to each other: a GEO satellite keeps pace with the spinning Earth, LEO laps it 17 times.
   Distances are squeezed so everything from LEO to the Moon fits on screen (real distance to the power of .42) ---------- */
const ER = 20, EC = V(2, -7, -43), TILT = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), .24), N0 = .175, names = []; let earth = null, spin = null; const RAAN_H = 2.75, GEOW = N0 / Math.pow(6.61, 1.5);
const squeeze = p => { const r = p.length(); return p.multiplyScalar(ER * Math.pow(r, .42) / r).applyQuaternion(TILT).add(EC); };
function along(o, E, v) { const b = Math.sqrt(1 - o.e * o.e), x = o.a * (Math.cos(E) - o.e), y = o.a * b * Math.sin(E), cw = Math.cos(o.w), sw = Math.sin(o.w), p = x * cw - y * sw, q = x * sw + y * cw, ci = Math.cos(o.i), si = Math.sin(o.i), cO = Math.cos(o.O), sO = Math.sin(o.O); return squeeze(v.set(p * cO - q * ci * sO, q * si, -(p * sO + q * ci * cO))); }
const MOON = squeeze(V(Math.cos(-.93) * 60.3, -4, Math.sin(-.93) * 60.3)), MD = MOON.clone().sub(EC).normalize(), MS = MD.clone().cross(UP).normalize(), halo = (a, v) => v.copy(EC).addScaledVector(MD, ER * Math.pow(50, .42) - 6).addScaledVector(MS, Math.cos(a) * 8).addScaledVector(UP, Math.sin(a) * 6);
if (S.space) {
  const load = (n, srgb) => { const t = new T.TextureLoader().load((api.assets || 'assets/earth/') + n); t.wrapS = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; }, tex = {day: {value: load('earth-day.webp', true)}, nite: {value: load('earth-night.jpg', true)}, map: {value: load('earth-maps.jpg')}};
  const LD = 'normalize(vec3(-.80,.50,.38))', VN = 'varying vec3 n,w;varying vec2 uv2;void main(){uv2=uv;n=normalize(mat3(modelMatrix)*position);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
  earth = new T.Group(); earth.position.copy(EC); earth.quaternion.copy(TILT); spin = new T.Group(); earth.add(spin); scene.add(earth);
  // Earth: NASA Blue Marble color, city lights, sea mask, terrain height and clouds
  spin.add(new T.Mesh(new T.SphereGeometry(ER, 160, 100), new T.ShaderMaterial({uniforms: {...tex, t: gu.t}, vertexShader: VN, fragmentShader: CINE.N3 + `uniform sampler2D day,nite,map;uniform float t;varying vec3 n,w;varying vec2 uv2;
void main(){vec3 L=${LD},v=normalize(cameraPosition-w),N=normalize(n);vec3 m=texture2D(map,uv2).rgb;vec2 px=vec2(1./2048.,1./1024.);float hx=texture2D(map,uv2+vec2(px.x,0.)).g-texture2D(map,uv2-vec2(px.x,0.)).g,hy=texture2D(map,uv2+vec2(0.,px.y)).g-texture2D(map,uv2-vec2(0.,px.y)).g;
vec3 T1=normalize(cross(vec3(0.,1.,0.),N)),B=cross(N,T1);float sea=smoothstep(.35,.65,m.r);vec3 nb=normalize(N-(T1*hx+B*hy)*3.2*(1.-sea));float nl=dot(N,L),dl=smoothstep(-.10,.30,nl),li=max(dot(nb,L),0.);
vec3 c=texture2D(day,uv2).rgb;c=mix(c*1.35,c*vec3(.55,.85,1.15)+vec3(.0,.006,.018),sea);vec3 o=c*(li*2.1+.015);vec3 hf=normalize(v+L);o+=vec3(1.,.9,.72)*(pow(max(dot(N,hf),0.),70.)*.55+pow(max(dot(N,hf),0.),12.)*.06)*sea*dl;
vec2 cu=uv2+vec2(t*.00022,0.);float cl=texture2D(map,cu).b,cs=texture2D(map,cu+vec2(.0022,-.0016)).b;cl=smoothstep(.18,.85,cl+(v3(N*60.)-.5)*.10);o*=1.-.5*smoothstep(.2,.8,cs)*dl;
vec3 city=texture2D(nite,uv2).rgb;city=max(city-vec3(.02,.025,.045),0.);o+=city*vec3(1.5,1.05,.6)*3.4*(1.-smoothstep(-.18,.06,nl))*(1.-cl*.7);o=mix(o,vec3(.88,.92,1.)*(max(nl,0.)*1.75+.01)+vec3(1.,.42,.16)*exp(-pow((nl-.04)*9.,2.))*.20,cl*.92);
float fr=pow(1.-max(dot(N,v),0.),2.6);o=mix(o,vec3(.16,.42,1.)*(dl*1.25+.01)+vec3(1.,.42,.15)*exp(-pow((nl-.02)*7.,2.))*.28,fr*.72);gl_FragColor=vec4(o,1.);}`})));
  const air = new T.Mesh(new T.SphereGeometry(ER * 1.045, 96, 64), new T.ShaderMaterial({side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: VN, fragmentShader: `varying vec3 n,w;void main(){vec3 v=normalize(cameraPosition-w),N=normalize(n),L=${LD};float k=pow(clamp(-dot(N,v)*3.1,0.,1.),2.6),nl=dot(N,L);gl_FragColor=vec4((mix(vec3(1.,.38,.12),vec3(.20,.50,1.),smoothstep(-.12,.28,nl)))*k*smoothstep(-.28,.35,nl)*1.5,1.);}`})); earth.add(air);
  const moon = new T.Mesh(new T.SphereGeometry(ER * .2727, 72, 48), new T.ShaderMaterial({vertexShader: 'varying vec3 n,o;void main(){o=normalize(position);n=normalize(mat3(modelMatrix)*position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: CINE.N3 + `varying vec3 n,o;float ht(vec3 p){float h=v3(p*3.)*.5+v3(p*9.)*.25+v3(p*26.)*.12;for(int i=0;i<2;i++){float s=i==0?3.:7.;vec3 c=floor(p*s),q=fract(p*s)-.5;float r=.16+.22*h3(c+3.),d=length(q);h+=(smoothstep(r,r*.75,d)*-.16+smoothstep(.07,.0,abs(d-r))*.06)*step(.45,h3(c))/(1.+float(i)*.5);}return h;}void main(){vec3 L=${LD};float h=ht(o),hx=ht(o+vec3(.01,0.,0.))-h,hy=ht(o+vec3(0.,.01,0.))-h,hz=ht(o+vec3(0.,0.,.01))-h;vec3 N=normalize(n-vec3(hx,hy,hz)*2.2);float ma=smoothstep(.42,.62,v3(o*2.1+4.));vec3 c=mix(vec3(.50,.48,.45),vec3(.20,.20,.205),ma)*(.7+h*.5);gl_FragColor=vec4(c*(max(dot(N,L),0.)*1.9+.012),1.);}`})); moon.position.copy(MOON); scene.add(moon);
  // the orbits themselves, and a name on each
  for (const [k, O, c, name] of [['satleo', .7, '#5f9be0', 'LEO'], ['satmeo', 3.7, '#58c7b5', 'MEO'], ['satheo', RAAN_H, '#c79be8', 'HEO'], ['satgeo', 0, '#f0c36a', 'GEO']]) { const pts = [], q = {a: KIND[k].a, e: KIND[k].e, i: KIND[k].i[0] * Math.PI / 180, O, w: -Math.PI / 2}; for (let j = 0; j <= 220; j++) pts.push(along({...q, M: 0}, j / 220 * TAU, V())); scene.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({color: c, transparent: true, opacity: .42, depthWrite: false}))); names.push([name, pts, c]); }
  { const pts = []; for (let j = 0; j <= 220; j++) pts.push(halo(j / 220 * TAU, V())); scene.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({color: '#dfe6f2', transparent: true, opacity: .4, depthWrite: false}))); names.push(['Cislunar', pts, '#dfe6f2']); scene.add(new T.Line(new T.BufferGeometry().setFromPoints([EC.clone().lerp(MOON, .2), MOON]), new T.LineDashedMaterial({color: '#dfe6f2', transparent: true, opacity: .13, dashSize: 1.4, gapSize: 1.8})).computeLineDistances()); }
  const g = new T.PlaneGeometry(112, 62, 112, 20); g.rotateX(-Math.PI / 2); const m = new T.Mesh(g, new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: gu, vertexShader: 'uniform sampler2D dm;varying vec2 q;varying float dd;void main(){q=position.xz;dd=texture2D(dm,vec2((q.x/2.+24.)/48.,.5)).r*step(abs(q.x),48.);vec3 p=position;p.y+=dd*2.6*(1.-smoothstep(16.,27.,abs(q.y)));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: `uniform float f,t,push;uniform vec4 fx;varying vec2 q;varying float dd;void main(){float s=smoothstep(-.5,.5,q.x-f);vec3 o=mix(vec3(.02,.05,.10),vec3(.10,.025,.035),s)*(.7+dd*1.6);vec2 g2=abs(fract(q/4.)-.5)/fwidth(q/4.);o+=mix(vec3(.3,.55,1.),vec3(1.,.38,.36),s)*(1.-min(min(g2.x,g2.y),1.))*(.07+dd*.34);${LINES}float e=smoothstep(55.,47.,abs(q.x))*smoothstep(30.,23.,abs(q.y));gl_FragColor=vec4(o,clamp(max(max(o.r,o.g),o.b)*1.9,.05,.85)*e);${DN}}`})); m.position.y = -3.2; m.frustumCulled = false; m.renderOrder = -1; scene.add(m);
}
const cvs = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
const FLOOR = S.space ? -3.2 : 0;

/* ---------- scenery that stays put ---------- */
const paint1 = CINE.pbr(new T.MeshStandardMaterial({vertexColors: true, roughness: .78, metalness: .05}), {wear: .7}), scat = [], ENV = ren ? CINE.env(ren, S.space ? new T.ShaderMaterial({side: T.BackSide, vertexShader: DIRV, fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=vec3(.012,.016,.03)+vec3(.10,.26,.55)*smoothstep(.1,-.8,n.y)*.9+vec3(1.,.95,.85)*9.*smoothstep(.95,.985,dot(n,normalize(vec3(-.8,.5,.38))));gl_FragColor=vec4(c,1.);}'}) : sky.material) : null; if (ENV) scene.environment = ENV.texture;
function place(name, side, x, z, ry = 0, sc = 1, y) { const m = new T.Mesh(MODEL(name, side), paint1); m.scale.setScalar(sc); m.rotation.y = ry; m.position.set(x, y === undefined ? H(x, z) : y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }
// procedural scattering: thousands of plants and rocks placed by noise, seated on the live terrain by the graphics card
function seat(m, sway) { m.onBeforeCompile = s => { Object.assign(s.uniforms, {hm: gu.hm, f: gu.f, wt: gu.t}); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform sampler2D hm;uniform float f,wt;${LH}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 ip=instanceMatrix[3].xyz;float is=length(instanceMatrix[1].xyz);float pd=texture2D(hm,tuv(ip.xz)).g;float vis=1.-smoothstep(.02,.3,pd);${S.beach ? `vis*=smoothstep(14.,19.,ip.x-(f-${BEACH}.));` : ''}transformed*=vis;${sway ? `float sw=sin(wt*1.7+ip.x*.6+ip.z*.4)*${sway}*max(transformed.y,0.)*max(transformed.y,0.);transformed.x+=sw;` : ''}transformed.y+=LH(ip.xz)/is-.04;`); }; m.customProgramCacheKey = () => 'seat' + branch + sway; return m; }
function scatter(name, pts, tint, sway = .03, casts = true) {
  const m = new T.InstancedMesh(MODEL(name, 1), seat(new T.MeshStandardMaterial({vertexColors: true, roughness: .95, envMapIntensity: .5, side: name === 'grass' ? T.DoubleSide : T.FrontSide}), sway), pts.length); m.frustumCulled = false; if (casts && !lite) { m.castShadow = true; m.customDepthMaterial = seat(new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking}), sway); }
  pts.forEach(([x, z, s, a, c], i) => { M4.makeRotationY(a); M4.scale(t1.set(s, s, s)); M4.setPosition(x, 0, z); m.setMatrixAt(i, M4); if (tint) m.setColorAt(i, CO.set(pickOne(tint)).multiplyScalar(c || rnd(.75, 1.2))); }); scene.add(m);
}
const strew = (n, x0, x1, z0, z1, ok, a = .7, b = 1.4) => { const P = []; for (let i = 0; i < n * 12 && P.length < n; i++) { const x = rnd(x0, x1), z = rnd(z0, z1); if (ok(x, z)) P.push([x, z, rnd(a, b), rnd(0, 6)]); } return P; };
const M4 = new T.Matrix4(), M5 = new T.Matrix4(), QT = new T.Quaternion(), CO = new T.Color(), t0 = V(), t1 = V(), t2 = V(), t3 = V(), t8 = V(), t9 = V();
const flags = [];
const far = (n, s, x, z, ry, sc) => { const m = place(n, s, x, z, ry, sc, -.1); m.castShadow = false; return m; };      // set extension: ships out near the horizon
if (branch === 'navy') { for (const s of [1, -1]) { const m = place('carrier', s, -s * 37, -25, s > 0 ? .06 : Math.PI - .06, 1, 0); flags.push(m); for (const [n, x, z, sc] of [['destroyer', 62, -62, 1], ['battleship', 88, -96, 1], ['frigate', 46, -84, 1], ['destroyer', 112, -70, 1], ['barge', 70, -130, 1]]) far(n, s, -s * x, z, (s > 0 ? 0 : Math.PI) + rnd(-.3, .3), sc); } }
const beachGear = new T.Group(); scene.add(beachGear);
if (branch === 'marines') {
  const m = place('assaultship', 1, -40, -27, .05, 1.05, 0); flags.push(m); m.fleet = true; for (const [n, x, z] of [['destroyer', -70, -66], ['barge', -96, -90], ['frigate', -60, -104]]) far(n, 1, x, z, rnd(-.2, .2), 1);
  for (let z = -23; z < 25; z += 3.4) { const h = place('hedgehog', 1, 2.5 + rnd(-1.4, 2.4), z + rnd(-1, 1), rnd(0, 6), .7, 0); h.position.y = Math.min(.8, (h.position.x + BEACH - wig(z)) * .09) - .05; beachGear.add(h); }
  for (const [x, z, s] of [[11, -20, 1], [12.5, -7, .9], [11.5, 7, 1], [12, 20, .9]]) { const b = place('bunker', -1, x, z, Math.PI, s, .75); beachGear.add(b); }
  const in2 = (x, z) => vn(x * .1 + 3, z * .1) > .5; scatter('palm', strew(lite ? 110 : 300, -44, 92, -62, 27, in2, .8, 1.4), ['#fff', '#e8ffe0', '#fff0d8'], .035); scatter('grass', strew(lite ? 900 : 5200, -44, 80, -50, 27, (x, z) => vn(x * .17, z * .17) > .42, .8, 1.7), ['#6f8f4a', '#8c9a4e', '#567a44'], .25, false); scatter('rock', strew(lite ? 60 : 240, -44, 80, -50, 27, () => true, .3, 1.1), ['#8d8272', '#6f675c'], 0);
}
if (branch === 'army') {
  for (const [x, z, a] of [[-30, -19, .3], [-26, -22, 1.2], [-21, -20, 2.2], [-9, 19, 2], [12, -21, -.4], [16, -18, 1], [20, -22, .2], [31, 19, .8], [36, 17, 2.4]]) place('house', 1, x, z, a, 1.15);
  const clear = (x, z) => Math.abs(z - roadZ(x)) > 2.6; scatter('pine', strew(lite ? 200 : 620, -94, 94, -74, 27, (x, z) => vn(x * .08 + 20, z * .08) > .57 && clear(x, z), .6, 1.4), ['#31503a', '#3d5c3c', '#4a5a36', '#2b4636']); scatter('grass', strew(lite ? 1400 : 8000, -60, 60, -32, 29, (x, z) => vn(x * .13 + 8, z * .13) > .4 && clear(x, z), .6, 1.4), ['#7d8450', '#98925a', '#68764a', '#a89a62'], .25, false); scatter('rock', strew(lite ? 90 : 420, -75, 75, -45, 28, clear, .25, 1.2), ['#8d8272', '#6f675c', '#7c7a78'], 0);
}
if (branch === 'coast') {
  place('lighthouse', 1, -24, -41, .3, 1.15); for (const [x, z, a] of [[30, -40, .4], [34, -41.5, 1.3], [39, -40.5, .1]]) place('house', 1, x, z, a, 1);
  const up = (x, z) => S.base(x, z) > 1.4 && Math.hypot(x + 24, z + 41) > 6; scatter('pine', strew(lite ? 160 : 620, -108, 108, -90, -39, (x, z) => up(x, z) && vn(x * .09, z * .09) > .42, .8, 1.8), ['#31503a', '#3d5c3c', '#2b4636']); scatter('grass', strew(lite ? 400 : 2600, -90, 90, -62, -37, up, .9, 2), ['#7d8450', '#8a8a54', '#68764a'], .22, false); scatter('rock', strew(lite ? 50 : 260, -100, 100, -50, -34, (x, z) => S.base(x, z) > -.3, .4, 1.6), ['#8d8272', '#6f675c'], 0);
  for (const [x, z] of [[-36, 21], [-12, -24], [14, 22], [38, -22]]) { const m = place('buoy', 1, x, z, 0, 1, 0); flags.push(m); m.buoy = true; } for (const [n, s, x, z] of [['cutter', 1, 112, 10], ['barge', -1, -118, -20]]) far(n, s, x, z, 1, 1);
}

/* ---------- the front: the live price ---------- */
const front = new T.Mesh(new T.PlaneGeometry(58, 15, 1, 1), new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: {t: gu.t, a: gu.a}, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t,a;varying vec2 u;void main(){float e=a*smoothstep(0.,.06,u.x)*smoothstep(1.,.94,u.x),b=pow(1.-u.y,1.7);vec2 g=abs(fract(u*vec2(29.,7.5))-.5);float l=smoothstep(.44,.5,max(g.x,g.y))*.35,s=smoothstep(.04,0.,abs(fract(u.y-t*.12)-.5))*.35;gl_FragColor=vec4(vec3(1.,.58,.16)*(b*.4+l*b+s*b)*e,1.);'+DN+'}'})); front.rotation.y = Math.PI / 2; front.position.y = 7.3 + FLOOR; scene.add(front);
const fadeT = cvs(4, 64, g => { const l = g.createLinearGradient(0, 0, 0, 64); l.addColorStop(0, '#000'); l.addColorStop(1, '#fff'); g.fillStyle = l; g.fillRect(0, 0, 4, 64); });
for (const s of [1, -1]) { const m = new T.Mesh(new T.PlaneGeometry(58, 11), new T.MeshBasicMaterial({color: s > 0 ? BLUE : RED, alphaMap: fadeT, transparent: true, opacity: S.space ? .025 : .07, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, fog: false})); m.rotation.y = Math.PI / 2; m.position.set(s * HALF * K, 5.5 + FLOOR, 0); scene.add(m); }

/* ---------- units ---------- */
const skin = {}; for (const s of [1, -1]) skin[s] = CINE.pbr(new T.MeshStandardMaterial({vertexColors: true, roughness: S.space ? .42 : .56, metalness: S.space ? .5 : .28, envMapIntensity: 1.1, emissive: s > 0 ? '#1f66d0' : '#d02222', emissiveIntensity: branch === 'coast' ? .05 : S.space ? .05 : .11}), {wear: S.space ? .15 : 1, panel: S.space ? .4 : .62}); const dead = new T.MeshStandardMaterial({vertexColors: true, color: '#55504e', roughness: .95});
const sym = s => cvs(64, 64, g => { g.lineJoin = g.lineCap = 'round'; for (const [w, c] of [[13, '#05070cd0'], [7, s > 0 ? '#8cc4ff' : '#ff8080']]) { g.beginPath(); if (s > 0) { g.moveTo(12, 50); g.lineTo(12, 34); g.arc(32, 34, 20, Math.PI, 0); g.lineTo(52, 50); } else { g.moveTo(10, 50); g.lineTo(32, 12); g.lineTo(54, 50); } g.lineWidth = w; g.strokeStyle = c; g.stroke(); } }), symMat = {}; for (const s of [1, -1]) symMat[s] = new T.SpriteMaterial({map: sym(s), sizeAttenuation: false, depthTest: false, transparent: true, fog: false});
const discMat = new T.MeshBasicMaterial({color: '#cfd8e4', transparent: true, opacity: .13, side: T.DoubleSide, depthWrite: false}), bladeMat = new T.MeshBasicMaterial({color: '#1b2028'}), discGeo = new T.CircleGeometry(1, 28).rotateX(-Math.PI / 2), bladeGeo = new T.BoxGeometry(2, .04, .09);
const cloth = {}; for (const s of [1, -1]) cloth[s] = CINE.pbr(new T.MeshStandardMaterial({vertexColors: true, roughness: .88, emissive: s > 0 ? '#2f7be0' : '#e02f2f', emissiveIntensity: .05}), {cloth: true, bump: .02});
const MAXS = 140, men = {}, legs = {}; if (S.blue.includes('squad')) for (const s of [1, -1]) { const im = (n, c) => { const m = new T.InstancedMesh(MODEL(n, s), cloth[s], c); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); return m; }; men[s] = im('soldier', MAXS); legs[s] = im('leg', MAXS * 2); }
const WEDGE = [[1.3, 0], [.5, -.95], [.5, .95], [-.4, -1.85], [-.4, 1.85], [-.5, 0], [-1.4, -1], [-1.4, 1], [-2.1, 0]];

function unit(side, kind, role, w) {
  const k = KIND[kind], g = new T.Group(), u = {id: ids++, side, kind, k, role, w, g, f: side > 0 ? 0 : Math.PI, pos: V(-side * 62, 0, w ? w.z : rnd(-16, 17)), d: V(side, 0, 0), vel: V(), tr: [], age: 0, wp: V(), wt: 0, aim: null, face: null, fire: 0, phase: rnd(0, 9), sp: 0, tilt: 0, slot: rnd(0, TAU)};
  if (k.squad) { u.raft = new T.Mesh(MODEL('raft', 1), paint1); u.raft.visible = false; g.add(u.raft); u.men = WEDGE.map(([a, b]) => ({x: a + rnd(-.2, .2), z: b + rnd(-.2, .2), p: rnd(0, 6)})); }
  else { u.body = new T.Mesh(unitOf(kind, side), skin[side]); g.add(u.body); }
  if (k.guns) u.guns = k.guns.map(([n, x, y, z]) => { const m = new T.Mesh(MODEL(n, side), skin[side]); m.position.set(x, y, z); if (x < -2) m.rotation.y = Math.PI; g.add(m); return m; }); u.gun = u.guns && u.guns[0]; u.off = rnd(.14, .42) * (Math.random() < .5 ? 1 : -1); u.df = 0;
  if (k.rotor) { u.rot = []; for (const [x, y, r] of k.rotor) for (let i = 0; i < (side < 0 && kind === 'attackheli' ? 2 : 1); i++) { const o = new T.Group(), d = new T.Mesh(discGeo, discMat); d.scale.setScalar(r); o.add(d); for (const a of [0, Math.PI / 2]) { const b = new T.Mesh(bladeGeo, bladeMat); b.scale.x = r; b.rotation.y = a; o.add(b); } o.position.set(x, y + i * .5, 0); o.way = i ? -1 : 1; g.add(o); u.rot.push(o); } }
  g.traverse(o => { if (o.isMesh && o.material !== discMat) o.castShadow = o.receiveShadow = true; }); if (k.hold) { if (!w) station(u); u.pos.z = w ? w.z : u.sz; } if (k.on === 'orbit') launch(u);
  g.scale.setScalar(k.scale); u.sym = new T.Sprite(symMat[side]); u.sym.renderOrder = 9; if (k.on === 'air') u.pos.y = k.y; if (k.on === 'space') u.pos.y = rnd(5, 14); if (w) u.pos.x = X(w.b) - side * 9;
  scene.add(g, u.sym); if (k.on !== 'orbit') waypoint(u); units.push(u); return u;
}
function station(u) {                        // a place in the formation: as far as possible from the other ships and clear of the walls
  const k = u.k; let best = -1e9; for (let i = 0; i < 26; i++) { const sx = rnd(...k.hold), z = rnd(branch === 'marines' ? -17 : -17, 19), x = slow - u.side * sx; let d = 30; for (const o of units) if (o !== u && o.k.on === 'sea' && o.role === 'front' && o.side === u.side && o.sz !== undefined) d = Math.min(d, Math.hypot(o.sx - sx, (o.sz - z) * 1.25) - o.k.r * .8 - k.r * .8); for (const w of posts) d = Math.min(d, Math.hypot(X(w.b) - x, (w.z - z) * 1.2) - 7 - k.r * .7); d -= Math.max(0, Math.abs(x) - 47); if (d > best) { best = d; u.sx = sx; u.sz = z; } }
  u.chk = rnd(3, 6);
}
function launch(u) {                         // put a satellite on its orbit
  const k = u.k, n = act(u.side).filter(o => o.kind === u.kind).length; u.o = {a: k.a, e: k.e, i: rnd(...k.i) * Math.PI / 180, O: rnd(0, TAU), w: -Math.PI / 2, M: rnd(0, TAU)}; u.n = N0 / Math.pow(k.a, 1.5); u.born = 0; const near = [0, 1, 2, 3].find(q => !act(u.side).some(o => o.kind === u.kind && o.q === q)) || 0; u.q = near;
  if (k.zone === 'GEO') { u.o.w = 0; u.o.O = 0; u.o.M = -Math.PI / 2 + (u.side > 0 ? -1 : 1) * (.22 + near * .42); } if (k.zone === 'HEO') { u.o.O = RAAN_H; u.o.M = Math.PI + (u.side > 0 ? -.9 : .9); } if (k.zone === 'Cislunar') u.o.M = u.side > 0 ? Math.PI * .85 : Math.PI * .2; ride(u, 0);
}
function ride(u, dt) {                       // two-body motion: Kepler's equation, so a stretched orbit whips past Earth and lingers far out
  const o = u.o; o.M += u.n * dt; t8.copy(u.pos); if (u.k.zone === 'Cislunar') halo(o.M + gu.t.value * .004, u.pos); else { let E = o.M; for (let i = 0; i < 6; i++) E -= (E - o.e * Math.sin(E) - o.M) / (1 - o.e * Math.cos(E)); along(o, E, u.pos); t3.copy(u.pos); along(o, E + .02, t9); u.d.subVectors(t9, t3).normalize(); }
  if (u.k.zone === 'Cislunar') u.d.copy(MD).negate(); u.up = (u.up || V()).subVectors(u.pos, EC).normalize();
}
const clearShot = (a, b) => { if (!S.space) return true; t1.subVectors(b, a); const l = t1.lengthSq(), k = clamp(t2.subVectors(EC, a).dot(t1) / l, 0, 1); return t2.copy(a).addScaledVector(t1, k).distanceTo(EC) > ER * 1.01; };      // Earth is in the way
function off(u) { scene.remove(u.g, u.sym); const i = units.indexOf(u); if (i >= 0) units.splice(i, 1); if (seen === u) seen = null; }
function fits(u, x, z) { const on = u.k.on; return on === 'land' ? !S.sea(x - 1.6, z) : on === 'sea' ? S.sea(x + 3, z) && S.sea(x, z - 3) : true; }
function waypoint(u) {                       // somewhere on its own side of the price, clear of the walls
  const f = LX(), s = u.side, air = u.k.on === 'air', sp = u.k.on === 'space', deep = 21;
  if (u.k.roam && u.role === 'front') { u.wp.set(slow - s * Math.max(2.6, u.sx + rnd(-1, 1) * u.k.roam), 0, clamp(u.sz + rnd(-1, 1) * u.k.roam, -18, 20)); u.wt = rnd(8, 15); return; }
  if (S.beach && !air && u.role === 'front') { const [a, b] = s < 0 ? [2, 21] : {squad: [1.2, 7.5], tank: [1.8, 6.5], amtrac: [3, 15], lander: [BEACH + 1, BEACH + 9]}[u.kind] || [2, 8]; for (let i = 0; i < 10; i++) { u.wp.set(f - s * rnd(a, b), 0, rnd(-19, 20)); if (!posts.some(w => Math.hypot(X(w.b) - u.wp.x, w.z - u.wp.z) < 8.5) && !units.some(o => o !== u && o.role === 'front' && Math.hypot(o.wp.x - u.wp.x, o.wp.z - u.wp.z) < 3.6)) break; } u.wt = rnd(9, 18); return; }
  for (let i = 0; i < 14; i++) { const x = f - s * rnd(air || sp ? 3.5 : u.k.r * .5 + 2.5, i < 8 ? deep : 34), z = rnd(branch === 'navy' ? -15 : -18, 18); u.wp.set(x, sp ? rnd(3.5, 14) : 0, z); if (!fits(u, x, z)) continue; if (!air && posts.some(w => Math.hypot(X(w.b) - x, w.z - z) < 8.5)) continue; break; }
  u.wt = rnd(9, 18);
}
const act = s => units.filter(u => u.role === 'front' && u.side === s);
function lose(u, why) {
  if (u.role === 'down' || (u.role === 'home' && u.hurt)) return; const e = u.k.end; down[u.side > 0 ? 0 : 1]++; u.hurt = true; u.fall = 0; u.role = e === 'leave' ? 'home' : 'down';
  const q = u.pos.clone(); q.y += .8; if (e === 'stop' || e === 'leave') puffUp(q, 1.6); else boom(q, e === 'dark' ? 2.4 : u.k.r * .62, 0, u.k.on === 'sea');
  if (e === 'burn') { u.body.material = dead; for (const m of u.guns || []) m.material = dead; } if (e === 'dark') { u.body.material = dead; u.spin = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); u.vel.add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(.5)); }
  if (why) pop(q, `${team(u.side)} ${u.k.name} ${u.k.lost}`, why, mine(u.side));
}
const money = v => v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + Math.round(v / 1e3) + 'K';

function trade(side, v) {                    // a real trade of v dollars: side 1 bought, -1 sold
  if (v < SHOT || shots.length > 30) return; const kill = v >= KILL, w = kill ? null : posts.find(o => o.s === side && Math.abs(o.b - api.front()) <= 2), A = act(side), B = act(-side).filter(u => !u.marked); if (!A.length) return;
  const size4 = v >= 2.5e5 ? 4 : v >= 1e5 ? 3 : v >= 2.5e4 ? 2 : 1;
  for (let i = 0, n = v >= 1e6 ? 4 : 1; i < n; i++) {
    let a = pickOne(A), to = null, at = null; if (w) at = spot(w, Math.floor(rnd(0, size(w, w.q)))); else if (B.length) { const rate = u => kill ? Math.abs(u.k.tier - Math.max(1, size4 - i)) * (u.k.tier > size4 ? 3 : 1) * 40 + u.pos.distanceTo(a.pos) : u.pos.distanceTo(a.pos); B.sort((x, y) => rate(x) - rate(y)); to = B.splice(kill ? 0 : Math.floor(rnd(0, Math.min(3, B.length))), 1)[0]; if (kill) to.marked = true; } if (!to && !at) continue;
    if (S.space && !clearShot(a.pos, to ? to.pos : at)) { const o = A.filter(u => clearShot(u.pos, to ? to.pos : at)); if (o.length) a = pickOne(o); else if (!kill) continue; }
    const type = kill ? a.k.big : a.k.small; a.face = to ? to.pos : at; a.fire = 1.2;
    if (type === 'beam') { beamsOn.push({a, to, at, t: -i * .2, l: kill ? 1.5 : .8, kill, side, v}); continue; }
    const rounds = type === 'burst' ? (kill ? 6 : 3) : 1; for (let b = 0; b < rounds; b++) shots.push({type, a, to, at, side, v, kill: kill && b === rounds - 1, t: -i * .25 - b * .11 - (a.gun ? .25 : 0), pos: V(), last: b === rounds - 1, tr: [], miss: kill ? V() : V(rnd(-1, 1), 0, rnd(-1, 1)).normalize().multiplyScalar(w ? 0 : rnd(2.4, 4))});
  }
}
const muz = V();
function muzzle(a) { const aim = a.face ? t8.subVectors(a.face, a.pos).setY(0).normalize() : a.d, k = a.k; muz.copy(a.pos); if (a.gun) { const c = k.scale, G = k.guns[0]; muz.addScaledVector(a.d, G[1] * c); muz.y += (G[2] + .28) * c; muz.addScaledVector(aim, ({gun: 1.3, gun3: 2.4, autoturret: 1.9}[G[0]] || 3) * c); } else { muz.addScaledVector(aim, k.squad ? 1.4 : 1.2); muz.y += k.squad ? 1 : k.on === 'air' ? -.4 : k.on === 'space' || k.on === 'orbit' ? 0 : 1.1; } return muz; }
function liq(side, v) {                      // closed shorts land on Red, closed longs on Blue
  const x = clamp(LX() + side * rnd(5, 18), -46, 46), z = rnd(-15, 15), sea = S.sea(x, z), q = V(x, S.space ? rnd(4, 11) : top(x, z) + .6, z), s = clamp(2.4 + Math.log10(v / 1000) * 2.2, 2.4, 9); boom(q, s, !sea, sea); if (S.space) later.push([.15, () => ring(q, s * 4, '#ffb45e')]);
  if (v >= 5000) pop(q, `${money(v)} liquidated`, side > 0 ? 'Bets on a fall, force-closed' : 'Bets on a rise, force-closed', '#ffb347');
}

/* ---------- walls. Blocks are the bitcoin left. What they sit on fits the battlefield ---------- */
const panel = cvs(128, 128, g => { g.fillStyle = '#c9ccd4'; g.fillRect(0, 0, 128, 128); const l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, '#ffffff66'); l.addColorStop(1, '#00000055'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ffffffcc'; g.fillRect(0, 0, 128, 7); g.fillRect(0, 0, 7, 128); g.fillStyle = '#00000088'; g.fillRect(0, 121, 128, 7); g.fillRect(121, 0, 7, 128); g.strokeStyle = '#00000066'; g.lineWidth = 3; g.strokeRect(16, 16, 96, 96); g.fillStyle = '#00000030'; for (let x = 28; x < 104; x += 12) g.fillRect(x, 24, 5, 80); });
const BN = 460, blocks = new T.InstancedMesh(new T.BoxGeometry(1.56, 1.5, 1.56), CINE.pbr(new T.MeshStandardMaterial({map: panel, roughness: .5, metalness: .35}), {panel: 9, wear: .8}), BN); blocks.frustumCulled = false; blocks.castShadow = blocks.receiveShadow = true; scene.add(blocks);
const deckY = w => { const x = X(w.b); return S.space ? 5 : wet(w) ? 1.1 + top(x, w.z) : PAD; }, deckX = w => wet(w) ? -w.s * .6 : 0;
function spot(w, i) { const L = Math.floor(i / 9), k = [4, 1, 3, 5, 7, 0, 2, 6, 8][i % 9]; return V(X(w.b) + deckX(w) + (k % 3 - 1) * 1.62, deckY(w) + .78 + L * 1.54, w.z + (Math.floor(k / 3) - 1) * 1.62); }
const ringGeo = new T.RingGeometry(5.9, 6.5, 48).rotateX(-Math.PI / 2), padGeo = new T.CylinderGeometry(4.9, 5.3, .5, 24);
function fort(w) {
  const g = new T.Group(), f = -w.s, x = X(w.b), sea = wet(w), body = new T.Group(); g.add(body); const put3 = (n, s, px, py, pz, ry = 0, sc = 1) => { const m = new T.Mesh(MODEL(n, s), skin[-w.s]); m.position.set(px, py, pz); m.rotation.y = ry; m.scale.setScalar(sc); m.castShadow = m.receiveShadow = true; body.add(m); return m; };
  if (S.space) put3('station', f, 0, 0, 0); else if (sea) put3('barge', f, 0, 0, 0); else { const p = new T.Mesh(padGeo, new T.MeshStandardMaterial({color: '#5a5a58', roughness: .95})); p.position.y = -.22; body.add(p); put3('sandbags', 1, 0, 0, 0).material = paint1; put3('howitzer', f, 3.9, .05, -2.6, .25, .85); put3('howitzer', f, 3.9, .05, 2.6, -.25, .85); put3('bunker', f, -3.6, 0, 0, 0, .9); }
  body.rotation.y = f > 0 ? 0 : Math.PI; const ring = new T.Mesh(ringGeo, new T.MeshBasicMaterial({color: OR, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide})); ring.position.y = S.space ? -.6 : .4; g.add(ring); g.scale.setScalar(.01); scene.add(g); return {g, ring, k: 0, w, sea};
}
const forts = new Map();
function wallEnds(w, how) {
  for (const u of units) if (u.w === w) { if (how === 1) lose(u); else u.role = 'home'; u.w = null; } if (!how) return; const n = Math.min(30, size(w, w.peak));
  for (let i = 0; i < n; i++) bits.push({p: spot(w, i), v: how === 1 ? V(w.s * rnd(1, 12) + rnd(-4, 4), rnd(5, 17), rnd(-9, 9)) : V(0, rnd(3, 7), 0), how, c: how === 1 ? col(w.s) : GH, t: 0, r: rnd(3, 8), s: how === 1 ? rnd(.45, 1) : 1});
  const x = X(w.b), sea = wet(w), q = V(x, deckY(w) + 1.5, w.z); if (how === 1) { boom(q, 8, !sea); for (let i = 0; i < 4; i++) later.push([.12 + i * .14, () => boom(q.clone().add(V(rnd(-3, 3), rnd(0, 4), rnd(-3, 3))), rnd(3, 5), false, sea && i === 2)]); if (!S.space) smokers.push({p: V(q.x, q.y - 1, q.z), t: 7}); const o = forts.get(w); if (o) o.smash = true; shake = still ? 0 : 1; }
}

/* ---------- smoke, fire, splashes, trails ---------- */
const blob = (n, lo, hi, hard) => cvs(128, 128, g => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), d = rnd(0, 34), x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = rnd(12, 28), l = g.createRadialGradient(x, y, 0, x, y, r), v = Math.round(rnd(lo, hi)); l.addColorStop(0, `rgba(${v},${v},${v},${hard})`); l.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = l; g.fillRect(0, 0, 128, 128); } });
const soft = cvs(64, 64, g => { const l = g.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, '#fff'); l.addColorStop(.3, '#ffffffb0'); l.addColorStop(1, '#ffffff00'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); }), hoop = cvs(128, 128, g => { const l = g.createRadialGradient(64, 64, 40, 64, 64, 63); l.addColorStop(0, '#ffffff00'); l.addColorStop(.75, '#ffffffc0'); l.addColorStop(1, '#ffffff00'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); }), SMOKE = [blob(26, 120, 255, .3), blob(26, 120, 255, .3)], FIRE = [blob(30, 170, 255, .42), blob(30, 170, 255, .42)];
const PF = lite ? 160 : 320, puffs = Array.from({length: PF}, () => { const s = new T.Sprite(new T.SpriteMaterial({map: soft, transparent: true, depthWrite: false, fog: false})); s.visible = false; scene.add(s); return {s, t: 1, l: 1, v: V()}; }); let pi = 0;
function emit(pos, c, a, b, l, o, add, tex, vy = 0, vx = 0, vz = 0) { const f = puffs[pi = (pi + 1) % PF], m = f.s.material; f.s.position.copy(pos); m.color.set(c); if (add) m.color.multiplyScalar(1.7); m.map = tex || soft; m.blending = add ? T.AdditiveBlending : T.NormalBlending; m.rotation = rnd(0, 6.28); f.sp = rnd(-.7, .7); f.v.set(vx, vy, vz); f.a = a; f.b = b; f.l = l; f.o = o; f.t = 0; f.s.visible = true; }
const around = (q, s) => t0.copy(q).add(t9.set(rnd(-.4, .4) * s, rnd(-.1, .5) * s, rnd(-.4, .4) * s));
function ring(q, s, c) { emit(q, c, s * .2, s, .7, .6, true, hoop); }
function puffUp(q, s) { for (let i = 0; i < 4; i++) emit(around(q, s), '#8e939c', s * .5, s * 1.7, rnd(1.2, 2.2), .55, false, pickOne(SMOKE), rnd(.8, 1.8)); emit(q, '#ffd9a0', .6, 1.6, .2, .9, true); }
function splash(q, s) { for (let i = 0; i < (s > 2 ? 5 : 3); i++) emit(around(q, s * .6), '#dfeaf2', s * .5, s * rnd(1, 1.6), rnd(.6, 1.1), .75, false, pickOne(SMOKE), rnd(2, 4) * Math.sqrt(s)); emit(t0.copy(q).setY(.3), '#fff', s * .6, s * 2.6, .9, .4, false, soft); for (let i = 0; i < (lite ? 5 : 12); i++) sparks.push({p: q.clone(), v: V(rnd(-1, 1) * s, rnd(3, 6) * Math.sqrt(s), rnd(-1, 1) * s), t: rnd(.5, 1), wet: true}); }
function boom(q, s, dirt, wet) {
  emit(q, '#fff6df', s * 1.2, s * 2.6, .16, 1, true); emit(q, S.space ? '#bcd6ff' : '#ffd9a0', s * .3, s * 3.2, .5, .6, true, hoop); for (let i = 0; i < 3; i++) emit(around(q, s), i ? '#ff7a1f' : '#ffc25a', s * .4, s * rnd(1.2, 1.8), rnd(.4, .85), .95, true, pickOne(FIRE), S.space ? 0 : s * .25);
  if (wet) splash(q, s * .8); if (S.smoke) for (let i = 0; i < (s > 2 ? 4 : 1); i++) emit(around(q, s), dirt ? '#6b5743' : '#3f424c', s * .5, s * rnd(1.5, 2.3), rnd(1.4, 2.6), .6, false, pickOne(SMOKE), rnd(.6, 1.6));
  if (s > 1.5) for (let i = 0; i < (lite ? 8 : 18); i++) sparks.push({p: q.clone(), v: V(rnd(-1, 1), rnd(S.space ? -1 : -.3, 1.2), rnd(-1, 1)).multiplyScalar(s * rnd(2.2, 4.2)), t: rnd(.5, 1.1)}); if (s > 2) { flash.position.copy(q); flash.position.y += 2; glow = Math.max(glow, s * .3); gu.fx.value.set(q.x, q.z, 0, 14 + s * 9); }
}
const TN = lite ? 22 : 32;
function ribbon(max, add) { const n = TN, g = new T.BufferGeometry(), p = new Float32Array(max * n * 6), c = new Float32Array(max * n * 8), ix = []; for (let i = 0; i < max; i++) for (let k = 0; k < n - 1; k++) { const a = (i * n + k) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 4)); g.setIndex(ix); const m = new T.Mesh(g, new T.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending})); m.frustumCulled = false; scene.add(m); return {g, p, c, n, max, i: 0}; }
const hot = ribbon(64, true), smoke = ribbon(44, false), wake = S.water ? ribbon(44, false) : null; if (wake) wake.g.attributes.position.usage = T.DynamicDrawUsage; let wisps = [];
function strip(R, tr, head, wid, C, al, grow, flat, even) {     // a ribbon through recorded points: faces the camera, or lies flat on the water
  if (R.i >= R.max) return; const i = R.i++, n = tr.length;
  for (let k = 0; k < R.n; k++) { const q = k && n ? tr[Math.min(k, n) - 1] : head, nx = n ? tr[Math.min(k, n - 1)] : head, a = (i * R.n + k) * 6, b = (i * R.n + k) * 8, f = k < n ? 1 - k / R.n : 0; t1.subVectors(q, nx); if (flat) t2.copy(UP); else t2.subVectors(cam.position, q); t3.crossVectors(t1, t2); const l = t3.length(), w = wid * (grow ? 1 + k / R.n * grow : .35 + f * .65); if (l > 1e-5) t3.multiplyScalar(w / l); else t3.set(0, 0, 0);
    R.p[a] = q.x - t3.x; R.p[a + 1] = q.y - t3.y; R.p[a + 2] = q.z - t3.z; R.p[a + 3] = q.x + t3.x; R.p[a + 4] = q.y + t3.y; R.p[a + 5] = q.z + t3.z; R.c[b] = R.c[b + 4] = C.r; R.c[b + 1] = R.c[b + 5] = C.g; R.c[b + 2] = R.c[b + 6] = C.b; R.c[b + 3] = R.c[b + 7] = al * (flat ? 1 : clamp((t2.length() - 7) / 26, 0, 1)) * (even ? k < n ? 1 : 0 : Math.pow(f, 1.3)); }
}
const flush = R => { R.g.setDrawRange(0, R.i * (R.n - 1) * 6); R.g.attributes.position.needsUpdate = R.g.attributes.color.needsUpdate = true; R.i = 0; };
const linesOf = (max, o) => { const g = new T.BufferGeometry(), p = new Float32Array(max * 6), c = new Float32Array(max * 6); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); const m = new T.LineSegments(g, new T.LineBasicMaterial({vertexColors: true, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, fog: false})); m.frustumCulled = false; scene.add(m); let n = 0; return {add(a, b, r, gr, bl) { if (n >= max) return; const i = n++ * 6; p[i] = a.x; p[i + 1] = a.y; p[i + 2] = a.z; p[i + 3] = b.x; p[i + 4] = b.y; p[i + 5] = b.z; c[i] = c[i + 3] = r; c[i + 1] = c[i + 4] = gr; c[i + 2] = c[i + 5] = bl; }, end() { g.setDrawRange(0, n * 2); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; n = 0; }}; };
const fine = linesOf(480, .85), CHOT = new T.Color('#ffb04a').multiplyScalar(3), CB = new T.Color('#6fb4ff').multiplyScalar(2.2), CR = new T.Color('#ff5f55').multiplyScalar(2.2), CW = new T.Color('#d9dbe2'), CF = new T.Color('#e8f2f8'), CBK = new T.Color('#5c5f66');
function track(o, dt, gap, y) { o.tt = (o.tt || 0) - dt; if (o.tt < 0) { o.tt = gap; const p = o.tr.length >= TN ? o.tr.pop() : V(); p.copy(o.pos); if (y !== undefined) p.y = y; o.tr.unshift(p); } }
const shadeT = cvs(64, 64, g => { const l = g.createRadialGradient(32, 32, 4, 32, 32, 31); l.addColorStop(0, '#fff'); l.addColorStop(.55, '#aaa'); l.addColorStop(1, '#000'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); }), shade = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: '#000', alphaMap: shadeT, transparent: true, opacity: .55, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40}), 90); shade.frustumCulled = false; shade.renderOrder = 1; scene.add(shade); if (!lite) shade.visible = false;

/* ---------- movement ---------- */
function keep(u, dt) {                        // ships hold station: a slow drift, bows on, like a real screen. They only hurry to arrive or to fall back
  const k = u.k, q = u.pos, s = u.side; u.age += dt; u.fire -= dt; if (u.fire < 0) u.face = null; if (u.role === 'front' && (u.chk -= dt) < 0) { u.chk = rnd(3, 6); const x = slow - s * u.sx; if (Math.abs(x) > 49 || posts.some(w => Math.hypot(X(w.b) - x, (w.z - u.sz) * 1.2) < 6.5 + k.r * .7)) station(u); }
  if (u.role === 'home') t1.set(-s * 90, 0, q.z); else if (u.role === 'wall') t1.set(clamp(X(u.w.b) + Math.cos(u.slot) * 9.4, -52, 52), 0, clamp(u.w.z + Math.sin(u.slot) * 7.6, -20, 21)); else t1.set(slow - s * u.sx, 0, u.sz);
  t1.x += Math.sin(u.age * .07 + u.id) * .7; t1.z += Math.sin(u.age * .05 + u.id * 2) * .9; t1.sub(q).setY(0); const dist = t1.length(), gap = (LX() - q.x) * s, hurry = u.role === 'home' ? 3 : u.role === 'front' && gap < k.r * .55 + 1 ? 2.6 : dist > 13 ? 4.2 : k.speed; t1.multiplyScalar(dist > .01 ? Math.min(hurry, dist * .35) / dist : 0); u.vel.lerp(t1, Math.min(1, dt * .5)).setY(0);
  for (const o of units) if (o !== u && o.k.on === 'sea' && o.role !== 'home') { t2.subVectors(q, o.pos).setY(0); const d = t2.length(), r = (k.r + o.k.r) * .62; if (d < r && d > .01) q.addScaledVector(t2, Math.min(.03, dt * (r - d) * .5) / d); } q.addScaledVector(u.vel, dt); u.sp = u.vel.length(); q.y = top(q.x, q.z);
  const a = u.sp > 1.6 && u.role !== 'front' ? Math.atan2(u.vel.z, u.vel.x) : (s > 0 ? 0 : Math.PI) + u.off + Math.sin(u.age * .04 + u.id) * .06; let dy = Math.atan2(Math.sin(a - u.f), Math.cos(a - u.f)); u.yaw = clamp(dy, -k.turn * dt, k.turn * dt); u.f += u.yaw; u.d.set(Math.cos(u.f), 0, Math.sin(u.f)); if (u.role === 'home' && Math.abs(q.x) > 66) off(u);
}
function steer(u, dt) {
  if (u.k.on === 'orbit') { u.fire -= dt; if (u.fire < 0) u.face = null; u.born += dt; ride(u, dt); if (u.role === 'home' && (u.gone = (u.gone || 0) + dt) > 1.5) off(u); return; } if (u.k.hold && !(u.k.roam && u.role === 'front')) return keep(u, dt);
  if (S.beach && u.k.on !== 'air') { if (Math.abs(u.pos.x - LX()) < 34) { u.pos.x += carry; } u.wp.x += carry; }
  const k = u.k, q = u.pos, s = u.side, f = LX(); u.age += dt; u.wt -= dt; u.fire -= dt; if (u.fire < 0) u.face = null;
  const gap = (f - q.x) * s, lost = u.role === 'front' && gap < 1.5;            // the price has passed it: fall back
  if (u.role === 'home') u.wp.set(-s * 90, k.on === 'space' ? q.y : 0, q.z); else if (u.role === 'wall') { const a = u.slot, r = 7.4; u.wp.set(X(u.w.b) + Math.cos(a) * r, k.on === 'space' ? 5.5 + Math.sin(a * 2) * 2.4 : 0, u.w.z + Math.sin(a) * r * .78); }
  else if (u.wt < 0 || lost && (f - u.wp.x) * s < 2 || Math.hypot(u.wp.x - q.x, u.wp.z - q.z) < (k.turn ? k.r * .7 : 1.5) || gap > 30) { if (!(gap > 30 && u.wt > 0)) waypoint(u); }
  const far = Math.abs(q.x - f) > (S.beach ? 26 : 32) || lost, rush = u.role === 'home' ? 2 : far ? (k.roam ? 3 : 2.4) : 1, want = t1.subVectors(u.wp, q); if (k.on !== 'space') want.y = 0; const dist = want.length(); want.normalize();
  for (const o of units) { if (o === u || (o.k.on === 'air') !== (k.on === 'air')) continue; t2.subVectors(q, o.pos); if (k.on !== 'space') t2.y = 0; const d = t2.length(), r = k.r + o.k.r; if (d < r * 1.15 && d > .01) { const p = (1 - d / (r * 1.15)); want.addScaledVector(t2, p * 2.4 / d); if (d < r * .8 && u.role !== 'down') q.addScaledVector(t2, Math.min(.5, dt * (r * .8 - d)) / d); } }
  if (k.on !== 'air' && u.role !== 'wall') for (const w of posts) { t2.set(q.x - X(w.b), 0, q.z - w.z); const d = t2.length(), r = k.r * .5 + 7.5; if (d < r && d > .01) { want.addScaledVector(t2, (1 - d / r) * 3.5 / d); want.x += -t2.z / d * .5 * (1 - d / r); want.z += t2.x / d * .5 * (1 - d / r); } }
  if (k.on === 'sea' && u.role !== 'wall') { if (q.z < (branch === 'navy' ? -17 : -22)) want.z += .8; }
  if (k.on === 'land' && S.beach && u.role !== 'home') { const g = q.x - tide(q.z) - 1.2; if (g < 1) want.x += (1 - g) * 1.2; }
  if (k.on === 'air' || k.on === 'space') {                                     // hovers and drifts, always facing the enemy
    const sp = k.speed * rush * (u.role === 'wall' ? .9 : 1) * Math.min(1, dist / 4); u.vel.lerp(t3.copy(want).multiplyScalar(sp), Math.min(1, dt * (k.on === 'air' ? 1.1 : .7))); q.addScaledVector(u.vel, dt);
    const a = u.role === 'home' ? Math.atan2(u.vel.z, u.vel.x) : u.face ? Math.atan2(u.face.z - q.z, u.face.x - q.x) : (s > 0 ? 0 : Math.PI) + Math.sin(u.age * .3 + u.id) * .3; let dy = Math.atan2(Math.sin(a - u.f), Math.cos(a - u.f)); u.f += clamp(dy, -1.6 * dt, 1.6 * dt); u.d.set(Math.cos(u.f), 0, Math.sin(u.f));
    if (k.on === 'air') q.y += (top(q.x, q.z) * .5 + k.y + Math.sin(u.age * .9 + u.id) * .7 + (u.id % 3) * 1.1 - q.y) * Math.min(1, dt * 1.2);
  } else {
    let dy = Math.atan2(want.z, want.x) - u.f; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const tr = k.turn * (u.role === 'wall' ? 1.5 : 1) * dt * (rush > 1 ? 1.5 : 1); u.yaw = clamp(dy, -tr, tr); u.f += u.yaw;
    const stop = k.squad && u.fire > 0 && !lost ? 0 : 1, sp = k.speed * rush * stop * (Math.abs(dy) > 1.2 ? .55 : 1) * (S.sea(q.x, q.z) && k.squad ? 1.5 : 1); u.sp += (sp - u.sp) * Math.min(1, dt * 1.6); u.d.set(Math.cos(u.f), 0, Math.sin(u.f)); q.addScaledVector(u.d, u.sp * dt); q.y = top(q.x, q.z);
  }
  if (u.role === 'home' && Math.abs(q.x) > 66) off(u);
}
function falling(u, dt) {
  const q = u.pos, e = u.k.end; u.fall += dt; if (S.beach && u.k.on !== 'air') q.x += carry; const puff = (r, c, s) => { if (S.smoke && Math.random() < dt * r) emit(t0.copy(q).setY(q.y + 1.2), c, s, s * 3, rnd(1.4, 2.4), .6, false, pickOne(SMOKE), 1.8, .4); };
  if (e === 'sink') { u.sp *= Math.pow(.4, dt); q.addScaledVector(u.d, u.sp * dt); q.y = top(q.x, q.z) - Math.max(0, u.fall - .8) ** 1.5 * .32; u.tilt = Math.min(.55, u.fall * .11); puff(u.fall < 5 ? 15 : 0, Math.random() < .3 ? '#ff8a2a' : '#30323a', 1); if (u.fall > 7) off(u); }
  else if (e === 'stop') { u.sp *= Math.pow(.25, dt); q.addScaledVector(u.d, u.sp * dt); q.y = top(q.x, q.z); puff(7, '#7d828c', .7); if (u.fall > 4.5) { u.role = 'home'; } }
  else if (e === 'burn') { q.y = top(q.x, q.z) - Math.max(0, u.fall - 5) * 1.1; puff(13, Math.random() < .3 ? '#ff7a20' : '#25262b', .9); if (u.fall > 7.5) off(u); }
  else if (e === 'crash') { u.f += dt * 6; u.vel.y -= dt * 7; q.addScaledVector(u.vel, dt); u.tilt = Math.min(.7, u.fall * .5); u.d.set(Math.cos(u.f), 0, Math.sin(u.f)); if (S.smoke && Math.random() < dt * 30) emit(q, Math.random() < .35 ? '#ff8a2a' : '#30323a', .8, 2.6, 1.6, .7, false, pickOne(SMOKE), .5); const g = top(q.x, q.z); if (q.y < g + .4) { const sea = S.sea(q.x, q.z); boom(q, 3.6, !sea, sea); if (!sea) smokers.push({p: q.clone(), t: 4}); off(u); } }
  else if (e === 'dark') { if (u.o) ride(u, dt); else q.addScaledVector(u.vel, dt); if (Math.random() < dt * 9 && u.fall < 3) sparks.push({p: q.clone(), v: V(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)), t: .5}); u.g.scale.setScalar(u.k.scale * clamp((7 - u.fall) / 2, .01, 1)); if (u.fall > 7) off(u); }
}
function pose(u, dt) {
  const q = u.pos, k = u.k, r = t2, up = t3.copy(UP); u.g.position.copy(q);
  if (k.end === 'dark' && u.role === 'down') { u.body.rotation.x += u.spin.x * dt; u.body.rotation.y += u.spin.y * dt; u.body.rotation.z += u.spin.z * dt; }
  else if (k.on === 'orbit') { r.crossVectors(u.d, u.up).normalize(); t3.crossVectors(r, u.d).normalize(); M4.makeBasis(u.d, t3, r); u.g.quaternion.setFromRotationMatrix(M4); u.g.scale.setScalar(k.scale * clamp(u.role === 'home' ? 1 - (u.gone || 0) / 1.5 : u.born * 1.2, .01, 1)); }
  else {
    if (k.on !== 'air' && k.on !== 'space') { const e = k.r * .45, hx = top(q.x + e, q.z) - top(q.x - e, q.z), hz = top(q.x, q.z + e) - top(q.x, q.z - e); up.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize(); if (S.sea(q.x, q.z) && !k.squad) up.lerp(UP, .35); } else if (k.on === 'air') up.addScaledVector(u.vel, .035).normalize();
    r.crossVectors(u.d, up).normalize(); up.crossVectors(r, u.d).normalize(); t1.crossVectors(up, r); M4.makeBasis(t1, up, r); u.g.quaternion.setFromRotationMatrix(M4); const lean = k.on === 'sea' && u.yaw ? clamp(u.yaw / Math.max(dt, .001) * u.sp * .035, -.35, .35) : 0; u.lean = (u.lean || 0) + (lean - (u.lean || 0)) * Math.min(1, dt * 3); if (u.lean || u.tilt) u.g.quaternion.multiply(QT.setFromEuler(EU.set(u.lean * 1 + u.tilt * .5, 0, u.tilt + (k.on === 'sea' && k.speed > 6 ? u.sp * .012 : 0))));
  }
  if (u.guns) { const a = u.face ? Math.atan2(u.face.z - q.z, u.face.x - q.x) : u.side > 0 ? 0 : Math.PI, w = -(a - u.f), v = k.on === 'sea' ? .9 : 2; for (const g of u.guns) { let d = w - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += clamp(d, -v * dt, v * dt); } }
  if (u.rot) for (const o of u.rot) o.rotation.y += dt * 26 * o.way; u.sym.visible = syms && u.role !== 'down' && u !== seen; u.sym.position.copy(q); u.sym.position.y += k.hi * k.scale + .9; const z = u.role === 'wall' ? .016 : .022; u.sym.scale.set(z, z, 1);
}
const EU = new T.Euler(); let cnt = {1: 0, '-1': 0};
function soldiers(u, dt) {
  const q = u.pos, s = u.side, sea = S.sea(q.x, q.z), run = u.sp > .4 && !sea, c = Math.cos(u.f), n = Math.sin(u.f), kneel = u.fire > 0 && !sea; u.raft.visible = sea;
  u.men.forEach((m, i) => { if (cnt[s] >= MAXS) return; m.p += dt * 9.5; const ox = sea ? (i % 5 - 2) * .62 : m.x, oz = sea ? (i < 5 ? -.48 : .48) : m.z, x = q.x + ox * c - oz * n, z = q.z + ox * n + oz * c, y = (sea ? q.y + .1 : H(x, z)) + (run ? Math.abs(Math.sin(m.p)) * .1 : 0) - (kneel ? .28 : 0), a = u.face && !run ? Math.atan2(u.face.z - z, u.face.x - x) : u.f; const j = cnt[s]++;
    M4.makeRotationFromEuler(EU.set(0, -a, run ? -.14 : 0)); M4.setPosition(x, y, z); men[s].setMatrixAt(j, M4); for (const l of [0, 1]) { const w = run ? Math.sin(m.p + l * Math.PI) * .75 : kneel ? (l ? .9 : -.9) : sea ? 1.3 : 0; M5.makeRotationFromEuler(EU.set(0, -a, w)); const b = l ? .12 : -.12; M5.setPosition(x - Math.sin(a) * b, y + .62, z + Math.cos(a) * b); legs[s].setMatrixAt(j * 2 + l, M5); } });
}
function move(dt) {
  carry = clamp(LX() - lastX, -1.5, 1.5); lastX = LX();
  const share = api.share(), want = {1: clamp(Math.round(S.total * share), Math.ceil(S.total * .28), Math.floor(S.total * .72))}; want[-1] = S.total - want[1];
  for (const s of [1, -1]) { const a = act(s), list = s > 0 ? S.blue : S.red; if (a.length < want[s]) { if ((move.t = (move.t || 0) - dt) < 0) { const c = list.map(k => a.filter(u => u.kind === k).length / list.filter(x => x === k).length), min = Math.min(...c), pickK = list[c.indexOf(min)]; unit(s, pickK, 'front'); move.t = .4; } } else if (a.length > want[s] + 1) { const over = u => a.filter(o => o.kind === u.kind).length / list.filter(k => k === u.kind).length; a.reduce((x, y) => over(y) > over(x) ? y : x).role = 'home'; } }
  for (const w of posts) { const a = units.filter(u => u.w === w && u.role === 'wall'), n = clamp(Math.ceil(w.q * api.mid() / PATROL), 1, S.water ? 2 : 3); w.turn += dt * (S.water ? .012 : S.space ? .09 : .2); if (a.length < n && units.length < 50) unit(-w.s, S.patrol(-w.s), 'wall', w); else if (a.length > n) { const u = a[0]; u.w = null; if (w.hit) lose(u, 'Its wall is shrinking'); else u.role = 'home'; } a.forEach((u, i) => u.slot = (S.water ? w.s > 0 ? Math.PI * .8 : -.6 : 0) + w.turn + i / a.length * TAU); }
  cnt = {1: 0, '-1': 0};
  for (const u of [...units]) { if (u.role === 'down') falling(u, dt); else steer(u, dt); if (!units.includes(u)) continue; if (wake && u.k.on !== 'air' && S.sea(u.pos.x, u.pos.z)) track(u, dt, .16, .12); else if (u.tr.length) u.tr.pop(); }
  for (const s of [...shots]) {
    s.t += dt; if (s.t < 0) continue; if (!s.from) { s.from = muzzle(s.a).clone(); s.pos.copy(s.from); const sp = {shell: 34, burst: 62, rocket: 24, missile: 19}[s.type]; s.len = clamp(s.from.distanceTo(s.to ? s.to.pos : s.at) / sp, .12, 2.6); s.up = {shell: .11, burst: .01, rocket: .05, missile: S.space ? rnd(-.3, .5) : .42}[s.type] * s.from.distanceTo(s.to ? s.to.pos : s.at); s.side2 = s.type === 'missile' ? rnd(-5, 5) : 0; emit(s.from, '#ffd28a', s.type === 'burst' ? .5 : 1, s.type === 'burst' ? 1 : 2.4, .12, 1, true); if (s.type !== 'burst' && S.smoke) emit(s.from, '#b9bcc4', .6, 2.2, .8, .45, false, pickOne(SMOKE), .6); if (s.type === 'missile' || s.type === 'rocket') { s.m = new T.Mesh(MODEL('rocket', 1), paint1); s.m.scale.setScalar(s.kill ? 1.1 : .8); scene.add(s.m); } }
    const end = s.to ? t1.copy(s.to.pos).add(s.miss).setY(S.space || s.to.k.on === 'air' ? s.to.pos.y + s.miss.x * .5 : top(s.to.pos.x + s.miss.x, s.to.pos.z + s.miss.z) + (s.kill ? .8 : .1)) : t1.copy(s.at), k = Math.min(1, s.t / s.len), e = s.type === 'missile' ? k * k * .5 + k * .5 : k; t8.copy(s.pos); s.pos.lerpVectors(s.from, end, e); s.pos.y += s.up * 4 * e * (1 - e); s.pos.z += s.side2 * 4 * e * (1 - e); if (s.m) { s.m.position.copy(s.pos); t9.subVectors(s.pos, t8); if (t9.lengthSq() > 1e-6) s.m.quaternion.setFromUnitVectors(t2.set(1, 0, 0), t9.normalize()); if (Math.random() < dt * 40) emit(s.pos, '#ffb050', .9, .3, .12, 1, true); } track(s, dt, s.type === 'burst' ? .008 : s.type === 'shell' ? .012 : .035);
    if (k >= 1) { shots.splice(shots.indexOf(s), 1); if (s.m) { scene.remove(s.m); wisps.push({tr: s.tr, pos: s.pos.clone(), t: 1}); } if (s.kill && units.includes(s.to)) lose(s.to, `${money(s.v)} ${s.side > 0 ? 'buy' : 'sell'}`); else { const sea = S.sea(s.pos.x, s.pos.z), air = s.to && s.to.k.on === 'air'; if (s.type === 'burst') { if (s.at || air || S.space) emit(s.pos, '#ffc27a', .4, 1.1, .2, 1, true); else if (sea) splash(s.pos, .55); else emit(s.pos, '#8d7658', .5, 1.5, .6, .6, false, pickOne(SMOKE), 1.2); } else if (sea && !s.at && !air) splash(s.pos, 1.7); else boom(s.pos, 1.5, !s.at && !air); } }
  }
  for (const b of [...beamsOn]) { b.t += dt; if (b.to && !units.includes(b.to)) { beamsOn.splice(beamsOn.indexOf(b), 1); continue; } if (b.t > b.l) { beamsOn.splice(beamsOn.indexOf(b), 1); if (b.kill) lose(b.to, `${money(b.v)} ${b.side > 0 ? 'buy' : 'sell'}`); } }
  for (const w of posts) if (w.hit && Math.random() < dt * 5) { const q = spot(w, Math.floor(rnd(0, size(w, w.q)))); if (S.smoke) emit(q, Math.random() < .4 ? '#ff8a2a' : '#4a4b54', 1, 3, 1.4, .5, false, pickOne(SMOKE), 1.8); else sparks.push({p: q, v: V(rnd(-5, 5), rnd(0, 6), rnd(-5, 5)), t: .7}); }
  for (const o of smokers) { o.t -= dt; if (Math.random() < dt * 7) emit(o.p, Math.random() < .25 ? '#ff7a20' : '#2f3138', 1, 3.6, 2.4, .5, false, pickOne(SMOKE), 2.2, .5); } smokers = smokers.filter(o => o.t > 0);
  for (const o of later) o[0] -= dt; const go = later.filter(o => o[0] <= 0); later = later.filter(o => o[0] > 0); go.forEach(o => o[1]());
}

/* ---------- drawing ---------- */
let relT = 0, scT2 = 0;
function paint(dt) {
  gu.t.value += dt; gu.push.value += ((api.share() - .5) * 2 - gu.push.value) * Math.min(1, dt * 2); gu.f.value = front.position.x = LX(); glow *= Math.pow(.012, dt); flash.intensity = glow * 260; gu.fx.value.z = glow * .7;
  if (S.land && (relT -= dt || .016) < 0) { relT = .25; if (S.relief || !relT0) { relT0 = true; relief(); } } if (spin) spin.rotation.y += dt * GEOW; beachGear.position.x = gu.f.value;
  for (const m of flags) { const x = m.position.x, z = m.position.z; if (m.fleet) m.position.x += (Math.min(-38, LX() - 31) - x) * Math.min(1, dt * .25); m.position.y = W(x, z) * (m.buoy ? 1 : .35) - (m.buoy ? .1 : .15); m.rotation.z = Math.sin(gu.t.value * .8 + x) * (m.buoy ? .16 : .012); m.rotation.x = Math.sin(gu.t.value * .6 + z) * (m.buoy ? .14 : .01); }
  let n = 0; cnt = {1: 0, '-1': 0}; for (const u of units) { pose(u, dt); if (u.men) soldiers(u, dt); if (!S.space && n < 90 && !(u.k.on === 'sea') && !(u.men)) { const q = u.pos, h = top(q.x, q.z), air = u.k.on === 'air'; QT.setFromAxisAngle(UP, -u.f); M4.compose(t1.set(q.x + (q.y - h) * .1, h + (air ? .35 : .22), q.z), QT, t2.set(air ? 6 : 5.6, 1, air ? 3.4 : 3.6)); shade.setMatrixAt(n++, M4); } if (u.k.on === 'air' && u.role !== 'down') fine.add(u.pos, t1.set(u.pos.x, top(u.pos.x, u.pos.z), u.pos.z), .1, .12, .15); if (S.space && u.k.on === 'space' && u.role !== 'down') fine.add(u.pos, t1.set(u.pos.x, FLOOR + depthAt(u.pos.x) * 2.4, u.pos.z), .12, .16, .24); }
  shade.count = n; shade.instanceMatrix.needsUpdate = true; for (const s of [1, -1]) if (men[s]) { men[s].count = cnt[s]; legs[s].count = cnt[s] * 2; men[s].instanceMatrix.needsUpdate = legs[s].instanceMatrix.needsUpdate = true; }
  if (wake) { for (const u of units) if (u.tr.length > 2) { const big = u.k.r > 4; t0.copy(u.pos).setY(.12); strip(wake, u.tr, t0, big ? .55 : .32, CF, Math.min(.55, .1 + u.sp * .075), big ? 3.4 : 4.2, true); } for (const u of units) for (const p of u.tr) p.y = W(p.x, p.z) + .09; flush(wake); }
  for (const s of shots) if (s.from) { if (s.m) strip(smoke, s.tr, s.pos, s.kill ? .2 : .13, CW, .7, 1.8); else strip(hot, s.tr, s.pos, s.type === 'shell' ? .2 : .1, s.type === 'shell' ? CHOT : s.side > 0 ? CB : CR, 1); }
  wisps = wisps.filter(o => (o.t -= dt * 1.1) > 0); for (const o of wisps) strip(smoke, o.tr, o.pos, .18, S.space ? CBK : CW, .5 * o.t, 1.6 + (1 - o.t) * 2);
  for (const b of beamsOn) if (b.t > 0) { const q = muzzle(b.a), e = b.to ? b.to.pos : b.at, c = b.side > 0 ? CB : CR, al = Math.sin(Math.PI * Math.min(1, b.t / b.l)), pts = b.pts || (b.pts = Array.from({length: TN}, () => V())); pts.forEach((p, i) => p.lerpVectors(q, e, (i + 1) / TN)); strip(hot, pts, q, b.kill ? .34 : .15, c, al * .75, .01, false, true); strip(hot, pts, q, b.kill ? .1 : .05, CW, al, .01, false, true); for (let i = 0; i < 3; i++) { const k = (b.t * 1.8 + i / 3) % 1; if (Math.random() < dt * 24) emit(t0.lerpVectors(q, e, k), b.side > 0 ? '#8cc4ff' : '#ff8a80', .5, 1.5, .22, .9, true, hoop); } if (Math.random() < dt * 22) emit(around(e, 1), b.side > 0 ? '#9fd0ff' : '#ff9a90', .4, 1.5, .25, 1, true); }
  flush(hot); flush(smoke);
  sparks = sparks.filter(o => { o.t -= dt; if (!S.space) o.v.y -= 13 * dt; o.p.addScaledVector(o.v, dt); if (!S.space && !o.wet && o.v.y < 0 && o.p.y < .15) { const h = top(o.p.x, o.p.z); if (o.p.y < h + .05) { o.p.y = h + .06; o.v.y *= -.38; o.v.x *= .6; o.v.z *= .6; } } const k = Math.min(1, o.t * 2); t1.copy(o.p).addScaledVector(o.v, -.045); if (o.wet) fine.add(o.p, t1, k * .6, k * .7, k * .78); else fine.add(o.p, t1, k, k * .62, k * .2); return o.t > 0; }); fine.end();
  let b = 0; const put = (q, s, c, r) => { if (b >= BN) return; QT.setFromAxisAngle(t3.set(.5, .7, .5).normalize(), r); M4.compose(q, QT, t2.set(s, s, s)); blocks.setMatrixAt(b, M4); blocks.setColorAt(b++, CO.set(c)); };
  for (const w of posts) { w.show = Math.min(1, w.show + dt * 1.1); for (let i = 0, m = size(w, w.q); i < m; i++) { const q = spot(w, i), k = clamp(w.show * 1.6 - i / m * .6, 0, 1); q.y += (1 - k) * (1 - k) * 14; if (k > 0) put(q, 1, col(w.s), 0); } const o = forts.get(w); if (!o || o.sea !== wet(w)) { if (o) { scene.remove(o.g); } forts.set(w, fort(w)); } }
  for (const [w, o] of forts) { const on = posts.includes(w); o.k = clamp(o.k + (on ? dt * 2.2 : -dt * (o.smash ? .5 : 1.6)), 0, 1); const x = X(w.b); if (o.smash && o.sea) { o.g.position.y -= dt * 1.6; o.g.rotation.z += dt * .09 * w.s; } else { o.g.scale.setScalar(Math.max(.01, on ? o.k : o.k)); o.g.position.set(x, S.space ? 5 : o.sea ? top(x, w.z) : PAD - .02, w.z); if (o.sea) o.g.rotation.z = Math.sin(gu.t.value * .7 + x) * .012; } o.ring.material.opacity = on && w.hit ? .45 + .4 * Math.sin(gu.t.value * 9) : 0; if (!on && o.k <= 0) { scene.remove(o.g); o.ring.material.dispose(); forts.delete(w); } }
  bits = bits.filter(o => { o.t += dt; if (o.how === 1) { if (!S.space) { o.v.y -= 24 * dt; const sea = S.sea(o.p.x, o.p.z), h = top(o.p.x, o.p.z) + .4; if (o.p.y < h && o.v.y < 0) { if (sea) { if (!o.in) { o.in = true; if (Math.random() < .5) splash(o.p.clone().setY(.2), .8); } o.v.set(o.v.x * .9, 0, o.v.z * .9); o.p.y = h - .5; o.r *= .9; } else { o.p.y = h; o.v.y *= -.35; o.v.x *= .6; o.v.z *= .6; o.r *= .5; } } } if (S.smoke && o.t < 1 && Math.random() < dt * 5) emit(o.p, '#ff8a2a', .6, 1.2, .4, .7, true, FIRE[0]); } o.p.addScaledVector(o.v, dt); put(o.p, Math.max(0, 1 - o.t / 2.8) ** .6 * o.s, o.c, o.how === 1 ? o.t * o.r : 0); return o.t < 2.8; });
  blocks.count = b; blocks.instanceMatrix.needsUpdate = true; if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
  for (const o of puffs) if (o.t < 1) { o.t += dt / o.l; const k = Math.min(1, o.t); o.s.position.addScaledVector(o.v, dt); o.v.multiplyScalar(1 - Math.min(.9, dt * 1.2)); if (S.smoke) { const p = o.s.position, c = gu.t.value * .5; o.v.x += (Math.sin(p.y * .9 + c) + Math.cos(p.z * .7 - c) * .6 + .5) * dt * .9; o.v.z += (Math.cos(p.x * .8 + c) - Math.sin(p.y * .6)) * dt * .7; } o.s.material.rotation += o.sp * dt; o.s.scale.setScalar(o.a + (o.b - o.a) * Math.sqrt(k)); o.s.material.opacity = o.o * (1 - k) * Math.min(1, k * 12 + .4); if (o.t >= 1) o.s.visible = false; }
}
let relT0 = false;

/* ---------- camera, labels, overhead view and the words under the battle ---------- */
let mode = 'wide', cx = 0, sway = 0; const eye = V(0, 60, 90), look = V();
function camera(dt, snap) {
  const {W: w, H: h, az, pitch} = api.view(), asp = w / h, fov = mode === 'chase' ? 52 : 40; if (cam.aspect !== asp || cam.fov !== fov) { cam.aspect = asp; cam.fov = fov; cam.updateProjectionMatrix(); }
  const slim = asp < 1.05, wide = slim ? 27 : 54, tan = Math.tan(fov * Math.PI / 360), dist = wide / (tan * asp); cx += ((slim ? clamp(LX(), -30, 30) : 0) - cx) * Math.min(1, dt * 2 + (snap ? 1 : 0)); if (!paused && !still) sway += dt * .12; let k = Math.min(1, dt * (mode === 'chase' ? 3.2 : 4)); const e = t1, l = t2;
  if (mode === 'chase') {
    if (!seen || seen.role === 'home' || (seen.role === 'down' && seen.fall > 4)) { seen = pickOne(units.filter(u => u.role === 'front' && (u.k.on === 'orbit' || Math.abs(u.pos.x - LX()) < 30))) || null; snap = snap || eye.y > 30; }
    if (seen) { const r = Math.max(5.2, seen.k.r * 1.9) * (slim ? 1.25 : 1), orb = seen.k.on === 'orbit', air = seen.k.on === 'air' || seen.k.on === 'space'; if (orb) { const cis = seen.k.zone === 'Cislunar', R = seen.k.r * seen.k.scale * 2.6 + 2; e.copy(seen.pos).addScaledVector(seen.up, R * (cis ? 1.2 : .8)).addScaledVector(seen.d, cis ? 0 : -R * 1.1); e.addScaledVector(t3.set(-.8, .5, .38), R * .9); l.copy(seen.pos).lerp(EC, cis ? .1 : .07); } else { t9.set(seen.side, 0, 0).lerp(seen.d, .35).normalize(); e.copy(seen.pos).addScaledVector(t9, -r * 1.55); e.z += r * .55; e.y = Math.max(top(e.x, e.z) + 1.5, seen.pos.y + (S.space ? r * .85 : air ? r * .5 : r * .62)); l.copy(seen.pos).addScaledVector(t9, r * 1.6); for (const w of posts) { const d = Math.hypot(e.x - X(w.b), e.z - w.z); if (d < 10) e.y = Math.max(e.y, deckY(w) + Math.ceil(size(w, w.q) / 9) * 1.54 + 3.2 * sm(10, 6, d)); } l.y = seen.pos.y + (S.space ? -2.5 : air ? -1.2 : 1); } } else { e.copy(eye); l.copy(look); }
  } else if (mode === 'top') { const d = Math.max(dist, 32 / tan); e.set(cx, d, 1); l.set(cx, 0, 0); }
  else { const d = Math.max(dist, slim ? 0 : 62), a = az + Math.sin(sway) * .1, p = Math.max(.1, pitch - .07); e.set(cx + Math.sin(a) * Math.cos(p) * d, Math.sin(p) * d + 3, Math.cos(a) * Math.cos(p) * d); l.set(cx, slim ? 2 : S.space ? 3.5 : -2, 0); if (S.space) e.y -= 5; }
  if (snap) k = 1; eye.lerp(e, k); look.lerp(l, k); cam.position.copy(eye); if (shake > .02) { cam.position.add(t3.set(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(shake * .6)); shake *= Math.pow(.03, dt); } cam.lookAt(look); cam.updateMatrixWorld(); for (const u of units) u.g.visible = mode !== 'chase' || u === seen || u.pos.distanceTo(eye) > u.k.r + 1.6; sky.position.copy(cam.position); gu.a.value = mode === 'chase' ? .32 : 1;
}
let mk = [], mkFor = '', pops = []; const wt = new Map();
function tag(html, cls) { const d = document.createElement('div'); d.className = 'bj-tag ' + (cls || ''); d.innerHTML = html; (api.tags || $('btTags')).append(d); return d; }
let taken = [];
function put(d, x, y, z, low, stack) { const {W: w, H: h} = api.view(); t1.set(x, y, z).project(cam); const m = d.w || (d.w = d.offsetWidth / 2), a = (t1.x + 1) / 2 * w, b0 = (1 - t1.y) / 2 * h; let b = b0; if (stack) { const e = d.h || (d.h = d.offsetHeight); for (let i = 0; i < 3; i++) for (const q of taken) if (Math.abs(q[0] - a) < q[2] + m + 4 && b < q[1] + q[3] + 4 && b + e + 4 > q[1]) b = q[1] + q[3] + 4; taken.push([a, b, m, e]); } const ok = t1.z < 1 && a > -m && a < w + m && b > (w < 700 ? 150 : 104) && b < h - (innerWidth > 900 ? low || 100 : 30); d.style.visibility = ok ? 'visible' : 'hidden'; if (ok) d.style.transform = `translate(${clamp(a, m + 6, w - m - 6)}px,${b}px) translate(-50%,0)`; }
function pop(q, a, b, c) { if (!labels.on || pops.length > 2 || (mode === 'chase' && (!seen || seen.pos.distanceTo(q) > 45))) return; const near = pops.filter(o => o.p.distanceTo(q) < 22).length, d = tag(`<b>${a[0].toUpperCase() + a.slice(1)}</b>${b}`, 'bj-pop'); d.style.setProperty('--c', c); pops.push({d, p: q.clone().add(t9.set(0, near * 6, 0)), t: 0}); }
function labels(dt) {
  labels.on = !document.hidden; const key = api.center() + '/' + api.step(), at = b => usd(b * api.step()), hide = mode === 'chase' || api.over(), y = FLOOR + .6;
  if (key !== mkFor) { mkFor = key; mk.forEach(m => m.d.remove()); mk = [-18, -12, -6, 6, 12, 18].map(s => ({s, d: tag(at(api.center() + s), 'bj-mark')})).concat([[1, 'Blue wins', BLUE], [-1, 'Red wins', RED]].map(([s, t, c]) => ({s: s * HALF, d: tag(`<b style="color:${c}">${t}</b>${at(api.center() + s * HALF)}`)}))); }
  for (const m of mk) { put(m.d, m.s * K, y, 24); if (hide || Math.abs(m.s - api.pos()) < 3.2 || posts.some(w => w.z > 5 && Math.abs(X(w.b) - m.s * K) < 9) || (api.view().W < 760 && Math.abs(m.s) === 12)) m.d.style.visibility = 'hidden'; }
  for (const o of names) { const [n, pts, c] = o; if (!o.d) { o.d = tag(n, 'bj-mark'); o.d.style.color = c; } const q = pts[{LEO: 25, MEO: 30, HEO: 112, GEO: 196, Cislunar: 55}[n]]; put(o.d, q.x, q.y + .6, q.z, 90); if (mode === 'chase' || api.over() || !syms || (api.view().W < 700 && n !== 'GEO' && n !== 'LEO')) o.d.style.visibility = 'hidden'; }
  if (!labels.p) labels.p = tag('', 'bj-price'); const pt = 'Price ' + usd(api.mid()); if (labels.p.t !== pt) { labels.p.textContent = labels.p.t = pt; labels.p.w = 0; } put(labels.p, LX(), y, 26, 70); if (hide) labels.p.style.visibility = 'hidden';
  for (const [w, d] of wt) if (!posts.includes(w)) { d.remove(); wt.delete(w); }
  taken = []; for (const w of [...posts].sort((a, b) => a.z - b.z)) { let d = wt.get(w); if (!d) { wt.set(w, d = tag('', 'bj-wall')); d.style.setProperty('--c', col(w.s)); } const t = `<b>${api.view().W < 700 ? '' : w.s > 0 ? 'Sell wall, ' : 'Buy wall, '}${btcT(w.q)} BTC</b><i><u style="width:${Math.round(Math.min(1, w.q / w.peak) * 100)}%"></u></i>${w.hit ? '<em>Under attack</em>' : at(w.b)}`; if (d.t !== t) { d.t = t; d.innerHTML = t; d.w = 0; } put(d, X(w.b), S.space ? 2 : 0, w.z + 4.4, 0, true); if (hide) d.style.visibility = 'hidden'; }
  pops = pops.filter(o => { o.t += dt; o.d.style.opacity = Math.min(1, (2.6 - o.t) * 2); put(o.d, o.p.x, o.p.y + 4 + o.t * 1.3, o.p.z, 110); if (o.t > 2.6) o.d.remove(); return o.t <= 2.6; });
}
const sc = $('bjScope'), sg = sc && sc.getContext('2d'); let scT = 0, sweep = 0;
function scope(dt) {                         // the overhead picture in the corner: same symbols, no perspective
  if (!sg || !sc.offsetParent) return; sweep += dt * .5; if ((scT -= dt) > 0) return; scT = .08; const d = Math.min(2, devicePixelRatio || 1), w = sc.clientWidth, h = sc.clientHeight; if (sc.width !== Math.round(w * d)) { sc.width = Math.round(w * d); sc.height = Math.round(h * d); } sg.setTransform(d, 0, 0, d, 0, 0);
  const x = v => w / 2 + v / 54 * w / 2, y = v => h / 2 + v / 24 * h / 2, f = x(LX()); sg.fillStyle = '#0c2036'; sg.fillRect(0, 0, f, h); sg.fillStyle = '#2d1214'; sg.fillRect(f, 0, w - f, h);
  if (S.beach) { sg.fillStyle = '#d9c08a2e'; sg.beginPath(); sg.moveTo(w, 0); for (let z = -24; z <= 24; z += 2) sg.lineTo(x(tide(z)), y(z)); sg.lineTo(w, h); sg.fill(); }
  sg.strokeStyle = '#ffffff16'; sg.lineWidth = 1; sg.beginPath(); for (let i = -48; i <= 48; i += 12) { sg.moveTo(x(i), 0); sg.lineTo(x(i), h); } for (let i = -12; i <= 12; i += 12) { sg.moveTo(0, y(i)); sg.lineTo(w, y(i)); } sg.stroke();
  if (!still) { const s = (sweep % 1.2) / 1.2 * w, l = sg.createLinearGradient(s - 50, 0, s, 0); l.addColorStop(0, '#ffffff00'); l.addColorStop(1, '#ffffff1c'); sg.fillStyle = l; sg.fillRect(s - 50, 0, 50, h); }
  for (const p of posts) { const k = 4 + size(p, p.q) / 36 * 6; sg.fillStyle = col(p.s); sg.fillRect(x(X(p.b)) - k, y(p.z) - k, k * 2, k * 2); if (p.hit) { sg.strokeStyle = OR; sg.lineWidth = 2; sg.strokeRect(x(X(p.b)) - k - 3, y(p.z) - k - 3, k * 2 + 6, k * 2 + 6); } }
  sg.strokeStyle = OR; sg.lineWidth = 2.5; sg.beginPath(); sg.moveTo(f, 0); sg.lineTo(f, h); sg.stroke(); sg.lineCap = sg.lineJoin = 'round'; sg.lineWidth = 2; for (const j of units) { if (j.role === 'down' || j.k.on === 'orbit' && Math.abs(j.pos.z) > 23) continue; const a = x(j.pos.x), b = y(j.pos.z); sg.strokeStyle = j.side > 0 ? '#9ccbff' : '#ff9a94'; sg.beginPath(); if (j.side > 0) { sg.moveTo(a - 4, b + 4); sg.lineTo(a - 4, b); sg.arc(a, b, 4, Math.PI, 0); sg.lineTo(a + 4, b + 4); } else { sg.moveTo(a - 4.5, b + 4); sg.lineTo(a, b - 4.5); sg.lineTo(a + 4.5, b + 4); } sg.stroke(); }
  sg.fillStyle = '#fff3d6'; for (const s of shots) if (s.from) sg.fillRect(x(s.pos.x) - 1, y(s.pos.z) - 1, 2.5, 2.5);
}
let zone = null;
function words() {
  const p = api.pos(), st = api.step(), at = b => usd(b * st), f = Math.round(api.share() * 100), dir = f >= 50 ? 1 : -1, won = api.wins(), lead = won[0] - won[1];
  const force = s => { const a = posts.filter(w => w.s === s); if (!a.length) return 'No large walls standing nearby.'; const m = a.reduce((x, y) => y.q > x.q ? y : x); return `${a.length} big wall${a.length > 1 ? 's' : ''} holding ${btcT(a.reduce((x, y) => x + y.q, 0))} BTC. ${a.length > 1 ? 'The biggest is ' + btcT(m.q) + ' BTC at' : 'It’s at'} ${at(m.b)}.`; };
  const k = posts.filter(w => w.s === dir).sort((a, b) => Math.abs(X(a.b) - p * K) - Math.abs(X(b.b) - p * K))[0], left = s => usd(Math.max(0, s * ((api.center() + s * HALF) * st - api.mid())));
  $('bjSit').innerHTML = [['Score', !api.day() ? `Blue ${won[0]}, Red ${won[1]} this visit.` : lead ? `${team(lead)} leads the last 24 hours, ${Math.max(...won)} rounds to ${Math.min(...won)}.` : `Tied at ${won[0]} rounds each over the last 24 hours.`], ['Blue', force(-1), 'bl'], ['Red', force(1), 'rd'], ['Next wall', k ? `${team(dir)} faces ${btcT(k.q)} BTC at ${at(k.b)}, ${usd(Math.max(1, Math.abs(k.b * st - api.mid())))} away.` : `Nothing big on show between ${team(dir)} and ${at(api.center() + dir * HALF)}.`], ['To win', `Blue needs ${left(1)} more, Red needs ${left(-1)}. ${team(dir)} has ${dir > 0 ? f : 100 - f}% of the last minute’s trading.`], ['Out of action', `Blue ${down[0]}, Red ${down[1]} this round.`]].map(x => `<div><dt class="${x[2] || ''}">${x[0]}</dt><dd>${x[1]}</dd></div>`).join('');
  $('bjWalls').innerHTML = [...posts].sort((a, b) => b.b - a.b).map(w => `<tr style="--c:${col(w.s)}"><td><b>${team(-w.s)}</b></td><td>${at(w.b)}</td><td>${btcT(w.q)}<div><i style="width:${Math.min(100, w.q / w.peak * 100)}%"></i></div></td><td>${w.hit ? 'Under attack' : 'Holding'}</td></tr>`).join('') || '<tr><td colspan="4">No big walls near the price right now</td></tr>';
  const M = [-18, -12, -6, 6, 12, 18], id = api.center() + '/' + st; if (!zone || zone.id !== id) zone = {id, z: M.filter(m => p > m).length}; let z = zone.z; if (z < 6 && p > M[z] + .5) z++; else if (z > 0 && p < M[z - 1] - .5) z--;
  if (z !== zone.z && !api.over()) { const up = z > zone.z; api.log(`${up ? 'Blue' : 'Red'} gains ground`, `Price ${up ? 'above' : 'below'} ${at(api.center() + M[up ? zone.z : zone.z - 1])}`, up ? BLUE : RED); zone.z = z; }
}
/* ---------- slow devices: time real frames and give up the costly parts one step at a time ---------- */
const TIERS = [[1, true, true], [.8, true, true], [.68, false, true], [.6, false, false]]; let tier = 0, gaps = [], skip = 12, lastF = 0;
function quality(n) { tier = clamp(n, 0, TIERS.length - 1); const [s, v, sh] = TIERS[tier]; if (film) film.quality(s, v); if (!lite) sun.castShadow = sh; gaps = []; skip = 12; try { sessionStorage.setItem('bw-battle-force-tier', tier); } catch (e) {} }
function pace() { const t = performance.now(), g = t - lastF; lastF = t; if (g > 1500 || document.hidden) return; if (skip > 0) { skip--; return; } gaps.push(g); if (gaps.length < 80 && gaps.reduce((a, b) => a + b, 0) < 3500) return; const a = [...gaps].sort((x, y) => x - y)[gaps.length >> 1]; gaps = []; if (a > 27 && tier < TIERS.length - 1) quality(tier + 1); }
let wT = 0, first = true; const film = ren ? CINE.post(ren, {lite, sun, ...S.look}) : null; if (film && S.space) film.glow.set(-95, 60, 45).multiplyScalar(6); try { const v = parseInt(sessionStorage.getItem('bw-battle-force-tier'), 10); if (v) quality(v); } catch (e) {}
return {
  scene, cam, render(r) { pace(); film ? film.render(scene, cam, gu.t.value, gu.fx.value) : r.render(scene, cam); }, quality, trade, liq, units: () => units, down: () => down,
  symbols() { syms = !syms; if (paused) paint(0); return syms; },
  frame(dt, real) {                          // dt slows down for big moments, real doesn't
    sync(real); if (first) { first = false; camera(1, true); slow = LX(); lastX = LX(); for (let i = 0; i < 420; i++) { move(.06); if (i % 5 === 0) paint(.06); } down = [0, 0]; }
    if (!paused) move(dt); paint(paused ? 0 : dt); camera(real); labels(real); scope(real); if ((wT -= real) < 0) { wT = 1; words(); }
  },
  wallEnd(w, smashed) { const o = posts.find(o => o.b === w.b && o.s === w.side); if (o) { o.peak = w.peak; leave(o, smashed ? 1 : 2); } },
  round() { down = [0, 0]; for (const u of units) u.marked = false; }, open() { opened = clock; wT = 0; for (const [, d] of wt) d.w = 0; mk.forEach(m => m.d.w = 0); if (labels.p) labels.p.w = 0; },
  view(m) { mode = m === 'front' ? 'chase' : m; seen = null; camera(.01, true); }, pause(x) { return paused = x === undefined ? !paused : x; },
  at(b) { const {W: w, H: h} = api.view(), o = posts.find(o => o.b === b); t1.set(X(b), 9, o ? o.z : 0).project(cam); return [(t1.x + 1) / 2 * w, (1 - t1.y) / 2 * h]; },
  close() { if (film) film.close(); if (ENV) ENV.dispose(); if (sun.shadow.map) sun.shadow.map.dispose(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material) [].concat(o.material).forEach(m => { for (const k of ['map', 'alphaMap', 'emissiveMap']) if (m[k]) m[k].dispose(); m.dispose(); }); }); }
};
};
