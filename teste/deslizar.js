/* Finanças da casa: deslizar uma linha da lista para a esquerda mostra Repetir, Editar e Excluir (v88).
   Deslizar.ligar(elemento, acoes)  acoes() -> [[nome, ícone, cor, função], ...] na hora de abrir
   Deslizar.fechar()
   Sem o dedo: botão direito do mouse na linha, ou seta para a esquerda no teclado (Esc fecha). As mesmas ações estão na folha
   que abre ao tocar na linha. Deslizar nunca exclui sozinho: é preciso tocar em Excluir, e o aviso traz Desfazer.
   destino() decide se o gesto abre ou volta (também no Node). */
(function(root){'use strict';
const L=typeof WeakMap==='function'?new WeakMap():null,LARG=70,CH='fin.dica-deslizar';
let aberto=null,g=null,semClique=0,fechouEm=-1e9;
/* dx: quanto a linha andou (negativo = esquerda); vel: pontos por ms no fim do gesto; larg: largura das ações */
function destino(dx,vel,larg,era){if(vel<-.35&&dx<-12)return true;if(vel>.35)return false;return -dx>larg*(era?.7:.4)}
function ligar(el,acoes){if(L&&el){L.set(el,acoes);el.setAttribute('data-dz','')}return el}
function camada(el){const ac=(L.get(el)()||[]).filter(Boolean);if(!ac.length)return null;
  const pai=el.parentElement,c=h('div',{class:'dz-acoes so-tela',role:'group','aria-label':'Ações do lançamento'},ac.map(([nome,ico,cor,fn])=>h('button',{type:'button',class:'dz-bt dz-'+cor,onclick(ev){ev.stopPropagation();fechar(true);fn()}},svgIco(ico,20),h('span',null,nome))));
  /* antes de medir: a posição da linha é contada a partir do cartão */pai.classList.add('dz-pai');c.style.top=el.offsetTop+'px';c.style.height=el.offsetHeight+'px';c.style.width=ac.length*LARG+'px';el.classList.add('dz-linha');pai.insertBefore(c,el.nextSibling);
  return{el,c,larg:ac.length*LARG,x:0}}
const mover=(a,x)=>{a.x=x;a.el.style.transform=x?'translate3d('+x+'px,0,0)':''};
function tirar(a){a.c.remove();a.el.classList.remove('dz-linha','dz-solta');a.el.style.transform=''}
function fechar(ja){const a=aberto;if(!a)return;aberto=null;if(!a.el.isConnected||ja){tirar(a);return}
  a.el.classList.add('dz-solta');mover(a,0);setTimeout(()=>{if(!aberto||aberto.el!==a.el)tirar(a);else a.c.remove()},220)}
function abrir(a){if(aberto&&aberto!==a)fechar();aberto=a;a.el.classList.add('dz-solta');mover(a,-a.larg);viuDica(true)}
function abrirSemDedo(el,foco){if(aberto&&aberto.el===el){fechar();return}fechar(true);const a=camada(el);if(!a)return;void a.el.offsetWidth;abrir(a);if(foco){const b=a.c.querySelector('button');if(b)b.focus({preventScroll:true})}}
/* a dica aparece até a pessoa deslizar uma vez ou fechar */
const dicaVista=()=>{try{return localStorage.getItem(CH)==='1'}catch(_){return false}};
function viuDica(guardaLugar){if(dicaVista())return;try{localStorage.setItem(CH,'1')}catch(_){}const d=document.querySelector('.dz-dica');if(!d)return;
  /* v90: pelo gesto, a dica fica invisível no mesmo lugar (tirá-la fazia a lista subir 60 px e os botões saíam de baixo do dedo); some no próximo desenho */
  if(guardaLugar){d.style.visibility='hidden';d.setAttribute('aria-hidden','true')}else d.remove()}
function dica(){if(dicaVista()||!(root.matchMedia&&root.matchMedia('(pointer:coarse)').matches))return null;
  return h('p',{class:'dz-dica so-tela'},svgIco('esq',18),h('span',null,'Deslize um lançamento para a esquerda para repetir, editar ou excluir.'),h('button',{type:'button','aria-label':'Fechar a dica',onclick:()=>viuDica()},svgIco('fechar',16)))}
if(typeof document!=='undefined'&&L){
  const linha=t=>t&&t.closest?t.closest('[data-dz]'):null;
  document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||!e.isPrimary)return;
    semClique=0;/* toque novo: o clique do gesto anterior já passou */
    if(aberto&&!aberto.el.isConnected)aberto=null;
    if(aberto&&!aberto.c.contains(e.target)&&linha(e.target)!==aberto.el){fechar();semClique=Date.now()+400;fechouEm=Date.now()}
    const el=linha(e.target);if(!el||!L.has(el))return;
    g={el,id:e.pointerId,x0:e.clientX,y0:e.clientY,x:e.clientX,t:e.timeStamp,vel:0,a:null,era:!!aberto&&aberto.el===el}},true);
  document.addEventListener('pointermove',e=>{if(!g||e.pointerId!==g.id)return;const dx=e.clientX-g.x0,dy=e.clientY-g.y0;
    if(!g.a){if(Math.abs(dx)<9&&Math.abs(dy)<9)return;if(Math.abs(dy)>=Math.abs(dx)||dx>0&&!g.era){g=null;return}
      g.a=g.era?aberto:camada(g.el);if(!g.a){g=null;return}g.base=g.era?-g.a.larg:0;g.el.classList.remove('dz-solta');try{g.el.setPointerCapture(g.id)}catch(_){}}
    const dt=e.timeStamp-g.t;if(dt>0)g.vel=.6*((e.clientX-g.x)/dt)+.4*g.vel;g.x=e.clientX;g.t=e.timeStamp;
    let x=Math.min(0,g.base+dx);if(x<-g.a.larg)x=-g.a.larg-(-x-g.a.larg)*.25;/* depois do fim, a linha resiste */mover(g.a,x)},true);
  const fim=e=>{if(!g||e.pointerId!==g.id)return;const q=g;g=null;if(!q.a)return;semClique=Date.now()+400;
    if(e.type!=='pointercancel'&&destino(q.a.x,q.vel,q.a.larg,q.era))abrir(q.a);else{aberto=q.a;fechar()}};
  document.addEventListener('pointerup',fim,true);document.addEventListener('pointercancel',fim,true);
  document.addEventListener('click',e=>{/* o toque que terminou um gesto, ou que fechou outra linha, não abre o lançamento */
    if(Date.now()<semClique&&!(e.target.closest&&e.target.closest('.dz-acoes'))&&linha(e.target)&&e.isTrusted){semClique=0;e.preventDefault();e.stopPropagation();return}
    /* tocar na linha aberta só fecha */
    if(aberto&&linha(e.target)===aberto.el&&e.isTrusted){e.preventDefault();e.stopPropagation();fechar()}
    else if(aberto&&!aberto.c.contains(e.target))fechar()},true);
  document.addEventListener('contextmenu',e=>{const el=linha(e.target);if(!el||!L.has(el))return;e.preventDefault();g=null;abrirSemDedo(el)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&aberto){const el=aberto.el;fechar();const b=el.matches('button')?el:el.querySelector('button');if(b)b.focus({preventScroll:true});return}
    if(e.key!=='ArrowLeft'||e.altKey||e.ctrlKey||e.metaKey||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return;const el=linha(e.target);if(el&&L.has(el)){e.preventDefault();abrirSemDedo(el,true)}});
}
/* aberto(): há linha aberta, ou o toque em andamento acabou de fechar uma (v90) */
const api={ligar,fechar,destino,dica,aberto:()=>!!aberto||Date.now()-fechouEm<600};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.Deslizar=api;
})(typeof window!=='undefined'?window:globalThis);
