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
  .replace(/<meta property="og:url"[^>]*>\n?/, '<meta property="og:url" content="__CANON__">\n').replace(/<meta name="twitter:card"[^>]*>\n?/, '')
  .replace(/<title>[^<]*<\/title>/, '<title>__TITLE__</title>')
  .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="__DESC__">')
  .replace(/<meta property="og:title"[^>]*>/, '<meta property="og:title" content="__TITLE__">\n<meta property="og:description" content="__DESC__">\n<meta name="twitter:card" content="summary_large_image">')
  .replace(/<meta property="og:image"[^>]*>/, '<meta property="og:image" content="__OG__">')
  .replace(/<meta name="claude:search"[^>]*>\n?/, '')
  .replace(/<div id="main">(?:<!--static-->[\s\S]*?<!--\/static-->)?<\/div>/, '<div id="main">__MAIN__</div>')
  .replace('<script src="/js/charts-page.js', '<script>window.BW_CHART_ID="__ID__"</script>\n<script src="/js/charts-page.js');
const meta = {}, ids = [], PREV = {};
// longer "What is it?" explainers for the most-searched indicators (data/explainers.json)
let EXP = {}; try { EXP = JSON.parse(read('data/explainers.json')); } catch(e){ console.warn('no explainers'); }
const HALVINGS = [['2012-11-28', '2012 to 2016'], ['2016-07-09', '2016 to 2020'], ['2020-05-11', '2020 to 2024'], ['2024-04-20', 'Since 2024']];
// each halving cycle's highest and lowest reading of the chart's main (non-price) series
function cycleTable(spec, main){
  if (!spec || spec.calc || spec.table || spec.catbars || spec.xType === 'num' || !spec.X) return '';
  const X = spec.X, ser = (spec.series || []).filter(x => x.name && Array.isArray(x.y) && (!x.x || x.x === X) && x.y.length === X.length && !/^(btc )?price$/i.test(x.name) && (!main || x.name === main))[0];
  if (!ser) return '';
  const f = ser.fmt || (ser.axis === 'right' ? spec.right && spec.right.fmt : spec.left && spec.left.fmt) || {};
  const rows = [];
  HALVINGS.forEach(([d0, label], k) => {
    const a = Date.parse(d0), b = k + 1 < HALVINGS.length ? Date.parse(HALVINGS[k + 1][0]) : Infinity;
    let hi = -1, lo = -1;
    for (let i = 0; i < X.length; i++){ const t = X[i], v = ser.y[i]; if (t < a || t >= b || v == null || !isFinite(v)) continue; if (hi < 0 || v > ser.y[hi]) hi = i; if (lo < 0 || v < ser.y[lo]) lo = i; }
    if (hi >= 0) rows.push(`<tr><th scope="row">${label}${b === Infinity ? ' (so far)' : ''}</th><td><b>${esc(E.fmtFull(ser.y[hi], f))}</b> <small>${day(X[hi])}</small></td><td><b>${esc(E.fmtFull(ser.y[lo], f))}</b> <small>${day(X[lo])}</small></td></tr>`);
  });
  return rows.length ? `<div class="tscroll"><table class="cyc"><caption>${esc(ser.name)}: highest and lowest daily reading in each halving cycle</caption><thead><tr><th scope="col">Cycle</th><th scope="col">Highest</th><th scope="col">Lowest</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '';
}
let GRADES = []; try { GRADES = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/indicator-grades.json'), 'utf8')).indicators; } catch(e){ console.warn('no indicator grades'); }
// track records for the in-house charts (scripts/track_record.js)
let TR = {}, STURDY = null; try { TR = require('./track_record')(); STURDY = JSON.parse(read('data/track-record.json')).sturdy; } catch(e){ console.warn('no track records:', e.message); }
const sgn = v => (v >= 0 ? '+' : '−') + Math.abs(v) + '%', when = d => `${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
function trackBlock(id){
  const t = TR[id]; if (!t) return '';
  const bar = (name, note, up, cls, tag) => `<div class="ctr-r${cls ? ' ' + cls : ''}"><span>${name}${tag || ''}<small>${note}</small></span><i><u style="width:${up == null ? 0 : up}%"></u></i><b>${up == null ? '–' : up + '%'}</b></div>`;
  const head = (p, lab) => `<section class="cabout ctr ckeep" id="track"><div class="ctr-h"><h2>Track record</h2><em class="ctr-l ${t.verdict}">${lab || t.label}</em></div><p>${p}</p>`;
  if (t.rhyme){ const r = t.rhyme;
    return head('We replayed this chart through past cycles, one week at a time. Each week it picked its best match using only earlier cycles. Did bitcoin then go the same way over the next year as that match had?') +
      `<div class="ctr-g">${bar('The best match pointed the right way', `${r.n} weeks tested`, r.same, 'hot')}${bar('Always guessing the common direction', 'The bar to beat', t.naive)}${r.per.map(x => bar(`In the ${x.cycle} cycle`, `${x.weeks} weeks`, x.same, 'thin')).join('')}</div><p class="note">Weeks in a row overlap, so this is really ${r.per.length} tests, one per cycle.${id === 'cycle-rhyme' ? ' It also counts from each cycle’s high, which is only certain in hindsight.' : ''} It scores direction only, not how far price moved.</p></section>`; }
  const st = (z, dirWord) => z.up == null ? (z.stretches || z.now ? 'No finished year yet' : 'Hasn’t happened yet') : `${z.stretches} separate stretch${z.stretches === 1 ? '' : 'es'} · typical year ${sgn(z.med)}`;
  const tag = (z, ok, dir) => (z.now ? '<em class="ctr-now">Now</em>' : '') + (ok ? `<em class="ctr-ok">${dir === 'up' ? 'Paid off' : 'Warned well'}</em>` : '');
  const chips = k => t.turns.filter(x => x.k === k).map(x => `<div><small>${when(x.d)}${x.open ? ' (so far)' : ''}</small><b>${x.t}</b>${t.rank ? (x.p == null ? '<i class="no"></i>' : `<i title="${x.p} out of 100 against its past four years"><u style="left:${x.p}%"></u></i>`) : `<i><u style="left:${x.p}%"></u></i>`}</div>`).join('');
  const parts = t.partsAt ? `<h3>Every part at each turn</h3><div class="tscroll"><table class="ctr-t"><thead><tr><th scope="col">Turn</th>${t.parts.map(p => `<th scope="col">${p}</th>`).join('')}</tr></thead><tbody>${t.partsAt.map(x => `<tr><th scope="row">${x.k === 'top' ? '▼ Top' : '▲ Low'} <small>${when(x.d)}</small></th>${x.v.map(v => v == null ? '<td class="na">–</td>' : `<td style="--p:${v}%;--c:${v >= 50 ? '255,92,92' : '77,163,255'};--a:${(Math.abs(v - 50) / 50 * .55).toFixed(2)}">${Math.round(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<h3>What it read at every cycle turn</h3><div class="ctr-c"><b>Tops</b><div>${chips('top')}</div><b>Lows</b><div>${chips('low')}</div></div>${t.rank ? '<p class="note">The marker shows where each reading sat within its past four years, from lowest (left) to highest (right).</p>' : ''}`;
  return head(`How often bitcoin was higher a year later, since ${t.since.slice(0, 4)}.${t.of ? ' These are the results for the gauge the parts add up to.' : ''}`) +
    `<div class="ctr-g">${bar(t.hiT, st(t.hi), t.hi.up, 'hi', tag(t.hi, t.hiWorked, t.hiDir))}${bar(t.loT, st(t.lo), t.lo.up, 'lo', tag(t.lo, t.loWorked, t.loDir))}${bar('Any day', `typical year ${sgn(t.all.med)}`, t.all.up)}</div>
${id.startsWith('cycle-gauge') && STURDY ? `<div class="ctr-s"><b>${STURDY.lo}–${STURDY.hi}</b><p><strong>How sturdy is today’s ${Math.round(STURDY.now)}?</strong> We built the same gauge nine other ways: with 3, 5 and 6-year windows, and with each part left out in turn. Today they all read between ${STURDY.lo} and ${STURDY.hi}.</p></div>` : ''}
${parts}
<details class="ctr-d"><summary>How we judge this</summary><p>A reading “paid off” if bitcoin was higher a year later at least 10 points more often than on any day. It “warned well” if that happened at least 10 points less often. Either way it needs 3 or more separate stretches. A new stretch starts after at least 90 days out of the zone. ${t.rank ? 'This chart drifts over time, so “high” and “low” mean the top and bottom fifth of its own past four years, using only data from before each day. ' : ''}${id === 'signal-consensus' ? 'The signals are weighted by grades earned on this same history, which flatters these results. ' : ''}The rules were set on December 27, 2026 and are the same for every in-house chart. Updated daily.</p></details></section>`;
}
const O = SECS.flatMap(s => CH.filter(c => c.section === s));
for (const c of CH){
  let sum = null, spec = null;
  const usedO = new Set(), used = new Set();   // on-chain series this chart reads, so its page can fetch just those small files
  try {
    if (window.BWMemoClear) window.BWMemoClear();
    const D = dataFor(c);
    if (D.m && D.J && D.J.onchain){
      const m0 = D.m, raw = D.J.onchain.m;
      D.m = (name, ff) => { used.add(name); return m0(name, ff); };
      D.J.onchain = Object.assign({}, D.J.onchain, {m: new Proxy(raw, {get: (t, k) => { if (typeof k === 'string') used.add(k); return t[k]; }})});
    }
    if (D.o){ const o0 = D.o; D.o = key => { usedO.add(key); return o0(key); }; }
    spec = c.build(D); spec.X = spec.X || D.T; sum = summarize(spec, (c.needs || []).includes('macro'));
  } catch(e){ console.warn('skip values for', c.id, e.message); }
  const rd = spec ? window.BWRead.read(c, spec) : null;   // today's one-line finding
  const ocList = [...used].filter(k => OC.m[k]);
  const VV = (tpl.match(/\?v=(p\d+)/) || [, 'p1'])[1];
  const ssBlock = unit => `<section class="cabout ssx ckeep"><h2>Seasonality for traders</h2><p>The same ${unit === 'q' ? 'quarters' : 'months'}, split by year of the halving cycle: which have most often paid longs, which have paid shorts, and what usually comes next.</p>
<div data-seasonality-now></div><div data-seasonality data-unit="${unit}"><p class="note">Loading…</p></div>
<p style="margin-top:14px"><a href="/seasonality.html"><b>Open the full seasonality page, with every year behind each number →</b></a></p>
<link rel="stylesheet" href="/css/seasonality.css?v=${VV}"><script src="/js/seasonality.js?v=${VV}" defer></script></section>`;
  const SEASON = {'monthly-returns': ssBlock('m'), 'quarterly-returns': ssBlock('q')};
  const X1 = EXP[c.id], byId = id => CH.find(x => x.id === id);
  const expBlock = X1 ? `<section class="cabout cexp ckeep" id="explained"><h2>${esc(X1.q)}</h2>${X1.p.map(t => `<p>${t}</p>`).join('')}
<h3>How it's calculated</h3><p class="cexp-f">${X1.calc}</p>
<h3>What past readings looked like</h3><p>${X1.uses}</p>${cycleTable(spec, X1.series)}
${(X1.related || []).filter(byId).length ? `<h3>Related charts</h3><p class="cexp-rel">${X1.related.filter(byId).map(id => `<a href="/charts/${id}/">${esc(byId(id).title)}</a>`).join('')}</p>` : ''}</section>` : '';
  // report-card grades for any signal built on this chart
  const RC = GRADES.filter(x => x.chart === c.id);
  const GC = {A: '#1f9d55', B: '#3fa86b', C: '#d9a400', D: '#e07b24', F: '#d64545', 'N/A': '#8a8a94'};
  const rcBlock = RC.length ? `<section class="cabout crc ckeep"><h2>Report card</h2><p>How the ${RC.length === 1 ? 'signal' : 'signals'} on this chart did against every real cycle ${RC.every(x => x.kind === 'top') ? 'top' : RC.every(x => x.kind === 'bottom') ? 'bottom' : 'turn'} since ${RC[0].since.slice(0, 4)}, graded daily.</p>
<div class="crc-g">${RC.map(x => `<a class="crc-c" href="/indicators.html#full"><i style="--g:${GC[x.grade]}">${x.grade}</i><span><b>${esc(x.name)}</b><small>${x.kind === 'top' ? 'Top' : 'Bottom'} signal · caught ${x.caught} of ${x.turns} cycle ${x.kind === 'top' ? 'tops' : 'bottoms'} · ${x.hits} of ${x.graded} signals right${x.firing ? ' · <em>firing now</em>' : ''}</small></span></a>`).join('')}</div>
<p style="margin-top:12px"><a href="/indicators.html"><b>See every indicator’s report card →</b></a></p></section>` : '';
  const og = fs.existsSync(path.join(ROOT, `assets/og/${c.id}.png`)) ? `https://keysandbones.com/assets/og/${c.id}.png` : 'https://keysandbones.com/assets/og-charts.png';
  const lat = sum && sum.latest.length ? sum.latest : null;
  let desc = c.desc.replace(/\.?$/, '.') + (lat ? ` Latest: ${lat[0].name} ${lat[0].text}${(c.needs || []).includes('macro') ? '' : ` (${day(lat[0].date)})`}.` : '') + (lat && !(c.needs || []).includes('macro') && Date.now() - lat[0].date > 7 * 864e5 ? ' Free.' : ' Free, updated daily.');
  if (desc.length < 90) desc = desc.replace(/ Free, updated daily\.$| Free\.$/, ' An interactive bitcoin chart with a data table and CSV download. Free, updated daily.');
  if (desc.length > 165) desc = desc.replace(/ Free, updated daily\.$| Free\.$/, '');
  // the Follow on X block: same button as the footer (X_BTN in build_pages.py), kept last on the page by charts-page.js
  const xBtn = (tpl.match(/<a class="x-btn"[\s\S]*?<\/a>/) || [''])[0];
  const xBlock = xBtn ? `<p class="x-line ckeep"><span>More bitcoin charts and data.</span>${xBtn}</p>` : '';
  const k = O.indexOf(c), p = O[(k - 1 + O.length) % O.length], n = O[(k + 1) % O.length];
  const main = `<div class="chead"><div><p class="crumb"><a href="/research.html">Research</a> / <a href="/charts.html">Chart library</a> / <a href="/charts.html#${slug(c.section)}">${esc(c.section)}</a></p><h1>${esc(c.title)}</h1><p class="lede">${esc(c.desc)}</p></div></div>
${rd ? window.BWRead.html(rd) : ''}
${lat ? ` <p class="note">${(c.needs || []).includes('macro') ? 'Latest published values.' : `As of ${day(lat[0].date)} close.`}</p>` : ''}
<div class="cbox" id="cbox"><p class="loading">Loading the interactive chart…</p></div>
<div class="cabout"><h2>How to read it</h2><p>${esc(c.about)}</p></div>
${trackBlock(c.id)}
${expBlock}
${SEASON[c.id] || ''}
${rcBlock}
${sum && sum.rows.length ? `<details class="stable"><summary>Year-end values</summary><div class="tscroll"><table><thead><tr><th>Year</th>${sum.cols.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${sum.rows.map(([y, v]) => `<tr><td>${y}</td>${v.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">Last daily value of each year. The current year shows the latest value.</p></details>` : ''}
<nav class="cnext" aria-label="Previous and next chart"><a href="/charts/${p.id}/"><small>← Previous</small><b>${esc(p.title)}</b></a><a class="nx" href="/charts/${n.id}/"><small>Next →</small><b>${esc(n.title)}</b></a></nav>
${xBlock}`;
  const title = `${c.title} Chart | Keys and Bones`;
  const ld = {'@context': 'https://schema.org', '@type': 'WebPage', name: title, description: desc, url: `https://keysandbones.com/charts/${c.id}/`, isPartOf: {'@type': 'WebSite', name: 'Keys and Bones', url: 'https://keysandbones.com/'}, breadcrumb: {'@type': 'BreadcrumbList', itemListElement: [{'@type': 'ListItem', position: 1, name: 'Research', item: 'https://keysandbones.com/research.html'}, {'@type': 'ListItem', position: 2, name: 'Chart library', item: 'https://keysandbones.com/charts.html'}, {'@type': 'ListItem', position: 3, name: c.section, item: `https://keysandbones.com/charts.html#${slug(c.section)}`}, {'@type': 'ListItem', position: 4, name: c.title}]}};
  const html = tpl.split('__TITLE__').join(esc(title)).split('__DESC__').join(esc(desc)).split('__CANON__').join(`https://keysandbones.com/charts/${c.id}/`).split('__OG__').join(og).split('__ID__').join(c.id).replace('__MAIN__', main)
    .replace(`window.BW_CHART_ID="${c.id}"`, `window.BW_CHART_ID="${c.id}"` + (ocList.length ? `;window.BW_OC=${JSON.stringify(ocList)}` : '') + (usedO.size ? `;window.BW_OR=${JSON.stringify([...usedO])}` : ''))
    .replace('</head>', `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n</head>`);
  fs.mkdirSync(path.join(ROOT, 'charts', c.id), {recursive: true});
  fs.writeFileSync(path.join(ROOT, 'charts', c.id, 'index.html'), html);
  // small preview for hover cards elsewhere on the site: the main series, about 120 points over the chart's range
  try {
    if (spec && !spec.calc && !spec.table && !spec.catbars && spec.xType !== 'num' && sum && sum.latest.length){
      const X = spec.X, ser = (spec.series || []).filter(x => x.name && Array.isArray(x.y) && (!x.x || x.x === X) && x.y.length === X.length && x.type !== 'events');
      const tl = c.title.toLowerCase(), rank = x => (tl.includes(x.name.toLowerCase()) ? 0 : 2) + (/^(btc )?price$/i.test(x.name) ? 1 : 0) + (/\bv1\b/i.test(x.name) ? 4 : 0);
      ser.sort((a, b) => rank(a) - rank(b));
      const px = ser.find(x => /^(btc )?price$/i.test(x.name));
      // band charts (several lines around price, none named in the title) preview best as price itself
      const s0 = rank(ser[0]) >= 2 && px && ser.filter(x => x !== px).length >= 3 && /×|band|\bMA\b|model|σ|sd\b|ceiling|floor|fair value/i.test(ser[0].name) ? px : ser[0];
      if (s0){
        let a = 0; const xm = spec.xMin != null ? spec.xMin : -Infinity; while (a < X.length && (X[a] < xm || s0.y[a] == null)) a++;
        const n = X.length - a, step = Math.max(1, Math.ceil(n / 120)), v = [];
        for (let i = a; i < X.length; i += step){ let last = null; for (let j = i; j < Math.min(X.length, i + step); j++) if (s0.y[j] != null && isFinite(s0.y[j])) last = s0.y[j]; v.push(last == null ? null : +(+last).toPrecision(4)); }
        const ax = s0.axis === 'right' ? spec.right : spec.left, lg = !!(ax && ax.log) && v.every(x => x == null || x > 0);
        const lt = sum.latest.find(l => l.name === s0.name) || sum.latest[0];
        if (v.filter(x => x != null).length > 5) PREV[c.id] = {title: c.title, name: s0.name, log: lg, v, t: lt.text};
      }
    }
  } catch(e){}
  meta[c.id] = {title: c.title, section: c.section, desc: c.desc, find: rd ? rd.find : '', latest: lat ? lat.map(l => ({name: l.name, value: +(+l.value).toPrecision(8), text: l.text})) : [], asof: lat ? new Date(lat[0].date).toISOString().slice(0, 10) : null};
  ids.push(c.id);
}
// remove pages for charts that no longer exist
for (const d of fs.readdirSync(path.join(ROOT, 'charts'))) if (!ids.includes(d)) fs.rmSync(path.join(ROOT, 'charts', d), {recursive: true});
{ // charts.html: a plain-HTML H1 and link list that search engines can read; charts-page.js swaps in the full library
  const tools = CH.filter(c => c.section === 'Calculators').length;
  const block = `<!--static--><div class="ihero"><h1>Bitcoin charts</h1><p class="lede">${CH.length - tools} charts and ${tools} calculators built from Bitcoin’s full price history since July 2010. Updated daily and topped up with the live price.</p></div>` +
    SECS.map(sec => `<div class="grp"><h2>${esc(sec)}</h2><ul class="cstatic">${CH.filter(c => c.section === sec).map(c => `<li><a href="/charts/${c.id}/">${esc(c.title)}</a></li>`).join('')}</ul></div>`).join('') + '<!--/static-->';
  const ch = read('charts.html').replace(/<div id="main">(?:<!--static-->[\s\S]*?<!--\/static-->)?<\/div>/, () => `<div id="main">${block}</div>`);
  fs.writeFileSync(path.join(ROOT, 'charts.html'), ch);
}
fs.writeFileSync(path.join(ROOT, 'data/chart-previews.json'), JSON.stringify(PREV));
fs.writeFileSync(path.join(ROOT, 'data/chart-meta.json'), JSON.stringify({updated: new Date().toISOString().slice(0, 10), charts: meta}));
console.log(`built ${ids.length} chart pages, ${Object.values(meta).filter(m => m.latest.length).length} with latest values`);
