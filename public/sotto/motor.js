/* Sotto, el cerebro: mide, saca hallazgos, elige un consejo y comprueba sus aciertos. Sin interfaz y sin IA.
   Usa las piezas de logica.js (series por músculo, margen, pesos que existen). */
const SEM=7*DIA,T90=[0,6.31,2.92,2.35,2.13,2.02,1.94,1.89,1.86,1.83,1.81],T975=[0,12.7,4.30,3.18,2.78,2.57,2.45,2.36,2.31,2.26,2.23];
const prom=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0,varz=a=>{const m=prom(a);return a.length>1?a.reduce((x,y)=>x+(y-m)**2,0)/(a.length-1):0},desv=a=>Math.sqrt(varz(a)),pct=x=>Math.round(x*1000)/10,tt=(T,n)=>T[Math.max(1,Math.min(10,n))];
const RUIDO=.015; // una marca varía al menos un 1,5 % entre días aunque nada cambie

/* ---- un ejercicio, sesión a sesión ---- */
function puntos(A,h){const W=A.idx||(A.idx=new Map(A.W.map(w=>[w.id,w]))),con=h.ses.filter(s=>s.s.some(x=>x[0])).length>=h.ses.length/2,seg=!con&&h.ses.every(s=>!s.s.some(x=>x[1])),g=h.m?+Object.keys(h.m).find(m=>h.m[m]==1):null;
  return{tipo:con?'kg':seg?'seg':'rep',g,p:h.ses.map(s=>{const w=W.get(s.w),pos=w?w.x.findIndex(e=>e.id===h.id):0,n=w?w.x.length:1,v=Math.max(...s.s.map(x=>con?(x[0]?e1(x[0],x[1]||0):0):(seg?x[2]:x[1])||0)),top=s.s.reduce((a,x)=>(con?e1(x[0]||0,x[1]||0)>e1(a[0]||0,a[1]||0):(x[1]||x[2]||0)>(a[1]||a[2]||0))?x:a,s.s[0]),i=seg?2:1,ig=s.s.filter(x=>(x[0]||0)===(s.s[0][0]||0)&&x[i]);
    return{a:s.a,w:s.w,v,top,n:s.s.length,caida:ig.length>2?1-ig[ig.length-1][i]/ig[0][i]:null,pos:n>2?pos/(n-1):null,hora:new Date(s.a).getHours(),dia:new Date(s.a).getDay(),desc:g==null?null:diasMusculo(A,g,s.a),rpe:s.s.map(x=>x[3]).filter(x=>x!=null),kg:Math.max(...s.s.map(x=>x[0]||0)),reps:s.s.map(x=>x[1]||0)}}).filter(q=>q.v>0)}}
// días desde el último trabajo directo de ese músculo, antes de t
function diasMusculo(A,g,t){const D=A.dm||(A.dm=GR.map((_,m)=>{const d=[];for(const h of A.H.values())if(h.m&&h.m[m]==1)for(const s of h.ses)d.push(s.a);return[...new Set(d)].sort((a,b)=>a-b)}));let u=null;for(const a of D[g]){if(a>=t-36e5)break;u=a}return u==null?null:(t-u)/DIA}
/* tendencia: recta sobre el logaritmo de la marca, con su margen de error. Estados: pronto, sube, baja, plano, dudoso */
function tendencia(p,hoy){const q=p.filter(x=>hoy-x.a<100*DIA).slice(-10),n=q.length;if(n<4||q[n-1].a-q[0].a<14*DIA)return{e:'pronto',n};
  const x=q.map(o=>(o.a-q[0].a)/SEM),y=q.map(o=>Math.log(o.v)),mx=prom(x),my=prom(y),sx=x.reduce((a,o)=>a+(o-mx)**2,0),b=x.reduce((a,o,i)=>a+(o-mx)*(y[i]-my),0)/sx,s=Math.max(RUIDO,Math.sqrt(y.reduce((a,o,i)=>a+(o-my-b*(x[i]-mx))**2,0)/(n-2))),se=s/Math.sqrt(sx),mes=k=>(Math.exp(k*4.345)-1)*100,t=b/se,c=tt(T975,n-2),hi=mes(b+tt(T90,n-2)*se),lo=mes(b-tt(T90,n-2)*se);
  return{n,b,s,se,t,mes:mes(b),lo,hi,e:t>c?'sube':t<-c?'baja':n>=6&&hi<3&&x[n-1]>=4?'plano':'dudoso'}}
function ficha2(A,h){const o=puntos(A,h),p=o.p;if(!p.length)return null;const td=tendencia(p,A.hoy),mejor=p.reduce((a,x)=>x.v>a.v*1.002?x:a,p[0]),ult=p[p.length-1],desde=p.filter(x=>x.a>mejor.a).length;
  // con un récord de hace menos de cinco semanas no se puede decir que esté parado
  if(td.e==='plano'&&(A.hoy-mejor.a)/SEM<5)td.e='dudoso';
  return{h,id:h.id,n:h.n,g:o.g,tipo:o.tipo,p,td,mejor,ult,desde,sinM:(A.hoy-mejor.a)/SEM,viva:A.hoy-ult.a<28*DIA,caida:(c=>c.length?prom(c):null)(p.slice(-4).map(x=>x.caida).filter(x=>x!=null)),mar:margen(h,o.tipo==='seg').k,sem:(ult.a-p[0].a)/SEM}}

