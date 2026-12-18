/* The network right now: live blocks, fees, difficulty, waiting room and the next block's
   transactions, all from mempool.space's public API in the visitor's browser. */
(function () {
  'use strict';
  var API = 'https://mempool.space/api', WS = 'wss://mempool.space/api/v1/ws';
  var $ = function (id) { return document.getElementById(id); };
  var F = window.BWFee;
  var USD = 0, LIMIT = 1e6 / 600; // block space: ~1M vB every 10 minutes ≈ 1,667 vB/s
  function fmt(n, d) { return Number(n).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function get(p) { return fetch(API + p, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  var probe;
  function css(v) { // resolve light-dark() tokens to a real colour the canvas can use
    if (!probe) { probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe); }
    probe.style.color = 'var(' + v + ')';
    return getComputedStyle(probe).color;
  }
  function usd(sats) {
    if (!USD) return '';
    var d = sats * USD / 1e8;
    return '$' + (d < 0.01 ? '<0.01' : d < 100 ? d.toFixed(2) : fmt(d));
  }
  function flash(el) { el.classList.remove('nw-fl'); void el.offsetWidth; el.classList.add('nw-fl'); }

  /* ---------- connection status ---------- */
  var okAt = 0;
  function status(ok) {
    var el = $('nwLive');
    if (ok) okAt = Date.now();
    var live = Date.now() - okAt < 120000;
    el.className = 'nw-live ' + (live ? 'on' : 'off');
    var b = el.querySelector('.dl'); if (b) { b.textContent = live ? 'Live' : 'Offline'; b.className = 'dl ' + (live ? 'live' : 'est'); }
    el.querySelector('.nw-st').textContent = live
      ? 'Live from mempool.space · updated ' + new Date(okAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })
      : 'Can’t reach mempool.space right now. Retrying…';
  }

  /* ---------- blocks ---------- */
  var nextMedian = null;
  window.BWStrip.mount($('nwStrip'), {
    proj: 4, mined: 5, keepOnFail: false,
    onData: function (proj) { nextMedian = proj[0] && proj[0].medianFee; $('nwStripFail').hidden = true; status(true); },
    onFail: function () { $('nwStripFail').hidden = false; status(false); }
  });

  /* ---------- fees ---------- */
  $('nwScale').innerHTML = F.legend();
  var lastFees = {};
  function fees() {
    Promise.all([get('/v1/fees/recommended'), get('/v1/prices').catch(function () { return {}; })]).then(function (d) {
      var f = d[0]; if (d[1].USD) USD = d[1].USD;
      var tiers = [['No rush', f.economyFee, 'Within a day or so'], ['Low', f.hourFee, 'About an hour'],
                   ['Medium', f.halfHourFee, 'About 30 minutes'], ['High', f.fastestFee, 'Next block']];
      $('nwFees').innerHTML = '<div class="nw-tiers">' + tiers.map(function (t, i) {
        return '<div class="nw-tier"><div class="nw-tb" style="background:' + F.color(t[1]) + '">' + t[0] + '</div>' +
          '<div class="nw-tv" id="nwT' + i + '">' + F.txt(t[1]) + ' <small>sat/vB</small></div>' +
          '<div class="nw-tu">' + (usd(t[1] * 140) || '&nbsp;') + '</div><div class="note">' + t[2] + '</div></div>';
      }).join('') + '</div>';
      tiers.forEach(function (t, i) { if (lastFees[i] != null && lastFees[i] !== t[1]) flash($('nwT' + i)); lastFees[i] = t[1]; });
      status(true);
    }).catch(function () { if (!lastFees[0]) $('nwFees').innerHTML = '<p class="note">Fees will appear when the live feed is reachable.</p>'; });
  }

  /* ---------- difficulty ---------- */
  function diff() {
    get('/v1/difficulty-adjustment').then(function (d) {
      var p = d.progressPercent, avg = d.timeAvg / 60000;
      var box = $('nwProg');
      box.querySelector('.nw-done').style.width = p + '%';
      var done = 2016 * p / 100, expected = Math.min(100, done * avg / 10 / 2016 * 100);
      box.querySelector('.nw-exp').style.left = expected + '%';
      var c = d.difficultyChange, pv = d.previousRetarget;
      var arrow = function (v) { return '<span class="' + (v >= 0 ? 'up' : 'dn') + '">' + (v >= 0 ? '▲' : '▼') + ' ' + Math.abs(v).toFixed(2) + '%</span>'; };
      var when = new Date(d.estimatedRetargetDate), days = (when - Date.now()) / 864e5;
      $('nwDiff').innerHTML =
        '<div><b>~' + avg.toFixed(1) + ' min</b><span>Average block time</span></div>' +
        '<div><b>' + arrow(c) + '</b><span>Estimated change<br>Previous: ' + arrow(pv) + '</span></div>' +
        '<div><b>' + (days >= 1.5 ? '~' + Math.round(days) + ' days' : '~' + Math.max(1, Math.round(days * 24)) + ' hours') + '</b><span>' +
        when.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '</span></div>';
      $('nwDiffNote').textContent = fmt(d.remainingBlocks) + ' blocks to go, ' + p.toFixed(1) + '% of the way through this period. ' +
        'The thin mark shows where we’d be if every block had taken exactly 10 minutes; the bar is ' + (expected < p ? 'ahead of' : 'behind') + ' it, so blocks are coming ' + (avg < 10 ? 'faster' : 'slower') + ' than target.';
    }).catch(function () {});
  }

  /* ---------- waiting room ---------- */
  var SER = [];
  function pool() {
    Promise.all([get('/mempool'), get('/v1/fees/recommended'), get('/v1/statistics/2h').catch(function () { return []; })]).then(function (d) {
      var m = d[0], f = d[1], blocks = m.vsize / 1e6;
      $('nwPool').innerHTML =
        '<div><b>' + fmt(m.count) + '</b><span>Transactions waiting</span></div>' +
        '<div><b>' + (blocks < 10 ? blocks.toFixed(1) : fmt(blocks)) + '</b><span>Blocks’ worth of space</span></div>' +
        '<div><b>' + F.txt(f.minimumFee) + ' <small>sat/vB</small></b><span>Lowest fee nodes accept</span></div>';
      if (d[2].length) {
        SER = d[2].map(function (s) { return [s.added * 1000, s.vbytes_per_second]; }).filter(function (s) { return s[1] != null; })
          .sort(function (a, b) { return a[0] - b[0]; });
        line();
      }
    }).catch(function () {});
  }
  function line() {
    var c = $('nwIn'), dpr = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    if (!W || SER.length < 2) return;
    c.width = W * dpr; c.height = H * dpr;
    var g = c.getContext('2d'); g.scale(dpr, dpr);
    var mut = css('--mut'), ln = css('--line'), ink = css('--ink');
    var vals = SER.map(function (s) { return s[1]; }), hi = Math.max(LIMIT * 1.6, Math.max.apply(null, vals) * 1.08);
    var step = hi > 8000 ? 2000 : 1000, L = 36, R = 6, T = 8, B = 22;
    var t0 = SER[0][0], t1 = SER[SER.length - 1][0];
    var X = function (t) { return L + (t - t0) / (t1 - t0) * (W - L - R); }, Y = function (v) { return T + (1 - v / hi) * (H - T - B); };
    g.font = '11px Inter,system-ui,sans-serif'; g.fillStyle = mut; g.strokeStyle = ln; g.lineWidth = 1;
    for (var v = 0; v <= hi; v += step) { g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(W - R, Y(v)); g.stroke(); g.fillText(v ? (v / 1000) + 'k' : '0', 4, Y(v) + 4); }
    var grad = g.createLinearGradient(0, T, 0, H - B);
    grad.addColorStop(0, 'rgba(247,147,26,.34)'); grad.addColorStop(1, 'rgba(247,147,26,0)');
    g.beginPath(); g.moveTo(X(SER[0][0]), Y(SER[0][1]));
    SER.forEach(function (s) { g.lineTo(X(s[0]), Y(s[1])); });
    g.lineTo(X(t1), H - B); g.lineTo(X(t0), H - B); g.closePath(); g.fillStyle = grad; g.fill();
    g.lineWidth = 2;
    for (var i = 1; i < SER.length; i++) {
      // below the block-space line: bitcoin orange; above it, warming to red as the queue builds faster
      var r = SER[i][1] / LIMIT;
      g.strokeStyle = r <= 1 ? F.color(8) : F.color(8 * Math.pow(r, 2.6));
      g.beginPath(); g.moveTo(X(SER[i - 1][0]), Y(SER[i - 1][1])); g.lineTo(X(SER[i][0]), Y(SER[i][1])); g.stroke();
    }
    g.setLineDash([6, 5]); g.strokeStyle = ink; g.globalAlpha = .55; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(L, Y(LIMIT)); g.lineTo(W - R, Y(LIMIT)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    g.fillStyle = mut; g.textAlign = 'right'; g.fillText('Block space', W - R, Y(LIMIT) - 5);
    var tl = function (t) { return new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
    g.textAlign = 'left'; g.fillText(tl(t0), L, H - 5); g.textAlign = 'right'; g.fillText(tl(t1), W - R, H - 5); g.textAlign = 'left';
  }

  /* ---------- the next block's transactions (treemap) ---------- */
  // compressed tx from mempool's feed: [txid, fee, vsize, value, rate, flags, time, acc]
  var TX = new Map(), kind = 'all', RECTS = [], dirty = false;
  function kindOf(flags) {
    var hi = Math.floor((flags || 0) / 4294967296), mid = Math.floor((flags || 0) / 16777216) & 31;
    if (hi & 2) return 'cons';
    if (hi & 1) return 'cj';
    if (mid & 15) return 'data';
    return 'pay';
  }
  var KIND = { cons: 'Consolidation', cj: 'CoinJoin', data: 'Data (inscription or OP_RETURN)', pay: 'Payment' };
  function put(t) { TX.set(t[0], { id: t[0], fee: t[1], vb: t[2], rate: t[4] || t[1] / t[2], k: kindOf(t[5]) }); }
  function layout(items, x, y, w, h, out) {
    if (!items.length) return;
    if (items.length === 1) { var o = items[0]; out.push({ t: o, x: x, y: y, w: w, h: h }); return; }
    var tot = 0, i, acc = 0; for (i = 0; i < items.length; i++) tot += items[i].vb;
    i = 0; while (i < items.length - 1 && acc + items[i].vb <= tot / 2) { acc += items[i].vb; i++; }
    if (i === 0) { acc = items[0].vb; i = 1; }
    var f = acc / tot;
    if (w >= h) { layout(items.slice(0, i), x, y, w * f, h, out); layout(items.slice(i), x + w * f, y, w * (1 - f), h, out); }
    else { layout(items.slice(0, i), x, y, w, h * f, out); layout(items.slice(i), x, y + h * f, w, h * (1 - f), out); }
  }
  function tm() {
    dirty = false;
    var c = $('nwTm'), dpr = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    if (!W || !TX.size) return;
    $('nwTmWait').hidden = true;
    c.width = W * dpr; c.height = H * dpr;
    var g = c.getContext('2d'); g.scale(dpr, dpr);
    g.fillStyle = css('--card'); g.fillRect(0, 0, W, H);
    var items = Array.from(TX.values()).sort(function (a, b) { return b.rate - a.rate; });
    RECTS = []; layout(items, 0, 0, W, H, RECTS);
    var n = { cons: 0, cj: 0, data: 0, pay: 0 }, vb = 0, fees = 0;
    RECTS.forEach(function (r) {
      n[r.t.k]++; vb += r.t.vb; fees += r.t.fee;
      g.globalAlpha = kind === 'all' || r.t.k === kind ? 1 : 0.14;
      g.fillStyle = F.color(r.t.rate);
      var gap = r.w > 3 && r.h > 3 ? 0.7 : 0.2;
      g.fillRect(r.x + gap, r.y + gap, Math.max(0.4, r.w - gap * 2), Math.max(0.4, r.h - gap * 2));
    });
    g.globalAlpha = 1;
    var pick = kind === 'all' ? '' : ' Highlighted: ' + fmt(n[kind]) + ' ' + KIND[kind].toLowerCase().replace(' (inscription or op_return)', '') + (n[kind] === 1 ? '' : 's') + '.';
    $('nwTmNote').textContent = fmt(items.length) + ' transactions, ' + fmt(vb / 1e3) + ' kvB, paying ' + (fees / 1e8).toFixed(4) + ' BTC in fees' +
      (USD ? ' (' + usd(fees) + ')' : '') + '. Consolidations: ' + fmt(n.cons) + ' · CoinJoins: ' + fmt(n.cj) + ' · Data: ' + fmt(n.data) + '.' + pick;
  }
  function schedule() { if (!dirty) { dirty = true; requestAnimationFrame(tm); } }
  $('nwTabs').addEventListener('click', function (e) {
    var k = e.target.dataset && e.target.dataset.k; if (!k) return;
    kind = k; Array.prototype.forEach.call(this.children, function (b) { b.classList.toggle('on', b.dataset.k === k); });
    tm();
  });
  function hit(e) {
    var c = $('nwTm'), r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    for (var i = 0; i < RECTS.length; i++) { var q = RECTS[i]; if (x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h) return { q: q, x: x, y: y }; }
    return null;
  }
  $('nwTm').addEventListener('mousemove', function (e) {
    var h = hit(e), tip = $('nwTip');
    if (!h) { tip.hidden = true; return; }
    var t = h.q.t, box = this.parentNode.getBoundingClientRect();
    tip.innerHTML = '<b style="color:' + F.color(t.rate) + '">' + F.txt(t.rate) + ' sat/vB</b><br>' + fmt(t.vb) + ' vB · fee ' + fmt(t.fee) + ' sats' +
      (USD ? ' (' + usd(t.fee) + ')' : '') + '<br>' + esc(KIND[t.k]) + '<br><span class="note">' + esc(t.id.slice(0, 10)) + '…</span>';
    tip.hidden = false;
    var left = h.x + 14, top = h.y + 14;
    if (left + 220 > box.width) left = h.x - 224;
    if (top + 100 > box.height) top = h.y - 104;
    tip.style.left = Math.max(0, left) + 'px'; tip.style.top = Math.max(0, top) + 'px';
  });
  $('nwTm').addEventListener('mouseleave', function () { $('nwTip').hidden = true; });
  $('nwTm').addEventListener('click', function (e) {
    var h = hit(e); if (!h) return;
    var a = document.createElement('a'); a.href = 'https://mempool.space/tx/' + h.q.t.id; a.target = '_blank'; a.rel = 'noopener'; a.click();
  });

  var retry = 2000, ws;
  function connect() {
    try { ws = new WebSocket(WS); } catch (e) { return; }
    ws.onopen = function () { retry = 2000; ws.send(JSON.stringify({ 'track-mempool-block': 0 })); };
    ws.onmessage = function (e) {
      var d; try { d = JSON.parse(e.data); } catch (x) { return; }
      var p = d['projected-block-transactions']; if (!p) return;
      if (p.blockTransactions) { TX.clear(); p.blockTransactions.forEach(put); }
      if (p.delta) {
        (p.delta.removed || []).forEach(function (id) { TX.delete(id); });
        (p.delta.added || []).forEach(put);
        (p.delta.changed || []).forEach(function (c) { var t = TX.get(c[0]); if (t) { t.rate = c[1]; if (c[2] != null) t.k = kindOf(c[2]); } });
      }
      status(true); schedule();
    };
    ws.onclose = function () { retry = Math.min(retry * 2, 60000); setTimeout(connect, retry); };
    ws.onerror = function () { ws.close(); };
  }
  setTimeout(function () { if (!TX.size) $('nwTmWait').textContent = 'The live transaction feed isn’t reachable right now. Retrying…'; }, 15000);

  /* ---------- start ---------- */
  fees(); diff(); pool(); connect();
  setInterval(fees, 30000); setInterval(diff, 120000); setInterval(pool, 60000);
  setInterval(function () { status(false); }, 30000);
  var ro = new ResizeObserver(function () { line(); schedule(); });
  ro.observe($('nwIn')); ro.observe($('nwTm'));
  new MutationObserver(function () { line(); schedule(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
})();
