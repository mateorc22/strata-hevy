/* Cálculo: de los entrenos a series por músculo, margen, rutina y abandonos. Sin interfaz. */
const DIA=864e5,GR=L(['Cuádriceps','Glúteo e isquios','Core','Espalda','Pecho','Hombro','Brazo'],['Quads','Glutes and hamstrings','Core','Back','Chest','Shoulders','Arms']);
const LOC=LG==='en'?(/^en/i.test(navigator.language||'')?navigator.language:'en-GB'):'es-ES',KL=2.20462262,kgT=kg=>LB?`${es(Math.round(kg*KL*2)/2)} lb`:`${es(kg)} kg`,pl=(n,a,b)=>`${n} ${n===1?a:b}`;
const lista=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+L(' y ',' and ')+a[a.length-1],mediana=a=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const lunes=t=>{const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return +d},masDias=(t,n)=>{const d=new Date(t);d.setDate(d.getDate()+n);return +d};
const porId=new Map(EJ.map(e=>[e.id,e]));
// músculos de un ejercicio: fichas propias, catálogo o lo consultado a Hevy
function musculos(id,extra){const e=porId.get(id);if(e)return e.m;const c=(extra&&extra[id])||CAT[id];if(!Array.isArray(c))return null;const m={};c.forEach((g,i)=>{if(!(g in m))m[g]=i?.5:1});return m}
const e1=(kg,r)=>kg*(1+Math.min(r,15)/30);
/* datos = {w:[{id,t,r,a,b,x:[{id,t,s:[[tipo,kg,reps,seg]]}]}], r:[rutinas], extra} · rev = decisiones sobre datos dudosos */
function analiza(D,rev={},hoy=Date.now()){
  const W=[...D.w].filter(w=>w.x&&w.a).sort((a,b)=>a.a-b.a),H=new Map(),ritmos=[],dudas=[],esta=lunes(hoy);
  const w0=W.length?Math.max(lunes(W[0].a),masDias(esta,-51*7)):esta,n=Math.max(1,Math.round((esta-w0)/(7*DIA))+1),sem=Array.from({length:n},(_,i)=>({t:masDias(w0,i*7),v:[0,0,0,0,0,0,0],k:0,s:0,min:0}));
  const nombre=(id,t)=>porId.get(id)?.n||t;
  for(const w of W){const min=(w.b-w.a)/6e4,S=w.x.reduce((a,e)=>a+e.s.length,0),i=Math.round((lunes(w.a)-w0)/(7*DIA)),q=sem[i],kd='t:'+w.id;let largo=min>240;
    if(largo)dudas.push({k:kd,t:L(`Entreno de ${Math.floor(min/60)} h ${Math.round(min%60)} min`,`Workout of ${Math.floor(min/60)} h ${Math.round(min%60)} min`),d:w.a,x:L('¿Se quedó abierto? Alteraría tu ritmo.','Left running? It would distort your pace.'),a:L('No contar el tiempo','Ignore the time')});
    if(S>=5&&min>=8&&!(largo&&rev[kd]!==2))ritmos.push(min/S);if(q){q.k++;if(!(largo&&rev[kd]!==2))q.min+=min}
    for(const e of w.x){const s=e.s.filter(x=>x[0]!=='w'),m=musculos(e.id,D.extra);if(q){q.s+=s.length;if(m)for(const g in m)q.v[g]+=m[g]*s.length}
      if(!s.length)continue;if(!H.has(e.id))H.set(e.id,{id:e.id,n:nombre(e.id,e.t),m,ses:[]});H.get(e.id).ses.push({a:w.a,w:w.id,s:s.map(x=>x.slice(1))})}}
  for(const h of H.values()){if(h.ses.length<4)continue;const top=h.ses.map(s=>Math.max(...s.s.map(x=>x[0]||0))),md=mediana(top);if(!md)continue;h.ses.forEach((s,i)=>{if(top[i]>md*2.2){const k=`k:${s.w}:${h.id}`;dudas.push({k,t:`${h.n}, ${kgT(top[i])}`,d:s.a,x:L(`Tu peso habitual es ${kgT(md)}. ¿Errata?`,`Your usual weight is ${kgT(md)}. Typo?`),a:L('No contarlo','Ignore it')});if(rev[k]!==2)s.s=s.s.map(x=>x[0]===top[i]?[md,x[1],x[2]]:x)}})}
  const ritmo=Math.min(5,Math.max(1,mediana(ritmos)||2.5)),media=i=>{const q=sem.slice(Math.max(0,i-3),i+1);return N.map((_,g)=>q.reduce((a,s)=>a+s.v[g],0)/Math.max(1,q.length))};
  return{W,H,sem,ritmo,media,dudas,base:media(n>1?n-2:0),hoy,extra:D.extra,rutinas:D.r||[]}}