/* ---- efectos: qué condiciones cambian tu rendimiento ----
   cada marca se compara con sus vecinas en el tiempo, para no confundirlo con ir mejorando */
function residuos(f){const o=[];f.p.forEach((q,i)=>{const v=f.p.slice(Math.max(0,i-3),i),d=f.p.slice(i+1,i+4);if(v.length<2||d.length<2)return;const k=Math.min(v.length,d.length),m=[...v.slice(-k),...d.slice(0,k)].map(x=>Math.log(x.v));o.push({...q,r:Math.log(q.v)-prom(m)})});return o}
function compara(a,b){if(a.length<5||b.length<5)return null;const d=prom(a)-prom(b),se=Math.sqrt(Math.max(varz(a),RUIDO**2)/a.length+Math.max(varz(b),RUIDO**2)/b.length),t=d/se;return{d:pct(d),t,n:[a.length,b.length],ok:Math.abs(t)>2.8&&Math.abs(d)>.015,c:Math.abs(t)>4&&Math.min(a.length,b.length)>=8?2:1}}
function efectos(A,F){const R=F.filter(f=>f.p.length>=7).map(f=>[f,residuos(f)]),T=R.flatMap(q=>q[1]),v=c=>T.filter(c).map(x=>x.r),o={};
  o.orden=R.map(([f,r])=>({f,...(compara(r.filter(x=>x.pos!=null&&x.pos<=.34).map(x=>x.r),r.filter(x=>x.pos!=null&&x.pos>=.6).map(x=>x.r))||{})})).filter(x=>x.t!=null).sort((a,b)=>Math.abs(b.t)-Math.abs(a.t));
  o.descanso=compara(v(x=>x.desc!=null&&x.desc>=2.6&&x.desc<8),v(x=>x.desc!=null&&x.desc<2.6));
  const H=[[L('por la mañana','in the morning'),x=>x.hora<12],[L('a mediodía','around midday'),x=>x.hora>=12&&x.hora<17],[L('por la tarde o noche','in the evening'),x=>x.hora>=17]].map(([n,c])=>({n,v:v(c)})).filter(x=>x.v.length>=6).sort((a,b)=>prom(b.v)-prom(a.v));o.hora=H.length>1?{...compara(H[0].v,H[H.length-1].v),mejor:H[0].n,peor:H[H.length-1].n}:null;
  o.finde=compara(v(x=>x.dia===0||x.dia===6),v(x=>x.dia>0&&x.dia<6));return o}
// volumen y progreso, por bloques de 4 semanas: a partir de cuántas series dejas de ganar
function dosisRes(A,F){return GR.map((_,g)=>{const fs=F.filter(f=>f.g===g&&f.p.length>=6),n=A.sem.length,B=[];for(let i=n-1;i-4>=0;i-=4){const a=A.sem[i-4].t,b=A.sem[i].t,s=prom(A.sem.slice(i-4,i).map(x=>x.v[g])),d=fs.map(f=>{const q=f.p.filter(x=>x.a>=a-7*DIA&&x.a<b+7*DIA);if(q.length<4)return null;const m=q.length>>1;return Math.log(prom(q.slice(m).map(x=>x.v))/prom(q.slice(0,m).map(x=>x.v)))*2}).filter(x=>x!=null);if(d.length)B.push({s,d:prom(d)*100})}
  if(B.length<5)return{g,n:B.length};const o=[...B].sort((a,b)=>a.s-b.s),k=o.length>>1,l=o.slice(0,k),h=o.slice(-k);return{g,n:B.length,bajo:prom(l.map(x=>x.s)),alto:prom(h.map(x=>x.s)),dB:prom(l.map(x=>x.d)),dA:prom(h.map(x=>x.d)),B}})}

