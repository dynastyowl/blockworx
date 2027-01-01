/* Embeddable chart: keysandbones.com/embed.html?c=<chart id>[&oc=series,series][&r=1y]
   Draws one chart from the library with a range picker and a credit link back to its page. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var q = new URLSearchParams(location.search), id = q.get('c'), range = q.get('r') || null;
  var th = q.get('t'); if (th === 'light' || (th === 'auto' && matchMedia('(prefers-color-scheme: light)').matches)) document.documentElement.className = 'em-light';
  var cur = (window.BW_CHARTS || []).find(function (c) { return c.id === id; });
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fail(msg) {
    $('cbox').innerHTML = '<p class="loading">' + msg + ' <a href="https://keysandbones.com/charts.html" target="_blank" rel="noopener">Browse the charts</a></p>';
  }
  if (!cur) { $('emTitle').textContent = 'Keys and Bones charts'; return fail('That chart wasn’t found.'); }
  var page = 'https://keysandbones.com/charts/' + cur.id + '/';
  $('emTitle').textContent = cur.title; $('emTitle').href = page; $('emLink').href = page;
  document.title = cur.title + ' | Keys and Bones';

  var day = new Date().toISOString().slice(0, 10);
  var oc = (q.get('oc') || '').split(',').filter(function (s) { return /^[A-Za-z0-9_]+$/.test(s); });
  function need(k) {
    if (k === 'onchain' && oc.length) {
      return Promise.all(oc.map(function (n) { return fetch('/data/onchain/' + n + '.json?d=' + day).then(function (r) { return r.json(); }).then(function (s) { return [n, s]; }); }))
        .then(function (a) { var m = {}; a.forEach(function (x) { m[x[0]] = x[1]; }); return {m: m}; })
        .catch(function () { return fetch('/data/onchain.json?d=' + day).then(function (r) { return r.json(); }); });
    }
    return fetch('/data/' + k + '.json?d=' + day).then(function (r) { return r.json(); });
  }
  Promise.all([BWData.load()].concat((cur.needs || []).map(need))).then(function (a) {
    var D = a[0], extra = a.slice(1);
    BWData.attach(D, cur.needs || [], extra);
    var built = cur.build(D);
    if (built.calc || built.empty || built.table || built.catbars) return fail('This one works best on its own page.');
    if ((cur.needs || []).indexOf('onchain') >= 0 && built.xType !== 'num' && built.xMin == null && !built.X) built.xMin = Date.UTC(2011, 0, 1);
    built.X = built.X || D.T;
    var rd = window.BWRead ? BWRead.read(cur, built) : {marks: []}; built.marks = rd.marks;
    built.image = {title: cur.title, file: cur.id, url: 'keysandbones.com/charts/' + cur.id, find: rd.find, source: rd.source};
    var ch = BWChart.create($('cbox'), built);
    var last = built.X[built.X.length - 1];
    if (built.xType !== 'num' && last) { var d = new Date(last); $('emAsOf').textContent = 'Data through ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); }
    if (built.noRange || built.xType === 'num') { ch.draw(); return; }
    var first = Math.max(built.X[0], built.xMin != null ? built.xMin : -Infinity);
    var rp = BWRange.mount($('rng'), {first: first, last: last, value: range || built.defaultRange || 'all', onChange: function (f) { ch.setRange(f, null); }});
    ch.setRange(rp.from(), null);
  }).catch(function () { fail('Couldn’t load the data right now.'); });
})();