/* de qué ejercicios salen las series de un músculo, en las mismas semanas que la media de partida */
function origen(A,g){const n=A.sem.length,q=A.sem.slice(Math.max(0,n-5),Math.max(1,n-1)),a=q[0].t,b=masDias(q[q.length-1].t,7),o=[];
  for(const h of A.H.values()){if(!h.m||!(g in h.m))continue;const s=h.ses.filter(x=>x.a>=a&&x.a<b).reduce((c,x)=>c+x.s.length,0);if(s)o.push({n:h.n,d:h.m[g]==1,v:s*h.m[g]/q.length})}
  return o.sort((x,y)=>y.v-x.v)}
/* margen hasta el fallo deducido del historial: 0 justo, 1 algo, 2 mucho, null sin datos */
function margen(h,seg){if(!h)return{k:null,t:L('Nuevo para ti: elige un peso con el que te sobren 2.','New to you: pick a weight that leaves 2 in the tank.')};const u=h.ses[h.ses.length-1].s,i=seg?2:1,F=u[u.length-1],f=F[i]||0,kg=F[0]||0,ig=u.filter(x=>(x[0]||0)===kg),p=ig[0][i]||0,un=seg?' s':'';
  const best=Math.max(...h.ses.flatMap(s=>s.s.map(x=>kg?(x[0]?Math.round(30*(e1(x[0],x[1]||0)/kg-1)):0):x[i]||0)));
  if(p-f>=2&&!seg)return{k:0,t:L(`Bajaste de ${p} a ${f} entre series: ibas justo.`,`You dropped from ${p} to ${f} between sets: close to failure.`)};
  if(best-f>=4)return{k:2,t:kg?L(`Por tu mejor marca podrías hacer unas ${best} y paras en ${f}: te sobra bastante.`,`Your best suggests about ${best} and you stop at ${f}: plenty left.`):L(`Has llegado a ${best}${un} y ahora paras en ${f}: te sobra bastante.`,`You have reached ${best}${un} and now stop at ${f}: plenty left.`)};
  if(h.ses.length<2)return{k:null,t:L('Solo una sesión: aún no sé tu margen.','Only one session: I cannot tell your margin yet.')};
  if(best>f)return{k:1,t:L(`Tu mejor marca equivale a ${best}${un}: te queda algo.`,`Your best equals ${best}${un}: a little left.`)};
  return{k:1,t:ig.length>2?L(`${ig.length} series iguales sin caer: te queda algo.`,`${ig.length} equal sets without a drop: a little left.`):L('Repites sin caer: parece que te queda algo.','No drop between sets: probably a little left.')}}
/* molestias: 1 no subir, 2 máximo 2 series, 3 fuera */
function efecto(e,pain){let r=0,q='';const hay=Object.values(pain).some(Boolean);if(!e.z)return hay?{r:3,q:'?'}:{r:0,q};for(const z in e.z){const d=pain[z]||0;if(!d)continue;const k=d>=6?3:d>=3?(e.z[z]==1?3:2):1;if(k>r){r=k;q=z}}return{r,q}}
// siguiente peso, en saltos que existen en el gimnasio
const siguiente=kg=>{if(!LB)return kg<10?kg+1:Math.max(kg+2.5,Math.round(kg*1.05/2.5)*2.5);const p=kg*KL,n=p<22?p+2.5:Math.max(p+5,Math.round(p*1.05/5)*5);return Math.round(n/KL*1e4)/1e4};
function dosis(e,h,S){const seg=e.u=='s',a=margen(h,seg),man=e.id in S.mar,k=man?S.mar[e.id]:a.k,d=efecto(e,S.pain).r,u=h&&h.ses[h.ses.length-1].s,F=u&&u[u.length-1];let r=F?(F[seg?2:1]||e.r):e.r,kg=F&&F[0]||null,sube='';
  if(!d&&k)r+=seg?(k==2?10:5):k==2?3:1;
  if(!seg&&kg&&r>12&&!d&&k){const n=siguiente(kg);sube=L(` Pasas de ${kgT(kg)} a ${kgT(n)} y bajas a 8.`,` Move from ${kgT(kg)} to ${kgT(n)} and drop to 8.`);kg=n;r=8}
  return{k,t:(man?L('Margen indicado por ti.','Margin set by you.'):a.t)+sube,r,kg,seg}}