/* ---- hábitos ---- */
const suya=t=>/^(Strata|Sotto)\b/.test(t||'');
function habitosS(A){const W=A.W,n=A.sem.length,ult=W[W.length-1],D=['dom','lun','mar','mié','jue','vie','sáb'],o={n:W.length};if(!ult)return o;
  o.dias=(A.hoy-ult.a)/DIA;const r4=A.sem.slice(Math.max(0,n-5),n-1),r12=A.sem.slice(Math.max(0,n-13),Math.max(0,n-5));o.fr=r4.length?prom(r4.map(s=>s.k)):A.sem[0].k;o.frA=r12.length>=4?prom(r12.map(s=>s.k)):null;
  let k=n-1;if(!A.sem[k].k)k--;o.racha=0;while(k>=0&&A.sem[k].k){o.racha++;k--}
  const R=W.filter(w=>A.hoy-w.a<84*DIA),c={},hh=[0,0,0];R.forEach(w=>{const d=new Date(w.a);c[d.getDay()]=(c[d.getDay()]||0)+1;hh[d.getHours()<12?0:d.getHours()<17?1:2]++});o.dow=Object.entries(c).sort((a,b)=>b[1]-a[1]).map(([d,q])=>[+d,q]);o.hh=hh;o.recientes=R.length;
  const du=R.map(w=>(w.b-w.a)/6e4).filter(m=>m>8&&m<240);o.min=mediana(du);const de=R.filter(w=>(w.b-w.a)/6e4<240).map(w=>(w.b-w.a)/6e4/Math.max(1,w.x.reduce((a,e)=>a+e.s.length,0)));o.den=mediana(de);
  o.pausas=W.slice(1).map((w,i)=>({a:W[i].a,d:(w.a-W[i].a)/DIA})).filter(x=>x.d>=14);
  // lo que está en la rutina y no se hace, y lo que se hace y no está
  o.salta=[];o.cambia=[];for(const r of A.rutinas){if(suya(r.t)||!r.x.length)continue;const u=W.filter(w=>w.r===r.id).slice(-5);if(u.length<4||A.hoy-u[u.length-1].a>60*DIA)continue;const en=new Set(r.x.map(e=>e.id)),nom=e=>porId.get(e.id)?.n||e.t;for(const e of r.x){const f=u.filter(w=>!w.x.some(x=>x.id===e.id)).length;if(f>=u.length-1)o.salta.push({r:r.t,rid:r.id,id:e.id,n:nom(e),f,de:u.length})}
    const cu=new Map;u.forEach(w=>w.x.forEach(x=>en.has(x.id)||cu.set(x.id,[(cu.get(x.id)||[0])[0]+1,nom(x)])));for(const[id,[q,nm]]of cu)if(q>=u.length-1)o.cambia.push({r:r.t,id,n:nm,f:q,de:u.length})}
  return o}
function equilibrioS(A){const b=A.base;return{emp:b[4]+b[5],tir:b[3],arr:b[3]+b[4]+b[5]+b[6],aba:b[0]+b[1],cua:b[0],isq:b[1]}}
function rangos(A){const c=[0,0,0,0];A.W.filter(w=>A.hoy-w.a<56*DIA).forEach(w=>w.x.forEach(e=>e.s.forEach(s=>{if(s[0]!=='w'&&s[2])c[s[2]<=5?0:s[2]<=8?1:s[2]<=12?2:3]++})));return c}

/* ---- retrato completo ---- */
function mide(A){const F=[...A.H.values()].filter(h=>h.ses.length>=2).map(h=>ficha2(A,h)).filter(Boolean),vivas=F.filter(f=>f.viva),hab=habitosS(A),n=A.sem.length,va=A.sem[n-1],E=efectos(A,F);
  // cansancio: ¿han bajado a la vez los ejercicios de los últimos 10 días respecto a sus tres sesiones previas?
  const rec=vivas.filter(f=>f.p.length>=5&&A.hoy-f.ult.a<10*DIA).map(f=>{const pr=f.p.slice(-4,-1).map(x=>x.v);return{f,d:f.ult.v/prom(pr)-1,u:Math.max(.03,1.6*(f.td.s||RUIDO))}}),cae=rec.filter(x=>x.d<-x.u);
  const rpe=A.W.filter(w=>A.hoy-w.a<28*DIA).flatMap(w=>w.x.flatMap(e=>e.s.filter(s=>s[0]!=='w'&&s[4]!=null).map(s=>s[4])));
  const cd=vivas.filter(f=>f.td.n>=4&&f.td.e!=='pronto');
  const dm=GR.map((_,g)=>diasMusculo(A,g,A.hoy+36e5)),reparto=GR.map((_,g)=>{const d=new Set,q=(A.dm[g]||[]).filter(t=>A.hoy-t<28*DIA).forEach(t=>d.add(new Date(t).toDateString()));return d.size/4});
  const prev=prom(A.sem.slice(Math.max(0,n-6),n-2).map(s=>s.s)),pas=n>1?A.sem[n-2].s:0;
  return{A,F,vivas,cd,hab,E,rec,cae,rpe:{n:rpe.length,al:rpe.filter(x=>x>=9.5).length,m:prom(rpe)},dm,reparto,eq:equilibrioS(A),ran:rangos(A),dr:dosisRes(A,F),va,salto:{prev,sem:Math.max(va.s,pas)},est:{sube:cd.filter(f=>f.td.e==='sube'),plano:cd.filter(f=>f.td.e==='plano'),baja:cd.filter(f=>f.td.e==='baja'),dudoso:cd.filter(f=>f.td.e==='dudoso'),pronto:vivas.filter(f=>f.td.e==='pronto')}}}

