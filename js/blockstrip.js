/* Keys and Bones block strip: blocks waiting to be mined on the left, mined blocks on the right.
   Live from mempool.space's public API, in the visitor's browser. Shared by the network page
   (and the homepage, if it goes there). Also exposes the site's fee colour scale as BWFee. */
(function () {
  'use strict';
  var API = 'https://mempool.space/api';

  /* One orange fee scale for the whole site, log scale in sat/vB:
     burnt orange (cheap) -> bitcoin orange -> amber -> red (expensive). */
  var STOPS = [[0.1, '#7c430b'], [1, '#a8590c'], [3, '#d6730f'], [8, '#f7931a'], [20, '#ffb03a'],
               [50, '#ff6a2b'], [120, '#e0302f'], [400, '#a1103b']];
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); }
  function color(f) {
    f = Math.max(STOPS[0][0], Math.min(STOPS[STOPS.length - 1][0], +f || STOPS[0][0]));
    for (var i = 1; i < STOPS.length; i++) {
      if (f <= STOPS[i][0]) {
        var a = STOPS[i - 1], b = STOPS[i], t = (Math.log(f) - Math.log(a[0])) / (Math.log(b[0]) - Math.log(a[0]));
        var A = rgb(a[1]), B = rgb(b[1]);
        return 'rgb(' + A.map(function (v, k) { return Math.round(v + (B[k] - v) * t); }).join(',') + ')';
      }
    }
    return STOPS[STOPS.length - 1][1];
  }
  function txt(f) { f = +f || 0; return f < 1 ? f.toFixed(2) : f < 10 ? f.toFixed(1) : String(Math.round(f)); }
  function legend() {
    var t = [0.1, 1, 3, 8, 20, 50, 120, 400];
    return '<div class="fs-bar" style="background:linear-gradient(90deg,' + t.map(color).join(',') + ')"></div>' +
      '<div class="fs-l">' + t.map(function (v) { return '<span>' + v + '</span>'; }).join('') + '</div>';
  }
  window.BWFee = { color: color, txt: txt, legend: legend, STOPS: STOPS };

  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function ago(ts) {
    var m = Math.max(0, Math.round((Date.now() / 1e3 - ts) / 60));
    return m < 1 ? 'just now' : m === 1 ? '1 min ago' : m < 120 ? m + ' min ago' : Math.round(m / 60) + ' hr ago';
  }
  function front(lo, med, hi) {
    var top = Math.min(hi, Math.max(med * 6, lo));
    return 'linear-gradient(to top,' + color(lo) + ' 0%,' + color(med) + ' 55%,' + color(top) + ' 100%)';
  }
  function lum(c) { // relative luminance of an rgb()/hex colour
    var v = c.charAt(0) === '#' ? rgb(c) : c.match(/\d+/g).map(Number);
    v = v.map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function cube(o) {
    // bright fronts get dark text, darker ones white, whichever reads better
    var dark = o.mined && lum(color(o.med)) > 0.2;
    return '<div class="bs-c' + (o.mined ? ' mined' : ' next') + (dark ? ' ink' : '') + (o.enter ? ' enter' : '') + '" data-k="' + o.key + '">' +
      (o.height ? '<a class="bs-h" href="https://mempool.space/block/' + o.height + '" target="_blank" rel="noopener">' + fmt(o.height) + '</a>' : '<span class="bs-h bs-hn">' + esc(o.label) + '</span>') +
      '<div class="bs-box"><i class="bs-tp"></i><i class="bs-sd"></i>' +
      '<div class="bs-fr" style="background:' + front(o.lo, o.med, o.hi) + '">' +
      '<span class="bs-med">~' + txt(o.med) + ' sat/vB</span>' +
      '<span class="bs-rng" title="Lowest to highest fee rate, in sat/vB">' + txt(o.lo) + ' – ' + txt(o.hi) + '</span>' +
      '<b class="bs-btc">' + (o.fees / 1e8).toFixed(3) + ' BTC</b>' +
      '<span class="bs-tx" title="' + fmt(o.tx) + ' transactions">' + fmt(o.tx) + ' txs</span>' +
      '<span class="bs-when">' + esc(o.when) + '</span></div></div>' +
      (o.pool ? '<span class="bs-pool">' + esc(o.pool) + '</span>' : '<span class="bs-pool">&nbsp;</span>') +
      '</div>';
  }

  function mount(el, opt) {
    opt = opt || {};
    var nProj = opt.proj || 4, nMined = opt.mined || 5, lastTop = null, centred = false, failed = 0;
    el.classList.add('bs');
    el.innerHTML = '<div class="bs-scroll"><div class="bs-row"></div></div>';
    var sc = el.querySelector('.bs-scroll'), row = el.querySelector('.bs-row');

    function draw(proj, mined) {
      var p = proj.slice(0, nProj).reverse().map(function (b, i, arr) {
        var k = arr.length - i, r = b.feeRange || [b.medianFee, b.medianFee];
        return cube({ key: 'p' + k, lo: r[0], hi: r[r.length - 1], med: b.medianFee, fees: b.totalFees, tx: b.nTx,
          label: k === 1 ? 'Next block' : '+' + k, when: 'In ~' + (k * 10) + ' min' });
      });
      var top = mined[0] && mined[0].height;
      var m = mined.slice(0, nMined).map(function (b) {
        var x = b.extras || {}, r = x.feeRange || [x.medianFee || 0, x.medianFee || 0];
        return cube({ key: 'm' + b.height, mined: 1, height: b.height, lo: r[0], hi: r[r.length - 1], med: x.medianFee || 0,
          fees: x.totalFees || 0, tx: b.tx_count, when: ago(b.timestamp), pool: x.pool && x.pool.name,
          enter: lastTop !== null && b.height > lastTop });
      });
      // When a block is found, slide every cube from where it was: the next block crosses the line,
      // the waiting blocks move up one place and the mined blocks shift along.
      var shifted = lastTop !== null && top > lastTop, old = {};
      if (shifted && !REDUCED) Array.prototype.forEach.call(row.querySelectorAll('.bs-c'), function (c) { old[c.dataset.k] = c.getBoundingClientRect().left; });
      lastTop = top;
      row.innerHTML = p.join('') + '<div class="bs-now"><span>Now</span></div>' + m.join('');
      if (shifted && !REDUCED) {
        var moved = [];
        Array.prototype.forEach.call(row.querySelectorAll('.bs-c'), function (c) {
          var k = c.dataset.k, from = k.charAt(0) === 'p' ? old['p' + (+k.slice(1) + 1)] : (old[k] != null ? old[k] : old.p1);
          if (from == null) return;
          var dx = from - c.getBoundingClientRect().left; if (!dx) return;
          c.classList.remove('enter'); c.style.transition = 'none'; c.style.transform = 'translateX(' + dx + 'px)'; moved.push(c);
        });
        requestAnimationFrame(function () { requestAnimationFrame(function () {
          moved.forEach(function (c) { c.style.transition = 'transform .9s cubic-bezier(.2,.8,.2,1)'; c.style.transform = ''; });
        }); });
      }
      if (!centred && sc.scrollWidth > sc.clientWidth) {
        var now = row.querySelector('.bs-now');
        sc.scrollLeft = now.offsetLeft - sc.clientWidth / 2;
        centred = true;
      }
      if (opt.onData) opt.onData(proj, mined);
    }
    function load() {
      Promise.all([
        fetch(API + '/v1/fees/mempool-blocks', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }),
        fetch(API + '/v1/blocks', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      ]).then(function (d) {
        failed = 0; el.hidden = false;
        if (d[0].length && d[1].length) draw(d[0], d[1]);
      }).catch(function () {
        failed++;
        if (lastTop === null) { el.hidden = !opt.keepOnFail; if (opt.onFail) opt.onFail(); }
      });
    }
    load();
    var t = setInterval(load, opt.every || 30000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
    return { reload: load, stop: function () { clearInterval(t); } };
  }
  window.BWStrip = { mount: mount };
})();
