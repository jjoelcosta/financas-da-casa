/* Finanças da casa: lógica do aplicativo */
'use strict';
/* ---------- utilidades ---------- */
const $=s=>document.querySelector(s);
function h(tag,attrs,...kids){
  const e=document.createElement(tag);
  for(const k in attrs||{}){const v=attrs[k];if(v==null||v===false)continue;
    if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
    else if(k==='style')e.style.cssText=v;else if(k==='for')e.htmlFor=v;
    else if(k in e&&k!=='list'&&k!=='form'){try{e[k]=v}catch(_){e.setAttribute(k,v)}}else e.setAttribute(k,v===true?'':v)}
  for(const c of kids.flat(9)){if(c==null||c===false)continue;e.append(c.nodeType?c:document.createTextNode(String(c)))}
  return e;
}
const MESES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const cents=v=>Math.round((Number(v)||0)*100);
const brl=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const pct=(a,b)=>b>0?(a/b*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'0%';
const sum=(arr,f)=>arr.reduce((s,x)=>s+f(x),0);
const pad=n=>String(n).padStart(2,'0');
function hoje(){const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function addMes(m,n){let[y,mo]=m.split('-').map(Number);const t=y*12+(mo-1)+n;return Math.floor(t/12)+'-'+pad(t%12+1)}
const anoDe=m=>Number(m.slice(0,4));
const isoD=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
function addDias(ds,n){const d=new Date(ds+'T12:00:00');d.setDate(d.getDate()+n);return isoD(d)}
function segundaDe(ds){const d=new Date(ds+'T12:00:00');return addDias(ds,-((d.getDay()+6)%7))}
function exportarPDF(){try{window.print()}catch(_){toast('Este navegador não abriu a impressão. Use o menu do navegador e escolha Imprimir.')}}
const nomeMes=m=>MESES[Number(m.slice(5))-1]+' '+m.slice(0,4);
const dataBR=d=>d&&/^\d{4}-\d\d-\d\d$/.test(d)?d.slice(8)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'';
function parseMoney(s){
  s=String(s==null?'':s).replace(/[R$\s]/g,'');if(!s)return null;
  /* só aceita número de verdade: 1234,56 · 1.234,56 · 1234.56 · 1,234.56 (recusa "12,5o", "1e3" e "1,234") */
  if(!/^-?(\d+|\d{1,3}([.,]\d{3})+)([.,]\d{0,2})?$/.test(s)||/^-?\d{1,3}(,\d{3})+$/.test(s))return null;
  if(s.includes(',')&&s.includes('.')&&s.lastIndexOf('.')>s.lastIndexOf(','))s=s.replace(/,/g,'');
  else if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
  const n=parseFloat(s);return isFinite(n)?Math.round(n*100)/100:null;
}
const fmtInput=v=>v==null||v===''?'':Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false});
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const isCredito=f=>norm(f).includes('credito');
/* ícone por palavra no nome da categoria ou conta (a primeira que bater vale) */
const ICONES=[['plano de saude','🏥'],['emprestimo','💳'],['financiamento','💳'],['divida','💳'],['mercado','🛒'],['padaria','🥖'],['lanche','🥪'],['restaurante','🍽️'],['delivery','🛵'],['farmacia','💊'],['remedio','💊'],['saude','🩺'],
  ['faculdade','🎓'],['curso','📚'],['escola','✏️'],['transporte publico','🚌'],['uber','🚕'],['combustivel','⛽'],['gasolina','⛽'],['carro','🔧'],['estacionamento','🅿️'],
  ['lazer','🎉'],['viage','✈️'],['ferias','🏖️'],['assinatura','📺'],['streaming','📺'],['vestuario','👕'],['beleza','💇'],['academia','🏋️'],['aluguel','🏠'],['condominio','🏢'],
  ['casa','🏠'],['moveis','🛋️'],['eletronico','📱'],['compras online','📦'],['filhos','🧸'],['pets','🐾'],['presente','🎁'],['doac','🤲'],['dizimo','🤲'],['seguro','🛡️'],
  ['imposto','🧾'],['iptu','🧾'],['ipva','🧾'],['divida','💳'],['emprestimo','💳'],['financiamento','💳'],['cartao','💳'],['tarifa','🏦'],['juros','🏦'],['internet','🌐'],
  ['luz','💡'],['energia','💡'],['agua','🚰'],['gas','🔥'],['telefone','📞'],['celular','📱'],['salario','💼'],['beneficio','🎫'],['alimentacao','🍽️'],['13','🎄'],['bonus','⭐'],
  ['rendimento','📈'],['reserva','🛟'],['renda fixa','📊'],['renda variavel','📈'],['previdencia','👵'],['caixinha','🐷'],['meta','🎯']];