/* ---- consejos: candidatos con dato, confianza (0 baja, 1 media, 2 alta), peso y cómo se comprobará ---- */
const NIVEL=10;
function aconseja(M){const{A,hab,E}=M,C=[],pon=(t,p,c,d,x={})=>C.push({t,p,c,d,...x}),lift=f=>({ver:'lift',id:f.id,n:f.n,g:f.g}),nom=f=>f.n;
  if(hab.n<6){pon('datos',50,2,{n:hab.n});return C}
  if(hab.dias>=10)pon('vuelta',100,2,{d:Math.round(hab.dias),q:hab.dias>=28?20:10},{ver:'global'});
  if(M.rec.length>=4&&M.cae.length>=3&&M.cae.length>=M.rec.length/2)pon('descarga',95,M.cae.length>=4?2:1,{k:M.cae.length,de:M.rec.length,q:pct(-prom(M.cae.map(x=>x.d))),l:M.cae.slice(0,3).map(x=>nom(x.f))},{ver:'global'});
  if(M.salto.prev>=12&&M.salto.sem>M.salto.prev*1.6&&M.salto.sem-M.salto.prev>=14&&A.sem.length>=6)pon('salto',82,2,{s:M.salto.sem,m:Math.round(M.salto.prev)},{ver:'global'});
  if(M.rpe.n>=20&&M.rpe.al/M.rpe.n>=.6)pon('afloja',66,1,{p:Math.round(M.rpe.al/M.rpe.n*100),n:M.rpe.n},{ver:'global'});
  for(const f of M.vivas){const b=A.base[f.g]||0,td=f.td;if(f.g==null)continue;
    const u=f.p.slice(-2),lis=f.tipo==='kg'&&u.length===2&&u.every(x=>x.kg===f.ult.kg&&Math.min(...x.reps.filter(Boolean))>=8)&&(f.mar===2||Math.min(...f.ult.reps.filter(Boolean))>=12);
    if(lis&&td.e!=='baja'){const kg=f.ult.kg,ne=siguiente(kg);pon('sube',58+(f.mar===2?6:0)+Math.min(6,f.p.length/3),f.p.length>=5?2:1,{n:f.n,de:kgT(kg),a:kgT(ne),r:Math.min(...f.ult.reps.filter(Boolean)),kg:ne},{...lift(f)})}
    if(f.tipo!=='kg'&&f.tipo!=='seg'&&Math.min(...f.ult.reps.filter(Boolean))>=15)pon('lastre',52,1,{n:f.n,r:Math.min(...f.ult.reps.filter(Boolean))},lift(f));
    const o=E.orden.find(x=>x.f===f);if(o&&o.ok&&o.d>0&&prom(f.p.slice(-4).map(x=>x.pos??0))>=.5)pon('orden',82+Math.min(8,o.d),o.c,{n:f.n,q:o.d,a:o.n[0],b:o.n[1]},lift(f));
    const par=td.e==='plano'||td.e==='baja';if(!par||f.desde<5)continue;const w=Math.round(f.sinM);
    if(b>=16)pon('quita',70,1,{n:f.n,g:GR[f.g],s:es(b),w},lift(f));
    else if(b<NIVEL-2.5)pon('suma',68+Math.min(6,NIVEL-b),1,{n:f.n,g:GR[f.g],s:es(b),a:Math.min(NIVEL,Math.round(b)+3),w},lift(f));
    else{const r=f.p.slice(-6).flatMap(x=>x.reps.filter(Boolean));if(f.p.length>=10&&w>=8)pon('cambia',72+Math.min(8,w/3),f.p.length>=14?2:1,{n:f.n,k:f.p.length,w,otro:alternativa(A,f)},lift(f));else if(f.tipo==='kg'&&desv(r)<1.4)pon('rango',62,1,{n:f.n,r:Math.round(prom(r)),a:prom(r)>=8?'5-6':'10-12',w},lift(f))}}
  const cg=GR.map((_,g)=>{const fs=M.vivas.filter(f=>f.g===g&&f.caida!=null);return fs.length?prom(fs.map(f=>f.caida)):null});
  GR.forEach((G,g)=>{const b=A.base[g];if(b>=9&&M.reparto[g]>0&&M.reparto[g]<=1.1&&cg[g]!=null&&cg[g]>=.2)pon('reparte',71,1,{g:G,s:es(b),q:Math.round(cg[g]*100)},{g,ver:'musculo'});
    else if(cg[g]!=null&&cg[g]>=.32&&b>=5)pon('pausa',60,1,{g:G,q:Math.round(cg[g]*100)},{g,ver:'musculo'});
    if((M.dm[g]==null||M.dm[g]>=14)&&b<3&&hab.dias<10)pon('olvido',56+(M.dm[g]==null?0:Math.min(10,M.dm[g]/7)),2,{g:G,d:M.dm[g]==null?null:Math.round(M.dm[g]),s:es(b)},{g,ver:'series'})});
  if(E.descanso&&E.descanso.ok&&E.descanso.d>0)pon('separa',69,E.descanso.c,{q:E.descanso.d,a:E.descanso.n[0],b:E.descanso.n[1]},{ver:'global'});
  if(hab.salta.length){const s=hab.salta[0];pon('salta',57,2,{n:s.n,r:s.r,f:s.f,de:s.de},{id:s.id,ver:'habito'})}
  const q=M.eq;if(q.emp>=6&&q.tir<q.emp*.5)pon('tira',59,2,{e:es(q.emp),t:es(q.tir)},{g:3,ver:'series'});if(q.arr>=12&&q.aba<q.arr*.2)pon('piernas',61,2,{r:es(q.arr),b:es(q.aba)},{g:0,ver:'series'});
  const fl=M.vivas.filter(f=>f.mar===2);if(fl.length>=3&&fl.length>=M.vivas.length*.5&&!C.some(c=>c.t==='sube'))pon('aprieta',63,1,{k:fl.length,de:M.vivas.length},{ver:'global'});
  if(hab.frA!=null&&hab.frA>=2&&hab.fr<hab.frA*.6&&hab.dias<10)pon('constancia',64,2,{a:es(hab.fr),b:es(hab.frA)},{ver:'habito'});
  const du=A.dudas.filter(d=>A.hoy-d.d<60*DIA&&!(d.k in(A.rev||{})));if(du.length)pon('errata',45,2,{x:du[0].t,k:du[0].k},{});
  if(!C.some(c=>c.p>=60)&&M.cd.length>=3&&M.est.sube.length>=M.cd.length/2)pon('nada',60,2,{k:M.est.sube.length,de:M.cd.length});
  if(!C.length)pon('sigue',40,0,{k:M.cd.length});
  // un solo diagnóstico por ejercicio: si ya puede con más peso, eso va antes que cambiarlo
  const lig=new Set(C.filter(c=>c.t==='sube'||c.t==='orden').map(c=>c.id));for(let i=C.length-1;i>=0;i--)if(['cambia','suma','quita','rango'].includes(C[i].t)&&lig.has(C[i].id))C.splice(i,1);
  return C.sort((a,b)=>b.p+b.c*3-a.p-a.c*3)}
