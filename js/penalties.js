// Bank penalties. Figures: Violation Tracker, Good Jobs First, top parent companies, checked 2026-12-31. Update D and the date in pages/bank-penalties.html together.
(() => {
  const {$, seen, usd, load} = BWF, D = [['Bank of America', 89224738718, 347], ['JPMorgan Chase', 40170692759, 287], ['UBS', 32240514784, 190], ['Wells Fargo', 27974841992, 276], ['Citigroup', 27144111792, 187], ['Deutsche Bank', 20020109563, 102], ['Goldman Sachs', 17929100116, 118], ['NatWest', 14268917618, 42], ['Morgan Stanley', 10939337443, 209], ['BNP Paribas', 10368064666, 24]];
  const T = D.reduce((a, x) => a + x[1], 0), N = D.reduce((a, x) => a + x[2], 0), days = (Date.UTC(2026, 11, 31) - Date.UTC(2000, 0, 1)) / BWF.DAY;
  $('bpT').textContent = '$' + (T / 1e9).toFixed(1) + 'B'; $('bpS').textContent = `${N.toLocaleString('en-US')} penalties, ten banks`;
  $('bpL').innerHTML = D.map(([n, v, c]) => `<li><b>${n}</b><p aria-hidden="true">${Array.from({length: Math.round(v / 1e9)}, (_, i) => `<i style="--n:${i}"></i>`).join('')}</p><strong>${usd(v)}<small>${c} penalties</small></strong></li>`).join('') + '<li class="btc"><b>The Bitcoin network</b><p>No CEO, no head office, no one to fine</p><strong>$0</strong></li>';
  document.querySelectorAll('.bp li').forEach(x => seen(x, () => x.classList.add('in'), .3));
  const k = $('bpK').children, put = (i, a, b, c) => k[i].innerHTML = `<span>${a}</span><b>${b}</b><small>${c}</small>`;
  put(0, 'Every day since 2000', '$' + (T / days / 1e6).toFixed(0) + ' million', 'weekends included'); put(1, 'Average penalty', '$' + Math.round(T / N / 1e6) + ' million', `across ${N.toLocaleString('en-US')} cases`); put(2, 'In bitcoin', '…', 'at today’s price');
  load('last').then(j => put(2, 'In bitcoin', (T / j.c / 1e6).toFixed(1) + ' million', `at ${usd(j.c)}, or ${Math.round(T / j.c / 21e6 * 100)}% of all there will ever be`)).catch(() => put(2, 'Biggest single total', usd(D[0][1]), D[0][0]));
})();