const icone=nome=>{const n=norm(nome);for(const[k,i]of ICONES)if(n.includes(k))return i;return '•'};
const isDebito=f=>norm(f).includes('debito');
let toastT;function toast(msg){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,4500)}
function lsGet(k){try{return localStorage.getItem(k)}catch(_){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(_){}}

/* ---------- estado e armazenamento ---------- */
const DEF={
  pessoas:['Pessoa 1','Pessoa 2'],
  tiposEntrada:['Salário','Adiantamento','Benefícios','Auxílio-alimentação','13º salário','Férias','Bônus anual','Extra','Rendimentos','Outros'],
  categorias:['Mercado','Padaria e lanches','Restaurante e delivery','Farmácia','Saúde (consultas e exames)','Plano de saúde','Faculdade','Cursos','Escola e material','Transporte público','Uber e apps de transporte','Combustível','Manutenção do carro','Estacionamento e pedágio','Lazer','Viagens','Férias','Assinaturas e streaming','Vestuário e calçados','Beleza e cuidados pessoais','Academia e esportes','Casa e manutenção','Móveis e eletrodomésticos','Eletrônicos','Compras online','Filhos','Pets','Presentes','Doações e dízimo','Seguros','Impostos e taxas','Dívidas e empréstimos','Tarifas bancárias e juros','Outros'],
  formas:['Débito','Crédito','Pix','Dinheiro','Vale-alimentação'],
  cartoes:[],
  tiposReserva:['Reserva de emergência','Meta','Renda fixa','Renda variável','Previdência','Caixinha'],
  orcamentos:{},
  usuarios:{}
};
const CFG_LABELS={pessoas:['Pessoas','Quem lança e de quem é a entrada ou o gasto.'],tiposEntrada:['Tipos de entrada','Salário, benefícios, 13º, férias, bônus e outros.'],categorias:['Categorias de gasto',''],formas:['Formas de pagamento','Uma forma com "crédito" no nome habilita cartão e parcelas.'],cartoes:['Cartões de crédito','Opcional. Separa o total da fatura por cartão.'],tiposReserva:['Tipos de reserva e investimento','']};
const YEARLY=['entradas','gastos','contas'];
const S={mode:'connecting',store:{},subs:new Set(),loaded:new Set(),slow:false,config:null,cfgConfirmed:false,readonly:false,mes:hoje().slice(0,7),mesHoje:hoje().slice(0,7),view:'mes',per:'mes',semana:null,
  falhas:new Set(),tent:{},timers:{},gen:{},wseq:0,ultimaCarga:0,mesPronto:false,email:null,mesAba:'resumo'};
const marcado=e=>{if(e&&typeof e==='object')e.shown=true;return e};
const cfg=()=>Object.assign({},DEF,S.config||{});
/* quem está logado: e-mail da sessão e o nome que a pessoa escolheu em Ajustes */
const nomeDe=email=>{if(!email)return'';const u=(cfg().usuarios||{})[String(email).toLowerCase()];return u||String(email).split('@')[0]};
const euNome=()=>S.email?nomeDe(S.email):'';
const keyOf=(col,ano)=>YEARLY.includes(col)?col+':'+ano:col;
function rows(col){
  if(!YEARLY.includes(col))return S.store[col]||[];
  let out=[];for(const k in S.store)if(k.startsWith(col+':'))out=out.concat(S.store[k]);return out;
}
let sb=null,canal=null;
function sub(col,ano){
  if(S.mode!=='cloud')return;const k=keyOf(col,ano);if(S.subs.has(k))return;S.subs.add(k);load(col,ano);
}
async function load(col,ano){
  /* gen descarta respostas atrasadas; wseq detecta gravação ou evento ao vivo durante a consulta */
  const k=keyOf(col,ano),gen=S.gen[k]=(S.gen[k]||0)+1,w=S.wseq;let out=[];
  for(let from=0;;from+=1000){
    let q=sb.from('registros').select('id,dados').eq('col',col).order('id').range(from,from+999);
    if(YEARLY.includes(col))q=q.eq('ano',ano);
    let res;try{res=await q}catch(e){res={error:e}}
    if(gen!==S.gen[k]||S.mode!=='cloud')return;
    if(res.error){falhou(k,col,ano);return}
    out=out.concat(res.data);if(res.data.length<1000)break;
  }
  if(w!==S.wseq)return load(col,ano);
  if(col==='config'){S.config=out[0]?out[0].dados:null;S.cfgConfirmed=true}
  else S.store[k]=out.map(r=>Object.assign({},r.dados,{id:r.id}));
  S.falhas.delete(k);S.tent[k]=0;clearTimeout(S.timers[k]);
  S.loaded.add(k);S.slow=false;schedule();
}
/* consulta que falhou tenta de novo sozinha: 2 s, 4 s, 8 s… até 30 s */
function falhou(k,col,ano){
  S.falhas.add(k);const t=S.tent[k]=(S.tent[k]||0)+1;clearTimeout(S.timers[k]);
  S.timers[k]=setTimeout(()=>{if(S.mode==='cloud'&&S.subs.has(k))load(col,ano)},Math.min(30000,2000*2**(t-1)));
  schedule();
}
function recarregar(keys){for(const k of keys){const[col,ano]=k.split(':');load(col,ano?Number(ano):undefined)}}
function reloadAll(force){
  if(S.mode!=='cloud')return;const t=Date.now();
  if(!force&&!S.falhas.size&&t-S.ultimaCarga<30000)return;
  S.ultimaCarga=t;recarregar(S.subs);
}
function ensureYear(y){for(const c of YEARLY)sub(c,y)}
function writeErr(e){
  marcado(e);const c=e&&e.code;
  if(c==='42501')toast('Sua conta não está autorizada a gravar. Confira se o seu e-mail está na tabela "membros" do Supabase.');
  else toast('Não foi possível salvar agora. Verifique a internet e tente de novo.');
}
function removeLocal(col,id){for(const k in S.store)if(k===col||k.startsWith(col+':'))S.store[k]=S.store[k].filter(x=>x.id!==id)}
function removeAny(id){for(const k in S.store)S.store[k]=S.store[k].filter(x=>x.id!==id)}
function applyLocal(col,id,body){
  removeLocal(col,id);const k=keyOf(col,body.ano);
  if(S.mode==='local'||S.loaded.has(k))(S.store[k]=S.store[k]||[]).push(Object.assign({},body,{id}));
  schedule();
}
function podeGravar(){if(S.mode!=='cloud'&&S.mode!=='local'){toast('Entre na sua conta para lançar.');throw marcado(new Error('offline'))}}
/* grava vários lançamentos numa única chamada: no banco entra tudo ou nada */
async function putMany(col,objs){
  podeGravar();
  const linhas=objs.map(obj=>{const id=obj.id||newId(),body=Object.assign({},obj);delete body.id;
    for(const k in body)if(body[k]===undefined)delete body[k];
    body.atualizado=Date.now();
    /* registra quem lançou (novo) ou quem alterou (edição) */
    if(S.email){if(obj.id)body.alteradoPor=S.email;else body.lancadoPor=S.email}
    return{id,col,ano:YEARLY.includes(col)?body.ano:null,dados:body}});
  if(!linhas.length)return[];
  if(S.mode==='cloud'){S.wseq++;
    const{error}=await sb.from('registros').upsert(linhas);
    if(error){writeErr(error);throw error}
  }
  for(const l of linhas)applyLocal(col,l.id,l.dados);
  return linhas.map(l=>l.id);
}
async function put(col,obj){
  /* edição: recusa se o lançamento foi apagado ou alterado em outro aparelho depois que a tela foi aberta */
  if(obj.id&&S.mode==='cloud'){
    const cur=rows(col).find(x=>x.id===obj.id);
    if(!cur){toast('Este lançamento foi excluído em outro aparelho.');throw marcado(new Error('apagado'))}
    if((cur.atualizado||0)!==(obj.atualizado||0)){toast('Este lançamento foi alterado em outro aparelho. Abra de novo para ver a versão atual.');throw marcado(new Error('conflito'))}
  }
  return(await putMany(col,[obj]))[0];
}
async function del(col,id){
  podeGravar();
  if(S.mode==='cloud'){S.wseq++;const{error}=await sb.from('registros').delete().eq('id',id);if(error){writeErr(error);throw error}}
  removeLocal(col,id);schedule();
}
/* fn recebe as listas mais recentes do banco e devolve as novas (ou null para cancelar),
   assim uma alteração feita no outro aparelho não é apagada */
let salvandoCfg=false;
async function saveConfig(fn){
  if(S.mode==='cloud'&&!S.cfgConfirmed){toast('As listas ainda estão carregando. Tente de novo em instantes.');return}
  if(salvandoCfg)return;salvandoCfg=true;
  try{
    let base=S.config;
    if(S.mode==='cloud'){const{data,error}=await sb.from('registros').select('dados').eq('id','geral').maybeSingle();if(error){writeErr(error);return}base=data?data.dados:null}
    const next=fn(Object.assign({},DEF,base||{}));if(!next)return;
    if(S.mode==='cloud'){S.wseq++;const{error}=await sb.from('registros').upsert({id:'geral',col:'config',ano:null,dados:next});if(error){writeErr(error);return}}
    S.config=next;render(true);
  }finally{salvandoCfg=false}
}
function entrar(){
  if(S.mode==='cloud')return;
  S.mode='cloud';S.store={};S.subs=new Set();S.loaded=new Set();S.slow=false;S.config=null;S.cfgConfirmed=false;
  for(const k in S.timers)clearTimeout(S.timers[k]);S.falhas=new Set();S.tent={};S.timers={};S.ultimaCarga=Date.now();
  sub('config');sub('reservas');sub('metas');
  if(!canal)canal=sb.channel('registros').on('postgres_changes',{event:'*',schema:'public',table:'registros'},p=>{
    S.wseq++;
    if(p.eventType==='DELETE'){if(p.old&&p.old.id)removeAny(p.old.id)}
    else{const r=p.new;if(r.col==='config'){S.config=r.dados}
      else{removeAny(r.id);const k=keyOf(r.col,r.ano);if(S.loaded.has(k))S.store[k].push(Object.assign({},r.dados,{id:r.id}))}}
    schedule()}).subscribe();
  setTimeout(()=>{if(!S.loaded.size){S.slow=true;schedule()}},10000);
  render(true);
}
function sair(){
  if(canal){sb.removeChannel(canal);canal=null}
  const d=$('#dlg');if(d.open)d.close();
  for(const k in S.timers)clearTimeout(S.timers[k]);
  S.mode='login';S.store={};S.config=null;S.subs=new Set();S.loaded=new Set();S.falhas=new Set();S.timers={};render(true);
}
function connect(){
  const c=window.FINANCAS_CONFIG||{};
  const configurado=c.url&&c.key&&!/SEU-PROJETO|COLE_AQUI/.test(c.url+c.key);
  if(!configurado){S.mode='local';render(true);return}
  /* config preenchido mas a biblioteca não carregou (rede ruim): não cair no modo demonstração */
  if(!window.supabase){S.mode='falha';render(true);return}
  sb=window.supabase.createClient(c.url,c.key);
  sb.auth.onAuthStateChange((ev,session)=>{setTimeout(()=>{if(session){S.email=String(session.user&&session.user.email||'').toLowerCase()||null;entrar();schedule()}else{S.email=null;sair()}},0)});
  addEventListener('online',()=>{schedule();reloadAll(true)});
  addEventListener('offline',schedule);
  $('#sair').addEventListener('click',()=>sb.auth.signOut());
}
/* ao voltar para o app: troca para o mês novo se virou o mês, e recarrega se passou mais de 30 s */
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)return;const atual=hoje().slice(0,7);
  if(S.mesHoje!==atual){if(S.mes===S.mesHoje)S.mes=atual;S.mesHoje=atual;render(true)}
  reloadAll();
});
function viewFalha(){
  return h('div',{class:'login'},h('h1',{style:'font-size:24px'},'Não foi possível abrir'),
    h('p',{class:'note'},'O aplicativo não terminou de carregar, provavelmente por falha na internet. Nada foi perdido: os lançamentos ficam no servidor.'),
    h('button',{class:'btn primary',type:'button',onclick:()=>location.reload()},'Recarregar'));
}
function viewLogin(){
  const err=h('p',{class:'err',hidden:true});
  const email=h('input',{type:'email',id:'login-email',autocomplete:'username',required:true});
  const senha=h('input',{type:'password',id:'login-senha',autocomplete:'current-password',required:true});
  const btn=h('button',{class:'btn primary',type:'submit'},'Entrar');
  return h('div',{class:'login'},h('h1',{style:'font-size:26px'},'Entrar'),h('p',{class:'note'},'Use o e-mail e a senha cadastrados no seu Supabase.'),
    h('form',{class:'card',onsubmit:async ev=>{ev.preventDefault();err.hidden=true;btn.disabled=true;
        const{error}=await sb.auth.signInWithPassword({email:email.value.trim(),password:senha.value});btn.disabled=false;
        if(error){err.textContent=/invalid/i.test(error.message)?'E-mail ou senha incorretos.':'Não foi possível entrar. Verifique a internet e tente de novo.';err.hidden=false}}},
      h('div',{class:'fld'},h('label',{for:'login-email'},'E-mail'),email),h('div',{class:'fld'},h('label',{for:'login-senha'},'Senha'),senha),err,btn));
}

/* ---------- cálculos ---------- */
const contaValor=c=>cents(c.valor!=null&&c.valor!==''?c.valor:c.planejado);
function calc(m){
  const E=rows('entradas').filter(x=>x.mes===m),G=rows('gastos').filter(x=>x.mes===m),C=rows('contas').filter(x=>x.mes===m),R=rows('reservas').filter(x=>x.mes===m);
  const entradas=sum(E,x=>cents(x.valor)),gastos=sum(G,x=>cents(x.valor));
  const contasPagas=sum(C.filter(c=>c.pago),contaValor),contasPend=sum(C.filter(c=>!c.pago),contaValor);
  const reservas=sum(R,x=>cents(x.valor));
  const saidas=gastos+contasPagas+reservas;
  return{E,G,C,R,entradas,gastos,contasPagas,contasPend,reservas,saidas,restante:entradas-saidas,
    debito:sum(G.filter(g=>isDebito(g.forma)),x=>cents(x.valor)),credito:sum(G.filter(g=>isCredito(g.forma)),x=>cents(x.valor))};
}
function parcelas(totalC,n){const base=Math.floor(totalC/n);const out=Array(n).fill(base);out[0]+=totalC-base*n;return out}

