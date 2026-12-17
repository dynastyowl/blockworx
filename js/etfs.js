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
    leveraged(J);
  }).catch(() => { $('etKpis').innerHTML = '<p class="note">ETF data couldn’t load. Try again in a minute.</p>'; });

  // Leveraged and inverse funds: their own section, never added to the spot totals
  function leveraged(J){
    const L = J.leveraged; if (!L || !L.funds.length){ $('lvKpis').innerHTML = '<p class="note">No leveraged fund data yet.</p>'; return; }
    BWData.load().then(B => {
      const btcAt = d => { const i = Math.round((Date.parse(d + 'T00:00:00Z') - B.T[0]) / 864e5); return B.c[Math.max(0, Math.min(i, B.n - 1))]; }, btcNow = B.c[B.n - 1];
      const last30 = L.volume.slice(-30), lo = last30.reduce((a, r) => a + r[1], 0) / last30.length, sh = last30.reduce((a, r) => a + r[2], 0) / last30.length;
      const prev = L.volume.slice(-120, -90), lo0 = prev.reduce((a, r) => a + r[1], 0), sh0 = prev.reduce((a, r) => a + r[2], 0), share = lo / (lo + sh) * 100, share0 = prev.length ? lo0 / (lo0 + sh0) * 100 : null;
      $('lvKpis').innerHTML = [
        ['Long share of leveraged trading', share.toFixed(0) + '%', share0 != null ? `${share >= share0 ? 'up' : 'down'} from ${share0.toFixed(0)}% three months ago` : '30-day average'],
        ['2x long funds, daily', usd(lo), 'average over 30 days'],
        ['Short funds, daily', usd(sh), 'average over 30 days'],
      ].map(([k, v, s]) => `<div><span>${k}</span><b>${v}</b><small>${s}</small></div>`).join('');
      const bet = k => k === 1 ? '1x long (futures)' : `${Math.abs(k)}x ${k > 0 ? 'long' : 'short'}`;
      const money = v => '$' + v.toFixed(2);
      $('lvTbl').querySelector('tbody').innerHTML = L.funds.map(f => {
        // the same bet held without the daily reset; once it would have been wiped out, it stays at zero
        const b0 = btcAt(f.first), i0 = Math.round((Date.parse(f.first + 'T00:00:00Z') - B.T[0]) / 864e5);
        let held = 1 + f.lev * (btcNow / b0 - 1); for (let i = Math.max(0, i0); i < B.n; i++) if (1 + f.lev * (B.c[i] / b0 - 1) <= 0){ held = 0; break; }
        held = Math.max(0, held); const fund = f.c[f.c.length - 1] / f.c[0];
        return `<tr><td><b>${esc(f.t)}</b><br><span class="note">${esc(f.name)}</span></td><td><span class="lv-bet ${f.lev > 0 ? 'up' : 'dn'}">${bet(f.lev)}</span></td><td class="r">${day(f.first)}</td>
          <td class="r"><b class="${fund >= 1 ? 'up' : 'dn'}">${money(fund)}</b></td><td class="r">${money(held)}</td><td class="r">${f.vol30 ? usd(f.vol30) : '–'}</td></tr>`;
      }).join('');
    });
  }
})();
