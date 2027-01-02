/* =====================================================================================
   PERÍODOS EM ABAS (Resumo · Categorias · Evolução · Previsão · Avisos · Produtos)
   A tela continua montando todos os quadros (o PDF imprime tudo); na tela só a aba escolhida aparece,
   e a escolha fica lembrada neste aparelho. Fora do Resumo, os quadros começam fechados (título e total).
   Também ficam aqui os quadros novos do Resumo: meta de gastos do mês, fixos e variáveis,
   planejei guardar × guardei, a variação dos totais e a previsão de cada meta.
   ===================================================================================== */
/* v75: a aba de produtos passou a se chamar Compras (produtos + comércios), é a segunda e abre com os quadros abertos. A chave continua 'produtos' */
const ABAS_PER=[['resumo','Resumo'],['produtos','Compras'],['categorias','Categorias'],['evolucao','Evolução'],['previsao','Previsão'],['avisos','Avisos']];
const ABA_PER_KEY='fin.perAba';
function abaPerGuardada(){try{const v=localStorage.getItem(ABA_PER_KEY);return ABAS_PER.some(a=>a[0]===v)?v:'resumo'}catch(_){return'resumo'}}
function escolherAbaPer(k){if(!ABAS_PER.some(a=>a[0]===k))return;try{localStorage.setItem(ABA_PER_KEY,k)}catch(_){}}
/* marca a aba de um elemento (ou de cada elemento de uma lista) e devolve o mesmo valor */
function naAba(k,x){for(const el of [x].flat(9))if(el&&el.nodeType===1)el.setAttribute('data-aba',k);return x}

/* quadro comum vira quadro que abre e fecha (mesma lembrança dos outros, chave própria de Períodos) */
function escolhaDobra(k){try{return Object.prototype.hasOwnProperty.call(JSON.parse(localStorage.getItem(DOBRAS)||'{}'),k)}catch(_){return false}}
function dobrarCardPer(sec,padrao){
  if(!sec||!sec.classList||!sec.classList.contains('card'))return;
  /* quadro que já abre e fecha: segue o padrão da aba enquanto a pessoa não escolheu abrir ou fechar */
  if(sec.classList.contains('dobra')){const k=sec.getAttribute('data-dobra'),bt=sec.querySelector('.dobra-bt');
    if(k&&bt&&!escolhaDobra(k)){sec.classList.toggle('fechado',!padrao);bt.setAttribute('aria-expanded',String(!!padrao))}return}
  const h2=sec.querySelector(':scope>header>h2');if(!h2)return;
  const title=h2.textContent.trim();if(!title)return;
  const k='per.'+title,ab=dobraAberta(k,padrao);
  const bt=h('button',{type:'button',class:'dobra-bt','aria-expanded':String(ab),onclick(){const fechou=sec.classList.toggle('fechado');bt.setAttribute('aria-expanded',String(!fechou));dobraGuardar(k,!fechou)}},
    h('span',null,title),h('span',{class:'dobra-seta','aria-hidden':'true'},'▾'));
  h2.replaceChildren(bt);sec.classList.add('dobra');sec.setAttribute('data-titulo',title);if(!ab)sec.classList.add('fechado')}

