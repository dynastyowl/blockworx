// Family emergency kit: a guided letter of instruction for whoever would need to find and recover your bitcoin.
// Everything stays in this browser. Anything that looks like a seed phrase is blocked. Mounts into #kitApp.
(function(){
const root = document.getElementById('kitApp'); if (!root) return;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const KEY = 'bw-family-kit';
const TYPES = {
  hw: ['Hardware wallet (I hold the keys)', ['Find the device and its backup using the locations below.', 'Install the wallet app named below from the maker’s official website only. Never use a link from an email or ad.', 'Get help from the technical helper before touching anything. Restore on a new device from the backup if the original is lost or the PIN is unknown.', 'Never type the backup words into a website, phone photo, cloud note or email. Anyone asking for them is a scammer.']],
  multi: ['Multisig or collaborative custody', ['Multisig needs several keys (for example 2 of 3) plus the wallet setup file. Gather the keys and the setup file from the locations below.', 'If a collaborative custody company holds one key, contact them using the details below; they have an inheritance process.', 'Have the technical helper or the custody company walk through recovery.']],
  sw: ['Phone or computer wallet', ['Find the phone or computer. The wallet app is named below.', 'If the device is locked or lost, the backup words (stored where noted below) restore the wallet in the same app on a new device.', 'Get the technical helper to do this; do not share the backup words with anyone else.']],
  exch: ['Exchange account (a company holds it)', ['Contact the exchange’s official support through its website. Ask for their deceased or incapacitated account holder process.', 'They will typically need a death certificate, proof of your authority (executor or power of attorney) and identification.', 'Check whether a beneficiary was named on the account.']],
  broker: ['Brokerage or ETF account', ['Contact the brokerage. Spot bitcoin ETFs are held like any stock or fund.', 'If a transfer-on-death beneficiary was named, the account passes directly to them.', 'Otherwise the executor handles it through the estate with a death certificate and letters testamentary.']],
  ira: ['Retirement account (IRA)', ['Contact the IRA custodian. Retirement accounts pass to the named beneficiary, not through the will.', 'The beneficiary will choose how to take the money; inherited IRA tax rules apply, so talk to a tax professional before withdrawing.']],
  other: ['Something else', ['Follow the notes below and ask the technical helper.']]
};
const blank = () => ({type: 'hw', name: '', where: '', backup: '', app: '', notes: ''});
let S = {me: '', for: '', date: new Date().toISOString().slice(0, 10), items: [blank()], exec: '', execC: '', tech: '', techC: '', legal: '', will: '', poa: '', bene: '', extra: '', save: false};
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) S = Object.assign(S, s, {save: true}); } catch(e){}
// seed phrase guard: 12+ words that look like a wallet word list, or a long hex/xprv key
const looksSecret = v => { const w = String(v).toLowerCase().trim().split(/[\s,;.\d]+/).filter(Boolean); return (w.length >= 11 && w.filter(x => /^[a-z]{3,8}$/.test(x)).length >= 11) || /\b(xprv|yprv|zprv|tprv)[1-9A-HJ-NP-Za-km-z]{20,}/.test(v) || /\b[0-9a-f]{64}\b/i.test(v) || /\b[5KL][1-9A-HJ-NP-Za-km-z]{50,51}\b/.test(v); };
const field = (k, label, ph, help, area, val) => `<label class="${area ? 'wide' : ''}"><span>${label}</span>${area ? `<textarea data-k="${k}" rows="2" placeholder="${esc(ph)}">${esc(val ?? S[k])}</textarea>` : `<input data-k="${k}" value="${esc(val ?? S[k])}" placeholder="${esc(ph)}" autocomplete="off">`}${help ? `<small>${help}</small>` : ''}</label>`;
function ui(){
  root.innerHTML = `
  <div class="callout red kit-warn"><b>Never write your seed phrase (backup words), PIN or passphrase here.</b> This letter says <i>where</i> things are and <i>how</i> to get help. The secret itself stays in your safe. If you paste anything that looks like a seed phrase or private key, it will be blocked.</div>
  <div class="kit-step"><h3><i>1</i>About this letter</h3><div class="calc2">${field('me', 'Your name', 'Full name')}${field('for', 'Written for', 'Spouse, parent, executor…')}<label><span>Date</span><input type="date" data-k="date" value="${esc(S.date)}"></label></div></div>
  <div class="kit-step"><h3><i>2</i>What you hold and where</h3><div id="kitItems">${S.items.map((it, i) => item(it, i)).join('')}</div><button type="button" class="kit-add" data-act="add">+ Add another holding</button></div>
  <div class="kit-step"><h3><i>3</i>People who can help</h3><div class="calc2">${field('exec', 'Executor or person in charge', 'Name')}${field('execC', 'Their phone or email', '')}${field('tech', 'Technical helper you trust', 'Someone who understands bitcoin')}${field('techC', 'Their phone or email', '')}${field('legal', 'Lawyer or legal office', 'For example: base legal office, phone')}</div></div>
  <div class="kit-step"><h3><i>4</i>Documents</h3><div class="calc2">${field('will', 'Where your will is', 'Location only')}${field('poa', 'Where your power of attorney is', 'Location only')}${field('bene', 'Accounts with named beneficiaries', 'Exchange, brokerage, IRA…')}${field('extra', 'Anything else they should know', 'Optional', '', true)}</div></div>
  <div class="kit-bar"><label class="ck"><input type="checkbox" data-k="save"${S.save ? ' checked' : ''}> Remember on this device</label><span class="src">Nothing is sent anywhere. Leave unchecked on a shared computer.</span><span class="kit-sp"></span><button type="button" class="kit-btn ghost" data-act="clear">Clear</button><button type="button" class="kit-btn" data-act="print">Print or save as PDF</button></div>
  <div class="kit-prev"><div class="kit-prev-h"><b>Preview</b><span class="src">This is what prints.</span></div><div id="kitLetter" class="kit-letter"></div></div>`;
  letter();
}
function item(it, i){
  return `<div class="kit-item" data-i="${i}"><div class="kit-ih"><b>Holding ${i + 1}</b>${S.items.length > 1 ? `<button type="button" data-act="del" data-i="${i}" aria-label="Remove holding ${i + 1}">Remove</button>` : ''}</div><div class="calc2">
    <label><span>Type</span><select data-f="type" data-i="${i}">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}"${k === it.type ? ' selected' : ''}>${v[0]}</option>`).join('')}</select></label>
    <label><span>Name or company</span><input data-f="name" data-i="${i}" value="${esc(it.name)}" placeholder="Device brand, exchange or broker" autocomplete="off"></label>
    <label><span>${it.type === 'hw' || it.type === 'sw' || it.type === 'multi' ? 'Where the device is' : 'How to find the login'}</span><input data-f="where" data-i="${i}" value="${esc(it.where)}" placeholder="${it.type === 'hw' ? 'Home safe, top shelf' : 'Password manager entry name'}" autocomplete="off"></label>
    <label><span>${it.type === 'exch' || it.type === 'broker' || it.type === 'ira' ? 'Where account documents are' : 'Where the backup words are (location only)'}</span><input data-f="backup" data-i="${i}" value="${esc(it.backup)}" placeholder="Bank safe deposit box #… — never the words" autocomplete="off"></label>
    <label><span>App or website to use</span><input data-f="app" data-i="${i}" value="${esc(it.app)}" placeholder="Official app name" autocomplete="off"></label>
    <label><span>Notes</span><input data-f="notes" data-i="${i}" value="${esc(it.notes)}" placeholder="Rough share of holdings, passphrase location hint…" autocomplete="off"></label>
  </div></div>`;
}
const line = (k, v) => v ? `<tr><th>${k}</th><td>${esc(v)}</td></tr>` : '';
function letter(){
  const L = root.querySelector('#kitLetter'); if (!L) return;
  L.innerHTML = `<h2>Letter of instruction: bitcoin and digital assets</h2>
  <p class="kit-meta">${S.me ? `From <b>${esc(S.me)}</b>` : ''}${S.for ? ` · for <b>${esc(S.for)}</b>` : ''}${S.date ? ` · ${esc(S.date)}` : ''}</p>
  <p>If you are reading this, I need you to take care of my bitcoin and related accounts. Go slowly. Nothing here has to be done in a hurry, and <b>no legitimate person will ever ask you for the backup words</b>. Anyone who contacts you offering to “recover” these funds for a fee is a scammer.</p>
  <h3>What I hold</h3>
  ${S.items.map((it, i) => `<div class="kit-li"><h4>${i + 1}. ${esc(TYPES[it.type][0])}${it.name ? ': ' + esc(it.name) : ''}</h4><table>${line(it.type === 'exch' || it.type === 'broker' || it.type === 'ira' ? 'Login' : 'Device', it.where)}${line(it.type === 'exch' || it.type === 'broker' || it.type === 'ira' ? 'Documents' : 'Backup location', it.backup)}${line('App or website', it.app)}${line('Notes', it.notes)}</table><ol>${TYPES[it.type][1].map(s => `<li>${s}</li>`).join('')}</ol></div>`).join('')}
  ${(() => { const rows = line('Executor', [S.exec, S.execC].filter(Boolean).join(' · ')) + line('Technical helper', [S.tech, S.techC].filter(Boolean).join(' · ')) + line('Legal help', S.legal) + line('Will', S.will) + line('Power of attorney', S.poa) + line('Named beneficiaries', S.bene); return `<h3>Who can help</h3>${rows ? `<table>${rows}</table>` : '<p><i>Fill in section 3 so they know who to call.</i></p>'}`; })()}
  ${S.extra ? `<h3>Also</h3><p>${esc(S.extra)}</p>` : ''}
  <h3>Before doing anything</h3><ol><li>Read this whole letter. Gather the items listed above.</li><li>Contact the technical helper. Do the first recovery with them, on a small amount if possible.</li><li>Move funds only to an account or wallet you control. Never to an address someone sends you.</li><li>Keep this letter private. It doesn’t contain secrets, but it shows where they are.</li></ol>
  <p class="kit-foot">Prepared with the Keys and Bones family emergency kit (keysandbones.com/family-kit.html). Review this letter every year and after any move.</p>`;
}
function persist(){ try { if (S.save) localStorage.setItem(KEY, JSON.stringify(S)); else localStorage.removeItem(KEY); } catch(e){} }
function guard(el){
  const bad = looksSecret(el.value);
  el.classList.toggle('kit-bad', bad);
  let w = el.parentNode.querySelector('.kit-block');
  if (bad && !w){ w = document.createElement('small'); w.className = 'kit-block'; w.textContent = 'This looks like a seed phrase or private key. It was not saved. Write only where it is kept.'; el.parentNode.appendChild(w); }
  if (!bad && w) w.remove();
  return bad;
}
root.addEventListener('input', e => {
  const el = e.target, k = el.dataset.k, f = el.dataset.f;
  if (k === 'save'){ S.save = el.checked; persist(); return; }
  if (el.tagName !== 'SELECT' && guard(el)) return;   // never store something that looks secret
  if (k) S[k] = el.value;
  if (f){ S.items[+el.dataset.i][f] = el.value; if (f === 'type'){ const box = el.closest('.kit-item'); box.outerHTML = item(S.items[+el.dataset.i], +el.dataset.i); } }
  letter(); persist();
});
root.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return;
  if (a.dataset.act === 'add'){ S.items.push(blank()); ui(); }
  if (a.dataset.act === 'del'){ S.items.splice(+a.dataset.i, 1); ui(); }
  if (a.dataset.act === 'print') window.print();
  if (a.dataset.act === 'clear' && confirm('Clear everything you entered?')){ try { localStorage.removeItem(KEY); } catch(e){} S = {me: '', for: '', date: new Date().toISOString().slice(0, 10), items: [blank()], exec: '', execC: '', tech: '', techC: '', legal: '', will: '', poa: '', bene: '', extra: '', save: false}; ui(); }
  persist();
});
ui();
})();
