// Battlefield sky: time of day from the visitor's own clock, and weather. Shared by js/battle-forces.js and js/battle-jets.js.
// BWSky.time: 'auto' (the clock), 'day', 'dusk' or 'night'. BWSky.weather: 'clear', 'fog', 'rain' or 'storm', set by js/battle.js from the market through BWSky.read(). A view makes one with
// BWSky(T, scene, cam, still) and calls step(dt) every frame; it gets back numbers from 0 to 1 and draws the rain and lightning itself.
window.BWSky = (T, scene, cam, still, space) => {
  const lite = matchMedia('(pointer:coarse)').matches, N = lite ? 900 : 2400, e = {day: 0, night: 0, oc: 0, wet: 0, swell: 0, mist: 0, bolt: 0}, seed = new Float32Array(N * 6), end = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { const a = [Math.random(), Math.random(), Math.random()]; seed.set(a, i * 6); seed.set(a, i * 6 + 3); end[i * 2 + 1] = 1; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(seed, 3)); g.setAttribute('k', new T.BufferAttribute(end, 1));
  const u = {t: {value: 0}, a: {value: 0}, l: {value: 1}, cp: {value: new T.Vector3()}}, rain = new T.LineSegments(g, new T.ShaderMaterial({transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute float k;uniform float t;uniform vec3 cp;varying float v;void main(){vec3 b=vec3(84.,54.,84.),q=position*b;q.y-=t*(44.+position.x*12.);q.x+=t*7.;q=mod(q-cp+b*.5,b)-b*.5;v=(1.-k*.85)*smoothstep(1.,.55,length(q/b)*2.);q+=cp+k*vec3(-.26,1.9,0.);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}', fragmentShader: 'uniform float a,l;varying float v;void main(){gl_FragColor=vec4(vec3(.62,.72,.82)*l,v*a);}'}));
  rain.frustumCulled = false; rain.renderOrder = 8; rain.visible = false; if (!space) scene.add(rain);
  const bp = new Float32Array(26 * 18), bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(bp, 3)); const bolt = new T.Mesh(bg, new T.MeshBasicMaterial({color: new T.Color('#dbe6ff').multiplyScalar(3), transparent: true, depthWrite: false, fog: false, side: T.DoubleSide})); bolt.frustumCulled = false; bolt.visible = false; if (!space) scene.add(bolt);
  let first = true, next = 3, x0 = 0; const f = new T.Vector3();
  function strike() { let x = Math.random() * 130 - 65, y = 62; const z = -70 - Math.random() * 40; for (let i = 0; i < 26; i++) { const nx = x + (Math.random() - .5) * 7, ny = y - 2.5, w = .3 * (1 - i / 34); bp.set([x - w, y, z, x + w, y, z, nx + w, ny, z, x - w, y, z, nx + w, ny, z, nx - w, ny, z], i * 18); x = nx; y = ny; } bg.attributes.position.needsUpdate = true; e.bolt = 1; }
  return {e, step(dt) {
    const s = BWSky.light(), w = BWSky.kinds[BWSky.weather] || BWSky.kinds.clear, k = first ? 1 : Math.min(1, Math.max(dt, .016) * 1.4); first = false; for (const n of ['day', 'night']) e[n] += (s[n] - e[n]) * k; for (const n of ['oc', 'wet', 'swell', 'mist']) e[n] += ((w[n] || 0) - e[n]) * k;
    u.t.value += dt; u.a.value = e.wet * (.16 + .16 * e.oc); u.l.value = .35 + e.day * .75 + e.bolt; rain.visible = e.wet > .02; cam.getWorldDirection(f); u.cp.value.copy(cam.position).addScaledVector(f, 34);
    e.bolt *= Math.pow(.015, dt); if (w.bolts && !still && (next -= dt) < 0) { next = 5 + Math.random() * 7; strike(); } bolt.visible = e.bolt > .12; bolt.material.opacity = Math.min(1, e.bolt * 1.3); return e;      // one soft flash at a time, never a strobe; none if the visitor asked for less motion
  }};
};
BWSky.time = 'auto'; BWSky.weather = 'clear'; BWSky.now = () => new Date();
BWSky.kinds = {clear: {}, fog: {mist: 1, oc: .55}, rain: {oc: .7, wet: .75, swell: .35, mist: .28}, storm: {oc: 1, wet: 1, swell: 1, mist: .34, bolts: true}};
// The market's weather, from one-minute candles [seconds, low, high, open, close, volume], oldest first. The last 15 minutes are ranked against every
// other 15-minute stretch of the past day, and must also be far enough from the usual (the median) to count, so a dead calm day has no storms.
BWSky.read = c => {
  const N = 15, sw = [], vo = []; let a = 0, b = 0; if (c.length < 300) return null; const ch = c.map((x, i) => i ? (x[4] - c[i - 1][4]) ** 2 : 0);
  for (let i = 1; i < c.length; i++) { a += ch[i]; b += c[i][5] || 0; if (i > N) { a -= ch[i - N]; b -= c[i - N][5] || 0; } if (i >= N) { sw.push(Math.sqrt(Math.max(0, a) / N)); vo.push(Math.max(0, b)); } }
  const look = l => { const v = l[l.length - 1], o = [...l].sort((x, y) => x - y), m = o[o.length >> 1] || 1e-9; return {x: v / m, rank: o.filter(q => q < v).length / o.length}; }, s = look(sw), v = look(vo);
  return {kind: s.rank >= .95 && s.x >= 2 ? 'storm' : s.rank >= .85 && s.x >= 1.4 ? 'rain' : v.rank <= .1 && v.x <= .6 ? 'fog' : 'clear', swing: s.x, volume: v.x};
};
BWSky.sun = d => {                            // sunrise and sunset by the calendar, for a middle northern latitude: no location needed
  const jan = new Date(d.getFullYear(), 0, 1), jul = new Date(d.getFullYear(), 6, 1), dst = d.getTimezoneOffset() < Math.max(jan.getTimezoneOffset(), jul.getTimezoneOffset()) ? 1 : 0, len = 12.1 - 2.8 * Math.cos(((d - jan) / 864e5 + 10) / 365 * Math.PI * 2), noon = 12.4 + dst; return [noon - len / 2, noon + len / 2];
};
BWSky.light = () => {
  const m = BWSky.time; if (m !== 'auto') return {day: m === 'day' ? 1 : 0, night: m === 'night' ? 1 : 0}; const d = BWSky.now(), h = d.getHours() + d.getMinutes() / 60, [r, s] = BWSky.sun(d), st = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return {day: st(r + .1, r + 1.2, h) * (1 - st(s - 1.2, s - .1, h)), night: 1 - st(r - .9, r, h) * (1 - st(s, s + .9, h))};
};
