// Battle of the Blocks, "Blue vs Red" view (battle.html#jets): the same live battle as js/battle.js, drawn as an air battle.
// battle.js owns the feeds, rounds, walls and calls. It loads this file when the view is first picked and passes in `api`.
// What means what: jets in the dogfight = share of the last minute's trading. Missiles = trades of $1,000 or more; $10,000 or more
// brings a jet down. Stacks = the biggest walls battle.js has spotted, one block per $100,000, one patrol jet per $750,000.
// Ground height = bitcoin waiting at each price. Ground blasts = liquidations. Flight paths, flares and flak are only for show.
// Everything is drawn in code: no models or images to load. Blue and Red also differ by shape, for anyone who can't tell the colors apart.
window.BWJets = api => {
const T = window.THREE, {HALF, still, usd, btcT} = api, SHOT = 1000, KILL = 1e4, BLOCK = 1e5, PATROL = 7.5e5;
const $ = i => document.getElementById(i), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pickOne = a => a[Math.floor(Math.random() * a.length)];
const BLUE = '#6bb0ff', RED = '#ff6b6b', OR = '#f7931a', GH = '#c3c9ea', col = s => s > 0 ? RED : BLUE, team = s => s > 0 ? 'Blue' : 'Red', wn = s => s > 0 ? 'sell wall' : 'buy wall';
let paused = still, down = [0, 0], posts = [];        // posts: the walls on show, {b, s, z, q, peak, show, hit}. s: 1 = sellers, -1 = buyers
const X = b => (b - api.center() + .5) * K, size = (w, q) => clamp(Math.round(q * api.mid() / BLOCK), 1, 36);

/* ---------- which walls to show: the three biggest on each side, matched by price so a new round keeps them standing ---------- */
let opened = 0, clock = 0;
const DEPTH = new Float32Array(HALF * 2);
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

/* ---------- scene, light and sky ---------- */
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), K = 2, UP = V(0, 1, 0), lite = matchMedia('(pointer:coarse)').matches;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .5, 700), SUN = V(-.55, .62, .5).normalize(); scene.background = new T.Color('#0a0d15'); scene.fog = new T.Fog('#141a26', 120, 330);
scene.add(new T.HemisphereLight('#cfe0ff', '#4a4038', 1.5)); const sun = new T.DirectionalLight('#ffe9cf', 3); sun.position.copy(SUN).multiplyScalar(100); scene.add(sun);
const flash = new T.PointLight('#ff9a3c', 0, 60, 1.4); scene.add(flash);
const NOISE = 'float r1(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}float n1(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(r1(i),r1(i+vec2(1,0)),u.x),mix(r1(i+vec2(0,1)),r1(i+vec2(1,1)),u.x),u.y);}';
const sky = new T.Mesh(new T.SphereGeometry(420, 32, 16), new T.ShaderMaterial({side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: NOISE + `varying vec3 d;void main(){vec3 n=normalize(d);float y=max(n.y,0.);vec3 hz=mix(vec3(.06,.13,.24),vec3(.22,.085,.075),smoothstep(-.7,.7,n.x));vec3 c=mix(hz,vec3(.025,.035,.075),pow(min(y*1.9,1.),.55));c+=vec3(.5,.27,.1)*pow(1.-min(y*3.,1.),5.)*.35;float cl=n1(n.xz/(y+.12)*2.2)*.6+n1(n.xz/(y+.12)*5.)*.4;c+=vec3(.16,.15,.17)*smoothstep(.5,.85,cl)*smoothstep(.02,.2,y);vec2 g=floor(n.xz/(y+.4)*150.);c+=step(.9965,r1(g))*smoothstep(.25,.6,y)*.6;gl_FragColor=vec4(c,1.);}`}));
scene.add(sky);

