// TradingView scripts page: shows each Pine file from /tradingview/ with a copy button.
(() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const d = new Date().toISOString().slice(0, 10);
  fetch('/data/pine.json?d=' + d).then(r => r.json()).then(M => Promise.all(M.files.map(f => fetch(`/tradingview/${f}?d=${d}`).then(r => r.text()).then(t => [f, t])))).then(list => {
    document.getElementById('tvList').innerHTML = list.map(([f, t], k) => {
      const title = (t.match(/^\/\/ (.+)$/m) || [, f])[1], what = (t.split('\n')[1] || '').replace(/^\/\/ From Keys and Bones \(https:\/\/keysandbones\.com\)\. ?/, '');
      return `<section class="tv-s"><div class="tv-hd"><div><h2>${esc(title)}</h2><p class="note">${esc(what)}</p></div><div class="tv-b"><button type="button" class="sk-btn tv-copy" data-k="${k}">Copy script</button><a class="sk-btn" href="/tradingview/${esc(f)}" download>Download</a></div></div><pre class="dd-code"><code>${esc(t)}</code></pre></section>`;
    }).join('');
    document.querySelectorAll('.tv-copy').forEach(b => b.onclick = () => { const t = list[+b.dataset.k][1]; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy script', 1500); }).catch(() => { const r = document.createRange(); r.selectNodeContents(b.closest('.tv-s').querySelector('code')); getSelection().removeAllRanges(); getSelection().addRange(r); }); });
  }).catch(() => { document.getElementById('tvList').innerHTML = '<p class="note">The scripts couldn’t load. They are in the tradingview folder of the site’s GitHub repository.</p>'; });
})();
