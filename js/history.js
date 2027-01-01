// Bitcoin history page: renders window.BW_HISTORY (js/history-data.js) as a chain of blocks, with a price overview,
// category filters and year jumps. Prices come from /data/btc-daily.json.
(function(){
const $ = id => document.getElementById(id); if (!$('hxChain') || !window.BW_HISTORY) return;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const nice = s => { const [y, m, d] = s.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; };
const ms = s => Date.parse(s + 'T00:00:00Z'), DAY = 864e5;
const CAT = {proto: ['Protocol & network', '#4da3ff'], halving: ['Halvings', '#f7931a'], market: ['Market', '#2fbf71'], adopt: ['Adoption', '#a07cf0'], setback: ['Setbacks', '#e5484d'], law: ['Law & policy', '#d4a20b']};
const CHAP = [[2008, 2010, 'The experiment', 'A paper, a program and a handful of people mining on home computers.'],
  [2011, 2013, 'First booms and busts', 'Bitcoin gets a price, a darknet market, a central-bank ban and its first two bubbles.'],
  [2014, 2016, 'Collapse and rebuilding', 'Mt. Gox fails, regulators write the first rules and the fight over block size begins.'],
  [2017, 2019, 'Forks and the first mania', 'SegWit wins the block size war, and the price goes to $20,000 and back to $3,200.'],
  [2020, 2021, 'Wall Street arrives', 'Companies buy bitcoin for their treasuries, a country makes it legal tender and China drives the miners out.'],
  [2022, 2023, 'Contagion', 'Terra, Celsius and FTX fall. Bitcoin keeps producing a block every ten minutes.'],
  [2024, 2026, 'ETFs, a reserve and the quantum scare', 'Spot ETFs, a fourth halving, a U.S. reserve, an all-time high, and a crash on fears for bitcoin’s cryptography.']];
const HEIGHTS = [['2009-01-03', 0], ['2010-12-29', 100000], ['2011-10-20', 150000], ['2012-11-28', 210000], ['2014-05-10', 300000], ['2016-07-09', 420000], ['2017-12-18', 500000], ['2020-05-11', 630000], ['2021-09-11', 700000], ['2024-04-20', 840000], ['2026-12-13', 980076]].map(([d, h]) => [ms(d), h]);
const heightAt = t => { if (t < HEIGHTS[0][0]) return null; for (let i = 1; i < HEIGHTS.length; i++) if (t <= HEIGHTS[i][0]){ const [a, ha] = HEIGHTS[i - 1], [b, hb] = HEIGHTS[i]; return Math.round(ha + (hb - ha) * (t - a) / (b - a)); } const [a, ha] = HEIGHTS[HEIGHTS.length - 1]; return Math.round(ha + (t - a) / DAY * 144); };
const usd = v => v == null ? '—' : '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v >= 1 ? v.toFixed(2) : v.toFixed(3));
const EV = window.BW_HISTORY.map(([d, h, c, title, story]) => ({d, h, exact: h != null, c, title, story, id: 'b-' + d + '-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)}));
EV.forEach(e => { if (!e.exact) e.h = heightAt(ms(e.d)); });
const nowH = heightAt(Date.now()), next = window.BW_NEXT;
const yrs = new Date().getUTCFullYear() - 2008, halvings = EV.filter(e => e.c === 'halving').length;
$('hxKpis').innerHTML = [['Blocks of history', EV.length, 'major events since 2008'], ['Years', yrs, 'since the white paper'], ['Halvings', halvings, `next at block ${next.height.toLocaleString('en-US')}`], ['Chain height today', '≈ ' + nowH.toLocaleString('en-US'), `${(next.height - nowH).toLocaleString('en-US')} blocks to the next halving`]]
  .map(([l, b, s]) => `<div><span>${l}</span><b>${b}</b><small>${s}</small></div>`).join('');

// chain
let html = '';
CHAP.forEach(([a, b, name, blurb]) => {
  const list = EV.filter(e => +e.d.slice(0, 4) >= a && +e.d.slice(0, 4) <= b); if (!list.length) return;
  html += `<div class="hx-chap" id="y${a}" data-years="${a}-${b}"><span class="yr">${a}–${b}</span><h2>${name}</h2><p>${blurb}</p></div>`;
  list.forEach(e => {
    const [cn, col] = CAT[e.c], ht = e.h == null ? 'BEFORE BLOCK 0' : (e.exact ? 'BLOCK ' : '≈ BLOCK ') + e.h.toLocaleString('en-US');
    html += `<article class="hx-blk" id="${e.id}" data-c="${e.c}" data-y="${e.d.slice(0, 4)}" style="--c:${col}"><div class="hx-card">
      <div class="hx-head"><span class="hx-ht">${ht}</span><time datetime="${e.d}">${nice(e.d)}</time><span class="hx-cat">${cn}</span></div>
      <div class="hx-body"><h3>${e.title}</h3><p>${e.story}</p></div>
      <div class="hx-foot"><span class="px" data-d="${e.d}"></span>${e.exact ? `<a href="https://mempool.space/block/${e.h}" rel="noopener" target="_blank">View block ${e.h.toLocaleString('en-US')} ↗</a>` : ''}<a class="pl" href="#${e.id}" aria-label="Link to this event">#</a></div>
    </div></article>`;
  });
});
html += `<div class="hx-chap" id="ynext"><span class="yr">Next</span><h2>The next block</h2><p>The chain keeps going: a new block about every ten minutes.</p></div>
  <article class="hx-blk next" style="--c:#f7931a"><div class="hx-card"><div class="hx-head"><span class="hx-ht">BLOCK ${next.height.toLocaleString('en-US')}</span><span>about ${(next.height - nowH).toLocaleString('en-US')} blocks from now</span><span class="hx-cat">Halvings</span></div>
  <div class="hx-body"><h3>${next.title}</h3><p>${next.story}</p></div><div class="hx-foot"><span>Not mined yet</span></div></div></article>`;
$('hxChain').innerHTML = html;

// filters and jump
let sel = 'all';
$('hxChips').innerHTML = `<button type="button" data-c="all" aria-pressed="true">All</button>` + Object.entries(CAT).map(([k, [n, c]]) => `<button type="button" data-c="${k}" aria-pressed="false"><i style="background:${c}"></i>${n}</button>`).join('');
const apply = () => {
  document.querySelectorAll('.hx-blk[data-c]').forEach(el => el.hidden = sel !== 'all' && el.dataset.c !== sel);
  document.querySelectorAll('.hx-chap[data-years]').forEach(ch => { const [a, b] = ch.dataset.years.split('-').map(Number); ch.hidden = ![...document.querySelectorAll('.hx-blk[data-c]')].some(el => !el.hidden && +el.dataset.y >= a && +el.dataset.y <= b); });
  drawOv();
};
$('hxChips').onclick = e => { const b = e.target.closest('button'); if (!b) return; sel = b.dataset.c; $('hxChips').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); apply(); };
const years = [...new Set(EV.map(e => e.d.slice(0, 4)))];
$('hxJump').innerHTML = '<option value="">Year…</option>' + years.map(y => `<option>${y}</option>`).join('');
$('hxJump').onchange = () => { const y = $('hxJump').value; if (!y) return; if (sel !== 'all'){ sel = 'all'; $('hxChips').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.c === 'all')); apply(); } const el = document.querySelector(`.hx-blk[data-y="${y}"]`); if (el) el.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'}); $('hxJump').value = ''; };

// prices and overview
let P = null;
const priceOn = d => { if (!P) return null; const i = Math.round((ms(d) - P.t0) / DAY); return i >= 0 && i < P.c.length ? P.c[i] : null; };
let hxRange = 'all', hxRp = null;
function drawOv(){
  const svg = $('hxOv'); if (!P) return; const W = svg.clientWidth || 900, H = W < 600 ? 260 : 340, pl = W < 600 ? 46 : 56, pr = 12, pt = 12, pb = 26;
  const tEnd = P.t0 + (P.c.length - 1) * DAY;
  if (!hxRp){ const host = document.createElement('div'); host.className = 'rp-wrap'; svg.before(host); hxRp = BWRange.mount(host, {first: P.t0, last: tEnd, value: hxRange, onChange: (f, k) => { hxRange = k; drawOv(); }}); }
  const t0 = BWRange.from(hxRange, P.t0, tEnd), t1 = tEnd, i0 = Math.max(0, Math.round((t0 - P.t0) / DAY)), X = t => pl + (t - t0) / (t1 - t0) * (W - pl - pr);
  const vis = P.c.slice(i0).filter(v => v > 0), lo = Math.log10(Math.min(...vis)) - 0.05, hi = Math.log10(Math.max(...vis)) + 0.05, Y = v => pt + (1 - (Math.log10(v) - lo) / (hi - lo)) * (H - pt - pb);
  let s = '';
  const yt = []; for (let e = Math.floor(lo); e <= hi; e++) for (const m of (hi - lo < 1.2 ? [1, 2, 5] : [1])){ const v = m * 10 ** e; if (Math.log10(v) >= lo && Math.log10(v) <= hi) yt.push(v); }
  yt.forEach(v => s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${v >= 1000 ? '$' + v / 1000 + 'K' : '$' + v}</text>`);
  if ((t1 - t0) / DAY < 1100) BWRange.ticks(t0, t1, W < 600).forEach(([t, l]) => s += `<text x="${X(t)}" y="${H - 6}" text-anchor="middle">${l}</text>`);
  else for (let y = new Date(t0).getUTCFullYear() + 1; y <= new Date(t1).getUTCFullYear(); y += W < 600 ? 3 : 1) s += `<text x="${X(Date.UTC(y, 0, 1))}" y="${H - 6}" text-anchor="middle">${W < 600 ? y : "'" + String(y).slice(2)}</text>`;
  const stp = (t1 - t0) / DAY > 1500 ? 2 : 1;
  let p = ''; for (let i = i0; i < P.c.length; i += stp){ const v = P.c[i]; if (v > 0) p += (p ? 'L' : 'M') + X(P.t0 + i * DAY).toFixed(1) + ' ' + Y(v).toFixed(1); }
  s += `<path d="${p}" fill="none" stroke="currentColor" stroke-opacity=".75" stroke-width="1.3"/>`;
  EV.forEach((e, k) => { if (sel !== 'all' && e.c !== sel) return; const t = ms(e.d); if (t < t0) return; const v = priceOn(e.d); if (!v) return;
    s += `<circle tabindex="0" data-k="${k}" cx="${X(t).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${W < 600 ? 4.5 : 5.5}" fill="${CAT[e.c][1]}"><title>${e.title}</title></circle>`; });
  s += `<text class="bw-credit" x="${pl + 8}" y="${pt + 20}">Charts by <tspan>Keys and Bones</tspan></text>`;

  svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s;
}
const tip = $('hxTip');
const show = el => { const e = EV[+el.dataset.k], r = $('hxOv').getBoundingClientRect(), cx = +el.getAttribute('cx'), cy = +el.getAttribute('cy');
  tip.innerHTML = `<b>${e.title}</b><span>${nice(e.d)} · ${usd(priceOn(e.d))}</span>`; tip.hidden = false; const w = tip.offsetWidth;
  tip.style.left = Math.max(0, Math.min(r.width - w, cx - w / 2)) + 'px'; tip.style.top = Math.max(0, cy - tip.offsetHeight - 12) + 'px'; };
const go = el => { const e = EV[+el.dataset.k]; location.hash = e.id; };
$('hxOv').addEventListener('pointerover', e => { if (e.target.tagName === 'circle') show(e.target); });
$('hxOv').addEventListener('pointerout', e => { if (e.target.tagName === 'circle') tip.hidden = true; });
$('hxOv').addEventListener('focusin', e => { if (e.target.tagName === 'circle') show(e.target); });
$('hxOv').addEventListener('focusout', () => tip.hidden = true);
$('hxOv').addEventListener('click', e => { if (e.target.tagName === 'circle') go(e.target); });
$('hxOv').addEventListener('keydown', e => { if (e.target.tagName === 'circle' && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); go(e.target); } });
fetch('/data/btc-daily.json').then(r => r.json()).then(j => {
  P = {t0: ms(j.start), c: j.c};
  document.querySelectorAll('.hx-foot .px').forEach(el => { const v = priceOn(el.dataset.d); el.innerHTML = v ? `Price that day <b>${usd(v)}</b>` : (el.dataset.d < j.start ? 'No exchange price yet' : ''); });
  drawOv(); new ResizeObserver(drawOv).observe($('hxOv'));
}).catch(() => { $('hxOv').closest('.hx-over').hidden = true; });
if (location.hash){ const el = document.getElementById(location.hash.slice(1)); if (el) setTimeout(() => el.scrollIntoView({block: 'start'}), 50); }
})();
