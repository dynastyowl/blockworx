// Who owns bitcoin: data/ownership.json (hand-kept, dated) plus live ETF, exchange and supply figures.
(() => {
  const $ = id => document.getElementById(id);
  const n0 = v => Math.round(v).toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const day = d => new Date((d.length === 7 ? d + '-01' : d) + 'T00:00:00Z').toLocaleDateString('en-US', d.length === 7 ? {month: 'short', year: 'numeric', timeZone: 'UTC'} : {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
  const get = f => fetch(`/data/${f}.json?d=${new Date().toISOString().slice(0, 10)}`).then(r => r.ok ? r.json() : null).catch(() => null);
  const lastOf = s => { if (!s) return [null, null]; for (let i = s.v.length - 1; i >= 0; i--) if (s.v[i] != null) return [s.v[i], new Date(Date.parse(s.start + 'T00:00:00Z') + i * 864e5).toISOString().slice(0, 10)]; return [null, null]; };
  Promise.all([get('ownership'), get('etfs'), Promise.all([get('onchain/SplyCur'), get('onchain/SplyExNtv')]).then(([a, b]) => ({m: {SplyCur: a, SplyExNtv: b}}))]).then(([O, E, C]) => {
    if (!O){ $('owTbl').querySelector('tbody').innerHTML = '<tr><td colspan="4" class="note">Data couldn’t load.</td></tr>'; return; }
    const [supply, supAt] = lastOf(C && C.m.SplyCur), mined = supply || 19.97e6;
    const etf = E ? E.funds.reduce((a, f) => a + (f.held || 0), 0) : null;
    const [ex, exAt] = lastOf(C && C.m.SplyExNtv);
    const gov = O.governments.reduce((a, g) => a + g.btc, 0);
    const link = (t, u) => u ? `<a href="${esc(u)}" rel="noopener">${esc(t)}</a>` : esc(t);
    const rows = [
      ['US spot ETFs', etf, '#6fd3ff', `Share counts in each fund’s SEC filings. <a href="/etfs.html">Fund by fund</a>`],
      ['Public companies', O.publicCompanies.btc, '#f7931a', `${O.publicCompanies.count} companies, ${day(O.publicCompanies.asOf)}: ${link(O.publicCompanies.src, O.publicCompanies.url)}. <a href="/treasuries.html">The largest, in detail</a>`],
      ['Exchanges', ex, '#ffd23f', `Exchange wallets tagged by Coin Metrics${exAt ? ', ' + day(exAt) : ''}. An estimate.`],
      ['Governments', gov, '#b18cff', `${O.governments.length} countries, from seizure records and blockchain analysis (below). Includes China’s disputed 190,000.`],
      ['Satoshi (estimated)', O.satoshi.btc, '#ff7eb6', `${esc(O.satoshi.note)} ${link(O.satoshi.src, O.satoshi.url)}`],
      ['Lost (estimated)', O.lost.btc, '#7d7d88', `${esc(O.lost.note)} ${link(O.lost.src, O.lost.url)}`],
    ].filter(r => r[1]);
    const known = rows.reduce((a, r) => a + r[1], 0);
    rows.push(['Everyone else', Math.max(0, mined - known), '#3ddc84', 'What’s left of the bitcoin mined so far: individuals, private companies, funds outside the US, custodians.']);
    rows.push(['Not yet mined', 21e6 - mined, '#26262c', `Issued to miners on a fixed schedule until about 2140${supAt ? '. Supply as of ' + day(supAt) : ''}.`]);
    $('owBar').innerHTML = rows.map(([k, v, c]) => `<i style="width:${v / 21e6 * 100}%;background:${c}" title="${esc(k)}: ${n0(v)} BTC (${(v / 21e6 * 100).toFixed(1)}%)"></i>`).join('');
    $('owTbl').querySelector('tbody').innerHTML = rows.map(([k, v, c, how]) => `<tr><td><span class="ow-sw" style="background:${c}"></span><b>${esc(k)}</b></td><td class="r">${n0(v)}</td><td class="r">${(v / 21e6 * 100).toFixed(1)}%</td><td class="note">${how}</td></tr>`).join('');
    $('owGov').querySelector('tbody').innerHTML = O.governments.map(g => `<tr><td><b>${esc(g.name)}</b>${g.disputed ? ' <span class="ow-tag">disputed</span>' : ''}</td><td class="r">${n0(g.btc)}</td><td class="note">${esc(g.note)}</td><td class="note">${link(g.src, g.url)}, ${day(g.asOf)}</td></tr>`).join('') +
      `<tr><td><b>Total</b></td><td class="r"><b>${n0(gov)}</b></td><td class="note" colspan="2">${(gov / 21e6 * 100).toFixed(1)}% of all bitcoin; ${n0(gov - 190000)} without China.</td></tr>`;
  });
})();
