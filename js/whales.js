/* Whale watch (whale-watch.html). Whales swim at a depth set by how long their coins had been still.
   Newest blocks: read live from mempool.space's public API, starting from the ones the hourly job saved.
   Past week: data/whales.json (scripts/update_whales.py). "Moved" leaves out coins sent back to an address they came from. */
(function(){
const $ = i => document.getElementById(i), F = window.BWFeed, sea = $('whSea'); if (!sea || !F) return;
const RM = matchMedia('(prefers-reduced-motion:reduce)').matches, phone = () => innerWidth <= 760, n0 = F.n0, H = 3600, D = 86400, Y = 31557600, OLD = 5 * Y;
const wait = ms => new Promise(r => setTimeout(r, ms)), px = () => (window.BWLive && BWLive.price) || 0, usd = v => { const p = px(); return p ? F.big(v * p) : ''; };
const want = phone() ? 3 : 6, blocks = new Map(), all = new Map();      // height -> {h, t, m: moves}; txid -> move
let week = null, view = 'now', min = 100, ord = 'v', sel = null, mine = false, more = false, ws = [], state = 'load';
const keep = m => { if (!/^[0-9a-f]{64}$/.test(m.id)) return null; if (!all.has(m.id)) all.set(m.id, m); return all.get(m.id); };
const btc = v => v >= 100 ? n0(v) : v.toFixed(1), old = x => x.a >= OLD, show = x => x.v >= min || (min === 100 && old(x));
const slept = s => s >= Y ? `${(s / Y).toFixed(1)} years` : s >= 172800 ? `${Math.round(s / D)} days` : s >= 7200 ? `${Math.round(s / H)} hours` : 'under 2 hours';
const when = t => new Date(t * 1e3).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}), dayOf = t => new Date(t * 1e3).setHours(0, 0, 0, 0);
const went = x => x.o > 20 ? `Paid out to ${n0(x.o)} places, likely an exchange or service` : x.v - x.m < 1 ? (x.i > 20 ? `${n0(x.i)} piles gathered into one` : x.o === 1 ? 'To one address' : 'Nearly all to one address') : `Split up. The largest piece was ${btc(x.m)} BTC`;
const newest = () => { const top = Math.max(0, ...blocks.keys()); return [...blocks.values()].filter(b => b.h > top - want).sort((p, q) => q.h - p.h); }, nowMoves = () => newest().flatMap(b => b.m), moves = () => view === 'week' ? week.moves : nowMoves();
const from = () => Math.max(week.since, week.updated - 7 * D), whole = () => week.updated - week.since > 6.9 * D, span = () => whole() ? 'in the past week' : `since ${new Date(from() * 1e3).toLocaleDateString('en-US', {month: 'long', day: 'numeric'})}`;

