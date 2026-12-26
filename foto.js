/* Finanças da casa: lê o TEXTO de uma foto de nota fiscal no próprio aparelho.
   Usa o Tesseract (vendor/tesseract, baixado só na primeira vez que se lê uma foto). A foto e o texto lido não saem do aparelho.
   O texto de uma foto vem com letras trocadas: quem confere e conserta os números é Nota.lerNotaFoto (nota.js).
   Uso: Foto.ler(arquivo, {aoAndar(texto), bastou(textos)}) -> lista de textos (a mesma foto lida de até três jeitos). */
(function(root){'use strict';
const BASE=new URL('vendor/tesseract/',document.baseURI).href;
let libP=null,workerP=null,aoAndar=null,vez=0;
/* o aparelho tem as instruções rápidas (SIMD)? iPhone antigo não tem: usa o leitor comum */
function simd(){try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))}catch(_){return false}}
function lib(){if(!libP)libP=new Promise((ok,falha)=>{const s=document.createElement('script');s.src=BASE+'tesseract.min.js';s.onload=()=>root.Tesseract?ok(root.Tesseract):falha(new Error('O leitor de fotos não abriu.'));
  s.onerror=()=>{libP=null;s.remove();falha(new Error('Não foi possível baixar o leitor de fotos. Confira a internet e tente de novo.'))};document.head.appendChild(s)});return libP}
function leitor(){if(!workerP)workerP=(async()=>{const T=await lib();
    const w=await T.createWorker('por',1,{workerPath:BASE+'worker.min.js',corePath:BASE+(simd()?'tesseract-core-simd-lstm.js':'tesseract-core-lstm.js'),langPath:BASE.replace(/\/$/,''),gzip:true,workerBlobURL:false,
      logger:m=>{if(aoAndar&&m&&m.status)try{aoAndar(m.status==='recognizing text'?'Lendo o texto da foto… '+Math.round((m.progress||0)*100)+'%':'Preparando o leitor de fotos…')}catch(_){}}});
    /* 6 = um bloco de texto alinhado (cupom); os espaços entre as colunas ficam, para separar nome, quantidade e valores */
    await w.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});return w})().catch(e=>{workerP=null;throw new Error(e&&/baixar|internet/i.test(e.message||'')?e.message:'Não foi possível abrir o leitor de fotos. Confira a internet e tente de novo.')});
  return workerP}
function abrirImagem(arq){
  if(typeof createImageBitmap==='function')return createImageBitmap(arq,{imageOrientation:'from-image'}).catch(()=>comImg(arq));
  return comImg(arq)}
function comImg(arq){return new Promise((ok,falha)=>{const im=new Image(),u=URL.createObjectURL(arq);im.onload=()=>{URL.revokeObjectURL(u);ok(im)};im.onerror=()=>{URL.revokeObjectURL(u);falha(new Error('Não consegui abrir essa imagem.'))};im.src=u})}
/* média de cada ponto com os vizinhos (quadrado de lado 2r+1), com a soma acumulada: uma passada só */
function fundo(g,w,h,r){const W=w+1,S=new Float64Array(W*(h+1));
  for(let y=0;y<h;y++){let l=0;for(let x=0;x<w;x++){l+=g[y*w+x];S[(y+1)*W+x+1]=S[y*W+x+1]+l}}
  const o=new Float32Array(w*h);
  for(let y=0;y<h;y++){const y0=Math.max(0,y-r),y1=Math.min(h,y+r+1);for(let x=0;x<w;x++){const x0=Math.max(0,x-r),x1=Math.min(w,x+r+1);
    o[y*w+x]=(S[y1*W+x1]-S[y0*W+x1]-S[y1*W+x0]+S[y0*W+x0])/((y1-y0)*(x1-x0))}}
  return o}
/* desenha a foto no tamanho pedido e devolve um quadro pronto para ler:
   canal: 'r' usa só o vermelho (marca d'água e fundo rosados do papel somem; a tinta escura fica); 'luz' usa o claro-escuro comum.
   O fundo é nivelado (sombra, papel amarelado) e o contraste é esticado */
function quadro(img,lado,canal,forte){const w0=img.width||img.naturalWidth,h0=img.height||img.naturalHeight,e=lado/Math.max(w0,h0),w=Math.max(1,Math.round(w0*e)),h=Math.max(1,Math.round(h0*e));
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const cx=cv.getContext('2d',{willReadFrequently:true});cx.imageSmoothingQuality='high';cx.drawImage(img,0,0,w,h);
  const d=cx.getImageData(0,0,w,h),p=d.data,g=new Float32Array(w*h);
  for(let i=0,j=0;i<p.length;i+=4,j++)g[j]=canal==='r'?p[i]:0.299*p[i]+0.587*p[i+1]+0.114*p[i+2];
  const f=fundo(g,w,h,Math.max(12,Math.round(Math.max(w,h)/70)));
  for(let i=0,j=0;i<p.length;i+=4,j++){let v=Math.min(255,g[j]*235/Math.max(1,f[j]));if(forte)v=Math.abs(v*1.6-140);v=v<0?0:v>255?255:v;p[i]=p[i+1]=p[i+2]=v;p[i+3]=255}
  cx.putImageData(d,0,0);return cv}
async function ler(arq,op){op=op||{};const g=++vez;aoAndar=op.aoAndar||null;
  const vale=()=>g===vez;
  if(aoAndar)aoAndar('Abrindo a foto…');
  const img=await abrirImagem(arq),w0=img.width||img.naturalWidth,h0=img.height||img.naturalHeight,maior=Math.max(w0,h0);
  if(!(maior>0))throw new Error('Não consegui abrir essa imagem.');
  /* tamanho de leitura: a letra do cupom precisa de uns 30 pontos de altura; foto pequena é ampliada, foto enorme é reduzida */
  const A=Math.min(2600,Math.max(1800,maior)),B=Math.min(3400,Math.round(A*1.5));
  const jeitos=[[A,'r',true],[B,'r',true],[A,'luz',false]],textos=[];
  const w=await leitor();
  for(const[lado,canal,forte]of jeitos){if(!vale())return null;
    const cv=quadro(img,lado,canal,forte);let r;
    try{r=await w.recognize(cv)}finally{cv.width=1;cv.height=1}
    if(!vale())return null;
    textos.push(r&&r.data&&r.data.text||'');
    if(op.bastou&&op.bastou(textos.slice()))break}
  try{if(img.close)img.close()}catch(_){}
  aoAndar=null;return textos}
/* desiste da leitura em andamento (fechou o formulário, escolheu outra foto) */
function parar(){vez++;aoAndar=null}
/* solta a memória do leitor (uns 20 MB) quando não vai mais usar */
function soltar(){vez++;const p=workerP;workerP=null;if(p)p.then(w=>w.terminate(),()=>{})}
root.Foto={ler,parar,soltar,quadro};
})(typeof window!=='undefined'?window:this);
