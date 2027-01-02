/* Finanças da casa: viagens e passeios, evolução e comparativos, itens da compra (nota fiscal).
   Usa as funções do app.js (h, rows, openForm, card...). Carregado antes do app.js e só define funções.
   viagem.js e evolucao.js (funções puras) vêm antes; nota.js e jsQR.js só quando a pessoa abre a leitura de nota. */
'use strict';

/* ---------- todos os anos carregados (viagem e produto atravessam anos) ---------- */
function anosTodos(){if(S.mode!=='cloud')return[];if(!S.anosOk)return['anos'];const ys=[...(S.anos||[])];ys.forEach(ensureYear);
  return faltando(ys.flatMap(y=>YEARLY.map(c=>keyOf(c,y))))}
const temViagem=()=>typeof Viagem!=='undefined',temEvolucao=()=>typeof Evolucao!=='undefined';
const pctTxt=p=>(p>0?'+':p<0?'−':'')+NF_PCT.format(Math.abs(p))+'%';
const nomeLimpo=t=>String(t||'').replace(/\s+/g,' ').trim();

/* =====================================================================================
   VIAGENS E PASSEIOS: uma viagem é um marcador com datas (config.viagens)
   ===================================================================================== */
const viagensCfg=()=>{const v=cfg().viagens;return Array.isArray(v)?v.filter(x=>x&&typeof x==='object'&&x.id&&x.nome&&dataReal(x.inicio)&&dataReal(x.fim)):[]};
const viagemDoNome=nome=>!temViagem()?null:viagensCfg().find(v=>norm(nomeLimpo(v.nome))===norm(nomeLimpo(nome)))||null;
const viagemDaDataApp=d=>temViagem()&&dataReal(d)?Viagem.viagemDaData(viagensCfg(),d):null;
/* gastos no formato do viagem.js; ref é o gasto do app (para abrir e editar) */
/* pagamento: parcela de um pagamento (conta ou gasto com "3/10"), que fica à parte do "antes, durante e depois" e do "por dia" */
const lancViagem=()=>{const out=rows('gastos').map(g=>({valor:Number(g.valor)||0,data:g.data||'',categoria:g.categoria||'',descricao:g.descricao||'',quem:g.quem||'',
  forma:(g.forma||'')+(g.cartao?' '+g.cartao:''),marcador:g.marcador||'',grupo:g.grupo||'',ref:g,pagamento:!!parcConta(g)}));
  /* conta fixa com marcador entra pelo valor dela (data do pagamento; sem pagamento, o dia do vencimento) */
  for(const c of rows('contas'))if(c.marcador){const[y,mo]=c.mes.split('-').map(Number),ult=new Date(y,mo,0).getDate();
    out.push({valor:contaValor(c)/100,data:c.pago&&dataReal(c.dataPago)?c.dataPago:c.mes+'-'+String(Math.min(c.dia||ult,ult)).padStart(2,'0'),categoria:catDaConta(c)===SEM_CAT_CONTA?'Conta fixa':catDaConta(c),descricao:c.nome||'',quem:c.quem||'',
      forma:(c.forma||'')+(c.cartao?' '+c.cartao:''),marcador:c.marcador,grupo:'',ref:c,col:'contas',pagamento:!!parcConta(c)})}
  /* entrada com marcador (reembolso, ajuda de custo) abate do total da viagem */
  for(const e of rows('entradas'))if(e.marcador)out.push({valor:-(Number(e.valor)||0),data:e.data||'',categoria:'Reembolso ou entrada',descricao:e.descricao||e.tipo||'',quem:e.quem||'',forma:'',marcador:e.marcador,grupo:'',ref:e,col:'entradas'});
  return out};
const abrirLancViagem=x=>verRegistro(x.col==='contas'||x.col==='entradas'?x.col:'gastos',x.ref);
/* todo lançamento (gasto, conta fixa ou entrada) que carrega um marcador: para renomear ou tirar o marcador de todos */
const comMarcadorDe=nome=>{const k=norm(nomeLimpo(nome)),out=[];for(const col of['gastos','contas','entradas'])for(const r of rows(col))if(r.marcador&&norm(nomeLimpo(r.marcador))===k)out.push({col,r});return out};

/* ---------- partes do marcador (v61): uma etiqueta a mais, opcional, dentro de qualquer marcador ("Natal": Ceia, Presentes, Uber;
   "Férias": Passagens, Hospedagem…). Não muda nenhuma soma: o lançamento continua no mês, na categoria, no saldo e no total do marcador.
   A lista de cada marcador fica nos Ajustes (partesMarc, pela chave do nome); o lançamento guarda o nome da parte no campo "parte" ---------- */
const chaveMarc=t=>norm(String(t==null?'':t).replace(/\s+/g,' ').trim());
const PARTE_MAX=30,PARTES_MAX=30;
const partesDe=nome=>{const k=chaveMarc(nome),m=k?(cfg().partesMarc||{})[k]:null;return Array.isArray(m)?m.filter(x=>typeof x==='string'&&x.trim()):[]};
/* a grafia que já existe (na lista do marcador ou num lançamento dele): "uber" vira "Uber" */
function parteLimpa(nome,p){const t=String(p==null?'':p).replace(/\s+/g,' ').trim().slice(0,PARTE_MAX);if(!t||!chaveMarc(nome))return'';const k=chaveMarc(t);
  const l=partesDe(nome).find(x=>chaveMarc(x)===k);if(l)return l;
  const r=comMarcadorDe(nome).find(o=>o.r.parte&&chaveMarc(o.r.parte)===k);return r?String(r.r.parte).replace(/\s+/g,' ').trim():t}
const listaPartes=(L,max)=>{const out=[],lim=max||PARTES_MAX;for(const x of L||[]){const t=String(x==null?'':x).replace(/\s+/g,' ').trim().slice(0,PARTE_MAX);if(t&&!out.some(y=>chaveMarc(y)===chaveMarc(t))&&out.length<lim)out.push(t)}return out};
const temParte=(L,p)=>{const k=chaveMarc(p);return!!k&&(L||[]).some(x=>chaveMarc(x)===k)};
const objPartes=f=>Object.assign(Object.create(null),f&&f.partesMarc&&typeof f.partesMarc==='object'&&!Array.isArray(f.partesMarc)?f.partesMarc:{});
const arrPartes=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'&&x.trim()):[];
/* muda a lista de partes de um marcador sobre a versão relida do banco (a mudança do outro celular não se perde): fn(lista atual) → lista nova */
function mudarPartes(nome,fn,quieto){const k=chaveMarc(nome);if(!k)return Promise.resolve(false);
  return saveConfig(f=>{const o=objPartes(f),nova=listaPartes(fn(arrPartes(o[k])));if(nova.length)o[k]=nova;else delete o[k];return Object.assign({},f,{partesMarc:Object.assign({},o)})},quieto?{quieto:true}:undefined)}
/* grava a lista organizada na tela; partes que o outro celular pôs enquanto a tela estava aberta (fora de "base") continuam */
const guardarPartes=(nome,L,quieto,base)=>mudarPartes(nome,atual=>L.concat(base?atual.filter(x=>!temParte(base,x)&&!temParte(L,x)):[]),quieto);
/* parte nova digitada no lançamento entra na lista do marcador (sem aviso; se falhar, a parte continua no lançamento) */
function lembrarParte(nome,p){if(!p||!chaveMarc(nome))return;const L=partesDe(nome);if(temParte(L,p)||L.length>=PARTES_MAX)return;
  mudarPartes(nome,atual=>temParte(atual,p)?atual:atual.concat([p]),true).catch(()=>{})}
/* volta para a tela de antes quando o diálogo fecha (o X, o Esc, ou depois de salvar). Uma volta por vez: abrir outra tela das partes cancela */
let voltaDlg=null,ultRol=null;
/* rolagem da janela no momento do toque: a lista reaberta ao fechar (voltarDepois) volta no mesmo ponto */
{const d=typeof document!=='undefined'&&typeof document.getElementById==='function'?document.getElementById('dlg'):null;if(d&&d.addEventListener){const g=()=>{ultRol={el:d.firstChild,y:d.scrollTop,t:Date.now()}};d.addEventListener('pointerdown',g,true);d.addEventListener('keydown',g,true)}}
function voltarDepois(fn){const d=$('#dlg'),tk={},vista=S.view,y=ultRol&&Date.now()-ultRol.t<5000&&ultRol.el!==d.firstChild?ultRol.y:null;voltaDlg=tk;
  /* trocou de tela (o "voltar" do celular, por exemplo): não reabre a janela por cima da outra tela */
  const volta=()=>{fn();if(y!=null&&d.open)d.scrollTop=y};
  const ouvir=()=>d.addEventListener('close',()=>setTimeout(()=>{if(voltaDlg!==tk)return;if(d.open){ouvir();return}voltaDlg=null;if(S.view!==vista)return;if(typeof reabrir==='function')reabrir(volta);else volta()},0),{once:true});ouvir()}
/* tela do marcador ou da parte aberta: um redesenho com dado novo (Desfazer, outro celular) refaz o conteúdo, na mesma rolagem */
let telaViva=null;
const assinaMarc=nome=>comMarcadorDe(nome).map(o=>o.col+':'+o.r.id+':'+(o.r.atualizado||'')+':'+(o.r.parte||'')+':'+(o.r.valor||o.r.planejado||'')).join(',')+'#'+partesDe(nome).join('|')+'#'+anosTodos().length;
/* quadros recolhíveis (details) abertos antes do redesenho continuam abertos depois, pela ordem de cada tipo */
const abertosDe=el=>[...el.querySelectorAll('details')].map(x=>x.className+'|'+x.open);
function reporAbertos(el,a){const n={};[...el.querySelectorAll('details')].forEach(x=>{const c=x.className,i=n[c]=(n[c]||0)+1,m=a.filter(z=>z.indexOf(c+'|')===0);if(m[i-1])x.open=m[i-1]===c+'|true'})}
function vivaTela(el,nome,fn){const d=$('#dlg');if(d.open&&d.firstChild&&d.firstChild.contains(el))telaViva={el:d.firstChild,nome,fn,sig:assinaMarc(nome)}}
function atualizaTelaViva(){const t=telaViva,d=$('#dlg');if(!t)return;if(!d.open||d.firstChild!==t.el){telaViva=null;return}if(assinaMarc(t.nome)===t.sig)return;
  const y=d.scrollTop,yf=t.el.scrollTop,ae=document.activeElement,bs=[...t.el.querySelectorAll('button')],i=ae&&t.el.contains(ae)?bs.indexOf(ae):-1,txt=i>=0?ae.textContent:'';
  const ab=abertosDe(t.el);telaViva=null;t.fn();if(d.firstChild){reporAbertos(d.firstChild,ab);d.scrollTop=y;d.firstChild.scrollTop=yf;
    if(i>=0){const nb=[...d.firstChild.querySelectorAll('button')],b=nb.find(x=>x.textContent===txt)||nb[Math.min(i,nb.length-1)];if(b)try{b.focus({preventScroll:true})}catch(_){}}}}
/* lançamentos contados por compra (as parcelas de uma compra contam 1), como no resumo da viagem */
const nCompras=L=>new Set(L.map(it=>chaveCompra(it.col,it.x))).size;
/* marcador organizado em partes (tem lista ou lançamento com parte): o detalhe mostra os lançamentos só dentro de cada parte */
const temPartes=nome=>partesDe(nome).length>0||comMarcadorDe(nome).some(o=>!!chaveMarc(o.r.parte));
const valorMarc=(col,r)=>col==='entradas'?-cents(r.valor):col==='contas'?contaValor(r):cents(r.valor);
/* lançamentos do marcador por parte, somando como o total do marcador (gasto e conta somam, entrada abate). Partes da lista sem lançamento
   aparecem com zero; "Sem parte" junta o resto */
function partesDoMarcador(nome){const L=partesDe(nome),G=Object.create(null),ordem=[],itens=comMarcadorDe(nome).map(o=>({col:o.col,x:o.r,v:valorMarc(o.col,o.r)}));
  const g=(k,rot)=>G[k]||(ordem.push(k),G[k]={k,rot,itens:[],total:0});
  for(const p of L)g(chaveMarc(p),p);
  for(const it of itens){const k=chaveMarc(it.x.parte),o=g(k,k?String(it.x.parte).replace(/\s+/g,' ').trim():'Sem parte');o.itens.push(it);o.total+=it.v}
  const grupos=ordem.map(k=>G[k]).filter(x=>x.k||x.itens.length).sort((a,b)=>(a.k?0:1)-(b.k?0:1));
  return{grupos,itens,total:itens.reduce((s,x)=>s+x.v,0),usadas:itens.some(x=>chaveMarc(x.x.parte))}}
/* a data mostrada na linha (conta fixa: o pagamento ou o dia dela) também ordena as listas */
const dataLinha=it=>it.col==='contas'?(/^\d{4}-\d\d-\d\d$/.test(it.x.dataPago||'')?it.x.dataPago:dataItem(it.x)):(it.x.data||'');
const ordemLinhas=L=>L.slice().sort((a,b)=>dataLinha(b).localeCompare(dataLinha(a))||(b.x.criado||0)-(a.x.criado||0));
const linhaParte=(it,volta)=>{const x=it.x,col=it.col,d=dataLinha(it);
  return row({title:col==='contas'?x.nome:(x.descricao||x.categoria||x.tipo||'Entrada'),value:brl(it.v),acao:'ver',onclick:()=>{abrirRegistro(col,x);if(volta)voltarDepois(volta)},icon:icone(col==='entradas'?(x.tipo||''):(x.categoria||x.nome||'')),
    meta:[col==='contas'?'Conta fixa':col==='entradas'?'Entrada (abate)':x.descricao?x.categoria:'',x.forma?x.forma+(x.cartao?' '+x.cartao:''):'',d?dataBR(d):'',x.quem,col==='gastos'&&x.parcelas>1&&x.parcela?chip(x.parcela+'/'+x.parcelas,'acc'):chipParcConta(x),col==='contas'?chipSitParc(x):null]})};
/* quanto do marcador já passou e quanto ainda vem, pelo mês em que cada lançamento conta nas telas do mês e em Saídas
   (parcela: o mês dela). Só aparece quando há lançamentos em meses diferentes do atual */
/* a conta do quadro (sem tela): cada lançamento no mês em que aparece nas telas do mês e em Saídas (pm), e se já saiu */
function contaPago(nome){const hj=S.mesHoje,dh=hoje(),o={antes:0,mes:0,depois:0,atras:0,ult:'',ent:0,outro:false,pm:{}};
  /* no cartão: com locais, a fatura paga (ou de antes do início dos saldos) já saiu, como em "Contas"; sem locais, a fatura de mês passado */
  const comLoc=locais().length>0,fc={},fatPaga=(mf,k)=>{if(!comLoc)return mf<hj;const ck=mf+'|'+k;if(!(ck in fc)){const st=estadoFatura(mf,k);fc[ck]=!!(st&&(st.st&&st.st.cls==='ok'||st.antes))}return fc[ck]};
  /* Já pago: o que já saiu (conta paga, em qualquer mês, com a data do pagamento até hoje; gasto com data até hoje; no cartão, fatura paga, ou de mês passado quando não há locais).
     Neste mês: o que vence/cai neste mês e ainda não saiu. Falta pagar: os próximos meses e o que ficou atrasado.
     Entrada com o marcador (reembolso) abate do total e fica numa linha à parte */
  const poe=(v,m)=>{if(m<hj){o.depois+=v;o.atras+=v}else if(m===hj)o.mes+=v;else{o.depois+=v;if(m>o.ult)o.ult=m}};
  /* mm: o mês do lançamento nas telas do mês e em Saídas (o mês a mês fecha com os cards); mp: o mês em que o que falta cai
     (no cartão, o da fatura; pagamento programado, o da data) */
  const reg=(v,mm,saiu,mp)=>{const x=o.pm[mm]||(o.pm[mm]={pago:0,apagar:0,atras:0});if(saiu){o.antes+=v;x.pago+=v}else{x.apagar+=v;if((mp||mm)<hj)x.atras+=v;poe(v,mp||mm)}};
  for(const a of comMarcadorDe(nome)){const r=a.r,v=valorMarc(a.col,r),mr=a.col==='gastos'?mesVisto(r):r.mes;if(mr&&mr!==hj)o.outro=true;
    if(a.col==='entradas'){o.ent-=v;continue}
    if(a.col==='contas'){if(contaFolha(r)){reg(v,r.mes,r.mes<=hj);continue}
      /* no cartão: aparece no mês da conta (como em Saídas); o que falta cai no mês da fatura */
      if(contaCredito(r)){const mf=mesFaturaConta(r),cob=contaCobrada(r);reg(v,r.mes,cob&&fatPaga(mf,cartaoKey(r)),!cob&&mf<hj?hj:mf);continue}
      /* paga com data depois de hoje: ainda não saiu (programada), conta no mês da data do pagamento */
      if(r.pago){const pg=contaProgramada(r);reg(v,r.mes,!pg,pg?r.dataPago.slice(0,7):null);continue}
      reg(v,r.mes,false);continue}
    if(isCredito(r.forma)){reg(v,mr,fatPaga(r.mes,cartaoKey(r)),r.mes);continue}
    {const sa=!r.data||r.data<=dh;reg(v,mr,sa,sa?null:mesDaData(r.data,r.mes))}}
  return o}
/* quanto do marcador já passou e quanto ainda vem, pelo mês em que cada lançamento conta nas telas do mês e em Saídas
   (parcela: o mês dela). Só aparece quando há lançamentos em meses diferentes do atual. Embaixo, o "por mês" do que falta e o mês a mês */
function resumoPago(nome){const o=contaPago(nome),hj=S.mesHoje;if(!o.outro)return null;
  const num=(rot,val,sub)=>h('div',null,h('small',null,rot),h('b',{class:'num'},brl(val)),sub?h('small',{class:'num'},sub):null);
  const ms=Object.keys(o.pm).filter(m=>o.pm[m].pago||o.pm[m].apagar).sort(),fut=ms.filter(m=>m>hj&&o.pm[m].apagar>0),vf=fut.reduce((s,m)=>s+o.pm[m].apagar,0);
  /* tocar num mês leva às Saídas dele (onde fica o card do marcador) */
  const irMes=m=>{const d=$('#dlg');if(d.open)d.close();go(m);if(location.hash!=='#saidas')location.hash='#saidas';
    /* o foco vai para o card do marcador nas Saídas do mês (ou para o título da tela) */
    const k='said:marc|'+norm(String(nome).replace(/\s+/g,' ').trim());
    setTimeout(()=>{const c=[...document.querySelectorAll('[data-foco]')].find(x=>x.getAttribute('data-foco')===k),t=c||$('#tela-tit');if(!t)return;if(!c&&!t.hasAttribute('tabindex'))t.setAttribute('tabindex','-1');try{t.focus({preventScroll:!c})}catch(_){}},250)};
  /* situação do mês em pedaços que não quebram no meio do valor; só o atrasado em vermelho */
  const partes=x=>[[x.pago,'pago',''],[x.apagar-x.atras,'a pagar',''],[x.atras,'atrasado',' mm-at']].filter(p=>p[0]>0),
    sit=x=>{const p=partes(x);return p.length===1?p[0][1]:p.map(q=>brl(q[0])+' '+q[1]).join(' · ')};
  return h('div',null,h('div',{class:'cat-nums pago-nums'},num('Já pago',o.antes,'já saiu'),num('Neste mês',o.mes,nomeMes(hj)+' · a pagar'),
    num('Falta pagar',o.depois,(o.ult?'até '+mesAbr(o.ult):'')+(o.atras?(o.ult?' · ':'')+brl(o.atras)+' atrasado':'')||'nada a vencer')),
    fut.length>1?h('p',{class:'note num'},'Nos próximos '+fut.length+' meses: '+brl(vf)+', ≈ '+brl(Math.round(vf/fut.length))+' por mês.'):null,
    ms.length>1?h('details',{class:'mes-a-mes'},h('summary',null,'Mês a mês'),h('div',{class:'mm-rows'},ms.map(m=>{const x=o.pm[m];
      return h('button',{type:'button',class:'mm-row'+(m===hj?' mm-hoje':'')+(partes(x).length>1?' mm-multi':''),onclick:()=>irMes(m),'aria-label':nomeMes(m)+': '+brl(x.pago+x.apagar)+', '+sit(x)+'. Ver as saídas do mês'},
        h('span',{class:'mm-m'},mesAbr(m)),h('span',{class:'mm-s num'},(p=>p.length===1?h('span',{class:'mm-p'+p[0][2]},p[0][1]):p.map(q=>h('span',{class:'mm-p'+q[2]},brl(q[0])+' '+q[1])))(partes(x))),h('b',{class:'num'},brl(x.pago+x.apagar)))}))):null,
    o.ent?h('p',{class:'note num'},'Entradas com este marcador (reembolso) abatem '+brl(o.ent)+' do total.'):null)}
/* ---------- orçamento (opcional) do marcador e de cada parte: o planejado e o quanto ainda cabe.
   Fica nos Ajustes (orcMarc, pela chave do nome: {t: total, p: {chave da parte: valor}}), em reais como os limites das categorias ---------- */
const objOrc=f=>Object.assign({},f&&f.orcMarc&&typeof f.orcMarc==='object'&&!Array.isArray(f.orcMarc)?f.orcMarc:{});
const orcDe=nome=>{const k=chaveMarc(nome),o=k?objOrc(cfg())[k]:null;return o&&typeof o==='object'?o:null};
const orcTotal=nome=>{const o=orcDe(nome);return o&&numOk(o.t)&&o.t>0?cents(o.t):0};
const orcParte=(nome,parte)=>{const o=orcDe(nome),p=o&&o.p&&typeof o.p==='object'?o.p[chaveMarc(parte)]:null;return numOk(p)&&p>0?cents(p):0};
/* ---------- v97: renomear um marcador. Troca o nome em todos os lançamentos (gastos, contas fixas e entradas, de todos os anos) e leva
   junto o orçamento e as partes. Nome que já existe: só com a caixa "Juntar" marcada (serve também para terminar uma troca que parou
   no meio). Sem juntar, o aviso traz "Desfazer". Viagem com datas é renomeada pelo "Editar" dela, que faz a mesma troca ---------- */
async function trocarMarcador(velho,novo,ids){const alvo=comMarcadorDe(velho).filter(a=>!ids||ids.has(a.col+':'+a.r.id)),feitos=[];
  try{for(const a of alvo){await put(a.col,Object.assign({},a.r,{marcador:novo}));feitos.push(a.col+':'+a.r.id)}}
  catch(e){throw{field:1,message:'Renomeei '+feitos.length+' de '+alvo.length+' lançamentos e parei. Tente de novo'+(ids?'':' (marcando "Juntar")')+' para terminar.'}}
  const ka=chaveMarc(velho),kn=chaveMarc(novo);
  if(ka!==kn&&!comMarcadorDe(velho).length){const ok=await saveConfig(f=>{const pm=objPartes(f),om=objOrc(f);if(!pm[ka]&&!om[ka])return f;const o=Object.assign({},f);
      if(pm[ka]){pm[kn]=listaPartes(arrPartes(pm[kn]).concat(arrPartes(pm[ka])));delete pm[ka];o.partesMarc=Object.assign({},pm)}
      if(om[ka]){if(!om[kn])om[kn]=om[ka];delete om[ka];o.orcMarc=om}return o},{quieto:true});
    if(!ok)throw{field:1,message:'Os lançamentos mudaram de nome, mas o orçamento e as partes não. Tente de novo para terminar.'}}
  if(S.filtro&&S.filtro.marcador&&norm(nomeLimpo(S.filtro.marcador))===norm(nomeLimpo(velho)))S.filtro.marcador=novo;
  return new Set(feitos)}
function formRenomearMarcador(velho){velho=nomeLimpo(velho);const n=()=>comMarcadorDe(velho).length,falta=()=>anosTodos().length>0;falta();
  openForm({title:'Renomear marcador',salvarTexto:'Renomear',values:{nome:velho,juntar:false},
    fields:[{name:'nome',label:'Novo nome',required:true,max:30},
      {name:'qtd',type:'info',text:()=>n()+(n()===1?' lançamento passa':' lançamentos passam')+' para o nome novo, em todos os anos. O orçamento e as partes deste marcador vão junto.'+(falta()?' Ainda carregando os outros anos…':'')},
      {name:'juntar',label:'Juntar com o marcador que já tem esse nome, se houver',type:'check'}],
    async onSave(x){const novo=nomeLimpo(x.nome).slice(0,30);
      if(!novo)throw{field:1,message:'Escreva o nome novo.'};if(novo===velho)return;
      if(falta())throw{field:1,message:'Ainda carregando os lançamentos de todos os anos. Tente de novo em instantes.'};
      const so=norm(novo)===norm(velho),outros=so?0:comMarcadorDe(novo).length,vg=!so&&typeof viagemDoNome==='function'?viagemDoNome(novo):null;
      if((outros||vg)&&!x.juntar)throw{field:1,message:'Já existe '+(vg?'a viagem':'o marcador')+' "'+(vg?vg.nome:novo)+'"'+(outros?' em '+outros+(outros===1?' lançamento':' lançamentos'):'')+'. Escolha outro nome ou marque "Juntar" para somar os dois num só.'};
      const para=vg?vg.nome:novo,ids=await trocarMarcador(velho,para),q=ids.size,junto=!!(outros||vg);
      const msg='"'+velho+'" agora é "'+para+'": '+q+(q===1?' lançamento acertado.':' lançamentos acertados.');
      if(junto)toast(msg+' Os dois marcadores viraram um só.');
      else toastAcao(msg,[['Desfazer',()=>trocarMarcador(para,velho,ids).then(()=>{toast('Voltou para "'+velho+'".');render(true)},()=>toast('Não foi possível desfazer agora.'))]]);
      render(true);setTimeout(()=>{if(!$('#dlg').open&&typeof abrirMarcadores==='function')abrirMarcadores(para)},0)}})}
function btRenomearMarc(nome){const vg=typeof viagemDoNome==='function'?viagemDoNome(nome):null,comDatas=!!(vg&&vg.inicio);
  return h('button',{type:'button',class:'btn small ghost so-tela marc-renomear',title:comDatas?'O nome da viagem muda no "Editar" dela':'Troca o nome em todos os lançamentos',onclick:()=>comDatas?formViagem(vg):formRenomearMarcador(nome)},'Renomear')}
function blocoOrc(nome,volta){const lim=orcTotal(nome),tm=totalDoMarcador(nome),tot=tm&&numOk(tm.c)?tm.c:0;
  const bt0=h('button',{type:'button',class:'btn small ghost so-tela',onclick:()=>{formOrc(nome);voltarDepois(volta)}},lim||partesOrc(nome).some(p=>orcParte(nome,p))?'Editar orçamento':'Definir orçamento');
  const bt=h('span',{class:'orc-bts'},bt0,btRenomearMarc(nome));
  if(!lim)return h('div',{class:'orc-marc'},bt);
  const sobra=lim-tot,pc=Math.max(0,Math.min(100,Math.round(tot/lim*100)));
  return h('div',{class:'orc-marc'},h('p',{class:'orc-txt num'},h('b',null,brl(tot)),' de '+brl(lim)+' planejados · '+(sobra>=0?'cabem mais '+brl(sobra):'passou '+brl(-sobra))),
    h('div',{class:'orc-barra'+(sobra<0?' passou':''),role:'img','aria-label':Math.round(tot/lim*100)+'% do orçamento'},h('i',{style:'width:'+pc+'%'})),bt)}
const partesOrc=nome=>listaPartes(partesDe(nome).concat(partesDoMarcador(nome).grupos.filter(g=>g.k).map(g=>g.rot)));
function formOrc(nome){const o=orcDe(nome)||{},P=partesOrc(nome),vp=p=>{const x=o.p&&typeof o.p==='object'?o.p[chaveMarc(p)]:null;return numOk(x)&&x>0?x:null};
  const values={t:numOk(o.t)&&o.t>0?o.t:null};P.forEach((p,i)=>{values['p'+i]=vp(p)});
  openForm({title:'Orçamento de '+nome,salvarTexto:'Salvar orçamento',values,
    fields:[{name:'t',label:'Quanto planejam gastar no total (opcional)',type:'money',hint:'Deixe vazio para não usar. É só para comparar: não muda nenhum valor.'}]
      .concat(P.length?[{name:'infoP',type:'info',text:()=>'Por parte (opcional):'}].concat(P.map((p,i)=>({name:'p'+i,label:p,type:'money',half:true}))):[]),
    async onSave(v){const t=numOk(v.t)&&v.t>0?v.t:0,pp={};if(v.t!=null&&v.t!==''&&!(numOk(v.t)&&v.t>=0))throw{field:1,message:'Valor inválido.'};
      P.forEach((p,i)=>{const x=v['p'+i];if(numOk(x)&&x>0)pp[chaveMarc(p)]=x});const k=chaveMarc(nome);
      const ok=await saveConfig(f=>{const om=objOrc(f),ant=om[k]&&typeof om[k]==='object'?om[k]:{},
          /* parte que não está mais na lista (tirada em outro aparelho) mantém o valor que tinha */
          resto=Object.assign({},ant.p&&typeof ant.p==='object'?ant.p:{});for(const p of P)delete resto[chaveMarc(p)];const pf=Object.assign(resto,pp);
        if(t>0||Object.keys(pf).length)om[k]={t,p:pf};else delete om[k];return Object.assign({},f,{orcMarc:om})});
      if(!ok)throw marcado(new Error('config'));toast(t||Object.keys(pp).length?'Orçamento de '+nome+' salvo.':'Orçamento de '+nome+' tirado.')}})}
/* nome da parte trocado: o orçamento dela vai junto */
function moverOrcParte(nome,de,para){const k=chaveMarc(nome),o=orcDe(nome);if(!o||!o.p||typeof o.p!=='object'||!(de in o.p)||de===para)return Promise.resolve(true);
  return saveConfig(f=>{const om=objOrc(f),a=om[k];if(!a||!a.p||!(de in a.p))return f;const p=Object.assign({},a.p);p[para]=(numOk(p[para])?p[para]:0)+(numOk(p[de])?p[de]:0);delete p[de];om[k]=Object.assign({},a,{p});return Object.assign({},f,{orcMarc:om})},{quieto:true})}
/* gasto novo já com o marcador (e a parte); salvo ou cancelado, volta para a tela de onde saiu */
function lancarNoMarcador(nome,parte,volta){formGasto(null,null,{base:{marcador:nome,parte:parte||''}});voltarDepois(volta)}
const btLancar=(nome,parte,volta,rot)=>h('button',{type:'button',class:'btn small tonal parte-lancar',onclick:()=>lancarNoMarcador(nome,parte,volta)},rot);
/* parcelas de um pagamento (Pix, boleto) como conta fixa já com o marcador e a parte: "Quantas parcelas" faz os meses */
const btParcelas=(nome,parte,volta)=>h('button',{type:'button',class:'btn small ghost parte-lancar',onclick:()=>{formConta(null,null,{marcador:nome,parte:parte||'',mes:S.mesHoje});voltarDepois(volta)}},'+ Parcelas no Pix ou boleto');
/* bloco "Partes" do detalhe do marcador (e da viagem): um card por parte; tocar abre a janela dela */
function secaoPartes(nome,voltar){const P=partesDoMarcador(nome),lanc=h('div',{class:'partes-lanc so-tela'},btLancar(nome,'',voltar,'+ Lançar gasto neste marcador'),btParcelas(nome,'',voltar));
  setTimeout(()=>vivaTela(lanc,nome,voltar),0);
  if(!P.usadas&&!partesDe(nome).length)return h('div',null,lanc,h('div',{class:'partes-conv so-tela'},h('p',{class:'note'},'Separe este marcador em partes ("Passagens", "Hospedagem", "Uber", "Presentes"). Tudo continua somando no total.'),
    h('button',{type:'button',class:'btn small ghost',onclick:()=>formPartes(nome,voltar)},'Criar partes')));
  const pct=v=>P.total>0&&v>0?' · '+Math.round(v/P.total*100)+'%':'';
  /* os lançamentos ainda sem parte ficam listados logo abaixo dos cards (a única lista da tela); o botão de arrumar só aparece se houver algum */
  const gs=P.grupos.find(g=>!g.k),nSem=gs?nCompras(gs.itens):0,semL=gs?ordemLinhas(gs.itens):[];
  return h('div',{class:'partes'},lanc,h('h3',{class:'sub'},'Partes'),
    h('div',{class:'said-cards',role:'group','aria-label':'Partes de '+nome},P.grupos.filter(g=>g.k).map(g=>h('button',{type:'button',class:'said-card'+(g.k?'':' parte-sem'),'aria-haspopup':'dialog',onclick:()=>abrirParte(nome,g.k,voltar,g.rot)},
      h('span',{class:'said-rot'},g.rot),h('strong',{class:'num'},brl(g.total)),
      orcParte(nome,g.rot)?h('small',{class:'num parte-orc'+(g.total>orcParte(nome,g.rot)?' passou':'')},'de '+brl(orcParte(nome,g.rot))+' previstos'):null,
      h('small',{class:'num'},nLanc(nCompras(g.itens))+pct(g.total)+' ›')))),
    /* no PDF os cards (botões) saem: fica a lista simples */
    h('div',{class:'print-only partes-print'},P.grupos.map(g=>h('p',null,g.rot+': '+brl(g.total)+(g.k&&orcParte(nome,g.rot)?' de '+brl(orcParte(nome,g.rot))+' previstos':'')+' · '+nLanc(nCompras(g.itens))+pct(g.total)))),
    semL.length?h('div',{class:'partes-sem so-tela'},h('h3',{class:'sub'},'Sem parte · '+brl(gs.total)),h('div',{class:'rows cat-rows'},semL.map(it=>linhaParte(it,voltar))),
      h('button',{type:'button',class:'btn small tonal',onclick:()=>abrirEscolherPartes(nome,voltar)},nSem===1?'Escolher a parte deste':'Escolher a parte destes '+nSem)):null,
    h('div',{class:'partes-acoes so-tela'},h('button',{type:'button',class:'btn small ghost',onclick:()=>formPartes(nome,voltar)},'Organizar partes')))}
function abrirParte(nome,k,voltar,rot0){voltaDlg=null;const dlg=$('#dlg'),P=partesDoMarcador(nome),g=P.grupos.find(x=>x.k===k)||{k,rot:k?(partesDe(nome).find(x=>chaveMarc(x)===k)||(rot0&&chaveMarc(rot0)===k?rot0:k)):'Sem parte',itens:[],total:0},
    volta=()=>abrirParte(nome,k,voltar,g.rot);
  const L=ordemLinhas(g.itens);
  dlg.replaceChildren(h('div',{class:'folha folha-parte'},
    h('div',{class:'folha-volta'},h('button',{type:'button',class:'btn small ghost',onclick:()=>voltar()},'‹ Voltar')),
    h('h2',{id:'dlg-title'},g.rot),h('p',{class:'note'},'Parte do marcador "'+nome+'"'),
    totalMarcador(g.total,nLanc(nCompras(L))+(P.total>0&&g.total>0?' · '+Math.round(g.total/P.total*100)+'% do marcador':''),false),
    h('div',{class:'partes-lanc so-tela'},btLancar(nome,g.k?g.rot:'',volta,g.k?'+ Lançar gasto em "'+g.rot+'"':'+ Lançar gasto sem parte'),btParcelas(nome,g.k?g.rot:'',volta)),
    L.length?h('div',{class:'rows cat-rows'},L.map(it=>linhaParte(it,volta))):h('p',{class:'empty'},'Nenhum lançamento nesta parte ainda. Toque em "+ Lançar gasto" aqui em cima, ou escolha a parte no lançamento (em "Mais opções").'),
    h('div',{class:'actions'},h('div',{class:'left'},g.k?h('button',{type:'button',class:'btn ghost',onclick:()=>formRenomearParte(nome,g,()=>abrirParte(nome,chaveMarc(g.novo||g.rot),voltar,g.novo||g.rot))},'Renomear'):null),
      h('button',{type:'button',class:'btn',onclick:()=>voltar()},'‹ Voltar ao marcador'))));
  mostraDlg(dlg);vivaTela(dlg.firstChild,nome,volta)}
const PARTES_GERAIS=['Alimentação','Transporte','Compras','Presentes','Serviços'];
const MODELO_VIAGEM=['Passagens aéreas','Hospedagem','Hotéis e pousadas','Locação de veículo','Alimentação','Passeios','Transporte','Farmácia','Roupas e compras'];
function formPartes(nome,voltar){const base=partesDe(nome),usadas=partesDoMarcador(nome).grupos.filter(g=>g.k&&g.itens.length).map(g=>g.rot),inicial=listaPartes(base.concat(usadas)),
    sobra=listaPartes(base.concat(usadas),Infinity).length-inicial.length;
  const cats=listaPartes(comMarcadorDe(nome).filter(o=>o.col==='gastos'&&o.r.categoria).map(o=>o.r.categoria));
  openForm({title:'Partes de '+nome,salvarTexto:'Salvar partes',values:{lista:inicial},
    fields:[{name:'lista',label:'Partes',type:'custom',render(val){let L=listaPartes(val);
      const inp=h('input',{id:'f-lista',type:'text',maxLength:PARTE_MAX,autocomplete:'off',placeholder:'Nova parte (ex.: Uber)'}),caixa=h('div',{class:'partes-lista'}),sug=h('div',{class:'marc-bts'}),sugT=h('small',null,'Sugestões (um toque para pôr):'),
        lim=h('small',{class:'parte-lim',role:'status'},sobra>0?'Este marcador tem mais de '+PARTES_MAX+' partes: ficam as '+PARTES_MAX+' primeiras na lista (os lançamentos não mudam).':'');
      const desenha=()=>{caixa.replaceChildren(...L.map((p,i)=>h('span',{class:'parte-item'},h('span',null,p),h('button',{type:'button',class:'parte-x','aria-label':'Tirar '+p,onclick(){L.splice(i,1);desenha()}},'×'))));
        /* sugestões: as categorias dos lançamentos deste marcador e algumas gerais; o modelo de viagem entra todo de uma vez, num botão */
        caixa.hidden=!L.length;const tem=x=>L.some(y=>chaveMarc(y)===chaveMarc(x)),s=listaPartes(cats.concat(PARTES_GERAIS)).filter(x=>!tem(x)).slice(0,10),fv=MODELO_VIAGEM.filter(x=>!tem(x));
        sug.replaceChildren(...s.map(x=>h('button',{type:'button',class:'marc-bt',onclick(){L=listaPartes(L.concat([x]));desenha()}},'+ '+x)),
          fv.length>2?h('button',{type:'button',class:'marc-bt marc-mais',onclick(){L=listaPartes(L.concat(fv));desenha()}},'+ Modelo de viagem ('+fv.length+' partes)'):null);
        sug.hidden=sugT.hidden=!sug.children.length||L.length>=PARTES_MAX;if(L.length>=PARTES_MAX&&!sobra)lim.textContent='Chegou ao máximo de '+PARTES_MAX+' partes. Tire uma para pôr outra.';else if(!sobra)lim.textContent=''};
      const add=()=>{const t=inp.value.replace(/\s+/g,' ').trim();if(!t)return;if(L.length>=PARTES_MAX&&!temParte(L,t)){lim.textContent='Chegou ao máximo de '+PARTES_MAX+' partes. Tire uma para pôr outra.';return}
        L=listaPartes(L.concat([t]));inp.value='';desenha();try{inp.focus()}catch(_){}};
      inp.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();add()}});desenha();
      const wrap=h('div',{class:'fld'},h('label',{for:'f-lista'},'Partes deste marcador'),caixa,h('div',{class:'parte-add'},inp,h('button',{type:'button',class:'btn small tonal',onclick:add},'Adicionar')),lim,sugT,sug,
        h('small',null,'Vale para qualquer marcador. Tirar uma parte daqui não muda os lançamentos que já têm ela; para trocar o nome em todos, use "Renomear" na parte.'));
      return{el:inp,wrap,get:()=>listaPartes(L.concat([inp.value])),atualizar(){}}}}],
    async onSave(v){const ok=await guardarPartes(nome,v.lista||[],false,base);if(!ok)throw marcado(new Error('config'));toast('Partes de "'+nome+'" salvas.')}});
  voltarDepois(voltar)}
/* troca o nome da parte na lista e em todos os lançamentos dela (cada um gravado só se ainda for a versão da tela) */
function formRenomearParte(nome,g,depois){
  openForm({title:'Renomear a parte',salvarTexto:'Renomear',values:{novo:g.rot},fields:[{name:'novo',label:'Novo nome',max:PARTE_MAX,required:true}],
    async onSave(v){const t=String(v.novo||'').replace(/\s+/g,' ').trim().slice(0,PARTE_MAX);if(!t)throw{field:1,message:'Escreva o nome da parte.'};
      if(anosTodos().length)throw{field:1,message:'Ainda carregando os lançamentos de todos os anos. Tente de novo em instantes.'};
      const k=chaveMarc(g.rot),kt=chaveMarc(t),junta=kt!==k&&(temParte(partesDe(nome),t)||comMarcadorDe(nome).some(o=>chaveMarc(o.r.parte)===kt));
      /* a lista: troca no lugar (não passa do máximo); se o nome novo já é outra parte, as duas viram uma só */
      const ok=await mudarPartes(nome,atual=>temParte(atual,g.rot)?atual.map(x=>chaveMarc(x)===k?t:x):temParte(atual,t)?atual:atual.concat([t]));if(!ok)throw marcado(new Error('config'));
      await moverOrcParte(nome,k,kt);
      /* os lançamentos: os de agora (inclusive os que chegaram do outro celular depois de abrir a tela) */
      let n=0;for(const a of comMarcadorDe(nome)){const r=a.r;if(chaveMarc(r.parte)!==k||r.parte===t)continue;
        try{await put(a.col,Object.assign({},r,{parte:t}));n++}catch(e){if(!(e&&e.shown))toast('Parei depois de '+n+'. Salve de novo para terminar.');throw marcado(e||new Error('parte'))}}
      g.novo=t;toast((junta?'Parte juntada com "'+t+'"':'Parte renomeada')+(n?' em '+n+(n===1?' lançamento.':' lançamentos.'):'.'))}});
  voltarDepois(depois)}
/* escolher a parte de vários lançamentos do marcador de uma vez (os de antes das partes, por exemplo) */
function abrirEscolherPartes(nome,voltar){voltaDlg=null;const dlg=$('#dlg'),P=partesDoMarcador(nome),nomes=listaPartes(partesDe(nome).concat(P.grupos.filter(g=>g.k).map(g=>g.rot))),marcados=new Set();let alvo=null,folha=null;
  if(!nomes.length){formPartes(nome,voltar);return}
  /* as parcelas de uma compra são uma linha só (a parte vale para todas) */
  const J=new Map();for(const it of P.itens){const c=it.col==='gastos'&&it.x.grupo?'g:'+it.x.grupo:it.col+':'+it.x.id,j=J.get(c);
    if(j){j.its.push(it);j.v+=it.v;if((Number(it.x.parcela)||1)<(Number(j.x.parcela)||1))j.x=it.x}else J.set(c,{its:[it],v:it.v,x:it.x,col:it.col})}
  const L=[...J.values()].sort((a,b)=>(chaveMarc(a.x.parte)?1:0)-(chaveMarc(b.x.parte)?1:0)||String(b.x.data||b.x.mes||'').localeCompare(String(a.x.data||a.x.mes||'')));
  const bt=h('button',{type:'button',class:'btn primary',disabled:true,async onclick(){
    if(anosTodos().length){toast('Ainda carregando os lançamentos de todos os anos. Tente de novo em instantes.');return}
    bt.disabled=true;let n=0;
    try{for(const it of[].concat(...L.filter(z=>marcados.has(z)).map(z=>z.its))){const r=rows(it.col).find(z=>z.id===it.x.id);if(!r||!r.marcador||chaveMarc(r.marcador)!==chaveMarc(nome))continue;
        const o=Object.assign({},r);if(alvo)o.parte=alvo;else delete o.parte;if(chaveMarc(o.parte)===chaveMarc(r.parte)&&(!!o.parte)===(!!r.parte))continue;await put(it.col,o);n++}}
    catch(e){if(!(e&&e.shown))toast('Parei depois de '+n+'. Tente de novo.');bt.disabled=false;return}
    toast(n+(n===1?' lançamento':' lançamentos')+(alvo?' em "'+alvo+'".':' sem parte.'));if(dlg.open&&folha.isConnected)voltar()}},'Escolha a parte');
  const conta=()=>{bt.disabled=!marcados.size||alvo===null;bt.textContent=alvo===null?'Escolha a parte':(alvo?'Pôr em "'+alvo+'"':'Tirar a parte')+(marcados.size?' ('+marcados.size+')':'')};
  const ops=nomes.map(p=>[p,p]).concat([['','Sem parte']]),chips=ops.map(([val,rot])=>h('button',{type:'button',class:'marc-bt','aria-pressed':'false',onclick(){alvo=val;chips.forEach((c,i)=>c.setAttribute('aria-pressed',String(ops[i][0]===val)));conta()}},rot));
  dlg.replaceChildren(folha=h('div',{class:'folha'},h('div',{class:'folha-volta'},h('button',{type:'button',class:'btn small ghost',onclick:()=>voltar()},'‹ Voltar')),
    h('h2',{id:'dlg-title'},'Escolher a parte'),h('p',{class:'note'},'1. Toque na parte. 2. Marque os lançamentos de "'+nome+'" que são dela.'),
    h('div',{class:'marc-bts',role:'group','aria-label':'Parte'},chips),
    h('div',{class:'rows'},L.map(it=>h('label',{class:'row sel-lin'},h('input',{type:'checkbox',onchange(ev){if(ev.target.checked)marcados.add(it);else marcados.delete(it);conta()}}),
      h('span',{class:'t'},(it.col==='contas'?it.x.nome:(it.x.descricao||it.x.categoria||it.x.tipo||''))+(it.x.data?' · '+dataBR(it.x.data).slice(0,5):'')+(it.its.length>1?' · '+it.its.length+' parcelas':'')+(it.x.parte?' · '+it.x.parte:' · sem parte')),h('b',{class:'num'},brl(it.v))))),
    h('div',{class:'actions'},h('div',{class:'left'},h('button',{type:'button',class:'btn ghost',onclick:()=>voltar()},'‹ Voltar')),bt)));
  mostraDlg(dlg)}
/* PDF de uma folha aberta (resumo da viagem): copia o conteúdo para fora do diálogo, imprime e desfaz */
function imprimirFolha(folha,titulo){
  const antiga=document.querySelector('.impressao');if(antiga)antiga.remove();
  const copia=folha.cloneNode(true);
  /* linha de lista (row): título, valor e data ficam dentro do botão .hit; vira um bloco com o mesmo conteúdo, para não sair vazia */
  copia.querySelectorAll('button.hit,button.mm-row').forEach(b=>{const d=document.createElement('div');d.className=b.className;d.append(...b.childNodes);b.replaceWith(d)});
  copia.querySelectorAll('details').forEach(x=>{x.open=true});
  copia.querySelectorAll('.actions,button,.so-tela,.ed').forEach(e=>e.remove());
  const caixa=h('div',{class:'impressao'},h('p',{class:'print-only'},'Finanças da casa · '+titulo+' · gerado em '+dataBR(hoje())),copia);
  document.body.appendChild(caixa);document.documentElement.classList.add('imprime-folha');
  let feito=false;
  const limpar=()=>{if(feito)return;feito=true;document.documentElement.classList.remove('imprime-folha');caixa.remove();window.removeEventListener('afterprint',limpar);window.removeEventListener('focus',limpar)};
  window.addEventListener('afterprint',limpar);
  try{window.print()}catch(_){limpar();toast('Este navegador não abriu a impressão.')}
  /* navegador que não avisa o fim da impressão: desfaz ao voltar para a página */
  setTimeout(()=>{if(!feito)window.addEventListener('focus',limpar,{once:true})},800)}
/* no PDF do mês: uma linha por viagem com lançamento marcado naquele mês */
function linhaViagensMes(m){if(!temViagem())return null;
  const por={};for(const l of lancViagem()){if(!l.marcador||!viagemDoNome(l.marcador))continue;const mes=l.col?l.ref.mes:mesVisto(l.ref);if(mes!==m)continue;
    const k=norm(l.marcador),o=por[k]=por[k]||{nome:viagemDoNome(l.marcador).nome,g:0,r:0};if(l.col==='entradas')o.r-=cents(l.valor);else o.g+=cents(l.valor)}
  const L=Object.values(por).filter(x=>x.g||x.r);if(!L.length)return null;
  /* gastos e contas da viagem já estão nas saídas do mês; o reembolso está nas entradas (não é abatido dos gastos do mês) */
  return h('p',{class:'print-only viagens-mes'},'Viagens e passeios em '+nomeMes(m)+': '+L.map(x=>x.nome+' '+brl(x.g)+(x.r?' (reembolso de '+brl(x.r)+' nas entradas)':'')).join(' · ')+'. Gastos e contas já incluídos nos totais do mês.')}
const periodoViagem=v=>v.inicio===v.fim?dataBR(v.inicio):dataBR(v.inicio).slice(0,5)+(v.inicio.slice(0,4)===v.fim.slice(0,4)?'':'/'+v.inicio.slice(0,4))+' a '+dataBR(v.fim);

/* renomear que parou no meio (rede): ao tentar de novo, o novo nome já está nos gastos desta viagem e não é "outro marcador" */
let renomeando=null;
function formViagem(v,nomeSugerido){
  const antes=v||null;
  openForm({title:antes?'Editar viagem':'Nova viagem ou passeio',salvarTexto:antes?'Salvar alterações':'Salvar viagem',
    values:antes?{nome:antes.nome,inicio:antes.inicio,fim:antes.fim,ativa:antes.ativa!==false}:{nome:nomeSugerido||'',inicio:'',fim:'',ativa:true},
    fields:[{name:'nome',label:'Nome',max:30,required:true,lista:marcadores().map(x=>x.nome)},
      {name:'inicio',label:'Primeiro dia',type:'date',required:true,half:true},{name:'fim',label:'Último dia',type:'date',required:true,half:true},
      {name:'ajuda',type:'info',text:v=>{const d=dataReal(v.inicio)&&dataReal(v.fim)?Math.round((new Date(v.fim+'T12:00')-new Date(v.inicio+'T12:00'))/864e5)+1:0;
        return d>31?'Viagem de '+d+' dias: as datas são da ida e da volta, não dos pagamentos. Gasto lançado em qualquer dia desse período vem com o nome da viagem.'
          :'Gasto lançado entre essas datas já vem com o nome da viagem (dá para tirar no formulário). Passeio de um dia: o mesmo dia nos dois campos.'}},
      {name:'ativa',label:'Marcar sozinho os gastos lançados nessas datas',type:'check'}],
    async onSave(x){
      const nome=nomeLimpo(x.nome),nova={id:antes?antes.id:newId(),nome,inicio:x.inicio,fim:x.fim,ativa:!!x.ativa};
      const erros=Viagem.validar(nova,viagensCfg());if(erros.length)throw{field:1,message:erros[0]};
      /* renomear: o marcador dos gastos muda junto (todos os anos); se falhar no meio, o nome da viagem não muda */
      if(antes&&nomeLimpo(antes.nome)!==nome){
        /* nome de um marcador que já está em outros gastos: renomear juntaria os dois grupos sem como separar depois */
        if(norm(nome)!==norm(nomeLimpo(antes.nome))&&!(renomeando&&renomeando.id===antes.id&&norm(renomeando.para)===norm(nome))){const outros=comMarcadorDe(nome).length;
          if(outros)throw{field:1,message:'Já existe o marcador "'+nome+'" em '+outros+(outros===1?' lançamento':' lançamentos')+'. Escolha outro nome para não misturar com a viagem.'}}
        if(anosTodos().length)throw{field:1,message:'Ainda carregando os lançamentos de todos os anos. Tente de novo em instantes.'};
        const alvo=comMarcadorDe(antes.nome);let feitos=0;
        renomeando={id:antes.id,para:nome};
        try{for(const a of alvo){await put(a.col,Object.assign({},a.r,{marcador:nome}));feitos++}}
        catch(e){throw{field:1,message:'Renomeei '+feitos+' de '+alvo.length+' lançamentos e parei. O nome da viagem não mudou; tente de novo para terminar.'}}
      }
      const ok=await saveConfig(f=>{const l=(Array.isArray(f.viagens)?f.viagens:[]).filter(z=>z&&z.id!==nova.id);if(l.length>=200&&!antes)return null;const o=Object.assign({},f,{viagens:l.concat(nova)});
        /* renomear: a lista de partes vai junto para o nome novo */
        const ka=antes?chaveMarc(antes.nome):'',kn=chaveMarc(nome);if(ka&&ka!==kn){const pm=objPartes(f);if(pm[ka]){pm[kn]=listaPartes(arrPartes(pm[kn]).concat(arrPartes(pm[ka])));delete pm[ka];o.partesMarc=Object.assign({},pm)}
          const om=objOrc(f);if(om[ka]){if(!om[kn])om[kn]=om[ka];delete om[ka];o.orcMarc=om}}
        return o});
      if(!ok)throw marcado(new Error('config'));
      renomeando=null;
      toast(antes?'Viagem atualizada.':'Viagem cadastrada. Gastos lançados de '+dataBR(nova.inicio).slice(0,5)+' a '+dataBR(nova.fim).slice(0,5)+' vêm marcados.');
      /* abre o resumo só se nenhuma outra tela ocupou o diálogo nesse meio tempo */
      setTimeout(()=>{if(!$('#dlg').open)abrirViagem(nome)},0)},
    extra:antes?[{label:'Excluir viagem',confirmar:true,async run(){
        const ok=await saveConfig(f=>Object.assign({},f,{viagens:(Array.isArray(f.viagens)?f.viagens:[]).filter(z=>z&&z.id!==antes.id)}));
        if(!ok)throw marcado(new Error('config'));toast('Viagem excluída. Os lançamentos continuam com o marcador "'+antes.nome+'" (em Marcadores).')}},
      {label:'Excluir e tirar o marcador dos gastos',confirmar:true,async run(){
        if(anosTodos().length)throw{field:1,message:'Ainda carregando os lançamentos de todos os anos. Tente de novo em instantes.'};
        const alvo=comMarcadorDe(antes.nome);let feitos=0;
        try{for(const a of alvo){const o=Object.assign({},a.r);delete o.marcador;delete o.parte;await put(a.col,o);feitos++}}
        catch(e){throw{field:1,message:'Tirei o marcador de '+feitos+' de '+alvo.length+' lançamentos e parei. A viagem não foi excluída; tente de novo.'}}
        const ok=await saveConfig(f=>{const pm=objPartes(f),om=objOrc(f);delete pm[chaveMarc(antes.nome)];delete om[chaveMarc(antes.nome)];return Object.assign({},f,{viagens:(Array.isArray(f.viagens)?f.viagens:[]).filter(z=>z&&z.id!==antes.id),partesMarc:Object.assign({},pm),orcMarc:om})});
        if(!ok)throw marcado(new Error('config'));toast('Viagem excluída e marcador tirado de '+feitos+(feitos===1?' lançamento.':' lançamentos.'))}}]:[]});
}

/* lista: viagens cadastradas (mais recente primeiro) e marcadores sem datas */
function abrirViagens(){
  const dlg=$('#dlg'),falta=anosTodos().length>0,L=temViagem()?Viagem.compararViagens(lancViagem(),viagensCfg()):[],hj=hoje(),M=marcadores(),
    nL=x=>{const m=M.find(z=>norm(z.nome)===norm(x.nome));return m?m.n:x.lancamentos};
  dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},'Viagens e passeios'),
    h('p',{class:'note'},'Cadastre a viagem com as datas: o gasto lançado nesses dias já vem marcado com o nome dela, e aqui aparece quanto ela custou. Os gastos continuam no total do mês.'+(falta?' Ainda carregando os outros anos…':'')),
    h('div',{class:'addline'},h('button',{type:'button',class:'btn primary',onclick:()=>formViagem()},'Nova viagem ou passeio')),
    L.length?h('div',{class:'rows cat-rows'},L.map(x=>row({title:x.nome,icon:x.cadastrada?'globo':'marcador',value:falta?'…':brl(cents(x.total)),acao:'ver ›',onclick:()=>abrirViagem(x.nome),
      meta:x.cadastrada?[periodoViagem(x),x.dias+(x.dias===1?' dia':' dias'),x.dias&&!falta&&!(x.inicio&&hj<x.inicio)?brl(Math.round(cents(x.total)/x.dias))+' por dia':''] :['marcador sem datas',nL(x)+(nL(x)===1?' lançamento':' lançamentos')]})))
      :h('p',{class:'empty'},'Nenhuma viagem cadastrada ainda.'),
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg)}

/* resumo de uma viagem (ou de um marcador sem datas) */
function abrirViagem(nome,op){
  const dlg=$('#dlg'),v=viagemDoNome(nome)||{nome:nomeLimpo(nome)},falta=anosTodos().length>0,r=Viagem.resumoViagem(lancViagem(),v),comDatas=!!v.id;
  const num=(rot,val,sub)=>h('div',null,h('small',null,rot),h('b',{class:'num'},val),sub?h('small',{class:'num'},sub):null);
  const barras=(lista,campo)=>{const l=lista.filter(x=>x.total>0),mx=Math.max(1,...l.map(x=>cents(x.total)));
    return l.length?h('div',{class:'hb'},l.map(x=>h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,x[campo]),h('span',{class:'num'},brl(cents(x.total))+(x.pct!=null?' · '+NF_PCT.format(x.pct)+'%':''))),
      h('div',{class:'track'},h('i',{style:'width:'+(cents(x.total)/mx*100)+'%'}))))):null};
  const sem=comDatas?Viagem.semMarcador(lancViagem().filter(x=>!x.col),v):[];
  /* antes de a viagem começar, custo por dia, gasto no destino e dia mais caro ainda não querem dizer nada: ficam para quando ela começar */
  const hj=hoje(),antesV=comDatas&&!!v.inicio&&hj<v.inicio,faltaD=antesV?Math.round((new Date(v.inicio+'T12:00')-new Date(hj+'T12:00'))/864e5):0;
  const nL=new Set(r.itens.map((x,i)=>x.ref?chaveCompra(x.col||'gastos',x.ref):'i'+i)).size,volta=()=>abrirViagem(v.nome,op);
  const corpo=falta?[h('p',{class:'banner',role:'status'},'Carregando os lançamentos de todos os anos para somar a viagem…')]:[
    totalMarcador(cents(r.total),nL+(r.itens.some(x=>x.col)?(nL===1?' lançamento':' lançamentos'):(nL===1?' gasto':' gastos'))+(comDatas&&!antesV&&cents(r.antes)>0?' · '+brl(cents(r.antes))+' antes de sair':''),falta),
    typeof notaNoMes==='function'?notaNoMes(op):null,resumoPago(v.nome),blocoOrc(v.nome,volta),secaoPartes(v.nome,volta),
    antesV?h('p',{class:'note'},'Custo por dia, gasto no destino e dia mais caro aparecem quando a viagem começar.'):null,
    h('div',{class:'cat-nums'},
      comDatas&&!antesV?num('Custo por dia',brl(cents(r.mediaDia)),'tudo ÷ '+r.dias+(r.dias===1?' dia':' dias')):null,
      comDatas&&!antesV?num('No destino, por dia',brl(cents(r.mediaDiaLocal)),'só os dias da viagem'):null,
      r.maior?num('Maior gasto',brl(cents(r.maior.valor)),r.maior.descricao):null),
    comDatas&&!antesV?h('p',{class:'note num'},'Antes de sair: '+brl(cents(r.antes))+' · Durante: '+brl(cents(r.durante))+' · Depois de voltar: '+brl(cents(r.depois))+(cents(r.pagamentos)?' · Parcelas do pagamento: '+brl(cents(r.pagamentos)):'')+(r.semData?' · Sem data: '+brl(cents(r.semData)):'')+(r.maiorDia?' · Dia mais caro: '+dataBR(r.maiorDia.data).slice(0,5)+' ('+brl(cents(r.maiorDia.total))+')':'')):null,
    comDatas&&!antesV&&r.porDia.length>1&&r.porDia.length<=62&&r.porDia.some(x=>cents(x.total))?h('div',null,h('h3',{class:'sub'},'Gasto por dia'),h('div',{class:'hb'},(()=>{const mx=Math.max(1,...r.porDia.map(x=>cents(x.total)));
      return r.porDia.map(x=>h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,dataBR(x.data).slice(0,5)),h('span',{class:'num'},brl(cents(x.total)))),h('div',{class:'track'},h('i',{style:'width:'+(cents(x.total)/mx*100)+'%'}))))})())):null,
    !temPartes(v.nome)&&r.porCategoria.some(x=>x.total>0)?h('div',null,h('h3',{class:'sub'},'Por categoria'),barras(r.porCategoria,'categoria')):null,
    r.porPessoa.length>1?h('div',null,h('h3',{class:'sub'},'Por pessoa'),barras(r.porPessoa,'quem')):null,
    r.porForma.length>1?h('div',null,h('h3',{class:'sub'},'Por forma de pagamento'),barras(r.porForma,'forma')):null,
    sem.length?h('button',{type:'button',class:'btn',onclick:()=>abrirSemMarcador(v)},'Há '+sem.length+(sem.length===1?' gasto sem marcador':' gastos sem marcador')+' de '+periodoViagem(v)):null,
    r.itens.length?h('div',{class:temPartes(v.nome)?'so-print':null},h('h3',{class:'sub'},r.itens.some(x=>x.col)?'Lançamentos':'Gastos'),h('div',{class:'rows cat-rows'},r.itens.slice().reverse().map(x=>row({title:x.descricao||x.categoria,value:brl(cents(x.valor)),acao:'ver',onclick:()=>{abrirLancViagem(x);voltarDepois(volta)},
      icon:icone(x.categoria),meta:[x.descricao?x.categoria:'',x.col==='contas'?chip('Conta fixa','acc'):null,x.forma,dataBR(x.data),x.quem,x.partes&&x.partes.length>1?chip(x.partes.length+' parcelas','acc'):x.ref?chipParcConta(x.ref):null,x.col==='contas'&&x.ref?chipSitParc(x.ref):null,x.ref&&x.ref.parte?chip(x.ref.parte):null]}))))
      :h('p',{class:'empty'},'Nenhum lançamento com o marcador "'+v.nome+'" ainda.')];
  if(falta)setTimeout(()=>{const f=dlg.querySelector('.folha');if(f)vivaTela(f,v.nome,()=>abrirViagem(v.nome,op))},0);
  dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},v.nome),
    h('p',{class:'note num'},comDatas?periodoViagem(v)+' · '+r.dias+(r.dias===1?' dia':' dias')+(antesV?' · faltam '+faltaD+(faltaD===1?' dia':' dias'):'')+(v.ativa===false?' · marcação automática desligada':''):'Marcador sem datas: cadastre as datas para ver o custo por dia e marcar sozinho os gastos.'),
    corpo,
    h('div',{class:'actions'},h('div',{class:'left'},h('button',{type:'button',class:'btn ghost',onclick:()=>abrirViagens()},'‹ Todas'),
      h('button',{type:'button',class:'btn ghost',onclick:()=>formViagem(comDatas?v:null,comDatas?null:v.nome)},comDatas?'Editar':'Pôr datas'),
      falta||!r.itens.length?null:h('button',{type:'button',class:'btn ghost',onclick:()=>imprimirFolha(dlg.querySelector('.folha'),v.nome)},'PDF')),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg)}

/* gastos nas datas da viagem que ficaram sem marcador: escolher os que são da viagem */
function abrirSemMarcador(v){
  const dlg=$('#dlg'),L=Viagem.semMarcador(lancViagem().filter(x=>!x.col),v),marcados=new Set();let folha=null;
  const bt=h('button',{type:'button',class:'btn primary',disabled:true,async onclick(){bt.disabled=true;let n=0;
    try{for(const x of L.filter(z=>marcados.has(z))){for(const p of(x.partes||[x])){const g=rows('gastos').find(z=>z.id===p.ref.id);if(g&&!g.marcador){const o=Object.assign({},g,{marcador:v.nome});delete o.parte;await put('gastos',o);n++}}}}
    catch(e){if(!(e&&e.shown))toast('Parei depois de marcar '+n+'. Tente de novo.');bt.disabled=false;return}
    toast(n+(n===1?' gasto marcado.':' gastos marcados.'));
    /* a pessoa pode ter fechado ou aberto outro formulário enquanto salvava: não troca a tela dela */
    if(dlg.open&&folha.isConnected)abrirViagem(v.nome)}},'Marcar os escolhidos');
  dlg.replaceChildren(folha=h('div',{class:'folha'},h('h2',{id:'dlg-title'},'Sem marcador: '+v.nome),
    h('p',{class:'note'},'Gastos de '+periodoViagem(v)+' sem marcador. Escolha os que foram da viagem (o gasto de casa fica de fora).'),
    h('div',{class:'rows'},L.map(x=>h('label',{class:'row sel-lin'},h('input',{type:'checkbox',onchange(e){if(e.target.checked)marcados.add(x);else marcados.delete(x);bt.disabled=!marcados.size}}),
      h('span',{class:'t'},(x.descricao||x.categoria)+' · '+dataBR(x.data).slice(0,5)+(x.partes&&x.partes.length>1?' · '+x.partes.length+' parcelas':'')),h('b',{class:'num'},brl(cents(x.valor)))))),
    h('div',{class:'actions'},h('div',{class:'left'},h('button',{type:'button',class:'btn ghost',onclick:()=>abrirViagem(v.nome)},'‹ Voltar')),bt)));
  mostraDlg(dlg)}

/* aviso no topo do mês enquanto há viagem em curso hoje */
function avisoViagem(m){
  if(!temViagem()||m!==S.mesHoje)return null;const v=viagemDaDataApp(hoje());if(!v)return null;
  const falta=anosTodos().length>0,r=falta?null:Viagem.resumoViagem(lancViagem(),v);
  return h('button',{type:'button',class:'viagem-aviso',onclick:()=>abrirViagem(v.nome)},svgIco('globo',18),
    h('span',null,'Em viagem: ',h('b',null,v.nome),r?' · '+brl(cents(r.total))+' até agora':''),h('span',{class:'lan-seta'},svgIco('dir',16)))}

/* quadro em Períodos: todas as viagens lado a lado */
function cardViagens(){
  if(!temViagem())return null;const vs=viagensCfg();if(!vs.length&&!['gastos','contas','entradas'].some(c=>rows(c).some(r=>r.marcador)))return null;
  const falta=anosTodos().length>0,L=Viagem.compararViagens(lancViagem(),vs);
  return cardDobra('viagens',true,'Viagens e passeios',null,h('button',{type:'button',class:'btn small',onclick:()=>formViagem()},'Nova'),
    falta?h('p',{class:'note'},'Carregando os lançamentos de todos os anos…'):
    L.length?h('div',{class:'scroll'},h('table',{class:'tab-viagens'},h('thead',null,h('tr',null,['Viagem','Datas','Dias','Total','Por dia'].map(x=>h('th',null,x)))),
      h('tbody',null,L.map(x=>h('tr',{tabindex:0,title:'Abrir '+x.nome,onclick:()=>abrirViagem(x.nome),onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();abrirViagem(x.nome)}}},
        h('td',null,x.nome),h('td',{class:'num'},x.cadastrada?periodoViagem(x):'sem datas'),h('td',{class:'num'},x.cadastrada?String(x.dias):''),h('td',{class:'num'},brl(cents(x.total))),h('td',{class:'num'},x.cadastrada&&x.dias?brl(Math.round(cents(x.total)/x.dias)):''))))))
      :h('p',{class:'empty'},'Nenhuma viagem ainda.'))}

/* =====================================================================================
   EVOLUÇÃO E COMPARATIVOS (Períodos). Os módulos trabalham em reais; o app guarda contas e faturas em centavos.
   ===================================================================================== */
/* meses do quadro: os do período até o mês de hoje; no período de um mês, os 12 meses até ele.
   O mês de hoje entra como "em andamento": aparece com o valor até agora, mas não conta em variação, tendência nem alerta */
function mesesEvo(P){const hojeM=S.mesHoje,fechado=addMes(hojeM,-1);
  if(P.meses.length>1){const l=P.meses.filter(m=>m<=hojeM);if(l.filter(m=>m<=fechado).length>=2)return l}
  /* um mês só, ou período ainda sem 2 meses fechados: os 12 meses até ele (no máximo até o mês de hoje) */
  const ult=P.meses[P.meses.length-1],fim=ult<=hojeM?ult:hojeM;return Array.from({length:12},(_,i)=>addMes(fim,i-11))}
/* marca o último ponto como "em andamento" e refaz os números só com os meses fechados */
const emAndamento=m=>m===S.mesHoje;
function fecharSerie(e){const u=e.serie[e.serie.length-1];if(!u||!emAndamento(u.mes))return e;u.andamento=true;e.resumo=Evolucao.resumoSerie(e.serie.slice(0,-1));return e}
const DIZ=['doações e dízimo','dízimo','dizimo','ofertas','oferta'];
const mesMin=m=>nomeMes(m).toLowerCase();
/* chamada para cada gasto em várias telas: a lista normalizada é feita uma vez (norm vem de app.js, que carrega depois) e o resultado fica guardado por texto */
let DIZn=null;const memoDiz=new Map(),ehDizimo=t=>{const s=String(t||'');let v=memoDiz.get(s);
  if(v===undefined){const n=norm(s);if(!DIZn)DIZn=new Set(DIZ.map(k=>norm(k)));v=DIZn.has(n)||/\bdizimo|\boferta/.test(n);if(memoDiz.size<500)memoDiz.set(s,v)}return v};
/* lançamentos {grupo, mes, valor em reais} de cada quadro, nos meses pedidos */
function lancEvo(tipo,ms){const set=new Set(ms),out=[];
  if(tipo==='contas'){for(const c of rows('contas'))if(set.has(c.mes))out.push({grupo:nomeLimpo(c.nome)||'Sem nome',mes:c.mes,valor:contaValor(c)/100})}
  else if(tipo==='categorias'){for(const g of rows('gastos')){const mv=mesVisto(g);if(set.has(mv)&&!saiDepois(g))out.push({grupo:g.categoria||'Outros',mes:mv,valor:Number(g.valor)||0})}
    /* v104: a conta fixa paga soma na categoria dela */
    for(const c of rows('contas'))if(set.has(c.mes)&&!contaFolha(c)&&contaSaiu(c))out.push({grupo:catDaConta(c),mes:c.mes,valor:contaValor(c)/100})}
  else if(tipo==='entradas'){for(const e of rows('entradas'))if(set.has(e.mes)&&!entradaAReceber(e))out.push({grupo:e.tipo||'Outros',mes:e.mes,valor:Number(e.valor)||0})}
  else if(tipo==='salarios'){for(const e of rows('entradas'))if(set.has(e.mes)&&!entradaAReceber(e)&&norm(e.tipo||'')==='salario')out.push({grupo:e.quem||'Sem pessoa',mes:e.mes,valor:Number(e.valor)||0})}
  else if(tipo==='cartoes'){const ks=new Set();for(const g of rows('gastos'))if(isCredito(g.forma)&&set.has(g.mes))ks.add(cartaoKey(g));for(const c of rows('contas'))if(contaCredito(c)&&set.has(mesFaturaConta(c)))ks.add(cartaoKey(c));
    for(const m of ms)for(const k of ks){const t=totalFatura(m,k);if(t)out.push({grupo:k==='Crédito'?'Crédito sem cartão':k,mes:m,valor:t/100})}}
  else if(tipo==='dizimo'){for(const g of rows('gastos')){const mv=mesVisto(g);if(set.has(mv)&&!saiDepois(g)&&ehDizimo(g.categoria))out.push({grupo:g.categoria,mes:mv,valor:Number(g.valor)||0})}
    for(const c of rows('contas'))if(set.has(c.mes)&&!contaFolha(c)&&contaSaiu(c)&&(ehDizimo(c.nome)||ehDizimo(catDaConta(c))))out.push({grupo:nomeLimpo(c.nome),mes:c.mes,valor:contaValor(c)/100})}
  return out}
const TIT_EVO={contas:'conta',categorias:'categoria',cartoes:'cartão',entradas:'tipo de entrada',salarios:'pessoa'};
/* subir é bom só para entradas; em dízimos e ofertas a cor é neutra */
/* dízimo e oferta têm cor neutra em qualquer quadro (não é gasto "ruim" que subiu) */
const tipoDe=(tipo,grupo)=>ehDizimo(grupo)?'dizimo':tipo;
const corVar=(d,tipo,x)=>tipo==='dizimo'||!d||x&&x.variacao==null&&cents(x.valor)===cents(x.diferenca)?'':(d>0)===(tipo==='entradas'||tipo==='salarios')?'pos':'neg';
function txtVar(x,tipo){if(!x||x.diferenca==null)return'';const d=cents(x.diferenca);if(!d)return'igual';
  /* mês anterior sem valor: é novo, não "subiu" */
  if(x.variacao==null&&cents(x.valor)===d)return'novo';
  return x.variacao!=null?(d>0?'subiu ':'caiu ')+NF_PCT.format(Math.abs(x.variacao))+'%':(d>0?'+':'−')+brl(Math.abs(d))}
function miniBarras(serie){const mx=Math.max(1,...serie.map(x=>Math.abs(cents(x.valor))));
  return h('span',{class:'mini','aria-hidden':'true'},serie.map(x=>h('i',{style:'height:'+Math.max(4,Math.abs(cents(x.valor))/mx*100)+'%',class:cents(x.valor)?'':'zero'})))}
/* detalhe de uma série: gráfico, números e a tabela mês a mês */
function dlgSerie(titulo,grupo,serie,tipo,anoAnt){
  const corrente=serie.length&&serie[serie.length-1].andamento?serie[serie.length-1]:null,fech=corrente?serie.slice(0,-1):serie;
  const R=Evolucao.resumoSerie(fech),dlg=$('#dlg'),mx=Math.max(1,...serie.map(x=>cents(x.valor))),nm=m=>MESES_ABR[Number(m.slice(5))-1]+'/'+m.slice(2,4);
  const num=(rot,val,sub,cls)=>h('div',null,h('small',null,rot),h('b',{class:'num'},val),sub?h('small',{class:'num'+(cls?' '+cls:'')},sub):null);
  const ult=fech[fech.length-1]||serie[serie.length-1];
  dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},grupo),h('p',{class:'note'},titulo+' · de '+mesMin(serie[0].mes)+' a '+mesMin(serie[serie.length-1].mes)+(corrente?' ('+mesMin(corrente.mes)+' em andamento: fica fora do total, da média e da tendência)':'')),
    h('div',{class:'year-chart uma',role:'img','aria-label':grupo+' mês a mês: '+serie.map(x=>nm(x.mes)+' '+brl(cents(x.valor))).join(', ')},serie.map(x=>h('div',{class:'col'},h('div',{class:'bars'},h('i',{style:'height:'+(cents(x.valor)/mx*100)+'%'})),h('small',null,MESES_ABR[Number(x.mes.slice(5))-1])))),
    h('div',{class:'cat-nums'},corrente?num(nomeMes(corrente.mes),brl(cents(corrente.valor)),'até agora'):null,num('Total',brl(cents(R.total)),R.comValor+(R.comValor===1?' mês com valor':' meses com valor')+(corrente?' (meses fechados)':'')),num('Média por mês',brl(cents(R.media))),
      R.menor?num('Menor',brl(cents(R.menor.valor)),nomeMes(R.menor.mes)):null,R.maior?num('Maior',brl(cents(R.maior.valor)),nomeMes(R.maior.mes)):null,
      R.variacaoPeriodo!=null?num('No período',pctTxt(R.variacaoPeriodo),'de '+nm(R.primeiro.mes)+' a '+nm(R.ultimo.mes),corVar(R.variacaoPeriodo,tipo)):null,
      anoAnt!=null?num('Mesmo mês do ano anterior',brl(anoAnt),(()=>{const d=cents(ult.valor)-anoAnt;return!d?'igual':(anoAnt>0?pctTxt(d/anoAnt*100):(d>0?'+':'−')+brl(Math.abs(d)))+' em '+nm(ult.mes)})(),corVar(cents(ult.valor)-anoAnt,tipo)):null,
      num('Tendência',R.tendencia,R.tendencia==='sem dados'?'precisa de 6 meses':'últimos 3 meses contra os 3 anteriores')),
    h('div',{class:'scroll'},h('table',null,h('thead',null,h('tr',null,['Mês','Valor','Variação'].map(x=>h('th',null,x)))),
      h('tbody',null,serie.map(x=>h('tr',null,h('td',null,nomeMes(x.mes)+(x.andamento?' (em andamento)':'')),h('td',{class:'num'},brl(cents(x.valor))),x.andamento?h('td',{class:'num'},'até agora'):h('td',{class:'num '+corVar(x.diferenca,tipo,x)},txtVar(x,tipo))))))),
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg)}
/* um quadro de evolução: uma linha por grupo (conta, cartão, tipo de entrada...) */
function quadroEvo(chave,titulo,tipo,ms,opts){
  const o=opts||{},de=ms[0],ate=ms[ms.length-1],L=lancEvo(tipo,[addMes(de,-1)].concat(ms)),and=emAndamento(ate),ateF=and?addMes(ate,-1):ate;
  let ev=Evolucao.evolucaoPorGrupo(L,de,ate).map(fecharSerie);
  if(!ev.length)return cardDobra('evo-'+chave,false,titulo,null,null,h('p',{class:'empty'},o.vazio||'Nada lançado nesses meses.'));
  if(o.todos&&ev.length>1){const s=Evolucao.serieMensal(L.map(x=>({grupo:'Todos',mes:x.mes,valor:x.valor})),de,ate);ev=[fecharSerie({grupo:o.todos,serie:s,resumo:Evolucao.resumoSerie(s),soma:true})].concat(ev)}
  const anoAnt=g=>{const a=addMes(ateF,-12),k=norm(g);if(!S.loaded.has(keyOf('contas',anoDe(a)))&&S.mode==='cloud')return null;
    const l=lancEvo(tipo,[a]).filter(x=>g===o.todos||norm(x.grupo)===k);return l.length?sum(l,x=>cents(x.valor)):null};
  /* dízimo e oferta não entram nos alertas de "acima da média" dos outros quadros */
  const dest=Evolucao.destaques(ev.filter(e=>!e.soma&&tipoDe(tipo,e.grupo)!=='dizimo'),ateF,tipo==='entradas'||tipo==='salarios'?10:15).slice(0,4);
  const linhas=ev.map(e=>{const u=e.serie[e.serie.length-1];
    return h('button',{type:'button',class:'evo-lin',title:'Ver '+e.grupo+' mês a mês',onclick:()=>dlgSerie(titulo,e.grupo,e.serie,tipoDe(tipo,e.grupo),anoAnt(e.grupo))},
      h('span',{class:'evo-n'},h('b',null,e.grupo),h('small',{class:'num'},e.resumo.tendencia==='sem dados'?(cents(e.resumo.media)?'média '+brl(cents(e.resumo.media)):'sem meses fechados'):e.resumo.tendencia+' · média '+brl(cents(e.resumo.media)))),
      miniBarras(e.serie),
      h('span',{class:'evo-v num'},h('b',null,brl(cents(u.valor))),u.andamento?h('small',null,'até agora'):h('small',{class:corVar(u.diferenca,tipoDe(tipo,e.grupo),u)},txtVar(u,tipo)||'—')))});
  return cardDobra('evo-'+chave,false,titulo,null,null,
    h('p',{class:'note num'},'De '+mesMin(de)+' a '+mesMin(ate)+'. À direita, o valor de '+mesMin(ate)+(and?', mês em andamento: é o lançado até agora, e fica fora da média, da tendência e dos alertas.':' e a variação contra o mês anterior.')),
    dest.length?h('div',{class:'evo-dest'},dest.map(d=>h('p',{class:'note num'},'⚠ ',h('b',null,d.grupo),': '+(d.tipo==='não teve'
      ?'nada em '+mesMin(ateF)+', e a média dos meses anteriores era '+brl(cents(d.mediaAnterior))
      :(and?mesMin(ateF)+': ':'')+brl(cents(d.valor))+', '+NF_PCT.format(Math.abs(d.variacao))+'% '+(d.tipo==='acima'?'acima':'abaixo')+' da média dos meses anteriores ('+brl(cents(d.mediaAnterior))+')')))):null,
    h('div',{class:'evo-lista'},linhas))}
/* dízimos e ofertas: total, mês a mês e a parte das entradas */
function quadroDizimo(ms){
  const de=ms[0],ate=ms[ms.length-1],L=lancEvo('dizimo',ms);
  if(!L.length)return null;
  const base=S.dizBase==='salarios'?lancEvo('salarios',ms).map(x=>({grupo:'b',mes:x.mes,valor:x.valor})):lancEvo('entradas',ms),prT=Evolucao.proporcao(L,base,de,ate);
  /* mês em andamento: aparece na tabela, mas fica fora do total e do % (como nos outros quadros de evolução) */
  const and=emAndamento(ate)&&ms.length>1,ateF=and?addMes(ate,-1):ate,pr=and?Evolucao.proporcao(L,base,de,ateF):prT;
  const grupos=Evolucao.evolucaoPorGrupo(L,de,ateF);
  const seg=h('div',{class:'seg seg-mini so-tela',role:'group','aria-label':'Base do percentual'},[['entradas','Sobre as entradas'],['salarios','Só salários']].map(([k,l])=>h('button',{type:'button','aria-pressed':String((S.dizBase||'entradas')===k),onclick(){S.dizBase=k;render(true)}},l)));
  return cardDobra('evo-dizimo',false,'Dízimos e ofertas',brl(cents(pr.parte)),null,seg,
    h('p',{class:'note num'},'De '+mesMin(de)+' a '+mesMin(ateF)+(and?' (meses fechados; '+mesMin(ate)+', em andamento, só na tabela)':'')+': '+brl(cents(pr.parte))+(pr.pct!=null?', '+NF_PCT.format(pr.pct)+'% '+(S.dizBase==='salarios'?'dos salários':'das entradas'):'')+'. '+grupos.map(g=>g.grupo+' '+brl(cents(g.resumo.total))).join(' · ')),
    h('div',{class:'scroll'},h('table',null,h('thead',null,h('tr',null,['Mês','Valor',S.dizBase==='salarios'?'Salários':'Entradas','%'].map(x=>h('th',null,x)))),
      h('tbody',null,prT.meses.map(x=>h('tr',null,h('td',null,nomeMes(x.mes)+(emAndamento(x.mes)?' (em andamento)':'')),h('td',{class:'num'},brl(cents(x.parte))),h('td',{class:'num'},brl(cents(x.base))),h('td',{class:'num'},x.pct!=null?NF_PCT.format(x.pct)+'%':'—')))))))}
/* dois meses lado a lado */
function quadroComparar(){
  const fechado=addMes(S.mesHoje,-1),st=S.cmp||(S.cmp={tipo:'contas',b:S.mes<=fechado?S.mes:fechado,a:null});if(!st.a)st.a=addMes(st.b,-1);
  /* compra no crédito fica guardada no ano da fatura, que pode ser o ano seguinte: carrega também até 2 meses depois */
  const anosCmp=[...new Set([st.a,st.b].flatMap(m=>[addMes(m,-1),m,addMes(m,2)]).map(anoDe))];anosCmp.forEach(ensureYear);
  const falta=faltando(anosCmp.flatMap(y=>YEARLY.map(c=>keyOf(c,y))));
  const opMes=Array.from({length:36},(_,i)=>addMes(S.mesHoje,-i));
  const sel=k=>h('select',{'aria-label':k==='a'?'Primeiro mês':'Segundo mês',onchange(e){st[k]=e.target.value;render(true)}},opMes.concat(opMes.includes(st[k])?[]:[st[k]]).map(m=>h('option',{value:m,selected:m===st[k]},MESES_ABR[Number(m.slice(5))-1]+' '+m.slice(0,4))));
  const tipos=[['contas','Contas'],['categorias','Categorias'],['cartoes','Cartões'],['entradas','Entradas']];
  const topo=[h('div',{class:'seg seg-mini so-tela',role:'group','aria-label':'O que comparar'},tipos.map(([k,l])=>h('button',{type:'button','aria-pressed':String(st.tipo===k),onclick(){st.tipo=k;render(true)}},l))),
    h('div',{class:'cmp-meses so-tela'},sel('a'),h('span',{'aria-hidden':'true'},'×'),sel('b')),
    h('div',{class:'addline so-tela'},h('button',{type:'button',class:'btn small ghost',onclick(){st.a=addMes(st.b,-12);render(true)}},'Mesmo mês do ano passado'),h('button',{type:'button',class:'btn small ghost',onclick(){st.a=addMes(st.b,-1);render(true)}},'Mês anterior'))];
  if(falta.length)return cardDobra('evo-cmp',false,'Comparar dois meses',null,null,topo,h('p',{class:'note'},'Carregando os lançamentos desses meses…'));
  const c=Evolucao.compararMeses(lancEvo(st.tipo,[st.a,st.b]),st.a,st.b),tipo=st.tipo,ab=m=>MESES_ABR[Number(m.slice(5))-1]+'/'+m.slice(2,4);
  const SIT={subiu:'subiu',caiu:'caiu',igual:'igual',novo:'novo',['não teve']:'não teve'};
  return cardDobra('evo-cmp',false,'Comparar dois meses',null,null,topo,
    st.a===st.b?h('p',{class:'note'},'Escolha dois meses diferentes.'):
    c.grupos.length?[h('p',{class:'note num cmp-tot'},ab(st.a)+': '+brl(cents(c.totalA))+' · '+ab(st.b)+': '+brl(cents(c.totalB))+' · ',h('b',{class:corVar(c.diferenca,tipo)},(cents(c.diferenca)>0?'+':cents(c.diferenca)<0?'−':'')+brl(Math.abs(cents(c.diferenca)))+(c.variacao!=null?' ('+pctTxt(c.variacao)+')':''))),
      h('p',{class:'note so-estreito so-tela'},'Deslize a tabela para o lado para ver a diferença →'),
      h('div',{class:'scroll'},h('table',null,h('thead',null,h('tr',null,[TIT_EVO[tipo]?TIT_EVO[tipo][0].toUpperCase()+TIT_EVO[tipo].slice(1):'Item',ab(st.a),ab(st.b),'Diferença'].map(x=>h('th',null,x)))),
        h('tbody',null,c.grupos.map(g=>h('tr',null,h('td',null,g.grupo,h('small',{class:'cmp-sit'},' '+SIT[g.situacao])),h('td',{class:'num'},brl(cents(g.a))),h('td',{class:'num'},brl(cents(g.b))),
          h('td',{class:'num '+corVar(g.diferenca,tipoDe(tipo,g.grupo))},(cents(g.diferenca)>0?'+':cents(g.diferenca)<0?'−':'')+brl(Math.abs(cents(g.diferenca)))+(g.variacao!=null&&g.variacao!==0?' ('+pctTxt(g.variacao)+')':'')))))))]
      :h('p',{class:'empty'},'Nada lançado nesses dois meses.'))}
/* todos os quadros novos de Períodos */
function quadrosEvolucao(P){
  /* cada quadro diz a sua aba em Períodos (periodos.js); sem o arquivo, fica tudo junto como antes */
  const ab=(k,x)=>typeof naAba==='function'?naAba(k,x):x;
  /* os avisos são sempre do mês de hoje: num período sem o dia de hoje, dizem isso. Na semana, o Relatório do ano fica no Resumo
     (a aba Evolução teria só ele) */
  const temHoje=P.semana?P.ini<=hoje()&&hoje()<=P.fim:P.meses.includes(S.mesHoje),abRel=P.semana?'resumo':'evolucao';
  const out=[],vg=cardViagens();{const pv=quadroPrevisao();if(pv)out.push(ab('previsao',pv))}if(vg)out.push(ab('categorias',vg));out.push(...ab('avisos',quadrosAvisos(!temHoje)));
  if(!temEvolucao()){const rl=quadroRelatorio();if(rl)out.push(ab(abRel,rl));return out}
  const n0=out.length;
  if(!P.semana){const ms=mesesEvo(P);
    if(ms.length<2)out.push(card('Evolução',null,null,h('p',{class:'empty'},'Ainda não há meses fechados suficientes para comparar.')));
    else{const anos=[...new Set([addMes(ms[0],-1)].concat(ms,[addMes(ms[ms.length-1],-12),addMes(ms[ms.length-1],2),addMes(ms[ms.length-1],-10)]).map(anoDe))];anos.forEach(ensureYear);
      const falta=faltando(anos.flatMap(y=>YEARLY.map(c=>keyOf(c,y))));
      if(falta.length)out.push(aguardando(falta,'os meses da evolução'));
      else{out.push(h('h2',{class:'rot-secao evo-tit'},'Evolução e comparativos'));
        out.push(quadroEvo('contas','Contas do dia a dia','contas',ms,{vazio:'As contas fixas do período aparecem aqui, cada uma com a evolução mês a mês.'}));
        out.push(quadroEvo('cartoes','Cartão de crédito (fatura por mês)','cartoes',ms,{todos:'Todos os cartões',vazio:'Nenhuma fatura nesses meses.'}));
        out.push(quadroEvo('entradas','Entradas mês a mês, por tipo','entradas',ms,{vazio:'Nenhuma entrada nesses meses.'}));
        out.push(quadroEvo('salarios','Salário mês a mês, por pessoa','salarios',ms,{vazio:'Nenhuma entrada do tipo Salário nesses meses.'}));
        const dz=quadroDizimo(ms);if(dz)out.push(dz)}}
    out.push(quadroComparar())}
  ab('evolucao',out.slice(n0));
  /* v75: aba Compras = período próprio (opcional), produtos, comércios e preço entre mercados */
  {const Pc=periodoCompras(P),faltaPc=Pc.proprio&&typeof anosDoPeriodo==='function'?faltando([...new Set(anosDoPeriodo(Pc))].flatMap(y=>YEARLY.map(c=>keyOf(c,y)))):[];
    /* v95: os anos do período das compras ainda chegando: a espera fica só na aba Compras (o resto de Análises segue) */
    if(faltaPc.length){const bc=barraCompras(P,Pc);if(bc)out.push(ab('produtos',bc));out.push(ab('produtos',aguardando(faltaPc,'as compras d'+Pc.label)))}
    else{const pr=quadrosProdutos(Pc),qc=quadroComercios(Pc),qp=quadroPrecos(Pc),qg=quadroPagamentos(Pc);
    /* a aba fica mesmo em período sem gasto: é nela que se escolhe olhar 3, 6 ou 12 meses */
    {const bc=barraCompras(P,Pc);if(bc)out.push(ab('produtos',bc));
      if(pr)out.push(...ab('produtos',pr.slice(0,1)));
      /* v95: logo depois de "Gasto por produto" */
      if(qp)out.push(ab('produtos',qp));
      if(qc)out.push(ab('produtos',qc));
      /* v97: pagamentos e serviços, logo depois dos comércios */
      if(qg)out.push(ab('produtos',qg));
      if(pr)out.push(...ab('produtos',pr.slice(1)));
      /* v94: terceira linha no fim da aba Compras: leva ao Relatório do ano, que continua no lugar dele (Evolução; na semana, Resumo) */
      if((pr||qc||qg)&&typeof Planilha!=='undefined')out.push(ab('produtos',h('section',{class:'card linha-atalho so-tela'},h('button',{type:'button',class:'la-bt',onclick:()=>irQuadroPer(abRel,'relatorio')},h('span',{class:'la-t'},h('b',null,'Relatório do ano'),h('small',null,'O ano inteiro, mês a mês, em PDF ou planilha')),svgIco('dir',18)))));
      if(!pr&&!qc&&!qg)out.push(ab('produtos',h('section',{class:'card compras-vazio'},h('p',{class:'empty'},(G=>!G.length?'Nenhum gasto '+noPeriodo(Pc)+'.':!G.some(g=>comercioDe(g)||g.itens&&g.itens.length)?'Os gastos '+noPeriodo(Pc)+' não têm descrição nem itens da nota: por isso não aparecem por comércio nem por produto.':'Nenhuma compra feita '+noPeriodo(Pc)+'. As parcelas de compras feitas antes contam no mês da compra.')(dadosPeriodo(Pc).G)),typeof abrirPeriodo==='function'?h('button',{type:'button',class:'btn small so-tela',onclick:abrirPeriodo},'Escolher outro período'):null)));
      else if(!pr)out.push(ab('produtos',h('section',{class:'card'},h('p',{class:'empty'},'Nenhuma compra com itens '+noPeriodo(Pc)+'. Os produtos aparecem quando o gasto é lançado com os itens (nota colada, QR code, foto ou digitados).'))))}}}
  {const rl=quadroRelatorio();if(rl)out.push(ab(abRel,rl))}
  return out}

/* =====================================================================================
   ITENS DA COMPRA: leitura de nota (texto colado e QR code) e comparativo de preços
   ===================================================================================== */
/* v91: as correções de produto com a migração da v91 já aplicada na leitura (só leitura, sem internet ou antes de gravar apelidosV: 91 nos Ajustes:
   as telas já mostram igual depois da migração) */
let apelMemo=null;
/* v95: também a migração da 95 (filé de peito é frango), até gravar apelidosV: 95 */
const apelidosNota=()=>{const c=cfg(),a=c.apelidos||{},v=c.apelidosV||0;if(v>=95||typeof Nota==='undefined'||!Nota.migrarApelidos91)return a;
  if(!apelMemo||apelMemo.de!==a||apelMemo.v!==v)apelMemo={de:a,v,para:apelidosMigrados(a,v)};return apelMemo.para};
/* os ajustes são calculados uma vez por versão dos dados e dos Ajustes (várias telas pedem na mesma pintura) */
let ajMemo=null;
const ajustesNota=()=>{const c=cfg(),ap=apelidosNota(),pd=c.padroes||{};
  if(ajMemo&&ajMemo.v===dadosVer&&ajMemo.ap===ap&&ajMemo.pd===pd)return Object.assign({},ajMemo.aj);
  const aj={apelidos:ap,padroes:pd};
  /* tamanho habitual de cada produto, tirado de todas as compras com itens já carregadas (a mesma regra em todos os quadros) */
  if(typeof Nota!=='undefined'&&Nota.habitos){const CC=comprasDe(rows('gastos'));aj.habitos=Nota.habitos(CC,aj);
    /* v91: a seção de cada produto desconhecido pelo tipo do gasto vem do histórico todo (a mesma em qualquer período) */
    if(Nota.secoesGasto)aj.secoes=Nota.secoesGasto(CC,aj);
    /* v95: a seção pelos nomes da nota, também pelo histórico todo ("Salsa" não muda de seção conforme o mês) */
    if(Nota.sobrasGasto)aj.sobras=Nota.sobrasGasto(CC,aj)}
  ajMemo={v:dadosVer,ap,pd,aj};return Object.assign({},aj)};
const lojaDe=g=>nomeLimpo(g.nota&&g.nota.loja||g.descricao||g.categoria||'Sem nome');
const comprasDe=(G,pago)=>G.map(g=>({g,itens:Array.isArray(g.itens)?g.itens.filter(x=>x&&typeof x==='object'):[]})).filter(o=>o.itens.length).map(({g,itens})=>{const ip=pago?itensPagos(g,itens):itens;
  const o={data:g.data||'',loja:lojaDe(g),itens:ip,ref:g};if(ip!==itens)o.descontado=true;return o});
/* quanto custou a compra inteira: a parcelada é a soma das parcelas (null se alguma ainda não carregou) */
const totalCompra=g=>{const n=Number(g.parcelas)||0;if(g.grupo&&n>1){const L=rows('gastos').filter(x=>x.grupo===g.grupo);return L.length===n?sum(L,x=>cents(x.valor)):null}return cents(g.valor)};
/* valor pago de cada item, para as estatísticas: nota com desconto (os itens somam mais que a compra) tem o desconto dividido
   entre os itens, na proporção de cada um; o centavo que sobra do arredondamento fica no item maior. Itens que somam menos
   que a compra (faltou lançar algum) ficam como estão */
const itensPagos=(g,itens)=>{const s=sum(itens,x=>Math.round((Number(x.total)||0)*100)),t=totalCompra(g);if(t==null||!(t>0)||s<=t)return itens;
  const cs=itens.map(x=>Math.round((Number(x.total)||0)*100*t/s));let resto=t-sum(cs,v=>v),mx=0;cs.forEach((v,i)=>{if(v>cs[mx])mx=i});cs[mx]+=resto;
  return itens.map((x,i)=>{const o=Object.assign({},x,{total:cs[i]/100});if(o.qtd>0)o.unit=Math.round(cs[i]/o.qtd)/100;return o})};
/* quantidade comprada: até 3 casas ("2,035 kg"), sem zeros à toa */
const NF_QTD=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:3});
/* v101: conteúdo informativo do item que conta por unidade: "60 ml · R$ 0,53 o ml". Até 1 litro (ou 1 quilo) mostra o preço do ml (ou do grama);
   quando ele daria menos de 10 centavos, ou acima de 1 litro, mostra o do litro (ou do quilo), que se lê melhor */
const contTxt=c=>{if(!c||!(c.qtd>0)||!(c.unit>0))return'';const peso=c.base==='kg',q=c.qtd,pm=c.unit/1000,
  tam=q<1?NF_QTD.format(Math.round(q*10000)/10)+(peso?' g':' ml'):NF_QTD.format(Math.round(q*1000)/1000)+(peso?' kg':' L');
  return tam+' · '+(q<1&&pm>=0.1?brl(cents(pm))+(peso?' o grama':' o ml'):brl(cents(c.unit))+(peso?' o quilo':' o litro'))};
const MAX_ITENS=300,MAX_NOME=120;
/* número digitado: com vírgula é o formato brasileiro (1.234,56); só com ponto, o ponto é decimal (teclado de iPhone em outra região) */
const numBR=v=>{const s=String(v==null?'':v).replace(/[^\d.,-]/g,'');if(!s)return NaN;const n=Number(s.indexOf(',')>=0?s.replace(/\./g,'').replace(',','.'):s);return isFinite(n)?n:NaN};
/* itens prontos para gravar e produtos digitados à mão nesta vez (calculados só ao salvar) */
const itensLimpos=st=>st.itens.filter(x=>nomeLimpo(x.nome)&&x.total>0).slice(0,MAX_ITENS).map(itemLimpo);
const digitadosDe=st=>st.itens.filter(x=>st.tocados.has(x)&&x.produto&&nomeLimpo(x.nome)).map(x=>({nome:x.nome,produto:x.produto}));
/* câmera: só uma no app inteiro; troca de app, saída da página ou fechar o diálogo param a que estiver ligada */
let camAtual=null,camDlgOk=false;
function pararCamAtual(){if(camAtual)camAtual()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pararCamAtual()});
addEventListener('pagehide',pararCamAtual);
/* item guardado: só os campos conhecidos, números finitos, nome cortado */
function itemLimpo(x){const n=v=>typeof v==='number'&&isFinite(v)?Math.round(v*10000)/10000:null,n6=v=>typeof v==='number'&&isFinite(v)?Math.round(v*1e6)/1e6:null;
  const o={nome:cortar(nomeLimpo(x.nome),MAX_NOME),qtd:n(x.qtd)>0?n(x.qtd):1,un:cortar(String(x.un||'UN').toUpperCase(),6),total:n(x.total)!=null?Math.round(x.total*100)/100:0};
  /* o preço de cada um com 6 casas: em grama e mililitro o preço por grama é pequeno (R$ 7,99 o quilo são 0,00799 o grama) */
  o.unit=n6(x.unit)!=null?n6(x.unit):Math.round(o.total/o.qtd*100)/100;
  if(x.porEmb>1&&/^(PCT|CX|FD|BDJ|BJ|PACOTE|CAIXA|FARDO|BANDEJ)$/.test(o.un))o.porEmb=Math.min(9999,Math.round(x.porEmb));
  if(x.cod)o.cod=cortar(String(x.cod),20);if(x.ean)o.ean=cortar(String(x.ean),14);if(x.produto&&nomeLimpo(x.produto))o.produto=cortar(nomeLimpo(x.produto),60);return o}
/* o campo "Itens da compra" do formulário de gasto */
function campoItens(val,api){
  /* começa com os itens e a nota do gasto que está sendo editado (o valor do campo no formulário é só a lista) */
  const g0=api.it||{},st={itens:(Array.isArray(g0.itens)?g0.itens:[]).filter(x=>x&&typeof x==='object').map(x=>Object.assign({},x)),nota:g0.nota&&typeof g0.nota==='object'?Object.assign({},g0.nota):null,apelidos:{},qr:null,repetidaOk:'',mexeu:false,tocados:new Set(),abertos:new Set(),trocar:false,editando:false};
  /* parcela 2 em diante: mostra os itens da compra (guardados na 1ª parcela), só para ler */
  const soLer=Array.isArray(api.soLer)?api.soLer:null;if(soLer)st.itens=soLer.filter(x=>x&&typeof x==='object').map(x=>Object.assign({},x));
  /* gasto que já tem itens abre com a lista para ler; editar é um toque em "Editar itens" */
  st.editando=!soLer;
  /* só a nota: o gasto guarda a nota fiscal (loja, chave, total, endereço) sem os itens. Vale para compra que não precisa detalhar */
  st.soNota=!soLer&&!st.itens.length&&!!(st.nota&&(st.nota.chave||st.nota.loja));st.lidos=[];
  const wrap=h('div',{class:'fld itens-fld'}),corpo=h('div',{class:'itens-corpo'}),msg=h('p',{class:'note','aria-live':'polite'});
  let carregado=typeof Nota!=='undefined';
  const carregar=async qr=>{if(!carregado){await modulo('nota');carregado=true}if(qr){await Promise.all([typeof jsQR==='undefined'?modulo('jsQR'):0,typeof LeitorQR==='undefined'?modulo('leitorqr'):0]);LeitorQR.preparar()}};
  const apelidos=()=>Object.assign({},apelidosNota(),st.apelidos);
  /* produto digitado com o nome de antes da versão 82 ("Frango", "Miúdos") aparece com o nome do grupo novo */
  const produtoDe=it=>it.produto?(carregado&&Nota.nomeAtual?Nota.nomeAtual(it.produto,Nota.normalizar(it.nome)):it.produto):(carregado?Nota.padronizar(it.nome,apelidos()).produto:'');
  const somaC=()=>sum(st.itens,x=>cents(x.total));
  /* área de colar o texto da nota */
  /* v80: ícones dos três jeitos de ler a nota (entram na lista de ícones do app só se ainda não existem) */
  if(!temIc('qr'))Object.assign(IC,{qr:'R4,4,6,6,1.2|R14,4,6,6,1.2|R4,14,6,6,1.2|M14 14h2.5v2.5H14zM18.5 14H20M14 19.5h2M18.5 17.5V20H20',camera:'M4 8.5h3l1.6-2.3h6.8L17 8.5h3v10.5H4z|C12,13.5,3.2',colar:'R6,5,12,15,2|M9.5 5V3.8h5V5|M9.5 11h5M9.5 15h3.5'});
  const icoNota=k=>h('span',{class:'nb-i','aria-hidden':'true'},svgIco(k,22));let btColarT=null;
  const txt=h('textarea',{class:'nota-txt','aria-label':'Texto da nota',oninput(){st.trocar=false;contarCola()},placeholder:'Toque e segure aqui e escolha Colar'});
  /* doCopiado: o texto veio direto do que estava copiado no aparelho (botão "Colar nota"), sem a pessoa ver antes */
  let doCopiado=false,pedeCopia=0;
  const DICA_MAO='Toque e segure na caixa abaixo e escolha Colar: o app lê a nota sozinho.',dicaCola=h('p',{class:'note cola-dica','aria-live':'polite'},DICA_MAO);
  /* colou à mão na caixa: já lê, sem precisar tocar em "Ler itens" */
  txt.addEventListener('paste',()=>setTimeout(()=>{if(txt.isConnected&&txt.value.trim().length>=8){pedeCopia++;doCopiado=false;btLer.click()}},0));
  let fotoLida=null;
  const btLer=h('button',{type:'button',class:'btn primary',async onclick(){
    const direto=doCopiado;doCopiado=false;
    try{await carregar()}catch(e){msg.textContent=e.message;return}
    const daFoto=fotoLida,r=daFoto||Nota.lerNotaTexto(txt.value);fotoLida=null;
    /* o que estava copiado não é uma nota (pode ser qualquer coisa, até uma senha): não fica na tela */
    dicaCola.textContent=DICA_MAO;
    if(direto&&!r.itens.length){poeCola('');msg.textContent='O que está copiado não parece o texto de uma nota. Copie a nota (Selecionar tudo, Copiar) e toque em "Colar nota" de novo, ou cole na caixa abaixo.';return}
    /* sem itens: o texto fica para a pessoa conferir ou completar */
    if(!r.itens.length){msg.textContent='Não reconheci itens nesse texto. Confira se copiou a lista de produtos.';return}
    if(st.soNota){poeCola('');/* o texto colado pode ter CPF: não fica guardado */
      st.lidos=r.itens.slice(0,MAX_ITENS).map(x=>{const o=itemLimpo(x);if(x.conferir)o.conferir=true;return o});st.mexeu=true;
      const ch=r.chave||(st.qr&&(!r.cnpj||r.cnpj===st.qr.cnpj)?st.qr.chave:''),n={};if(ch)n.chave=ch;if(r.cnpj)n.cnpj=r.cnpj;if(r.loja)n.loja=cortar(r.loja,80);
      const tot=isFinite(r.total)&&r.total>0?r.total:r.soma;if(tot>0)n.total=cents(tot)/100;st.nota=Object.keys(n).length?n:null;
      sugerir(r);const tc=catPelaNota(st.nota||{},st.lidos);areaColar.hidden=true;areaQr.hidden=true;pararCam();msg.textContent='Nota lida. Fica guardada só a nota, sem os itens.'+tc;desenhar();return}
    /* já há itens na lista (lidos antes ou digitados): só troca no segundo toque */
    if(st.itens.length&&!st.trocar){st.trocar=true;msg.textContent='Isso troca '+(st.itens.length===1?'o item que já está':'os '+st.itens.length+' itens que já estão')+' na lista. Toque em "Ler itens" de novo para trocar.';return}
    st.trocar=false;poeCola('');st.editando=true;/* o texto colado pode ter CPF: não fica guardado */
    const lidos=r.itens.slice(0,MAX_ITENS).map(x=>{const o=itemLimpo(x);if(x.conferir)o.conferir=true;return o});st.itens=lidos;st.mexeu=true;st.tocados=new Set();
    const ch=r.chave||(st.qr&&(!r.cnpj||r.cnpj===st.qr.cnpj)?st.qr.chave:'');
    st.nota={};if(ch)st.nota.chave=ch;if(r.cnpj)st.nota.cnpj=r.cnpj;if(r.loja)st.nota.loja=cortar(r.loja,80);if(!Object.keys(st.nota).length)st.nota=null;
    sugerir(r);const tc=catPelaNota(st.nota||{},lidos);areaColar.hidden=true;
    msg.textContent=lidos.length+(lidos.length===1?' item lido':' itens lidos')+(r.itens.length>MAX_ITENS?' (só os '+MAX_ITENS+' primeiros)':'')+'. Confira abaixo.'+tc;desenhar()}},'Ler itens');
  /* v80: caixa de colar a nota. Título e fechar; a caixa de texto (o botão grande de colar saiu na v97); diz quantas linhas chegaram;
     o passo a passo de como copiar na página da Fazenda fica recolhido embaixo */
  const colaConta=h('p',{class:'note cola-conta','aria-live':'polite',hidden:true}),fecharCola=()=>{const dentro=areaColar.contains(document.activeElement);poeCola('');pedeCopia++;areaColar.hidden=true;
    /* o botão tocado some com a caixa: o foco volta para o "Colar nota" (o leitor de tela não pula para o começo) */
    if(dentro&&btColar)try{btColar.focus({preventScroll:true})}catch(_){}};
  const btLimpaCola=h('button',{type:'button',class:'btn ghost cola-limpar',hidden:true,onclick(){poeCola('');try{txt.focus({preventScroll:true})}catch(_){}}},'Limpar');
  function poeCola(v){txt.value=v;contarCola()}
  /* linhas com texto (linha em branco ou só com espaços não conta) */
  function contarCola(){const n=txt.value.split('\n').filter(l=>l.trim()).length;colaConta.textContent=n?n+(n===1?' linha colada':' linhas coladas')+'. Toque em "Ler itens".':'';colaConta.hidden=!n;btLimpaCola.hidden=!n}
  /* v97: o botão "Colar o texto copiado" saiu: desde a v90 ele só punha o cursor na caixa (o app não lê mais a área de transferência) e o nome prometia colar */
  const areaColar=h('div',{class:'itens-area cola-area',hidden:true},
    h('div',{class:'cola-cab'},h('b',null,'Colar a nota'),h('button',{type:'button',class:'cola-x','aria-label':'Fechar a caixa de colar',onclick:fecharCola},'✕')),
    dicaCola,txt,colaConta,
    h('div',{class:'addline cola-bts'},btLer,btLimpaCola,h('button',{type:'button',class:'btn ghost',onclick:fecharCola},'Cancelar')),
    h('details',{class:'cola-como'},h('summary',null,'Como copiar a nota na página da Fazenda'),h('ol',null,
      h('li',null,'Aponte a câmera do celular para o QR code da nota: abre a página da Fazenda.'),
      h('li',null,'Na página, toque e segure num texto, escolha "Selecionar tudo" e depois "Copiar".'),
      h('li',null,'Volte ao app, toque e segure na caixa de texto e escolha "Colar".')),
      h('p',{class:'note'},'Também serve o texto de uma nota impressa copiado pela câmera, ou uma lista "produto valor", uma linha por item.')));
  /* área do QR code: câmera ou foto */
  const video=h('video',{playsinline:true,muted:true,autoplay:true,hidden:true,class:'qr-video'}),qrRes=h('div',{class:'note','aria-live':'polite'}),cv=document.createElement('canvas');let stream=null,laco=0,gen=0;
  /* tela cheia da câmera: um diálogo por cima do formulário, com a mira no meio e o botão de fechar embaixo */
  const camTela=h('dialog',{class:'cam-tela','aria-label':'Ler o QR code da nota'},video,h('div',{class:'cam-mira','aria-hidden':'true'}),
    h('p',{class:'cam-dica',role:'status'},'Aponte para o QR code da nota'),h('div',{class:'cam-bts'},
      h('button',{type:'button',class:'cam-op cam-zoom',hidden:true,'aria-label':'Mudar o zoom'},'2x'),h('button',{type:'button',class:'cam-fechar',onclick:()=>pararCam()},'Fechar'),
      h('button',{type:'button',class:'cam-op cam-luz',hidden:true,'aria-pressed':'false'},'Luz')));
  camTela.addEventListener('cancel',()=>pararCam());camTela.addEventListener('close',()=>{if(stream&&!camTela.open)pararCam()});/* o 'close' chega depois (assíncrono): se a câmera já reabriu, ele é da vez anterior e não desliga a nova */
  /* cada abertura da câmera tem um número: parar invalida também a que ainda espera a permissão ou o leitor */
  const pararCam=()=>{gen++;clearTimeout(laco);const s=stream;stream=null;if(s)s.getTracks().forEach(t=>t.stop());video.srcObject=null;video.hidden=true;if(camAtual===pararCam)camAtual=null;
    try{if(camTela.open)camTela.close()}catch(_){}camTela.remove();
    /* decide depois do passo atual: quem para a câmera para mostrar um resultado ou aviso escreve logo em seguida */
    Promise.resolve().then(recolheQr)};
  /* a área do QR só fica à vista com algo dentro (nota reconhecida, aviso ou "Abrindo a câmera…"): fechar a câmera sem ler não deixa moldura vazia */
  const recolheQr=()=>{if(!stream&&!qrRes.firstChild)areaQr.hidden=true};
  /* avisos da área do QR (falha, "Abrindo a câmera…") entram ao lado do cartão "Nota reconhecida", sem apagá-lo: o cartão acompanha a nota guardada (st.qr) */
  const semAvisoQr=()=>{qrRes.querySelectorAll('.qr-aviso').forEach(a=>a.remove())};
  const avisoQr=(t,cls)=>{const v=qrRes.querySelector('.qr-aviso');if(v&&!cls&&!v.classList.contains('cam-abrindo')&&v.textContent===t)return v;/* o mesmo aviso não é reescrito (o leitor de tela não repete) */
    semAvisoQr();const p=h('p',{class:'note qr-aviso'+(cls?' '+cls:'')},t);qrRes.append(p);areaQr.hidden=false;return p};
  /* a nota saiu (Limpar itens, Tirar a nota): o cartão sai junto */
  const tirarQr=()=>{qrRes.replaceChildren();recolheQr()};
  /* a câmera só segue ligada com esta área à vista: formulário aberto, "Mais opções" e "Itens" abertos, app na frente */
  const camPode=()=>{if(document.hidden||!wrap.isConnected)return false;if(stream&&!camTela.open)return false;
    /* sobe até o documento: área escondida, "Mais opções" ou "Itens da compra" fechados ou diálogo fechado desligam */
    for(let p=areaQr;p;p=p.parentElement){if(p.hidden)return false;if((p.tagName==='DETAILS'||p.tagName==='DIALOG')&&!p.open)return false}return true};
  /* gasto salvo com QR lido e sem itens: oferece tentar a Fazenda de novo */
  const pendBox=h('div',{class:'note',hidden:true});
  if(!soLer&&!st.itens.length&&urlNotaPend(g0)){pendBox.hidden=false;pendBox.append(h('div',{class:'qr-ok qr-pend'},h('p',null,h('b',null,'Nota lida pelo QR code, ainda sem os itens')),
    h('a',{class:'btn primary qr-abrir',href:urlNotaPend(g0),target:'_blank',rel:'noopener noreferrer'},'Tentar abrir a nota na Fazenda'),
    h('p',null,'Se abrir: Selecionar tudo, Copiar, voltar aqui, tocar em "Colar nota" e colar na caixa. Se ainda disser "Chave não encontrada", a loja não enviou a nota: tente outro dia ou digite os itens.')))}
  /* parte: [x, y, largura, altura] em pontos da imagem; sem ela, a imagem inteira */
  const ler=async(fonte,w,h0,max,parte,insistir)=>{if(!(w>0&&h0>0))return'';const[sx,sy,sw,sh]=parte||[0,0,w,h0];
    const esc=Math.min(1,max/Math.max(sw,sh));cv.width=Math.max(1,Math.round(sw*esc));cv.height=Math.max(1,Math.round(sh*esc));const cx=cv.getContext('2d',{willReadFrequently:true});if(!cx)return'';
    cx.drawImage(fonte,sx,sy,sw,sh,0,0,cv.width,cv.height);const d=cx.getImageData(0,0,cv.width,cv.height);cv.width=1;cv.height=1;return LeitorQR.ler(d,insistir)};
  const mostrarQr=t=>{const q=t?Nota.lerQr(t):null;
    if(!q){avisoQr('Não achei o QR code de uma nota fiscal.');return false}
    if(!q.valida){avisoQr('A chave desse QR não confere. Tente ler de novo.');return false}
    qrRes.replaceChildren();st.qr=q;const ja=rows('gastos').find(g=>chaveDaNota(g)===q.chave&&!(api.it&&g.id===api.it.id));
    /* tudo dentro de um h(): ele ignora o que é nulo e abre as listas (o append do navegador escrevia "null" e "[object ...]" na tela) */
    qrRes.append(h('div',{class:'qr-ok'},h('p',null,h('b',null,'Nota reconhecida'),' · '+(q.uf||'')+' · '+q.mes.slice(5)+'/'+q.mes.slice(0,4)+' · nº '+q.numero),
      ja?h('p',{class:'neg'},'Esta nota já foi lançada em '+dataBR(ja.data)+' ('+(ja.descricao||ja.categoria)+').'):null,
      /* contingência: a loja emitiu sem conexão e ainda vai enviar a nota; até lá a Fazenda responde "Chave não encontrada" */
      q.contingencia?h('p',{class:'banner aviso qr-cont',role:'status'},'Esta nota foi emitida em contingência: a loja estava sem conexão com a Fazenda e ainda vai enviar a nota. Ela só abre no site depois disso, o que costuma levar até 24 horas. Se aparecer "Chave não encontrada", é isso: tente de novo mais tarde.'):null,
      q.valor&&api.ctl&&api.ctl.valor?h('p',{class:'qr-valor'},'O QR code traz o total da nota: ',h('b',{class:'num'},brl(cents(q.valor))),' ',h('button',{type:'button',class:'btn small',onclick(){st.auto=true;porValor(cents(q.valor));/* o total da nota fica fixo: itens digitados depois não trocam o valor (a diferença aparece) */st.autoC=null;
        if(!api.it&&api.ctl.data&&q.data&&dataReal(q.data)&&api.vals().data===api.dataInicial){api.ctl.data.el.value=q.data;api.ctl.data.el.dispatchEvent(new Event('change'))}}},'Usar como valor do gasto')):null,
      q.url?[h('a',{class:'btn primary qr-abrir',href:q.url,target:'_blank',rel:'noopener noreferrer'},'Abrir a nota na Fazenda'),h('p',null,'Endereço: '+(()=>{try{return new URL(q.url).hostname}catch(_){return''}})()),
        h('p',null,'Na página da Fazenda: toque e segure num texto, Selecionar tudo, Copiar. Volte aqui, toque em "Colar nota" e cole na caixa: o app lê a nota sozinho.'),
        h('p',{class:'note qr-ajuda'},'Apareceu "Chave não encontrada"? A nota ainda não chegou à Fazenda: acontece quando a loja envia depois (comum em farmácia e lanchonete). Salve o gasto assim mesmo: ele guarda o endereço da nota para você tentar de novo outro dia, ou digite os itens.')]:h('p',null,'Sem o endereço da Fazenda neste QR. Use "Colar nota" com o texto da nota.')));
    /* só o QR: não traz a loja nem os itens, mas o CNPJ já diz a categoria se essa loja foi lançada antes */
    catPelaNota({cnpj:q.cnpj},[]);
    modoVis();try{qrRes.scrollIntoView({block:'nearest'})}catch(_){}
    return true};
  /* abre a câmera para o QR code. Quem chama é o "Ler QR code" (é ele que se toca de novo para tentar outra vez: sem botão de câmera à parte) */
  const abrirCam=async()=>{
    pararCamAtual();pararCam();const g=gen,vale=()=>g===gen&&camPode();camAtual=pararCam;
    /* o aviso da tentativa anterior (câmera negada) sai; uma nota já reconhecida fica até a câmera abrir */
    const abrindo=avisoQr('Abrindo a câmera…','cam-abrindo');
    /* só a linha desta tentativa: num toque duplo, a resposta da primeira não apaga o "Abrindo" da segunda */
    const semAbrindo=()=>{abrindo.remove();recolheQr()};
    try{await carregar(true)}catch(e){if(vale())avisoQr(e.message);else semAbrindo();return}
    if(!vale()){semAbrindo();return}
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){avisoQr('Este navegador não libera a câmera. Use "Foto da nota".');return}
    let s;try{s=await LeitorQR.abrirCamera(vale)}catch(_){if(vale())avisoQr('Não consegui abrir a câmera (permissão negada ou câmera ocupada). Use "Foto da nota".');else semAbrindo();return}
    /* fechou o formulário, tocou de novo ou trocou de app enquanto esperava: desliga esta e não mostra nada */
    if(!vale()){s.getTracks().forEach(t=>t.stop());semAbrindo();return}
    semAvisoQr();/* a câmera abriu: saem os avisos, a nota já reconhecida fica (volta à vista se fechar sem ler) */
    /* fechada a câmera, o foco volta para o "Ler QR code" */{const bq=wrap.querySelector('.it-qr');if(bq)try{bq.focus({preventScroll:true})}catch(_){}}document.body.appendChild(camTela);try{camTela.showModal()}catch(_){camTela.setAttribute('open','')}
    stream=s;video.srcObject=s;video.hidden=false;
    s.getTracks().forEach(t=>t.addEventListener('ended',()=>{if(stream===s)pararCam()}));
    /* sem esperar o play(): se ele demorar ou nunca terminar, o laço abaixo já confere a cada volta se a câmera pode seguir ligada */
    try{const p=video.play();if(p&&p.catch)p.catch(()=>{})}catch(_){}
    /* zoom de 2x para começar: a pessoa afasta o celular, a imagem fica nítida e o QR continua grande. Luz só onde a câmera tem */
    {const aj=LeitorQR.ajustes(s.getVideoTracks()[0]),bz=camTela.querySelector('.cam-zoom'),bl=camTela.querySelector('.cam-luz');bz.hidden=!aj.zoom;bl.hidden=!aj.luz;bl.setAttribute('aria-pressed','false');
      if(aj.zoom){const ns=[1,2,3].filter(n=>n>=aj.zoom.min&&n<=aj.zoom.max);let k=Math.max(0,ns.indexOf(2));const por=()=>{const n=ns[k];bz.textContent=n+'x';return aj.porZoom(n)};
        if(ns.length<2)bz.hidden=true;else{por().then(ok=>{if(!ok&&stream===s)bz.hidden=true});bz.onclick=()=>{k=(k+1)%ns.length;por()}}}
      bl.onclick=()=>{const v=bl.getAttribute('aria-pressed')!=='true';aj.porLuz(v).then(ok=>{if(ok)bl.setAttribute('aria-pressed',String(v));else bl.hidden=true})}}
    const dica=t=>{const d=camTela.querySelector('.cam-dica');if(d&&d.textContent!==t)d.textContent=t},inicio=Date.now();let outro=0;
    const passo=async()=>{if(stream!==s)return;if(!camPode()){pararCam();return}
      /* duas vezes o que está na mira, em tamanho real, e uma vez a imagem inteira: o QR da nota é denso e não pode ser encolhido */
      try{if(video.readyState>=2&&video.videoWidth){volta++;const w=video.videoWidth,a=video.videoHeight;let q=null;if(volta%3){const r=camTela.querySelector('.cam-mira').getBoundingClientRect(),m=LeitorQR.recorte(w,a,innerWidth,innerHeight,{x:r.left,y:r.top,w:r.width,h:r.height},.12);q=[m.x,m.y,m.l,m.l]}
        const t=await ler(video,w,a,q?1200:1600,q);
        /* enquanto lia, a pessoa pode ter fechado a câmera */
        if(stream!==s)return;if(t&&mostrarQr(t)){pararCam();return}
        const seg=(Date.now()-inicio)/1000;if(t)outro=Date.now();
        dica(outro&&Date.now()-outro<2500?'Este QR code não é de nota fiscal':seg<5?'Aponte para o QR code da nota':seg<14?'Afaste um palmo, até a imagem ficar nítida':'Não leu? Estique a nota, evite sombra ou toque em "Fechar" e use "Foto da nota"')}}catch(_){pararCam();avisoQr('A leitura pela câmera parou. Use "Foto da nota".');return}
      laco=setTimeout(passo,LeitorQR.comMotor()?60:140)};let volta=0;dica('Aponte para o QR code da nota');passo()};
  /* "Foto da nota": 1º procura o QR code na foto (como sempre); 2º lê o TEXTO da nota na foto, no próprio aparelho (foto.js), e traz os itens.
     A foto não é enviada a lugar nenhum nem guardada; do texto lido só ficam os itens, a loja e o total (CPF do consumidor não fica) */
  const fotoMsg=h('div',{class:'note foto-msg','aria-live':'polite',hidden:true});let fotoVez=0;
  const fotoDiz=(...x)=>{fotoMsg.replaceChildren(...x.filter(Boolean));fotoMsg.hidden=!fotoMsg.childNodes.length};
  const DICAS_FOTO='Para a foto sair boa: nota esticada, de cima, com luz, ocupando a tela inteira, da linha dos produtos até o total. Nota comprida pode ser fotografada em partes.';
  const aplicarFoto=r=>{fotoLida=r;st.trocar=true;/* o recado do último item digitado ("Adicionado: ...") não vale mais */const rm=wrap.querySelector('.it-rap-msg');if(rm)rm.textContent='';btLer.click();
    /* btLer é assíncrono só no carregamento do módulo, que já está pronto aqui */
    setTimeout(()=>{if(!wrap.isConnected)return;const tot=isFinite(r.total)&&r.total>0?brl(cents(r.total)):'',n=r.itens.length,marc=r.itens.filter(x=>x.conferir).length;
      /* data lida na foto: vale só se for de hoje até 60 dias atrás (ano ou dia lido errado não muda o mês do gasto); fora disso, avisa */
      const lim=(()=>{const d=new Date(hoje()+'T12:00');d.setDate(d.getDate()-60);return d.toISOString().slice(0,10)})(),dOk=r.data&&dataReal(r.data)&&r.data<=hoje()&&r.data>=lim;
      if(!api.it&&api.ctl&&api.ctl.data&&dOk&&api.vals().data===api.dataInicial){api.ctl.data.el.value=r.data;api.ctl.data.el.dispatchEvent(new Event('change'))}
      const avData=r.data&&!dOk&&!api.it?'A data lida na foto ('+r.data.split('-').reverse().join('/')+') não parece certa e não foi usada: confira a data do gasto.':'';
      fotoDiz(h('p',{class:r.confianca==='alta'?'foto-ok':'foto-atencao'},h('b',null,n+(n===1?' item lido da foto':' itens lidos da foto')+'. '),
          r.confianca==='alta'?(r.fechaBruto&&r.bruto>0&&r.desconto>0?'A soma dos itens fecha com o total da nota antes do desconto ('+brl(cents(r.bruto))+' − '+brl(cents(r.desconto))+'). Valor pago: '+tot+'.':'A soma dos itens fecha com o total da nota'+(tot?' ('+tot+')':'')+'.'):marc?'Confira '+(marc===1?'o item marcado':'os '+marc+' itens marcados')+': a leitura não fechou a conta.':''),
        r.avisos.length||avData?h('p',{class:'foto-atencao'},r.avisos.concat(avData?[avData]:[]).join(' ')):null,
        r.contingencia?h('p',null,'Esta nota foi emitida em contingência (a loja envia à Fazenda depois): ler pela foto é o caminho para ter os itens agora.'):null,
        h('p',null,'Foto lida no próprio aparelho: ela não foi enviada nem guardada. Leitura de foto pode errar letra ou número; dê uma olhada nos itens.'))},0)};
  /* "Cancelar leitura": para o leitor (que pode levar um tempo) sem fechar o formulário */
  const btCancelaFoto=h('button',{type:'button',class:'btn small ghost foto-cancelar',onclick(){fotoVez++;if(window.Foto)Foto.soltar();fotoDiz(h('p',null,'Leitura cancelada.'))}},'Cancelar leitura');
  const fotoAndando=t=>fotoDiz(h('p',null,t),btCancelaFoto);
  const lerTextoFoto=async(f,temQr)=>{const g=++fotoVez,vale=()=>g===fotoVez&&wrap.isConnected;
    fotoAndando('Lendo os itens da foto… leva alguns segundos (na primeira vez, baixa o leitor).');
    let r=null;
    try{await carregar();await modulo('foto');if(!vale())return;
      const textos=await Foto.ler(f,{aoAndar:t=>{if(vale())fotoAndando(t)},bastou:ts=>{r=Nota.lerNotaFoto(ts);return r.confianca==='alta'}});
      if(!vale()||!textos)return;if(!r)r=Nota.lerNotaFoto(textos)}
    catch(e){if(vale())fotoDiz(h('p',{class:'foto-atencao'},(e&&e.message)||'Não consegui ler a foto.'),temQr?null:h('p',null,'Você pode usar "Colar nota", "Ler QR code" ou digitar os itens.'));return}
    if(!r.itens.length){fotoDiz(h('p',{class:'foto-atencao'},temQr?'Li o QR code, mas não consegui ler os itens no texto da foto.':'Não consegui ler os itens nesta foto.'),h('p',null,DICAS_FOTO),temQr?null:h('p',null,'Se a nota tiver QR code, deixe-o aparecer na foto. Você também pode digitar os itens.'));return}
    if(!temQr){semAvisoQr();recolheQr()}
    /* já há itens na lista: troca só se a pessoa confirmar */
    if(st.itens.length&&!st.soNota){const n=st.itens.length;fotoDiz(h('p',null,'Li '+r.itens.length+(r.itens.length===1?' item':' itens')+' na foto. Isso troca '+(n===1?'o item que já está':'os '+n+' itens que já estão')+' na lista.'),
        h('div',{class:'addline'},h('button',{type:'button',class:'btn small primary foto-trocar',onclick(){aplicarFoto(r)}},'Trocar pelos itens da foto'),h('button',{type:'button',class:'btn small ghost',onclick(){fotoDiz()}},'Manter os que já estão')));return}
    aplicarFoto(r)};
  const foto=h('input',{type:'file',accept:'image/*',class:'vis-oculto foto-arq',tabindex:-1,'aria-hidden':'true',async onchange(){const f=foto.files&&foto.files[0];foto.value='';if(!f)return;
    fotoVez++;fotoDiz(h('p',null,'Abrindo a foto…'));semAvisoQr();recolheQr();
    try{await carregar(true)}catch(e){fotoDiz(h('p',{class:'foto-atencao'},e.message));return}
    const img=new Image(),u=URL.createObjectURL(f);img.onload=async()=>{const vf=fotoVez;let t='';try{await Promise.race([LeitorQR.preparar(),new Promise(r=>setTimeout(r,8000))]);const w=img.naturalWidth,h0=img.naturalHeight;t=await ler(img,w,h0,900,null,true);if(!t&&Math.max(w,h0)>900)t=await ler(img,w,h0,2000,null,true);if(!t&&Math.max(w,h0)>1200)t=await ler(img,w,h0,1600,[w*.25,h0*.25,w*.5,h0*.5].map(Math.round),true)}catch(_){t=''}
      URL.revokeObjectURL(u);if(vf!==fotoVez||!wrap.isConnected)return;
      /* com QR code na foto, a área do QR abre com o resultado (abrir na Fazenda etc.); sem QR, segue direto para o texto */
      const q=t?Nota.lerQr(t):null,temQr=!!(q&&q.valida);if(temQr){areaColar.hidden=true;areaQr.hidden=false;mostrarQr(t)}
      lerTextoFoto(f,temQr)};img.onerror=()=>{URL.revokeObjectURL(u);fotoDiz(h('p',{class:'foto-atencao'},'Não consegui abrir essa imagem.'))};img.src=u}});
  const escolherFoto=()=>{pararCam();foto.click()};
  /* área do QR: o cartão da nota reconhecida e os avisos (no modo só leitura ela não entra na tela) */
  const areaQr=h('div',{class:'itens-area',hidden:true},qrRes);
  /* fechar o diálogo desliga a câmera (um só ouvinte para todos os formulários) */
  /* fechou o formulário: para a câmera e a leitura da foto (que não continua gastando o aparelho) */
  if(!camDlgOk){camDlgOk=true;$('#dlg').addEventListener('close',()=>{pararCamAtual();if(window.Foto&&typeof Foto.soltar==='function')try{Foto.soltar()}catch(_){}})}
  /* sugestões da nota num gasto novo: valor, descrição e data, sem sobrescrever o que a pessoa digitou */
  /* o total da nota (com desconto, se houver) só entra no valor vazio ou no que o próprio app tinha posto; se ele não for a soma dos itens, fica fixo */
  /* categoria pela nota: 1º o que a pessoa escolheu da última vez nessa loja (CNPJ ou nome), 2º o nome da loja e os itens. Sozinha só quando há certeza; senão, sugere */
  const sugCat=h('div',{class:'sug-cat','aria-live':'polite',hidden:true});let sugAtual=null;
  const mostraSug=()=>{sugCat.replaceChildren();sugCat.hidden=!sugAtual;if(!sugAtual)return;const x=sugAtual,sel=api.ctl.categoria.el,igual=sel.value===x.cat,ops=[x.cat].concat(x.outras).filter(k=>k!==sel.value).slice(0,3);
    sugCat.append(h('p',null,igual?'Categoria escolhida: ':x.certeza==='alta'?'Pela nota parece ser: ':'Talvez seja: ',h('b',null,x.cat),' ('+x.motivo+').'+(ops.length&&igual?' Se não for, toque em outra:':'')));
    if(ops.length)sugCat.append(h('div',{class:'addline'},ops.map(k=>h('button',{type:'button',class:'btn small',onclick(){sel.value=k;sel.dispatchEvent(new Event('change'))}},k))))};
  const catPelaNota=(n,itens)=>{if(soLer||!api.ctl||!api.ctl.categoria||!api.extra)return'';const L=cfg().categorias,ch=n.loja?Comercio.chave(n.loja):'';
    const cnpjDe=o=>o&&(o.cnpj||/^\d{44}$/.test(o.chave||'')&&o.chave.slice(6,20))||'',cn=cnpjDe(n);
    const ant=rows('gastos').filter(g=>(g.nota||g.notaPend)&&L.includes(g.categoria)&&!(api.it&&g.id===api.it.id)&&(cn&&(cnpjDe(g.nota)||cnpjDe(g.notaPend))===cn||ch&&g.nota&&g.nota.loja&&Comercio.chave(g.nota.loja)===ch)).sort((a,b)=>(b.criado||0)-(a.criado||0))[0];
    const d=Categoria.daNota({loja:n.loja,itens,categorias:L});
    sugAtual=ant?{cat:ant.categoria,certeza:'alta',motivo:'a mesma da última compra nesta loja',outras:d?[d.cat].concat(d.outras).filter(k=>k!==ant.categoria).slice(0,3):[]}:d;
    const box=api.ctl.categoria.wrap;if(!sugCat.isConnected){box.append(sugCat);api.ctl.categoria.el.addEventListener('change',mostraSug)}
    const pos=sugAtual&&sugAtual.certeza==='alta'&&api.extra.podeCat()&&api.extra.porCat(api.ctl,sugAtual.cat);mostraSug();return pos?' Categoria: '+sugAtual.cat+'.':sugAtual&&api.ctl.categoria.el.value!==sugAtual.cat?' Veja a sugestão de categoria acima.':''};
  const sugerir=r=>{if(segue()){const t=isFinite(r.total)&&r.total>0?r.total:r.soma;if(t>0){const c=cents(t);porValor(c);st.autoC=c===somaC()?c:null}}
    if(api.it)return;const ctl=api.ctl,v=api.vals();
    if(ctl.descricao&&!v.descricao&&r.loja){ctl.descricao.el.value=cortar(r.loja,80);ctl.descricao.el.dispatchEvent(new Event('change'))}
    /* data da foto: só pela regra de aplicarFoto (leitura de foto erra número); nota colada: nunca uma data depois de hoje */
    if(ctl.data&&r.formato!=='foto'&&r.data&&dataReal(r.data)&&r.data<=hoje()&&v.data===api.dataInicial){ctl.data.el.value=r.data;ctl.data.el.dispatchEvent(new Event('change'))}};
  const num=numBR;
  const fmtN=(v,c)=>isFinite(v)?Number(v).toLocaleString('pt-BR',{minimumFractionDigits:c===2?2:0,maximumFractionDigits:c,useGrouping:false}):'';
  const lista=h('div',{class:'itens-lista'}),resumo=h('p',{class:'note num itens-res','aria-live':'polite'}),duvidas=h('div'),alertas=h('div');
  const totalCompra=v=>{if(v==null)return null;const g=api.it;if(!g||!g.grupo)return cents(v);
    /* parcela 1 de compra parcelada: os itens são da compra inteira; soma as outras parcelas guardadas com o valor digitado nesta */
    return cents(v)+sum(rows('gastos').filter(x=>x.grupo===g.grupo&&x.id!==g.id),x=>cents(x.valor))};
  /* Enter (Ir no iPhone) num campo de item não salva o gasto inteiro */
  const semEnter=e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur()}};
  const atualizarResumo=()=>{const n=st.itens.length,s=somaC(),vc=soLer?null:totalCompra(api.vals().valor),parc=!!(api.it&&api.it.grupo);
    const alvo=parc?'total da compra (todas as parcelas)':'valor do gasto',dif=vc!=null&&vc>0?vc-s:0;
    resumo.textContent=!n?'':dif>0?'Soma dos itens '+brl(s)+': faltam '+brl(dif)+' para chegar ao '+alvo+' ('+brl(vc)+').':dif<0?'Soma dos itens '+brl(s)+': '+brl(-dif)+' a mais que o '+alvo+' ('+brl(vc)+'). Desconto?':soLer?n+(n===1?' item':' itens')+' · soma '+brl(s):'A soma dos itens é o '+alvo+'.';
    resumo.hidden=!n;resumo.classList.toggle('ok',!!n&&!dif&&!soLer);
    usarSoma.hidden=!n||!dif||!!soLer||parc||!api.ctl||!api.ctl.valor;usarSoma.textContent='Usar a soma ('+brl(s)+') como valor do gasto';
    sumario.textContent=n?n+(n===1?' item · ':' itens · ')+brl(s):'';sumario.classList.toggle('tem',!!n);
    /* a mesma conferência junto do valor grande, no topo: quem digita o total primeiro vê ali se os itens já fecham */
    if(!soLer&&api.ctl&&api.ctl.valor&&api.ctl.valor.wrap){if(!topo.isConnected)api.ctl.valor.wrap.append(topo);
      const mostra=n>0&&vc!=null&&vc>0;topo.hidden=!mostra;
      if(mostra){topo.className='valor-itens'+(dif?' dif':' ok');
        topoTxt.textContent=dif>0?'Itens somam '+brl(s)+' · faltam '+brl(dif)+(parc?' para o total da compra':''):dif<0?'Itens somam '+brl(s)+' · '+brl(-dif)+' a mais'+(parc?' que o total da compra':' (desconto?)'):'✓ Fecha com '+(n===1?'o item':'os '+n+' itens');
        topoBt.hidden=usarSoma.hidden}}};
  const topoTxt=h('span',{class:'vi-txt num'}),topoBt=h('button',{type:'button',class:'btn small vi-bt',hidden:true,onclick(){usarSoma.click()}},'Usar a soma'),topo=h('div',{class:'valor-itens',hidden:true,role:'status'},topoTxt,topoBt);
  const unCq=u=>typeof Nota!=='undefined'&&Nota.unidade?Nota.unidade(u):String(u||'UN').toUpperCase(),unRq=u=>typeof Nota!=='undefined'&&Nota.rotuloUn?Nota.rotuloUn(u):String(u||'UN').toLowerCase();
  const usarSoma=h('button',{type:'button',class:'btn small it-usar',hidden:true,onclick(){const c=somaC();porValor(c);st.autoC=c;atualizarResumo()}},'Usar a soma como valor do gasto');
  const brlR=v=>brl(cents(v)),qtdTxt=it=>{const u=unCq(it.un),mil=u==='G'||u==='ML';return fmtN(it.qtd,3)+' '+unRq(it.un)+(it.porEmb>1?' com '+it.porEmb:'')+(it.qtd!==1&&it.unit?' × '+(mil?brlR((Math.abs(it.unit*it.qtd-it.total)<0.006?it.unit:it.total/it.qtd)*1000)+(u==='G'?' o kg':' o L'):brlR(it.unit)):'')};
  /* v98: os campos de medida de um item (quantidade, medida, preço por medida e total), os mesmos para corrigir um item lido da nota
     e para lançar um item sem nota. Com dois valores o terceiro é calculado: mexer no preço refaz o total; mexer no total refaz o preço;
     mexer na quantidade refaz o que não foi digitado por último. Grama e mililitro pedem o preço do quilo e do litro (o da etiqueta). */
  const catAgora=()=>{try{return api.vals().categoria||''}catch(_){return''}};
  const MEDIDAS=[['UN','unidade'],['KG','quilo'],['G','grama'],['L','litro'],['ML','mililitro'],['M','metro'],['DZ','dúzia'],['PCT','pacote'],['CX','caixa'],['FD','fardo'],['BDJ','bandeja']];
  const unC=u=>typeof Nota!=='undefined'&&Nota.unidade?Nota.unidade(u):String(u||'UN').toUpperCase();
  const unRot=u=>typeof Nota!=='undefined'&&Nota.rotuloUn?Nota.rotuloUn(u):String(u||'UN').toLowerCase();
  const ROT_PRECO={UN:'Preço da unidade',KG:'Preço do quilo',G:'Preço do quilo',L:'Preço do litro',ML:'Preço do litro',M:'Preço do metro',DZ:'Preço da dúzia',PCT:'Preço do pacote',CX:'Preço da caixa',FD:'Preço do fardo',BDJ:'Preço da bandeja'};
  const rot=(t,el,cls)=>h('label',{class:'il-c'+(cls?' '+cls:'')},h('span',null,t),el);
  const baseUn=b=>b==='un'?' un':b==='kg'?' kg':b==='m'?' m':' L',basePor=b=>b==='un'?' a unidade':b==='kg'?' o quilo':b==='m'?' o metro':' o litro';
  function camposMedida(it,suf,aoMudar,noEnter,fracUn,aoInteira){
    const uAt=unC(it.un),ops=MEDIDAS.slice();if(!ops.some(m=>m[0]===uAt))ops.push([uAt,uAt.toLowerCase()]);
    const fat=()=>/^(G|ML)$/.test(unC(it.un))?0.001:1,r2=v=>Math.round(v*100)/100;
    const puDe=()=>it.total>0&&it.qtd>0?it.total/(it.qtd*fat()):0,puTxt=()=>puDe()?fmtN(r2(puDe()),2):'';
    const emb=()=>/^(PCT|CX|FD|BDJ)$/.test(unC(it.un));
    const campo=(cls,lab,val,modo)=>h('input',{type:'text',class:cls,value:val,inputMode:modo||'decimal','aria-label':lab+' '+suf,placeholder:lab,autocomplete:'off',maxLength:14,onkeydown:noEnter||semEnter});
    const eQtd=campo('it-qtd','Quantidade',fmtN(it.qtd,3)),ePu=campo('it-pu','Preço',puTxt()),eTot=campo('it-tot','Total',it.total>0?fmtN(it.total,2):''),ePor=campo('it-por','Quantas vêm em cada',it.porEmb>1?String(it.porEmb):'','numeric');
    const rPu=h('span',null,''),lPor=rot('Quantas vêm em cada',ePor,'il-por'),contaEl=h('p',{class:'note it-conta num','aria-live':'polite'});
    const selUn=h('select',{class:'it-uns','aria-label':'Medida '+suf},ops.map(([v,l])=>h('option',{value:v,selected:v===uAt},l)));
    const rotulos=()=>{rPu.textContent=ROT_PRECO[unC(it.un)]||'Preço de cada';ePu.setAttribute('aria-label',rPu.textContent+' '+suf);lPor.hidden=!emb()};
    /* medida de peso, volume ou metro que o app pôs sozinho (hábito do produto, combustível), sem a pessoa dizer a quantidade: o item
       não vira "1 kg" nem "1 litro"; entra como unidade, sem medida, e a frase pede o peso */
    const semQtd=()=>!!it._unAuto&&!it._unManual&&!it._qtdMexeu&&!it._qtdCalc&&it._trava!=='pu'&&/^(KG|G|L|ML|M)$/.test(unC(it.un));
    const efetivo=()=>semQtd()?Object.assign({},it,{un:'UN'}):it;
    const conta=()=>{let t='';const ef=efetivo();
      if(ef!==it&&nomeLimpo(it.nome||'')&&it.total>0)t='Informe a quantidade em '+(unC(it.un)==='M'?'metros':/^(L|ML)$/.test(unC(it.un))?'litros':'quilos')+' para comparar o preço. Sem ela, o item entra só no gasto.';
      else if(typeof Nota!=='undefined'&&Nota.contaComo&&nomeLimpo(it.nome||'')&&it.total>0){const c=Nota.contaComo(Object.assign({},it,{produto:it.produto||undefined}),ajustesNota(),catAgora());
        t=c.semMedida?'Sem o peso ou o tamanho, este item entra só no gasto: fica fora da comparação por '+(c.granel==='L'?'litro':c.granel==='m'?'metro':c.granel==='kg'?'quilo':'unidade')+'.'+(c.granel?'':' Se souber quantas vêm, escolha a medida (bandeja, pacote, caixa) e informe.')
          :'Conta como '+fmtN(c.qtd,3)+baseUn(c.base)+' a '+brl(cents(c.unit))+basePor(c.base)+(c.presumido?' (tamanho das outras compras deste produto)':c.deduzido?' (peso tirado da quantidade)':'')+'.'+(contTxt(c.conteudo)?' Conteúdo: '+contTxt(c.conteudo)+'.':'')}
      contaEl.textContent=t;contaEl.hidden=!t};
    /* enquanto a medida de peso veio do app e a pessoa não disse quanto, a quantidade fica em branco (pedindo) e o preço por medida também:
       a tela não mostra "1 quilo a R$ 5,00" para um item que vai entrar só com o valor */
    const refaz=()=>{if(semQtd()){if(document.activeElement!==eQtd)eQtd.value='';ePu.value='';return}
      if(!eQtd.value.trim()&&document.activeElement!==eQtd)eQtd.value=fmtN(it.qtd,3);
      if(it._trava==='pu'&&it._pu>0){it.total=r2(it.qtd*fat()*it._pu);eTot.value=fmtN(it.total,2)}else ePu.value=puTxt()};
    const fim=()=>{it.unit=it.qtd>0?Math.round((it._trava==='pu'&&it._pu>0?it._pu*fat():it.total/it.qtd)*1e6)/1e6:0;conta();aoMudar()};
    /* quantidade quebrada em "unidade" é peso (ou litro, no combustível): a medida acompanha; corrigida para inteira, volta atrás */
    const fracao=()=>{const quebrada=Math.abs(it.qtd-Math.round(it.qtd))>1e-9;
      if(fracUn&&!it._unManual&&unC(it.un)==='UN'&&quebrada){const u=fracUn();it.un=u;it._unFrac=true;selUn.value=u;rotulos()}
      else if(it._unFrac&&!it._unManual&&!quebrada){it._unFrac=false;it.un='UN';selUn.value='UN';rotulos();if(aoInteira)aoInteira()}};
    /* muda a medida por conta do app (hábito do produto, quantidade quebrada): só enquanto a pessoa não escolheu a medida */
    const mudarUn=(u,por)=>{if(![...selUn.options].some(o=>o.value===u)){u='UN';por=0}if(it._porManual)por=it._porDig||0;
      /* com a quantidade quebrada, "unidade" não serve: fica a medida de peso (ou litro), qualquer que tenha sido o caminho da digitação */
      if(it._unFrac&&u==='UN'&&fracUn)u=fracUn();
      if(it._unManual||unC(it.un)===u&&(it.porEmb||0)===(por||0))return;it.un=u;it._unAuto=u!=='UN';selUn.value=u;if(por>1&&emb()){it.porEmb=por;ePor.value=String(por)}else{delete it.porEmb;ePor.value=''}rotulos();refaz();fim()};
    const numQtd=v=>{const f=/^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(v);return f&&Number(f[2])>0?Number(f[1])/Number(f[2]):num(v)};
    eQtd.oninput=()=>{const n=numQtd(eQtd.value);it.qtd=n>0?n:1;it._qtdMexeu=n>0;it._qtdCalc=false;fracao();refaz();fim()};
    /* ao sair do campo, a quantidade aparece como o app entendeu ("1/2" vira 0,5; "1.500" vira 1,5; "0" e "-2" viram 1) */
    eQtd.onblur=()=>{if(eQtd.value.trim())eQtd.value=fmtN(it.qtd,3)};
    ePu.oninput=()=>{const n=num(ePu.value);it._pu=n>0?n:0;
      if(n>0){it._trava='pu';if(semQtd()===false&&!eQtd.value.trim())eQtd.value=fmtN(it.qtd,3);it.total=r2(it.qtd*fat()*n);eTot.value=fmtN(it.total,2)}
      /* preço apagado: o total que tinha saído dele some junto */
      else if(it._trava==='pu'){it._trava='';it.total=0;eTot.value=''}
      fim()};
    /* preço por medida e total informados, sem a quantidade: a quantidade sai sozinha (feira e açougue: R$ 7,00 o quilo, paguei R$ 10,00) */
    eTot.oninput=()=>{const n=num(eTot.value);it.total=isFinite(n)&&n>=0?r2(n):0;
      if(it._pu>0&&it.total>0&&!it._qtdMexeu&&(it._trava==='pu'||it._qtdCalc)){it.qtd=Math.round(it.total/(fat()*it._pu)*1000)/1000||1;it._qtdCalc=true;it._trava='tot';eQtd.value=fmtN(it.qtd,3);fracao();conta();it.unit=Math.round(it.total/it.qtd*1e6)/1e6;aoMudar();return}
      it._trava='tot';refaz();fim()};
    ePor.oninput=()=>{const n=Math.round(num(ePor.value));it._porManual=true;it._porDig=n>1?n:0;if(n>1)it.porEmb=n;else delete it.porEmb;fim()};
    selUn.onchange=()=>{it._unManual=true;it.un=selUn.value;if(!emb()){delete it.porEmb;ePor.value=''}rotulos();refaz();fim()};
    rotulos();refaz();conta();
    return{linha:h('div',{class:'item-sub2'},rot('Quantidade',eQtd),rot('Medida',selUn),lPor),linha2:h('div',{class:'item-sub2 item-sub3'},h('label',{class:'il-c'},rPu,ePu),rot('Total (R$)',eTot)),contaEl,conta,mudarUn,efetivo}}
  /* frases de conferência abertas na tela (item novo e itens em correção): refeitas quando a categoria do gasto muda (farmácia conta por unidade) */
  let contasAbertas=[],contaNovo=null;
  const desenhar=()=>{contasAbertas=[];modoVis();lista.replaceChildren();duvidas.replaceChildren();alertas.replaceChildren();leitura.replaceChildren();
    const lendo=!st.editando&&st.itens.length>0;leitura.hidden=!lendo;lista.hidden=lendo;btEditar.hidden=!lendo||!!soLer;rapidoBox.hidden=lendo;
    if(lendo){/* a compra como foi: produto, quantidade e valor de cada item */
      if(st.nota&&st.nota.loja)leitura.append(h('p',{class:'note'},'Nota de '+st.nota.loja));
      leitura.append(h('div',{class:'itens-ler',role:'list'},st.itens.map(it=>h('div',{class:'item-ler',role:'listitem'},
        h('span',{class:'il-n'},h('span',null,it.nome||'(sem nome)'),h('small',{class:'num'},(it.produto&&it.produto!==it.nome?it.produto+' · ':'')+qtdTxt(it))),
        h('b',{class:'num'},brlR(it.total))))));
      limpar.hidden=true;atualizarResumo();return}
    st.itens.forEach((it,i)=>{
      /* cada item ocupa uma linha (nome, quantidade e valor); tocar abre os campos para corrigir. Item a conferir ou sem nome já vem aberto */
      if(!st.abertos.has(it)&&!it.conferir&&it.nome){const pd=produtoDe(it);
        lista.append(h('div',{class:'item-cmp'},h('button',{type:'button',class:'ic-ab','aria-label':'Corrigir o item '+(i+1)+': '+it.nome,onclick(){st.abertos.add(it);desenhar();const c=lista.querySelectorAll('.item-lin .it-nome');for(const e of c)if(e.value===it.nome){e.focus();break}}},
            h('span',{class:'ic-n'},h('span',null,it.nome),h('small',{class:'num'},(pd&&norm(pd)!==norm(it.nome)?pd+' · ':'')+qtdTxt(it))),h('b',{class:'num'},brlR(it.total))),
          h('button',{type:'button',class:'it-del','aria-label':'Tirar item '+(i+1),onclick(){st.itens.splice(i,1);st.mexeu=true;desenhar();seguirValor()}},'×')));return}
      const txt=(k,cls,lab)=>h('input',{type:'text',class:cls,value:it[k]||'','aria-label':lab+' do item '+(i+1),placeholder:lab,autocomplete:'off',maxLength:k==='nome'?MAX_NOME:60,onkeydown:semEnter,oninput(e){st.mexeu=true;it.nome=e.target.value;medir.conta()}});
      /* item que já está na lista: a quantidade é a dele (não é calculada a partir do preço e do total) */
      it._qtdMexeu=true;
      const medir=camposMedida(it,'do item '+(i+1),()=>{st.mexeu=true;if(it.conferir){it.conferir=false;const l=medir.linha.closest('.item-lin');if(l)l.classList.remove('conf')}atualizarResumo();seguirValor()});
      contasAbertas.push(medir.conta);
      lista.append(h('div',{class:'item-lin'+(it.conferir?' conf':'')},rot('Nome (como na nota ou como você chama)',txt('nome','it-nome','Nome')),
        rot('Produto, para somar e comparar preços',h('input',{type:'text',class:'it-prod',value:it.produto||'',placeholder:produtoDe(it)||'Produto','aria-label':'Produto do item '+(i+1),maxLength:60,autocomplete:'off',onkeydown:semEnter,oninput(e){st.mexeu=true;it.produto=nomeLimpo(e.target.value)||undefined;st.tocados.add(it);medir.conta()}})),
        medir.linha,medir.linha2,medir.contaEl,
        h('div',{class:'addline il-bts'},it.nome&&!it.conferir?h('button',{type:'button',class:'btn small ic-ok',onclick(){st.abertos.delete(it);desenhar()}},'Pronto'):null,
          h('button',{type:'button',class:'btn small ghost it-del it-tirar','aria-label':'Tirar item '+(i+1),onclick(){st.itens.splice(i,1);st.mexeu=true;desenhar();seguirValor()}},'Tirar item'))))});
    const conf=st.itens.map((x,i)=>x.conferir?i+1:0).filter(Boolean);
    if(conf.length)lista.append(h('p',{class:'note neg'},(conf.length===1?'Confira o item ':'Confira os itens ')+conf.join(', ')+': quantidade, preço e total podem ter sido lidos na coluna errada.'));
    if(carregado&&st.itens.length){
      /* v98: medida que o app não conhece (conta como unidade) e item em que quantidade x preço não dá o total: para conferir */
      const du=st.itens.map((x,i)=>!Nota.unidadeConhecida(x.un)?(i+1)+' ("'+String(x.un).toLowerCase()+'")':0).filter(Boolean);
      if(du.length)lista.append(h('p',{class:'note neg it-conf-un'},(du.length===1?'Confira a medida do item ':'Confira a medida dos itens ')+du.join(', ')+': o app não conhece essa medida e conta como unidade. Toque no item e escolha a medida certa.'));
      const dc=st.itens.map((x,i)=>{const e=x.qtd>0&&x.unit>0&&x.total>0?Math.abs(x.qtd*x.unit-x.total):0;return e>Math.max(0.05,x.total*0.02,x.qtd*0.00006)?i+1:0}).filter(Boolean);
      if(dc.length)lista.append(h('p',{class:'note it-conf-conta'},(dc.length===1?'No item ':'Nos itens ')+dc.join(', ')+', quantidade vezes preço não dá o total. Pode ser desconto, ou um número lido errado: vale conferir.'));
      const meus=[...new Set(comprasDe(rows('gastos')).flatMap(c=>c.itens.map(x=>x.produto?(Nota.nomeAtual?Nota.nomeAtual(x.produto,Nota.normalizar(x.nome||'')):x.produto):Nota.padronizar(x.nome,apelidos()).produto)))];
      const duv=Nota.conferir(st.itens,apelidos(),meus).slice(0,8);
      if(duv.length)duvidas.append(h('div',{class:'itens-duv'},h('p',null,h('b',null,duv.length===1?'Confira 1 produto':'Confira '+duv.length+' produtos')),duv.map(d=>{const k=Nota.normalizar(d.nome),fixar=p=>()=>{st.apelidos[k]=p;desenhar()};
        return[h('p',null,'"'+d.nome+'" '+(d.motivo==='incerto'?'foi entendido como '+d.produto+'. É isso?':'parece com um produto que você já tem. É o mesmo?')),
          h('div',{class:'addline'},d.sugestoes.map(sg=>h('button',{type:'button',class:'btn small',onclick:fixar(sg)},(d.motivo==='incerto'?'Sim, é ':'É ')+sg)),h('button',{type:'button',class:'btn small ghost',onclick:fixar(d.outro)},'É outro produto'))]})));
      const hist=comprasDe(rows('gastos').filter(g=>!(api.it&&g.id===api.it.id))),v=api.vals();
      if(hist.length){const al=Nota.alertasPreco({data:v.data,loja:lojaDe({nota:st.nota,descricao:v.descricao,categoria:v.categoria}),ref:{categoria:v.categoria},itens:st.itens.map(x=>Object.assign({},x,{produto:x.produto||undefined}))},hist,{apelidos:apelidos(),padroes:cfg().padroes||{}}).slice(0,6);
        const base=b=>b==='un'?' a unidade':b==='kg'?' o quilo':b==='m'?' o metro':' o litro';
        if(al.length)alertas.append(h('div',{class:'itens-al'},h('p',null,h('b',null,'Preço em relação às suas compras')),al.map(a=>h('p',{class:a.tipo==='mais_caro'?'neg':'pos'},a.produto+(a.item?' ('+a.item+')':'')+': '+brl(cents(a.unit))+base(a.base)+', '+NF_PCT.format(Math.abs(a.pct))+'% '+(a.tipo==='mais_caro'?'acima do menor preço dos últimos 90 dias (':'abaixo da última compra (')+brl(cents(a.ref.unit))+base(a.base)+(a.ref.loja?' em '+a.ref.loja:'')+').'))))}}
    if(btColarT)btColarT.textContent=st.itens.length?'Colar outra nota':'Colar nota';limpar.hidden=!st.itens.length;if(limpar.dataset.sure){delete limpar.dataset.sure;limpar.textContent='Limpar itens'}atualizarResumo()};
  const limpar=h('button',{type:'button',class:'btn small ghost it-limpar',onclick(){if(st.itens.length>1&&!limpar.dataset.sure){limpar.dataset.sure='1';limpar.textContent='Confirmar: tirar os '+st.itens.length+' itens';return}delete limpar.dataset.sure;limpar.textContent='Limpar itens';st.itens=[];st.nota=null;st.qr=null;tirarQr();st.mexeu=true;st.editando=true;msg.textContent='';msgR.textContent='';desenhar();seguirValor()}},'Limpar itens');
  /* ---- item sem nota fiscal: recado do último item adicionado e sugestões de nome ---- */
  const msgR=h('p',{class:'note it-rap-msg','aria-live':'polite'});
  const idSug='it-sug-'+Math.random().toString(36).slice(2,8);
  /* sugestões: nomes de itens que já foram lançados, os mais comprados primeiro */
  const sugestoes=()=>{const n={};for(const g of rows('gastos'))for(const x of Array.isArray(g.itens)?g.itens:[])if(x&&x.nome){const k=nomeLimpo(x.nome);if(k)n[k]=(n[k]||0)+1}
    return Object.keys(n).sort((a,b)=>n[b]-n[a]||a.localeCompare(b,'pt-BR')).slice(0,150)};
  /* o valor do gasto acompanha a soma dos itens enquanto estiver vazio ou com o número que o próprio app pôs (st.autoC, em centavos).
     Valor digitado pela pessoa, total da nota com desconto ou valor que veio de "Lançar de novo" nunca são trocados: o resumo mostra
     quanto falta ou sobra e o botão "Usar a soma". Gasto já lançado: só acompanha se ao abrir o valor já era a soma dos itens.
     Parcela de compra parcelada: o valor é da parcela, nunca acompanha. */
  st.autoC=!!api.it&&!api.it.grupo&&st.itens.length>0&&cents(api.it.valor)===sum(st.itens,x=>cents(x.total))?cents(api.it.valor):null;
  const valorAgora=()=>{const at=api.vals().valor;return at==null||!(at>0)?0:cents(at)};
  const segue=()=>!soLer&&!!api.ctl&&!!api.ctl.valor&&!(api.it&&api.it.grupo)&&(valorAgora()===0||st.autoC!=null&&valorAgora()===st.autoC);
  const porValor=c=>{const el=api.ctl.valor.el;el.value=c?fmtCampo(c):'';el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))};
  const seguirValor=()=>{if(!segue()){atualizarResumo();return}const soma=somaC();
    /* sem itens: no gasto novo, apaga só o valor que o próprio app tinha posto; no gasto já lançado, o valor guardado fica */
    if(!soma){if(!api.it&&st.autoC!=null&&valorAgora()===st.autoC)porValor(0);st.autoC=null;atualizarResumo();return}
    st.autoC=soma;porValor(soma)};
  /* v99: um jeito só de lançar item sem nota: os campos (item, quantidade, medida, preço por medida e total), sempre à mostra.
     A linha de texto livre ("arroz 12,90") saiu. Enter em qualquer campo adiciona o item. */
  let novoIt=null;const camposBox=h('div',{class:'it-campos'});
  const unPadrao=()=>{let c='';try{c=api.vals().categoria||''}catch(_){}return/combust|gasolina|etanol/.test(norm(c))?'L':'UN'};
  const focoNovo=()=>{const e=camposBox.querySelector('.it-novo-nome');if(e)try{e.focus()}catch(_){}};
  const abrirCampos=()=>{novoIt={nome:'',qtd:1,un:unPadrao(),total:0};novoIt._unAuto=novoIt.un!=='UN';
    const erro=h('p',{class:'note neg it-campos-erro','aria-live':'polite'});
    const entrar=async()=>{if(!nomeLimpo(novoIt.nome)){erro.textContent='Escreva o nome do item.';eN.focus();return}if(!(novoIt.total>0)){erro.textContent='Preencha o preço ou o total.';return}
      if(st.itens.length>=MAX_ITENS){erro.textContent='A lista já tem '+MAX_ITENS+' itens.';return}
      try{await carregar()}catch(e){}
      const nm=nomeLimpo(novoIt.nome),o=itemLimpo(Object.assign({},m.efetivo(),{nome:nm.charAt(0).toUpperCase()+nm.slice(1)}));st.itens.push(o);st.mexeu=true;st.editando=true;desenhar();seguirValor();
      msgR.textContent='Adicionado: '+o.nome+' · '+qtdTxt(o)+' · '+brlR(o.total)+' · '+st.itens.length+(st.itens.length===1?' item, ':' itens, ')+brl(somaC());abrirCampos();focoNovo()};
    const noEnter=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();entrar()}};
    /* preenchimento que ajuda: ao escrever o nome de um item já lançado, a medida vem como da última vez e aparece o que foi pago;
       produto que a pessoa costuma comprar a peso, litro ou metro já vem nessa medida. Nada disso troca a medida que a pessoa escolheu */
    const ultimoDe=nome=>{const k=norm(nomeLimpo(nome||''));if(!k)return null;let u=null;
      const hj=hoje();for(const g of rows('gastos')){if(api.it&&g.id===api.it.id||String(g.data||'')>hj)continue;for(const x of Array.isArray(g.itens)?g.itens:[])if(x&&x.nome&&x.total>0&&norm(nomeLimpo(x.nome))===k&&(!u||String(g.data||'')>u.data))u={data:String(g.data||''),it:x}}return u};
    const lembrete=h('p',{class:'note it-campos-ult num'});
    /* a medida sugerida: a da última vez, se foi com medida (quilo, litro, fardo...); senão a do hábito do produto; senão a da categoria.
       A última vez só com o valor (gravada como unidade) não desfaz o hábito nem o litro do combustível */
    const peloNome=()=>{const u=ultimoDe(novoIt.nome);let un=unPadrao(),por=0,achou=false;
      if(u){lembrete.textContent='Da última vez'+(/^\d{4}-\d\d-\d\d/.test(u.data)?' ('+u.data.slice(8,10)+'/'+u.data.slice(5,7)+(u.data.slice(0,4)!==hoje().slice(0,4)?'/'+u.data.slice(0,4):'')+')':'')+': '+qtdTxt(u.it)+', '+brlR(u.it.total)+'.';
        const uu=unC(u.it.un);if(uu!=='UN'&&MEDIDAS.some(x=>x[0]===uu)){un=uu;/* bandeja: a quantidade muda de uma vez para outra, não repete a última */por=u.it.porEmb>1&&uu!=='BDJ'?u.it.porEmb:0;achou=true}
        /* última vez numa embalagem que a lista não tem (bandeja, garrafa, lata): é por unidade, sem herdar o hábito do produto */
        else if(uu!=='UN'){un='UN';achou=true}}
      else lembrete.textContent='';
      if(!achou&&typeof Nota!=='undefined'&&Nota.comoMede&&nomeLimpo(novoIt.nome||'')){const c=Nota.comoMede({nome:novoIt.nome,qtd:1,un:'UN',total:1},ajustesNota(),catAgora());if(c.semMedida&&c.granel)un=c.granel==='L'?'L':c.granel==='m'?'M':'KG'}
      lembrete.hidden=!lembrete.textContent;m.mudarUn(un,por)};
    const peloNomeSeguro=()=>{if(nomeLimpo(novoIt.nome||''))peloNome()};
    const eN=h('input',{type:'text',class:'it-novo-nome',list:idSug,placeholder:novoIt.un==='L'?'Ex.: gasolina':'Ex.: contra filé','aria-label':'Nome do item novo',enterkeyhint:'done',autocomplete:'off',autocapitalize:'sentences',maxLength:MAX_NOME,onkeydown:noEnter,oninput(){novoIt.nome=eN.value;erro.textContent='';peloNome();m.conta()},
      /* a categoria mudou com os campos ainda vazios (para Combustível, ou de volta): a medida inicial acompanha */
      onfocus(){if(!novoIt.nome&&!novoIt.total&&novoIt.qtd===1&&!novoIt._trava&&!novoIt._unManual&&novoIt.un!==unPadrao()){abrirCampos();focoNovo()}}});
    const m=camposMedida(novoIt,'do item novo',()=>{erro.textContent=''},noEnter,()=>unPadrao()==='L'||/\b(gasolina|etanol|diesel|gnv)\b/.test(norm(novoIt.nome||''))?'L':'KG',()=>peloNome());lembrete.hidden=true;contaNovo=()=>{peloNomeSeguro();m.conta()};
    /* a frase de conferência aparece assim que o módulo das contas chegar */
    if(!carregado)carregar().then(()=>{if(novoIt&&camposBox.isConnected)m.conta()},()=>{});
    camposBox.replaceChildren(h('p',{class:'it-campos-tit'},h('b',null,'Novo item')),rot('Item',eN),lembrete,m.linha,m.linha2,m.contaEl,erro,h('div',{class:'addline il-bts'},
      h('button',{type:'button',class:'btn primary it-campos-add',onclick:entrar},'Adicionar item'),
      h('button',{type:'button',class:'btn small ghost it-campos-limpar',onclick(){abrirCampos();focoNovo()}},'Limpar')))};
  const rapidoBox=h('div',{class:'it-rap'},camposBox,h('datalist',{id:idSug},sugestoes().map(n=>h('option',{value:n}))),msgR);
  abrirCampos();
  /* trocar a categoria com os campos ainda vazios (para Combustível, ou de volta): a medida inicial acompanha na hora */
  setTimeout(()=>{const c=wrap.closest('form')||wrap.closest('dialog'),sel=c&&c.querySelector('#f-categoria');
    if(sel)sel.addEventListener('change',()=>{if(novoIt&&!novoIt.nome&&!novoIt.total&&novoIt.qtd===1&&!novoIt._trava&&!novoIt._unManual&&novoIt.un!==unPadrao())abrirCampos();
      else if(contaNovo)contaNovo();contasAbertas.forEach(f=>{try{f()}catch(_){}})})},0);
  const btEditar=h('button',{type:'button',class:'btn small it-editar',onclick(){st.editando=true;desenhar();carregar().then(desenhar,()=>{})}},'Editar itens');let btColar=null;
  const leitura=h('div',{hidden:true}),sumario=h('span',{class:'mais-res num'});
  const rotulo=h('span',{class:'lbl'},'Itens da compra'),notaRot=h('p',{class:'note it-nota-rot'}),notaBox=h('div',{class:'nota-box','aria-live':'polite'});
  /* modo "só a nota": some o que é de item; aparece o que ficou guardado da nota */
  function modoVis(){const n=!!st.soNota,nt=st.nota,q=st.qr;wrap.classList.toggle('so-nota',n);rotulo.textContent=n?'Nota fiscal':'Itens da compra';
    notaRot.textContent=n?(nt||q?'Outra nota? Leia o QR code ou cole o texto dela:':'Leia o QR code da nota ou cole o texto dela. Fica guardada só a nota, sem detalhar os itens:'):'Tem nota fiscal? Ela traz os itens de uma vez:';
    notaBox.replaceChildren();
    if(n){const num=nt&&nt.chave&&Nota.lerChave(nt.chave)||q||null,partes=[nt&&nt.loja||'',num&&num.numero?'nº '+num.numero:'',nt&&nt.total>0?'total '+brl(cents(nt.total)):''].filter(Boolean);
      if(nt||q)notaBox.append(...[h('p',{class:'nota-ok'},h('b',null,'Nota guardada neste gasto'),partes.length?' · '+partes.join(' · '):''),
        nt&&nt.total>0&&api.ctl&&api.ctl.valor&&cents(nt.total)!==cents(api.vals().valor)?h('button',{type:'button',class:'btn small nota-usar',onclick(){st.autoC=null;porValor(cents(nt.total));modoVis()}},'Usar o total da nota ('+brl(cents(nt.total))+') como valor'):null].filter(Boolean));
      notaBox.append(h('div',{class:'addline'},
        h('button',{type:'button',class:'btn small nota-detalhar',onclick(){wrap.modoNota(false);if(!st.itens.length)focoNovo()}},st.lidos.length?'Guardar também os '+st.lidos.length+(st.lidos.length===1?' item':' itens'):'Detalhar os itens'),
        nt||q?h('button',{type:'button',class:'btn small ghost nota-tirar',onclick(){st.nota=null;st.qr=null;st.lidos=[];st.mexeu=true;tirarQr();msg.textContent='';modoVis()}},'Tirar a nota'):null))}
    else if(!soLer&&st.itens.length&&st.nota&&!(api.it&&api.it.grupo))notaBox.append(h('button',{type:'button',class:'btn small ghost nota-so',onclick(){st.lidos=st.itens;st.itens=[];st.soNota=true;st.mexeu=true;if(st.nota&&!(st.nota.total>0)){const c=cents(api.vals().valor);if(c>0)st.nota.total=c/100}desenhar()}},'Guardar só a nota, sem os itens'))}
  /* à vista no formulário (não em "Mais opções"): ler a nota é o jeito de não digitar item por item */
  wrap.append(h('div',{class:'itens-det'},h('div',{class:'itens-cab'},rotulo,sumario),corpo));
  if(soLer)corpo.append(leitura,h('p',{class:'note'},'Itens da compra inteira, lançados na 1ª parcela. Para mudar, abra a 1ª parcela.'),resumo);
  else corpo.append(rapidoBox,leitura,lista,resumo,usarSoma,duvidas,alertas,notaRot,h('div',{class:'addline nota-bts'},
      /* v79: "Ler QR code" já abre a câmera no mesmo toque. Se a câmera não puder abrir, o aviso e a alternativa aparecem na área abaixo */
      h('button',{type:'button',class:'btn small nb-op it-qr',title:'Abre a câmera para ler o QR code da nota',onclick(){areaColar.hidden=true;areaQr.hidden=false;abrirCam()}},icoNota('qr'),h('span',{class:'nb-t'},'Ler QR code')),
      h('button',{type:'button',class:'btn small nb-op it-foto',title:'Lê os itens direto de uma foto da nota',onclick(){areaColar.hidden=true;escolherFoto()}},icoNota('camera'),h('span',{class:'nb-t'},'Foto da nota')),
      btColar=h('button',{type:'button',class:'btn small nb-op it-colar',title:'Usa o texto da nota que você copiou',async onclick(){areaQr.hidden=true;pararCam();
        /* a caixa abre no próprio toque, antes de pedir o que foi copiado: o iPhone só responde depois que a pessoa toca no balão "Colar", e até lá parecia que nada tinha acontecido.
           Tocar de novo nunca fecha a caixa (para fechar há o Cancelar): com texto nela, lê; vazia, pede de novo o que foi copiado */
        if(!areaColar.hidden&&txt.value.trim()){btLer.click();return}
        areaColar.hidden=false;msg.textContent='';++pedeCopia;carregar().then(desenhar,()=>{});
        /* v90: só abre a caixa e põe o cursor nela. Pedir o que está copiado (navigator.clipboard) não funcionava no iPhone instalado; tocar e
           segurar na caixa mostra o "Colar" do próprio iPhone, e colar ali já lê a nota sozinho */
        dicaCola.textContent=DICA_MAO;try{txt.focus({preventScroll:true})}catch(_){}try{areaColar.scrollIntoView({block:'nearest'})}catch(_){}}},icoNota('colar'),btColarT=h('span',{class:'nb-t'},st.itens.length?'Colar outra nota':'Colar nota')),
      btEditar,limpar),
    foto,fotoMsg,areaColar,notaBox,pendBox,areaQr,msg);
  /* o leitor da nota já fica pronto enquanto a pessoa preenche: o primeiro toque não espera carregar */
  if(!soLer&&!carregado)setTimeout(()=>{if(wrap.isConnected)carregar().catch(()=>{})},400);
  /* v80: "Ler a nota fiscal" só mostra as três formas de ler a nota (QR code, foto, colar). A câmera abre só no toque em "Ler QR code" */
  wrap.modoNota=b=>{st.soNota=!!b&&!st.itens.length;if(!st.soNota&&st.lidos.length&&!st.itens.length){/* volta a detalhar: os itens lidos da nota entram na lista */st.itens=st.lidos;st.lidos=[];st.mexeu=true;st.editando=true;carregar().then(desenhar,()=>{})}
    areaColar.hidden=true;areaQr.hidden=true;pararCam();desenhar()};
  if(st.itens.length)carregar().then(desenhar,()=>{});
  desenhar();
  return{wrap,el:wrap,atualizar:atualizarResumo,
    /* leve: o formulário pede os valores a cada tecla; limpar os itens fica para a hora de salvar */
    get(){return soLer?null:{st,n:st.itens.length,pend:st.soNota||!novoIt?'':nomeLimpo(novoIt.nome||'')?nomeLimpo(novoIt.nome):novoIt.total>0?'Item de '+brl(cents(novoIt.total)):'',nota:!!(st.soNota&&(st.nota||st.qr)),qr:!!st.qr}}}}
/* ao salvar o gasto: nota repetida pergunta antes; os itens vão só no gasto (ou na 1ª parcela) */
function prepararItens(v,it){
  const c=v.itens,st=c&&c.st;delete v.itens;
  if(!st)return{itens:[],nota:null,apelidos:{},digitados:[],st:{repetidaOk:''}};
  /* item escrito no campo "Produto e valor" e não adicionado: não salva sem ele (sumiria sem aviso) */
  if(c.pend)throw{field:1,message:'"'+cortar(c.pend,40)+'" ficou escrito em Itens da compra e não entrou na lista. Toque em Adicionar item (ou em Limpar) e salve de novo.'};
  /* digitados: só os produtos escritos à mão nesta vez (os já guardados no gasto não reescrevem o que foi mudado depois em outro lugar) */
  const iv={itens:itensLimpos(st),nota:st.itens.length?st.nota:null,apelidos:st.apelidos,digitados:digitadosDe(st),st};
  /* só a nota, sem itens: guarda loja, chave, total e o endereço do QR code */
  if(!iv.itens.length&&(st.soNota||!!(st.nota&&(st.nota.chave||st.nota.loja)))){const q=st.qr&&st.qr.valida?st.qr:null,n=Object.assign({},st.nota||{});if(q&&(!n.chave||n.chave===q.chave)){n.chave=q.chave;if(q.url)n.url=q.url;if(!n.total&&q.valor>0)n.total=q.valor}
    iv.nota=Object.keys(n).length?n:null;iv.soNota=!!iv.nota}
  /* QR lido mas a Fazenda ainda não tinha a nota ("Chave não encontrada"): o gasto guarda o endereço para tentar de novo outro dia */
  iv.pend=iv.itens.length||iv.soNota?null:st.qr&&st.qr.url?{chave:st.qr.chave,url:st.qr.url}:it&&it.notaPend&&typeof it.notaPend==='object'?it.notaPend:null;
  const ch=iv.nota&&iv.nota.chave||iv.pend&&iv.pend.chave;
  /* só pergunta quando a nota é nova neste gasto (editar um gasto que já tinha essa nota não pergunta de novo) */
  if(ch&&iv.st.repetidaOk!==ch&&!(it&&chaveDaNota(it)===ch)){const ja=rows('gastos').find(g=>chaveDaNota(g)===ch&&!(it&&(g.id===it.id||it.grupo&&g.grupo===it.grupo)));
    if(ja){iv.st.repetidaOk=ch;throw{field:1,message:'Esta nota já foi lançada em '+dataBR(ja.data)+' ('+(ja.descricao||ja.categoria)+', '+brl(cents(ja.valor))+'). Toque em Salvar de novo para lançar assim mesmo.'}}}
  return iv}
/* v90: chave da nota de um gasto, lida (nota) ou guardada para ler depois (notaPend: QR lido, Fazenda ainda sem a nota) */
function chaveDaNota(g){return g&&(g.nota&&g.nota.chave||g.notaPend&&typeof g.notaPend==='object'&&g.notaPend.chave)||''}
function aplicarItens(o,iv){if(iv.itens.length){o.itens=iv.itens;if(iv.nota)o.nota=iv.nota;else delete o.nota}else if(iv.soNota){delete o.itens;o.nota=iv.nota}else{delete o.itens;delete o.nota}if(iv.pend)o.notaPend=iv.pend;else delete o.notaPend;return o}
/* endereço guardado de uma nota ainda não disponível: só vira link se for de órgão público (gov.br) */
const urlNotaPend=(g,daNota)=>{const u=daNota?g&&g.nota&&g.nota.url:g&&g.notaPend&&g.notaPend.url;if(typeof u!=='string'||/\s/.test(u))return'';try{const x=new URL(u);return(x.protocol==='https:'||x.protocol==='http:')&&!x.username&&!x.password&&/(^|\.)gov\.br$/i.test(x.hostname)?u:''}catch(_){return''}};
/* respostas "é o mesmo produto?" e produtos corrigidos à mão ficam lembrados (config.apelidos) */
function lembrarProdutos(iv){if(typeof Nota==='undefined')return;const novos=Object.assign({},iv.apelidos);
  for(const x of iv.digitados||[])novos[Nota.normalizar(x.nome)]=cortar(nomeLimpo(x.produto),60);
  const atuais=cfg().apelidos||{},mudou=Object.keys(novos).filter(k=>k&&atuais[k]!==novos[k]);
  if(!mudou.length||Object.keys(atuais).length>3000)return;
  saveConfig(f=>{const a=Object.assign({},f.apelidos||{});for(const k of mudou)a[k]=novos[k];return Object.assign({},f,{apelidos:a})})}

/* v75: a aba Compras pode olhar um período mais longo que o resto da tela (preço médio e consumo pedem mais de um mês).
   S.perCompras: 0 = o período escolhido no alto; 2, 3, 6 ou 12 = os últimos N meses até o mês da tela; 'mN:AAAA-MM', 'dN' e 'r:…' logo abaixo */
/* "em dezembro 2026", "nos últimos 3 meses (…)", "na semana de 07/12 a 13/12/2026" */
/* embalagens à vista: só as de tamanho conhecido (a granel e unidade solta ficam fora); em unidade, embalagem de 1 repetiria a quantidade */
function embVisivel(base,emb,qtd){return emb>0&&!(base==='un'&&emb===qtd)?emb:0}
function noPeriodo(P){const l=P.label;return P.proprio?'n'+l:P.semana?'na s'+l.slice(1):/^\d+º (trimestre|semestre)/.test(l)?'no '+l:/^[A-ZÀ-Ú][a-zà-ú]+ \d{4}$/.test(l)?'em '+l.charAt(0).toLowerCase()+l.slice(1):'em '+l}
/* os N meses terminam no último mês do período mostrado (na semana, o mês do fim da semana), nunca depois do mês de hoje */
function fimCompras(P){const f=P.semana?P.fim.slice(0,7):P.meses[P.meses.length-1],mh=hoje().slice(0,7);return f<mh?f:mh}
/* v94: S.perCompras também aceita 'dN' (os últimos N dias, até hoje) e 'r:AAAA-MM-DD:AAAA-MM-DD' (datas escolhidas), até 366 dias */
function faixaCompras(){const v=S.perCompras;if(typeof v!=='string')return null;let m;
  if((m=/^d(\d{1,3})$/.exec(v))){const n=Math.min(366,Math.max(1,Number(m[1]))),fim=hoje();return{ini:addDias(fim,1-n),fim,n,ult:true}}
  if((m=/^r:(\d{4}-\d\d-\d\d):(\d{4}-\d\d-\d\d)$/.exec(v))&&m[1]<=m[2]){const n=Math.round((Date.parse(m[2])-Date.parse(m[1]))/864e5)+1;if(n<=366)return{ini:m[1],fim:m[2],n}}
  return null}
function periodoCompras(P){const f=faixaCompras();
  /* dias ou datas: o período é contado pela data de cada compra, como a semana */
  if(f){const dd=f.ini===f.fim?dataBR(f.ini):(f.ini.slice(0,4)===f.fim.slice(0,4)?dataBR(f.ini).slice(0,5):dataBR(f.ini))+' a '+dataBR(f.fim);
    return{semana:true,faixa:true,ini:f.ini,fim:f.fim,dias:f.n,proprio:true,titulo:f.ult?(f.n===1?'Hoje':'Últimos '+f.n+' dias'):f.n+(f.n===1?' dia':' dias'),sub:dd,label:f.ult?(f.n===1?'o dia de hoje ('+dd+')':'os últimos '+f.n+' dias ('+dd+')'):f.n===1?'o dia '+dd:'o período de '+dd}}
  const mc=mesesCompras(P);if(!mc)return P;const n=mc.n,fim=mc.fim,meses=Array.from({length:n},(_,i)=>addMes(fim,i-n+1)),sub=mesAbr(meses[0])+' a '+mesAbr(fim);
  /* "Últimos" só quando os meses chegam ao mês de hoje */
  return{label:mc.ult?'os últimos '+n+' meses ('+sub+')':'os '+n+' meses de '+sub,meses,passo:n,proprio:true,titulo:mc.ult?'Últimos '+n+' meses':n+' meses',sub}}
/* v95: meses seguidos. N = os últimos N meses até o mês da tela (nunca depois do de hoje); 'mN:AAAA-MM' = N meses até esse mês (as setas da aba Compras gravam assim) */
function mesesCompras(P){const v=S.perCompras,mh=hoje().slice(0,7);let n=0,fim='';
  if(typeof v==='number'&&v>0){n=Math.min(24,Math.round(v));fim=fimCompras(P)}
  else{const m=typeof v==='string'?/^m(\d{1,2}):(\d{4}-\d\d|hoje)$/.exec(v):null;if(m&&Number(m[1])>0){n=Math.min(24,Number(m[1]));fim=m[2]==='hoje'||m[2]>mh?mh:m[2]}}
  return n?{n,fim,ult:fim===mh}:null}
/* v94: o período é escolhido num lugar só, no alto. Com período próprio das compras, a aba diz qual é e como voltar; no PDF sai a frase */
function barraCompras(P,Pc){if(!Pc.proprio)return null;
  const rotP=P.semana?'a semana':/^\d+º/.test(P.label)?'o '+P.label:/^[A-ZÀ-Ú][a-zà-ú]+ \d{4}$/.test(P.label)?P.label.charAt(0).toLowerCase()+P.label.slice(1):P.label;
  return h('section',{class:'compras-per','aria-label':'Período das compras'},h('p',{class:'note so-print'},'Mostrando '+Pc.label+'.'),
    /* v95: na tela fica claro que as outras abas seguem o calendário */
    h('p',{class:'note so-tela cp-outras-tela'},'Resumo, Categorias e as outras abas continuam '+noPeriodo(P)+'.'),
    h('button',{type:'button',class:'btn small ghost so-tela cp-voltar',onclick(){S.perCompras=0;S.prodTodos=false;render(true)}},svgIco('esq',16),' Voltar para '+rotP))}
/* v95: preços que mudaram. O preço médio (gasto ÷ quantidade) nos últimos 3 meses e nos 3 anteriores, de cada item (o contra filé com o contra
   filé; v96: fora das carnes, da mesma marca e no mesmo tamanho de embalagem). Só entra o que foi comprado nos dois períodos, na mesma medida */
let precoMemo=null;
/* v96: marca e tamanho da embalagem no nome da linha ("Salsicha Sadia 500 g"): a comparação é só com a mesma marca e o mesmo tamanho */
const capMarca=m=>m.charAt(0)+m.slice(1).toLowerCase().replace('perdigao','perdigão');
const tamTxt=(t,b)=>b==='m'?NF_QTD.format(t)+' m':b==='kg'?(t<1?NF_QTD.format(Math.round(t*1000))+' g':NF_QTD.format(t)+' kg'):b==='L'?(t<1?NF_QTD.format(Math.round(t*1000))+' ml':NF_QTD.format(t)+' L'):t>1?NF_QTD.format(t)+' un':'';
/* v96: preço que difere só depois dos centavos (R$ 0,048 → R$ 0,052) aparece com três casas, senão a linha diria "R$ 0,05 → R$ 0,05 ▲ 8%" */
const brlPar=(a,b)=>{const x=brl(cents(a)),y=brl(cents(b));if(x!==y)return[x,y];const f=v=>'R$ '+v.toLocaleString('pt-BR',{minimumFractionDigits:3,maximumFractionDigits:3});return[f(a),f(b)]};
function precosQueMudaram(fim){const aj=ajustesNota(),am=ajMemo,hj=hoje();if(precoMemo&&precoMemo.v===dadosVer&&precoMemo.fim===fim&&precoMemo.am===am&&precoMemo.hj===hj)return precoMemo.r;
  const M=[0,1,2].map(i=>addMes(fim,-i)),A=[3,4,5].map(i=>addMes(fim,-i)),sm=new Set(M),sa=new Set(A),G=rows('gastos').filter(g=>!saiDepois(g));
  const Cm=comprasDe(G.filter(g=>sm.has(mesVisto(g))),true),Ca=comprasDe(G.filter(g=>sa.has(mesVisto(g))),true);
  /* a variação usa gasto ÷ quantidade sem arredondar (o preço em centavos de um ovo arredonda 20% para 19,4%). Todo produto entra item a item
     (o contra filé com o contra filé, o café Pilão com o Pilão): o preço do produto inteiro mistura cortes, marcas e tipos */
  const mapa=C=>{const o={};for(const p of Nota.itensDosProdutos(C,aj))for(const y of p.itens)if(y.qtd>0&&y.gasto>0)
      o[p.chave+'|'+p.base+'|'+y.chave]={nome:y.nome+(y.marca?' '+capMarca(y.marca):'')+(y.tam?' '+tamTxt(y.tam,p.base):''),item:y.nome,de:chP(y.nome)===chP(p.produto)?'':p.produto,produto:p.produto,base:p.base,unit:y.gasto/y.qtd};
    return o},chP=Nota.chave||Nota.normalizar;
  const m=Cm.length&&Ca.length?mapa(Cm):{},a=Cm.length&&Ca.length?mapa(Ca):{},L=[];
  for(const k in m){const x=m[k],y=a[k];if(!y||y.base!==x.base||!(y.unit>0)||!(x.unit>0))continue;const v=(x.unit/y.unit-1)*100;if(Math.abs(v)>=1)L.push(Object.assign({},x,{antes:y.unit,agora:x.unit,v}))}
  const r={M,A,C:Cm.concat(Ca),sub:L.filter(x=>x.v>0).sort((p,q)=>q.v-p.v).slice(0,6),des:L.filter(x=>x.v<0).sort((p,q)=>p.v-q.v).slice(0,6)};
  precoMemo={v:dadosVer,fim,am,hj,r};return r}
function quadroPrecos(P){if(typeof Nota==='undefined'||!Nota.resumoProdutos){if(typeof Nota==='undefined')modulo('nota').then(()=>render(true),()=>{});return null}
  const mh=hoje().slice(0,7),f0=P.semana?P.fim.slice(0,7):P.meses[P.meses.length-1],fim=f0<mh?f0:mh,anos=[...new Set([0,5].map(i=>anoDe(addMes(fim,-i))).concat([anoDe(fim)+1]))];
  anos.forEach(ensureYear);if(faltando(anos.flatMap(y=>YEARLY.map(c=>keyOf(c,y)))).length)return linhaQuadro(cardDobra('precos',false,'Preços que mudaram',null,null,h('p',{class:'empty'},'Ainda chegando as compras dos meses comparados.')),'Ainda chegando as compras dos meses comparados');
  const r=precosQueMudaram(fim);if(!r.sub.length&&!r.des.length)return null;
  const por=b=>b==='kg'?' o kg':b==='un'?' a un.':b==='m'?' o m':' o L',porL=b=>b==='kg'?' o quilo':b==='un'?' a unidade':b==='m'?' o metro':' o litro';
  /* a janela abre nos mesmos 6 meses do quadro (senão a compra antiga fica de fora) e, num item, com ele aberto */
  const ini=r.A[2]+'-01',fimD=addDias(addMes(r.M[0],1)+'-01',-1),txt='de '+mesAbr(r.A[2])+' a '+mesAbr(r.M[0]);
  /* v96: a janela mostra, no item aberto, a mesma comparação do quadro (lá embaixo vem compra a compra, com a conta desde a 1ª compra) */
  const cmpTxt=x=>{const[a,b]=brlPar(x.antes,x.agora);return'No quadro'+(x.nome!==x.item?' ('+x.nome+')':'')+': preço médio de '+mesAbr(r.M[2])+' a '+mesAbr(r.M[0])+' contra '+mesAbr(r.A[2])+' a '+mesAbr(r.A[0])+', '+(x.v>0?'subiu ':'baixou ')+NF_PCT.format(Math.abs(x.v))+'%, de '+a+' para '+b+porL(x.base)+'.'};
  const abre=x=>dlgProduto(x.produto,{C:r.C,txt,ini,fim:fimD,kk:x.base+'|0',item:x.item,cmp:cmpTxt(x)});
  const lista=(t,L)=>L.length?h('div',{class:'pm-grupo'},h('h3',{class:'sub'},t),h('div',{class:'pm-lista',role:'list'},L.map(x=>h('div',{role:'listitem'},h('button',{type:'button',class:'pm-lin',onclick:()=>abre(x),title:'Ver a evolução do preço',
    'aria-label':x.nome+(x.de?', '+x.de:'')+': '+(x.v>0?'subiu ':'baixou ')+NF_PCT.format(Math.abs(x.v))+'%, de '+brlPar(x.antes,x.agora)[0]+' para '+brlPar(x.antes,x.agora)[1]+porL(x.base)},
    h('span',{class:'pm-n'},h('b',null,x.nome),h('small',{class:'num'},(x.de?x.de+' · ':'')+brlPar(x.antes,x.agora).join(' → ')+por(x.base))),
    h('b',{class:'num pm-v '+(x.v>0?'neg':'pos')},(x.v>0?'▲ ':'▼ ')+NF_PCT.format(Math.abs(x.v))+'%')))))):null;
  return linhaQuadro(cardDobra('precos',false,'Preços que mudaram',null,null,
    h('p',{class:'note'},'Preço médio de '+mesAbr(r.M[2])+' a '+mesAbr(r.M[0])+' contra '+mesAbr(r.A[2])+' a '+mesAbr(r.A[0])+'. Cada item com ele mesmo (o contra filé com o contra filé; fora das carnes, a mesma marca no mesmo tamanho de embalagem), só o que foi comprado nos dois períodos, na mesma medida.',h('span',{class:'so-tela'},' Toque para ver a evolução.')),
    lista('Subiram',r.sub),lista('Baixaram',r.des)),'Produtos que ficaram mais caros ou mais baratos')}
/* Períodos: gasto por produto e preço entre mercados (só quando há gasto com itens no período) */
/* v91: seção do produto no resumo (a de Lanches vem do tipo do gasto) */
const secP=p=>typeof Nota.secaoDoResumo==='function'?Nota.secaoDoResumo(p):Nota.secaoDe(p.produto);
/* v94: quadro que fica fechado numa linha (título, total e uma frase do que tem dentro); tocar abre o quadro inteiro. Quem já abriu ou fechou antes fica como deixou */
function linhaQuadro(sec,frase){sec.classList.add('linha-quadro');sec.setAttribute('data-frase',frase);
  /* v95: a frase também chega ao leitor de tela (na tela ela vem do CSS), e tocar em qualquer ponto da linha fechada abre */
  const b0=sec.querySelector('.dobra-bt'),id='lq-'+(sec.getAttribute('data-dobra')||'q');if(b0){sec.append(h('span',{class:'so-leitor',id,hidden:true},frase));b0.setAttribute('aria-describedby',id)}
  sec.addEventListener('click',e=>{if(!sec.classList.contains('fechado'))return;const t=e.target;if(t&&t.closest&&t.closest('button,a,input,select,textarea,summary,label'))return;const b=sec.querySelector('.dobra-bt');if(b)b.click()});return sec}
function quadrosProdutos(P){
  const D=dadosPeriodo(P),C0=comprasDe(D.G,true);if(!C0.length)return null;
  if(typeof Nota==='undefined'){modulo('nota').then(()=>render(true),()=>{});return[card('Gasto por produto',null,null,h('p',{class:'note'},'Carregando…'))]}
  /* v83: filtro pela categoria do gasto (Mercado, Farmácia, Vestuário…), quando há duas ou mais: o calçado não fica no meio da comida */
  const catDe=c=>c.ref.categoria||'Sem categoria',cats=[...new Set(C0.map(catDe))].sort((a,b)=>a.localeCompare(b,'pt-BR')),catSel=cats.length>1&&cats.includes(S.prodCat)?S.prodCat:'',C=catSel?C0.filter(c=>catDe(c)===catSel):C0;
  const aj=ajustesNota(),rp=Nota.resumoProdutos(C,aj),cm=Nota.compararMercados(C,aj),base=b=>b==='un'?' a unidade':b==='kg'?' o quilo':b==='m'?' o metro':' o litro',qt=v=>NF_QTD.format(v);
  const un=b=>b==='un'?' un':b==='kg'?' kg':b==='m'?' m':' L';
  /* v83: período anterior do mesmo tamanho (semana, mês, trimestre…) para comparar o gasto por seção e por produto; só com os anos dele já carregados */
  const nDias=P.dias||7,fem=!!P.semana&&!P.faixa,Pant=P.semana?{semana:true,ini:addDias(P.ini,-nDias),fim:addDias(P.fim,-nDias)}:{meses:(P.meses||[]).map(m=>addMes(m,-(P.meses||[]).length))};
  const anosAnt=P.semana?anosSemana(Pant):[...new Set(Pant.meses.map(anoDe))];anosAnt.forEach(ensureYear);
  const antIni=P.semana?Pant.ini:Pant.meses.length?Pant.meses[0]+'-01':'',pIni0=P.semana?P.ini:(P.meses||[]).length?P.meses.slice().sort()[0]+'-01':'',hj0=hoje();
  /* período em andamento (tem o dia de hoje): o anterior conta só até o mesmo ponto (no dia 5, os 5 primeiros dias dele), como o resto do app */
  const pFim0=P.semana?P.fim:(P.meses||[]).length?addDias(addMes(P.meses.slice().sort()[P.meses.length-1],1)+'-01',-1):'',emCurso=!!(pIni0&&pIni0<=hj0&&hj0<=pFim0);
  const antFim=addDias(pIni0,-1),fimMes=ym=>addDias(addMes(ym,1)+'-01',-1);
  const pontoAnt=()=>{if(P.semana)return addDias(antIni,Math.round((Date.parse(hj0)-Date.parse(pIni0))/864e5));const nm=(Number(hj0.slice(0,4))-Number(pIni0.slice(0,4)))*12+Number(hj0.slice(5,7))-Number(pIni0.slice(5,7)),ym=addMes(antIni.slice(0,7),nm),f=fimMes(ym);return ym+'-'+hj0.slice(8)>f?f:ym+'-'+hj0.slice(8)};
  const limAnt=emCurso?(d=>d<antFim?d:antFim)(pontoAnt()):'';
  /* sem notas com itens desde o começo do anterior, a comparação enganaria (tudo pareceria aumento) */
  const priN=rows('gastos').reduce((a,g)=>Array.isArray(g.itens)&&g.itens.length&&/^\d{4}-\d\d-\d\d$/.test(g.data||'')&&(!catSel||(g.categoria||'Sem categoria')===catSel)&&(!a||g.data<a)?g.data:a,''),antIncompleto=!!(priN&&antIni&&priN>antIni);
  const Cant=antIncompleto||faltando(anosAnt.flatMap(y=>YEARLY.map(c=>keyOf(c,y)))).length?[]:comprasDe(dadosPeriodo(Pant).G,true).filter(c=>(!catSel||catDe(c)===catSel)&&(!limAnt||!c.data||c.data<=limAnt));
  const rotAnt0=P.faixa?'período anterior':P.semana?'semana anterior':(P.meses||[]).length===1?'mês anterior':'período anterior',rotAnt=rotAnt0+(limAnt&&limAnt!==antFim?' (até '+dataBR(limAnt).slice(0,5)+')':'');
  const rpAnt=Cant.length?Nota.resumoProdutos(Cant,aj):[],antP={},antS={},naAnt=(fem?'na ':'no ')+rotAnt,aoAnt=(fem?'à ':'ao ')+rotAnt;
  rpAnt.forEach(p=>{antP[p.chave]=(antP[p.chave]||0)+cents(p.gasto);const sc=secP(p);antS[sc]=(antS[sc]||0)+cents(p.gasto)});
  const dif=(a,b)=>{const d=a-b;return d>0?h('span',{class:'neg'},'▲ '+brl(d)+' a mais'):d<0?h('span',{class:'pos'},'▼ '+brl(-d)+' a menos'):h('span',null,'igual')};
  /* v95: nos cartões, a diferença curta diz contra o quê ("▲ R$ 3,50 vs. mês ant.") */
  const refC=(P.faixa?'período ant.':P.semana?'semana ant.':(P.meses||[]).length===1?'mês ant.':'período ant.')+(limAnt&&limAnt!==antFim?' até '+dataBR(limAnt).slice(0,5):'');
  const difC=(a,b)=>{const d=a-b;return d>0?[h('span',{class:'neg'},'▲ '+brl(d)),' vs. '+refC]:d<0?[h('span',{class:'pos'},'▼ '+brl(-d)),' vs. '+refC]:(P.semana&&!P.faixa?'igual à ':'igual ao ')+refC};
  /* v83: seções (carnes, hortifrúti, limpeza…): a de maior gasto primeiro, Outros (o que o app não reconhece) no fim */
  const secTot={};rp.forEach(p=>{const sc=secP(p);secTot[sc]=(secTot[sc]||0)+cents(p.gasto)});
  const secs=Object.keys(secTot).sort((a,b)=>(a==='Outros')-(b==='Outros')||secTot[b]-secTot[a]),secIdx={};secs.forEach((x,i)=>{secIdx[x]=i});
  let secSel=secs.length>1&&secs.includes(S.prodSec)?S.prodSec:'';
  /* v94: as seções viram cartões (total, quantidade por medida, produtos); tocar abre só aquela seção, com os produtos como sempre foram.
     O nome guardado da seção não muda ("Carnes e peixes"): só o que aparece na tela */
  const rotSec=x=>x==='Carnes e peixes'?'Carnes, peixes e aves':x;
  const VISUAL_SEC={'Carnes e peixes':['faca','ambar'],'Frios, laticínios e ovos':['ovo','azul'],'Hortifrúti':['folha','verde'],'Padaria':['pao','laranja'],'Mercearia':['carrinho','ciano'],'Doces e lanches':['sorvete','laranja'],
    'Bebidas':['copo','ciano'],'Pratos prontos':['talheres','laranja'],'Lanches':['talheres','laranja'],'Limpeza e descartáveis':['spray','cinza'],'Higiene':['gota','azul'],'Pet':['pata','verde']};
  const bolaSec=x=>{const v=VISUAL_SEC[x]||['pacote','cinza'];return h('span',{class:'icq ct ct-'+v[1],'aria-hidden':'true'},svgIco(v[0],20))};
  /* quantidade por medida, sem somar medidas diferentes: a de maior gasto primeiro ("90 un · 14 L · 1,2 kg") */
  const infoSec={};rp.forEach(p=>{const o=infoSec[secP(p)]||(infoSec[secP(p)]={n:0,sem:0,q:{},g:{}});o.n++;if(p.semMedida)o.sem++;else{o.q[p.base]=(o.q[p.base]||0)+p.qtd;o.g[p.base]=(o.g[p.base]||0)+cents(p.gasto)}});
  const basesSec=o=>Object.keys(o.q).filter(b=>o.q[b]>0).sort((a,b)=>o.g[b]-o.g[a]);
  const qtdSec=o=>basesSec(o).map(b=>qt(Math.round(o.q[b]*1000)/1000)+un(b)).join(' · ');
  /* preço médio da seção: só quando tudo nela é da mesma medida */
  const precoSec=(x,o)=>{const B=basesSec(o);return B.length===1&&!o.sem?brl(Math.round(o.g[B[0]]/o.q[B[0]]))+base(B[0]):''};
  const prods=n=>n+(n===1?' produto':' produtos');
  /* nos grupos de cortes cada corte é um cartão ("Carne bovina · Picanha"): a contagem e o limite de 40 são por produto */
  const nCm=new Set(cm.map(p=>p.produto)).size,cm40=(()=>{const vist=new Set();return cm.filter(p=>{if(!vist.has(p.produto)){if(vist.size>=40)return false;vist.add(p.produto)}return true})})();
  /* v75: cada produto num cartão com o que mais se procura (quantidade, embalagens, preço médio, gasto, compras e onde saiu mais barato); busca e ordem */
  /* embalagens: só as de tamanho conhecido (a granel e unidade solta ficam fora); em unidade, cartela de 1 seria repetir a quantidade */
  const emb=p=>embVisivel(p.base,p.embPacotes,p.qtd),dado=(r,v,cls)=>h('span',{class:'pc-dado'+(cls?' '+cls:'')},h('small',null,r),h('b',{class:'num'},v));
  /* v82: o cartão abre o produto no mesmo período (as compras listadas são as que o cartão conta); início e fim do período para o consumo médio */
  const mesesP=(P.meses||[]).slice().sort(),perIni=P.semana?P.ini:mesesP.length?mesesP[0]+'-01':'',perFim=P.semana?P.fim:mesesP.length?addDias(addMes(mesesP[mesesP.length-1],1)+'-01',-1):'';
  /* v83: o mesmo produto em dois cartões (medidas diferentes): a medida no título, para não parecer repetido */
  const nCart={};rp.forEach(p=>{const k=Nota.chave(p.produto);nCart[k]=(nCart[k]||0)+1});
  const medida=p=>nCart[Nota.chave(p.produto)]>1?(p.semMedida?'sem peso ou tamanho':p.base==='kg'?'por quilo':p.base==='L'?'por litro':p.base==='m'?'por metro':'por unidade'):'';
  const antDe=p=>Cant.length&&antP[p.chave]!=null?rotAnt.charAt(0).toUpperCase()+rotAnt.slice(1)+': '+brl(antP[p.chave])+' ('+dif(cents(p.gasto),antP[p.chave]).textContent+')':'';
  const cartao=p=>h('button',{type:'button',class:'prod-card','data-prod':p.produto,'data-chave':p.chave,onclick:()=>dlgProduto(p.produto,{C,txt:noPeriodo(P),ini:perIni,fim:perFim,kk:medida(p)?p.base+'|'+(p.semMedida?1:0):'',ant:antDe(p)}),title:'Ver cada compra de '+p.produto+(medida(p)?' ('+medida(p)+')':'')},
    h('span',{class:'pc-top'},h('span',{class:'pc-tit'},h('b',{class:'pc-nome'},p.produto),medida(p)?h('small',{class:'pc-med'},medida(p)):null),h('b',{class:'pc-gasto num'},brl(cents(p.gasto)))),
    /* v91: nos grupos de cortes, o nome de cada corte, mesmo quando é um só ("Miúdos bovinos: Fígado") */
    p.cortes&&p.cortes.length?h('span',{class:'pc-cortes'},h('small',null,/^(Carne|Cordeiro)/.test(p.produto)||p.produto==='Frangos e aves'?(p.cortes.length>1?'Cortes: ':'Corte: '):(p.cortes.length>1?'Itens: ':'Item: ')),p.cortes.slice(0,4).map(x=>x.nome).join(', ')+(p.cortes.length>4?' e mais '+(p.cortes.length-4):'')):null,
    p.achado?h('span',{class:'pc-cortes pc-achado num'},h('small',null,'Na busca: '),p.achado.map(x=>x.nome+' '+brl(cents(x.gasto))).join(' · ')):null,
    h('span',{class:'pc-dados'},
      p.semMedida?dado('Quantidade','sem peso ou tamanho'):dado('Quantidade',qt(p.qtd)+un(p.base)),
      emb(p)?dado(emb(p)===1?'Embalagem':'Embalagens',qt(emb(p))):null,
      p.semMedida?null:dado('Preço médio',brl(cents(p.unitMedio))+base(p.base)),
      emb(p)?dado('Média por embalagem',brl(Math.round(cents(p.gastoPacotes)/emb(p)))):null,
      /* v101: informativo, para o que conta por unidade e tem o tamanho no nome */
      !p.semMedida&&contTxt(p.conteudo)?dado('Conteúdo',contTxt(p.conteudo),'pc-cont'):null),
    p.semMedida?h('small',{class:'pc-pe'},p.vezes+(p.vezes===1?' compra':' compras')+' · entra no gasto, mas fica fora da comparação de preço.'):h('small',{class:'pc-pe num'},p.vezes+(p.vezes===1?' compra':' compras')+' · menor preço: '+brl(cents(p.menor.unit))+base(p.base)+' em '+p.menor.loja+(p.variosItens&&p.menor.item?' ('+p.menor.item+')':'')+(p.presumidos?' · tamanho presumido em '+p.presumidos+(p.presumidos===1?' compra':' compras'):'')+(p.pesoPresumido?' · peso presumido em '+p.pesoPresumido+(p.pesoPresumido===1?' compra':' compras'):'')),
    /* v94: na tela, só a diferença, na linha do "ver compras"; a frase inteira aparece ao abrir o produto e no PDF */
    Cant.length&&antP[p.chave]!=null?[h('small',{class:'pc-ant num so-print'},rotAnt.charAt(0).toUpperCase()+rotAnt.slice(1)+': '+brl(antP[p.chave])+' (',dif(cents(p.gasto),antP[p.chave]),')'),h('small',{class:'pc-ant-curto num so-tela',title:antDe(p)},difC(cents(p.gasto),antP[p.chave]))]:h('small',{class:'pc-ant-curto so-tela','aria-hidden':'true'},'\u00a0'),
    h('span',{class:'pc-seta so-tela','aria-hidden':'true'},'ver compras ›'));
  /* cabeçalho de seção na lista: total e diferença para o período anterior */
  const nSec={};rp.forEach(p=>{const sc=secP(p);nSec[sc]=(nSec[sc]||0)+1});
  /* v84: o total da seção num selo em destaque (cor do tema, borda e relevo); o que vem junto (à vista, comparação) na linha de baixo */
  const cabSec=(x,vis,q)=>{const ext=q?[]:[vis.n<nSec[x]?vis.n+' de '+nSec[x]+' produtos à vista':null,Cant.length?(antS[x]!=null?(antS[x]===secTot[x]?'igual '+aoAnt:[dif(secTot[x],antS[x]),' que '+naAnt]):'não teve '+naAnt):null].filter(Boolean);
    return h('h3',{class:'pc-sec'},h('span',{class:'pc-sec-n'},rotSec(x)),h('b',{class:'pc-sec-tot num'},brl(q?vis.v:secTot[x]),q?h('small',null,' encontrados'):null),
      ext.length?h('span',{class:'pc-sec-v num'},ext.map((e,i)=>[i?' · ':'',e])):null)};
  const comSecoes=(ver,q,todas)=>{const o=[],vis={};ver.forEach(p=>{const x=secP(p),v=vis[x]||(vis[x]={n:0,v:0});v.n++;v.v+=cents(valorAchado(p))});let ult=null;
    ver.forEach(p=>{const x=secP(p);if((todas||!secSel)&&secs.length>1&&x!==ult){o.push(cabSec(x,vis[x],q));ult=x}o.push(cartao(p))});return o};
  const pills=(cls,rot,L,sel,clique)=>h('div',{class:cls+' so-tela',role:'group','aria-label':rot},L.map(([v,t])=>h('button',{type:'button',class:'pill','aria-pressed':String(sel===v),onclick(e){clique(v,e.currentTarget)}},t)));
  const chipsCat=cats.length>1?pills('prod-cats','Categoria do gasto',[['','Todas as categorias']].concat(cats.map(c=>[c,c])),catSel,v=>{S.prodCat=v;S.prodSec='';S.prodTodos=false;render(true)}):null;
  /* v94: os cartões de seção tomam o lugar do filtro "Todas as seções · Carnes…" */
  const totGeral=cents(sum(rp,x=>x.gasto));
  const abrirSec=x=>{S.prodLista=false;S.prodSec=x;secSel=x;S.prodTodos=false;pintar();const b=lista.querySelector('.sec-voltar');if(b){try{b.focus({preventScroll:true})}catch(_){}}const s=lista.closest('section');if(s&&s.getBoundingClientRect().top<0)lista.scrollIntoView({block:'start'})};
  const abrirLista=()=>{S.prodLista=true;S.prodTodos=false;pintar();const b=lista.querySelector('.sec-voltar');if(b){try{b.focus({preventScroll:true})}catch(_){}}};
  const fecharLista=()=>{S.prodLista=false;S.prodTodos=false;pintar();const b=lista.querySelector('.sec-todos');if(b){try{b.focus({preventScroll:true})}catch(_){}}};
  const voltarSec=()=>{const de=secSel;S.prodSec='';secSel='';S.prodTodos=false;pintar();const c=[...lista.querySelectorAll('.sec-card')].find(e=>e.dataset.sec===de);if(c){try{c.focus({preventScroll:true})}catch(_){}c.scrollIntoView({block:'nearest'})}};
  const gradeSec=()=>h('div',{class:'sec-grade so-tela',role:'group','aria-label':'Seções'},secs.map(x=>{const o=infoSec[x],q=qtdSec(o),pm=precoSec(x,o);
    return h('button',{type:'button',class:'sec-card','data-sec':x,onclick:()=>abrirSec(x),title:'Ver os produtos de '+rotSec(x)},
      h('span',{class:'sc-top'},bolaSec(x),h('small',{class:'num'},pct(secTot[x],totGeral))),h('span',{class:'sc-nome'},rotSec(x)),h('b',{class:'sc-tot num'},brl(secTot[x])),
      h('span',{class:'sc-qtd num'},q||(o.sem?'sem peso ou tamanho':'')),h('small',{class:'sc-det num'},prods(o.n)+(pm?' · '+pm:'')),
      Cant.length&&antS[x]!=null&&antS[x]!==secTot[x]?h('small',{class:'sc-ant num'},difC(secTot[x],antS[x])):null)}));
  const cabAberta=x=>{const o=infoSec[x],q=qtdSec(o),pm=precoSec(x,o);
    return h('div',{class:'sec-aberta so-tela'},h('button',{type:'button',class:'btn small ghost sec-voltar',onclick:voltarSec},svgIco('esq',16),' Todas as seções'),
      h('div',{class:'sa-quadro'},h('div',{class:'sa-top'},bolaSec(x),h('span',{class:'sa-t'},h('small',null,rotSec(x)),h('b',{class:'num'},brl(secTot[x])))),
        h('div',{class:'sa-dados num'},dado('Quantidade',q||'sem peso ou tamanho'),pm?dado('Preço médio',pm):null,dado('Produtos',String(o.n))),
        Cant.length?h('small',{class:'sa-ant num'},antS[x]!=null?(antS[x]===secTot[x]?'Igual '+aoAnt:[dif(secTot[x],antS[x]),' que '+naAnt]):'Não teve '+naAnt):null))};
  const ORD=[['gasto','Maior gasto',(a,b)=>b.gasto-a.gasto],['qtd','Maior quantidade',(a,b)=>(b.semMedida?-1:b.qtd)-(a.semMedida?-1:a.qtd)],['vezes','Mais comprados',(a,b)=>b.vezes-a.vezes||b.gasto-a.gasto],['caro','Maior preço médio',(a,b)=>(b.semMedida?-1:b.unitMedio)-(a.semMedida?-1:a.unitMedio)],['nome','Nome (A a Z)',(a,b)=>a.produto.localeCompare(b.produto,'pt-BR')]];
  const lista=h('div',{class:'prod-lista'}),conta=h('p',{class:'note prod-conta','aria-live':'polite'}),contaPdf=h('div',{class:'prod-conta-pdf'}),MAXP=40;
  const busca=h('input',{type:'search',class:'prod-busca',placeholder:'Buscar produto',autocomplete:'off','aria-label':'Buscar produto',value:S.prodBusca||'',oninput(){S.prodBusca=busca.value;S.prodTodos=false;pintar()}});
  const ordem=h('select',{class:'prod-ordem','aria-label':'Ordenar produtos',onchange(){S.prodOrdem=ordem.value;pintar()}},ORD.map(([k,l])=>h('option',{value:k},l)));ordem.value=ORD.some(o=>o[0]===S.prodOrdem)?S.prodOrdem:'gasto';
  /* v91: a busca acha o produto, os cortes e itens dele ("picanha", "cravo") e, só nos produtos que o app não conhece, os nomes da nota.
     Achado por um corte, o cartão mostra esse corte primeiro e soma só ele ("fraldinha" não soma a carne bovina toda) */
  const achar=(p,q)=>{if(!q||norm(p.produto).includes(q))return p;const ct=(p.cortes||[]).filter(c=>norm(c.nome).includes(q));
    if(ct.length)return Object.assign({},p,{cortes:ct.concat(p.cortes.filter(c=>ct.indexOf(c)<0)),achado:ct});
    return Nota.secaoDe(p.produto)==='Outros'&&!(p.cortes&&p.cortes.length)&&(p.nomes||[]).some(n=>norm(n).includes(q))?p:null};
  const valorAchado=p=>p.achado?sum(p.achado,c=>c.gasto):p.gasto;
  const pintar=()=>{const q=norm((S.prodBusca||'').trim()),emGrade=!q&&!secSel&&secs.length>1&&!S.prodLista,emLista=!q&&!secSel&&secs.length>1&&!!S.prodLista,o=ORD.find(x=>x[0]===ordem.value)||ORD[0],Lt=rp.map(p=>achar(p,q)).filter(Boolean),L=Lt.filter(p=>!secSel||secP(p)===secSel).sort(o[2]),ver0=S.prodTodos||q||emGrade?L:L.slice(0,MAXP),pos=new Map(ver0.map((p,i)=>[p,i]));
    /* os 40 primeiros pela ordem escolhida (o que mais pesou não fica escondido atrás de uma seção grande), mostrados agrupados por seção */
    const ver=ver0.slice().sort((a,b)=>secIdx[secP(a)]-secIdx[secP(b)]||pos.get(a)-pos.get(b));
    /* sem busca e sem seção aberta: os cartões de seção na tela (a lista inteira continua indo para o PDF) */
    ordem.hidden=emGrade;lista.classList.toggle('em-grade',emGrade);lista.classList.remove('pdf-pronto');
    /* v95: o PDF leva sempre a lista inteira por seção (com busca, todos os encontrados, de todas as seções). Quando a tela mostra outra coisa
       (uma seção aberta ou só os 40 primeiros), a lista do PDF vai à parte, escondida na tela */
    const igual=!secSel&&ver.length===L.length,posP=new Map(Lt.slice().sort(o[2]).map((p,i)=>[p,i])),Lp=igual?null:Lt.slice().sort((a,b)=>secIdx[secP(a)]-secIdx[secP(b)]||posP.get(a)-posP.get(b));
    const vazio=q?'Nenhum produto com "'+(S.prodBusca||'').trim()+'"'+(secSel?' em '+rotSec(secSel):'')+' neste período.':'Nenhum produto'+(secSel?' em '+rotSec(secSel):'')+' neste período.';
    lista.replaceChildren(...[emGrade?gradeSec():secSel?cabAberta(secSel):emLista?h('div',{class:'sec-aberta so-tela'},h('button',{type:'button',class:'btn small ghost sec-voltar',onclick:fecharLista},svgIco('esq',16),' Todas as seções')):'',
      emGrade?h('button',{type:'button',class:'btn small ghost so-tela sec-todos',onclick:abrirLista},'Ver todos os produtos em lista ('+rp.length+')'):null,h('div',{class:'prod-lista-in'+(emGrade?' so-print':igual?'':' so-tela pdf-reserva')},ver.length?comSecoes(ver,q):h('p',{class:'empty'},vazio),
      /* v95: a busca não achou nada na seção aberta, mas acha em outras */
      q&&secSel&&!L.length&&Lt.length?h('button',{type:'button',class:'btn small so-tela prod-todas-sec',onclick(){S.prodSec='';secSel='';S.prodTodos=false;pintar();try{busca.focus({preventScroll:true})}catch(_){}}},'Buscar em todas as seções ('+Lt.length+(Lt.length===1?' produto)':' produtos)')):null,
      L.length>ver.length?h('button',{type:'button',class:'btn small ghost so-tela prod-todos',onclick(){const ja=new Set(ver.map(p=>p.chave));S.prodTodos=true;pintar();
        /* a lista é trocada inteira (o botão some): o foco vai para o primeiro produto que apareceu (os novos ficam no meio das seções) */
        const novo=[...lista.querySelectorAll('.prod-lista-in:not(.so-print) .prod-card')].find(c=>!ja.has(c.dataset.chave));if(novo)novo.focus()}},'Ver todos ('+L.length+')'):null),
      /* v95: montada só na hora de imprimir (prepararImpressao), não a cada toque ou letra da busca */
      Lp?(el=>{el._encher=()=>{lista.classList.add('pdf-pronto');el.replaceChildren(...(Lp.length?comSecoes(Lp,q,true):[h('p',{class:'empty'},q?'Nenhum produto com "'+(S.prodBusca||'').trim()+'" neste período.':'Nenhum produto neste período.')]))};return el})(h('div',{class:'prod-lista-in so-print prod-pdf'})):null].filter(Boolean));
    /* com a seção aberta e sem busca, o quadro da seção já diz isto na tela: a frase fica para o leitor de tela e o PDF */
    conta.classList.toggle('so-leitor-tela',!q&&!!secSel);
    /* v95: com a lista do PDF à parte (todas as seções), a frase da tela fica só na tela e o PDF tem a dele */
    conta.classList.toggle('so-tela',!!Lp);contaPdf.replaceChildren(Lp&&q?h('p',{class:'note so-print'},Lt.length+(Lt.length===1?' produto encontrado':' produtos encontrados')+' com "'+String(S.prodBusca||'').trim()+'", '+brl(cents(sum(Lt,valorAchado)))+' no período.'):'');
    conta.textContent=q?L.length+(L.length===1?' produto encontrado':' produtos encontrados')+(secSel?' em '+rotSec(secSel):'')+', '+brl(cents(sum(L,valorAchado)))+' no período.':secSel?L.length+(L.length===1?' produto':' produtos')+' em '+rotSec(secSel)+', '+brl(cents(sum(L,x=>x.gasto)))+'.':''};
  pintar();
  /* v83: de quando a quando são as compras, desde quando há notas com itens, quanto do gasto de compras tem itens e quais compras ainda não têm */
  const ds=C.map(c=>c.data).filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)).sort(),dI=ds[0]||'',dF=ds[ds.length-1]||'';
  const priNota=priN;
  const temItens=g=>Array.isArray(g.itens)&&g.itens.some(x=>x&&typeof x==='object'),donoDe=g=>g.grupo&&Number(g.parcela)>1?rows('gastos').find(x=>x.grupo===g.grupo&&Number(x.parcela)===1)||null:g;
  /* compras de mercado (mercado, padaria, farmácia, feira, açougue, limpeza, higiene) que pedem itens em Ajustes; geladeira e roupa não entram */
  const deMercado=cat=>pedeItens(cat)&&/mercado|supermerc|atacad|mercearia|padaria|farmac|drogar|feira|hortifruti|acougue|limpeza|higiene/.test(norm(cat||''));
  const GC=D.G.filter(g=>deMercado(g.categoria)&&(!catSel||(g.categoria||'Sem categoria')===catSel)&&!(g.data&&g.data>hj0)&&donoDe(g)),semP=GC.filter(g=>!temItens(donoDe(g)));
  const porC=new Map();semP.forEach(g=>{const d=donoDe(g),k=g.grupo||g.id,x=porC.get(k)||{g:d,v:0,n:0,data:g.data||'',parc:g.grupo?g:null};x.v+=cents(g.valor);x.n++;if((g.data||'')>x.data)x.data=g.data||'';porC.set(k,x)});
  const semIt=[...porC.values()].sort((a,b)=>b.v-a.v),vTot=sum(GC,g=>cents(g.valor)),vSem=sum(semIt,x=>x.v),catsGC=[...new Set(GC.map(g=>g.categoria||'Sem categoria'))],lst=L=>L.length>1?L.slice(0,-1).join(', ')+' e '+L[L.length-1]:L[0]||'';
  const MAXS=6;let semTodas=!!S.semTodas;const listaSem=h('div',{class:'si-lista'});
  /* depois de salvar os itens a compra sai da lista: o foco vai para a compra seguinte (data-foco-alt), ou para o resumo da lista */
  const pintarSem=()=>{const ver=semTodas?semIt:semIt.slice(0,MAXS),fk=x=>'semit:'+(x.g.grupo||x.g.id);listaSem.replaceChildren(h('div',null,ver.map((x,i)=>{const {g,v,n,data,parc}=x,prox=ver[i+1]||ver[i-1];
      return h('div',{class:'si-lin'},h('span',{class:'si-n'},h('span',null,g.descricao||lojaDe(g)),h('small',{class:'num'},(data?dataBR(data).slice(0,5)+' · ':'')+(g.categoria||'')+(n>1?' · '+n+' parcelas no período':parc&&Number(parc.parcelas)>1?' · parcela '+parc.parcela+' de '+parc.parcelas:''))),
      h('b',{class:'num'},brl(v)),h('button',{type:'button',class:'btn small ghost','data-foco':fk(x),'data-foco-alt':prox?fk(prox):'semit:resumo',onclick:()=>formGasto(g,null,{foco:'itens'})},'Adicionar itens'))}),
    semIt.length>ver.length?h('button',{type:'button',class:'btn small ghost',onclick(){semTodas=S.semTodas=true;pintarSem();const n=listaSem.querySelectorAll('.si-lin button')[MAXS];if(n)n.focus()}},'Ver todas ('+semIt.length+')'):null))};
  pintarSem();
  /* v94: as frases de explicação ficam atrás de "Detalhes" (no PDF saem sempre); o filtro em uso continua à vista; o resumo, o valor do período anterior e as compras sem itens abrem junto */
  const detCorpo=h('div',{class:'prod-det-corpo'+(S.prodDet?'':' recolhido'),id:'prod-det-corpo'}),btDet=h('button',{type:'button',class:'btn small ghost so-tela prod-det-bt','aria-expanded':String(!!S.prodDet),'aria-controls':'prod-det-corpo','aria-label':'Detalhes'+(semIt.length?', '+semIt.length+(semIt.length===1?' compra sem itens':' compras sem itens'):''),onclick(){const r=detCorpo.classList.toggle('recolhido');S.prodDet=!r;btDet.setAttribute('aria-expanded',String(!r))}},'Detalhes'+(semIt.length?' · '+semIt.length+' sem itens':''));
  detCorpo.append(...[
    h('p',{class:'note num prod-datas'},C.length+(C.length===1?' compra com itens':' compras com itens')+(dI?(dI===dF?', em '+dataBR(dI):', de '+(dI.slice(0,4)===dF.slice(0,4)?dataBR(dI).slice(0,5):dataBR(dI))+' a '+dataBR(dF)):'')+'.'),
    priNota&&perIni&&priNota>perIni?h('p',{class:'note prod-ini'},'A primeira nota com itens'+(catSel?' em '+catSel:'')+' é de '+dataBR(priNota)+': antes dela não há produtos, por isso semana, mês e trimestre podem mostrar as mesmas compras'+(antIncompleto&&!Cant.length?', e ainda não há comparação com '+(fem?'a ':'o ')+rotAnt0:'')+'.'):null,
    semIt.length&&vTot?h('p',{class:'note num prod-cob'},'Compras de mercado com itens: '+brl(vTot-vSem)+' de '+brl(vTot)+' em '+lst(catsGC)+' ('+Math.min(99,Math.round((vTot-vSem)/vTot*100))+'%).'):null,
    antIncompleto&&Cant.length===0&&antIni&&!(priNota&&perIni&&priNota>perIni)?h('p',{class:'note prod-semant'},'A comparação com '+(fem?'a ':'o ')+rotAnt0+' aparece quando '+(fem?'ela':'ele')+' tiver notas com itens desde o começo (a primeira'+(catSel?' em '+catSel:'')+' é de '+dataBR(priN)+').'):null].filter(Boolean));
  const notasPer=h('div',{class:'prod-notas'},catSel?h('p',{class:'note prod-filtrado'},'Mostrando só '+catSel+'.'):null,detCorpo);
  const semBloco=(
    semIt.length?h('details',{class:'sem-itens so-tela',open:!!S.semAberto,ontoggle(e){S.semAberto=e.currentTarget.open}},h('summary',{'data-foco':'semit:resumo'},semIt.length+(semIt.length===1?' compra sem itens':' compras sem itens')+' · '+brl(vSem)),
      h('p',{class:'note'},'Adicione os itens (QR code, nota colada, foto ou digitados) para ver os produtos e comparar preços.'),listaSem):null);
  const out=[seloTot(cardDobra('produtos',true,'Gasto por produto',brl(cents(sum(rp,x=>x.gasto))),null,
    chipsCat,
    h('div',{class:'prod-linha-ant'},Cant.length?(t=>{const a=sum(Object.keys(antS),k=>antS[k]);detCorpo.prepend(h('p',{class:'note num prod-antval'},rotAnt.charAt(0).toUpperCase()+rotAnt.slice(1)+': '+brl(a)+'.'));return h('p',{class:'note num prod-totant'},a===t?'Igual '+aoAnt:[dif(t,a),' que '+naAnt])})(cents(sum(rp,x=>x.gasto))):h('span',null),btDet),
    notasPer,h('div',{class:'prod-filtro so-tela'},h('label',{class:'prod-busca-cx'},svgIco('lupa',18),busca),ordem),conta,contaPdf,lista))];
  detCorpo.prepend(h('div',{class:'prod-resumo num'},dado('Produtos',String(rp.length)),dado(C.length===1?'Compra com itens':'Compras com itens',String(C.length)),dado('Gasto com itens',brl(cents(sum(rp,x=>x.gasto))))));if(semBloco)detCorpo.append(semBloco);
  detCorpo.append(...[
    h('p',{class:'note'},'Preço levado ao quilo, ao litro ou à unidade, para comparar embalagens diferentes.',h('span',{class:'so-tela'},' Toque num produto para ver cada compra, o mês a mês e o consumo médio.'),''+(C.some(c=>c.ref.grupo)?' Compra parcelada conta inteira no mês da compra, por isso este total pode passar do que o mês mostra em gastos.':'')+(C.some(c=>c.descontado)?' Nota com desconto: o desconto foi dividido entre os itens, para o gasto ser o que foi pago.':'')),
    rp.some(p=>p.presumidos||p.semMedida||p.pesoPresumido)?h('p',{class:'note'},(rp.some(p=>p.pesoPresumido)?'Item de balança que veio na nota como unidade ("0,352 UN") conta como peso, 0,352 kg (peso presumido). ':'')+'Item lançado sem tamanho usa o tamanho que o produto mais teve nas outras compras (presumido). Sem peso nem tamanho conhecido, entra no gasto mas fica fora da comparação de preço. Para acertar, escreva o tamanho no nome do item ("ovos c/30", "banana 0,8kg") ou defina o tamanho padrão em Ajustes.'):null].filter(Boolean));
  /* preço entre mercados: um cartão por produto, o mais barato em destaque (antes era uma tabela que cortava no celular) */
  out.push(linhaQuadro(cardDobra('mercados',false,'Preço entre mercados',nCm?nCm+(nCm===1?' produto':' produtos'):null,null,cm.length?h('div',{class:'merc-lista'},
    h('p',{class:'note'},'Último preço de cada produto em cada loja, na mesma medida.'),
    cm40.map(p=>h('div',{class:'merc-card'},h('b',{class:'merc-nome'},p.produto+(p.item?' · '+p.item:'')),
      p.lojas.map((l,i)=>h('div',{class:'merc-lin'+(i===0?' merc-melhor':'')},h('span',null,l.loja,i===0&&p.diferenca>0?h('span',{class:'chip ok merc-chip'},'mais barato'):null),h('b',{class:'num'},brl(cents(l.unit))+base(p.base)))),
      h('small',{class:'merc-dif num'},p.diferenca>0?'Diferença: '+(p.diferenca<0.005?'menos de R$ 0,01':brl(cents(p.diferenca)))+' ('+NF_PCT.format(p.pct)+'%)':'Mesmo preço nas lojas'))))
    :h('p',{class:'empty'},'Aparece quando o mesmo produto foi comprado em dois mercados no período.')),'Onde cada produto saiu mais barato'));
  return out}
/* per (vindo de Períodos): {C: compras do período, txt: "em dezembro 2026"}; a janela abre nele, com a opção "Este período" */
/* v95: evolução do preço. Linha simples com o preço em cada compra (na ordem das datas); o menor e o maior marcados.
   O texto ao lado diz o mesmo para o leitor de tela (o desenho fica escondido dele) */
function linhaPreco(vs){const NS='http://www.w3.org/2000/svg',W=300,H=60,P=7,mn=Math.min.apply(null,vs),mx=Math.max.apply(null,vs),sp=mx-mn||1,n=vs.length;
  const xy=vs.map((v,i)=>[P+(n===1?(W-2*P)/2:i*(W-2*P)/(n-1)),mx===mn?H/2:H-P-(v-mn)/sp*(H-2*P)]),el=(t,a)=>{const x=document.createElementNS(NS,t);for(const k in a)x.setAttribute(k,a[k]);return x};
  const sv=el('svg',{viewBox:'0 0 '+W+' '+H,class:'pr-linha','aria-hidden':'true',focusable:'false'});
  sv.appendChild(el('polyline',{points:xy.map(a=>a[0].toFixed(1)+','+a[1].toFixed(1)).join(' '),class:'pr-l'}));
  const iMn=vs.indexOf(mn),iMx=vs.indexOf(mx);
  xy.forEach((a,i)=>sv.appendChild(el('circle',{cx:a[0].toFixed(1),cy:a[1].toFixed(1),r:mx>mn&&(i===iMn||i===iMx)?'4.5':'3',class:'pr-p'+(mx>mn&&i===iMx?' pr-max':mx>mn&&i===iMn?' pr-min':'')})));
  return sv}
/* v96: op.voltar: aberto de dentro de outra janela (a do comércio), o botão de baixo volta para ela */
function dlgProduto(produto,per,op){
  const falta=anosTodos().length>0,C=comprasDe(rows('gastos'),true),r=Nota.consumoMensal(C,ajustesNota(),produto),dlg=$('#dlg'),base=b=>b==='un'?' a unidade':b==='kg'?' o quilo':b==='m'?' o metro':' o litro',un=b=>b==='un'?' un':b==='kg'?' kg':b==='m'?' m':' L',qt=v=>NF_QTD.format(v);
  const nm=m=>/^\d{4}-\d\d$/.test(m)?nomeMes(m):'Sem data';
  /* consumo numa janela até hoje (15 dias, 30 dias, 2 meses…): quanto comprou, gastou, preço médio e média por semana e por mês.
     O app conta o que foi comprado como consumido no período */
  /* só a linha do período é anunciada ao trocar a janela (role=status), não as tabelas inteiras */
  const anuncio=h('p',{class:'note',role:'status'}),corpoJan=h('div'),resumoJanela=h('div',{class:'prod-jan'},anuncio,corpoJan),aj=ajustesNota(),chP=Nota.chave||Nota.normalizar,alvo=chP(produto),hj=hoje();
  /* média: unidade com 1 casa ("36,4 un"), quilo e litro com 3 ("0,759 kg") */
  const qa=(v,b)=>(b==='un'?NF_PCT:NF_QTD).format(v);
  const JAN=(per?[[-1,'Este período']]:[]).concat([[15,'15 dias'],[30,'30 dias'],[61,'2 meses'],[182,'6 meses'],[365,'1 ano'],[0,'Tudo']]);
  /* v82: compra a compra (data, loja, quantidade, valor pago e preço do kg, do litro ou da unidade), da mais recente; as 30 primeiras e "Ver todas" */
  const dCurta=d=>/^\d{4}-\d\d-\d\d$/.test(d)?d.slice(8)+'/'+d.slice(5,7)+'/'+d.slice(2,4):'Sem data',prC=b=>b==='un'?'Preço da un.':b==='kg'?'Preço do kg':b==='m'?'Preço do m':'Preço do L',MAXC=30;let todasC={},nAtual=30;
  /* v95: evolução do preço. Produto que junta itens (carne bovina: patinho, contra filé…): cada item com as compras dele, o preço do kg em cada uma
     e quanto mudou desde a compra anterior do mesmo item; o total de todos juntos fica no alto. Produto simples: o gráfico e o resumo da variação */
  const variou=(a,b)=>a>0&&b>0?(b/a-1)*100:0,setaV=v=>Math.abs(v)<0.5?null:h('small',{class:'pr-var '+(v>0?'neg':'pos')},h('span',{'aria-hidden':'true'},v>0?'▲ ':'▼ '),h('span',{class:'so-leitor'},v>0?'subiu ':'baixou '),NF_PCT.format(Math.abs(v))+'%');
  const cronol=L=>L.filter(x=>x.qtd>0&&x.gasto>0).slice().sort((a,b)=>(a.data||'').localeCompare(b.data||''));
  const resumoPr=(C,b)=>{if(C.length<2)return '';const f=C[0],l=C[C.length-1],v=variou(f.unit,l.unit),us=C.map(x=>x.unit),mn=Math.min.apply(null,us),mx=Math.max.apply(null,us),xm=C[us.indexOf(mn)],xM=C[us.indexOf(mx)];
    return(Math.abs(v)<0.5?'Mesmo preço da 1ª compra ('+dCurta(f.data)+')':(v>0?'Subiu ':'Baixou ')+NF_PCT.format(Math.abs(v))+'% desde a 1ª compra ('+dCurta(f.data)+', '+brl(cents(f.unit))+base(b)+')')+
      /* com 2 compras, o mais barato e o mais caro são a 1ª e a última, que a frase já disse */
      (mx>mn&&C.length>2?'; mais barato em '+dCurta(xm.data)+' ('+brl(cents(mn))+(xm.loja?', '+xm.loja:'')+'), mais caro em '+dCurta(xM.data)+' ('+brl(cents(mx))+(xM.loja?', '+xM.loja:'')+')':'')+'.'};
  const evolucaoPreco=(p,g,varios)=>{if(p.semMedida||!g)return null;
    if(!varios){const C=cronol(g.compras);if(C.length<2)return null;return h('div',{class:'pr-evo'},h('h3',{class:'sub'},'Evolução do preço'),h('p',{class:'note num'},resumoPr(C,p.base)),linhaPreco(C.map(x=>x.unit)))}
    const blocos=g.itens.map(y=>{const C=cronol(g.compras.filter(x=>x.item===y.nome));if(!C.length)return null;const us=C.map(x=>x.unit),mn=Math.min.apply(null,us),mx=Math.max.apply(null,us),vT=C.length>1?variou(C[0].unit,C[C.length-1].unit):0;
      const linhas=C.map((x,i)=>({x,v:i?variou(C[i-1].unit,x.unit):0})).reverse();
      return h('details',{class:'pr-item'},h('summary',null,h('span',{class:'pr-nome'},y.nome),vT&&Math.abs(vT)>=0.5?h('span',{class:'pr-desde'},setaV(vT),' desde a 1ª compra'):null,h('small',{class:'num'},[qt(y.qtd)+un(p.base)+' em '+C.length+(C.length===1?' compra':' compras'),brl(cents(y.gasto)),(mx>mn?brl(cents(mn))+' a '+brl(cents(mx)):brl(cents(mn)))+base(p.base)].join(' · '))),
        C.length>1?h('p',{class:'note num'},resumoPr(C,p.base)):null,C.length>1?linhaPreco(us):null,
        h('div',{class:'scroll'},h('table',null,h('thead',null,h('tr',null,['Data','Comprado','Pago',prC(p.base)].map(t=>h('th',null,t)))),
          h('tbody',null,linhas.map(({x,v})=>h('tr',null,h('td',null,dCurta(x.data),x.loja?h('small',null,x.loja):null),h('td',{class:'num'},qt(x.qtd)+un(p.base)),h('td',{class:'num'},brl(cents(x.gasto))),h('td',{class:'num'},brl(cents(x.unit)),setaV(v))))))))}).filter(Boolean);
    return blocos.length?h('div',{class:'pr-evo'},h('h3',{class:'sub'},'Cada item, compra a compra'),
      h('p',{class:'note'},'O preço '+(p.base==='kg'?'do quilo':p.base==='un'?'da unidade':p.base==='m'?'do metro':'do litro')+' de cada item nas compras dele e quanto mudou desde a compra anterior do mesmo item (▲ subiu, ▼ baixou).',h('span',{class:'so-tela'},' Toque num item para abrir.')),blocos):null};
  const tabCompras=(p,g)=>{if(!g||!g.compras.length)return null;const L=g.compras,kk=g.base+'|'+(g.semMedida?1:0),ver=todasC[kk]?L:L.slice(0,MAXC),varios=g.itens.length>1||typeof Nota.temCortes==='function'&&Nota.temCortes(p.produto);
    /* produto que junta itens diferentes (carne bovina: chambaril, patinho…): o total de cada um e o nome do item em cada compra */
    return h('div',{class:'prod-cc','data-kk':kk},varios?[h('h3',{class:'sub'},'Por item'),
      h('div',{class:'scroll'},h('table',null,h('thead',null,h('tr',null,(p.semMedida?['Item','Pago']:['Item','Comprado','Pago',prC(p.base)]).map(x=>h('th',null,x)))),
        h('tbody',null,g.itens.map(y=>h('tr',null,h('td',null,h('span',{class:'cc-item'},y.nome),h('small',null,y.vezes+(y.vezes===1?' compra':' compras'))),
          p.semMedida?null:h('td',{class:'num'},qt(y.qtd)+un(p.base)),h('td',{class:'num'},brl(cents(y.gasto))),p.semMedida?null:h('td',{class:'num'},y.qtd>0?brl(cents(y.unit)):'—'))))))]:null,
      evolucaoPreco(p,g,varios),
      h('h3',{class:'sub'},varios?'Todas as compras, compra a compra':'Compra a compra'),
      h('div',{class:'scroll'},h('table',null,h('thead',null,h('tr',null,(p.semMedida?['Data','Pago']:['Data','Comprado','Pago',prC(p.base)]).map(x=>h('th',null,x)))),
        h('tbody',null,ver.map(x=>h('tr',null,h('td',null,dCurta(x.data),varios?h('small',{class:'cc-item'},x.item):null,x.loja?h('small',null,x.loja):null),
          p.semMedida?null:h('td',{class:'num'},qt(x.qtd)+un(p.base),embVisivel(p.base,x.embPacotes,x.qtd)?h('small',null,qt(x.embPacotes)+(x.embPacotes===1?' embalagem':' embalagens')):null,x.pesoDed?h('small',null,'peso presumido'):x.presumido?h('small',null,'tamanho presumido'):null),
          h('td',{class:'num'},brl(cents(x.gasto))),p.semMedida?null:h('td',{class:'num'},x.qtd>0?brl(cents(x.unit)):'—',contTxt(x.conteudo)?h('small',{class:'cc-cont'},contTxt(x.conteudo)):null)))))),
      L.length>ver.length?h('button',{type:'button',class:'btn small ghost',onclick(e){const bl=[...resumoJanela.querySelectorAll('.prod-cc')].indexOf(e.currentTarget.closest('.prod-cc'));todasC[kk]=true;mostrar(nAtual);
        /* o botão some: o foco vai para a primeira compra que apareceu, no mesmo bloco (só este bloco abre) */
        const b2=resumoJanela.querySelectorAll('.prod-cc')[bl],tbs=b2?b2.querySelectorAll('tbody'):[],tr=tbs.length?tbs[tbs.length-1].children[MAXC]:null;if(tr){tr.tabIndex=-1;try{tr.focus()}catch(_){}}}},'Ver todas ('+L.length+')'):null)};
  /* as médias contam só os dias com notas no app: o período começa na primeira compra com itens (de qualquer produto), se ela vier depois do início da janela.
     Antes dela não há registro, e dividir por esses dias deixaria a média baixa demais */
  const datadas=C.filter(c=>/^\d{4}-\d\d-\d\d$/.test(c.data)&&c.data<=hj),pri=datadas.reduce((a,c)=>!a||c.data<a?c.data:a,'');
  const mostrar=n=>{for(const b of seg.children)b.setAttribute('aria-pressed',String(Number(b.dataset.n)===n));if(n>=0)S.prodJanela=n;nAtual=n;
    const doPer=!!(n<0&&per),jan=!doPer&&n?addDias(hj,1-n):'',corta=!doPer&&!!(pri&&(!n||pri>jan)),ini=corta?pri:jan,Cw=doPer?per.C:ini?datadas.filter(c=>c.data>=ini):datadas;
    const cp=typeof Nota.comprasProduto==='function'?Nota.comprasProduto(Cw,aj,produto):[];
    /* dias das médias: na janela, do início até hoje; no período do cartão, do início dele (ou da primeira nota com itens, se vier depois) até o fim dele ou hoje */
    const di=doPer?(per.ini?(pri&&pri>per.ini?pri:per.ini):''):ini,df=doPer&&per.fim&&per.fim<hj?per.fim:hj;
    const dias=di?Math.max(0,Math.round((Date.parse(df)-Date.parse(di))/864e5)+1):0,rp=Nota.resumoProdutos(Cw,aj).filter(p=>chP(p.produto)===alvo),lin=(a,b)=>h('div',{class:'vg-lin'},h('span',null,a),h('b',{class:'num'},b));
    /* dentro de um h(): ele abre a lista de blocos (replaceChildren do navegador escreveria "[object ...]") */
    anuncio.textContent=(doPer?'Compras '+per.txt+(dias?' ('+dias+(dias===1?' dia':' dias')+')':'')+'.'+(per.ant?' '+per.ant+'.':''):(!ini?'Todas as compras':(!n?'Desde a primeira nota com itens no app, ':'De ')+dataBR(ini)+' a '+dataBR(hj))+(dias?' ('+dias+(dias===1?' dia':' dias')+')':'')+'.'+(n&&corta?' As notas com itens começam em '+dataBR(pri)+', por isso o período é mais curto.':''));
    corpoJan.replaceChildren(h('div',null,
      rp.length?rp.map(p=>[h('div',{class:'vg-dados'},rp.length>1?h('p',{class:'note'},p.semMedida?'Sem peso ou tamanho (só o gasto)':'Medido em '+(p.base==='un'?'unidades':p.base==='kg'?'quilos':p.base==='m'?'metros':'litros')):null,
        /* v95: nos produtos que juntam itens, o alto da janela é o total de todos juntos (cada item vem abaixo) */
        p.cortes&&p.cortes.length>1?h('p',{class:'note pr-juntos'},'Todos os '+p.cortes.length+' itens juntos:'):null,
        p.semMedida?null:lin('Comprado',qt(p.qtd)+un(p.base)+(embVisivel(p.base,p.embPacotes,p.qtd)?' ('+qt(p.embPacotes)+(p.embPacotes===1?' embalagem)':' embalagens)'):'')),
        lin('Gasto',brl(cents(p.gasto))),p.semMedida?null:lin('Preço médio',brl(cents(p.unitMedio))+base(p.base)),!p.semMedida&&contTxt(p.conteudo)?lin('Conteúdo',contTxt(p.conteudo)):null,lin('Compras',String(p.vezes)),
        /* v82: o menor e o maior preço pago (quando, onde e, se o produto junta itens, qual) e a última compra */
        (g=>{if(!g)return null;const vr=g.itens.length>1,onde=r=>dCurta(r.data)+(r.loja?', '+r.loja:'')+(vr?', '+Nota.nomeDoItem(r.nome):''),u=g.compras[0];
          return[!p.semMedida&&p.vezes>1&&p.menor&&p.maior&&p.menor.unit!==p.maior.unit?[lin('Menor preço',brl(cents(p.menor.unit))+base(p.base)+' · '+onde(p.menor)),lin('Maior preço',brl(cents(p.maior.unit))+base(p.base)+' · '+onde(p.maior))]:null,
            u&&u.data?lin('Última compra',dataBR(u.data)+(u.loja?' · '+u.loja:'')):null]})(cp.find(g=>g.base===p.base&&!!g.semMedida===!!p.semMedida)),
        !p.semMedida&&dias>=7?lin('Consumo médio por semana',qa(p.qtd*7/dias,p.base)+un(p.base)):null,
        !p.semMedida&&dias>=28?lin('Consumo médio por mês',qa(p.qtd*30/dias,p.base)+un(p.base)):null,
        dias>=28?lin('Gasto médio por mês',brl(Math.round(cents(p.gasto)*30/dias))):null),
        tabCompras(p,cp.find(g=>g.base===p.base&&!!g.semMedida===!!p.semMedida))]):h('p',{class:'empty'},'Nenhuma compra deste produto no período.')))};
  const seg=h('div',{class:'seg prod-per'+(per?' com-per':''),role:'group','aria-label':'Período'},JAN.map(([n,t])=>h('button',{type:'button','data-n':String(n),'aria-pressed':'false',onclick(){todasC={};mostrar(n)}},t)));
  dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},produto),
    seg,resumoJanela,h('p',{class:'note'},'O consumo médio conta o que foi comprado no período. Desconto da nota dividido entre os itens.'),
    h('h3',{class:'sub'},'Mês a mês'),h('p',{class:'note'},'Todas as compras com itens'+(falta?' (ainda carregando os outros anos)':'')+'. Quantidade na mesma medida para comparar embalagens diferentes.'+(typeof Nota.temCortes==='function'&&Nota.temCortes(produto)?' Junta todos os itens; o preço de cada um está em "Cada item, compra a compra".':'')),
    r.map(p=>[r.length>1?h('h3',{class:'sub'},p.semMedida?'Sem peso ou tamanho (só o gasto)':'Medido em '+(p.base==='un'?'unidades':p.base==='kg'?'quilos':p.base==='m'?'metros':'litros')):null,
      h('div',{class:'scroll'},h('table',{class:'mes-tab'},h('thead',null,h('tr',null,['Mês','Comprado','Gasto','Preço médio'].map(x=>h('th',null,x)))),
        h('tbody',null,p.meses.map(x=>h('tr',null,h('td',null,nm(x.mes)),h('td',{class:'num'},qt(x.qtd)+un(p.base)+(embVisivel(p.base,x.embPacotes,x.qtd)?' ('+qt(x.embPacotes)+' emb.)':'')),h('td',{class:'num'},brl(cents(x.gasto))),
          h('td',{class:'num'},brl(cents(x.unitMedio))+base(p.base),x.variacao?h('small',{class:x.variacao>0?'neg':'pos'},(x.variacao>0?' subiu ':' caiu ')+NF_PCT.format(Math.abs(x.variacao))+'%'):null)))),
        p.total.mesesNoPeriodo>1?h('tfoot',null,h('tr',null,h('td',null,'Média por mês'),h('td',{class:'num'},qt(p.total.mediaMensal)+un(p.base)),h('td',{class:'num'},brl(cents(p.total.gastoMedioMensal))),h('td',{class:'num'},brl(cents(p.total.unitMedio))+base(p.base)))):null))]),
    !r.length?h('p',{class:'empty'},'Nenhuma compra deste produto.'):null,
    h('div',{class:'actions'},h('div',{class:'left'}),op&&op.voltar?h('button',{type:'button',class:'btn',onclick:op.voltar},'Voltar'):h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostrar(per?-1:JAN.some(j=>j[0]===S.prodJanela)?S.prodJanela:30);mostraDlg(dlg);
  /* cartão com a medida no título ("por unidade"): a janela mostra o bloco dessa medida (as outras continuam acima e abaixo) */
  /* v95: aberto pelo quadro "Preços que mudaram" num item (o contra filé): ele vem aberto, à vista */
  if(per&&per.item)setTimeout(()=>{if(!dlg.open)return;const d=[...resumoJanela.querySelectorAll('.pr-item')].find(x=>{const s=x.querySelector('.pr-nome');return s&&s.textContent===per.item});
    if(d){d.open=true;const s=d.querySelector('summary');if(per.cmp&&s&&!d.querySelector('.pr-cmp'))s.after(h('p',{class:'note num pr-cmp'},per.cmp));try{d.scrollIntoView({block:'start'})}catch(_){}if(s)try{s.focus({preventScroll:true})}catch(_){}}},90);
  else if(per&&per.kk)setTimeout(()=>{const bs=[...resumoJanela.querySelectorAll('.prod-cc')],b=bs.find(x=>x.dataset.kk===per.kk);if(b&&bs.length>1&&dlg.open){const t=b.previousElementSibling&&b.previousElementSibling.tagName==='H3'?b.previousElementSibling:b;try{t.scrollIntoView({block:'start'})}catch(_){}}},60)}
/* Ajustes: tamanho padrão do produto ("Ovos: 30 unidades por cartela"), usado quando a nota não diz o tamanho */
function cardPadroes(){
  const pd=cfg().padroes||{},ks=Object.keys(pd).filter(k=>pd[k]&&pd[k].valor>0);
  const prod=h('input',{type:'text',maxLength:60,placeholder:'Produto (ex.: Ovos)','aria-label':'Produto',autocomplete:'off'}),qtd=h('input',{type:'text',inputMode:'decimal',placeholder:'Quantidade','aria-label':'Quantidade',autocomplete:'off'}),
    med=h('select',{'aria-label':'Medida'},[['un','unidades'],['kg','quilos'],['L','litros'],['m','metros']].map(([v,l])=>h('option',{value:v},l)));
  const nomeK=n=>String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
  return cardDobra('cfg-padroes',false,'Tamanho padrão do produto',ks.length+(ks.length===1?' produto':' produtos'),null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Quando a nota não diz o tamanho ("OVOS BRANCOS" sem "C/30"), o comparativo usa o que estiver aqui. Ex.: Ovos, 30, unidades.'),
    h('div',{class:'tags'},ks.length?ks.map(k=>h('span',{class:'tag'},(pd[k].nome||k)+': '+NF_QTD.format(pd[k].valor)+' '+({un:'un',kg:'kg',L:'L',m:'m'}[pd[k].base]||''),
      h('button',{type:'button','aria-label':'Remover '+(pd[k].nome||k),onclick:()=>tirarDosAjustes('"'+(pd[k].nome||k)+'" removido do tamanho padrão.',f=>{const p=Object.assign({},f.padroes||{});delete p[k];return Object.assign({},f,{padroes:p})},
        f=>(f.padroes||{})[k]?null:Object.assign({},f,{padroes:Object.assign({},f.padroes||{},{[k]:pd[k]})}))},'×'))):h('span',{class:'note'},'Nenhum produto.')),
    h('form',{class:'addline padroes-form',onsubmit(ev){ev.preventDefault();const n=nomeLimpo(prod.value),q=numBR(qtd.value);
      if(!n||!(q>0)||q>100000){toast('Informe o produto e uma quantidade maior que zero.');return}if(Object.keys(pd).length>=500){toast('Limite de 500 produtos.');return}
      saveConfig(f=>Object.assign({},f,{padroes:Object.assign({},f.padroes||{},{[nomeK(n)]:{valor:Math.round(q*1000)/1000,base:med.value,nome:cortar(n,60)}})}))}},prod,qtd,med,h('button',{class:'btn',type:'submit'},'Adicionar')))}

/* ================= previsão de caixa (v35) ================= */
/* faturas que vencem no mês M e o que ainda falta pagar de cada uma (compras feitas + programado − já pago).
   A previsão vai pela data do dinheiro: o saldo de hoje já tem os pagamentos com data até o fim deste mês (os deste mês com data futura entram como
   programados). Pagamento agendado para um mês seguinte sai no mês da data dele (pagosFaturaEm), então abate a fatura aqui */
function faturasVencem(M){const out=[];for(const mf of[addMes(M,-1),M])for(const k of cartoesDaFatura(mf))if(mesVencFatura(mf,k)===M){const r=resumoFatura(mf,k),
    pago=sum(r.pgs,x=>r.vals.get(x)||0),v=Math.max(0,r.tot+r.previsto-pago);
    if(v>0&&!(r.st&&r.st.txt==='Antes do início dos saldos'))out.push({k,mes:mf,valor:v,avista:Math.min(v,sum(r.feitas.filter(x=>!('planejado' in x)&&!x.grupo),x=>cents(x.valor)))})}
  return out}
/* pagamentos de fatura (de qualquer mês) com data no mês M, depois do mês de hoje: o dinheiro sai em M */
function pagosFaturaEm(M){const out=[],vist=new Set();if(M<=S.mesHoje)return out;
  for(const x of rows('movs'))if(x.tipo==='fatura'&&/^\d{4}-\d\d/.test(x.dataPago||'')&&x.dataPago.slice(0,7)===M){const ch=x.mes+'|'+x.cartao;if(vist.has(ch))continue;vist.add(ch);
    const r=resumoFatura(x.mes,x.cartao);for(const p of r.pgs)if((p.dataPago||'').slice(0,7)===M){const v=r.vals.get(p)||0;if(v>0)out.push({k:x.cartao,mes:x.mes,valor:v,avista:0,prog:p.dataPago})}}
  return out}
function dadosPrevisao(n){const H=S.mesHoje;if(S.mode==='cloud'&&!S.anosOk)return{falta:['anos']};
  const anos=[];for(let y=anoDe(addMes(H,-3));y<=anoDe(addMes(H,n));y++){anos.push(y);ensureYear(y)}
  const falta=faltando(anos.flatMap(y=>YEARLY.map(c=>keyOf(c,y))).concat(['movs']));if(falta.length)return{falta};
  const s=locais().length?saldosLocais(H):null;if(s&&s.falta)return{falta:s.falta};
  const E=rows('entradas'),G=rows('gastos'),C=rows('contas'),R=rows('reservas');
  /* salário pessoa por pessoa: no mês em que só um dos salários foi lançado, o do outro ainda entra pela média dele */
  const SAL=E.filter(e=>norm(e.tipo||'')==='salario'),sal=(m,q)=>sum(SAL.filter(e=>e.mes===m&&(q==null||(e.quem||'')===q)),e=>cents(e.valor));
  const quemSal=[...new Set(SAL.filter(e=>e.mes>=addMes(H,-3)&&e.mes<=H).map(e=>e.quem||''))],mediaQ={};
  for(const q of quemSal)mediaQ[q]=Previsao.media([0,1,2,3].map(i=>sal(addMes(H,-i),q)),3);
  const mediaSal=sum(quemSal,q=>mediaQ[q]);
  /* dia a dia: o que foi comprado em cada mês sem ser parcela (no crédito, pelo mês da compra) */
  const diaADia=m=>sum(G.filter(g=>!g.grupo&&(isCredito(g.forma)?mesDaData(g.data,g.mes):g.mes)===m),g=>cents(g.valor));
  const mediaVar=Previsao.media([1,2,3].map(i=>diaADia(addMes(H,-i))),3);
  const fixas=m=>C.filter(c=>c.mes===m&&!contaFolha(c));let base=null;for(let i=0;i<=3&&!base;i++)if(fixas(addMes(H,-i)).length)base=addMes(H,-i);
  const linhas=[];
  {/* resto do mês de hoje: o que ainda falta pagar (contas e faturas, inclusive atrasadas) */
    /* faturas pela data em que vencem (as que já venceram e as que vencem até o fim deste mês), para não contar de novo a que vence no mês seguinte */
    /* mesma regra do "a pagar" do topo: com locais, nada de antes do início deles (o saldo inicial já é depois de pagar);
       sem locais não há como registrar o pagamento, então a fatura que já venceu conta como paga (como no Início) */
    const janF=s?addMes(s.primeiro,-1):'',iniC=s?s.primeiro:addMes(H,-12);
    const fats=[];for(let i=12;i>=0;i--)fats.push(...faturasVencem(addMes(H,-i)).filter(f=>s?f.mes>=janF:!faturaVenceu(f.mes,f.k)));
    const pend=C.filter(c=>c.mes<=H&&c.mes>=iniC&&!contaFolha(c)&&!contaQuitada(c)),pv=s&&s.previsto?s.previsto:{entra:0,sai:0,itens:[]};
    linhas.push({mes:H,hoje:true,entradas:pv.entra,contas:sum(pend,contaValor),faturas:sum(fats,f=>f.valor),outros:pv.sai,variavel:0,
      det:{contas:pend.map(c=>({nome:c.nome+(c.mes<H?' · '+mesAbr(c.mes):''),valor:contaValor(c)})),fats,lanc:pv.itens.filter(x=>x.v<0).length,ent:pv.itens.filter(x=>x.v>0).length}})}
  for(let i=1;i<=n;i++){const M=addMes(H,i),entL=sum(E.filter(e=>e.mes===M),e=>cents(e.valor)),faltaSal=quemSal.filter(q=>mediaQ[q]>0&&!sal(M,q)),semSal=faltaSal.length>0,doMes=fixas(M);
    /* contas: as lançadas no mês e, nome por nome, as do mês-base que ainda não foram lançadas nele (respeitando o "repete até") */
    const nomes=new Set(doMes.map(c=>norm(c.nome||''))),repet=base?fixas(base).filter(c=>(!c.ate||c.ate>=M)&&!nomes.has(norm(c.nome||''))&&!contaCredito(c)):[],rep=repet.length>0;
    /* conta paga com data num mês seguinte (de qualquer mês): o dinheiro sai no mês da data do pagamento, que ainda não está no saldo de hoje */
    const pagasEm=C.filter(c=>c.pago&&!contaCredito(c)&&!contaFolha(c)&&/^\d{4}-\d\d/.test(c.dataPago||'')&&c.dataPago.slice(0,7)===M);
    const lista=doMes.filter(c=>!contaCredito(c)&&!c.pago).concat(repet,pagasEm);
    const fats=faturasVencem(M).concat(pagosFaturaEm(M)),lanc=G.filter(g=>!isCredito(g.forma)&&g.mes===M),outG=sum(lanc,g=>cents(g.valor)),avista=sum(fats,f=>f.avista);
    const res=R.filter(r=>r.mes===M&&cents(r.valor)),outros=outG+sum(res,r=>cents(r.valor));
    linhas.push({mes:M,entradas:entL+sum(faltaSal,q=>mediaQ[q]),entEst:semSal,faltaSal,entLanc:entL,contas:sum(lista,contaValor),contasEst:rep,faturas:sum(fats,f=>f.valor),outros,variavel:Math.max(0,mediaVar-avista-outG),
      /* a mesma conta pode estar como repetida (a deste mês, estimada) e como paga neste mês (a do mês anterior): o rótulo vem da parte da lista */
      det:{contas:lista.map((c,i)=>({nome:c.nome+(i>=lista.length-pagasEm.length?(c.mes!==M?' · '+mesAbr(c.mes):'')+' (paga em '+diaMes(c.dataPago)+')':repet.includes(c)?' (repetida)':c.pago?(c.mes!==M?' · '+mesAbr(c.mes):'')+' (paga em '+diaMes(c.dataPago)+')':''),valor:contaValor(c)})),fats,base:rep?base:null,repetidas:repet.length,lancadas:doMes.length,lanc:lanc.length,res:res.length}})}
  return{saldo:s?s.total.fim:0,semLocais:!s,mediaSal,mediaVar,linhas}}
function dlgPrevisaoMes(l,comMedia){const dlg=$('#dlg'),lin=(a,b,cls)=>h('div',{class:'vg-lin'+(cls?' '+cls:'')},h('span',null,a),h('b',{class:'num'},b));
  const sec=(t,v,corpo)=>h('section',{class:'vc-sec'},h('div',{class:'itens-cab'},h('span',{class:'lbl'},t),h('span',{class:'num vg-soma'},v)),corpo);
  const lst=L=>h('div',{class:'vg-dados prev-lst'},L.map(x=>lin(x[0],brl(x[1]))));
  if(!dlg.open){const k=chaveFoco(document.activeElement);if(k)dlg.addEventListener('close',()=>setTimeout(()=>voltarFoco(k),80),{once:true})}
  const sd=comMedia?l.saldoMedia:l.saldo;
  dlg.replaceChildren(h('div',{class:'folha ver-gasto ver-cartao ver-prev'},
    h('div',{class:'form-top'},h('span',{class:'alca','aria-hidden':'true'}),h('h2',{id:'dlg-title'},'Previsão de '+nomeMes(l.mes)),h('button',{type:'button',class:'fechar','aria-label':'Fechar',onclick:()=>dlg.close()},svgIco('fechar',20))),
    h('div',{class:'vg-valor'},h('span',null,l.hoje?'Saldo previsto no fim do mês':'Saldo previsto no fim de '+mesAbr(l.mes)),h('b',{class:'num'+(sd<0?' neg':'')},brl(sd)),h('small',null,comMedia?'com a média do dia a dia':'só com o que já é conhecido')),
    l.hoje?(l.entradas?sec('A receber até o fim do mês',brl(l.entradas),h('p',{class:'note'},l.det.ent+(l.det.ent===1?' entrada lançada':' entradas lançadas')+' com data depois de hoje: entra no saldo na data.')):null):sec('Entradas',brl(l.entradas),h('p',{class:'note'},l.entEst?(l.entLanc?'Já lançado: '+brl(l.entLanc)+'. '+(l.faltaSal.length>1||!l.faltaSal[0]?'O salário ainda não foi lançado neste mês':'O salário de '+l.faltaSal[0]+' ainda não foi lançado neste mês')+': somei a média dos últimos salários.':'Ainda não lançadas: usei a média dos últimos salários.'):l.entradas?'Entradas já lançadas neste mês.':'Nenhuma entrada lançada e nenhum salário nos últimos meses para servir de base.')),
    sec(l.hoje?'Contas fixas ainda a pagar':'Contas fixas',brl(l.contas),[l.det.contas.length?lst(l.det.contas.map(c=>[c.nome,c.valor])):h('p',{class:'note'},'Nenhuma.'),
      l.contasEst?h('p',{class:'note'},(l.det.lancadas?'Contas que ainda não foram lançadas neste mês: repeti as de ':'Este mês ainda não tem contas lançadas: repeti as de ')+nomeMes(l.det.base)+' (as do cartão entram quando forem lançadas).'):null]),
    sec(l.hoje?'Faturas ainda a pagar':'Faturas que vencem no mês',brl(l.faturas),[l.det.fats.length?lst(l.det.fats.map(f=>[nomeDoCartao(f.k)+' · fatura de '+mesAbr(f.mes)+(f.prog?' (pagamento programado para '+diaMes(f.prog)+')':''),f.valor])):h('p',{class:'note'},'Nenhuma compra lançada para faturas deste mês.'),
      l.hoje?null:h('p',{class:'note'},'Só o que já está lançado: compras feitas, parcelas e contas fixas no cartão.')]),
    l.outros?(l.hoje?sec('Programado para sair',brl(l.outros),h('p',{class:'note'},l.det.lanc+(l.det.lanc===1?' lançamento':' lançamentos')+' com data depois de hoje (gasto, conta paga ou aplicação): sai do saldo na data.'))
      :sec(l.det.res?'Gastos e aplicações já lançados':'Gastos já lançados no mês',brl(l.outros),h('p',{class:'note'},[l.det.lanc?l.det.lanc+(l.det.lanc===1?' gasto':' gastos'):'',l.det.res?l.det.res+(l.det.res===1?' aplicação ou resgate':' aplicações ou resgates'):''].filter(Boolean).join(' e ')+' com data neste mês.'))):null,
    l.hoje?null:sec('Dia a dia (média)',brl(l.variavel),h('p',{class:'note'},comMedia?'Média do que vocês gastaram fora de parcelas nos últimos meses, menos o que já está nas faturas acima.':'Não entra neste cenário. Toque em "Com a média do dia a dia" para contar.')),
    h('div',{class:'actions acoes-form'},h('button',{type:'button',class:'btn primary salvar',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg);dlg.scrollTop=0}
/* linha do saldo previsto, mês a mês (o primeiro ponto é hoje) */
function graficoPrevisao(pr,k){const pts=[{rot:'hoje',v:pr.inicio}].concat(pr.linhas.map(l=>({rot:mesAbr(l.mes),v:l[k]})));if(pts.length<3)return null;
  const W=320,H=120,px=8,pt=10,pb=10,vs=pts.map(p=>p.v),mn=Math.min(0,...vs),mx=Math.max(0,...vs),amp=mx-mn||1;
  const X=i=>px+i*(W-2*px)/(pts.length-1),Y=v=>pt+(mx-v)*(H-pt-pb)/amp,f=n=>Math.round(n*10)/10;
  const linha=pts.map((p,i)=>(i?'L':'M')+f(X(i))+' '+f(Y(p.v))).join(' '),y0=f(Y(0));
  const menor=pts.reduce((a,p)=>p.v<a.v?p:a),ult=pts[pts.length-1];
  const el=h('div',{class:'prev-graf',role:'img','aria-label':'Saldo previsto de hoje a '+ult.rot+': começa em '+brl(pts[0].v)+' e termina em '+brl(ult.v)+'; o menor é '+brl(menor.v)+' ('+menor.rot+').'});
  const NS='http://www.w3.org/2000/svg',sv=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,String(a[k]));return e};
  const svg=sv('svg',{viewBox:'0 0 '+W+' '+H,preserveAspectRatio:'none','aria-hidden':'true'});
  svg.append(sv('path',{class:'pg-area',d:linha+' L'+f(X(pts.length-1))+' '+y0+' L'+f(X(0))+' '+y0+' Z'}),sv('line',{class:'pg-zero',x1:0,x2:W,y1:y0,y2:y0}),sv('path',{class:'pg-linha',d:linha}),
    ...pts.map((p,i)=>sv('circle',{class:'pg-pt'+(p.v<0?' neg':''),cx:f(X(i)),cy:f(Y(p.v)),r:3})));el.append(svg);
  el.append(h('div',{class:'pg-eixo num'},h('span',null,'hoje'),h('span',null,pts[Math.floor((pts.length-1)/2)].rot),h('span',null,ult.rot)));return el}
function quadroPrevisao(){if(typeof Previsao==='undefined')return null;if(!rows('entradas').length&&!rows('contas').length&&!rows('gastos').length)return null;
  const n=S.prevN===12?12:6,comM=!!S.prevMedia,d=dadosPrevisao(n),titulo='Previsão de caixa';
  if(d.falta)return card(titulo,null,null,aguardando(d.falta,'os meses da previsão'));
  const pr=Previsao.projetar(d.saldo,d.linhas),k=comM?'saldoMedia':'saldo',info=comM?pr.media:pr.conhecido;
  const seg=(rot,ops,atual,fn)=>h('div',{class:'seg prev-seg',role:'group','aria-label':rot},ops.map(([v,t])=>h('button',{type:'button','aria-pressed':String(v===atual),onclick(){fn(v);render()}},t)));
  const aviso=info.negativo?h('p',{class:'prev-aviso neg'},'Em '+nomeMes(info.negativo)+' o saldo previsto fica negativo'+(info.menor&&info.menor.mes!==info.negativo?' (o menor é '+brl(info.menor.valor)+' em '+mesAbr(info.menor.mes)+')':'')+'.')
    :info.menor?h('p',{class:'prev-aviso'},'O saldo previsto não fica negativo. O menor é '+brl(info.menor.valor)+', em '+mesAbr(info.menor.mes)+'.'):null;
  return cardDobra('previsao',true,titulo,null,null,
    h('div',{class:'prev-ctl'},seg('Cenário',[[false,'Só o conhecido'],[true,'Com a média do dia a dia']],comM,v=>{S.prevMedia=v}),seg('Quantos meses',[[6,'6 meses'],[12,'12 meses']],n,v=>{S.prevN=v})),
    graficoPrevisao(pr,k),
    h('p',{class:'note num prev-ini'},d.semLocais?'Sem locais cadastrados: a conta começa em R$ 0,00 e mostra só o resultado acumulado.':'Hoje nos locais: '+brl(d.saldo)),aviso,
    h('div',{class:'prev-lista'},pr.linhas.map(l=>{const sai=l.saidas+(comM?l.variavel:0);
      return h('button',{type:'button',class:'prev-lin',onclick:()=>dlgPrevisaoMes(l,comM),title:'Ver a previsão de '+nomeMes(l.mes)},
        h('span',{class:'pl-m'},h('b',null,mesAbr(l.mes)),l.hoje?h('small',null,'resto do mês'):null),
        h('span',{class:'pl-d num'},l.hoje?[l.entradas?h('span',{class:'pos'},'a receber '+brl(l.entradas)):null,h('span',null,'a pagar '+brl(sai))]:[h('span',{class:'pos'},h('span',{class:'nw'},'+ '+brl(l.entradas)),l.entEst?h('small',null,' média'):null),h('span',null,h('span',{class:'nw'},'− '+brl(sai)),l.contasEst?h('small',null,' repetidas'):null)]),
        h('span',{class:'pl-s num'+(l[k]<0?' neg':'')},brl(l[k]),h('small',{class:'so-tela'},'ver ›')))})),
    comoCalc('Começa no dinheiro que está hoje nos locais. Em cada mês soma as entradas (as já lançadas; sem lançamento, a média dos últimos salários) e tira as contas fixas (as lançadas; sem lançamento, repete as do último mês) e as faturas que vencem no mês (só o que já está lançado: compras, parcelas e contas no cartão). ',
      '"Com a média do dia a dia" tira também a média do que foi gasto fora de parcelas nos últimos três meses'+(d.mediaVar?' ('+brl(d.mediaVar)+' por mês)':'')+'. É uma estimativa: serve para ver a tendência, não o centavo.'))}

/* ================= relatório do ano e planilha (v35) ================= */
const RE_IR=[['Saúde',/saude|medic|dentist|odonto|hospital|psicolog|fisioter|exame|consulta|clinica/],['Educação',/faculdade|escola|educa|mensalidade|colegio|universid|creche|curso/],['Doações, dízimos e ofertas',/doac|dizimo|oferta/],['Previdência',/previd|pgbl|vgbl/]];
function anosComDados(){const a=new Set(S.mode==='cloud'?[...(S.anos||[])]:[]);for(const k in S.store){const x=k.match(/:(\d{4})$/);if(x&&(S.store[k]||[]).length)a.add(Number(x[1]))}a.add(anoDe(S.mesHoje));return[...a].sort((x,y)=>y-x)}
function dadosAno(ano){const ms=Array.from({length:12},(_,i)=>ano+'-'+pad(i+1)),E=[],G=[],C=[],R=[],meses=[],tot={entradas:0,gastos:0,contas:0,reservas:0,resultado:0};
  for(const m of ms){const c=calc(m);E.push(...c.E);G.push(...c.G);C.push(...c.C.filter(x=>typeof contaSaiu==='function'?contaSaiu(x):contaQuitada(x)&&contaCobrada(x)));R.push(...c.R);
    meses.push({mes:m,entradas:c.entradas,gastos:c.gastos,contas:c.contasPagas,reservas:c.reservas,resultado:c.restante});
    tot.entradas+=c.entradas;tot.gastos+=c.gastos;tot.contas+=c.contasPagas;tot.reservas+=c.reservas;tot.resultado+=c.restante}
  const mz=(L,grupo,valor,mes)=>Planilha.matriz(L.map(x=>({grupo:grupo(x),mes:mes?mes(x):x.mes,valor:valor(x)})),ano);
  const ir=RE_IR.map(([nome,re])=>{const itens=[];
      for(const g of G)if(re.test(norm((g.categoria||'')+' '+(g.descricao||''))))itens.push({data:g.data,nome:g.descricao||g.categoria,valor:cents(g.valor)});
      for(const c of C)if(re.test(norm((c.nome||'')+' '+catDaConta(c))))itens.push({data:c.dataPago||dataItem(c),nome:c.nome,valor:contaValor(c)});
      for(const r of R)if(re.test(norm((r.tipo||'')+' '+(r.nome||'')))&&cents(r.valor)>0)itens.push({data:r.data,nome:r.nome,valor:cents(r.valor)});
      return{nome,itens:itens.sort((a,b)=>(a.data||'').localeCompare(b.data||'')),total:sum(itens,x=>x.valor)}}).filter(x=>x.itens.length);
  return{ano,meses,tot,E,G,C,R,ir,tipos:mz(E.filter(x=>!entradaAReceber(x)),x=>x.tipo||'Outros',x=>cents(x.valor)),salarios:mz(E.filter(x=>!entradaAReceber(x)&&norm(x.tipo||'')==='salario'),x=>x.quem||'Sem pessoa',x=>cents(x.valor)),
    cats:mz(comContas(G,C),x=>x.categoria||'Outros',x=>cents(x.valor),mesVisto),fixas:mz(C,x=>nomeLimpo(x.nome)||'Sem nome',contaValor)}}
const MES3=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function csvLancamentos(d){const L=[['Tipo','Data','Mês','Descrição','Categoria ou tipo','Forma de pagamento','Cartão','Local','Quem','Parcela','Marcador','Valor','Situação','Parte']],dt=x=>x?dataBR(x):'';
  for(const e of d.E)L.push(['Entrada',dt(e.data),e.mes,e.descricao||e.tipo||'',e.tipo||'','','',localNome(e.local)||'',e.quem||'','',e.marcador||'',cents(e.valor)/100,entradaAReceber(e)?'a receber':'',e.marcador&&e.parte||'']);
  for(const g of d.G){const cr=isCredito(g.forma);L.push(['Gasto',dt(g.data),mesVisto(g),g.descricao||'',g.categoria||'',g.forma||'',g.cartao||'',cr?'':localNome(g.local)||'',g.quem||'',g.parcelas>1&&g.parcela?g.parcela+'/'+g.parcelas:'',g.marcador||'',-cents(g.valor)/100,cr?'fatura de '+mesAbr(g.mes):'',g.marcador&&g.parte||''])}
  for(const c of d.C)L.push(['Conta fixa',dt(c.dataPago||dataItem(c)),c.mes,c.nome||'',catDaConta(c),c.forma||'',c.cartao||'',contaCredito(c)?'':localNome(c.local)||'',c.quem||'','',c.marcador||'',-contaValor(c)/100,contaCredito(c)?'no cartão':'paga',c.marcador&&c.parte||'']);
  for(const r of d.R)L.push(['Reserva',dt(r.data),r.mes,r.nome||'',r.tipo||'','','',localNome(r.local)||'',r.quem||'','','',-cents(r.valor)/100,cents(r.valor)<0?'resgate':'aporte','']);
  const cab=L.shift();L.sort((a,b)=>a[2].localeCompare(b[2])||a[1].split('/').reverse().join('').localeCompare(b[1].split('/').reverse().join('')));return Planilha.csv([cab].concat(L))}
function csvResumo(d){const L=[['Finanças da casa: resumo de '+d.ano],[],['Mês','Entradas','Gastos','Contas fixas','Reservas','Resultado']],r=c=>c/100;
  for(const m of d.meses)L.push([MES3[Number(m.mes.slice(5))-1]+'/'+String(d.ano).slice(2),r(m.entradas),r(m.gastos),r(m.contas),r(m.reservas),r(m.resultado)]);
  L.push(['Total',r(d.tot.entradas),r(d.tot.gastos),r(d.tot.contas),r(d.tot.reservas),r(d.tot.resultado)]);
  const bloco=(t,M)=>{if(!M.length)return;L.push([],[t].concat(MES3,['Total']));for(const x of M)L.push([x.grupo].concat(x.meses.map(r),[r(x.total)]))};
  bloco('Entradas por tipo',d.tipos);bloco('Salário por pessoa',d.salarios);bloco('Gastos e contas fixas por categoria',d.cats);bloco('Contas fixas (já somadas nas categorias acima)',d.fixas);
  for(const g of d.ir){L.push([],[g.nome,'Data','Valor']);for(const x of g.itens)L.push([x.nome,x.data?dataBR(x.data):'',r(x.valor)]);L.push(['Total','',r(g.total)])}
  return Planilha.csv(L)}
/* entrega o arquivo: no celular abre a folha de compartilhar (Salvar em Arquivos, Numbers, Excel); no computador, baixa */
async function entregarArquivo(nome,txt){const blob=new Blob([txt],{type:'text/csv;charset=utf-8'});
  try{const f=new File([blob],nome,{type:'text/csv'});if(navigator.canShare&&navigator.canShare({files:[f]})&&/iphone|ipad|android/i.test(navigator.userAgent)){await navigator.share({files:[f],title:nome});return}}catch(e){if(e&&e.name==='AbortError')return}
  const a=h('a',{href:URL.createObjectURL(blob),download:nome});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('Planilha '+nome+' baixada.')}
function dlgRelatorioAno(ano){ensureYear(ano);ensureYear(ano+1);ensureYear(ano-1);
  const falta=faltando([ano-1,ano,ano+1].flatMap(y=>YEARLY.map(c=>keyOf(c,y))).concat(['reservas']));if(falta.length||S.mode==='cloud'&&!S.anosOk){toast('Carregando os lançamentos de '+ano+'. Tente de novo em instantes.');return}
  const d=dadosAno(ano),dlg=$('#dlg'),td=(v,cls)=>h('td',{class:'num'+(cls?' '+cls:'')},brl(v).replace(/R\$\s?/,''));
  if(!dlg.open){const k=chaveFoco(document.activeElement);if(k)dlg.addEventListener('close',()=>setTimeout(()=>voltarFoco(k),80),{once:true})}
  const tab=(cab,linhas,pe)=>h('div',{class:'rel-rol'},h('table',{class:'rel-tab'},h('thead',null,h('tr',null,cab.map((c,i)=>h('th',{class:i?'num':null},c)))),h('tbody',null,linhas),pe?h('tfoot',null,pe):null));
  const lista=(t,M,vazio)=>h('section',{class:'vc-sec rel-sec'},h('div',{class:'itens-cab'},h('span',{class:'lbl'},t),M.length?h('span',{class:'num vg-soma'},brl(sum(M,x=>x.total))):null),
    M.length?h('div',{class:'vg-dados prev-lst'},M.map(x=>h('div',{class:'vg-lin'},h('span',null,x.grupo),h('b',{class:'num'},brl(x.total))))):h('p',{class:'note'},vazio));
  const folha=h('div',{class:'folha ver-gasto ver-cartao ver-rel'},
    h('div',{class:'form-top'},h('span',{class:'alca','aria-hidden':'true'}),h('h2',{id:'dlg-title'},'Relatório de '+ano),h('button',{type:'button',class:'fechar','aria-label':'Fechar',onclick:()=>dlg.close()},svgIco('fechar',20))),
    h('div',{class:'vg-valor'},h('span',null,'Resultado do ano (entradas − saídas)'),h('b',{class:'num'+(d.tot.resultado<0?' neg':'')},brl(d.tot.resultado))),
    h('div',{class:'vg-dados'},[['Entradas',d.tot.entradas],['Gastos',d.tot.gastos],['Contas fixas pagas',d.tot.contas],['Reservas e investimentos',d.tot.reservas]].map(([a,b])=>h('div',{class:'vg-lin'},h('span',null,a),h('b',{class:'num'},brl(b))))),
    h('section',{class:'vc-sec rel-sec'},h('div',{class:'itens-cab'},h('span',{class:'lbl'},'Mês a mês')),
      tab(['Mês','Entradas (R$)','Saídas (R$)','Resultado (R$)'],d.meses.map(m=>h('tr',null,h('td',null,MES3[Number(m.mes.slice(5))-1]),td(m.entradas),td(m.gastos+m.contas+m.reservas),td(m.resultado,m.resultado<0?'neg':''))),
        h('tr',null,h('td',null,'Total'),td(d.tot.entradas),td(d.tot.gastos+d.tot.contas+d.tot.reservas),td(d.tot.resultado,d.tot.resultado<0?'neg':'')))),
    lista('Entradas por tipo',d.tipos,'Nenhuma entrada no ano.'),d.salarios.length?lista('Salário por pessoa',d.salarios,''):null,
    lista('Gastos e contas fixas por categoria',d.cats,'Nenhum gasto no ano.'),lista('Contas fixas (já somadas nas categorias acima)',d.fixas,'Nenhuma conta fixa paga no ano.'),
    h('section',{class:'vc-sec rel-sec'},h('div',{class:'itens-cab'},h('span',{class:'lbl'},'Para conferir na declaração do imposto de renda')),
      d.ir.length?d.ir.map(g=>h('details',{class:'rel-ir'},h('summary',null,h('span',null,g.nome+' ('+g.itens.length+')'),h('b',{class:'num'},brl(g.total))),
        h('div',{class:'vg-dados prev-lst'},g.itens.map(x=>h('div',{class:'vg-lin'},h('span',null,(x.data?diaMes(x.data)+' · ':'')+x.nome),h('b',{class:'num'},brl(x.valor))))))):h('p',{class:'note'},'Nada lançado em saúde, educação, doações ou previdência neste ano.'),
      h('p',{class:'note'},'O app só separa e soma pelo nome da categoria ou do lançamento. O que pode ser declarado e deduzido depende das regras da Receita e dos comprovantes: confira com quem faz a sua declaração.')),
    h('div',{class:'actions acoes-form no-print'},h('div',{class:'vg-sec'},
        h('button',{type:'button',class:'btn',onclick:()=>entregarArquivo('financas-'+ano+'-lancamentos.csv',csvLancamentos(d))},'Planilha: lançamentos'),
        h('button',{type:'button',class:'btn',onclick:()=>entregarArquivo('financas-'+ano+'-resumo.csv',csvResumo(d))},'Planilha: resumo')),
      h('button',{type:'button',class:'btn primary salvar',onclick:()=>imprimirFolha(folha,'Relatório de '+ano)},'Salvar em PDF ou imprimir')));
  dlg.replaceChildren(folha);mostraDlg(dlg);dlg.scrollTop=0}
function quadroRelatorio(){if(typeof Planilha==='undefined')return null;const anos=anosComDados(),sel=h('select',{id:'rel-ano','aria-label':'Ano do relatório'},anos.map(a=>h('option',{value:a,selected:a===anoDe(S.mes)},String(a))));
  /* só abre o relatório (que tem PDF próprio): fora do PDF de Períodos */
  return(c=>{c.classList.add('so-tela');c.setAttribute('data-dobra','relatorio');return c})(card('Relatório do ano',null,null,h('p',{class:'note',style:'margin-bottom:8px'},'O ano inteiro em uma tela: mês a mês, entradas, categorias, contas fixas e o que interessa para o imposto de renda. Sai em PDF ou em planilha (Excel, Numbers, Google Planilhas).'),
    h('div',{class:'addline rel-abrir'},sel,h('button',{type:'button',class:'btn',onclick:()=>dlgRelatorioAno(Number(sel.value))},'Abrir relatório'))))}

/* ================= gasto por comércio (v41) ================= */
/* o comércio de um gasto: a descrição que a pessoa escreveu ou, sem ela, a loja da nota; gasto sem nenhum dos dois fica de fora */
/* v95: sem o "Parcela 4 de 10" que o importador põe no fim das parcelas seguintes */
const comercioDe=g=>{const d=String(g.descricao||g.nota&&g.nota.loja||'');
  /* v95: também o "03/10" da parcela importada, quando é parcela (a mesma conta de nParc: "UBER 05/12" numa compra de 05/12 é a data) */
  return nomeLimpo(/\s+parc(ela)?\.?\s*\d{1,2}\s*(\/|de)\s*\d{1,2}\s*$/i.test(d)||g.descricao&&(Number(g.parcela)>0||g.importado&&isCredito(g.forma))&&parcelaNaDesc(d,g.data)?d.replace(/\s+(parc(ela)?\.?\s*)?\d{1,2}\s*(\/|de)\s*\d{1,2}\s*$/i,''):d)};
/* v95: soltas = parcelas de compra sem a 1ª parcela no app (importada da fatura a partir da 3/10): cada uma é uma linha, no mês dela
   (a data é o mesmo dia da compra nesse mês); as demais parcelas de um grupo viram uma compra só, como antes */
const dataNoMes=(d,m)=>{if(!/^\d{4}-\d\d$/.test(m||''))return d||'';const fim=addDias(addMes(m,1)+'-01',-1),x=m+'-'+(/^\d{4}-\d\d-\d\d$/.test(d||'')?d.slice(8):'01');return x>fim?fim:x};
/* v97: comércio é onde se compra. A regra vai pela categoria do gasto, sem depender do ajuste "categorias com itens" (que só decide se o
   formulário mostra os itens):
   - gasto com nota fiscal ou com itens é compra, em qualquer categoria;
   - categoria de pagamento ou de serviço fica fora: dízimo e doação, mensalidade (escola, faculdade, curso), conta de consumo, aluguel,
     imposto, tarifa, assinatura, transporte, saúde, veterinário, diarista, lazer e viagem (a descrição ali diz "para quem", "qual" ou
     "o que foi", não onde se comprou);
   - categoria de compra (mercado, farmácia, roupa, casa, presentes…), posto, restaurante, lanche, estacionamento e oficina entram;
   - "Outros" e categoria criada pela pessoa (sem perfil) entram quando o gasto tem descrição: é o nome do comércio que ela escreveu ao
     lançar. Ficam fora a linha trazida do extrato que não é do cartão (Pix e transferência), a que é tarifa (IOF, anuidade, juros…) e a
     descrição que começa dizendo que é pagamento ("Pix para…", "Pagamento…", "Boleto…", "Empréstimo…").
   O que fica fora aparece no quadro "Pagamentos e serviços" */
const ROT_LUGAR=new Set(['Onde comprou','Posto','Onde foi','Oficina ou serviço','Oficina ou loja']);
const RE_MENSALIDADE=/escola|faculdade|curso|educa|mensalidade/,RE_TARIFA=/\b(iof|anuidade|juros|encargos?|tarifas?|multa|seguro|estorno|saque|rotativo)\b/,
  /* descrição que já diz que é pagamento, não o nome de um comércio */
  RE_DESC_PAGTO=/^(pix|ted|doc|transf\w*|pagamento|pagto|pgto|boleto|mensalidade|emprestimo|fatura|deposito|parcela)\b/;
/* 'lugar' (a descrição é onde se comprou), 'pagamento' (para quem, qual, o que foi) ou 'livre' (sem perfil: Outros e categoria própria) */
const tipoCategoria=cat=>{const n=norm(cat||'');if(RE_MENSALIDADE.test(n))return'pagamento';if(RE_COM_ITENS.test(n))return'lugar';
  const p=PERFIS_DESC.find(x=>x[0].test(n));return!p?'livre':ROT_LUGAR.has(p[1])?'lugar':'pagamento'};
const compraEmComercio=g=>{if(g.nota&&(g.nota.loja||g.nota.cnpj||g.nota.chave)||g.notaPend||Array.isArray(g.itens)&&g.itens.length)return true;
  const tp=tipoCategoria(g.categoria);if(tp!=='livre')return tp==='lugar';
  const d=nomeLimpo(String(g.descricao||''));const nd=norm(d);return!!d&&!(g.importado&&!isCredito(g.forma))&&!RE_TARIFA.test(nd)&&!RE_DESC_PAGTO.test(nd)};
const listaCompras=(G,soltas,nomeDe)=>{const out=[],grp=new Map();
  for(const g of G){const solta=!!(soltas&&soltas.has(g)),c={nome:nomeDe(g),valor:cents(g.valor),data:solta?dataNoMes(g.data,mesVisto(g)):g.data||'',mes:mesVisto(g),ref:g};
    if(!solta&&g.grupo&&(Number(g.parcelas)||0)>1){const o=grp.get(g.grupo);if(o){o.valor+=c.valor;if((g.parcela||0)<(o.ref.parcela||0)){o.ref=g;o.mes=c.mes;o.data=c.data;o.nome=c.nome}continue}grp.set(g.grupo,c)}
    out.push(c)}
  return out};
const comprasComercio=(G,soltas)=>{const dentro=[],fora=[];for(const g of G)(compraEmComercio(g)?dentro:fora).push(g);
  /* fora.n conta compras (a parcelada uma vez só), como os cartões do quadro de pagamentos */
  const out=listaCompras(dentro,soltas,comercioDe);out.fora={n:listaCompras(fora,soltas,nomePagamento).length,total:sum(fora,g=>cents(g.valor))};return out};
/* v97: o que não é compra em comércio aparece no quadro "Pagamentos e serviços", agrupado pelo que a pessoa escreveu no gasto ("Igreja",
   "Faculdade", "Netflix"); sem descrição, pela categoria. Nada fica de fora: comércios + pagamentos = as compras do período */
const nomePagamento=g=>{const d=comercioDe(g);return d&&Comercio.chave(d)?d:(nomeLimpo(String(g.categoria||''))||'Sem categoria')};
const comprasPagamento=(G,soltas)=>listaCompras(G.filter(g=>!compraEmComercio(g)),soltas,nomePagamento);
const formaDe=g=>String(g.forma||'').trim()||'Sem forma';
/* v95: compra parcelada conta inteira, pela data da compra (a 1ª parcela no período), como em "Gasto por produto": entram todas as parcelas
   dela; parcela de compra feita antes do período fica fora. Parcela ainda não carregada: o ano dela é pedido e a tela se refaz */
/* importado antigo, sem grupo, com a parcela só na descrição ("LOJA 03/10"): também é uma parcela solta */
const semGrupoParc=g=>!g.grupo&&nParc(g)>1;
/* v95: parcelas de uma compra sem a 1ª parcela no app: o ano da 1ª já chegou? (pede o ano; sem ele, "não achei" seria "não existe") */
function anoP1Chegou(L){const k=Math.min.apply(null,L.map(x=>Number(x.parcela)||1)),pk=L.find(x=>(Number(x.parcela)||1)===k);
  if(!(k>1&&pk&&/^\d{4}-\d\d$/.test(pk.mes||'')))return true;const y=anoDe(addMes(pk.mes,1-k));ensureYear(y);return !faltando(YEARLY.map(c=>keyOf(c,y))).length}
/* v96: parcela de compra sem a 1ª no app que ainda vai chegar (o dia dela no mês é depois de hoje) não é compra feita: fica fora do quadro
   (em meses, semana e dias), do painel do Resumo e da janela do comércio, pela mesma regra */
const soltaFutura=(g,hj)=>dataNoMes(g.data,mesVisto(g))>(hj||hoje());
function comprasInteiras(G){const hj=hoje(),out=[],no=new Set(G),vistos=new Set(),par=g=>!!(g.grupo&&(Number(g.parcelas)||0)>1);out.soltas=new Set();out.carregando=false;
  if(!G.some(par)){for(const g of G){if(semGrupoParc(g)){if(soltaFutura(g,hj))continue;out.soltas.add(g)}out.push(g)}return out}
  /* as parcelas de cada compra, juntadas uma vez só (não a cada compra) */
  const grp=new Map();for(const x of rows('gastos'))if(par(x)){const l=grp.get(x.grupo);if(l)l.push(x);else grp.set(x.grupo,[x])}
  for(const g of G){if(!par(g)){if(semGrupoParc(g)){if(soltaFutura(g,hj))continue;out.soltas.add(g)}out.push(g);continue}if(vistos.has(g.grupo))continue;vistos.add(g.grupo);
    const n=Number(g.parcelas)||0,L=grp.get(g.grupo)||[g],p1=L.find(x=>Number(x.parcela)===1);
    /* sem a 1ª parcela: primeiro o ano dela precisa estar baixado (senão "não achei" seria "não existe"); baixado e sem ela
       (importada da fatura a partir da 3/10, por exemplo), entram só as parcelas do período, cada uma no mês dela */
    if(!p1){if(!anoP1Chegou(L)){out.carregando=true;continue}
      for(const x of L)if(no.has(x)&&!soltaFutura(x,hj)){out.push(x);out.soltas.add(x)}continue}
    if(!no.has(p1))continue;
    if(L.length<n&&/^\d{4}-\d\d$/.test(p1.mes||'')){const anos=[];for(let y=anoDe(p1.mes);y<=anoDe(addMes(p1.mes,n-1));y++){ensureYear(y);anos.push(y)}
      if(faltando(anos.flatMap(y=>YEARLY.map(c=>keyOf(c,y)))).length)out.carregando=true}
    for(const x of L)out.push(x)}
  return out}
/* parcelas de compras sem a 1ª parcela entre as linhas dadas; com o ano da 1ª ainda chegando, a compra fica junta (como antes) até ele chegar */
function parcelasSoltas(G){const grp=new Map(),out=new Set();out.carregando=false;for(const g of G){if(semGrupoParc(g)){out.add(g);continue}if(g.grupo&&(Number(g.parcelas)||0)>1){const l=grp.get(g.grupo);if(l)l.push(g);else grp.set(g.grupo,[g])}}
  grp.forEach(l=>{if(l.some(x=>Number(x.parcela)===1))return;if(!anoP1Chegou(l)){out.carregando=true;return}l.forEach(x=>out.add(x))});return out}
/* v95: as compras de um período para os comércios (quadro e painel do Resumo). Na semana, em dias e em datas o período só traz a 1ª parcela
   de cada compra (dadosPeriodo); as parcelas soltas entram pela data delas no mês (dataNoMes), como entram nos meses */
function comprasDoPeriodo(P,G){let L=G;
  if(P&&P.semana){const ja=new Set(G),todas=rows('gastos'),sol=parcelasSoltas(todas),hj=hoje();
    const extra=todas.filter(g=>!ja.has(g)&&sol.has(g)&&(d=>d>=P.ini&&d<=P.fim&&d<=hj)(dataNoMes(g.data,mesVisto(g))));
    if(extra.length)L=G.concat(extra);if(sol.carregando){const r=comprasInteiras(L);r.carregando=true;return r}}
  return comprasInteiras(L)}
const cfgComercios=()=>{const c=cfg().comercios||{};return{apelidos:c.apelidos&&typeof c.apelidos==='object'?c.apelidos:{},diferentes:Array.isArray(c.diferentes)?c.diferentes:[]}};
const salvarComercios=fn=>saveConfig(f=>{const c=f.comercios||{},novo=fn({apelidos:Object.assign({},c.apelidos||{}),diferentes:(c.diferentes||[]).slice()});return Object.assign({},f,{comercios:novo})});
function juntarComercios(de,para){return salvarComercios(c=>{/* quem apontava para "de" passa a apontar para "para" */for(const k in c.apelidos)if(c.apelidos[k]===de)c.apelidos[k]=para;c.apelidos[de]=para;delete c.apelidos[para];return c})}
function quadroComercios(P){if(typeof Comercio==='undefined')return null;const D=dadosPeriodo(P);
  const GI=comprasDoPeriodo(P,D.G);if(!GI.length)return GI.carregando?linhaQuadro(cardDobra('comercios',false,'Gasto por comércio',null,null,h('p',{class:'empty'},'Ainda chegando compras de outros anos.')),'Ainda chegando compras de outros anos'):null;const parcelada=GI.some(g=>g.grupo&&(Number(g.parcelas)||0)>1&&!GI.soltas.has(g)&&compraEmComercio(g));
  const cc=cfgComercios(),CC=comprasComercio(GI,GI.soltas),r=Comercio.agrupar(CC,cc.apelidos),L=r.lista;if(!L.length)return null;
  const tot=sum(L,x=>x.total),sug=Comercio.sugestoes(L,cc.diferentes),todos=!!S.comTodos,MAX=15;
  return linhaQuadro(cardDobra('comercios',false,'Gasto por comércio',brl(tot),null,
    h('p',{class:'note'},L.length+(L.length===1?' comércio':' comércios')+' no período, pelo nome que você deu ao gasto ou, sem ele, pela loja da nota.',h('span',{class:'so-tela'},' Toque num deles para ver as compras do período; lá dentro, "Mês a mês e produtos".'),''+(r.semNome?' '+r.semNome+(r.semNome===1?' gasto sem descrição ficou':' gastos sem descrição ficaram')+' de fora ('+brl(r.semNomeTotal)+').':'')+(CC.fora.n?' Pagamentos e serviços (dízimo, mensalidade, conta, assinatura, transporte, lazer…) não são comércio: ficam no quadro "Pagamentos e serviços", logo abaixo ('+CC.fora.n+(CC.fora.n===1?' gasto, ':' gastos, ')+brl(CC.fora.total)+').':'')+(parcelada?' Compra parcelada conta inteira na data da compra, como em Gasto por produto.':'')+(GI.carregando?' Ainda chegando compras de outros anos: o total pode mudar.':'')),
    sug.map(s=>h('div',{class:'banner aviso com-sug so-tela',role:'status'},h('span',null,'"'+s.nomeA+'" e "'+s.nomeB+'" são o mesmo lugar?'),
      h('span',{class:'com-sug-bts'},h('button',{type:'button',class:'btn small',onclick:()=>juntarComercios(s.b,s.a).then(ok=>{if(ok)toast('Juntei "'+s.nomeB+'" com "'+s.nomeA+'".')})},'Sim, juntar'),
        h('button',{type:'button',class:'btn small ghost',onclick:()=>salvarComercios(c=>{if(!c.diferentes.includes(s.par))c.diferentes.push(s.par);c.diferentes=c.diferentes.slice(-500);return c})},'Não, são diferentes')))),
    /* v95: na tela, um cartão por comércio (como as seções de produtos); tocar mostra as compras dele no período. O PDF leva a lista de sempre, com todos */
    caixaComercios(L,tot,MAX),
    h('div',{class:'evo-lista so-print'},L.map(x=>h('div',{class:'evo-lin com-lin'},
      h('span',{class:'evo-n'},h('b',null,x.nome),h('small',{class:'num'},x.n+(x.n===1?' compra':' compras')+(x.n>1?' · média '+brl(x.medio):'')+(x.ultima?' · última '+diaMes(x.ultima):'')+(x.chaves.length>1?' · '+x.chaves.length+' nomes juntos':''))),
      h('span',{class:'evo-v num'},h('b',null,brl(x.total)),h('small',null,pct(x.total,tot))))))),'Onde você mais comprou no período')}
/* v95: cartões dos comércios do período. Tocar num deles abre, no mesmo lugar, as compras feitas lá no período (cada uma abre o gasto);
   "Mês a mês e produtos" leva à janela do comércio em todos os meses. S.comSel lembra o comércio aberto durante a sessão */
/* v95: nome de nota em maiúsculas ("SUPERMERCADO") num cartão estreito: pontos de hifenação (hífen suave) nas sílabas das palavras longas,
   para quebrar "SUPER-MERCADO" e não "SUPERMERCAD/O". Vogal-consoante-vogal quebra antes da consoante; duas consoantes quebram entre elas,
   menos quando a segunda é L, R ou H ("FRU", "CHA"), que vão juntas para a linha de baixo */
function hifenar(t){const V=/[AEIOUÁÉÍÓÚÂÊÔÃÕÀaeiouáéíóúâêôãõà]/,C=/[B-DF-HJ-NP-TV-Zb-df-hj-np-tv-zÇç]/;
  return String(t).split(' ').map(w=>{if(w.length<9||!/^[A-Za-zÀ-ÿ]+$/.test(w))return w;const q=[];
    for(let i=2;i<=w.length-3;i++){const a=w[i-1],b=w[i],c=w[i+1];
      if(V.test(a)&&C.test(b)&&V.test(c))q.push(i);
      else if(C.test(a)&&C.test(b)&&V.test(c)&&i>=3&&V.test(w[i-2]))q.push(/[LRHlrh]/.test(b)?i-1:i)}
    const ps=[...new Set(q)].filter(i=>i>=3&&w.length-i>=3).sort((x,y)=>x-y);let o='',k=0;for(const i of ps){o+=w.slice(k,i)+'\u00AD';k=i}return o+w.slice(k)}).join(' ')}
function caixaComercios(L,tot,MAX,o){/* v97: o = textos e estado do quadro "Pagamentos e serviços"; sem ele, é o de comércios */
  const pg=!!o,KS=pg?'pagSel':'comSel',KT=pg?'pagTodos':'comTodos',um=pg?'pagamento':'compra',varios=pg?'pagamentos':'compras',
    box=h('div',{class:'com-box so-tela'+(pg?' pag-box':'')}),bola=()=>h('span',{class:'icq ct '+(pg?'ct-verde':'ct-ciano'),'aria-hidden':'true'},svgIco(pg?'recibo':'carrinho',20));
  const dado=(r,v)=>h('span',{class:'pc-dado'},h('small',null,r),h('b',{class:'num'},v)),plural=(n,a,b)=>n+(n===1?' '+a:' '+b);
  const det=x=>[x.n>1?'média '+brl(x.medio):null,x.ultima?(pg?'último ':'última ')+diaMes(x.ultima):null,x.chaves.length>1?x.chaves.length+' nomes juntos':null].filter(Boolean).join(' · ');
  const foco=el=>{if(el){try{el.focus({preventScroll:true})}catch(_){}}};
  const abrir=k=>{S[KS]=k;pintar();foco(box.querySelector('.com-voltar'));const s=box.closest('section');if(s&&s.getBoundingClientRect().top<0)box.scrollIntoView({block:'start'})};
  const voltar=()=>{const de=S[KS];S[KS]='';pintar();const c=[...box.querySelectorAll('.com-card')].find(e=>e.dataset.com===de);if(c){foco(c);c.scrollIntoView({block:'nearest'})}};
  /* uma compra: data, descrição (quando difere do comércio), tipo, forma, parcelas e itens; a parcelada aparece inteira, numa linha só */
  const linha=(c,x)=>{const g=c.ref,np=Number(g.parcelas)||0,ni=Array.isArray(g.itens)?g.itens.filter(i=>i&&typeof i==='object').length:0,desc=nomeLimpo(g.descricao||'');
    /* parcelada: inteira (com a 1ª parcela), ainda carregando as outras, ou só a parcela (compra sem a 1ª, importada da fatura) */
    const noApp=np>1&&Number(g.parcela)===1&&totalCompra(g)==null?rows('gastos').filter(z=>z.grupo===g.grupo).length:0,
      anosP=noApp&&/^\d{4}-\d\d$/.test(g.mes||'')?[...new Set(Array.from({length:np},(_,i)=>anoDe(addMes(g.mes,i))))]:[],carregando=anosP.length&&faltando(anosP.flatMap(y=>YEARLY.map(c=>keyOf(c,y)))).length;
    const parc=np>1?(Number(g.parcela)===1?(noApp?(carregando?np+'x (carregando as parcelas)':np+'x ('+noApp+' de '+np+' parcelas no app)'):np+'x (compra inteira)'):'parcela '+(Number(g.parcela)||'?')+' de '+np):null;
    return h('button',{type:'button',class:'com-compra',onclick:()=>verGasto(g),title:pg?'Ver este pagamento':'Ver esta compra'},
      h('span',{class:'cc-n'},h('b',{class:'num'},c.data?dataBR(c.data):'Sem data'),
        h('small',null,[desc&&desc!==x.nome?desc:null,g.categoria||null,g.forma||null,parc,ni?plural(ni,'item','itens'):null].filter(Boolean).join(' · '))),
      h('b',{class:'num cc-v'},brl(c.valor)))};
  const pintar=()=>{const x=S[KS]?L.find(z=>z.chave===S[KS]):null;
    if(x){const cs=x.compras.slice().sort((a,b)=>(b.data||'').localeCompare(a.data||''));
      box.replaceChildren(h('div',{class:'sec-aberta com-aberta'},h('button',{type:'button',class:'btn small ghost sec-voltar com-voltar',onclick:voltar},svgIco('esq',16),pg?' Todos os pagamentos':' Todos os comércios'),
        h('div',{class:'sa-quadro'},h('div',{class:'sa-top'},bola(),h('span',{class:'sa-t'},h('small',null,hifenar(x.nome)),h('b',{class:'num'},brl(x.total)))),
          h('div',{class:'sa-dados num com-dados'},dado(pg?'Vezes':'Compras',String(x.n)),dado('Média',brl(x.medio)),dado('Do total',pct(x.total,tot))))),
        h('div',{class:'com-compras',role:'list','aria-label':(pg?'Pagamentos de ':'Compras em ')+x.nome},cs.map(c=>h('div',{role:'listitem'},linha(c,x)))),
        pg?'':h('button',{type:'button',class:'btn small ghost com-mes',onclick:()=>dlgComercio(x.chave)},'Mês a mês e produtos ›'));return}
    const todos=!!S[KT];
    box.replaceChildren(h('div',{class:'sec-grade com-grade',role:'group','aria-label':pg?'Pagamentos e serviços':'Comércios'},L.map((x,i)=>h('button',{type:'button',class:'sec-card com-card'+(pg?' pag-card':'')+(!todos&&i>=MAX?' com-mais':''),'data-com':x.chave,onclick:()=>abrir(x.chave),title:(pg?'Ver os pagamentos de ':'Ver as compras em ')+x.nome,
        'aria-label':x.nome+', '+brl(x.total)+', '+pct(x.total,tot)+' do total, '+plural(x.n,um,varios)+(det(x)?', '+det(x):'')},
        h('span',{class:'sc-top'},bola(),h('small',{class:'num'},pct(x.total,tot))),h('span',{class:'sc-nome'},hifenar(x.nome)),h('b',{class:'sc-tot num'},brl(x.total)),
        h('span',{class:'sc-qtd num'},plural(x.n,um,varios)),det(x)?h('small',{class:'sc-det num'},det(x)):null))),
      /* v95: replaceChildren escreve "null" na tela: só o que existe */
      L.length>MAX?h('button',{type:'button',class:'btn small ghost com-todos',onclick(){const era=todos;S[KT]=!era;pintar();if(!era)foco(box.querySelectorAll('.com-card')[MAX]);else{const t=box.querySelector('.com-todos');foco(t);if(t)t.scrollIntoView({block:'nearest'})}}},todos?'Mostrar menos':'Ver todos ('+L.length+')'):'')};
  pintar();return box}
/* v97: quadro "Pagamentos e serviços" (aba Compras, logo depois de "Gasto por comércio"): tudo o que não é compra em comércio, em cartões
   como os dos comércios. No alto, a forma de pagamento filtra (Todos, Pix, Crédito, Débito…): "Pix" mostra só os Pix feitos.
   S.pagForma, S.pagSel e S.pagTodos valem durante a sessão. Não mexe em lançamento nem em categoria: é só uma visão */
function quadroPagamentos(P){if(typeof Comercio==='undefined')return null;const D=dadosPeriodo(P),GI=comprasDoPeriodo(P,D.G),F=GI.filter(g=>!compraEmComercio(g));if(!F.length)return null;
  const porForma={};for(const g of F){const k=formaDe(g);porForma[k]=(porForma[k]||0)+cents(g.valor)}
  const formas=Object.keys(porForma).sort((a,b)=>porForma[b]-porForma[a]||a.localeCompare(b,'pt-BR')),totTodos=sum(F,g=>cents(g.valor)),MAX=15;
  if(S.pagForma&&!formas.includes(S.pagForma)){S.pagForma='';S.pagSel=''}
  const nota=h('p',{class:'note pag-nota'}),pills=h('div',{class:'pills pag-formas so-tela',role:'group','aria-label':'Forma de pagamento'}),corpo=h('div',{class:'pag-corpo'}),imp=h('div',{class:'evo-lista so-print'});
  const sec=cardDobra('pagamentos',false,'Pagamentos e serviços',brl(totTodos),null,nota,formas.length>1?pills:null,corpo,imp);
  const pintar=()=>{const f=S.pagForma||'',Ff=f?F.filter(g=>formaDe(g)===f):F,L=Comercio.agrupar(listaCompras(Ff,GI.soltas,nomePagamento),{}).lista,tot=sum(L,x=>x.total);
    if(S.pagSel&&!L.some(x=>x.chave===S.pagSel))S.pagSel='';
    const tt=sec.querySelector('header .tot');if(tt)tt.textContent=brl(tot);
    nota.replaceChildren(L.length+(L.length===1?' destino':' destinos')+' '+noPeriodo(P)+': dízimo, mensalidade, conta, assinatura, transporte, lazer e outros gastos que não são compra em comércio, pelo que você escreveu no gasto ou, sem isso, pela categoria.',
      f?h('b',{class:'num'},' Mostrando só '+f+': '+brl(tot)+' de '+brl(totTodos)+'.'):'',h('span',{class:'so-tela'},' Toque num deles para ver cada pagamento.'),Ff.some(g=>g.grupo&&(Number(g.parcelas)||0)>1&&!GI.soltas.has(g))?' Pagamento parcelado conta inteiro na data em que foi feito, como nos comércios.':'',GI.carregando?' Ainda chegando compras de outros anos: o total pode mudar.':'');
    pills.replaceChildren(...[['','Todos',totTodos]].concat(formas.map(k=>[k,k,porForma[k]])).map(([v,l,q])=>h('button',{type:'button',class:'pill','data-forma':v,'aria-pressed':String(f===v),title:l+': '+brl(q),
      onclick(){S.pagForma=v;S.pagSel='';S.pagTodos=false;pintar();const b=pills.querySelector('[aria-pressed="true"]');if(b){try{b.focus({preventScroll:true})}catch(_){}}}},l)));
    corpo.replaceChildren(caixaComercios(L,tot,MAX,{pag:true}));
    imp.replaceChildren(...L.map(x=>h('div',{class:'evo-lin com-lin'},h('span',{class:'evo-n'},h('b',null,x.nome),h('small',{class:'num'},x.n+(x.n===1?' pagamento':' pagamentos')+(x.n>1?' · média '+brl(x.medio):'')+(x.ultima?' · último '+diaMes(x.ultima):''))),
      h('span',{class:'evo-v num'},h('b',null,brl(x.total)),h('small',null,pct(x.total,tot))))))};
  pintar();return linhaQuadro(sec,'Dízimo, mensalidades, contas, assinaturas e transporte')}
/* um comércio em todos os meses: totais, mês a mês, produtos comprados lá e as compras; juntar com outro nome ou separar */
function dlgComercio(k){const hj=hoje(),G1=rows('gastos').filter(g=>!saiDepois(g)),SG=parcelasSoltas(G1),
    /* v95: parcela de compra sem a 1ª no app conta no mês dela; as que ainda vão chegar ficam fora (soltaFutura, a mesma regra do quadro) */
    G0=G1.filter(g=>!(SG.has(g)&&soltaFutura(g,hj))),falta=anosTodos().length>0||SG.carregando,cc=cfgComercios(),R=Comercio.agrupar(comprasComercio(G0,SG),cc.apelidos),x=R.lista.find(z=>z.chave===k),dlg=$('#dlg');
  if(!x){toast('Não achei mais este comércio.');return}
  if(!dlg.open){const kf=chaveFoco(document.activeElement);if(kf)dlg.addEventListener('close',()=>setTimeout(()=>voltarFoco(kf),80),{once:true})}
  const lin=(a,b)=>h('div',{class:'vg-lin'},h('span',null,a),h('b',{class:'num'},b));
  const sec=(t,v,corpo)=>h('section',{class:'vc-sec'},h('div',{class:'itens-cab'},h('span',{class:'lbl'},t),v!=null?h('span',{class:'num vg-soma'},v):null),corpo);
  const M=Comercio.mensal(x.compras),rec=x.compras.slice().sort((a,b)=>(b.data||'').localeCompare(a.data||'')),outros=R.lista.filter(z=>z.chave!==k);
  /* produtos comprados neste comércio (só das compras com itens) */
  let prods=null;const comItens=comprasDe(x.compras.map(c=>c.ref),true);
  if(comItens.length){if(typeof Nota==='undefined'){modulo('nota').then(()=>{if(dlg.open&&dlg.querySelector('.ver-comercio'))dlgComercio(k)},()=>{});prods=h('p',{class:'note'},'Carregando os produtos…')}
    else{const rp=Nota.resumoProdutos(comItens,ajustesNota()),un=b=>b==='un'?' un':b==='kg'?' kg':b==='m'?' m':' L',base=b=>b==='un'?' a unidade':b==='kg'?' o quilo':b==='m'?' o metro':' o litro';
      prods=h('div',{class:'fat-lista'},rp.slice(0,15).map(p=>h('button',{type:'button',class:'fat-item com-prod',onclick:()=>dlgProduto(p.produto,null,{voltar:()=>dlgComercio(k)}),title:'Ver o produto'},h('span',{class:'fd num'},NF_QTD.format(p.qtd)+un(p.base)),
        h('span',{class:'ft'},p.produto,p.semMedida?null:h('small',{class:'num'},brl(cents(p.unitMedio))+base(p.base))),h('b',{class:'num'},brl(cents(p.gasto))))))}}
  const sel=outros.length?h('select',{id:'com-juntar','aria-label':'Juntar com'},h('option',{value:''},'Escolha o comércio'),outros.slice(0,200).map(z=>h('option',{value:z.chave},z.nome))):null;
  dlg.replaceChildren(h('div',{class:'folha ver-gasto ver-cartao ver-comercio'},
    h('div',{class:'form-top'},h('span',{class:'alca','aria-hidden':'true'}),h('h2',{id:'dlg-title'},x.nome),h('button',{type:'button',class:'fechar','aria-label':'Fechar',onclick:()=>dlg.close()},svgIco('fechar',20))),
    h('div',{class:'vg-valor'},h('span',null,'Gasto neste comércio'),h('b',{class:'num'},brl(x.total)),h('small',null,'em todos os meses'+(falta?' (ainda carregando os outros anos)':''))),
    h('div',{class:'vg-dados'},lin('Compras',String(x.n)),lin('Valor médio por compra',brl(x.medio)),M.length>1?lin('Média por mês ('+M.length+' meses com compra)',brl(Math.round(x.total/M.length))):null,
      x.primeira?lin('Primeira compra',dataBR(x.primeira)):null,x.ultima?lin('Última compra',dataBR(x.ultima)):null),
    x.nomes.length>1?h('p',{class:'note com-nomes'},'Nomes juntos: '+x.nomes.join(' · ')):null,
    sec('Mês a mês',null,h('div',{class:'rel-rol'},h('table',{class:'rel-tab'},h('thead',null,h('tr',null,['Mês','Compras','Gasto (R$)','Média (R$)'].map((c,i)=>h('th',{class:i?'num':null},c)))),
      h('tbody',null,M.slice(-24).reverse().map(m=>h('tr',null,h('td',null,/^\d{4}-\d\d$/.test(m.mes)?mesAbr(m.mes):'sem data'),h('td',{class:'num'},String(m.n)),h('td',{class:'num'},brl(m.total).replace(/R\$\s?/,'')),h('td',{class:'num'},brl(m.medio).replace(/R\$\s?/,'')))))))),
    prods?sec('Produtos comprados aqui',null,[prods,h('p',{class:'note'},'Só das '+comItens.length+(comItens.length===1?' compra':' compras')+' lançadas com itens.')]):null,
    sec(rec.length>30?'Últimas 30 compras':'Compras',null,h('div',{class:'fat-lista'},rec.slice(0,30).map(c=>h('button',{type:'button',class:'fat-item',onclick:()=>verGasto(c.ref),title:'Ver a compra'},h('span',{class:'fd num'},c.data?diaMes(c.data)+'/'+c.data.slice(2,4):'—'),
      h('span',{class:'ft'},c.ref.categoria||'',h('small',null,[c.ref.forma?c.ref.forma+(c.ref.cartao?' '+c.ref.cartao:''):'',c.ref.quem,Array.isArray(c.ref.itens)&&c.ref.itens.length?c.ref.itens.length+(c.ref.itens.length===1?' item':' itens'):''].filter(Boolean).join(' · '))),h('b',{class:'num'},brl(c.valor)))))),
    sec('Mesmo lugar com outro nome?',null,[sel?h('div',{class:'addline com-juntar'},sel,h('button',{type:'button',class:'btn',onclick(){const d=sel.value;if(!d){toast('Escolha com qual comércio juntar.');return}
        const alvo=outros.find(z=>z.chave===d);juntarComercios(d,k).then(ok=>{if(ok){toast('Juntei "'+(alvo?alvo.nome:d)+'" com "'+x.nome+'".');dlgComercio(k)}})}},'Juntar')):h('p',{class:'note'},'Não há outro comércio para juntar.'),
      x.chaves.length>1?h('button',{type:'button',class:'btn small ghost com-separar',onclick:()=>salvarComercios(c=>{for(const a in c.apelidos)if(c.apelidos[a]===k)delete c.apelidos[a];return c}).then(ok=>{if(ok){toast('Separei os nomes de novo.');dlgComercio(k)}})},'Separar os '+x.chaves.length+' nomes de novo'):null,
      h('p',{class:'note'},'Juntar não muda os lançamentos: só soma os dois nomes nas estatísticas.')]),
    h('div',{class:'actions acoes-form'},h('button',{type:'button',class:'btn primary salvar',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg);dlg.scrollTop=0;
  /* v95: quando chega um ano que faltava, a janela se refaz com as contas certas */
  refazAoMudar(()=>dlgComercio(k))}

/* ================= avisos (v44): assinaturas, ritmo, resumo, alertas e perguntas prontas ================= */
/* as contas estão em avisos.js, que só recebe números e textos; aqui ficam a leitura dos lançamentos e as telas */
const temAvisos=()=>typeof Avisos!=='undefined'&&typeof Comercio!=='undefined';
const cfgAvisos=()=>Avisos.limpar(cfg().avisos,S.mesHoje);
const salvarAvisos=fn=>saveConfig(f=>Object.assign({},f,{avisos:Avisos.limpar(fn(Avisos.limpar(f.avisos,S.mesHoje)),S.mesHoje)}));
/* gastos no formato do avisos.js; nomes juntados à mão em "Gasto por comércio" contam como um comércio só */
/* as três listas abaixo são montadas uma vez por desenho da tela (porDesenho); quem usa só lê */
const fixaAv=L=>typeof Avisos.fixa==='function'?Avisos.fixa(L):L;
const gastosAvisos=()=>porDesenho('avG',()=>fixaAv(gastosAvisos0()));
function gastosAvisos0(){const ap=cfgComercios().apelidos,memo={},destino=nome=>{if(memo[nome]!=null)return memo[nome];let k=nome?Comercio.chave(nome):'';const v=new Set();while(ap[k]&&!v.has(k)){v.add(k);k=ap[k]}return memo[nome]=k};
  return rows('gastos').map(g=>{const n=nParc(g),nome=comercioDe(g);
    return{id:g.id,data:g.data||'',mes:mesVisto(g),valor:cents(g.valor),categoria:g.categoria||'Outros',nome,chave:destino(nome),nParc:n,parc:!!g.grupo||g.parcelas>1||n>1||!!(g.importado&&parcelaNaDesc(g.descricao||'')),marcador:g.marcador||'',nota:g.nota&&g.nota.chave||'',ref:g}})}
const entradasAvisos=()=>porDesenho('avE',()=>fixaAv(entradasAvisos0()));
const entradasAvisos0=()=>rows('entradas').map(e=>({id:e.id,data:e.data||'',mes:e.mes,valor:cents(e.valor),categoria:e.tipo||'',nome:nomeLimpo(e.descricao),chave:'',quem:e.quem||'',marcador:e.marcador||'',ref:e}));
const contasAvisos=()=>porDesenho('avC',()=>fixaAv(contasAvisos0()));
const contasAvisos0=()=>rows('contas').filter(c=>!contaFolha(c)&&contaSaiu(c)).map(c=>({id:c.id,saiu:true,data:c.pago&&c.dataPago||dataItem(c),mes:c.mes,valor:contaValor(c),categoria:catDaConta(c),marcador:c.marcador||'',nome:nomeLimpo(c.nome),chave:'',ref:c}));
/* as contas pagas que já têm categoria, para comparar cada categoria com o normal dela */
const fixasComCat=()=>contasAvisos().filter(x=>x.categoria!==SEM_CAT_CONTA);
/* o que ainda falta carregar para as contas dos avisos: um ano para trás e a fatura de até dois meses à frente */
function faltaAvisos(m){if(S.mode!=='cloud')return[];const ys=[...new Set([addMes(m,-12),m,addMes(m,2)].map(anoDe))];ys.forEach(ensureYear);return faltando(ys.flatMap(y=>YEARLY.map(c=>keyOf(c,y))))}
const contasParaAvisos=()=>{const de=addMes(S.mesHoje,-5),o={};for(const c of rows('contas'))if(c.mes>=de)o[norm(nomeLimpo(c.nome))]={nome:nomeLimpo(c.nome),valor:contaValor(c)};return Object.values(o)};
const assinAvisos=G=>Avisos.assinaturas(G,{hoje:hoje(),ignorar:cfgAvisos().ignorar,contas:contasParaAvisos()});
const alertasAvisos=G=>Avisos.alertas(G,hoje(),cfgAvisos().vistos[S.mesHoje],fixasComCat());
const plural=(n,um,varios)=>n+' '+(n===1?um:varios);

/* lista de gastos tocáveis (cada linha abre o lançamento) */
const linhaAviso=x=>{const col='tipo' in x&&!('categoria' in x)?'entradas':'planejado' in x?'contas':'gastos',d=col==='contas'?x.pago&&x.dataPago||dataItem(x):x.data;
  return h('button',{type:'button',class:'fat-item av-lanc',onclick:()=>col==='gastos'?verGasto(x):verRegistro(col,x)},h('span',{class:'fd num'},dataBR(d)?diaMes(d)+'/'+d.slice(2,4):'sem data'),
    h('span',{class:'ft'},x.descricao||x.nome||x.categoria||x.tipo||'Lançamento',h('small',null,[col==='gastos'?x.categoria||'Outros':col==='contas'?'Conta fixa':x.tipo,x.parcelas>1?'parcela '+x.parcela+' de '+x.parcelas:'',x.quem].filter(Boolean).join(' · '))),
    h('b',{class:'num'},brl(col==='contas'?contaValor(x):cents(x.valor))))};
function dlgListaAviso(titulo,nota,refs){const dlg=$('#dlg');if(!dlg.open){const k=chaveFoco(document.activeElement);if(k)dlg.addEventListener('close',()=>setTimeout(()=>voltarFoco(k),80),{once:true})}
  dlg.replaceChildren(h('div',{class:'folha ver-gasto ver-cartao ver-aviso'},
    h('div',{class:'form-top'},h('span',{class:'alca','aria-hidden':'true'}),h('h2',{id:'dlg-title'},titulo),h('button',{type:'button',class:'fechar','aria-label':'Fechar',onclick:()=>dlg.close()},svgIco('fechar',20))),
    h('p',{class:'note'},nota),h('div',{class:'fat-lista'},refs.map(linhaAviso)),
    h('div',{class:'actions acoes-form'},h('button',{type:'button',class:'btn primary salvar',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg);dlg.scrollTop=0}

/* alertas: tocar abre o gasto ou a lista; "Já vi" tira o alerta até o mês virar */
const abrirAlerta=a=>a.tipo==='categoria'?abrirCategoria(a.categoria,S.mesHoje):a.tipo==='compra'?verGasto(a.ref):dlgListaAviso(a.titulo,a.texto+' Se for a mesma compra, abra uma delas, toque em Editar gasto e exclua.',a.refs);
const marcarVisto=a=>salvarAvisos(c=>{(c.vistos[S.mesHoje]=c.vistos[S.mesHoje]||[]).push(a.id);return c}).then(ok=>{if(ok)toast('Certo: este alerta não volta neste mês.')});
function corpoAlertas(al,max){const L=max?al.ativos.slice(0,max):al.ativos;
  return[L.length?h('div',{class:'av-lista'},L.map(a=>h('div',{class:'av-alerta'},
      h('button',{type:'button',class:'av-abre',onclick:()=>abrirAlerta(a)},h('b',null,a.titulo),h('small',{class:'num'},a.texto)),
      h('button',{type:'button',class:'btn small av-visto',onclick:()=>marcarVisto(a),'aria-label':'Já vi: '+a.titulo},'Já vi'))))
    :h('p',{class:'note av-nada'},al.vistos.length?'Nenhum alerta novo neste mês.':'Nada fora do padrão neste mês.'),
    al.ativos.length>L.length?h('button',{type:'button',class:'btn small ghost',onclick:irAvisos},'Ver todos os alertas ('+al.ativos.length+')'):null]}

/* ritmo: até hoje, até o mesmo dia do mês passado e a média, com a estimativa de fechamento */
function corpoRitmo(r){const d=r.hoje.slice(8),abr=mesAbr(r.ateAnterior.slice(0,7));
  const L=[['Este mês, até '+diaMes(r.hoje),r.atual,'']];
  if(!r.semBase){if(r.mesAnterior!=null)L.push(['Mês passado, até '+diaMes(r.ateAnterior),r.mesAnterior,'plan']);L.push([r.nMeses===1?'Único mês de base, até o dia '+d:'Média de '+r.nMeses+' meses, até o dia '+d,r.media,'plan'])}
  const mx=Math.max(1,...L.map(x=>x[1])),df=r.semBase?0:r.atual-r.media;
  return[h('div',{class:'hb av-ritmo'},L.map(([t,v,c])=>h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,t),h('span',{class:'num'},brl(v))),h('div',{class:'track'},h('i',{class:c||null,style:'width:'+(Math.max(0,v)/mx*100)+'%'}))))),
    r.semBase?h('p',{class:'note'},'Ainda não há base para comparar: não achei gastos nos três meses anteriores.')
      :[h('p',{class:'num av-proj'},'Se continuar como nos meses anteriores, o mês fecha em cerca de ',h('b',null,brl(r.projecao)),'.'),
        h('p',{class:'note num'},(df?brl(Math.abs(df))+(df>0?' acima':' abaixo')+' da média até este dia.':'Igual à média até este dia.')+(r.mesAnterior==null?' Em '+abr+' não há gastos lançados.':'')+(r.restoMedio?' Do dia seguinte até o fim do mês, a média foi '+brl(r.restoMedio)+'.':''))],
    r.programado?h('p',{class:'note num'},'Fora da conta: '+brl(r.programado)+' lançados com data depois de hoje.'):null]}

/* cartão do Início (um só, recolhível). Fora do mês de hoje mostra só o resumo daquele mês */
/* leva à aba Avisos de Períodos com o quadro pedido aberto e com o foco nele (padrão: Alertas deste mês) */
function irAvisos(qual){const q=typeof qual==='string'?qual:'av-alertas';if(typeof escolherAbaPer==='function')escolherAbaPer('avisos');
  const vai=()=>{if(typeof irQuadroPer==='function'){irQuadroPer('avisos',q);return}const el=document.querySelector('.av-tit');if(el)el.scrollIntoView({block:'start'})};if(S.view==='periodos'){vai();return}
  addEventListener('hashchange',()=>setTimeout(vai,60),{once:true});location.hash='periodos'}
function cardAvisos(m){if(!temAvisos()||m>S.mesHoje)return null;
  const atual=m===S.mesHoje,falta=faltaAvisos(m);
  if(falta.length)return cardDobra('avisos',false,'Avisos','…',null,falta.some(k=>S.falhas.has(k))?aguardando(falta,'os meses anteriores'):h('p',{class:'note'},'Carregando os meses anteriores…'));
  const G=gastosAvisos();if(!G.length)return atual?h('p',{class:'note av-linha'},'Avisos: ainda não há gastos para comparar.'):null;
  /* v86: o saldo dos locais (quando há locais e tudo já carregou) entra na frase do resumo, para explicar a diferença entre a sobra do mês e o saldo */
  let saldoHoje=null;try{const sl=typeof saldosLocais==='function'&&typeof locais==='function'&&locais().length?saldosLocais(m):null;if(sl&&!sl.falta&&sl.total)saldoHoje=sl.total.fim}catch(_){}
  /* v90: entradas e gastos do resumo são os mesmos números da tela (calc): a parcela no crédito conta no mês da fatura desde o dia 1, como em "Saídas" */
  const cM=calc(m),fr=Avisos.resumo({gastos:G,fixas:fixasComCat(),contasPagas:contasAvisos(),entradas:entradasAvisos(),contas:cM.contasPagas,reservas:cM.reservas,saldo:saldoHoje,totais:{entradas:cM.entradas,gastos:cM.gastos}},m,hoje());
  const parte=(t,...c)=>h('section',{class:'av-parte'},h('h3',null,t),c);
  const frases=fr.length?parte('Resumo',h('ul',{class:'av-frases num'},fr.map(f=>h('li',null,f.texto)))):null;
  if(!atual)return fr.length?cardDobra('avisos',false,'Avisos','resumo do mês',null,frases):null;
  const al=alertasAvisos(G),as=assinAvisos(G),r=Avisos.ritmo(G,hoje()),n=al.ativos.length,nr=as.lista.filter(x=>x.aumentou||x.faltouEsteMes).length;
  if(!fr.length&&!n&&!as.lista.length)return h('p',{class:'note av-linha'},'Avisos: nada fora do padrão neste mês.');
  const c=cardDobra('avisos',false,'Avisos',n?plural(n,'alerta','alertas'):'sem alertas',null,
    parte('Alertas',corpoAlertas(al,4)),frases,parte('Ritmo do mês',corpoRitmo(r)),
    h('button',{type:'button',class:'av-assin so-tela',onclick:()=>irAvisos('av-assinaturas')},h('span',null,h('b',null,as.lista.length?plural(as.lista.length,'assinatura ou cobrança repetida','assinaturas e cobranças repetidas'):'Nenhuma assinatura encontrada'),
      h('small',{class:'num'},as.lista.length?brl(as.totalMes)+' por mês'+(nr?' · '+plural(nr,'mudou ou não veio','mudaram ou não vieram'):''):'Ver assinaturas e fazer perguntas')),svgIco('dir',16)));
  c.classList.add('av-card');return c}

/* quadro das assinaturas */
function corpoAssinaturas(as){
  const recusar=x=>salvarAvisos(c=>{c.ignorar.push(x.id);return c}).then(ok=>{if(ok)toast('"'+x.nome+'" saiu da lista. Para voltar, abra "Tiradas da lista", no fim do quadro.')}),
    voltar=x=>salvarAvisos(c=>{c.ignorar=c.ignorar.filter(k=>k!==x.id&&k!==x.chave);return c});
  const lin=x=>h('div',{class:'av-as'+(x.aumentou?' subiu':'')+(x.faltou?' faltou':'')},
    h('button',{type:'button',class:'av-abre',onclick:()=>dlgListaAviso(x.nome,plural(x.refs.length,'cobrança','cobranças')+' nos últimos 6 meses. Toque numa delas para abrir.',x.refs.slice().reverse()),'aria-label':'Ver as cobranças de '+x.nome},
      h('b',null,x.nome),h('small',{class:'num'},x.programada?'programada para '+diaMes(x.programada):'última em '+diaMes(x.ultima)+' · '+plural(x.meses,'mês','meses')),
      x.aumentou?h('small',{class:'num av-subiu'},'Aumentou '+brl(x.dif)+' (era '+brl(x.anterior)+')'):null,
      x.faltou?h('small',{class:'num av-faltou'},(x.faltouEsteMes?'Não veio este mês':'Não veio em '+mesAbr(x.esperada.slice(0,7)))+' (esperada por volta de '+diaMes(x.esperada)+')'):null),
    h('span',{class:'av-val num'},h('b',null,brl(x.valor)),h('small',null,'por mês')),
    h('button',{type:'button',class:'btn small ghost av-nao',onclick:()=>recusar(x),'aria-label':'Não é assinatura: '+x.nome},'Não é assinatura'));
  return[as.lista.length?[h('div',{class:'av-tot num'},h('div',null,h('small',null,'Por mês'),h('b',null,brl(as.totalMes))),h('div',null,h('small',null,'Em 12 meses, nesse valor'),h('b',null,brl(as.totalAno)))),
      h('div',{class:'av-lista'},as.lista.map(lin))]:h('p',{class:'note'},'Nenhuma cobrança repetida encontrada nos últimos 6 meses.'),
    as.nasContas.length?h('p',{class:'note num av-contas'},'Já cadastrado em Contas fixas, por isso fora desta soma: '+as.nasContas.map(x=>x.nome+' ('+brl(x.valor)+')').join(', ')+'.'):null,
    as.ignoradas.length?h('details',{class:'como so-tela av-tiradas'},h('summary',null,'Tiradas da lista ('+as.ignoradas.length+')'),as.ignoradas.map(x=>h('div',{class:'av-volta'},h('span',null,x.nome+' · '+brl(x.valor)),h('button',{type:'button',class:'btn small',onclick:()=>voltar(x)},'Voltar para a lista')))):null,
    comoCalc('Entra o comércio com valor parecido (diferença de até 15%) em pelo menos 3 dos últimos 6 meses, cerca de uma vez por mês. Compra parcelada não entra, nem o que já está em Contas fixas.',
      '"Aumentou": o último valor ficou 5% ou mais acima do anterior. "Não veio": passaram mais de 3 dias da data de costume. Depois de um mês e meio sem cobrança, sai da lista.')]}

/* campo "Pergunte": frases simples, respondidas com os lançamentos de todos os anos */
const dadosPergunta=()=>({gastos:gastosAvisos(),entradas:entradasAvisos(),contas:contasAvisos(),fixasNoGasto:true,categorias:cfg().categorias,tiposEntrada:cfg().tiposEntrada});
function respostaPergunta(q,d){const r=Avisos.responder(q,d,hoje()),p=(...t)=>h('p',{class:'note'},t);
  const cfx=!r.ok&&r.motivo==='assunto'&&r.termo?rows('contas').find(c=>c.nome&&norm(c.nome).includes(norm(r.termo))):null;
  if(cfx)return h('div',{class:'av-resp nao'},h('b',null,'"'+cfx.nome+'" é uma conta fixa.'),p('Nas perguntas entram só as contas fixas já pagas, e esta ainda não foi paga no período. Veja o valor previsto em Planejar, na parte Contas.'));
  if(!r.ok)return h('div',{class:'av-resp nao'},h('b',null,'Não entendi a pergunta.'),p(r.motivo==='assunto'?'Não achei "'+r.termo+'" nas categorias, nos comércios, nos marcadores, nas contas fixas já pagas nem nos tipos de entrada.'
    :r.motivo==='periodo'?'Não reconheci o período. Use um de cada vez: "este mês", "mês passado", "em novembro", "em 2025" ou "nos últimos 3 meses".':'Comece com "Quanto gastei", "Quanto recebi", "Qual o maior gasto" ou "Quantas vezes fui em".'),p('Toque num dos exemplos para ver como perguntar.'));
  const a=r.assunto,ent=r.intencao==='recebi',conta=a&&a.tipo==='conta',per=r.periodo.rot,Per=per[0].toUpperCase()+per.slice(1),TIP={categoria:['Categoria','Categorias'],marcador:['Marcador','Marcadores'],comercio:['Comércio','Comércios'],conta:['Conta fixa','Contas fixas']},
    nomes=a?(TIP[a.tipo]||[a.tipo[0].toUpperCase()+a.tipo.slice(1),a.tipo[0].toUpperCase()+a.tipo.slice(1)])[a.nomes.length>1?1:0]+': '+a.nomes.slice(0,4).join(', ')+(a.nomes.length>4?' e mais '+(a.nomes.length-4):''):'';
  const maior=r.intencao==='maior',grande=r.intencao==='vezes'?plural(r.n,'vez','vezes'):brl(maior&&r.n?r.lista[0].valor:r.total),MAX=10,cx=h('div',{class:'fat-lista'}),pinta=todos=>cx.replaceChildren(...(todos?r.lista.slice(0,300):r.lista.slice(0,MAX)).map(x=>linhaAviso(x.ref)));pinta(false);
  const mais=r.n>MAX?h('button',{type:'button',class:'btn small ghost',onclick(){pinta(true);mais.remove()}},r.n>300?'Ver os 300 primeiros de '+r.n:'Ver todos ('+r.n+')'):null;
  const nd=[r.intencao==='vezes'?'total '+brl(r.total):plural(r.n,'lançamento','lançamentos'),'média '+brl(r.media)+' cada',r.mediaMes&&!maior?brl(r.mediaMes)+' por mês':''].filter(Boolean).join(' · ');
  return h('div',{class:'av-resp'},h('small',null,(ent?'Recebido ':maior?'Maior gasto ':r.intencao==='vezes'?'Compras ':'Gasto ')+per),r.n?h('b',{class:'num av-grande'},grande):h('b',{class:'av-grande vazio'},ent?'Nenhuma entrada':conta?'Nenhuma conta paga':'Nenhum gasto'),
    nomes?h('p',{class:'av-ass'},nomes):null,r.n?p(maior?plural(r.n,'gasto','gastos')+' no período, do maior para o menor.':nd+'.'):null,
    r.periodo.suposto?p('A pergunta não dizia o período: usei este mês.'):null,
    r.programados?p(plural(r.programados,'lançamento','lançamentos')+' com data depois de hoje '+(r.programados===1?'ficou':'ficaram')+' de fora.'):null,
    a&&a.tambem?p('Contei '+(a.tipo==='categoria'?'a categoria inteira':'o marcador inteiro')+'. Para um lugar só, escreva "loja '+a.tambem+'".'):null,
    a&&a.categoria?p('Contei só a conta. Para a categoria inteira, escreva "quanto gastei com categoria '+a.categoria.toLowerCase()+'".'):null,
    r.comFixas&&r.lista.some(x=>x.ref&&'planejado' in x.ref)?p('Inclui '+plural(r.lista.filter(x=>x.ref&&'planejado' in x.ref).length,'conta fixa paga','contas fixas pagas')+': '+brl(sum(r.lista.filter(x=>x.ref&&'planejado' in x.ref),x=>x.valor))+'.'):null,r.n?[cx,mais]:null)}
function quadroPergunte(){const falta=anosTodos();
  if(falta.length)return cardDobra('av-pergunte',true,'Pergunte',null,null,aguardando(falta,'os lançamentos de todos os anos'));
  const d=dadosPergunta(),saida=h('div',{'aria-live':'polite'}),campo=h('input',{type:'text',id:'av-q',class:'av-q',maxlength:'160',autocomplete:'off',enterkeyhint:'search',placeholder:'Ex.: quanto gastei no mercado?','aria-label':'Sua pergunta',value:S.avTexto||'',oninput(){S.avTexto=campo.value}});
  let card=null;const responder=()=>{const q=campo.value.trim();S.avTexto=S.avPerg=q;saida.replaceChildren(...(q?[respostaPergunta(q,dadosPergunta())]:[]));if(card&&card.classList)card.classList.toggle('so-tela',!q)};if(S.avPerg)saida.replaceChildren(respostaPergunta(S.avPerg,d));
  /* no PDF só sai com uma pergunta respondida (a resposta); sem ela, o quadro inteiro é coisa de tela */
  card=cardDobra('av-pergunte',true,'Pergunte',null,null,h('p',{class:'note so-tela'},'Escreva a pergunta ou toque num exemplo. A conta é feita aqui no aparelho.'),
    h('form',{class:'av-form so-tela',onsubmit(ev){ev.preventDefault();campo.blur();responder()}},campo,h('button',{type:'submit',class:'btn primary'},'Perguntar')),saida,
    h('div',{class:'av-ex so-tela',role:'group','aria-label':'Exemplos'},Avisos.exemplos(d,hoje()).map(q=>h('button',{type:'button',class:'chip-btn',onclick(){campo.value=q;responder()}},q))));
  if(!S.avPerg&&card&&card.classList)card.classList.add('so-tela');return card}

/* Períodos: os quadros completos. Valem sempre para hoje, qualquer que seja o período aberto */
function quadrosAvisos(foraDeHoje){const L=quadrosAvisos0(foraDeHoje).filter(Boolean);for(const c of L)if(c.classList.contains('card'))c.classList.add('av-quadro');return L}
function quadrosAvisos0(foraDeHoje){if(!temAvisos()||!rows('gastos').length&&!rows('entradas').length&&S.mode!=='cloud')return[];
  const tit=h('h2',{class:'rot-secao av-tit alvo-atalho'},'Avisos'),falta=faltaAvisos(S.mesHoje);if(falta.length)return[tit,aguardando(falta,'os meses dos avisos')];
  const G=gastosAvisos(),as=assinAvisos(G),al=alertasAvisos(G);
  return[tit,foraDeHoje?h('p',{class:'note av-hoje'},'Os avisos olham sempre o mês de hoje ('+nomeMes(S.mesHoje)+'), qualquer que seja o período escolhido acima.'):null,quadroPergunte(),
    cardDobra('av-alertas',true,foraDeHoje?'Alertas de '+nomeMes(S.mesHoje):'Alertas deste mês',al.ativos.length?String(al.ativos.length):null,null,corpoAlertas(al,0),
      al.vistos.length?h('button',{type:'button',class:'btn small ghost av-rever',onclick:()=>salvarAvisos(c=>{delete c.vistos[S.mesHoje];return c})},'Mostrar de novo '+(al.vistos.length===1?'o que você já viu':'os '+al.vistos.length+' que você já viu')):null,
      comoCalc('Categoria: 30% e R$ 50,00 ou mais acima do normal até este dia do mês, pela média dos 3 meses anteriores. Compra: 2 vezes ou mais o valor de costume no mesmo comércio, com pelo menos 3 compras antes. Cobrança em dobro: mesmo comércio e mesmo valor, com até 2 dias de diferença, sem contar parcelas.')),
    cardDobra('av-assinaturas',true,'Assinaturas e cobranças repetidas',null,null,corpoAssinaturas(as)),
    cardDobra('av-ritmo',true,'Ritmo de gastos',null,null,corpoRitmo(Avisos.ritmo(G,hoje())),comoCalc('Soma os gastos do mês até hoje e compara com o mesmo dia dos meses anteriores. A estimativa de fechamento junta ao gasto de hoje a média do que foi gasto do dia seguinte até o fim do mês, nos 3 meses anteriores. Contas fixas não entram.'))]}

/* ===== v102: Gastos por grupo (Análises) =====
   Um grupo soma várias categorias ("Comer fora", "Comida em casa", "Carro"...). Cada categoria fica em um grupo só e o que não está em nenhum
   aparece em "Sem grupo": a soma dos cartões é sempre o total de gastos e contas pagas do período. Conta fixa não tem categoria: vai para o grupo
   que a pessoa escolheu ou para o que o nome indica. Os grupos de partida estão em categoria.js (GRUPOS_GASTO); a pessoa muda em "Editar grupos". */
const gruposAgora=()=>{const c=cfg();return Categoria.gruposDe(c.grupos,c.gruposVistas,c.categorias)};
/* categoria que não está em nenhum grupo e também não está mais na lista (foi tirada da lista ou é um nome antigo): vai pelo grupo de partida do nome.
   A que a pessoa já tinha visto e deixado fora dos grupos (está em gruposVistas) continua em "Sem grupo", mesmo depois de sair da lista */
const grupoDoGasto=(cat,grupos,lista,vistas)=>{const g=Categoria.grupoDaCategoria(cat,grupos);if(g!==Categoria.SEM_GRUPO||lista.includes(cat)||vistas.includes(cat))return g;
  const p=Categoria.grupoPadraoDe(cat),o=p&&Categoria.grupoDeBase(grupos,p);return o?o.nome:g};
/* os dicionários não herdam nada (Object.create(null)): um grupo, uma categoria ou uma conta chamada "constructor" ou "toString" é um nome como outro qualquer */
/* grupo de uma conta fixa: a escolha feita para ela em "Editar grupos"; senão o grupo da categoria dela; senão o que o nome indica */
function grupoDaContaAgora(x,grupos,c,vistas){const n=nomeLimpo(x.nome)||'Conta',mapa=c.gruposContas||{},k=Categoria.chave(n);
  if(Object.prototype.hasOwnProperty.call(mapa,k))return Categoria.grupoDaConta(n,mapa,grupos);
  const cat=catDaConta(x);if(cat!==SEM_CAT_CONTA){const g=grupoDoGasto(cat,grupos,c.categorias||[],vistas);
    /* "Financiamento do carro", "Parcela do apartamento": a categoria é genérica (dívidas) e o nome diz melhor o grupo */
    if(!catContaEscolhida(n)&&/^(divida|emprestimo)/.test(norm(cat))){const p=Categoria.grupoDaConta(n,mapa,grupos);const o=p!==Categoria.SEM_GRUPO&&grupos.find(z=>z.nome===p);if(o&&norm(o.base||o.nome)!==norm('Contas e obrigações'))return p}
    if(g!==Categoria.SEM_GRUPO||vistas.includes(cat))return g}
  return Categoria.grupoDaConta(n,mapa,grupos)}
function somaGrupos(D,grupos){const c=cfg(),mapa=c.gruposContas||{},vistas=Array.isArray(c.gruposVistas)?c.gruposVistas:[],T=Object.create(null),
    de=n=>T[n]||(T[n]={nome:n,total:0,cats:Object.create(null),contas:Object.create(null),G:[],C:[]});
  for(const x of D.G){const k=x.categoria||'Outros',o=de(grupoDoGasto(k,grupos,c.categorias,vistas)),v=cents(x.valor);o.total+=v;o.cats[k]=(o.cats[k]||0)+v;o.G.push(x)}
  /* a mesma conta escrita de jeitos diferentes ("Luz", "LUZ") soma numa linha só */
  /* v104: a conta fixa com categoria soma na categoria dela, dentro do grupo; a que ainda não tem fica em "Contas fixas pagas" */
  for(const x of D.C){const n=nomeLimpo(x.nome)||'Conta',kk=Categoria.chave(n)||n,cat=catDaConta(x),o=de(grupoDaContaAgora(x,grupos,c,vistas)),v=contaValor(x);o.total+=v;o.C.push(x);
    if(cat!==SEM_CAT_CONTA)o.cats[cat]=(o.cats[cat]||0)+v;else{const r=o.contas[kk]=o.contas[kk]||{nome:n,v:0};r.v+=v}}
  return T}
const ICO_GRUPO={'comida em casa':'carrinho','comer fora':'talheres','casa':'casa','carro':'carro','transporte':'onibus','bicicleta':'bicicleta','saude':'coracao','educacao':'livro','filhos':'estrela','pessoal':'camisa',
  'pets':'pata','lazer':'ticket','contas e obrigacoes':'recibo'};
const iconeGrupo=o=>{const k=ICO_GRUPO[norm(o.nome)];if(k&&temIc(k))return svgIco(k,20);const c=Object.entries(o.cats||{}).sort((a,b)=>b[1]-a[1])[0];return c?icone(c[0],20):svgIco('recibo',20)};
function quadroGrupos(P,D,Dant,antOk,antRot){
  if(typeof Categoria!=='object'||!Categoria.gruposDe)return null;
  const grupos=gruposAgora(),T=somaGrupos(D,grupos),A=antOk?somaGrupos(Dant,grupos):null,total=D.gastos+D.contas,prep=P.semana?'na ':P.passo===1?'em ':'no ';
  /* entra todo grupo com valor diferente de zero (um estorno pode deixar o grupo negativo): a soma dos cartões é o total do quadro */
  const L=Object.values(T).filter(x=>x.total!==0||x.G.length||x.C.length).sort((a,b)=>b.total-a.total||a.nome.localeCompare(b.nome,'pt-BR'));
  const vazios=grupos.map(g=>g.nome).filter(n=>!(T[n]&&(T[n].total!==0||T[n].G.length||T[n].C.length)));
  const varia=o=>{if(!A)return null;const v=(A[o.nome]||{}).total||0,d=o.total-v;
    return h('small',{class:'sc-ant num'},!v?'Não teve '+prep+antRot:d===0?'Igual: '+antRot:[h('span',{class:d>0?'neg':'pos'},(d>0?'▲ ':'▼ ')+brl(Math.abs(d))),(d>0?' a mais que ':' a menos que ')+antRot])};
  /* a linha do alto acompanha os dois grupos mesmo renomeados (pela base de fábrica) */
  const gCasa=Categoria.grupoDeBase(grupos,'Comida em casa'),gFora=Categoria.grupoDeBase(grupos,'Comer fora'),temCF=!!(gCasa&&gFora),casa=gCasa&&T[gCasa.nome],fora=gFora&&T[gFora.nome];
  const cf=temCF&&(casa||fora)?h('div',{class:'gr-casafora num',role:'group','aria-label':'Comida em casa e comer fora'},h('span',null,h('small',null,gCasa.nome),h('b',null,brl(casa?casa.total:0))),h('span',null,h('small',null,gFora.nome),h('b',null,brl(fora?fora.total:0)))):null;
  const abre=o=>dlgGrupo(o,{P,D,total,ant:A?{rot:antRot,prep,v:(A[o.nome]||{}).total||0}:null});
  const corpo=L.length?[cf,h('div',{class:'sec-grade gr-grade',role:'group','aria-label':'Grupos de gasto'},L.map(o=>h('button',{type:'button',class:'sec-card gr-card','data-grupo':o.nome,title:'Ver o grupo '+o.nome,'aria-label':o.nome+': '+brl(o.total)+', '+pct(o.total,total)+' do total. Ver o grupo',onclick:()=>abre(o)},
      h('span',{class:'sc-top'},h('span',{class:'icq ct ct-ciano','aria-hidden':'true'},iconeGrupo(o)),h('small',{class:'num'},pct(o.total,total))),h('span',{class:'sc-nome'},o.nome),h('b',{class:'sc-tot num'},brl(o.total)),varia(o)))),
    vazios.length?h('p',{class:'note gr-vazios'},'Sem gasto neste período: '+vazios.join(', ')+'.'):null]
    :h('p',{class:'empty'},'Os gastos e as contas pagas do período aparecem aqui, somados por grupo.');
  return seloTot(cardDobra('grupos',true,'Gastos por grupo',L.length?brl(total):null,h('button',{type:'button',class:'btn small gr-editar so-tela',onclick:()=>dlgGrupos()},'Editar grupos'),corpo,
    comoCalc('Cada grupo soma os gastos das categorias que estão nele e as contas fixas pagas no período. Uma categoria fica em um grupo só; o que não está em nenhum aparece em "Sem grupo". A soma dos grupos é o total de gastos e contas pagas do período.')))}
/* um grupo aberto: total, comparação, as categorias de dentro (tocando, os gastos da categoria), as contas fixas e os lugares onde mais gastou */
function dlgGrupo(o,x,rolagem){
  const dlg=$('#dlg'),cats=Object.entries(o.cats).sort((a,b)=>b[1]-a[1]),contas=Object.values(o.contas).sort((a,b)=>b.v-a.v).map(r=>[r.nome,r.v]),d=x.ant?o.total-x.ant.v:0;
  const lug=Object.create(null);for(const g of o.G){const n=nomeLimpo(g.descricao);if(!n)continue;const k=norm(n),r=lug[k]=lug[k]||{nome:n,v:0,n:0};r.v+=cents(g.valor);r.n++}
  const lugares=Object.values(lug).sort((a,b)=>b.v-a.v).slice(0,5);
  const num=(r,v,sub)=>h('div',null,h('small',null,r),h('b',{class:'num'},v),sub?h('small',{class:'num'},sub):null);
  const linha=(t,v,m)=>h('div',{class:'row nocheck'},h('div',{class:'hit'},h('span',{class:'t'},t),h('span',{class:'v num'},brl(v)),m?h('span',{class:'m'},m):null));
  dlg.replaceChildren(h('div',{class:'folha gr-folha'},h('h2',{id:'dlg-title'},o.nome+' · '+x.P.label),
    h('div',{class:'cat-nums'},num('Total do período',brl(o.total),pct(o.total,x.total)+' do total'),
      x.ant?num(x.ant.rot.charAt(0).toUpperCase()+x.ant.rot.slice(1),brl(x.ant.v),x.ant.v?(d===0?'igual':(d>0?'▲ ':'▼ ')+brl(Math.abs(d))+(d>0?' a mais agora':' a menos agora')):'sem gastos'):null),
    cats.length?[h('h3',{class:'sub'},'Categorias'),h('div',{class:'rows gr-cats'},cats.map(([n,v])=>row({title:n,value:brl(v),acao:'ver',icon:icone(n),meta:[pct(v,o.total)+' do grupo'],
      /* v103: Voltar na janela da categoria devolve a esta janela do grupo, na mesma altura */
      onclick:()=>{const alt=dlg.scrollTop;dlgCategoria({voltar:()=>{/* o grupo reabre com os números de agora (um gasto pode ter mudado, aqui ou no outro celular) */
          const D2=dadosPeriodo(x.P),o2=somaGrupos(D2,gruposAgora())[o.nome];if(!o2){dlg.close();return}dlgGrupo(o2,Object.assign({},x,{D:D2,total:D2.gastos+D2.contas}),alt)},nome:n,titulo:x.P.label,rotTotal:'Total do período',L:o.G.filter(g=>(g.categoria||'Outros')===n).concat(o.C.map(contaGasto).filter(g=>g.categoria===n)),total:x.D.gastosC,ant:null,variosAnos:false})}})))]:null,
    contas.length?[h('h3',{class:'sub'},'Contas fixas pagas'),h('div',{class:'rows gr-contas'},contas.map(([n,v])=>linha(n,v,pct(v,o.total)+' do grupo')))]:null,
    lugares.length?[h('h3',{class:'sub'},'Onde mais gastou'),h('div',{class:'rows gr-lugares'},lugares.map(r=>linha(r.nome,r.v,r.n+(r.n===1?' vez':' vezes'))))]:null,
    h('div',{class:'actions'},h('div',{class:'left'},h('button',{type:'button',class:'btn small ghost',onclick:()=>dlgGrupos()},'Editar grupos')),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg);if(rolagem)dlg.scrollTop=rolagem}
/* editor dos grupos: renomear, criar e excluir grupo; pôr e tirar categoria (a categoria sai do grupo em que estava); grupo de cada conta fixa;
   voltar aos grupos de partida. Cada mudança é salva na hora (config.grupos, config.gruposVistas e config.gruposContas) e parte do que está
   gravado naquele instante (não do que a janela mostrava): duas mudanças seguidas, ou uma feita no outro celular, não se desfazem.
   Excluir grupo e voltar ao padrão têm Desfazer. A janela refeita fica na mesma altura da rolagem. */
const grupoChaveOk=n=>!!Categoria.chave(n)&&Categoria.chave(n)!==Categoria.chave(Categoria.SEM_GRUPO);
function dlgGrupos(rolagem){
  const dlg=$('#dlg'),c=cfg(),SEM=Categoria.SEM_GRUPO,K=Categoria.chave,G=gruposAgora(),emGrupo=new Set(G.flatMap(g=>g.cats)),soltas=c.categorias.filter(z=>!emGrupo.has(z));
  const refazer=()=>{if(dlg.open&&dlg.querySelector('.gr-editor'))dlgGrupos(dlg.scrollTop)};
  const acha=(B,nome)=>B.find(o=>K(o.nome)===K(nome));
  const salvar=(op,mais)=>saveConfig(f=>{const B=Categoria.gruposDe(f.grupos,f.gruposVistas,f.categorias).map(g=>Object.assign({nome:g.nome,cats:g.cats.slice()},g.base?{base:g.base}:{})),N=op(B);if(!N)return null;
    return Object.assign({},f,{grupos:N,gruposVistas:f.categorias.slice()},mais?mais(f):{})}).then(ok=>{render(true);refazer();return ok},()=>{refazer();return false});
  const avisoDesfazer=(msg,fn)=>toastAcao(msg,[['Desfazer',()=>fn().then(ok=>{render(true);refazer();toast(ok?'Desfeito.':'Não deu para desfazer: os grupos já mudaram depois disso.')})]]);
  const mapa=c.gruposContas||{},nomesC=[];{const v=new Set();for(const x of rows('contas')){const n=nomeLimpo(x.nome);if(n&&!v.has(K(n))){v.add(K(n));nomesC.push(n)}}nomesC.sort((a,b)=>a.localeCompare(b,'pt-BR'))}
  const erro=h('p',{class:'note neg gr-erro','aria-live':'polite'});
  const bloco=g=>{const outras=c.categorias.filter(z=>!g.cats.includes(z));
    const sel=h('select',{class:'gr-add','aria-label':'Pôr categoria no grupo '+g.nome,onchange(){const v=sel.value;if(!v)return;salvar(B=>{const o=acha(B,g.nome);if(!o)return null;for(const x of B)x.cats=x.cats.filter(z=>z!==v);o.cats.push(v);return B})}},
      h('option',{value:''},'Pôr categoria…'),outras.map(z=>{const de=G.find(o=>o.cats.includes(z));return h('option',{value:z},z+(de?' (está em '+de.nome+')':''))}));
    return h('div',{class:'gr-bloco','data-grupo':g.nome},h('div',{class:'gr-cab'},h('b',null,g.nome),h('span',{class:'note num'},g.cats.length+(g.cats.length===1?' categoria':' categorias')),
        h('button',{type:'button',class:'btn small ghost gr-renomear','aria-label':'Renomear o grupo '+g.nome,onclick(){formNomeGrupo(g.nome,n=>salvar(B=>{const o=acha(B,g.nome),ja=acha(B,n);if(!o||ja&&ja!==o)return null;o.nome=n;return B},
          /* as contas fixas que estavam no grupo acompanham o nome novo */
          f=>{const m={},a=f.gruposContas||{};for(const k of Object.keys(a))m[k]=K(a[k])===K(g.nome)?n:a[k];return Object.keys(m).length?{gruposContas:m}:{}}),G)}},'Renomear'),
        h('button',{type:'button',class:'btn small ghost gr-excluir','aria-label':'Excluir o grupo '+g.nome,onclick(){const pos=G.findIndex(o=>K(o.nome)===K(g.nome));salvar(B=>acha(B,g.nome)?B.filter(o=>K(o.nome)!==K(g.nome)):null).then(ok=>{if(ok)avisoDesfazer('Grupo "'+g.nome+'" excluído. As categorias dele ficaram em "'+SEM+'".',
          /* desfazer traz só este grupo de volta, no mesmo lugar, com as categorias que continuam sem grupo: o que foi feito depois fica */
          ()=>salvar(B=>{if(acha(B,g.nome))return null;const usadas=new Set(B.flatMap(o=>o.cats)),novo=Object.assign({nome:g.nome,cats:g.cats.filter(z=>!usadas.has(z))},g.base&&!B.some(o=>o.base===g.base)?{base:g.base}:{});B.splice(Math.min(Math.max(0,pos),B.length),0,novo);return B}))})}},'Excluir')),
      h('div',{class:'tags'},g.cats.length?g.cats.map(z=>h('span',{class:'tag'},z+(c.categorias.includes(z)?'':' (fora da lista)'),h('button',{type:'button','aria-label':'Tirar '+z+' do grupo '+g.nome,onclick(){salvar(B=>{const o=acha(B,g.nome);if(!o)return null;o.cats=o.cats.filter(y=>y!==z);return B})}},'×'))):h('span',{class:'note'},'Nenhuma categoria.')),sel)};
  const inpNovo=h('input',{type:'text',class:'gr-novo',placeholder:'Nome do grupo novo','aria-label':'Nome do grupo novo',maxLength:30,autocomplete:'off'});
  const criar=()=>{const n=nomeLimpo(inpNovo.value);erro.textContent='';if(!n){erro.textContent='Escreva o nome do grupo.';return}if(!K(n)){erro.textContent='Use letras ou números no nome do grupo.';return}
    if(!grupoChaveOk(n)||acha(G,n)){erro.textContent='Já existe um grupo com esse nome.';return}if(G.length>=30){erro.textContent='O limite é de 30 grupos.';return}
    salvar(B=>acha(B,n)||B.length>=30?null:B.concat({nome:n,cats:[]}))};
  dlg.replaceChildren(h('div',{class:'folha gr-editor'},h('h2',{id:'dlg-title'},'Grupos de gasto'),
    h('p',{class:'note'},'Cada categoria fica em um grupo só. Ao pôr uma categoria num grupo, ela sai do grupo em que estava. O que não está em nenhum aparece em "'+SEM+'".'),
    G.map(bloco),
    h('div',{class:'gr-bloco gr-sem'},h('div',{class:'gr-cab'},h('b',null,SEM),h('span',{class:'note num'},soltas.length+(soltas.length===1?' categoria':' categorias'))),
      h('div',{class:'tags'},soltas.length?soltas.map(z=>h('span',{class:'tag'},z)):h('span',{class:'note'},'Todas as categorias estão em algum grupo.'))),
    h('form',{class:'addline gr-criar',onsubmit(ev){ev.preventDefault();criar()}},inpNovo,h('button',{class:'btn',type:'submit'},'Criar grupo')),erro,
    nomesC.length?[h('h3',{class:'sub'},'Contas fixas'),h('p',{class:'note'},'A conta fixa segue o grupo da categoria dela. Aqui você pode pôr uma conta em outro grupo; sem escolha, vale o da categoria (ou, sem categoria, o que o nome indica).'),
      h('div',{class:'gr-contas-cfg'},nomesC.map(n=>{const k=K(n),fixo=Object.prototype.hasOwnProperty.call(mapa,k),at=fixo?'':grupoDaContaAgora({nome:n},G,Object.assign({},c,{gruposContas:{}}),Array.isArray(c.gruposVistas)?c.gruposVistas:[]);
        const s=h('select',{'aria-label':'Grupo da conta '+n,onchange(){const v=s.value;salvar(B=>B,f=>{const m=Object.assign({},f.gruposContas||{});if(v==='__auto')delete m[k];else m[k]=v;return{gruposContas:m}})}},
          h('option',{value:'__auto',selected:!fixo},'Pela categoria'+(fixo?'':' ('+at+')')),G.map(o=>h('option',{value:o.nome,selected:fixo&&K(mapa[k])===K(o.nome)},o.nome)),h('option',{value:'',selected:fixo&&!G.some(o=>K(o.nome)===K(mapa[k]))},SEM));
        return h('label',{class:'gr-conta'},h('span',null,n),s)}))]:null,
    h('div',{class:'actions'},h('div',{class:'left'},Array.isArray(c.grupos)||c.gruposContas?h('button',{type:'button',class:'btn small ghost gr-padrao',onclick(){const antes={grupos:c.grupos,gruposVistas:c.gruposVistas,gruposContas:c.gruposContas};saveConfig(f=>{const n=Object.assign({},f);delete n.grupos;delete n.gruposVistas;delete n.gruposContas;return n}).then(ok=>{render(true);refazer();
        /* desfazer só enquanto os grupos continuam no padrão: se a pessoa já mexeu de novo, não passa por cima */
        if(ok)avisoDesfazer('Grupos de volta ao padrão.',()=>saveConfig(f=>{if(f.grupos!==undefined||f.gruposContas!==undefined)return null;const n=Object.assign({},f);for(const k of Object.keys(antes))if(antes[k]!==undefined)n[k]=antes[k];return n}))})}},'Voltar ao padrão'):null),
      h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg);if(rolagem>0)dlg.scrollTop=rolagem}
function formNomeGrupo(velho,salvar,G){
  const dlg=$('#dlg'),K=Categoria.chave,inp=h('input',{type:'text',value:velho,'aria-label':'Nome do grupo',maxLength:30,autocomplete:'off'}),erro=h('p',{class:'note neg','aria-live':'polite'});
  const ok=()=>{const n=nomeLimpo(inp.value);if(!n){erro.textContent='Escreva o nome do grupo.';return}if(n===velho){dlgGrupos();return}if(!K(n)){erro.textContent='Use letras ou números no nome do grupo.';return}
    if(!grupoChaveOk(n)||G.some(o=>K(o.nome)===K(n)&&K(o.nome)!==K(velho))){erro.textContent='Já existe um grupo com esse nome.';return}
    dlg.replaceChildren(h('div',{class:'folha gr-editor'},h('p',{class:'note'},'Salvando…')));salvar(n).then(()=>{if(dlg.open&&!dlg.querySelector('.gr-bloco'))dlgGrupos()})};
  dlg.replaceChildren(h('form',{class:'folha',onsubmit(ev){ev.preventDefault();ok()}},h('h2',{id:'dlg-title'},'Renomear o grupo'),h('label',{class:'il-c'},h('span',null,'Nome'),inp),erro,
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn ghost',onclick:()=>dlgGrupos()},'Cancelar'),h('button',{type:'submit',class:'btn primary'},'Salvar'))));
  mostraDlg(dlg);try{inp.focus();inp.select()}catch(_){}}
/* cartão dos Ajustes: resumo dos grupos e o botão que abre o editor */
function cardGrupos(){if(typeof Categoria!=='object'||!Categoria.gruposDe)return null;const G=gruposAgora();
  return cardDobra('cfg-grupos',false,'Grupos de gasto',G.length+(G.length===1?' grupo':' grupos'),null,h('p',{class:'note',style:'margin-bottom:8px'},'Somam várias categorias no quadro "Gastos por grupo" das Análises (Comer fora, Comida em casa, Carro...).'),
    h('div',{class:'tags'},G.map(g=>h('span',{class:'tag'},g.nome+' · '+g.cats.length))),h('div',{class:'card-pe'},h('button',{type:'button',class:'btn small gr-editar',onclick:()=>dlgGrupos()},'Editar grupos')))}

/* ---------- v104: categoria das contas fixas ----------
   Conta fixa é gasto planejado: paga, soma na categoria dela. A escolha é por nome de conta (config.catsContas) e vale para todos os meses.
   Cada mudança é gravada na hora; "Automática" volta ao que o nome indica. */
function nomesContas(){const v=new Set(),L=[];for(const x of rows('contas')){if(contaFolha(x))continue;const n=nomeLimpo(x.nome),k=Categoria.chave(n);if(n&&k&&!v.has(k)){v.add(k);L.push(n)}}return L.sort((a,b)=>a.localeCompare(b,'pt-BR'))}
function dlgCatsContas(rolagem){const dlg=$('#dlg'),c=cfg(),nomes=nomesContas(),refaz=()=>{if(dlg.open&&dlg.querySelector('.cc-editor'))dlgCatsContas(dlg.scrollTop)};
  dlg.replaceChildren(h('div',{class:'folha cc-editor'},h('h2',{id:'dlg-title'},'Categoria das contas fixas'),
    h('p',{class:'note'},'Conta fixa é gasto planejado. Depois de paga, ela soma na categoria escolhida aqui: em "Gastos por categoria", nos limites e nos grupos. A escolha vale para a conta com esse nome em todos os meses.'),
    nomes.length?h('div',{class:'gr-contas-cfg'},nomes.map(n=>{const esc=catContaEscolhida(n),auto=catAutoConta(n);
      const s=h('select',{'aria-label':'Categoria da conta '+n,onchange(){salvaCatConta(n,s.value).then(ok=>{render(true);refaz();if(!ok)toast('Não foi possível salvar agora. Tente de novo.')},()=>{refaz();toast('Não foi possível salvar agora. Tente de novo.')})}},
        h('option',{value:CAT_AUTO,selected:!esc},'Automática'),c.categorias.map(z=>h('option',{value:z,selected:esc===z},z)));
      return h('label',{class:'gr-conta'+(!esc&&!auto?' cc-falta':'')},h('span',null,n,h('small',{class:'cc-vai'+(!esc&&!auto?' neg':'')},esc||auto||'Sem categoria: escolha')),s)})):h('p',{class:'empty'},'Nenhuma conta fixa cadastrada ainda. Ao cadastrar, a categoria é escolhida no próprio formulário.'),
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg);if(rolagem)dlg.scrollTop=rolagem}
function cardCatsContas(){if(typeof Categoria!=='object'||!Categoria.daConta)return null;const nomes=nomesContas(),falta=nomes.filter(n=>!catContaEscolhida(n)&&!catAutoConta(n)).length;
  return cardDobra('cfg-cats-contas',false,'Categoria das contas fixas',nomes.length?nomes.length+(nomes.length===1?' conta':' contas')+(falta?' · '+falta+' sem categoria':''):null,null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Cada conta fixa paga soma na categoria dela, como um gasto. O app sugere pelo nome da conta e você pode trocar.'),
    h('div',{class:'card-pe'},h('button',{type:'button',class:'btn small cc-editar',onclick:()=>dlgCatsContas()},'Ver e escolher')))}
