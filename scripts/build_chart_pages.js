// Builds a static page for every chart at /charts/<id>/index.html, from charts.html as the template.
// Each page carries its own title, description, canonical URL, preview image, the chart's latest values
// and a yearly data table in the HTML itself, so search engines can read it. The interactive chart
// then loads on top. Also writes data/chart-meta.json (latest values) for other pages to reuse.
// Run: node scripts/build_chart_pages.js   (the daily job runs it after the data updates)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const {CH, SECS, E, dataFor} = require('./lib_charts');
// one small file per on-chain series (data/onchain/<name>.json), so a chart page loads only what it draws
const OC = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'onchain.json'), 'utf8'));
fs.mkdirSync(path.join(__dirname, '..', 'data', 'onchain'), {recursive: true});
for (const [k, s] of Object.entries(OC.m)) fs.writeFileSync(path.join(__dirname, '..', 'data', 'onchain', k + '.json'), JSON.stringify({start: s.start, v: s.v}));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const slug = s => s.toLowerCase().replace(/[^a-z]+/g, '-');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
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
let GRADES = []; try { GRADES = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/indicator-grades.json'), 'utf8')).indicators; } catch(e){ console.warn('no indicator grades'); }
const O = SECS.flatMap(s => CH.filter(c => c.section === s));
for (const c of CH){
  let sum = null;
  const used = new Set();   // on-chain series this chart reads, so its page can fetch just those small files
  try {
    if (window.BWMemoClear) window.BWMemoClear();
    const D = dataFor(c);
    if (D.m && D.J && D.J.onchain){
      const m0 = D.m, raw = D.J.onchain.m;
      D.m = (name, ff) => { used.add(name); return m0(name, ff); };
      D.J.onchain = Object.assign({}, D.J.onchain, {m: new Proxy(raw, {get: (t, k) => { if (typeof k === 'string') used.add(k); return t[k]; }})});
    }
    const spec = c.build(D); spec.X = spec.X || D.T; sum = summarize(spec, (c.needs || []).includes('macro'));
  } catch(e){ console.warn('skip values for', c.id, e.message); }
  const ocList = [...used].filter(k => OC.m[k]);
  const VV = (tpl.match(/\?v=(p\d+)/) || [, 'p1'])[1];
  const ssBlock = unit => `<section class="cabout ssx ckeep"><h2>Seasonality for traders</h2><p>The same ${unit === 'q' ? 'quarters' : 'months'}, split by year of the halving cycle: which have most often paid longs, which have paid shorts, and what usually comes next.</p>
<div data-seasonality-now></div><div data-seasonality data-unit="${unit}"><p class="note">Loading…</p></div>
<p style="margin-top:14px"><a href="/seasonality.html"><b>Open the full seasonality page, with every year behind each number →</b></a></p>
<link rel="stylesheet" href="/css/seasonality.css?v=${VV}"><script src="/js/seasonality.js?v=${VV}" defer></script></section>`;
  const SEASON = {'monthly-returns': ssBlock('m'), 'quarterly-returns': ssBlock('q')};
  // report-card grades for any signal built on this chart
  const RC = GRADES.filter(x => x.chart === c.id);
  const GC = {A: '#1f9d55', B: '#3fa86b', C: '#d9a400', D: '#e07b24', F: '#d64545', 'N/A': '#8a8a94'};
  const rcBlock = RC.length ? `<section class="cabout crc ckeep"><h2>Report card</h2><p>How the ${RC.length === 1 ? 'signal' : 'signals'} on this chart did against every real cycle ${RC.every(x => x.kind === 'top') ? 'top' : RC.every(x => x.kind === 'bottom') ? 'bottom' : 'turn'} since ${RC[0].since.slice(0, 4)}, graded daily.</p>
<div class="crc-g">${RC.map(x => `<a class="crc-c" href="/indicators.html#full"><i style="--g:${GC[x.grade]}">${x.grade}</i><span><b>${esc(x.name)}</b><small>${x.kind === 'top' ? 'Top' : 'Bottom'} signal · caught ${x.caught} of ${x.turns} cycle ${x.kind === 'top' ? 'tops' : 'bottoms'} · ${x.hits} of ${x.graded} signals right${x.firing ? ' · <em>firing now</em>' : ''}</small></span></a>`).join('')}</div>
<p style="margin-top:12px"><a href="/indicators.html"><b>See every indicator’s report card →</b></a></p></section>` : '';
  const og = fs.existsSync(path.join(ROOT, `assets/og/${c.id}.png`)) ? `https://blockworx.org/assets/og/${c.id}.png` : 'https://blockworx.org/assets/og-charts.png';
  const lat = sum && sum.latest.length ? sum.latest : null;
  const desc = c.desc.replace(/\.?$/, '.') + (lat ? ` Latest: ${lat[0].name} ${lat[0].text}${(c.needs || []).includes('macro') ? '' : ` (${day(lat[0].date)})`}.` : '') + ' Free, updated daily.';
  const k = O.indexOf(c), p = O[(k - 1 + O.length) % O.length], n = O[(k + 1) % O.length];
  const main = `<div class="chead"><div><p class="crumb"><a href="/research.html">Research</a> / <a href="/charts.html">Chart library</a> / <a href="/charts.html#${slug(c.section)}">${esc(c.section)}</a></p><h1>${esc(c.title)}</h1><p class="lede">${esc(c.desc)}</p></div></div>
${lat ? `<div class="kpis">${lat.map(l => `<div><span>${esc(l.name)}</span><b>${esc(l.text)}</b></div>`).join('')}</div><p class="note">${(c.needs || []).includes('macro') ? 'Latest published values.' : `As of ${day(lat[0].date)} close.`}</p>` : ''}
<div class="cbox" id="cbox"><p class="loading">Loading the interactive chart…</p></div>
<div class="cabout"><h2>How to read it</h2><p>${esc(c.about)}</p></div>
${SEASON[c.id] || ''}
${rcBlock}
${sum && sum.rows.length ? `<details class="stable"><summary>Year-end values</summary><div class="tscroll"><table><thead><tr><th>Year</th>${sum.cols.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${sum.rows.map(([y, v]) => `<tr><td>${y}</td>${v.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">Last daily value of each year. The current year shows the latest value.</p></details>` : ''}
<nav class="cnext" aria-label="Previous and next chart"><a href="/charts/${p.id}/"><small>← Previous</small><b>${esc(p.title)}</b></a><a class="nx" href="/charts/${n.id}/"><small>Next →</small><b>${esc(n.title)}</b></a></nav>`;
  const title = `${c.title} Chart | Blockworx`;
  const ld = {'@context': 'https://schema.org', '@type': 'WebPage', name: title, description: desc, url: `https://blockworx.org/charts/${c.id}/`, isPartOf: {'@type': 'WebSite', name: 'Blockworx', url: 'https://blockworx.org/'}, breadcrumb: {'@type': 'BreadcrumbList', itemListElement: [{'@type': 'ListItem', position: 1, name: 'Research', item: 'https://blockworx.org/research.html'}, {'@type': 'ListItem', position: 2, name: 'Chart library', item: 'https://blockworx.org/charts.html'}, {'@type': 'ListItem', position: 3, name: c.section, item: `https://blockworx.org/charts.html#${slug(c.section)}`}, {'@type': 'ListItem', position: 4, name: c.title}]}};
  const html = tpl.split('__TITLE__').join(esc(title)).split('__DESC__').join(esc(desc)).split('__CANON__').join(`https://blockworx.org/charts/${c.id}/`).split('__OG__').join(og).split('__ID__').join(c.id).replace('__MAIN__', main)
    .replace(`window.BW_CHART_ID="${c.id}"`, `window.BW_CHART_ID="${c.id}"` + (ocList.length ? `;window.BW_OC=${JSON.stringify(ocList)}` : ''))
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