// otro ejercicio para el mismo músculo: primero uno que ya conoces y hace tiempo que no haces
function alternativa(A,f){const e=porId.get(f.id),c=EJ.filter(x=>x.id!==f.id&&x.m[f.g]==1&&(!e||x.s.includes(e.s[0]))).map(x=>{const h=A.H.get(x.id),u=h?A.hoy-h.ses[h.ses.length-1].a:null;return{x,p:u==null?(e&&x.q===e.q?1:.5):u>42*DIA?2:-1}}).filter(o=>o.p>0).sort((a,b)=>b.p-a.p)[0];return c?{id:c.x.id,n:c.x.n}:null}

/* ---- logros ---- */
const HITOK=LB?[95,135,185,225,275,315,365,405,495].map(x=>x/KL):[40,60,80,100,120,140,160,180,200],HITOW=[10,25,50,75,100,150,200,250,300,400,500,750,1000],HITOT=[10,25,50,100,250,500,1000,2000];
function logros(M,dias=14){const{A,F,hab}=M,o=[],de=A.hoy-dias*DIA,pon=(t,p,a,d,k)=>o.push({t,p,a,d,k:t+':'+k}),W=A.W;if(!W.length)return o;
  for(const f of F){const p=f.p;let m=0,mk=0;p.forEach((q,i)=>{const n=i>=3;if(q.a>=de&&n){const g=q.v/m-1;if(g>.002){const lar=p.slice(0,i).reduce((a,x)=>x.v>=m*.998?x.a:a,p[0].a),w=Math.round((q.a-lar)/SEM);if(w>=8)pon('rompe',95,q.a,{n:f.n,w,q:pct(g)},f.id);else pon('marca',80+Math.min(12,g*150),q.a,{n:f.n,q:pct(g),x:f.tipo==='kg'?`${kgT(q.top[0])} × ${q.top[1]}`:f.tipo==='rep'?L(`${q.v} repeticiones`,`${q.v} reps`):`${q.v} s`},f.id)}
        if(f.tipo==='kg'){const H=HITOK.filter(k=>q.kg>=k-.05&&mk<k-.05);if(H.length)pon('redondo',90,q.a,{n:f.n,x:kgT(H[H.length-1])},f.id+H[H.length-1])}}
      if(q.v>m)m=q.v;if(q.kg>mk)mk=q.kg})}
  W.forEach((w,i)=>{if(w.a<de)return;if(HITOW.includes(i+1))pon('cuenta',88,w.a,{n:i+1},i+1)});
  let t=0;for(const w of W){const a=t;t+=w.x.reduce((s,e)=>s+e.s.reduce((q,x)=>q+(x[1]||0)*(x[2]||0),0),0)/1000;if(w.a>=de)for(const h of HITOT)if(a<h&&t>=h)pon('toneladas',86,w.a,{n:h},h)}
  if([4,8,12,16,20,26,39,52].includes(hab.racha))pon('racha',85,W[W.length-1].a,{n:hab.racha},hab.racha+'-'+A.sem.length);
  const n=A.sem.length,s=A.sem[n-1],an=A.sem.slice(0,n-1);if(an.length>=6&&s.s>Math.max(...an.map(x=>x.s)))pon('semana',78,A.hoy,{n:s.s},s.t);
  const m4=k=>prom(A.sem.slice(k-4,k).map(x=>x.k));if(n>=10){const v=m4(n-1);let mx=0;for(let k=4;k<n-1;k++)mx=Math.max(mx,m4(k));if(v>=2&&v>mx+.2&&mx>0)pon('constante',76,A.sem[n-2].t+6*DIA,{n:es(v)},A.sem[n-1].t)}
  if(n>=6){const a=A.media(n-3);A.base.forEach((b,g)=>{if(b>=NIVEL&&a[g]<NIVEL)pon('nivel',82,A.hoy,{g:GR[g],n:es(b)},g+'-'+A.sem[n-1].t)})}
  const u=W[W.length-1],pe=W[W.length-2];if(pe&&u.a>=de&&(u.a-pe.a)/DIA>=14)pon('regreso',92,u.a,{d:Math.round((u.a-pe.a)/DIA)},u.id);
  const r=A.rutinas.find(r=>r.id===u.r&&!suya(r.t));if(r&&u.a>=de&&r.x.length>=4&&r.x.every(e=>u.x.some(x=>x.id===e.id)))pon('completa',55,u.a,{n:r.t},u.id);
  for(const f of F)if(f.p.length>=3&&f.p[0].a<de&&f.p.slice(0,3).every(x=>x.a)&&f.p[2].a>=de&&f.p.length===3)pon('nuevo',58,f.p[2].a,{n:f.n},f.id);
  if(M.est.sube.length>=5)pon('todos',84,A.hoy,{n:M.est.sube.length},A.sem[n-1].t);
  if(!o.length&&u.a>=de)pon('presente',30,u.a,{n:hab.racha},u.id);
  const vi=new Set;return o.sort((a,b)=>b.p-a.p).filter(x=>!vi.has(x.k)&&vi.add(x.k))}

