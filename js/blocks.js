// Block archaeology page: newest block (live), a featured historic block, and the timeline.
{
const D = window.BW, B = D.blocks, $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => n.toLocaleString('en-US', {maximumFractionDigits: 0});
function feat(k){ const b = B[k]; $('feat').innerHTML = `<p class="note">Featured block</p><div class="num">#${fmt(b[0])}</div><h3 style="margin-top:14px;color:#fff">${esc(b[2])}</h3><p class="note" style="margin:0 0 8px">${esc(b[1])}</p><p style="margin:0">${esc(b[3])}</p>`; }
function latest(b){
  const t = new Date(b.timestamp * 1000), pool = b.extras && b.extras.pool ? b.extras.pool.name : null;
  $('latest').hidden = false;
  $('latest').innerHTML = `<p class="note" style="margin:0">Latest block, live</p><div class="big or" style="margin:6px 0">#${fmt(b.height)}</div><p style="margin:0">${fmt(b.tx_count)} transactions · mined ${t.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})}${pool ? ' by ' + esc(pool) : ''}</p>`;
}
const now = new Date(), doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
$('tl').innerHTML = B.map((b, i) => `<button data-i="${i}"><b>#${fmt(b[0])}</b><span>${esc(b[2])} · <span class="note">${esc(b[1])}</span></span></button>`).join('');
$('tl').addEventListener('click', e => { const t = e.target.closest('button'); if (t) feat(+t.dataset.i); });
feat(doy % B.length);
window.addEventListener('bw:block', e => latest(e.detail));
if (window.BWLive && window.BWLive.block) latest(window.BWLive.block);
}
