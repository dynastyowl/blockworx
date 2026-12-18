// Halving countdown: live block height (js/live.js or mempool.space), the recent average block time from
// mempool.space's difficulty-adjustment endpoint, and every past halving priced from data/btc-daily.json.
// Mounts into #hvApp.
(function(){
const root = document.getElementById('hvApp'); if (!root) return;
const $ = s => root.querySelector(s), DAY = 864e5, EPOCH = 210000;
const PAST = [[210000, '2012-11-28', 50, 25], [420000, '2016-07-09', 25, 12.5], [630000, '2020-05-11', 12.5, 6.25], [840000, '2024-04-20', 6.25, 3.125]];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
const usd = v => '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
let height = null, blockSecs = 600, srcNote = 'assumes the 10-minute target';
root.innerHTML = `
<p class="t2-live" id="hvLive">Connecting to the bitcoin network…</p>
<div class="t2-cd" id="hvCd"><div><b>–</b><span>days</span></div><div><b>–</b><span>hours</span></div><div><b>–</b><span>minutes</span></div><div><b>–</b><span>blocks to go</span></div></div>
<div class="t2-bar" aria-hidden="true"><i id="hvBar" style="width:0"></i></div>
<p class="t2-note" id="hvMeta"></p>
<div class="kpis" id="hvK" style="margin-top:14px"></div>
<div id="hvShare"></div>
<div class="t2-wrap" style="margin-top:18px"><table class="t2-tbl" id="hvPast"><caption>Every halving so far</caption><tbody><tr><td>Loading prices…</td></tr></tbody></table></div>
<p class="t2-note">Prices are daily closes (UTC). The peak is the highest close before the next halving. The next halving's date is an estimate: it moves as blocks come faster or slower.</p>`;
function draw(){
  if (height == null) return;
  const next = (Math.floor(height / EPOCH) + 1) * EPOCH, left = next - height, done = EPOCH - left;
  const secs = left * blockSecs, eta = Date.now() + secs * 1000;
  const d = Math.floor(secs / 86400), h = Math.floor(secs % 86400 / 3600), m = Math.floor(secs % 3600 / 60);
  $('#hvCd').innerHTML = [[d, 'days'], [h, 'hours'], [m, 'minutes'], [left.toLocaleString('en-US'), 'blocks to go']].map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  $('#hvBar').style.width = (done / EPOCH * 100).toFixed(2) + '%';
  $('#hvLive').innerHTML = `<span class="t2-dot"></span>Block <b>${height.toLocaleString('en-US')}</b> · the next halving is at block <b>${next.toLocaleString('en-US')}</b>`;
  $('#hvMeta').textContent = `${(done / EPOCH * 100).toFixed(1)}% of the way through this 210,000-block era. Estimated for around ${nice(eta)}, ${srcNote}.`;
  const halv = Math.floor(next / EPOCH), now = 50 / Math.pow(2, halv - 1), after = now / 2;
  $('#hvK').innerHTML = [['Next halving number', halv], ['Reward now', now + ' BTC per block'], ['Reward after', after + ' BTC per block'], ['New coins a day after', '≈ ' + (after * 144).toLocaleString('en-US') + ' BTC']]
    .map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('');
}
function setHeight(hh){ if (hh && hh > 0){ height = hh; draw(); } }
if (window.BWLive && BWLive.height) setHeight(BWLive.height);
window.addEventListener('bw:block', e => setHeight(e.detail && e.detail.height));
fetch('https://mempool.space/api/blocks/tip/height').then(r => r.ok ? r.text() : null).then(t => { if (height == null && t) setHeight(+t); }).catch(() => {});
fetch('https://mempool.space/api/v1/difficulty-adjustment').then(r => r.ok ? r.json() : null).then(j => {
  if (j && j.timeAvg > 60000 && j.timeAvg < 1800000){ blockSecs = j.timeAvg / 1000; srcNote = `at the recent average of ${(blockSecs / 60).toFixed(1)} minutes a block`; draw(); }
}).catch(() => {});
(window.BWToday || Promise.resolve(null)).then(t => { if (height == null && t && t.height) setHeight(t.height); });
setInterval(draw, 30000);
if (window.BWShare) $('#hvShare').appendChild(BWShare.bar({label: 'Share the countdown', url: 'https://blockworx.org/halving.html', text: () => { const c = [...root.querySelectorAll('#hvCd b')].map(b => b.textContent); return `The next bitcoin halving is about ${c[0]} days away (${c[3]} blocks).`; }}));
fetch('/data/btc-daily.json').then(r => r.json()).then(J => {
  const t0 = Date.parse(J.start + 'T00:00:00Z'), C = J.c, n = C.length, at = s => Math.round((Date.parse(s + 'T00:00:00Z') - t0) / DAY);
  const rows = PAST.map(([blk, date, from, to], k) => {
    const i = at(date), end = k + 1 < PAST.length ? at(PAST[k + 1][1]) : n - 1;
    let pk = i; for (let j = i; j <= end; j++) if (C[j] > C[pk]) pk = j;
    const yr = i + 365 < n ? C[i + 365] : null;
    return `<tr><td><b>${nice(t0 + i * DAY)}</b><br><small>block ${blk.toLocaleString('en-US')} · ${from} → ${to} BTC</small></td><td>${usd(C[i])}</td><td>${yr ? usd(yr) + ` <small class="${yr >= C[i] ? 'pos' : 'neg'}">${(yr / C[i]).toFixed(1)}×</small>` : '<small>not yet</small>'}</td><td>${usd(C[pk])} <small>${(C[pk] / C[i]).toFixed(1)}×</small><br><small>${nice(t0 + pk * DAY)}, ${pk - i} days later${end === n - 1 ? ' (so far)' : ''}</small></td></tr>`;
  }).reverse().join('');
  $('#hvPast').innerHTML = `<caption>Every halving so far</caption><thead><tr><th>Halving</th><th>Price that day</th><th>One year later</th><th>Peak before the next halving</th></tr></thead><tbody>${rows}</tbody>`;
}).catch(() => { $('#hvPast').innerHTML = '<caption>Every halving so far</caption><tbody><tr><td>Price history couldn\'t load. Please refresh.</td></tr></tbody>'; });
})();