/* ---------- terrain: height is the live order book, laid over fixed hills. H() gives the ground height anywhere ---------- */
const TW = 210, TD = 134, TZ = -17, GX = lite ? 97 : 141, GZ = lite ? 65 : 91, base = new Float32Array(GX * GZ), rough = new Float32Array(GX * GZ), hgt = new Float32Array(GX * GZ), half = new Uint16Array(GX * GZ);
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }, vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - w) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * w; };
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
  const x = (i / (GX - 1) - .5) * TW, z = (j / (GZ - 1) - .5) * TD + TZ, ridge = 1 - Math.abs(vn(x * .045 + 3, z * .05 + 9) * 2 - 1), fine = vn(x * .16, z * .16) * .6 + vn(x * .37 + 5, z * .37) * .4, back = sm(26, 62, -z) , wide = sm(62, 98, Math.abs(x)) * .6;
  const river = Math.abs(z + 1 + Math.sin(x * .07) * 9 + Math.sin(x * .19 + 2) * 2.5), cut = 1 - sm(1.2, 5.5, river);
  base[j * GX + i] = (ridge * ridge * 2.3 + fine * 1.5) * (1 + (back * 1.5 + wide * 1.8) * (.55 + ridge)) * (1 - cut * .92) + .25 * (1 - cut) - cut * .25; rough[j * GX + i] = (.35 + .9 * fine) * (1 - cut);
}
const hTex = new T.DataTexture(half, GX, GZ, T.RedFormat, T.HalfFloatType); hTex.minFilter = hTex.magFilter = T.LinearFilter; hTex.needsUpdate = true;
function H(x, z) { const u = clamp((x / TW + .5) * (GX - 1), 0, GX - 1.001), v = clamp(((z - TZ) / TD + .5) * (GZ - 1), 0, GZ - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, n = j * GX + i; return (hgt[n] * (1 - a) + hgt[n + 1] * a) * (1 - b) + (hgt[n + GX] * (1 - a) + hgt[n + GX + 1] * a) * b; }
const PAD = .75;                      // the height every base stands at
function relief() {
  for (let j = 0; j < GZ; j++) { const z = (j / (GZ - 1) - .5) * TD + TZ, inz = 1 - sm(20, 34, Math.abs(z)); for (let i = 0; i < GX; i++) {
    const n = j * GX + i, x = (i / (GX - 1) - .5) * TW; let h = base[n]; const u = x / K + HALF - .5; if (inz > 0 && u > -1 && u < HALF * 2) { const k = Math.floor(u), f = u - k, a = DEPTH[k] || 0, b = DEPTH[k + 1] || 0; h += (a + (b - a) * f * f * (3 - 2 * f)) * 3.6 * rough[n] * inz; }
    for (const w of posts) { const dx = x - X(w.b), dz = z - w.z, q = dx * dx + dz * dz; if (q < 100) { const k = 1 - sm(5.6, 9.6, Math.sqrt(q)); h += (PAD - .2 - h) * k; } }
    hgt[n] = h; half[n] = T.DataUtils.toHalfFloat(h); } }
  hTex.needsUpdate = true;
}
const gu = {hm: {value: hTex}, f: {value: 0}, t: {value: 0}, push: {value: 0}, sun: {value: SUN}, fx: {value: new T.Vector4()}, px: {value: new T.Vector2(TW / (GX - 1), TD / (GZ - 1))}};
const ground = new T.ShaderMaterial({transparent: true, uniforms: gu, vertexShader: `uniform sampler2D hm;varying vec2 q,uvh;varying float hh;void main(){vec4 w=modelMatrix*vec4(position,1.);uvh=(uv*vec2(${GX - 1}.,${GZ - 1}.)+.5)/vec2(${GX}.,${GZ}.);hh=texture2D(hm,uvh).r;w.y+=hh;q=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: NOISE + `
uniform sampler2D hm;uniform float f,t,push;uniform vec3 sun;uniform vec4 fx;uniform vec2 px;varying vec2 q,uvh;varying float hh;
void main(){vec2 e=vec2(${(1 / GX).toFixed(6)},${(1 / GZ).toFixed(6)});float l=texture2D(hm,uvh-vec2(e.x,0.)).r,r=texture2D(hm,uvh+vec2(e.x,0.)).r,d=texture2D(hm,uvh-vec2(0.,e.y)).r,u=texture2D(hm,uvh+vec2(0.,e.y)).r;
float a=n1(q*1.3),b=n1(q*3.7+4.),c=n1(q*.35+9.);vec3 n=normalize(vec3((l-r)/(2.*px.x)*1.5+(a-.5)*.3,1.,(d-u)/(2.*px.y)*1.5+(b-.5)*.25));
float s=smoothstep(-.5,.5,q.x-f),el=clamp(hh/6.5,0.,1.),sl=1.-n.y;
vec3 lo=mix(vec3(.035,.085,.14),vec3(.125,.06,.05),s),mi=mix(vec3(.065,.145,.225),vec3(.22,.105,.08),s),hi=mix(vec3(.24,.34,.45),vec3(.40,.25,.20),s),ro=mix(vec3(.06,.09,.13),vec3(.12,.07,.065),s);
vec3 o=mix(lo,mi,smoothstep(.02,.42,el+(c-.5)*.18));o=mix(o,ro,smoothstep(.1,.38,sl)*.75);o=mix(o,hi,smoothstep(.5,.85,el+(a-.5)*.2));o*=.78+.34*a*b+.2*c;
vec2 fl=abs(fract(q/vec2(6.,4.5)+floor(q.y/4.5)*.37)-.5);float farm=step(.5,r1(floor(q/vec2(6.,4.5)+vec2(floor(q.y/4.5)*.37,0.))))*(1.-smoothstep(.1,.22,el))*(1.-smoothstep(.03,.12,sl));o=mix(o,o*1.35+mix(vec3(.0,.03,.02),vec3(.04,.02,.0),s),farm*.6*step(max(fl.x,fl.y),.46));
float li=max(dot(n,sun),0.);o*=.42+li*1.25;
float w=1.-smoothstep(.06,.16,hh);if(w>0.){float rp=n1(q*vec2(1.6,3.)+vec2(t*.5,t*.2));vec3 wa=mix(vec3(.03,.10,.19),vec3(.09,.05,.07),s)+vec3(.75,.7,.6)*pow(rp,7.)*.7;o=mix(o,wa,w);}
vec3 tk=mix(vec3(.45,.72,1.),vec3(1.,.47,.42),s);float k=hh*1.55,cw=fwidth(k);o+=tk*(1.-smoothstep(0.,1.3,abs(fract(k-.5)-.5)/max(cw,.001)))*.13*(1.-w)*smoothstep(.9,.3,cw);
vec2 g=abs(fract(q/12.-.5)-.5)/fwidth(q/12.);o+=tk*(1.-min(min(g.x,g.y),1.))*.10;
float x=q.x-f,m=abs(push),ps=sign(push),zf=abs(fract(q.y/9.)-.5)*9.,bk=-x*ps;float ch=fract((bk+zf*.9)/5.+t*(.25+m*.8));float on=smoothstep(.0,.06,ch)*(1.-smoothstep(.2,.26,ch))*smoothstep(1.,2.5,bk)*(1.-smoothstep(9.,17.,bk))*(1.-smoothstep(20.,25.,abs(q.y)))*step(zf,3.);o+=(ps>0.?vec3(.35,.65,1.):vec3(1.,.36,.33))*on*(.12+m*.55);
o+=vec3(1.,.55,.12)*(exp(-abs(x)*.55)*.5+exp(-abs(x)*3.)*.7)*step(abs(q.y),29.);
vec2 fd=q-fx.xy;o+=vec3(1.,.5,.16)*fx.z*exp(-dot(fd,fd)/fx.w);
float dst=length(q-vec2(0.,-8.));o=mix(o,mix(vec3(.045,.085,.15),vec3(.13,.065,.06),s),smoothstep(38.,84.,dst)*.88);
gl_FragColor=vec4(o,smoothstep(104.,86.,abs(q.x))*smoothstep(49.,38.,q.y)*smoothstep(-83.,-62.,q.y));}`});
{ const g = new T.PlaneGeometry(TW, TD, GX - 1, GZ - 1); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); const m = new T.Mesh(g, ground); m.position.z = TZ; m.frustumCulled = false; scene.add(m); }
const cvs = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };

// woodland, thinner on the Red side: scale cues for the hills
const TREES = lite ? 260 : 900, trees = new T.InstancedMesh(new T.ConeGeometry(.34, 1.15, 5), new T.MeshLambertMaterial({color: '#fff'}), TREES), wood = []; trees.frustumCulled = false; scene.add(trees);
for (let i = 0; i < TREES * 6 && wood.length < TREES; i++) { const x = rnd(-72, 72), z = rnd(-52, 25); if (vn(x * .09 + 20, z * .09) > (x > 0 ? .6 : .5)) wood.push([x, z, rnd(.7, 1.5)]); }

/* ---------- the front: the live price ---------- */
const front = new T.Mesh(new T.PlaneGeometry(58, 17, 1, 1), new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: {t: gu.t}, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float t;varying vec2 u;void main(){float e=smoothstep(0.,.06,u.x)*smoothstep(1.,.94,u.x),b=pow(1.-u.y,1.7);vec2 g=abs(fract(u*vec2(29.,8.5))-.5);float l=smoothstep(.44,.5,max(g.x,g.y))*.35,s=smoothstep(.04,0.,abs(fract(u.y-t*.12)-.5))*.35;gl_FragColor=vec4(vec3(1.,.58,.16)*(b*.42+l*b+s*b)*e,1.);}`})); front.rotation.y = Math.PI / 2; front.position.y = 8.5; front.position.z = 0; scene.add(front);
const fadeT = cvs(4, 64, g => { const l = g.createLinearGradient(0, 0, 0, 64); l.addColorStop(0, '#000'); l.addColorStop(1, '#fff'); g.fillStyle = l; g.fillRect(0, 0, 4, 64); });
for (const s of [1, -1]) { const m = new T.Mesh(new T.PlaneGeometry(58, 13), new T.MeshBasicMaterial({color: s > 0 ? BLUE : RED, alphaMap: fadeT, transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, fog: false})); m.rotation.y = Math.PI / 2; m.position.set(s * HALF * K, 6.5, 0); scene.add(m); }

/* ---------- models, built from cross-sections and plates ---------- */
function model() {
  const P = [], N = [], C = [], c = new T.Color(), A = V(), B = V(), G = V();
  const tri = (a, b, d, na, nb, nd, k) => { A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); G.crossVectors(A, B); if (G.lengthSq() < 1e-9) return; if (G.x * (na[0] + nb[0] + nd[0]) + G.y * (na[1] + nb[1] + nd[1]) + G.z * (na[2] + nb[2] + nd[2]) < 0) { [b, d] = [d, b]; [nb, nd] = [nd, nb]; } P.push(...a, ...b, ...d); N.push(...na, ...nb, ...nd); c.set(k); for (let i = 0; i < 3; i++) C.push(c.r, c.g, c.b); };
  const o = {
    loft(S, k, n = 14, from = 0, to = 2) { const ring = s => Array.from({length: n + 1}, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI, y = Math.sin(a), z = Math.cos(a); return [[s[0], s[1] + y * s[2], (s[4] || 0) + z * s[3]], [0, y / Math.max(s[2], .05), z / Math.max(s[3], .05)]]; }); const un = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
      for (let i = 0; i < S.length - 1; i++) { const a = ring(S[i]), b = ring(S[i + 1]), sl = (S[i + 1][2] + S[i + 1][3] - S[i][2] - S[i][3]) / 2 / Math.abs(S[i][0] - S[i + 1][0] || .1); for (let j = 0; j < n; j++) { const q = [a[j], a[j + 1], b[j + 1], b[j]].map(v => { const m = un(v[1]); return [v[0], un([sl, m[1], m[2]])]; }), kk = typeof k === 'function' ? k(S[i][0], j / n) : k; tri(q[0][0], q[1][0], q[2][0], q[0][1], q[1][1], q[2][1], kk); tri(q[0][0], q[2][0], q[3][0], q[0][1], q[2][1], q[3][1], kk); } } return o; },
    plate(Q, h, k, both = true) { for (const m of both ? [1, -1] : [1]) { const q = Q.map(v => [v[0], v[1], v[2] * m]), t = [h[0], h[1], h[2] * m], up = q.map(v => v.map((x, i) => x + t[i])), dn = q.map(v => v.map((x, i) => x - t[i])), ng = t.map(x => -x); for (let i = 1; i < q.length - 1; i++) { tri(up[0], up[i], up[i + 1], t, t, t, k); tri(dn[0], dn[i], dn[i + 1], ng, ng, ng, k); } const mid = [0, 1, 2].map(i => q.reduce((a, v) => a + v[i], 0) / q.length); for (let i = 0; i < q.length; i++) { const j = (i + 1) % q.length, e = [0, 1, 2].map(x => (q[i][x] + q[j][x]) / 2 - mid[x]); tri(up[i], up[j], dn[j], e, e, e, k); tri(up[i], dn[j], dn[i], e, e, e, k); } } return o; },
    done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g; }
  }; return o;
}
const missileOn = (m, x, y, z) => { for (const s of [1, -1]) m.loft([[x + .62, y, .005, .005, z * s], [x + .48, y, .05, .05, z * s], [x - .42, y, .05, .05, z * s]], '#f4f4f0', 6); return m; };
// Blue: twin engines, twin canted tails, swept trapezoid wings
const blueGeo = (() => { const h = '#86aeda', d = '#3f74b4', a = '#e6f3ff', m = model();
  m.loft([[2.75, .02, .01, .01], [2.45, .03, .08, .08], [1.9, .05, .17, .17], [1.2, .08, .25, .27], [.5, .08, .28, .36], [-.3, .05, .26, .5], [-1.2, .04, .22, .52], [-1.75, .04, .17, .46]], (x, u) => x > 2.4 ? '#4c5563' : u > .5 ? d : h);
  m.loft([[1.85, .2, .01, .02], [1.55, .24, .14, .13], [1.1, .28, .2, .17], [.55, .3, .14, .14], [.1, .3, .02, .05]], '#0d1a2b', 10, 0, 1);
  m.plate([[.95, .02, .28], [.62, .02, .56], [-.85, .02, .58], [-.95, .02, .3]], [0, .13, 0], d).plate([[.45, .06, .5], [-.62, .02, 1.95], [-1.0, .02, 1.95], [-1.12, .05, .5]], [0, .045, 0], h).plate([[-.52, .04, 1.8], [-.66, .02, 2.0], [-1.02, .02, 2.0], [-1.03, .04, 1.8]], [0, .055, 0], a).plate([[1.5, .08, .2], [.45, .07, .62], [.3, .07, .4]], [0, .03, 0], d);
  m.plate([[-1.35, .02, .5], [-2.0, .0, 1.25], [-2.3, .0, 1.25], [-2.1, .02, .45]], [0, .035, 0], h).plate([[-.85, .2, .4], [-1.6, 1.02, .72], [-2.0, 1.02, .72], [-1.85, .18, .42]], [0, -.012, .035], h).plate([[-1.44, .84, .65], [-1.6, 1.04, .73], [-2.0, 1.04, .73], [-1.97, .84, .65]], [0, -.016, .045], a);
  for (const z of [.24, -.24]) m.loft([[-1.6, .03, .2, .2, z], [-1.95, .03, .19, .19, z], [-2.15, .03, .15, .15, z]], '#2a2d33', 12).loft([[-2.16, .03, .14, .14, z], [-1.98, .03, .02, .02, z]], '#ffb45e', 10);
  return missileOn(missileOn(m, -.72, .02, 2.06), -.35, -.12, 1.15).done(); })();
