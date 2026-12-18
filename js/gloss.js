/* Glossary pop-ups: the first time a page uses a term from the glossary (MVRV, hash price, mNAV…),
   the word becomes a small button that shows a one-line definition, with a link to the full glossary.
   Terms and definitions come from data/glossary.json, built from the glossary page. */
(function () {
  'use strict';
  var SKIP = 'a,button,h1,h2,h3,h4,code,pre,script,style,svg,input,select,textarea,label,th,.gl-t,.gl-pop,.lv-tabs,.rp-jump,.rp-meta,.crumb,nav,header,footer,.ticker,canvas,.rp-rel';
  var ROOTS = '.lv-quick,.lv-full,.lv-data,.pg .prose,.pg .wrap,.cabout';
  var done = {}, terms = [], pop = null, openBtn = null;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }

  function scan(root) {
    var todo = terms.filter(function (t) { return !done[t.id]; });
    if (!todo.length) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue || n.nodeValue.length < 2) return NodeFilter.FILTER_REJECT;
        var p = n.parentElement;
        if (!p || p.closest(SKIP) || p.closest('[hidden]')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      todo.forEach(function (t) {
        if (done[t.id] || !node.parentNode) return;
        var m = t.re.exec(node.nodeValue);
        if (!m) return;
        done[t.id] = true;
        var start = m.index + m[1].length, word = m[2];
        var after = node.splitText(start); after.nodeValue = after.nodeValue.slice(word.length);
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'gl-t'; b.textContent = word; b.dataset.g = t.id;
        b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', word + ': show definition');
        node.parentNode.insertBefore(b, after);
        node = after;   // keep scanning the rest of this text for other terms
      });
    });
  }

  function close() {
    if (pop) pop.hidden = true;
    if (openBtn) { openBtn.setAttribute('aria-expanded', 'false'); openBtn = null; }
  }
  function show(b) {
    var t = terms.find(function (x) { return x.id === b.dataset.g; }); if (!t) return;
    if (!pop) {
      pop = document.createElement('div'); pop.className = 'gl-pop'; pop.id = 'glPop'; pop.setAttribute('role', 'dialog'); pop.hidden = true;
      document.body.appendChild(pop);
    }
    pop.innerHTML = '<b>' + esc(t.t) + '</b><p>' + esc(t.d) + '</p><a href="/glossary.html#' + esc(t.id) + '">Full glossary &rarr;</a>';
    pop.setAttribute('aria-label', t.t);
    pop.hidden = false;
    var r = b.getBoundingClientRect(), w = Math.min(320, window.innerWidth - 24);
    pop.style.width = w + 'px';
    var left = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2));
    var top = r.bottom + 8 + window.scrollY;
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
    if (r.bottom + pop.offsetHeight + 16 > window.innerHeight && r.top > pop.offsetHeight + 16) pop.style.top = (r.top + window.scrollY - pop.offsetHeight - 8) + 'px';
    openBtn = b; b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-controls', 'glPop');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.gl-t');
    if (b) { e.preventDefault(); if (openBtn === b) close(); else show(b); return; }
    if (pop && !pop.hidden && !e.target.closest('.gl-pop')) close();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pop && !pop.hidden) { var b = openBtn; close(); if (b) b.focus(); } });
  window.addEventListener('resize', close);

  fetch('/data/glossary.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j) return;
    terms = j.terms.map(function (t) {
      var alts = t.m.slice().sort(function (a, b) { return b.length - a.length; }).map(reEsc).join('|');
      return {id: t.id, t: t.t, d: t.d, re: new RegExp('(^|[^A-Za-z0-9])(' + alts + ')(?![A-Za-z0-9])')};
    });
    var run = function () { document.querySelectorAll(ROOTS).forEach(scan); };
    run();
    // many pages fill in text after their data loads, so look again a little later
    setTimeout(run, 1500); setTimeout(run, 4000);
  }).catch(function () {});
})();
