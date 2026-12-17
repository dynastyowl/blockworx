// Open data page: lists data/catalog.json.
(() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  fetch('/data/catalog.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.json()).then(C => {
    document.querySelector('#ddTbl tbody').innerHTML = C.files.map(f => `<tr><td><a href="/data/${esc(f.file)}"><code>${esc(f.file)}</code></a><br><b>${esc(f.title)}</b></td><td>${esc(f.holds)}</td><td class="r">${f.kb < 1 ? '<1' : f.kb.toLocaleString('en-US')} KB</td><td>${esc(f.newest || '–')}</td><td class="note">${esc(f.terms)}</td></tr>`).join('');
  }).catch(() => { document.querySelector('#ddTbl tbody').innerHTML = '<tr><td colspan="5" class="note">The catalog couldn’t load; it is at /data/catalog.json.</td></tr>'; });
})();
