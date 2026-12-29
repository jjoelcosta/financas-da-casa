/* Finanças da casa: acha o QR code da nota numa imagem da câmera ou de uma foto, no próprio aparelho.
   Usa o ZXing (vendor/zxing, baixado só ao abrir a câmera). Enquanto ele não chega, ou se não abrir, quem lê é o jsQR.
   A imagem não sai do aparelho.
   Uso: await LeitorQR.ler(imagem)            -> texto do QR, ou ''   (imagem = {data,width,height})
        await LeitorQR.abrirCamera(ok)        -> câmera de trás que focaliza melhor de perto; ok() diz se ainda é para abrir
        LeitorQR.ajustes(faixa)               -> zoom, luz e foco que a câmera aceita */
(function(root){'use strict';
const BASE=typeof document!=='undefined'?new URL('../vendor/zxing/',document.baseURI).href:'';
let motor=null,motorP=null,vez=0,melhorId='';
function preparar(){if(motorP)return motorP;motorP=new Promise((ok,falha)=>{const s=document.createElement('script');s.src=BASE+'zxing_reader.js';
    s.onload=()=>root.ZXingWASM?ok(root.ZXingWASM):falha(new Error('sem leitor'));s.onerror=()=>{s.remove();falha(new Error('sem leitor'))};document.head.appendChild(s)})
  .then(async Z=>{await Z.prepareZXingModule({overrides:{locateFile:f=>BASE+f},fireImmediately:true});motor=Z}).catch(()=>{motorP=null});
  return motorP}
function comJsQR(im){if(typeof jsQR==='undefined')return'';const r=jsQR(im.data,im.width,im.height,{inversionAttempts:'dontInvert'});return r&&r.data?r.data:''}
async function ler(im,insistir){vez++;
  if(motor){try{const r=await motor.readBarcodes(im,{formats:['QRCode'],tryHarder:true,maxNumberOfSymbols:1}),t=r&&r[0]&&r[0].isValid!==false?r[0].text:'';if(t)return t}catch(_){motor=null}
    /* de vez em quando o outro leitor também olha: cada um acerta imagens que o outro perde */
    return insistir||vez%4===0?comJsQR(im):''}
  return comJsQR(im)}
/* Câmera do iPhone com mais de uma lente: a "tripla" e a "dupla com ultra-angular" trocam de lente sozinhas para focar de perto,
   como faz o app Câmera. A "Câmera traseira" comum, que o navegador entrega por padrão, fica embaçada a menos de uns 20 cm */
function melhorLente(lista){const n=d=>String(d.label||'').toLowerCase(),tras=lista.filter(d=>d.kind==='videoinput'&&d.deviceId&&/back|rear|trás|tras|traseira/.test(n(d)));
  return tras.find(d=>/tripl/.test(n(d)))||tras.find(d=>/(dual|dupl)/.test(n(d))&&/(wide|ultra|angular)/.test(n(d)))||null}
const TAM={width:{ideal:1920},height:{ideal:1080}};
const pedir=v=>navigator.mediaDevices.getUserMedia({video:Object.assign({},v,TAM),audio:false});
const parar=s=>s.getTracks().forEach(t=>t.stop());
async function abrirCamera(ok){
  if(melhorId)try{return await pedir({deviceId:{exact:melhorId}})}catch(_){melhorId=''}
  const s=await pedir({facingMode:{ideal:'environment'}});
  /* os nomes das câmeras só aparecem depois da permissão */
  let m=null;try{m=melhorLente(await navigator.mediaDevices.enumerateDevices());const t=s.getVideoTracks()[0],at=t&&t.getSettings?t.getSettings().deviceId:'';if(m&&m.deviceId===at)m=null}catch(_){m=null}
  if(!m||(ok&&!ok()))return s;
  parar(s);
  try{const b=await pedir({deviceId:{exact:m.deviceId}});melhorId=m.deviceId;return b}catch(_){return pedir({facingMode:{ideal:'environment'}})}}
function ajustes(faixa){let c={};try{c=faixa&&faixa.getCapabilities?faixa.getCapabilities()||{}:{}}catch(_){}
  const aplica=o=>{try{const p=faixa.applyConstraints({advanced:[o]});return p&&p.then?p.then(()=>true,()=>false):Promise.resolve(true)}catch(_){return Promise.resolve(false)}};
  const z=c.zoom&&c.zoom.max>=1.5?{min:Math.max(1,c.zoom.min||1),max:c.zoom.max}:null;
  if(Array.isArray(c.focusMode)&&c.focusMode.includes('continuous'))aplica({focusMode:'continuous'});
  return{zoom:z,luz:c.torch===true||Array.isArray(c.torch)&&c.torch.includes(true),porZoom:v=>aplica({zoom:Math.min(z.max,Math.max(z.min,v))}),porLuz:v=>aplica({torch:!!v})}}
/* onde está a mira, em pontos do vídeo (o vídeo cobre a tela: sobra dos lados ou em cima fica escondida), com folga em volta */
function recorte(vw,vh,tw,th,mira,folga){const e=Math.max(tw/vw,th/vh),ox=(vw*e-tw)/2,oy=(vh*e-th)/2,l=mira.w*(1+2*folga);
  const cx=(mira.x+mira.w/2+ox)/e,cy=(mira.y+mira.h/2+oy)/e,s=Math.min(l/e,vw,vh);
  return{x:Math.round(Math.min(Math.max(0,cx-s/2),vw-s)),y:Math.round(Math.min(Math.max(0,cy-s/2),vh-s)),l:Math.round(s)}}
const api={preparar,ler,abrirCamera,ajustes,melhorLente,recorte,comMotor:()=>!!motor};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.LeitorQR=api;
})(typeof window!=='undefined'?window:globalThis);