/* ---------- the block whale: a voxel sperm whale, drawn once per swim frame ---------- */
const TOP=[4,5,5,5,6,6,6,7,7,8,7,7,8,8,8,8,8,8,8,8,8,8,7],BOT=[4,4,4,3,3,3,2,2,2,1,1,1,1,1,1,1,2,2,2,2,2,3,3],WZ=[0,0,1,1,1,2,2,2,2,3,3,3,3,3,3,3,3,3,3,3,3,3,2];
const VX=new Map(),K=(u,y,z)=>u+','+y+','+z,put=(u,y,z,k)=>VX.set(K(u,y,z),{u,y,z,k});
for(let z=-5;z<=5;z++){const q=Math.abs(z);if(q>1&&q<6)put(0,4,z,0);if(q<5)put(1,4,z,0);if(q<3)put(2,4,z,0)}
TOP.forEach((t,i)=>{const u=i+3,b=BOT[i],w=WZ[i];for(let y=b;y<=t;y++)for(let z=-w;z<=w;z++){if(w>1&&Math.abs(z)===w&&(y===t||y===b))continue;put(u,y,z,y<=b+1&&u>7?1:0)}});
for(let u=18;u<=23;u++)for(let z=-1;z<=1;z++)put(u,1,z,1);
put(17,4,3,2);for(const[u,y]of[[15,1],[14,1],[14,0],[13,0],[13,-1],[12,-1]])for(const z of[4,5])put(u,y,z,0);
const VL=[...VX.values()].sort((p,q)=>p.z-q.z||p.y-q.y||p.u-q.u);
const PAL={s:[['#b4c6d6','#768ea4','#4c6176'],['#d6e0e9','#a3b4c3','#74879a'],['#0e0e10','#0e0e10','#0e0e10']],o:[['#ffc477','#e88914','#985405'],['#ffe0b3','#f3b362','#b87424'],['#0e0e10','#0e0e10','#0e0e10']]};
const NF=28,CW=520,CH=226,U=16.2,fr={};
function frames(c){if(fr[c])return fr[c];return fr[c]=Array.from({length:NF},(_,f)=>{const k=document.createElement('canvas');k.width=CW;k.height=CH;const g=k.getContext('2d'),ph=f/NF*Math.PI*2,zx=.36,zy=.3;g.lineJoin='round';g.lineWidth=1;g.strokeStyle='rgba(8,12,18,.28)';
 const qd=(a,col)=>{g.fillStyle=col;g.beginPath();a.forEach((p,i)=>g[i?'lineTo':'moveTo'](p[0],p[1]));g.closePath();g.fill();g.stroke()};
 for(const v of VL){const dy=Math.sin(ph-v.u*.24)*2.1*Math.pow(1-v.u/27,1.6)+(v.z>3&&v.u>10?Math.sin(ph+1)*.35*(v.z-3):0),P=(u,y,z)=>[44+(u-z*zx)*U,CH-44-(y+dy-z*-zy*-1)*U*.98],p=PAL[c][v.k],{u,y,z}=v,has=(a,b,d)=>VX.has(K(u+a,y+b,z+d));
  if(!has(0,1,0))qd([P(u,y+1,z+1),P(u+1,y+1,z+1),P(u+1,y+1,z),P(u,y+1,z)],p[0]);if(!has(1,0,0))qd([P(u+1,y,z+1),P(u+1,y+1,z+1),P(u+1,y+1,z),P(u+1,y,z)],p[2]);if(!has(0,0,1))qd([P(u,y,z+1),P(u+1,y,z+1),P(u+1,y+1,z+1),P(u,y+1,z+1)],p[1])}
 return k})}
const pal = x => old(x) ? 'o' : 's';