/* ---- comentarios del último entreno y de la semana ---- */
function comenta(M){const{A,hab,F}=M,w=A.W[A.W.length-1],o=[],pon=(t,d,p=1)=>o.push({t,d,p});if(!w)return o;const se=w.x.reduce((a,e)=>a+e.s.filter(s=>s[0]!=='w').length,0),min=(w.b-w.a)/6e4,pr=A.W.slice(-9,-1),ms=mediana(pr.map(x=>x.x.reduce((a,e)=>a+e.s.filter(s=>s[0]!=='w').length,0)));
  if(pr.length>=4){if(min>8&&min<240&&hab.min){if(min>hab.min*1.3&&se<=ms*1.1)pon('larga',{m:Math.round(min),h:Math.round(hab.min)},2);else if(min<hab.min*.7&&se>=ms*.9)pon('rapida',{m:Math.round(min),h:Math.round(hab.min),s:se},2)}if(se>ms*1.3)pon('mucha',{s:se,h:Math.round(ms)});else if(se<ms*.7)pon('corta',{s:se,h:Math.round(ms)})}
  const L1=F.map(f=>{const i=f.p.findIndex(p=>p.w===w.id);if(i<3)return null;return{f,q:f.p[i],d:f.p[i].v/prom(f.p.slice(i-3,i).map(x=>x.v))-1,u:Math.max(.02,1.3*(f.td.s||RUIDO))}}).filter(Boolean).sort((a,b)=>b.d-a.d);
  if(L1.length){const a=L1[0],z=L1[L1.length-1];if(a.d>a.u)pon('mejor',{n:a.f.n,q:pct(a.d)},4);if(z!==a&&z.d<-z.u)pon('peor',{n:z.f.n,q:pct(-z.d),k:L1.filter(x=>x.d<-x.u).length},3);if(L1.every(x=>Math.abs(x.d)<=x.u))pon('normal',{k:L1.length},2);
    const c=L1.filter(x=>x.q.caida!=null);if(c.length>=2){const m=prom(c.map(x=>x.q.caida));if(m<=.06)pon('estable',{});else if(m>=.28)pon('fundido',{q:Math.round(m*100)},2)}}
  const n=A.sem.length,v=A.va||A.sem[n-1].v,k=A.sem[n-1].k,hoyD=(new Date(A.hoy).getDay()+6)%7,cor=GR.map((_,g)=>g).filter(g=>A.base[g]>=2&&v[g]<A.base[g]*.5);
  if(k&&k>=hab.fr&&hab.fr>=1)pon('semOk',{k,h:es(hab.fr)},2);else if(hoyD>=3&&hab.fr-k>=1)pon('semFalta',{k,h:es(hab.fr),q:6-hoyD},2);if(cor.length&&cor.length<=4&&hoyD>=2)pon('semMus',{l:lista(cor.map(g=>GR[g].toLowerCase()))},2);
  const e=M.E;if(e.hora&&e.hora.ok)pon('hora',{q:e.hora.d,a:e.hora.mejor,b:e.hora.peor},1);if(e.finde&&e.finde.ok)pon('finde',{q:Math.abs(e.finde.d),f:e.finde.d>0},1);if(hab.cambia.length)pon('sustituye',{n:hab.cambia[0].n,r:hab.cambia[0].r,f:hab.cambia[0].f,de:hab.cambia[0].de},1);
  const vo=M.dr.find(x=>x.B&&x.alto-x.bajo>=3&&Math.abs(x.dA-x.dB)>=1.5);if(vo)pon('volumen',{g:GR[vo.g],a:es(vo.bajo),b:es(vo.alto),x:es(vo.dB),y:es(vo.dA),mas:vo.dA>vo.dB},1);
  return o.sort((a,b)=>b.p-a.p)}

