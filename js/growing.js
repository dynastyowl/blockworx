// Bitcoin is growing up. Data: data/growing.json (scripts/build_growing.py).
fetch('/data/growing.json').then(r=>{if(!r.ok)throw r.status;return r.json()}).then(A=>{
const $=i=>document.getElementById('gu-'+i),P=A.p,N=P.length,D0=Date.parse(A.start+'T00:00:00Z'),dt=i=>new Date(D0+i*864e5),nice=i=>dt(i).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}),usd=v=>'$'+Math.round(v).toLocaleString('en-US'),ix=s=>Math.round((Date.parse(s+'T00:00:00Z')-D0)/864e5);
const CY=A.cycles.slice(-4),COL=['var(--c0)','var(--c1)','var(--c2)','var(--or)'],root=document.querySelector('.gu'),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
if(!still&&window.IntersectionObserver){root.classList.add('gu-js');const io=new IntersectionObserver(e=>e.forEach(x=>{if(x.isIntersecting){x.target.classList.add('gu-in');io.unobserve(x.target)}}),{threshold:.3});root.querySelectorAll('[data-in]').forEach(x=>io.observe(x))}
// seismograph: one spike per day
const R=P.map((v,i)=>i?v/P[i-1]-1:0),y0=dt(0).getUTCFullYear(),yL=dt(N-1).getUTCFullYear(),yN=dt(N-1).getUTCMonth()<6?yL-1:yL,big={};R.forEach((r,i)=>{const y=dt(i).getUTCFullYear();if(Math.abs(r)>=.1)big[y]=(big[y]||0)+1});
let hv=null,pr=still?1:0,sw=-1,vis=false,bk=null;const cv=$('seis');
// spikes are grouped to screen columns once, then lit by a slow sweep and by the cursor
function cols(w){const n=Math.ceil(w/1.6),o=[];for(let b=0;b<n;b++){let hi=0,lo=0;for(let i=Math.floor(b/n*N);i<Math.floor((b+1)/n*N)||i===Math.floor(b/n*N);i++){hi=Math.max(hi,R[i]);lo=Math.min(lo,R[i])}o.push([hi,lo])}return o}
function seis(){const g=cv.getContext('2d'),w=cv.clientWidth,h=cv.clientHeight,d=Math.min(2,devicePixelRatio||1);if(!w)return;if(cv.width!==Math.round(w*d)||!bk){cv.width=Math.round(w*d);cv.height=h*d;bk=cols(w)}g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);const m=h/2,n=bk.length,s=v=>Math.min(1,Math.abs(v)/.3)*(m-4),hx=hv==null?null:hv/N*n;
 for(let b=0;b<n*pr;b++){const[hi,lo]=bk[b],k=Math.min(1,Math.max(hi,-lo)/.13),z=hx==null?(b-sw*n)/(n*.035):(b-hx)/(n*.03),f=Math.exp(-z*z),q=Math.min(1,k+f*.8),e=f*.55;
  g.fillStyle=`rgb(${Math.round((110+137*q)+(255-247)*e)},${Math.round((82+65*q)+(225-147)*e)},${Math.round((52-26*q)+(170-26)*e)})`;g.fillRect(b*w/n,m-s(hi)-.5,Math.max(1,w/n-.3),s(hi)+s(lo)+1)}
 if(hx!=null){g.fillStyle='#fff';g.fillRect(hv/N*w-.75,0,1.5,h)}}