/* ---------- the sea ---------- */
const cv = $('whC'), box = $('whIn'), g = cv.getContext('2d'); let SW, SH, off, dpr, cols = [], SY = 86, parts = [], sp = [], run = 0;
const MK = () => [[2 * H, 0], [D, phone() ? .27 : .15], [30 * D, .38], [Y, .57], [OLD, .76], [16 * Y, .97]]; let mk = MK();
const depth = a => { const l = Math.log(Math.max(a, 2 * H)); for (let i = 1; i < mk.length; i++) if (a <= mk[i][0] || i === mk.length - 1){ const p = Math.log(mk[i - 1][0]), q = Math.log(mk[i][0]); return mk[i - 1][1] + (mk[i][1] - mk[i - 1][1]) * Math.min(1, (l - p) / (q - p)); } };
const yOf = a => SY + 62 + depth(a) * (SH - SY - 150);
const cube = (g, x, y, s, c) => { const h = s * .5, w = s * .9, f = (a, k) => { g.fillStyle = k; g.beginPath(); a.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.fill(); }; f([[x, y + h / 2], [x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h]], c[0]); f([[x, y + h / 2], [x + w / 2, y + h], [x + w / 2, y + h * 2], [x, y + h * 1.5]], c[1]); f([[x + w, y + h / 2], [x + w / 2, y + h], [x + w / 2, y + h * 2], [x + w, y + h * 1.5]], c[2]); };
const OC = ['#ffb861', '#d87a0c', '#8f4f06'], SC = ['#b4c6d6', '#768ea4', '#4c6176'], ZC = ['#62626f', '#454550', '#2f2f38'];
const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3), io = t => { t = Math.max(0, Math.min(1, t)); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
// which whales fit in the water: every old one first, then the biggest
let cast = function(){ const L = moves().filter(show), cap = phone() ? 7 : innerWidth < 1100 ? 9 : view === 'week' ? 12 : 14, O = L.filter(old).sort((p, q) => q.v - p.v), z = O.slice().sort((p, q) => q.a - p.a)[0], o = O.length ? [z, ...O.filter(x => x !== z)].slice(0, phone() ? 4 : 6) : [];
  return [...o, ...L.filter(x => !o.includes(x)).sort((p, q) => q.v - p.v).slice(0, cap - o.length)].sort((p, q) => q.v - p.v); };
function layout(intro){ const r = sea.getBoundingClientRect(), S = phone(), foc = document.activeElement && document.activeElement._id; SW = r.width; SH = r.height; mk = MK(); dpr = Math.min(2, devicePixelRatio || 1); cv.width = SW * dpr; cv.height = SH * dpr; const iw = Math.min(1240, SW), L0 = S ? 62 : 176; off = (SW - iw) / 2;
  if (view === 'week'){ const end = new Date(dayOf(week.updated)), nd = Math.min(7, 1 + Math.round((end - dayOf(from())) / 864e5));      // only days that have been read
    cols = [...Array(nd)].map((_, i) => { const d = new Date(end); d.setDate(d.getDate() - nd + 1 + i); return {k: +d, n: d.toLocaleDateString('en-US', S ? {weekday: 'short'} : {weekday: 'short', month: 'short', day: 'numeric'})}; }); }
  else { const top = Math.max(0, ...blocks.keys()); cols = top ? [...Array(want)].map((_, i) => { const h = top - want + 1 + i; return {k: h, n: n0(h)}; }) : [...Array(want)].map((_, i) => ({k: -i, n: ''})); }
  cols.forEach((c, i) => { c.x = off + L0 + (i + .5) * (iw - L0 - 20) / cols.length; });
  const L = cast(), kOf = view === 'week' ? d => dayOf(d.t) : d => d.h, mx = L[0] ? Math.sqrt(L[0].v) : 1, k = Math.min(Math.max(3, Math.min(6.5, SW / 200)) * (S ? 1.02 : 1), (view === 'week' ? (S ? 130 : Math.min(215, SW / 5.6)) : S ? 185 : 300) / mx), was = new Map(ws.map(w => [w.d.id, w])), now = performance.now(); let fresh = 0;
  ws = L.map(d => { const w = Math.max(S ? 44 : 50, Math.sqrt(d.v) * k), c = cols.find(c => c.k === kOf(d)); return c && {d, w, h: w * CH / CW, cx: c.x, y0: yOf(d.a), c, ph: parseInt(d.id.slice(0, 4), 16) % 628 / 100}; }).filter(Boolean);
  const pl = []; for (const w of ws){ let best = null; for (const dy of [0, 18, 36, 56, 80, 104]) for (const dx of [0, 24, -24, 48, -48, 76, -76, 106, -106, 140, -140, 175, -175, 215, -215, 270, -270, 330, -330]){ const x = Math.max(off + (S ? Math.max(38, w.w / 2) + 44 : L0 + w.w / 2 - 46), Math.min(off + iw - Math.max(w.w / 2, S ? 38 : 52) - 6, w.cx + dx)), y = Math.min(w.y0 + dy, SH - w.h / 2 - (S ? 26 : 42)), lw = S ? 36 : 52, b = {l: Math.min(x - w.w / 2 - 4, x - lw), r: Math.max(x + w.w / 2 + 4, x + lw), t: y - w.h / 2, b: y + w.h / 2 + (S ? 20 : 40)};
      const hit = pl.reduce((s, p) => s + Math.max(0, Math.min(b.r, p.r) - Math.max(b.l, p.l)) * Math.max(0, Math.min(b.b, p.b) - Math.max(b.t, p.t)), 0), sc = Math.abs(x - w.cx) + dy * (S ? 1.6 : 2.2) + hit * 6; if (!best || sc < best.sc) best = {x, y, b, sc}; } w.x = best.x; w.y = best.y; pl.push(best.b); }
  ws.forEach(w => { const o = was.get(w.d.id); if (o && !intro){ w.t0 = o.t0; w.br = o.br; w.sp = o.sp; const p = o.pos || [o.x, o.y]; if (!o.br && Math.hypot(p[0] - w.x, p[1] - w.y) > 6){ w.fx = p[0]; w.fy = p[1]; w.ft = now; } } else w.t0 = now + 150 + fresh++ * 150; });
  const dn = S ? ['', '1 day', '1 month', '1 year', '5 years', ''] : ['A few hours asleep', 'A day', 'A month', 'A year', 'Five years', 'Since the early days'], wk = week && view === 'now' ? week.moves.filter(old).length : 0;
  const none = state === 'load' && !L.length ? 'Reading the newest blocks…' : state === 'off' && !L.length ? 'Can’t reach mempool.space right now. Trying again in a minute.' : ws.some(w => old(w.d)) ? '' : view === 'week' ? `Nothing asleep this long has moved ${span()}.` : `Nothing this old in these blocks.${wk ? ` <button type="button" id="whW">${wk === 1 ? 'One old whale' : wk + ' old whales'} came up ${whole() ? 'this week' : span()}</button>` : ''}`;
  box.innerHTML = mk.map((m, i) => `<span class="wh-dm${i > 3 ? ' o' : ''}" style="top:${yOf(m[0]) + (i ? 0 : -6)}px">${dn[i]}</span>`).join('') + cols.map(c => `<span class="wh-bl" style="left:${c.x - off}px">${S && view === 'now' ? c.n.slice(-3) : c.n}</span>`).join('') + (none ? `<p class="wh-no" style="top:${yOf(OLD) + 20}px">${none}</p>` : '');
  if ($('whW')) $('whW').onclick = () => go('week');
  ws.forEach(w => { const b = document.createElement('button'); b.type = 'button'; b._id = w.d.id; b.className = 'wh-wl'; b.style.cssText = `left:${w.x - off - w.w / 2}px;top:${w.y - w.h / 2}px;width:${w.w}px;height:${w.h}px`; b.setAttribute('aria-pressed', sel === w.d); b.setAttribute('aria-label', `${btc(w.d.v)} BTC, asleep for ${slept(w.d.a)}, ${when(w.d.t)}`); b.innerHTML = `<span>${btc(w.d.v)} BTC<small>${slept(w.d.a)}</small></span>`; b.onclick = () => { mine = true; pick(w.d, 1); }; box.append(b); w.b = b; if (foc === w.d.id) b.focus({preventScroll: true});
    const ms = w.t0 - now + 900; if (RM || ms <= 0) b.classList.add('in'); else setTimeout(() => b.classList.add('in'), ms); });
  if (!parts.length) parts = Array.from({length: S ? 34 : 80}, () => ({x: Math.random(), y: Math.random(), s: 1.5 + Math.random() * 2.6, v: .004 + Math.random() * .01}));
  if (!run) draw(now); }
function draw(now){ g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, SW, SH); const t = now / 1000;
  mk.forEach((m, i) => { if (!i) return; const y = yOf(m[0]); g.strokeStyle = i > 3 ? 'rgba(247,147,26,.28)' : 'rgba(180,198,214,.13)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y); g.lineTo(SW, y); g.stroke(); });
  for (const p of parts){ const y = SY + 10 + ((p.y - t * p.v * .6) % 1 + 1) % 1 * (SH - SY - 10), x = ((p.x + Math.sin(t * .2 + p.y * 9) * .004) % 1 + 1) % 1 * SW; g.fillStyle = `rgba(190,210,228,${.10 + .12 * Math.sin(p.y * 40 + t)})`; g.fillRect(x, y, p.s, p.s); }
  for (const w of ws){ const on = sel === w.d, q = RM ? 1 : ease((now - w.t0 - 800) / 700); if (q <= 0) continue; const a = w.pos || [w.x, w.y], y1 = a[1] - w.h * .3, y0 = SY + 6; g.strokeStyle = on ? 'rgba(247,147,26,.95)' : 'rgba(180,198,214,.22)'; g.lineWidth = on ? 2 : 1; g.setLineDash(on ? [] : [2, 5]); g.beginPath(); g.moveTo(w.c.x, y0 + (y1 - y0) * (1 - q)); g.bezierCurveTo(w.c.x, (y0 + y1) / 2, a[0], (y0 + y1) / 2, a[0], y1); g.stroke(); g.setLineDash([]); }
  g.beginPath(); for (let x = 0; x <= SW + 8; x += 8){ const y = SY + Math.sin(x * .012 + t * .9) * 3 + Math.sin(x * .027 - t * .6) * 1.8; g[x ? 'lineTo' : 'moveTo'](x, y); } g.strokeStyle = '#5d7489'; g.lineWidth = 2; g.stroke();
  const cs = phone() ? 26 : 36; cols.forEach((c, i) => { const b = RM ? 0 : Math.sin(t * 1.1 + i * 1.3) * 2.5; cube(g, c.x - cs * .45, SY - cs * .86 + b, cs, ws.some(w => w.c === c) ? OC : ZC); });
  for (const w of ws){ const e = RM ? 1 : ease((now - w.t0) / 1300); let bx = w.x, by = w.y; if (w.ft){ const k = RM ? 1 : io((now - w.ft) / 1200); if (k >= 1) w.ft = 0; else { bx = w.fx + (w.x - w.fx) * k; by = w.fy + (w.y - w.fy) * k; } }
    let x = bx - (1 - e) * (bx + w.w), y = by + (RM ? 0 : Math.sin(t * .7 + w.ph) * 4), rot = RM ? 0 : Math.sin(t * .7 + w.ph + 1) * .018, fast = 1; const moving = w.ft || w.br;
    if (w.br && !RM){ const u = (now - w.br) / 2700; if (u >= 1) w.br = 0; else { fast = 2.1; const up = SY + w.h * .16, dx = w.c.x; if (u < .42){ const k = io(u / .42); x += (dx - x) * k; y += (up - y) * k; rot -= Math.sin(k * Math.PI) * .42; } else if (u < .58){ x = dx; y = up + Math.sin(t * 3) * 2; rot = -.1 * (1 - (u - .42) / .16); if (!w.sp){ w.sp = 1; for (let i = 0; i < 30; i++) sp.push({x: x + w.w * .33, y: y - w.h * .3, vx: (Math.random() - .5) * 90, vy: -150 - Math.random() * 130, t: now, s: 4 + Math.random() * 6}); } } else { const k = io((u - .58) / .42); x = dx + (x - dx) * k; y = up + (y - up) * k; rot += Math.sin(k * Math.PI) * .38; } } }
    w.pos = [x, y]; const f = frames(pal(w.d))[RM ? 0 : Math.floor((t * 11 * fast / (.7 + w.w / 260) + w.ph * 4)) % NF]; g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = sel && sel !== w.d ? .82 : 1; g.imageSmoothingQuality = 'high'; g.drawImage(f, -w.w / 2, -w.h / 2, w.w, w.h); g.restore();
    w.b.style.transform = moving ? `translate(${x - w.x}px,${y - w.y}px)` : ''; }
  sp = sp.filter(p => now - p.t < 1500); for (const p of sp){ const d = (now - p.t) / 1000, y = p.y + p.vy * d + 190 * d * d; if (y > SY + 4 && d > .3) continue; g.globalAlpha = 1 - d / 1.5; cube(g, p.x + p.vx * d, y, p.s, SC); g.globalAlpha = 1; } }
const loop = n => { if (!run) return; draw(n); requestAnimationFrame(loop); };
new IntersectionObserver(e => { const v = e[0].isIntersecting && !RM; if (v && !run){ run = 1; requestAnimationFrame(loop); } else if (!v) run = 0; }).observe(sea);

/* ---------- the picked move ---------- */
function flow(x){const n=x.o>20?x.o:x.o===1?1:2,ys=[...Array(Math.min(n,26))].map((_,i)=>n===1?32:n===2?[24,54][i]:4+i*56/25),c=x.a>=5*Y?'#f7931a':'#8fa9c1';return`<svg class="wh-fl" viewBox="0 0 340 64" role="img" aria-label="${went(x)}">${ys.map((y,i)=>{const w=n===1?20:n===2?[Math.max(3,22*x.m/x.v),Math.max(2,22*(1-x.m/x.v))][i]:1.5;return`<path d="M44 32C170 32 170 ${y} 300 ${y}" fill="none" stroke="${c}" stroke-opacity=".55" stroke-width="${w}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="0">${RM?'':'<animate attributeName="stroke-dashoffset" from="1" to="0" dur=".9s" fill="freeze" calcMode="spline" keySplines=".2 .8 .2 1" keyTimes="0;1"/>'}</path><rect x="300" y="${y-Math.max(w,2)/2}" width="${n>2?16:26}" height="${Math.max(w,2)}" rx="2" fill="${c}"/>`}).join('')}<rect x="8" y="18" width="36" height="28" rx="4" fill="${c}"/></svg>`}
function card(){ const d = sel; if (!d){ $('whP').innerHTML = `<p>${state === 'load' ? 'Reading the newest blocks…' : moves().length ? 'Pick a whale to see where its coins went.' : state === 'off' ? 'The live blocks can’t be read right now.' : 'No big moves in these blocks. New ones are added as they’re found.'}</p>`; return; }
  $('whP').innerHTML = `<div class="a">${btc(d.v)} BTC<small>${usd(d.v)}</small></div><p>These coins had been still for <b>${slept(d.a)}</b> before they moved on ${when(d.t)}. ${went(d)}.</p><div class="f">${flow(d)}</div><a class="wh-go" href="https://mempool.space/tx/${d.id}" target="_blank" rel="noopener">See the payment ↗</a>`; }
function pick(d, up){ const ch = sel !== d; sel = d; ws.forEach(w => { w.b.setAttribute('aria-pressed', w.d === d); if (w.d === d && up && !RM && !w.br){ w.br = performance.now(); w.sp = 0; } });
  if (ch) card(); document.querySelectorAll('.wh-rw').forEach(r => r.classList.toggle('sel', r._d === d)); if (!run) draw(performance.now()); }

/* ---------- the list ---------- */
function mini(c, d, mx){ c.width = 240; c.height = 104; const q = c.getContext('2d'), s = Math.max(.34, Math.min(1, Math.sqrt(d.v / mx))), w = 240 * s, h = w * CH / CW; q.imageSmoothingQuality = 'high'; q.drawImage(frames(pal(d))[4], (240 - w) / 2, (104 - h) / 2, w, h); }
function list(redo){ const A = moves().filter(show).sort((p, q) => ord === 'v' ? q.v - p.v : ord === 'a' ? q.a - p.a || q.v - p.v : q.t - p.t || q.v - p.v), el = $('whL'), rows = [...el.children].filter(r => r._d), was = new Map(rows.map(r => [r._d, r.getBoundingClientRect().top])), have = new Map(redo ? [] : rows.map(r => [r._d, r])), L = more ? A : A.slice(0, 20), mx = Math.max(400, ...A.map(x => x.v));
  $('whH').textContent = view === 'week' ? 'The week’s biggest moves' : 'Big moves in the newest blocks'; $('whM').hidden = more || A.length <= 20; $('whM').textContent = `Show ${A.length - 20} more`;
  if (!L.length){ el.innerHTML = `<p class="wh-ld">${state === 'load' ? 'Reading the newest blocks from mempool.space…' : state === 'off' && view === 'now' && !blocks.size ? 'Can’t reach mempool.space right now. Trying again in a minute.' : `Nothing over ${n0(min)} BTC ${view === 'week' ? span() : 'in these blocks'}.`}</p>`; return; }
  el.replaceChildren(...L.map(d => { if (have.has(d)) return have.get(d); const r = document.createElement('button'); r.type = 'button'; r.className = 'wh-rw' + (sel === d ? ' sel' : ''); r._d = d; r.innerHTML = `<canvas aria-hidden="true"></canvas><span class="a">${btc(d.v)} BTC<small>${usd(d.v)}</small></span><span class="wh-sl${old(d) ? ' o' : ''}" style="--d:${Math.max(3, depth(d.a) * 100).toFixed(0)}%"><b>${slept(d.a)}</b><i></i></span><span class="wt">${went(d)}</span><span class="bk">${n0(d.h)}<small>${when(d.t)}</small></span>`; mini(r.firstChild, d, mx);
    r.onclick = () => { mine = true; if (!ws.some(w => w.d === d)){ pick(d); extra(d); } else pick(d, 1); const b = sea.getBoundingClientRect(); if (b.bottom < 260 || b.top > innerHeight - 260) sea.scrollIntoView({behavior: RM ? 'auto' : 'smooth', block: 'start'}); }; return r; }));
  if (!RM) [...el.children].forEach(r => { const o = was.get(r._d); if (o == null) return; const d = o - r.getBoundingClientRect().top; if (d) r.animate([{transform: `translateY(${d}px)`}, {transform: 'none'}], {duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)'}); }); }
$('whM').onclick = () => { more = true; list(); };
// a move from the list that isn't among the whales on screen joins them
const castWas = cast; let guest = null; cast = () => { const L = castWas(); return guest && moves().includes(guest) && show(guest) && !L.includes(guest) ? [...L.filter(x => x !== L.filter(x => !old(x)).pop()), guest].sort((p, q) => q.v - p.v) : L; };
function extra(d){ guest = d; layout(); setTimeout(() => { if (sel === d) pick(d, 1); }, RM ? 0 : 1300); }

/* ---------- words ---------- */
function words(){ const L = moves(), lede = document.querySelector('.ghero h1 + p'), B = L.filter(x => x.v >= 100), top = B.slice().sort((p, q) => q.a - p.a)[0], hint = 'The deeper the whale, the longer its coins were still.';
  if (view === 'week'){ const o = L.filter(old), z = L.slice().sort((p, q) => q.a - p.a)[0]; lede.innerHTML = o.length ? `<b>${o.length === 1 ? 'One old whale' : n0(o.length) + ' old whales'}</b> came up ${span()} after five years or more asleep. The oldest coins had been still for <b>${slept(z.a)}</b>. ${hint}` : z ? `The biggest moves ${span()}. The oldest coins had been still for <b>${slept(z.a)}</b>. ${hint}` : 'Nothing saved yet.'; $('whS').textContent = `Up to block ${n0(week.height)}, ${F.ago(week.updated * 1e3)}${whole() ? '' : '. Earlier days are still being added'}`; }
  else { const n = newest(), t = B.reduce((s, x) => s + x.v, 0), u = usd(t), k = n.length; if (B.length) lede.innerHTML = `<b>${n0(t)} BTC</b>${u ? ` (${u})` : ''} moved in ${B.length === 1 ? 'one big payment' : B.length + ' big payments'} over the last ${k === 1 ? 'block' : k + ' blocks'}. The oldest coins had been asleep for <b>${slept(top.a)}</b>. ${hint}`;
    $('whS').textContent = state === 'off' ? `Can’t reach mempool.space right now. ${k ? `Showing blocks up to ${n0(n[0].h)}, ${F.ago(n[0].t * 1e3)}.` : 'Trying again in a minute.'}` : k ? `${state === 'load' ? 'Reading new blocks' : 'Live'}. Newest block ${n0(n[0].h)}, ${F.ago(n[0].t * 1e3)}` : 'Reading the newest blocks…'; }
  const W = (week ? week.moves : nowMoves()).slice().sort((p, q) => q.v - p.v)[0], c = $('whNc'); if (W){ $('whN').textContent = btc(W.v) + ' BTC'; $('whNt').textContent = week ? 'Biggest move ' + span() : 'Biggest move in the newest blocks'; const v = (W.v / 1e3).toFixed(3); if (c.dataset.n !== v){ c.dataset.n = v; if (c._d) field(c); } } }
function paint(intro){ if (sel && !(moves().includes(sel) && show(sel))){ sel = null; mine = false; }
  layout(intro); if (!mine && ws.length){ const b = ws.filter(w => old(w.d))[0] || ws[0]; if (sel !== b.d) pick(b.d); } card(); list(); words(); }
let first = 0; const hello = () => { clearTimeout(first); first = setTimeout(() => { if (!mine && sel) pick(sel, 1); }, RM ? 0 : 2300); };
function go(v){ view = v; mine = false; more = false; guest = null; sel = null; ws = []; for (const z of $('whV').children) z.setAttribute('aria-pressed', z.dataset.v === v); paint(true); hello(); }
$('whV').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.v !== view) go(b.dataset.v); };
for (const [id, f] of [['whMin', v => { min = +v; }], ['whO', v => { ord = v; }]]) $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; f(b.dataset.v); for (const z of $(id).children) z.setAttribute('aria-pressed', z === b); if (id === 'whMin') paint(); else list(); };

/* ---------- to scale ---------- */
function field(c, anim){ const w = c.clientWidth, n = +c.dataset.n, m = Math.ceil(n), s = w < 500 ? 11 : 15, dx = s * 1.02, dy = s * 1.12, per = Math.max(1, Math.floor((w - 2) / dx)), h = Math.max(1, Math.ceil(m / per)) * dy + s * .3 + 6, r = Math.min(2, devicePixelRatio || 1); c.style.height = h + 'px'; c.width = w * r; c.height = h * r; const q = c.getContext('2d'), col = {s: SC, o: OC, z: ZC}[c.dataset.c], t0 = performance.now(), dur = RM || !anim ? 0 : Math.min(1600, 300 + m * 2);
  const st = now => { q.setTransform(r, 0, 0, r, 0, 0); q.clearRect(0, 0, w, h); const el = now - t0; for (let i = 0; i < m; i++){ const d = dur ? el - i / m * dur : 999; if (d < 0) break; const e = dur ? ease(d / 320) : 1; q.globalAlpha = e * (i === m - 1 && n % 1 > .01 ? Math.max(.3, n % 1) : 1); cube(q, 1 + i % per * dx, 3 + Math.floor(i / per) * dy - (1 - e) * 16, s, col); } q.globalAlpha = 1; if (dur && el < dur + 340) requestAnimationFrame(st); }; st(performance.now()); }
const fo = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !e.target._d){ e.target._d = 1; field(e.target, 1); } }), {threshold: .15});
document.querySelectorAll('.wh-sc canvas').forEach(c => { const n = Math.max(1, Math.ceil(+c.dataset.n)), w = c.clientWidth, s = w < 500 ? 11 : 15; c.style.height = Math.ceil(n / Math.max(1, Math.floor((w - 2) / (s * 1.02)))) * s * 1.12 + s * .3 + 6 + 'px'; fo.observe(c); });

