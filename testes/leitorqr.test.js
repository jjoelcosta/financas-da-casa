// leitorqr.js: escolha da lente e recorte da mira (sem câmera)
const L=require('../leitorqr.js'),assert=require('assert');
const cam=(...n)=>n.map((label,i)=>({kind:'videoinput',label,deviceId:'d'+i}));
const qual=(...n)=>{const m=L.melhorLente(cam(...n));return m&&m.label};
assert.equal(qual('Câmera Frontal','Câmera Traseira','Câmera Traseira Tripla','Câmera Traseira Dupla com Ultra-angular'),'Câmera Traseira Tripla');
assert.equal(qual('Front Camera','Back Camera','Back Dual Wide Camera'),'Back Dual Wide Camera');
assert.equal(qual('Front Camera','Back Camera','Back Dual Camera'),null,'dupla com tele não ajuda de perto');
assert.equal(qual('Front Camera','Back Camera'),null);
assert.equal(qual('camera2 0, facing back','camera2 1, facing front'),null,'Android fica com a que o navegador deu');
assert.equal(qual('',''),null,'sem permissão os nomes vêm vazios');
// vídeo 1080x1920 numa tela 390x844: a mira cai no centro e o recorte cobre a mira com folga
let r=L.recorte(1080,1920,390,844,{x:55,y:231,w:280,h:280},.12);
assert(r.x>=0&&r.y>=0&&r.x+r.l<=1080&&r.y+r.l<=1920);
const e=Math.max(390/1080,844/1920);assert(r.l*e>=280*1.2&&r.l*e<=280*1.3);
assert(Math.abs((r.x+r.l/2)-540)<3);
// vídeo deitado (computador) e mira maior que o vídeo não passam da borda
r=L.recorte(640,480,390,844,{x:0,y:0,w:390,h:390},.5);assert(r.l<=480&&r.x>=0&&r.y>=0&&r.x+r.l<=640&&r.y+r.l<=480);
(async()=>{assert.equal(await L.ler({data:new Uint8ClampedArray(4),width:1,height:1}),'');console.log('leitorqr: ok')})();
