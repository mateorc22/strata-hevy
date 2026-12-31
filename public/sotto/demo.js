/* Deportista inventado, con problemas escondidos a propósito para que se vea trabajar a Sotto */
function ejemploS(hoy=Date.now()){let s=20261;const R=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},N=()=>Math.sqrt(-2*Math.log(R()+1e-9))*Math.cos(6.283*R()),id=n=>EJ.find(e=>e.k===n).id,lun=lunes(hoy),W=[];
  const E=(n,kg,r,q,x={})=>({n,kg,r,q,...x}),serie=(e,f)=>{const u=EJ.find(x=>x.k===e.n).u;let rep=Math.max(3,Math.round(u?e.r*f:((1+e.r/30)*f-1)*30));return{id:id(e.n),t:EJ.find(x=>x.k===e.n).i,s:Array.from({length:e.q},(_,i)=>{const r=Math.max(2,Math.round(rep*(1-(e.cae||.05)*i)));return['n',e.kg||null,u?null:r,u?r:null,null]})}};
  const T=44,peso=(b,p,k,paso=2.5)=>b+Math.floor(p*k/paso)*paso;
  const pon=(sem,dia,h,min,t,rid,l)=>{const a=new Date(lun);a.setDate(a.getDate()-7*sem+dia);a.setHours(h,Math.floor(R()*50),0,0);if(+a+min*6e4<hoy)W.push({id:'s'+sem+dia,t,r:rid,a:+a,b:+a+min*6e4,x:l.map(e=>serie(e,Math.exp(N()*.014)*(e.f||1)))})};
  for(let w=T;w>=0;w--){const p=T-w;if(w===26||w===25||w===24)continue; // vacaciones
    const inv=R()<.42&&w>4,banca=E('Press de banca',peso(55,p,.62),8,4,{cae:.06}),rem=E('Remo en polea',peso(50,p,.5),10,4,{f:inv?1:.94});
    pon(w,0,18,56,L('Empuje','Push'),'rA',[banca,E('Press inclinado, mancuernas',peso(18,p,.17,2),10,3),E('Elevación lateral',p<14?8:10,12,3,{cae:.03}),E('Tríceps con cuerda',peso(17.5,p,.22),12,3)]);
    let t=[E('Dominada',null,6+Math.floor(p/11),4,{cae:.1}),E('Jalón al pecho',peso(47.5,p,.42),10,3),E('Tirón a la cara',15,15,3),rem];if(inv)t=[rem,...t.slice(0,3)];if(R()>.75)t=t.filter(e=>e.n!=='Tirón a la cara');t.push(E('Curl de bíceps',peso(10,p,.09,2),10,3));pon(w,2,R()<.3?9:19,54,L('Tirón','Pull'),'rB',t);
    const m=[E('Press de hombros',peso(14,p,.14,2),10,3),E('Prensa de piernas',peso(90,p,1.5,5),10,3),E('Curl femoral tumbado',30,12,2)];if(w%4===0)m.push(E('Plancha',null,45,2));if(w%5)pon(w,4,18,47,L('Mixto','Mixed'),'rC',m)}
  const u=W.filter(w=>w.r==='rC').pop();if(u){const e=u.x[0];e.s=e.s.map(x=>[...x]);e.s[0][1]*=10}
  const RR=(i,t,x)=>({id:i,t,c:hoy-300*DIA,x:x.map(n=>({id:id(n),t:n,s:Array.from({length:3},()=>['n',null,10,null])}))});
  return{w:W,r:[RR('rA',L('Empuje','Push'),['Press de banca','Press inclinado, mancuernas','Elevación lateral','Tríceps con cuerda','Fondos']),RR('rB',L('Tirón','Pull'),['Dominada','Jalón al pecho','Tirón a la cara','Remo en polea']),RR('rC',L('Mixto','Mixed'),['Press de hombros','Prensa de piernas','Curl femoral tumbado'])]}}
