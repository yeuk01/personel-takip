// İlk açılışta dosyaları saklar; sonra önce internet, yoksa kayıtlı kopya
const DOSYA=['./','index.html','manifest.webmanifest','icon.png','https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open('pt').then(c=>c.addAll(DOSYA)))});
self.addEventListener('fetch',e=>{if(e.request.method!='GET')return;e.respondWith(fetch(e.request).then(r=>{const k=r.clone();if(r.ok)caches.open('pt').then(c=>c.put(e.request,k));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
