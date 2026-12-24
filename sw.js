/* Finanças da casa: guarda os arquivos do app para ele abrir mesmo sem internet.
   Sempre tenta a rede primeiro (pega a versão nova na hora) e só usa a cópia guardada quando a rede falha.
   Os dados não passam por aqui: lançamentos vão direto para o Supabase. */
const CACHE='financas-v52';
const APP=['./','index.html','app.js','importar.js','backup.js','viagem.js','evolucao.js','previsao.js','comercio.js','categoria.js','avisos.js','periodos.js','extras.js','nota.js','jsQR.js','styles.css','supabase.js','config.js','manifest.webmanifest','favicon.png','icon-192.png','apple-touch-icon.png'];
/* no-cache: a cópia guardada é sempre conferida no servidor, nunca vem do cache de 10 min do navegador (que logo depois de publicar ainda
   tem a versão velha); o que não mudou (jsQR, supabase…) responde "não mudou" em vez de baixar de novo */
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(APP.map(u=>new Request(u,{cache:'no-cache'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url),local=u.origin===self.location.origin,fonte=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(!local&&!fonte)return;
  /* arquivos do app (js, css, imagens) sempre conferidos no servidor, sem o cache de 10 min do navegador, para não misturar
     versões; a página em si segue o pedido normal do navegador. Com sinal ruim, depois de 5 s usa a cópia guardada,
     e a resposta da rede, quando chegar, ainda atualiza a cópia (waitUntil) */
  /* a página também é conferida no servidor (antes ela podia vir do cache de 10 min, mais velha que o app.js);
     se o endereço redireciona, segue o pedido normal do navegador */
  const rede=local?fetch(r.url,{cache:'no-cache',credentials:'same-origin'}).then(res=>r.mode==='navigate'&&res.redirected?fetch(r):res):fetch(r);
  let salvo=null;
  const pronta=rede.then(res=>{if(res.ok){const copia=res.clone();salvo=caches.open(CACHE).then(c=>c.put(u.origin+u.pathname,copia)).catch(()=>{})}return res});
  e.waitUntil(pronta.then(()=>salvo,()=>{}));
  const lento=new Promise(ok=>setTimeout(ok,5000)).then(()=>caches.match(r,{ignoreSearch:true})).then(m=>m||pronta);
  e.respondWith(Promise.race([pronta,lento]).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||(r.mode==='navigate'?caches.match('index.html'):Response.error()))));
});
