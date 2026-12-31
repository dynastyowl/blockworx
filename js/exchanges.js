/* Best places to buy bitcoin. Fees, places and notes live in data/exchanges.json. */
(function(){
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
let D,how='one',all=false;const prev={},K='bw-exch';
const amt=()=>{const x=50*Math.pow(200,+$('xcAm').value/100);return x>=9900?10000:x<200?Math.round(x/10)*10:x<1000?Math.round(x/50)*50:x<3000?Math.round(x/100)*100:Math.round(x/500)*500};
const money=v=>v===0?'Free':v<100?'$'+v.toFixed(2).replace('.00',''):'$'+Math.round(v).toLocaleString('en-US');
const lab=(r,a)=>!r.k?'Fee varies':r.x.q?(r.k.t?money(a*r.k.t/100)+'+':'No fee+'):money(a*r.k.t/100);
const co=()=>$('xcCo').value,sta=()=>co()==='US'?$('xcSt').value:'';
const place=()=>sta()?(sta()==='DC'?'Washington, DC':D.states[sta()]):co()==='US'?'the US':co()==='XX'?'your country':({GB:'the UK',NL:'the Netherlands',PH:'the Philippines',AE:'the UAE',CZ:'the Czech Republic'})[co()]||D.countries[co()];
const has=(l,c)=>!!l&&(l.includes(c)||(D.eea.includes(c)&&l.includes('EEA')));
// y open, n closed, c check first
function status(x){const c=co(),s=sta()&&'US-'+sta(),n=x.n0||(Array.isArray(x.nl)?x.nl:[]);
 if(c==='XX')return x.d==='y'?'c':x.d;
 if(s){if(has(n,s))return'n';if(has(x.c,s))return'c'}
 return has(n,c)?'n':has(x.c,c)?'c':has(x.y,c)?'y':x.d}
function cost(x,a){const c=co();
 if(how==='auto'&&!x.auto)return undefined;
 if((x.nofee&&status(x)==='c'&&c!=='US')||(x.cx&&status(x)==='c')||has(x.nofeeIn,c))return null;
 const o=x.r&&(x.r[c]||(D.eea.includes(c)&&x.r.EEA)),t=o?o[how==='one'?0:1]:x[how];if(!t)return undefined;
 const r=t.find(q=>q[0]===null||a<=q[0]);return{f:r[1],s:r[2],t:r[1]+r[2]}}
const cube=(x,s,k,i)=>{const h=s*.5,c=k?['#ffb861','#d87a0c','#8f4f06']:['none','none','none'],st=k?'':' stroke="#ffb861" stroke-width="1.3" stroke-linejoin="round"',y=34-s*1.02;return`<g class="xc-cb" style="animation-delay:${i*22}ms"><path d="M${x} ${y+h*.5}L${x+s*.45} ${y}L${x+s*.9} ${y+h*.5}L${x+s*.45} ${y+h}Z" fill="${c[0]}"${st}/><path d="M${x} ${y+h*.5}V${y+h*1.5}L${x+s*.45} ${y+h*2}V${y+h}Z" fill="${c[1]}"${st}/><path d="M${x+s*.9} ${y+h*.5}V${y+h*1.5}L${x+s*.45} ${y+h*2}V${y+h}Z" fill="${c[2]}"${st}/></g>`};
const blocks=(f,s)=>{const a=Math.round(f*10),b=Math.round(s*10);let o='';for(let i=0;i<a+b;i++)o+=cube(i*19,20,i<a,i);if(!o&&f+s>0)o=cube(0,8,1,0);return`<svg viewBox="0 13 532 22" aria-hidden="true">${o}</svg>`};
function rank(){const a=amt();return D.x.map(x=>({x,st:status(x),k:cost(x,a)})).filter(r=>r.st!=='n'&&r.k!==undefined)
 .sort((p,q)=>(p.st==='c')-(q.st==='c')||(p.k?p.k.t:99)-(q.k?q.k.t:99)||(p.x.q|0)-(q.x.q|0)||(q.x.btc|0)-(p.x.btc|0))}
const join=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l[l.length-1];
const stateGaps=x=>co()==='US'&&!sta()?(x.nl||[]).filter(s=>s.startsWith('US-')).map(s=>s.slice(3)):[];
function race(){const a=amt(),R=rank(),rh=innerWidth<=760?66:46;$('xcAmv').textContent='$'+a.toLocaleString('en-US');$('xcAm').style.setProperty('--p',$('xcAm').value+'%');$('xcAm').setAttribute('aria-valuetext','$'+a);
 $('xcKey').innerHTML=`<span><svg width="20" height="22" viewBox="0 12 20 22">${cube(1,20,1,0)}</svg>One block is ${money(a/1000)} of cost</span><span><svg width="20" height="22" viewBox="0 12 20 22">${cube(1,20,0,0)}</svg>Hollow blocks are markup hidden in the price</span>`;
 const on=new Set();R.forEach((r,k)=>{const i=D.x.indexOf(r.x),e=$('xc'+i),sg=r.k?r.k.f+'|'+r.k.s:'?';on.add(i);e.style.transform=`translateY(${k*rh}px)`;e.style.opacity=1;e.style.visibility='visible';e.classList.toggle('t1',k===0&&r.st==='y');e.children[0].textContent=k+1;
  const m=e.querySelector('em');m.textContent=r.st==='c'?'Check first':r.x.book?'Order book':r.x.btc?'Bitcoin only':'';m.classList.toggle('q',r.st==='c');
  const s=e.children[3];s.textContent=lab(r,a);s.classList.toggle('z',!!r.k&&r.k.t===0&&!r.x.q);s.classList.toggle('u',!r.k);if(prev[i]!==sg){prev[i]=sg;e.children[2].innerHTML=r.k?blocks(r.k.f,r.k.s):''}});
 D.x.forEach((x,i)=>{if(!on.has(i)){const e=$('xc'+i);e.style.opacity=0;e.style.visibility='hidden'}});$('xcRace').style.minHeight=0;$('xcRace').style.height=R.length*rh+'px';
 const no=D.x.filter(x=>status(x)==='n'&&(co()!=='US'||has(x.y,'US')));
 $('xcHid').textContent=co()==='US'&&!sta()?'Pick your state to hide the ones that don’t serve it.':no.length?(co()==='US'||no.length<5?`Not open in ${place()}: ${join(no.map(x=>x.n))}.`:`${no.length} others on our list aren’t open in ${place()}.`):`Everything we list works in ${place()}.`;
 $('xcHint').textContent=how==='auto'?(R.some(r=>r.k)?'Shows the price once any starting week is over. The first automatic buy at Strike or River still pays the normal fee.':`We couldn’t confirm the price of an automatic plan in ${place()}.`):(R.some(r=>r.x.q)?'A plus sign means a markup comes on top and the company doesn’t say how much. ':'')+'An order book takes a few more taps than a buy button. This order is about cost only, so read each “Watch out” below too.';
 picks(R,a);lists(R,a);try{localStorage.setItem(K,JSON.stringify({c:co(),s:sta()}))}catch(e){}}
function picks(R,a){const ok=D.x.map(x=>({x,s:status(x)})).filter(r=>r.s==='y'),h=how;how='auto';const au=ok.map(r=>({x:r.x,k:cost(r.x,a)})).filter(r=>r.k&&r.k.f===0&&r.k.s<.5).map(r=>r.x.n);how='one';
 const one=ok.map(r=>({x:r.x,k:cost(r.x,a)})).filter(r=>r.k).sort((p,q)=>p.k.t-q.k.t||(p.x.q|0)-(q.x.q|0)||(q.x.btc|0)-(p.x.btc|0));how=h;
 const bk=one.find(r=>r.x.book),ap=one.find(r=>!r.x.book),pr=r=>money(a*r.k.t/100).toLowerCase().replace('free','no fee'),or=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' or '+l[l.length-1];
 const am='$'+a.toLocaleString('en-US'),P=[];
 if(au.length)P.push(['Buying a little every week or month',or(au),`${au.length>1?'They drop':'It drops'} the fee on automatic buys${au.includes('Cash App')?'. Cash App also drops the markup':''}.`]);
 else P.push(['Buying a little every week or month','No clear winner',`We couldn’t confirm a no-fee automatic plan in ${place()}. A regular buy on the cheapest exchange works too.`]);
 const go=stateGaps((bk||{x:{}}).x);
 if(ap||bk){const f=[ap,bk].filter(Boolean).sort((p,q)=>p.k.t-q.k.t)[0];P.push([`Buying ${am} right now`,ap&&bk?(f===ap?`${ap.x.n}`:`${bk.x.n} or ${ap.x.n}`):(f.x.n),(ap&&bk&&f!==ap?`${bk.x.n} is an order book at ${pr(bk)}${go.length?` but skips ${go.length} state${go.length>1?'s':''}`:''}. ${ap.x.n} is simpler, at ${pr(ap)}.`:`${f.x.book?'An order book':'A simple app'} at ${pr(f)} on ${am}.`)])}
 else P.push([`Buying ${am} right now`,'Check first',`We couldn’t confirm one that serves ${place()}. Use the list above as a starting point.`]);
 P.push(['Buying without showing ID','RoboSats or Bisq','You trade with another person, and both sides put money down so nobody can walk away.']);
 $('xcPk').innerHTML=P.map(p=>`<div><span>${esc(p[0])}</span><b>${esc(p[1])}</b><p>${esc(p[2])}</p></div>`).join('')}
const tag=(x,s)=>{const g=stateGaps(x),p=esc(place());return s==='y'?(x.d==='y'&&!x.y?'<span class="y">No country block</span>':g.length?`<span class="c">Not in ${g.join(', ')}</span>`:`<span class="y">Open in ${p}</span>`):s==='n'?`<span class="n">Not open in ${p}</span>`:'<span class="c">Check first</span>'};
const item=(x,k,s,f,g)=>`<article class="xc-it${s==='n'?' off':''}"><span class="xc-n">${k+1}</span><div><h3><a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.n)}</a></h3><p>${esc(x.w)}</p><div class="xc-tg">${tag(x,s)}${x.btc?'<span>Bitcoin only</span>':''}${x.book?'<span>Order book</span>':''}</div>${s==='c'?`<p class="xc-o">${esc(x.cx||`We couldn’t confirm that it serves ${place()}, or what it charges there.`)}</p>`:''}</div><div class="xc-o"><b>Watch out</b>${esc(x.o)}<p class="sr"><a href="${esc(x.f)}" target="_blank" rel="noopener">Fees</a>${x.pl?`<a href="${esc(x.pl)}" target="_blank" rel="noopener">Where it works</a>`:''}${x.h?`<a href="${esc(x.h[1])}" target="_blank" rel="noopener">${esc(x.h[0])}</a>`:''}</p></div><div class="xc-f"><b>${f}</b>${g?`<span>${g}</span>`:''}</div></article>`;
function lists(R,a){const n=all?R.length:8;
 $('xcL1').innerHTML=R.slice(0,n).map((r,k)=>item(r.x,k,r.st,lab(r,a),r.k?(r.k.t?`${+r.k.f.toFixed(2)}% fee${r.k.s?`, about ${r.k.s}% markup`:''}${r.x.q?' plus a markup':''}`:r.x.q?'plus a small markup':'on $'+a.toLocaleString('en-US')):'')).join('')||`<p class="xc-ld">Nothing we could confirm in ${esc(place())}. Try “One time” at the top.</p>`;
 $('xcM').hidden=R.length<=8;$('xcM').textContent=all?'Show fewer':`Show all ${R.length}`;
 for(const[i,l]of[['xcL2',D.dec],['xcL3',D.noid]])$(i).innerHTML=l.map(x=>({x,s:status(x)})).sort((p,q)=>(p.s==='n')-(q.s==='n')).map((r,k)=>item(r.x,k,r.s,esc(r.x.p),esc(r.x.g))).join('')+(i==='xcL3'&&l.every(x=>status(x)==='n')?`<p class="xc-ld"><b>None of these are open in ${esc(place())}.</b> RoboSats and Bisq are.</p>`:'')}
function checked(){const d=new Date(D.checked+'T12:00:00'),t=d.toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'}),old=(Date.now()-d)/864e5>45;$('xcChk').textContent=`Fees and places last checked ${t}. They vary by state and country.`+(old?' Some may have changed since, so look at the final price before you buy.':'')}
fetch('/data/exchanges.json?d='+new Date().toISOString().slice(0,10)).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{D=d;D.x.forEach(x=>{x.nl=x.nl||[];});
 const op=(v,t)=>`<option value="${v}">${esc(t)}</option>`,cs=Object.entries(D.countries).filter(c=>c[0]!=='US').sort((p,q)=>p[1].localeCompare(q[1]));
 $('xcCo').innerHTML=op('US','United States')+cs.map(c=>op(...c)).join('')+op('XX','Somewhere else');$('xcSt').innerHTML=op('','Any state')+Object.entries(D.states).map(s=>op(...s)).join('');
 try{const s=JSON.parse(localStorage.getItem(K)||'{}');if(s.c&&(D.countries[s.c]||s.c==='XX'))$('xcCo').value=s.c;if(s.s&&D.states[s.s])$('xcSt').value=s.s}catch(e){}
 $('xcRace').innerHTML=D.x.map((x,i)=>`<div class="xc-r" role="listitem" id="xc${i}"><i></i><b>${esc(x.n)}<em></em></b><div class="bk"></div><strong></strong></div>`).join('');
 $('xcOt').innerHTML=D.out.map(o=>`<div><dt>${esc(o[0])}</dt><dd>${esc(o[1])}${o[2]?` <a href="${esc(o[2])}" target="_blank" rel="noopener">Source</a>`:''}</dd></div>`).join('');
 const st=()=>{$('xcStW').hidden=co()!=='US'};st();checked();$('xcAm').oninput=race;$('xcM').onclick=()=>{all=!all;race()};$('xcCo').onchange=()=>{st();race()};$('xcSt').onchange=race;
 $('xcHow').onclick=e=>{const b=e.target.closest('button');if(!b)return;how=b.dataset.v;for(const z of $('xcHow').children){z.classList.toggle('on',z===b);z.setAttribute('aria-pressed',z===b)}race()};
 let W=innerWidth;addEventListener('resize',()=>{if(innerWidth!==W){W=innerWidth;race()}});race()}).catch(()=>{$('xcRace').style.minHeight=0;$('xcHint').textContent='The comparison couldn’t load. The list below still works.'});
})();