/* ---- se examina: pronósticos con tu propio historial ----
   se tapa lo que vino después, se predice cada marca a unas 4 semanas y se compara con lo que pasó y con suponer que nada cambia */
const corte=(D,t,rev)=>analiza({...D,w:D.w.filter(w=>w.a<t)},rev,t);
// cada ejercicio se apoya en el ritmo general de la persona: solo, con pocas sesiones, engaña
function predice(f,t,bm=0){const q=f.p.slice(-3).map(x=>Math.log(x.v)),n=prom(q),ce=prom(f.p.slice(-3).map(x=>x.a)),b=f.td.b||0,s=Math.max(RUIDO,f.td.s||.03),k=Math.max(-.012,Math.min(.012,.8*bm+.2*(f.td.e==='sube'||f.td.e==='baja'?b:0))),w=(t-ce)/SEM;return{y:n+k*w,n,s:Math.sqrt(s*s*(1+1/3)+(w*.0035)**2)}}
function examen(D,rev,hoy=Date.now()){const A=analiza(D,rev,hoy),o=[];if(!A.W.length)return{o};const t0=A.W[0].a;
  for(let t=hoy-28*DIA;t>t0+35*DIA&&hoy-t<370*DIA;t-=28*DIA){const B=corte(D,t,rev),fs=[...B.H.values()].filter(h=>h.ses.length>=4).map(h=>ficha2(B,h)).filter(f=>f&&f.viva&&f.p.length>=4),bs=fs.map(f=>f.td.b).filter(x=>x!=null),bm=bs.length>=3?mediana(bs):0;for(const f of fs){const h=f.h;const r=puntos(A,A.H.get(h.id)).p.filter(x=>x.a>=t+18*DIA&&x.a<=t+46*DIA);if(!r.length)continue;const x=r.reduce((a,b)=>Math.abs(b.a-t-28*DIA)<Math.abs(a.a-t-28*DIA)?b:a),p=predice(f,x.a,bm),y=Math.log(x.v);o.push({t,id:h.id,n:h.n,e:f.td.e,y,py:p.y,s:p.s,err:Math.abs(Math.exp(y-p.y)-1),err0:Math.abs(Math.exp(y-p.n)-1),v:x.v,p:Math.exp(p.y)})}}
  // el margen se aprende de los fallos ya conocidos en cada momento, nunca de los futuros
  const ra=q=>Math.abs(q.y-q.py)/q.s;o.sort((a,b)=>a.t-b.t).forEach(q=>{const pa=o.filter(x=>x.t<=q.t-46*DIA).map(ra).sort((a,b)=>a-b),z=pa.length>=12?Math.max(1,pa[Math.min(pa.length-1,Math.ceil(.8*(pa.length+1))-1)]):1.5;q.ok=ra(q)<=z;q.lo=Math.exp(q.py-z*q.s);q.hi=Math.exp(q.py+z*q.s)});
  return{o,n:o.length,ok:o.filter(x=>x.ok).length,err:pct(prom(o.map(x=>x.err))),err0:pct(prom(o.map(x=>x.err0)))}}
/* repaso: qué habría aconsejado cada mes y qué pasó después (sin que lo siguieras: mide el diagnóstico, no el consejo) */
function repaso(D,rev,hoy=Date.now()){const A=analiza(D,rev,hoy),o=[];if(!A.W.length)return o;for(let t=hoy-28*DIA;t>A.W[0].a+42*DIA&&o.length<8;t-=28*DIA){const c=aconseja(mide(corte(D,t,rev)))[0],k=c.t+(c.id||c.g||'');if(o.some(q=>q.k===k))continue;o.push({k,t,c,des:c.id?cambioLift(A,c.id,t):null})}return o}
function cambioLift(A,id,t,fin=42){const h=A.H.get(id);if(!h)return null;const p=puntos(A,h).p,a=p.filter(x=>x.a<t).slice(-4).map(x=>x.v),q=p.filter(x=>x.a>=t+10*DIA&&x.a<t+fin*DIA),b=q.map(x=>x.v);if(a.length<3||b.length<2)return null;const d=prom(b)/prom(a)-1,u=Math.max(.02,1.5*Math.max(RUIDO,desv(a)/prom(a))*Math.sqrt(1/a.length+1/b.length));return{d:pct(d),r:d>u?1:d<-u?-1:0,n:b.length}}
/* un consejo aceptado se revisa a los 28 días: 1 funcionó, 0 sin cambios, -1 peor, null aún no se sabe */
function revisa(A,q){if(A.hoy-q.t<21*DIA)return{r:null,d:Math.ceil((q.t+28*DIA-A.hoy)/DIA)};if(q.id&&q.ver==='lift'){const c=cambioLift(A,q.id,q.t);return c||{r:null,falta:1}}
  if(q.ver==='series'||q.ver==='musculo'){const i=A.sem.length-1,b=A.base[q.g],d=b-(q.b0||0);return q.ver==='series'?{r:d>=1.5?1:d<=-1.5?-1:0,s:es(b),de:es(q.b0||0)}:{r:null,falta:1}}
  const ids=q.ids||[],r=ids.map(id=>cambioLift(A,id,q.t)).filter(Boolean);if(r.length<2)return{r:null,falta:1};const m=prom(r.map(x=>x.d));return{r:m>1.5?1:m<-1.5?-1:0,d:Math.round(m*10)/10,n:r.length}}

