// Homepage chart showcase: one big live chart from the charts library, with tabs, a ribbon of every chart name and section links.
(function(){
const root = document.getElementById('chartShow'); if (!root) return;
const V = (document.querySelector('script[src*="home-charts.js"]').src.match(/v=(\w+)/) || [])[1] || '';
const FEAT = [['power-law-rainbow', 'Power law rainbow'], ['ma-200w', '200 week MA'], ['pi-cycle-top', 'Pi Cycle top'], ['halving-cycles', 'Halving cycles'], ['drawdown', 'Drawdown']];
const COLORS = {'Keys and Bones Originals': '#ffb000', 'Moving Averages': '#f7931a', 'Price': '#ffb347', 'Indicators': '#5ac8fa', 'Price Models': '#b18cff', 'Stock to Flow': '#ff7eb6', 'Valuation': '#3ddc84', 'Mining': '#ffd84d', 'On-chain': '#4dd0c8', 'Sentiment': '#ff8a65', 'Macro': '#8fa8ff', 'Priced in BTC': '#e3c07a', 'Bitcoin vs Gold': '#ffd23f', 'Cycles & Halvings': '#c3e88d', 'Calculators': '#9ad0ff'};
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const slug = s => s.toLowerCase().replace(/[^a-z]+/g, '-');
const $ = s => root.querySelector(s);
let D = null, cur = FEAT[0][0], ch = null;
const js = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src + (V ? '?v=' + V : ''); s.onload = ok; s.onerror = no; document.head.appendChild(s); });
const whenNear = (el, fn) => { if (!('IntersectionObserver' in window)) return fn(); const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)){ io.disconnect(); fn(); } }, {rootMargin: '600px'}); io.observe(el); };

root.innerHTML = `
<div class="hc-tabs" role="tablist" aria-label="Featured charts">${FEAT.map(([id, l]) => `<button type="button" role="tab" data-id="${id}" aria-selected="${id === cur}">${l}</button>`).join('')}</div>
<div class="hc-frame">
  <div class="hc-top"><div><b id="hcTitle">Loading charts…</b><span id="hcDesc"></span></div><a id="hcOpen" class="hc-open" href="/charts/${cur}/">Open full chart <span aria-hidden="true">→</span></a></div>
  <div id="hcBox" class="hc-box"><p class="hc-load">Loading price history…</p></div>
</div>
<div class="hc-ribbon" aria-hidden="true"><div class="hc-track" id="hcTrack"></div></div>
<nav class="hc-secs" id="hcSecs" aria-label="Chart sections"></nav>
<div class="hc-cta"><a class="hc-btn" href="charts.html" id="hcAll">Explore all the charts <span aria-hidden="true">→</span></a><p id="hcCount"></p></div>`;

function draw(){
  const c = window.BW_CHARTS.find(x => x.id === cur); if (!c || !D) return;
  $('#hcTitle').textContent = c.title; $('#hcDesc').textContent = c.desc; $('#hcOpen').href = '/charts/' + c.id + '/';
  root.querySelectorAll('.hc-tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.id === cur));
  try {
    const spec = c.build(D); spec.X = spec.X || D.T;
    $('#hcBox').innerHTML = '';
    ch = BWChart.create($('#hcBox'), spec);
    if (spec.defaultRange === '4y'){ const last = spec.X[spec.X.length - 1]; ch.setRange(last - 4 * 365.25 * 864e5, null); } else ch.draw();
  } catch(e){ console.error(e); $('#hcBox').innerHTML = '<p class="hc-load">This chart couldn’t load. <a href="charts.html">Browse all charts</a>.</p>'; }
}
whenNear(root, async () => {
  try {
    if (!window.BWChart) await js('js/chart-engine.js');
    if (!window.BWData) await js('js/chart-data.js');
    if (!window.BW_CHARTS) await js('js/chart-defs.js');
    const CH = window.BW_CHARTS, SECS = window.BW_SECTIONS;
    const tools = CH.filter(c => c.section === 'Calculators' || c.id === 'stocks-vs-btc').length;
    $('#hcAll').innerHTML = `Explore all ${CH.length} charts and tools <span aria-hidden="true">→</span>`;
    $('#hcCount').textContent = `${CH.length - tools} charts and ${tools} calculators across ${SECS.length} sections. Updated daily.`;
    const names = CH.map(c => `<a href="/charts/${c.id}/" tabindex="-1" style="--c:${COLORS[c.section] || '#f7931a'}">${esc(c.title)}</a>`).join('');
    $('#hcTrack').innerHTML = names + names; // doubled for a seamless loop
    $('#hcSecs').innerHTML = SECS.map(s => `<a href="charts.html#${slug(s)}" style="--c:${COLORS[s] || '#f7931a'}"><i></i>${esc(s)}<em>${CH.filter(c => c.section === s).length}</em></a>`).join('');
    D = await BWData.load();
    draw();
  } catch(e){ console.error(e); $('#hcBox').innerHTML = '<p class="hc-load">Charts are unavailable right now. <a href="charts.html">Open the charts page</a>.</p>'; }
});
root.addEventListener('click', e => { const b = e.target.closest('.hc-tabs button'); if (!b || b.dataset.id === cur) return; cur = b.dataset.id; draw(); });
})();
