// But what about...? The answers are in pages/but-what-about.html; live readings come from data/objections.json (scripts/build_features.py).
(() => {
  const {$, load, date, seen, toggle} = BWF, NAME = {fair: 'Fair point', part: 'Partly right', no: 'Mostly wrong'}, A = [...document.querySelectorAll('.ob')];
  A.forEach(a => { const t = document.createElement('span'); t.className = 'ob-v ' + a.dataset.v; t.textContent = NAME[a.dataset.v]; a.firstElementChild.append(t); seen(a, () => a.classList.add('in'), .15); });
  $('obI').innerHTML = A.map((a, i) => `<li style="--n:${i}"><a href="#${a.id}">${a.querySelector('h2').textContent}</a></li>`).join('');
  $('obI').addEventListener('click', e => { if (e.target.closest('a')) document.querySelector('#obT [data-k=""]').click(); });
  toggle($('obT'), k => A.forEach(a => a.hidden = !!k && a.dataset.v !== k));
  const n = v => A.filter(a => a.dataset.v === v).length; $('obS').textContent = `${n('fair')} of ${A.length}`; $('obSn').textContent = `are fair points. ${n('part')} are partly right and ${n('no')} are mostly wrong.`;
  load('objections').then(j => { $('obDd').textContent = j.dd > -1 ? 'At a record' : `−${Math.abs(j.dd)}%`; $('obF').textContent = j.four[0] >= 100 ? `everyone who held for any four years has come out ahead so far, even the unluckiest (${j.four[1].toFixed(2)}×)` : `${j.four[0]}% of all four-year stretches ended higher than they began`;
    $('obC2').textContent = j.china[1] + '%'; $('obC3').textContent = j.china[2] >= 100 ? 'above it' : 'close to it'; $('obX').textContent = (Math.round(j.tx / 1000) * 1000).toLocaleString('en-US'); $('obL4').textContent = j.four[2].toFixed(1) + '×'; $('obA').textContent = date(j.asof); }).catch(e => console.error(e));
})();