/* ---- próxima sesión: la rutina que te toca, con las dosis de hoy y el consejo aplicado. Nunca toca las tuyas ---- */
function tocaRutina(A,hist=[]){const uso=r=>{let u=0,k=0;A.W.forEach(w=>{const b=w.r===r.id?r.id:(q=>q&&q.base)([...hist].reverse().find(q=>q.rid===w.r&&q.a<=w.a));if(b===r.id){u=w.a;if(A.hoy-w.a<60*DIA)k++}});return{r,u,k}},R=A.rutinas.filter(r=>!suya(r.t)&&r.x.length).map(uso).filter(q=>q.k);if(R.length){const f=R.filter(q=>q.k>=2);const c=(f.length?f:R).sort((a,b)=>a.u-b.u)[0].r;return{id:c.id,t:c.t,x:c.x.map(e=>[e.id,e.t,e.s.filter(s=>s[0]!=='w').length||3])}}
  const v=A.W.slice(-6).filter(w=>w.x.length>=3),w=v.length>1?v[Math.max(0,v.length-3)]:v[0];return w?{id:null,t:w.t,x:w.x.map(e=>[e.id,e.t,e.s.filter(s=>s[0]!=='w').length||2])}:null}
const SINRUT=['nada','sigue','datos','errata','constancia','separa','pausa','aprieta'],cabe=(c,l)=>!SINRUT.includes(c.t)&&(!c.id||l.some(q=>q.e.id===c.id)||c.t==='lastre'&&0);
function aplica(M,c,l,si='g',out=[]){const A=M.A,S={mar:{},pain:{},out:[]},mia=q=>q.e.id===(c&&c.id),en=c&&l.find(mia);
  if(c){if(c.t==='sube'&&en){en.kg=c.d.kg;en.r=8}
    else if(c.t==='orden'&&en){l=[en,...l.filter(q=>q!==en)]}
    else if(c.t==='cambia'&&en&&c.d.otro&&!l.some(q=>q.e.id===c.d.otro.id)){const i=l.indexOf(en);l[i]=linea2(A,S,ficha(A,c.d.otro.id),en.s)}
    else if(c.t==='rango'&&en){const o=en.r,n=+c.d.a.split('-')[0];if(en.kg)en.kg=redondea(en.kg*(1+o/30)/(1+n/30)*.98);en.r=n}
    else if((c.t==='suma'||c.t==='tira'||c.t==='olvido'||c.t==='piernas')){const g=c.g??0;if(en)en.s=Math.min(5,en.s+1);else{const x=EJ.filter(e=>e.m[g]==1&&e.s.includes(si)&&!out.includes(e.id)&&!l.some(q=>q.e.id===e.id)).map(e=>ficha(A,e.id)).sort((a,b)=>b.v-a.v)[0];if(x)l.push(linea2(A,S,x,2))}}
    else if(c.t==='quita'&&en)en.s=Math.max(2,en.s-1);else if(c.t==='reparte'){const q=l.filter(q=>q.e.m[c.g]==1);if(q.length>1)l=l.filter(x=>x!==q[q.length-1]);else if(q[0])q[0].s=Math.max(2,q[0].s-1)}
    else if(c.t==='salta')l=l.filter(q=>!mia(q));else if(['descarga','vuelta','afloja','salto'].includes(c.t)){const k=c.t==='vuelta'?1-c.d.q/100:c.t==='afloja'?.95:.9;l.forEach(q=>{if(q.kg)q.kg=redondea(q.kg*k);if(c.t!=='afloja')q.s=Math.max(1,Math.round(q.s*.67))})}}
  return l}
function prepara(M,c,hist,pain={},rid){const A=M.A,el=rid&&A.rutinas.find(r=>r.id===rid&&r.x.length),b=el?baseR(el):tocaRutina(A,hist);if(!b)return null;let l=lineas(A,b);if(c)l=aplica(M,c,l);
  return{base:b,l,min:Math.round(l.reduce((a,q)=>a+q.s*A.ritmo,0)),series:l.reduce((a,q)=>a+q.s,0),ap:!!c&&!SINRUT.includes(c.t)&&(c.id?b.x.some(e=>e[0]===c.id):true)}}
const baseR=r=>({id:r.id,t:r.t,x:r.x.map(e=>[e.id,e.t,e.s.filter(s=>s[0]!=='w').length||3])}),lineas=(A,b)=>b.x.map(([id,t,s])=>linea2(A,{mar:{},pain:{},out:[]},ficha(A,id)||{id,n:t,m:{},z:null,r:10,v:0},Math.min(6,s)));
const redondea=kg=>LB?Math.round(Math.round(kg*KL/5)*5/KL*1e4)/1e4:kg<10?Math.round(kg):Math.round(kg/2.5)*2.5;
const linea2=(A,S,e,s)=>({e,s,...dosis(e,A.H.get(e.id),{...S,pain:{}}),pausa:null});
