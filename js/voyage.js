/* One Piece and bitcoin (one-piece-and-bitcoin.html): the fleet you can sink, the flag and the graded parallels (P). */
{
const P=[
["Nobody owns the sea",3,"Pirates sail where they like. The World Government claims authority over the world, but can’t make the sea obey.","No company, country or founder runs the network. Anyone with a computer can join, and nobody can sign for everyone."],
["A record the powerful can’t erase",3,"The Poneglyphs are stone blocks nobody has been able to break. They keep a history the World Government has banned.","Each block locks in the one before it. Changing old history means redoing the work and outrunning every honest miner."],
["A crew that joins by choice",3,"Thousands of fighters offer to serve under Luffy. He turns down being their boss, and they follow him anyway.","Nobody is ordered to run a node. Each one checks the rules for itself, and can refuse a change it doesn’t like."],
["Tribute to the people on top",2,"Member nations pay a heavy tribute to the Celestial Dragons. Countries that can’t pay lose their protection.","New money can quietly shrink what savers hold. Bitcoin’s supply stops at 21 million. Its price still swings hard, so it isn’t a smooth escape."],
["One message starts an era",2,"Gol D. Roger’s last words send the whole world out to sea. He’s gone before the age he started begins.","Satoshi posted nine pages, launched the network and left. Roger promised treasure, though. Satoshi only described a system."],
["An empty throne",2,"The World Government keeps an empty throne to show that no single person rules.","Bitcoin has no throne to sit on. Large miners, developers and big holders have a voice, but none can rewrite the rules alone.","Someone does sit on it. Imu rules the world in secret, which is the case for rules you can check yourself over promises you’re asked to trust."]];
const L=["","Stretch","Fits in part","Strong fit"];
document.getElementById("vy-gr").innerHTML=P.map(p=>`<li><h3>${p[0]}</h3><div><small>In One Piece</small>${p[2]}${p[4]?`<details><summary>Show the big spoiler</summary>${p[4]}</details>`:""}</div><div><small>In bitcoin</small>${p[3]}</div><div class="vy-ft"><i aria-hidden="true">${[1,2,3].map(k=>`<u class="${k<=p[1]?"vy-on":""}"></u>`).join("")}</i>${L[p[1]]}</div></li>`).join("");

const bone=a=>`<g transform="rotate(${a} 150 120)"><path d="M48 120H250" stroke="#fff3df" stroke-width="13"/><circle cx="44" cy="111" r="11"/><circle cx="44" cy="129" r="11"/><path d="M${a>0?"222 126v20h10v-9h8v9h10v-20":"222 114v-20h10v9h8v-9h10v20"}z"/><circle cx="252" cy="120" r="6.5"/></g>`;
const art=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 300 200"><path fill="#121115" d="M0 0h300v200H0z"/><g fill="#fff3df">${bone(27)}${bone(-27)}</g><g transform="translate(150 96) scale(.84) translate(-150 -96)"><g fill="#fff3df"><path stroke="#121115" stroke-width="9" paint-order="stroke" d="M150 20L201 48Q207 52 207 60V104Q207 112 200 117L182 128V150Q182 157 175 157H125Q118 157 118 150V128L100 117Q93 112 93 104V60Q93 52 99 48Z"/></g><path fill="#121115" d="M110 88l28 9v12l-12 7-16-9zM190 88l-28 9v12l12 7 16-9zM150 114l8 14h-16zM133 139h4v18h-4zM148 139h4v18h-4zM163 139h4v18h-4z"/><path fill="none" stroke="#f7931a" stroke-width="6.5" stroke-linejoin="round" d="M142 44V80M136 44H153a8.5 8.5 0 0 1 0 17H142M153 61h2a9.500 9.500 0 0 1 0 19H136M147 36v8M155 36v8M147 80v8M155 80v8"/></g></svg>`;
const FI=new Image();let fok=false;
function wave(g,X,Y,w,h,T){if(!fok)return;X=Math.round(X);w=Math.round(w);const q=w>200?2:1;for(let k=0;k<w;k+=q){const u=k/w,z=Math.min(q,w-k),a=u*7-T*2.6,e=Math.min(1,u*2.2),y=Y+Math.sin(a)*h*.07*e,v=Math.cos(a)*e;g.drawImage(FI,u*900,0,z/w*900,600,X+k,y,z,h);g.fillStyle=v>0?`rgba(0,0,0,${.26*v})`:`rgba(255,255,255,${-.12*v})`;g.fillRect(X+k,y,z,h)}}
const $=i=>document.getElementById("vy-"+i),c=$("sea"),sea=c.getContext("2d"),he=$("he"),still=matchMedia("(prefers-reduced-motion:reduce)").matches;
const N=32,B=7;let x=sea,W=0,H=0,hz=0,bot=0,run=true,last=0;
let sd=11;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;
const cnt=[7,7,6,5,4,2,1],S=[];
cnt.forEach((m,b)=>{for(let k=0;k<m;k++)S.push({b,u:b==6?.7:(k+.5+(R()-.5)*.55)/m,p:R()*6.3,up:true,t:0,x:0,y:0,s:0})});
const mix=(a,b,t)=>"rgb("+a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join()+")";
function size(){const r=he.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);W=r.width;H=r.height;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0);
 const t=$("tx").getBoundingClientRect();bot=H-he.querySelector(".vy-pn").offsetHeight;hz=Math.min(t.bottom-r.top+46,bot-190);draw(last)}
