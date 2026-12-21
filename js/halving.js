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
<div class="fc" id="hvCd" aria-live="off"></div><p class="fc-blk" id="hvBlk"></p>
<div class="t2-bar" aria-hidden="true"><i id="hvBar" style="width:0"></i></div>
<p class="t2-note" id="hvMeta"></p>
<div class="kpis" id="hvK" style="margin-top:14px"></div>
<div id="hvShare"></div>
<div class="t2-wrap" style="margin-top:18px"><table class="t2-tbl" id="hvPast"><caption>Every halving so far</caption><tbody><tr><td>Loading prices…</td></tr></tbody></table></div>
<p class="t2-note">Prices are daily closes (UTC). The peak is the highest close before the next halving. The next halving's date is an estimate: it moves as blocks come faster or slower.</p>`;
// Flip clock: days, hours, minutes and seconds to the estimated halving time, each digit on a card that flips over.
let ETA = null, LEFT = null;
const FU = [['days', 3], ['hours', 2], ['minutes', 2], ['seconds', 2]], FCUR = {}, STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('#hvCd').innerHTML = FU.map(([u, n]) => `<div class="fc-u"><div class="fc-ds">${Array.from({length: n}, (_, k) => `<span class="fc-d" data-u="${u}" data-k="${k}"><span class="fc-h"><span>0</span></span><span class="fc-h fc-b"><span>0</span></span></span>`).join('')}</div><span class="fc-l">${u}</span></div>`).join('');
function flipTo(el, d){
  const key = el.dataset.u + el.dataset.k, old = FCUR[key]; if (old === d) return; FCUR[key] = d;
  const top = el.querySelector('.fc-h span'), bot = el.querySelector('.fc-b span');
  if (old == null || STILL || document.hidden){ top.textContent = d; bot.textContent = d; return; }
  const fl = document.createElement('span'); fl.className = 'fc-f'; fl.innerHTML = `<span>${old}</span>`; el.appendChild(fl);
  top.textContent = d; bot.textContent = old; requestAnimationFrame(() => fl.classList.add('go'));
  setTimeout(() => { bot.textContent = d; fl.remove(); }, 460);
}
function tick(){
  if (ETA == null) return;
  const s = Math.max(0, Math.floor((ETA - Date.now()) / 1000)), v = {days: Math.floor(s / 86400), hours: Math.floor(s % 86400 / 3600), minutes: Math.floor(s % 3600 / 60), seconds: s % 60};
  root.querySelectorAll('.fc-d').forEach(el => { const n = FU.find(u => u[0] === el.dataset.u)[1]; flipTo(el, String(v[el.dataset.u]).padStart(n, '0')[+el.dataset.k]); });
  $('#hvCd').setAttribute('aria-label', `About ${v.days} days, ${v.hours} hours and ${v.minutes} minutes to the next halving`);
}
setInterval(tick, 1000);
function draw(){
  if (height == null) return;
  const next = (Math.floor(height / EPOCH) + 1) * EPOCH, left = next - height, done = EPOCH - left;
  const secs = left * blockSecs, eta = Date.now() + secs * 1000;
  ETA = eta; LEFT = left; tick();
  $('#hvBlk').innerHTML = `<b>${left.toLocaleString('en-US')}</b> blocks to go`;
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
if (window.BWShare) $('#hvShare').appendChild(BWShare.bar({label: 'Share the countdown', url: 'https://blockworx.org/halving.html', text: () => `The next bitcoin halving is about ${ETA ? Math.floor((ETA - Date.now()) / 864e5) : '–'} days away (${LEFT != null ? LEFT.toLocaleString('en-US') : '–'} blocks).`}));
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