const texto=q=>`${q.s} × ${q.r}${q.seg?' s':''}${q.kg?' · '+kgT(q.kg):''}`;
/* TOPE: series por músculo en una sesión */
const TOPE=8,prin=e=>+Object.keys(e.m).find(m=>e.m[m]==1),orden=e=>e.m[2]==1?2:Object.keys(e.m).length>1?0:1;
// minutos por serie: tu ritmo real, corregido por el tipo de ejercicio (la barra pide más descanso y montaje; el core, menos)
const minSerie=(A,e)=>A.ritmo*(e.u=='s'?.65:e.m[2]==1?.75:e.q=='b'?1.25:Object.keys(e.m).length>1?1.05:.85);
const ficha=(A,id)=>{const e=porId.get(id),h=A.H.get(id);return e?{...e,v:h?h.ses.length:0}:h&&h.m&&Object.keys(h.m).length?{id,n:h.n,m:h.m,z:null,s:'g',q:'m',r:10,v:h.ses.length}:null};
// qué parte de tus series haces con cada tipo de material
function habitos(A){const c={b:0,d:0,m:0,n:0};let t=0;for(const h of A.H.values()){const q=porId.get(h.id)?.q||'m',k=h.ses.reduce((a,x)=>a+x.s.length,0);c[q]+=k;t+=k}for(const q in c)c[q]=t?c[q]/t:.25;return c}
function candidatos(A,S,modo){const F=S.fuerza||[],hab=habitos(A),si=S.si||'g';return[...new Set([...EJ.map(e=>e.id),...A.H.keys()])].map(id=>ficha(A,id)).filter(e=>e&&!S.out.includes(e.id)&&(porId.has(e.id)||A.H.get(e.id).ses.some(s=>s.s.some(x=>x[1])))&&(F.includes(e.id)||e.s.includes(si)&&(e.v||modo===2||modo===1&&hab[e.q]>=.1))).map(e=>({...e,hab:hab[e.q]}))}
/* todas las series que faltan para llegar a los objetivos, sin mirar el tiempo disponible
   modo: 0 los de siempre, 1 nuevos a tu medida, 2 la vía más rápida · S.para: 0 desde tu media, 1 desde lo que llevas esta semana */
function elige(A,S,modo){const b0=(S.para?A.sem[A.sem.length-1].v:A.base).map(Math.round),gap=S.goal.map((v,i)=>v-b0[i]),n={},F=S.fuerza||[],C=candidatos(A,S,modo);let tot=0;
  const quiere=e=>Object.keys(e.m).some(m=>S.goal[m]>b0[m])||F.includes(e.id),ef=new Map(C.map(e=>[e.id,efecto(e,S.pain)])),fuera=C.filter(e=>ef.get(e.id).r==3&&quiere(e)),C0=C.filter(e=>ef.get(e.id).r<3),pon=(e,q)=>{n[e.id]=(n[e.id]||0)+q;tot+=q;for(const m in e.m)gap[m]-=e.m[m]*q};
  C0.filter(e=>F.includes(e.id)).forEach(e=>pon(e,2));
  for(let k=0;k<400;k++){let best=0,bs=.4;for(const e of C0){const h=n[e.id]||0,f=ef.get(e.id).r,q=h&&f!=2?1:2;if(h+q>(f==2?4:12))continue;let s=0,p=0;for(const m in e.m){const g=Math.max(0,gap[m]),c=e.m[m]*q;s+=Math.min(c,g)-.45*Math.max(0,c-g);p=Math.max(p,e.m[m]*g/Math.max(1,S.niv[m]))}
      if(s<=0)continue;s=s/q;if(modo===2)s*=A.ritmo/minSerie(A,e);s+=.35*p+(modo===0?.02*Math.min(5,e.v):modo===1?.25*e.hab+(e.v?0:.1):0)+(h&&h<3?.2:0)-(h>=4?.12*Math.floor(h/4):0)-(f?.1:0);if(s>bs){bs=s;best=e}}if(!best)break;pon(best,n[best.id]&&ef.get(best.id).r!=2?1:2)}
  const l=C0.filter(e=>n[e.id]).sort((a,b)=>orden(a)-orden(b)).map(e=>linea(A,S,e,n[e.id]));
  return{l,gap,fuera,modo,falta:gap.reduce((a,g)=>a+Math.max(0,g),0),series:tot,reps:l.reduce((a,q)=>a+(q.seg?0:q.s*q.r),0),min:Math.round(l.reduce((a,q)=>a+q.min,0))}}