const by=b=>hz+(bot-hz)*Math.pow((b+.35)/B,1.35);
function cube(X,Y,r){const q=(a,f)=>{x.fillStyle=f;x.beginPath();a.forEach((v,i)=>x[i?"lineTo":"moveTo"](X+v[0]*r,Y+v[1]*r));x.fill()};
 q([[0,-1],[.87,-.5],[0,0],[-.87,-.5]],"#fff3df");q([[-.87,-.5],[0,0],[0,1],[-.87,.5]],"#5a2a0c");q([[.87,-.5],[0,0],[0,1],[.87,.5]],"#8a430f")}
function sail(X,top,w,h,f,g){x.beginPath();x.moveTo(X-w*.44,top);x.lineTo(X+w*.44,top);x.quadraticCurveTo(X+w*.66,top+h*.55,X+w*.5,top+h);x.quadraticCurveTo(X,top+h*.86,X-w*.5,top+h);x.quadraticCurveTo(X-w*.3,top+h*.5,X-w*.44,top);x.fillStyle=f;x.fill();
 x.save();x.clip();x.fillStyle=g;x.beginPath();x.moveTo(X-w*.6,top);x.lineTo(X-w*.16,top);x.quadraticCurveTo(X+w*.02,top+h*.5,X-w*.14,top+h);x.lineTo(X-w*.6,top+h);x.fill();x.restore()}
function ship(o,T){const s=o.s,far=1-o.b/(B-1);if(o.t>=1)return;x.save();x.globalAlpha=Math.min(1,(1-o.t)*2.2);
 x.translate(o.x,o.y+Math.sin(T*1.1+o.p)*s*.03+o.t*s*.95);x.rotate(Math.sin(T*.8+o.p)*.03+o.t*.55);
 const hull=mix([58,30,34],[150,80,68],far*.75),lite=mix([104,56,44],[186,108,80],far*.75),F=mix([247,147,26],[250,176,104],far*.6),G=mix([196,98,14],[226,138,76],far*.6);
 x.fillStyle=hull;x.fillRect(-s*.02,-s*1.12,s*.04,s);x.fillRect(s*.3,-s*.86,s*.03,s*.7);x.fillRect(-s*.36,-s*.84,s*.03,s*.68);
 sail(s*.315,-s*.8,s*.3,s*.42,F,G);sail(-s*.345,-s*.78,s*.28,s*.4,F,G);sail(0,-s*1.05,s*.5,s*.3,F,G);sail(0,-s*.72,s*.62,s*.46,F,G);
 if(o.b>4){x.fillStyle=hull;x.fillRect(-s*.02,-s*1.4,s*.04,s*.36);wave(x,s*.02,-s*1.39,s*.4,s*.265,T+o.p)}
 if(s>46)cube(s*.06,-s*.5,s*.11);
 x.beginPath();x.moveTo(-s*.62,-s*.3);x.lineTo(-s*.4,-s*.28);x.lineTo(-s*.36,-s*.17);x.lineTo(s*.42,-s*.17);x.lineTo(s*.72,-s*.34);x.quadraticCurveTo(s*.62,s*.06,s*.36,s*.2);x.lineTo(-s*.42,s*.2);x.quadraticCurveTo(-s*.6,0,-s*.62,-s*.3);x.fillStyle=hull;x.fill();
 x.save();x.clip();x.fillStyle=lite;x.fillRect(-s*.1,-s*.4,s,s*.36);if(s>34){x.strokeStyle=hull;x.lineWidth=Math.max(1,s*.014);for(let r=0;r<3;r++){const yy=-s*.17+r*s*.13;x.beginPath();x.moveTo(-s,yy);x.lineTo(s,yy);for(let k=-5;k<7;k++){const X=(k+(r%2)*.5)*s*.15;x.moveTo(X,yy);x.lineTo(X,yy+s*.13)}x.stroke()}}x.restore();x.restore()}
