// Se carga antes de pintar: modo claro u oscuro, idioma y unidades, para no enseñar nada equivocado.
{let a={};window.CLAVE=(document.currentScript&&document.currentScript.dataset.clave)||'strata3';try{a=JSON.parse(localStorage.getItem(CLAVE)||'{}')||{}}catch(e){}
const nav=navigator.language||'';
window.LG=a.lang==='es'||a.lang==='en'?a.lang:/^es/i.test(nav)?'es':'en';
window.LB=typeof a.lb==='boolean'?a.lb:/^en-(US|LR)/i.test(nav);
window.L=(es,en)=>window.LG==='en'?en:es;
document.documentElement.lang=window.LG;
window.aplicaModo=()=>{const r=document.documentElement,v=r.dataset.theme,q=window.modoStrata||a.modo;r.dataset.m=q==='claro'||q==='oscuro'?q:v?(v==='dark'?'oscuro':'claro'):matchMedia('(prefers-color-scheme:dark)').matches?'oscuro':'claro'};aplicaModo()}