// Red: single engine, delta wing with canards, one tall tail
const redGeo = (() => { const h = '#e2918a', d = '#a93a38', a = '#ffe9e4', m = model();
  m.loft([[2.9, -.02, .01, .01], [2.5, .0, .07, .07], [1.85, .04, .17, .16], [1.1, .06, .26, .25], [.2, .05, .31, .32], [-.8, .04, .31, .33], [-1.6, .04, .27, .28], [-1.95, .04, .22, .22]], (x, u) => x > 2.45 ? '#3b3b40' : u > .5 ? d : h);
  m.loft([[1.8, .18, .01, .02], [1.5, .22, .13, .11], [1.05, .27, .19, .15], [.4, .3, .13, .12], [-.2, .32, .03, .06]], '#1c0f10', 10, 0, 1);
  m.plate([[.75, -.02, .26], [-1.35, -.02, 1.85], [-1.7, -.02, 1.85], [-1.55, -.02, .26]], [0, .05, 0], h).plate([[-1.16, -.02, 1.68], [-1.38, -.02, 1.92], [-1.72, -.02, 1.92], [-1.68, -.02, 1.68]], [0, .06, 0], a).plate([[1.45, .12, .22], [.92, .14, .95], [.72, .14, .95], [.85, .12, .22]], [0, .03, 0], d).plate([[.75, -.12, .16], [.75, -.12, .46], [-.6, -.1, .42], [-.6, -.1, .16]], [0, .14, 0], d);
  m.plate([[-.5, .3, 0], [-1.65, 1.42, 0], [-2.1, 1.42, 0], [-1.85, .22, 0]], [0, 0, .045], h, false).plate([[-1.42, 1.17, 0], [-1.67, 1.44, 0], [-2.12, 1.44, 0], [-2.05, 1.17, 0]], [0, 0, .055], a, false);
  m.loft([[-1.8, .04, .25, .25], [-2.2, .04, .23, .23], [-2.42, .04, .18, .18]], '#2a2d33', 14).loft([[-2.43, .04, .17, .17], [-2.2, .04, .02, .02]], '#ffb45e', 12);
  return missileOn(missileOn(m, -1.25, -.02, 1.95), -.55, -.14, 1.0).done(); })();
const jetMat = {1: new T.MeshStandardMaterial({vertexColors: true, roughness: .42, metalness: .25, emissive: '#3b8dff', emissiveIntensity: .42}), '-1': new T.MeshStandardMaterial({vertexColors: true, roughness: .42, metalness: .25, emissive: '#ff3434', emissiveIntensity: .5})};
const flameMat = new T.MeshBasicMaterial({vertexColors: true, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false, fog: false}), flame = zs => { const m = model(); for (const z of zs) m.loft([[0, .035, .13, .13, z], [-.5, .035, .11, .11, z]], '#ffc27a', 8).loft([[-.5, .035, .11, .11, z], [-1.7, .035, .005, .005, z]], '#ff6a1f', 8); return m.done(); }, flameGeo = {1: flame([.24, -.24]), '-1': flame([0])};
const rocketGeo = (() => { const m = model(); m.loft([[1, 0, .01, .01], [.72, 0, .11, .11], [-.8, 0, .11, .11]], (x) => x > .7 ? '#ff9a3c' : '#f2f2ee', 8); for (const [x, l] of [[-.55, .36], [.25, .22]]) { m.plate([[x + .2, 0, .08], [x - .02, 0, .08 + l], [x - .22, 0, .08 + l], [x - .25, 0, .08]], [0, .02, 0], '#c9ccd2'); m.plate([[x + .2, .08, 0], [x - .02, .08 + l, 0], [x - .22, .08 + l, 0], [x - .25, .08, 0]], [0, 0, .02], '#c9ccd2', false); m.plate([[x + .2, -.08, 0], [x - .02, -.08 - l, 0], [x - .22, -.08 - l, 0], [x - .25, -.08, 0]], [0, 0, .02], '#c9ccd2', false); } return m.done(); })(), rocketMat = new T.MeshStandardMaterial({vertexColors: true, roughness: .5, emissive: '#fff', emissiveIntensity: .25});