/* ---------- formulário em diálogo ---------- */
function openForm(o){
  const dlg=$('#dlg'),ctl={};
  const err=h('p',{class:'err',hidden:true});
  const show=()=>{for(const f of o.fields)if(f.showIf){const vis=!!f.showIf(vals());ctl[f.name].wrap.hidden=!vis}};
  const vals=()=>{const v={};for(const f of o.fields){const el=ctl[f.name].el;
    v[f.name]=f.type==='check'?el.checked:f.type==='money'?parseMoney(el.value):f.type==='number'?(parseInt(el.value,10)||null):el.value.trim()}return v};
  const fields=o.fields.map(f=>{
    const id='f-'+f.name;let el;const val=o.values&&o.values[f.name];
    if(f.type==='select'){el=h('select',{id},f.options.map(op=>{const[v,l]=Array.isArray(op)?op:[op,op];return h('option',{value:v},l)}));
      if(val!=null&&val!==''){if(![...el.options].some(x=>x.value===String(val)))el.append(h('option',{value:val},val));el.value=val}}
    else if(f.type==='check')el=h('input',{id,type:'checkbox',checked:!!val});
    else if(f.type==='money')el=h('input',{id,type:'text',inputMode:'decimal',placeholder:'0,00',autocomplete:'off',value:fmtInput(val)});
    else if(f.type==='number')el=h('input',{id,type:'number',min:f.min||1,max:f.max||48,step:1,value:val==null?'':val});
    else el=h('input',{id,type:f.type||'text',value:val==null?'':val,autocomplete:'off',maxLength:f.type==='date'?null:80});
    el.addEventListener('change',show);
    const wrap=f.type==='check'?h('div',{class:'fld check'},el,h('label',{for:id},f.label))
      :h('div',{class:'fld'},h('label',{for:id},f.label),el,f.hint&&h('small',null,f.hint));
    ctl[f.name]={el,wrap};return wrap;
  });
  const packed=[];for(let i=0;i<o.fields.length;i++){const f=o.fields[i],n=o.fields[i+1];
    if(f.half&&n&&n.half){packed.push(h('div',{class:'grid2'},fields[i],fields[i+1]));i++}else packed.push(fields[i])}
  let busy=false;
  const salvar=h('button',{type:'submit',class:'btn primary'},'Salvar');
  const run=async fn=>{if(busy)return;busy=true;salvar.disabled=true;err.hidden=true;
    try{const r=await fn();if(r!==false)dlg.close()}
    catch(e){if(e&&e.field){err.textContent=e.message;err.hidden=false}
      else if(!(e&&e.shown)){err.textContent='Não foi possível concluir. Tente de novo.';err.hidden=false}}
    busy=false;salvar.disabled=false};
  const delBtn=o.onDelete&&h('button',{type:'button',class:'btn danger',onclick(){if(delBtn.dataset.sure){run(o.onDelete)}else{delBtn.dataset.sure='1';delBtn.textContent='Confirmar exclusão'}}},'Excluir');
  const extra=(o.extra||[]).map(x=>{const b=h('button',{type:'button',class:'btn danger',onclick(){if(b.dataset.sure){run(x.run)}else{b.dataset.sure='1';b.textContent='Confirmar: '+x.label.toLowerCase()}}},x.label);return b});
  const form=h('form',{method:'dialog',novalidate:true,onsubmit(ev){ev.preventDefault();run(async()=>{const v=vals();
      for(const f of o.fields){if(ctl[f.name].wrap.hidden)continue;
        if(f.type==='money'&&ctl[f.name].el.value.trim()&&v[f.name]==null){ctl[f.name].el.focus();throw{field:1,message:'Valor inválido em "'+f.label+'". Use o formato 1234,56.'}}
        if(f.required&&(v[f.name]==null||v[f.name]==='')){ctl[f.name].el.focus();throw{field:1,message:'Preencha o campo "'+f.label+'".'}}
        if(f.type==='money'&&v[f.name]!=null&&v[f.name]<0){ctl[f.name].el.focus();throw{field:1,message:'"'+f.label+'" não pode ser negativo.'}}
        if(f.type==='money'&&f.required&&v[f.name]===0){ctl[f.name].el.focus();throw{field:1,message:'Informe em "'+f.label+'" um valor maior que zero.'}}}
      await o.onSave(v)})}},
    h('h2',{id:'dlg-title'},o.title),packed,err,
    h('div',{class:'actions'},h('div',{class:'left'},delBtn,extra),
      h('button',{type:'button',class:'btn ghost',onclick:()=>dlg.close()},'Cancelar'),
      salvar));
  dlg.replaceChildren(form);show();dlg.showModal();
}
const quemField=()=>({name:'quem',label:'Quem',type:'select',options:cfg().pessoas,half:true});
const quemDefault=()=>{const p=cfg().pessoas,eu=euNome(),q=lsGet('fin.quem');return p.includes(eu)?eu:p.includes(q)?q:p[0]};
/* etiqueta "Lançado por" nas listas e relatórios */
const porChip=x=>{if(!x.lancadoPor)return null;const por=nomeDe(x.lancadoPor),alt=x.alteradoPor&&x.alteradoPor!==x.lancadoPor?nomeDe(x.alteradoPor):'';
  /* "Lançado por" só aparece se quem lançou não é a mesma pessoa do campo "Quem", ou se outra pessoa alterou */
  if(por===x.quem&&!alt)return null;return chip((por===x.quem?'':'Lançado por '+por)+(alt?(por===x.quem?'':' · ')+'alterado por '+alt:''),'por')};
const dataDefault=()=>hoje().slice(0,7)===S.mes?hoje():S.mes+'-01';
/* o mês do lançamento segue a data informada */
const mesDaData=(d,padrao)=>/^\d{4}-\d\d-\d\d$/.test(d||'')?d.slice(0,7):padrao;
function avisoMes(mes){if(mes!==S.mes){ensureYear(anoDe(mes));toast('Lançado em '+nomeMes(mes)+', o mês da data informada.')}}

function formEntrada(it){
  openForm({title:it?'Editar entrada':'Nova entrada de '+nomeMes(S.mes),
    values:it||{tipo:cfg().tiposEntrada[0],data:dataDefault(),quem:quemDefault()},
    fields:[{name:'tipo',label:'Tipo',type:'select',options:cfg().tiposEntrada,half:true},{name:'valor',label:'Valor',type:'money',required:true,half:true},
      {name:'descricao',label:'Descrição (opcional)'},{name:'data',label:'Data',type:'date',required:true,half:true},quemField()],
    async onSave(v){lsSet('fin.quem',v.quem);const mes=mesDaData(v.data,it?it.mes:S.mes);
      await put('entradas',Object.assign({},it,v,{mes,ano:anoDe(mes),criado:it?it.criado:Date.now()}));avisoMes(mes)},
    onDelete:it&&(()=>del('entradas',it.id))});
}
function formGasto(it){
  const c=cfg(),cred=v=>isCredito(v.forma);
  openForm({title:it?'Editar gasto':'Novo gasto de '+nomeMes(S.mes),
    values:it||{categoria:c.categorias[0],forma:c.formas[0],data:dataDefault(),quem:quemDefault(),parcelas:1,essencial:false},
    fields:[{name:'descricao',label:'Descrição',required:true},
      {name:'categoria',label:'Categoria',type:'select',options:c.categorias,half:true},{name:'valor',label:it?'Valor':'Valor total',type:'money',required:true,half:true},
      {name:'forma',label:'Forma de pagamento',type:'select',options:c.formas,half:true},{name:'data',label:'Data da compra',type:'date',required:true,half:true},
      {name:'cartao',label:'Cartão',type:'select',options:[['','Sem cartão definido']].concat(c.cartoes.map(x=>[x,x])),showIf:v=>cred(v)&&c.cartoes.length>0},
      {name:'parcelas',label:'Número de parcelas',type:'number',hint:'Cada parcela entra em um mês, a partir do mês escolhido.',showIf:v=>cred(v)&&!it},
      {name:'proximo',label:'Primeira parcela na fatura do mês seguinte',type:'check',showIf:v=>cred(v)&&!it},
      {name:'essencial',label:'Gasto essencial',type:'check'},quemField()],
    async onSave(v){lsSet('fin.quem',v.quem);
      const credito=isCredito(v.forma);if(!credito)v.cartao='';
      if(it){const o=Object.assign({},it,v);delete o.proximo;if(it.parcelas)o.parcelas=it.parcelas;else delete o.parcelas;
        /* parcela fica no mês dela; gasto avulso muda de mês se a data mudar de mês */
        const mes=it.grupo?it.mes:mesDaData(v.data,it.mes);o.mes=mes;o.ano=anoDe(mes);await put('gastos',o);if(!it.grupo)avisoMes(mes);return}
      const n=credito?Math.min(Math.max(v.parcelas||1,1),48):1,total=cents(v.valor),grupo=n>1?newId():'',desloc=credito&&v.proximo?1:0,base=mesDaData(v.data,S.mes);
      if(total<n)throw{field:1,message:'O valor é pequeno demais para '+n+' parcelas.'};
      const ps=parcelas(total,n),agora=Date.now(),lista=[];
      for(let i=0;i<n;i++){const mes=addMes(base,i+desloc);
        const o={descricao:v.descricao,categoria:v.categoria,forma:v.forma,cartao:v.cartao||'',data:v.data,essencial:v.essencial,quem:v.quem,valor:ps[i]/100,mes,ano:anoDe(mes),criado:agora+i};
        if(n>1){o.parcela=i+1;o.parcelas=n;o.grupo=grupo}
        lista.push(o)}
      await putMany('gastos',lista);
      for(const o of lista)ensureYear(o.ano);
      if(n>1)toast(n+' parcelas lançadas, de '+nomeMes(lista[0].mes)+' até '+nomeMes(lista[n-1].mes)+'.');else avisoMes(lista[0].mes)},
    onDelete:it&&(()=>del('gastos',it.id)),
    extra:it&&it.grupo?[{label:'Excluir todas as parcelas',async run(){
      if(S.mode==='cloud'){S.wseq++;const{error}=await sb.from('registros').delete().eq('col','gastos').eq('dados->>grupo',it.grupo);if(error){writeErr(error);throw error}}
      for(const g of rows('gastos').filter(g=>g.grupo===it.grupo))removeLocal('gastos',g.id);schedule()}}]:[]});
}
function formConta(it){
  openForm({title:it?'Editar conta':'Nova conta fixa de '+nomeMes(S.mes),values:it||{pago:false},
    fields:[{name:'nome',label:'Nome',required:true},{name:'planejado',label:'Valor planejado',type:'money',required:true,half:true},
      {name:'valor',label:'Valor real',type:'money',hint:'Vazio usa o planejado.',half:true},
      {name:'dia',label:'Dia do vencimento',type:'number',min:1,max:31,hint:'Opcional. O app avisa quando estiver perto de vencer ou vencida.'},
      {name:'pago',label:'Conta paga',type:'check'},{name:'dataPago',label:'Data do pagamento',type:'date',showIf:v=>v.pago}],
    async onSave(v){if(v.pago&&!v.dataPago)v.dataPago=hoje();if(!v.pago)v.dataPago='';if(v.valor==null)v.valor=null;
      if(v.dia!=null&&(v.dia<1||v.dia>31))throw{field:1,message:'O dia do vencimento vai de 1 a 31.'};if(v.dia==null)delete v.dia;
      await put('contas',Object.assign({},it,v,{mes:it?it.mes:S.mes,ano:anoDe(it?it.mes:S.mes),criado:it?it.criado:Date.now()}))},
    onDelete:it&&(()=>del('contas',it.id))});
}
function formReserva(it){
  const metas=rows('metas');
  const vals=it?Object.assign({},it,{valor:Math.abs(it.valor),mov:it.valor<0?'resgate':'aporte',metaId:metas.some(m=>m.id===it.metaId)?it.metaId:''}):{tipo:cfg().tiposReserva[0],mov:'aporte',data:dataDefault(),quem:quemDefault(),metaId:''};
  openForm({title:it?'Editar reserva ou investimento':'Nova reserva ou investimento de '+nomeMes(S.mes),values:vals,
    fields:[{name:'nome',label:'Nome',required:true},{name:'tipo',label:'Tipo',type:'select',options:cfg().tiposReserva,half:true},
      {name:'mov',label:'Movimento',type:'select',options:[['aporte','Aporte (guardei)'],['resgate','Resgate (retirei)']],half:true},
      {name:'valor',label:'Valor',type:'money',required:true,half:true},{name:'data',label:'Data',type:'date',required:true,half:true},
      {name:'metaId',label:'Conta para a meta',type:'select',options:[['','Nenhuma']].concat(metas.map(m=>[m.id,m.nome])),half:true},quemField()],
    async onSave(v){lsSet('fin.quem',v.quem);const mes=mesDaData(v.data,it?it.mes:S.mes);
      const o=Object.assign({},it,v,{valor:v.mov==='resgate'?-Math.abs(v.valor):Math.abs(v.valor),mes,criado:it?it.criado:Date.now()});delete o.mov;delete o.ano;await put('reservas',o);avisoMes(mes)},
    onDelete:it&&(()=>del('reservas',it.id))});
}
function formMeta(it){
  openForm({title:it?'Editar meta':'Nova meta',values:it||{},
    fields:[{name:'nome',label:'Nome da meta',required:true},{name:'alvo',label:'Valor da meta',type:'money',required:true}],
    async onSave(v){await put('metas',Object.assign({},it,v,{criado:it?it.criado:Date.now()}))},
    onDelete:it&&(()=>del('metas',it.id))});
}
let copiando=false;
async function copiarContas(btn){
  if(copiando)return;copiando=true;if(btn)btn.disabled=true;
  try{
    const m=S.mes,ant=addMes(m,-1);
    if(rows('contas').some(c=>c.mes===m)){toast('Este mês já tem contas.');return}
    const prev=rows('contas').filter(c=>c.mes===ant).sort((a,b)=>a.criado-b.criado),agora=Date.now();
    await putMany('contas',prev.map((c,i)=>Object.assign({nome:c.nome,planejado:c.planejado,valor:null,pago:false,dataPago:'',mes:m,ano:anoDe(m),criado:agora+i},c.dia?{dia:c.dia}:{})));
    toast(prev.length+(prev.length===1?' conta copiada':' contas copiadas')+' de '+nomeMes(ant)+'.');
  }catch(_){/* o erro já apareceu no aviso */}
  finally{copiando=false;if(btn&&btn.isConnected)btn.disabled=false}
}