/* monta a faixa de abas e esconde (só na tela) o que é de outra aba. out = lista da tela de Períodos */
function abasPeriodo(out){
  const marcados=[];
  const junta=el=>{if(!el||el.nodeType!==1)return;if(el.hasAttribute('data-aba'))marcados.push(el);for(const f of el.querySelectorAll('[data-aba]'))marcados.push(f)};
  out.forEach(junta);
  const tem=ABAS_PER.filter(([k])=>marcados.some(el=>el.getAttribute('data-aba')===k));
  if(tem.length<2)return out;
  /* fora do Resumo: com 2 quadros ou mais na aba, começam fechados (a escolha de abrir fica lembrada) */
  for(const[k]of tem){if(k==='resumo'||k==='produtos')continue;
    const cards=marcados.filter(el=>el.getAttribute('data-aba')===k&&el.classList.contains('card'));
    if(cards.length>=2)for(const c of cards)dobrarCardPer(c,false)}
  const guardada=abaPerGuardada(),atual=tem.some(a=>a[0]===guardada)?guardada:'resumo';
  const botoes=tem.map(([k,rot])=>h('button',{type:'button',class:'pill','data-aba-bt':k,'aria-pressed':String(k===atual),onclick(){
    escolherAbaPer(k);aplicar(k);
    /* o leitor de tela anuncia a troca (os quadros mudam sem a página mudar) */
    fala.textContent='';setTimeout(()=>{fala.textContent='Mostrando '+rot},60);
    /* a faixa fica à vista: se a pessoa rolou para baixo, volta para o começo das abas */
    const r=nav.getBoundingClientRect();if(r.top<0)nav.scrollIntoView({block:'start'})}},rot));
  const fala=h('span',{class:'so-leitor','aria-live':'polite'});
  const nav=h('nav',{class:'abas-per pills so-tela','aria-label':'Partes de Análises'},botoes,fala);
  /* caixas sem aba própria (a grade dos quadros) somem quando nada dentro delas é da aba: sem buraco no topo */
  const caixas=out.filter(el=>el&&el.nodeType===1&&!el.hasAttribute('data-aba')&&el.querySelector('[data-aba]'));
  /* v95: a barra do período sabe se a aba Compras está à vista (título e setas das compras); antes dependia de :has(), que o iOS antigo não tem */
  const barPer=out.find(el=>el&&el.nodeType===1&&el.classList.contains('bar-per'));
  const aplicar=k=>{for(const el of marcados)el.classList.toggle('fora-aba',el.getAttribute('data-aba')!==k);if(barPer)barPer.classList.toggle('em-compras',k==='produtos');
    for(const c of caixas)c.classList.toggle('fora-aba',!c.querySelector('[data-aba="'+k+'"]'));
    for(const b of botoes){const sim=b.getAttribute('data-aba-bt')===k;b.setAttribute('aria-pressed',String(sim));
      /* a aba escolhida fica à vista na faixa (no celular nem todas cabem) */
      if(sim)setTimeout(()=>{if(!b.isConnected)return;const l=b.offsetLeft-16,r=b.offsetLeft+b.offsetWidth+16-nav.clientWidth;if(nav.scrollLeft>l)nav.scrollLeft=l;else if(nav.scrollLeft<r)nav.scrollLeft=r},0)}};
  aplicar(atual);
  /* a faixa entra logo depois do seletor do período (tipo + setas) */
  const iStep=out.findIndex(el=>el&&el.nodeType===1&&el.classList.contains('bar-top'));
  out.splice(iStep>=0?iStep+1:Math.min(2,out.length),0,nav);
  return out}

/* ---------- variação de um total contra o período anterior (▲/▼ e %) ---------- */
function variacaoTotal(v,ant,rot,subirBom){
  /* só com os dois valores positivos: um resgate maior que os gastos deixa "Saídas" negativa e o % perde o sentido */
  if(!(v>0)||!(ant>0))return null;
  const d=v-ant;if(d===0)return h('em',null,'Igual a '+rot);
  const p=Math.abs(d)/ant*100,txt=NF_PCT.format(p>=10?Math.round(p):p)+'%';
  return h('em',{class:(d>0)===subirBom?'pos':'neg'},(d>0?'▲ ':'▼ ')+txt+' vs '+rot)}
/* nome curto do período anterior: "set/2026", "3º tri/2026", "1º sem/2026", "2025" ou "semana anterior" */
function rotuloAnterior(P){
  if(P.semana)return'semana anterior';
  const a=addMes(P.meses[0],-P.passo),mo=Number(a.slice(5)),y=a.slice(0,4);
  if(P.passo===1)return MESES_ABR[mo-1].toLowerCase()+'/'+y;
  if(P.passo===3)return(Math.floor((mo-1)/3)+1)+'º tri/'+y;
  if(P.passo===6)return(mo<=6?1:2)+'º sem/'+y;
  return y}
/* dia em que o lançamento conta, preso ao mês em que ele aparece no período (parcela do cartão no 1º dia do mês dela) */
const fimDoMes=m=>{const[y,mo]=m.split('-').map(Number);return m+'-'+pad(new Date(y,mo,0).getDate())};
function dataNoPeriodo(x,col,P){
  const d=col==='contas'?(contaCredito(x)?dataItem(x):x.dataPago):x.data;
  if(P.semana)return d||'';
  const mi=col==='gastos'?mesVisto(x):x.mes;
  if(!d||d.slice(0,7)<mi)return mi+'-01';
  return d.slice(0,7)>mi?fimDoMes(mi):d}
function totaisAte(D,corte,P){const ate=(L,col,f)=>sum(L.filter(x=>dataNoPeriodo(x,col,P)<=corte),f);
  const g=ate(D.G,'gastos',x=>cents(x.valor)),c=ate(D.C,'contas',contaValor),r=ate(D.R,'reservas',x=>cents(x.valor));
  return{entradas:ate(D.E,'entradas',x=>cents(x.valor)),saidas:g+c+r}}