/* ---------- jets ---------- */
// NATO-style track symbols: a rounded arch for Blue, a pointed roof for Red
const sym = s => cvs(64, 64, g => { g.lineJoin = g.lineCap = 'round'; for (const [w, c] of [[13, '#05070cd0'], [7, s > 0 ? '#8cc4ff' : '#ff8080']]) { g.beginPath(); if (s > 0) { g.moveTo(12, 50); g.lineTo(12, 34); g.arc(32, 34, 20, Math.PI, 0); g.lineTo(52, 50); } else { g.moveTo(10, 50); g.lineTo(32, 12); g.lineTo(54, 50); } g.lineWidth = w; g.strokeStyle = c; g.stroke(); } }), symMat = {}; for (const s of [1, -1]) symMat[s] = new T.SpriteMaterial({map: sym(s), sizeAttenuation: false, depthTest: false, transparent: true, fog: false});
const shapeT = cvs(64, 64, g => { g.filter = 'blur(2px)'; g.fillStyle = '#fff'; g.beginPath(); [[60, 32], [38, 27], [22, 8], [14, 8], [20, 26], [4, 20], [4, 44], [20, 38], [14, 56], [22, 56], [38, 37]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); }), shade = new T.InstancedMesh(new T.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: '#000', alphaMap: shapeT, transparent: true, opacity: .5, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40}), 60); shade.frustumCulled = false; shade.renderOrder = 1; scene.add(shade);
let jets = [], shots = [], flares = [], shake = 0, seen = null;
function jet(side, role, w) {
  const m = new T.Mesh(side > 0 ? blueGeo : redGeo, jetMat[side]), f = new T.Mesh(flameGeo[side], flameMat), y = new T.Sprite(symMat[side]); m.scale.setScalar(1.3); f.position.x = side > 0 ? -2.12 : -2.4; m.add(f); y.scale.set(.02, .02, 1); y.renderOrder = 9; scene.add(m, y);
  const j = {id: ids++, m, f, y, side, role, w, d: V(side, 0, rnd(-.3, .3)).normalize(), u: V(0, 1, 0), pos: V(-side * 62, 11 + (ids * 3 % 10), w ? w.z + (ids % 3 - 1) * 7 : (ids * 5 % 9 - 4) * 4.4), sp: rnd(12, 14.5), a: rnd(0, 6), alt: 11.5 + (ids * 3 % 10) * .95, dodge: 0, tr: [], r: V(0, 0, 1)}; jets.push(j); return j;
}
function lose(j, why) { if (j.role === 'down') return; j.role = 'down'; j.fall = 0; down[j.side > 0 ? 0 : 1]++; boom(j.pos, 3.6); if (why) pop(j.pos, `${team(j.side)} jet down`, why, j.side > 0 ? BLUE : RED); }
const money = v => v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + Math.round(v / 1e3) + 'K';
function trade(side, v) {              // a real trade of v dollars: side 1 bought, -1 sold
  if (v < SHOT || shots.length > 26) return; const kill = v >= KILL, w = kill ? null : posts.find(o => o.s === side && Math.abs(o.b - api.front()) <= 2);
  const mine = jets.filter(j => j.side === side && j.role === 'front'), foes = jets.filter(j => j.side === -side && j.role === 'front' && !j.marked); if (!mine.length) return;
  for (let i = 0, n = v >= 1e6 ? 4 : 1; i < n; i++) {
    const a = pickOne(mine); let to = null; if (w) to = V(X(w.b) + rnd(-1.5, 1.5), rnd(2, 4), w.z + rnd(-1.5, 1.5)); else if (foes.length) { foes.sort((x, y) => x.pos.distanceTo(a.pos) - y.pos.distanceTo(a.pos)); to = foes.shift(); if (kill) to.marked = true; } if (!to) continue;
    const m = new T.Mesh(rocketGeo, rocketMat); m.scale.setScalar(kill ? 1.25 : .85); m.visible = false; scene.add(m); shots.push({m, by: a, pos: a.pos.clone(), d: a.d.clone(), to, kill: kill && !!to.pos, side, v, t: -i * .25, tr: []});
  }
}
function liq(side, v) { const x = clamp(api.pos() * K + side * rnd(4, 17), -48, 48), z = rnd(-16, 16), q = V(x, H(x, z) + .8, z); boom(q, clamp(2.4 + Math.log10(v / 1000) * 2.4, 2.4, 9), true); if (v >= 5000) pop(q, `${money(v)} liquidated`, side > 0 ? 'Bets on a fall, force-closed' : 'Bets on a rise, force-closed', '#ffb347'); }   // closed shorts land on Red, closed longs on Blue

