// Önce internet, yoksa kayıtlı kopya
self.addEventListener('fetch',e=>{if(e.request.method!='GET')return;e.respondWith(fetch(e.request).then(r=>{const k=r.clone();caches.open('pt').then(c=>c.put(e.request,k));return r}).catch(()=>caches.match(e.request)))});