/* o mesmo dia n meses antes (limitado ao fim do mês) */
function diaMesesAntes(d,n){const m=addMes(d.slice(0,7),-n),f=fimDoMes(m);return m+'-'+(d.slice(8)<f.slice(8)?d.slice(8):f.slice(8))}
/* ▲/▼ de Entradas e Saídas. Período em andamento: compara até hoje com o anterior até o mesmo dia
   (no dia 3, os 3 primeiros dias contra os 3 primeiros do mês passado). Período que ainda não começou: nada */
function variacoesTotais(P,D,Dant){
  const hj=hoje(),ini=P.semana?P.ini:P.meses[0]+'-01',ult=P.semana?P.fim:fimDoMes(P.meses[P.meses.length-1]);
  if(ini>hj)return null;
  let rot=rotuloAnterior(P),cur=D,ant=Dant;
  if(ult>=hj){const corte=P.semana?addDias(hj,-7):diaMesesAntes(hj,P.passo);
    cur=totaisAte(D,hj,P);ant=totaisAte(Dant,corte,P);rot+=' até '+dataBR(corte).slice(0,5)}
  return{e:variacaoTotal(cur.entradas,ant.entradas,rot,true),s:variacaoTotal(cur.saidas,ant.saidas,rot,false)}}

/* ---------- metas do mês (Ajustes): gastos (com as contas fixas pagas) e quanto guardar. Campos opcionais do config ---------- */
function formMetasMes(){
  const c=cfg(),cm=calc(S.mesHoje),fx=cm.contasPagas+cm.contasFalta;
  openForm({title:'Metas do mês',values:{metaGastos:c.metaGastos>0?c.metaGastos:null,metaGuardar:c.metaGuardar>0?c.metaGuardar:null},
    fields:[{name:'metaGastos',label:'Meta de gastos do mês',type:'money',half:true,hint:'Gastos e contas fixas pagas.'+(fx>0?' Só as contas fixas deste mês somam '+brl(fx)+'.':'')+' Deixe vazio para não usar.'},
      {name:'metaGuardar',label:'Quero guardar por mês',type:'money',half:true,hint:'Vazio: o app usa o que as metas com prazo pedem.'}],
    async onSave(v){const g=v.metaGastos>0?v.metaGastos:null,r=v.metaGuardar>0?v.metaGuardar:null;
      const ok=await saveConfig(f=>{const o=Object.assign({},f);if(g)o.metaGastos=g;else delete o.metaGastos;if(r)o.metaGuardar=r;else delete o.metaGuardar;return o});
      if(!ok)throw{shown:true};toast('Metas do mês salvas.')}})}
function cardMetasMes(c){
  const g=cents(c.metaGastos),r=cents(c.metaGuardar);
  return card('Metas do mês',null,null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Aparecem na tela inicial e em Análises, no Resumo de cada mês: quanto ainda pode gastar e quanto guardou do planejado.'),
    h('dl',{class:'num metas-mes'},h('dt',null,'Meta de gastos'),h('dd',null,g>0?brl(g)+' por mês':'Não definida'),
      h('dt',null,'Guardar por mês'),h('dd',null,r>0?brl(r):'Pelo prazo das metas')),
    h('button',{type:'button',class:'btn small',onclick:formMetasMes},'Definir metas do mês'))}

/* quanto as metas com prazo pedem para guardar no mês m (mesma conta do quadro Metas da tela do mês) */
function guardarPelasMetas(m){
  const allR=rows('reservas');let t=0;
  for(const mt of rows('metas')){
    if(!mt.prazo||!/^\d{4}-\d\d$/.test(mt.prazo))continue;
    const mine=allR.filter(r=>r.metaId===mt.id&&r.mes<=m),tot=sum(mine,r=>cents(r.valor)),mesV=sum(mine.filter(r=>r.mes===m),r=>cents(r.valor)),alvo=cents(mt.alvo);
    const meses=(anoDe(mt.prazo)-anoDe(m))*12+Number(mt.prazo.slice(5))-Number(m.slice(5))+1;if(meses<=0)continue;
    t+=Math.ceil(Math.max(0,alvo-(tot-mesV))/meses)}
  return t}