const read=()=>{if(hv==null){$('day').innerHTML='Drag across to see any day';$('cnt').innerHTML=`Days that moved 10% or more: <b>${big[2013]||0}</b> in 2013, <b>${big[yN]||0}</b> in ${yN}`}else{const y=dt(hv).getUTCFullYear();$('day').innerHTML=`${nice(hv)}: <b>${R[hv]>=0?'+':'−'}${Math.abs(R[hv]*100).toFixed(1)}%</b>`;$('cnt').innerHTML=`10%+ days in ${y}: <b>${big[y]||0}</b>`}};
const mv=e=>{const r=cv.getBoundingClientRect();hv=Math.max(1,Math.min(N-1,Math.round((e.clientX-r.left)/r.width*N)));read();seis()};cv.addEventListener('pointermove',mv);cv.addEventListener('pointerdown',mv);cv.addEventListener('pointerleave',()=>{hv=null;read();seis()});read();
if(!still){let t0=null,last=0;const st=t=>{if(!vis)return;requestAnimationFrame(st);if(t-last<32)return;last=t;t0??=t;const e=t-t0;pr=Math.min(1,e/2000);sw=e<2000?pr:((e-2000)%9000)/9000*1.3-.15;seis()};new IntersectionObserver(e=>{const v=e[e.length-1].isIntersecting;if(v&&!vis){vis=true;requestAnimationFrame(st)}vis=v}).observe(cv)}else seis();
$('yrs').innerHTML=(innerWidth<700?[y0,2016,2021,yL]:[y0,2014,2017,2020,2023,yL]).map(y=>`<span>${y}</span>`).join('');
// bars
const mx=k=>Math.max(...CY.map(c=>c[k])),slot=[...root.querySelectorAll('.gu-v')],bars=(n,f,k)=>{slot[n].innerHTML=CY.map((x,i)=>`<div><b>${f(x)}</b><i style="--h:${x[k]/mx(k)*74}%;--n:${i};--f:${i===3?'var(--or)':'var(--c1)'}"></i>${x.y}</div>`).join('')};
bars(0,c=>'−'+Math.round(c.dd)+'%','dd');bars(1,c=>c.mv.toFixed(1)+'×','mv');bars(2,c=>c.cap>=1000?'$'+(c.cap/1000).toFixed(1)+'T':'$'+Math.round(c.cap)+'B','cap');
CY.forEach((c,i)=>$('k').children[i].innerHTML=`<span>${c.y} cycle</span><b>${usd(c.up*1000)}</b><small>then fell to ${usd(c.up*1000*(1-c.dd/100))} at the low${i===3&&A.open?' so far':''}</small>`);
// overlay
let mode='fall',hx=null;const lines=()=>CY.map((c,i)=>{const a=ix(mode==='fall'?c.top:c.low0),b=mode==='fall'?(i<3?Math.min(N-1,ix(CY[i+1].low0)+120):A.open?N-1:Math.min(N-1,ix(c.low1)+120)):ix(c.top);return{c,i,v:P.slice(a,b+1).map(x=>x/P[a])}});
function ov(){const s=$('ov'),W=s.clientWidth,H=s.clientHeight;if(!W)return;const L=lines(),fall=mode==='fall',M=fall?540:Math.max(...L.map(l=>l.v.length)),r=W<600?66:92,x=t=>46+(W-46-r)*t/M,lo=fall?.1:.8,hi=fall?1.03:700,y=v=>fall?14+(H-46)*(1-(v-lo)/(hi-lo)):14+(H-46)*(1-Math.log(v/lo)/Math.log(hi/lo));
 let o='';for(const v of fall?[1,.8,.6,.4,.2]:[1,3,10,30,100,300])o+=`<line x1="46" x2="${W-r}" y1="${y(v)}" y2="${y(v)}" class="${v===1?'z':'g'}"/><text x="40" y="${y(v)+4}" text-anchor="end">${fall?(v===1?'Peak':'−'+Math.round((1-v)*100)+'%'):v+'×'}</text>`;
 for(let m=0;m*30.4<=M;m+=fall?(W<600?6:3):(W<600?12:6))o+=`<text x="${x(m*30.4)}" y="${H-8}" text-anchor="${m?'middle':'start'}">${m?m+' mo':'Start'}</text>`;
 const lb=[];for(const l of L){const v=l.v.slice(0,M+1),n=v.length-1,k=Math.max(1,Math.floor(n/300));o+=`<path style="stroke:${COL[l.i]};stroke-width:${l.i===3?5:2.4}" d="M${v.map((q,t)=>t%k&&t<n?'':x(t).toFixed(1)+' '+y(q).toFixed(1)).filter(Boolean).join('L')}"/>`;lb.push({t:l.c.y,i:l.i,x:x(n)+8,y:y(v[n])+4})}
 const e=lb.sort((a,b)=>a.y-b.y);for(let i=1;i<e.length;i++)if(Math.abs(e[i].x-e[i-1].x)<44&&e[i].y-e[i-1].y<17)e[i].y=e[i-1].y+17;
 e.forEach(l=>o+=`<text x="${l.x}" y="${l.y}" style="font-size:15px;font-weight:800;fill:${l.i===3?'var(--orD)':'var(--ink)'};paint-order:stroke;stroke:var(--card);stroke-width:4px">${l.t}</text>`);
 if(hx!=null)o+=`<line x1="${x(hx)}" x2="${x(hx)}" y1="8" y2="${H-28}" class="z"/>`;s.innerHTML=o;s._={M,r,W,L};
 const t=$('tip');t.hidden=hx==null;if(hx!=null){t.innerHTML=`<b>${(hx/30.4).toFixed(1)} months in</b>`+L.filter(l=>l.v[hx]!=null).map(l=>`${l.c.y}: ${fall?'−'+Math.max(0,Math.round((1-l.v[hx])*100))+'%':l.v[hx].toFixed(1)+'×'}`).join('<br>');const px=x(hx);t.style.left=Math.max(0,px>W/2?px-t.offsetWidth-14:px+14)+'px'}}