/* ---------- telas ---------- */
function card(title,tot,actions,...body){
  const corpo=body.flat(9).filter(Boolean),vazio=corpo.length===1&&corpo[0].classList&&corpo[0].classList.contains('empty');
  return h('section',{class:'card'+(vazio?' vazio':'')},h('header',null,h('h2',null,title),tot!=null&&h('span',{class:'tot num'},tot),actions),corpo)}
const addBtn=(label,fn)=>h('button',{class:'btn small primary',type:'button',onclick:fn},'+ '+label);
/* linha de lançamento: textos simples viram uma linha "Mercado · Débito · 15/12 · Joel"; etiquetas ficam só para o que é exceção */
function row(o){
  const txt=o.meta.filter(x=>typeof x==='string'&&x),els=o.meta.filter(x=>x&&typeof x!=='string');
  return h('div',{class:'row'+(o.check?'':' nocheck')+(o.rowCls?' '+o.rowCls:'')},o.check,
    h('button',{class:'hit',type:'button',onclick:o.onclick,'aria-label':'Editar '+o.title},
      h('span',{class:'t'},o.icon?h('span',{class:'ico','aria-hidden':'true'},o.icon):null,o.title),h('span',{class:'v num '+(o.cls||'')},o.value),
      h('span',{class:'m'},txt.length?h('span',{class:'mt'},txt.join(' · ')):null,els)));
}
const diaMes=d=>dataBR(d).slice(0,5);
/* situação da conta fixa pelo dia de vencimento */
function situacaoConta(x){
  if(x.pago)return{cls:'ok',txt:'Paga'+(x.dataPago?' em '+diaMes(x.dataPago):'')};
  if(!x.dia)return{cls:'late',txt:'A pagar'};
  const[y,mo]=x.mes.split('-').map(Number),dia=Math.min(x.dia,new Date(y,mo,0).getDate()),venc=x.mes+'-'+pad(dia);
  const dias=Math.round((new Date(venc+'T12:00:00')-new Date(hoje()+'T12:00:00'))/864e5);
  if(dias<0)return{cls:'vencida',txt:'Vencida há '+(-dias)+(dias===-1?' dia':' dias'),vencida:true};
  if(dias===0)return{cls:'vencida',txt:'Vence hoje',perto:true};
  if(dias<=3)return{cls:'late',txt:'Vence em '+dias+(dias===1?' dia':' dias'),perto:true};
  return{cls:'late',txt:'Vence dia '+pad(dia)};
}
const ordemContas=(a,b)=>(a.dia||99)-(b.dia||99)||a.criado-b.criado;
/* escolher o mês tocando no título */
function escolherMes(){
  const dlg=$('#dlg');let ano=anoDe(S.mes);
  const tit=h('h2',{id:'dlg-title',class:'num'}),grade=h('div',{class:'meses'});
  const desenha=()=>{tit.textContent=String(ano);grade.replaceChildren(...MESES.map((n,i)=>{const m=ano+'-'+pad(i+1);
    return h('button',{type:'button',class:'btn'+(m===S.mes?' primary':'')+(m===hoje().slice(0,7)?' atual':''),'aria-current':m===S.mes?'date':null,onclick:()=>{dlg.close();go(m)}},n.slice(0,3))}))};
  dlg.replaceChildren(h('div',{class:'picker'},
    h('div',{class:'picker-top'},h('button',{class:'btn',type:'button','aria-label':'Ano anterior',onclick:()=>{ano--;desenha()}},'‹'),tit,h('button',{class:'btn',type:'button','aria-label':'Próximo ano',onclick:()=>{ano++;desenha()}},'›')),
    grade,h('div',{class:'actions'},h('button',{class:'btn ghost',type:'button',onclick:()=>{dlg.close();go(hoje().slice(0,7))}},'Mês atual'),h('button',{class:'btn',type:'button',onclick:()=>dlg.close()},'Fechar'))));
  desenha();dlg.showModal();
}
const chip=(t,cls)=>t?h('span',{class:'chip'+(cls?' '+cls:'')},t):null;
function stepper(label,prev,next,extra,onTitle){
  return h('div',{class:'bar-top'},h('div',{class:'stepper'},
    h('button',{type:'button','aria-label':'Anterior',onclick:prev},'‹'),
    h('h1',null,onTitle?h('button',{type:'button',class:'titulo',onclick:onTitle,title:'Escolher o mês'},label,h('span',{class:'seta','aria-hidden':'true'},'▾')):label),
    h('button',{type:'button','aria-label':'Próximo',onclick:next},'›')),extra);
}
/* faixa de destaque: quanto resta para gastar no mês */
function hero(c){
  const usado=c.entradas>0?Math.min(100,Math.max(0,c.saidas/c.entradas*100)):c.saidas>0?100:0;
  const venc=c.C.filter(x=>situacaoConta(x).vencida),perto=c.C.filter(x=>situacaoConta(x).perto);
  const info=[c.entradas>0?pct(Math.max(c.restante,0),c.entradas)+' das entradas':'Nenhuma entrada lançada',
    c.C.length?(c.contasPend?'faltam '+brl(c.contasPend)+' em contas':'todas as contas pagas'):null,
    c.contasPend?'sobra depois das contas: '+brl(c.restante-c.contasPend):null].filter(Boolean);
  return h('section',{class:'hero'+(c.restante<0?' neg':''),'aria-label':'Resumo do mês'},
    h('div',{class:'hero-top'},h('span',null,c.restante<0?'Saídas acima das entradas':'Resta para gastar'),h('strong',{class:'num'},brl(c.restante))),
    h('div',{class:'hero-bar',role:'img','aria-label':'Usado '+Math.round(usado)+'% das entradas'},h('i',{style:'width:'+usado+'%'})),
    h('p',{class:'hero-info num'},info.join(' · ')),
    venc.length||perto.length?h('p',{class:'hero-alerta'},venc.length?'⚠ '+venc.length+(venc.length===1?' conta vencida: ':' contas vencidas: ')+venc.map(x=>x.nome).join(', '):
      '⏰ Vence em breve: '+perto.map(x=>x.nome+' ('+situacaoConta(x).txt.toLowerCase()+')').join(', ')):null);
}
function donut(c){
  const base=Math.max(c.entradas,1),frac=Math.max(0,Math.min(1,c.restante/base)),R=70,L=2*Math.PI*R;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 180 180');svg.setAttribute('role','img');
  svg.setAttribute('aria-label','Resta '+pct(Math.max(c.restante,0),c.entradas)+' das entradas');
  const mk=(stroke,dash)=>{const ci=document.createElementNS('http://www.w3.org/2000/svg','circle');ci.setAttribute('cx',90);ci.setAttribute('cy',90);ci.setAttribute('r',R);ci.setAttribute('fill','none');ci.setAttribute('stroke-width',22);ci.style.stroke=stroke;if(dash)ci.setAttribute('stroke-dasharray',dash);return ci};
  svg.append(mk(c.restante<0?'var(--bad)':'var(--line)'));if(frac>0)svg.append(mk('var(--accent)',(L*frac)+' '+L));
  return h('div',{class:'donut'},svg,h('div',null,h('b',{class:'num '+(c.restante<0?'neg':'')},brl(c.restante)),h('small',null,c.restante<0?'acima das entradas':pct(Math.max(c.restante,0),c.entradas)+' das entradas')));
}
/* chaves ainda sem dados: mostra "Carregando…" ou o erro com "Tentar de novo", nunca zeros falsos */
const faltando=keys=>S.mode==='cloud'?keys.filter(k=>!S.loaded.has(k)):[];
function aguardando(keys,texto){
  const erro=keys.some(k=>S.falhas.has(k))||!navigator.onLine;
  return h('div',{class:'banner'+(erro?' erro':''),role:'status'},erro?[
    h('span',null,'Não foi possível carregar '+texto+'. Verifique a internet; o app tenta de novo sozinho.'),
    h('button',{class:'btn small',type:'button',onclick:()=>{for(const k of keys)S.tent[k]=0;recarregar(keys)}},'Tentar de novo')]:
    h('span',null,'Carregando '+texto+'…'));
}
function viewMes(){
  ensureYear(anoDe(S.mes));ensureYear(anoDe(addMes(S.mes,-1)));
  const m=S.mes,c=calc(m),p=calc(addMes(m,-1)),conf=cfg();
  /* variação contra o mês anterior; bomSubir diz se subir é bom (verde) ou ruim (vermelho) */
  const variacao=(val,prev,bomSubir)=>{
    if(prev<=0)return val>0?h('em',{class:'var'},'Novo neste mês'):null;
    const r=Math.round((val-prev)/prev*100);
    const cls=r===0?'':((r>0)===bomSubir?'pos':'neg');
    return h('em',{class:'var num '+cls,title:r===0?'Igual ao mês anterior':Math.abs(r)+'% '+(r>0?'a mais':'a menos')+' que o mês anterior'},(r>0?'▲ ':r<0?'▼ ':'= ')+Math.abs(r).toLocaleString('pt-BR')+'%'+(r===0?'':' vs. mês anterior'));
  };
  const kpi=(cls,label,val,prev,bomSubir)=>h('div',{class:'kpi '+cls},h('small',null,label),h('strong',{class:'num'},brl(val)),h('span',{class:'num'},'Mês anterior: '+brl(prev)),variacao(val,prev,bomSubir));
  const out=[];
  out.push(stepper(nomeMes(m),()=>go(addMes(m,-1)),()=>go(addMes(m,1)),
    h('div',{style:'display:flex;gap:8px;flex-wrap:wrap'},hoje().slice(0,7)!==m&&h('button',{class:'btn small',type:'button',onclick:()=>go(hoje().slice(0,7)),'aria-label':'Ir para o mês atual'},h('span',{class:'so-largo'},'Ir para o mês atual'),h('span',{class:'so-curto'},'Hoje')),
      h('button',{class:'btn small',type:'button',onclick:exportarPDF,'aria-label':'Exportar PDF'},h('span',{class:'so-largo'},'Exportar '),'PDF')),escolherMes));
  const falta=faltando([...new Set([anoDe(m),anoDe(addMes(m,-1))])].flatMap(y=>YEARLY.map(col=>keyOf(col,y))).concat(['reservas','metas','config']));
  S.mesPronto=!falta.length;
  if(falta.length){out.push(aguardando(falta,'os lançamentos de '+nomeMes(m)));return out}
  out.push(h('p',{class:'print-only'},'Finanças da casa · Resumo de '+nomeMes(m)+' · gerado em '+dataBR(hoje())));
  if(S.email&&!(cfg().usuarios||{})[S.email])out.push(h('div',{class:'banner'},h('span',null,'Como você quer aparecer nos lançamentos? Hoje aparece "'+euNome()+'".'),h('a',{class:'btn small',href:'#ajustes'},'Definir meu nome')));
  if(S.mode==='local')out.push(h('div',{class:'banner'},'Modo de demonstração: o Supabase ainda não foi configurado. O que você lançar aqui vale só até fechar a página. Preencha o arquivo config.js seguindo o README.'));
  out.push(hero(c));
  const resumo=[];
  resumo.push(h('div',{class:'kpis'},kpi('in','Entradas',c.entradas,p.entradas,true),kpi('out','Saídas',c.saidas,p.saidas,false),kpi('res','Reservas e investimentos',c.reservas,p.reservas,true),kpi('pay','Uso do débito',c.debito,p.debito,false),kpi('pay','Uso do crédito',c.credito,p.credito,false)));

  /* painéis */
  const leg=(a,b,cls)=>h('div',{class:cls},h('span',null,a),h('span',{class:'num'},b));
  const pRest=card('Para onde foi o dinheiro',null,null,donut(c),h('div',{class:'legend'},
    leg('Contas pagas',brl(c.contasPagas)),leg('Gastos',brl(c.gastos)),leg('Reservas e investimentos',brl(c.reservas)),
    leg('Contas ainda a pagar',brl(c.contasPend),'hl'),leg('Sobra depois das contas a pagar',brl(c.restante-c.contasPend))));
  const maxC=Math.max(1,...c.C.map(x=>Math.max(cents(x.planejado),contaValor(x))));
  const pContas=card('Contas: planejado e real',null,null,c.C.length?h('div',{class:'hb'},c.C.slice().sort(ordemContas).map(x=>{const pl=cents(x.planejado),re=contaValor(x);
    return h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,icone(x.nome)+' '+x.nome),h('span',{class:'num'},brl(pl)+' → '+brl(re))),
      h('div',{class:'track'},h('i',{class:'plan',style:'width:'+(pl/maxC*100)+'%'})),h('div',{class:'track'},h('i',{class:re>pl?'over':'',style:'width:'+(re/maxC*100)+'%'})))})):h('p',{class:'empty'},'Cadastre as contas fixas para comparar o planejado com o que foi pago.'));
  const cats={};for(const g of c.G)cats[g.categoria||'Outros']=(cats[g.categoria||'Outros']||0)+cents(g.valor);
  const catList=Object.entries(cats).sort((a,b)=>b[1]-a[1]),maxCat=Math.max(1,...catList.map(x=>x[1]));
  const ess=sum(c.G.filter(g=>g.essencial),x=>cents(x.valor));
  /* orçamento mensal por categoria (Ajustes): alerta a partir de 80% do limite */
  const orc={};for(const[k,v]of Object.entries(conf.orcamentos||{}))if(cents(v)>0)orc[k]=cents(v);
  const alertas=Object.entries(orc).map(([k,lim])=>({k,lim,g:cats[k]||0})).filter(a=>a.g>=a.lim*0.8).sort((a,b)=>b.g/b.lim-a.g/a.lim);
  if(alertas.length){const estourou=alertas.some(a=>a.g>a.lim);
    out.push(h('div',{class:'banner '+(estourou?'erro':'aviso'),role:'status'},h('div',{class:'alertas'},h('b',null,'Orçamento do mês'),
      alertas.map(a=>h('span',{class:'num'},a.g>a.lim?'⚠ '+a.k+': passou do limite em '+brl(a.g-a.lim)+' ('+brl(a.g)+' de '+brl(a.lim)+')'
        :a.k+': '+Math.round(a.g/a.lim*100)+'% do limite ('+brl(a.g)+' de '+brl(a.lim)+')')))))}
  const pCat=card('Gastos por categoria',null,null,catList.length?[h('div',{class:'hb'},catList.map(([n,v])=>{const lim=orc[n];
    return h('div',{class:'hb-row'},
      h('div',{class:'lab'},h('span',null,icone(n)+' '+n),h('span',{class:'num'},lim?brl(v)+' de '+brl(lim)+' · '+Math.round(v/lim*100)+'% do limite':brl(v)+' · '+pct(v,c.gastos))),
      h('div',{class:'track'},h('i',{class:lim&&v>lim?'over':'',style:'width:'+(lim?Math.min(100,v/lim*100):v/maxCat*100)+'%'})))})),
    (()=>{const mg=c.G.slice().sort((a,b)=>cents(b.valor)-cents(a.valor))[0];return h('p',{class:'note num',style:'margin-top:10px'},'Maior categoria: '+catList[0][0]+' ('+brl(catList[0][1])+') · Maior gasto: '+(mg.descricao||mg.categoria)+' ('+brl(cents(mg.valor))+')')})(),
    h('p',{class:'note num',style:'margin-top:4px'},'Essenciais: '+brl(ess)+' ('+pct(ess,c.gastos)+') · Não essenciais: '+brl(c.gastos-ess))]:h('p',{class:'empty'},'Os gastos do mês aparecem aqui divididos por categoria.'));
  resumo.push(h('div',{class:'panels'},pRest,pContas,pCat));

  /* metas */
  const metas=rows('metas').slice().sort((a,b)=>a.criado-b.criado),allR=rows('reservas');
  resumo.push(card('Metas',null,addBtn('Meta',()=>formMeta()),metas.length?h('div',{class:'metas'},metas.map(mt=>{
    const mine=allR.filter(r=>r.metaId===mt.id&&r.mes<=m),tot=sum(mine,r=>cents(r.valor)),mesV=sum(mine.filter(r=>r.mes===m),r=>cents(r.valor)),alvo=cents(mt.alvo),falta=Math.max(0,alvo-tot);
    return h('button',{class:'meta',type:'button',onclick:()=>formMeta(mt),'aria-label':'Editar meta '+mt.nome},
      h('h3',null,h('span',null,mt.nome),h('span',{class:'num'},brl(alvo))),
      h('dl',{class:'num'},h('dt',null,'Reservado neste mês'),h('dd',null,brl(mesV)),h('dt',null,'Total já reservado'),h('dd',null,brl(tot)),h('dt',null,'Falta para completar'),h('dd',null,falta?brl(falta):'Meta completa')),
      h('div',{class:'track'},h('i',{class:'res',style:'width:'+Math.min(100,alvo?tot/alvo*100:0)+'%'})))
  })):h('p',{class:'empty'},'Crie uma meta (reserva de emergência, um curso, uma viagem) e ligue a ela os valores guardados em Reservas e investimentos.')));

  /* listas */
  const byData=(a,b)=>(b.data||'').localeCompare(a.data||'')||b.criado-a.criado;
  const lEnt=card('Entradas',brl(c.entradas),addBtn('Entrada',()=>formEntrada()),c.E.length?h('div',{class:'rows'},c.E.slice().sort(byData).map(x=>row({title:x.descricao?x.tipo+' · '+x.descricao:x.tipo,icon:icone(x.tipo),value:brl(cents(x.valor)),cls:'pos',onclick:()=>formEntrada(x),
    meta:[pct(cents(x.valor),c.entradas)+' do total',diaMes(x.data),x.quem,porChip(x)]}))):h('p',{class:'empty'},'Nenhuma entrada neste mês. Lance salário, benefícios, auxílio-alimentação, 13º, férias ou bônus.'));
  const prevTem=rows('contas').some(x=>x.mes===addMes(m,-1));
  const lContas=card('Contas fixas',brl(c.contasPagas+c.contasPend),[prevTem&&!c.C.length&&h('button',{class:'btn small',type:'button',disabled:copiando,onclick:ev=>copiarContas(ev.currentTarget)},'Copiar do mês anterior'),addBtn('Conta',()=>formConta())],
    c.C.length?h('div',{class:'rows'},c.C.slice().sort(ordemContas).map(x=>{
      const cb=h('input',{type:'checkbox',checked:!!x.pago,'aria-label':'Marcar '+x.nome+' como paga',onchange(){put('contas',Object.assign({},x,{pago:cb.checked,dataPago:cb.checked?(x.dataPago||hoje()):''})).catch(()=>{cb.checked=!cb.checked})}});
      const st=situacaoConta(x);
      return row({check:cb,title:x.nome,icon:icone(x.nome),value:brl(contaValor(x)),onclick:()=>formConta(x),rowCls:st.vencida?'vencida':'',
        meta:['Planejado '+brl(cents(x.planejado)),x.dia&&x.pago?'vence dia '+pad(x.dia):'',chip(st.txt,st.cls),porChip(x)]})})):
    h('p',{class:'empty'},'Nenhuma conta fixa neste mês. Cadastre aluguel, condomínio, água, luz, internet e parcelas fixas.'));
  const porCartao={};for(const g of c.G)if(isCredito(g.forma)){const k=g.cartao||'Crédito';porCartao[k]=(porCartao[k]||0)+cents(g.valor)}
  const pares=c.G.slice().sort(byData).map(x=>[x,row({title:x.descricao||x.categoria,value:brl(cents(x.valor)),onclick:()=>formGasto(x),
      icon:icone(x.categoria),meta:[x.categoria,x.forma+(x.cartao?' '+x.cartao:''),diaMes(x.data),x.quem,x.parcelas?chip(x.parcela+'/'+x.parcelas,'acc'):null,x.essencial?chip('Essencial','ok'):null,porChip(x)]})]);
  const lGastos=card('Gastos',brl(c.gastos),addBtn('Gasto',()=>formGasto()),
    Object.keys(porCartao).length?h('p',{class:'note num',style:'margin-bottom:8px'},'Fatura do mês: '+Object.entries(porCartao).map(([k,v])=>k+' '+brl(v)).join(' · ')):null,
    c.G.length>=4?filtroGastos(pares):null,
    c.G.length?h('div',{class:'rows'},pares.map(p=>p[1])):
    h('p',{class:'empty'},'Nenhum gasto neste mês. Lance compras no débito, Pix, dinheiro ou crédito, à vista ou parcelado.'));
  const acum={};for(const r of allR)if(r.mes<=m)acum[r.tipo||'Outros']=(acum[r.tipo||'Outros']||0)+cents(r.valor);
  const acumTot=sum(Object.values(acum),x=>x);
  const metaNome=id=>{const mt=metas.find(z=>z.id===id);return mt?mt.nome:''};
  const lRes=card('Reservas e investimentos',brl(c.reservas),addBtn('Reserva',()=>formReserva()),
    Object.keys(acum).length?h('p',{class:'note num',style:'margin-bottom:8px'},'Acumulado até '+nomeMes(m)+': '+brl(acumTot)+' ('+Object.entries(acum).map(([k,v])=>k+' '+brl(v)).join(' · ')+')'):null,
    c.R.length?h('div',{class:'rows'},c.R.slice().sort(byData).map(x=>row({title:x.nome,icon:icone(x.tipo),value:brl(cents(x.valor)),cls:x.valor<0?'neg':'',onclick:()=>formReserva(x),
      meta:[x.tipo,x.metaId&&metaNome(x.metaId)?'meta '+metaNome(x.metaId):'',diaMes(x.data),x.quem,x.valor<0?chip('Resgate','late'):null,porChip(x)]}))):
    h('p',{class:'empty'},'Nada guardado neste mês. Lance reserva de emergência, renda fixa, renda variável ou valores para uma meta.'));
  /* no celular: abas "Resumo" e "Lançamentos"; no computador e no PDF aparece tudo */
  const abas=[['resumo','Resumo'],['lancamentos','Lançamentos']];
  out.push(h('div',{class:'seg abas-mes',role:'tablist','aria-label':'Parte do mês'},abas.map(([k,l])=>h('button',{type:'button',role:'tab','aria-selected':String(S.mesAba===k),'aria-pressed':String(S.mesAba===k),
    onclick(){S.mesAba=k;try{sessionStorage.setItem('fin.aba',k)}catch(_){}render(true);window.scrollTo(0,0)}},l))));
  out.push(h('div',{class:'mes-corpo aba-'+S.mesAba},h('div',{class:'so-resumo'},resumo),h('div',{class:'so-lanc'},h('div',{class:'lists'},lGastos,lContas,lEnt,lRes))));
  return out;
}
/* busca e filtros da lista de gastos: esconde linhas sem redesenhar a tela, para não perder o foco ao digitar */
function filtroGastos(pares){
  const f=S.filtro||(S.filtro={q:'',cat:'',quem:'',forma:''});
  const info=h('p',{class:'note num filtro-info','aria-live':'polite'});
  const distintos=k=>[...new Set(pares.map(([x])=>x[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const aplicar=()=>{let n=0,t=0;const q=norm(f.q.trim());
    for(const[x,el]of pares){const ok=(!f.cat||x.categoria===f.cat)&&(!f.quem||x.quem===f.quem)&&(!f.forma||x.forma===f.forma)&&
        (!q||norm([x.descricao,x.categoria,x.forma,x.cartao,x.quem,dataBR(x.data)].join(' ')).includes(q));
      el.hidden=!ok;if(ok){n++;t+=cents(x.valor)}}
    const ativo=f.q.trim()||f.cat||f.quem||f.forma;limpar.hidden=!ativo;
    info.textContent=ativo?(n?n+' de '+pares.length+' gastos · '+brl(t):'Nenhum gasto encontrado com esses filtros.'):''};
  const sel=(k,campo,todos)=>{const op=distintos(campo);if(f[k]&&!op.includes(f[k]))f[k]='';
    return h('select',{'aria-label':todos,onchange(e){f[k]=e.target.value;aplicar()}},h('option',{value:''},todos),op.map(v=>h('option',{value:v,selected:f[k]===v},v)))};
  const busca=h('input',{type:'search',placeholder:'Buscar gasto',value:f.q,'aria-label':'Buscar gasto',autocomplete:'off',oninput(e){f.q=e.target.value;aplicar()}});
  const limpar=h('button',{class:'btn small ghost',type:'button',onclick(){S.filtro=null;render(true)}},'Limpar filtros');
  const el=h('div',{class:'filtro'},busca,h('div',{class:'filtro-sel'},sel('cat','categoria','Categorias'),sel('quem','quem','Pessoas'),sel('forma','forma','Formas')),h('div',{class:'filtro-pe'},info,limpar));
  aplicar();return el;
}
function periodoAtual(){
  const y=anoDe(S.mes),mo=Number(S.mes.slice(5)),lista=(ini,n)=>Array.from({length:n},(_,i)=>y+'-'+pad(ini+i));
  if(S.per==='semana'){const ini=S.semana||segundaDe(hoje()),fim=addDias(ini,6);return{semana:true,ini,fim,label:'Semana de '+dataBR(ini).slice(0,5)+' a '+dataBR(fim)}}
  if(S.per==='trimestre'){const q=Math.floor((mo-1)/3);return{label:(q+1)+'º trimestre de '+y,meses:lista(q*3+1,3),passo:3}}
  if(S.per==='semestre'){const sm=mo<=6?0:1;return{label:(sm+1)+'º semestre de '+y,meses:lista(sm*6+1,6),passo:6}}
  if(S.per==='ano')return{label:String(y),meses:lista(1,12),passo:12};
  return{label:nomeMes(S.mes),meses:[S.mes],passo:1};
}
function dadosPeriodo(P){
  let E,G,C,R;
  if(P.semana){
    const dentro=d=>!!d&&d>=P.ini&&d<=P.fim;
    ensureYear(anoDe(P.ini));ensureYear(anoDe(P.fim));
    /* compra de dezembro com 1ª parcela na fatura seguinte fica guardada no ano seguinte */
    if(P.fim.slice(5,7)==='12')ensureYear(anoDe(P.fim)+1);
    E=rows('entradas').filter(x=>dentro(x.data));
    G=rows('gastos').filter(x=>dentro(x.data)&&!(x.parcela>1));
    C=rows('contas').filter(x=>x.pago&&dentro(x.dataPago));
    R=rows('reservas').filter(x=>dentro(x.data));
  }else{
    ensureYear(anoDe(P.meses[0]));const set=new Set(P.meses);
    E=rows('entradas').filter(x=>set.has(x.mes));G=rows('gastos').filter(x=>set.has(x.mes));
    C=rows('contas').filter(x=>set.has(x.mes)&&x.pago);R=rows('reservas').filter(x=>set.has(x.mes));
  }
  const entradas=sum(E,x=>cents(x.valor)),gastos=sum(G,x=>cents(x.valor)),contas=sum(C,contaValor),reservas=sum(R,x=>cents(x.valor));
  return{E,G,C,R,entradas,gastos,contas,reservas,saidas:gastos+contas+reservas,saldo:entradas-gastos-contas-reservas};
}
function viewPeriodos(){
  const P=periodoAtual(),D=dadosPeriodo(P),out=[];
  const mover=n=>{if(P.semana){S.semana=addDias(P.ini,7*n);render(true)}else go(addMes(S.mes,P.passo*n))};
  const abrirMes=m=>{S.view='mes';location.hash='mes';go(m)};
  out.push(h('div',{class:'seg seg-per',role:'group','aria-label':'Tipo de período'},[['semana','Semana'],['mes','Mês'],['trimestre','Trimestre'],['semestre','Semestre'],['ano','Ano']].map(([k,l])=>
    h('button',{type:'button','aria-pressed':String(S.per===k),onclick(){const era=S.per;S.per=k;if(k==='semana'&&era!=='semana')S.semana=segundaDe(hoje().slice(0,7)===S.mes?hoje():S.mes+'-01');render(true)}},l))));
  out.push(stepper(P.label,()=>mover(-1),()=>mover(1),h('button',{class:'btn small',type:'button',onclick:exportarPDF,'aria-label':'Exportar PDF'},h('span',{class:'so-largo'},'Exportar '),'PDF')));
  const anos=P.semana?[anoDe(P.ini),anoDe(P.fim)]:[anoDe(P.meses[0])];
  const falta=faltando([...new Set(anos)].flatMap(y=>YEARLY.map(col=>keyOf(col,y))).concat(['reservas']));
  if(falta.length){out.push(aguardando(falta,'os lançamentos de '+P.label.toLowerCase().replace(/^semana/,'a semana')));return out}
  out.push(h('p',{class:'print-only'},'Finanças da casa · Resumo '+(P.semana?'da '+P.label.toLowerCase():'de '+P.label)+' · gerado em '+dataBR(hoje())));
  const tot=(cls,label,v)=>h('div',{class:'kpi '+cls},h('small',null,label),h('strong',{class:'num'},brl(v)));
  out.push(h('div',{class:'kpis'},tot('in','Entradas',D.entradas),tot('out','Saídas',D.saidas),tot('res','Guardado',D.reservas),tot('pay','Saldo do período',D.saldo)));
  if(P.semana)out.push(h('p',{class:'note'},'A semana usa a data de cada lançamento. Contas fixas entram pela data do pagamento, e de uma compra parcelada só entra a primeira parcela.'));
  const bars=(obj,total,vazio)=>{const l=Object.entries(obj).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...l.map(x=>x[1]));
    return l.length?h('div',{class:'hb'},l.map(([n,v])=>h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,n),h('span',{class:'num'},brl(v)+' · '+pct(v,total))),h('div',{class:'track'},h('i',{style:'width:'+(v/mx*100)+'%'}))))):h('p',{class:'empty'},vazio)};
  const cats={},tipos={};
  for(const g of D.G)cats[g.categoria||'Outros']=(cats[g.categoria||'Outros']||0)+cents(g.valor);
  for(const e of D.E)tipos[e.tipo||'Outros']=(tipos[e.tipo||'Outros']||0)+cents(e.valor);
  const maiores=D.G.map(g=>({t:g.descricao||g.categoria,v:cents(g.valor),m:[chip(g.categoria,'acc'),chip(g.forma),g.parcelas?chip('Parcela '+g.parcela+'/'+g.parcelas+' · '+nomeMes(g.mes)):null,chip(dataBR(g.data)),porChip(g)]}))
    .concat(D.C.map(c=>({t:c.nome,v:contaValor(c),m:[chip('Conta fixa','acc'),chip(dataBR(c.dataPago)),porChip(c)]}))).sort((a,b)=>b.v-a.v).slice(0,5);
  const topCat=Object.entries(cats).sort((a,b)=>b[1]-a[1])[0];
  out.push(h('div',{class:'panels'},
    card('Maiores saídas do período',null,null,maiores.length?[topCat&&h('p',{class:'note num',style:'margin-bottom:6px'},'Categoria que mais pesou: '+topCat[0]+', com '+brl(topCat[1])+' ('+pct(topCat[1],D.gastos)+' dos gastos)'),
      h('div',{class:'rows'},maiores.map((x,i)=>h('div',{class:'row nocheck'},h('div',{class:'hit'},h('span',{class:'t'},(i+1)+'. '+x.t),h('span',{class:'v num'},brl(x.v)),h('span',{class:'m'},x.m.filter(Boolean))))))]:h('p',{class:'empty'},'Nenhum gasto ou conta paga neste período.')),
    card('Gastos por categoria',brl(D.gastos),null,bars(cats,D.gastos,'Os gastos do período aparecem aqui por categoria.')),
    card('Entradas por tipo',brl(D.entradas),null,bars(tipos,D.entradas,'Salário, 13º, férias e bônus do período aparecem aqui.')),
    (()=>{/* saídas (gastos e contas pagas) agrupadas por quem lançou */
      const porQuem={},nome=x=>x.lancadoPor?nomeDe(x.lancadoPor):'Sem registro';
      for(const g of D.G)porQuem[nome(g)]=(porQuem[nome(g)]||0)+cents(g.valor);
      for(const c of D.C)porQuem[nome(c)]=(porQuem[nome(c)]||0)+contaValor(c);
      return card('Saídas por quem lançou',brl(D.gastos+D.contas),null,bars(porQuem,D.gastos+D.contas,'Os gastos e as contas pagas do período aparecem aqui, separados por quem lançou.'))})()));
  if(P.semana){
    const dias=Array.from({length:7},(_,i)=>addDias(P.ini,i)),nomes=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
    const porDia=dias.map(d=>sum(D.G.filter(g=>g.data===d),g=>cents(g.valor))+sum(D.C.filter(c=>c.dataPago===d),contaValor)),mx=Math.max(1,...porDia);
    out.push(card('Saídas por dia',null,null,h('div',{class:'hb'},dias.map((d,i)=>h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,nomes[i]+' '+dataBR(d).slice(0,5)),h('span',{class:'num'},brl(porDia[i]))),h('div',{class:'track'},h('i',{style:'width:'+(porDia[i]/mx*100)+'%'})))))));
  }else if(P.meses.length>1){
    const cs=P.meses.map(calc),max=Math.max(1,...cs.map(c=>Math.max(c.entradas,c.saidas))),T=k=>sum(cs,c=>c[k]),nm=m=>MESES[Number(m.slice(5))-1];
    out.push(card('Entradas e saídas por mês',null,h('span',{class:'note'},'Verde: entradas · Vermelho: saídas'),h('div',{class:'year-chart'},cs.map((c,i)=>
      h('button',{class:'col',type:'button',title:nm(P.meses[i])+': entradas '+brl(c.entradas)+', saídas '+brl(c.saidas),onclick:()=>abrirMes(P.meses[i])},
        h('div',{class:'bars'},h('i',{style:'height:'+(c.entradas/max*100)+'%'}),h('i',{style:'height:'+(c.saidas/max*100)+'%'})),h('small',null,nm(P.meses[i]).slice(0,3)))))));
    const td=(v,cls)=>h('td',{class:'num '+(cls||'')},brl(v));
    out.push(card('Resumo mês a mês',null,null,h('div',{class:'scroll'},h('table',null,
      h('thead',null,h('tr',null,['Mês','Entradas','Contas','Gastos','Reservas','Saldo'].map(x=>h('th',null,x)))),
      h('tbody',null,cs.map((c,i)=>h('tr',{tabindex:0,title:'Abrir '+nomeMes(P.meses[i]),onclick:()=>abrirMes(P.meses[i]),onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();abrirMes(P.meses[i])}}},h('td',null,nm(P.meses[i])),td(c.entradas),td(c.contasPagas),td(c.gastos),td(c.reservas),td(c.restante,c.restante<0?'neg':'')))),
      h('tfoot',null,h('tr',null,h('td',null,'Total'),td(T('entradas')),td(T('contasPagas')),td(T('gastos')),td(T('reservas')),td(T('restante'),T('restante')<0?'neg':'')))))));
  }
  return out;
}
/* ---------- nome de quem está logado ---------- */
function cardUsuario(){
  const inp=h('input',{type:'text',id:'meu-nome',value:(cfg().usuarios||{})[S.email]||'',placeholder:euNome(),maxLength:30,autocomplete:'given-name','aria-label':'Seu nome'});
  return card('Seu nome no aplicativo',null,null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Conectado como '+S.email+'. Este nome aparece no topo da página e em cada lançamento que você fizer, inclusive nos relatórios e no PDF.'),
    h('form',{class:'addline',onsubmit(ev){ev.preventDefault();const n=inp.value.trim().replace(/\s+/g,' ');if(!n){toast('Escreva seu nome.');inp.focus();return}
      saveConfig(f=>{const u=Object.assign({},f.usuarios||{},{[S.email]:n}),usados=Object.values(f.usuarios||{});let p=f.pessoas.slice();
        /* entra na lista de Pessoas no lugar de um "Pessoa 1/2" ainda não usado */
        if(!p.includes(n)){const i=p.findIndex(x=>/^Pessoa \d+$/.test(x)&&!usados.includes(x));if(i>=0)p[i]=n;else p.push(n)}
        return Object.assign({},f,{usuarios:u,pessoas:p})});toast('Pronto, '+n+'.')}},inp,h('button',{class:'btn',type:'submit'},'Salvar')));
}

