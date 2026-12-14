// Builds a static page for every chart at /charts/<id>/index.html, from charts.html as the template.
// Each page carries its own title, description, canonical URL, preview image, the chart's latest values
// and a yearly data table in the HTML itself, so search engines can read it. The interactive chart
// then loads on top. Also writes data/chart-meta.json (latest values) for other pages to reuse.
// Run: node scripts/build_chart_pages.js   (the daily job runs it after the data updates)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
global.window = {}; global.document = {createElement: () => ({getContext: () => ({})})};
eval(read('js/chart-engine.js')); eval(read('js/chart-defs.js'));
const CH = window.BW_CHARTS, SECS = window.BW_SECTIONS, E = window.BWChart;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const slug = s => s.toLowerCase().replace(/[^a-z]+/g, '-');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
const V = (read('scripts/build_pages.py').match(/V = '(\w+)'/) || [])[1] || 'p4';

// ---- data, aligned the same way charts-page.js does it ----
const j = JSON.parse(read('data/btc-daily.json')), t0 = Date.parse(j.start + 'T00:00:00Z');
const base = () => { const D = {T: j.c.map((_, i) => t0 + i * 864e5), c: j.c.slice(), h: j.h.slice(), l: j.l.slice(), source: 'Bitstamp daily history'}; D.n = D.T.length; return D; };
const extra = {}; ['onchain', 'fng', 'macro'].forEach(k => { try { extra[k] = JSON.parse(read(`data/${k}.json`)); } catch(e){} });
function dataFor(c){
  const D = base();
  const align = (start, v, ff) => { const off = Math.round((Date.parse(start + 'T00:00:00Z') - D.T[0]) / 864e5), o = new Array(D.n).fill(null); let last = null; for (let i = 0; i < D.n; i++){ const k = i - off, x = k >= 0 && k < v.length ? v[k] : null; if (x != null) last = x; o[i] = x != null ? x : (ff && k >= 0 && last != null ? last : null); } return o; };
  (c.needs || []).forEach(k => { const jj = extra[k]; if (!jj) return;
    if (k === 'onchain') D.m = (name, ff) => { const s = jj.m[name]; return s ? align(s.start, s.v, ff) : new Array(D.n).fill(null); };
    if (k === 'fng') D.fg = () => align(jj.start, jj.v, false);
    if (k === 'macro'){ const sparse = (id, ff) => { const s = jj.s[id], o = new Array(D.n).fill(null); if (!s) return o; let k2 = 0, last = null; const ts = s.d.map(d => Date.parse(d + 'T00:00:00Z')); for (let i = 0; i < D.n; i++){ let hit = null; while (k2 < ts.length && ts[k2] <= D.T[i]){ last = s.v[k2]; if (ts[k2] === D.T[i]) hit = s.v[k2]; k2++; } o[i] = ff ? (ts.length && D.T[i] >= ts[0] ? last : null) : hit; } return o; }; D.x = id => sparse(id, true); D.xRaw = id => sparse(id, false); } });
  return D;
}
// ---- latest values + yearly table from a built spec ----
function summarize(spec, sparse){
  if (!spec || spec.calc || spec.table || spec.catbars || spec.xType === 'num') return null;
  const X = spec.X, ser = (spec.series || []).filter(s => s.name && Array.isArray(s.y) && (!s.x || s.x === X) && s.y.length === X.length).slice(0, 4);
  if (!ser.length) return null;
  // show the indicator before plain price lines
  ser.sort((a, b) => /^(btc )?price$/i.test(a.name) - /^(btc )?price$/i.test(b.name));
  const f = s => s.fmt || (s.axis === 'right' ? spec.right && spec.right.fmt : spec.left && spec.left.fmt) || {};
  const lastIdx = s => { for (let i = s.y.length - 1; i >= 0; i--) if (s.y[i] != null && isFinite(s.y[i])) return i; return -1; };
  const latest = ser.map(s => { let i = lastIdx(s); if (sparse) while (i > 0 && s.y[i - 1] === s.y[i]) i--; return i < 0 ? null : {name: s.name, value: s.y[i], text: E.fmtFull(s.y[i], f(s)), date: X[i]}; }).filter(Boolean);
  const years = {}; X.forEach((t, i) => { years[new Date(t).getUTCFullYear()] = i; });
  const rows = Object.keys(years).sort((a, b) => b - a).map(y => [y, ser.map(s => { let i = years[y]; while (i >= 0 && new Date(X[i]).getUTCFullYear() == y && (s.y[i] == null || !isFinite(s.y[i]))) i--; return i >= 0 && new Date(X[i]).getUTCFullYear() == y ? E.fmtFull(s.y[i], f(s)) : ''; })]).filter(r => r[1].some(Boolean));
  return {latest, cols: ser.map(s => s.name), rows};
}
// ---- template ----
const tpl = read('charts.html')
  .replace(/(href|src)="(?!https?:|\/|#|mailto:)([^"]+)"/g, '$1="/$2"')   // root-relative links work from /charts/<id>/
  .replace(/<link rel="canonical"[^>]*>/, '<link rel="canonical" href="__CANON__">')
  .replace(/<title>[^<]*<\/title>/, '<title>__TITLE__</title>')
  .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="__DESC__">')
  .replace(/<meta property="og:title"[^>]*>/, '<meta property="og:title" content="__TITLE__">\n<meta property="og:description" content="__DESC__">\n<meta name="twitter:card" content="summary_large_image">')
  .replace(/<meta property="og:image"[^>]*>/, '<meta property="og:image" content="__OG__">')
  .replace(/<meta name="claude:search"[^>]*>\n?/, '')
  .replace('<div id="main"></div>', '<div id="main">__MAIN__</div>')
  .replace('<script src="/js/charts-page.js', '<script>window.BW_CHART_ID="__ID__"</script>\n<script src="/js/charts-page.js');