function draw(T){if(!W)return;last=T;x.clearRect(0,0,W,H);
 const sx=W*.72,sr=W<760?34:Math.min(W*.13,92);x.fillStyle="#ffdf9e";x.beginPath();x.arc(sx,hz-sr*.15,sr,0,7);x.fill();
 x.fillStyle="#c9694a";[[.05,.3,26],[.42,.24,16],[.93,.26,34]].forEach(([u,w,h])=>{x.beginPath();x.moveTo((u-w/2)*W,hz+6);x.quadraticCurveTo((u-w*.2)*W,hz-h,(u-.02)*W,hz-h*.8);x.quadraticCurveTo((u+w*.2)*W,hz-h*1.3,(u+w/2)*W,hz+6);x.fill()});
 x.fillStyle="#e39a5c";x.fillRect(0,hz,W,H-hz);
 x.fillStyle="#ffe3a8";for(let k=0;k<7;k++){const w=sr*(1.7-k*.17)*(1+.12*Math.sin(T*1.4+k));x.fillRect(sx-w/2,hz+3+k*5,w,2)}
 const k=Math.min(1.1,Math.max(.7,W/1100));
 for(let b=0;b<B;b++){const y=by(b),f=b/(B-1),a=2+f*9,l=34+f*120;
  S.forEach(o=>{if(o.b!=b)return;o.s=(20+Math.pow(f,1.5)*150)*k;o.x=W*o.u+Math.sin(T*.12+o.p)*W*.012;o.y=y;ship(o,T)});
  x.beginPath();x.moveTo(-12,H+9);for(let X=-12;X<=W+12;X+=12)x.lineTo(X,y+a*Math.sin(X/l+T*(.5+f*.4)+b*2)+a*.4*Math.sin(X/l*2.3-T*.6));x.lineTo(W+12,H+9);x.closePath();
  x.fillStyle=f<.4?mix([196,112,84],[74,82,98],f/.4):mix([74,82,98],[10,42,54],(f-.4)/.6);x.fill();x.strokeStyle=mix([246,186,128],[74,132,142],f);x.lineWidth=1+f*1.5;x.stroke()}}
const up=()=>S.filter(o=>o.up);
function say(m){const n=up().length;$("n").textContent=n+" of "+N;$("one").disabled=$("half").disabled=!n;$("re").textContent=n?"Rebuild":"Start over";$("re").disabled=n==N;
 $("say").textContent=m||(n==0?"That’s what it takes to erase the record: every copy, everywhere, at once.":n==1?"One ship left, and the record is still complete. It can copy itself to a whole new fleet.":n==N?"Every ship holds a complete copy. There’s no flagship to go after.":"Nothing is lost. The ships still afloat each hold the full record.")}