/* ---------- aparência: automático, claro ou escuro ---------- */
function aplicarTema(){
  const t=lsGet('fin.tema'),r=document.documentElement;
  if(t==='claro')r.dataset.theme='light';else if(t==='escuro')r.dataset.theme='dark';else delete r.dataset.theme;
  const escuro=t==='escuro'||(t!=='claro'&&matchMedia('(prefers-color-scheme: dark)').matches);
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=escuro?'#181b29':'#3346c9';
}
function cardTema(){
  const atual=lsGet('fin.tema')||'auto';
  return card('Aparência',null,null,h('p',{class:'note',style:'margin-bottom:8px'},'Vale só para este aparelho.'),
    h('div',{class:'seg',role:'group','aria-label':'Tema'},[['auto','Automático'],['claro','Claro'],['escuro','Escuro']].map(([k,l])=>
      h('button',{type:'button','aria-pressed':String(atual===k),onclick(){if(k==='auto')try{localStorage.removeItem('fin.tema')}catch(_){}else lsSet('fin.tema',k);aplicarTema();render(true)}},l))));
}

/* ---------- orçamento por categoria ---------- */
function cardOrcamento(c){
  const orc=c.orcamentos||{},itens=Object.entries(orc).filter(([,v])=>cents(v)>0).sort((a,b)=>a[0].localeCompare(b[0],'pt-BR'));
  const cat=h('select',{id:'orc-cat','aria-label':'Categoria do orçamento'},c.categorias.map(x=>h('option',{value:x},x)));
  const val=h('input',{type:'text',id:'orc-valor',inputMode:'decimal',placeholder:'0,00',autocomplete:'off','aria-label':'Limite mensal'});
  const salvar=ev=>{ev.preventDefault();const v=parseMoney(val.value),k=cat.value;
    if(v==null||v<=0){toast('Informe um limite maior que zero, no formato 800,00.');val.focus();return}
    val.value='';saveConfig(f=>Object.assign({},f,{orcamentos:Object.assign({},f.orcamentos||{},{[k]:v})}));toast('Limite de '+k+': '+brl(cents(v))+' por mês.')};
  return card('Orçamento mensal por categoria',null,null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Limite de gastos por mês. A tela do mês avisa quando a categoria passa de 80% do limite. Para mudar um limite, adicione a categoria de novo com o valor novo.'),
    h('div',{class:'tags'},itens.length?itens.map(([k,v])=>h('span',{class:'tag'},k+' · '+brl(cents(v)),
      h('button',{type:'button','aria-label':'Remover limite de '+k,onclick:()=>saveConfig(f=>{const o=Object.assign({},f.orcamentos||{});delete o[k];return Object.assign({},f,{orcamentos:o})})},'×'))):h('span',{class:'note'},'Nenhum limite definido.')),
    h('form',{class:'addline orc',onsubmit:salvar},cat,val,h('button',{class:'btn',type:'submit'},'Definir')));
}

