/* Finanças da casa: guarda os arquivos do app para ele abrir mesmo sem internet.
   Sempre tenta a rede primeiro (pega a versão nova na hora) e só usa a cópia guardada quando a rede falha.
   Os dados não passam por aqui: lançamentos vão direto para o Supabase. */
const CACHE='financas-v1';
const APP=['./','index.html','app.js','styles.css','supabase.js','config.js','manifest.webmanifest','favicon.png','icon-192.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(APP)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url),local=u.origin===self.location.origin,fonte=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(!local&&!fonte)return;
  e.respondWith(fetch(r).then(res=>{
    if(res.ok||res.type==='opaque'){const copia=res.clone();caches.open(CACHE).then(c=>c.put(r,copia)).catch(()=>{})}
    return res;
  }).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||(r.mode==='navigate'?caches.match('index.html'):Response.error()))));
});