const linea=(A,S,e,s)=>({e,s,min:s*minSerie(A,e),f:efecto(e,S.pain),...dosis(e,A.H.get(e.id),S)});
// la vía rápida se compara con las otras dos: si alguna llega igual en menos minutos, gana esa
function total(A,S,modo=S.nov){const r=elige(A,S,modo);if(modo!==2)return r;return[r,elige(A,S,1),elige(A,S,0)].sort((a,b)=>Math.floor(a.falta)-Math.floor(b.falta)||a.min-b.min)[0]}
/* reparto del total en sesiones de como mucho «dur» minutos: mismas series, mismos minutos */
function reparte(A,S,t,dur){if(!t.l.length)return[];const tr=[];t.l.forEach(q=>{const k=Math.ceil(q.s/(q.f.r==2?2:4));for(let i=0;i<k;i++){const s=Math.floor((q.s+i)/k);tr.push({id:q.e.id,e:q.e,s,min:q.min*s/q.s})}});tr.sort((a,b)=>b.min-a.min);
  const urge=S.niv.map((v,i)=>1-Math.min(1,A.base[i]/v));
  for(let n=Math.max(1,Math.ceil(t.min/dur-.05));n<200;n++){const D=Array.from({length:n},()=>({l:[],min:0,h:[0,0,0,0,0,0,0]}));let ok=1;
    for(const q of tr){let best=0,bs=1e9;for(const d of D){if(d.l.some(x=>x.id===q.id)||d.l.length&&d.min+q.min>dur*1.06||Object.keys(q.e.m).some(m=>d.h[m]+q.e.m[m]*q.s>TOPE))continue;const c=d.min+2.5*d.h[prin(q.e)];if(c<bs){bs=c;best=d}}if(!best){ok=0;break}best.l.push(q);best.min+=q.min;for(const m in q.e.m)best.h[m]+=q.e.m[m]*q.s}
    if(ok)return D.map(d=>({l:d.l.sort((a,b)=>orden(a.e)-orden(b.e)).map(q=>[q.id,q.s]),min:d.min,u:d.l.reduce((a,q)=>a+q.s*urge[prin(q.e)],0)})).sort((a,b)=>b.u-a.u)}return[]}
/* una sesión con las dosis de hoy; si una molestia saca un ejercicio, busca otro para el mismo músculo */
function sesion(A,S,x){const C=candidatos(A,S,Math.max(1,S.nov)),us=new Set(x.map(q=>q[0])),l=[];for(let[id,s]of x){let e=ficha(A,id),cam='';if(!e)continue;const no=q=>efecto(q,S.pain).r==3||S.out.includes(q.id);
    if(no(e)){const o=C.filter(q=>!us.has(q.id)&&!no(q)&&q.m[prin(e)]==1).sort((a,b)=>(b.v?1:0)-(a.v?1:0)||b.hab-a.hab)[0];if(!o)continue;cam=e.n;us.add(o.id);e=o}
    if(efecto(e,S.pain).r==2)s=Math.min(2,s);l.push({...linea(A,S,e,s),cam})}
  return{l,series:l.reduce((a,q)=>a+q.s,0),reps:l.reduce((a,q)=>a+(q.seg?0:q.s*q.r),0),min:Math.round(l.reduce((a,q)=>a+q.min,0))}}
