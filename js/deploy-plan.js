// Pre-deployment bitcoin plan. Mounts into #plan. Progress is saved in this browser only.
(function(){
const root = document.getElementById('plan');
if (!root) return;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  key: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M16 7l3 3M14 9l2 2"/>',
  heir: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  shield: '<path d="M12 2l7 4v5c0 5-3.5 9-7 11-3.5-2-7-6-7-11V6z"/>',
  doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'
};
// [id, title, detail]
const G = [
 {k: 'self', id: 'keys', icon: 'key', t: 'Secure the keys', items: [
  ['sk1', 'Update and test your hardware wallet', 'Update the firmware at home and sign one small test transaction. Then put it away. Don’t do a first-time update from a deployed location.'],
  ['sk2', 'Back up the seed phrase on metal', 'Paper burns and floods. Stamp or engrave the 12 or 24 words and store them somewhere other than where the wallet is.'],
  ['sk3', 'Store any passphrase separately', 'A passphrase is a second secret. Kept with the seed, it adds nothing. Kept where nobody can find it, the coins are gone for good.'],
  ['sk4', 'Do a recovery dry run', 'Restore the seed onto a spare device (or the same device after a reset) and check that the same addresses appear. Do it before you leave, not after.'],
  ['sk5', 'Consider multisig or collaborative custody', 'With a 2-of-3 setup (you, a family member, and a backup key or a collaborative custody service), no single lost key or single mistake loses everything.']
 ]},
 {k: 'self', id: 'heirs', icon: 'heir', t: 'Make it inheritable', items: [
  ['si1', 'Write a letter of instruction, without the seed', 'Say what you own, where the wallet and backups are, which app to use and who to call for help. Never put the seed words in the letter.'],
  ['si2', 'Pick a technically capable helper', 'Someone your family trusts who could follow the letter. Ideally they’ve practiced on a test wallet with a few dollars in it.']
 ]},
 {k: 'self', id: 'hygiene', icon: 'phone', t: 'Deployment hygiene', items: [
  ['sd1', 'Wipe wallet apps and seed photos from your phone', 'Phones get lost, searched or seized. Nothing you carry should be able to move funds or reveal how much you hold.'],
  ['sd2', 'Leave the hardware wallet at home', 'Nothing needs signing while you’re deployed that can’t wait. If you want to check balances, use a watch-only wallet.'],
  ['sd3', 'Export your transaction history', 'Dates, amounts and cost basis for every buy and sell. You’ll want it for taxes and for clearance paperwork.']
 ]},
 {k: 'cust', id: 'inventory', icon: 'list', t: 'Know what you own and where', items: [
  ['ci1', 'List every account in one place', 'Exchanges, brokerages holding spot bitcoin ETFs, IRAs and Roth IRAs, crypto IRAs and your TSP. Write the firm, the account type and how to reach them. No passwords.'],
  ['ci2', 'Save statements and tax forms', 'Brokers now report digital asset sales on Form 1099-DA (starting with 2025 sales), alongside the usual 1099-B. Download them now and store copies where your family can find them.']
 ]},
 {k: 'cust', id: 'benef', icon: 'users', t: 'Beneficiaries', items: [
  ['cb1', 'IRA and Roth IRA beneficiaries', 'Beneficiary forms override your will. Name primary and contingent beneficiaries on every IRA, including ones holding a bitcoin ETF or a crypto IRA.'],
  ['cb2', 'Transfer on death (TOD) on brokerage accounts', 'Most brokerages let you add a TOD beneficiary to a regular taxable account, so it can pass without probate.'],
  ['cb3', 'Find each exchange’s deceased-user process', 'Many crypto exchanges have no beneficiary option. Look up how they handle a death and list the documents your executor will need.'],
  ['cb4', 'TSP beneficiary (TSP-3)', 'Without a TSP-3 on file, the TSP pays out in the order set by law, which may not be what you want.'],
  ['cb5', 'SGLI and Record of Emergency Data (DD 93)', 'Check your SGLI beneficiaries and your DD 93 match the rest of the plan.']
 ]},
 {k: 'cust', id: 'access', icon: 'lock', t: 'Access while you’re gone', items: [
  ['ca1', 'Add a trusted contact on brokerage accounts', 'Brokerages must ask for one. The firm can contact that person if it can’t reach you or suspects fraud. It doesn’t give them the ability to trade.'],
  ['ca2', 'File each firm’s own power of attorney form', 'Many firms won’t accept a general power of attorney, or take weeks to review one. Ask each firm for its form and file it before you leave.'],
  ['ca3', 'Move two-factor login off text messages', 'Your phone number may be unreachable overseas, or hijacked by a SIM swap. Use an authenticator app or a hardware security key, and keep backup codes at home.'],
  ['ca4', 'Decide whether you’ll log in while deployed', 'Overseas logins can trip fraud locks, and some networks shouldn’t touch personal finance at all. Decide now, and set things up so nothing urgent needs you.']
 ]},
 {k: 'cust', id: 'risk', icon: 'shield', t: 'Reduce risk', items: [
  ['cr1', 'Turn off margin, futures and leverage', 'A leveraged position can be liquidated while you’re offline. This is the most common way custodial accounts blow up during a deployment.'],
  ['cr2', 'Check recurring buys and their funding', 'Make sure the linked bank account stays funded, or pause the buys.'],
  ['cr3', 'Decide on purpose what stays with a custodian', 'Holding keys yourself adds key-management risk. A custodian adds counterparty risk. Choose deliberately, and don’t move funds in a rush the week you leave.']
 ]},
 {k: 'both', id: 'legal', icon: 'doc', t: 'Legal and paperwork', items: [
  ['cl1', 'A will that covers digital assets', 'Your base legal office prepares wills for service members at no cost. Ask them to cover digital assets and name an executor who can handle them.'],
  ['cl2', 'A power of attorney that covers digital assets', 'A general power of attorney may not mention digital assets or online accounts. A specific one can.'],
  ['cl3', 'Know the combat zone tax extension', 'If you serve in a combat zone, IRS filing and payment deadlines are extended (generally 180 days after you leave, plus the time you served there).'],
  ['cl4', 'Tell one trusted person the plan exists', 'The best plan fails if nobody knows to look for it.']
 ]}
];
const TABS = [['self', 'I hold my own keys'], ['cust', 'Exchange, ETF or retirement account'], ['all', 'Both']];
const KEY = 'bw-plan-v1';
let st = {tab: 'all', done: {}};
try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch(e){}
// carry over ticks from the old 7-item checklist
try { const old = JSON.parse(localStorage.getItem('bw-ck') || 'null'); if (old && !st.migrated){ const map = {0: 'sd2', 1: 'sk2', 2: 'si1', 3: 'ca3', 4: 'cr3', 5: 'cl2', 6: 'cl4'}; Object.keys(old).forEach(i => { if (old[i] && map[i]) st.done[map[i]] = true; }); st.migrated = true; } } catch(e){}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch(e){} };
const groups = () => G.filter(g => st.tab === 'all' || g.k === st.tab || g.k === 'both');

