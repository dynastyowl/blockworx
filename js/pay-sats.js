// "Your take-home in sats": monthly take-home from the pay calculator priced at past yearly average BTC prices. Mounts into #payBars.
(function(){
const el = document.getElementById('payBars'); if (!el) return;
const YEARS = [2015, 2017, 2019, 2021, 2023, 2025], avg = {};
let last = null;
const fmt = n => Math.round(n).toLocaleString('en-US');
const price = () => (window.BWLive && window.BWLive.price) || last;
const logW = (v, all) => { const lo = Math.log10(Math.min(...all)), hi = Math.log10(Math.max(...all)), span = Math.max(hi - lo, 0.001); return 8 + 92 * (Math.log10(v) - lo) / span; };
function draw(){
  const pay = (window.BWPayCalc && window.BWPayCalc.net) || 0;
  if (!pay){ el.innerHTML = '<p class="note">Fill in the calculator to see this.</p>'; return; }
  if (!price() || !avg[2015]){ el.innerHTML = '<p class="note">Loading price history…</p>'; return; }
  const rows = YEARS.filter(y => avg[y]).map(y => [String(y), pay / avg[y] * 1e8, false]);
  rows.push(['Today', pay / price() * 1e8, true]);
  const all = rows.map(r => r[1]);
  el.innerHTML = rows.map(([y, v, now]) => `<div class="row"><span>${y}</span><div class="bar${now ? ' now' : ''}" style="width:${logW(v, all)}%"></div><span class="v">${fmt(v)}</span></div>`).join('') + `<p class="note">Sats per month on $${fmt(pay)} take-home. "Today" uses the live price. Log scale.</p>`;
}
fetch('data/btc-daily.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.ok ? r.json() : null).then(j => {
  if (!j || !j.c) return;
  const t0 = Date.parse(j.start + 'T00:00:00Z'), s = {};
  j.c.forEach((p, i) => { const y = new Date(t0 + i * 864e5).getUTCFullYear(); (s[y] = s[y] || [0, 0])[0] += p; s[y][1]++; });
  Object.keys(s).forEach(y => avg[y] = s[y][0] / s[y][1]); last = j.c[j.c.length - 1]; draw();
}).catch(() => {});
addEventListener('bw:pay', draw); addEventListener('bw:price', draw); draw();
})();
