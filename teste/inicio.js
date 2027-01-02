/* Finanças da casa: as peças da tela inicial em painel (v88).
   Inicio.sobra(c,m)      "R$ x sobraram neste mês", embaixo do saldo
   Inicio.anel(c,m)       quanto do mês já foi: contra a meta de gastos, se houver; senão, contra o que entrou
   Inicio.dica(m)         o alerta mais importante do mês numa frase só
   Inicio.olho()          botão de ocultar os valores; Inicio.esconder(raiz) aplica
   Só desenham: os números vêm prontos de calc() e dos Avisos. Funciona no navegador (global Inicio); conta() também no Node. */
(function(root){'use strict';
const CH='fin.oculto';
let oculto=null;
const escondido=()=>{if(oculto===null)try{oculto=localStorage.getItem(CH)==='1'}catch(_){oculto=false}return oculto};
function guardar(v){oculto=!!v;try{if(v)localStorage.setItem(CH,'1');else localStorage.removeItem(CH)}catch(_){}}

/* o que o anel mostra. Valores em centavos. null = não há com o que comparar */
function conta({meta,gastos,entradas,saidas,falta=0}){
  if(meta>0)return{tipo:'meta',usado:gastos,base:meta,p:Math.round(gastos/meta*100),resta:meta-gastos-falta,falta};
  if(entradas>0)return{tipo:'entradas',usado:saidas,base:entradas,p:Math.round(saidas/entradas*100),resta:entradas-saidas};
  return null}

function sobra(c,m){if(m>S.mesHoje||!c.entradas&&!c.saidas)return null;
  const v=c.entradas-c.saidas,atual=m===S.mesHoje,ok=v>=0;
  return h('p',{class:'hero-sobra num so-tela'+(ok?'':' menos')},h('b',null,svgIco(ok?'subir':'descer',14),brl(Math.abs(v))),
    h('span',null,ok?(atual?'sobrando neste mês':'sobraram neste mês'):(atual?'a mais em saídas neste mês':'a mais em saídas')))}

function desenhoAnel(p,cls){const r=26,v=2*Math.PI*r,x=Math.max(0,Math.min(100,p)),NS='http://www.w3.org/2000/svg';
  const s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 64 64');s.setAttribute('aria-hidden','true');
  const c=(k,o)=>{const e=document.createElementNS(NS,'circle');for(const[a,b]of Object.entries(Object.assign({cx:32,cy:32,r,fill:'none','stroke-width':8,class:k},o||{})))e.setAttribute(a,b);s.append(e)};
  c('an-fundo');if(x>0)c('an-valor',{'stroke-dasharray':(v*x/100).toFixed(2)+' '+v.toFixed(2),transform:'rotate(-90 32 32)','stroke-linecap':'round'});
  return h('span',{class:'anel '+cls},s,h('b',{class:'num'},(p>999?'999+':p)+'%'))}

function anel(c,m){const meta=cents(cfg().metaGastos),d=conta({meta,gastos:c.gastosC!=null?c.gastosC:c.gastos,entradas:c.entradas,saidas:c.saidas,falta:m===S.mesHoje&&c.contasFalta||0});if(!d||m>S.mesHoje)return null;
  const passou=d.resta<0,cls=passou?'ruim':d.p>=85?'atento':'bom',temForm=typeof formMetasMes==='function';
  const frase=d.tipo==='meta'?[passou?(d.usado<=d.base?'Com as contas a pagar, passa ':'Passou '):m===S.mesHoje?'Pode gastar mais ':'Sobraram ',h('b',{class:cls},brl(Math.abs(d.resta))),passou?' da meta de '+brl(d.base):' de '+brl(d.base)]
    :['do que entrou no mês'+(passou?': saiu mais do que entrou':'')];
  return h('section',{class:'card painel-mes so-tela','aria-label':d.tipo==='meta'?'Meta de gastos do mês':'Quanto do mês já foi'},desenhoAnel(d.p,cls),
    h('div',{class:'pm-meio'},h('span',{class:'pm-rot'},d.tipo==='meta'?'Gastos e contas pagas':'Já saiu'),h('strong',{class:'num'},brl(d.usado)),h('span',{class:'pm-sub num'},frase)),
    temForm?h('button',{type:'button',class:'pm-meta'+(d.tipo==='meta'?' curta':''),onclick:()=>formMetasMes(),'aria-label':d.tipo==='meta'?'Mudar a meta de gastos do mês':'Definir uma meta de gastos do mês'},d.tipo==='meta'?'Meta':'Definir meta'):null)}

function dica(m){if(m!==S.mesHoje||typeof alertasAvisos!=='function'||!temAvisos()||faltaAvisos(m).length)return null;
  let a=null,n=0;try{const at=alertasAvisos(gastosAvisos()).ativos;a=at[0];n=at.length}catch(_){}
  if(!a)return null;
  return h('button',{type:'button',class:'dica-mes so-tela',onclick:()=>abrirAlerta(a)},h('span',{class:'dm-ico','aria-hidden':'true'},svgIco('dica',20)),
    h('span',{class:'dm-t'},h('b',null,a.titulo),h('small',{class:'num'},a.texto)),n>1?h('span',{class:'dm-n num','aria-label':'mais '+(n-1)},'+'+(n-1)):svgIco('dir',16))}

/* valores escondidos: todo número de dinheiro da tela fica borrado, e o leitor de tela não o lê. As folhas abertas por um toque mostram normalmente */
/* v90: sem lookbehind, a busca "para trás" (o Safari antes do iOS 16.4 não carrega o arquivo inteiro): o caractere antes do número vem no grupo 2 e fica fora do valor */
const DIN=/R\$|\d,\d\d(?!\d)/,VAL=/(-?\u2060?R\$\s?[\d.]+(?:,\d\d)?)|(^|[^\d,.])(-?\d[\d.]*,\d\d)(?!\d)/g;
/* valores de um texto: [{i: posição, t: o valor}] */
function valoresDe(s){VAL.lastIndex=0;return[...String(s).matchAll(VAL)].map(m=>m[1]?{i:m.index,t:m[1]}:{i:m.index+m[2].length,t:m[3]})}
const semValores=s=>String(s).replace(VAL,(x,a,p)=>a?'valor oculto':p+'valor oculto');
let vigia=null;
/* v89: só o valor fica borrado (a frase e o botão em volta continuam legíveis); quando o texto do elemento é só o valor, a marca fica no elemento.
   A tela que troca um texto depois de desenhada (filtro, busca) é borrada de novo */
function borrar(raiz){const w=document.createTreeWalker(raiz,NodeFilter.SHOW_TEXT),T=[];
  while(w.nextNode()){const t=w.currentNode,e=t.parentElement;if(!e||!DIN.test(t.data)||/^(OPTION|SCRIPT|STYLE|TEXTAREA)$/.test(e.tagName)||e.closest('.val-oculto'))continue;T.push(t)}
  const marca=e=>{e.classList.add('val-oculto');e.setAttribute('aria-label','valor oculto')};
  for(const t of T){const e=t.parentElement;if(!e||e.closest('.val-oculto'))continue;
    /* o número grande vem partido (R$, reais, centavos): esconde o conjunto */
    const p=e.closest('.ng-rs,.ng-c,.hl-rs');if(p){marca(p.parentElement);continue}
    const s=t.data,ms=valoresDe(s);if(!ms.length)continue;
    if(e.childNodes.length===1&&ms.length===1&&ms[0].t.length===s.trim().length){marca(e);continue}
    const f=document.createDocumentFragment();let i=0;for(const m of ms){if(m.i>i)f.append(s.slice(i,m.i));const sp=document.createElement('span');sp.textContent=m.t;marca(sp);f.append(sp);i=m.i+m.t.length}
    if(i<s.length)f.append(s.slice(i));t.replaceWith(f)}
  for(const e of raiz.querySelectorAll('[data-din]'))marca(e);
  /* texto de barra e dica que dizem o valor em voz alta */
  raiz.querySelectorAll('[aria-label],[title]').forEach(e=>{for(const k of['aria-label','title']){const v=e.getAttribute(k);if(v&&DIN.test(v)){const n=semValores(v);if(n!==v)e.setAttribute(k,n)}}})}
function esconder(raiz){const on=escondido();document.documentElement.classList.toggle('valores-ocultos',on);
  if(vigia){vigia.disconnect();vigia=null}if(!on)return;borrar(raiz);
  if(typeof MutationObserver==='function'){let t=0;vigia=new MutationObserver(()=>{clearTimeout(t);t=setTimeout(()=>{if(!vigia||!escondido())return;vigia.disconnect();try{borrar(raiz)}finally{if(vigia)vigia.observe(raiz,{subtree:true,childList:true,characterData:true})}},0)});
    vigia.observe(raiz,{subtree:true,childList:true,characterData:true})}}
function olho(){const on=escondido();return h('button',{type:'button',class:'hero-olho so-tela','aria-pressed':String(on),'aria-label':'Ocultar os valores',title:on?'Mostrar os valores':'Ocultar os valores',
  onclick(){guardar(!on);render(true);const b=document.querySelector('.hero-olho');if(b)try{b.focus({preventScroll:true})}catch(_){}}},svgIco(on?'olhoFechado':'olho',20))}
const api={conta,sobra,anel,dica,olho,esconder,escondido,guardar,valoresDe,semValores};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.Inicio=api;
})(typeof window!=='undefined'?window:globalThis);
