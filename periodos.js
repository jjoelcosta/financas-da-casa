/* =====================================================================================
   PERÍODOS EM ABAS (Resumo · Categorias · Evolução · Previsão · Avisos · Produtos)
   A tela continua montando todos os quadros (o PDF imprime tudo); na tela só a aba escolhida aparece,
   e a escolha fica lembrada neste aparelho. Fora do Resumo, os quadros começam fechados (título e total).
   Também ficam aqui os quadros novos do Resumo: meta de gastos do mês, fixos e variáveis,
   planejei guardar × guardei, a variação dos totais e a previsão de cada meta.
   ===================================================================================== */
const ABAS_PER=[['resumo','Resumo'],['categorias','Categorias'],['evolucao','Evolução'],['previsao','Previsão'],['avisos','Avisos'],['produtos','Produtos']];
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
  for(const[k]of tem){if(k==='resumo')continue;
    const cards=marcados.filter(el=>el.getAttribute('data-aba')===k&&el.classList.contains('card'));
    if(cards.length>=2)for(const c of cards)dobrarCardPer(c,false)}
  const guardada=abaPerGuardada(),atual=tem.some(a=>a[0]===guardada)?guardada:'resumo';
  const botoes=tem.map(([k,rot])=>h('button',{type:'button',class:'pill','data-aba-bt':k,'aria-pressed':String(k===atual),onclick(){
    escolherAbaPer(k);aplicar(k);
    /* a faixa fica à vista: se a pessoa rolou para baixo, volta para o começo das abas */
    const r=nav.getBoundingClientRect();if(r.top<0)nav.scrollIntoView({block:'start'})}},rot));
  const nav=h('nav',{class:'abas-per pills so-tela','aria-label':'Partes de Períodos'},botoes);
  /* caixas sem aba própria (a grade dos quadros) somem quando nada dentro delas é da aba: sem buraco no topo */
  const caixas=out.filter(el=>el&&el.nodeType===1&&!el.hasAttribute('data-aba')&&el.querySelector('[data-aba]'));
  const aplicar=k=>{for(const el of marcados)el.classList.toggle('fora-aba',el.getAttribute('data-aba')!==k);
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
  if(ant==null||!(ant>0))return null;
  const d=v-ant;if(d===0)return h('em',null,'Igual a '+rot);
  const p=Math.abs(d)/ant*100,txt=NF_PCT.format(p>=10?Math.round(p):p)+'%';
  return h('em',{class:(d>0)===subirBom?'pos':'neg'},(d>0?'▲ ':'▼ ')+txt+' vs '+rot)}
/* nome curto do período anterior: "set/2026", "semana anterior" ou "período anterior" */
function rotuloAnterior(P){
  if(P.semana)return'semana anterior';
  if(P.passo===1){const a=addMes(P.meses[0],-1);return MESES_ABR[Number(a.slice(5))-1].toLowerCase()+'/'+a.slice(0,4)}
  return'período anterior'}

/* ---------- metas do mês (Ajustes): gastos do dia a dia e quanto guardar. Campos opcionais do config ---------- */
function formMetasMes(){
  const c=cfg();
  openForm({title:'Metas do mês',values:{metaGastos:c.metaGastos>0?c.metaGastos:null,metaGuardar:c.metaGuardar>0?c.metaGuardar:null},
    fields:[{name:'metaGastos',label:'Meta de gastos do mês',type:'money',half:true,hint:'Gastos do dia a dia, sem as contas fixas. Deixe vazio para não usar.'},
      {name:'metaGuardar',label:'Quero guardar por mês',type:'money',half:true,hint:'Vazio: o app usa o que as metas com prazo pedem.'}],
    async onSave(v){const g=v.metaGastos>0?v.metaGastos:null,r=v.metaGuardar>0?v.metaGuardar:null;
      const ok=await saveConfig(f=>{const o=Object.assign({},f);if(g)o.metaGastos=g;else delete o.metaGastos;if(r)o.metaGuardar=r;else delete o.metaGuardar;return o});
      if(!ok)throw{shown:true};toast('Metas do mês salvas.')}})}