/* ---------- live blocks ---------- */
async function detail(id, b){ if (all.has(id)) return all.get(id); const t = await F.get(`${F.MP}/tx/${id}`); if (!t.vin || !t.vin.length || t.vin[0].is_coinbase) return null; const pre = v => v.prevout || {};
  const src = new Set(t.vin.map(v => pre(v).scriptpubkey_address).filter(Boolean)), out = t.vout.filter(o => o.value && !src.has(o.scriptpubkey_address)).map(o => o.value / 1e8), v = out.reduce((s, x) => s + x, 0); if (v < 45) return null;
  await wait(220); const big = t.vin.reduce((p, q) => (pre(q).value || 0) > (pre(p).value || 0) ? q : p), p = await F.get(`${F.MP}/tx/${big.txid}`), t0 = p.status && p.status.block_time; if (!t0) return null;
  return keep({id, v, m: Math.max(...out), o: t.vout.length, i: t.vin.length, a: Math.max(0, b.timestamp - t0), h: b.height, t: b.timestamp}); }
const doing = new Set();
async function scan(b){ if (blocks.has(b.height) || doing.has(b.height)) return; doing.add(b.height); try { const a = await F.get(`${F.MP}/v1/block/${b.id}/summary`), L = a.slice(1).map(x => Array.isArray(x) ? {id: x[0], v: x[3] / 1e8} : {id: x.txid, v: x.value / 1e8}).filter(x => x.v >= 45).sort((x, y) => y.v - x.v), m = [];
    for (const x of [...L.filter(x => x.v >= 100).slice(0, phone() ? 4 : 6), ...L.filter(x => x.v > 49.8 && x.v <= 50.0001).slice(0, 3)]){ try { const d = await detail(x.id, b); if (d && (d.v >= 100 || old(d))) m.push(d); } catch(e){} await wait(220); }
    blocks.set(b.height, {h: b.height, t: b.timestamp, m}); if (view === 'now') paint(); } finally { doing.delete(b.height); } }
