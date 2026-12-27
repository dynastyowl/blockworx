// What happened next: finds past days that match today and shows what followed. Data: data/next.json (scripts/build_next.py).
fetch('/data/next.json').then(r=>{if(!r.ok)throw r.status;return r.json()}).then(A=>{
const N=A.p.length,D0=Date.parse(A.start+'T00:00:00Z'),L=N-1,$=i=>document.getElementById('wn-'+i),Y0=Math.round((Date.UTC(2013,0,1)-D0)/864e5);
const day=i=>new Date(D0+i*864e5),MY=i=>day(i).toLocaleDateString('en-US',{month:'short',year:'numeric',timeZone:'UTC'}),usd=v=>'$'+Math.round(v).toLocaleString('en-US'),pct=v=>(v>=0?'+':'−')+Math.abs(Math.round(v*100)).toLocaleString('en-US')+'%';
const ath=[];A.p.reduce((m,v,i)=>ath[i]=Math.max(m,v),0);
// rank of value v on day i against the previous four years only
const rank=(a,i,v)=>{let n=0,b=0,t=0;for(let k=Math.max(0,i-1460);k<=i;k++){const x=k===i?v:a[k];if(x==null)continue;n++;if(x<v)b++;else if(x===v)t++}return n<730?null:(b+(t+1)/2)/n*100};
const q=r=>r==null?null:r<=25?0:r<=50?1:r<=75?2:3;
const LENS={
 cost:{b:'Price vs. cost basis',z:['Cheapest 25%','25–50%','50–75%','Priciest 25%'],f:i=>q(rank(A.m,i,A.m[i])),w:p=>q(rank(A.m,L,A.m[L]*p/A.p[L])),
  now:()=>`Bitcoin trades at <b>${A.m[L].toFixed(2)}×</b> what the average holder paid. That is cheaper than <b>${Math.floor(100-rank(A.m,L,A.m[L]))}%</b> of days in the past four years.`},
 dd:{b:'Drop from the high',z:['Down 50% or more','Down 25–50%','Down 10–25%','Within 10% of the high'],f:i=>{const d=1-A.p[i]/ath[i];return d>=.5?0:d>=.25?1:d>=.1?2:3},w:p=>{const d=1-p/Math.max(p,ath[L]);return d>=.5?0:d>=.25?1:d>=.1?2:3},
  now:()=>`Bitcoin is <b>${Math.round((1-A.p[L]/ath[L])*100)}% below</b> its record close of ${usd(ath[L])}.`},
 gauge:{b:'Cycle Gauge',z:['Very cold to cold, 25 or less','Cool, 26–50','Warm, 51–75','Hot, above 75'],f:i=>q(A.g[i]),w:null,
  now:()=>`The Cycle Gauge reads <b>${Math.round(A.g[L])} out of 100</b>. It blends valuation, trend, miners, sentiment, leverage and liquidity.`}};
for(const k in LENS){const l=LENS[k];l.c=A.p.map((_,i)=>i<Y0?null:l.f(i));l.today=l.c[L]}
const H={91:['3 mo','3 months'],182:['6 mo','6 months'],365:['1 yr','a year'],730:['2 yr','two years']};
let lens='cost',h=365;
const med=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return n?(n%2?s[n>>1]:(s[n/2-1]+s[n/2])/2):null};
const runs=(l,z)=>{const c=l.c,o=[];let last=-999;for(let i=Y0-90;i<Y0;i++)if(l.f(i)===z)last=i;for(let i=Y0;i<N;i++)if(c[i]===z){if(i-last>90)o.push({i,n:0});last=i;if(!o.length)continue;o[o.length-1].n++;o[o.length-1].e=i}return o};
const calc=(c,z,h)=>{const r=[],d=[],a=[];for(let i=Y0;i<N;i++){if(z!=null&&c[i]!==z)continue;if(i+h<N)r.push(A.p[i+h]/A.p[i]-1);
 if(i+90<N){let m=1e9;for(let k=i+1;k<=i+90;k++)m=Math.min(m,A.p[k]);d.push(m<=A.p[i]*.8)}
 if(i+730<N)a.push(ath[i+730]>ath[i])}
 const s=r.slice().sort((x,y)=>x-y),f=x=>x.length?x.filter(Boolean).length/x.length:null;return{n:r.length,up:f(r.map(x=>x>0)),med:med(r),lo:s[0],hi:s[s.length-1],drop:f(d),ath:f(a)}};
const memo={},C=(l,z,h)=>memo[l+z+h]??=calc(l?LENS[l].c:null,z,h);
const P=v=>v==null?'–':Math.round(v*100)+'%';
let E=[],hov=null;
function chart(an){const s=$('ch'),W=s.clientWidth,Ht=s.clientHeight;if(!W)return;const R=W<600?98:120,x=t=>44+(W-44-R)*t/h;
 const ps=E.map(e=>({e,now:e===E[E.length-1]&&L-e.e<90,a:A.p.slice(e.i,Math.min(N,e.i+h+1)).map(v=>v/A.p[e.i])}));
 let lo=.8,hi=1.3;ps.forEach(p=>p.a.forEach(v=>{lo=Math.min(lo,v);hi=Math.max(hi,v)}));const ly=Math.log(lo*.93),hy=Math.log(hi*1.07),y=v=>12+(Ht-44)*(1-(Math.log(v)-ly)/(hy-ly));
 let o='',pv=1e9;for(const v of[.25,.5,.75,1,1.5,2,3,5,10,20,40,80])if(v>=lo*.93&&v<=hi*1.07&&(v===1||(pv-y(v)>24&&Math.abs(y(v)-y(1))>20))){pv=y(v);o+=`<line x1="44" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="${v===1?'z':'g'}"/><text x="38" y="${y(v)+4}" text-anchor="end">${v}×</text>`}
 const mo=Math.round(h/30.4),st=mo<=3?1:mo<=6?2:mo<=12?(W<600?4:3):6;for(let m=0;m<=mo;m+=st)o+=`<text x="${x(Math.min(h,m*30.4))}" y="${Ht-8}" text-anchor="${m?'middle':'start'}">${m?m+' mo':'Start'}</text>`;
 const lb=[];ps.sort((a,b)=>a.now-b.now).forEach(p=>{const v=p.a[p.a.length-1],k=p.now?'n':p.a.length<=h?'m':v>=1?'u':'d',stp=Math.max(1,Math.floor(p.a.length/400));
  o+=`<path pathLength="1" class="${k}${an?' dr':''}" d="M${p.a.map((v,t)=>t%stp&&t<p.a.length-1?'':x(t).toFixed(1)+' '+y(v).toFixed(1)).filter(Boolean).join('L')}"/>`;
  lb.push({k,x:x(p.a.length-1)+8,y:y(v)+4,t:p.now?'Now':day(p.e.i).getUTCFullYear()+' '+(p.a.length<=h?'so far':pct(v-1)),now:p.now})});
 const e=lb.filter(l=>l.x>W-R-30).sort((a,b)=>a.y-b.y);for(let i=1;i<e.length;i++)e[i].y=Math.max(e[i].y,e[i-1].y+17);const ov=e.length?e[e.length-1].y-(Ht-30):0;if(ov>0)for(let i=e.length-1,m=Ht-30;i>=0;i--,m-=17)e[i].y=Math.min(e[i].y,m);
 lb.forEach(l=>o+=`<text x="${l.x}" y="${l.y}" class="${l.k}"${l.now?' style="font-size:15px;font-weight:800;paint-order:stroke;stroke:var(--bg);stroke-width:5px"':''}>${l.t}</text>`);
 if(hov!=null)o+=`<line x1="${x(hov)}" x2="${x(hov)}" y1="8" y2="${Ht-28}" class="z"/>`;s.innerHTML=o;s._={x0:44,w:W-44-R,W,ps}}
function tip(){const t=$('tip'),g=$('ch')._;t.hidden=hov==null;if(hov==null)return;t.innerHTML='<b>'+(hov<61?`Day ${hov}`:`${(hov/30.4).toFixed(1)} months in`)+'</b>'+g.ps.filter(p=>p.a[hov]!=null).sort((a,b)=>b.a[hov]-a.a[hov]).map(p=>`${p.now?'Now':MY(p.e.i)}: ${pct(p.a[hov]-1)}`).join('<br>');const px=g.x0+g.w*hov/h;t.style.left=Math.max(0,px>g.W/2?px-t.offsetWidth-14:px+14)+'px'}
function what(){const s=$('sl'),l=LENS[lens],on=!!l.w,p=on?Math.round(20000*Math.pow(10,s.value/1000)/100)*100:A.p[L],z=on?l.w(p):l.today,c=C(lens,z,h);$('wp').textContent=usd(p);
 $('zn').innerHTML=l.z.map((t,i)=>`<span class="${i===z?'on':''}">${t}</span>`).join('');$('wb').textContent=P(c.up);const r=runs(l,z).filter(e=>e.i+h<N).length;$('wt').innerHTML=c.n?`of days in this zone were higher ${H[h][1]} later. Typical change: ${pct(c.med)}, across ${r} separate stretch${r===1?'':'es'}.`:'No finished results in this zone yet.'}
function show(an){const l=LENS[lens],z=l.today,c=C(lens,z,h),a=C('',null,h);E=runs(l,z);const live=L-E[E.length-1].e<90,done=E.filter(e=>e.i+h<N),up=done.filter(e=>A.p[e.i+h]>A.p[e.i]).length;
 for(const b of $('lens').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.k===lens);for(const b of $('hor').querySelectorAll('button'))b.setAttribute('aria-pressed',+b.dataset.k===h);
 $('now').innerHTML=l.now();$('eps').innerHTML=`Since 2013 it has entered this zone <b>${E.length-(live?1:0)} times before</b>${live?`. This time it began in ${MY(E[E.length-1].i)}`:''}.`;
 $('pc').textContent=P(c.up);$('ptxt').textContent=`of days like today, bitcoin was higher ${H[h][1]} later.`;$('b1').style.width=P(c.up);$('b2').style.width=P(a.up);$('n1').textContent=P(c.up);$('n2').textContent=P(a.up);
 $('ct').textContent=`Buying on day one paid off ${up} of ${done.length} times`;$('cs').textContent=`Each line starts at 1× on the first day of a stretch and runs ${H[h][1]}. Green finished higher, red finished lower${live?', and orange is where we are now':''}. The ${P(c.up)} above counts every day in the zone, including later days, which were often cheaper.`;
 const g=(b,t,n)=>`<div><b>${b}</b><p>${t}</p><p class="note">${n}</p></div>`;
 $('og').innerHTML=g(pct(c.med),`Typical change after ${H[h][1]}`,`Any day: ${pct(a.med)}`)+g(pct(c.lo),`Worst result after ${H[h][1]}`,`Best: ${pct(c.hi)}`)+g(P(c.drop),'of days fell another 20% within 90 days',`Any day: ${P(a.drop)}`)+g(P(c.ath),'of days led to a new all-time high within two years',`Any day: ${P(a.ath)}`);
 const mx=Math.max(...done.map(e=>Math.abs(A.p[e.i+h]/A.p[e.i]-1)));$('sh').textContent='Every time it looked like this';
 $('st').innerHTML=E.map(e=>{const ok=e.i+h<N,ds=[];for(let i=e.i;i<=e.e;i++)if(l.c[i]===z&&i+h<N)ds.push(A.p[i+h]>A.p[i]);const sh=ds.length?ds.filter(Boolean).length/ds.length:null,v=ok?A.p[e.i+h]/A.p[e.i]-1:A.p[L]/A.p[e.i]-1,k=v>=0?'u':'d';return`<div class="st"><b>${MY(e.i)}</b><span>${usd(A.p[e.i])}</span><div class="br">${ok?`<i class="${k}" style="width:${Math.max(1,Math.sqrt(Math.abs(v)/mx)*62)}%"></i><span class="${k}">${pct(v)}</span>`:`<span class="p">${pct(v)} so far</span>`}</div><em>${sh==null?'Too recent to score':`${P(sh)} of its ${e.n} day${e.n===1?' was':'s were'} higher ${H[h][1]} later`}</em></div>`}).join('');
 document.querySelector('.wn .wi').hidden=!l.w;what();hov=null;$('tip').hidden=true;chart(an)}
$('lens').insertAdjacentHTML('beforeend',Object.keys(LENS).map(k=>`<button data-k="${k}">${LENS[k].b}</button>`).join(''));$('hor').insertAdjacentHTML('beforeend',Object.keys(H).map(k=>`<button data-k="${k}">${H[k][0]}</button>`).join(''));
const home=()=>$('sl').value=Math.log10(A.p[L]/20000)*1000;home();
$('lens').onclick=e=>{const b=e.target.closest('button');if(b){lens=b.dataset.k;show(1)}};$('hor').onclick=e=>{const b=e.target.closest('button');if(b){h=+b.dataset.k;show(1)}};
$('sl').oninput=what;$('rs').onclick=()=>{home();what()};
const mv=e=>{const g=$('ch')._,r=$('ch').getBoundingClientRect(),t=Math.round((e.clientX-r.left-g.x0)/g.w*h);hov=t<0||t>h?null:t;chart();tip()};$('ch').addEventListener('pointermove',mv);$('ch').addEventListener('pointerdown',mv);$('ch').addEventListener('pointerleave',()=>{hov=null;chart();tip()});
const boot=()=>{show(1);let w0=$('ch').clientWidth;const ro=new ResizeObserver(()=>{if($('ch').clientWidth!==w0){w0=$('ch').clientWidth;chart()}});ro.observe($('ch'))};
boot();$('asof').textContent=day(L).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
}).catch(()=>{const s=document.getElementById('wn-cs');if(s)s.textContent='The price history didn’t load. Please refresh the page.'});
