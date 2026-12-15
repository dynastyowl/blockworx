// Research hub: today's answer and two headline numbers on each card, from data/today.json.
(window.BWToday || Promise.resolve(null)).then(t => {
  if (!t || !t.pages) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  document.querySelectorAll('[data-q]').forEach(el => { const p = t.pages[el.dataset.q]; if (p && p.answer) el.textContent = p.answer; });
  document.querySelectorAll('[data-qk]').forEach(el => { const p = t.pages[el.dataset.qk]; if (p) el.innerHTML = p.metrics.slice(0, 2).map(m => `<div><b>${esc(m.v)}</b><span>${esc(m.l)}</span></div>`).join(''); });
});