/* ---------- cópia de segurança: exportar tudo e restaurar ---------- */
const COLS=['entradas','gastos','contas','reservas','metas'];
async function todosRegistros(){
  if(S.mode!=='cloud'){const out=[];for(const col of COLS)for(const x of rows(col)){const d=Object.assign({},x);delete d.id;out.push({id:x.id,col,ano:YEARLY.includes(col)?d.ano:null,dados:d})}
    out.push({id:'geral',col:'config',ano:null,dados:cfg()});return out}
  let out=[];
  for(let from=0;;from+=1000){const{data,error}=await sb.from('registros').select('id,col,ano,dados').order('id').range(from,from+999);
    if(error){writeErr(error);throw error}out=out.concat(data);if(data.length<1000)break}
  return out;
}
async function exportar(modo,btn){
  btn.disabled=true;
  try{const regs=await todosRegistros();
    const txt=JSON.stringify({app:'financas-da-casa',versao:2,exportado:new Date().toISOString(),registros:regs},null,1);
    if(modo==='baixar'){const a=h('a',{href:URL.createObjectURL(new Blob([txt],{type:'application/json'})),download:'financas-da-casa-'+hoje()+'.json'});
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('Arquivo com '+regs.length+' registros baixado.')}
    else await navigator.clipboard.writeText(txt).then(()=>toast(regs.length+' registros copiados.'),()=>toast('O navegador não permitiu copiar. Use "Baixar arquivo".'));
  }catch(e){if(!(e&&e.shown))toast('Não foi possível gerar a cópia.')}
  finally{btn.disabled=false}
}
/* aceita o formato novo (registros) e o antigo (listas por tipo); devolve registros válidos agrupados */
function lerBackup(txt){
  let j;try{j=JSON.parse(txt)}catch(_){throw new Error('O arquivo não é uma cópia de segurança válida (JSON).')}
  let regs=[];
  if(j&&Array.isArray(j.registros))regs=j.registros;
  else if(j&&typeof j==='object'){for(const col of COLS)for(const x of(Array.isArray(j[col])?j[col]:[])){const d=Object.assign({},x);delete d.id;regs.push({id:x.id,col,dados:d})}
    if(j.config&&typeof j.config==='object')regs.push({id:'geral',col:'config',dados:j.config})}
  const grupos={},ignorados=[];let config=null;
  for(const r of regs){
    if(!r||typeof r.dados!=='object'||!r.dados||typeof r.id!=='string'||!r.id||r.id.length>64){ignorados.push(r);continue}
    if(r.col==='config'){config=r.dados;continue}
    if(!COLS.includes(r.col)){ignorados.push(r);continue}
    const d=Object.assign({},r.dados);
    if(r.col!=='metas'&&!/^\d{4}-\d\d$/.test(d.mes||'')){ignorados.push(r);continue}
    if(YEARLY.includes(r.col))d.ano=anoDe(d.mes);
    (grupos[r.col]=grupos[r.col]||[]).push(Object.assign(d,{id:r.id}));
  }
  const total=sum(Object.values(grupos),g=>g.length);
  if(!total&&!config)throw new Error('Nenhum lançamento encontrado neste arquivo.');
  return{grupos,config,total,ignorados:ignorados.length};
}
const NOMES_COL={entradas:['entrada','entradas'],gastos:['gasto','gastos'],contas:['conta fixa','contas fixas'],reservas:['reserva','reservas'],metas:['meta','metas']};
function cardBackup(){
  const msg=h('div',{class:'note restaurar-info','aria-live':'polite'});
  let lido=null;
  const confirmar=h('button',{class:'btn primary',type:'button',hidden:true,async onclick(){
    if(!lido)return;confirmar.disabled=true;
    try{let n=0;
      for(const col of COLS){const g=lido.grupos[col]||[];for(let i=0;i<g.length;i+=500){await putMany(col,g.slice(i,i+500));n+=Math.min(500,g.length-i)}}
      if(lido.config){const b=lido.config;await saveConfig(f=>{const o=Object.assign({},f);
        for(const k of Object.keys(CFG_LABELS))if(Array.isArray(b[k]))o[k]=[...new Set([].concat(f[k]||[],b[k]))];
        if(b.orcamentos&&typeof b.orcamentos==='object')o.orcamentos=Object.assign({},b.orcamentos,f.orcamentos||{});
        if(b.usuarios&&typeof b.usuarios==='object')o.usuarios=Object.assign({},b.usuarios,f.usuarios||{});return o})}
      toast('Cópia restaurada: '+n+' lançamentos.');lido=null;confirmar.hidden=true;msg.textContent='';arq.value='';
    }catch(e){if(!(e&&e.shown))toast('A restauração parou no meio. Pode repetir: nada fica duplicado.')}
    finally{confirmar.disabled=false}}},'Restaurar agora');
  const preparar=txt=>{lido=null;confirmar.hidden=true;
    try{lido=lerBackup(txt);
      const partes=COLS.filter(c=>lido.grupos[c]).map(c=>lido.grupos[c].length+' '+NOMES_COL[c][lido.grupos[c].length===1?0:1]);
      msg.textContent='Encontrado: '+(partes.join(', ')||'só as listas de Ajustes')+(lido.config?' e as listas de Ajustes':'')+'.'+(lido.ignorados?' '+lido.ignorados+' registros inválidos serão ignorados.':'')+
        ' Lançamentos que já existem são atualizados com a versão da cópia; nada é duplicado nem apagado.';
      confirmar.hidden=false}catch(e){msg.textContent=e.message}};
  const arq=h('input',{type:'file',accept:'.json,.txt,application/json,text/plain','aria-label':'Arquivo da cópia de segurança',onchange(){const f=arq.files[0];if(!f)return;
    if(f.size>20e6){msg.textContent='Arquivo grande demais.';return}f.text().then(preparar,()=>msg.textContent='Não foi possível ler o arquivo.')}});
  return card('Cópia de segurança',null,null,
    h('p',{class:'note',style:'margin-bottom:10px'},'Guarda todos os lançamentos de todos os anos, metas, reservas e listas de Ajustes em um arquivo.'),
    h('div',{class:'addline'},h('button',{class:'btn',type:'button',onclick(e){exportar('baixar',e.currentTarget)}},'Baixar arquivo'),h('button',{class:'btn',type:'button',onclick(e){exportar('copiar',e.currentTarget)}},'Copiar texto')),
    h('h3',{class:'sub'},'Restaurar uma cópia'),
    h('p',{class:'note',style:'margin-bottom:8px'},'Escolha o arquivo baixado antes. Você confere o que foi encontrado antes de restaurar.'),
    arq,msg,confirmar);
}