const om=e=>{const s=$('ov'),q=s._,r=s.getBoundingClientRect(),t=Math.round((e.clientX-r.left-46)/(q.W-46-q.r)*q.M);hx=t<0||t>q.M?null:t;ov()};$('ov').addEventListener('pointermove',om);$('ov').addEventListener('pointerdown',om);$('ov').addEventListener('pointerleave',()=>{hx=null;ov()});
const set=k=>{mode=k;hx=null;for(const b of $('tg').children)b.setAttribute('aria-pressed',b.dataset.k===k);$('ct').textContent=k==='fall'?(CY[3].dd<CY[2].dd?'The falls are getting shallower':'How each fall compares'):'The climbs are getting smaller';$('cs').textContent=k==='fall'?'Each line starts on the day a cycle peaked and follows it past the low.':'Each line runs from a cycle’s lowest close to its highest. The scale is stretched so all four fit.';ov()};$('tg').onclick=e=>{const b=e.target.closest('button');if(b)set(b.dataset.k)};
// volatility
const V=A.vol,first=V[0],last=V[V.length-1],calm=V.reduce((a,b)=>b.b<a.b?b:a);$('vt').textContent=`Swings are less than ${last.b/first.b<1/3?'a third':'half'} of what they were`;
$('vs').innerHTML=`Bitcoin’s yearly volatility fell from ${first.b}% in ${first.y} to ${last.b}% in ${last.y}. It isn’t a straight line: ${calm.y} was the calmest year yet at ${calm.b}%, and bitcoin is still about ${(last.b/last.n).toFixed(1)} times as volatile as the Nasdaq.`;
function vol(){const s=$('vol'),W=s.clientWidth,H=s.clientHeight;if(!W)return;const r=70,x=i=>40+(W-40-r)*i/(V.length-1),mxv=Math.max(...V.map(v=>v.b))*1.05,y=v=>14+(H-46)*(1-v/mxv);let o='';for(let v=0;v<=mxv;v+=50)o+=`<line x1="40" x2="${W-r}" y1="${y(v)}" y2="${y(v)}" class="g"/><text x="34" y="${y(v)+4}" text-anchor="end">${v}%</text>`;
 V.forEach((v,i)=>{if((V.length-1-i)%(W<600?4:3)===0)o+=`<text x="${x(i)}" y="${H-8}" text-anchor="middle">${v.y}</text>`});
 const ln=(k,c,w,t)=>{const q=V.map((v,i)=>[i,v[k]]).filter(z=>z[1]!=null),e=q[q.length-1];o+=`<path style="stroke:${c};stroke-width:${w}" d="M${q.map(z=>x(z[0]).toFixed(1)+' '+y(z[1]).toFixed(1)).join('L')}"/>`;return{t,c,y:y(e[1])+4,x:x(e[0])+9}};
 const l=[ln('n','var(--c2)',2.4,'Nasdaq'),ln('g','var(--c0)',2.4,'Gold'),ln('b','var(--or)',5,'Bitcoin')].sort((a,b)=>a.y-b.y);for(let i=1;i<3;i++)l[i].y=Math.max(l[i].y,l[i-1].y+17);l.forEach(z=>o+=`<text x="${z.x}" y="${z.y}" style="font-weight:800;fill:${z.t==='Bitcoin'?'var(--orD)':'var(--ink)'}">${z.t}</text>`);s.innerHTML=o}
// keep the claims true if the data ever stops supporting them
const tame=CY[3].dd<CY[2].dd;if(A.open)$('so').textContent=` The ${CY[3].y} crash is measured to the lowest close so far.`;
if(!tame){$('ld').textContent='Crashes shrank for three cycles, but this one fell as far as the last. Below is every day since 2011: the taller the spike, the wilder the day.';$('bt').textContent='Bigger, but the crashes stopped shrinking'}
if(!A.open||!tame)$('x').hidden=true;
$('brk').textContent=usd(P[ix(CY[3].top)]*(1-CY[2].dd/100));
$('asof').textContent=dt(N-1).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
const all=()=>{bk=null;seis();ov();vol()};set('fall');all();let w0=root.clientWidth;const ro=new ResizeObserver(()=>{if(root.clientWidth!==w0){w0=root.clientWidth;all()}});ro.observe(root);
}).catch(e=>{console.error(e);const s=document.getElementById('gu-day');if(s)s.textContent='The price history didn’t load. Please refresh the page.'});
