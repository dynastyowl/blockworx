/* "Why did bitcoin move today?": fills every [data-bw-move]. Hourly prices from Coinbase in the browser, set beside
   the headlines in data/news.json that came out around the biggest hours, and how unusual the day is. */
(function(){
const F = window.BWFeed, els = document.querySelectorAll('[data-bw-move]'); if (!els.length || !F) return;
const hm = t => new Date(t).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'}), day = t => new Date(t).toDateString() === new Date().toDateString() ? 'today' : 'yesterday';
const load = () => Promise.all([F.candles(3600, 25), F.get('/data/news.json').catch(() => ({stories: []})), F.daily(), F.get(F.CB + 'stats').catch(() => null)]).then(([c, news, D, st]) => {
  c = c.filter(r => r[0] >= Date.now() - 25 * 36e5); if (c.length < 12) throw 0;
  const f = Math.min(1, Math.max(0, (Date.now() - 864e5 - c[0][0]) / 36e5)), a = st && +st.open || c[0][3] + (c[0][4] - c[0][3]) * f, z = st && +st.last || c[c.length - 1][4],   // same 24-hour figures as the price at the top
     ch = (z / a - 1) * 100, moves = [];
  for (let i = D.c.length - 365; i < D.c.length; i++) if (D.c[i] && D.c[i - 1]) moves.push(Math.abs(D.c[i] / D.c[i - 1] - 1) * 100);
  const more = Math.round(moves.filter(m => m < Math.abs(ch)).length / moves.length * 100), hr = c.slice(-24).map(r => [r[0], (r[4] / r[3] - 1) * 100]);
  const top = hr.slice().sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 2).filter(x => Math.abs(x[1]) >= .4).sort((x, y) => x[0] - y[0]), mx = Math.max(.5, ...hr.map(x => Math.abs(x[1]))), used = new Set();
  dispatchEvent(new CustomEvent('bw:moves', {detail: top.map(x => ({t: x[0], c: x[1]}))}));   // the price page marks these hours on its chart
  const size = more >= 85 ? 'a big day' : more >= 55 ? 'busier than usual' : more >= 25 ? 'an ordinary day' : 'a quiet day';
  const near = t => news.stories.filter(s => { const d = Date.parse(s.d); return d >= t - 36e5 && d <= t + 108e5 && !used.has(s.h); }).slice(0, 2).map(s => { used.add(s.h); return `<li><a href="${F.esc(s.o[0][1])}" target="_blank" rel="noopener">${F.esc(s.h)}</a> <span>${F.esc(s.o[0][0])}, ${hm(Date.parse(s.d))}</span></li>`; }).join('');
  const html = `<div class="mv-t"><b class="${ch >= 0 ? 'up' : 'dn'}">${F.pc(ch)}</b><p><strong>Bitcoin is ${Math.abs(ch) < .5 ? 'little changed' : ch > 0 ? 'up' : 'down'} over 24 hours, ${size}.</strong> It has moved more than on ${more}% of days in the past year.</p></div>
  <div class="mv-b" role="img" aria-label="Hourly price changes over the last 24 hours">${hr.map((x, i) => `<i class="${x[1] >= 0 ? 'up' : 'dn'}${top.some(t => t[0] === x[0]) ? ' top' : ''}" style="--h:${(Math.abs(x[1]) / mx).toFixed(3)};--k:${i}" title="${hm(x[0])}: ${F.pc(x[1])}"></i>`).join('')}</div>
  ${top.length ? `<div class="mv-h">${top.map(t => { const n = near(t[0]); return `<div><h3><span class="${t[1] >= 0 ? 'up' : 'dn'}">${F.pc(t[1])}</span> in the hour from ${hm(t[0])} ${day(t[0])}</h3>${n ? `<ul>${n}</ul>` : '<p>No headline we track came out around then.</p>'}</div>`; }).join('')}</div><p class="mv-n">Headlines from around the biggest hours. Being close in time doesn’t prove one caused the other.</p>` : '<p class="mv-n">No single hour stood out.</p>'}`;
  els.forEach(e => { const first = !e.querySelector('.mv-b'); e.innerHTML = html; if (!first) e.classList.add('in'); else requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('in'))); });
}).catch(() => { setTimeout(load, 3e4); els.forEach(e => { if (!e.querySelector('.mv-b')) e.innerHTML = '<p class="mv-n">Hourly prices aren’t reachable right now. Trying again shortly.</p>'; }); });
load(); setInterval(() => { if (!document.hidden) load(); }, 3e5);
})();
