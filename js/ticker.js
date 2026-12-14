// Live ticker bar shared by every page. Needs data.js and live.js loaded first.
{
  const D = window.BW, L = window.BWLive || {};
  const $ = id => document.getElementById(id);
  const fmt = n => n.toLocaleString('en-US', {maximumFractionDigits: 0});
  const FALLBACK = () => D.lastClose || D.quarters[D.quarters.length - 1];
  function setText(id, t){ const el = $(id); if (el && el.textContent !== t){ el.textContent = t; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }
  function price(){
    const live = !!L.price, p = L.price || FALLBACK();
    setText('tPrice', '$' + fmt(p));
    setText('tSats', fmt(1e8 / p));
    $('tDot').className = 'dot' + (live ? ' live' : '');
    $('tState').textContent = live ? 'Live data' : 'Offline, last saved price';
    const ch = $('tChg');
    if (live && L.open24){ const pc = (p / L.open24 - 1) * 100; ch.textContent = (pc >= 0 ? '+' : '−') + Math.abs(pc).toFixed(2) + '% 24h'; ch.className = 'chg ' + (pc >= 0 ? 'up' : 'down'); }
    else ch.textContent = '';
  }
  function block(b){
    setText('tHeight', fmt(b.height));
    const left = D.nextHalving - b.height;
    setText('tHalving', left > 0 ? `${fmt(left)} blocks (~${Math.round(left * 10 / 1440)} days)` : 'Reached');
  }
  const fees = f => setText('tFee', `${f.fastestFee} sat/vB`);
  if ($('tPrice')){
    price();
    if (L.block) block(L.block);
    if (L.fees) fees(L.fees);
    window.addEventListener('bw:price', price);
    // latest daily close, used whenever the live feed can't be reached (written by the daily data job)
    fetch('/data/last.json?d=' + new Date().toISOString().slice(0, 13)).then(r => r.ok ? r.json() : null).then(j => { if (j && j.c){ D.lastClose = j.c; if (!(window.BWLive && window.BWLive.price)) window.dispatchEvent(new Event('bw:price')); } }).catch(() => {});
    window.addEventListener('bw:block', e => block(e.detail));
    window.addEventListener('bw:fees', e => fees(e.detail));
  }
}
