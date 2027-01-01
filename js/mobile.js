/* Keys and Bones phone behaviour. Loaded on every page, but nothing runs unless the
   phone media query matches (the same 760px breakpoint as css/mobile.css), so
   desktop pages are untouched. Each feature mounts on phones and unmounts if
   the window grows past the breakpoint. */
(() => {
  const MQ = matchMedia('(max-width: 760px)');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const features = [];
  const feature = (mount) => features.push({ mount, off: null });

  /* Ticker folds away while scrolling down, returns on scroll up. */
  feature(() => {
    const tk = $('.topbar .ticker');
    if (!tk) return;
    let last = scrollY, raf = 0;
    const tick = () => {
      raf = 0;
      const y = scrollY, d = y - last;
      if (Math.abs(d) < 6) return;
      root.classList.toggle('m-down', d > 0 && y > 160);
      last = y;
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    addEventListener('scroll', on, { passive: true });
    return () => { removeEventListener('scroll', on); root.classList.remove('m-down'); };
  });

  /* Footer columns open and close. */
  feature(() => {
    const cols = $$('footer .ft-cols > div');
    const click = (e) => {
      const h = e.target.closest('footer .ft-cols .ft-h');
      if (!h) return;
      e.preventDefault();
      const col = h.parentElement, open = !col.classList.contains('m-open');
      col.classList.toggle('m-open', open);
      h.setAttribute('aria-expanded', open);
    };
    cols.forEach(c => { const h = $('.ft-h', c); if (h) { h.setAttribute('role', 'button'); h.tabIndex = 0; h.setAttribute('aria-expanded', 'false'); } });
    const key = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('footer .ft-cols .ft-h')) click(e); };
    document.addEventListener('click', click, true);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('click', click, true);
      document.removeEventListener('keydown', key);
      cols.forEach(c => { c.classList.remove('m-open'); const h = $('.ft-h', c); if (h) { h.removeAttribute('role'); h.removeAttribute('tabindex'); h.removeAttribute('aria-expanded'); } });
    };
  });

  /* Swipeable rows show a fade until scrolled to the end. */
  feature(() => {
    const rows = $$('.toc, .rh-chips, #chips, .lv-tabs');
    const upd = (el) => el.classList.toggle('m-end', el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
    const fns = rows.map(el => { el.classList.add('m-scrollx'); upd(el); const f = () => upd(el); el.addEventListener('scroll', f, { passive: true }); return f; });
    return () => rows.forEach((el, i) => { el.classList.remove('m-scrollx', 'm-end'); el.removeEventListener('scroll', fns[i]); });
  });

  /* Long chart lists show six, then "Show all". */
  feature(() => {
    const clip = () => $$('.cards:not(.fcards)').forEach(c => {
      if (c.dataset.mClip || c.children.length < 9) return;
      c.dataset.mClip = '1';
      c.classList.add('m-clip');
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'm-more';
      b.textContent = `Show all ${c.children.length}`;
      b.onclick = () => { c.classList.remove('m-clip'); b.remove(); };
      c.after(b);
    });
    clip();
    const mo = new MutationObserver(() => { clearTimeout(mo.t); mo.t = setTimeout(clip, 60); });
    mo.observe(document.body, { childList: true, subtree: true });
    const filt = (e) => { if (e.target.matches('input[type=search]')) root.classList.toggle('m-filtering', !!e.target.value.trim()); };
    document.addEventListener('input', filt);
    return () => {
      mo.disconnect(); document.removeEventListener('input', filt); root.classList.remove('m-filtering');
      $$('.m-more').forEach(b => b.remove());
      $$('[data-m-clip]').forEach(c => { c.classList.remove('m-clip'); delete c.dataset.mClip; });
    };
  });

  /* A result pill floats while the form is on screen but its answer is not. */
  const PILLS = [
    { out: '#pcNet', area: '.pc-in', label: 'Take-home' },
  ];
  feature(() => {
    const made = [];
    PILLS.forEach(p => {
      const out = $(p.out), area = $(p.area);
      if (!out || !area) return;
      const pill = document.createElement('button');
      pill.type = 'button'; pill.className = 'm-pill';
      pill.innerHTML = `${p.label} <b></b> <span aria-hidden="true">↓</span>`;
      document.body.append(pill);
      pill.onclick = () => out.scrollIntoView({ behavior: 'smooth', block: 'center' });
      let outVis = true, areaVis = false;
      const show = () => { $('b', pill).textContent = out.textContent.trim(); pill.classList.toggle('on', areaVis && !outVis); };
      const io = new IntersectionObserver(es => { es.forEach(e => { if (e.target === out) outVis = e.isIntersecting; else areaVis = e.isIntersecting; }); show(); });
      io.observe(out); io.observe(area);
      const mo = new MutationObserver(show); mo.observe(out, { childList: true, characterData: true, subtree: true });
      made.push(() => { io.disconnect(); mo.disconnect(); pill.remove(); });
    });
    return () => made.forEach(f => f());
  });

  /* HODL simulator: buy, sell and next-turn controls stay at the bottom of
     the screen while the game is running, so you never scroll to play. */
  feature(() => {
    const acts = $('#hsActs');
    if (!acts) return;
    const dock = document.createElement('div');
    dock.className = 'm-dock'; dock.setAttribute('role', 'group'); dock.setAttribute('aria-label', 'Game controls');
    dock.innerHTML = '<p><span>Turn <b data-k="turn"></b></span><span>You <b data-k="you"></b></span><span>Holder <b data-k="hold"></b></span></p>' +
      '<button type="button" class="b" data-p="buy">Buy all</button><button type="button" class="s" data-p="sell">Sell all</button><button type="button" class="n" data-p="hold">Next →</button>';
    document.body.append(dock);
    const real = (k) => k === 'hold' ? $('[data-a="hold"]', acts) : $(`[data-a="${k}"][data-f="1"]`, acts);
    dock.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) real(b.dataset.p)?.click(); });
    const val = (label) => { const s = $$('#hsStats > div, #hsStats .hs-s, .hs-stats > *').find(d => d.textContent.trim().startsWith(label)); return s ? $('b, strong, .v', s)?.textContent.trim() : ''; };
    let actsVis = false, gameVis = false;
    const game = $('.hs-main') || acts;
    const sync = () => {
      const running = !acts.hidden;
      $('[data-k="turn"]', dock).textContent = ($('#hsRoundTxt')?.textContent || '').replace(/^Turn\s*/, '');
      const you = val('Your portfolio'), hold = val('The holder');
      const yb = $('[data-k="you"]', dock); yb.textContent = you;
      $('[data-k="hold"]', dock).textContent = hold;
      const n = (s) => +String(s).replace(/[^0-9.]/g, '');
      yb.className = n(you) > n(hold) + 0.5 ? 'pos' : n(you) < n(hold) - 0.5 ? 'neg' : '';
      ['buy', 'sell', 'hold'].forEach(k => { const r = real(k); $(`[data-p="${k}"]`, dock).disabled = !r || r.disabled; });
      const on = running && gameVis && !actsVis;
      dock.classList.toggle('on', on);
      document.body.classList.toggle('m-docked', running);
    };
    const io = new IntersectionObserver(es => { es.forEach(e => { if (e.target === acts) actsVis = e.intersectionRatio >= 0.35; else gameVis = e.isIntersecting; }); sync(); }, { threshold: [0, 0.35] });
    io.observe(acts); if (game !== acts) io.observe(game);
    const mo = new MutationObserver(() => requestAnimationFrame(sync));
    mo.observe($('.hs-main') || document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'disabled'] });
    sync();
    return () => { io.disconnect(); mo.disconnect(); dock.remove(); document.body.classList.remove('m-docked'); };
  });

  /* Chart pages: the time range stays out, the rest opens from one button. */
  feature(() => {
    const t = $('.ctools'), r = t && $('#rng', t);
    if (!r) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'm-optb'; b.textContent = 'Options'; b.setAttribute('aria-expanded', 'false');
    b.onclick = () => { const open = t.classList.toggle('m-opt') === false; b.setAttribute('aria-expanded', open); b.textContent = open ? 'Hide options' : 'Options'; };
    r.after(b); t.classList.add('m-opt');
    return () => { b.remove(); t.classList.remove('m-opt'); };
  });

  /* Range rows swipe; keep the chosen range in view. */
  feature(() => {
    const see = () => $$('.rp-seg').forEach(s => { const on = $('.on', s); if (on) s.scrollLeft = on.offsetLeft - s.offsetLeft - s.clientWidth / 2 + on.clientWidth / 2; });
    const t = [300, 1500].map(ms => setTimeout(see, ms));
    return () => t.forEach(clearTimeout);
  });

  /* Service members page: each long guide opens from its heading. A link to any spot inside opens it first. */
  feature(() => {
    if (!/service-members/.test(location.pathname)) return;
    const secs = $$('section[id]').filter(s => s.id !== 'pay' && $(':scope > .wrap', s) && $('h2, h3', s));
    const set = (s, open) => { s.classList.toggle('m-openf', open); $('.m-foldb', s).setAttribute('aria-expanded', open); };
    secs.forEach(s => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'm-foldb'; b.setAttribute('aria-expanded', 'false');
      b.textContent = $('h2, h3', s).textContent.trim(); b.onclick = () => set(s, !s.classList.contains('m-openf'));
      $(':scope > .wrap', s).prepend(b); s.classList.add('m-fold');
    });
    const go = () => { let e = null; try { e = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (x) {} const s = e && e.closest('.m-fold'); if (s) { set(s, true); requestAnimationFrame(() => e.scrollIntoView()); } };
    const click = ev => { const a = ev.target.closest('a[href^="#"]'); if (a && a.hash === location.hash) setTimeout(go); };
    addEventListener('hashchange', go); document.addEventListener('click', click); go();
    return () => { removeEventListener('hashchange', go); document.removeEventListener('click', click); secs.forEach(s => { s.classList.remove('m-fold', 'm-openf'); $('.m-foldb', s)?.remove(); }); };
  });

  /* History: each era opens from its heading. Filters, the year jump and links to an event open what they need. */
  feature(() => {
    const chain = $('#hxChain'), chaps = $$('.hx-chap[data-years]', chain || document);
    if (!chain || !chaps.length) return;
    const of = c => { const o = []; for (let e = c.nextElementSibling; e && e.classList.contains('hx-blk'); e = e.nextElementSibling) o.push(e); return o; };
    const set = (c, open) => { of(c).forEach(e => e.classList.toggle('m-hide', !open)); const b = $('.m-foldb', c); b.setAttribute('aria-expanded', open); b.firstChild.textContent = open ? 'Hide these events' : `Show ${of(c).length} events`; };
    chaps.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.className = 'm-foldb'; b.append(document.createElement('span')); c.append(b); b.onclick = () => set(c, b.getAttribute('aria-expanded') !== 'true'); set(c, false); });
    const openTo = e => { const b = e && e.closest('.hx-blk'); if (!b) return; const c = chaps.find(x => of(x).includes(b)); if (c) set(c, true); };
    const go = () => { const e = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (e) { openTo(e); requestAnimationFrame(() => e.scrollIntoView()); } };
    const year = () => { const y = $('#hxJump').value; if (y) openTo($(`.hx-blk[data-y="${y}"]`)); };
    const filt = e => { const b = e.target.closest('button'); if (b) chaps.forEach(c => set(c, b.dataset.c !== 'all')); };
    $('#hxJump').addEventListener('change', year, true); $('#hxChips').addEventListener('click', filt); addEventListener('hashchange', go); go();
    const ov = $('#hxOv'), dot = e => { const d = e.target.closest('circle'); if (d) chaps.forEach(c => set(c, true)); };
    ov && ov.addEventListener('click', dot, true);
    return () => { $('#hxJump').removeEventListener('change', year, true); $('#hxChips').removeEventListener('click', filt); removeEventListener('hashchange', go); ov && ov.removeEventListener('click', dot, true); chaps.forEach(c => { set(c, true); $('.m-foldb', c).remove(); }); };
  });

  const apply = () => features.forEach(f => {
    if (MQ.matches && !f.off) { try { f.off = f.mount() || (() => {}); } catch (e) { f.off = () => {}; } }
    else if (!MQ.matches && f.off) { f.off(); f.off = null; }
  });
  const start = () => { apply(); MQ.addEventListener('change', apply); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
