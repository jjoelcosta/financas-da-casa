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
function conta({meta,gastos,entradas,saidas}){
  if(meta>0)return{tipo:'meta',usado:gastos,base:meta,p:Math.round(gastos/meta*100),resta:meta-gastos};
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

function anel(c,m){const meta=cents(cfg().metaGastos),d=conta({meta,gastos:c.gastos,entradas:c.entradas,saidas:c.saidas});if(!d||m>S.mesHoje)return null;
  const passou=d.resta<0,cls=passou?'ruim':d.p>=85?'atento':'bom',temForm=typeof formMetasMes==='function';
  const frase=d.tipo==='meta'?[passou?'Passou ':m===S.mesHoje?'Pode gastar mais ':'Sobraram ',h('b',{class:cls},brl(Math.abs(d.resta))),passou?' da meta de '+brl(d.base):' de '+brl(d.base)]
    :['do que entrou no mês'+(passou?': saiu mais do que entrou':'')];
  return h('section',{class:'card painel-mes so-tela','aria-label':d.tipo==='meta'?'Meta de gastos do mês':'Quanto do mês já foi'},desenhoAnel(d.p,cls),
    h('div',{class:'pm-meio'},h('span',{class:'pm-rot'},d.tipo==='meta'?'Gastos do dia a dia':'Já saiu'),h('strong',{class:'num'},brl(d.usado)),h('span',{class:'pm-sub num'},frase)),
    temForm?h('button',{type:'button',class:'pm-meta'+(d.tipo==='meta'?' curta':''),onclick:()=>formMetasMes(),'aria-label':d.tipo==='meta'?'Mudar a meta de gastos do mês':'Definir uma meta de gastos do mês'},d.tipo==='meta'?'Meta':'Definir meta'):null)}

function dica(m){if(m!==S.mesHoje||typeof alertasAvisos!=='function'||!temAvisos()||faltaAvisos(m).length)return null;
  let a=null,n=0;try{const at=alertasAvisos(gastosAvisos()).ativos;a=at[0];n=at.length}catch(_){}
  if(!a)return null;
  return h('button',{type:'button',class:'dica-mes so-tela',onclick:()=>abrirAlerta(a)},h('span',{class:'dm-ico','aria-hidden':'true'},svgIco('dica',20)),
    h('span',{class:'dm-t'},h('b',null,a.titulo),h('small',{class:'num'},a.texto)),n>1?h('span',{class:'dm-n num','aria-label':'mais '+(n-1)},'+'+(n-1)):svgIco('dir',16))}

/* valores escondidos: todo número de dinheiro da tela fica borrado, e o leitor de tela não o lê. As folhas abertas por um toque mostram normalmente */
const DIN=/R\$|\d,\d\d(?!\d)/;
function esconder(raiz){const on=escondido();document.documentElement.classList.toggle('valores-ocultos',on);if(!on)return;
  const w=document.createTreeWalker(raiz,NodeFilter.SHOW_TEXT),L=new Set();
  while(w.nextNode()){const t=w.currentNode,e=t.parentElement;if(!e||!DIN.test(t.data)||/^(OPTION|SCRIPT|STYLE|TEXTAREA)$/.test(e.tagName))continue;
    /* o número grande vem partido (R$, reais, centavos): esconde o conjunto */
    L.add(e.closest('.ng-rs,.ng-c')?e.closest('.ng-rs,.ng-c').parentElement:e.closest('.hl-rs')?e.closest('.hl-rs').parentElement:e)}
  for(const e of L){e.classList.add('val-oculto');e.setAttribute('aria-label','valor oculto')}
  /* texto de barra e dica que dizem o valor em voz alta */
  raiz.querySelectorAll('[aria-label],[title]').forEach(e=>{for(const k of['aria-label','title']){const v=e.getAttribute(k);if(v&&DIN.test(v))e.setAttribute(k,v.replace(/-?\u2060?R\$\s?[\d.]+,\d\d/g,'valor oculto'))}})}
function olho(){const on=escondido();return h('button',{type:'button',class:'hero-olho so-tela','aria-pressed':String(on),'aria-label':'Ocultar os valores',title:on?'Mostrar os valores':'Ocultar os valores',
  onclick(){guardar(!on);render(true);const b=document.querySelector('.hero-olho');if(b)try{b.focus({preventScroll:true})}catch(_){}}},svgIco(on?'olhoFechado':'olho',20))}
const api={conta,sobra,anel,dica,olho,esconder,escondido,guardar};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.Inicio=api;
})(typeof window!=='undefined'?window:globalThis);