/* ---------- bases: one per wall. Blocks are the bitcoin left, the pad, radar and launcher are set dressing ---------- */
const panel = cvs(128, 128, g => { g.fillStyle = '#c9ccd4'; g.fillRect(0, 0, 128, 128); const l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, '#ffffff66'); l.addColorStop(1, '#00000055'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ffffffcc'; g.fillRect(0, 0, 128, 7); g.fillRect(0, 0, 7, 128); g.fillStyle = '#00000088'; g.fillRect(0, 121, 128, 7); g.fillRect(121, 0, 7, 128); g.strokeStyle = '#00000066'; g.lineWidth = 3; g.strokeRect(16, 16, 96, 96); g.fillStyle = '#00000055'; for (const x of [22, 106]) for (const y of [22, 106]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); } g.fillStyle = '#1a1d25'; g.fillRect(30, 44, 68, 16); g.fillRect(30, 72, 68, 16); });
const windows = cvs(128, 128, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ffcf8a'; for (const y of [47, 75]) for (let x = 34; x < 92; x += 16) g.fillRect(x, y, 10, 10); });
const BN = 460, blocks = new T.InstancedMesh(new T.BoxGeometry(1.56, 1.5, 1.56), new T.MeshStandardMaterial({map: panel, emissiveMap: windows, emissive: '#fff', emissiveIntensity: .85, roughness: .55, metalness: .2}), BN); blocks.frustumCulled = false; scene.add(blocks); let bits = [];
function spot(w, i) { const L = Math.floor(i / 9), k = [4, 1, 3, 5, 7, 0, 2, 6, 8][i % 9]; return V(X(w.b) + (k % 3 - 1) * 1.62, PAD + .95 + L * 1.54, w.z + (Math.floor(k / 3) - 1) * 1.62); }
const padT = s => cvs(256, 256, g => { g.fillStyle = '#50545c'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? '#ffffff0d' : '#00000018'; g.fillRect(rnd(0, 256), rnd(0, 256), rnd(2, 12), rnd(2, 12)); } g.strokeStyle = '#2f333a'; g.lineWidth = 2; for (let i = 32; i < 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } g.strokeStyle = s > 0 ? RED : BLUE; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke(); g.lineWidth = 3; g.setLineDash([12, 9]); g.beginPath(); g.arc(128, 128, 92, 0, 7); g.stroke(); });
const steel = new T.MeshStandardMaterial({color: '#7d838e', roughness: .6, metalness: .3}), padMat = {}, teamMat = {}; for (const s of [1, -1]) { padMat[s] = [new T.MeshStandardMaterial({color: '#3a3e46', roughness: .8}), new T.MeshStandardMaterial({map: padT(s), roughness: .85}), steel]; teamMat[s] = new T.MeshStandardMaterial({color: col(s), emissive: col(s), emissiveIntensity: .35, roughness: .5}); }
const geo = {pad: new T.CylinderGeometry(5.3, 5.8, .8, 28), mast: new T.CylinderGeometry(.13, .2, 2.6, 8), dish: new T.SphereGeometry(1.05, 16, 8, 0, Math.PI * 2, 0, 1.05), box: new T.BoxGeometry(1, 1, 1), tube: new T.CylinderGeometry(.16, .16, 1.9, 8), ring: new T.RingGeometry(5.7, 6.3, 48).rotateX(-Math.PI / 2)};
function fort(w) {
  const g = new T.Group(), add = (k, m, x, y, z, sx = 1, sy = 1, sz = 1, to = g) => { const o = new T.Mesh(geo[k], m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); to.add(o); return o; }, f = -w.s;
  add('pad', padMat[w.s], 0, -.18, 0); add('box', steel, -f * 3.9, .55, -2.2, 1.1, .7, 1.1); add('mast', steel, -f * 3.9, 2, -2.2); const d = new T.Group(); d.position.set(-f * 3.9, 3.4, -2.2); const dd = add('dish', teamMat[w.s], 0, 0, 0, 1, .5, 1, d); dd.rotation.z = 1.25; dd.material.side = T.DoubleSide; add('box', steel, .3, 0, 0, .7, .12, .12, d); g.add(d);
  const l = new T.Group(); l.position.set(f * 3.7, .75, 2.7); add('box', steel, 0, 0, 0, 1.5, .5, 1.3, l); for (const z of [-.42, -.14, .14, .42]) { const t = add('tube', z * z > .1 ? steel : teamMat[w.s], f * .25, .85, z * 1.15, 1, 1, 1, l); t.rotation.z = -f * .75; } g.add(l);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .5; add('box', teamMat[w.s], Math.cos(a) * 5, .35, Math.sin(a) * 5, .22, .3, .22); }
  const ring = new T.Mesh(geo.ring, new T.MeshBasicMaterial({color: OR, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide})); ring.position.y = .5; g.add(ring); g.position.set(X(w.b), PAD, w.z); g.scale.setScalar(.01); scene.add(g); return {g, d, ring, k: 0, w};
}
const forts = new Map();
function wallEnds(w, how) {
  for (const j of jets) if (j.w === w) { if (how === 1) lose(j); else j.role = 'home'; j.w = null; } if (!how) return; const n = Math.min(30, size(w, w.peak));
  for (let i = 0; i < n; i++) bits.push({p: spot(w, i), v: how === 1 ? V(w.s * rnd(1, 13) + rnd(-4, 4), rnd(6, 19), rnd(-10, 10)) : V(0, rnd(3, 7), 0), how, c: how === 1 ? col(w.s) : GH, t: 0, r: rnd(3, 8), s: how === 1 ? rnd(.45, 1) : 1});
  const q = V(X(w.b), 2.5, w.z); if (how === 1) { boom(q, 8, true); for (let i = 0; i < 4; i++) later.push([.12 + i * .14, () => boom(q.clone().add(V(rnd(-3, 3), rnd(0, 4), rnd(-3, 3))), rnd(3, 5))]); smokers.push({p: V(q.x, PAD + .4, q.z), t: 7}); shake = still ? 0 : 1; }
}

/* ---------- smoke, fire, sparks, trails ---------- */
let later = [], smokers = [], glow = 0;
const blob = (n, lo, hi, hard) => cvs(128, 128, g => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), d = rnd(0, 34), x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = rnd(12, 28), l = g.createRadialGradient(x, y, 0, x, y, r), v = Math.round(rnd(lo, hi)); l.addColorStop(0, `rgba(${v},${v},${v},${hard})`); l.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = l; g.fillRect(0, 0, 128, 128); } });
const soft = cvs(64, 64, g => { const l = g.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, '#fff'); l.addColorStop(.3, '#ffffffb0'); l.addColorStop(1, '#ffffff00'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); }), hoop = cvs(128, 128, g => { const l = g.createRadialGradient(64, 64, 40, 64, 64, 63); l.addColorStop(0, '#ffffff00'); l.addColorStop(.75, '#ffffffc0'); l.addColorStop(1, '#ffffff00'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); }), SMOKE = [blob(26, 120, 255, .3), blob(26, 120, 255, .3)], FIRE = [blob(30, 170, 255, .42), blob(30, 170, 255, .42)];
const PF = lite ? 150 : 300, puffs = Array.from({length: PF}, () => { const s = new T.Sprite(new T.SpriteMaterial({map: soft, transparent: true, depthWrite: false, fog: false})); s.visible = false; scene.add(s); return {s, t: 1, l: 1, v: V()}; }); let pi = 0;
function emit(pos, c, a, b, l, o, add, tex, vy = 0, vx = 0, vz = 0) { const f = puffs[pi = (pi + 1) % PF], m = f.s.material; f.s.position.copy(pos); m.color.set(c); m.map = tex || soft; m.blending = add ? T.AdditiveBlending : T.NormalBlending; m.rotation = rnd(0, 6.28); f.sp = rnd(-.7, .7); f.v.set(vx, vy, vz); f.a = a; f.b = b; f.l = l; f.o = o; f.t = 0; f.s.visible = true; }
let sparks = [];
function boom(q, s, dirt) {
  emit(q, '#fff6df', s * 1.2, s * 2.6, .16, 1, true); emit(q, '#ffd9a0', s * .3, s * 3, .45, .55, true, hoop); for (let i = 0; i < 3; i++) emit(t0.copy(q).add(t9.set(rnd(-.35, .35) * s, rnd(-.2, .4) * s, rnd(-.35, .35) * s)), i ? '#ff7a1f' : '#ffc25a', s * .4, s * rnd(1.2, 1.8), rnd(.5, .85), .95, true, pickOne(FIRE), s * .25);
  for (let i = 0; i < (s > 2 ? 4 : 1); i++) emit(t0.copy(q).add(t9.set(rnd(-.4, .4) * s, rnd(0, .5) * s, rnd(-.4, .4) * s)), dirt ? '#5b4a3c' : '#3f424c', s * .5, s * rnd(1.5, 2.3), rnd(1.5, 2.6), .62, false, pickOne(SMOKE), rnd(.6, 1.6));
  if (s > 1.5) for (let i = 0; i < (lite ? 8 : 18); i++) sparks.push({p: q.clone(), v: V(rnd(-1, 1), rnd(-.3, 1.2), rnd(-1, 1)).multiplyScalar(s * rnd(2.2, 4.2)), t: rnd(.5, 1.1)}); if (s > 2) { flash.position.copy(q); flash.position.y += 2; glow = Math.max(glow, s * .3); gu.fx.value.set(q.x, q.z, 0, 14 + s * 9); }
}
function ribbon(max, n, add) { const g = new T.BufferGeometry(), p = new Float32Array(max * n * 6), c = new Float32Array(max * n * 8), ix = []; for (let i = 0; i < max; i++) for (let k = 0; k < n - 1; k++) { const a = (i * n + k) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 4)); g.setIndex(ix); const m = new T.Mesh(g, new T.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending})); m.frustumCulled = false; scene.add(m); return {g, p, c, n, max}; }
const TN = lite ? 24 : 36, trails = ribbon(48, TN, true), smoke = ribbon(40, TN, false); let wisps = [];
function strip(R, i, tr, head, wid, C, al, grow) {       // a camera-facing ribbon through the recorded points
  const n = tr.length; for (let k = 0; k < R.n; k++) { const q = k && n ? tr[Math.min(k, n) - 1] : head, nx = n ? tr[Math.min(k, n - 1)] : head, a = (i * R.n + k) * 6, b = (i * R.n + k) * 8, f = k < n ? 1 - k / R.n : 0; t1.subVectors(q, nx); t2.subVectors(cam.position, q); t3.crossVectors(t1, t2); const l = t3.length(), w = wid * (grow ? 1 + k / R.n * grow : .35 + f * .65); if (l > 1e-5) t3.multiplyScalar(w / l); else t3.set(0, 0, 0); R.p[a] = q.x - t3.x; R.p[a + 1] = q.y - t3.y; R.p[a + 2] = q.z - t3.z; R.p[a + 3] = q.x + t3.x; R.p[a + 4] = q.y + t3.y; R.p[a + 5] = q.z + t3.z; R.c[b] = R.c[b + 4] = C.r; R.c[b + 1] = R.c[b + 5] = C.g; R.c[b + 2] = R.c[b + 6] = C.b; R.c[b + 3] = R.c[b + 7] = al * Math.pow(f, 1.4) * clamp((t2.length() - 8) / 30, 0, 1); }
}
const flush = (R, i) => { R.g.setDrawRange(0, i * (R.n - 1) * 6); R.g.attributes.position.needsUpdate = R.g.attributes.color.needsUpdate = true; };
const lines = (max, o) => { const g = new T.BufferGeometry(), p = new Float32Array(max * 6), c = new Float32Array(max * 6); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); const m = new T.LineSegments(g, new T.LineBasicMaterial({vertexColors: true, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, fog: false})); m.frustumCulled = false; scene.add(m); let n = 0; return {add(a, b, r, gr, bl) { if (n >= max) return; const i = n++ * 6; p[i] = a.x; p[i + 1] = a.y; p[i + 2] = a.z; p[i + 3] = b.x; p[i + 4] = b.y; p[i + 5] = b.z; c[i] = c[i + 3] = r; c[i + 1] = c[i + 4] = gr; c[i + 2] = c[i + 5] = bl; }, end() { g.setDrawRange(0, n * 2); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; n = 0; }}; };
const beams = lines(420, .85), M4 = new T.Matrix4(), QT = new T.Quaternion(), CO = new T.Color(), t0 = V(), t1 = V(), t2 = V(), t3 = V(), t9 = V(), CB = new T.Color('#4f9bff'), CR = new T.Color('#ff4a45'), CW = new T.Color('#d9dbe2');
function track(o, dt) { o.tt = (o.tt || 0) - dt; if (o.tt < 0) { o.tt = .045; const p = o.tr.length >= TN ? o.tr.pop() : V(); p.copy(o.pos); o.tr.unshift(p); } }