function sink(a){a.forEach(o=>o.up=false);if(still){S.forEach(o=>o.t=o.up?0:1);draw(0)}say()}
$("one").onclick=()=>{const a=up();sink([a[Math.floor(Math.random()*a.length)]])};
$("half").onclick=()=>{const a=up().sort(()=>Math.random()-.5);sink(a.slice(0,Math.ceil(a.length/2)))};
$("re").onclick=()=>{const z=!up().length;S.forEach(o=>o.up=true);if(still){S.forEach(o=>o.t=0);draw(0)}say(z?"":"New ships copied the record from the survivors. No one had to give permission.")};
c.onclick=e=>{const r=c.getBoundingClientRect(),X=e.clientX-r.left,Y=e.clientY-r.top;const h=up().filter(o=>{const s=Math.max(o.s,40);return Math.abs(X-o.x)<s*.65&&Y>o.y-s*1.15&&Y<o.y+s*.25}).sort((a,b)=>b.b-a.b)[0];if(h)sink([h])};
const fc=$("flag"),fx=fc.getContext("2d");let fr=true;
function flag(T){const w=fc.clientWidth,h=fc.clientHeight,d=Math.min(devicePixelRatio||1,2);if(fc.width!=Math.round(w*d)){fc.width=Math.round(w*d);fc.height=Math.round(h*d)}fx.setTransform(d,0,0,d,0,0);fx.clearRect(0,0,w,h);
 const m=Math.max(9,w*.022);fx.fillStyle="#6b3a24";fx.fillRect(w*.03,h*.05,m,h);fx.fillStyle="#3f1f16";fx.fillRect(w*.03,h*.05,m*.4,h);fx.fillStyle="#f7931a";fx.beginPath();fx.arc(w*.03+m/2,h*.05,m*.95,0,7);fx.fill();
 const W2=w*.93-m;wave(fx,w*.03+m,h*.13,W2,W2*2/3,T)}
FI.onload=()=>{fok=true;flag(0);draw(last)};FI.src="data:image/svg+xml,"+encodeURIComponent(art);
const fo=new ResizeObserver(()=>flag(last));fo.observe(fc);const fi=new IntersectionObserver(e=>{fr=e[0].isIntersecting});fi.observe(fc);
let p0=0;function tick(ms){const T=ms/1000,d=Math.min(.05,T-p0);p0=T;if(run){S.forEach(o=>o.t=Math.max(0,Math.min(1,o.t+(o.up?-1:1)*d*.8)));draw(T)}if(fr)flag(T);requestAnimationFrame(tick)}
const ro=new ResizeObserver(size);ro.observe(he);if(document.fonts)document.fonts.ready.then(size);
const io=new IntersectionObserver(e=>{run=e[0].isIntersecting});io.observe(he);
size();say();if(!still)requestAnimationFrame(tick);

