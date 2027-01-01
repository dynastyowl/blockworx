/* Bitcoin and national defense: "Every attack is a price check". Gain divided by cost, drawn as two stacks of blocks. */
(() => {
const $ = i => document.getElementById('df-' + i), A = $('ba'), C = $('ca'); if (!A || !C) return;
const fill = (el, n) => { while (el.children.length < 40) el.append(document.createElement('i')); [...el.children].forEach((x, i) => x.classList.toggle('on', i < n)); };
const B = [...document.querySelectorAll('.df-mt [data-mt]')];
const put = () => { const a = +A.value, c = +C.value, r = a / c;
  fill($('bav'), a); fill($('cav'), c);
  const v = $('mv'), s = r >= 1.15 ? ['Worth attacking', 'bad', `Each dollar spent attacking brings back about $${r.toFixed(2)}. Raise the cost, or someone will try.`]
    : r > .87 ? ['Too close to call', 'mid', 'Gain and cost are about even. Nobody can see exactly where the danger line sits, and it moves as rivals improve, so standing still isn’t safe.']
    : ['Not worth it', 'ok', `Each dollar spent attacking brings back about $${r.toFixed(2)}. Most attackers will look for someone easier.`];
  v.textContent = s[0]; v.dataset.s = s[1]; $('mp').textContent = s[2];
  B.forEach(b => b.setAttribute('aria-pressed', b.dataset.mt === a + ',' + c)); };
A.oninput = C.oninput = put; B.forEach(b => b.onclick = () => { [A.value, C.value] = b.dataset.mt.split(','); put(); }); put();
})();