// Keep-out: each jet looks ahead to where it will pass closest to every other jet (and the follow camera) and steers clear before it gets there.
const CLEAR = 10.5, NEAR = 7, away = V(), rel = V(), rv = V(), camAt = {pos: V(), d: V(), sp: 0, u: UP};
function avoid(j) {
  away.set(0, 0, 0); let worst = 0; const all = mode === 'chase' && seen && seen !== j && seen.role !== 'down' ? [...jets, camAt] : jets;
  for (const o of all) {
    if (o === j) continue; rel.subVectors(o.pos, j.pos); if (rel.lengthSq() > 1600) continue; rv.copy(o.d).multiplyScalar(o.sp).addScaledVector(j.d, -j.sp); const vv = rv.lengthSq(), t = vv > .01 ? clamp(-rel.dot(rv) / vv, 0, 1.7) : 0; rel.addScaledVector(rv, t); const d = rel.length(); if (d >= CLEAR) continue;
    const k = (1 - d / CLEAR) * (1 - t / 2.1); worst = Math.max(worst, k); if (d < 1.5) rel.set(-j.r.x, j.id > (o.id || 0) ? -1.2 : 1.2, -j.r.z); else { rel.divideScalar(d); rel.y += (j.id > (o.id || 0) ? -.35 : .35); } away.addScaledVector(rel, -k);
  }
  return worst;
}
function spread(dt) {                   // last resort: ease apart any pair that still gets too close
  const n = jets.length; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const p = jets[a], q = jets[b]; rel.subVectors(q.pos, p.pos); const d = rel.length(); if (d >= NEAR || d < .001) continue; const m = Math.min((NEAR - d) * .5, dt * 9 * (1 - d / NEAR) + dt * 2); rel.multiplyScalar(m / d); if (p.role !== 'down') p.pos.sub(rel); if (q.role !== 'down') q.pos.add(rel); }
  if (mode === 'chase' && seen) for (const j of jets) if (j !== seen) { rel.subVectors(j.pos, eye); const d = rel.length(); if (d < 9 && d > .001 && j.role !== 'down') j.pos.addScaledVector(rel, dt * 14 * (1 - d / 9) / d); j.m.visible = d > 5; } else j.m.visible = true; else for (const j of jets) j.m.visible = true;
  for (const j of jets) if (j.role !== 'down' && j.pos.y < 8) j.pos.y += (8 - j.pos.y) * Math.min(1, dt * 4);
}
let ids = 1;
function fly(dt) {
  const f = api.pos() * K, want = {1: clamp(Math.round(11 * api.share()), 3, 8)}; want[-1] = 11 - want[1];
  for (const s of [1, -1]) { const a = jets.filter(j => j.side === s && j.role === 'front'); if (a.length < want[s]) { if ((fly.t = (fly.t || 0) - dt) < 0) { jet(s, 'front'); fly.t = .35; } } else if (a.length > want[s] + 1) a[0].role = 'home'; }
  for (const w of posts) { const a = jets.filter(j => j.w === w && j.role === 'wall'), n = clamp(Math.ceil(w.q * api.mid() / PATROL), 1, 5); if (a.length < n && jets.length < 44) jet(-w.s, 'wall', w); else if (a.length > n) { const j = a[0]; j.w = null; if (w.hit) lose(j, 'Its wall is shrinking'); else j.role = 'home'; } }
  const act = jets.filter(j => j.role === 'front'); for (const j of act) j.hunted = 0; for (const j of act) if (j.e) j.e.hunted++;
  for (const w of posts) { w.turn = (w.turn || 0) + dt * 1.25; const a = jets.filter(j => j.w === w && j.role === 'wall'); a.forEach((j, i) => { j.slot = w.turn + i / a.length * Math.PI * 2; }); }
  if (seen) { camAt.pos.copy(eye); camAt.d.copy(seen.d); camAt.sp = seen.sp; }
  for (const j of [...jets]) {
    const q = j.pos;
    if (j.role === 'down') { j.fall += dt; j.d.y -= dt * .85; j.d.normalize(); j.u.applyAxisAngle(j.d, dt * 5); if (Math.random() < dt * (lite ? 16 : 34)) emit(q, Math.random() < .35 ? '#ff8a2a' : '#30323a', .8, rnd(2, 3.2), rnd(1.2, 2), .7, false, pickOne(SMOKE), .5); q.addScaledVector(j.d, j.sp * dt); if (q.y < H(q.x, q.z) + .5) { boom(q, 4.2, true); smokers.push({p: q.clone(), t: 4}); off(j); continue; } }
    else {
      const g = t1; let turn = 1.55;
      if (j.role === 'home') g.set(-j.side * 95, 13, q.z);
      else if (j.role === 'wall') { g.set(X(j.w.b) + Math.cos(j.slot + .5) * 7.4, 9.4 + (j.w.z > 0 ? 1 : 0), j.w.z + Math.sin(j.slot + .5) * 7.4); turn = 2.6; }
      else {
        let e = null, best = 1e9; for (const o of act) if (o.side !== j.side) { const d = o.pos.distanceToSquared(q) * (o === j.e ? .5 : 1 + o.hunted * 1.5); if (d < best) { best = d; e = o; } } j.e = e; j.dodge -= dt;
        if (e && best < 60 && j.dodge < -2) { j.dodge = rnd(.7, 1.5); j.ds = Math.random() < .5 ? 1 : -1; }
        if (Math.abs(q.x - f) > 21 || Math.abs(q.z) > 21) g.set(f + j.side * -2, j.alt, clamp(q.z, -8, 8)); else if (j.dodge > 0) g.copy(q).addScaledVector(j.d, 5).addScaledVector(j.r, j.ds * 9).setY(j.alt); else if (e) g.copy(e.pos).addScaledVector(e.d, -13).setY(e.pos.y * .4 + j.alt * .6); else g.set(f, j.alt, 0);
        g.y = clamp(g.y, 11, 21);
      }
      g.sub(q).normalize(); const danger = avoid(j); if (danger > 0) { g.addScaledVector(away, 2.6).normalize(); turn += danger * 2.4; } t2.copy(j.d); let yaw = Math.atan2(j.d.z, j.d.x), dy = Math.atan2(g.z, g.x) - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); let up = Math.asin(clamp(j.d.y, -1, 1)), wu = clamp(Math.asin(clamp(g.y, -1, 1)), -.42, .48); if (q.y < 9.5) wu = Math.max(wu, .16); yaw += clamp(dy, -turn * dt, turn * dt); up += clamp(wu - up, -1.2 * dt, 1.2 * dt); j.d.set(Math.cos(yaw) * Math.cos(up), Math.sin(up), Math.sin(yaw) * Math.cos(up)); t2.subVectors(j.d, t2).divideScalar(Math.max(dt, .001)); j.g = t2.length(); t2.y *= .3; t3.copy(UP).addScaledVector(t2, 1.25); j.u.lerp(t3.normalize(), Math.min(1, dt * 5)).normalize();
      q.addScaledVector(j.d, j.sp * (j.role === 'wall' ? .8 : 1) * dt); if (j.role === 'home' && Math.abs(q.x) > 68) { off(j); continue; }
    }
    j.r.crossVectors(j.d, j.u).normalize(); t3.crossVectors(j.r, j.d).normalize(); M4.makeBasis(j.d, t3, j.r); j.m.quaternion.setFromRotationMatrix(M4); j.m.position.copy(q); j.f.scale.set(j.role === 'down' ? .01 : rnd(.75, 1.1) * (j.dodge > 0 ? 1.5 : 1), 1, 1); track(j, dt);
  }
  spread(dt); for (const j of jets) j.m.position.copy(j.pos);
  for (const s of [...shots]) {
    s.t += dt; if (s.t < 0) continue; s.m.visible = true; const jt = s.to.pos, to = jt || s.to; t1.subVectors(to, s.pos); const dist = t1.length(), sp = 22 + s.t * 17;
    if (jt && !s.kill && dist < 9 && !s.fl) { s.fl = true; const j = s.to; j.dodge = 1.1; j.ds = Math.random() < .5 ? 1 : -1; for (let i = 0; i < 5; i++) flares.push({p: j.pos.clone(), v: j.d.clone().multiplyScalar(5).add(V(rnd(-3, 3), rnd(-1, 2), rnd(-3, 3))), t: -i * .07, l: 1.3}); s.to = flares[flares.length - 3].p; continue; }   // a miss: the target drops flares and the missile follows them
    if (dist < sp * dt + 1.1 || s.t > 4) { scene.remove(s.m); shots.splice(shots.indexOf(s), 1); wisps.push({tr: s.tr, pos: s.pos.clone(), t: 1}); if (s.kill && jets.includes(s.to)) lose(s.to, `${money(s.v)} ${s.side > 0 ? 'buy' : 'sell'}`); else boom(s.pos, s.fl ? 1.1 : 2.1); continue; }
    t1.normalize(); s.d.lerp(t1, Math.min(1, dt * (3 + s.t * 5))).normalize(); s.pos.addScaledVector(s.d, sp * dt); s.m.position.copy(s.pos); s.m.quaternion.setFromUnitVectors(t3.set(1, 0, 0), s.d); track(s, dt); if (Math.random() < dt * 40) emit(t0.copy(s.pos).addScaledVector(s.d, -1.1), '#ffb050', .9, .3, .12, 1, true);
  }
  for (const o of flares) { o.t += dt; if (o.t < 0) continue; o.v.y -= 5 * dt; o.v.multiplyScalar(1 - dt * .8); o.p.addScaledVector(o.v, dt); if (Math.random() < dt * 30) emit(o.p, '#fff0c0', 1.1, .5, .16, 1, true); if (Math.random() < dt * 9) emit(o.p, '#a9adb8', .3, 1, .8, .35, false, SMOKE[0]); } flares = flares.filter(o => o.t < o.l);
  for (const w of posts) if (w.hit) { if (Math.random() < dt * 9) { const a = V(X(w.b) - w.s * 3.7, PAD + 2, w.z + 2.7); sparks.push({p: a, v: V(-w.s * rnd(5, 14), rnd(16, 26), rnd(-9, 9)), t: .8, flak: true}); } if (Math.random() < dt * 5) emit(spot(w, Math.floor(rnd(0, size(w, w.q)))), Math.random() < .4 ? '#ff8a2a' : '#4a4b54', 1, 3, 1.4, .5, false, pickOne(SMOKE), 1.8); }
  for (const o of smokers) { o.t -= dt; if (Math.random() < dt * 7) emit(o.p, Math.random() < .25 ? '#ff7a20' : '#2f3138', 1, 3.6, 2.4, .5, false, pickOne(SMOKE), 2.2, .5); } smokers = smokers.filter(o => o.t > 0);
  for (const o of later) o[0] -= dt; const go = later.filter(o => o[0] <= 0); later = later.filter(o => o[0] > 0); go.forEach(o => o[1]());
}
function off(j) { scene.remove(j.m, j.y); jets.splice(jets.indexOf(j), 1); if (seen === j) seen = null; }
let relT = 0, treeT = 0, syms = true;
function paint(dt) {
  gu.t.value += dt; gu.push.value += ((api.share() - .5) * 2 - gu.push.value) * Math.min(1, dt * 2); gu.f.value = front.position.x = api.pos() * K; glow *= Math.pow(.012, dt); flash.intensity = glow * 260; gu.fx.value.z = glow * .8;
  if ((relT -= dt || .016) < 0) { relT = .22; relief(); if ((treeT -= .22) < 0) { treeT = 1.5; wood.forEach(([x, z, s], i) => { const y = H(x, z), ok = y > .3 && y < 4.4 && posts.every(w => (X(w.b) - x) ** 2 + (w.z - z) ** 2 > 60); M4.makeScale(ok ? s : 0, ok ? s : 0, ok ? s : 0).setPosition(x, y + .45 * s, z); trees.setMatrixAt(i, M4); trees.setColorAt(i, CO.set(x < gu.f.value ? '#1f4148' : '#4d3527')); }); trees.count = wood.length; trees.instanceMatrix.needsUpdate = true; if (trees.instanceColor) trees.instanceColor.needsUpdate = true; } }
  let i = 0; for (const j of jets) if (i < 48 && j.role !== 'down') strip(trails, i++, j.tr, j.pos, .3, j.side > 0 ? CB : CR, j.role === 'wall' ? .3 : .62); flush(trails, i);
  i = 0; for (const s of shots) if (i < 40 && s.t >= 0) strip(smoke, i++, s.tr, s.pos, s.kill ? .17 : .11, CW, .7, 1.5); wisps = wisps.filter(o => (o.t -= dt * 1.1) > 0); for (const o of wisps) if (i < 40) strip(smoke, i++, o.tr, o.pos, .17, CW, .5 * o.t, 1.5 + (1 - o.t) * 2); flush(smoke, i);
  let n = 0; for (const j of jets) { const h = H(j.pos.x, j.pos.z), a = Math.atan2(-j.d.z, j.d.x), hi = clamp(1.25 - (j.pos.y - h) * .025, .6, 1.2); QT.setFromAxisAngle(UP, a); if (n < 60) { M4.compose(t1.set(j.pos.x + (j.pos.y - h) * .12, h + .3, j.pos.z - (j.pos.y - h) * .1), QT, t2.setScalar(hi)); shade.setMatrixAt(n++, M4); } if (j.role !== 'down') beams.add(j.pos, t1.set(j.pos.x, h, j.pos.z), .1, .12, .15);
    j.y.visible = syms && j.role !== 'down' && j !== seen; j.y.position.copy(j.pos); j.y.position.y += 2.3; const z = j.role === 'wall' ? .017 : .024; j.y.scale.set(z, z, 1); } shade.count = n; shade.instanceMatrix.needsUpdate = true;
  for (const s of shots) if (s.kill && s.t >= 0 && jets.includes(s.to)) { const c = s.side > 0 ? CB : CR; for (let k = 0; k < 8; k += 2) beams.add(t1.lerpVectors(s.pos, s.to.pos, k / 8), t2.lerpVectors(s.pos, s.to.pos, (k + 1) / 8), c.r * .9, c.g * .9, c.b * .9); }
  sparks = sparks.filter(o => { o.t -= dt; o.v.y -= (o.flak ? 4 : 13) * dt; o.p.addScaledVector(o.v, dt); const k = Math.min(1, o.t * 2); beams.add(o.p, t1.copy(o.p).addScaledVector(o.v, -.045), k, k * .62, k * .2); return o.t > 0; }); beams.end();
  let b = 0; const put = (q, s, c, r) => { if (b >= BN) return; QT.setFromAxisAngle(t3.set(.5, .7, .5).normalize(), r); M4.compose(q, QT, t2.set(s, s, s)); blocks.setMatrixAt(b, M4); blocks.setColorAt(b++, CO.set(c)); };
  for (const w of posts) { w.show = Math.min(1, w.show + dt * 1.1); for (let i = 0, m = size(w, w.q); i < m; i++) { const q = spot(w, i), k = clamp(w.show * 1.6 - i / m * .6, 0, 1); q.y += (1 - k) * (1 - k) * 14; if (k > 0) put(q, 1, col(w.s), 0); } if (!forts.has(w)) forts.set(w, fort(w)); }
  for (const [w, o] of forts) { const on = posts.includes(w); o.k = clamp(o.k + (on ? dt * 2.2 : -dt * 1.6), 0, 1); o.g.scale.setScalar(Math.max(.01, o.k)); o.g.position.x = X(w.b); o.d.rotation.y += dt * 1.3; o.ring.material.opacity = on && w.hit ? .45 + .4 * Math.sin(gu.t.value * 9) : 0; if (!on && o.k <= 0) { scene.remove(o.g); o.ring.material.dispose(); forts.delete(w); } }
  bits = bits.filter(o => { o.t += dt; if (o.how === 1) { o.v.y -= 24 * dt; const h = H(o.p.x, o.p.z) + .5; if (o.p.y < h && o.v.y < 0) { o.p.y = h; o.v.y *= -.35; o.v.x *= .6; o.v.z *= .6; o.r *= .5; } if (o.t < 1 && Math.random() < dt * 5) emit(o.p, '#ff8a2a', .6, 1.2, .4, .7, true, FIRE[0]); } o.p.addScaledVector(o.v, dt); put(o.p, Math.max(0, 1 - o.t / 2.8) ** .6 * o.s, o.c, o.how === 1 ? o.t * o.r : 0); return o.t < 2.8; });
  blocks.count = b; blocks.instanceMatrix.needsUpdate = true; if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
  for (const o of puffs) if (o.t < 1) { o.t += dt / o.l; const k = Math.min(1, o.t); o.s.position.addScaledVector(o.v, dt); o.s.material.rotation += o.sp * dt; o.s.scale.setScalar(o.a + (o.b - o.a) * Math.sqrt(k)); o.s.material.opacity = o.o * (1 - k) * Math.min(1, k * 12 + .4); if (o.t >= 1) o.s.visible = false; }
}