async function live(){ try { const a = await F.get(`${F.MP}/v1/blocks`); for (const b of a.slice(0, want).reverse()) await scan(b); const was = state; state = 'on'; if (view === 'now'){ if (was !== 'on') paint(); else words(); if (was === 'load') hello(); } } catch(e){ state = 'off'; if (view === 'now') paint(); setTimeout(live, 6e4); } }
const saved = F.get('/data/whales.json').then(j => { if (!j || !j.moves || !j.moves.length) return; j.moves = j.moves.map(keep).filter(Boolean); week = j; (j.recent || []).forEach(b => blocks.set(b.h, {h: b.h, t: b.t, m: b.m.map(keep).filter(Boolean)})); $('whV').children[1].hidden = false; }).catch(() => {});
layout(true); saved.then(() => { if (blocks.size){ paint(true); hello(); } live(); });
addEventListener('bw:block', e => { const b = e.detail; if (b && b.id && state === 'on') scan(b).catch(() => {}); });
let priced = 0; addEventListener('bw:price', () => { if (Date.now() - priced < 6e4) return; const f = !priced; priced = Date.now(); words(); if (f){ card(); list(true); } });
setInterval(words, 3e4); let lw = innerWidth; addEventListener('resize', () => { if (innerWidth === lw) return; lw = innerWidth; layout(); document.querySelectorAll('.wh-sc canvas').forEach(c => { if (c._d) field(c); }); });
})();
