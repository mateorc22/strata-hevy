/* Solo recibe avisos: no guarda páginas ni datos */
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(x){}e.waitUntil(self.registration.showNotification(String(d.t||'Sotto').slice(0,80),{body:String(d.b||'').slice(0,300),icon:'simbolo-192.png',badge:'simbolo-96.png',tag:'sotto-'+(d.k||'x')}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const c=l.find(x=>new URL(x.url).pathname.startsWith('/sotto/'));return c?c.focus():self.clients.openWindow('/sotto/')}))});