/* the navigator's chart: daily closes since 2012 as a sea route (from 2014 on phones, where the early storms would overlap) */
fetch("data/btc-daily.json").then(r=>r.json()).then(d=>{
 const t0=Date.parse(d.start+"T00:00Z"),DAY=864e5,Y0=innerWidth<600?2014:2012,i0=Math.round((Date.UTC(Y0,0,1)-t0)/DAY),all=d.c,A=all.slice(i0),n=A.length,mc=$("map"),g=mc.getContext("2d"),go=$("go"),dt=i=>new Date(t0+(i0+i)*DAY);
 const PK=[],ST=[];let pk=0,lo=null;all.forEach((v,j)=>{const i=j-i0;if(v>=pk){if(lo&&lo.d>=.6&&lo.i>=0)ST.push(lo);pk=v;lo=null}else{const q=1-v/pk;if(!lo||q>lo.d)lo={d:q,i}}if(i>=0)PK[i]=pk});if(lo&&lo.d>=.6&&lo.i>=0)ST.push(lo);
 const y0=Math.log10(2),y1=Math.log10(4e5),usd=v=>"$"+(v<100?v.toFixed(2):Math.round(v).toLocaleString("en-US"));
 function chart(){const w=mc.clientWidth,h=mc.clientHeight,q=Math.min(devicePixelRatio||1,2),sm=w<600,L=sm?54:64,Rr=sm?34:46,T=26,Bt=34;if(!w)return;mc.width=w*q;mc.height=h*q;g.setTransform(q,0,0,q,0,0);
  const X=i=>L+(w-L-Rr)*i/(n-1),Y=v=>h-Bt-(h-T-Bt)*(Math.log10(v)-y0)/(y1-y0),at=Math.round(go.value/1000*(n-1));
  g.fillStyle="#f6e9c9";g.fillRect(0,0,w,h);
  const rx=w-(sm?62:130),ry=h-Bt-(sm?62:95);g.strokeStyle="#c9a86a66";g.lineWidth=1;for(let k=0;k<16;k++){const a=k*Math.PI/8;g.beginPath();g.moveTo(rx,ry);g.lineTo(rx+Math.cos(a)*w*1.5,ry+Math.sin(a)*w*1.5);g.stroke()}
  for(let k=0;k<8;k++){const a=k*Math.PI/4,r=(k%2?.6:1)*(sm?28:50);g.fillStyle=k%2?"#c9a86a":"#a9783a";g.beginPath();g.moveTo(rx+Math.sin(a)*r,ry-Math.cos(a)*r);g.lineTo(rx+Math.sin(a+.4)*r*.25,ry-Math.cos(a+.4)*r*.25);g.lineTo(rx,ry);g.lineTo(rx+Math.sin(a-.4)*r*.25,ry-Math.cos(a-.4)*r*.25);g.fill()}
  g.font="600 13px Inter,sans-serif";g.fillStyle="#5b4324";g.textBaseline="middle";g.textAlign="right";[10,100,1e3,1e4,1e5].forEach(v=>{g.fillText(v<1e3?"$"+v:"$"+v/1e3+"K",L-8,Y(v));g.strokeStyle="#b8935455";g.beginPath();g.moveTo(L,Y(v));g.lineTo(w-Rr,Y(v));g.stroke()});
  g.textAlign="center";for(let y=Y0;y<=dt(n-1).getUTCFullYear();y+=sm?4:2){const i=Math.round((Date.UTC(y,0,1)-t0)/DAY)-i0;if(i<n-60)g.fillText(y,Math.max(X(i),L+14),h-Bt/2)}
  const path=(a,b)=>{g.beginPath();for(let i=a;i<=b;i+=4)g[i==a?"moveTo":"lineTo"](X(i),Y(A[i]));g.lineTo(X(b),Y(A[b]));g.stroke()};g.lineJoin="round";
  g.strokeStyle="#a9783a";g.lineWidth=2;g.setLineDash([3,6]);if(at<n-1)path(at,n-1);g.setLineDash([]);g.strokeStyle="#c2410c";g.lineWidth=3;path(0,at);
  ST.forEach(s=>{const a=s.i<=at,cx=X(s.i),cy=Math.min(Y(A[s.i])+30,h-Bt-26);g.globalAlpha=a?1:.35;g.fillStyle="#34495a";g.beginPath();g.arc(cx-9,cy,8,0,7);g.arc(cx+1,cy-5,10,0,7);g.arc(cx+11,cy,8,0,7);g.fill();g.fillRect(cx-9,cy,20,8);g.fillStyle="#f7931a";g.beginPath();g.moveTo(cx+3,cy+4);g.lineTo(cx-4,cy+14);g.lineTo(cx,cy+14);g.lineTo(cx-2,cy+22);g.lineTo(cx+6,cy+11);g.lineTo(cx+2,cy+11);g.fill();g.fillStyle="#1d1710";g.font="800 14px Archivo,Inter,sans-serif";g.fillText("−"+Math.round(s.d*100)+"%",cx,cy+31);g.globalAlpha=1});
  x=g;ship({s:sm?40:56,b:6,t:0,p:0,x:Math.min(X(at),w-(sm?30:42)),y:Y(A[at])-4},0);x=sea;
  const D=Math.round((1-A[at]/PK[at])*100);$("rd").textContent=dt(at).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"})+": "+usd(A[at])+(D>0?", "+D+"% below its high":", a new high")}
 go.oninput=chart;const mo=new ResizeObserver(chart);mo.observe(mc);if(document.fonts)document.fonts.ready.then(chart);FI.addEventListener("load",chart);chart()
}).catch(()=>{$("rd").textContent="The price history didn’t load. Refresh to try again."});
}