function draw(){
  const gs = groups(), items = gs.flatMap(g => g.items), done = items.filter(i => st.done[i[0]]).length;
  const pct = items.length ? done / items.length : 0, R = 26, C = 2 * Math.PI * R;
  root.innerHTML = `
  <div class="dp-top">
    <div class="dp-ring" role="img" aria-label="${done} of ${items.length} done">
      <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${R}" class="trk"/><circle cx="32" cy="32" r="${R}" class="val" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg>
      <b>${Math.round(pct * 100)}%</b>
    </div>
    <div class="dp-ti">
      <h3>Pre-deployment bitcoin plan</h3>
      <p>${done} of ${items.length} done${done === items.length && items.length ? ' · you’re ready' : ''}. Saved in this browser only.</p>
    </div>
    <div class="dp-act"><button type="button" data-a="print">Print</button><button type="button" data-a="reset">Reset</button></div>
  </div>
  <div class="dp-tabs" role="tablist" aria-label="Where your bitcoin is held">${TABS.map(([k, t]) => `<button type="button" role="tab" aria-selected="${st.tab === k}" data-tab="${k}">${esc(t)}</button>`).join('')}</div>
  <p class="dp-intro">${st.tab === 'cust' ? 'Not comfortable holding your own keys? This plan covers bitcoin held for you: exchange accounts, spot bitcoin ETFs in a brokerage account, IRAs and your TSP.' : st.tab === 'self' ? 'For bitcoin you hold yourself on a hardware or software wallet.' : 'Everything, for people with both self-custody and accounts at an exchange, brokerage or retirement plan.'}</p>
  <div class="dp-groups">${gs.map(g => { const d = g.items.filter(i => st.done[i[0]]).length; return `
    <div class="dp-g${d === g.items.length ? ' full' : ''}">
      <div class="dp-gh"><i>${I(ICON[g.icon])}</i><h4>${esc(g.t)}</h4><span>${d}/${g.items.length}</span></div>
      ${g.items.map(([id, t, x]) => `<label class="dp-it${st.done[id] ? ' on' : ''}"><input type="checkbox" data-id="${id}"${st.done[id] ? ' checked' : ''}><span class="bx" aria-hidden="true">${I('<path d="M5 12l5 5L20 7"/>')}</span><span class="tx"><b>${esc(t)}</b><small>${esc(x)}</small></span></label>`).join('')}
    </div>`; }).join('')}</div>
  <p class="dp-note">General information, not legal, tax or financial advice. Your base legal office can help with wills and powers of attorney at no cost.</p>`;
}
root.addEventListener('change', e => { const id = e.target.dataset.id; if (!id) return; st.done[id] = e.target.checked; save(); draw(); const el = root.querySelector(`[data-id="${id}"]`); if (el) el.focus(); });
root.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]'); if (t){ st.tab = t.dataset.tab; save(); draw(); root.querySelector(`[data-tab="${st.tab}"]`).focus(); return; }
  const a = e.target.closest('[data-a]'); if (!a) return;
  if (a.dataset.a === 'reset'){ if (confirmReset()){ st.done = {}; save(); draw(); } }
  if (a.dataset.a === 'print'){ document.body.classList.add('print-plan'); window.print(); setTimeout(() => document.body.classList.remove('print-plan'), 500); }
});
// two-tap reset instead of a browser dialog
let armed = 0;
function confirmReset(){ const b = root.querySelector('[data-a="reset"]'); if (Date.now() - armed < 4000) return true; armed = Date.now(); b.textContent = 'Tap again to clear'; setTimeout(() => { if (b.isConnected) b.textContent = 'Reset'; }, 4000); return false; }
draw();
})();