function cardMetasMes(c){
  const g=cents(c.metaGastos),r=cents(c.metaGuardar);
  return card('Metas do mês',null,null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Aparecem em Períodos, no Resumo de cada mês: quanto ainda pode gastar e quanto guardou do planejado.'),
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
  const m=P.meses[0],conf=cfg(),meta=cents(conf.metaGastos),g=D.gastos;
  const orc=Object.entries(conf.orcamentos||{}).map(([k,v])=>[k,cents(v)]).filter(x=>x[1]>0);
  const dentro=orc.filter(([k,lim])=>(cats[k]||0)<=lim).length;
  const linhaCats=orc.length?h('p',{class:'note num'},dentro+' de '+plural(orc.length,'categoria com limite','categorias com limite')+(dentro===1?' está dentro':' estão dentro')+' do orçamento.'):null;
  if(!(meta>0))return card('Meta de gastos do mês',null,null,
    h('p',{class:'note'},'Defina quanto quer gastar no mês com o dia a dia. O app mostra quanto ainda pode gastar.'),linhaCats,
    h('button',{type:'button',class:'btn small',style:'margin-top:8px',onclick:formMetasMes},'Definir meta'));
  const mh=hoje().slice(0,7);
  let txt;if(g>meta)txt='Passou da meta em '+brl(g-meta);
  else{const r=meta-g;if(m===mh){const[y,mo,d]=hoje().split('-').map(Number),dias=new Date(y,mo,0).getDate()-d+1;txt='Ainda pode gastar '+brl(r)+(r>0&&dias>1?' · '+brl(Math.floor(r/dias))+' por dia':'')}
    else txt=(m<mh?'Sobrou ':'Ainda pode gastar ')+brl(r)}
  return card('Meta de gastos do mês',brl(meta),null,
    h('p',{class:'num meta-de'},'Gastou '+brl(g)+' de '+brl(meta)),barraMeta(g,meta),h('p',{class:'num meta-txt'+(g>meta?' neg':'')},txt),linhaCats,
    h('p',{class:'note'},'Conta os gastos do dia a dia; as contas fixas ficam fora.'),
    h('button',{type:'button',class:'btn small ghost',style:'margin-top:6px',onclick:formMetasMes},'Mudar a meta'))}
/* contas fixas pagas e gastos do dia a dia, lado a lado */
function quadroFixosVariaveis(D){
  const f=D.contas,v=D.gastos,t=f+v;if(!(t>0))return null;
  const lin=(rot,x,cls)=>h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,rot),h('span',{class:'num'},brl(x)+' · '+pct(x,t))),h('div',{class:'track'},h('i',{class:cls,style:'width:'+(x/t*100)+'%'})));
  return card('Fixos e variáveis',brl(t),null,h('div',{class:'hb'},lin('Contas fixas',f,'s1'),lin('Gastos do dia a dia',v,'s2')),
    h('p',{class:'note'},'Contas fixas pagas no período (as do cartão, a partir da cobrança) e os gastos lançados.'))}
/* planejei guardar × guardei (só no mês) */
function quadroGuardar(P,D){
  if(P.semana||P.meses.length!==1)return null;
  const m=P.meses[0],conf=cfg(),fixo=cents(conf.metaGuardar),plan=fixo>0?fixo:guardarPelasMetas(m),g=D.reservas;
  if(!(plan>0))return null;
  const txt=g>=plan?'✓ Guardou o planejado'+(g>plan?' e mais '+brl(g-plan):''):'Faltam '+brl(plan-g);
  return card('Planejei guardar × guardei',brl(plan),null,h('p',{class:'num meta-de'},'Guardou '+brl(g)+' de '+brl(plan)),barraMeta(Math.max(0,g),plan,'res'),
    h('p',{class:'num meta-txt'+(g>=plan?' pos':'')},txt),
    h('p',{class:'note'},fixo>0?'Planejado em Ajustes, em Metas do mês.':'Planejado: o que as metas com prazo pedem neste mês.'))}
/* resumo das categorias no Resumo (só na tela; a lista completa fica na aba Categorias) */
function quadroCategoriasCurto(cats,total,cores,abre){
  const l=Object.entries(cats).sort((a,b)=>b[1]-a[1]);if(!l.length)return null;
  return card('Categorias',brl(total),null,barraCategorias(l,total,cores,abre),
    h('div',{class:'hb'},l.slice(0,3).map(([n,v])=>h('button',{class:'hb-row cat-lin',type:'button',title:'Ver os gastos de '+n,onclick:()=>abre(n)},
      h('span',{class:'lab'},h('span',null,h('i',{class:'sw s'+(cores[n]||0),'aria-hidden':'true'}),n),h('span',{class:'num'},brl(v)+' · '+pct(v,total)))))),
    h('button',{type:'button',class:'btn small ghost',onclick(){const b=document.querySelector('[data-aba-bt="categorias"]');if(b)b.click()}},'Ver todas as categorias ›'))}

/* ---------- previsão da meta: no ritmo dos últimos meses (até 6), quando completa ---------- */
function previsaoMeta(mt,m,falta){
  if(!(falta>0))return null;
  const fim=m<S.mesHoje?m:S.mesHoje,minhas=rows('reservas').filter(r=>r.metaId===mt.id&&r.mes<=fim);
  if(!minhas.length)return null;
  const prim=minhas.reduce((a,r)=>r.mes<a?r.mes:a,fim),ini=prim>addMes(fim,-5)?prim:addMes(fim,-5);
  const n=mesesEntre(ini,fim)+1,soma=sum(minhas.filter(r=>r.mes>=ini),r=>cents(r.valor)),media=Math.floor(soma/n);
  const dt=h('dt',null,'No ritmo atual');
  if(!(media>0))return[dt,h('dd',null,'Sem aportes nos últimos meses')];
  const k=Math.ceil(falta/media),q=addMes(fim,k);
  return[dt,h('dd',null,k>120?'Mais de 10 anos':'Chega lá em '+MESES_ABR[Number(q.slice(5))-1].toLowerCase()+'/'+q.slice(0,4))]}
