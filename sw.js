/* Finanças da casa: guarda os arquivos do app para ele abrir mesmo sem internet.
   Sempre tenta a rede primeiro (pega a versão nova na hora) e só usa a cópia guardada quando a rede falha.
   Os dados não passam por aqui: lançamentos vão direto para o Supabase. */
const CACHE='financas-v104',V=CACHE.replace('financas-v','');
/* scripts e estilo com a versão no endereço (index.html pede "app.js?v=54"; os módulos, "importar.js?v=54"): uma página nova nunca recebe
   um arquivo guardado de outra versão (com sinal ruim, esperaria a rede), e a página guardada usa os arquivos guardados da mesma versão */
const VERS=['app.js','importar.js','backup.js','viagem.js','evolucao.js','previsao.js','comercio.js','categoria.js','avisos.js','periodos.js','lancar.js','inicio.js','deslizar.js','analises.js','busca.js','extras.js','nota.js','foto.js','jsQR.js','leitorqr.js','styles.css','supabase.js','config.js'];
const APP=['./','index.html'].concat(VERS.map(u=>u+'?v='+V),['manifest.webmanifest','favicon.png','icon-192.png','apple-touch-icon.png']);
/* no-cache: a cópia guardada é sempre conferida no servidor, nunca vem do cache de 10 min do navegador (que logo depois de publicar ainda
   tem a versão velha); o que não mudou (jsQR, supabase…) responde "não mudou" em vez de baixar de novo */
/* v90: o leitor de QR code (ZXing, quase 1 MB) é guardado na instalação, junto com o app e sem impedir que ela termine se falhar.
   Na v89 ele era baixado na ativação, e enquanto isso abrir ou atualizar o app ficava esperando (com sinal ruim, mais de 10 s) */
const ZX=['vendor/zxing/zxing_reader.js','vendor/zxing/zxing_reader.wasm'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.all([c.addAll(APP.map(u=>new Request(u,{cache:'no-cache'}))),
  c.addAll(ZX.map(u=>new Request(u,{cache:'no-cache'}))).catch(()=>{})])).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url),local=u.origin===self.location.origin,fonte=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(!local&&!fonte)return;
  /* v90: o endereço de teste (pasta teste/) não usa service worker: nada dele entra na cópia guardada do app de verdade */
  if(local&&/\/teste\//.test(u.pathname))return;
  /* arquivos do app (js, css, imagens) sempre conferidos no servidor, sem o cache de 10 min do navegador, para não misturar
     versões; a página em si segue o pedido normal do navegador. Com sinal ruim, depois de 5 s usa a cópia guardada,
     e a resposta da rede, quando chegar, ainda atualiza a cópia (waitUntil) */
  /* a página também é conferida no servidor (antes ela podia vir do cache de 10 min, mais velha que o app.js);
     se o endereço redireciona, segue o pedido normal do navegador */
  const rede=local?fetch(r.url,{cache:'no-cache',credentials:'same-origin'}).then(res=>r.mode==='navigate'&&res.redirected?fetch(r):res):fetch(r);
  let salvo=null;
  /* endereço com versão é guardado com ela (outra versão é outro arquivo); o resto, sem a parte depois do "?" */
  const comVersao=local&&u.searchParams.has('v'),chave=u.origin+u.pathname+(comVersao?'?v='+u.searchParams.get('v'):'');
  const pronta=rede.then(res=>{if(res.ok){const copia=res.clone();salvo=caches.open(CACHE).then(c=>c.put(chave,copia)).catch(()=>{})}return res});
  e.waitUntil(pronta.then(()=>salvo,()=>{}));
  const guardado=()=>comVersao?caches.match(chave):caches.match(r,{ignoreSearch:true});
  const lento=new Promise(ok=>setTimeout(ok,5000)).then(guardado).then(m=>m||pronta);
  e.respondWith(Promise.race([pronta,lento]).catch(()=>guardado().then(m=>m||(r.mode==='navigate'?caches.match('index.html'):Response.error()))));
});