/* sesiones de la hoja de ruta ya hechas: entrenos con la rutina Strata desde que empezó, más las marcadas a mano */
const hechasR=(A,R)=>Math.min(R.ses.length,A.W.filter(w=>w.a>=R.ini&&R.ids.includes(w.r)).length+(R.mas||0));
const diaSes=(ini,i,por)=>masDias(ini,Math.floor(i*7/por));
/* cuerpo: descanso de cada músculo, estimado con las series y las horas desde que lo trabajaste */
function descanso(A){return GR.map((_,g)=>{let r=1,h=null,s=0;for(let k=A.W.length-1;k>=0;k--){const w=A.W[k],hs=Math.max(0,(A.hoy-w.b)/36e5);if(hs>96&&h!=null)break;let v=0,d=0;w.x.forEach(e=>{const m=musculos(e.id,A.extra),n=e.s.filter(x=>x[0]!=='w').length;if(m&&m[g]){v+=m[g]*n;if(m[g]==1)d+=n}});if(!v)continue;if(h==null&&d){h=hs;s=d}if(hs<=96)r=Math.min(r,hs/Math.min(72,18+6*v))}return{r,h,s,e:r>=1?2:r>=.6?1:0}})}
/* reparto del trabajo en las 4 semanas de la media: solo describe, no hay un número ideal */
const equilibrio=A=>{const b=A.base;return[[L('Pecho y hombro','Chest, shoulders'),b[4]+b[5],L('Espalda','Back'),b[3]],[L('Cuádriceps','Quads'),b[0],L('Glúteo e isquios','Glutes, hams'),b[1]],[L('Tren superior','Upper body'),b[3]+b[4]+b[5]+b[6],L('Tren inferior','Lower body'),b[0]+b[1]]]};
/* músculos principales de la rutina que ya se trabajaron hoy (true) o ayer (false) */
function reciente(A,l){const hoy=new Date(A.hoy).setHours(0,0,0,0),ayer=masDias(hoy,-1),r={};for(const h of A.H.values())for(const g in h.m||{})if(h.m[g]==1)r[g]=Math.max(r[g]||0,h.ses[h.ses.length-1].a);return[...new Set(l.map(q=>prin(q.e)))].filter(g=>r[g]>=ayer).map(g=>[g,r[g]>=hoy])}
/* rutina para Hevy y comparación con la que ya hay */
const paraHevy=r=>({title:'Strata',folder_id:null,notes:L('Creada con Strata. Se cambia desde la app; lo que edites a mano aquí se sustituye al actualizar.','Made with Strata. Change it in the app: edits made here are replaced on the next update.'),exercises:r.l.map(q=>({exercise_template_id:q.e.id,superset_id:null,rest_seconds:q.seg?60:q.r<=8?120:90,notes:q.t,sets:Array.from({length:q.s},()=>({type:'normal',weight_kg:q.kg??null,reps:q.seg?null:q.r,duration_seconds:q.seg?q.r:null,distance_meters:null}))}))});
const resumenRutina=x=>x.map(e=>{const s=e.s.filter(q=>q[0]!=='w'),f=s[0]||[];return{id:e.id,n:porId.get(e.id)?.n||e.t,d:texto({s:s.length,r:f[2]??f[3]??0,seg:f[2]==null&&f[3]!=null,kg:f[1]})}});
function cambios(nueva,vieja){const c=[];nueva.forEach(q=>{const a=vieja.find(e=>e.id===q.id);if(!a)c.push([L('Entra','In'),q.n,q.d]);else if(a.d!==q.d)c.push([L('Cambia','Change'),q.n,`${a.d} → ${q.d}`])});vieja.forEach(a=>nueva.some(q=>q.id===a.id)||c.push([L('Sale','Out'),a.n,a.d]));return c}
/* lo que empezaste y dejaste */
const fecha=(t,y)=>new Date(t).toLocaleDateString(LOC,{day:'numeric',month:'long',...(y?{year:'numeric'}:{})}),corta=t=>new Date(t).toLocaleDateString(LOC,{day:'numeric',month:'short'});
function abandonos(A){const o=[],hoy=A.hoy;
  for(const r of A.rutinas){if(r.t==='Strata'||!r.x.length)continue;const u=A.W.filter(w=>w.r===r.id),f=u.length?u[u.length-1].a:0;if(u.length&&u.length<=3&&hoy-f>21*DIA)o.push({k:'r:'+r.id,rt:r.t,n:L('Rutina ','Routine ')+r.t,d:Math.floor((hoy-f)/DIA),p:3,ids:r.x.map(e=>e.id).slice(0,3),x:u.length===1?L([`Un solo uso, el ${fecha(f)}. Como nueva.`,`Estrenada el ${fecha(f)}. Nadie ha vuelto.`,`Un día, el ${fecha(f)}, y si te he visto no me acuerdo.`],[`Used once, on ${fecha(f)}. Like new.`,`Opened on ${fecha(f)}. Nobody came back.`,`One day, ${fecha(f)}, and never spoken of again.`])[o.length%3]:L(`${u.length} usos. El último, el ${fecha(f)}.`,`${u.length} uses. The last one, on ${fecha(f)}.`),ses:u.length})}
  for(const h of A.H.values()){if(!h.m)continue;const n=h.ses.length,f=h.ses[n-1].a,d=Math.floor((hoy-f)/DIA),s=h.ses.reduce((a,x)=>a+x.s.length,0);if(d<=21)continue;
    o.push({k:'e:'+h.id,n:h.n,d,ids:[h.id],ses:n,p:(n>1?2:s>4?1.5:1)+Math.min(1,n/8)-d/400,x:n===1?(s>4?L(`${s} series el primer día. Demasiada ilusión.`,`${s} sets on day one. Too much love.`):L(`Una sola cita, el ${fecha(f)}. No hubo segunda.`,`One date, on ${fecha(f)}. There was no second.`)):n<4?L(`${n} sesiones y silencio desde el ${fecha(f)}.`,`${n} sessions, then silence since ${fecha(f)}.`):L(`Erais inseparables: ${n} sesiones. Hasta el ${fecha(f)}.`,`You were inseparable: ${n} sessions. Until ${fecha(f)}.`)})}
  o.sort((a,b)=>b.p-a.p);let r=0;return o.filter(q=>q.k[0]!=='r'||r++<2).slice(0,5)}
