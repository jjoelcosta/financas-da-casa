/* Finanças da casa: painel de Análises e as partes de Planejar (v88).
   Analises.painel(P,D,o)   no alto do Resumo: para onde foi o dinheiro (rosca), evolução, previsão de caixa e compras. Cada cartão leva à parte completa
   Analises.planejar(...)   a aba Planejar: Contas, Cartões, Metas e limites (a escolha fica lembrada neste aparelho)
   fatias() junta o que não cabe na rosca em "Outras" (também no Node). Só aparece na tela: o PDF sai com os quadros completos. */
(function(root){'use strict';
const NS='http://www.w3.org/2000/svg',CH='fin.planAba';
/* L: [[nome, valor, dados]] em centavos -> as n maiores e o resto somado */
function fatias(L,n){const l=L.filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);if(l.length<=n+1)return l;const r=l.slice(n);
  return l.slice(0,n).concat([['Outras '+r.length,r.reduce((s,x)=>s+x[1],0),{resto:true}]])}
const sv=(k,a,...f)=>{const e=document.createElementNS(NS,k);for(const x in a)e.setAttribute(x,a[x]);e.append(...f);return e};
const sem=v=>brl(Math.round(v/100)*100).replace(/,\d\d$/,'');/* sem centavos */
const so=v=>sem(v).replace(/^(-?\u2060?)R\$\s?/,'$1');
const ir=(aba,quadro)=>()=>{if(typeof irQuadroPer==='function')irQuadroPer(aba,quadro)};
const topo=(t,fn,rot)=>h('div',{class:'an-top'},h('h2',null,t),h('button',{type:'button',class:'an-ir','aria-label':rot,onclick:fn},svgIco('dir',20)));

function rosca(P,D,o){const base=Object.entries(o.cats).map(([n,v])=>[n,v,{cor:'var(--s'+(o.cores[n]||0)+')',abre:()=>o.abre(n)}]);
  if(D.contas>0)base.push(['Contas',D.contas,{cor:'var(--ink)',abre:()=>{S.planIr='contas';location.hash='contas'}}]);
  if(D.reservas>0)base.push(['Guardado',D.reservas,{cor:'var(--reserve)',abre:()=>{S.irTipo='reservas';location.hash='lancamentos'}}]);
  const l=fatias(base,4),tot=l.reduce((s,x)=>s+x[1],0);if(!(tot>0))return null;
  const r=38,c=2*Math.PI*r,g=sv('svg',{viewBox:'0 0 100 100',role:'img','aria-label':'Para onde foi o dinheiro: '+l.map(x=>x[0]+' '+pct(x[1],tot)).join(', ')});let ac=0;const vao=l.length>1?1.4:0;
  for(const x of l){const t=x[1]/tot*c;const e=sv('circle',{cx:50,cy:50,r,fill:'none','stroke-width':17,'stroke-dasharray':Math.max(.6,t-vao).toFixed(2)+' '+c.toFixed(2),'stroke-dashoffset':(-ac).toFixed(2),transform:'rotate(-90 50 50)'});e.style.stroke=x[2].resto?'var(--muted)':x[2].cor;if(x[2].resto)e.style.opacity='.45';g.append(e);ac+=t}
  return h('section',{class:'card an-rosca so-tela','data-titulo':'Para onde foi'},topo('Para onde foi o dinheiro',ir('categorias','Gastos por categoria'),'Ver todas as categorias'),
    h('div',{class:'an-corpo'},h('div',{class:'an-graf'},g,h('span',{class:'an-meio'},h('small',null,'saiu'),h('b',{class:'num','data-din':''},so(tot)))),
      h('div',{class:'an-leg'},l.map(x=>h('button',{type:'button',class:'an-lin',onclick:x[2].resto?ir('categorias','Gastos por categoria'):x[2].abre,title:x[2].resto?'Ver todas as categorias':'Ver '+x[0]},
        h('i',{'aria-hidden':'true',style:x[2].resto?'background:var(--muted);opacity:.45':'background:'+x[2].cor}),h('span',{class:'an-n'},x[0]),h('small',{class:'num'},Math.round(x[1]/tot*100)+'%'),h('b',{class:'num'},sem(x[1])))))))}

function evolucao(P,o){const fim=P.semana?P.ini.slice(0,7):P.meses[P.meses.length-1]>S.mesHoje&&P.meses[0]<=S.mesHoje?S.mesHoje:P.meses[P.meses.length-1];
  const ms=[5,4,3,2,1,0].map(i=>addMes(fim,-i)),anos=[...new Set([addMes(ms[0],-1)].concat(ms,addMes(fim,2)).map(anoDe))];anos.forEach(ensureYear);
  if(faltando(anos.flatMap(y=>YEARLY.map(k=>keyOf(k,y)))).length)return null;
  const v=ms.map(m=>Math.max(0,calc(m).saidas)),mx=Math.max(1,...v);if(!v.some(x=>x>0))return null;
  return h('button',{type:'button',class:'an-tile so-tela',onclick(){if(typeof irQuadroPer==='function')irQuadroPer('evolucao','')},'aria-label':'Evolução das saídas: '+ms.map((m,i)=>mesAbr(m)+' '+brl(v[i])).join(', ')+'. Ver a evolução'},
    h('span',{class:'an-rot'},'Evolução das saídas'),h('b',{class:'an-v num'},sem(v[5])),
    h('span',{class:'an-barras','aria-hidden':'true'},v.map((x,i)=>h('span',{class:i===5?'hoje':null},h('i',{style:'height:calc((100% - 16px)*'+Math.max(x>0?.04:0,x/mx).toFixed(3)+')'}),h('small',null,MESES_ABR[+ms[i].slice(5)-1].toLowerCase())))),
    /* v90: o número grande é de um mês só; a variação de Saídas (contra o período anterior) só vale ao lado dele quando o período é esse mês */
    o.varS&&!P.semana&&P.meses.length===1?h('span',{class:'an-var num '+(o.varS.className||'')},o.varS.textContent):h('span',{class:'an-var num'},'em '+nomeMes(fim).toLowerCase()))}

function previsao(){if(typeof dadosPrevisao!=='function'||typeof Previsao==='undefined'||!rows('entradas').length&&!rows('contas').length&&!rows('gastos').length)return null;
  const d=dadosPrevisao(6);if(d.falta)return null;const pr=Previsao.projetar(d.saldo,d.linhas),k=S.prevMedia?'saldoMedia':'saldo',L=pr.linhas;if(!L.length)return null;
  const alvo=L[Math.min(1,L.length-1)],pt=[pr.inicio].concat(L.map(l=>l[k])),mn=Math.min(...pt),mx=Math.max(...pt),am=mx-mn||1,X=i=>4+i*112/(pt.length-1),Y=v=>8+(mx-v)/am*36;
  const c=pt.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(' '),ia=Math.min(2,pt.length-1),[y,mo]=alvo.mes.split('-').map(Number),ult=new Date(y,mo,0).getDate();
  const g=sv('svg',{viewBox:'0 0 120 52','aria-hidden':'true'},sv('path',{class:'ap-area',d:c+' L'+X(pt.length-1)+' 52 L4 52 Z'}),sv('path',{class:'ap-lin',d:c}),sv('circle',{class:'ap-pt',cx:X(ia),cy:Y(pt[ia]),r:3.6}));
  const neg=(S.prevMedia?pr.media:pr.conhecido).negativo;
  return h('button',{type:'button',class:'an-tile an-escuro so-tela',onclick:ir('previsao','previsao'),'aria-label':'Previsão de caixa: '+brl(alvo[k])+' em '+pad(ult)+'/'+pad(mo)+'. Ver a previsão'},
    h('span',{class:'an-rot'},'Previsão de caixa'),h('b',{class:'an-v num'+(alvo[k]<0?' neg':'')},sem(alvo[k])),g,h('span',{class:'an-var num'+(neg?' alerta':'')},neg?'fica negativo em '+mesAbr(neg):'saldo previsto em '+pad(ult)+'/'+pad(mo)))}

function compras(P){const out=[],D=dadosPeriodo(P);
  if(typeof Nota!=='undefined'&&typeof comprasDe==='function'){const C=comprasDe(D.G,true);if(C.length){const un=b=>b==='un'?'un':b==='kg'?'kg':b==='m'?'m':'L',base=b=>b==='un'?' a unidade':b==='kg'?' o quilo':b==='m'?' o metro':' o litro',q=v=>NF_QTD.format(v);
      for(const p of Nota.resumoProdutos(C,ajustesNota()).slice().sort((a,b)=>b.gasto-a.gasto).slice(0,3)){const e=embVisivel(p.base,p.embPacotes,p.qtd);
        out.push(h('button',{type:'button',class:'an-prod',onclick(){S.prodBusca=p.produto;/* v95: a busca vem de fora: procura em todas as seções e categorias, no período do painel (o do calendário) */S.prodSec='';S.prodCat='';S.perCompras=0;S.prodLista=false;S.prodTodos=false;if(typeof irQuadroPer==='function'){escolherAbaPer('produtos');render(true);scrollTo(0,0)}}},
          h('span',{class:'an-q num','aria-hidden':'true'},p.semMedida?svgIco('carrinho',18):[String(p.qtd>=100?Math.round(p.qtd):q(Math.round(p.qtd*10)/10)),h('small',null,un(p.base))]),
          h('span',{class:'an-pt'},h('b',null,p.produto),h('small',{class:'num'},p.semMedida?p.vezes+(p.vezes===1?' compra':' compras'):[e?q(e)+(e===1?' embalagem':' embalagens'):p.vezes+(p.vezes===1?' compra':' compras'),brl(cents(p.unitMedio))+base(p.base)].join(' · '))),h('b',{class:'num'},brl(cents(p.gasto)))))}}}
  if(typeof Comercio!=='undefined'&&typeof comprasComercio==='function'){/* só lugares de compra: dízimo, aluguel e afins não são comércio *//* v95: as mesmas compras do quadro "Gasto por comércio" (o toque abre o comércio com o mesmo total); ficam os comércios com alguma compra de mercado, farmácia e afins */
    const GI=typeof comprasDoPeriodo==='function'?comprasDoPeriodo(P,D.G):D.G,
      /* v97: os mesmos comércios do quadro (comprasComercio já deixa os pagamentos fora), do maior para o menor */
      L=Comercio.agrupar(comprasComercio(GI,GI.soltas),cfgComercios().apelidos).lista.slice().sort((a,b)=>b.total-a.total);
    for(const x of L.slice(0,out.length?1:3))out.push(h('button',{type:'button',class:'an-prod',onclick(){/* v95: abre este comércio, no período do painel */S.perCompras=0;S.comSel=x.chave;if(typeof escolherAbaPer==='function')escolherAbaPer('produtos');render(true);ir('produtos','comercios')();/* com avisos acima, o comércio aberto fica à vista e com o foco */const ab=document.querySelector('#app .com-aberta');if(ab){ab.scrollIntoView({block:'start'});const v=ab.querySelector('.com-voltar');if(v){try{v.focus({preventScroll:true})}catch(_){}}}}},h('span',{class:'an-q loja','aria-hidden':'true'},svgIco('carrinho',18)),
      h('span',{class:'an-pt'},h('b',null,x.nome),h('small',{class:'num'},(x===L[0]?'onde mais gastou':'comércio')+(x.n?' · '+x.n+(x.n===1?' compra':' compras'):''))),h('b',{class:'num'},brl(x.total))))}
  return out.length?h('section',{class:'card an-compras so-tela','data-titulo':'Compras no período'},topo('Compras: produtos e comércios',()=>{/* v95: no período do painel */S.perCompras=0;S.comSel='';S.prodBusca='';S.prodSec='';S.prodCat='';render(true);ir('produtos','produtos')()},'Ver todas as compras'),h('div',{class:'an-lista'},out)):null}

function painel(P,D,o){const t=[evolucao(P,o),previsao()].filter(Boolean);
  return[rosca(P,D,o),t.length?h('div',{class:'an-tiles so-tela'+(t.length===1?' um':'')},t):null,compras(P)].filter(Boolean)}

/* ---------- Planejar ---------- */
const PARTES=[['contas','Contas'],['cartoes','Cartões'],['metas','Metas e limites']];
const guardada=()=>{try{const v=localStorage.getItem(CH);return PARTES.some(p=>p[0]===v)?v:'contas'}catch(_){return'contas'}};
function limites(m,conf,cats){const orc=Object.entries(conf.orcamentos||{}).map(([k,v])=>[k,cents(v)]).filter(x=>x[1]>0&&conf.categorias.includes(x[0])).sort((a,b)=>(cats[b[0]]||0)/b[1]-(cats[a[0]]||0)/a[1]);
  const mudar=h('button',{type:'button',class:'btn small ghost',onclick(){S.ajIr='orcamento';location.hash='ajustes'}},orc.length?'Mudar os limites':'Definir limites');
  return card('Limites por categoria',orc.length?orc.length+(orc.length===1?' limite':' limites'):null,null,orc.length?h('div',{class:'hb'},orc.map(([k,lim])=>{const g=cats[k]||0;
      return h('button',{type:'button',class:'hb-row cat-lin',onclick:()=>abrirCategoria(k,m)},h('span',{class:'lab'},h('span',null,k),h('span',{class:'num'},brl(g)+' de '+brl(lim))),h('span',{class:'track'},h('i',{class:g>lim?'over':'',style:'width:'+Math.min(100,g/lim*100)+'%'})),
        h('span',{class:'cat-var num'},h('span',{class:g>lim?'neg':null},g>lim?'Passou '+brl(g-lim):'Restam '+brl(lim-g))))})):h('p',{class:'note'},'Defina quanto gastar por mês em cada categoria. O app avisa quando passar de 80%.'),mudar)}
function planejar(contas,m,c,corpoMetas){let atual=S.planIr||guardada();if(S.planIr){lembrar(S.planIr);S.planIr=''}
  const cats={};for(const g of c.G)cats[g.categoria||'Outros']=(cats[g.categoria||'Outros']||0)+cents(g.valor);
  const cf=cardFaturasInicio(m),cl=cf&&cf.limitesJuntos?null:cardCartoes(m);
  const partes={contas:h('div',{class:'pl-parte'},contas),
    cartoes:h('div',{class:'pl-parte so-tela'},cf,cl,cf||cl?h('button',{type:'button',class:'btn tonal',onclick:()=>abrirAntecipar()},svgIco('antecipar',18),' Antecipar fatura'):h('section',{class:'card'},h('p',{class:'empty'},'Nenhuma fatura em '+nomeMes(m)+'. Os cartões são cadastrados em Ajustes.'))),
    metas:h('div',{class:'pl-parte so-tela'},typeof cardMetasMes==='function'?cardMetasMes(cfg()):null,limites(m,cfg(),cats),card('Metas',null,addBtn('Meta',()=>formMeta()),corpoMetas()),
      h('button',{type:'button',class:'pl-prev',onclick(){escolherAbaPer('previsao');location.hash='periodos'}},h('span',{class:'icq acc','aria-hidden':'true'},svgIco('grafico',20)),h('span',null,h('b',null,'Previsão de caixa'),h('small',null,'Quanto deve sobrar nos próximos meses')),svgIco('dir',18)))};
  const fala=h('span',{class:'so-leitor','aria-live':'polite'});
  const bts=PARTES.map(([k,rot])=>h('button',{type:'button',class:'pill','data-plan':k,'aria-pressed':String(k===atual),onclick(){lembrar(k);mostrar(k);fala.textContent='Mostrando '+rot}},rot));
  const mostrar=k=>{atual=k;for(const x in partes)partes[x].classList.toggle('fora-plan',x!==k);bts.forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('data-plan')===k)))};mostrar(atual);
  return[h('nav',{class:'pills pl-abas so-tela','aria-label':'Partes de Planejar'},bts,fala),partes.contas,partes.cartoes,partes.metas]}
function lembrar(k){try{localStorage.setItem(CH,k)}catch(_){}}
const api={fatias,painel,planejar};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.Analises=api;
})(typeof window!=='undefined'?window:globalThis);
