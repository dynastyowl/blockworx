// Chart builder: any series from any chart in the library, overlaid on one chart.
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const COLORS = ['#f7931a', '#4da3ff', '#3ddc84', '#ff7eb6'], MAX = 4, KEY = 'bw-builder';
  const CH = window.BW_CHARTS.filter(c => c.section !== 'Calculators');
  const SECS = window.BW_SECTIONS.filter(s => s !== 'Calculators');
  const today = new Date().toISOString().slice(0, 10);
  const files = {}; let D0 = null, chart = null, rp = null;
  let picks = [];   // {c: chart id, s: series index, a: 'left'|'right', l: log}

  const load = k => files[k] !== undefined ? Promise.resolve(files[k]) : fetch(`/data/${k}.json?d=${today}`).then(r => r.ok ? r.json() : null).catch(() => null).then(j => (files[k] = j));
  const memo = {};
  async function seriesOf(id){
    if (memo[id]) return memo[id];
    const c = CH.find(x => x.id === id); if (!c) return [];
    const needs = c.needs || [], ex = await Promise.all(needs.map(load));
    const D = Object.assign({}, D0); delete D.J; BWData.attach(D, needs, ex);
    let b; try { b = c.build(D); } catch(e){ return (memo[id] = []); }
    if (!b || !b.series || b.xType === 'num' || b.calc || b.table || b.catbars || b.empty) return (memo[id] = []);
    const X = b.X || D.T;
    return (memo[id] = b.series.map((s, i) => ({i, s, ax: s.axis === 'right' ? b.right : b.left}))
      .filter(({s}) => s.name && Array.isArray(s.y) && s.y.length === X.length && !['band', 'events', 'candles'].includes(s.type))
      .map(({i, s, ax}) => ({i, name: s.name, X, y: s.y, type: s.type === 'bars' ? 'bars' : 'line', base: s.base, fmt: s.fmt || (ax && ax.fmt) || {}, log: !!(ax && ax.log), title: c.title})));
  }
  // put a series on the daily price index (most charts already are; a few use their own dates)
  const onIndex = sr => { if (sr.X === D0.T) return sr.y; const m = new Map(sr.X.map((t, i) => [t, sr.y[i]])); return D0.T.map(t => m.has(t) ? m.get(t) : null); };

  function chartOptions(sel){
    return SECS.map(sec => { const cs = CH.filter(c => c.section === sec); return cs.length ? `<optgroup label="${esc(sec)}">${cs.map(c => `<option value="${c.id}"${c.id === sel ? ' selected' : ''}>${esc(c.title)}</option>`).join('')}</optgroup>` : ''; }).join('');
  }
  async function renderRows(){
    const rows = await Promise.all(picks.map(async (p, k) => {
      const ss = await seriesOf(p.c);
      if (!ss.find(x => x.i === p.s) && ss.length) p.s = ss[0].i;
      return `<div class="bld-row" data-k="${k}"><i class="bld-sw" style="background:${COLORS[k]}"></i>
        <select data-f="c" aria-label="Chart">${chartOptions(p.c)}</select>
        <select data-f="s" aria-label="Series">${ss.length ? ss.map(x => `<option value="${x.i}"${x.i === p.s ? ' selected' : ''}>${esc(x.name)}</option>`).join('') : '<option>No plottable series</option>'}</select>
        <select data-f="a" aria-label="Axis"><option value="left"${p.a === 'left' ? ' selected' : ''}>Left axis</option><option value="right"${p.a === 'right' ? ' selected' : ''}>Right axis</option></select>
        <label class="bld-chk"><input type="checkbox" data-f="l"${p.l ? ' checked' : ''}> Log</label>
        <button type="button" class="bld-x" data-f="x" aria-label="Remove this series"${picks.length < 2 ? ' disabled' : ''}>✕</button></div>`;
    }));
    $('bldRows').innerHTML = rows.join('');
    $('bldAdd').disabled = picks.length >= MAX;
  }
  async function draw(){
    const got = await Promise.all(picks.map(async p => (await seriesOf(p.c)).find(x => x.i === p.s)));
    const series = [], axes = {left: [], right: []};
    got.forEach((sr, k) => { if (!sr) return; const p = picks[k]; axes[p.a].push({p, sr});
      series.push({type: sr.type, base: sr.base, axis: p.a, name: `${sr.name}${sr.title.toLowerCase().includes(sr.name.toLowerCase()) || sr.name.toLowerCase().includes(sr.title.toLowerCase()) ? '' : ' (' + sr.title + ')'}`, y: onIndex(sr), color: COLORS[k], width: 1.7, fmt: sr.fmt}); });
    if (!series.length){ $('bldChart').innerHTML = '<p class="note">Pick a chart and series above.</p>'; return; }
    const ax = side => axes[side].length ? {log: axes[side].some(x => x.p.l), label: axes[side].map(x => x.sr.name).join(' · ').slice(0, 60), fmt: axes[side][0].sr.fmt} : null;
    if (!axes.left.length){ series.forEach(s => s.axis = s.axis === 'right' ? 'left' : s.axis); axes.left = axes.right; axes.right = []; }
    const spec = {X: D0.T, left: ax('left'), right: axes.right.length ? ax('right') : undefined, series};
    // start where the data starts
    let first = Infinity; series.forEach(s => { const i = s.y.findIndex(v => v != null); if (i >= 0) first = Math.min(first, D0.T[i]); });
    spec.xMin = first;
    chart = BWChart.create($('bldChart'), spec);
    const last = D0.T[D0.T.length - 1];
    const keep = rp ? rp.key : 'all';
    rp = BWRange.mount($('rng'), {first, last, value: keep, onChange: f => chart.setRange(f, null)});
    chart.setRange(rp.from(), null);
    $('bldNote').textContent = `Data: the same sources as each chart’s own page. ${picks.length} series, newest point ${new Date(last).toISOString().slice(0, 10)}.`;
    history.replaceState(null, '', '#' + encode());
  }
  const encode = () => 'p=' + picks.map(p => [p.c, p.s, p.a === 'right' ? 'R' : 'L', p.l ? 1 : 0].join('~')).join('|');
  const decode = h => { const m = /p=([^&]+)/.exec(h || ''); if (!m) return null; const out = decodeURIComponent(m[1]).split('|').map(x => { const [c, s, a, l] = x.split('~'); return {c, s: +s || 0, a: a === 'R' ? 'right' : 'left', l: l === '1'}; }).filter(p => CH.find(c => c.id === p.c)).slice(0, MAX); return out.length ? out : null; };

  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch(e){ return []; } };
  const store = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch(e){} };
  function renderSaved(){
    const v = saved();
    $('bldSaved').innerHTML = v.length ? '<span class="note">Saved:</span>' + v.map((x, k) => `<span class="bld-chip"><button type="button" data-load="${k}">${esc(x.name)}</button><button type="button" data-del="${k}" aria-label="Delete ${esc(x.name)}">✕</button></span>`).join('') : '';
  }
  const update = async () => { await renderRows(); await draw(); };

  $('bldRows').addEventListener('change', async e => {
    const row = e.target.closest('.bld-row'); if (!row) return;
    const p = picks[+row.dataset.k], f = e.target.dataset.f;
    if (f === 'c'){ p.c = e.target.value; p.s = 0; const ss = await seriesOf(p.c); if (ss.length){ p.s = ss[0].i; p.l = ss[0].log; } }
    if (f === 's') p.s = +e.target.value;
    if (f === 'a') p.a = e.target.value;
    if (f === 'l') p.l = e.target.checked;
    update();
  });
  $('bldRows').addEventListener('click', e => { if (e.target.dataset.f === 'x'){ picks.splice(+e.target.closest('.bld-row').dataset.k, 1); update(); } });
  $('bldAdd').onclick = () => { if (picks.length < MAX){ picks.push({c: 'mvrv-z-score', s: 0, a: 'left', l: false}); update(); } };
  $('bldSave').onclick = () => { const name = $('bldName').value.trim() || `Layout ${saved().length + 1}`; store([...saved().filter(x => x.name !== name), {name, h: encode()}]); $('bldName').value = ''; renderSaved(); };
  $('bldSaved').addEventListener('click', e => { const v = saved();
    if (e.target.dataset.load != null){ picks = decode(v[+e.target.dataset.load].h) || picks; update(); }
    if (e.target.dataset.del != null){ v.splice(+e.target.dataset.del, 1); store(v); renderSaved(); } });
  $('bldShare').onclick = () => { const url = location.href.split('#')[0] + '#' + encode(); (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => { $('bldShare').textContent = 'Link copied'; setTimeout(() => $('bldShare').textContent = 'Copy link', 1600); }).catch(() => prompt('Copy this link', url)); };

  BWData.load().then(async D => {
    D0 = D;
    picks = decode(location.hash);
    if (!picks){ const g = (await seriesOf('cycle-gauge')).find(x => x.name === 'Cycle Gauge'); picks = [{c: 'btc-price', s: 0, a: 'right', l: true}, {c: 'cycle-gauge', s: g ? g.i : 0, a: 'left', l: false}]; }
    renderSaved(); await update();
  });
})();
