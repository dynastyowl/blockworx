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
<div class="hv">
<p class="t2-live" id="hvLive">Connecting to the bitcoin network…</p>
<div class="fc" id="hvCd" role="timer" aria-live="off"></div>
<p class="hv-eta" id="hvEta"></p>
<div class="hv-era"><div class="hv-top" id="hvTop"></div>
<div class="hv-track" id="hvTrack" aria-hidden="true">${'<i></i>'.repeat(42)}</div>
<div class="hv-ends" id="hvEnds"></div></div>
</div>
<div class="hv-k" id="hvK"></div>
<p class="t2-note" id="hvNote" style="margin-bottom:14px"></p>
<div id="hvShare"></div>
<div class="t2-wrap" style="margin-top:18px"><table class="t2-tbl" id="hvPast"><caption>Every halving so far</caption><tbody><tr><td>Loading prices…</td></tr></tbody></table></div>
<p class="t2-note">Prices are daily closes (UTC). The peak is the highest close before the next halving.</p>`;
// Flip clock: days, hours, minutes and seconds to the estimated halving time, each digit on a card that flips over.
let ETA = null, LEFT = null, aimed = '';
const PHONE = matchMedia('(max-width: 760px)'); PHONE.addEventListener('change', () => draw());
const FU = [['days', 3], ['hours', 2], ['minutes', 2], ['seconds', 2]], FCUR = {}, STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('#hvCd').innerHTML = FU.map(([u, n]) => `<div class="fc-u"><div class="fc-ds">${Array.from({length: n}, (_, k) => `<span class="fc-d" data-u="${u}" data-k="${k}"><span class="fc-h"><span>0</span></span><span class="fc-h fc-b"><span>0</span></span></span>`).join('')}</div><span class="fc-l">${u}</span></div>`).join('');
function flipTo(el, d){
  const key = el.dataset.u + el.dataset.k, old = FCUR[key]; if (old === d) return; FCUR[key] = d;
  const top = el.querySelector('.fc-h span'), bot = el.querySelector('.fc-b span');
  if (old == null || STILL || document.hidden){ top.textContent = d; bot.textContent = d; return; }
  // The old top half falls to the hinge, then the new bottom half lands.
  el.querySelectorAll('.fc-f').forEach(f => f.remove());
  const flap = (cls, t) => { const f = document.createElement('span'); f.className = cls; f.innerHTML = `<span>${t}</span>`; el.appendChild(f); return f; };
  const a = flap('fc-f', old), b = flap('fc-f fc-g', d);
  top.textContent = d; bot.textContent = old;
  setTimeout(() => { if (b.isConnected) bot.textContent = d; a.remove(); b.remove(); }, 520);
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
  // Re-aim only when a block arrives or the average changes, so the clock keeps counting down in between.
  const key = height + '|' + blockSecs; if (key !== aimed){ aimed = key; ETA = Date.now() + left * blockSecs * 1000; }
  LEFT = left; tick();
  const pct = done / EPOCH * 100, n = PHONE.matches ? 21 : 42, at = Math.min(n - 1, Math.floor(done / EPOCH * n));
  root.querySelectorAll('#hvTrack i').forEach((c, i) => { c.hidden = i >= n; c.className = i < at ? 'on' : i === at ? 'now' : ''; if (i === at) c.style.setProperty('--p', ((done / EPOCH * n - at) * 100).toFixed(0) + '%'); });
  $('#hvTop').innerHTML = `<span><b>${left.toLocaleString('en-US')}</b> blocks to go</span><span><b>${pct.toFixed(1)}%</b> of this era mined</span>`;
  const last = PAST.find(p => p[0] === next - EPOCH);
  $('#hvEnds').innerHTML = `<span>Block ${(next - EPOCH).toLocaleString('en-US')}${last ? '<br>' + nice(Date.parse(last[1] + 'T00:00:00Z')) : ''}</span><span>Block ${next.toLocaleString('en-US')}<br>Next halving</span>`;
  $('#hvEta').innerHTML = `Estimated for around <b>${nice(ETA)}</b>`;
  $('#hvEta').title = srcNote;
  $('#hvLive').innerHTML = `<span class="t2-dot"></span>Block <b>${height.toLocaleString('en-US')}</b> · the next halving is at block <b>${next.toLocaleString('en-US')}</b>`;
  const halv = Math.floor(next / EPOCH), now = 50 / Math.pow(2, halv - 1), after = now / 2;
  const btc = v => `${v.toLocaleString('en-US', {maximumFractionDigits: 8})} <small>BTC</small>`;
  $('#hvK').innerHTML = [['Reward per block now', btc(now), 100], ['Reward per block after', btc(after), 50], ['New coins a day now', '≈ ' + btc(now * 144), 100], ['New coins a day after', '≈ ' + btc(after * 144), 50]]
    .map(([l, v, p]) => `<div><span>${l}</span><b>${v}</b><i style="--p:${p}%" aria-hidden="true"></i></div>`).join('');
  $('#hvNote').textContent = `This will be halving number ${halv}. The date ${srcNote.replace(/^at/, 'is worked out at')}, so it moves as blocks come faster or slower.`;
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
if (window.BWShare) $('#hvShare').appendChild(BWShare.bar({label: 'Share the countdown', url: 'https://keysandbones.com/halving.html', text: () => `The next bitcoin halving is about ${ETA ? Math.floor((ETA - Date.now()) / 864e5) : '–'} days away (${LEFT != null ? LEFT.toLocaleString('en-US') : '–'} blocks).`}));
fetch('/data/btc-daily.json').then(r => r.json()).then(J => {
  const t0 = Date.parse(J.start + 'T00:00:00Z'), C = J.c, n = C.length, at = s => Math.round((Date.parse(s + 'T00:00:00Z') - t0) / DAY);
  const rows = PAST.map(([blk, date, from, to], k) => {
    const i = at(date), end = k + 1 < PAST.length ? at(PAST[k + 1][1]) : n - 1;
    let pk = i; for (let j = i; j <= end; j++) if (C[j] > C[pk]) pk = j;
    const yr = i + 365 < n ? C[i + 365] : null;
    return `<tr><td><b>${nice(t0 + i * DAY)}</b><br><small>block ${blk.toLocaleString('en-US')} · ${from} → ${to} BTC</small></td><td>${usd(C[i])}</td><td>${yr ? usd(yr) + ` <span class="hv-x">${(yr / C[i]).toFixed(1)}×</span>` : '<small>not yet</small>'}</td><td>${usd(C[pk])} <span class="hv-x">${(C[pk] / C[i]).toFixed(1)}×</span><br><small>${nice(t0 + pk * DAY)}, ${pk - i} days later${end === n - 1 ? ' (so far)' : ''}</small></td></tr>`;
  }).reverse().join('');
  $('#hvPast').innerHTML = `<caption>Every halving so far</caption><thead><tr><th>Halving</th><th>Price that day</th><th>One year later</th><th>Peak before the next halving</th></tr></thead><tbody>${rows}</tbody>`;
}).catch(() => { $('#hvPast').innerHTML = '<caption>Every halving so far</caption><tbody><tr><td>Price history couldn\'t load. Please refresh.</td></tr></tbody>'; });
})();