/* ---------- quadros novos do Resumo ---------- */
function barraMeta(v,lim,cls){return h('div',{class:'track pr',role:'img','aria-label':brl(v)+' de '+brl(lim)},h('i',{class:v>lim&&cls!=='res'?'over':cls||'',style:'width:'+Math.min(100,lim?v/lim*100:0)+'%'}))}
/* meta de gastos do mês e, com orçamentos por categoria, quantas estão dentro do limite */
function quadroMetaGastos(P,D,cats){
  if(P.semana||P.meses.length!==1)return null;
  const m=P.meses[0],conf=cfg(),meta=cents(conf.metaGastos),/* v104: a conta fixa paga também é gasto */g=D.gastos+D.contas,falta=m>=hoje().slice(0,7)?calc(m).contasFalta:0;
  /* só as categorias que ainda existem (igual à aba Mês): limite de categoria tirada da lista não conta */
  const orc=Object.entries(conf.orcamentos||{}).map(([k,v])=>[k,cents(v)]).filter(x=>x[1]>0&&conf.categorias.includes(x[0]));
  const dentro=orc.filter(([k,lim])=>(cats[k]||0)<=lim).length;
  const linhaCats=orc.length?h('p',{class:'note num'},dentro+' de '+plural(orc.length,'categoria com limite','categorias com limite')+(dentro===1?' está dentro':' estão dentro')+' do orçamento.'):null;
  if(!(meta>0))return card('Meta de gastos do mês',null,null,
    h('p',{class:'note'},'Defina quanto quer gastar no mês, com as contas fixas junto. O app mostra quanto ainda pode gastar.'),linhaCats,
    h('button',{type:'button',class:'btn small',style:'margin-top:8px',onclick:formMetasMes},'Definir meta'));
  const mh=hoje().slice(0,7);
  let txt;if(g>meta)txt='Passou da meta em '+brl(g-meta);
  else if(g+falta>meta)txt='Com as contas que ainda vão sair, passa da meta em '+brl(g+falta-meta);
  else{const r=meta-g-falta;if(m===mh){const[y,mo,d]=hoje().split('-').map(Number),dias=new Date(y,mo,0).getDate()-d+1;txt='Ainda pode gastar '+brl(r)+(r>0&&dias>1?' · '+brl(Math.floor(r/dias))+' por dia':'')}
    else txt=(m<mh?'Sobrou ':'Ainda pode gastar ')+brl(r)}
  return card('Meta de gastos do mês',brl(meta),null,
    h('p',{class:'num meta-de'},'Gastou '+brl(g)+' de '+brl(meta)),barraMeta(g,meta),h('p',{class:'num meta-txt'+(g>meta?' neg':'')},txt),linhaCats,
    h('p',{class:'note num'},'Contas fixas pagas: '+brl(D.contas)+' · Dia a dia: '+brl(D.gastos)+(falta>0?'. Já descontados '+brl(falta)+' de contas que ainda vão sair neste mês.':'.')),
    h('button',{type:'button',class:'btn small ghost',style:'margin-top:6px',onclick:formMetasMes},'Mudar a meta'))}
/* contas fixas pagas e gastos do dia a dia, lado a lado */
function quadroFixosVariaveis(D){
  const f=D.contas,v=D.gastos,t=f+v;if(!(t>0))return null;
  const lin=(rot,x,cls)=>h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,rot),h('span',{class:'num'},brl(x)+' · '+pct(x,t))),h('div',{class:'track'},h('i',{class:cls,style:'width:'+(x/t*100)+'%;background:var(--'+cls+')'})));
  return card('Fixos e variáveis',brl(t),null,h('div',{class:'hb'},lin('Contas fixas',f,'s1'),lin('Gastos do dia a dia',v,'s2')),
    h('p',{class:'note'},'Contas fixas pagas no período (as do cartão, a partir da cobrança) e os gastos lançados.'))}
/* planejei guardar × guardei (só no mês) */
function quadroGuardar(P,D){
  if(P.semana||P.meses.length!==1)return null;
  const m=P.meses[0],conf=cfg(),fixo=cents(conf.metaGuardar),plan=fixo>0?fixo:guardarPelasMetas(m);
  if(!(plan>0))return null;
  /* planejado pelas metas: conta o que foi guardado nessas metas; planejado em Ajustes: tudo o que foi guardado no mês */
  const ids=new Set(rows('metas').filter(mt=>mt.prazo&&/^\d{4}-\d\d$/.test(mt.prazo)).map(mt=>mt.id)),
    g=fixo>0?D.reservas:sum(D.R.filter(r=>ids.has(r.metaId)),r=>cents(r.valor));
  const txt=g>=plan?'✓ Guardou o planejado'+(g>plan?' e mais '+brl(g-plan):''):g<0?'Retirou mais do que guardou · faltam '+brl(plan-g):'Faltam '+brl(plan-g);
  return card('Planejei guardar × guardei',brl(plan),null,h('p',{class:'num meta-de'},'Guardou '+brl(g)+' de '+brl(plan)),barraMeta(Math.max(0,g),plan,'res'),
    h('p',{class:'num meta-txt'+(g>=plan?' pos':'')},txt),
    h('p',{class:'note'},fixo>0?'Planejado em Ajustes, em Metas do mês. Guardado: todas as reservas do mês (aportes menos resgates).':'Planejado: o que as metas com prazo pedem neste mês. Guardado: o que entrou nessas metas no mês.'))}