/* la semana, para compartir */
function noticias(A,i,niv){const s=A.sem[i],fin=masDias(s.t,7),v=s.v,rec=[],nue=[];
  for(const h of A.H.values()){const de=h.ses.filter(x=>x.a>=s.t&&x.a<fin),an=h.ses.filter(x=>x.a<s.t);if(!de.length)continue;const val=x=>Math.max(...x.s.map(q=>q[0]?e1(q[0],q[1]||0):q[1]||q[2]||0)),b=Math.max(...de.map(val));if(!an.length)nue.push({n:h.n,s:de[0].s});else{const p=Math.max(...an.map(val));if(b>p*1.005){const q=de.flatMap(x=>x.s).sort((x,y)=>(y[0]?e1(y[0],y[1]||0):y[1]||y[2]||0)-(x[0]?e1(x[0],x[1]||0):x[1]||x[2]||0))[0];rec.push({n:h.n,g:b/p,q})}}}
  rec.sort((a,b)=>b.g-a.g);const ult=N.map((_,g)=>{let u=0;for(const h of A.H.values())if(h.m&&h.m[g]==1)for(const x of h.ses)if(x.a<fin&&x.a>u)u=x.a;return u});
  let m=0;v.forEach((q,g)=>{const a=q/niv[g],b=v[m]/niv[m];if(a<b-.001||(Math.abs(a-b)<.001&&ult[g]<ult[m]))m=g});return{s,fin,v,rec,nue,m,ult:ult[m],todo:v.every((q,g)=>q>=niv[g])}}

/* de la respuesta de Hevy al formato corto que usa la app */
const seriesH=e=>(e.sets||[]).map(s=>[s.type==='warmup'?'w':'n',s.weight_kg||null,s.reps||null,s.duration_seconds||null,s.rpe??null]),
 compacta=w=>({id:w.id,t:w.title||L('Entreno','Workout'),r:w.routine_id||null,a:+new Date(w.start_time),b:+new Date(w.end_time),x:(w.exercises||[]).map(e=>({id:e.exercise_template_id,t:e.title,s:seriesH(e)}))}),
 compactaR=r=>({id:r.id,t:r.title,f:r.folder_id??null,c:+new Date(r.created_at),x:(r.exercises||[]).map(e=>({id:e.exercise_template_id,t:e.title,s:seriesH(e)}))}),
 GRUPOH={quadriceps:0,glutes:1,hamstrings:1,abductors:1,adductors:1,abdominals:2,lats:3,upper_back:3,lower_back:3,traps:3,chest:4,shoulders:5,biceps:6,triceps:6},
 fichaH=e=>[e.primary_muscle_group,...(e.secondary_muscle_groups||[])].filter(g=>g in GRUPOH).map(g=>GRUPOH[g]);
