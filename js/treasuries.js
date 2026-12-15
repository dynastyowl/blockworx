// Bitcoin treasury companies page: comparison table, company profiles with capital-stack bars, preferred stocks,
// other holders, pending listings and exits, from data/treasuries.json (built daily by scripts/update_treasuries.py).
(function(){
const $ = id => document.getElementById(id); if (!$('trKpis')) return;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const nice = s => { if (!s) return '—'; const [y, m, d] = s.split('-'); return `${MON[+m - 1]} ${+d}, ${y}`; };
const M = v => v == null ? '—' : v === 0 ? 'None' : Math.abs(v) >= 1000 ? '$' + (v / 1000).toFixed(Math.abs(v) >= 10000 ? 1 : 2) + 'B' : '$' + Math.round(v).toLocaleString('en-US') + 'M';
const usd = v => v == null ? '—' : '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
const n0 = v => v == null ? '—' : Math.round(v).toLocaleString('en-US');
const x2 = v => v == null ? '—' : v.toFixed(2) + '×';
const pc = v => v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(0) + '%';
const chip = v => v == null ? '—' : `<span class="tr-chip ${v > 1.1 ? 'tr-up' : v < 0.95 ? 'tr-dn' : 'tr-mid'}">${x2(v)}</span>`;
fetch('/data/treasuries.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.json()).then(D => {
  const C = D.companies.filter(c => c.mnav != null), o = D.others, tracked = C.reduce((a, c) => a + c.btc, 0);
  const mstr = C.find(c => c.id === 'mstr');
  $('trKpis').innerHTML = [
    ['Held by public companies', n0(o.total) + ' BTC', `${(o.total / 21e6 * 100).toFixed(1)}% of all bitcoin that will ever exist (${o.source}, ${nice(o.asOf)})`],
    ['Strategy alone', n0(mstr.btc) + ' BTC', `${Math.round(mstr.btc / o.total * 100)}% of all bitcoin held by public companies`],
    ['Bitcoin price used', usd(D.btc), `daily close, ${nice(D.btcDate)}`],
    ['Trading below 1× mNAV', `${C.filter(c => c.mnav < 1).length} of ${C.length}`, 'treasury companies profiled here']
  ].map(([l, b, s]) => `<div><span>${l}</span><b>${b}</b><small>${s}</small></div>`).join('');

  // comparison table
  const rows = C.map(c => ({...c}));
  let key = 'btc', dir = -1;
  const draw = () => {
    rows.sort((a, b) => { const va = a[key], vb = b[key]; if (va == null) return 1; if (vb == null) return -1; return (typeof va === 'string' ? va.localeCompare(vb) : va - vb) * dir; });
    $('trTbl').querySelector('tbody').innerHTML = rows.map(c => `<tr><td><a href="#${c.id}">${c.name}</a><small>${c.ticker} · ${c.exchange}</small></td>
      <td class="r">${n0(c.btc)}</td><td class="r">${M(c.nav)}</td><td class="r">${M(c.mcap)}</td><td class="r">${chip(c.mnav)}</td><td class="r">${chip(c.premium)}</td>
      <td class="r">${n0(c.satsPerShare)}</td><td class="r">${Math.round(c.leverage * 100)}% <small>of bitcoin value</small></td><td class="r">${c.cover ? usd(c.cover) : 'None'}</td>
      <td class="r ${c.unrealized == null ? '' : c.unrealized >= 0 ? 'tr-pos' : 'tr-neg'}">${pc(c.unrealized)}</td></tr>`).join('');
    $('trTbl').querySelectorAll('th[data-k]').forEach(th => th.setAttribute('aria-sort', th.dataset.k === key ? (dir > 0 ? 'ascending' : 'descending') : 'none'));
  };
  $('trTbl').querySelector('thead').onclick = e => { const th = e.target.closest('th[data-k]'); if (!th) return; if (key === th.dataset.k) dir = -dir; else { key = th.dataset.k; dir = key === 'name' ? 1 : -1; } draw(); };
  draw();
  const cheap = C.filter(c => c.premium != null && c.premium < 1).map(c => c.name), rich = C.filter(c => c.premium > 1.5);
  $('trSay').innerHTML = `<b>What it says:</b> ${cheap.length ? `${cheap.join(', ')} ${cheap.length > 1 ? 'trade' : 'trades'} below the value of their bitcoin after debts, so the stock is a discounted claim on bitcoin, usually because the market doubts management or worries about the debt.` : 'None trades below its net bitcoin value.'} ${rich.length ? `${rich.map(c => c.name).join(' and ')} ${rich.length > 1 ? 'trade' : 'trades'} at ${rich.map(c => x2(c.premium)).join(' and ')} its net value: most of the bitcoin is spoken for by preferred stock, so the common stock is a small, leveraged slice.` : ''} A treasury stock gives you bitcoin plus the company’s leverage, costs and decisions; a spot ETF or your own wallet gives you just the bitcoin.`;

  // profiles
  const COL = {btc: '#f7931a', cash: '#9ad0ff', debt: '#e5484d', pref: '#d4a20b', common: '#2fbf71'};
  $('trCards').innerHTML = C.map(c => {
    const assets = c.nav + c.cashUSD, claims = c.debtUSD + c.prefUSD + c.mcap, scale = Math.max(assets, claims);
    const seg = (v, col, lab) => v > 0 ? `<i style="width:${v / scale * 100}%;background:${col}" title="${lab}: ${M(v)}">${v / scale > 0.12 ? lab + ' ' + M(v) : ''}</i>` : '';
    const curNote = c.cur !== 'USD' ? ` (¥${n0(c.price)}; $1 = ¥${c.fxRate.toFixed(2)})` : '';
    return `<article class="tr-card" id="${c.id}">
      <div class="tr-top"><h3>${c.name}<small>${c.ticker} · ${c.exchange} · ${c.country}</small></h3><span class="px">Share price <b>${usd(c.priceUSD)}</b>${curNote} · ${nice(c.priceDate)}</span></div>
      ${c.formerly ? `<p class="src" style="margin:2px 0 0">Formerly ${c.formerly.replace(/^merged/, 'Strive; merged')}</p>`.replace('Formerly Strive; merged', 'Merged') : ''}
      <p class="tr-model">${c.model}</p>
      <div class="tr-grid">
        <div><span>Bitcoin held</span><b>${n0(c.btc)}</b><small>as of ${nice(c.btcAsOf)}</small></div>
        <div><span>Bitcoin value</span><b>${M(c.nav)}</b><small>at ${usd(D.btc)}</small></div>
        <div><span>mNAV</span><b>${x2(c.mnav)}</b><small>enterprise value ${M(c.ev)}</small></div>
        <div><span>Premium to NAV</span><b>${x2(c.premium)}</b><small>net value ${usd(c.netPerShare)} per share</small></div>
        <div><span>Shares</span><b>${(c.shares).toLocaleString('en-US', {maximumFractionDigits: 1})}M</b><small>${c.diluted ? (c.diluted).toLocaleString('en-US', {maximumFractionDigits: 1}) + 'M fully diluted' : 'fully diluted not published'}</small></div>
        <div><span>Sats per share</span><b>${n0(c.satsPerShare)}</b><small>${(c.satsPerShare / 1e8 * 1000).toFixed(4)} BTC per 1,000 shares</small></div>
        <div><span>Debt</span><b>${M(c.debtUSD)}</b><small>preferred ${M(c.prefUSD)}</small></div>
        <div><span>Cash</span><b>${M(c.cashUSD)}</b><small>as of ${nice(c.balAsOf)}</small></div>
        <div><span>Cover price</span><b>${c.cover ? usd(c.cover) : 'None'}</b><small>bitcoin price where claims ahead of common = bitcoin</small></div>
        <div><span>Average cost</span><b>${c.avgCost ? usd(c.avgCost) : '—'}</b><small>${c.avgCost ? `bitcoin ${pc(c.unrealized)} vs cost` : 'not published'}</small></div>
      </div>
      <div class="tr-stack">
        <div class="row"><span class="lab">What it owns</span><span class="bar">${seg(c.nav, COL.btc, 'Bitcoin')}${seg(c.cashUSD, COL.cash, 'Cash')}</span></div>
        <div class="row"><span class="lab">Who has a claim</span><span class="bar">${seg(c.debtUSD, COL.debt, 'Debt')}${seg(c.prefUSD, COL.pref, 'Preferred')}${seg(c.mcap, COL.common, 'Common stock')}</span></div>
        <div class="legend"><span><i style="background:${COL.btc}"></i>Bitcoin</span><span><i style="background:${COL.cash}"></i>Cash</span><span><i style="background:${COL.debt}"></i>Debt</span><span><i style="background:${COL.pref}"></i>Preferred stock</span><span><i style="background:${COL.common}"></i>Common stock at market value</span></div>
      </div>
      <h4 style="margin:0 0 4px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut)">What to watch</h4>
      <ul class="tr-watch">${c.watch.map(w => `<li>${w}</li>`).join('')}</ul>
      <div class="tr-foot">${[c.sharesNote, c.balNote, c.avgCostNote ? 'Average cost: ' + c.avgCostNote + '.' : ''].filter(Boolean).join(' ')} Sources: ${c.sources.map(([t, u]) => `<a href="${u}" rel="noopener" target="_blank">${t}</a>`).join(', ')}.</div>
    </article>`; }).join('');

  $('trCredit').innerHTML = D.credit.map(k => `<tr><td><b>${k.t}</b></td><td>${k.issuer}</td><td>${k.kind}</td><td class="r">${k.price ? usd(k.price) : '—'}</td><td class="r">$${k.stated}</td><td class="r">${k.yld ? k.yld.toFixed(1) + '%' : 'variable'}</td></tr>`).join('');
  $('trOthers').innerHTML = o.list.map(([n, t, b, h]) => `<tr><td><b>${n}</b></td><td>${t}</td><td>${b}</td><td class="r">${n0(h)}</td><td class="r">${M(h * D.btc / 1e6)}</td></tr>`).join('');
  $('trOthersSrc').innerHTML = `Holdings from <a href="${o.url}" rel="noopener" target="_blank">${o.source}</a> as of ${nice(o.asOf)}; values at today’s bitcoin price.`;
  $('trPending').innerHTML = D.pending.map(p => `<div class="tr-note"><b>${p.name}</b>${p.text}</div>`).join('');
  $('trExits').innerHTML = D.exits.map(p => `<div class="tr-note"><b>${p.name}</b>${p.text}</div>`).join('');
}).catch(e => { console.error(e); $('trKpis').innerHTML = '<p class="src">The company data could not load. Please try again later.</p>'; });
})();
