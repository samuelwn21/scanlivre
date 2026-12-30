// Rede primeiro. Sem internet, usa a copia guardada.
const C='scanlivre',F=['./','codigos.json','falhas_pt.json','extras.json','biblioteca.json','carros.json','carro3d.js','mapa.js','app.js','som.js','ranking.js','logs.js','elm.js','pista.js','pistacalc.js','pistaexemplo.js','roteirocalc.js','roteiro.js','guia.js','guiado.js','arquivo.js','marchas.js','arrancadacalc.js','arrancada.js','desafiocalc.js','moto.js','privacidade.html','desafio.js','minimapa.js','three.module.min.js','manifest.webmanifest','icone192.png','icone512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin)return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,k)))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode=='navigate'?caches.match('./'):Response.error()))))});