function viewAjustes(){
  const c=cfg(),out=[h('div',{class:'bar-top'},h('h1',{style:'font-size:26px'},'Ajustes'))];
  if(S.email)out.push(cardUsuario());
  out.push(h('div',{class:'cfg'},Object.keys(CFG_LABELS).map(k=>{
    const inp=h('input',{type:'text',id:'cfg-'+k,placeholder:'Novo item',maxLength:40,'aria-label':'Novo item em '+CFG_LABELS[k][0]});
    const add=()=>{const v=inp.value.trim();if(!v)return;if(c[k].some(x=>norm(x)===norm(v))){toast('Esse item já existe.');return}inp.value='';
      saveConfig(f=>f[k].some(x=>norm(x)===norm(v))?null:Object.assign({},f,{[k]:f[k].concat(v)}))};
    return card(CFG_LABELS[k][0],null,null,CFG_LABELS[k][1]&&h('p',{class:'note',style:'margin-bottom:8px'},CFG_LABELS[k][1]),
      h('div',{class:'tags'},c[k].length?c[k].map(x=>h('span',{class:'tag'},x,h('button',{type:'button','aria-label':'Remover '+x,onclick:()=>{if(k!=='cartoes'&&c[k].length<=1){toast('Mantenha pelo menos um item.');return}
        saveConfig(f=>{if(k!=='cartoes'&&f[k].filter(z=>z!==x).length<1){toast('Mantenha pelo menos um item.');return null}return Object.assign({},f,{[k]:f[k].filter(z=>z!==x)})})}},'×'))):h('span',{class:'note'},'Nenhum item.')),
      h('form',{class:'addline',onsubmit(ev){ev.preventDefault();add()}},inp,h('button',{class:'btn',type:'submit'},'Adicionar')))})));
  out.push(cardTema());
  out.push(cardOrcamento(c));
  out.push(cardBackup());
  out.push(h('p',{class:'note'},'Remover um item de uma lista não altera os lançamentos já feitos com ele.'));
  return out;
}

