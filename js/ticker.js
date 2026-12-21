// Live ticker bar shared by every page. Needs data.js and live.js loaded first.
{
  const D = window.BW, L = window.BWLive || {};
  const $ = id => document.getElementById(id);
  const fmt = n => n.toLocaleString('en-US', {maximumFractionDigits: 0});
  const FALLBACK = () => D.lastClose || D.quarters[D.quarters.length - 1];
  function setText(id, t){ const el = $(id); if (el && el.textContent !== t){ el.textContent = t; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }
  // desktop: if the items don't fit on one line, hide the ones repeated elsewhere, lowest priority first
  const FIT = ['.tk-sats', '.tk-halv', '.tk-reg', '.tk-fee'], wide = window.matchMedia('(min-width: 761px)');
  let fitQ = 0;
  function fit(){
    const w = document.querySelector('.ticker .wrap'); if (!w) return;
    const items = FIT.map(s => w.querySelector(s)).filter(Boolean);
    items.forEach(el => el.classList.remove('tk-fit'));
    if (!wide.matches) return;
    for (const el of items){ if (w.scrollWidth <= w.clientWidth + 1) break; el.classList.add('tk-fit'); }
  }
  const refit = () => { cancelAnimationFrame(fitQ); fitQ = requestAnimationFrame(fit); };
  window.addEventListener('resize', refit);
  document.addEventListener('DOMContentLoaded', refit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
  { const w = document.querySelector('.ticker .wrap'); if (w && window.MutationObserver) new MutationObserver(refit).observe(w, {subtree: true, characterData: true, childList: true}); }
  function price(){
    const live = !!L.price, C = window.BWCcy, r = C ? C.rate() || 1 : 1, sym = C ? C.sym() : '$', p = (L.price || FALLBACK()) * r;
    if (window.BWRoll) BWRoll($('tPrice'), sym + fmt(p)); else setText('tPrice', sym + fmt(p));
    setText('tSats', fmt(1e8 / p));
    const sl = $('tSatsLbl'); if (sl) sl.textContent = `Sats per ${sym.trim()}1`;
    $('tDot').className = 'dot' + (live ? ' live' : '');
    $('tState').textContent = live ? 'Live data' : 'Offline, last saved price';
    const dt = $('tDot'); if (dt){ dt.title = $('tState').textContent; dt.setAttribute('aria-label', dt.title); dt.setAttribute('role', 'img'); }
    const ch = $('tChg');
    if (live && L.open24){ const pc = (p / L.open24 - 1) * 100; ch.textContent = (pc >= 0 ? '+' : '−') + Math.abs(pc).toFixed(2) + '% 24h'; ch.className = 'chg ' + (pc >= 0 ? 'up' : 'down'); }
    else ch.textContent = '';
  }
  function block(b){
    gotBlock = true;
    setText('tHeight', fmt(b.height));
    const left = D.nextHalving - b.height;
    setText('tHalving', left > 0 ? `~${fmt(Math.round(left * 10 / 1440))} days` : 'Reached'); if ($('tHalving')) $('tHalving').title = left > 0 ? `${fmt(left)} blocks to go` : '';
  }
  const fees = f => { gotFees = true; setText('tFee', `${f.fastestFee} sat/vB`); };
  let gotBlock = false, gotFees = false;
  // If the live feed hasn't answered after a few seconds, estimate the height from the last daily
  // block count (one block about every ten minutes) and mark it with ≈.
  function estimate(j){
    setTimeout(() => {
      if (!gotBlock){
        const h = Math.round(j.height + (Date.now() - Date.parse(j.heightAt + 'T00:00:00Z')) / 6e5), left = D.nextHalving - h;
        setText('tHeight', '≈' + fmt(h));
        setText('tHalving', left > 0 ? `~${fmt(Math.round(left * 10 / 1440))} days` : 'Reached'); if ($('tHalving')) $('tHalving').title = left > 0 ? `About ${fmt(left)} blocks to go (estimated)` : '';
        const el = $('tHeight'); if (el) el.title = 'Estimated: the live block feed is unavailable';
        const st = $('tState'); if (st && !/estimated/.test(st.textContent)) st.textContent += ' · block height estimated';
        const dt = $('tDot'); if (dt && st) dt.title = st.textContent;
      }
      if (!gotFees){ setText('tFee', 'n/a'); const el = $('tFee'); if (el) el.title = 'Live fees are unavailable right now'; }
    }, 4000);
  }
  if ($('tPrice')){
    price();
    // the currency module lives in site.js, which some pages load after this file
    const ccy = () => { if (!window.BWCcy) return; const w = $('tCcyW'); if (w && !w.firstChild) w.append(BWCcy.picker('tk-ccy')); BWCcy.ready.then(price); window.addEventListener('bw:ccy', price); };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', ccy) : ccy();
    if (L.block) block(L.block);
    if (L.fees) fees(L.fees);
    window.addEventListener('bw:price', price);
    // latest daily close, used whenever the live feed can't be reached (written by the daily data job)
    fetch('/data/last.json?d=' + new Date().toISOString().slice(0, 13)).then(r => r.ok ? r.json() : null).then(j => { if (j && j.height && j.heightAt) estimate(j); if (j && j.c){ D.lastClose = j.c; if (!(window.BWLive && window.BWLive.price)) window.dispatchEvent(new Event('bw:price')); } }).catch(() => {});
    window.addEventListener('bw:block', e => block(e.detail));
    window.addEventListener('bw:fees', e => fees(e.detail));
  }
}
