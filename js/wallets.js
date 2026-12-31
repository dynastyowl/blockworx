// Wallet rankings: re-weight and filter the list, the owners' checkup, and one small demo per page. Everything works on the page itself; nothing is sent anywhere.
{
const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
const press = (box, b) => [...box.children].forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });

/* ---------- ranking ---------- */
const list = $('wlL'), rows = [...list.children], base = rows.map(r => r.dataset.p.split(',').map(Number)), on = new Set();
let w = null;
const MAX = [30, 25, 20, 15, 10];
const score = p => !w ? p.reduce((a, b) => a + b) : Math.round(p.reduce((a, b, i) => a + b * w[i], 0) / MAX.reduce((a, b, i) => a + b * w[i], 0) * 100);
function draw() {
  const was = new Map(rows.map(r => [r, r.hidden ? null : r.getBoundingClientRect().top]));
  const ord = rows.map((r, i) => ({r, i, s: score(base[i])})).sort((a, b) => b.s - a.s || a.i - b.i);
  let n = 0;
  ord.forEach(({r, i, s}) => {
    const f = r.dataset.f.split(' '); r.hidden = ![...on].every(x => f.includes(x)); list.append(r);
    if (!r.hidden) n++;
    r.querySelector('.wl-n').textContent = r.hidden ? '' : n; r.classList.toggle('top', !r.hidden && n <= 3); r.querySelector('.wl-sc strong').textContent = s;
    const tot = w ? MAX.reduce((a, b, k) => a + b * w[k], 0) / 100 : 1;
    r.querySelectorAll('.wl-bar i').forEach((b, k) => b.style.setProperty('--w', w ? base[i][k] * w[k] / tot : base[i][k]));
  });
  $('wlM').textContent = n ? (on.size ? `Showing ${n} of ${rows.length}.` : '') : 'Nothing here does all of that. Turn one filter off.';
  if (!calm) rows.forEach(r => { const a = was.get(r); if (r.hidden) return; if (a == null) return r.animate([{opacity: 0}, {opacity: 1}], 350); const d = a - r.getBoundingClientRect().top; d && r.animate([{transform: `translateY(${d}px)`}, {transform: 'none'}], {duration: 550, easing: 'cubic-bezier(.2,.7,.2,1)'}); });
}
$('wlP').onclick = e => { const b = e.target.closest('button'); if (!b) return; press($('wlP'), b); w = b === $('wlP').firstElementChild ? null : b.dataset.w.split(',').map(Number); draw(); };
$('wlF').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.f, y = !on.has(k); y ? on.add(k) : on.delete(k); b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); draw(); };
rows.forEach((r, i) => r.classList.toggle('top', i < 3));
if (!calm && window.IntersectionObserver) { document.documentElement.classList.add('wl-js'); const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold: .2}); rows.forEach(r => io.observe(r)); }

/* ---------- owners' checkup (hardware page) ---------- */
if ($('ckB')) $('ckB').onclick = e => { const b = e.target.closest('button'); if (!b) return; [...$('ckB').children].forEach((x, i) => { const y = x === b; x.setAttribute('aria-pressed', y); $('ck' + i).hidden = !y; }); if (innerWidth < 760) document.querySelector('.wl-cko').scrollIntoView({block: 'nearest', behavior: calm ? 'auto' : 'smooth'}); };

/* ---------- signing demo (hardware page): made-up addresses ---------- */
if ($('sg')) {
  const sg = $('sg'), R = [
    {who: 'Dana', amt: '0.0500', a: 'bc1q r7x2 m9ke 3v5d t8uj k7wm', b: 'bc1q z4hp 8n2c w6sa 0qlf e3yt', no: 'Caught it. The virus showed you Dana’s address but sent a thief’s. Only the device showed the truth.', yes: 'That money is gone. The virus showed you Dana’s address but sent a thief’s. Only the device showed the truth.'},
    {who: 'your landlord', amt: '0.0210', a: 'bc1q 5tgn y3wk 7e0x p9dv 2chs', b: null, no: 'This one was fine. Both addresses match, so it was safe to approve. Being careful costs nothing, though.', yes: 'Safe. Both addresses match, so the device signed it. Only the signature went back, never your key.'},
    {who: 'your savings', amt: '0.4000', a: 'bc1q v8mc 2j6u 9rfz h4xe n5kd', b: 'bc1q v8mc 7s3q 0wya l2tp n5kd', no: 'Sharp eyes. The start and end matched but the middle didn’t. Thieves count on people checking only the ends.', yes: 'Fooled, like many people are. The start and end matched but the middle didn’t. Check the whole address.'}];
  let i = 0;
  const put = (el, s, cmp) => { el.replaceChildren(...s.split(' ').map((t, k) => { const x = document.createElement('span'); x.textContent = t; x.style.setProperty('--i', k); if (cmp && cmp.split(' ')[k] !== t) x.className = 'bad'; return x; })); };
  const lock = y => { $('sgYes').disabled = $('sgNo').disabled = y; };
  const fly = async c => { sg.classList.remove('go', 'back'); void sg.offsetWidth; sg.classList.add(c); await wait(800); sg.classList.remove(c); };
  async function start() { const r = R[i]; sg.classList.remove('ok', 'no'); $('sgNext').hidden = true; lock(true); $('sgWho').textContent = r.who; $('sgAmt').textContent = r.amt; put($('sgA'), r.a); $('sgB').replaceChildren(); $('sgMsg').textContent = 'Compare the two addresses, then approve or reject.'; await fly('go'); put($('sgB'), r.b || r.a); lock(false); }
  async function end(y) { const r = R[i], good = y ? !r.b : !!r.b; lock(true); if (y) await fly('back'); sg.classList.add(good || !r.b ? 'ok' : 'no'); if (r.b) put($('sgB'), r.b, r.a); $('sgMsg').textContent = r[y ? 'yes' : 'no']; $('sgNext').textContent = i < 2 ? 'Next payment' : 'Start over'; $('sgNext').hidden = false; }
  $('sgYes').onclick = () => end(true); $('sgNo').onclick = () => end(false); $('sgNext').onclick = () => { i = (i + 1) % 3; start(); };
  start();
}

/* ---------- keys and node demo (desktop page) ---------- */
if ($('ds')) {
  let hw = 0, own = 0; const q = s => $('ds').querySelector(s);
  const show = () => { q('.ds-k').classList.toggle('safe', !!hw); q('.ds-s').classList.toggle('safe', !!own); $('dsKS').textContent = hw ? 'On a separate device' : 'On this computer'; $('dsVS').textContent = own ? 'A copy you keep yourself' : 'A stranger’s server';
    const p = (el, a, b) => { const t = document.createElement('b'); t.textContent = a + ' '; $(el).replaceChildren(t, b); };
    p('dsR1', 'If this computer gets a virus:', hw ? 'the thief still can’t spend without your device. Check every address on its screen.' : 'the thief can copy your keys and take everything.');
    p('dsR2', 'Who can see your balance:', own ? 'you. Your node looks things up itself, so nobody else gets the list of your addresses.' : 'whoever runs that server. It can tell your addresses belong together.'); };
  const tie = (id, f) => $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; press($(id), b); f([...$(id).children].indexOf(b)); show(); };
  tie('dsKeys', v => hw = v); tie('dsNode', v => own = v); show();
}
}