/* ---------- render ---------- */
let raf=0,pending=false;
function schedule(){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;render()})}
function render(force){
  const app=$('#app'),ae=document.activeElement;
  if(!force&&ae&&app.contains(ae)&&/^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)&&ae.type!=='checkbox'){pending=true;return}
  pending=false;
  const y=window.scrollY;
  S.mesPronto=false;
  app.replaceChildren(...[S.mode==='connecting'?h('p',{class:'empty'},'Conectando…'):S.mode==='falha'?viewFalha():S.mode==='login'?viewLogin():S.view==='periodos'?viewPeriodos():S.view==='ajustes'?viewAjustes():viewMes()].flat(9).filter(Boolean));
  $('#sair').hidden=S.mode!=='cloud';
  const us=$('#usuario');us.hidden=S.mode!=='cloud'||!S.email;if(!us.hidden){us.replaceChildren(h('span',{class:'ola'},'Olá, '),h('b',null,euNome()));us.title='Conectado como '+S.email}document.querySelector('.tabs').hidden=S.mode==='login'||S.mode==='connecting'||S.mode==='falha';
  $('#fab').hidden=!(S.view==='mes'&&S.mesPronto&&(S.mode==='cloud'||S.mode==='local'));
  window.scrollTo(0,y);
  document.querySelectorAll('.tabs a').forEach(a=>{if(a.dataset.view===S.view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  const st=$('#status'),sp=st.querySelector('span');
  const allLoaded=[...S.subs].every(k=>S.loaded.has(k));
  const set=(cls,txt,dica)=>{st.className='status'+(cls?' '+cls:'');sp.textContent=txt;st.title=dica||txt};
  if(S.mode==='local')set('off','Demonstração','Modo de demonstração: nada é salvo');
  else if(S.mode==='falha')set('off','Sem conexão','O aplicativo não terminou de carregar');
  else if(S.mode==='login')set('','Desconectado');
  else if(S.mode==='connecting')set('','Conectando…');
  else if(!navigator.onLine||S.falhas.size||(S.slow&&!allLoaded))set('off','Sem conexão','Sem resposta do servidor; os dados na tela podem estar desatualizados');
  else if(!allLoaded)set('','Carregando…');
  else set('ok','Sincronizado','Tudo salvo e atualizado');
}
document.addEventListener('focusout',()=>{if(pending)setTimeout(()=>{if(pending)render()},50)});
function go(m){S.mes=m;render(true)}
function route(){let v=location.hash.slice(1);if(v==='ano'){v='periodos';S.per='ano'}S.view=['mes','periodos','ajustes'].includes(v)?v:'mes';render(true)}
addEventListener('hashchange',route);
(()=>{let x0=null,y0=0,t0=0;const app=$('#app');
  app.addEventListener('touchstart',e=>{const t=e.target;if(e.touches.length!==1||t.closest('input,select,textarea,.scroll,.year-chart,dialog')){x0=null;return}x0=e.touches[0].clientX;y0=e.touches[0].clientY;t0=Date.now()},{passive:true});
  app.addEventListener('touchend',e=>{if(x0==null||S.view!=='mes'||!S.mesPronto||$('#dlg').open)return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;
    if(Math.abs(dx)>80&&Math.abs(dy)<45&&Date.now()-t0<600)go(addMes(S.mes,dx<0?1:-1))},{passive:true});
})();
/* aba do mês lembrada durante a sessão */
try{const a=sessionStorage.getItem('fin.aba');if(a==='lancamentos'||a==='resumo')S.mesAba=a}catch(_){}
$('#fab').addEventListener('click',()=>formGasto());
aplicarTema();
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',aplicarTema)}catch(_){}
route();connect();