/* ---------- camera, labels, overhead view and the words under the battle ---------- */
let mode = 'wide', cx = 0, sway = 0; const eye = V(0, 60, 90), look = V(), cup = V(0, 1, 0);
function camera(dt, snap) {
  const {W, H: VH, az, pitch} = api.view(), asp = W / VH, fov = mode === 'chase' ? 58 : 40; if (cam.aspect !== asp || cam.fov !== fov) { cam.aspect = asp; cam.fov = fov; cam.updateProjectionMatrix(); }
  const slim = asp < 1.05, half = slim ? 27 : 54, tan = Math.tan(fov * Math.PI / 360), dist = half / (tan * asp); cx += ((slim ? clamp(api.pos() * K, -30, 30) : 0) - cx) * Math.min(1, dt * 2 + (snap ? 1 : 0)); if (!paused && !still) sway += dt * .12;
  let k = Math.min(1, dt * (mode === 'chase' ? 8 : 4)); const e = t1, l = t2; t0.copy(UP);
  if (mode === 'chase') { if (!seen || seen.role === 'home') { seen = pickOne(jets.filter(j => j.role === 'front')) || null; snap = true; } if (seen) { e.copy(seen.pos).addScaledVector(seen.d, -9.5).add(t3.set(0, 2.9, 0)); e.y = Math.max(H(e.x, e.z) + 1.6, e.y); l.copy(seen.pos).addScaledVector(seen.d, 14); if (seen.role !== 'down') t0.lerp(seen.u, .45).normalize(); } else { e.copy(eye); l.copy(look); } }
  else if (mode === 'top') { const d = Math.max(dist, 32 / tan); e.set(cx, d, 1); l.set(cx, 0, 0); }
  else { const d = Math.max(dist * 1.0, slim ? 0 : 62), a = az + Math.sin(sway) * .1, p = Math.max(.12, pitch - .07); e.set(cx + Math.sin(a) * Math.cos(p) * d, Math.sin(p) * d + 4, Math.cos(a) * Math.cos(p) * d); l.set(cx, slim ? 2 : -3, 0); }
  if (snap) k = 1; eye.lerp(e, k); look.lerp(l, k); cup.lerp(t0, k).normalize(); cam.up.copy(cup); cam.position.copy(eye); if (shake > .02) { cam.position.add(t3.set(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(shake * .7)); shake *= Math.pow(.03, dt); } cam.lookAt(look); cam.updateMatrixWorld(); sky.position.copy(cam.position);
}
let mk = [], mkFor = '', pops = []; const wt = new Map();
function tag(html, cls) { const d = document.createElement('div'); d.className = 'bj-tag ' + (cls || ''); d.innerHTML = html; $('btTags').append(d); return d; }
function put(d, x, y, z, low) { const {W, H: VH} = api.view(); t1.set(x, y, z).project(cam); const w = d.w || (d.w = d.offsetWidth / 2), a = (t1.x + 1) / 2 * W, b = (1 - t1.y) / 2 * VH, ok = t1.z < 1 && a > -w && a < W + w && b > (W < 700 ? 150 : 104) && b < VH - (innerWidth > 900 ? low || 140 : 30); d.style.visibility = ok ? 'visible' : 'hidden'; if (ok) d.style.transform = `translate(${clamp(a, w + 6, W - w - 6)}px,${b}px) translate(-50%,0)`; }
function pop(q, a, b, c) { if (!labels.on || pops.length > 2 || (mode === 'chase' && (!seen || seen.pos.distanceTo(q) > 45))) return; const near = pops.filter(o => o.p.distanceTo(q) < 22).length; const d = tag(`<b>${a}</b>${b}`, 'bj-pop'); d.style.setProperty('--c', c); pops.push({d, p: q.clone().add(t9.set(0, near * 6, 0)), t: 0}); }
function labels(dt) {
  labels.on = !document.hidden; const key = api.center() + '/' + api.step(), at = b => usd(b * api.step()), hide = mode === 'chase' || api.over();
  if (key !== mkFor) { mkFor = key; mk.forEach(m => m.d.remove()); mk = [-18, -12, -6, 6, 12, 18].map(s => ({s, d: tag(at(api.center() + s), 'bj-mark')})).concat([[1, 'Blue wins', BLUE], [-1, 'Red wins', RED]].map(([s, t, c]) => ({s: s * HALF, d: tag(`<b style="color:${c}">${t}</b>${at(api.center() + s * HALF)}`)}))); }
  for (const m of mk) { put(m.d, m.s * K, 1, 24); if (hide || Math.abs(m.s - api.pos()) < 3.2 || posts.some(w => w.z > 5 && Math.abs(X(w.b) - m.s * K) < 9) || (api.view().W < 760 && Math.abs(m.s) === 12)) m.d.style.visibility = 'hidden'; }
  if (!labels.p) labels.p = tag('', 'bj-price'); const pt = 'Price ' + usd(api.mid()); if (labels.p.t !== pt) { labels.p.textContent = labels.p.t = pt; labels.p.w = 0; } put(labels.p, api.pos() * K, .5, 26, 92); if (hide) labels.p.style.visibility = 'hidden';
  for (const [w, d] of wt) if (!posts.includes(w)) { d.remove(); wt.delete(w); }
  for (const w of posts) { let d = wt.get(w); if (!d) { wt.set(w, d = tag('', 'bj-wall')); d.style.setProperty('--c', col(w.s)); } const t = `<b>${api.view().W < 700 ? '' : w.s > 0 ? 'Sell wall, ' : 'Buy wall, '}${btcT(w.q)} BTC</b><i><u style="width:${Math.round(Math.min(1, w.q / w.peak) * 100)}%"></u></i>${w.hit ? '<em>Under attack</em>' : at(w.b)}`; if (d.t !== t) { d.t = t; d.innerHTML = t; d.w = 0; } put(d, X(w.b), 0, w.z + 6); if (hide) d.style.visibility = 'hidden'; }
  pops = pops.filter(o => { o.t += dt; o.d.style.opacity = Math.min(1, (2.6 - o.t) * 2); put(o.d, o.p.x, o.p.y + 3 + o.t * 1.3, o.p.z, 150); if (o.t > 2.6) o.d.remove(); return o.t <= 2.6; });
}
const sc = $('bjScope'), sg = sc && sc.getContext('2d'); let scT = 0, sweep = 0;
function scope(dt) {                    // the overhead picture in the corner: same symbols, no perspective
  if (!sg || !sc.offsetParent) return; sweep += dt * .5; if ((scT -= dt) > 0) return; scT = .08; const d = Math.min(2, devicePixelRatio || 1), w = sc.clientWidth, h = sc.clientHeight; if (sc.width !== Math.round(w * d)) { sc.width = Math.round(w * d); sc.height = Math.round(h * d); } sg.setTransform(d, 0, 0, d, 0, 0);
  const x = v => w / 2 + v / 54 * w / 2, y = v => h / 2 + v / 24 * h / 2, f = x(api.pos() * K); sg.fillStyle = '#0c2036'; sg.fillRect(0, 0, f, h); sg.fillStyle = '#2d1214'; sg.fillRect(f, 0, w - f, h); sg.strokeStyle = '#ffffff16'; sg.lineWidth = 1; sg.beginPath(); for (let i = -48; i <= 48; i += 12) { sg.moveTo(x(i), 0); sg.lineTo(x(i), h); } for (let i = -12; i <= 12; i += 12) { sg.moveTo(0, y(i)); sg.lineTo(w, y(i)); } sg.stroke();
  if (!still) { const s = (sweep % 1.2) / 1.2 * w, l = sg.createLinearGradient(s - 50, 0, s, 0); l.addColorStop(0, '#ffffff00'); l.addColorStop(1, '#ffffff1c'); sg.fillStyle = l; sg.fillRect(s - 50, 0, 50, h); }
  for (const p of posts) { const k = 4 + size(p, p.q) / 36 * 6; sg.fillStyle = col(p.s); sg.fillRect(x(X(p.b)) - k, y(p.z) - k, k * 2, k * 2); if (p.hit) { sg.strokeStyle = OR; sg.lineWidth = 2; sg.strokeRect(x(X(p.b)) - k - 3, y(p.z) - k - 3, k * 2 + 6, k * 2 + 6); } }
  sg.strokeStyle = OR; sg.lineWidth = 2.5; sg.beginPath(); sg.moveTo(f, 0); sg.lineTo(f, h); sg.stroke(); sg.lineCap = sg.lineJoin = 'round'; sg.lineWidth = 2; for (const j of jets) { if (j.role === 'down') continue; const a = x(j.pos.x), b = y(j.pos.z); sg.strokeStyle = j.side > 0 ? '#9ccbff' : '#ff9a94'; sg.beginPath(); if (j.side > 0) { sg.moveTo(a - 4, b + 4); sg.lineTo(a - 4, b); sg.arc(a, b, 4, Math.PI, 0); sg.lineTo(a + 4, b + 4); } else { sg.moveTo(a - 4.5, b + 4); sg.lineTo(a, b - 4.5); sg.lineTo(a + 4.5, b + 4); } sg.stroke(); }
  sg.fillStyle = '#fff3d6'; for (const s of shots) if (s.t >= 0) sg.fillRect(x(s.pos.x) - 1, y(s.pos.z) - 1, 2.5, 2.5);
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
{ const b = $('btSym'); if (b) b.onclick = () => { syms = !syms; b.classList.toggle('on', syms); b.setAttribute('aria-pressed', syms); if (paused) paint(0); }; }
return {
  scene, cam, trade, liq, jets: () => jets, down: () => down,
  frame(dt, real) {                    // dt slows down for whales, real doesn't
    sync(real); if (first) { first = false; relief(); camera(1, true); for (let i = 0; i < 160; i++) { fly(.05); if (i % 4 === 0) paint(.05); } down = [0, 0]; }
    if (!paused) fly(dt); paint(paused ? 0 : dt); camera(real); labels(real); scope(real); if ((wT -= real) < 0) { wT = 1; words(); }
  },
  wallEnd(w, smashed) { const o = posts.find(o => o.b === w.b && o.s === w.side); if (o) { o.peak = w.peak; leave(o, smashed ? 1 : 2); } },
  round() { down = [0, 0]; }, open() { opened = clock; wT = 0; for (const [, d] of wt) d.w = 0; mk.forEach(m => m.d.w = 0); if (labels.p) labels.p.w = 0; },
  view(m) { mode = m === 'front' ? 'chase' : m; seen = null; camera(.01, true); }, pause(x) { return paused = x === undefined ? !paused : x; },
  at(b) { const {W, H: VH} = api.view(), o = posts.find(o => o.b === b); t1.set(X(b), 9, o ? o.z : 0).project(cam); return [(t1.x + 1) / 2 * W, (1 - t1.y) / 2 * VH]; }
};
};
