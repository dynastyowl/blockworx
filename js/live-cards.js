// Cards on Tools, Learn and Research: keep the live ones in step with the ticker at the top of the page.
{
  const all = k => document.querySelectorAll(`.th-v [data-lv="${k}"]`), put = (k, t) => t && all(k).forEach(e => { if (e.textContent !== t) e.textContent = t; });
  const price = () => { const p = window.BWLive && BWLive.price; if (!p) return; put('price', '$' + Math.round(p).toLocaleString('en-US')); put('sats', Math.round(1e8 / p).toLocaleString('en-US') + ' sats'); };
  addEventListener('bw:price', price); price();
  const copy = () => [['tHeight', 'height'], ['tFee', 'fee'], ['tHalving', 'halv']].forEach(([id, k]) => { const e = document.getElementById(id), t = e && e.textContent.trim().replace('~', ''); if (t && /\d/.test(t)) put(k, t); });
  const w = document.querySelector('.ticker'); if (w) new MutationObserver(copy).observe(w, {subtree: true, childList: true, characterData: true}); copy();
}