/* resumo das categorias no Resumo (só na tela; a lista completa fica na aba Categorias) */
function quadroCategoriasCurto(cats,total,cores,abre){
  const l=Object.entries(cats).sort((a,b)=>b[1]-a[1]);if(!l.length)return null;
  return card('Categorias',brl(total),null,barraCategorias(l,total,cores,abre),
    h('div',{class:'hb'},l.slice(0,3).map(([n,v])=>h('button',{class:'hb-row cat-lin',type:'button',title:'Ver os gastos de '+n,onclick:()=>abre(n)},
      h('span',{class:'lab'},h('span',null,h('i',{class:'sw s'+(cores[n]||0),'aria-hidden':'true'}),n),h('span',{class:'num'},brl(v)+' · '+pct(v,total)))))),
    h('button',{type:'button',class:'btn small ghost',onclick:()=>irQuadroPer('categorias','Gastos por categoria')},'Ver todas as categorias ›'))}
/* leva à aba e ao quadro: abre o quadro se estiver fechado e põe o foco nele (o botão tocado some com a troca de aba,
   e sem isso o leitor de tela voltava ao topo). quadro = data-dobra ou título do quadro */
function irQuadroPer(aba,quadro){
  const b=document.querySelector('[data-aba-bt="'+aba+'"]');if(b&&b.getAttribute('aria-pressed')!=='true')b.click();
  const secs=[...document.querySelectorAll('#app section.card')],sec=secs.find(s=>s.getAttribute('data-dobra')===quadro)||secs.find(s=>s.getAttribute('data-titulo')===quadro);
  if(!sec){const nv=document.querySelector('.abas-per');if(nv)nv.scrollIntoView({block:'start'});return}const bt=sec.querySelector('.dobra-bt');
  if(sec.classList.contains('fechado')&&bt)bt.click();
  const alvo=bt||sec.querySelector('h2');if(alvo){if(!/^BUTTON$/.test(alvo.tagName))alvo.setAttribute('tabindex','-1');try{alvo.focus({preventScroll:true})}catch(_){}}
  sec.scrollIntoView({block:'start'})}
/* PDF: o que está escondido por ser de outra aba volta só durante a impressão (o Chrome perdia quadros ao imprimir
   com eles fora da tela); vale para o botão PDF e para o Imprimir do navegador */
addEventListener('beforeprint',()=>{for(const el of document.querySelectorAll('.fora-aba')){el.classList.remove('fora-aba');el.classList.add('fora-aba-imp')}});
addEventListener('afterprint',()=>{for(const el of document.querySelectorAll('.fora-aba-imp')){el.classList.remove('fora-aba-imp');el.classList.add('fora-aba')}});

/* ---------- previsão da meta: sempre a partir de hoje, no ritmo dos últimos meses (até 6), quando completa.
   O mês de hoje entra na média só se já tem aporte (no começo do mês ele puxava a média para baixo);
   o que falta é o de hoje (aporte lançado com data futura ainda não conta) ---------- */
function previsaoMeta(mt){
  const hj=hoje(),mh=S.mesHoje,feitas=rows('reservas').filter(r=>r.metaId===mt.id&&r.mes<=mh&&(!r.data||r.data<=hj));
  const falta=cents(mt.alvo)-sum(feitas,r=>cents(r.valor));
  if(!(falta>0)||!feitas.length)return null;
  const fim=feitas.some(r=>r.mes===mh)?mh:addMes(mh,-1),prim=feitas.reduce((a,r)=>r.mes<a?r.mes:a,fim),ini=prim>addMes(fim,-5)?prim:addMes(fim,-5);
  const dt=h('dt',null,'No ritmo atual');
  if(ini>fim)return null;
  const n=mesesEntre(ini,fim)+1,soma=sum(feitas.filter(r=>r.mes>=ini&&r.mes<=fim),r=>cents(r.valor)),media=Math.floor(soma/n);
  if(!(media>0))return[dt,h('dd',null,'Nada guardado nos últimos meses (aportes menos resgates)')];
  const k=Math.ceil(falta/media),q=addMes(fim,k);
  return[dt,h('dd',null,k>120?'Mais de 10 anos':'Chega lá em '+MESES_ABR[Number(q.slice(5))-1].toLowerCase()+'/'+q.slice(0,4))]}
