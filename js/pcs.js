// PCS move planner: BAH at the old and new duty station, what the move means for state tax and legal residence,
// and a moving checklist with bitcoin-specific steps (progress saved on this device). Mounts into #pcsApp.
(function(){
const root = document.getElementById('pcsApp'); if (!root || !window.BW_PAY) return;
const P = window.BW_PAY, $ = s => root.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const usd = v => (v < 0 ? '−$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');
const KEY = 'bw-pcs', BAH = {};
let S = {grade: 'E-5', deps: 'yes', from: '', to: '', year: String(Math.max(P.year, 2027)), state: 'TX', done: {}};
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch(e){}
let price = null;
const LIST = [
  ['Before you move', [
    ['hand', 'Plan to <b>hand-carry</b> hardware wallets and seed backups. Never pack them in household goods shipments or checked bags.'],
    ['split', 'Don’t carry the device and its backup in the same bag. If one bag is lost or stolen, the other keeps you safe.'],
    ['test', 'Confirm you can still unlock each device and that each backup is readable before you go.'],
    ['2fa', 'Move two-factor codes to an authenticator app or security key <i>before</i> changing your phone number or phone.'],
    ['trust', 'Tell your trusted person where backups will be during the move, and update your <a href="/family-kit.html">letter of instruction</a>.'],
    ['opsec', 'Keep the move, dates and new address off social media. Movers and new neighbors don’t need to know you hold bitcoin.'],
    ['legal', 'Decide on legal residence on purpose. PCS orders don’t change it; changing it takes action. Ask your legal office before switching.']
  ]],
  ['After you arrive', [
    ['restore', 'Power on each device and check balances with a watch-only wallet or the device itself.'],
    ['store', 'Put backups back in secure storage: a safe or safe deposit box at the new location.'],
    ['addr', 'Update your address with exchanges, brokerages and your IRA custodian. Mismatched addresses can freeze accounts.'],
    ['mail', 'Set up mail forwarding so replacement cards or devices don’t land at the old house.'],
    ['bah', 'Confirm the new BAH rate on your first LES, and adjust any automatic bitcoin buys if your take-home changed.'],
    ['tax', 'Check state tax withholding on your LES matches your state of legal residence.']
  ]]
];
root.innerHTML = `
<form class="calc2" onsubmit="return false">
  <label><span>Pay grade</span><select data-k="grade">${P.grades.map(g => `<option${g === S.grade ? ' selected' : ''}>${g}</option>`).join('')}</select></label>
  <label><span>Dependents</span><select data-k="deps"><option value="yes"${S.deps === 'yes' ? ' selected' : ''}>With dependents</option><option value="no"${S.deps === 'no' ? ' selected' : ''}>Without dependents</option></select></label>
  <label><span>Current duty ZIP</span><input data-k="from" inputmode="numeric" maxlength="5" placeholder="e.g. 45433" value="${esc(S.from)}"></label>
  <label><span>New duty ZIP</span><input data-k="to" inputmode="numeric" maxlength="5" placeholder="e.g. 78236" value="${esc(S.to)}"></label>
  <label><span>BAH year</span><select data-k="year">${['2026', '2027'].map(y => `<option${y === S.year ? ' selected' : ''}>${y}</option>`).join('')}</select></label>
  <label><span>State of legal residence</span><select data-k="state">${Object.keys(P.states).sort().map(k => `<option value="${k}"${k === S.state ? ' selected' : ''}>${esc(P.stateNames[k] || k)}</option>`).join('')}</select></label>
</form>
<div class="res3 two" id="pcsRes"></div>
<div class="callout" id="pcsTax"></div>
<div class="pcs-list" id="pcsList"></div>`;
const load = y => BAH[y] || (BAH[y] = fetch(`/data/bah-${y}.json`).then(r => r.ok ? r.json() : null).catch(() => null));
function mhaFor(d, zip){ if (!d || !/^\d{5}$/.test(zip)) return null; const s = d.zip[zip.slice(0, 3)]; if (!s) return null; const m = s.match(new RegExp('(?:^|,)' + zip.slice(3) + '([A-Z]{2}\\d{3})')); return m ? m[1] : null; }
const nice = n => n.replace(/\b(Afb|Nas|Mcb|Mcas|Nb|Jb|Ang|Nsa|Ab|Usmc|Usn|Usaf|Jrb|Sfb|Nws|Ngb|Dc)\b/g, s => s.toUpperCase()).replace(/, ([A-Za-z]{2})$/, (_, s) => ', ' + s.toUpperCase());
async function calc(){
  const d = await load(S.year), gi = P.bahIdx[S.grade], col = S.deps === 'yes' ? 1 : 2;
  const look = z => { if (!/^\d{5}$/.test(z || '')) return {msg: 'Enter a 5-digit ZIP.'}; const m = mhaFor(d, z); if (!m) return {msg: 'Not in DoD’s BAH list (overseas stations get OHA instead).'}; const a = d.mha[m]; return {m, name: nice(a[0]), v: a[col][gi]}; };
  const A = look(S.from.trim()), B = look(S.to.trim());
  const card = (cls, t, x) => `<div class="${cls}"><span>${t}</span><b>${x.v != null ? usd(x.v) + '/mo' : '—'}</b><small>${x.v != null ? esc(x.name) + ` (${x.m})` : x.msg}</small></div>`;
  let diff = '';
  if (A.v != null && B.v != null){
    const dm = B.v - A.v, sats = price ? Math.round(Math.abs(dm) * 12 / price * 1e8).toLocaleString('en-US') : null;
    diff = `<div class="m"><span>Change</span><b class="${dm >= 0 ? 'pos' : 'neg'}">${dm >= 0 ? '+' : '−'}${usd(Math.abs(dm))}/mo</b><small>${dm >= 0 ? '+' : '−'}${usd(Math.abs(dm) * 12)} a year${sats ? `, about ${sats} sats at today’s price` : ''}. BAH is tax-free.</small></div>`;
  }
  $('#pcsRes').innerHTML = card('a', 'BAH now', A) + diff + card('z', 'BAH at the new station', B);
  $('#pcsRes').classList.toggle('two', !diff);
  const st = P.states[S.state] || ['none'], nm = P.stateNames[S.state] || S.state;
  const toState = B.m ? B.m.slice(0, 2) : null;
  let t = st[0] === 'none' ? `<b>${esc(nm)} has no state income tax</b>, so your military pay isn’t taxed by a state.` :
    st[0] === 'exempt' ? `<b>${esc(nm)} doesn’t tax active-duty military pay.</b>` :
    st[1] === 'outside' ? `<b>${esc(nm)} taxes income at up to ${st[0]}%, but generally not active-duty pay while you’re stationed outside the state.</b> Check the exact conditions with your legal office.` :
    `<b>${esc(nm)} taxes military pay</b>, at rates up to about ${st[0]}%.`;
  t += ` Under the Servicemembers Civil Relief Act, PCS orders don’t change your legal residence: you keep ${esc(nm)} unless you take steps to change it.${toState && toState !== S.state && toState !== 'XX' ? ` Moving to ${esc(P.stateNames[toState] || toState)} doesn’t make you a resident there for tax purposes. A working spouse may be able to keep the same residence too (Military Spouses Residency Relief Act).` : ''}`;
  $('#pcsTax').innerHTML = t;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){}
}
function list(){
  const all = LIST.flatMap(g => g[1]), n = all.filter(([k]) => S.done[k]).length;
  $('#pcsList').innerHTML = `<div class="pcs-h"><h3>Moving checklist</h3><span>${n} of ${all.length} done</span><div class="pcs-bar"><i style="width:${n / all.length * 100}%"></i></div></div>` +
    LIST.map(([h, items]) => `<h4>${h}</h4><ul>${items.map(([k, t]) => `<li><label><input type="checkbox" data-c="${k}"${S.done[k] ? ' checked' : ''}><span>${t}</span></label></li>`).join('')}</ul>`).join('') +
    `<p class="src">Progress is saved on this device only. <button type="button" class="linkbtn" data-reset>Reset checklist</button></p>`;
}
root.addEventListener('input', e => {
  const k = e.target.dataset.k, c = e.target.dataset.c;
  if (c){ S.done[c] = e.target.checked; list(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(er){} return; }
  if (!k) return; S[k] = e.target.value; calc();
});
root.addEventListener('click', e => { if (e.target.closest('[data-reset]')){ S.done = {}; list(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(er){} } });
fetch('/data/btc-daily.json?d=' + new Date().toISOString().slice(0, 10)).then(r => r.json()).then(b => { price = (window.BWLive && window.BWLive.price) || b.c[b.c.length - 1]; calc(); }).catch(() => {});
list(); calc();
})();
