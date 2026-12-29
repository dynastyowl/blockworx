// Boredom Meter page. Data: data/boredom.json (scripts/boredom.js).
fetch('/data/boredom.json').then(r=>{if(!r.ok)throw r.status;return r.json()}).then(D=>{
const $=i=>document.getElementById('bm-'+i),esc=x=>String(x).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),n=D.m.length,T0=Date.parse(D.start),dt=i=>new Date(T0+i*864e5),fd=(i,o={year:'numeric',month:'short',day:'numeric'})=>dt(i).toLocaleDateString('en-US',{...o,timeZone:'UTC'}),ix=d=>Math.round((Date.parse(d)-T0)/864e5),usd=x=>'$'+Math.round(x).toLocaleString('en-US'),pc=x=>(x>0?'+':x<0?'−':'')+Math.abs(Math.round(x))+'%',zn=v=>v<20?'Wild':v<40?'Restless':v<60?'Normal':v<80?'Quiet':'Bored';
let cur=n-1;const sc=$('scrub');sc.min=59;sc.max=n-1;sc.value=cur;
const PRE=[['Today',n-1],['Calmest: Oct 2022',ix('2022-10-21')],['Feb 2019',ix('2019-02-14')],['Covid crash',ix('2020-03-16')]];
$('pre').innerHTML=PRE.map((p,i)=>`<button data-i="${i}">${p[0]}</button>`).join('');
$('pre').onclick=e=>{const b=e.target.closest('button');if(b){cur=PRE[b.dataset.i][1];sc.value=cur;hero()}};
sc.oninput=()=>{cur=+sc.value;hero()};
function hero(){const v=Math.round(D.m[cur]);$('num').textContent=v;$('zone').textContent=zn(D.m[cur]);$('when').textContent=fd(cur)+', '+usd(D.c[cur]);sc.setAttribute('aria-valuetext',fd(cur)+', meter '+v);
[...$('pre').children].forEach((b,i)=>b.classList.toggle('on',PRE[i][1]===cur));
const s=$('wave'),W=s.clientWidth,H=s.clientHeight,g=W/60;s.setAttribute('viewBox',`0 0 ${W} ${H}`);
if(s.children.length!==60)s.innerHTML='<rect rx="3" />'.repeat(60);
[...s.children].forEach((r,k)=>{const h=Math.max(3,Math.min(20,D.r[cur-59+k])/20*(H-4));r.setAttribute('x',k*g+g*.17);r.setAttribute('width',g*.66);r.setAttribute('y',(H-h)/2);r.setAttribute('height',h);r.setAttribute('opacity',(.35+.65*k/59).toFixed(2))})}
$('parts').innerHTML=D.parts.map(p=>`<div><b>${esc(p[0])}</b><b>${p[1]}</b><u><i style="width:${Math.max(1,p[1])}%"></i></u><span>${esc(p[2])}</span></div>`).join('');
const ic=ok=>`<svg viewBox="0 0 36 36" role="img" aria-label="${ok?'Met':'Not met'}"><circle cx="18" cy="18" r="16" fill="${ok?'var(--or)':'none'}" stroke="${ok?'var(--or)':'var(--mut)'}" stroke-width="2"/>${ok?'<path d="M10 18.5l5.5 5.5L26 13" fill="none" stroke="#141416" stroke-width="3.5"/>':''}</svg>`;
$('ck').innerHTML=D.checks.map(c=>`<div>${ic(c[0])}<b>${esc(c[1])}</b><span>${esc(c[2])}</span></div>`).join('');
$('cnt').textContent=D.checks.filter(c=>c[0]).length+' of 3 conditions met today.';$('asof').textContent=fd(n-1);
const live=D.signals.filter(q=>q.live),col=q=>q.out?'var(--dn)':q.done?'var(--up)':'var(--or)';$('lv').hidden=!D.signals.some(q=>!q.out&&!q.done);
$('live').textContent=live.length?'Live signals since then: '+live.map(q=>fd(ix(q.d))+' at '+usd(q.p)+(q.out?' (closed below its exit)':'')).join('; ')+'.':'Later signals are recorded live. None yet.';
let R='All',geo;const RG={'All':0,'8Y':n-2922,'4Y':n-1461,'1Y':n-366};$('rng').innerHTML=Object.keys(RG).map(k=>`<button>${k}</button>`).join('');$('rng').onclick=e=>{if(e.target.tagName==='BUTTON'){R=e.target.textContent;chart()}};
function chart(){[...$('rng').children].forEach(b=>b.classList.toggle('on',b.textContent===R));const s=$('ch'),W=s.clientWidth,H=s.clientHeight,a=RG[R],l=8,r=W-62,p0=12,p1=H-180,m0=H-145,m1=H-30;s.setAttribute('viewBox',`0 0 ${W} ${H}`);
const seg=D.c.slice(a),lo=Math.log(Math.min(...seg)*.9),hi=Math.log(Math.max(...seg)*1.1),x=i=>l+(i-a)/(n-1-a)*(r-l),y=v=>p1-(Math.log(v)-lo)/(hi-lo)*(p1-p0),ym=v=>m1-v/100*(m1-m0),st=Math.max(1,Math.floor((n-a)/(r-l)/1.5));
let P='',M='';for(let i=a;i<n;i+=st){P+=(P?'L':'M')+x(i).toFixed(1)+' '+y(D.c[i]).toFixed(1);M+=(M?'L':'M')+x(i).toFixed(1)+' '+ym(D.m[i]).toFixed(1)}
let g='';const tx=(X,Y,t,an='start')=>`<text x="${X}" y="${Y}" text-anchor="${an}">${t}</text>`;let last=1e9;
for(const v of[10,30,100,300,1e3,3e3,1e4,2e4,3e4,5e4,7e4,1e5,1.5e5]){if(Math.log(v)>lo&&Math.log(v)<hi&&last-y(v)>24){last=y(v);g+=`<line x1="${l}" x2="${r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/>`+tx(r+8,y(v)+4,v>=1e3?'$'+v/1e3+'k':'$'+v)}}
for(const v of[0,80,100])g+=`<line x1="${l}" x2="${r}" y1="${ym(v)}" y2="${ym(v)}" stroke="${v===80?'var(--or)':'var(--line)'}" ${v===80?'stroke-dasharray="4 4"':''}/>`+(v===100?'':tx(r+8,ym(v)+4,v));
const mo=n-a<500;let lx=-99;for(let i=a;i<n;i++){const d=dt(i);if(d.getUTCDate()===1&&(mo?d.getUTCMonth()%2===0:d.getUTCMonth()===0)&&x(i)-lx>56&&x(i)<r-20){lx=x(i);g+=tx(x(i),H-8,mo?fd(i,{month:'short',year:'2-digit'}):d.getUTCFullYear(),'middle')}}
g+=tx(l,m0-8,'Boredom Meter');
s.innerHTML=g+`<path d="${P}" fill="none" stroke="var(--ink)" stroke-width="1.6"/><path d="${M}L${x(n-1)} ${m1}L${l} ${m1}Z" fill="var(--or)" opacity=".25"/><path d="${M}" fill="none" stroke="var(--or)" stroke-width="1.4"/>`+D.signals.filter(q=>ix(q.d)>=a).map(q=>{const i=ix(q.d);return`<circle cx="${x(i)}" cy="${y(D.c[i])}" r="6" fill="${col(q)}" stroke="var(--bg)" stroke-width="2"/>`}).join('')+`<line id="bm-cur" y1="${p0}" y2="${m1}" stroke="var(--mut)" visibility="hidden"/>`;geo={a,l,r,x,W}}
$('ch').onpointermove=e=>{const b=$('ch').getBoundingClientRect(),q=geo,i=Math.max(q.a,Math.min(n-1,Math.round(q.a+(e.clientX-b.left-q.l)/(q.r-q.l)*(n-1-q.a)))),X=q.x(i),t=$('tip'),c=$('cur');c.setAttribute('x1',X);c.setAttribute('x2',X);c.setAttribute('visibility','visible');t.hidden=false;t.textContent=fd(i)+' · '+usd(D.c[i])+' · meter '+Math.round(D.m[i]);t.style.left=Math.max(0,Math.min(q.W-t.offsetWidth,X-t.offsetWidth/2))+'px'};
$('ch').onpointerleave=()=>{$('tip').hidden=true;$('cur').setAttribute('visibility','hidden')};
new ResizeObserver(()=>{hero();chart()}).observe($('ch'));
}).catch(e=>{console.warn('boredom',e);document.getElementById('bm-num').textContent='–';document.getElementById('bm-when').textContent='The reading could not be loaded. Try again in a minute.'});
