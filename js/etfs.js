// US spot bitcoin ETF dashboard: reads data/etfs.json (built daily by scripts/update_etfs.py).
(() => {
  const $ = id => document.getElementById(id);
  const n0 = v => Math.round(v).toLocaleString('en-US');
  const usd = v => v >= 1e9 ? '$' + (v / 1e9).toFixed(2) + 'B' : '$' + Math.round(v / 1e6).toLocaleString('en-US') + 'M';
  const day = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  fetch('/data/etfs.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.json()).then(J => {
    const F = J.funds.filter(f => f.held), tot = F.reduce((a, f) => a + f.held, 0), sup = J.supply || 2e7;
    const q = J.quarters, lastQ = q[q.length - 1], prevQ = q[q.length - 2];
    const vol = J.volume.slice(-30).reduce((a, v) => a + v[1], 0) / Math.min(30, J.volume.length);
    const qn = d => { const x = new Date(d + 'T00:00:00Z'); return `Q${Math.floor(x.getUTCMonth() / 3) + 1} ${x.getUTCFullYear()}`; };
    const flow = prevQ ? lastQ[1] - prevQ[1] : null;
    $('etKpis').innerHTML = [
      ['Bitcoin held by US spot ETFs', n0(tot) + ' BTC', `${(tot / sup * 100).toFixed(2)}% of all bitcoin mined`],
      ['Funds', String(F.length), `${esc(F[0].t)} is the largest, with ${(F[0].held / tot * 100).toFixed(0)}%`],
      [`Net flow, ${qn(lastQ[0])}`, (flow >= 0 ? '+' : '−') + n0(Math.abs(flow)) + ' BTC', flow >= 0 ? 'more bought than sold' : 'more sold than bought'],
      ['Avg daily trading, 30 days', usd(vol), 'all funds, shares traded on exchange'],
    ].map(([k, v, s]) => `<div><span>${k}</span><b>${v}</b><small>${s}</small></div>`).join('');
    const dates = [...new Set(F.map(f => f.heldAt))].sort();
    $('etAsOf').textContent = `Bitcoin held is at each fund’s newest reported share count (${day(dates[0])}${dates.length > 1 ? ' to ' + day(dates[dates.length - 1]) : ''}). Data updated ${day(J.updated.slice(0, 10))}.`;
    $('etTbl').querySelector('tbody').innerHTML = F.map(f => `<tr><td><b>${esc(f.t)}</b><br><span class="note">${esc(f.name)}</span></td>
      <td class="r">${n0(f.held)}<br><span class="note">${day(f.heldAt)}</span></td><td class="r">${(f.held / tot * 100).toFixed(1)}%</td>
      <td class="r">${f.bps ? f.bps.toFixed(6) : '–'}</td><td class="r">${f.fee != null ? (f.fee * 100).toFixed(2) + '%' : '<span class="note">see prospectus</span>'}</td>
      <td class="r">${f.vol30 ? usd(f.vol30) : '–'}</td></tr>`).join('');
    const rows = q.map((x, i) => [qn(x[0]), i ? x[1] - q[i - 1][1] : x[1] - 619000]), mx = Math.max(...rows.map(r => Math.abs(r[1])));
    $('etFlows').innerHTML = rows.reverse().map(([k, v]) => `<div class="et-fr"><span>${k}${k === 'Q1 2024' ? ' <small>(launch)</small>' : ''}</span><div class="et-trk"><i class="${v >= 0 ? 'up' : 'dn'}" style="width:${Math.abs(v) / mx * 50}%"></i></div><b class="${v >= 0 ? 'up' : 'dn'}">${v >= 0 ? '+' : '−'}${n0(Math.abs(v))} BTC</b></div>`).join('');
  }).catch(() => { $('etKpis').innerHTML = '<p class="note">ETF data couldn’t load. Try again in a minute.</p>'; });
})();
