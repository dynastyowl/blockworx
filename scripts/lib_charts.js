// Shared loader: runs the site's chart definitions in Node with the repo's data files.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
global.window = {}; global.document = {createElement: () => ({getContext: () => ({})})};
eval(read('js/chart-engine.js')); eval(read('js/chart-defs.js')); eval(read('js/chart-read.js'));
const CH = window.BW_CHARTS, SECS = window.BW_SECTIONS, E = window.BWChart;

// ---- data, aligned the same way charts-page.js does it ----
const j = JSON.parse(read('data/btc-daily.json')), t0 = Date.parse(j.start + 'T00:00:00Z');
const base = () => { const D = {T: j.c.map((_, i) => t0 + i * 864e5), c: j.c.slice(), h: j.h.slice(), l: j.l.slice(), source: 'Bitstamp daily history'}; D.n = D.T.length; return D; };
const extra = {}; ['onchain', 'fng', 'macro', 'originals', 'gold', 'derivs', 'liquidity', 'energy', 'consensus', 'froth', 'etfs', 'fx', 'risk', 'nodes'].forEach(k => { try { extra[k] = JSON.parse(read(`data/${k}.json`)); } catch(e){} });
function dataFor(c){
  const D = base();
  const align = (start, v, ff) => { const off = Math.round((Date.parse(start + 'T00:00:00Z') - D.T[0]) / 864e5), o = new Array(D.n).fill(null); let last = null; for (let i = 0; i < D.n; i++){ const k = i - off, x = k >= 0 && k < v.length ? v[k] : null; if (x != null) last = x; o[i] = x != null ? x : (ff && k >= 0 && last != null ? last : null); } return o; };
  (c.needs || []).forEach(k => { const jj = extra[k]; if (!jj) return;
    D.J = D.J || {}; D.J[k] = jj;   // the raw file, for charts that align it themselves
    if (k === 'onchain') D.m = (name, ff) => { const s = jj.m[name]; return s ? align(s.start, s.v, ff) : new Array(D.n).fill(null); };
    if (k === 'fng') D.fg = () => align(jj.start, jj.v, false);
    if (k === 'liquidity') D.lq = id => { const s = jj.s[id], o = new Array(D.n).fill(null); if (!s) return o; const ts = s.d.map(d => Date.parse(d + 'T00:00:00Z')); let q = -1; for (let i = 0; i < D.n; i++){ while (q + 1 < ts.length && ts[q + 1] <= D.T[i]) q++; o[i] = q < 0 ? null : s.v[q]; } return o; }; 
    if (k === 'derivs') D.fund = () => { const o = new Array(D.n).fill(null), m = {}; jj.funding.d.forEach((d, q) => m[d] = jj.funding.v[q]); for (let i = 0; i < D.n; i++){ const d = new Date(D.T[i]).toISOString().slice(0, 10); if (m[d] != null) o[i] = m[d]; } return o; }; 
    if (k === 'gold') D.au = () => { const o = new Array(D.n).fill(null), m = {}; jj.d.forEach((d, q) => m[d] = jj.v[q]); let last = null; for (let i = 0; i < D.n; i++){ const d = new Date(D.T[i]).toISOString().slice(0, 10); if (m[d] != null) last = m[d]; o[i] = d >= jj.d[0] ? last : null; } return o; };
    if (k === 'energy') D.en = key => { const a = key.startsWith('shut.') ? jj.shut[key.slice(5)] : jj[key]; return a ? align(jj.start, a, false) : new Array(D.n).fill(null); };
    if (k === 'consensus') D.cs = key => align(jj.start, jj[key], false);
    if (k === 'froth') D.fr = key => align(jj.start, jj[key], false);
    if (k === 'risk') D.rk = key => align(jj.start, (key.startsWith('p.') ? (jj.parts || {})[key.slice(2)] : jj[key]) || [], false);
    if (k === 'originals') D.o = key => { const a = key.includes('.') ? jj[key.split('.')[0]][key.split('.')[1]] : jj[key]; return align(jj.start, a, false); };
    if (k === 'macro'){ const sparse = (id, ff) => { const s = jj.s[id], o = new Array(D.n).fill(null); if (!s) return o; let k2 = 0, last = null; const ts = s.d.map(d => Date.parse(d + 'T00:00:00Z')); for (let i = 0; i < D.n; i++){ let hit = null; while (k2 < ts.length && ts[k2] <= D.T[i]){ last = s.v[k2]; if (ts[k2] === D.T[i]) hit = s.v[k2]; k2++; } o[i] = ff ? (ts.length && D.T[i] >= ts[0] ? last : null) : hit; } return o; }; D.x = id => sparse(id, true); D.xRaw = id => sparse(id, false); } });
  return D;
}
module.exports = {CH, SECS, E, dataFor, base, ROOT, read};