const meta = {}, ids = [];
const O = SECS.flatMap(s => CH.filter(c => c.section === s));
for (const c of CH){
  let sum = null;
  try { const D = dataFor(c), spec = c.build(D); spec.X = spec.X || D.T; sum = summarize(spec, (c.needs || []).includes('macro')); } catch(e){ console.warn('skip values for', c.id, e.message); }
  const og = fs.existsSync(path.join(ROOT, `assets/og/${c.id}.png`)) ? `https://blockworx.org/assets/og/${c.id}.png` : 'https://blockworx.org/assets/og-charts.png';
  const lat = sum && sum.latest.length ? sum.latest : null;
  const desc = c.desc.replace(/\.?$/, '.') + (lat ? ` Latest: ${lat[0].name} ${lat[0].text}${(c.needs || []).includes('macro') ? '' : ` (${day(lat[0].date)})`}.` : '') + ' Free, updated daily.';
  const k = O.indexOf(c), p = O[(k - 1 + O.length) % O.length], n = O[(k + 1) % O.length];
  const main = `<div class="chead"><div><p class="crumb"><a href="/charts.html">Charts</a> / <a href="/charts.html#${slug(c.section)}">${esc(c.section)}</a></p><h1>${esc(c.title)}</h1><p class="lede">${esc(c.desc)}</p></div></div>
${lat ? `<div class="kpis">${lat.map(l => `<div><span>${esc(l.name)}</span><b>${esc(l.text)}</b></div>`).join('')}</div><p class="note">${(c.needs || []).includes('macro') ? 'Latest published values.' : `As of ${day(lat[0].date)} close.`}</p>` : ''}
<div class="cbox" id="cbox"><p class="loading">Loading the interactive chart…</p></div>
<div class="cabout"><h2>How to read it</h2><p>${esc(c.about)}</p></div>
${sum && sum.rows.length ? `<details class="stable"><summary>Year-end values</summary><div class="tscroll"><table><thead><tr><th>Year</th>${sum.cols.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${sum.rows.map(([y, v]) => `<tr><td>${y}</td>${v.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">Last daily value of each year. The current year shows the latest value.</p></details>` : ''}
<nav class="cnext" aria-label="Previous and next chart"><a href="/charts/${p.id}/"><small>← Previous</small><b>${esc(p.title)}</b></a><a class="nx" href="/charts/${n.id}/"><small>Next →</small><b>${esc(n.title)}</b></a></nav>`;
  const title = `${c.title} Chart | Blockworx`;
  const ld = {'@context': 'https://schema.org', '@type': 'WebPage', name: title, description: desc, url: `https://blockworx.org/charts/${c.id}/`, isPartOf: {'@type': 'WebSite', name: 'Blockworx', url: 'https://blockworx.org/'}, breadcrumb: {'@type': 'BreadcrumbList', itemListElement: [{'@type': 'ListItem', position: 1, name: 'Charts', item: 'https://blockworx.org/charts.html'}, {'@type': 'ListItem', position: 2, name: c.section, item: `https://blockworx.org/charts.html#${slug(c.section)}`}, {'@type': 'ListItem', position: 3, name: c.title}]}};
  const html = tpl.split('__TITLE__').join(esc(title)).split('__DESC__').join(esc(desc)).split('__CANON__').join(`https://blockworx.org/charts/${c.id}/`).split('__OG__').join(og).split('__ID__').join(c.id).replace('__MAIN__', main)
    .replace('</head>', `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n</head>`);
  fs.mkdirSync(path.join(ROOT, 'charts', c.id), {recursive: true});
  fs.writeFileSync(path.join(ROOT, 'charts', c.id, 'index.html'), html);
  meta[c.id] = {title: c.title, section: c.section, desc: c.desc, latest: lat ? lat.map(l => ({name: l.name, value: +(+l.value).toPrecision(8), text: l.text})) : [], asof: lat ? new Date(lat[0].date).toISOString().slice(0, 10) : null};
  ids.push(c.id);
}
// remove pages for charts that no longer exist
for (const d of fs.readdirSync(path.join(ROOT, 'charts'))) if (!ids.includes(d)) fs.rmSync(path.join(ROOT, 'charts', d), {recursive: true});
fs.writeFileSync(path.join(ROOT, 'data/chart-meta.json'), JSON.stringify({updated: new Date().toISOString().slice(0, 10), charts: meta}));
console.log(`built ${ids.length} chart pages, ${Object.values(meta).filter(m => m.latest.length).length} with latest values`);
