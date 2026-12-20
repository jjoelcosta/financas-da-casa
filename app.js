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
/* o sinal de menos fica preso ao valor (no celular "-" sozinho no fim da linha confundia) */
const NF_BRL=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}),NF_PCT=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
const brl=c=>NF_BRL.format(c/100).replace(/^-/,'-\u2060');
/* data que existe no calendário, com ano entre 2000 e 2100 (31/02 e mês 13 não passam) */
const dataReal=d=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(String(d||''));if(!m)return false;const y=+m[1],mo=+m[2],di=+m[3];
  if(y<2000||y>2100)return false;const dt=new Date(y,mo-1,di);return dt.getFullYear()===y&&dt.getMonth()===mo-1&&dt.getDate()===di};
const mesReal=m=>/^(\d{4})-(0[1-9]|1[0-2])$/.test(String(m||''))&&+String(m).slice(0,4)>=2000&&+String(m).slice(0,4)<=2100;
/* corta texto sem partir um emoji ao meio */
const cortar=(t,n)=>{const a=Array.from(String(t||''));return a.length>n?a.slice(0,n).join(''):String(t||'')};
const pct=(a,b)=>b>0?NF_PCT.format(a/b*100)+'%':'0%';
const sum=(arr,f)=>arr.reduce((s,x)=>s+f(x),0);
const pad=n=>String(n).padStart(2,'0');
function hoje(){const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function addMes(m,n){let[y,mo]=m.split('-').map(Number);const t=y*12+(mo-1)+n;return Math.floor(t/12)+'-'+pad(t%12+1)}
const anoDe=m=>Number(m.slice(0,4));
const isoD=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const mesesEntre=(a,b)=>{const[y1,m1]=a.split('-').map(Number),[y2,m2]=b.split('-').map(Number);return(y2-y1)*12+m2-m1};
function addDias(ds,n){const d=new Date(ds+'T12:00:00');d.setDate(d.getDate()+n);return isoD(d)}
function segundaDe(ds){const d=new Date(ds+'T12:00:00');return addDias(ds,-((d.getDay()+6)%7))}
function exportarPDF(){try{window.print()}catch(_){toast('Este navegador não abriu a impressão. Use o menu do navegador e escolha Imprimir.')}}
const nomeMes=m=>MESES[Number(m.slice(5))-1]+' '+m.slice(0,4);
const dataBR=d=>d&&/^\d{4}-\d\d-\d\d$/.test(d)?d.slice(8)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'';
function parseMoney(s){
  s=String(s==null?'':s).replace(/[R$\s]/g,'');if(!s)return null;
  const neg=s[0]==='-';if(neg)s=s.slice(1);
  if(!/^\d[\d.,]*$/.test(s))return null;
  /* o último separador seguido de 0 a 2 dígitos é o decimal ("1.234,56", "1.234.56", "10,");
     seguido de 3 dígitos só vale como milhar com ponto ("1.234"); "1,234" é ambíguo e é recusado */
  const i=Math.max(s.lastIndexOf(','),s.lastIndexOf('.'));let int=s,dec='';
  if(i>=0){const fim=s.slice(i+1);
    if(fim.length<=2&&/^\d*$/.test(fim)){int=s.slice(0,i);dec=fim}
    else if(!(fim.length===3&&s[i]==='.'))return null}
  /* parte inteira: só dígitos ou grupos de 3 com o mesmo separador */
  if(!/^\d+$/.test(int)){if(!/^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(int))return null;int=int.replace(/[.,]/g,'')}
  const n=Number(int+'.'+(dec||'0'));
  if(!isFinite(n)||n>99999999.99)return null;
  return(neg?-1:1)*Math.round(n*100)/100;
}
const fmtInput=v=>v==null||v===''?'':Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false});
/* máscara de dinheiro: os dígitos entram pelos centavos e o campo mostra "R$ 1.234,56" enquanto a pessoa digita */
const fmtCampo=c=>'R$ '+(c/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
function mascaraMoeda(el){
  const aplicar=ev=>{const cru=el.value.replace(/\D/g,''),d=cru.replace(/^0+/,'').slice(0,10),apagando=!!(ev&&/^delete/.test(ev.inputType||''));
    /* só zeros: mostra R$ 0,00 (valor zero é válido), a não ser que a pessoa esteja apagando */
    el.value=d?fmtCampo(Number(d)):cru&&!apagando?fmtCampo(0):'';
    try{el.setSelectionRange(el.value.length,el.value.length)}catch(_){}};
  el.addEventListener('input',aplicar);
  el.addEventListener('paste',ev=>{const cd=ev.clipboardData||window.clipboardData,n=cd?parseMoney(cd.getData('text')):null;
    ev.preventDefault();/* colar algo que não é um valor (texto, negativo, "1,234") não mexe no campo */
    if(n!=null&&n>=0){el.value=fmtCampo(Math.round(n*100));el.dispatchEvent(new Event('input',{bubbles:true}))}});
  el.addEventListener('focus',()=>{try{el.setSelectionRange(el.value.length,el.value.length)}catch(_){}});
  aplicar();return el;
}
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const isCredito=f=>norm(f).includes('credito');
/* ícone por palavra no nome da categoria ou conta (a primeira que bater vale) */
/* ícones de traço (24×24, traço 1,8, pontas redondas, na cor do texto). R = retângulo x,y,l,a,raio; C = círculo x,y,raio; o resto é caminho */
const IC={mes:'R4,5,16,15,3|M4 10h16M9 3v4M15 3v4',lista:'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',mais:'M12 5v14M5 12h14',
  contas:'R3,7,18,11,2|C12,12.5,2.2',periodos:'M5 20V11M12 20V4M19 20v-6',ajustes:'M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4',
  banco:'M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18',cartao:'R3,6,18,13,2.5|M3 10.5h18M7 15h3',dinheiro:'R3,7,18,11,2|C12,12.5,2.2',
  alerta:'M12 4l9 16H3z|M12 10v4M12 17h.01',energia:'M13 3L5 13h6l-1 8 8-10h-6z',predio:'R5,3,14,18,1.5|M9 8h.01M15 8h.01M9 12h.01M15 12h.01M10 21v-4h4v4',
  entrada:'M12 5v14M6 13l6 6 6-6',saida:'M12 19V5M6 11l6-6 6 6',dir:'M9 6l6 6-6 6',esq:'M15 6l-6 6 6 6',busca:'C11,11,6.5|M16 16l4 4',
  monitor:'M4 6h16v10H4zM9 20h6',talheres:'M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M16 3c-2 2-2 8 0 9v9',carro:'M4 16l1.5-6h13L20 16v3H4z|M7.5 16h.01M16.5 16h.01',
  globo:'C12,12,8.5|M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17',maleta:'R3,7,18,12,2|M9 7V5h6v2',
  carrinho:'M3 5h2.5l2 10h10l2-7H7|C9,19,1.3|C17,19,1.3',farmacia:'R4,4,16,16,4|M12 8v8M8 12h8',check:'M5 12.5l4.5 4.5L19 7',fechar:'M6 6l12 12M18 6L6 18',
  casa:'M4 11l8-7 8 7v9H4z|M10 20v-5h4v5',coracao:'M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z',
  estrela:'M12 4l2.5 5 5.5.8-4 3.9.9 5.5L12 16.6l-4.9 2.6.9-5.5-4-3.9 5.5-.8z',roupa:'M8 4L4 7l2 3 2-1v11h8V9l2 1 2-3-4-3c-1 1.5-2.5 2-4 2s-3-.5-4-2z',
  presente:'R4,9,16,11,1.5|M4 13h16M12 9v11M12 9c-2-4-6-3-5-1s5 1 5 1M12 9c2-4 6-3 5-1s-5 1-5 1',pata:'C12,15,3.5|M7 9h.01M10 6h.01M14 6h.01M17 9h.01',
  telefone:'R7,3,10,18,2|M11 17h2',gota:'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z',fogo:'M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-3 2-4 2-6 1 1 2 2 3 2 0-2-1-4 0-6z',
  escudo:'M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z',recibo:'M6 3h12v18l-3-2-3 2-3-2-3 2z|M9 8h6M9 12h6',aviao:'M3 13l18-7-7 18-2-8z',
  alvo:'C12,12,8|C12,12,4|M12 12h.01',grafico:'M4 17l5-5 4 4 7-7|M15 9h5v5',haltere:'M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12',
  livro:'M5 4h9a3 3 0 013 3v13H8a3 3 0 01-3-3z|M5 17a3 3 0 013-3h9',onibus:'R5,4,14,13,2|M5 11h14M8 20v-3M16 20v-3M8.5 14h.01M15.5 14h.01',
  pacote:'M4 8l8-4 8 4v9l-8 4-8-4z|M4 8l8 4 8-4M12 12v9',transf:'M7 7h12l-3-3M17 17H5l3 3',antecipar:'M5 6l7 6-7 6zM13 6l7 6-7 6z',importar:'M12 4v11M7 10l5 5 5-5M5 20h14',
  marcador:'M4 4h7l9 9-7 7-9-9z|M8 8h.01',pergunta:'C12,12,8.5|M9.5 9.5a2.5 2.5 0 015 0c0 1.7-2.5 2-2.5 4M12 17h.01',pessoa:'C12,8,3.5|M5 20c1-4 4-6 7-6s6 2 7 6',
  combustivel:'M5 20V5a1 1 0 011-1h7a1 1 0 011 1v15M4 20h11M14 9h2l2 2v6a1.5 1.5 0 003 0V8l-3-3M7 8h5',tesoura:'C6,7,2.5|C6,17,2.5|M8 8.5L20 17M8 15.5L20 7',
  sofa:'M4 12V9a2 2 0 012-2h12a2 2 0 012 2v3M3 12h18v5H3zM5 17v2M19 17v2',porquinho:'M5 11a6 5 0 0112 0v3l2 1v3h-3l-1 2h-2v-2H9v2H7l-1-2a5 5 0 01-1-7z|M15 10h.01',
  generico:'C12,12,8.5|C12,12,3',editar:'M4 20h4L19 9l-4-4L4 16z'};
const temIc=k=>Object.prototype.hasOwnProperty.call(IC,k);
function svgIco(k,tam){const NS='http://www.w3.org/2000/svg',sv=document.createElementNS(NS,'svg'),z=String(tam||20);
  for(const[a,b]of[['viewBox','0 0 24 24'],['width',z],['height',z],['fill','none'],['stroke','currentColor'],['stroke-width','1.8'],['stroke-linecap','round'],['stroke-linejoin','round'],['aria-hidden','true'],['focusable','false']])sv.setAttribute(a,b);
  sv.setAttribute('class','svi');
  for(const part of IC[temIc(k)?k:'generico'].split('|')){let el;
    if(part[0]==='R'){const[x,y,w,hh,r]=part.slice(1).split(',');el=document.createElementNS(NS,'rect');el.setAttribute('x',x);el.setAttribute('y',y);el.setAttribute('width',w);el.setAttribute('height',hh);el.setAttribute('rx',r)}
    else if(part[0]==='C'){const[x,y,r]=part.slice(1).split(',');el=document.createElementNS(NS,'circle');el.setAttribute('cx',x);el.setAttribute('cy',y);el.setAttribute('r',r)}
    else{el=document.createElementNS(NS,'path');el.setAttribute('d',part)}
    sv.append(el)}
  return sv}
/* categoria, conta ou tipo → ícone (pela palavra no nome; sem palavra conhecida, o genérico) */
const ICONES=[['plano de saude','coracao'],['emprestimo','cartao'],['financiamento','cartao'],['divida','cartao'],['mercado','carrinho'],['padaria','talheres'],['lanche','talheres'],['restaurante','talheres'],['delivery','carro'],
  ['farmacia','farmacia'],['remedio','farmacia'],['saude','coracao'],['faculdade','livro'],['curso','livro'],['escola','livro'],['educacao','livro'],['transporte publico','onibus'],['uber','carro'],['combustivel','combustivel'],['gasolina','combustivel'],
  ['carro','carro'],['estacionamento','carro'],['transporte','carro'],['lazer','estrela'],['viage','aviao'],['ferias','aviao'],['assinatura','monitor'],['streaming','monitor'],['vestuario','roupa'],['beleza','tesoura'],['academia','haltere'],
  ['wellhub','haltere'],['gympass','haltere'],['natacao','estrela'],['resort','aviao'],['aluguel','casa'],['condominio','predio'],['casa','casa'],['moveis','sofa'],['eletronico','telefone'],['compras online','pacote'],['filhos','pessoa'],
  ['pets','pata'],['presente','presente'],['doac','coracao'],['dizimo','coracao'],['seguro','escudo'],['imposto','recibo'],['iptu','recibo'],['ipva','recibo'],['cartao','cartao'],['tarifa','banco'],['juros','banco'],
  ['internet','globo'],['luz','energia'],['energia','energia'],['agua','gota'],['gas','fogo'],['telefone','telefone'],['celular','telefone'],['salario','maleta'],['beneficio','cartao'],['alimentacao','talheres'],['13','maleta'],
  ['bonus','estrela'],['ferias','maleta'],['rendimento','grafico'],['reserva','escudo'],['renda fixa','grafico'],['renda variavel','grafico'],['previdencia','pessoa'],['caixinha','porquinho'],['meta','alvo']];
/* nome curto da categoria para os botões: "Uber e apps de transporte" → "Uber", "Saúde (consultas e exames)" → "Saúde" */
const nomeCurto=k=>{const c=String(k).replace(/\s*\(.*\)\s*/,' ').trim().split(/ e /)[0].trim();return c.length>=3?c:k};
const iconeKey=nome=>{const n=norm(nome);for(const[k,i]of ICONES)if(n.includes(k))return i;return 'generico'};
const icone=(nome,tam)=>svgIco(iconeKey(nome),tam);
/* quadrado do ícone (40 px): fundo suave e ícone na cor forte; tom: acc, ok, warn, bad ou s1…s6 (cor da categoria) */
const icq=(k,tom)=>h('span',{class:'icq '+(tom||'acc'),'aria-hidden':'true'},svgIco(temIc(k)?k:iconeKey(k),20));
const isDebito=f=>norm(f).includes('debito');
let toastT,toastN=0;function toast(msg){
  /* exclusão ainda não desfeita (falha de rede, ou aviso de Desfazer na tela): o aviso novo mantém o botão */
  const P=pilhaDesfazer;if(P.grupos.length&&(P.falhou||P.toast===toastN&&!$('#toast').hidden)){P.toast=toastAcao(msg+' Ainda dá para desfazer a exclusão.',[['Desfazer',restaurarPilha]],P.falhou?15000:7000);return}
  toastN++;const t=$('#toast');t.textContent=msg;t.classList.remove('acao');t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,Math.min(12000,Math.max(4500,String(msg).length*70)))}
/* aviso com botões (Desfazer, Trocar…): fica mais tempo na tela */
function toastAcao(msg,acoes,ms){const P=pilhaDesfazer;
  /* exclusão ainda desfazível (aviso de Desfazer na tela ou falha de rede): o aviso novo leva o botão junto */
  const manter=P.grupos.length&&(P.falhou||P.toast===toastN&&!$('#toast').hidden)&&!acoes.some(a=>a[1]===restaurarPilha);
  if(manter)acoes=acoes.concat([['Desfazer exclusão',restaurarPilha]]);
  toastN++;if(manter)P.toast=toastN;const t=$('#toast');clearTimeout(toastT);t.classList.add('acao');
  t.replaceChildren(h('span',null,msg),...acoes.map(([l,fn])=>h('button',{type:'button',class:'toast-btn',onclick(){clearTimeout(toastT);t.hidden=true;fn()}},l)));
  t.hidden=false;toastT=setTimeout(()=>t.hidden=true,ms||7000);return toastN}
/* aviso de erro: com um formulário aberto, aparece dentro dele (o aviso comum ficaria atrás do formulário) */
function aviso(msg){const d=$('#dlg'),e=d&&d.open?d.querySelector('.err'):null;
  if(e){e.textContent=msg;e.hidden=false;try{e.scrollIntoView({block:'nearest'})}catch(_){}}else toast(msg)}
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
  regrasCat:[],
  usuarios:{},
  fechamento:{},
  vencCartao:{},
  limiteCartao:{},
  divisao:'nao',
  locais:[]
};
const CFG_LABELS={pessoas:['Pessoas','Quem lança e de quem é a entrada ou o gasto.'],tiposEntrada:['Tipos de entrada','Salário, benefícios, 13º, férias, bônus e outros.'],categorias:['Categorias de gasto',''],formas:['Formas de pagamento','Uma forma com "crédito" no nome habilita cartão e parcelas.'],cartoes:['Cartões de crédito','Opcional. Separa o total da fatura por cartão.'],tiposReserva:['Tipos de reserva e investimento','']};
const YEARLY=['entradas','gastos','contas'];
const S={mode:'connecting',store:{},subs:new Set(),loaded:new Set(),slow:false,config:null,cfgConfirmed:false,readonly:false,mes:hoje().slice(0,7),mesHoje:hoje().slice(0,7),view:'mes',per:'mes',semana:null,
  falhas:new Set(),tent:{},timers:{},gen:{},wseq:0,ultimaCarga:0,mesPronto:false,email:null,rt:null,naoMembro:false};
/* telas: as três primeiras são do mês (mesma montagem, cada uma mostra a sua parte) */
const VISTAS=['mes','lancamentos','contas','periodos','ajustes'],vistaMes=()=>S.view==='mes'||S.view==='lancamentos'||S.view==='contas';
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
    const d=res.data||[];out=out.concat(d);if(d.length<1000)break;
  }
  if(w!==S.wseq){await new Promise(r=>setTimeout(r,300));if(gen!==S.gen[k]||S.mode!=='cloud')return;return load(col,ano)}
  const novo=col==='config'?(out[0]?out[0].dados:null):out.map(r=>Object.assign({},r.dados,{id:r.id}));
  const igual=S.loaded.has(k)&&!S.falhas.has(k)&&!S.slow&&JSON.stringify(novo)===JSON.stringify(col==='config'?S.config:S.store[k]);
  if(col==='config'){S.config=novo;S.cfgConfirmed=true}else S.store[k]=novo;
  S.falhas.delete(k);S.tent[k]=0;clearTimeout(S.timers[k]);
  S.loaded.add(k);S.slow=false;if(!igual)schedule();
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
  S.ultimaCarga=t;recarregar(S.subs);carregarAnos();
}
let rtT=0;
function ensureYear(y){for(const c of YEARLY)sub(c,y)}
/* anos que têm lançamentos no banco. Conta e fatura saem do saldo no mês do pagamento, que pode ser de
   outro ano que o do lançamento; por isso os saldos por local só são calculados com TODOS os anos carregados.
   Uma consulta por ano existente: "qual é o menor ano maior que o último que achei?" */
async function carregarAnos(){
  if(S.mode!=='cloud')return;const vez=S.anosVez=(S.anosVez||0)+1,achados=new Set();
  try{
    let g=null;try{g=JSON.parse(lsGet('fin.anos:'+S.email)||'null')}catch(_){}
    if(Array.isArray(g)&&g.length&&g.every(Number.isInteger)){const min=Math.min.apply(null,g),max=Math.max.apply(null,g);
      /* anos guardados no aparelho na última visita: já começam a carregar, e duas consultas conferem se não há ano fora dessa faixa.
         Qualquer falha aqui cai na busca completa, ano a ano, logo abaixo */
      if(max-min<=12){for(let y=min;y<=max;y++)ensureYear(y);
        let r=null;try{r=await Promise.all([sb.from('registros').select('ano').lt('ano',min).limit(1),sb.from('registros').select('ano').gt('ano',max).limit(1)])}catch(_){r=null}
        if(vez!==S.anosVez||S.mode!=='cloud')return;
        if(r&&!r[0].error&&!r[1].error&&!(r[0].data||[]).length&&!(r[1].data||[]).length)for(let y=min;y<=max;y++)achados.add(y)}}
    if(!achados.size)for(let y=-1,i=0;i<200;i++){
      const{data,error}=await sb.from('registros').select('ano').gt('ano',y).order('ano',{ascending:true}).limit(1);
      if(vez!==S.anosVez||S.mode!=='cloud')return;
      if(error)throw error;
      if(!data||!data.length||typeof data[0].ano!=='number')break;
      y=data[0].ano;achados.add(y)}
    for(const a of(S.anos||[]))achados.add(a);/* anos gravados enquanto a consulta corria */
    S.anos=achados;S.anosOk=true;S.anosErro=false;lsSet('fin.anos:'+S.email,JSON.stringify([...achados]));
  }catch(_){if(vez!==S.anosVez)return;S.anosOk=false;S.anosErro=true;setTimeout(()=>{if(S.mode==='cloud'&&!S.anosOk&&vez===S.anosVez)carregarAnos()},4000)}
  schedule();
}
const notarAno=ano=>{if(typeof ano==='number'){(S.anos=S.anos||new Set()).add(ano)}};
function writeErr(e){
  marcado(e);const c=e&&e.code;
  if(c==='42501')aviso('Sua conta não está autorizada a gravar. Confira se o seu e-mail está na tabela "membros" do Supabase.');
  else aviso('Não foi possível salvar agora. Verifique a internet e tente de novo.');
}
function removeLocal(col,id){for(const k in S.store)if(k===col||k.startsWith(col+':'))S.store[k]=S.store[k].filter(x=>x.id!==id)}
function removeAny(id){for(const k in S.store)S.store[k]=S.store[k].filter(x=>x.id!==id)}
function applyLocal(col,id,body){
  removeLocal(col,id);const k=keyOf(col,body.ano);if(YEARLY.includes(col))notarAno(body.ano);
  if(S.mode==='local'||S.loaded.has(k))(S.store[k]=S.store[k]||[]).push(Object.assign({},body,{id}));
  schedule();
}
function podeGravar(){if(S.mode!=='cloud'&&S.mode!=='local'){aviso('Entre na sua conta para lançar.');throw marcado(new Error('offline'))}}
/* monta a linha do banco; preservar (restauração) mantém quem lançou, quem alterou e a versão da cópia */
function linhaDe(col,obj,opts){
  const preservar=opts&&opts.preservar,novo=!obj.id||(opts&&opts.novo);
  const id=obj.id||newId(),body=Object.assign({},obj);delete body.id;
  for(const k in body)if(body[k]===undefined)delete body[k];
  if(preservar){if(!body.atualizado)body.atualizado=Date.now()}
  else{body.atualizado=Date.now();
    /* registra quem lançou (novo) ou quem alterou (edição) */
    if(S.email){if(novo)body.lancadoPor=S.email;else body.alteradoPor=S.email}}
  return{id,col,ano:YEARLY.includes(col)?body.ano:null,dados:body};
}
/* grava vários lançamentos numa única chamada: no banco entra tudo ou nada */
async function putMany(col,objs,opts){
  podeGravar();
  const linhas=objs.map(obj=>linhaDe(col,obj,opts));
  if(!linhas.length)return[];
  if(S.mode==='cloud'){S.wseq++;
    /* ignorar: só cria o que ainda não existe (a cópia de contas não apaga o que o outro celular já marcou) */
    const{error}=await sb.from('registros').upsert(linhas,opts&&opts.ignorar?{onConflict:'id',ignoreDuplicates:true}:undefined);
    if(error){writeErr(error);throw error}
    S.wseq++;
    if(opts&&opts.ignorar){for(const l of linhas)notarAno(l.ano);recarregar([...new Set(linhas.map(l=>keyOf(col,l.ano)))]);return linhas.map(l=>l.id)}
  }
  for(const l of linhas)applyLocal(col,l.id,l.dados);
  return linhas.map(l=>l.id);
}
const msgAlterado=()=>$('#dlg').open?'Este lançamento foi alterado em outro aparelho. Feche e abra de novo para ver a versão atual.'
  :'Este lançamento foi alterado em outro aparelho. A tela foi atualizada; confira e tente de novo.';
async function put(col,obj){
  if(!(obj.id&&S.mode==='cloud'))return(await putMany(col,[obj]))[0];
  podeGravar();
  /* edição: recusa se o lançamento foi apagado ou alterado em outro aparelho depois que a tela foi aberta */
  const cur=rows(col).find(x=>x.id===obj.id);
  if(!cur){aviso('Este lançamento foi excluído em outro aparelho.');throw marcado(new Error('apagado'))}
  if((cur.atualizado||0)!==(obj.atualizado||0)){aviso(msgAlterado());throw marcado(new Error('conflito'))}
  /* a mesma conferência no banco: só grava se a versão lá ainda for a que estava na tela */
  const l=linhaDe(col,obj);S.wseq++;
  let q=sb.from('registros').update({ano:l.ano,dados:l.dados}).eq('id',l.id);
  q=obj.atualizado!=null?q.eq('dados->>atualizado',String(obj.atualizado)):q.is('dados->atualizado',null);
  const{data,error}=await q.select('id');
  if(error){writeErr(error);throw error}
  S.wseq++;
  if(!data||!data.length){
    const{data:atual}=await sb.from('registros').select('id,ano,dados').eq('id',l.id).maybeSingle().then(r=>r,()=>({data:undefined}));
    if(atual===null){removeLocal(col,l.id);schedule();aviso('Este lançamento foi excluído em outro aparelho.')}
    else{if(atual)applyLocal(col,atual.id,Object.assign({},atual.dados,{ano:atual.ano!=null?atual.ano:atual.dados.ano}));
      aviso(msgAlterado())}
    throw marcado(new Error('conflito'));
  }
  applyLocal(col,l.id,l.dados);return l.id;
}
async function del(col,id){
  podeGravar();
  if(S.mode==='cloud'){S.wseq++;const{error}=await sb.from('registros').delete().eq('id',id);if(error){writeErr(error);throw error}S.wseq++}
  removeLocal(col,id);schedule();
}
/* "Desfazer" das exclusões: exclusões seguidas, enquanto o aviso de Desfazer está na tela, entram no mesmo Desfazer.
   Se desfazer falhar (sem conexão), nada se perde: as exclusões ficam guardadas, a próxima exclusão se junta a elas
   e o aviso volta com "Tentar de novo" até dar certo */
let pilhaDesfazer={grupos:[],toast:-1,falhou:false};
async function restaurarPilha(){
  const grupos=pilhaDesfazer.grupos;pilhaDesfazer={grupos:[],toast:-1,falhou:false};if(!grupos.length)return;
  let k=0;
  try{for(;k<grupos.length;k++){const[c,r]=grupos[k];await putMany(c,r,{preservar:true});for(const x of r)if(x.ano)ensureYear(x.ano)}
    toast(grupos.length>1?'Exclusões desfeitas.':(grupos[0][3]||'Exclusão desfeita.'))}
  catch(_){pilhaDesfazer.grupos=grupos.slice(k).concat(pilhaDesfazer.grupos);pilhaDesfazer.falhou=true;
    setTimeout(()=>{if(pilhaDesfazer.falhou&&pilhaDesfazer.grupos.length)pilhaDesfazer.toast=toastAcao('Não foi possível desfazer agora. Confira a internet.',[['Tentar de novo',restaurarPilha]],15000)},2600)}
}
function oferecerDesfazer(col,recs,msg,msgFeito){
  const t=$('#toast'),visivel=pilhaDesfazer.toast===toastN&&!t.hidden;
  if(!visivel&&!pilhaDesfazer.falhou)pilhaDesfazer.grupos=[];
  pilhaDesfazer.grupos.push([col,recs,msg,msgFeito]);
  const g=pilhaDesfazer.grupos,n=sum(g,x=>x[1].length);
  pilhaDesfazer.msg=g.length>1?n+' lançamentos excluídos.':msg;pilhaDesfazer.quando=Date.now();{const d=$('#dlg');if(d&&d.open)pilhaDesfazer.escondido=true}
  pilhaDesfazer.toast=toastAcao(pilhaDesfazer.msg,[['Desfazer',restaurarPilha]],pilhaDesfazer.falhou?15000:7000);
}
/* o aviso de Desfazer fica atrás de um formulário aberto (não dá para tocar): quando o formulário fecha,
   uma exclusão do último minuto que ainda não foi desfeita ganha o aviso de volta */
function desfazerDeVolta(){const P=pilhaDesfazer,t=$('#toast'),d=$('#dlg');if(d&&d.open||t&&!t.hidden&&P.toast!==toastN)return;const volta=P.escondido;P.escondido=false;
  if(volta&&P.grupos.length&&P.msg&&Date.now()-(P.quando||0)<60000&&t&&t.hidden)P.toast=toastAcao(P.msg,[['Desfazer',restaurarPilha]],P.falhou?15000:7000);
}
/* exclui na hora e oferece "Desfazer" por alguns segundos: grava de novo exatamente o que foi apagado */
async function apagarComDesfazer(col,recs,msg,msgFeito){
  /* a versão guardada na tela (o formulário pode ter recebido uma cópia já alterada) */
  recs=recs.filter(Boolean);
  if(recs.some(x=>{const at=rows(col).find(r=>r.id===x.id);return at&&x.atualizado&&at.atualizado&&at.atualizado!==x.atualizado}))
    throw Object.assign(new Error(msgAlterado()),{field:true});
  recs=recs.map(x=>Object.assign({},rows(col).find(r=>r.id===x.id)||x));if(!recs.length)return;
  /* se a conexão cair no meio, o que já foi apagado continua com Desfazer */
  const feitos=[];try{for(const x of recs){await del(col,x.id);feitos.push(x)}}catch(e){if(feitos.length)oferecerDesfazer(col,feitos,feitos.length+(feitos.length===1?' lançamento excluído.':' lançamentos excluídos.'),msgFeito);throw e}
  oferecerDesfazer(col,recs,msg||(recs.length===1?'Lançamento excluído.':recs.length+' lançamentos excluídos.'),msgFeito);
}
/* fn recebe as listas mais recentes do banco e devolve as novas (ou null para cancelar),
   assim uma alteração feita no outro aparelho não é apagada */
let salvandoCfg=false;
async function saveConfig(fn){
  if(S.mode==='cloud'&&!S.cfgConfirmed){aviso('Os ajustes ainda estão carregando. Tente de novo em instantes.');return false}
  if(salvandoCfg){aviso('Aguarde: salvando os ajustes…');return false}
  salvandoCfg=true;
  try{
    let base=S.config;
    if(S.mode==='cloud'){const{data,error}=await sb.from('registros').select('dados').eq('id','geral').maybeSingle();if(error){writeErr(error);return false}base=data?data.dados:null}
    const next=fn(Object.assign({},DEF,base||{}));if(!next)return false;
    if(S.mode==='cloud'){S.wseq++;const{error}=await sb.from('registros').upsert({id:'geral',col:'config',ano:null,dados:next});if(error){writeErr(error);return false}S.wseq++}
    S.config=next;render(true);return true;
  }catch(e){if(!(e&&e.shown))aviso('Não foi possível salvar os ajustes. Tente de novo.');return false}
  finally{salvandoCfg=false}
}
function entrar(){
  if(S.mode==='cloud')return;
  S.mode='cloud';S.store={};S.subs=new Set();S.loaded=new Set();S.slow=false;S.config=null;S.cfgConfirmed=false;S.rt=null;S.naoMembro=false;
  /* conta logada mas fora da lista de membros: o banco devolve listas vazias, então avisa em vez de mostrar R$ 0,00 */
  sb.rpc('e_membro').then(({data,error})=>{if(!error&&data===false&&S.mode==='cloud'){S.naoMembro=true;render(true)}},()=>{});
  for(const k in S.timers)clearTimeout(S.timers[k]);S.falhas=new Set();S.tent={};S.timers={};S.ultimaCarga=Date.now();
  S.anos=null;S.anosOk=false;S.anosErro=false;carregarAnos();
  sub('config');sub('reservas');sub('metas');sub('movs');
  if(!canal){const ch=canal=sb.channel('registros').on('postgres_changes',{event:'*',schema:'public',table:'registros'},p=>{
    S.wseq++;
    if(p.eventType==='DELETE'){if(p.old&&p.old.id)removeAny(p.old.id)}
    else{const r=p.new;if(r.col==='config'){S.config=r.dados}
      else{const k=keyOf(r.col,r.ano),cur=S.loaded.has(k)&&S.store[k].find(x=>x.id===r.id);
        if(cur&&cur.atualizado&&r.dados&&cur.atualizado===r.dados.atualizado&&cur.local===r.dados.local&&cur.de===r.dados.de&&cur.para===r.dados.para)return;/* eco do que este aparelho já tem */
        removeAny(r.id);notarAno(r.ano);if(S.loaded.has(k))S.store[k].push(Object.assign({},r.dados,{id:r.id}))}}
    clearTimeout(rtT);rtT=setTimeout(schedule,120)}).subscribe(st=>{
      /* canal ao vivo caiu: mostra "Reconectando…" e, quando voltar, recarrega o que pode ter mudado nesse meio-tempo */
      if(canal!==ch)return;
      if(st==='SUBSCRIBED'){if(S.rt===false)reloadAll(true);S.rt=true}
      else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'||st==='CLOSED')S.rt=false;
      schedule()})}
  setTimeout(()=>{if(!S.loaded.size){S.slow=true;schedule()}},10000);
  render(true);
}
function sair(){backupPend=null;pilhaDesfazer={grupos:[],toast:-1,falhou:false};{const t=$('#toast');if(t)t.hidden=true}
  if(canal){sb.removeChannel(canal);canal=null}
  const d=$('#dlg');if(d.open)d.close();
  for(const k in S.timers)clearTimeout(S.timers[k]);
  S.mode='login';S.store={};S.config=null;S.subs=new Set();S.loaded=new Set();S.falhas=new Set();S.timers={};S.rt=null;S.naoMembro=false;
  S.filtro=null;S.atencaoTodos=false;S.mes=S.mesHoje=hoje().slice(0,7);S.semana=null;render(true);
}
/* sem internet o signOut normal falha e mantém a sessão: aí apaga a sessão só deste aparelho */
async function sairDaConta(){
  const b=$('#sair');b.disabled=true;
  try{let r;try{r=await sb.auth.signOut()}catch(e){r={error:e}}
    if(r&&r.error)await sb.auth.signOut({scope:'local'}).catch(()=>{});
    if(S.mode==='cloud'){S.email=null;sair()}}
  finally{b.disabled=false}
}
const sessaoGuardada=()=>{try{return Object.keys(localStorage).some(k=>/^sb-.+-auth-token$/.test(k)&&localStorage.getItem(k))}catch(_){return false}};
function connect(){
  const c=window.FINANCAS_CONFIG||{};
  const configurado=c.url&&c.key&&!/SEU-PROJETO|COLE_AQUI/.test(c.url+c.key);
  if(!configurado){S.mode='local';render(true);return}
  /* config preenchido mas a biblioteca não carregou (rede ruim): não cair no modo demonstração */
  if(!window.supabase){S.mode='falha';render(true);return}
  sb=window.supabase.createClient(c.url,c.key);
  sb.auth.onAuthStateChange((ev,session)=>{setTimeout(()=>{
    /* sem internet a sessão guardada não consegue ser renovada: mostra o aviso de conexão em vez do "Entrar" e tenta de novo ao voltar a rede */
    if(!session&&!navigator.onLine&&sessaoGuardada()){S.mode='falha';render(true);addEventListener('online',()=>location.reload(),{once:true});return}
    if(session){S.email=String(session.user&&session.user.email||'').toLowerCase()||null;entrar();schedule()}else{S.email=null;sair()}},0)});
  addEventListener('online',()=>{schedule();reloadAll(true)});
  addEventListener('offline',schedule);
  $('#sair').addEventListener('click',sairDaConta);
}
/* ao voltar para o app: troca para o mês novo se virou o mês, e recarrega se passou mais de 30 s */
/* virou o mês: quem estava no mês atual passa para o novo */
function virouMes(){const atual=hoje().slice(0,7);if(S.mesHoje===atual)return false;if(S.mes===S.mesHoje){S.mes=atual;S.atencaoTodos=false}S.mesHoje=atual;return true}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)return;if(virouMes())render(true);
  reloadAll();
});
/* com a tela aberta na virada do dia (meia-noite): "por dia", vencidas e o mês atual se atualizam; espera fechar um formulário aberto */
let diaVisto=hoje();
setInterval(()=>{if(document.hidden)return;const d=hoje();if(d===diaVisto)return;const dl=$('#dlg');if(dl&&dl.open)return;diaVisto=d;virouMes();render(true)},60000);
function viewFalha(){
  return h('div',{class:'login'},h('h1',{style:'font-size:24px'},'Não foi possível abrir'),
    h('p',{class:'note'},'O aplicativo não terminou de carregar, provavelmente por falha na internet. Nada foi perdido: os lançamentos ficam no servidor.'),
    h('button',{class:'btn primary',type:'button',onclick:()=>location.reload()},'Recarregar'));
}
function viewNaoMembro(){
  return h('div',{class:'login'},h('h1',{style:'font-size:24px'},'Conta não autorizada'),
    h('p',{class:'note'},'Você entrou como '+S.email+', mas este e-mail não está na lista de membros do aplicativo. Peça para incluírem o e-mail na tabela "membros" do Supabase e entre de novo.'),
    h('button',{class:'btn primary',type:'button',onclick:sairDaConta},'Sair'));
}
function viewLogin(){
  const err=h('p',{class:'err',hidden:true});
  const email=h('input',{type:'email',id:'login-email',autocomplete:'username',required:true});
  const senha=h('input',{type:'password',id:'login-senha',autocomplete:'current-password',required:true});
  const btn=h('button',{class:'btn primary',type:'submit'},'Entrar');
  return h('div',{class:'login'},h('h1',{style:'font-size:26px'},'Entrar'),h('p',{class:'note'},'Use o e-mail e a senha do seu cadastro neste app.'),
    h('form',{class:'card',onsubmit:async ev=>{ev.preventDefault();err.hidden=true;btn.disabled=true;
        const{error}=await sb.auth.signInWithPassword({email:email.value.trim(),password:senha.value});btn.disabled=false;
        if(error){err.textContent=/invalid/i.test(error.message)?'E-mail ou senha incorretos.':'Não foi possível entrar. Verifique a internet e tente de novo.';err.hidden=false}}},
      h('div',{class:'fld'},h('label',{for:'login-email'},'E-mail'),email),h('div',{class:'fld'},h('label',{for:'login-senha'},'Senha'),senha),err,btn));
}

/* ---------- cálculos ---------- */
const contaValor=c=>cents(c.valor!=null&&c.valor!==''?c.valor:c.planejado);
/* conta fixa no crédito: vai para a fatura do cartão no mês dela e é paga junto com a fatura (nunca fica "a pagar" sozinha) */
const contaCredito=c=>!!c&&isCredito(c.forma);
const contaQuitada=c=>!!c&&(!!c.pago||contaCredito(c));
/* valor de um item da fatura: compra no crédito ou conta fixa no crédito */
const valorCompra=x=>'planejado' in x?contaValor(x):cents(x.valor);
/* mês da fatura de uma conta no crédito: cobrada no dia do vencimento dela (ou dia 1), segue o fechamento do cartão como um gasto */
const mesFaturaConta=c=>{const[y,mo]=c.mes.split('-').map(Number),d=c.mes+'-'+pad(Math.min(c.dia||1,new Date(y,mo,0).getDate()));return addMes(c.mes,deslocFatura('Crédito',c.cartao||'',d)||0)};
/* mês em que o gasto aparece nas telas de mês e de período: no crédito é o mês da compra (a parcela k, k-1 meses depois),
   mesmo que a fatura seja a do mês seguinte; fora do crédito é o mês do lançamento. A fatura continua no g.mes. */
/* número da parcela: o campo gravado; no importado antigo (sem o campo), o "N/M" do fim da descrição, como o importador faz */
function nParc(g){return g.parcela||(g.importado&&isCredito(g.forma)?(parcelaNaDesc(g.descricao||'')||{}).parcela||0:0)}
function mesVisto(g){if(!isCredito(g.forma))return g.mes;const b=mesDaData(g.data,g.mes),k=nParc(g);return k>1?addMes(b,k-1):b}
function calc(m){
  const E=rows('entradas').filter(x=>x.mes===m),G=rows('gastos').filter(x=>mesVisto(x)===m),C=rows('contas').filter(x=>x.mes===m),R=rows('reservas').filter(x=>x.mes===m);
  const entradas=sum(E,x=>cents(x.valor)),gastos=sum(G,x=>cents(x.valor));
  const contasPagas=sum(C.filter(contaQuitada),contaValor),contasPend=sum(C.filter(c=>!contaQuitada(c)),contaValor);
  const reservas=sum(R,x=>cents(x.valor));
  const saidas=gastos+contasPagas+reservas;
  return{E,G,C,R,entradas,gastos,contasPagas,contasPend,reservas,saidas,restante:entradas-saidas,
    debito:sum(G.filter(g=>isDebito(g.forma)),x=>cents(x.valor))+sum(C.filter(x=>x.pago&&isDebito(x.forma)),contaValor),
    credito:sum(G.filter(g=>isCredito(g.forma)),x=>cents(x.valor))+sum(C.filter(contaCredito),contaValor)};
}
/* sobra dos meses anteriores: tudo o que entrou menos tudo o que saiu antes do mês m (contas a pagar não contam).
   null enquanto algum ano ainda carrega */
function sobraAnterior(m){
  if(S.mode==='cloud'&&!S.anosOk)return null;
  const anos=new Set(S.mode==='cloud'?S.anos||[]:[]);for(const k in S.store){const x=k.match(/:(\d{4})$/);if(x)anos.add(Number(x[1]))}anos.add(anoDe(m));
  const ks=['reservas'];for(const y of anos)if(y<=anoDe(m)){ensureYear(y);for(const c of YEARLY)ks.push(keyOf(c,y))}
  if(faltando(ks).length)return null;
  /* começa no primeiro mês com entrada: gastos de meses antigos sem entradas (ex.: fatura importada) não deixam a sobra negativa para sempre */
  let v=0,ini='';for(const e of rows('entradas'))if(e.mes<m&&(!ini||e.mes<ini))ini=e.mes;if(!ini)return 0;
  for(const e of rows('entradas'))if(e.mes<m)v+=cents(e.valor);
  for(const g of rows('gastos')){const mv=mesVisto(g);if(mv<m&&mv>=ini)v-=cents(g.valor)}
  for(const c of rows('contas'))if(c.mes<m&&c.mes>=ini&&contaQuitada(c))v-=contaValor(c);
  for(const r of rows('reservas'))if(r.mes<m&&r.mes>=ini)v-=cents(r.valor);
  return v}
function parcelas(totalC,n){const base=Math.floor(totalC/n);const out=Array(n).fill(base);out[0]+=totalC-base*n;return out}

/* ---------- formulário em diálogo ---------- */
/* foco de volta depois do formulário: a tela é redesenhada, então guarda "qual botão era" (tipo, classe e posição)
   e devolve o foco ao equivalente; sem isso o leitor de tela voltava ao topo da página a cada lançamento */
function chaveFoco(el){const app=$('#app');if(!el||!app||!app.contains(el))return null;
  const sel=el.tagName.toLowerCase()+[...el.classList].map(c=>'.'+CSS.escape(c)).join('');return{sel,i:[...app.querySelectorAll(sel)].indexOf(el)}}
function voltarFoco(k){const app=$('#app');if(!k||!app||$('#dlg').open)return;const l=app.querySelectorAll(k.sel);
  const el=l[Math.min(k.i,l.length-1)]||app.querySelector('h1 .titulo,h2');if(el){if(!el.hasAttribute('tabindex')&&!/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName))el.setAttribute('tabindex','-1');try{el.focus({preventScroll:true})}catch(_){}}}
function openForm(o){
  const dlg=$('#dlg'),ctl={};
  if(!dlg.open){const k=chaveFoco(document.activeElement);if(k)dlg.addEventListener('close',()=>setTimeout(()=>voltarFoco(k),80),{once:true})}
  const err=h('p',{class:'err',hidden:true,role:'alert'});
  const show=()=>{for(const f of o.fields){
    if(f.showIf){const vis=!!f.showIf(vals());ctl[f.name].wrap.hidden=!vis}
    if(f.type==='info'){const t=f.text(vals())||'';ctl[f.name].el.textContent=t;ctl[f.name].wrap.hidden=!t}}
    for(const f of o.fields)if(ctl[f.name]&&ctl[f.name].sync)ctl[f.name].sync();
    if(o.maisResumo&&ctl.__mais)ctl.__mais.textContent=o.maisResumo(vals())};
  const vals=()=>{const v={};for(const f of o.fields){if(f.type==='info')continue;const el=ctl[f.name].el;
    if(!el)continue;v[f.name]=f.type==='check'?el.checked:f.type==='money'?parseMoney(el.value):f.type==='number'?(el.validity&&el.validity.badInput)?NaN:(t=>t===''?null:/^\d+$/.test(t)?parseInt(t,10):NaN)(el.value.trim()):el.value.trim()}return v};
  const fields=o.fields.map(f=>{
    const id='f-'+f.name;let el;const val=o.values&&o.values[f.name];
    if(f.type==='info'){el=h('p',{class:'note info-campo',id,'aria-live':'polite'});const wrap=h('div',{class:'fld'},el);ctl[f.name]={el,wrap};return wrap}
    /* meses de uma conta nova: só este, alguns escolhidos ou os 12 a partir deste; o valor é a lista "AAAA-MM,AAAA-MM" */
    if(f.type==='meses'){const ms=Array.from({length:12},(_,i)=>addMes(f.inicio,i)),sel=new Set([f.inicio]),K=['um','escolher','ano'];let modo='um';
      el=h('input',{id,type:'hidden',value:f.inicio});const info=h('small',{class:'num meses-info','aria-live':'polite'});
      const atualiza=()=>{const l=ms.filter(m=>sel.has(m));el.value=l.join(',');
        modos.forEach((b,i)=>b.setAttribute('aria-pressed',String(K[i]===modo)));chips.forEach((b,i)=>b.setAttribute('aria-pressed',String(sel.has(ms[i]))));
        grade.hidden=modo==='um';info.textContent=l.length===1?nomeMes(l[0]):l.length+' meses: '+(modo==='ano'?'de '+mesAbr(ms[0])+' a '+mesAbr(ms[11]):l.map(mesAbr).join(', '))};
      const chips=ms.map(m=>h('button',{type:'button',class:'chip-btn mes-chip',onclick(){if(sel.has(m)){if(sel.size>1)sel.delete(m)}else sel.add(m);modo=sel.size===12?'ano':'escolher';atualiza()}},mesAbr(m)));
      const modos=[['um','Só este mês'],['escolher','Escolher meses'],['ano','Ano todo']].map(([k,l])=>h('button',{type:'button',onclick(){modo=k;sel.clear();if(k==='ano')ms.forEach(m=>sel.add(m));else sel.add(f.inicio);atualiza()}},l));
      const grade=h('div',{class:'mes-grade',role:'group','aria-label':'Meses'},chips);atualiza();
      const wrap=h('div',{class:'fld'},h('span',{class:'lbl'},f.label),h('div',{class:'seg seg-meses',role:'group','aria-label':f.label},modos),grade,info,el);
      ctl[f.name]={el,wrap};return wrap}
    if(f.type==='select'||f.type==='cats'){el=h('select',{id},f.options.map(op=>{const[v,l]=Array.isArray(op)?op:[op,op];return h('option',{value:v},l)}));
      if(val!=null&&val!==''){if(![...el.options].some(x=>x.value===String(val)))el.append(h('option',{value:val},val));el.value=val}}
    /* categoria em botões grandes (as mais usadas) e a lista completa embaixo */
    if(f.type==='cats'){const bts=f.destaques.map(k=>h('button',{type:'button',class:'cat-btn','data-k':k,onclick(){el.value=k;el.dispatchEvent(new Event('change'))}},h('span',{class:'ci','aria-hidden':'true'},icone(k)),h('span',{class:'cn',title:k},nomeCurto(k))));
      const marcar=()=>{for(const b of bts)b.setAttribute('aria-pressed',String(b.getAttribute('data-k')===el.value))};
      el.addEventListener('change',marcar);el.classList.add('cats-sel');el.setAttribute('aria-label',f.label+' (lista completa)');marcar();el.addEventListener('change',show);
      el.id=id;const wrap=h('div',{class:'fld'},h('span',{class:'lbl'},f.label),h('div',{class:'cats',role:'group','aria-label':f.label},bts),h('label',{class:'cats-todas',for:id},'Todas as categorias'),el);
      ctl[f.name]={el,wrap};return wrap}
    if(f.type==='select'&&f.seg&&el.options.length>=2&&el.options.length<=4){const sel=el;
      const bts=[...sel.options].map(op=>h('button',{type:'button',class:'seg-op','aria-pressed':'false',onclick(){if(sel.value===op.value)return;sel.value=op.value;sel.dispatchEvent(new Event('change'))}},op.textContent));
      const sync=()=>bts.forEach((b,i)=>b.setAttribute('aria-pressed',String(sel.options[i].value===sel.value)));
      sel.classList.add('seg-sel');sel.tabIndex=-1;sel.setAttribute('aria-hidden','true');sync();
      sel.addEventListener('change',()=>{if(o.aoMudar)o.aoMudar(f.name,ctl,vals);show()});
      const wrap=h('div',{class:'fld'},h('span',{class:'lbl',id:id+'-l'},f.label),h('div',{class:'seg seg-form',role:'group','aria-labelledby':id+'-l'},bts),sel);
      ctl[f.name]={el:sel,wrap,sync};return wrap}
    if(f.type==='select'){/* a lista já foi montada acima */}
    else if(f.type==='check')el=h('input',{id,type:'checkbox',checked:!!val});
    else if(f.type==='money')el=mascaraMoeda(h('input',{id,type:'text',inputMode:'numeric',placeholder:'R$ 0,00',autocomplete:'off',value:fmtInput(val),class:f.grande?'valor-in num':null}));
    else if(f.type==='number')el=h('input',{id,type:'number',min:f.min||1,max:f.max||48,step:1,value:val==null?'':val});
    else el=h('input',{id,type:f.type||'text',value:val==null?'':val,autocomplete:'off',maxLength:f.type==='date'||f.type==='month'?null:(f.max||80),placeholder:f.type==='month'?'AAAA-MM':null,list:f.lista&&f.lista.length?id+'-lst':null});
    el.addEventListener('change',()=>{if(o.aoMudar)o.aoMudar(f.name,ctl,vals);show()});
    const wrap=f.type==='check'?h('div',{class:'fld check'},el,h('label',{for:id},f.label))
      :h('div',{class:'fld'+(f.grande?' valor-grande':'')},h('label',{for:id},f.label),el,f.lista&&f.lista.length?h('datalist',{id:id+'-lst'},f.lista.map(x=>h('option',{value:x}))):null,f.hint&&h('small',null,f.hint));
    ctl[f.name]={el,wrap};return wrap;
  });
  /* campos com "mais" ficam recolhidos em "Mais opções", com um resumo do que está escolhido */
  const pack=idx=>{const out=[];for(let j=0;j<idx.length;j++){const i=idx[j],f=o.fields[i],n=o.fields[idx[j+1]];
    if(f.half&&n&&n.half){out.push(h('div',{class:'grid2'},fields[i],fields[idx[j+1]]));j++}else out.push(fields[i])}return out};
  const idxP=[],idxM=[];o.fields.forEach((f,i)=>(f.mais?idxM:idxP).push(i));
  const resumoMais=h('span',{class:'mais-res num'});
  const mais=idxM.length?h('details',{class:'mais',open:!!o.maisAberto},h('summary',null,h('span',{class:'mais-t'},'Mais opções'),resumoMais),h('div',{class:'mais-corpo'},pack(idxM))):null;
  const packed=pack(idxP).concat(mais?[mais]:[]);
  let busy=false;
  const txtSalvar=o.salvarTexto||'Salvar',salvar=h('button',{type:'submit',class:'btn primary salvar'},txtSalvar);
  const run=async(fn,salvando)=>{if(busy)return;busy=true;salvar.disabled=true;err.hidden=true;if(salvando)salvar.textContent='Salvando…';
    try{const r=await fn();if(r!==false)dlg.close()}
    catch(e){if(e&&e.field){err.textContent=e.message;err.hidden=false}
      else if(!(e&&e.shown)){err.textContent='Não foi possível concluir. Tente de novo.';err.hidden=false}}
    busy=false;salvar.disabled=false;salvar.textContent=txtSalvar};
  /* excluir age na hora e o aviso oferece "Desfazer"; só o que não dá para desfazer (local do dinheiro) pede confirmação */
  const delBtn=o.onDelete&&h('button',{type:'button',class:'btn danger txt-del',onclick(){if(!o.confirmarExclusao||delBtn.dataset.sure){run(o.onDelete)}else{delBtn.dataset.sure='1';delBtn.textContent='Confirmar exclusão'}}},'Excluir');
  const extra=(o.extra||[]).map(x=>{const b=h('button',{type:'button',class:'btn danger txt-del',onclick(){if(!x.confirmar||b.dataset.sure){run(x.run)}else{b.dataset.sure='1';b.textContent='Confirmar: '+x.label.toLowerCase()}}},x.label);return b});
  const foco=el=>{const d=el.closest('details');if(d)d.open=true;el.focus()};
  const form=h('form',{method:'dialog',novalidate:true,onsubmit(ev){ev.preventDefault();run(async()=>{const v=vals();
      for(const f of o.fields){if(f.type==='info'||ctl[f.name].wrap.hidden)continue;
        if(f.type==='month'&&v[f.name]&&!mesReal(v[f.name])){foco(ctl[f.name].el);throw{field:1,message:'Mês inválido em "'+f.label+'". Use o formato AAAA-MM, com ano entre 2000 e 2100.'}}
        if(f.type==='money'&&ctl[f.name].el.value.trim()&&v[f.name]==null){foco(ctl[f.name].el);throw{field:1,message:'Valor inválido em "'+f.label+'". Digite só os números, com os centavos.'}}
        if(f.required&&(v[f.name]==null||v[f.name]==='')){foco(ctl[f.name].el);throw{field:1,message:'Preencha o campo "'+f.label+'".'}}
        if(f.type==='money'&&v[f.name]!=null&&v[f.name]<0){foco(ctl[f.name].el);throw{field:1,message:'"'+f.label+'" não pode ser negativo.'}}
        if(f.type==='money'&&f.required&&v[f.name]===0){foco(ctl[f.name].el);throw{field:1,message:'Informe em "'+f.label+'" um valor maior que zero.'}}
        if(f.type==='number'&&v[f.name]!=null){const mn=f.min||1,mx=f.max||48;if(isNaN(v[f.name])||v[f.name]<mn||v[f.name]>mx){foco(ctl[f.name].el);throw{field:1,message:'"'+f.label+'" vai de '+mn+' a '+mx+'.'}}}
        if(f.type==='date'&&v[f.name]){const d=v[f.name];if(!dataReal(d)){foco(ctl[f.name].el);throw{field:1,message:'Data inválida em "'+f.label+'". Confira o dia, o mês e o ano.'}}}}
      await o.onSave(v)},true)}},
    h('div',{class:'form-top'},h('span',{class:'alca','aria-hidden':'true'}),h('h2',{id:'dlg-title'},o.title),h('button',{type:'button',class:'fechar','aria-label':'Fechar sem salvar',onclick:()=>dlg.close()},svgIco('fechar',20))),
    o.top||null,packed,err,
    h('div',{class:'actions acoes-form'},delBtn||extra.length?h('div',{class:'acoes-del'},delBtn,extra):null,salvar));
  ctl.__mais=resumoMais;dlg.replaceChildren(form);show();if(!dlg.open)dlg.showModal();
  /* lançamento rápido: cursor já no valor, selecionado para digitar por cima */
  if(o.focus&&ctl[o.focus]){const e=ctl[o.focus].el;e.focus();try{e.select()}catch(_){}}
  /* senão, o primeiro campo do formulário (não um botão da lista do alto, nem o X) */
  else{const vis=e=>!e.closest('.form-top')&&e.type!=='hidden'&&e.tabIndex>=0&&!e.disabled&&e.offsetParent;
    const p=[...form.querySelectorAll('input,select,textarea')].find(e=>vis(e)&&!(o.top&&o.top.contains(e)))||[...form.querySelectorAll('input,select,textarea,button')].find(vis);if(p)p.focus()}
}
/* abre o diálogo (ou mantém aberto) e, se o foco ficou fora dele ou no X, põe no título: leitor de tela e teclado continuam dentro */
function mostraDlg(dlg){if(!dlg.open)dlg.showModal();const a=document.activeElement;
  if(a&&dlg.contains(a)&&a!==dlg&&!a.closest('.form-top,.fechar'))return;
  const t=dlg.querySelector('h2,h3');if(t){if(!t.hasAttribute('tabindex'))t.setAttribute('tabindex','-1');t.focus({preventScroll:true})}}
const quemField=()=>({name:'quem',label:'Quem',type:'select',options:cfg().pessoas,half:true});
const quemKey=()=>'fin.quem'+(S.email?':'+S.email:'');
/* forma e cartão do último gasto de cada pessoa, neste aparelho */
const ultKey=q=>'fin.ultGasto'+(S.email?':'+S.email:'')+':'+q;
const ultGasto=q=>{try{return JSON.parse(lsGet(ultKey(q))||'null')}catch(_){return null}};
const quemDefault=()=>{const p=cfg().pessoas,eu=euNome(),q=lsGet(quemKey());return p.includes(eu)?eu:p.includes(q)?q:p[0]};
/* etiqueta "Lançado por" nas listas e relatórios */
const porChip=x=>{if(!x.lancadoPor)return null;const por=nomeDe(x.lancadoPor),alt=x.alteradoPor&&x.alteradoPor!==x.lancadoPor?nomeDe(x.alteradoPor):'';
  /* "Lançado por" só aparece se quem lançou não é a mesma pessoa do campo "Quem", ou se outra pessoa alterou */
  if(por===x.quem&&!alt)return null;return chip((por===x.quem?'':'Lançado por '+por)+(alt?(por===x.quem?'':' · ')+'alterado por '+alt:''),'por')};
const dataDefault=()=>hoje().slice(0,7)===S.mes?hoje():S.mes+'-01';
/* fatura do cartão: compras a partir do dia de fechamento vão para a fatura do mês seguinte.
   O dia fica em Ajustes, por cartão ("" = crédito sem cartão definido). */
const diaCfg=(chave,cartao)=>{const d=Number((cfg()[chave]||{})[cartao||'']);return Number.isInteger(d)&&d>=1&&d<=31?d:null};
const diaFechamento=cartao=>diaCfg('fechamento',cartao),diaVencCartao=cartao=>diaCfg('vencCartao',cartao);
/* a fatura leva o nome do mês em que vence: fecha dia 25 e vence dia 2 → compra de 10/12 fica na fatura de janeiro */
function deslocFatura(forma,cartao,data){
  if(!isCredito(forma))return 0;const f=diaFechamento(cartao),v=diaVencCartao(cartao);
  if(f==null||!/^\d{4}-\d\d-\d\d$/.test(data||''))return null;
  const[y,mo,d]=data.split('-').map(Number);return(d>=Math.min(f,new Date(y,mo,0).getDate())?1:0)+(v!=null&&v<=f?1:0);
}
/* o mês do lançamento segue a data informada */
const mesDaData=(d,padrao)=>/^\d{4}-\d\d-\d\d$/.test(d||'')?d.slice(0,7):padrao;
/* gasto: avisa quando ele não aparece no mês aberto e, no crédito, em que fatura entra */
function avisoGasto(o){const v=mesVisto(o);ensureYear(anoDe(o.mes));
  if(isCredito(o.forma)){if(v!==S.mes||o.mes!==S.mes)toast('Entra na fatura '+(o.cartao?o.cartao+' ':'')+'de '+nomeMes(o.mes)+(v!==S.mes?'; aparece em '+nomeMes(v)+', o mês da compra':'')+'.')}
  else avisoMes(o.mes)}
function avisoMes(mes,fatura){if(mes!==S.mes){ensureYear(anoDe(mes));toast(fatura?'Lançado na fatura de '+nomeMes(mes)+'.':'Lançado em '+nomeMes(mes)+', o mês da data informada.')}}

/* entrada de auxílio-alimentação ou refeição (o crédito que cai no cartão, como o Caju) vai para o local desse cartão; as outras, para uma conta */
const entradaVale=t=>/alimenta|refei|\bvale\b/.test(norm(t||''));
const localDaEntrada=(tipo,quem,atual,mes)=>localDaForma(entradaVale(tipo)?'Vale-alimentação':'Pix',quem,atual,mes)||atual;
function formEntrada(it){
  const t0=cfg().tiposEntrada[0],q0=quemDefault();let mexeuLocal=false;
  openForm({title:it?'Editar entrada':'Nova entrada de '+nomeMes(S.mes),
    values:it?Object.assign({},it,{local:localValido(it.local)}):{tipo:t0,data:dataDefault(),quem:q0,local:locais().length?localDaEntrada(t0,q0,localDefault(),S.mes):localDefault()},
    aoMudar(nome,ctl,vals){if(nome==='local'){mexeuLocal=true;return}
      if(nome==='tipo'&&!it&&!mexeuLocal&&ctl.local){const v=vals(),mes=mesDaData(v.data,S.mes);ctl.local.el.value=localDaEntrada(v.tipo,v.quem,entradaVale(v.tipo)?'':ctl.local.el.value,mes)}},
    salvarTexto:it?'Salvar alterações':'Salvar entrada',
    fields:[{name:'valor',label:'Valor',type:'money',required:true,grande:true},{name:'tipo',label:'Tipo',type:'select',options:cfg().tiposEntrada},
      {name:'descricao',label:'Descrição (opcional)'},{name:'data',label:'Data',type:'date',required:true,half:true},quemField()].concat(localCampo('Onde o valor entrou')),
    async onSave(v){const mes=mesDaData(v.data,it?it.mes:S.mes);exigirLocalAtivo(v.local,mes,!!it&&(it.local||'')===(v.local||'')&&it.data===v.data);lsSet(quemKey(),v.quem);localLembrar(v.local);
      await put('entradas',Object.assign({},it,v,{mes,ano:anoDe(mes),criado:it?it.criado:Date.now()}));avisoMes(mes)},
    onDelete:it&&(()=>apagarComDesfazer('entradas',[it],'Entrada excluída.'))});
}
function formGasto(it,modelo){
  const c=cfg(),cred=v=>isCredito(v.forma),regra=v=>deslocFatura(v.forma,v.cartao,v.data);
  /* categorias mais usadas nos últimos 4 meses viram botões (completa com a ordem dos Ajustes) */
  const destaques=(()=>{const lim=addDias(hoje(),-120),n={};for(const x of rows('gastos'))if(x.data>=lim&&c.categorias.includes(x.categoria)&&!(nParc(x)>1))n[x.categoria]=(n[x.categoria]||0)+1;
    const top=Object.keys(n).sort((a,b)=>n[b]-n[a]);for(const k of c.categorias)if(top.length<4&&!top.includes(k))top.push(k);return top.slice(0,4)})();
  const base0={categoria:destaques[0]||c.categorias[0],forma:c.formas[0],data:dataDefault(),quem:quemDefault(),parcelas:1,essencial:false,local:localDefault()};
  /* forma e cartão: os últimos que essa pessoa usou neste aparelho */
  {const u=ultGasto(base0.quem);if(u&&c.formas.includes(u.forma)){base0.forma=u.forma;if(c.cartoes.includes(u.cartao))base0.cartao=u.cartao}}
  /* modelo: um gasto frequente; repete tudo menos a data (hoje) e as parcelas */
  if(modelo)Object.assign(base0,{descricao:modelo.descricao,categoria:modelo.categoria,forma:modelo.forma,cartao:modelo.cartao||'',essencial:!!modelo.essencial,
    quem:quemDefault()},modelo.parcelas?{}:{valor:modelo.valor});
  const textoFatura=v=>{
    if(!cred(v)||(it&&it.grupo))return'';const r=regra(v);
    if(r==null)return it?'':'Dica: cadastre em Ajustes o dia em que a fatura'+(v.cartao?' do '+v.cartao:'')+' fecha e vence, e o app escolhe a fatura sozinho.';
    /* na edição o mês só muda se a data, o cartão ou a forma mudarem */
    if(it&&v.data===it.data&&(v.cartao||'')===(it.cartao||'')&&isCredito(it.forma))return'';
    const n=it?1:Math.min(Math.max(v.parcelas||1,1),48),vc=diaVencCartao(v.cartao);
    return(v.cartao||'O cartão')+' fecha dia '+diaFechamento(v.cartao)+(vc?' e vence dia '+vc:'')+': '+(n>1?'a 1ª parcela':'esta compra')+' entra na fatura '+(vc?'que vence em ':'de ')+nomeMes(addMes(v.data.slice(0,7),r))+'.'};
  if(!it&&locais().length&&!isCredito(base0.forma))base0.local=localDaForma(base0.forma,base0.quem,base0.local,S.mes);
  let mexeuLocal=false;
  const rap=!it&&!modelo?frequentes():[];
  openForm({title:it?'Editar gasto':'Novo gasto de '+nomeMes(S.mes),focus:it?null:'valor',maisAberto:!!it,
    /* gasto novo: trocar a forma leva o local junto (vale, dinheiro), a não ser que a pessoa já tenha escolhido o local à mão */
    aoMudar(nome,ctl,vals){if(nome==='local')mexeuLocal=true;else if(nome==='forma'&&!it&&!mexeuLocal&&ctl.local){const v=vals();if(!isCredito(v.forma))ctl.local.el.value=localDaForma(v.forma,v.quem,ctl.local.el.value,S.mes)}},
    maisResumo:v=>[dataResumo(v.data),v.quem?'lançado por '+v.quem:'',cred(v)&&!it&&(v.parcelas||1)>1?v.parcelas+' parcelas':'',v.essencial?'essencial':''].filter(Boolean).join(' · '),
    salvarTexto:it?'Salvar alterações':'Salvar gasto',
    top:rap.length?h('div',{class:'rapidos no-form'},h('span',{class:'note'},'Repetir:'),rap.map(x=>h('button',{class:'chip-btn',type:'button',title:x.categoria+' · '+x.forma+(x.cartao?' '+x.cartao:''),onclick:()=>formGasto(null,x)},rotFreq(x,rap)))):null,
    values:it?Object.assign({},it,{local:localValido(it.local)||(isCredito(it.forma)?localDefault():'')}):base0,
    fields:[{name:'valor',label:it?'Valor':'Valor total',type:'money',required:true,grande:true},
      {name:'categoria',label:'Categoria',type:'cats',options:c.categorias,destaques},
      {name:'forma',label:'Forma de pagamento',type:'select',options:c.formas,seg:true},
      {name:'cartao',label:'Cartão',type:'select',options:[['','Sem cartão definido']].concat(c.cartoes.map(x=>[x,x])),showIf:v=>cred(v)&&c.cartoes.length>0}]
      .concat(localCampo('De onde saiu o dinheiro',{showIf:v=>!cred(v),seg:true}),[
      {name:'descricao',label:'Descrição (opcional)'},
      {name:'fatura',type:'info',text:textoFatura},
      {name:'data',label:'Data da compra',type:'date',required:true,half:true,mais:true},Object.assign(quemField(),{mais:true}),
      {name:'parcelas',label:'Número de parcelas',type:'number',hint:'Cada parcela entra em um mês, a partir do mês escolhido.',showIf:v=>cred(v)&&!it,mais:true},
      {name:'proximo',label:'Primeira parcela na fatura do mês seguinte',type:'check',showIf:v=>cred(v)&&!it&&regra(v)==null,mais:true},
      {name:'essencial',label:'Gasto essencial',type:'check',mais:true},
      {name:'marcador',label:'Marcador (opcional)',max:30,lista:marcadores().map(x=>x.nome),hint:'Junta gastos de categorias e meses diferentes: "Viagem a Natal", "Reforma".',mais:true}]),
    async onSave(v){lsSet(quemKey(),v.quem);v.descricao=v.descricao||'';v.marcador=(v.marcador||'').replace(/\s+/g,' ').trim();if(v.marcador){const igual=marcadores().find(x=>norm(x.nome)===norm(v.marcador));if(igual)v.marcador=igual.nome}if(!it)lsSet(ultKey(v.quem),JSON.stringify({forma:v.forma,cartao:isCredito(v.forma)?v.cartao||'':''}));
      const credito=isCredito(v.forma);if(!credito)v.cartao='';
      /* no crédito o dinheiro só sai do local quando a fatura é paga */
      if(credito){if(locais().length)v.local=''}else{exigirLocalAtivo(v.local,it&&it.grupo?it.mes:mesDaData(v.data,it?it.mes:S.mes),!!it&&(it.local||'')===(v.local||'')&&it.data===v.data&&!isCredito(it.forma));localLembrar(v.local)}
      if(it){const o=Object.assign({},it,v);delete o.proximo;if(!o.marcador)delete o.marcador;if(it.parcelas)o.parcelas=it.parcelas;else delete o.parcelas;
        /* parcela fica no mês dela; gasto avulso só muda de mês se a data (ou crédito/não crédito) mudar,
           e o crédito lançado na fatura do mês seguinte continua um mês depois da data */
        let mes=it.mes;
        /* importado da fatura: o mês veio do arquivo do banco; só muda se a data de uma compra à vista mudar ou se deixar de ser crédito */
        const daFatura=!!it.importado&&isCredito(it.forma)&&credito&&(v.data===it.data||!!parcelaNaDesc(it.descricao||''));
        if(!it.grupo&&!daFatura&&(v.data!==it.data||credito!==isCredito(it.forma)||(credito&&(v.cartao||'')!==(it.cartao||'')))){
          const r=regra(v);
          const off=!credito?0:r!=null?r:isCredito(it.forma)?(it.desloc!=null?it.desloc:(it.data&&it.mes===addMes(it.data.slice(0,7),1)?1:0)):0;
          mes=addMes(mesDaData(v.data,it.mes),off);if(off)o.desloc=off;else delete o.desloc}
        o.mes=mes;o.ano=anoDe(mes);await put('gastos',o);if(!it.grupo)avisoGasto(o);return}
      const n=credito?Math.min(Math.max(v.parcelas||1,1),48):1,total=cents(v.valor),grupo=n>1?newId():'',r=regra(v),desloc=!credito?0:r!=null?r:(v.proximo?1:0),base=mesDaData(v.data,S.mes);
      if(total<n)throw{field:1,message:'O valor é pequeno demais para '+n+' parcelas.'};
      const ps=parcelas(total,n),agora=Date.now(),lista=[];
      for(let i=0;i<n;i++){const mes=addMes(base,i+desloc);
        const o={descricao:v.descricao,categoria:v.categoria,forma:v.forma,cartao:v.cartao||'',data:v.data,essencial:v.essencial,quem:v.quem,valor:ps[i]/100,mes,ano:anoDe(mes),criado:agora+i};
        if(v.local)o.local=v.local;if(v.marcador)o.marcador=v.marcador;
        if(n>1){o.parcela=i+1;o.parcelas=n;o.grupo=grupo}
        if(desloc)o.desloc=desloc;
        lista.push(o)}
      await putMany('gastos',lista);
      for(const o of lista)ensureYear(o.ano);
      if(n>1)toast(n+' parcelas lançadas, uma por mês de '+mesAbr(mesVisto(lista[0]))+' a '+mesAbr(mesVisto(lista[n-1]))+' (faturas de '+mesAbr(lista[0].mes)+' a '+mesAbr(lista[n-1].mes)+').');else avisoGasto(lista[0],!!desloc)},
    onDelete:it&&(()=>apagarComDesfazer('gastos',[it],it.grupo?'Parcela '+it.parcela+'/'+it.parcelas+' excluída.':'Gasto excluído.')),
    extra:it&&it.grupo?[{label:'Excluir todas as parcelas',async run(){
      podeGravar();
      /* guarda todas as parcelas (inclusive de anos não abertos) para poder desfazer */
      let grupo=rows('gastos').filter(g=>g.grupo===it.grupo).map(g=>Object.assign({},g));
      if(S.mode==='cloud'){const{data,error:e1}=await sb.from('registros').select('id,ano,dados').eq('col','gastos').eq('dados->>grupo',it.grupo);if(e1){writeErr(e1);throw e1}
        grupo=(data||[]).map(r=>Object.assign({},r.dados,{id:r.id,ano:r.ano!=null?r.ano:r.dados.ano}));
        S.wseq++;const{error}=await sb.from('registros').delete().eq('col','gastos').eq('dados->>grupo',it.grupo);if(error){writeErr(error);throw error}S.wseq++}
      for(const g of rows('gastos').filter(g=>g.grupo===it.grupo))removeLocal('gastos',g.id);schedule();
      oferecerDesfazer('gastos',grupo,grupo.length+' parcelas excluídas.','Parcelas restauradas.')}}]:[]});
}
/* marcando: veio da caixa "paga" da lista; aí sugere o local pelo mês de hoje */
function formConta(it,marcando){
  const mesF=it?it.mes:S.mes,conf=cfg(),cred=v=>isCredito(v.forma),novo=!it;
  const formas=(it&&!it.forma?[['','Não informada']]:[]).concat(conf.formas.map(f=>[f,f])),formaPadrao=conf.formas.includes('Pix')?'Pix':conf.formas.filter(f=>!isCredito(f))[0]||'';
  /* conta nova: nome, valor, dia e os meses (pode ser mais de um); forma, quem e de onde saiu ficam para o "Pagar".
     Na edição, o que é do pagamento aparece se a conta está paga; o resto fica em "Mais opções" */
  if(novo)ensureYear(anoDe(addMes(mesF,11)));
  const vAtual=it?contaValor(it)/100:null;
  openForm({title:it?'Editar conta':'Nova conta fixa',
    aoMudar(nome,ctl){if(nome==='pago'&&ctl.pago&&ctl.pago.el.checked&&ctl.dataPago&&!ctl.dataPago.el.value)ctl.dataPago.el.value=hoje()},
    values:it?Object.assign({},it,{valorC:vAtual,forma:it.forma||'',cartao:it.cartao||(contaCredito(it)?'':conf.cartoes[0]||''),ate:it.ate||'',quem:(it.pago||contaCredito(it))&&it.quem?it.quem:quemDefault(),local:localValido(it.local)||(it.pago&&!marcando?'':localDefault(marcando||!it.pago?hoje().slice(0,7):null))}):{meses:mesF},
    fields:[{name:'nome',label:'Nome',required:true,lista:novo?[...new Set(rows('contas').map(c=>c.nome))].sort((a,b)=>a.localeCompare(b,'pt-BR')):null},
      {name:'valorC',label:it&&it.pago?'Valor pago':'Valor',type:'money',required:true,half:true},
      {name:'dia',label:'Dia do vencimento',type:'number',min:1,max:31,half:true,hint:'Opcional.'},
      novo?{name:'meses',label:'Em quais meses',type:'meses',inicio:mesF}:null]
    .concat(novo?[]:[
      {name:'pago',label:'Conta paga',type:'check',showIf:v=>!cred(v)},{name:'dataPago',label:'Data do pagamento',type:'date',showIf:v=>v.pago&&!cred(v),half:true},
      {name:'quem',label:'Quem paga',type:'select',options:conf.pessoas,showIf:v=>v.pago||cred(v),half:true}].concat(localCampo('De onde saiu o dinheiro',{showIf:v=>v.pago&&!cred(v)}),[
      {name:'planejado',label:'Valor planejado',type:'money',hint:'Para comparar com o valor pago, no Resumo.',showIf:v=>v.pago&&!cred(v),mais:true},
      {name:'forma',label:'Forma de pagamento',type:'select',options:formas,mais:true},
      {name:'cartao',label:'Cartão',type:'select',options:[['','Sem cartão definido']].concat(conf.cartoes.concat(it&&it.cartao&&!conf.cartoes.includes(it.cartao)?[it.cartao]:[]).map(x=>[x,x])),showIf:v=>cred(v)&&(conf.cartoes.length>0||!!(it&&it.cartao)),mais:true},
      {name:'avisoCartao',type:'info',text:v=>!cred(v)?'':'Entra na fatura '+(v.cartao?'do cartão '+v.cartao:'do crédito')+' de '+nomeMes(mesFaturaConta({mes:mesF,dia:v.dia,cartao:v.cartao}))+' e é paga junto com ela: não fica "a pagar" separada.',mais:true},
      {name:'ate',label:'Repete até (opcional)',type:'month',hint:'Último mês desta conta para o "Copiar do mês anterior".',mais:true}])).filter(Boolean),
    async onSave(v){delete v.avisoCartao;const val=v.valorC;delete v.valorC;
      if(v.dia!=null&&(v.dia<1||v.dia>31))throw{field:1,message:'O dia do vencimento vai de 1 a 31.'};
      if(novo){
        const meses=String(v.meses||mesF).split(',').filter(mesReal).sort();if(!meses.length)throw{field:1,message:'Escolha pelo menos um mês.'};
        for(const m of meses)ensureYear(anoDe(m));
        if(faltando([...new Set(meses.map(anoDe))].map(y=>keyOf('contas',y))).length)throw{field:1,message:'Ainda carregando os meses escolhidos. Tente de novo em instantes.'};
        /* mês que já tem conta com o mesmo nome fica de fora */
        const n0=norm(v.nome),ja=meses.filter(m=>rows('contas').some(c=>c.mes===m&&norm(c.nome)===n0)),livres=meses.filter(m=>ja.indexOf(m)<0);
        if(!livres.length)throw{field:1,message:'"'+v.nome+'" já está lançada '+(ja.length===1?'em '+nomeMes(ja[0]):'em todos os meses escolhidos')+'.'};
        const agora=Date.now();
        await putMany('contas',livres.map((m,k)=>Object.assign({nome:v.nome,planejado:val,valor:null,forma:formaPadrao,pago:false,dataPago:'',quem:'',mes:m,ano:anoDe(m),criado:agora+k},v.dia?{dia:v.dia}:{})));
        toast('Conta lançada '+(livres.length===1?'em '+nomeMes(livres[0]):'em '+livres.length+' meses, de '+mesAbr(livres[0])+' a '+mesAbr(livres[livres.length-1]))+'.'
          +(ja.length?' Já existia em '+ja.map(mesAbr).join(', ')+': não repeti.':''));
        return}
      /* conta paga: o valor é o pago e o planejado fica para a comparação; não paga: o valor é o planejado */
      if(v.pago&&!cred(v)){const pl=v.planejado!=null?v.planejado:it.planejado;v.planejado=pl;v.valor=cents(val)===cents(pl)?null:val}
      /* era paga e foi desmarcada: o campo mostrava o valor pago; a conta volta ao planejado */
      else if(it.pago&&!cred(v)){v.planejado=it.planejado;v.valor=null}else{v.planejado=val;v.valor=null}
      if(v.ate&&!mesReal(v.ate))throw{field:1,message:'Mês de término inválido.'};
      if(v.ate&&v.ate<mesF)throw{field:1,message:'"Repete até" não pode ser antes de '+nomeMes(mesF)+'.'};
      if(cred(v)){v.pago=false;v.dataPago='';if('local' in v)v.local=''}else v.cartao='';
      if(v.pago&&!v.dataPago)v.dataPago=hoje();if(!v.pago){v.dataPago='';if(!cred(v))v.quem='';if('local' in v)v.local=''}else{
      /* sem local, a data errada (ano trocado) tiraria a conta do "a pagar" sem sair de saldo nenhum */
      {const mpC=mesDaData(v.dataPago,mesF),ini=inicioLocais();
        if(ini&&!v.local&&mesF>=ini&&mpC<addMes(ini,-1)&&!(it&&it.pago&&it.dataPago===v.dataPago))throw{field:1,message:'A data do pagamento é anterior a '+nomeMes(addMes(ini,-1))+'. Confira o ano.'}}
      exigirLocalAtivo(v.local,mesDaData(v.dataPago,mesF),(!!it&&!!it.pago&&!marcando&&(it.local||'')===(v.local||'')&&it.dataPago===v.dataPago)||antesDosLocais(mesDaData(v.dataPago,mesF),mesF));localLembrar(v.local)}if(v.valor==null)v.valor=null;
      if(v.dia!=null&&(v.dia<1||v.dia>31))throw{field:1,message:'O dia do vencimento vai de 1 a 31.'};
      if(!v.ate)delete v.ate;if(!v.cartao)delete v.cartao;
      const o=Object.assign({},it,v,{mes:mesF,ano:anoDe(mesF),criado:it?it.criado:Date.now()});if(!v.ate)delete o.ate;if(!v.cartao)delete o.cartao;
      await put('contas',o);if(mesF!==S.mes)toast(o.nome+' de '+nomeMes(mesF)+' salva.')},
    onDelete:it&&(()=>apagarComDesfazer('contas',[it],'Conta excluída.'))});
}
function formReserva(it){
  const metas=rows('metas');
  const vals=it?Object.assign({},it,{valor:Math.abs(it.valor),mov:it.valor<0?'resgate':'aporte',metaId:metas.some(m=>m.id===it.metaId)?it.metaId:'',local:localValido(it.local)}):{tipo:cfg().tiposReserva[0],mov:'aporte',data:dataDefault(),quem:quemDefault(),metaId:'',local:localDefault()};
  openForm({title:it?'Editar reserva ou investimento':'Nova reserva ou investimento de '+nomeMes(S.mes),values:vals,
    fields:[{name:'nome',label:'Nome',required:true},{name:'tipo',label:'Tipo',type:'select',options:cfg().tiposReserva,half:true},
      {name:'mov',label:'Movimento',type:'select',options:[['aporte','Aporte (guardei)'],['resgate','Resgate (retirei)']],half:true},
      {name:'valor',label:'Valor',type:'money',required:true,half:true},{name:'data',label:'Data',type:'date',required:true,half:true},
      {name:'metaId',label:'Conta para a meta',type:'select',options:[['','Nenhuma']].concat(metas.map(m=>[m.id,m.nome])),half:true},quemField()].concat(localCampo('Local de onde saiu (ou para onde voltou, no resgate)')),
    async onSave(v){const mes=mesDaData(v.data,it?it.mes:S.mes);exigirLocalAtivo(v.local,mes,!!it&&(it.local||'')===(v.local||'')&&it.data===v.data);
      /* resgate de uma meta: não pode tirar mais do que ela tem guardado até o mês do resgate (sem contar este lançamento, ao editar) */
      if(v.mov==='resgate'&&v.metaId){const mt=metas.find(z=>z.id===v.metaId),tem=sum(rows('reservas').filter(r=>r.metaId===v.metaId&&r.mes<=mes&&(!it||r.id!==it.id)),r=>cents(r.valor));
        if(cents(v.valor)>tem+0.001)throw{field:1,message:'O resgate ('+brl(v.valor)+') é maior que o guardado em "'+(mt?mt.nome:'meta')+'" até '+nomeMes(mes)+' ('+brl(Math.max(0,tem))+'). Confira o valor ou escolha "Nenhuma" na meta.'}}
      lsSet(quemKey(),v.quem);localLembrar(v.local);
      const o=Object.assign({},it,v,{valor:v.mov==='resgate'?-Math.abs(v.valor):Math.abs(v.valor),mes,criado:it?it.criado:Date.now()});delete o.mov;delete o.ano;await put('reservas',o);avisoMes(mes)},
    onDelete:it&&(()=>apagarComDesfazer('reservas',[it],'Reserva excluída.'))});
}
function formMeta(it){
  openForm({title:it?'Editar meta':'Nova meta',values:it||{},
    fields:[{name:'nome',label:'Nome da meta',required:true},{name:'alvo',label:'Valor da meta',type:'money',required:true,half:true},
      {name:'prazo',label:'Prazo (opcional)',type:'month',half:true,hint:'Mês em que quer completar. O app calcula quanto guardar por mês.'}],
    async onSave(v){await put('metas',Object.assign({},it,v,{criado:it?it.criado:Date.now()}))},
    onDelete:it&&(()=>apagarComDesfazer('metas',[it],'Meta excluída.'))});
}
let copiando=false;
/* o mês mais recente antes de m que tem contas (até 12 meses para trás) */
function mesComContas(m){ensureYear(anoDe(addMes(m,-12)));let melhor='';for(const x of rows('contas'))if(x.mes<m&&x.mes>=addMes(m,-12)&&x.mes>melhor)melhor=x.mes;return melhor}
async function copiarContas(btn){
  if(copiando)return;copiando=true;if(btn)btn.disabled=true;
  try{
    const m=S.mes,ant=mesComContas(m);
    const ja=new Set(rows('contas').filter(c=>c.mes===m).map(c=>norm(c.nome)));
    if(!ant){toast('Não há contas nos meses anteriores para copiar.');return}
    const todas=rows('contas').filter(c=>c.mes===ant),vale=todas.filter(c=>!c.ate||c.ate>=m),prev=vale.filter(c=>!ja.has(norm(c.nome))).sort((a,b)=>a.criado-b.criado),agora=Date.now();
    if(vale.length&&!prev.length){toast('As contas de '+nomeMes(ant)+' já estão neste mês.');return}
    if(!prev.length){toast('As contas de '+nomeMes(ant)+' terminaram antes de '+nomeMes(m)+' ("Repete até").');return}
    /* código fixo por conta e mês (sem acumular os "cp-" das cópias anteriores): dois celulares copiando juntos não duplicam */
    const base=id=>String(id).replace(/^(cp-\d{4}-\d\d-)+/,'');
    await putMany('contas',prev.map((c,i)=>Object.assign({id:'cp-'+m+'-'+base(c.id),nome:c.nome,planejado:c.planejado,valor:null,pago:false,dataPago:'',mes:m,ano:anoDe(m),criado:agora+i},
      c.dia?{dia:c.dia}:{},c.forma?{forma:c.forma}:{},contaCredito(c)&&c.cartao?{cartao:c.cartao}:{},contaCredito(c)&&c.quem?{quem:c.quem}:{},c.ate?{ate:c.ate}:{})),{novo:true,ignorar:true});
    const fim=todas.length-vale.length;/* só as que o "Repete até" encerrou; as que já estavam no mês não contam */
    toast(prev.length+(prev.length===1?' conta copiada':' contas copiadas')+' de '+nomeMes(ant)+'.'+(fim?' '+fim+(fim===1?' terminou':' terminaram')+' antes deste mês e não '+(fim===1?'veio':'vieram')+'.':''));
  }catch(_){/* o erro já apareceu no aviso */}
  finally{copiando=false;if(btn&&btn.isConnected)btn.disabled=false}
}

/* ---------- telas ---------- */
function card(title,tot,actions,...body){
  const corpo=body.flat(9).filter(Boolean),vazio=corpo.length===1&&corpo[0].classList&&corpo[0].classList.contains('empty');
  return h('section',{class:'card'+(vazio?' vazio':'')},h('header',null,h('h2',null,title),tot!=null&&h('span',{class:'tot num'},tot),[actions].flat(9).some(Boolean)?h('div',{class:'card-acoes'},actions):null),corpo)}
/* explicação recolhida: o texto longo fica a um toque */
const comoCalc=(...t)=>{const ps=()=>t.flat(9).filter(Boolean).map(x=>typeof x==='string'?h('p',null,x):x.cloneNode(true));
  return[h('details',{class:'como so-tela'},h('summary',null,'Como é calculado'),ps()),h('div',{class:'como-p so-print'},ps())]};
/* card que abre e fecha tocando no título; a escolha fica lembrada no aparelho */
const DOBRAS='fin.dobras';
function dobraAberta(k,padrao){try{const o=JSON.parse(localStorage.getItem(DOBRAS)||'{}');return Object.prototype.hasOwnProperty.call(o,k)?!!o[k]:padrao}catch(_){return padrao}}
function dobraGuardar(k,v){try{const o=JSON.parse(localStorage.getItem(DOBRAS)||'{}');o[k]=v;localStorage.setItem(DOBRAS,JSON.stringify(o))}catch(_){}}
function cardDobra(k,padrao,title,tot,actions,...body){const sec=card(title,tot,actions,...body),ab=dobraAberta(k,padrao),h2=sec.querySelector('h2');
  const bt=h('button',{type:'button',class:'dobra-bt','aria-expanded':String(ab),onclick(){const fechou=sec.classList.toggle('fechado');bt.setAttribute('aria-expanded',String(!fechou));dobraGuardar(k,!fechou);
      if(!fechou){sec.classList.add('abrindo');setTimeout(()=>sec.classList.remove('abrindo'),300)}}},
    h('span',null,title),h('span',{class:'dobra-seta','aria-hidden':'true'},'▾'));
  h2.replaceChildren(bt);sec.classList.add('dobra');sec.setAttribute('data-titulo',title);if(!ab)sec.classList.add('fechado');return sec}
/* dia em que a conta vence: o dia informado (limitado ao fim do mês) ou o último dia do mês */
function vencConta(x){const[y,mo]=x.mes.split('-').map(Number),ult=new Date(y,mo,0).getDate();return x.mes+'-'+pad(Math.min(x.dia||ult,ult))}
/* faturas que vencem no mês m (uma linha por cartão): total, situação e, ao tocar, as compras e o pagamento */
/* primeiro mês dos saldos (o "desde" mais antigo dos locais): o que é de antes dele não entra no "a pagar" */
const inicioSaldos=()=>locais().reduce((a,l)=>l.desde&&(!a||l.desde<a)?l.desde:a,'');
/* a fatura já venceu? pelo dia de vencimento dos Ajustes; sem ele, quando o mês do vencimento já passou */
function faturaVenceu(mes,k){const dv=vencFatura(mes,k);return dv?dv<hoje():mesVencFatura(mes,k)<hoje().slice(0,7)}
/* situação de uma fatura: total, quanto foi pago e o texto da etiqueta */
function estadoFatura(mes,k){const tot=totalFatura(mes,k),pg=pagamentosFatura(mes,k),vals=valoresPagamentos(pg,tot);let pago=0;vals.forEach(v=>{pago+=v});
  const dv=vencFatura(mes,k),ult=pg.length?pg[pg.length-1].dataPago:'',venceu=faturaVenceu(mes,k);
  /* mesma regra dos saldos: com fechamento e vencimento nos Ajustes, a fatura de antes do início foi paga antes dos saldos iniciais */
  const pr=inicioSaldos(),cc=cartaoCfg(k),antes=!pg.length&&!!pr&&mes<pr&&diaFechamento(cc)!=null&&diaVencCartao(cc)!=null;
  const st=antes?{cls:'',txt:'Antes do início dos saldos'}:pg.length&&pago>=tot?{cls:'ok',txt:'Paga'+(ult?' em '+diaMes(ult):'')}
    :venceu?{cls:'vencida',txt:(dv?'Vencida em '+diaMes(dv):'Vencida')+(pg.length?' · faltam '+brl(tot-pago):'')}
    :pg.length?{cls:'late',txt:'Faltam '+brl(tot-pago)}:{cls:dv&&diasAte(dv)<=3?'late':'',txt:dv?'Vence '+diaMes(dv):'A pagar'};
  return{tot,pago,antes,st}}
const cartoesDaFatura=mes=>[...new Set(rows('gastos').filter(g=>isCredito(g.forma)&&g.mes===mes).map(cartaoKey).concat(rows('contas').filter(x=>contaCredito(x)&&mesFaturaConta(x)===mes).map(cartaoKey)))].sort();
const linhaFatura=(mes,k,titulo,e)=>{const pago=e.st.cls==='ok'||e.antes;
  return h('div',{class:'tarefa fat'+(e.st.cls==='vencida'?' vencida':'')},h('span',{class:'icq acc','aria-hidden':'true'},svgIco('cartao',20)),
    h('button',{type:'button',class:'tf-hit',onclick:()=>verFatura(mes,k),title:'Ver as compras e pagar'},h('span',{class:'tf-t'},titulo),h('span',{class:'tf-d'},chip(e.st.txt,e.st.cls),h('span',{class:'tf-ver'},'ver compras'))),
    h('span',{class:'tf-dir'},h('span',{class:'tf-v num'},brl(e.tot)),pago?null:h('button',{type:'button',class:'btn contorno tf-pagar',onclick:()=>verFatura(mes,k),'aria-label':'Pagar '+titulo.toLowerCase()},'Pagar')))};
const nomeCartao=k=>k==='Crédito'?'do crédito':k;
/* faturas que vencem no mês m (uma linha por cartão): total, situação e, ao tocar, as compras e o pagamento.
   Mesma regra do calendário (mesVencFatura): com fechamento e vencimento nos Ajustes a fatura vence no próprio mês; sem eles, no seguinte — por isso olha m-1 e m */
function linhasFaturas(m){const out=[];for(const mf of[addMes(m,-1),m])for(const k of cartoesDaFatura(mf))if(mesVencFatura(mf,k)===m)
    out.push(linhaFatura(mf,k,'Fatura '+nomeCartao(k)+(mf!==m?' · '+mesAbr(mf):''),estadoFatura(mf,k)));
  return out}
/* faturas de meses anteriores (até 12) que já venceram e não foram pagas por inteiro */
function faturasVencidas(m){const out=[];for(let i=12;i>=1;i--){const mes=addMes(m,-i);
    for(const k of cartoesDaFatura(mes)){if(mesVencFatura(mes,k)>=m)continue;/* a que vence neste mês já está em "Faturas do cartão" */
      const e=estadoFatura(mes,k);if(e.st.cls==='vencida')out.push(linhaFatura(mes,k,'Fatura '+nomeCartao(k)+' · '+mesAbr(mes),e))}}
  return out}
const addBtn=(label,fn)=>h('button',{class:'btn small tonal',type:'button',onclick:fn},'+ '+label);
/* linha de lançamento: textos simples viram uma linha "Mercado · Débito · 15/12 · Ana"; etiquetas ficam só para o que é exceção */
function row(o){
  const txt=o.meta.filter(x=>typeof x==='string'&&x),els=o.meta.filter(x=>x&&typeof x!=='string');
  return h('div',{class:'row'+(o.check?'':' nocheck')+(o.rowCls?' '+o.rowCls:'')},o.check?h('label',{class:'chk'},o.check):null,
    h('button',{class:'hit',type:'button',onclick:o.onclick,title:o.acao?'Abrir':'Editar'},
      h('span',{class:'t'},o.icon?h('span',{class:'ico icq '+(o.tom||'acc'),'aria-hidden':'true'},typeof o.icon==='string'?svgIco(temIc(o.icon)?o.icon:iconeKey(o.icon),20):o.icon):null,h('span',{class:'tt'},o.title)),h('span',{class:'v num '+(o.cls||'')},o.value),
      h('span',{class:'m'},txt.length?h('span',{class:'mt'},txt.map((q,i)=>/^toque para/.test(q)?h('span',{class:'so-tela'},(i?' · ':'')+q):(i?' · ':'')+q)):null,els),h('span',{class:'ed','aria-hidden':'true'},o.acao||'✎ editar')));
}
const diaMes=d=>dataBR(d).slice(0,5);
/* "Hoje, 19 dez", "Ontem, 18 dez" ou "12 dez" (com o ano se for outro) */
const dataResumo=d=>{if(!dataReal(d))return'';const hj=hoje(),t=Number(d.slice(8))+' '+MESES_ABR[Number(d.slice(5,7))-1]+(d.slice(0,4)!==hj.slice(0,4)?' '+d.slice(0,4):'');
  return d===hj?'Hoje, '+t:d===addDias(hj,-1)?'Ontem, '+t:t};
const mesAbr=m=>MESES_ABR[Number(m.slice(5))-1]+'/'+m.slice(2,4);
/* situação da conta fixa pelo dia de vencimento */
function situacaoConta(x){
  if(contaCredito(x)){const mf=mesFaturaConta(x);return{cls:'acc',txt:'Na fatura '+(x.cartao||'do crédito')+(mf!==x.mes?' de '+nomeMes(mf):'')}}
  if(x.pago)return{cls:'ok',txt:'Paga'+(x.dataPago?' em '+diaMes(x.dataPago):'')};
  if(!x.dia)return{cls:'',txt:'A pagar'};
  const[y,mo]=x.mes.split('-').map(Number),dia=Math.min(x.dia,new Date(y,mo,0).getDate()),venc=x.mes+'-'+pad(dia);
  const dias=Math.round((new Date(venc+'T12:00:00')-new Date(hoje()+'T12:00:00'))/864e5);
  if(dias<0)return{cls:'vencida',txt:'Vencida há '+(-dias)+(dias===-1?' dia':' dias'),vencida:true};
  if(dias===0)return{cls:'late',txt:'Vence hoje',perto:true};
  if(dias<=3)return{cls:'late',txt:'Vence em '+dias+(dias===1?' dia':' dias'),perto:true};
  return{cls:'',txt:'Vence dia '+pad(dia)};
}
const ordemContas=(a,b)=>(a.dia||99)-(b.dia||99)||a.criado-b.criado;
/* escolher o mês tocando no título */
function escolherMes(){
  const dlg=$('#dlg');let ano=anoDe(S.mes);
  const tit=h('h2',{id:'dlg-title',class:'num'}),grade=h('div',{class:'meses'});
  const L=limMes(),antA=h('button',{class:'btn',type:'button','aria-label':'Ano anterior',onclick:()=>{ano--;desenha()}},'‹'),proxA=h('button',{class:'btn',type:'button','aria-label':'Próximo ano',onclick:()=>{ano++;desenha()}},'›');
  const desenha=()=>{tit.textContent=String(ano);antA.disabled=ano<=anoDe(L.min);proxA.disabled=ano>=anoDe(L.max);grade.replaceChildren(...MESES.map((n,i)=>{const m=ano+'-'+pad(i+1);
    return h('button',{type:'button',class:'btn'+(m===S.mes?' primary':'')+(m===hoje().slice(0,7)?' atual':''),'aria-current':m===S.mes?'date':null,onclick:()=>{dlg.close();go(m)}},n.slice(0,3))}))};
  dlg.replaceChildren(h('div',{class:'picker'},
    h('div',{class:'picker-top'},antA,tit,proxA),
    grade,h('div',{class:'actions'},h('button',{class:'btn ghost',type:'button',onclick:()=>{dlg.close();exportarPDF()}},'Exportar PDF'),h('button',{class:'btn ghost',type:'button',onclick:()=>{dlg.close();go(hoje().slice(0,7))}},'Mês atual'),h('button',{class:'btn',type:'button',onclick:()=>dlg.close()},'Fechar'))));
  desenha();mostraDlg(dlg);
}
const chip=(t,cls)=>t?h('span',{class:'chip'+(cls?' '+cls:'')},t):null;
const chipMarc=t=>h('span',{class:'chip chip-ic'},svgIco('marcador',12),t);
function stepper(label,prev,next,extra,onTitle){
  return h('div',{class:'bar-top'},h('div',{class:'stepper'},
    h('button',{type:'button','aria-label':'Anterior',onclick:prev},'‹'),
    h('h1',null,onTitle?h('button',{type:'button',class:'titulo',onclick:onTitle,title:'Escolher o mês'},label,h('span',{class:'seta','aria-hidden':'true'},'▾')):label),
    h('button',{type:'button','aria-label':'Próximo',onclick:next},'›')),extra);
}
/* faixa de destaque: quanto resta para gastar no mês */
/* mês atual: quanto dá para gastar por dia até o fim do mês e como o mês fecha no ritmo atual */
/* base: com locais cadastrados, o valor livre vem dos saldos (o dinheiro nos locais; o que falta pagar só sai quando é pago) */
function porDia(c,m,base,nadaAPagar,nota){
  const hj=hoje();if(m!==hj.slice(0,7)||c.sobra===null||(base==null&&!c.entradas&&!(c.sobra>0)))return null;
  const[y,mo,d]=hj.split('-').map(Number),ult=new Date(y,mo,0).getDate(),dias=ult-d+1,livre=base!=null?base:c.restante-c.contasPend;
  /* ritmo: gastos com data deste mês até hoje (sem parcelas de compras antigas). Com locais, inclui o crédito: a base do "por dia" já desconta
     as compras no cartão, então as próximas também contam; sem locais o mês é o da fatura */
  const ritmo=sum((base!=null?rows('gastos'):c.G).filter(g=>g.data&&g.data.slice(0,7)===m&&g.data<=hj&&!(nParc(g)>1)),g=>cents(g.valor))/d;
  let proj=null;if(d>=5&&ritmo>0&&dias>1){const fim=livre-Math.round(ritmo*(ult-d));
    proj=h('small',{title:'Gasto médio até hoje: '+brl(Math.round(ritmo))+' por dia'},'No ritmo atual, o mês fecha '+(fim>=0?'com '+brl(fim)+' de sobra':'faltando '+brl(-fim))+'.')}
  return h('p',{class:'hero-dia num'},
    livre>0?[h('b',null,brl(Math.floor(livre/dias))+' por dia'),' até '+pad(ult)+'/'+pad(mo)+' ('+dias+(dias===1?' dia)':' dias)')]:h('b',null,base!=null?(nadaAPagar?'Sem saldo disponível para gastar neste mês.':'Sem folga: o que falta pagar já usa todo o saldo.'):c.contasPend?'Sem folga: as contas a pagar já usam o que resta.':'Sem saldo para gastar neste mês.'),
    nota?h('small',null,nota):null,proj);
}
hero.semRede=()=>S.mode==='cloud'&&!!S.anosErro||!navigator.onLine||[...S.falhas].some(k=>/^(entradas|gastos|contas):|^reservas$/.test(k));
function hero(c,m){
  /* c.sobra: o que veio dos meses anteriores (já somado em c.restante); null enquanto calcula */
  const sob=c.sobra||0,base=c.entradas+Math.max(sob,0),gasto=c.saidas+Math.max(-sob,0);
  const usado=base>0?Math.min(100,Math.max(0,gasto/base*100)):gasto>0?100:0;
  const semRede=hero.semRede();
  const info=[c.sobra===null?(semRede?'sem conexão para somar os meses anteriores':'somando os meses anteriores…'):sob?(sob>0?'veio dos meses anteriores: ':'faltou nos meses anteriores: ')+brl(Math.abs(sob)):null,
    c.sobra===null?null:c.entradas>0||sob>0?pct(Math.max(c.restante,0),base)+(sob>0?' do disponível':' das entradas'):'Nenhuma entrada lançada',
    c.C.length?(c.contasPend?'faltam '+brl(c.contasPend)+' em contas':c.C.every(contaCredito)?'contas no cartão':'todas as contas pagas'):null,
    c.contasPend&&c.sobra!==null?'sobra depois das contas: '+brl(c.restante-c.contasPend):null].filter(Boolean);
  return h('section',{class:'hero'+(c.restante<0?' neg':''),'aria-label':'Resumo do mês'},
    h('div',{class:'hero-top'},h('span',null,c.restante<0?(c.saidas>c.entradas?'Saídas acima das entradas':'Faltou dinheiro nos meses anteriores'):'Resta para gastar'),h('strong',{class:'num'},c.sobra===null?'…':brl(c.restante))),
    h('div',{class:'hero-bar',role:'img','aria-label':'Usado '+Math.round(usado)+(sob>0?'% do disponível':'% das entradas')},h('i',{style:'width:'+usado+'%'})),
    h('p',{class:'hero-info num'},info.join(' · ')),
    porDia(c,m));
}
/* dia em que a fatura vence: com fechamento e vencimento nos Ajustes, a fatura já leva o nome do mês em que vence;
   só com o vencimento, vence no mês seguinte ao da fatura. Sem o dia de vencimento, não se sabe (null) */
const vencFatura=(mes,cartao)=>{const c=cartaoCfg(cartao),vc=diaVencCartao(c);if(vc==null)return null;
  const mv=diaFechamento(c)!=null?mes:addMes(mes,1),[y,mo]=mv.split('-').map(Number);return mv+'-'+pad(Math.min(vc,new Date(y,mo,0).getDate()))};
/* mês em que a fatura vence: pelo dia dos Ajustes; sem ele, o mês seguinte ao da fatura (regra única para alertas, calendário e importação) */
const mesVencFatura=(mes,cartao)=>{const v=vencFatura(mes,cartao);return v?v.slice(0,7):addMes(mes,1)};
const diasAte=d=>Math.round((new Date(d+'T12:00:00')-new Date(hoje()+'T12:00:00'))/864e5);
/* fatura do mês seguinte que vence em até 5 dias (cartão que fecha num mês e vence no outro, ex.: fecha 25 e vence 2) */
function faturasVencendo(m){const hj=hoje();if(m!==hj.slice(0,7)||!locais().length)return[];const prox=addMes(m,1),out=[],por={};ensureYear(anoDe(prox));
  for(const g of rows('gastos').filter(g=>isCredito(g.forma)).concat(rows('contas').filter(contaCredito).map(c=>Object.assign({},c,{mes:mesFaturaConta(c)}))))if(g.mes===prox){const k=cartaoKey(g);por[k]=(por[k]||0)+valorCompra(g)}
  for(const k in por){const c=cartaoCfg(k);if(diaFechamento(c)==null)continue;const dv=vencFatura(prox,k);if(!dv)continue;
    const pgs=pagamentosFatura(prox,k),vals=valoresPagamentos(pgs,por[k]),resta=por[k]-sum(pgs,x=>vals.get(x));if(resta<=0)continue;
    const dias=diasAte(dv);if(dias>=0&&dias<=5)out.push({mes:prox,cartao:k,total:por[k],falta:pgs.length?resta:0,dias})}
  return out}
/* o que precisa de atenção no mês: contas vencendo, faturas a pagar, lançamentos fora dos saldos. Cada item abre o formulário para resolver */
function cardAtencao(c,m,s){
  const hj=hoje(),mh=hj.slice(0,7);if(m>mh)return null;
  const itens=[],add=(o)=>itens.push(o);
  for(const x of c.C.slice().sort(ordemContas)){if(contaQuitada(x))continue;const st=situacaoConta(x);
    if(st.vencida||st.perto||m<mh)add({ico:icone(x.nome),t:x.nome,d:m<mh&&!st.vencida?'não paga':st.txt.toLowerCase(),v:contaValor(x),cls:st.vencida||m<mh?'vencida':'late',abrir:()=>formConta(x),pagar:()=>pagarConta(x)})}
  if(s&&!s.falta&&s.temAtivo){
    for(const x of s.contasAnt)if(!x.pago)add({ico:icone(x.nome),t:x.nome+' · '+mesAbr(x.mes),d:'atrasada',v:contaValor(x),cls:'vencida',abrir:()=>formConta(x),pagar:()=>pagarConta(x)});
    const nomeF=f=>'Fatura '+(f.cartao==='Crédito'?'do crédito':f.cartao)+(f.mes!==m?' · '+mesAbr(f.mes):'');
    for(const f of s.faturas){const nome=nomeF(f);
      if(f.pend&&!f.pg){const dv=vencFatura(f.mes,f.cartao);let d=null,urg=false;
        if(dv){const dias=diasAte(dv);if(dias<0){d='vencida há '+(-dias)+(dias===-1?' dia':' dias');urg=true}else if(dias===0){d='vence hoje';urg=true}else if(dias<=5)d='vence em '+dias+(dias===1?' dia':' dias')}
        /* sem dia de vencimento: a fatura vence no mês seguinte ao dela */
        else{const mv=mesVencFatura(f.mes,f.cartao);if(mv<mh){d='atrasada';urg=true}else if(mv===mh)d='vence neste mês'}
        if(d)add({ico:svgIco('cartao'),t:nome,d,v:f.total,cls:urg?'vencida':'late',abrir:()=>formFatura(f.mes,f.cartao,f.total,null)})}
      else if(f.falta&&!f.pend)add({ico:svgIco('cartao'),t:nome,d:'faltam '+brl(f.falta)+' do total das compras',v:f.falta,cls:'late',abrir:()=>formFatura(f.mes,f.cartao,f.total,null,{novo:true})})}
    for(const f of faturasVencendo(m))add({ico:svgIco('cartao'),t:nomeF(f),d:f.dias===0?'vence hoje':'vence em '+f.dias+(f.dias===1?' dia':' dias'),v:f.falta||f.total,cls:f.dias===0?'vencida':'late',abrir:()=>formFatura(f.mes,f.cartao,f.total,null,{novo:true})})
    for(const[col,x]of s.sem.itens)add({ico:svgIco('pergunta'),t:(col==='movs'?(x.tipo==='transf'?'Transferência':'Pagamento de fatura'):x.descricao||x.nome||x.tipo||x.categoria||'Lançamento'),
      d:'sem local'+(x.local&&localDe(x.local)?' ativo neste mês':'')+': fora dos saldos',v:Math.abs(col==='contas'?contaValor(x):col==='movs'&&x.tipo==='fatura'&&!numOk(x.valor)?totalFatura(x.mes,x.cartao):cents(x.valor)),cls:'late',abrir:()=>abrirRegistro(col,x)})}
  /* sem locais: conta dos dois meses anteriores ainda não paga */
  if(!locais().length&&m===mh){ensureYear(anoDe(addMes(m,-2)));
    for(const x of rows('contas').filter(x=>!contaQuitada(x)&&(x.mes===addMes(m,-1)||x.mes===addMes(m,-2))).sort((a,b)=>a.mes.localeCompare(b.mes)||ordemContas(a,b)))
      add({ico:icone(x.nome),t:x.nome+' · '+mesAbr(x.mes),d:'atrasada',v:contaValor(x),cls:'vencida',abrir:()=>formConta(x),pagar:()=>pagarConta(x)})}
  if(!itens.length)return null;
  /* o mais urgente (vencido) primeiro; "Ver todos" abre o resto */
  itens.sort((a,b)=>(a.cls==='vencida'?0:1)-(b.cls==='vencida'?0:1));
  const MAX=6,todos=!!S.atencaoTodos;
  return h('section',{class:'card atencao','aria-label':'Precisa de atenção'},h('div',{class:'at-top'},h('h2',null,svgIco('alerta',18),'Precisa de atenção',h('span',{class:'at-n num'},itens.length)),
      h('a',{class:'lk',href:'#contas'},'Ver contas')),
    h('div',{class:'at-lista'},itens.map((o,i)=>h('div',{class:'at-row'+(!todos&&i>=MAX?' at-extra':'')},/* os de fora aparecem só no PDF */
      h('span',{class:'icq '+(o.cls==='vencida'?'bad':'warn'),'aria-hidden':'true'},o.ico),
      h('button',{class:'at-hit',type:'button',onclick:o.abrir,title:'Abrir'},h('span',{class:'at-t'},o.t),chip(o.d,o.cls)),
      h('b',{class:'num at-v'},brl(o.v)),
      o.pagar?h('button',{class:'btn contorno at-pagar',type:'button','aria-label':'Pagar '+o.t,onclick:()=>o.pagar()},'Pagar'):null))),
    itens.length>MAX?h('button',{type:'button',class:'btn small ghost at-todos',onclick(){S.atencaoTodos=!todos;render(true)}},todos?'Mostrar menos':'Ver todos ('+itens.length+')'):null);
}
/* topo do mês com locais cadastrados: saldo disponível de verdade, o saldo de cada local e o total */
/* saldo de cada local no topo: com 3 ou mais, fica recolhido numa linha e abre ao tocar (a escolha fica lembrada) */
/* locais lado a lado no topo (até 3 por linha; mais que isso quebra a linha) */
function locaisTopo(s){const at=s.linhas.filter(x=>x.ativo);
  return h('div',{class:'hero-locais num'},at.map(x=>h('div',{class:'hl-item'},h('span',{class:'hl-nome'},svgIco(ICO_LOCAL[x.l.tipo]||'generico',14),h('span',null,localRot(x.l))),h('b',{class:x.fim<0?'neg':''},brl(x.fim)))))}
/* o que falta pagar, linha a linha (Detalhes e PDF) */
function listaAPagar(s){const P=s.aPagar,pc=P.contas+P.contasAnt,pf=P.fat+P.fatAnt;
  const lin=(a,b,cls)=>h('div',{class:cls||null},h('span',null,a),h('span',{class:'num'},b));
  return h('div',{class:'hero-lista'},pc?lin('Contas fixas a pagar',brl(pc)):null,pf?lin('Faturas a pagar',brl(pf)):null,P.cartao?lin('Nas próximas faturas',brl(P.cartao)):null,
    lin('Livre depois de pagar tudo',brl(s.livre),'hl'))}
function textoComo(c,s){const P=s.aPagar,pc=P.contas+P.contasAnt,pf=P.fat+P.fatAnt,tem=!!(pc||pf||P.cartao),livre=s.total.fim;
  return[h('p',null,livre<0?'Os locais somam um valor negativo.':'O saldo disponível é todo o dinheiro dos locais.'),
    tem?h('p',null,'Conta fixa'+(P.contasAnt?' (inclusive de meses anteriores)':'')+' sai do saldo quando você paga. Compra no cartão sai quando você paga a fatura'+(P.fatAnt?' (as faturas a pagar incluem meses anteriores)':'')+'.'):null,
    tem?h('p',null,'O "por dia" já desconta o que está no cartão'+(pc?' e as contas a pagar':'')+'.'):null,
    h('p',{class:'num'},'Orçamento do mês (entradas − saídas): '+brl(c.restante))]}
/* Detalhes do topo: o que falta pagar, o por dia com o ritmo, como é calculado e o saldo de cada local (com entradas, saídas e avisos) */
function abrirDetalhesSaldo(c,m){const s=saldosLocais(m),P=s.aPagar,pc=P.contas+P.contasAnt,pf=P.fat+P.fatAnt,tem=!!(pc||pf||P.cartao),dlg=$('#dlg');
  const loc=cardLocais(c,m);loc.classList.remove('fechado');const b=loc.querySelector('.dobra-bt');if(b){b.replaceWith(h('span',null,'Saldo em cada local'))}
  dlg.replaceChildren(h('div',{class:'folha detalhes-saldo'},h('div',{class:'folha-top'},h('h2',{id:'dlg-title'},'Detalhes do saldo'),h('button',{type:'button',class:'fechar','aria-label':'Fechar',onclick:()=>dlg.close()},svgIco('fechar',20))),
    h('section',{class:'hero det-hero'},h('div',{class:'hero-top'},h('span',null,s.total.fim<0?'Saldo negativo':'Saldo disponível'),h('strong',{class:'num'},brl(Math.abs(s.total.fim)))),
      tem?listaAPagar(s):null,porDia(c,m,s.total.fim-pc-pf-P.cartao,!tem,'')),
    h('div',{class:'det-como'},h('h3',{class:'rot-secao'},'Como é calculado'),textoComo(c,s)),loc,
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg)}
function heroSaldo(c,m,s){
  /* o topo é o dinheiro dos locais: conta fixa e cartão só saem do saldo quando são pagos; o que falta pagar aparece embaixo, para controle */
  const P=s.aPagar,pc=P.contas+P.contasAnt,pf=P.fat+P.fatAnt,livre=s.total.fim,tem=!!(pc||pf||P.cartao),aPagar=pc+pf+P.cartao;
  /* por dia: o dinheiro de todos os locais (o Caju entra: é usado primeiro) menos o que já está comprometido — compras no cartão e contas a pagar */
  const dia=porDia(c,m,livre-pc-pf-P.cartao,!tem,'');
  return h('section',{class:'hero hero2'+(livre<0?' neg':''),'aria-label':'Saldo disponível'},
    h('div',{class:'hero-top'},h('span',null,livre<0?'Saldo negativo':'Saldo disponível'),h('strong',{class:'num'},brl(livre<0?-livre:livre)),
      h('span',{class:'hero-apagar num'},tem?['Ainda a pagar: ',h('b',null,brl(aPagar)),' em contas e faturas']:'Nada a pagar em contas e faturas')),
    locaisTopo(s),
    s.sem.n?h('button',{type:'button',class:'hero-fora',onclick:()=>abrirDetalhesSaldo(c,m)},svgIco('alerta',16),s.sem.n+(s.sem.n===1?' lançamento fora dos saldos':' lançamentos fora dos saldos')):null,
    /* no PDF sai como antes: o que falta pagar e a explicação */
    tem?h('div',{class:'so-print'},listaAPagar(s)):null,
    h('div',{class:'hero-pe'},dia||h('span',null),h('button',{type:'button',class:'hero-det',onclick:()=>abrirDetalhesSaldo(c,m),'aria-haspopup':'dialog'},'Detalhes',svgIco('dir',16))),
    h('div',{class:'so-print hero-como-p'},textoComo(c,s)));
}
/* para onde foi o dinheiro: uma barra dividida (contas pagas, gastos, reservas e o que sobra); sem entradas, nada de vermelho */
function barraDinheiro(cS,c){
  const disp=c.entradas+Math.max(cS.sobra||0,0),rest=cS.restante,base=cS.sobra>0?' do disponível':' das entradas';
  const partes=[['s1','Contas pagas',c.contasPagas],['s2','Gastos',c.gastos],['s3','Reservas e investimentos',c.reservas],['sobra','Sobra',disp>0?rest:0]].filter(p=>p[2]>0);
  const tit=disp<=0?(c.saidas>0?[h('b',{class:'num'},brl(c.saidas)),h('span',null,' em saídas, sem entradas lançadas ainda')]:[h('b',null,'Nada lançado ainda')])
    :rest>=0?[h('b',{class:'num'},brl(rest)),h('span',{class:'num'},' sobram · '+pct(rest,disp)+base)]
    :[h('b',{class:'num neg'},brl(-rest)),h('span',null,' acima'+base)];
  return[h('p',{class:'pd-tit'},tit),
    partes.length?h('div',{class:'pd-barra',role:'img','aria-label':partes.map(p=>p[1]+' '+brl(p[2])).join(', ')},partes.map(p=>h('i',{class:p[0],style:'flex-grow:'+p[2],title:p[1]+': '+brl(p[2])}))):null]}
/* chaves ainda sem dados: mostra "Carregando…" ou o erro com "Tentar de novo", nunca zeros falsos */
const faltando=keys=>S.mode==='cloud'?keys.filter(k=>!S.loaded.has(k)):[];
/* a consulta de anos (carregarAnos) não é uma coleção: a falha dela aparece por S.anosOk */
function aguardando(keys,texto){
  const erro=keys.some(k=>S.falhas.has(k))||(keys.includes('anos')&&!!S.anosErro)||!navigator.onLine;
  return h('div',{class:'banner'+(erro?' erro':''),role:'status'},erro?[
    h('span',null,'Não foi possível carregar '+texto+'. Verifique a internet; o app tenta de novo sozinho.'),
    h('button',{class:'btn small',type:'button',onclick:()=>{for(const k of keys)S.tent[k]=0;if(keys.includes('anos'))carregarAnos();recarregar(keys.filter(k=>k!=='anos'))}},'Tentar de novo')]:
    h('span',null,'Carregando '+texto+'…'));
}
/* meta com prazo: quanto guardar por mês, contando do mês aberto até o prazo */
function planoMeta(mt,m,tot,mesV,alvo){
  if(!mt.prazo||!/^\d{4}-\d\d$/.test(mt.prazo))return null;
  const faltaIni=Math.max(0,alvo-(tot-mesV)),meses=(anoDe(mt.prazo)-anoDe(m))*12+Number(mt.prazo.slice(5))-Number(m.slice(5))+1;
  const out=[h('dt',null,'Prazo'),h('dd',null,nomeMes(mt.prazo))];
  if(alvo-tot<=0)return out;
  if(meses<=0)return out.concat(h('dt',null,'Situação'),h('dd',{class:'neg'},'Prazo passou'));
  const porMes=Math.ceil(faltaIni/meses);
  return out.concat(h('dt',null,'Guardar por mês'),h('dd',null,brl(porMes)),h('dt',null,'Neste mês'),
    h('dd',{class:mesV>=porMes?'pos':''},mesV>=porMes?'✓ Em dia':'Faltam '+brl(porMes-mesV)));
}
/* gastos repetidos nos últimos 4 meses (mesma descrição, categoria e forma), para lançar de novo em 2 toques */
function frequentes(){
  const lim=addDias(hoje(),-120),g={};
  for(const x of rows('gastos')){if(!x.data||x.data<lim||nParc(x)>1||!x.descricao)continue;
    const k=norm(x.descricao)+'|'+x.categoria+'|'+x.forma+'|'+(x.cartao||''),e=g[k]||(g[k]={n:0,ult:x});e.n++;
    if(x.data>e.ult.data||(x.data===e.ult.data&&x.criado>e.ult.criado))e.ult=x}
  return Object.values(g).filter(e=>e.n>=2).sort((a,b)=>b.n-a.n||b.ult.data.localeCompare(a.ult.data)).slice(0,6).map(e=>e.ult);
}
/* rótulo do botão "Lançar de novo": a descrição; se outra compra frequente tem a mesma descrição, junta a categoria (e a forma, se ainda repetir) */
function rotFreq(x,lista){const mesma=lista.filter(y=>norm(y.descricao)===norm(x.descricao));if(mesma.length<2)return x.descricao;
  const cat=mesma.filter(y=>y.categoria===x.categoria).length>1;return x.descricao+' · '+nomeCurto(x.categoria)+(cat?' · '+x.forma+(x.cartao?' '+x.cartao:''):'')}
/* acerto do casal: quanto cada pessoa pagou (gastos e contas pagas) e quem passa quanto para quem */
function cardAcerto(c){
  const conf=cfg();if(!conf.divisaoEscolhida||conf.divisao==='nao')return null;
  const pago={};let semPessoa=0;
  const soma=(q,v)=>{if(q&&conf.pessoas.includes(q))pago[q]=(pago[q]||0)+v;else semPessoa+=v};
  for(const g of c.G)soma(g.quem,cents(g.valor));
  for(const x of c.C)if(contaQuitada(x))soma(x.quem,contaValor(x));
  const coletiva=p=>/^(casal|conjunto|familia|todos|ambos|nos|casa)$/.test(norm(p).trim());
  const pessoas=conf.pessoas.filter(p=>!coletiva(p)&&(pago[p]||!/^Pessoa \d+$/.test(p)));
  if(pessoas.length<2||!sum(pessoas,p=>pago[p]||0))return null;
  const doCasal=sum(Object.keys(pago).filter(p=>!pessoas.includes(p)),p=>pago[p]);
  const total=sum(pessoas,p=>pago[p]||0),ent={};for(const e of c.E)if(pessoas.includes(e.quem))ent[e.quem]=(ent[e.quem]||0)+cents(e.valor);
  const totEnt=sum(pessoas,p=>ent[p]||0),prop=conf.divisao==='proporcional'&&totEnt>0;
  const parte=p=>prop?Math.round(total*(ent[p]||0)/totEnt):Math.round(total/pessoas.length);
  const saldo=pessoas.map(p=>({p,s:(pago[p]||0)-parte(p)}));
  /* quem pagou menos que a parte passa a diferença para quem pagou mais */
  const dev=saldo.filter(x=>x.s<0).map(x=>({p:x.p,v:-x.s})),cred=saldo.filter(x=>x.s>0).map(x=>({p:x.p,v:x.s})),acertos=[];
  for(const d of dev)for(const k of cred){const v=Math.min(d.v,k.v);if(v>=1){acertos.push(d.p+' passa '+brl(v)+' para '+k.p)}d.v-=v;k.v-=v}
  return card('Acerto do casal',null,null,
    h('div',{class:'legend'},pessoas.map(p=>h('div',null,h('span',null,p+' pagou'),h('span',{class:'num'},brl(pago[p]||0)+(prop?' · parte '+brl(parte(p)):''))))),
    h('p',{class:'acerto num'},acertos.length?acertos.join(' · '):'Está equilibrado: ninguém precisa passar nada.'),
    h('p',{class:'note'},(prop?'Divisão proporcional às entradas de cada um. ':conf.divisao==='proporcional'?'Sem entradas por pessoa neste mês: divisão meio a meio. ':'Divisão meio a meio. ')+
      'Conta gastos e contas pagas ou no cartão, não reservas.'+(semPessoa?' '+brl(semPessoa)+' sem pessoa definida ficou de fora.':'')+(doCasal?' '+brl(doCasal)+' lançado para '+Object.keys(pago).filter(p=>!pessoas.includes(p)&&pago[p]).join(' e ')+' ficou de fora.':'')+' Para mudar a divisão, vá em Ajustes.'));
}
/* ---------- locais do dinheiro: saldo por conta, cartão de benefício e dinheiro ---------- */
const TIPOS_LOCAL=[['conta','Conta corrente'],['poupanca','Poupança'],['beneficio','Auxílio-alimentação ou refeição (cartão)'],['dinheiro','Dinheiro em espécie'],['outro','Outro']];
const ICO_LOCAL={conta:'banco',poupanca:'porquinho',beneficio:'cartao',dinheiro:'dinheiro',outro:'generico'};
const locais=()=>(cfg().locais||[]).filter(l=>l&&l.id&&l.nome);
const localDe=id=>(id&&locais().find(l=>l.id===id))||null;
const localRot=l=>l.nome+(l.dono?' ('+l.dono+')':'');
const localNome=id=>{const l=localDe(id);return l?l.nome:''};
const localKey=()=>'fin.local'+(S.email?':'+S.email:'');
/* local sugerido: o último usado neste aparelho; sem isso, a conta de quem está lançando */
const localDefault=mesRef=>{const mr=mesRef||S.mes,ok=locais().filter(l=>(l.desde||mr)<=mr),q=lsGet(localKey());if(ok.some(l=>l.id===q))return q;const eu=quemDefault(),l=ok.find(x=>x.dono===eu&&x.tipo==='conta')||ok[0];return l?l.id:''};
const localLembrar=id=>{if(localDe(id))lsSet(localKey(),id)};
const localValido=id=>localDe(id)?id:'';
/* local que combina com a forma de pagamento: vale → cartão de benefício; dinheiro → espécie; as outras → um local que não seja nenhum dos dois.
   O que já está escolhido fica se combina; sem local do tipo certo, também fica */
const localDaForma=(forma,quem,atual,mes)=>{const n=norm(forma||''),tipo=/vale|alimenta|refei|benef|\b(vr|va)\b|ticket|sodexo|alelo|caju|flash|pluxee|swile/.test(n)?'beneficio':/dinheiro|especie/.test(n)?'dinheiro':null;
  const bom=l=>tipo?l.tipo===tipo:(l.tipo!=='beneficio'&&l.tipo!=='dinheiro'),a=localDe(atual);if(a&&bom(a))return atual;
  const cand=locais().filter(l=>localAtivo(l.id,mes)&&bom(l)).sort((x,y)=>(x.tipo==='conta'?0:1)-(y.tipo==='conta'?0:1)),d=localDefault(mes),l=cand.find(x=>x.id===d)||cand.find(x=>x.dono===quem)||cand[0];return l?l.id:atual};
/* campo "local" dos formulários: só existe quando há locais cadastrados em Ajustes */
const localCampo=(label,extra)=>locais().length?[Object.assign({name:'local',label,type:'select',options:[['','Não informar']].concat(locais().map(l=>[l.id,localRot(l)]))},extra||{})]:[];
/* um local só aceita lançamento de um mês em que já está contando (senão o valor sumiria dos saldos) */
const localAtivo=(id,mes)=>{const l=localDe(id);return!!l&&(l.desde||mes)<=mes};
/* igual: a edição não mudou o local nem a data; aí não bloqueia (ex.: corrigir só a descrição de um lançamento antigo) */
function exigirLocalAtivo(id,mes,igual){const l=localDe(id);
  if(igual)return;
  if(l&&mes&&(l.desde||mes)>mes)throw{field:1,message:'"'+l.nome+'" só começa a contar em '+nomeMes(l.desde)+'. Escolha outro local ou mude o início dele em Ajustes.'}}
/* pagamento de conta ou fatura feito antes de qualquer local começar: fica registrado e não mexe nos saldos */
const inicioLocais=()=>{const d=locais().map(l=>l.desde).filter(Boolean).sort();return d.length===locais().length?d[0]||'':''};
/* pagamento com data antes do início dos locais: vale para conta ou fatura que também é de antes do início; para as do início em diante, só o mês logo antes (pago adiantado). Data mais antiga numa conta recente é quase sempre ano digitado errado */
const antesDosLocais=(mesPag,mesItem)=>{const i=inicioLocais();return!!i&&!!mesPag&&mesPag<i&&(!!mesItem&&mesItem<i||mesPag===addMes(i,-1))};
/* nome do cartão nos Ajustes (compras sem cartão usam a chave "Crédito") */
const cartaoCfg=k=>k==='Crédito'?'':k;
const cartaoKey=g=>g.cartao||'Crédito';
/* pagamentos de uma fatura (pode ser pago em mais de uma vez), na ordem da data; registro repetido idêntico
   (mesma data, valor e local, como cópias antigas deixavam) conta uma vez só */
function listaPagamentos(lista){const vistos=new Set(),out=[];
  for(const x of lista.slice().sort((a,b)=>(a.dataPago||'').localeCompare(b.dataPago||'')||(a.criado||0)-(b.criado||0))){
    const k=(x.dataPago||'')+'|'+(numOk(x.valor)?cents(x.valor):'-')+'|'+(x.local||'');if(vistos.has(k))continue;vistos.add(k);out.push(x)}
  return out}
const pagamentosFatura=(mes,cartao)=>listaPagamentos(rows('movs').filter(x=>x.tipo==='fatura'&&x.mes===mes&&x.cartao===cartao));
/* valor de cada pagamento: o gravado; pagamento antigo sem valor vale o que faltava das compras (só o primeiro) */
function valoresPagamentos(lista,totalCompras){const comValor=sum(lista.filter(x=>numOk(x.valor)&&x.valor>=0),x=>cents(x.valor));let semValor=false;
  return new Map(lista.map(x=>{if(numOk(x.valor)&&x.valor>=0)return[x,cents(x.valor)];if(semValor)return[x,0];semValor=true;return[x,Math.max(0,totalCompras-comValor)]}))}
/* saldo de cada local no mês m: o que veio do mês anterior, o que entrou, o que saiu e o que fica.
   Crédito só sai do local quando a fatura é paga; conta fixa e fatura saem no mês da data do pagamento;
   reserva sai da conta e resgate volta. Também devolve o que ainda falta pagar (inclusive de meses anteriores). */
let memoSaldos=null;
function saldosLocais(m){if(!memoSaldos)return saldosLocais0(m);if(!memoSaldos.has(m))memoSaldos.set(m,saldosLocais0(m));return memoSaldos.get(m)}
function saldosLocais0(m){
  const L=locais();if(!L.length)return null;
  const primeiro=L.reduce((a,l)=>(l.desde||m)<a?(l.desde||m):a,m);
  /* todos os anos que existem no banco (ver carregarAnos), mais o do mês aberto */
  if(S.mode==='cloud'&&!S.anosOk)return{falta:['anos']};
  const chaves=['movs','reservas'],anos=new Set(S.mode==='cloud'?S.anos:[]);anos.add(anoDe(m));
  for(const y of anos){ensureYear(y);for(const c of YEARLY)chaves.push(keyOf(c,y))}
  const falta=faltando(chaves);if(falta.length)return{falta};
  const mapa=new Map(L.map(l=>[l.id,{l,ativo:(l.desde||m)<=m,novo:(l.desde||m)===m,vindo:cents(l.inicial),entrou:0,saiu:0}]));
  const temAtivo=[...mapa.values()].some(x=>x.ativo),sem={entrou:0,saiu:0,n:0,itens:[]};
  const conta=(id,mes)=>{const x=id?mapa.get(id):null;return!!x&&!!mes&&mes>=(x.l.desde||mes)};
  /* v > 0 entra no local, v < 0 sai */
  const fora=ref=>{if(ref&&!sem.itens.some(r=>r[1].id===ref[1].id))sem.itens.push(ref)};
  const mov=(id,mes,v,ref)=>{
    if(!v||!mes||mes>m)return;const x=id?mapa.get(id):null;
    if(!x){if(mes===m&&temAtivo){sem.n++;if(v>0)sem.entrou+=v;else sem.saiu-=v;fora(ref)}return}
    /* antes do início do local: não mexe no saldo (o saldo inicial já cobre); no mês aberto, entra no aviso para não sumir calado */
    if(mes<(x.l.desde||mes)){if(mes===m&&temAtivo){sem.n++;if(v>0)sem.entrou+=v;else sem.saiu-=v;fora(ref)}return}
    if(mes<m)x.vindo+=v;else if(v>0)x.entrou+=v;else x.saiu-=v};
  /* fatura do mês anterior ao início ainda sem pagamento também entra no "a pagar" (ex.: fatura de novembro paga em dezembro) */
  const janela=addMes(primeiro,-1);
  const fat={},aPagar={contas:0,contasAnt:0,fat:0,fatAnt:0,cartao:0},contasAnt=[],futuro={},ateM={};
  for(const e of rows('entradas'))mov(e.local,e.mes,cents(e.valor),['entradas',e]);
  for(const g of rows('gastos')){if(isCredito(g.forma)){const k=g.mes+'|'+cartaoKey(g);fat[k]=(fat[k]||0)+cents(g.valor);
      if(g.mes>m&&mesDaData(g.data,g.mes)<=m){ateM[k]=(ateM[k]||0)+cents(g.valor);/* parcela 2 em diante só conta quando está na próxima fatura a pagar (vence até o mês seguinte): as mais distantes ainda não pesam */
        if(!(nParc(g)>1)||mesVencFatura(g.mes,cartaoKey(g))<=addMes(m,1))futuro[k]=(futuro[k]||0)+cents(g.valor)}}
    else mov(g.local,g.mes,-cents(g.valor),['gastos',g])}
  for(const c of rows('contas')){
    if(contaCredito(c)){const mf=mesFaturaConta(c),k=mf+'|'+cartaoKey(c),v=contaValor(c);fat[k]=(fat[k]||0)+v;
      if(mf>m&&c.mes<=m){ateM[k]=(ateM[k]||0)+v;futuro[k]=(futuro[k]||0)+v}continue}
    const mp=c.pago?mesDaData(c.dataPago,c.mes):null;
    if(c.pago)mov(c.local,mp,-contaValor(c),['contas',c]);
    if(c.mes<=m&&c.mes>=primeiro&&(!c.pago||mp>m)){if(c.mes===m)aPagar.contas+=contaValor(c);else{aPagar.contasAnt+=contaValor(c);contasAnt.push(c)}}}
  for(const r of rows('reservas'))mov(r.local,r.mes,-cents(r.valor),['reservas',r]);
  /* uma fatura (mês + cartão) pode ser paga em mais de uma vez: cada pagamento sai do local na data dele */
  const pagosL=new Map();let interno=0;
  for(const x of rows('movs')){
    if(x.tipo==='transf'){const v=Math.abs(cents(x.valor));mov(x.de,x.mes,-v,['movs',x]);mov(x.para,x.mes,v,['movs',x]);if(x.mes===m&&conta(x.de,x.mes)&&conta(x.para,x.mes))interno+=v}
    else if(x.tipo==='fatura'&&x.cartao&&x.mes){const k=x.mes+'|'+x.cartao;if(!pagosL.has(k))pagosL.set(k,[]);pagosL.get(k).push(x)}}
  const pagos=new Map(),valPg=new Map();
  for(const[k,l]of pagosL){const lista=listaPagamentos(l);pagos.set(k,lista);for(const[x,v]of valoresPagamentos(lista,fat[k]||0))valPg.set(x,v)}
  for(const[,lista]of pagos)for(const x of lista)mov(x.local,mesDaData(x.dataPago,x.mes),-valPg.get(x),['movs',x]);
  /* quanto da fatura já foi pago até o mês m (os pagamentos com data depois de m ainda não contam) */
  const pagoAte=k=>{let v=0,tem=false;for(const x of pagos.get(k)||[])if(mesDaData(x.dataPago,x.mes)<=m){v+=valPg.get(x);tem=true}return{v,tem}};
  const faturas=[];
  for(const k of Object.keys(fat)){const mes=k.slice(0,7),cartao=k.slice(8);if(mes>m||mes<janela)continue;
    /* fatura do mês anterior ao início: com fechamento e vencimento nos Ajustes, o nome dela já é o mês do vencimento e ela foi paga antes dos saldos iniciais;
       só entra se o pagamento registrado for do início em diante. Sem essa configuração ela vence no mês seguinte e entra no "a pagar" */
    const pgs=pagos.get(k)||[];
    if(mes<primeiro){const c=cartaoCfg(cartao);if(diaFechamento(c)!=null&&diaVencCartao(c)!=null&&!pgs.some(x=>mesDaData(x.dataPago,x.mes)>=primeiro))continue}
    const ate=pgs.filter(x=>mesDaData(x.dataPago,x.mes)<=m),pg=pgs[0]||null,ult=ate[ate.length-1]||pgs[pgs.length-1]||null,mp=ult?mesDaData(ult.dataPago,ult.mes):null,P=pagoAte(k),pend=!P.tem,antiga=mes<m,pagoTudo=sum(pgs,x=>valPg.get(x));
    /* paga em parte ou com compras lançadas depois do pagamento: o que passa do valor pago continua a pagar */
    const pago=P.v,falta=pend?fat[k]:Math.max(0,fat[k]-pago),sobra=pend?0:Math.max(0,pago-fat[k]);
    if(falta){if(antiga)aPagar.fatAnt+=falta;else aPagar.fat+=falta}
    if(!antiga||falta||sobra&&mes===m)faturas.push({mes,cartao,total:fat[k],pg,pgs,ult,mp,pend,antiga,pago,falta,sobra,nAte:ate.length,pagoTudo})}
  /* fatura paga que ficou sem compras: continua na lista para o pagamento poder ser desfeito */
  for(const[k,pgs]of pagos)if(pgs.length&&pgs[0].mes===m&&!(k in fat)){const ate=pgs.filter(x=>mesDaData(x.dataPago,x.mes)<=m),ult=ate[ate.length-1]||pgs[pgs.length-1],P=pagoAte(k),pend=!P.tem;
    faturas.push({mes:m,cartao:pgs[0].cartao,total:0,pg:pgs[0],pgs,ult,mp:mesDaData(ult.dataPago,ult.mes),pend,antiga:false,pago:P.v,falta:0,sobra:pend?0:P.v,nAte:ate.length,pagoTudo:sum(pgs,x=>valPg.get(x))})}
  /* fatura paga (ou antecipada) em parte: entra só o que ainda falta dela, nunca mais que as compras que contam aqui */
  for(const k in futuro){const P=pagoAte(k);aPagar.cartao+=!P.tem?futuro[k]:Math.min(futuro[k],Math.max(0,(ateM[k]||0)-P.v))}
  faturas.sort((a,b)=>a.mes.localeCompare(b.mes)||a.cartao.localeCompare(b.cartao));
  /* quanto de cada cartão está tomado em m: o que falta das faturas até m e as compras já feitas que caem nas próximas (parcelas inclusive) */
  const usoCartao={};for(const f of faturas)if(f.falta)usoCartao[f.cartao]=(usoCartao[f.cartao]||0)+f.falta;
  for(const k in ateM){const P=pagoAte(k),ct=k.slice(8);usoCartao[ct]=(usoCartao[ct]||0)+(P.tem?Math.max(0,ateM[k]-P.v):ateM[k])}
  const linhas=[...mapa.values()].map(x=>Object.assign(x,{fim:x.vindo+x.entrou-x.saiu})),at=linhas.filter(x=>x.ativo);
  /* no total, transferência entre dois locais não conta como entrada nem como saída */
  const total={vindo:sum(at,x=>x.vindo),entrou:sum(at,x=>x.entrou)-interno,saiu:sum(at,x=>x.saiu)-interno,fim:sum(at,x=>x.fim)};
  const transf=rows('movs').filter(x=>x.tipo==='transf'&&x.mes===m).sort((a,b)=>(b.data||'').localeCompare(a.data||'')||b.criado-a.criado);
  contasAnt.sort((a,b)=>a.mes.localeCompare(b.mes)||a.criado-b.criado);
  /* uma transferência mexe em dois locais, mas é um lançamento só */
  if(sem.itens.length)sem.n=sem.itens.length;
  return{linhas,sem,total,faturas,transf,aPagar,usoCartao,contasAnt,primeiro,temAtivo,inicio:L.reduce((a,l)=>!a||(l.desde&&l.desde<a)?l.desde||a:a,''),livre:total.fim-aPagar.contas-aPagar.contasAnt-aPagar.fat-aPagar.fatAnt-aPagar.cartao,temAnterior:at.some(x=>!x.novo)};
}
/* limite de cada cartão (Ajustes): quanto está usado hoje e quanto sobra. Usado = compras já feitas e ainda não pagas, com as parcelas
   que ainda vão vencer. Com locais cadastrados vale o pagamento de fatura registrado; sem locais não há esse registro, então a fatura
   conta como paga quando o vencimento passa */
function usoCartoes(){
  const lim=cfg().limiteCartao||{},ks=Object.keys(lim).filter(k=>cents(lim[k])>0&&(k===''||cfg().cartoes.includes(k)));if(!ks.length)return null;
  const m=S.mesHoje,s=locais().length?saldosLocais(m):null;if(s&&s.falta)return{falta:s.falta};
  let uso,estimado=false;
  if(s&&s.temAtivo)uso=s.usoCartao;
  else{estimado=true;
    if(S.mode==='cloud'&&!S.anosOk)return{falta:['anos']};
    const chaves=[],anos=new Set(S.mode==='cloud'?S.anos:[]);anos.add(anoDe(m));for(const y of anos){ensureYear(y);for(const c of['gastos','contas'])chaves.push(keyOf(c,y))}
    const falta=faltando(chaves);if(falta.length)return{falta};
    uso={};const dia=Number(hoje().slice(8)),ant=addMes(m,-1);
    /* a fatura conta no limite até o dia em que vence (mesma regra de vencFatura); sem dia de vencimento, a do mês anterior e as seguintes */
    const aberta=(mes,ct)=>{const vf=vencFatura(mes,ct);if(vf){const mv=vf.slice(0,7);return mv>m||(mv===m&&dia<=Number(vf.slice(8)))}return mes>=ant};
    for(const g of rows('gastos'))if(isCredito(g.forma)&&g.mes&&mesDaData(g.data,g.mes)<=m&&aberta(g.mes,cartaoKey(g)))uso[cartaoKey(g)]=(uso[cartaoKey(g)]||0)+cents(g.valor);
    for(const c of rows('contas'))if(contaCredito(c)&&c.mes<=m&&aberta(mesFaturaConta(c),cartaoKey(c)))uso[cartaoKey(c)]=(uso[cartaoKey(c)]||0)+contaValor(c)}
  return{estimado,cartoes:ks.sort((a,b)=>a.localeCompare(b,'pt-BR')).map(k=>({nome:k||'Crédito sem cartão',limite:cents(lim[k]),usado:uso[k||'Crédito']||0}))}}
function cardCartoes(m){
  /* a conta é a de hoje: em outro mês o quadro não aparece */
  if(m!==S.mesHoje)return null;
  const u=usoCartoes();if(!u)return null;const titulo='Limite dos cartões';
  if(u.falta)return card(titulo,null,null,aguardando(u.falta,'os lançamentos usados no cálculo do limite'));
  return cardDobra('cartoes',true,titulo,null,null,h('div',{class:'hb'},u.cartoes.map(x=>{const disp=x.limite-x.usado,p=Math.max(0,Math.min(100,Math.round(x.usado/x.limite*100)));
      return h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,x.nome),h('strong',{class:'num'+(disp<0?' neg':'')},disp<0?'Passou '+brl(-disp):brl(disp)+' livre')),
        h('div',{class:'track',role:'img','aria-label':'Usado '+Math.round(x.usado/x.limite*100)+'% do limite'},h('i',{class:p>=90?'over':'',style:'width:'+p+'%'})),
        h('span',{class:'note num'},'Usado '+brl(x.usado)+' de '+brl(x.limite)))})),
    comoCalc('Conta de hoje, pelas compras lançadas: as já feitas e ainda não pagas, com as parcelas que vão vencer. '+(u.estimado?'Cada fatura conta como paga quando o vencimento passa. ':'A fatura libera o limite quando é marcada como paga. ')+'Pode diferir do banco por juros e compras ainda não lançadas.'))}
/* ---------- gastos por categoria: cores, barra do mês e detalhe de uma categoria ---------- */
/* as 6 categorias que mais pesam no ano do mês aberto ganham uma cor, sempre na mesma ordem: a cor acompanha a categoria
   de um mês para o outro. As demais somam em "Outras", em cinza */
function coresCategorias(m){const ano=m.slice(0,4),tot={};for(const g of rows('gastos'))if((g.mes||'').slice(0,4)===ano){const k=g.categoria||'Outros';tot[k]=(tot[k]||0)+cents(g.valor)}
  const o={};Object.keys(tot).sort((a,b)=>tot[b]-tot[a]||a.localeCompare(b,'pt-BR')).slice(0,6).forEach((k,i)=>{o[k]=i+1});return o}
/* o mês inteiro numa barra: um bloco por categoria (na ordem das cores), com toque para abrir a categoria */
function barraCategorias(catList,total,cores,abrir){if(!(total>0))return null;
  const com=catList.filter(x=>cores[x[0]]&&x[1]>0).sort((a,b)=>cores[a[0]]-cores[b[0]]),resto=catList.filter(x=>!cores[x[0]]&&x[1]>0),vr=sum(resto,x=>x[1]);
  const rot=(n,v)=>n+': '+brl(v)+' ('+pct(v,total)+')';
  return h('div',{class:'cat-barra',role:'group','aria-label':'Divisão dos gastos do mês por categoria'},
    com.map(([n,v])=>h('button',{type:'button',class:'s'+cores[n],style:'flex-grow:'+v,title:rot(n,v),'aria-label':rot(n,v),onclick:()=>abrir(n)})),
    vr>0?h('span',{class:'s0',style:'flex-grow:'+vr,title:rot(resto.length===1?resto[0][0]:'Outras categorias ('+resto.length+')',vr),role:'img','aria-label':rot('Outras categorias',vr)}):null)}
/* orçamento da categoria: quanto resta e, no mês corrente, quanto dá por dia até o fim do mês */
function textoOrc(lim,v,m){if(v>lim)return'⚠ passou '+brl(v-lim)+' do orçamento';const r=lim-v,hj=hoje(),mh=hj.slice(0,7);
  if(m===mh){const[y,mo,d]=hj.split('-').map(Number),dias=new Date(y,mo,0).getDate()-d+1;return'restam '+brl(r)+(r>0&&dias>1?' · '+brl(Math.floor(r/dias))+' por dia':'')}
  return(m<mh?'sobrou ':'restam ')+brl(r)+' do orçamento'}
/* detalhe de uma categoria: números do período, comparação com o anterior e os gastos, que abrem para editar */
function dlgCategoria(o){
  const L=o.L.slice().sort((a,b)=>(b.data||'').localeCompare(a.data||'')||b.criado-a.criado),tot=sum(L,x=>cents(x.valor)),d=o.ant?tot-o.ant.v:0,maior=L.slice().sort((a,b)=>cents(b.valor)-cents(a.valor))[0];
  const num=(r,v,sub,cls)=>h('div',null,h('small',null,r),h('b',{class:'num'},v),sub?h('small',{class:'num'+(cls?' '+cls:'')},sub):null);
  const dlg=$('#dlg');dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},o.nome+' · '+o.titulo),
    h('div',{class:'cat-nums'},num(o.rotTotal||'Total',brl(tot),pct(tot,o.total)+' dos gastos'),
      o.ant?num(o.ant.rot,brl(o.ant.v),o.ant.v?(d===0?'igual':(d>0?'▲ ':'▼ ')+brl(Math.abs(d))+(d>0?' a mais agora':' a menos agora')):'sem gastos'):null,
      o.lim?num('Orçamento do mês',brl(o.lim),textoOrc(o.lim,tot,o.mes),tot>o.lim?'neg':''):null,
      maior?num('Maior gasto',brl(cents(maior.valor)),maior.descricao||''):null),
    o.lim?h('div',{class:'track',role:'img','aria-label':'Usado '+Math.round(tot/o.lim*100)+'% do orçamento'},h('i',{class:tot>o.lim?'over':'',style:'width:'+Math.min(100,tot/o.lim*100)+'%'})):null,
    L.length?[h('p',{class:'note'},L.length+(L.length===1?' gasto. Toque para editar.':' gastos. Toque em um para editar.')),h('div',{class:'rows cat-rows'},L.map(x=>row({title:x.descricao||x.categoria,value:brl(cents(x.valor)),onclick:()=>formGasto(x),
      icon:icone(x.categoria),meta:[x.forma+(x.cartao?' '+x.cartao:''),dataBR(x.data).slice(0,o.variosAnos?10:5),x.quem,x.parcelas?chip(x.parcela+'/'+x.parcelas,'acc'):null,x.marcador?chipMarc(x.marcador):null,x.essencial?chip('Essencial','ok'):null]})))]
      :h('p',{class:'empty'},'Nenhum gasto nesta categoria.'),
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));mostraDlg(dlg)}
function abrirCategoria(nome,m){const da=G=>G.filter(g=>(g.categoria||'Outros')===nome),c=calc(m),ant=addMes(m,-1);
  dlgCategoria({nome,titulo:nomeMes(m),rotTotal:'Total do mês',L:da(c.G),total:c.gastos,ant:{rot:nomeMes(ant),v:sum(da(calc(ant).G),x=>cents(x.valor))},lim:cents((cfg().orcamentos||{})[nome]),mes:m})}
/* ---------- marcadores: um nome livre no gasto ("Viagem a Natal") que soma gastos de várias categorias e meses ---------- */
function marcadores(){const por={};for(const g of rows('gastos')){if(!g.marcador)continue;const k=norm(g.marcador),o=por[k]=por[k]||{nome:g.marcador,total:0,n:0,ini:g.mes,fim:g.mes,G:[]};o.total+=cents(g.valor);o.n++;o.G.push(g);if(g.mes<o.ini)o.ini=g.mes;if(g.mes>o.fim)o.fim=g.mes}
  return Object.values(por).sort((a,b)=>b.fim.localeCompare(a.fim)||b.total-a.total)}
function abrirMarcadores(qual){
  const dlg=$('#dlg'),M=marcadores(),um=qual&&M.find(x=>norm(x.nome)===norm(qual)),mesCurto=m=>MESES_ABR[Number(m.slice(5))-1]+'/'+m.slice(2,4);
  const fechar=h('div',{class:'actions'},h('div',{class:'left'},um?h('button',{type:'button',class:'btn ghost',onclick:()=>abrirMarcadores()},'‹ Todos'):null),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'));
  if(um){const cats={};for(const g of um.G)cats[g.categoria||'Outros']=(cats[g.categoria||'Outros']||0)+cents(g.valor);
    const L=um.G.slice().sort((a,b)=>(b.data||'').localeCompare(a.data||'')||b.criado-a.criado);
    dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},um.nome),
      h('p',{class:'note num'},brl(um.total)+' em '+um.n+(um.n===1?' gasto':' gastos')+(um.ini===um.fim?' · '+nomeMes(um.ini):' · de '+mesCurto(um.ini)+' a '+mesCurto(um.fim))+(S.mode==='cloud'&&!S.anosOk?' · ainda carregando os outros anos…':'')),
      h('div',{class:'tags'},Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([k,v])=>h('span',{class:'tag fixa num'},k+' · '+brl(v)))),
      h('div',{class:'rows cat-rows'},L.map(x=>row({title:x.descricao||x.categoria,value:brl(cents(x.valor)),onclick:()=>formGasto(x),icon:icone(x.categoria),meta:[x.descricao?x.categoria:'',x.forma+(x.cartao?' '+x.cartao:''),dataBR(x.data),x.quem,x.parcelas?chip(x.parcela+'/'+x.parcelas,'acc'):null]}))),fechar))}
  else dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},'Marcadores'),
    h('p',{class:'note'},'O marcador é um nome livre que você põe no gasto, em "Mais opções". Aqui aparece o total de cada um, somando todos os meses.'+(S.mode==='cloud'&&!S.anosOk?' Ainda carregando os outros anos…':'')),
    M.length?h('div',{class:'rows cat-rows'},M.map(x=>row({title:x.nome,icon:'marcador',value:brl(x.total),acao:'ver ›',onclick:()=>abrirMarcadores(x.nome),meta:[x.n+(x.n===1?' gasto':' gastos'),x.ini===x.fim?nomeMes(x.ini):'de '+mesCurto(x.ini)+' a '+mesCurto(x.fim)]})))
      :h('p',{class:'empty'},'Nenhum gasto com marcador ainda.'),fechar));
  mostraDlg(dlg)}
/* ---------- calendário de vencimentos do mês: contas fixas pelo dia e faturas pelo vencimento do cartão ---------- */
function vencimentosDoMes(m){const[y,mo]=m.split('-').map(Number),ult=new Date(y,mo,0).getDate(),out=[],comLocais=locais().length>0;
  for(const x of rows('contas'))if(x.mes===m&&!contaCredito(x))out.push({dia:x.dia?Math.min(x.dia,ult):0,nome:x.nome,v:contaValor(x),pago:!!x.pago,abrir:()=>formConta(x),tipo:'Conta fixa'});
  /* a fatura aparece no mês em que vence (mesVencFatura: no mês dela com fechamento e vencimento nos Ajustes; senão, no seguinte): olha as faturas de m-1 e m */
  for(const ct of cfg().cartoes.concat(['Crédito']))for(const mf of[addMes(m,-1),m]){const t=totalFatura(mf,ct);if(!(t>0))continue;const vf=vencFatura(mf,ct);
    if(mesVencFatura(mf,ct)!==m)continue;
    const pgs=comLocais?pagamentosFatura(mf,ct):[],vals=valoresPagamentos(pgs,t),pago=sum(pgs,q=>vals.get(q));
    /* sem locais o app não registra pagamento de fatura: a situação fica sem dizer */
    out.push({dia:vf?Number(vf.slice(8)):0,nome:'Fatura '+(ct==='Crédito'?'do crédito':ct)+(mf!==m?' de '+nomeMes(mf):''),v:t,pago:comLocais&&pago>=t,semSit:!comLocais,parcial:comLocais&&pago>0&&pago<t?pago:0,abrir:()=>verFatura(mf,ct),tipo:'Fatura'})}
  return out.sort((a,b)=>(a.dia||99)-(b.dia||99)||b.v-a.v)}
function abrirCalendario(m){
  const dlg=$('#dlg'),V=vencimentosDoMes(m),[y,mo]=m.split('-').map(Number),ult=new Date(y,mo,0).getDate(),pri=new Date(y,mo-1,1).getDay(),hj=hoje(),porDia={};
  for(const v of V)(porDia[v.dia]=porDia[v.dia]||[]).push(v);
  const aPagar=sum(V.filter(v=>!v.pago&&!v.semSit),v=>v.v-(v.parcial||0)),pago=sum(V,v=>v.pago?v.v:(v.parcial||0));
  const ir=d=>{const e=dlg.querySelector('[data-dia="'+d+'"]');if(e){e.scrollIntoView({block:'nearest'});e.classList.add('pisca');setTimeout(()=>e.classList.remove('pisca'),900)}};
  const cels=[];for(let i=0;i<pri;i++)cels.push(h('span',{class:'cal-vazio'}));
  for(let d=1;d<=ult;d++){const it=porDia[d]||[],dt=m+'-'+pad(d),pend=it.filter(v=>!v.pago&&!v.semSit),atras=pend.length&&dt<hj,
      rot=d+' de '+MESES[mo-1].toLowerCase()+(it.length?': '+it.length+(it.length===1?' vencimento, ':' vencimentos, ')+brl(sum(it,v=>v.v))+(pend.length?(atras?', atrasado':', a pagar'):it.some(v=>v.pago)?', pago':''):'');
    cels.push(it.length?h('button',{type:'button',class:'cal-dia tem'+(pend.length?(atras?' atras':' pend'):it.some(v=>v.pago)?' ok':'')+(dt===hj?' hoje':''),'aria-label':rot,title:rot,onclick:()=>ir(d)},h('b',null,d),h('i',{'aria-hidden':'true'},pend.length?(atras?'!':'•'):it.some(v=>v.pago)?'✓':''))
      :h('span',{class:'cal-dia'+(dt===hj?' hoje':''),'aria-label':rot},h('b',null,d)))}
  const grupo=(d,its)=>h('div',{class:'cal-grupo','data-dia':d},h('p',{class:'lbl'},d?'Dia '+pad(d)+(m+'-'+pad(d)===hj?' · hoje':''):'Sem dia definido'),
    h('div',{class:'rows'},its.map(v=>row({title:v.nome,value:brl(v.v),onclick:v.abrir,acao:v.tipo==='Fatura'?'ver ›':null,meta:[v.tipo,v.semSit?null:v.pago?chip('Paga','ok'):v.parcial?chip('Paga em parte: '+brl(v.parcial),'acc'):d&&m+'-'+pad(d)<hj?chip('Atrasada','vencida'):chip('A pagar')]}))));
  dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},'Vencimentos de '+nomeMes(m)),
    V.length?[h('p',{class:'note num'},'A pagar: '+brl(aPagar)+' · Pago: '+brl(pago)),
      h('div',{class:'cal',role:'group','aria-label':'Dias de '+nomeMes(m)},['D','S','T','Q','Q','S','S'].map(x=>h('span',{class:'cal-sem','aria-hidden':'true'},x)),cels),
      h('p',{class:'note cal-leg'},'• a pagar   ! atrasado   ✓ pago. Toque no dia para ver o que vence.'),
      h('div',{class:'cal-lista'},Object.keys(porDia).map(Number).sort((a,b)=>(a||99)-(b||99)).map(d=>grupo(d,porDia[d])))]
      :h('p',{class:'empty'},'Nenhuma conta fixa nem fatura vencendo em '+nomeMes(m)+'. As contas aparecem pelo dia de vencimento e as faturas pelo dia de vencimento do cartão (Ajustes).'),
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));mostraDlg(dlg)}
function formFatura(m,cartao,total,it,opc){
  if(!locais().length){toast('Cadastre os locais do dinheiro em Ajustes para marcar a fatura como paga.');return}
  /* a fatura pode ser paga em mais de uma vez: cada pagamento é um registro, com valor, local e data próprios */
  const pgs=pagamentosFatura(m,cartao),vals=valoresPagamentos(pgs,total),pagoTudo=sum(pgs,x=>vals.get(x));
  /* sem pagamento escolhido: fatura já quitada abre o último pagamento (para corrigir ou desfazer); senão, um pagamento novo */
  if(!it&&!(opc&&opc.novo)&&pgs.length&&pagoTudo>=total)it=pgs[pgs.length-1];
  if(it)it=pgs.find(x=>x.id===it.id)||it;
  const outros=pgs.filter(x=>!it||x.id!==it.id),pagoOutros=sum(outros,x=>vals.get(x)),falta=Math.max(0,total-pagoOutros);
  const anterior=!!inicioLocais()&&m<inicioLocais();
  const nomeF='fatura '+(cartao==='Crédito'?'do crédito':cartao)+' de '+nomeMes(m),antecipar=!!(opc&&opc.antecipar)&&!it;
  const lista=pgs.length?h('div',{class:'fat-pags'},h('p',{class:'lbl'},pgs.length===1?'Pagamento registrado':'Pagamentos registrados ('+brl(pagoTudo)+')'),
    h('div',{class:'fat-lista'},pgs.map(x=>h('button',{type:'button',class:'fat-item'+(it&&x.id===it.id?' atual':''),'aria-current':it&&x.id===it.id?'true':null,
      onclick:()=>{if(!(it&&x.id===it.id))formFatura(m,cartao,total,x)},title:'Abrir este pagamento'},
      h('span',{class:'fd num'},x.dataPago?diaMes(x.dataPago):'—'),h('span',{class:'ft'},localNome(x.local)||'local removido',it&&x.id===it.id?h('small',null,'aberto agora'):null),h('b',{class:'num'},brl(vals.get(x)))))),
    it?h('button',{type:'button',class:'btn small',onclick:()=>formFatura(m,cartao,total,null,{novo:true})},'+ Registrar outro pagamento'):null):null;
  openForm({title:it?'Pagamento da '+nomeF:antecipar?'Antecipar a '+nomeF:pgs.length?'Pagar o restante da '+nomeF:'Pagar a '+nomeF,focus:'valor',top:h('div',null,detalheFatura(m,cartao),lista),
    values:it?{local:localValido(it.local),dataPago:it.dataPago,valor:vals.get(it)/100}:{local:localDefault(hoje().slice(0,7)),dataPago:anterior&&!pgs.length?'':hoje(),valor:falta/100},
    fields:[{name:'aviso',type:'info',text:v=>{const este=v.valor!=null?cents(v.valor):0,tot=pagoOutros+este;
        return (antecipar?'Antecipação: pague agora o total ou só uma parte. O valor sai do local na data informada, e as compras lançadas depois entram nesta fatura e ficam como "a pagar". ':'')+'Compras lançadas nesta fatura'+(antecipar?' até agora':'')+': '+brl(total)+'.'+(pagoOutros?' Outros pagamentos desta fatura: '+brl(pagoOutros)+'.':'')+
          (v.valor==null?'':tot<total?' Depois deste pagamento faltam '+brl(total-tot)+', que ficam como "a pagar".':tot>total?' Os pagamentos somam '+brl(tot-total)+' a mais que as compras.':' Com este pagamento a fatura fica quitada.')+
          (anterior?' Esta fatura é de antes de '+nomeMes(inicioLocais())+', quando os locais começam: informe a data real do pagamento. Se foi paga antes desse mês, o valor não sai de nenhum local (o saldo inicial já conta com isso).':'')+
          (it?' "Excluir" desfaz só este pagamento.':pgs.length?'':' Pagou em mais de uma vez? Registre cada pagamento com a data e o local dele.')}},
      {name:'valor',label:'Valor pago',type:'money',required:true},
      {name:'local',label:'Paga com',type:'select',options:[['','Escolha o local']].concat(locais().map(l=>[l.id,localRot(l)])),required:true,half:true},
      {name:'dataPago',label:'Data do pagamento',type:'date',required:true,half:true}],
    async onSave(v){const mp=mesDaData(v.dataPago,m);
      /* outro pagamento idêntico (mesma data, valor e local) seria tomado por cópia repetida */
      if(outros.some(x=>(x.dataPago||'')===v.dataPago&&vals.get(x)===cents(v.valor)&&(x.local||'')===v.local))throw{field:1,message:'Já existe um pagamento desta fatura com a mesma data, valor e local. Se foram dois pagamentos iguais, registre um só com a soma dos dois.'};
      exigirLocalAtivo(v.local,mp,(!!it&&it.local===v.local&&it.dataPago===v.dataPago)||antesDosLocais(mp,m));localLembrar(v.local);
      if(it)await put('movs',Object.assign({},it,{local:v.local,dataPago:v.dataPago,valor:v.valor}));
      else{/* código próprio: um Desfazer ou outro aparelho registrando ao mesmo tempo nunca sobrescreve outro pagamento */
        await putMany('movs',[{id:newId(),tipo:'fatura',mes:m,cartao,local:v.local,dataPago:v.dataPago,valor:v.valor,criado:Date.now()}],{novo:true})}},
    /* desfaz só este pagamento (e as cópias idênticas dele, que contavam como um só) */
    onDelete:it&&(()=>{const k=x=>(x.dataPago||'')+'|'+(numOk(x.valor)?cents(x.valor):'-')+'|'+(x.local||'');
      return apagarComDesfazer('movs',rows('movs').filter(x=>x.tipo==='fatura'&&x.mes===m&&x.cartao===cartao&&(x.id===it.id||k(x)===k(it))),'Pagamento da fatura removido.','Pagamento da fatura restaurado.')})});
}
/* faturas que ainda não fecharam (ou fecharam e ainda não vencem): podem ser antecipadas, no total ou em parte */
function faturasParaAntecipar(){const hj=hoje(),mh=hj.slice(0,7),out=[];ensureYear(anoDe(mh)+1);
  const itens=rows('gastos').filter(g=>isCredito(g.forma)).concat(rows('contas').filter(contaCredito).map(c=>Object.assign({},c,{mes:mesFaturaConta(c)})));
  const cartoes=[...new Set(cfg().cartoes.concat(itens.filter(g=>g.mes>=mh).map(cartaoKey)))];
  for(const c of cartoes){const d=deslocFatura('Crédito',cartaoCfg(c),hj),aberta=addMes(mh,d||0),fechada=addMes(aberta,-1);
    const meses=new Set([aberta]);
    /* fatura que já fechou e ainda não venceu (e ainda não está no quadro do mês) também pode ser paga antes */
    if(fechada>mh){const dv=vencFatura(fechada,c);if(!dv||dv>=hj)meses.add(fechada)}for(const g of itens)if(cartaoKey(g)===c&&g.mes>=aberta&&g.mes<=addMes(aberta,12))meses.add(g.mes);
    for(const mes of[...meses].sort()){const total=totalFatura(mes,c),pgs=pagamentosFatura(mes,c),vals=valoresPagamentos(pgs,total),pago=sum(pgs,x=>vals.get(x));
      if(pgs.length&&pago>=total&&total>0)continue;out.push({mes,cartao:c,total,pago,aberta:mes===aberta})}}
  return out}
function abrirAntecipar(){
  if(!locais().length){toast('Cadastre os locais do dinheiro em Ajustes para registrar pagamentos de fatura.');return}
  const dlg=$('#dlg'),y=anoDe(hoje().slice(0,7)),anos=[y,y+1,y+2];for(const a of anos)ensureYear(a);
  const falta=faltando(anos.flatMap(a=>YEARLY.map(c=>keyOf(c,a))));
  if(falta.length){const erro=falta.some(k=>S.falhas.has(k))||!navigator.onLine,txt=erro?'Sem conexão para carregar as faturas. Tentando de novo…':'Carregando as faturas…';
    let folha=dlg.open&&dlg.firstChild&&dlg.firstChild.dataset&&dlg.firstChild.dataset.antecipar?dlg.firstChild:null;
    if(folha)folha.querySelector('.note').textContent=txt;
    else{folha=h('div',{class:'folha','data-antecipar':'1'},h('h2',{id:'dlg-title'},'Antecipar fatura do cartão'),h('p',{class:'note','aria-live':'polite'},txt),
      h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar')));dlg.replaceChildren(folha)}
    mostraDlg(dlg);setTimeout(()=>{if(dlg.open&&dlg.firstChild===folha)abrirAntecipar()},erro?1500:400);return}
  const L=faturasParaAntecipar();
  dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},'Antecipar fatura do cartão'),
    h('p',{class:'note'},'Escolha a fatura. Você informa quanto quer antecipar (o total ou uma parte), de onde sai o dinheiro e a data.'),
    L.length?h('div',{class:'fat-lista'},L.map(f=>h('button',{type:'button',class:'fat-item',onclick:()=>formFatura(f.mes,f.cartao,f.total,null,{novo:true,antecipar:true})},
      h('span',{class:'fd'},svgIco('cartao',18)),h('span',{class:'ft'},(f.cartao==='Crédito'?'Crédito':f.cartao)+' · '+nomeMes(f.mes),h('small',null,(f.aberta?'aberta · ':'')+'compras até agora '+brl(f.total)+(f.pago?' · já pago '+brl(f.pago):''))),
      h('b',{class:'num'},brl(Math.max(0,f.total-f.pago)))))):h('p',{class:'empty'},cfg().cartoes.length||rows('gastos').some(g=>isCredito(g.forma)&&g.mes>=hoje().slice(0,7))||rows('contas').some(c=>contaCredito(c)&&mesFaturaConta(c)>=hoje().slice(0,7))?'Nenhuma fatura a antecipar: as faturas abertas já estão pagas.':'Nenhum cartão cadastrado. Cadastre os cartões em Ajustes.'),
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg);
}
/* abre o formulário certo para um lançamento qualquer */
function abrirRegistro(col,x){
  if(col==='entradas')formEntrada(x);else if(col==='gastos')formGasto(x);else if(col==='contas')formConta(x);else if(col==='reservas')formReserva(x);
  else if(col==='movs'){if(x.tipo==='transf')formTransf(x);else formFatura(x.mes,x.cartao,totalFatura(x.mes,x.cartao),x)}}
/* compras de uma fatura (mês + cartão), na ordem da data */
const dataItem=x=>{if(!('planejado' in x))return x.data||'';const[y,mo]=x.mes.split('-').map(Number);return x.mes+'-'+pad(Math.min(x.dia||1,new Date(y,mo,0).getDate()))};
const comprasFatura=(m,cartao)=>rows('gastos').filter(g=>isCredito(g.forma)&&g.mes===m&&cartaoKey(g)===cartao)
  .concat(rows('contas').filter(c=>contaCredito(c)&&mesFaturaConta(c)===m&&cartaoKey(c)===cartao)).sort((a,b)=>dataItem(a).localeCompare(dataItem(b))||a.criado-b.criado);
const totalFatura=(m,cartao)=>sum(comprasFatura(m,cartao),valorCompra);
function detalheFatura(m,cartao,aberto){const L=comprasFatura(m,cartao);if(!L.length)return null;
  return h('details',{class:'fat-det',open:!!aberto},h('summary',null,'Ver '+(L.length===1?(L[0].planejado!=null?'a conta':'a compra'):(L.some(x=>'planejado' in x)?'os '+L.length+' lançamentos':'as '+L.length+' compras'))+' ('+brl(sum(L,valorCompra))+')'),
    h('div',{class:'fat-lista'},L.map(g=>'planejado' in g
      ?h('button',{type:'button',class:'fat-item',onclick:()=>formConta(g),title:'Editar'},h('span',{class:'fd num'},g.dia?'dia '+pad(g.dia):'—'),
        h('span',{class:'ft'},g.nome,h('small',null,'conta fixa'+(g.quem?' · '+g.quem:''))),h('b',{class:'num'},brl(contaValor(g))))
      :h('button',{type:'button',class:'fat-item',onclick:()=>formGasto(g),title:'Editar'},h('span',{class:'fd num'},diaMes(g.data)),
        h('span',{class:'ft'},(g.descricao||g.categoria)+(g.parcelas?' ('+g.parcela+'/'+g.parcelas+')':''),g.quem?h('small',null,g.quem):null),h('b',{class:'num'},brl(cents(g.valor)))))))}
/* fatura tocada na lista de gastos: com locais, abre o pagamento (com as compras); sem locais, só as compras */
function verFatura(m,cartao){
  if(locais().length){formFatura(m,cartao,totalFatura(m,cartao),null);return}
  const dlg=$('#dlg');dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},'Fatura '+(cartao==='Crédito'?'do crédito':cartao)+' de '+nomeMes(m)),detalheFatura(m,cartao,true)||h('p',{class:'empty'},'Nenhuma compra nesta fatura.'),
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));mostraDlg(dlg)}
/* conta paga com um toque: data de hoje e o local de costume; o aviso deixa desfazer ou trocar */
function pagarConta(x,cb){if(cb)cb.checked=false;formPagarConta(x)}
/* pagar conta fixa: valor (o planejado já vem preenchido), data e de onde saiu; o aviso deixa desfazer */
function formPagarConta(x){const hj=hoje(),mp0=mesDaData(x.dataPago||hj,x.mes),comLocal=locais().length>0;
  openForm({title:'Pagar '+x.nome+' de '+nomeMes(x.mes),
    values:{valorP:contaValor(x)/100,dataPago:x.dataPago||hj,local:comLocal?(localAtivo(x.local,mp0)?x.local:localDefault(mp0)):''},
    fields:[{name:'valorP',label:'Valor pago',type:'money',required:true,half:true},{name:'dataPago',label:'Data do pagamento',type:'date',required:true,half:true}]
      .concat(localCampo('De onde saiu o dinheiro')),
    async onSave(v){const mp=mesDaData(v.dataPago,x.mes),ini=inicioLocais();
      if(comLocal){if(ini&&!v.local&&x.mes>=ini&&mp<addMes(ini,-1))throw{field:1,message:'A data do pagamento é anterior a '+nomeMes(addMes(ini,-1))+'. Confira o ano.'};
        exigirLocalAtivo(v.local,mp,antesDosLocais(mp,x.mes))}
      const antes=Object.assign({},x),o=Object.assign({},x,{pago:true,dataPago:v.dataPago,quem:quemDefault(),valor:cents(v.valorP)===cents(x.planejado)?null:v.valorP},comLocal?{local:v.local||''}:{});
      await put('contas',o);if(v.local)localLembrar(v.local);
      toastAcao(x.nome+': paga'+(v.local?' com '+localNome(v.local):'')+(v.dataPago!==hoje()?' em '+dataBR(v.dataPago):'')+'.',[['Desfazer',async()=>{const cur=rows('contas').find(r=>r.id===x.id);if(!cur)return;
        try{await put('contas',Object.assign({},cur,{pago:!!antes.pago,dataPago:antes.dataPago||'',quem:antes.quem||'',local:antes.local||'',valor:antes.valor!=null?antes.valor:null}));toast('Pagamento desfeito.')}catch(_){}}]])}})}
function formTransf(it){
  const op=locais().map(l=>[l.id,localRot(l)]);
  if(op.length<2){toast('Cadastre pelo menos dois locais em Ajustes para transferir ou sacar.');return}
  openForm({title:it?'Editar transferência':'Transferir ou sacar',
    values:it?Object.assign({},it,{de:localValido(it.de),para:localValido(it.para)}):{de:localDefault()||op[0][0],para:(op.find(o=>o[0]!==(localDefault()||op[0][0]))||op[1])[0],data:dataDefault()},
    fields:[{name:'de',label:'Saiu de',type:'select',options:[['','Escolha']].concat(op),required:true},{name:'para',label:'Foi para',type:'select',options:[['','Escolha']].concat(op),required:true},
      {name:'valor',label:'Valor',type:'money',required:true,half:true},{name:'data',label:'Data',type:'date',required:true,half:true},
      {name:'descricao',label:'Descrição (opcional)',hint:'Saque é uma transferência da conta para "Dinheiro em espécie". Transferência não conta como gasto nem como entrada.'}],
    async onSave(v){if(v.de===v.para)throw{field:1,message:'Escolha dois locais diferentes.'};
      const mes=mesDaData(v.data,it?it.mes:S.mes);{const igual=!!it&&it.data===v.data;exigirLocalAtivo(v.de,mes,igual&&it.de===v.de);exigirLocalAtivo(v.para,mes,igual&&it.para===v.para)}
      await put('movs',Object.assign({},it,v,{tipo:'transf',mes,criado:it?it.criado:Date.now()}));avisoMes(mes)},
    onDelete:it&&(()=>apagarComDesfazer('movs',[it],'Transferência excluída.'))});
}
/* quadro do mês: saldo de cada local, faturas do cartão e transferências */
function cardLocais(c,m){
  const titulo='Saldo em cada local';
  /* sem locais cadastrados o quadro não aparece: o cadastro fica só em Ajustes */
  if(!locais().length)return null;
  const s=saldosLocais(m);
  if(s.falta)return card(titulo,null,null,aguardando(s.falta,'os meses anteriores, usados no cálculo dos saldos'));
  if(!s.temAtivo)return card(titulo,null,null,h('p',{class:'empty'},'Os saldos por local começam em '+nomeMes(s.inicio||s.primeiro)+'. Antes disso, este mês mostra só o orçamento.'));
  const ant=nomeMes(addMes(m,-1)),P=s.aPagar;
  const linha=x=>{
    if(!x.ativo)return h('div',{class:'loc inativo'},h('div',{class:'loc-top'},h('span',{class:'t'},svgIco(ICO_LOCAL[x.l.tipo]||'generico',18),' '+localRot(x.l)),h('span',{class:'note'},'começa em '+nomeMes(x.l.desde))));
    return h('div',{class:'loc'},
      h('div',{class:'loc-top'},h('span',{class:'t'},svgIco(ICO_LOCAL[x.l.tipo]||'generico',18),' '+localRot(x.l)),h('strong',{class:'num'+(x.fim<0?' neg':'')},brl(x.fim))),
      h('div',{class:'loc-det num'},h('span',null,(x.novo?'Saldo inicial: ':'Veio de '+ant+': ')+brl(x.vindo)),h('span',null,'↑ Entrou: '+brl(x.entrou)),h('span',null,'↓ Saiu: '+brl(x.saiu))))};
  const leg=(a,b,cls)=>h('div',{class:cls},h('span',null,a),h('span',{class:'num'},b));
  /* primeiro o total de todos os locais, depois cada um */
  const geral=h('div',{class:'loc geral'},
    h('div',{class:'loc-top'},h('span',{class:'t'},'Total de todos os locais'),h('strong',{class:'num'+(s.total.fim<0?' neg':'')},brl(s.total.fim))),
    h('div',{class:'loc-det num'},h('span',null,'Começou o mês com: '+brl(s.total.vindo)),h('span',null,'↑ Entrou: '+brl(s.total.entrou)),h('span',null,'↓ Saiu: '+brl(s.total.saiu))));
  const corpo=[h('div',{class:'locs'},geral,s.linhas.map(linha))];
  if(s.sem.n)corpo.push(h('div',{class:'banner aviso',role:'status'},'⚠ '+s.sem.n+(s.sem.n===1?' lançamento que mexe no dinheiro de ':' lançamentos que mexem no dinheiro de ')+nomeMes(m)+' sem local informado, ou em um local que ainda não tinha começado a contar'
    +' (entrou '+brl(s.sem.entrou)+', saiu '+brl(s.sem.saiu)+'). Esses valores não estão nos saldos acima: abra cada um e escolha o local. Pode ser uma conta de outro mês paga neste.'));
  corpo.push(h('div',{class:'legend loc-total'},
    s.temAnterior?leg('Saldo vindo de '+ant,brl(sum(s.linhas.filter(x=>x.ativo&&!x.novo),x=>x.vindo))):null,
    leg('Total nos locais no fim de '+nomeMes(m),brl(s.total.fim),'hl'),
    leg('Contas fixas ainda a pagar',brl(P.contas)),
    P.contasAnt?leg('Contas de meses anteriores não pagas',brl(P.contasAnt)):null,
    s.faturas.some(f=>!f.antiga)?leg('Faturas do cartão ainda a pagar',brl(P.fat)):null,
    P.fatAnt?leg('Faturas de meses anteriores não pagas',brl(P.fatAnt)):null,
    P.cartao?leg('Compras e contas no cartão para as próximas faturas',brl(P.cartao)):null,
    leg('Livre depois de pagar tudo',brl(s.livre),'hl')));
  if(s.faturas.length||cfg().cartoes.length)corpo.push(h('h3',{class:'sub'},'Faturas do cartão'),h('button',{type:'button',class:'btn small',onclick:()=>abrirAntecipar()},svgIco('antecipar',16),' Antecipar fatura'),h('div',{class:'rows'},s.faturas.map(f=>row({title:'Fatura '+f.cartao+(f.antiga?' de '+nomeMes(f.mes):''),icon:'cartao',value:brl(f.total),onclick:()=>formFatura(f.mes,f.cartao,f.total,null),
    meta:f.pg?(f.pend?[(f.pgs.length>1?f.pgs.length+' pagamentos ('+brl(f.pagoTudo)+') a partir de '+dataBR(f.pg.dataPago)+': cada um sai do saldo no mês da data dele':(f.pagoTudo<f.total?'pagamento de '+brl(f.pagoTudo)+' em ':'paga em ')+dataBR(f.pg.dataPago)+': sai do saldo em '+nomeMes(mesDaData(f.pg.dataPago,f.pg.mes))),f.pagoTudo<f.total?chip('A pagar','late'):chip('Paga','ok')]
        :['paga com '+(localNome(f.ult.local)||'local removido'),diaMes(f.ult.dataPago),f.nAte>1?f.nAte+' pagamentos':null,f.pago!==f.total?'pago '+brl(f.pago):null,
          f.falta?chip('Faltam '+brl(f.falta)+' do total das compras','late'):f.sobra?(f.total?'as compras somam '+brl(f.sobra)+' a menos que o pago':'sem compras; toque para desfazer'):null,chip('Paga','ok')])
      :['toque para marcar como paga',f.antiga&&faturaVenceu(f.mes,f.cartao)?chip('Atrasada','vencida'):chip(f.antiga&&vencFatura(f.mes,f.cartao)?'Vence '+diaMes(vencFatura(f.mes,f.cartao)):'A pagar')]}))));
  if(s.contasAnt.length)corpo.push(h('h3',{class:'sub'},'Contas de meses anteriores ainda não pagas'),h('div',{class:'rows'},s.contasAnt.map(x=>row({title:x.nome+' de '+nomeMes(x.mes),icon:icone(x.nome),value:brl(contaValor(x)),onclick:()=>formConta(x),
    meta:[x.pago?'paga em '+dataBR(x.dataPago)+': sai do saldo depois deste mês':'toque para marcar como paga ou corrigir',x.pago?null:vencConta(x)<hoje()?chip('Atrasada','vencida'):chip('Vence '+diaMes(vencConta(x)))]}))));
  if(s.transf.length)corpo.push(h('h3',{class:'sub'},'Transferências e saques'),h('div',{class:'rows'},s.transf.map(x=>row({title:(localNome(x.de)||'?')+' → '+(localNome(x.para)||'?'),icon:'transf',value:brl(Math.abs(cents(x.valor))),onclick:()=>formTransf(x),
    meta:[x.descricao,diaMes(x.data),porChip(x)]}))));
  return cardDobra('locais',false,titulo,brl(s.total.fim),locais().length>1?h('button',{class:'btn small',type:'button',onclick:()=>formTransf()},svgIco('transf',16),' Transferir ou sacar'):null,corpo);
}
/* Ajustes: cadastro dos locais */
function formLocal(it){
  const donos=[...new Set(cfg().pessoas.concat(['Casal']))];
  const usos=id=>['entradas','gastos','contas','reservas'].reduce((n,col)=>n+rows(col).filter(x=>x.local===id).length,0)+rows('movs').filter(x=>x.local===id||x.de===id||x.para===id).length;
  openForm({title:it?'Editar local':'Novo local',confirmarExclusao:true,values:it?Object.assign({},it,{inicial:Math.abs(it.inicial||0),negativo:(it.inicial||0)<0}):{tipo:'conta',dono:quemDefault(),desde:S.mesHoje},
    fields:[{name:'nome',label:'Nome',required:true,hint:'Exemplos: Conta Itaú, Vale-alimentação, Carteira.'},
      {name:'tipo',label:'Tipo',type:'select',options:TIPOS_LOCAL,half:true},{name:'dono',label:'De quem é',type:'select',options:donos,half:true},
      {name:'inicial',label:'Saldo inicial',type:'money',half:true},{name:'desde',label:'Contar a partir de',type:'month',required:true,half:true},
      {name:'negativo',label:'O saldo inicial é negativo (conta no vermelho)',type:'check'},
      {name:'dica',type:'info',text:v=>{const base='O saldo inicial é quanto havia nesse local no começo do mês escolhido. Lançamentos de meses anteriores não mexem nele.';
        if(!it||!/^\d{4}-\d\d$/.test(v.desde||''))return base;
        /* conta pelo mês em que o dinheiro se move: conta fixa e fatura, pelo mês do pagamento */
        const n=['entradas','gastos','reservas'].reduce((k,col)=>k+rows(col).filter(x=>x.local===it.id&&x.mes<v.desde&&!(col==='gastos'&&isCredito(x.forma))).length,0)
          +rows('contas').filter(x=>x.local===it.id&&x.pago&&mesDaData(x.dataPago,x.mes)<v.desde).length
          +rows('movs').filter(x=>x.tipo==='fatura'?x.local===it.id&&mesDaData(x.dataPago,x.mes)<v.desde:(x.de===it.id||x.para===it.id)&&x.mes<v.desde).length;
        return base+(n?' Atenção: '+n+(n===1?' lançamento deste local é anterior':' lançamentos deste local são anteriores')+' a '+nomeMes(v.desde)+' (entre os anos já carregados) e não contam no saldo. Mudar o saldo inicial ou o mês de início muda os saldos de todos os meses seguintes.':'')}}],
    async onSave(v){
      const anoD=anoDe(v.desde),anoH=anoDe(S.mesHoje);
      if(anoD<anoH-10||anoD>anoH+1)throw{field:1,message:'"Contar a partir de" precisa ficar entre '+(anoH-10)+' e '+(anoH+1)+'.'};
      const novo={id:it?it.id:newId(),nome:cortar(v.nome,40),tipo:v.tipo,dono:v.dono,inicial:(v.negativo?-1:1)*(v.inicial||0),desde:v.desde};
      let repetido=false;
      const ok=await saveConfig(f=>{const outros=(f.locais||[]).filter(x=>x.id!==novo.id);
        if(outros.some(x=>norm(x.nome)===norm(novo.nome)&&x.dono===novo.dono)){repetido=true;return null}
        return Object.assign({},f,{locais:it?(f.locais||[]).map(x=>x.id===novo.id?novo:x):outros.concat(novo)})});
      if(repetido)throw{field:1,message:'Já existe um local com esse nome para essa pessoa.'};
      if(!ok)throw marcado(new Error('ajustes'))},
    onDelete:it&&(async()=>{let n=usos(it.id);
      /* na nuvem confere o banco inteiro, não só os anos já carregados neste aparelho */
      if(!n&&S.mode==='cloud'){for(const k of['local','de','para']){
        const{data,error}=await sb.from('registros').select('id').eq('dados->>'+k,it.id).limit(1);
        if(error)throw{field:1,message:'Não foi possível conferir se o local está em uso. Verifique a internet e tente de novo.'};
        if(data&&data.length){n=-1;break}}}
      if(n<0)throw{field:1,message:'Este local é usado em lançamentos de outros anos. Excluir tiraria esse dinheiro dos saldos. Troque o local desses lançamentos antes, ou apenas renomeie este.'};
      if(n)throw{field:1,message:'Este local é usado em '+n+(n===1?' lançamento':' lançamentos')+'. Excluir tiraria esse dinheiro dos saldos. Troque o local desses lançamentos antes, ou apenas renomeie este.'};
      const ok=await saveConfig(f=>Object.assign({},f,{locais:(f.locais||[]).filter(x=>x.id!==it.id)}));if(!ok)throw marcado(new Error('ajustes'))})});
}
function cardLocaisCfg(){
  const L=locais(),tipoNome=t=>(TIPOS_LOCAL.find(x=>x[0]===t)||['','Outro'])[1];
  return card('Locais do dinheiro',null,addBtn('Local',()=>formLocal()),
    h('p',{class:'note',style:'margin-bottom:8px'},'Onde o dinheiro fica: conta corrente, cartão de vale-alimentação, dinheiro em espécie. Cada entrada e cada saída informa o local, e a tela do mês mostra o saldo de cada um, com a sobra passando para o mês seguinte.'),
    L.length?h('div',{class:'rows'},L.map(l=>row({title:localRot(l),icon:ICO_LOCAL[l.tipo]||'generico',value:brl(cents(l.inicial)),onclick:()=>formLocal(l),
      meta:[tipoNome(l.tipo),'saldo inicial em '+nomeMes(l.desde||S.mesHoje)]}))):h('p',{class:'empty'},'Nenhum local cadastrado. Toque em "+ Local" para começar.'));
}

function viewMes(){
  ensureYear(anoDe(S.mes));ensureYear(anoDe(addMes(S.mes,-1)));ensureYear(anoDe(addMes(S.mes,2)));ensureYear(anoDe(addMes(S.mes,-12)));
  const m=S.mes,c=calc(m),p=calc(addMes(m,-1)),conf=cfg();
  /* variação contra o mês anterior; bomSubir diz se subir é bom (verde) ou ruim (vermelho) */
  const antAbr=MESES_ABR[Number(addMes(m,-1).slice(5))-1];
  const variacao=(val,prev,bomSubir)=>{
    /* mês que ainda não começou não tem comparação; o mês corrente ainda está incompleto: comparação sem cor */
    if(m>S.mesHoje)return null;
    if(prev<=0)return val>0?h('em',{class:'var'},'Novo neste mês'):null;
    const d=val-prev;if(d===0)return h('em',{class:'var num',title:'Igual ao mês anterior'},'Igual a '+antAbr);
    /* abaixo de 10% mostra uma casa decimal, para uma diferença pequena não aparecer como 0% */
    const r=Math.abs(d/prev*100),t=r<0.05?'menos de 0,1':r<10?r.toLocaleString('pt-BR',{maximumFractionDigits:1}):Math.round(r).toLocaleString('pt-BR');
    return h('em',{class:'var num '+(m===S.mesHoje?'':(d>0)===bomSubir?'pos':'neg'),title:t+'% '+(d>0?'a mais':'a menos')+' que o mês anterior'},(d>0?'▲ ':'▼ ')+t+'% vs. '+antAbr);
  };
  /* tocar num total abre a lista dos lançamentos que o formam, onde cada linha pode ser editada */
  const irLista=titulo=>{S.irTipo={'Entradas':'entradas','Histórico de compras':'gastos','Reservas e investimentos':'reservas'}[titulo]||'tudo';location.hash='lancamentos'};
  const LISTA={'Entradas':'Entradas','Saídas':'Tudo','Reservas e investimentos':'Reservas e investimentos','Uso do débito':'Histórico de compras','Uso do crédito':'Histórico de compras'};
  const kpi=(cls,label,val,prev,bomSubir)=>h('button',{class:'kpi '+cls,type:'button',title:'Ver e editar os lançamentos',onclick:()=>irLista(LISTA[label])},h('small',null,label),h('strong',{class:'num'},brl(val)),h('span',{class:'num'},'Mês anterior: '+brl(prev)),variacao(val,prev,bomSubir));
  const out=[];
  const falta=faltando([...new Set([anoDe(m),anoDe(addMes(m,-1)),anoDe(addMes(m,2))])].flatMap(y=>YEARLY.map(col=>keyOf(col,y))).concat(['reservas','metas','movs','config']));
  S.mesPronto=!falta.length;
  if(falta.length){out.push(aguardando(falta,'os lançamentos de '+nomeMes(m)));return out}
  out.push(h('p',{class:'print-only'},'Finanças da casa · Resumo de '+nomeMes(m)+' · gerado em '+dataBR(hoje())));
  if(S.email&&!(cfg().usuarios||{})[S.email])out.push(h('div',{class:'banner'},h('span',null,'Como você quer aparecer nos lançamentos? Hoje aparece "'+euNome()+'".'),h('a',{class:'btn small',href:'#ajustes'},'Definir meu nome')));
  if(S.mode==='local')out.push(h('div',{class:'banner'},'Modo de demonstração: o Supabase ainda não foi configurado. O que você lançar aqui vale só até fechar a página. Preencha o arquivo config.js seguindo o README.'));
  const sTopo=locais().length?saldosLocais(m):null;
  /* sem locais ativos, o que sobrou dos meses anteriores passa para este mês ("Resta para gastar" acumulado) */
  const usaSobra=!(sTopo&&(sTopo.falta||sTopo.temAtivo)),sob=usaSobra?sobraAnterior(m):0;
  const cS=usaSobra?Object.assign({},c,{sobra:sob,restante:c.restante+(sob||0)}):c;
  /* enquanto os anos carregam, não mostra o topo antigo para depois trocar: avisa que está calculando */
  const heroEl=(sTopo&&sTopo.falta?h('section',{class:'hero','aria-label':'Saldo disponível'},h('div',{class:'hero-top'},h('span',null,'Saldo disponível'),h('strong',null,'…')),
      h('p',{class:'hero-info'},(sTopo.falta.some(k=>S.falhas.has(k))||!navigator.onLine||(S.mode==='cloud'&&S.anosOk===false&&S.anosErro))?'Sem conexão para calcular os saldos. O app tenta de novo sozinho.':'Carregando os lançamentos para calcular os saldos…'))
    :sTopo&&sTopo.temAtivo?heroSaldo(c,m,sTopo)
    :cS.sobra===null?h('section',{class:'hero','aria-label':'Resumo do mês'},h('div',{class:'hero-top'},h('span',null,'Resta para gastar'),h('strong',null,'…')),
      h('p',{class:'hero-info'},hero.semRede()?'Sem conexão para somar os meses anteriores. O app tenta de novo sozinho.':'Somando os meses anteriores…'))
    :hero(cS,m));
  const avisos=[];
  const atEl=cardAtencao(c,m,sTopo);
  /* contas do último mês com contas que ainda não estão neste (pelo nome): o "Ano todo" já preenche umas, o copiar traz as outras */
  const antC=mesComContas(m),jaC=new Set(c.C.map(x=>norm(x.nome))),faltaCp=antC?rows('contas').filter(x=>x.mes===antC&&(!x.ate||x.ate>=m)&&!jaC.has(norm(x.nome))).length:0,prevTem=faltaCp>0;
  const resumo=[],vazioMes=!c.E.length&&!c.G.length&&!c.C.length&&!c.R.length;
  if(!vazioMes)resumo.push(h('div',{class:'kpis'},kpi('in','Entradas',c.entradas,p.entradas,true),kpi('out','Saídas',c.saidas,p.saidas,false)));

  /* painéis */
  const leg=(a,b,cls)=>h('div',{class:cls},h('span',null,a),h('span',{class:'num'},b));
  const legS=(sw,a,b)=>h('div',null,h('span',null,h('i',{class:'sw '+sw,'aria-hidden':'true'}),a),h('span',{class:'num'},b));
  const pRest=cS.sobra===null?card('Para onde foi o dinheiro',null,null,h('p',{class:'note'},'Somando os meses anteriores…')):card('Para onde foi o dinheiro',null,null,barraDinheiro(cS,c),h('div',{class:'legend'},
    cS.sobra?leg(cS.sobra>0?'Veio dos meses anteriores':'Faltou nos meses anteriores',brl(cS.sobra)):null,
    legS('s1','Contas pagas'+(c.C.some(contaCredito)?' (e no cartão)':''),brl(c.contasPagas)),legS('s2','Gastos',brl(c.gastos)),legS('s3','Reservas e investimentos',brl(c.reservas)),
    cS.entradas+Math.max(cS.sobra||0,0)>0?legS('sobra','Sobra',brl(Math.max(cS.restante,0))):null,
    leg('Contas ainda a pagar',brl(c.contasPend),'hl'),leg('Sobra depois das contas a pagar',brl(cS.restante-c.contasPend))),
    /* reservas e uso do débito e do crédito: cada linha leva à lista, com a comparação com o mês anterior */
    h('div',{class:'pd-mais'},[['Reservas e investimentos',c.reservas,p.reservas,true],['Uso do débito',c.debito,p.debito,false],['Uso do crédito',c.credito,p.credito,false]].map(([l,v,pv,bom])=>
      h('button',{type:'button',class:'pd-item',onclick:()=>irLista(LISTA[l]),title:'Ver e editar os lançamentos'},h('span',{class:'pd-l'},l,variacao(v,pv,bom)),h('b',{class:'num'},brl(v)),svgIco('dir',16)))));
  const maxC=Math.max(1,...c.C.map(x=>Math.max(cents(x.planejado),contaValor(x))));
  const pContas=cardDobra('planreal',false,'Contas: planejado e real',null,null,c.C.length?h('div',{class:'hb'},c.C.slice().sort(ordemContas).map(x=>{const pl=cents(x.planejado),re=contaValor(x),q=contaQuitada(x);
    return h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,x.nome),h('span',{class:'num'},!q?brl(pl)+' · a pagar':pl!==re&&pl?brl(pl)+' → '+brl(re):brl(re))),
      h('div',{class:'track pr',role:'img','aria-label':q?'Pago '+brl(re)+(pl!==re&&pl?', planejado '+brl(pl):''):'A pagar '+brl(pl)},
        h('i',{class:!q?'pend':re>pl&&pl?'over':'',style:'width:'+((q?re:pl)/maxC*100)+'%'}),q&&pl&&pl!==re?h('b',{class:'marca',style:'left:calc('+(pl/maxC*100)+'% - 1px)'}):null))})):h('p',{class:'empty'},'Cadastre as contas fixas para comparar o planejado com o que foi pago.'));
  const cats={};for(const g of c.G)cats[g.categoria||'Outros']=(cats[g.categoria||'Outros']||0)+cents(g.valor);
  const catList=Object.entries(cats).sort((a,b)=>b[1]-a[1]),maxCat=Math.max(1,...catList.map(x=>x[1]));
  const ess=sum(c.G.filter(g=>g.essencial),x=>cents(x.valor));
  /* orçamento mensal por categoria (Ajustes): alerta a partir de 80% do limite */
  const orc={};for(const[k,v]of Object.entries(conf.orcamentos||{}))if(cents(v)>0)orc[k]=cents(v);
  const alertas=Object.entries(orc).map(([k,lim])=>({k,lim,g:cats[k]||0})).filter(a=>a.g>=a.lim*0.8).sort((a,b)=>b.g/b.lim-a.g/a.lim);
  if(alertas.length){const estourou=alertas.some(a=>a.g>a.lim);
    avisos.push(h('div',{class:'banner orc '+(estourou?'erro':'aviso'),role:'status'},h('div',{class:'alertas'},h('b',null,'Orçamento do mês'),
      alertas.map(a=>h('span',{class:'num'},a.g>a.lim?'⚠ '+a.k+': passou do limite em '+brl(a.g-a.lim)+' ('+brl(a.g)+' de '+brl(a.lim)+')'
        :a.k+': '+Math.round(a.g/a.lim*100)+'% do limite ('+brl(a.g)+' de '+brl(a.lim)+')')))))}
  /* mês anterior, por categoria, para a variação de cada linha */
  const catsAnt={};for(const g of p.G)catsAnt[g.categoria||'Outros']=(catsAnt[g.categoria||'Outros']||0)+cents(g.valor);
  const coresCat=coresCategorias(m),antNome=MESES_ABR[Number(addMes(m,-1).slice(5))-1];
  /* categoria com orçamento e ainda sem gasto no mês também aparece, com o que resta */
  const catLinhas=catList.concat(Object.keys(orc).filter(k=>!cats[k]&&conf.categorias.includes(k)).sort((a,b)=>a.localeCompare(b,'pt-BR')).map(k=>[k,0]));
  const pCat=card('Gastos por categoria',catList.length?brl(c.gastos):null,null,catLinhas.length?[barraCategorias(catList,c.gastos,coresCat,n=>abrirCategoria(n,m)),
    h('div',{class:'hb'+(S.catTodas?' todas':'')},catLinhas.map(([n,v],ix)=>{const lim=orc[n],ant=catsAnt[n]||0,d=v-ant;
    return h('button',{class:'hb-row cat-lin'+(ix>=6?' cat-mais':''),type:'button',title:'Ver os gastos de '+n,onclick:()=>abrirCategoria(n,m)},
      h('span',{class:'lab'},h('span',null,h('i',{class:'sw s'+(coresCat[n]||0),'aria-hidden':'true'}),n),h('span',{class:'num'},lim?brl(v)+' de '+brl(lim)+' · '+Math.round(v/lim*100)+'% do limite':brl(v)+' · '+pct(v,c.gastos))),
      h('span',{class:'track'},h('i',{class:lim&&v>lim?'over':'s'+(coresCat[n]||0),style:'width:'+(lim?Math.min(100,v/lim*100):v/maxCat*100)+'%'})),
      /* com orçamento: quanto ainda dá para gastar; sem orçamento: a comparação com o mês anterior */
      h('span',{class:'cat-var num'},h('span',{class:lim&&v>lim?'neg':null},lim?textoOrc(lim,v,m):ant?(d===0?'Igual a '+antNome:(d>0?'▲ ':'▼ ')+brl(Math.abs(d))+(d>0?' a mais':' a menos')+' que em '+antNome):'Não teve em '+antNome),h('span',{class:'so-tela'},'ver ›')))})),
    catLinhas.length>6?h('button',{type:'button',class:'btn small ghost cat-todas',onclick(ev){const hb=ev.currentTarget.previousElementSibling;S.catTodas=!hb.classList.contains('todas');hb.classList.toggle('todas',S.catTodas);ev.currentTarget.textContent=S.catTodas?'Mostrar menos':'Ver todas ('+catLinhas.length+')'}},S.catTodas?'Mostrar menos':'Ver todas ('+catLinhas.length+')'):null,
    catList.length?(()=>{const mg=c.G.slice().sort((a,b)=>cents(b.valor)-cents(a.valor))[0];return h('p',{class:'note num',style:'margin-top:10px'},'Maior categoria: '+catList[0][0]+' ('+brl(catList[0][1])+') · Maior gasto: '+(mg.descricao||mg.categoria)+' ('+brl(cents(mg.valor))+')')})():null,
    h('p',{class:'note num',style:'margin-top:4px'},'Essenciais: '+brl(ess)+' ('+pct(ess,c.gastos)+') · Não essenciais: '+brl(c.gastos-ess))]:h('p',{class:'empty'},'Os gastos do mês aparecem aqui divididos por categoria.'));
  if(vazioMes)resumo.push(card('Nada lançado em '+nomeMes(m),null,null,h('p',{class:'note'},'Comece pelas entradas e pelas contas fixas do mês. Os gastos você lança ao longo do mês, pelo botão "+" no rodapé.'),
    h('div',{class:'vazio-acoes'},h('button',{class:'btn primary',type:'button',onclick:()=>formEntrada()},svgIco('entrada',18),' Lançar entrada'),
      prevTem?h('button',{class:'btn tonal',type:'button',disabled:copiando,onclick:ev=>copiarContas(ev.currentTarget)},'Copiar '+faltaCp+(faltaCp===1?' conta':' contas')+' de '+nomeMes(antC)):h('button',{class:'btn tonal',type:'button',onclick:()=>formConta()},svgIco('contas',18),' Lançar conta fixa'),
      h('button',{class:'btn tonal',type:'button',onclick:()=>formGasto()},svgIco('saida',18),' Lançar gasto'))));
  else resumo.push(h('div',{class:'panels'},pRest,pContas,pCat));
  resumo.push(cardAcerto(c));
  {const cl=cardLocais(c,m);if(cl){if(sTopo&&sTopo.temAtivo)cl.classList.add('so-print');resumo.push(cl)}}
  resumo.push(cardCartoes(m));

  /* metas */
  const metas=rows('metas').slice().sort((a,b)=>a.criado-b.criado),allR=rows('reservas');
  resumo.push(card('Metas',null,addBtn('Meta',()=>formMeta()),metas.length?h('div',{class:'metas'},metas.map(mt=>{
    const mine=allR.filter(r=>r.metaId===mt.id&&r.mes<=m),tot=sum(mine,r=>cents(r.valor)),mesV=sum(mine.filter(r=>r.mes===m),r=>cents(r.valor)),alvo=cents(mt.alvo),falta=Math.max(0,alvo-tot);
    return h('button',{class:'meta',type:'button',onclick:()=>formMeta(mt),'aria-label':'Editar meta '+mt.nome},
      h('h3',null,h('span',null,mt.nome),h('span',{class:'num'},brl(alvo))),
      h('dl',{class:'num'},h('dt',null,'Reservado neste mês'),h('dd',null,brl(mesV)),h('dt',null,'Total já reservado'),h('dd',null,brl(tot)),h('dt',null,'Falta para completar'),h('dd',null,falta?brl(falta):'Meta completa'),
        planoMeta(mt,m,tot,mesV,alvo)),
      h('div',{class:'track'},h('i',{class:'res',style:'width:'+Math.min(100,alvo?tot/alvo*100:0)+'%'})))
  })):h('p',{class:'empty'},'Crie uma meta (reserva de emergência, um curso, uma viagem) e ligue a ela os valores guardados em Reservas e investimentos.')));

  /* listas */
  const lContas=abaContas(c,m,{prevTem,copiando,faltaCp,antC});
  const lanc=listaLancamentos(c,m,metas,allR);
  /* as três abas do mês (Mês, Lançamentos, Contas) saem da mesma montagem: cada aba mostra a sua parte e o PDF mostra tudo */
  out.push(h('div',{class:'mes-corpo vista-'+S.view},h('div',{class:'so-resumo'},heroEl,atEl,avisos,resumo),h('div',{class:'so-contas'},lContas),h('div',{class:'so-lanc'},lanc)));
  return out;
}
/* aba Contas: resumo (pagas, falta, barra), vencidas de meses anteriores, contas do mês como lista de tarefas e faturas */
function abaContas(c,m,o){
  const hj=hoje(),pr=inicioSaldos();
  const linha=(x,velha)=>{const cr=contaCredito(x);
    const cb=cr?null:h('input',{type:'checkbox',checked:!!x.pago,'aria-label':(x.pago?'Desmarcar ':'Marcar ')+x.nome+(x.pago?' (voltar para não paga)':' como paga'),onchange(){
      /* marcar como paga abre o pagamento: valor, data e de onde saiu */
      if(cb.checked){pagarConta(x,cb);return}
      cb.disabled=true;const antes=Object.assign({},x);
      put('contas',Object.assign({},x,{pago:false,dataPago:'',quem:'',valor:null},locais().length?{local:''}:{}))
        .then(()=>toastAcao(x.nome+' desmarcada: não paga.',[['Desfazer',()=>{const at=rows('contas').find(r=>r.id===antes.id);
          put('contas',Object.assign({},at||antes,{pago:true,dataPago:antes.dataPago,quem:antes.quem,valor:antes.valor!=null?antes.valor:null},locais().length?{local:antes.local}:{})).then(()=>toast(x.nome+' paga de novo'+(antes.dataPago?' em '+dataBR(antes.dataPago):'')+'.')).catch(()=>{})}]]))
        .catch(()=>{cb.checked=!cb.checked}).finally(()=>{cb.disabled=false;render(true)})}});
    const st=velha?{cls:'vencida',txt:'Vencida em '+diaMes(vencConta(x))}:situacaoConta(x),quit=contaQuitada(x);
    const det=[x.pago?localNome(x.local):'',!x.pago&&!cr?x.forma:'',x.pago&&cents(x.planejado)!==contaValor(x)?'planejado '+brl(cents(x.planejado)):'',
      x.dia&&quit?'vence dia '+pad(x.dia):'',x.ate?(x.ate===m?'último mês':'até '+nomeMes(x.ate)):''].filter(Boolean);
    return h('div',{class:'tarefa'+(quit?' feita':'')+(velha||st.vencida?' vencida':'')},
      cr?h('span',{class:'tf-cr',title:'Conta no cartão: sai do saldo quando a fatura for paga'},svgIco('cartao',20)):h('label',{class:'tf-chk'},cb),
      h('button',{type:'button',class:'tf-hit',onclick:()=>formConta(x),title:'Abrir para ver ou editar'},h('span',{class:'tf-t'},velha?x.nome+' · '+mesAbr(x.mes):x.nome),
        h('span',{class:'tf-d'},chip(st.txt,st.cls),det.length?h('span',null,det.join(' · ')):null,quit?porChip(x):null)),
      h('span',{class:'tf-v num'},brl(contaValor(x))))};
  const velhas=m>=hj.slice(0,7)?rows('contas').filter(x=>x.mes<m&&x.mes>=addMes(m,-12)&&!(pr&&x.mes<pr)&&!contaQuitada(x)&&vencConta(x)<hj).sort((a,b)=>a.mes.localeCompare(b.mes)||ordemContas(a,b)):[];
  const fats=linhasFaturas(m),fatVelhas=m>=hj.slice(0,7)?faturasVencidas(m):[];
  /* não pagas primeiro (vencidas, vence hoje, a vencer: pela data), depois as pagas */
  const lista=c.C.slice().sort((a,b)=>contaQuitada(a)-contaQuitada(b)||ordemContas(a,b));
  const nPag=c.C.filter(contaQuitada).length,tot=c.contasPagas+c.contasPend;
  const copiar=o.prevTem?h('button',{class:'btn small tonal',type:'button',disabled:o.copiando,onclick:ev=>copiarContas(ev.currentTarget)},c.C.length?'Copiar '+o.faltaCp+(o.faltaCp===1?' conta':' contas')+' de '+nomeMes(o.antC):o.antC!==addMes(m,-1)?'Copiar de '+nomeMes(o.antC):'Copiar do mês anterior'):null;
  const cal=h('button',{class:'btn small',type:'button','aria-label':'Calendário de vencimentos',title:'Calendário de vencimentos',onclick:()=>abrirCalendario(m)},svgIco('mes',18),h('span',{class:'so-largo'},' Calendário'));
  const resumoC=h('section',{class:'card ct-resumo','aria-label':'Contas fixas de '+nomeMes(m)},
    c.C.length?[h('div',{class:'ct-top'},h('h2',{class:'ct-n num'},nPag+' de '+c.C.length+(c.C.length===1?' paga':' pagas')),h('span',{class:'ct-falta num'},c.contasPend?['Faltam ',h('b',null,brl(c.contasPend))]:'Tudo pago')),
      h('div',{class:'ct-barra',role:'img','aria-label':brl(c.contasPagas)+' pagos de '+brl(tot)},h('i',{style:'width:'+(tot?Math.round(c.contasPagas/tot*100):0)+'%'})),
      h('div',{class:'ct-pe num'},h('span',null,'Pago '+brl(c.contasPagas)),h('span',null,'Total '+brl(tot)))]
      :h('p',{class:'empty'},'Nenhuma conta fixa em '+nomeMes(m)+'. Toque em "+ Conta" e escolha um mês, vários ou o ano todo.'),
    h('div',{class:'ct-acoes'},copiar,cal));
  const secao=(tit,acao,corpo,cls)=>h('section',{class:'ct-secao'+(cls?' '+cls:''),'data-titulo':tit},h('div',{class:'rot-linha'},h('h2',{class:'rot-secao'},tit),acao),h('div',{class:'card tarefas'},corpo));
  const vencAnt=velhas.length||fatVelhas.length?secao('Vencidas de meses anteriores',null,velhas.map(x=>linha(x,true)).concat(fatVelhas),'vencidas'):null;
  const fixas=secao('Contas fixas',h('button',{type:'button',class:'lk',onclick:()=>formConta(),'aria-label':'Nova conta fixa'},svgIco('mais',16),'Conta'),
    lista.length?lista.map(x=>linha(x,false)):h('p',{class:'empty'},'Nenhuma conta neste mês.'));
  const fatS=fats.length?secao('Faturas do cartão',h('button',{type:'button',class:'lk',onclick:()=>abrirAntecipar(),'aria-label':'Antecipar fatura do cartão'},svgIco('antecipar',16),'Antecipar'),fats):null;
  return[resumoC,vencAnt,fixas,fatS];
}
/* aba Lançamentos: busca, tipo em pílulas e a lista do mês agrupada por dia. A linha inteira abre a edição.
   Filtrar esconde linhas sem redesenhar a tela, para não perder o foco ao digitar */
function listaLancamentos(c,m,metas,allR){
  const f=S.filtro||(S.filtro={q:'',cat:'',quem:'',forma:'',tipo:'tudo'});if(!f.tipo)f.tipo='tudo';
  if(S.irTipo){f.tipo=S.irTipo;S.irTipo=null}
  const hj=hoje(),ontem=addDias(hj,-1),cores=coresCategorias(m),itens=[];
  const metaNome=id=>{const mt=metas.find(z=>z.id===id);return mt?mt.nome:''};
  for(const x of c.E){const v=cents(x.valor);itens.push({tipo:'entradas',x,data:x.data||'',v,sinal:1,t:x.descricao?x.tipo+' · '+x.descricao:x.tipo,ico:icq(x.tipo,'ok'),
    det:['Entrada',pct(v,c.entradas)+' do total',x.quem,localNome(x.local)],chips:[porChip(x)],abrir:()=>formEntrada(x),txt:[x.tipo,x.descricao,x.quem,localNome(x.local)]})}
  for(const x of c.G){const v=cents(x.valor),cr=isCredito(x.forma);itens.push({tipo:'gastos',x,data:x.data||'',v,sinal:-1,t:x.descricao||x.categoria,ico:icq(x.categoria,'s'+(cores[x.categoria||'Outros']||0)),
    det:[x.descricao?x.categoria:'',x.forma+(x.cartao?' '+x.cartao:''),x.quem,cr?'':localNome(x.local),cr&&x.mes!==m?'fatura de '+mesAbr(x.mes):''],
    chips:[x.parcelas?chip(x.parcela+'/'+x.parcelas,'acc'):null,x.marcador?chipMarc(x.marcador):null,x.essencial?chip('Essencial','ok'):null,porChip(x)],abrir:()=>formGasto(x),
    txt:[x.descricao,x.categoria,x.forma,x.cartao,x.quem,dataBR(x.data),x.marcador]})}
  for(const x of c.C.filter(contaQuitada)){const v=contaValor(x),cr=contaCredito(x);itens.push({tipo:'contas',x,data:cr?dataItem(x):(x.dataPago||''),v,sinal:-1,t:x.nome,ico:icq(x.nome),
    det:[cr?'Conta fixa no cartão':'Conta fixa paga',cr?(x.cartao||''):x.forma,cr?'':localNome(x.local)],chips:[porChip(x)],abrir:()=>formConta(x),txt:[x.nome,x.forma,x.cartao,localNome(x.local)]})}
  for(const x of c.R){const v=cents(x.valor);itens.push({tipo:'reservas',x,data:x.data||'',v:Math.abs(v),sinal:v<0?1:-1,t:x.nome,ico:icq(x.tipo,'s3'),
    det:[x.tipo,x.metaId&&metaNome(x.metaId)?'meta '+metaNome(x.metaId):'',x.quem,localNome(x.local)],chips:[v<0?chip('Resgate'):null,porChip(x)],abrir:()=>formReserva(x),txt:[x.nome,x.tipo,x.quem,localNome(x.local),metaNome(x.metaId)]})}
  for(const it of itens)it.txt.push(brl(it.v));
  /* mais recente primeiro; sem data no fim */
  itens.sort((a,b)=>(!a.data)-(!b.data)||b.data.localeCompare(a.data)||(b.x.criado||0)-(a.x.criado||0));
  const rotDia=d=>{if(!d)return'Sem data';const dt=new Date(d+'T12:00:00'),sem=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][dt.getDay()];
    return(d===hj?'Hoje':d===ontem?'Ontem':sem)+', '+Number(d.slice(8))+' '+MESES_ABR[Number(d.slice(5,7))-1]+(d.slice(0,4)!==hj.slice(0,4)?' '+d.slice(0,4):'')};
  const linha=it=>{const ch=it.chips.filter(Boolean);
    return it.el=h('button',{type:'button',class:'lan-row','data-tipo':it.tipo,onclick:it.abrir,title:'Abrir para ver ou editar'},it.ico,
      h('span',{class:'lan-txt'},h('span',{class:'lan-t'},it.t),h('span',{class:'lan-d'},it.det.filter(Boolean).join(' · ')),ch.length?h('span',{class:'lan-ch'},ch):null),
      h('span',{class:'lan-v num'+(it.sinal>0?' pos':'')},(it.sinal>0?'+ ':'− ')+brl(it.v)),h('span',{class:'lan-seta'},svgIco('dir',18)))};
  const grupos=[];for(const it of itens){const g=grupos[grupos.length-1];if(g&&g.d===it.data)g.L.push(it);else grupos.push({d:it.data,L:[it]})}
  for(const g of grupos){g.tot=h('span',{class:'num so-tela'});let ta=0;for(const it of g.L)ta+=it.sinal*it.v;
    g.el=h('section',{class:'dia-grupo'},h('h3',{class:'rot-secao'},h('span',null,rotDia(g.d)),g.tot,h('span',{class:'num so-print'},(ta>=0?'+ ':'− ')+brl(Math.abs(ta)))),h('div',{class:'card lan-lista'},g.L.map(linha)))}
  /* filtros só dos gastos: categoria, pessoa e forma */
  const distintos=k=>[...new Set(c.G.map(x=>x[k]).filter(Boolean).map(String))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const paineis=[];
  const abre=(k,rot,todos)=>{const op=distintos(k);if(f[k]&&op.indexOf(f[k])<0)f[k]='';
    const txt=h('span',null,rot+': '+(f[k]||todos));
    const bt=h('button',{type:'button',class:'btn small filtro-bt','aria-expanded':'false',onclick(){const abrir=painel.hidden;for(const p of paineis){p.el.hidden=true;p.bt.setAttribute('aria-expanded','false')}
      painel.hidden=!abrir;bt.setAttribute('aria-expanded',String(abrir))}},txt,h('span',{class:'dobra-seta','aria-hidden':'true'},'▾'));
    const ops=[['',todos]].concat(op.map(v=>[v,v]));
    const chips=ops.map(([v,l])=>h('button',{type:'button',class:'chip-btn','aria-pressed':String((f[k]||'')===v),onclick(){f[k]=v;
      chips.forEach((b,i)=>b.setAttribute('aria-pressed',String(ops[i][0]===v)));txt.textContent=rot+': '+(v||todos);painel.hidden=true;bt.setAttribute('aria-expanded','false');aplicar()}},l));
    const painel=h('div',{class:'filtro-ops',role:'group','aria-label':rot,hidden:true},chips);paineis.push({el:painel,bt});return[bt,painel]};
  const opCat=distintos('categoria');if(f.cat&&opCat.indexOf(f.cat)<0)f.cat='';
  const selCat=h('select',{'aria-label':'Categorias',onchange(e){f.cat=e.target.value;aplicar()}},h('option',{value:''},'Categorias'),opCat.map(v=>h('option',{value:v,selected:f.cat===v},v)));
  const[btP,pnP]=abre('quem','Pessoas','Todas'),[btF,pnF]=abre('forma','Formas','Todas');
  /* filtros de gasto ficam atrás de um botão (abertos se algum estiver em uso) */
  const boxG=h('div',{class:'filtro lan-filtro',hidden:!(f.cat||f.quem||f.forma)},h('div',{class:'filtro-sel'},selCat,btP,btF),pnP,pnF);
  const btFil=h('button',{type:'button',class:'btn small ghost lan-fil-bt','aria-expanded':String(!boxG.hidden),onclick(){boxG.hidden=!boxG.hidden;btFil.setAttribute('aria-expanded',String(!boxG.hidden))}},'Filtrar gastos');
  const filtrosG=c.G.length>=4?h('div',{class:'lan-fil'},btFil,boxG):null;
  const busca=h('input',{type:'search',class:'lan-busca',placeholder:'Buscar por nome ou valor',value:f.q,'aria-label':'Buscar lançamento neste mês',autocomplete:'off',oninput(e){f.q=e.target.value;aplicar()}});
  const TIPOS=[['tudo','Tudo'],['gastos','Gastos'],['entradas','Entradas'],['contas','Contas'],['reservas','Reservas']];
  const pills=TIPOS.map(([k,l])=>h('button',{type:'button',class:'pill','data-t':k,'aria-pressed':String(f.tipo===k),onclick(){f.tipo=k;aplicar()}},l));
  const info=h('p',{class:'note num filtro-info','aria-live':'polite'});
  const limpar=h('button',{class:'btn small ghost',type:'button',onclick(){S.filtro={q:'',cat:'',quem:'',forma:'',tipo:f.tipo};render(true)}},'Limpar filtros');
  const acum={};for(const r of allR)if(r.mes<=m)acum[r.tipo||'Outros']=(acum[r.tipo||'Outros']||0)+cents(r.valor);
  const accRes=Object.keys(acum).length?h('p',{class:'note num acc-res'},'Reservas acumuladas até '+nomeMes(m)+': '+brl(sum(Object.values(acum),x=>x))+' ('+Object.entries(acum).map(([k,v])=>k+' '+brl(v)).join(' · ')+')'):null;
  /* busca: o texto (sem diferença de acento e com espaço comum no lugar do espaço do R$) ou o valor */
  const sp=t=>norm(String(t).replace(/\u00a0/g,' '));
  const numTxt=t=>String(t).replace(/[^\d,]/g,'');/* "R$ 1.234,56" -> "1234,56" */
  for(const it of itens){it.busca=sp(it.txt.filter(Boolean).join(' '));it.num=numTxt(brl(it.v))}
  /* "1000" ou "1.000" acha R$ 1.000,xx (não R$ 10,00 nem R$ 100,00); com vírgula, "33,3" acha R$ 33,3x */
  const casaValor=(n,qn)=>qn.indexOf(',')>=0?n.startsWith(qn):n.split(',')[0]===qn;
  const aplicar=()=>{const q=sp(f.q.trim()),qd=/^[\d.,\sr$]+$/i.test(q)&&/\d/.test(q)?numTxt(q):'',filG=!!filtrosG&&(f.tipo==='tudo'||f.tipo==='gastos')&&!!(f.cat||f.quem||f.forma);let n=0,ent=0,sai=0;
    for(const g of grupos){let t=0,vis=0;
      for(const it of g.L){const ok=(f.tipo==='tudo'||it.tipo===f.tipo)&&(!filG||it.tipo==='gastos'&&(!f.cat||it.x.categoria===f.cat)&&(!f.quem||it.x.quem===f.quem)&&(!f.forma||it.x.forma===f.forma))
          &&(!q||it.busca.includes(q)||!!qd&&casaValor(it.num,qd));
        /* resgate de reserva diminui as saídas (como no cálculo do mês), em vez de contar como entrada */
        it.el.hidden=!ok;if(ok){vis++;n++;t+=it.sinal*it.v;if(it.tipo==='reservas')sai-=it.sinal*it.v;else if(it.sinal>0)ent+=it.v;else sai+=it.v}}
      g.el.hidden=!vis;g.tot.textContent=(t>=0?'+ ':'− ')+brl(Math.abs(t))}
    pills.forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('data-t')===f.tipo)));
    if(filtrosG)filtrosG.hidden=!(f.tipo==='tudo'||f.tipo==='gastos');if(accRes)accRes.hidden=f.tipo!=='reservas';
    limpar.hidden=!(q||f.cat||f.quem||f.forma);
    info.textContent=!itens.length?'':n?n+(n===1?' lançamento':' lançamentos')+(ent?' · entradas '+brl(ent):'')+(sai?' · saídas '+brl(sai):''):'Nenhum lançamento encontrado com esses filtros.'};
  const rap=frequentes();
  const el=h('section',{class:'lancs','aria-label':'Lançamentos de '+nomeMes(m)},
    busca,h('div',{class:'pills',role:'group','aria-label':'Tipo de lançamento'},pills),filtrosG,
    h('div',{class:'filtro-pe'},info,limpar),accRes,
    h('div',{class:'lan-add'},addBtn('Gasto',()=>formGasto()),addBtn('Entrada',()=>formEntrada()),addBtn('Reserva',()=>formReserva())),
    rap.length?h('div',{class:'rapidos no-form'},h('span',{class:'note'},'Lançar de novo:'),rap.map(x=>h('button',{class:'chip-btn',type:'button',title:x.categoria+' · '+x.forma+(x.cartao?' '+x.cartao:''),onclick:()=>formGasto(null,x)},rotFreq(x,rap)))):null,
    itens.length?grupos.map(g=>g.el):h('div',{class:'card'},h('p',{class:'empty'},'Nenhum lançamento em '+nomeMes(m)+'. Use o + para lançar gastos, entradas, contas e reservas.')),
    h('div',{class:'card-pe'},h('button',{class:'btn small ghost',type:'button',onclick:()=>abrirBusca()},svgIco('busca',16),' Buscar em todos os meses'),rows('gastos').some(g=>g.marcador)?h('button',{class:'btn small ghost',type:'button',onclick:()=>abrirMarcadores()},svgIco('marcador',16),' Marcadores'):null,h('button',{class:'btn small ghost',type:'button',onclick:()=>abrirImportar()},svgIco('importar',16),' Importar extrato do banco ou do cartão')));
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
/* anos que a semana precisa: o anterior (conta de dezembro paga em janeiro) e o seguinte
   (compra de dezembro com 1ª parcela na fatura de janeiro fica guardada no ano seguinte) */
function anosSemana(P){const a=new Set([anoDe(P.ini)-1,anoDe(P.ini),anoDe(P.fim),anoDe(addMes(P.fim.slice(0,7),2))]);return[...a]}
function dadosPeriodo(P){
  let E,G,C,R;
  if(P.semana){
    const dentro=d=>!!d&&d>=P.ini&&d<=P.fim;
    for(const y of anosSemana(P))ensureYear(y);
    E=rows('entradas').filter(x=>dentro(x.data));
    G=rows('gastos').filter(x=>dentro(x.data)&&!(nParc(x)>1));
    C=rows('contas').filter(x=>x.pago&&!contaCredito(x)&&dentro(x.dataPago)||contaCredito(x)&&dentro(dataItem(x)));
    R=rows('reservas').filter(x=>dentro(x.data));
  }else{
    ensureYear(anoDe(P.meses[0]));ensureYear(anoDe(P.meses[0])+1);const set=new Set(P.meses);
    E=rows('entradas').filter(x=>set.has(x.mes));G=rows('gastos').filter(x=>set.has(mesVisto(x)));
    C=rows('contas').filter(x=>set.has(x.mes)&&contaQuitada(x));R=rows('reservas').filter(x=>set.has(x.mes));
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
  const anos=P.semana?anosSemana(P):[anoDe(P.meses[0]),anoDe(P.meses[0])+1];
  const falta=faltando([...new Set(anos)].flatMap(y=>YEARLY.map(col=>keyOf(col,y))).concat(['reservas']));
  if(falta.length){out.push(aguardando(falta,'os lançamentos de '+P.label.toLowerCase().replace(/^semana/,'a semana')));return out}
  out.push(h('p',{class:'print-only'},'Finanças da casa · Resumo '+(P.semana?'da '+P.label.toLowerCase():'de '+P.label)+' · gerado em '+dataBR(hoje())));
  const tot=(cls,label,v)=>h('div',{class:'kpi '+cls},h('small',null,label),h('strong',{class:'num'},brl(v)));
  out.push(h('div',{class:'kpis'},tot('in','Entradas',D.entradas),tot('out','Saídas',D.saidas),tot('res','Guardado',D.reservas),tot('pay','Saldo do período',D.saldo)));
  if(P.semana)out.push(...comoCalc('A semana usa a data de cada lançamento. Contas fixas entram pela data do pagamento, e de uma compra parcelada só entra a primeira parcela.'));
  const bars=(obj,total,vazio)=>{const l=Object.entries(obj).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...l.map(x=>x[1]));
    return l.length?h('div',{class:'hb'},l.map(([n,v])=>h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,n),h('span',{class:'num'},brl(v)+' · '+pct(v,total))),h('div',{class:'track'},h('i',{style:'width:'+(v/mx*100)+'%'}))))):h('p',{class:'empty'},vazio)};
  const cats={},tipos={};
  for(const g of D.G)cats[g.categoria||'Outros']=(cats[g.categoria||'Outros']||0)+cents(g.valor);
  /* período anterior do mesmo tamanho, para a comparação de cada categoria (só quando os dados dele já carregaram) */
  const Pant=P.semana?{semana:true,ini:addDias(P.ini,-7),fim:addDias(P.fim,-7)}:{meses:P.meses.map(mm=>addMes(mm,-P.passo)),passo:P.passo},
    Dant=dadosPeriodo(Pant),antOk=!faltando((Pant.semana?anosSemana(Pant):[...new Set(Pant.meses.map(anoDe))]).flatMap(y=>YEARLY.map(col=>keyOf(col,y)))).length,
    antRot=P.semana?'semana anterior':P.passo===1?MESES_ABR[Number(Pant.meses[0].slice(5))-1]:'período anterior',antTit=P.semana?'Semana anterior':P.passo===1?nomeMes(Pant.meses[0]):'Período anterior',catsAnt={};
  for(const g of Dant.G)catsAnt[g.categoria||'Outros']=(catsAnt[g.categoria||'Outros']||0)+cents(g.valor);
  const catsPeriodo=()=>{const l=Object.entries(cats).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...l.map(x=>x[1])),da=(G,n)=>G.filter(g=>(g.categoria||'Outros')===n);
    const cores=coresCategorias(P.semana?P.ini.slice(0,7):P.meses[0]);
    const abre=n=>dlgCategoria({nome:n,titulo:P.label,rotTotal:'Total do período',L:da(D.G,n),total:D.gastos,ant:antOk?{rot:antTit,v:catsAnt[n]||0}:null,variosAnos:false});
    return l.length?[barraCategorias(l,D.gastos,cores,abre),h('div',{class:'hb'},l.map(([n,v])=>{const ant=catsAnt[n]||0,d=v-ant;
      return h('button',{class:'hb-row cat-lin',type:'button',title:'Ver os gastos de '+n,onclick:()=>abre(n)},
        h('span',{class:'lab'},h('span',null,h('i',{class:'sw s'+(cores[n]||0),'aria-hidden':'true'}),n),h('span',{class:'num'},brl(v)+' · '+pct(v,D.gastos))),h('span',{class:'track'},h('i',{class:'s'+(cores[n]||0),style:'width:'+(v/mx*100)+'%'})),
        h('span',{class:'cat-var num'},h('span',null,!antOk?'':ant?(d===0?'Igual: '+antRot:(d>0?'▲ ':'▼ ')+brl(Math.abs(d))+(d>0?' a mais':' a menos')+' que '+(P.semana?'na ':P.passo===1?'em ':'no ')+antRot):'Não teve '+(P.semana?'na ':P.passo===1?'em ':'no ')+antRot),h('span',{class:'so-tela'},'ver ›')))}))]
      :h('p',{class:'empty'},'Os gastos do período aparecem aqui por categoria.')};
  for(const e of D.E)tipos[e.tipo||'Outros']=(tipos[e.tipo||'Outros']||0)+cents(e.valor);
  const maiores=D.G.map(g=>({t:g.descricao||g.categoria,v:cents(g.valor),m:[chip(g.categoria,'acc'),chip(g.forma),g.parcelas?chip('Parcela '+g.parcela+'/'+g.parcelas+' · fatura de '+nomeMes(g.mes)):null,chip(dataBR(g.data)),porChip(g)]}))
    .concat(D.C.map(c=>({t:c.nome,v:contaValor(c),m:[chip('Conta fixa','acc'),chip(dataBR(c.dataPago)),porChip(c)]}))).sort((a,b)=>b.v-a.v).slice(0,5);
  const topCat=Object.entries(cats).sort((a,b)=>b[1]-a[1])[0];
  out.push(h('div',{class:'panels'},
    card('Maiores saídas do período',null,null,maiores.length?[topCat&&h('p',{class:'note num',style:'margin-bottom:6px'},'Categoria que mais pesou: '+topCat[0]+', com '+brl(topCat[1])+' ('+pct(topCat[1],D.gastos)+' dos gastos)'),
      h('div',{class:'rows'},maiores.map((x,i)=>h('div',{class:'row nocheck'},h('div',{class:'hit'},h('span',{class:'t'},(i+1)+'. '+x.t),h('span',{class:'v num'},brl(x.v)),h('span',{class:'m'},x.m.filter(Boolean))))))]:h('p',{class:'empty'},'Nenhum gasto ou conta paga neste período.')),
    card('Gastos por categoria',brl(D.gastos),null,catsPeriodo()),
    card('Entradas por tipo',brl(D.entradas),null,bars(tipos,D.entradas,'Salário, 13º, férias e bônus do período aparecem aqui.')),
    (()=>{/* saídas (gastos e contas pagas) agrupadas por quem lançou */
      const porQuem={},nome=x=>x.lancadoPor?nomeDe(x.lancadoPor):'Sem registro';
      for(const g of D.G)porQuem[nome(g)]=(porQuem[nome(g)]||0)+cents(g.valor);
      for(const c of D.C)porQuem[nome(c)]=(porQuem[nome(c)]||0)+contaValor(c);
      return card('Saídas por quem lançou',brl(D.gastos+D.contas),null,bars(porQuem,D.gastos+D.contas,'Os gastos e as contas pagas do período aparecem aqui, separados por quem lançou.'))})()));
  if(P.semana){
    const dias=Array.from({length:7},(_,i)=>addDias(P.ini,i)),nomes=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
    const porDia=dias.map(d=>sum(D.G.filter(g=>g.data===d),g=>cents(g.valor))+sum(D.C.filter(c=>(contaCredito(c)?dataItem(c):c.dataPago)===d),contaValor)),mx=Math.max(1,...porDia);
    out.push(card('Saídas por dia',null,null,h('div',{class:'hb'},dias.map((d,i)=>h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,nomes[i]+' '+dataBR(d).slice(0,5)),h('span',{class:'num'},brl(porDia[i]))),h('div',{class:'track'},h('i',{style:'width:'+(porDia[i]/mx*100)+'%'})))))));
  }else if(P.meses.length>1){
    const cs=P.meses.map(calc),max=Math.max(1,...cs.map(c=>Math.max(c.entradas,c.saidas))),T=k=>sum(cs,c=>c[k]),nm=m=>MESES[Number(m.slice(5))-1];
    /* muitos meses: no celular só a inicial, em letra legível */
    const rotMes=mm=>P.meses.length>6?h('small',null,h('span',{class:'so-largo'},nm(mm).slice(0,3)),h('span',{class:'so-curto'},nm(mm)[0])):h('small',null,nm(mm).slice(0,3));
    out.push(card('Entradas e saídas por mês',null,h('span',{class:'note leg-ano'},h('i',{class:'sw ent','aria-hidden':'true'}),'Entradas',h('i',{class:'sw sai','aria-hidden':'true'}),'Saídas'),h('div',{class:'year-chart'},cs.map((c,i)=>
      h('button',{class:'col',type:'button',title:nm(P.meses[i])+': entradas '+brl(c.entradas)+', saídas '+brl(c.saidas),onclick:()=>abrirMes(P.meses[i])},
        h('div',{class:'bars'},h('i',{style:'height:'+(c.entradas/max*100)+'%'}),h('i',{style:'height:'+(c.saidas/max*100)+'%'})),rotMes(P.meses[i]))))));
    /* evolução de uma categoria mês a mês */
    const porCat={};for(const g of D.G){const k=g.categoria||'Outros';const mv=mesVisto(g);(porCat[k]=porCat[k]||{})[mv]=((porCat[k]||{})[mv]||0)+cents(g.valor)}
    const catsOrd=Object.keys(porCat).sort((a,b)=>sum(Object.values(porCat[b]),x=>x)-sum(Object.values(porCat[a]),x=>x));
    if(catsOrd.length){
      if(!catsOrd.includes(S.catEvo))S.catEvo=catsOrd[0];
      const vals=P.meses.map(mm=>(porCat[S.catEvo]||{})[mm]||0),mxv=Math.max(1,...vals),totv=sum(vals,x=>x);
      /* média só a partir do primeiro mês com lançamentos (quem começou em outubro não divide por 12) */
      const ateN=P.meses.filter(mm=>mm<=hoje().slice(0,7)).length,ate=ateN||P.meses.length,ini=Math.min(Math.max(0,cs.findIndex(c=>c.entradas||c.saidas)),Math.max(0,ate-1)),
        totMed=sum(vals.slice(ini,ate),x=>x),nMed=Math.max(1,ate-ini),iMax=vals.indexOf(Math.max(...vals));
      out.push(card('Evolução por categoria',null,h('select',{'aria-label':'Categoria',class:'sel-cat',onchange(e){S.catEvo=e.target.value;render(true)}},catsOrd.map(k=>h('option',{value:k,selected:k===S.catEvo},k))),
        h('div',{class:'year-chart uma'},vals.map((v,i)=>h('button',{class:'col',type:'button',title:nm(P.meses[i])+': '+brl(v),onclick:()=>abrirMes(P.meses[i])},
          h('div',{class:'bars'},h('i',{style:'height:'+(v/mxv*100)+'%'})),rotMes(P.meses[i])))),
        h('p',{class:'note num',style:'margin-top:8px'},'Total: '+brl(totv)+' · média por mês'+(ini>0?' desde '+nm(P.meses[ini]).toLowerCase():'')+(ateN&&ateN<P.meses.length?' até agora':'')+': '+brl(Math.round(totMed/nMed))+(totv?' · maior mês: '+nm(P.meses[iMax])+' ('+brl(vals[iMax])+')':''))));
    }
    const td=(v,cls)=>h('td',{class:'num '+(cls||'')},brl(v));
    out.push(card('Resumo mês a mês',null,null,h('div',{class:'scroll'},h('table',null,
      h('thead',null,h('tr',null,['Mês','Entradas','Contas','Gastos','Reservas','Saldo'].map(x=>h('th',null,x)))),
      h('tbody',null,cs.map((c,i)=>h('tr',{tabindex:0,title:'Abrir '+nomeMes(P.meses[i]),onclick:()=>abrirMes(P.meses[i]),onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();abrirMes(P.meses[i])}}},h('td',null,nm(P.meses[i])),td(c.entradas),td(c.contasPagas),td(c.gastos),td(c.reservas),td(c.restante,c.restante<0?'neg':'')))),
      h('tfoot',null,h('tr',null,h('td',null,'Total'),td(T('entradas')),td(T('contasPagas')),td(T('gastos')),td(T('reservas')),td(T('restante'),T('restante')<0?'neg':'')))))));
  }
  return out;
}
/* ---------- nome de quem está logado ---------- */
/* troca "quem" de todos os lançamentos (todos os anos) de um nome para outro; devolve quantos mudaram */
async function trocarQuem(velho,novo){
  const recs=[];
  if(S.mode==='cloud'){for(let i=0;;i+=1000){const{data,error}=await sb.from('registros').select('id,col,ano,dados').eq('dados->>quem',velho).order('id').range(i,i+999);
      if(error){writeErr(error);throw error}
      for(const r of data||[])if(r.col!=='config')recs.push([r.col,Object.assign({},r.dados,{id:r.id,ano:r.ano!=null?r.ano:r.dados.ano})]);
      if(!data||data.length<1000)break}}
  else for(const col of COLS)for(const x of rows(col))if(x.quem===velho)recs.push([col,Object.assign({},x)]);
  const por={},agora=Date.now();for(const[c,x]of recs)(por[c]=por[c]||[]).push(Object.assign(x,{quem:novo,atualizado:agora}));
  /* preservar: não marca cada lançamento como "alterado por"; a versão (atualizado) muda para o outro aparelho ver */
  for(const c in por)for(let i=0;i<por[c].length;i+=300)await putMany(c,por[c].slice(i,i+300),{preservar:true});
  return recs.length}
function cardUsuario(){
  const inp=h('input',{type:'text',id:'meu-nome',value:(cfg().usuarios||{})[S.email]||'',placeholder:euNome(),maxLength:30,autocomplete:'given-name','aria-label':'Seu nome'});
  return card('Seu nome no aplicativo',null,null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Conectado como '+S.email+'. Este nome aparece no topo da página e em cada lançamento que você fizer, inclusive nos relatórios e no PDF.'),
    h('form',{class:'addline',async onsubmit(ev){ev.preventDefault();let n=inp.value.trim().replace(/\s+/g,' ');if(!n){toast('Escreva seu nome.');inp.focus();return}
      /* "joel" com "Joel" na lista é a mesma pessoa: fica a grafia da lista */
      {const igual=cfg().pessoas.find(p=>norm(p)===norm(n));if(igual&&!(cfg().usuarios||{})[S.email])n=igual}
      /* nome antigo: é a mesma pessoa, então os lançamentos e os locais dela passam para o nome novo
         (senão o acerto do casal veria três pessoas) */
      const velho=(cfg().usuarios||{})[S.email],outros=Object.entries(cfg().usuarios||{}).filter(([e])=>e!==S.email).map(([,v])=>v);
      if(n!==velho&&outros.some(o=>norm(o)===norm(n))){toast('"'+n+'" já é o nome de outra pessoa conectada. Escolha outro.');inp.focus();return}
      /* trocar para um nome que já está em Pessoas misturaria os lançamentos dos dois sem volta */
      if(velho&&norm(velho)!==norm(n)&&cfg().pessoas.some(p=>norm(p)===norm(n))){toast('"'+n+'" já está na lista de Pessoas. Escolha outro nome.');inp.focus();return}
      if(salvandoCfg){toast('Aguarde: salvando os ajustes…');return}
      if(S.mode==='cloud'&&!S.cfgConfirmed){toast('Os ajustes ainda estão carregando. Tente de novo em instantes.');return}
      const btn=ev.submitter||ev.target.querySelector('button');if(btn)btn.disabled=true;
      /* "Pessoa 1/2" com lançamentos (feitos antes de escolher o nome) não é substituída: os lançamentos ficariam sem pessoa */
      const pessoaEmUso=new Set([].concat(rows('entradas'),rows('gastos'),rows('contas'),rows('reservas')).map(x=>x.quem));
      if(S.mode==='cloud'){const genericos=cfg().pessoas.filter(x=>/^Pessoa \d+$/.test(x)&&!pessoaEmUso.has(x));
        for(const x of genericos){try{const{data,error}=await sb.from('registros').select('id').eq('dados->>quem',x).limit(1);
          if(error||data&&data.length)pessoaEmUso.add(x)}catch(_){pessoaEmUso.add(x)}}}
      let trocados=0;
      try{if(velho&&velho!==n){try{trocados=await trocarQuem(velho,n)}catch(_){toast('Não foi possível trocar o nome agora. Confira a internet e tente de novo com o mesmo nome.');return}
        /* o que o aparelho lembrava pelo nome antigo passa para o novo */
        const u=lsGet(ultKey(velho));if(u&&!lsGet(ultKey(n)))lsSet(ultKey(n),u);if(S.filtro&&S.filtro.quem===velho)S.filtro=Object.assign({},S.filtro,{quem:''})}}
      finally{if(btn)btn.disabled=false}
      saveConfig(f=>{const u=Object.assign({},f.usuarios||{},{[S.email]:n}),usados=Object.values(f.usuarios||{});let p=f.pessoas.slice();
        if(velho&&velho!==n){const i=p.indexOf(velho);if(i>=0){if(p.includes(n))p.splice(i,1);else p[i]=n}
          f=Object.assign({},f,{locais:(f.locais||[]).map(l=>l.dono===velho?Object.assign({},l,{dono:n}):l)})}
        /* entra na lista de Pessoas no lugar de um "Pessoa 1/2" ainda não usado */
        if(!p.includes(n)){const i=p.findIndex(x=>/^Pessoa \d+$/.test(x)&&!usados.includes(x)&&!pessoaEmUso.has(x));if(i>=0)p[i]=n;else p.push(n)}
        return Object.assign({},f,{usuarios:u,pessoas:p})}).then(ok=>{if(ok)toast('Pronto, '+n+'.'+(trocados?' '+trocados+(trocados===1?' lançamento passou':' lançamentos passaram')+' de "'+velho+'" para "'+n+'".':''))})}},inp,h('button',{class:'btn',type:'submit'},'Salvar')),
    /* no celular o cabeçalho rola junto com a página: o "Sair" fica aqui */
    S.mode==='cloud'?h('div',{class:'card-pe sair-pe'},h('button',{class:'btn',type:'button',onclick:sairDaConta},'Sair da conta')):null);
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

/* ---------- fechamento da fatura de cada cartão ---------- */
function cardFechamento(c){
  if(!c.formas.some(isCredito))return null;
  const itens=[['','Crédito sem cartão']].concat(c.cartoes.map(x=>[x,x]));
  const campo=(chave,k,l,txt)=>h('input',{type:'number',min:1,max:31,step:1,inputMode:'numeric',value:(c[chave]||{})[k]||'','aria-label':txt+': '+l,placeholder:'—'});
  const linhas=itens.map(([k,l])=>({k,l,f:campo('fechamento',k,l,'Dia em que a fatura fecha'),v:campo('vencCartao',k,l,'Dia em que a fatura vence'),
    lim:mascaraMoeda(h('input',{type:'text',inputMode:'numeric',placeholder:'R$ 0,00',autocomplete:'off',value:fmtInput((c.limiteCartao||{})[k]),'aria-label':'Limite: '+l}))}));
  return card('Fatura do cartão',null,null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Informe o dia em que cada fatura fecha e vence. O app põe cada compra sozinho na fatura certa, pelo mês em que ela vence. Compra no dia do fechamento já vai para a fatura seguinte. Deixe vazio para escolher na hora.'),
    h('form',{class:'fech',novalidate:true,onsubmit(ev){ev.preventDefault();const nf={},nv={},nl={};
      for(const x of linhas)for(const[el,alvo]of[[x.f,nf],[x.v,nv]]){const t=el.value.trim();if(!t)continue;const d=Number(t);
        if(!Number.isInteger(d)||d<1||d>31){toast('O dia vai de 1 a 31.');el.focus();return}alvo[x.k]=d}
      for(const x of linhas)if(nv[x.k]!=null&&nf[x.k]==null){toast('Informe também o dia em que a fatura'+(x.k?' do '+x.k:'')+' fecha.');x.f.focus();return}
      for(const x of linhas){const t=x.lim.value.trim();if(!t)continue;const v=parseMoney(t);if(v==null||v<0){toast('Limite inválido'+(x.k?' no '+x.k:'')+'. Digite só os números, com os centavos.');x.lim.focus();return}if(v>0)nl[x.k]=v}
      saveConfig(f=>{const of=Object.assign({},f.fechamento||{}),ov=Object.assign({},f.vencCartao||{}),ol=Object.assign({},f.limiteCartao||{});for(const[k]of itens){delete of[k];delete ov[k];delete ol[k]}
        return Object.assign({},f,{fechamento:Object.assign(of,nf),vencCartao:Object.assign(ov,nv),limiteCartao:Object.assign(ol,nl)})}).then(ok=>{if(ok)toast('Dados dos cartões salvos.')})}},
      h('div',{class:'fech-linha fech-cab','aria-hidden':'true'},h('span'),h('small',null,'Fecha dia'),h('small',null,'Vence dia')),
      linhas.map(x=>h('div',{class:'fech-linha'},h('span',null,x.l),x.f,x.v)),
      h('h3',{class:'sub'},'Limite de cada cartão'),h('p',{class:'note',style:'margin-bottom:8px'},'Opcional. Com o limite, o Resumo mostra quanto de cada cartão ainda está livre.'),
      linhas.map(x=>h('div',{class:'fech-linha lim'},h('span',null,x.l),x.lim)),
      h('button',{class:'btn',type:'submit'},'Salvar')),
    c.cartoes.length?null:h('p',{class:'note',style:'margin-top:6px'},'Cadastre seus cartões na lista "Cartões de crédito" para ter datas por cartão.'));
}
/* ---------- divisão das despesas do casal ---------- */
function cardDivisao(c){
  const atual=c.divisaoEscolhida&&c.divisao||'nao';
  return card('Acerto do casal',null,null,h('p',{class:'note',style:'margin-bottom:8px'},'Desligado ("Não dividir"): o dinheiro do casal é da família e nada é dividido. Ligue só se vocês dividem as despesas: "Meio a meio" ou "Proporcional" às entradas de cada um, e o acerto aparece no Resumo do mês.'),
    h('div',{class:'seg',role:'group','aria-label':'Divisão das despesas'},[['nao','Não dividir'],['metade','Meio a meio'],['proporcional','Proporcional']].map(([k,l])=>
      h('button',{type:'button','aria-pressed':String(atual===k),onclick(){saveConfig(f=>Object.assign({},f,{divisao:k,divisaoEscolhida:true}))}},l))));
}

/* ---------- orçamento por categoria ---------- */
function cardOrcamento(c){
  const orc=c.orcamentos||{},itens=Object.entries(orc).filter(([,v])=>cents(v)>0).sort((a,b)=>a[0].localeCompare(b[0],'pt-BR'));
  const cat=h('select',{id:'orc-cat','aria-label':'Categoria do orçamento'},c.categorias.map(x=>h('option',{value:x},x)));
  const val=mascaraMoeda(h('input',{type:'text',id:'orc-valor',inputMode:'numeric',placeholder:'R$ 0,00',autocomplete:'off','aria-label':'Limite mensal'}));
  const salvar=ev=>{ev.preventDefault();const v=parseMoney(val.value),k=cat.value;
    if(v==null||v<=0){toast('Informe um limite maior que zero.');val.focus();return}
    saveConfig(f=>Object.assign({},f,{orcamentos:Object.assign({},f.orcamentos||{},{[k]:v})})).then(ok=>{if(ok){val.value='';toast('Limite de '+k+': '+brl(cents(v))+' por mês.')}})};
  return card('Orçamento mensal por categoria',null,null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Limite de gastos por mês. A tela do mês avisa quando a categoria passa de 80% do limite. Para mudar um limite, adicione a categoria de novo com o valor novo.'),
    h('div',{class:'tags'},itens.length?itens.map(([k,v])=>h('span',{class:'tag'},k+' · '+brl(cents(v)),
      h('button',{type:'button','aria-label':'Remover limite de '+k,onclick:()=>saveConfig(f=>{const o=Object.assign({},f.orcamentos||{});delete o[k];return Object.assign({},f,{orcamentos:o})})},'×'))):h('span',{class:'note'},'Nenhum limite definido.')),
    h('form',{class:'addline orc',onsubmit:salvar},cat,val,h('button',{class:'btn',type:'submit'},'Definir')));
}

/* regras de categoria: "descrição que contém X → categoria Y", usadas na importação do extrato e da fatura */
function cardRegras(c){
  const regras=(c.regrasCat||[]).filter(r=>r&&r.t&&r.c);
  const txt=h('input',{type:'text',id:'regra-txt',maxLength:40,autocomplete:'off',placeholder:'Ex.: ifood','aria-label':'Texto que aparece na descrição'});
  const cat=h('select',{id:'regra-cat','aria-label':'Categoria da regra'},c.categorias.map(x=>h('option',{value:x},x)));
  const salvar=ev=>{ev.preventDefault();const t=txt.value.replace(/\s+/g,' ').trim(),k=cat.value;
    if(norm(t).replace(/[^a-z0-9]/g,'').length<3){toast('Escreva pelo menos 3 letras do nome que aparece no extrato.');txt.focus();return}
    if(regras.length>=200&&!regras.some(r=>norm(r.t)===norm(t))){toast('Limite de 200 regras.');return}
    saveConfig(f=>Object.assign({},f,{regrasCat:(f.regrasCat||[]).filter(r=>r&&norm(r.t)!==norm(t)).concat([{t,c:k}])})).then(ok=>{if(ok){txt.value='';toast('Regra salva: "'+t+'" vai para '+k+'.')}})};
  return card('Regras de categoria',null,null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Para a importação do extrato e da fatura: quando a descrição tiver o texto, o gasto já vem na categoria escolhida. Você ainda pode trocar na conferência.'),
    h('div',{class:'tags'},regras.length?regras.slice().sort((a,b)=>a.t.localeCompare(b.t,'pt-BR')).map(r=>h('span',{class:'tag'},'"'+r.t+'" → '+r.c+(c.categorias.includes(r.c)?'':' (categoria removida)'),
      h('button',{type:'button','aria-label':'Remover a regra de '+r.t,onclick:()=>saveConfig(f=>Object.assign({},f,{regrasCat:(f.regrasCat||[]).filter(q=>q&&norm(q.t)!==norm(r.t))}))},'×'))):h('span',{class:'note'},'Nenhuma regra.')),
    h('form',{class:'addline orc regra',onsubmit:salvar},txt,cat,h('button',{class:'btn',type:'submit'},'Adicionar')));
}

/* ---------- cópia de segurança: exportar tudo e restaurar ---------- */
const COLS=['entradas','gastos','contas','reservas','metas','movs'];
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
/* aceita o formato novo (registros) e o antigo (listas por tipo); devolve só registros válidos, agrupados */
const TEXTOS=['descricao','categoria','forma','cartao','quem','tipo','nome','data','dataPago','mes','prazo','grupo','metaId','lancadoPor','alteradoPor','local','de','para','marcador'];
const DINHEIRO={entradas:['valor'],gastos:['valor'],reservas:['valor'],contas:['planejado'],metas:['alvo'],movs:[]};
const numOk=v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<=99999999.99;
function registroValido(col,d){
  for(const k of TEXTOS)if(d[k]!=null&&typeof d[k]!=='string')return false;
  for(const k of DINHEIRO[col])if(!numOk(d[k])||(col!=='reservas'&&d[k]<0))return false;
  if(col==='contas'&&d.valor!=null&&d.valor!==''&&!(numOk(d.valor)&&d.valor>=0))return false;
  const txtOk=v=>typeof v==='string'&&!!v&&v.length<=64;
  if(col==='movs'&&!((d.tipo==='transf'&&numOk(d.valor)&&d.valor>0&&txtOk(d.de)&&txtOk(d.para)&&d.de!==d.para)||(d.tipo==='fatura'&&txtOk(d.cartao)&&txtOk(d.local)&&(d.valor==null||numOk(d.valor)&&d.valor>=0))))return false;
  for(const k of['data','dataPago'])if(d[k]&&!dataReal(d[k]))return false;
  if(col!=='metas'&&!mesReal(d.mes))return false;
  if(col==='metas'&&d.prazo&&!mesReal(d.prazo))return false;
  if(d.ate!=null&&d.ate!==''&&!(typeof d.ate==='string'&&mesReal(d.ate)))return false;
  if(d.dia!=null&&d.dia!==''&&!(Number.isInteger(Number(d.dia))&&Number(d.dia)>=1&&Number(d.dia)<=31))return false;
  for(const k of['essencial','pago','importado'])if(d[k]!=null&&typeof d[k]!=='boolean')return false;
  for(const k of['parcela','parcelas'])if(d[k]!=null&&!(Number.isInteger(d[k])&&d[k]>=1&&d[k]<=999))return false;
  if(d.desloc!=null&&!Number.isInteger(d.desloc))return false;
  for(const k of['criado','atualizado'])if(d[k]!=null&&!Number.isFinite(d[k]))return false;
  return true;
}
function lerBackup(txt){
  let j;try{j=JSON.parse(txt)}catch(_){throw new Error('O arquivo não é uma cópia de segurança válida (JSON).')}
  let regs=[],ignorados=0;
  if(j&&Array.isArray(j.registros))regs=j.registros;
  else if(j&&typeof j==='object'){for(const col of COLS)for(const x of(Array.isArray(j[col])?j[col]:[])){if(!x||typeof x!=='object'){ignorados++;continue}const d=Object.assign({},x);delete d.id;regs.push({id:x.id,col,dados:d})}
    if(j.config&&typeof j.config==='object')regs.push({id:'geral',col:'config',dados:j.config})}
  const grupos={};let config=null;
  for(const r of regs){
    if(!r||typeof r!=='object'||typeof r.dados!=='object'||!r.dados||Array.isArray(r.dados)||typeof r.id!=='string'||!r.id||r.id.length>64){ignorados++;continue}
    if(r.col==='config'){if(r.id==='geral')config=r.dados;else ignorados++;continue}
    /* "geral" é a linha dos Ajustes: nunca pode virar um lançamento */
    if(!COLS.includes(r.col)||r.id==='geral'){ignorados++;continue}
    const d=Object.assign({},r.dados);delete d.id;
    if(!registroValido(r.col,d)){ignorados++;continue}
    if(YEARLY.includes(r.col))d.ano=anoDe(d.mes);
    /* cada registro mantém o próprio código (a fatura pode ter mais de um pagamento) */
    {const idF=r.id,g=grupos[r.col]=grupos[r.col]||[],ja=g.findIndex(x=>x.id===idF);
      /* o mesmo código duas vezes no arquivo: vale o último (o banco recusaria o lote inteiro) */
      if(ja>=0){g[ja]=Object.assign(d,{id:idF});ignorados++}else g.push(Object.assign(d,{id:idF}))}
  }
  const total=sum(Object.values(grupos),g=>g.length);
  if(!total&&!config)throw new Error('Nenhum lançamento válido encontrado neste arquivo.');
  return{grupos,config,total,ignorados};
}
/* tipo (col) de cada id que já existe: a cópia não pode trocar um lançamento de tipo */
async function colsExistentes(){
  const m=new Map();
  m.versao=new Map();
  if(S.mode!=='cloud'){for(const col of COLS)for(const x of rows(col)){m.set(x.id,col);m.versao.set(x.id,Number(x.atualizado)||0)}return m}
  for(let from=0;;from+=1000){const{data,error}=await sb.from('registros').select('id,col,atualizado:dados->>atualizado').order('id').range(from,from+999);
    if(error){writeErr(error);throw error}for(const r of data){m.set(r.id,r.col);m.versao.set(r.id,Number(r.atualizado!=null?r.atualizado:r.dados&&r.dados.atualizado)||0)}if(data.length<1000)break}
  return m;
}
const NOMES_COL={entradas:['entrada','entradas'],gastos:['gasto','gastos'],contas:['conta fixa','contas fixas'],reservas:['reserva','reservas'],metas:['meta','metas'],movs:['movimentação entre locais','movimentações entre locais']};
let backupPend=null,backupOcupado=false;/* cópia lida e ainda não restaurada: {lido,texto} */
function cardBackup(){
  const msg=h('div',{class:'note restaurar-info','aria-live':'polite'},backupPend?backupPend.texto:null);
  let lido=backupPend?backupPend.lido:null;
  const confirmar=h('button',{class:'btn primary',type:'button',hidden:!lido,disabled:backupOcupado,async onclick(){
    if(!lido||backupOcupado)return;confirmar.disabled=true;backupOcupado=true;
    try{let n=0,pulados=0,mesmoLocal=0,maisNovos=0;const existe=await colsExistentes();
      /* local da cópia com o mesmo nome e dono de um local que já existe aqui (com outro código): os lançamentos passam a usar o daqui */
      let atuais=locais(),divSalva=!!(S.config&&S.config.divisaoEscolhida===true);if(S.mode==='cloud'){const{data,error}=await sb.from('registros').select('dados').eq('id','geral').maybeSingle();if(error){writeErr(error);throw error}atuais=((data&&data.dados&&data.dados.locais)||[]).filter(l=>l&&l.id&&l.nome);divSalva=!!(data&&data.dados&&data.dados.divisaoEscolhida===true)}
      const troca={};{const bl=lido.config&&Array.isArray(lido.config.locais)?lido.config.locais:[];
        for(const x of bl){if(!x||typeof x.id!=='string'||typeof x.nome!=='string')continue;
          const igual=atuais.find(l=>l.id!==x.id&&norm(l.nome)===norm(x.nome)&&(l.dono||'')===(typeof x.dono==='string'?x.dono:''));
          if(igual&&!atuais.some(l=>l.id===x.id))troca[x.id]=igual.id}}
      const trocar=x=>{if(!Object.keys(troca).length)return x;const o=Object.assign({},x);for(const k of['local','de','para'])if(o[k]&&troca[o[k]])o[k]=troca[o[k]];return o};
      const velhos=[];
      for(const col of COLS){const g=(lido.grupos[col]||[]).filter(x=>{const c=existe.get(x.id);if(c&&c!==col){pulados++;return false}return true}).map(trocar)
          .filter(x=>{if(x.tipo==='transf'&&x.de===x.para){mesmoLocal++;return false}return true})
          /* lançamento alterado aqui depois da cópia: fica a versão daqui, mais nova */
          .filter(x=>{const v=existe.versao.get(x.id);if(v&&Number(x.atualizado||0)<v){maisNovos++;return false}return true});
        /* preservar: mantém quem lançou, quem alterou e a versão gravados na cópia */
        for(let i=0;i<g.length;i+=500){await putMany(col,g.slice(i,i+500),{preservar:true});n+=Math.min(500,g.length-i)}
        /* pagamento de fatura igual a um da cópia (mesma data, valor e local) gravado aqui com outro código: sai, para não contar em dobro.
           Pagamento diferente (outra parte da fatura, feita depois da cópia) fica */
        if(col==='movs'){const daCopia=new Set(g.map(x=>x.id)),chave=x=>x.mes+'|'+x.cartao+'|'+(x.dataPago||'')+'|'+(numOk(x.valor)?cents(x.valor):'-')+'|'+(x.local||'');
          const iguais=new Set(g.filter(x=>x.tipo==='fatura').map(chave));
          for(const x of rows('movs'))if(x.tipo==='fatura'&&!daCopia.has(x.id)&&iguais.has(chave(x)))velhos.push(x.id)}}
      for(const id of new Set(velhos))await del('movs',id);
      let cfgOk=true;
      if(lido.config){const b=lido.config,txt=a=>Array.isArray(a)?a.filter(x=>typeof x==='string'&&x.trim()):[];
        const obj=(o,ok)=>{const r={};if(o&&typeof o==='object'&&!Array.isArray(o))for(const[k,v]of Object.entries(o))if(ok(v))r[k]=v;return r};
        cfgOk=await saveConfig(f=>{const o=Object.assign({},f);
          for(const k of Object.keys(CFG_LABELS)){const l=txt(b[k]).filter(x=>k!=='cartoes'||norm(x)!=='credito');
            /* nomes de fábrica "Pessoa 1", "Pessoa 2" num aparelho novo: ficam só os da cópia; as outras listas são somadas */
            const atual=k==='pessoas'&&JSON.stringify(f[k])===JSON.stringify(DEF[k])&&!rows('entradas').concat(rows('gastos'),rows('contas')).some(x=>DEF.pessoas.includes(x.quem))?[]:f[k]||[];if(l.length)o[k]=[...new Set([].concat(atual,l))]}
          o.orcamentos=Object.assign({},obj(b.orcamentos,v=>numOk(v)&&v>0),f.orcamentos||{});
          {const lim=t=>t.replace(/\s+/g,' ').trim(),tem=new Set((f.regrasCat||[]).map(r=>r&&norm(lim(String(r.t||'')))));o.regrasCat=(f.regrasCat||[]).concat((Array.isArray(b.regrasCat)?b.regrasCat:[]).filter(r=>r&&typeof r.t==='string'&&lim(r.t)&&lim(r.t).length<=40&&typeof r.c==='string'&&r.c.trim()&&!tem.has(norm(lim(r.t)))&&(tem.add(norm(lim(r.t))),true)).map(r=>({t:lim(r.t),c:r.c.trim()}))).slice(0,200)}
          o.usuarios=Object.assign({},obj(b.usuarios,v=>typeof v==='string'&&v.trim()),f.usuarios||{});
          o.fechamento=Object.assign({},obj(b.fechamento,v=>Number.isInteger(v)&&v>=1&&v<=31),f.fechamento||{});
          o.vencCartao=Object.assign({},obj(b.vencCartao,v=>Number.isInteger(v)&&v>=1&&v<=31),f.vencCartao||{});
          o.limiteCartao=Object.assign({},obj(b.limiteCartao,v=>numOk(v)&&v>0),f.limiteCartao||{});
          /* locais do dinheiro: entram os que ainda não existem aqui (os atuais ficam como estão) */
          {const tem=new Set((f.locais||[]).map(x=>x&&x.id));
            const novos=(Array.isArray(b.locais)?b.locais:[]).filter(x=>x&&typeof x==='object'&&typeof x.id==='string'&&x.id&&x.id.length<=64&&!tem.has(x.id)
              &&typeof x.nome==='string'&&x.nome.trim()&&(x.inicial==null||numOk(x.inicial))&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x.desde||'')
              &&anoDe(x.desde)>=anoDe(S.mesHoje)-10&&anoDe(x.desde)<=anoDe(S.mesHoje)+1&&!troca[x.id]
              &&!(f.locais||[]).some(l=>l&&norm(l.nome)===norm(x.nome)&&(l.dono||'')===(typeof x.dono==='string'?x.dono:''))&&!!tem.add(x.id))
              .map(x=>({id:x.id,nome:cortar(x.nome.trim(),40),tipo:TIPOS_LOCAL.some(t=>t[0]===x.tipo)?x.tipo:'outro',dono:typeof x.dono==='string'?cortar(x.dono,40):'',inicial:x.inicial||0,desde:x.desde}));
            if(novos.length)o.locais=(f.locais||[]).concat(novos)}
          if(!divSalva&&['metade','proporcional','nao'].includes(b.divisao)&&b.divisaoEscolhida===true){o.divisao=b.divisao;o.divisaoEscolhida=true}return o})}
      toast('Cópia restaurada: '+n+(n===1?' lançamento.':' lançamentos.')+(maisNovos?' '+maisNovos+(maisNovos===1?' ficou como estava aqui porque foi alterado depois da cópia.':' ficaram como estavam aqui porque foram alterados depois da cópia.'):'')+(pulados?' '+pulados+(pulados===1?' ignorado porque o código já é':' ignorados porque o código já é')+' de outro tipo de lançamento.':'')+(mesmoLocal?' '+mesmoLocal+(mesmoLocal===1?' transferência ignorada: os dois locais dela':' transferências ignoradas: os dois locais delas')+' são o mesmo local daqui.':'')+(cfgOk?'':' As listas de Ajustes não foram salvas; restaure de novo para tentar.'));
      lido=null;backupPend=null;confirmar.hidden=true;msg.textContent='';arq.value='';
    }catch(e){if(!(e&&e.shown))toast('A restauração parou no meio. Pode repetir: nada fica duplicado.')}
    finally{confirmar.disabled=false;backupOcupado=false;schedule()}}},'Restaurar agora');
  const preparar=txt=>{lido=null;backupPend=null;confirmar.hidden=true;
    try{lido=lerBackup(txt);
      const partes=COLS.filter(c=>lido.grupos[c]).map(c=>lido.grupos[c].length+' '+NOMES_COL[c][lido.grupos[c].length===1?0:1]);
      msg.textContent='Encontrado: '+(partes.length?partes.join(', ')+(lido.config?' e as listas de Ajustes':''):lido.config?'só as listas de Ajustes':'nada para restaurar')+'.'+(lido.ignorados?' '+lido.ignorados+(lido.ignorados===1?' registro inválido ou repetido será ignorado.':' registros inválidos ou repetidos serão ignorados.'):'')+
        ' Lançamentos que já existem são atualizados com a versão da cópia, a não ser que tenham sido alterados aqui depois dela; nada é duplicado nem apagado.';
      confirmar.hidden=false;backupPend={lido,texto:msg.textContent}}catch(e){msg.textContent=e.message}};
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
  const c=cfg(),out=[];
  /* sem os ajustes do banco, não mostrar as listas de fábrica como se fossem as reais */
  const falta=faltando(['config']);
  if(falta.length){out.push(aguardando(falta,'os ajustes'),cardTema());if(S.mode==='cloud')out.push(h('div',{class:'card-pe'},h('button',{type:'button',class:'btn small',onclick:sairDaConta},'Sair da conta')));return out}
  if(S.email)out.push(cardUsuario());
  out.push(cardLocaisCfg());
  out.push(h('div',{class:'cfg'},Object.keys(CFG_LABELS).map(k=>{
    const inp=h('input',{type:'text',id:'cfg-'+k,placeholder:'Novo item',maxLength:40,'aria-label':'Novo item em '+CFG_LABELS[k][0]});
    const add=()=>{const v=inp.value.trim();if(!v)return;if(c[k].some(x=>norm(x)===norm(v))){toast('Esse item já existe.');return}
      if(k==='cartoes'&&norm(v)==='credito'){toast('"Crédito" é o nome usado para compras sem cartão definido. Use o nome do banco ou do cartão, como "Nubank".');return}inp.value='';
      saveConfig(f=>f[k].some(x=>norm(x)===norm(v))?null:Object.assign({},f,{[k]:f[k].concat(v)}))};
    return cardDobra('cfg-'+k,false,CFG_LABELS[k][0],c[k].length+(c[k].length===1?' item':' itens'),null,CFG_LABELS[k][1]&&h('p',{class:'note',style:'margin-bottom:8px'},CFG_LABELS[k][1]),
      h('div',{class:'tags'},c[k].length?c[k].map(x=>h('span',{class:'tag'},x,h('button',{type:'button','aria-label':'Remover '+x,onclick:()=>{if(k!=='cartoes'&&c[k].length<=1){toast('Mantenha pelo menos um item.');return}
        saveConfig(f=>{if(k!=='cartoes'&&f[k].filter(z=>z!==x).length<1){toast('Mantenha pelo menos um item.');return null}return Object.assign({},f,{[k]:f[k].filter(z=>z!==x)})})}},'×'))):h('span',{class:'note'},'Nenhum item.')),
      h('form',{class:'addline',onsubmit(ev){ev.preventDefault();add()}},inp,h('button',{class:'btn',type:'submit'},'Adicionar')))})));
  out.push(cardFechamento(c));
  out.push(cardDivisao(c));
  out.push(cardTema());
  out.push(cardOrcamento(c));out.push(cardRegras(c));
  out.push(cardBackup());
  out.push(h('p',{class:'note'},'Remover um item de uma lista não altera os lançamentos já feitos com ele.'));
  return out;
}

/* ---------- importar extrato do banco ou do cartão (CSV ou OFX) ---------- */
/* lê "05/12/2026", "05/12/26", "2026-12-05", "05-12-2026" */
function lerDataExtrato(t){t=String(t||'').trim();let m=t.match(/^(\d{4})-(\d\d)-(\d\d)/);if(m){const d=m[1]+'-'+m[2]+'-'+m[3];return dataReal(d)?d:null}
  m=t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);if(!m)return null;const y=m[3].length===2?'20'+m[3]:m[3];
  const d=y+'-'+pad(m[2])+'-'+pad(m[1]);return dataReal(d)?d:null}
function lerValorExtrato(t){t=String(t||'').replace(/[R$\s]/g,'').replace(/[\u2212\u2013]/g,'-');let neg=false;
  const dc=t.match(/([DC])$/i);if(dc){t=t.slice(0,-1);if(dc[1].toUpperCase()==='D')neg=true}
  t=t.replace(/^\+/,'');
  if(/^\(.*\)$/.test(t)){neg=true;t=t.slice(1,-1)}if(/^-/.test(t)){neg=!neg;t=t.slice(1)}if(/-$/.test(t)){neg=!neg;t=t.slice(0,-1)}
  const v=parseMoney(t);return v==null?null:(neg?-v:v)}
function dividirLinha(l,sep){const out=[];let cur='',q=false;
  for(let i=0;i<l.length;i++){const ch=l[i];if(q){if(ch==='"'){if(l[i+1]==='"'){cur+='"';i++}else q=false}else cur+=ch}
    else if(ch==='"'&&cur.trim()==='')q=true;else if(ch===sep){out.push(cur);cur=''}else cur+=ch}
  out.push(cur);return out.map(x=>x.trim())}
/* ---------- leitura comum a OFX, CSV e PDF ---------- */
const MESES_ABR=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
/* linha que não é lançamento: saldos, totais, limites, cabeçalhos */
const LINHA_RESUMO=/^(saldo\b|s a l d o\b|sdo cta|total (desta|da|de|do|dos|das|geral|a pagar|para|parcial|nacional|internacional)\b|subtotal|sub-total|limite (de|do|disponivel|total)\b|lancamentos (nacionais|internacionais|atuais|futuros)$|pagamento minimo|valor minimo|melhor dia|vencimento\b|fechamento\b|(data|descricao|historico|lancamentos?|valor|total)$|limite\b)|\bsaldo (anterior|do dia|final)\b|total (desta|da) fatura/;
/* CSV e OFX: só as linhas de saldo que alguns bancos põem no meio dos lançamentos */
const LINHA_SALDO=/^(saldo (anterior|do dia|final|atual|total|disponivel|em conta)|sdo cta|saldo|s a l d o)\b/;
/* data sem ano ("05/12", "05 dez"): o ano vem da data de referência do arquivo (vencimento ou a data mais recente);
   uma data que ficaria mais de 10 dias depois da referência é do ano anterior */
function dataComAno(d,m,y,ref,folga){if(!(d>=1&&d<=31&&m>=1&&m<=12))return null;
  if(y){const s=y+'-'+pad(m)+'-'+pad(d);return dataReal(s)?s:null}
  const ry=Number(ref.slice(0,4));let s=ry+'-'+pad(m)+'-'+pad(d);if(s>addDias(ref,folga==null?10:folga))s=(ry-1)+'-'+pad(m)+'-'+pad(d);return dataReal(s)?s:null}
/* data no começo do texto: "05/12/2026", "05/12/26", "05/12", "05 DEZ", "05 de dezembro de 2026" */
function dataNoInicio(t){t=String(t||'').trim();let m=t.match(/^(\d{4})-(\d\d)-(\d\d)(?=\s|$|T)/);if(m)return{d:+m[3],m:+m[2],y:+m[1],len:m[0].length};
  m=t.match(/^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{4}|\d{2}))?(?=\s|$)/);if(m)return{d:+m[1],m:+m[2],y:m[3]?(m[3].length===2?2000+Number(m[3]):+m[3]):null,len:m[0].length};
  const n=norm(t);m=n.match(/^(\d{1,2})\s?(?:de\s)?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\.?(?![a-z])(?:\s?(?:de\s)?(\d{4}))?(?=\s|$|\/)/);
  if(m)return{d:+m[1],m:MESES_ABR.indexOf(m[2].slice(0,3))+1,y:m[3]?+m[3]:null,len:m[0].length};return null}
/* valores em reais no texto, com a posição: "1.234,56", "-1.234,56", "1.234,56-", "1.234,56 D", "R$ 10,00"; dólar fica de fora */
const RE_VALOR=/(^|[\s(:])([-+\u2212]\s?)?(R\$\s?)?(\d{1,3}(?:\.\d{3})+|\d+),(\d\d)(?:\s?([-\u2212DC])(?![A-Za-z\d]))?(?=$|[\s)*])/g;
function valoresNoTexto(t){const out=[];t=String(t||'');RE_VALOR.lastIndex=0;let m;
  while((m=RE_VALOR.exec(t))){const ini=m.index+m[1].length,num=ini+(m[2]||'').length+(m[3]||'').length;
    if(/(US\$|U\$|USD|\$)\s?$/i.test(t.slice(Math.max(0,num-5),num))&&!m[3])continue;
    const s=m[6]||'',neg=/[-\u2212]/.test(m[2]||'')!==(s==='-'||s==='\u2212'||s==='D');
    const par=t[ini-1]==='('&&t[RE_VALOR.lastIndex]===')',v=Number(m[4].replace(/\./g,'')+'.'+m[5]);out.push({v:neg!==par?-v:v,ini,fim:RE_VALOR.lastIndex,dc:s==='D'||s==='C'})}
  return out}
/* parcela no fim da descrição: "LOJA 03/10", "LOJA PARC 3/10", "LOJA PARCELA 3 DE 10" */
function parcelaNaDesc(desc){const m=norm(desc).match(/(?:parc(?:ela)?\.?\s*)?\b(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\s*$/);
  if(!m)return null;const n=+m[1],t=+m[2];return n>=1&&t>=2&&n<=t&&t<=48?{parcela:n,parcelas:t}:null}
/* tipo do documento pelo texto: fatura de cartão, cartão de benefício ou extrato de conta */
/* tipo do documento pelo cabeçalho (o texto antes dos lançamentos; nunca pelas descrições das compras) */
function tipoPeloTexto(n){
  if(/total (desta|da) fatura|valor (total )?(desta|da) fatura|vencimento da fatura|pagamento minimo|melhor dia (de|para) compra|limite (de credito|do cartao)|fatura (do|de) cartao de credito|fatura (paga|fechada|aberta|atual)\b|voce pagou/.test(n))return'fatura';
  if(/\b(alelo|pluxee|sodexo|swile)\b|ticket (alimentacao|refeicao)|\bvr (beneficios|refeicao|alimentacao)|\bcaju beneficios|flash beneficios|vale[- ]?(alimentacao|refeicao)|cartao (alimentacao|refeicao|beneficio)/.test(n))return'beneficio';
  return'conta'}
function lerOFX(t){const itens=[];
  for(const b of t.split(/<STMTTRN>/i).slice(1)){const tag=n=>{const m=b.match(new RegExp('<'+n+'>\\s*([^<\\r\\n]*)','i'));return m?m[1].trim():''};
    const dt=tag('DTPOSTED'),bruto=tag('TRNAMT'),v=/^[-+]?\d+([.,]\d+)?$/.test(bruto)?Number(bruto.replace(',','.')):(lerValorExtrato(bruto)||NaN);if(!/^\d{8}/.test(dt)||!isFinite(v)||!v)continue;
    const data=dt.slice(0,4)+'-'+dt.slice(4,6)+'-'+dt.slice(6,8);if(!dataReal(data))continue;
    let desc=(tag('MEMO')||tag('NAME')||'Sem descrição').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&apos;|&#39;/gi,"'").replace(/\s+/g,' ').trim(),dia=data;
    /* Itaú: o nome cortado com a data da operação no fim ("PIX TRANSF ARENA B27 11"); o OFX traz a data de compensação
       (o Pix de sábado entra na segunda). Vale a data da operação, como no extrato em PDF, e a descrição fica igual todo mês */
    const md=desc.match(/^(.*[^\d\s])\s?(\d{2}) (\d{2})$/)||desc.match(/^(.*\S)\s(\d{2}) (\d{2})$/);if(md&&/^(pix|ted|doc|pay|compra|rshop|sispag|int pag|pag)\b/.test(norm(desc))&&!/\b(parc|parcela|prest|prestacao)$/.test(norm(md[1]))){const dd=dataComAno(+md[2],+md[3],null,data,0);if(dd&&dd<=data&&dd>=addDias(data,-7)){desc=md[1].trim();dia=dd}}
    itens.push({data:dia,valor:v,desc:desc||'Sem descrição',ref:tag('FITID')})}
  /* OFX: valor negativo é saída, tanto em conta quanto em cartão */
  const fora=itens.filter(x=>!LINHA_SALDO.test(norm(x.desc)));
  if(!fora.length)throw new Error('Não encontrei lançamentos neste arquivo OFX.');
  const cartao=/<CCSTMTRS>|<CREDITCARDMSGSRSV1>|<CCACCTFROM>/i.test(t);
  return{itens:fora,sinal:'negativo',tipo:cartao?'fatura':'conta',formato:'OFX'}}
/* linhas do CSV: a quebra de linha dentro de um campo entre aspas vira espaço */
function linhasCSV(t){const out=[];let cur='',q=false;
  for(let i=0;i<t.length;i++){const ch=t[i],ant=cur.slice(-1);
    if(ch==='"'){if(!q){if(cur===''||ant===';'||ant===','||ant==='\t')q=true}else if(t[i+1]==='"'){cur+='""';i++;continue}else q=false}
    if((ch==='\n'||ch==='\r')&&!q){if(ch==='\r'&&t[i+1]==='\n')i++;out.push(cur);cur=''}else cur+=(ch==='\n'||ch==='\r')?' ':ch}
  out.push(cur);
  /* aspas que não fecham: divide só pelas quebras de linha, como um CSV simples */
  return q?t.split(/\r?\n/):out}
function lerCSV(t){
  const linhas=linhasCSV(t.replace(/^\uFEFF/,'')).filter(l=>l.trim());if(linhas.length<2)throw new Error('O arquivo não tem lançamentos.');
  let hi=-1,sep=';',col=null;
  for(let i=0;i<Math.min(15,linhas.length)&&hi<0;i++)for(const sp of[';',',','\t']){const c=dividirLinha(linhas[i],sp).map(norm);if(c.length<2)continue;
    const di=c.findIndex(x=>/^(data|date|dt)\b/.test(x)&&!/^data (de |do |da )?(vencimento|fechamento|pagamento|emissao)/.test(x)),eValor=x=>/(valor|amount|value|quantia)/.test(x)&&!/(us\$|usd|dolar|saldo)/.test(x);
    const vi=c.findIndex(x=>eValor(x)&&/(r\$|brl|real)/.test(x))>=0?c.findIndex(x=>eValor(x)&&/(r\$|brl|real)/.test(x)):c.findIndex(eValor);
    /* colunas separadas de entrada e saída (crédito/débito) */
    const ci=c.findIndex(x=>/^(credito|creditos|entrada|entradas|deposito)s?\b/.test(x)&&!/saldo/.test(x)),bi=c.findIndex(x=>/^(debito|debitos|saida|saidas|retirada)s?\b/.test(x)&&!/saldo/.test(x));
    if(di>=0&&(vi>=0||ci>=0&&bi>=0)){const pri=[/descri/,/(title|titulo|estabelecimento)/,/(historico|memo|detalhe|lancamento|identificador)/];let ti=-1;
      for(const re of pri){ti=c.findIndex((x,j)=>j!==di&&j!==vi&&j!==ci&&j!==bi&&re.test(x));if(ti>=0)break}
      /* Itaú (e o Excel ao converter o PDF): "Lançamentos" (PIX ENVIADO) e "Descrição" (o nome) em colunas separadas: junta as duas */
      const t2=ti<0?-1:c.findIndex((x,j)=>j!==ti&&j!==di&&j!==vi&&j!==ci&&j!==bi&&/^(lancamentos?|historico|detalhes?)$/.test(x.trim()));
      const t3=c.findIndex((x,j)=>j!==ti&&j!==t2&&/^(parcelas?|parcelamento)$/.test(x.trim())),
        pi=c.findIndex((x,j)=>j!==ti&&j!==t2&&j!==di&&/^(nome|portador|nome do (portador|titular)|nome (no|do) cartao|titular do cartao)$/.test(x.trim()));
      /* coluna que diz se a linha é débito ou crédito ("D/C", "Tipo"), com o valor sempre positivo */
      const dci=vi>=0?c.findIndex((x,j)=>j!==di&&j!==vi&&j!==ti&&/^(d\/c|c\/d|dc|deb_cred|deb\/cred|debito\/credito|credito\/debito|natureza|tipo|tipo (de |da |do )?(lancamento|transacao|movimentacao|operacao))$/.test(x.trim())):-1;
      hi=i;sep=sp;col={d:di,v:vi,t:ti,t2,t3,p:pi,pn:pi>=0?c[pi].trim():'',c:vi<0?ci:-1,b:vi<0?bi:-1,dc:dci,dcn:dci>=0?c[dci].trim():''};break}}
  /* sem cabeçalho (ex.: data;descrição;valor): acha as colunas pelo conteúdo */
  if(hi<0)for(const sp of[';',',','\t']){const amostra=linhas.slice(0,20).map(l=>dividirLinha(l,sp));const n=amostra[0].length;if(n<3)continue;
    const di=[...Array(n).keys()].find(j=>amostra.every(c=>dataNoInicio(c[j])));if(di==null)continue;
    const vi=[...Array(n).keys()].reverse().find(j=>j!==di&&amostra.every(c=>c[j]===''||lerValorExtrato(c[j])!=null)&&amostra.some(c=>/\d/.test(c[j]||'')));if(vi==null)continue;
    const ti=[...Array(n).keys()].filter(j=>j!==di&&j!==vi).sort((a,b)=>sum(amostra,c=>(c[b]||'').length)-sum(amostra,c=>(c[a]||'').length))[0];
    hi=-1;sep=sp;col={d:di,v:vi,t:ti==null?-1:ti,t2:-1,t3:-1,p:-1,c:-1,b:-1,dc:-1};break}
  if(!col)throw new Error('Não encontrei as colunas de data e de valor. O arquivo precisa ter um cabeçalho com "Data" e "Valor".');
  const corpo=linhas.slice(hi+1).map(l=>dividirLinha(l,sep));
  /* datas sem ano: o ano vem da data completa mais recente do arquivo (ou de hoje) */
  const completas=corpo.map(c=>lerDataExtrato(c[col.d])).filter(Boolean).sort(),ref=completas.length?completas[completas.length-1]:hoje();
  const itens=[];
  /* a coluna D/C só vale se quase todas as linhas dizem débito ou crédito */
  const eDeb=q=>/^(d|deb|debito|saida|despesa)$/.test(norm(q||'').replace(/[^a-z]/g,'')),eCre=q=>/^(c|cred|credito|entrada|receita)$/.test(norm(q||'').replace(/[^a-z]/g,''));
  if(col.dc>=0){const com=corpo.filter(c=>dataNoInicio(c[col.d])),n=com.filter(c=>eDeb(c[col.dc])||eCre(c[col.dc])).length;if(!com.length||n<com.length*0.8)col.dc=-1;
    /* coluna chamada só "Tipo" com "Débito"/"Crédito" pode ser a função do cartão (compra no débito ou no crédito): não muda o sinal */
    else if(col.dcn==='tipo'&&com.some(c=>/^(deb|debito|cred|credito)$/.test(norm(c[col.dc]||'').replace(/[^a-z]/g,'')))&&!com.some(c=>DE_CONTA.test(norm(c.join(' ')))))col.dc=-1}
  for(const c of corpo){const dn=dataNoInicio(c[col.d]),data=dn&&dataComAno(dn.d,dn.m,dn.y,ref);
    let valor;if(col.v>=0){valor=lerValorExtrato(c[col.v]);if(valor!=null&&col.dc>=0)valor=eDeb(c[col.dc])?-Math.abs(valor):eCre(c[col.dc])?Math.abs(valor):valor}else{const cr=lerValorExtrato(c[col.c])||0,db=lerValorExtrato(c[col.b])||0;valor=Math.abs(cr)-Math.abs(db)}
    const desc=(col.t2>=0&&col.t2>col.t?[c[col.t],c[col.t2]]:[col.t2>=0?c[col.t2]:'',col.t>=0?c[col.t]:'']).concat(col.t3>=0&&!/^(unica|a vista|avista|-+|1\/1|01\/01)$/.test(norm(c[col.t3]||'').trim())?[c[col.t3]]:[]).map(q=>(q||'').replace(/\s+/g,' ').trim()).filter(Boolean).join(' ')||'Sem descrição';
    if(!data||valor==null||!valor||[col.t2>=0?c[col.t2]:'',desc].some(q=>LINHA_SALDO.test(norm(q||'').trim())))continue;itens.push(Object.assign({data,valor,desc,ref:''},col.p>=0&&(c[col.p]||'').trim()?{pessoa:c[col.p].trim()}:{}))}
  if(!itens.length)throw new Error('Não encontrei lançamentos com data e valor neste arquivo.');
  /* fatura de cartão costuma trazer as compras positivas; extrato de conta traz as saídas negativas */
  const pos=itens.filter(x=>x.valor>0).length,todo=norm(linhas.slice(0,Math.max(hi,0)).join('\n'));
  /* sem cabeçalho de fatura, só é fatura se quase tudo vem positivo (compras) e o arquivo não separa crédito e débito */
  /* antes da tabela: "Vencimento" e "Valor"/"Total" com o dado na linha de baixo, na mesma coluna (planilha da fatura do Itaú) */
  let vencCab=null,totCab=null;const cab=linhas.slice(0,Math.max(hi,0)).map(l=>dividirLinha(l,sep));
  for(let i=0;i+1<cab.length;i++)cab[i].forEach((x,j)=>{const nx=norm(x).trim(),y=cab[i+1][j]||'';
    if(/^(data de )?vencimento$/.test(nx)&&!vencCab){const d=lerDataExtrato(y);if(d)vencCab=d}
    if(/^(valor|total)( (total|da fatura|desta fatura))?$/.test(nx)&&totCab==null){const v=lerValorExtrato(y);if(v!=null&&v)totCab=Math.abs(v)}});
  return Object.assign(fecharCSV(itens,todo,{venc:vencCab,tot:totCab,cd:col.c>=0||col.dc>=0,fat:col.t3>=0||(col.p>=0&&!/^nome$/.test(col.pn))}),{formato:'CSV'})}
/* sinal das compras numa fatura: pagamentos, estornos e créditos não votam (uma fatura com 1 compra e 2 pagamentos continua com a compra
   do lado certo); se o arquivo traz o total, vale o sinal que faz a soma bater com ele. No empate, compra positiva */
/* descrições que só aparecem em extrato de conta */
const DE_CONTA=/\bpix (recebido|enviado|transf|qrs)|\bted\b|\btransferencia (recebida|enviada)|\bsaque\b|\brend(imento)? pago|\bsalario\b/;
const LINHA_PAG=/\b(pagamento|pagto|pgto|credito|desconto|cashback)\b|estorno|devoluc/;
function sinalFatura(itens,alvo){const comp=itens.filter(x=>!LINHA_PAG.test(norm(x.desc)));
  if(alvo){const a=Math.round(Math.abs(alvo)*100);for(const L of[comp,itens]){const t=Math.round(sum(L,x=>x.valor)*100);if(t===a)return'positivo';if(-t===a)return'negativo'}}
  const L=comp.length?comp:itens,pos=L.filter(x=>x.valor>0).length;return pos>=L.length-pos?'positivo':'negativo'}
/* tipo e sinal do CSV (ou das abas juntas de uma planilha) */
function fecharCSV(itens,todo,cab){
  const tt=tipoPeloTexto(todo),semPag=itens.filter(x=>!/^(pagamento|pagto|pgto)\b|pagamento recebido|estorno/.test(norm(x.desc))),posSP=semPag.filter(x=>x.valor>0).length,
    deConta=itens.some(x=>DE_CONTA.test(norm(x.desc))),
    /* quadro com o vencimento, ou coluna de parcela ou de portador: é fatura mesmo com poucas compras */
    tipo=tt!=='conta'?tt:cab.cd||deConta?'conta':cab.venc||cab.fat||(semPag.length&&posSP>=semPag.length*0.8)?'fatura':'conta';
  return{itens,sinal:cab.cd?'negativo':tipo==='fatura'?sinalFatura(itens,cab.tot):'negativo',tipo,venc:tipo==='fatura'?cab.venc:null,totais:tipo==='fatura'&&cab.tot!=null?{fatura:cab.tot}:{},textoCartao:todo,cab}}
/* ---------- planilha Excel (.xlsx): lida aqui mesmo (um .xlsx é um zip de XML), vira CSV e segue o caminho do CSV ---------- */
async function unzipArquivos(buf,quer){
  const u=new Uint8Array(buf),dv=new DataView(buf);let e=-1;
  for(let i=u.length-22;i>=Math.max(0,u.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break}
  if(e<0)throw new Error('zip');
  const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const out={},dec=new TextDecoder('utf-8');
  for(let k=0;k<n;k++){if(dv.getUint32(p,true)!==0x02014b50)break;
    const met=dv.getUint16(p+10,true),tam=dv.getUint32(p+20,true),ln=dv.getUint16(p+28,true),le=dv.getUint16(p+30,true),lc=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
    const nome=dec.decode(u.subarray(p+46,p+46+ln));p+=46+ln+le+lc;if(!quer(nome))continue;
    const ini=off+30+dv.getUint16(off+26,true)+dv.getUint16(off+28,true),dados=u.subarray(ini,ini+tam);
    if(met===0)out[nome]=dec.decode(dados);
    else if(met===8){if(typeof DecompressionStream==='undefined')throw new Error('semzip');
      out[nome]=await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()}}
  return out}
const xmlTexto=s=>s.replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi,(_,d)=>String.fromCodePoint(parseInt(d,16))).replace(/&amp;/g,'&').replace(/_x([0-9A-F]{4})_/gi,(_,d)=>String.fromCharCode(parseInt(d,16)));
/* uma aba da planilha em texto CSV (separador ;) */
function abaCSV(folha,textos,ehData,d1904){
  const col=r=>{let n=0;for(const ch of r.replace(/\d+$/,''))n=n*26+ch.charCodeAt(0)-64;return n-1};
  const linhas=[];
  for(const m of folha.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)){const lin=[];
    for(const c of m[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){const at=c[1],corpo=c[2]||'',ref=(at.match(/\br="([A-Z]+\d+)"/)||[])[1],t=(at.match(/\bt="(\w+)"/)||[])[1],s=+((at.match(/\bs="(\d+)"/)||[])[1]||0);
      const v=(corpo.match(/<v>([\s\S]*?)<\/v>/)||[])[1];let val='';
      if(t==='s')val=v!=null?textos[+v]||'':'';else if(t==='inlineStr')val=[...corpo.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(q=>xmlTexto(q[1])).join('');
      else if(t==='str'||t==='e')val=v!=null?xmlTexto(v):'';else if(t==='b')val=v==='1'?'VERDADEIRO':'FALSO';
      else if(v!=null&&v!==''){const num=Number(v);
        if(isFinite(num)&&ehData(s)&&num>(d1904?18000:20000)&&num<80000){const d=new Date(Math.round((num+(d1904?1462:0)-25569)*86400000));val=pad(d.getUTCDate())+'/'+pad(d.getUTCMonth()+1)+'/'+d.getUTCFullYear()}
        else if(isFinite(num))val=Number.isInteger(num)?String(num):(Math.round(num*100+Math.sign(num)*1e-6)/100).toFixed(2).replace('.',',');else val=v}
      const k=ref?col(ref):lin.length;lin[k]=val.replace(/\s+/g,' ').trim()}
    for(let k=0;k<lin.length;k++)if(lin[k]==null)lin[k]='';
    if(lin.some(x=>x))linhas.push(lin)}
  if(!linhas.length)return'';
  const n=Math.max(...linhas.map(l=>l.length)),q=x=>/[;"\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x;
  return linhas.map(l=>{const a=l.slice();while(a.length<n)a.push('');return a.map(q).join(';')}).join('\n')}
async function lerXLSX(buf){
  let z;try{z=await unzipArquivos(buf,n=>/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/.test(n))}
  catch(e){throw new Error(e&&e.message==='semzip'?'Este aparelho não consegue abrir planilhas do Excel. Atualize o sistema ou salve a planilha como CSV.':'Não foi possível abrir esta planilha. Salve como CSV e tente de novo.')}
  /* tira o prefixo de namespace das tags (<x:row> de alguns programas) */
  for(const k in z)z[k]=z[k].replace(/<(\/?)[A-Za-z_][\w.-]*:(?=[A-Za-z_])/g,'<$1');
  const wb=z['xl/workbook.xml']||'',rels=z['xl/_rels/workbook.xml.rels']||'',d1904=/<workbookPr\b[^>]*date1904="(1|true)"/.test(wb);
  /* abas na ordem da planilha (as ocultas ficam de fora) */
  const alvos=[];for(const sh of wb.matchAll(/<sheet\b[^>]*>/g)){const tag=sh[0];if(/state="(hidden|veryHidden)"/.test(tag))continue;const id=(tag.match(/\br:id="([^"]+)"/)||[])[1];if(!id)continue;
    const rl=[...rels.matchAll(/<Relationship\b[^>]*>/g)].map(x=>x[0]).find(x=>x.includes('Id="'+id+'"'));const tg=rl&&(rl.match(/Target="([^"]+)"/)||[])[1];
    if(tg){const t=tg.replace(/^\//,'');alvos.push(t.startsWith('xl/')?t:'xl/'+t)}}
  const folhas=(alvos.length?alvos:Object.keys(z).filter(k=>/^xl\/worksheets\//.test(k)).sort()).map(k=>z[k]).filter(Boolean);
  if(!folhas.length)throw new Error('Não encontrei nenhuma aba nesta planilha.');
  const textos=[...(z['xl/sharedStrings.xml']||'').matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m=>[...(m[1]||'').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(t=>xmlTexto(t[1])).join(''));
  /* formatos de data (para os números que são datas) */
  const st=z['xl/styles.xml']||'',fmt={};for(const m of st.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g))fmt[m[1]]=xmlTexto(m[2]);
  const xfs=((st.match(/<cellXfs\b[\s\S]*?<\/cellXfs>/)||[''])[0].match(/<xf\b[^>]*>/g)||[]).map(x=>{const m=x.match(/numFmtId="(\d+)"/);return m?+m[1]:0});
  const ehData=s=>{const id=xfs[s];if(id==null)return false;if((id>=14&&id<=22)||(id>=45&&id<=47))return true;const c=fmt[id];return!!c&&/[dy]/i.test(c.replace(/\[[^\]]*\]|"[^"]*"|\\.|_.|\*./g,''))};
  const abas=[];let erro=null;
  for(const f of folhas){const csv=abaCSV(f,textos,ehData,d1904);if(!csv)continue;try{const r=lerCSV(csv);if(r.itens.length)abas.push(r)}catch(e){erro=erro||e}}
  if(!abas.length){if(erro)throw erro;throw new Error('A planilha não tem lançamentos.')}
  /* o Excel, ao converter um PDF, repete páginas em abas diferentes: a aba contida noutra maior é ignorada; a que repete a maior parte
     entra só com o que falta; a que tem poucas linhas em comum (outra página, outro cartão) entra inteira */
  const chave=x=>x.data+'|'+cents(x.valor)+'|'+norm(x.desc),cont={},itens=[];let usadas=0;
  for(const r of abas.slice().sort((a,b)=>b.itens.length-a.itens.length)){
    const aqui={};for(const x of r.itens){const k=chave(x);aqui[k]=(aqui[k]||0)+1}
    let comuns=0;for(const k in aqui)comuns+=Math.min(aqui[k],cont[k]||0);
    /* aba inteira repetida (3 linhas ou mais): fica de fora */
    if(comuns>=3&&comuns>=r.itens.length)continue;usadas++;
    /* repete a maior parte de outra aba: as linhas repetidas saem. Poucas linhas iguais podem ser repetição (o Excel põe a mesma página
       em duas abas) ou lançamentos de verdade (duas corridas iguais no mesmo dia, a mesma compra em dois cartões): entram marcadas,
       e a conferência mostra "repetido em outra aba" já em "Não lançar", para a pessoa decidir */
    const larga=comuns>=3&&comuns*2>=r.itens.length,vis={};
    for(const x of r.itens){const k=chave(x);vis[k]=(vis[k]||0)+1;const rep=vis[k]<=(cont[k]||0);if(rep&&larga)continue;itens.push(rep?Object.assign({},x,{rep:true}):x)}
    for(const k in aqui)cont[k]=Math.max(cont[k]||0,aqui[k])}
  const ach=c=>(abas.find(a=>a.cab[c]!=null)||{cab:{}}).cab[c],
    r=fecharCSV(itens,abas.map(a=>a.textoCartao).join('\n'),{venc:ach('venc')||null,tot:ach('tot'),cd:abas.some(a=>a.cab.cd),fat:abas.some(a=>a.cab.fat)});
  r.formato=usadas>1?'Planilha ('+usadas+' abas)':'Planilha';return r}
function lerExtrato(txt){return /<STMTTRN>/i.test(txt)?lerOFX(txt):lerCSV(txt)}
/* ---------- PDF: o texto vem com a posição de cada pedaço; vira linhas e colunas ---------- */
let pdfjsP=null;
function carregarPdfjs(){
  if(!pdfjsP)pdfjsP=import('./vendor/pdfjs/pdf.min.mjs').then(m=>{m.GlobalWorkerOptions.workerSrc=new URL('vendor/pdfjs/pdf.worker.min.mjs',location.href).href;return m}).catch(e=>{pdfjsP=null;throw e});
  return pdfjsP}
/* linhas do PDF: [{p,y,t,cel:[{x,x2,s}]}]; senha errada ou pedida vira erro com .senha (1 pedida, 2 errada) */
async function linhasPdf(buf,senha){
  let pdfjs;try{pdfjs=await carregarPdfjs()}catch(_){throw new Error('Não foi possível carregar o leitor de PDF. Confira a conexão e tente de novo.')}
  const tarefa=pdfjs.getDocument({data:new Uint8Array(buf),password:senha||undefined,isEvalSupported:false,disableFontFace:true,stopAtErrors:false});
  let doc;try{doc=await tarefa.promise}
  catch(e){tarefa.destroy();if(e&&e.name==='PasswordException'){const x=new Error('senha');x.senha=e.code===2?2:1;throw x}throw new Error('Não foi possível abrir este PDF.')}
  const out=[];
  try{for(let p=1;p<=Math.min(doc.numPages,80);p++){const pg=await doc.getPage(p),tc=await pg.getTextContent();
      const its=tc.items.filter(i=>i.str&&i.str.trim()).map(i=>({x:i.transform[4],y:i.transform[5],w:i.width||0,h:Math.abs(i.transform[3])||i.height||8,s:i.str}));
      out.push(...montarLinhas(its,p));pg.cleanup()}}
  finally{tarefa.destroy()}
  return out}
/* junta pedaços de texto na mesma altura em linhas, e pedaços próximos em células */
function montarLinhas(its,p){
  its=its.slice().sort((a,b)=>b.y-a.y||a.x-b.x);const grupos=[];
  for(const it of its){const g=grupos[grupos.length-1];if(g&&Math.abs(g.y-it.y)<=Math.max(1.5,Math.min(g.h,it.h)*0.4))g.its.push(it);else grupos.push({y:it.y,h:it.h,its:[it]})}
  return grupos.map(g=>{g.its.sort((a,b)=>a.x-b.x);const cel=[];
    for(const it of g.its){const u=cel[cel.length-1],gap=u?it.x-u.x2:0;
      if(u&&gap<=Math.max(it.h,u.h)*0.9){u.s+=(gap>Math.max(it.h,u.h)*0.12&&!/\s$/.test(u.s)&&!/^\s/.test(it.s)?' ':'')+it.s;u.x2=Math.max(u.x2,it.x+it.w)}
      else cel.push({x:it.x,x2:it.x+it.w,s:it.s})}
    for(const c of cel)c.s=c.s.replace(/\s+/g,' ').trim();
    return{p,y:g.y,h:g.h,t:cel.map(c=>c.s).join('   '),cel:cel.filter(c=>c.s)}})}
/* lançamentos a partir das linhas do PDF (função pura: testável sem o leitor de PDF) */
/* fatura em duas colunas. Página com o cabeçalho da tabela repetido lado a lado ("DATA ... VALOR   DATA ... VALOR"): do cabeçalho
   para baixo a página é lida em duas faixas, a esquerda inteira e depois a direita (um título ou um total numa coluna não se mistura
   com a compra que está na mesma altura na outra). Nas outras páginas, a linha que tem outra data depois de um valor vira duas */
function separarColunas(linhas){const out=[],seg=(l,cel,col2)=>{const o={p:l.p,y:l.y,h:l.h,t:cel.map(q=>q.s).join('   '),cel};if(col2)o.col2=true;return o};
  const eData=c=>/^data$/.test(norm(c.s).trim()),porLinha=l=>{let sg=[],temValor=false;
    for(const c of l.cel){if(temValor&&sg.length&&dataNoInicio(c.s)){out.push(seg(l,sg));sg=[];temValor=false}
      sg.push(c);if(valoresNoTexto(c.s).length)temValor=true}
    if(sg.length)out.push(seg(l,sg))};
  const pags=[];for(const l of linhas){const u=pags[pags.length-1];if(u&&u[0].p===l.p)u.push(l);else pags.push([l])}
  const soValores=cs=>cs.every(c=>!/[a-z]/.test(norm(c.s).replace(/us\$|r\$|usd|brl/g,'')));
  for(const L of pags){let hi=-1,sx=0;
    for(let i=0;i<L.length&&hi<0;i++){const ds=L[i].cel.filter(eData),eVal=c=>/valor|r\$/.test(norm(c.s));
      /* cabeçalho repetido: "DATA ... VALOR" duas vezes, um valor em cada faixa ("Data | Data | Histórico | Valor" de extrato não é) */
      if(ds.length>=2&&!valoresNoTexto(L[i].t).length&&L[i].cel.some(c=>c.x>ds[1].x&&eVal(c))&&L[i].cel.some(c=>c.x>ds[0].x&&c.x<ds[1].x-6&&eVal(c))){hi=i;sx=ds[1].x-6}}
    if(hi<0){for(const l of L)porLinha(l);continue}
    for(let i=0;i<hi;i++)porLinha(L[i]);
    const dir=[];for(let i=hi;i<L.length;i++){const e=L[i].cel.filter(c=>c.x<sx),d=L[i].cel.filter(c=>c.x>=sx);
      /* linha de largura inteira (rótulo à esquerda e só o valor à direita: "Total dos lançamentos atuais ... 900,00", tabela de compras internacionais) fica inteira */
      if(e.length&&d.length&&!e.some(c=>valoresNoTexto(c.s).length)&&!dataNoInicio(d[0].s)&&soValores(d)&&!SECAO_FUTURA.test(norm(e.map(c=>c.s).join(' ')))&&!SECAO_ATUAL.test(norm(e.map(c=>c.s).join(' ')))){const o=seg(L[i],L[i].cel);o.larga=true;out.push(o);continue}
      if(e.length)out.push(seg(L[i],e));if(d.length)dir.push(seg(L[i],d,true))}
    out.push(...dir)}
  return out}
/* seções que não são lançamentos desta fatura (parcelas das próximas) e as que voltam a ser */
const SECAO_FUTURA=/^((compras parceladas|parcelas|lancamentos)\s*-?\s*(das |para as |nas )?proximas faturas|lancamentos futuros|proximas faturas|parcelas futuras|demais faturas)/;
const SECAO_ATUAL=/^(lancamentos:?\s*(compras|produtos|nacionais|internacionais|no cartao)|compras e saques|produtos e servicos|outros lancamentos|lancamentos (nacionais|internacionais)|despesas do mes)/;
function lerLinhasExtrato(linhas0,tipoEscolhido){
  const linhas=separarColunas(linhas0);let futura=false,futTit=null;
  /* cabeçalho: o texto antes do primeiro lançamento (data + valor) ou do título da tabela */
  let fimCab=linhas.findIndex(l=>{const n=norm(l.t);return(/^(data|dt)\b/.test(n)&&/\b(valor|saldo|debito|credito|r\$)/.test(n)&&!valoresNoTexto(l.t).length)||(dataNoInicio(l.cel[0]?l.cel[0].s:'')&&valoresNoTexto(l.t).length)});
  if(fimCab<0)fimCab=Math.min(linhas.length,40);
  const cab0=norm(linhas.slice(0,Math.min(fimCab,60)).map(l=>l.t).join('\n')),detectado=tipoPeloTexto(cab0),tipo=tipoEscolhido||detectado;
  const dataBR=/\b(\d{2})\/(\d{2})\/(\d{4})\b/g,isoDe=m=>m[3]+'-'+m[2]+'-'+m[1];
  /* datas completas num texto, com a posição: "10/12/2026", "10 JAN 2027", "10 de janeiro de 2027" */
  const datasEm=t=>{const nt=norm(t),out=[];for(const m of nt.matchAll(dataBR))if(dataReal(isoDe(m)))out.push({iso:isoDe(m),idx:m.index});
    for(const m of nt.matchAll(/\b(\d{1,2})\s?(?:de\s)?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\.?(?![a-z])\s?(?:de\s)?(\d{4})\b/g)){
      const d=m[3]+'-'+pad(MESES_ABR.indexOf(m[2].slice(0,3))+1)+'-'+pad(+m[1]);if(dataReal(d))out.push({iso:d,idx:m.index})}
    return out.sort((a,b)=>a.idx-b.idx)};
  /* vencimento (só fatura): a data depois da palavra "vencimento" na mesma linha; se o rótulo está sozinho (quadro com
     "Fechamento | Vencimento | Total" e as datas na linha de baixo), a data que está na coluna do rótulo */
  let venc=null;
  if(tipo==='fatura')for(let i=0;i<linhas.length&&!venc;i++){const L=linhas[i],n=norm(L.t),k=n.search(/vencimento|\bvence\b|\bvenc\b/);if(k<0)continue;
    const depois=datasEm(L.t).find(q=>q.idx>k);if(depois){venc=depois.iso;break}
    const cr=L.cel.find(c=>/vencimento|\bvence\b|\bvenc\b/.test(norm(c.s)))||L.cel[0],cx=(cr.x+cr.x2)/2;
    for(const l of[linhas[i+1],linhas[i+2]].filter(Boolean)){const cs=l.cel.flatMap(c=>datasEm(c.s).map(q=>({iso:q.iso,dx:Math.abs((c.x+c.x2)/2-cx)})));
      if(cs.length){cs.sort((a,b)=>a.dx-b.dx);venc=cs[0].iso;break}}}
  /* ano das datas sem ano: o vencimento da fatura, ou a data completa mais recente que não esteja muito no futuro */
  const lim=addDias(hoje(),60),completas=[];for(const l of linhas)for(const m of l.t.matchAll(dataBR)){const d=isoDe(m);if(dataReal(d)&&d<=lim)completas.push(d)}
  completas.sort();const ref=venc||completas[completas.length-1]||hoje(),folga=venc?0:10;
  /* colunas pelo cabeçalho (vale para as linhas seguintes, também nas páginas seguintes) */
  let cols=null;const totais={};const itens=[];let curData=null,semSinal=true,temDC=false;
  const papel=s=>{const n=norm(s);return /saldo/.test(n)?'saldo':/(us\$|dolar|usd|u\$)/.test(n)?'usd':/^(debito|debitos|saida|saidas|retirada)s?\b/.test(n)?'debito':/^(credito|creditos|entrada|entradas|deposito)s?\b/.test(n)?'credito':/(valor|r\$|^em reais)/.test(n)?'valor':null};
  /* tab: faixa horizontal da tabela de lançamentos (pelo cabeçalho); o que fica fora dela é outro quadro da página
     (na fatura do Itaú, à direita: encargos, limites e parcelas das próximas faturas) */
  let tab=null,duas=null,esq=null,curCab=false,secSinal=0,pendTot=null,ultLinha=null,ultItem=null;const diarios=[];
  const TIT_RESUMO=/^(resumo|totais|demonstrativo|posicao (consolidada|financeira)|informacoes (complementares|adicionais|gerais))\b/;
  for(const l0 of linhas){const n0=norm(l0.t);
    const cab=l0.cel.map(c=>({c,papel:papel(c.s)})).filter(x=>x.papel);
    /* cabeçalho da tabela: define as colunas e volta a contar depois de uma seção de próximas faturas */
    if(/\b(data|dt)\b/.test(n0)&&cab.length&&!valoresNoTexto(l0.t).length){const x0=Math.min(...l0.cel.map(c=>c.x)),x1=Math.max(...l0.cel.map(c=>c.x2));
      if(tab&&x0>tab.x1&&!l0.col2)continue;/* cabeçalho de outro quadro, todo à direita da tabela */
      /* a segunda coluna da página continua "próximas faturas" se o título dessa seção está nela, acima deste cabeçalho */
      const cs=cab.map(x=>({papel:x.papel,cx:(x.c.x+x.c.x2)/2,x2:x.c.x2}));
      /* na página seguinte (sem cabeçalho) valem as duas colunas juntas, não só a da direita */
      if(!l0.col2)esq={p:l0.p,x0,cols:cs};
      duas=l0.col2&&esq&&esq.p===l0.p&&esq.x0<x0?{p:l0.p,tab:{x0:esq.x0,x1:Math.max(x1,duas&&duas.p===l0.p?duas.tab.x1:x1)},cols:esq.cols.concat(cs)}:null;
      futura=!!(l0.col2&&futTit&&futTit.p===l0.p&&(futTit.x>=x0-30||(futura&&!futTit.fechada)));
      tab={x0,x1,p:l0.p};ultLinha=l0;cols=cs;continue}
    if(duas&&l0.p!==duas.p){tab=Object.assign({p:l0.p},duas.tab);cols=duas.cols;duas=null}
    const cel=tab&&!l0.larga?l0.cel.filter(c=>c.x>=tab.x0-30&&c.x<tab.x1+6):l0.cel;if(!cel.length)continue;
    const l=cel===l0.cel?l0:{p:l0.p,y:l0.y,h:l0.h,t:cel.map(c=>c.s).join('   '),cel},n=norm(l.t);
    const semValor=!valoresNoTexto(l.t).length;
    if(semValor&&SECAO_FUTURA.test(n)){futura=true;futTit={p:l.p,x:l.cel[0].x};continue}if(semValor&&SECAO_ATUAL.test(n)){futura=false;futTit=null}
    if(futura){if(futTit&&/^total\b.*proximas faturas/.test(n))futTit.fechada=true;continue}
    /* extrato que separa as entradas das saídas (Nubank: "Total de entradas", "Total de saídas") */
    if(curData||dataNoInicio(l.cel[0]?l.cel[0].s:'')){if(/\btotal de entradas\b|^entradas$/.test(n))secSinal=1;else if(/\btotal de saidas\b|^saidas$/.test(n))secSinal=-1}
    /* totais e saldos para a conferência */
    const vals=valoresNoTexto(l.t);
    /* rótulo do total sozinho na linha: o valor vem na linha de baixo, na mesma coluna */
    if(!vals.length&&/total (desta|da) fatura(?! anterior)|valor total (desta|da) fatura/.test(n)&&totais.fatura==null){const cr=l.cel.find(c=>/total/.test(norm(c.s)))||l.cel[0];pendTot={cx:(cr.x+cr.x2)/2,resta:2}}
    else if(pendTot&&vals.length){const cs=l.cel.flatMap(c=>valoresNoTexto(c.s).map(v=>({v:v.v,dx:Math.abs((c.x+c.x2)/2-pendTot.cx)})));cs.sort((a,b)=>a.dx-b.dx);if(cs.length&&totais.fatura==null)totais.fatura=Math.abs(cs[0].v);pendTot=null}
    else if(pendTot&&!--pendTot.resta)pendTot=null;
    if(vals.length){const ult=vals[vals.length-1].v;
      if(/total (desta|da) fatura(?! anterior)|valor total (desta|da) fatura|^total a pagar/.test(n)&&!/anterior/.test(n)&&totais.fatura==null)totais.fatura=Math.abs(ult);
      else if(/total dos lancamentos atuais|lancamentos atuais|total de lancamentos|total das compras|total de compras/.test(n)&&totais.lancamentos==null)totais.lancamentos=Math.abs(ult);
      else if(/saldo (anterior|inicial)/.test(n)&&totais.saldoAnterior==null)totais.saldoAnterior=ult;
      else if(/saldo (final|atual|em conta)|^saldo do dia|saldo total|saldo disponivel/.test(n))totais.saldoFinal=ult}
    const dn=dataNoInicio(l.cel[0]?l.cel[0].s:l.t);
    let resto=l.cel.slice();if(dn){const s=resto[0].s.slice(dn.len).trim();resto=s?[Object.assign({},resto[0],{s})].concat(resto.slice(1)):resto.slice(1)}
    const data=dn?dataComAno(dn.d,dn.m,dn.y,ref,folga):null;
    /* só a data na linha: cabeçalho do dia ("05 DEZ") para as linhas seguintes */
    if(dn&&!vals.length){const rs=resto.map(c=>c.s).join(' ').trim(),hm=rs.match(/^\d{2}:\d{2}\s+(\S.{2,})$/);
      /* "01/12 10:22 Padaria do Zé" logo abaixo do lançamento (Banco do Brasil): é o nome de quem recebeu o Pix */
      if(hm&&ultItem&&ultLinha&&ultLinha.p===l.p&&ultLinha.item===ultItem&&Math.abs(ultLinha.y-l.y)<=2.5*(l.h||10)&&!ultItem.det){ultItem.desc+=' '+hm[1];ultItem.det=1}
      else if(data&&rs.length<3){curData=data;curCab=true}continue}
    /* título de quadro de resumo ("Resumo do período", "Totais"): o que vem abaixo não é lançamento */
    if(!vals.length){if(TIT_RESUMO.test(n))ultLinha=null;else if(ultLinha&&ultLinha.p===l.p&&Math.abs(ultLinha.y-l.y)<=2.5*(l.h||10))ultLinha=l;continue}
    /* linha sem data só é lançamento no formato com a data como título do dia ("05 DEZ" sozinho na linha) */
    /* extrato da conta: sem data, só a linha logo abaixo de um lançamento do mesmo dia (rodapé e quadros de limite ficam de fora) */
    const colada=!!ultLinha&&ultLinha.p===l.p&&Math.abs(ultLinha.y-l.y)<=2.5*(l.h||10);
    if(data){curData=data;curCab=false}else if(tipo==='fatura'?!curCab&&!(tab&&/^(repasse (de )?)?iof\b/.test(n)):!curCab&&!colada)continue;
    else if(tipo!=='fatura'&&!curCab&&/^(entradas|saidas|resumo)\b/.test(n)){ultLinha=null;continue}
    const d=data||curData;if(!d)continue;ultLinha=l;
    /* valores de cada célula, com o papel da coluna mais próxima */
    const vs=[],desc=[];
    for(const c of resto){const vc=valoresNoTexto(c.s);if(!vc.length){desc.push(c.s);continue}
      let pap=null,bd=1e9;if(cols){const cx=(c.x+c.x2)/2;let best=null;for(const k of cols){const dd=Math.min(Math.abs(k.cx-cx),Math.abs(k.x2-c.x2));if(dd<bd){bd=dd;best=k}}if(best&&bd<60)pap=best.papel}
      const antes=c.s.slice(0,vc[0].ini).trim();if(antes&&!/^(R\$|US\$|-|\+)$/i.test(antes))desc.push(antes);
      for(const v of vc)vs.push({v:v.v,dc:v.dc,pap,bd})}
    const descTxt=desc.join(' ').replace(/\s+/g,' ').trim();const nd=norm(descTxt);
    /* data só com o saldo (saldo do fim do dia, no extrato do Itaú): serve para a conferência */
    if(!descTxt){if(data&&vs.length&&vs.every(x=>x.pap==='saldo'))diarios.push({data,v:vs[vs.length-1].v});continue}
    if(LINHA_RESUMO.test(nd.replace(/^[^a-z0-9]+/,''))||!/[a-z].*[a-z]/.test(nd))continue;
    let valor=null;
    const deCol=vs.filter(x=>x.pap==='valor'||x.pap==='debito'||x.pap==='credito');
    /* coluna "valor": um valor por linha (o segundo é de outro quadro na mesma altura) */
    if(deCol.length){valor=0;const dv=deCol.filter(x=>x.pap==='valor').sort((a,b)=>a.bd-b.bd)[0];for(const x of deCol){if(x.pap==='valor'&&x!==dv)continue;valor+=x.pap==='debito'?-Math.abs(x.v):x.pap==='credito'?Math.abs(x.v):x.v}if(deCol.some(x=>x.pap!=='valor'))semSinal=false}
    else{const util=vs.filter(x=>x.pap!=='saldo'&&x.pap!=='usd');if(util.length)valor=util[0].v}
    if(!valor)continue;
    if(vs.some(x=>x.dc))temDC=true;if(valor<0)semSinal=false;
    const sl=vs.find(x=>x.pap==='saldo')||(!cols&&vs.length>=2?vs[vs.length-1]:null);
    ultItem={data:d,valor,desc:descTxt,ref:'',saldo:sl&&sl!==vs[0]?sl.v:null,sec:secSinal};ultLinha.item=ultItem;itens.push(ultItem)}
  if(!itens.length)throw new Error('Não encontrei lançamentos neste PDF. Ele pode ser uma imagem (escaneado) ou ter um formato diferente: tente o OFX ou o CSV do banco.');
  /* valores sem sinal no extrato da conta: o sinal vem da diferença entre o saldo de uma linha e o da anterior */
  let sem=tipo!=='fatura'&&semSinal&&!temDC;
  if(sem){let ant=totais.saldoAnterior!=null?totais.saldoAnterior:null,acertos=0;
    for(const x of itens){if(x.saldo!=null&&ant!=null){const d=Math.round((x.saldo-ant)*100);if(Math.abs(d)===Math.round(Math.abs(x.valor)*100)){x.valor=d<0?-Math.abs(x.valor):Math.abs(x.valor);x.ok=1;acertos++}}if(x.saldo!=null)ant=x.saldo}
    /* o que o saldo não explicou: o sinal da seção (entradas/saídas) ou saída (o mais comum), com o aviso para conferir */
    if(itens.every(x=>x.ok||x.sec))sem=false;for(const x of itens)if(!x.ok)x.valor=x.sec===1?Math.abs(x.valor):-Math.abs(x.valor)}
  for(const x of itens){delete x.saldo;delete x.ok;delete x.sec;delete x.det}
  /* fatura: compras sem sinal (ou com sinal de menos, em alguns bancos) */
  const sinal=tipo==='fatura'?sinalFatura(itens,totais.lancamentos!=null?totais.lancamentos:totais.fatura):'negativo';
  /* saldos do fim de cada dia: do primeiro ao último dia, sem depender de "saldo anterior" impresso */
  if(diarios.length>=2){diarios.sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:0);totais.diaIni=diarios[0];totais.diaFim=diarios[diarios.length-1]}
  return{itens,sinal,tipo,detectado,venc,totais,formato:'PDF',semSinal:sem,textoCartao:cab0,linhas:linhas0}}
async function lerPdfExtrato(buf,senha){return lerLinhasExtrato(await linhasPdf(buf,senha))}
/* código fixo por lançamento do extrato: importar o mesmo arquivo de novo não duplica */
function hashTxt(t){let a=0x811c9dc5,b=0x01000193;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519)}return(a>>>0).toString(36)+(b>>>0).toString(36)}
const PALAVRAS_CAT=[[/mercado ?livre|mercadolivre|mercado ?pago|amazon|shopee|magalu|magazine|aliexpress|shein|americanas/,'Compras online'],[/supermerc|mercado|atacad|assai|atacadao|carrefour|pao de acucar|hortifruti|sacolao|big box|dia%|extra hiper/,'Mercado'],
  [/padaria|panific|confeitaria|cafeteria|cafe |acai|\btop aca|sorvete|doceria|lanchonete/,'Padaria e lanches'],[/ifood|rappi|restaurante|lanchonete|burger|pizza|churrasc|sushi|bar |delivery|mcdonald|bobs|subway/,'Restaurante e delivery'],
  [/drogaria|farmacia|droga ?raia|\braia\b|drogasil|\brd saude|\bdroga\b|pague menos|panvel/,'Farmácia'],[/uber|99 ?app|99pop|cabify|indriver/,'Uber e apps de transporte'],[/posto|combust|shell|ipiranga|petrobras|br mania|ale /,'Combustível'],
  [/netflix|spotify|prime video|disney|hbo|max\.com|youtube|globoplay|deezer|apple\.com|icloud|google one|paramount/,'Assinaturas e streaming'],
  [/amazon|mercado ?livre|mercadolivre|shopee|magalu|magazine|aliexpress|shein|americanas/,'Compras online'],[/universida|faculdade|centro universitario|\bestacio\b|anhanguera|\bunip\b|uniceub|mensalidade escolar/,'Faculdade'],[/igreja|paroquia|dizimo|\boferta\b|congregacao/,'Doações e dízimo'],[/consigaz|ultragaz|liquigas|supergasbras|copagaz|nacional gas|\bgas (glp|de cozinha)/,'Casa e manutenção'],[/academia|smart ?fit|bluefit|crossfit|wellhub|gympass|totalpass|natacao/,'Academia e esportes'],
  [/estacion|sem parar|conectcar|veloe|pedagio/,'Estacionamento e pedágio'],[/cinema|ingresso|cinemark|teatro|show/,'Lazer'],[/pet ?shop|petz|cobasi|veterin/,'Pets'],
  [/hotel|airbnb|booking|latam|gol linhas|azul linhas|decolar/,'Viagens'],[/tarifa|\btar\b|pacote (de )?serv|cesta (de )?serv|anuidade|juros|iof\b|encargos/,'Tarifas bancárias e juros']];
const semDataFim=n=>n.replace(/\s?\d{2}[\/ ]\d{2}$/,'').trim();
function adivinharCategoria(desc,aprendido){const conf=cfg(),c=conf.categorias,n=norm(desc),n2='\u0001'+semDataFim(n);
  /* regra escrita em Ajustes ("descrição com IFOOD → Restaurante"): vale antes de tudo; entre duas que servem, a de texto mais comprido */
  {const rs=(conf.regrasCat||[]).filter(r=>r&&r.t&&c.includes(r.c)&&n.includes(norm(r.t))).sort((a,b)=>norm(b.t).length-norm(a.t).length);if(rs.length)return rs[0].c}
  if(aprendido[n]&&c.includes(aprendido[n]))return aprendido[n];
  if(aprendido[n2]&&c.includes(aprendido[n2]))return aprendido[n2];
  for(const[re,cat]of PALAVRAS_CAT)if(re.test(n)&&c.includes(cat))return cat;
  return c.includes('Outros')?'Outros':c[0]}
/* espera os anos das datas do arquivo carregarem, para reconhecer o que já foi lançado */
function esperarAnos(anos){for(const y of anos)ensureYear(y);const keys=anos.flatMap(y=>['gastos','entradas','contas'].map(c=>keyOf(c,y)));
  return new Promise(res=>{const t0=Date.now();(function ver(){if(!faltando(keys).length||Date.now()-t0>10000)return res(!faltando(keys).length);setTimeout(ver,200)})()})}
/* forma de pagamento usada para cada tipo de documento */
function formaDoTipo(tipo){const f=cfg().formas;
  if(tipo==='fatura')return f.find(isCredito)||'Crédito';
  if(tipo==='beneficio')return f.find(x=>/vale|alimenta|refei|benef|\b(vr|va)\b|ticket|sodexo|alelo|caju|flash|pluxee|swile/.test(norm(x)))||'Vale-alimentação';
  return f.find(x=>isDebito(x))||(f.includes('Pix')?'Pix':f[0]||'Débito')}
/* no extrato da conta, cada saída tem a forma dela: Pix ou débito */
function formaDaLinha(desc,tipo){const f=cfg().formas;if(tipo!=='conta')return formaDoTipo(tipo);
  return /\bpix\b/.test(norm(desc))&&f.includes('Pix')?'Pix':formaDoTipo('conta')}
function abrirImportar(){
  const dlg=$('#dlg'),c=cfg(),err=h('p',{class:'err',hidden:true,role:'alert'}),info=h('p',{class:'note imp-detect','aria-live':'polite',hidden:true});
  const tipo=h('select',{id:'imp-tipo'},[['conta','Extrato da conta'],['fatura','Fatura do cartão'],['beneficio','Cartão alimentação/refeição']].map(([v,l])=>h('option',{value:v},l)));
  const cartao=h('select',{id:'imp-cartao'},[['','Sem cartão definido']].concat(c.cartoes.map(x=>[x,x])).map(([v,l])=>h('option',{value:v},l)));
  const quem=h('select',{id:'imp-quem'},c.pessoas.map(x=>h('option',{value:x,selected:x===quemDefault()},x)));
  const local=h('select',{id:'imp-local'},[['','Não informar']].concat(locais().map(l=>[l.id,localRot(l)])).map(([v,l])=>h('option',{value:v,selected:v===localDefault()},l)));
  const mesFat=h('input',{type:'month',id:'imp-mesfat'});
  const formaSel=h('select',{id:'imp-forma'}),wForma=h('div',{class:'fld',hidden:true},h('label',{for:'imp-forma'},'Forma de pagamento'),formaSel);
  const formasDo=t=>t==='fatura'?c.formas.filter(isCredito):t==='beneficio'?c.formas.filter(x=>!isCredito(x)&&/vale|alimenta|refei|benef|\b(vr|va)\b|ticket|sodexo|alelo|caju|flash|pluxee|swile/.test(norm(x))):[];
  const senha=h('input',{type:'password',id:'imp-senha',autocomplete:'off'});
  const wLocal=h('div',{class:'fld',hidden:true},h('label',{for:'imp-local'},'Local (conta ou cartão do extrato)'),local);
  const wCart=h('div',{class:'fld',hidden:true},h('label',{for:'imp-cartao'},'Cartão'),cartao);
  const wMes=h('div',{class:'fld',hidden:true},h('label',{for:'imp-mesfat'},'Fatura de (mês do vencimento)'),mesFat,h('small',{class:'hint'},'Todas as compras do arquivo vão para esta fatura. Vazio: cada compra vai para a fatura pela data dela.'));
  const avisoSenha=h('p',{class:'err',role:'alert',hidden:true});
  const wSenha=h('div',{class:'fld',hidden:true},h('label',{for:'imp-senha'},'Senha do PDF'),senha,h('small',{class:'hint'},'A mesma que o banco pede para abrir o arquivo. Ela não é guardada.'),avisoSenha);
  const arq=h('input',{type:'file',id:'imp-arq',accept:'.csv,.ofx,.txt,.pdf,.xlsx,text/csv,application/pdf,application/x-ofx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const btnLer=h('button',{type:'submit',class:'btn primary'},'Conferir lançamentos');
  let lido=null,lendo=null;const mexeu={};
  const atual=deQuem=>{const t=tipo.value,fs=formasDo(t),ant=formaSel.value,pad0=formaDoTipo(t);formaSel.replaceChildren(...fs.map(x=>h('option',{value:x},x)));if(fs.length)formaSel.value=fs.includes(ant)?ant:fs.includes(pad0)?pad0:fs[0];wForma.hidden=fs.length<2;
    wCart.hidden=t!=='fatura'||!c.cartoes.length;wMes.hidden=t!=='fatura';wLocal.hidden=t==='fatura'||!locais().length;
    /* extrato do vale vai para o local do vale; extrato da conta não vai para o vale */
    if(!mexeu.local&&locais().length&&t!=='fatura'){const bom=l=>t==='beneficio'?l.tipo==='beneficio':l.tipo!=='beneficio',atu=localDe(local.value),ok=atu&&bom(atu);
      /* ao trocar "De quem", o local passa a ser o da pessoa (a conta corrente antes da poupança e da carteira) */
      if(!ok||deQuem){const cand=locais().filter(bom).sort((a,b)=>(a.tipo==='conta'?0:1)-(b.tipo==='conta'?0:1)),l=cand.find(x=>x.dono===quem.value)||(ok?atu:cand[0]);if(l)local.value=l.id;else if(t==='beneficio')local.value=''}}};
  /* o que o usuário escolheu à mão não é trocado pelo que o arquivo sugere */
  for(const[k,el]of[['tipo',tipo],['cartao',cartao],['mes',mesFat],['local',local]])el.addEventListener('change',()=>{mexeu[k]=1});
  quem.addEventListener('change',()=>atual(true));
  /* mês da fatura e cartão tirados do arquivo, sem trocar o que foi escolhido à mão */
  const preencherFatura=(venc,texto)=>{if(venc&&!mexeu.mes)mesFat.value=venc.slice(0,7);
    if(texto&&!mexeu.cartao){const tx=' '+norm(texto).replace(/[^a-z0-9]+/g,' ')+' ';
      let ks=c.cartoes.filter(x=>{const w=norm(x).replace(/[^a-z0-9]+/g,' ').trim();return w&&(tx.includes(' '+w+' ')||tx.includes(' '+w+'card '))});
      ks=ks.filter(x=>!ks.some(y=>y!==x&&norm(y).includes(norm(x))));if(ks.length===1)cartao.value=ks[0]}};
  /* tipo trocado à mão para fatura num arquivo que o app leu como extrato: relê o vencimento e o cartão na hora */
  tipo.addEventListener('change',()=>{if(lido&&tipo.value==='fatura'&&lido.tipo!=='fatura'){let v=lido.cab?lido.cab.venc:null,tx=lido.textoCartao;
      if(lido.linhas)try{const r2=lerLinhasExtrato(lido.linhas,'fatura');v=r2.venc;tx=r2.textoCartao}catch(_){}
      preencherFatura(v,tx)}atual()});
  const lerArquivo=async()=>{err.hidden=true;avisoSenha.hidden=true;lido=null;const f=arq.files[0];if(!f){info.hidden=true;return}
    const ehPdf=/\.pdf$/i.test(f.name)||f.type==='application/pdf',ehXls=/\.xlsx$/i.test(f.name);
    if(/\.xls$/i.test(f.name)){err.textContent='Planilha no formato antigo do Excel (.xls): abra no Excel e salve como .xlsx ou CSV.';err.hidden=false;info.hidden=true;return}
    if(f.size>(ehPdf?20e6:5e6)){err.textContent='Arquivo grande demais (máximo '+(ehPdf?'20':'5')+' MB).';err.hidden=false;info.hidden=true;return}
    info.textContent='Lendo o arquivo…';info.hidden=false;btnLer.disabled=true;
    try{let r;
      if(ehPdf)r=await lerPdfExtrato(await f.arrayBuffer(),senha.value||undefined);
      else if(ehXls)r=await lerXLSX(await f.arrayBuffer());
      else{const buf=await f.arrayBuffer();let txt;try{txt=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(_){txt=new TextDecoder('windows-1252').decode(buf)}
        if(/^%PDF/.test(txt.slice(0,5)))r=await lerPdfExtrato(buf,senha.value||undefined);else r=lerExtrato(txt)}
      if(!dlg.open||!dlg.contains(arq)||arq.files[0]!==f)return;
      lido=r;wSenha.hidden=true;
      if(r.tipo&&!mexeu.tipo)tipo.value=r.tipo;
      /* cartão citado no cabeçalho do arquivo: o nome cadastrado em Ajustes como palavra inteira; na dúvida, nenhum */
      if(r.tipo==='fatura')preencherFatura(r.venc,r.textoCartao);
      const nomes={conta:'extrato da conta',fatura:'fatura do cartão',beneficio:'extrato do cartão alimentação/refeição'};
      info.textContent=r.formato+': '+r.itens.length+(r.itens.length===1?' lançamento':' lançamentos')+', parece '+nomes[r.tipo||'conta']+(r.venc?' com vencimento em '+dataBR(r.venc):'')+'. Confira o tipo abaixo.';
      atual()}
    catch(e){if(!dlg.open||arq.files[0]!==f)return;info.hidden=true;
      if(e&&e.senha){wSenha.hidden=false;avisoSenha.textContent=e.senha===2?'Senha incorreta. Digite de novo e toque em "Conferir lançamentos".':'Este PDF tem senha. Digite a senha e toque em "Conferir lançamentos".';avisoSenha.hidden=false;try{senha.focus()}catch(_){}}
      else{err.textContent=e&&e.message||'Não foi possível ler o arquivo.';err.hidden=false}}
    finally{btnLer.disabled=false}};
  /* arquivo novo: começa do zero (o mês e o cartão do arquivo anterior não valem para este) */
  arq.addEventListener('change',()=>{senha.value='';wSenha.hidden=true;for(const k in mexeu)delete mexeu[k];mesFat.value='';cartao.value='';tipo.value='conta';atual();lendo=lerArquivo()});
  const ir=async ev=>{ev.preventDefault();
    if(!arq.files[0]){err.textContent='Escolha o arquivo do extrato ou da fatura.';err.hidden=false;return}
    if(lendo)await lendo;
    /* lido agora (depois da senha): mostra o que foi reconhecido antes de seguir */
    if(!lido){lendo=lerArquivo();await lendo;return}
    const f=arq.files[0],t=tipo.value,mf=t==='fatura'&&mesReal(mesFat.value)?mesFat.value:'';let r=lido;
    /* PDF: o tipo escolhido muda a leitura (sinal dos valores, vencimento) */
    if(r.linhas&&t!==r.tipo){try{r=lerLinhasExtrato(r.linhas,t)}catch(e){err.textContent=e.message;err.hidden=false;return}}
    /* CSV e planilha: o sinal foi escolhido pelo tipo que o app adivinhou; com outro tipo ele é refeito (extrato: saída é o valor negativo) */
    else if(r.cab&&t!==r.tipo){
      r=Object.assign({},r,{tipo:t,sinal:r.cab.cd||t!=='fatura'?'negativo':sinalFatura(r.itens,r.cab.tot),venc:t==='fatura'?r.cab.venc||null:null,totais:t==='fatura'&&r.cab.tot!=null?{fatura:r.cab.tot}:{}})}
    btnLer.disabled=true;let completo=true;
    try{completo=await esperarAnos([...new Set(r.itens.flatMap(x=>{const m=x.data.slice(0,7);return[anoDe(m),anoDe(addMes(m,2)),anoDe(addMes(m,-1))]}).concat(mf?[anoDe(mf)]:[]))])}
    finally{btnLer.disabled=false}
    if(!dlg.open||!dlg.contains(arq)||arq.files[0]!==f)return;
    /* sem os lançamentos antigos na tela, o app não sabe o que já foi lançado: não segue, para não lançar em dobro */
    if(completo===false){err.textContent='Ainda não foi possível carregar todos os lançamentos (conexão lenta). Espere um pouco e toque de novo em "Conferir lançamentos".';err.hidden=false;return}
    revisar(r,{tipo:t,forma:formasDo(t).includes(formaSel.value)?formaSel.value:formaDoTipo(t),cartao:t==='fatura'?cartao.value:'',mesFatura:mf,quem:quem.value,local:t==='fatura'?'':localValido(local.value)})};
  dlg.replaceChildren(h('form',{novalidate:true,onsubmit:ir},h('h2',{id:'dlg-title'},'Importar extrato ou fatura'),
    h('p',{class:'note'},'Baixe no app ou no site do banco o extrato da conta, a fatura do cartão ou o extrato do cartão alimentação, em OFX, CSV, PDF ou planilha do Excel (.xlsx). O arquivo é lido aqui no aparelho; você confere tudo antes de lançar, e importar o mesmo arquivo de novo não duplica nada.'),
    h('div',{class:'fld'},h('label',{for:'imp-arq'},'Arquivo (OFX, CSV, PDF ou planilha do Excel)'),arq),info,wSenha,
    h('div',{class:'fld'},h('label',{for:'imp-tipo'},'O que é este arquivo'),tipo),
    wForma,wCart,wMes,wLocal,h('div',{class:'fld'},h('label',{for:'imp-quem'},'De quem'),quem),err,
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn ghost',onclick:()=>dlg.close()},'Cancelar'),btnLer)));
  atual();mostraDlg(dlg);
}
/* linha do extrato que é pagamento de fatura (o valor sai da conta quando a fatura é marcada como paga, não como gasto) */
const CARTAO_TERMO=/cart(ao|oes)|\bcart\b|credito|\bcard\b|nubank|\bnu\b|\bitau\b|itaucard|\binter\b|santander|bradesco|bradescard|\bc6\b|\bxp\b|picpay|mercado ?pago|ourocard|\bbb\b|\bcaixa\b|\bneon\b|\bnext\b|sicoob|sicredi|\bbtg\b|digio|credicard|hipercard|\bvisa\b|\bmaster(card)?\b|\belo\b|amex|porto ?seguro|will bank|\bpan\b|carrefour|atacadao|riachuelo|renner|marisa|\bc ?& ?a\b|pernambucanas|havan|\bzara\b/;
/* "Pagamento de fatura" sozinho (Nubank), seguido de data/número ou do nome do cartão; "PAG FATURA CEMIG" (conta de luz) e seguros/planos de saúde não */
const PAG_FATURA={test(n){
  n=n.replace(/\s+/g,' ');if(/saude|seguro|segurad|odonto|\bplano\b/.test(n)&&!/cart(ao|oes)|credito/.test(n))return false;
  /* saída que é gasto por natureza: Pix/TED para alguém, compra, consórcio, empréstimo */
  if(/^(pix|ted|doc|transf)|pix enviado|transferencia enviada|\bcompra\b|consorcio|emprestimo|financiamento|credito pessoal/.test(n))return false;
  /* cartões que não são de crédito: benefício, presente, cartão de desconto */
  if(/cartao (de )?(alimentacao|refeicao|presente|beneficio|transporte|combustivel|todos|desconto|saude)|sodexo|alelo|ticket|\bvr\b|\bva\b|visa vale|flash|caju|swile|pluxee|gift ?card|pet card|recarga/.test(n)&&!/credito/.test(n))return false;
  const m=n.match(/\b(pag(amento|to)?|pgto|deb(ito)?[ .:-]*aut(om(atico)?)?)[ .:-]*(de |da |do )?fat(ura)?\b(.*)$/);
  if(m){const resto=m[8].replace(/[^a-z ]/g,' ').trim();if(!resto||CARTAO_TERMO.test(resto))return true}
  return /^fatura paga\b|fatura (do |de )?cartao|\b(pag(amento|to)?|pgto|deb(ito)?([ .:-]*aut(om(atico)?)?)?)[ .:-]*(de |da |do )?cart(ao|oes)\b(?! (de )?debito)|cart(ao|oes) (de )?credito .*\b(pag|deb)|\bcard\b.*\bdeb(ito)?[ .:-]*aut|fatura paga$|\bda cartao|itaucard|\bdeb(ito)?[ .:-]*aut(om(atico)?)?[ .:-]*(ourocard|itaucard|bradescard|credicard|hipercard|nubank|santander card)|bradescard|pagamento recebido|(boleto|\btit(ulo)?\b|cobranca).*\bnu pagamentos/.test(n)}};
/* conferência do total lido com o total impresso no arquivo (fatura) ou com os saldos (conta) */
function conferirTotal(r,itens,sinal){const t=r.totais||{};if(!t)return null;
  const assin=x=>Math.round((sinal==='negativo'?x.valor:-x.valor)*100);/* positivo = entrou dinheiro */
  if(r.tipo==='fatura'){const alvo=t.lancamentos!=null?t.lancamentos:t.fatura;if(alvo==null)return null;
    const soma=-sum(itens.filter(x=>!PAG_FATURA.test(norm(x.desc))&&!/^(pagamento|pagto|pgto)\b/.test(norm(x.desc))&&!(assin(x)>0&&/\b(pagamento|pagto|pgto)\b/.test(norm(x.desc)))),assin),a=Math.round(alvo*100);
    if(r.formato!=='PDF'&&t.lancamentos==null&&soma!==a&&-sum(itens,assin)!==a)return{ok:null,texto:'Total da fatura no arquivo: '+brl(a)+'; compras lidas: '+brl(soma)+'. A diferença costuma ser saldo da fatura anterior, pagamentos ou juros: confira as compras com a fatura.'};
    if(t.lancamentos==null&&soma!==a&&-sum(itens,assin)===a)return{ok:true,texto:'✓ Compras menos pagamentos lidos = total da fatura do arquivo ('+brl(a)+').'};
    return{ok:soma===a,texto:soma===a?'✓ A soma das compras confere com o '+(t.lancamentos!=null?'total dos lançamentos':'total da fatura')+' do arquivo ('+brl(a)+').'
      :'⚠ A soma lida ('+brl(soma)+') não bate com o '+(t.lancamentos!=null?'total dos lançamentos':'total da fatura')+' impresso ('+brl(a)+'): diferença de '+brl(Math.abs(a-soma))+'.'+(t.lancamentos==null?' O total da fatura pode incluir saldo anterior, juros ou pagamentos.':' Confira se falta algum lançamento.')}}
  if(t.diaIni&&t.diaFim&&t.diaIni.data<t.diaFim.data&&!(t.saldoAnterior!=null&&t.saldoFinal!=null)){const a=t.diaIni,b=t.diaFim,ini=Math.round(a.v*100),fim=Math.round(b.v*100);
    const calc=ini+sum(itens.filter(x=>x.data>a.data&&x.data<=b.data),assin);
    return{ok:calc===fim,texto:calc===fim?'✓ Saldo de '+dataBR(a.data)+' + lançamentos lidos = saldo de '+dataBR(b.data)+' ('+brl(fim)+'). Nada ficou de fora.'
      :'⚠ Saldo de '+dataBR(a.data)+' + lançamentos lidos dá '+brl(calc)+', mas o saldo de '+dataBR(b.data)+' no arquivo é '+brl(fim)+': diferença de '+brl(Math.abs(fim-calc))+'. Confira se falta algum lançamento.'}}
  if(t.saldoAnterior!=null&&t.saldoFinal!=null){const ini=Math.round(t.saldoAnterior*100),fim=Math.round(t.saldoFinal*100),calc=ini+sum(itens,assin);
    return{ok:calc===fim,texto:calc===fim?'✓ Saldo anterior + lançamentos lidos = saldo final do arquivo ('+brl(fim)+'). Nada ficou de fora.'
      :'⚠ Saldo anterior + lançamentos lidos dá '+brl(calc)+', mas o saldo final impresso é '+brl(fim)+': diferença de '+brl(Math.abs(fim-calc))+'. Confira se falta algum lançamento.'}}
  return null}
function revisar(r,opc){
  const dlg=$('#dlg'),c=cfg(),err=h('p',{class:'err',hidden:true,role:'alert'}),resumo=h('p',{class:'note num imp-resumo','aria-live':'polite'}),avisoFora=h('p',{class:'banner aviso',role:'status',hidden:true});
  const tipoDoc=opc.tipo||(isCredito(opc.forma)?'fatura':'conta');
  const aprendido={};for(const g of rows('gastos').slice().sort((a,b)=>(a.criado||0)-(b.criado||0)))if(g.descricao){const n=norm(g.descricao);aprendido[n]=g.categoria;aprendido['\u0001'+semDataFim(n)]=g.categoria}
  /* entradas já lançadas com a mesma descrição (o salário que chega por Pix todo mês): vêm como entrada, do mesmo tipo */
  const entAprendida={};for(const e of rows('entradas').slice().sort((a,b)=>(a.criado||0)-(b.criado||0)))if(e.descricao)entAprendida[norm(e.descricao)]=e.tipo;
  const ids=new Set([...rows('gastos'),...rows('entradas'),...rows('movs')].map(x=>x.id)),contasImp=new Set(rows('contas').map(x=>x.imp).filter(Boolean));
  /* parcela ("LOJA 04/10"): a data é a da compra, igual em todas; vale a data, o valor e o mês da fatura */
  const numParc=g=>g.parcela||(parcelaNaDesc(g.descricao||'')||{}).parcela||0;
  /* descrição sem o "Parcela 2 de 3" do fim; parcela q da mesma compra já no app (mesmo cartão, data, valor) ou em outra linha deste arquivo */
  const descSemParc=d=>d.replace(/\s*(?:parc(?:ela)?\.?\s*)?\d{1,2}\s*(?:\/|de)\s*\d{1,2}\s*$/i,'').trim()||d;
  /* mesma compra: mesma data, mesmo número de parcelas e valor igual ou com a diferença de centavos da divisão (até 1 centavo por parcela) */
  const totParc=g=>g.parcelas||(parcelaNaDesc(g.descricao||'')||{}).parcelas||0;
  const mesmaParc=(g,x,q)=>g.data===x.data&&numParc(g)===q&&(!totParc(g)||totParc(g)===x.parc.parcelas)&&Math.abs(cents(g.valor)-cv(x))<=x.parc.parcelas;
  const parcJa=(x,q)=>rows('gastos').some(g=>isCredito(g.forma)&&(g.cartao||'')===(opc.cartao||'')&&mesmaParc(g,x,q))
    ||itens.some(y=>y!==x&&y.parc&&y.parc.parcela===q&&y.parc.parcelas===x.parc.parcelas&&y.data===x.data&&Math.abs(cv(y)-cv(x))<=x.parc.parcelas);
  /* conta fixa no cartão não tem data exata: vale o mês e o valor */
  const credImp=isCredito(opc.forma),cartImp=opc.cartao||'Crédito';
  /* mês da fatura de cada compra: o escolhido na importação, ou pela data e o fechamento do cartão */
  const mesGasto=x=>{const m0=x.data.slice(0,7);if(credImp&&opc.mesFatura&&opc.mesFatura>=m0)return opc.mesFatura;return addMes(m0,deslocFatura(opc.forma,opc.cartao,x.data)||0)};
  /* o mesmo lançamento vindo de outro formato (OFX com a data de compensação, PDF com a da operação): até 3 dias de diferença,
     mesmo valor, já importado, da mesma espécie (cartão ou conta) e com uma palavra do nome em comum */
  const GEN=/^(pix|qrs|transf|transferencia|enviad[oa]|recebid[oa]|pagamento|pagto|compra|debito|credito|cartao|boleto|saque|para|com)$/,
    palavras=s=>norm(s||'').split(/[^a-z0-9]+/).filter(w=>w.length>=4&&!GEN.test(w)&&!/^\d+$/.test(w)),
    parecida=(a,b)=>{const pb=palavras(b);return palavras(a).some(w=>pb.some(v=>w.startsWith(v)||v.startsWith(w)))},
    dif=(a,b)=>Math.abs(Date.parse(a)-Date.parse(b))/864e5,
    /* combinações de 2 a 4 contas fixas que somam exatamente o valor (no máximo 4 combinações; a maior conta primeiro) */
    somaContas=(lista,alvo)=>{const r=[],L=lista.filter(k=>contaValor(k)>0&&contaValor(k)<alvo).sort((a,b)=>contaValor(b)-contaValor(a)),ac=[];
      const ir=(j0,resto)=>{if(resto===0){if(ac.length>=2)r.push(ac.slice());return}if(ac.length>=4)return;
        for(let j=j0;j<L.length&&r.length<4;j++){const v=contaValor(L[j]);if(v>resto)continue;ac.push(L[j]);ir(j+1,resto-v);ac.pop()}};
      ir(0,alvo);return r},
    gImp=rows('gastos').filter(g=>g.importado&&g.data&&!!isCredito(g.forma)===!!credImp&&(!credImp||!g.cartao||!opc.cartao||g.cartao===opc.cartao)),
    eImp=rows('entradas').filter(e=>e.importado&&e.data&&(!e.quem||e.quem===opc.quem));
  const ehSaida=x=>sinal==='negativo'?x.valor<0:x.valor>0,cv=x=>Math.round(Math.abs(x.valor)*100),
    /* O que já está no app: UMA correspondência só entre as linhas do arquivo e TODOS os registros já salvos que podem
       explicá-las — gastos, contas pagas, contas fixas no cartão, entradas, transferências entre locais e pagamentos de fatura.
       Cada registro explica no máximo uma linha e cada linha no máximo um registro. A escolha é uma correspondência máxima por
       prioridade (caminhos de aumento): uma linha só troca de registro se isso explica mais uma linha, então nenhuma ordem de
       etapas esconde uma linha nova nem deixa passar uma duplicata.
       Prioridade das ligações: 0 = chave exata com uma palavra do nome em comum, mesma data no outro formato, transferência que
       cita o outro local, débito que fala de fatura; 1 = outro formato / transferência / pagamento de fatura com data próxima
       (o mais perto primeiro); 2 = chave exata sem nome em comum.
       A linha já importada (mesmo código) é explicada pelo próprio registro e fica fora; registros desta mesma importação não contam.
       Só valem registros da mesma espécie do arquivo: extrato da conta não casa com compra no crédito nem no vale, e vice-versa. */
    salvoAqui=i=>ids.has(i.id)||contasImp.has(i.id),
    formaBenef=f=>/vale|alimenta|refei|benef|\b(vr|va)\b|ticket|sodexo|alelo|caju|flash|pluxee|swile/.test(norm(f||'')),
    tipoVale=f=>{const n=norm(f||'');return/alimenta|\bva\b|mercado/.test(n)?'a':/refei|\bvr\b/.test(n)?'r':''},
    outroLocal=x=>!!(opc.local&&x.local&&x.local!==opc.local),
    /* gasto com local de outro lugar (outra conta, carteira) também não é deste arquivo */
    mesmaEspecie=g=>(credImp?isCredito(g.forma)&&(!g.cartao||!opc.cartao||g.cartao===opc.cartao):tipoDoc==='beneficio'?formaBenef(g.forma)&&(!tipoVale(g.forma)||!tipoVale(opc.forma)||tipoVale(g.forma)===tipoVale(opc.forma)):!isCredito(g.forma)&&!formaBenef(g.forma)&&!/dinheiro|especie/.test(norm(g.forma||'')))
      &&!(opc.local&&g.local&&g.local!==opc.local),
    explicSet=()=>{if(explic&&explicSinal===sinal)return explic;explic=new Map();explicSinal=sinal;grupoPago=new Map();regCasado=new Map();
      const daqui=new Set(itens.map(i=>i.id)),livres=itens.filter(i=>!salvoAqui(i)&&!i.rep),k0=i=>i.data+'|'+cv(i);
      const sai=livres.filter(ehSaida),ent=credImp?[]:livres.filter(i=>!ehSaida(i));
      const ar=new Map(),tipoReg=new Map(),add=(i,o,p,d,t)=>{tipoReg.set(o,t);let l=ar.get(i);if(!l)ar.set(i,l=[]);const e=l.find(e=>e.o===o);if(e){if(p<e.p||(p===e.p&&d<e.d)){e.p=p;e.d=d}}else l.push({o,p,d})};
      const casar=(cand,lista,chaveReg,chaveLin)=>{const m={};for(const o of lista){const k=chaveReg(o);(m[k]=m[k]||[]).push(o)}
        for(const i of cand){const l=m[chaveLin(i)];if(l)for(const o of l)add(i,o,parecida(o.descricao||o.nome||'',i.desc)?0:2,0,'parece')}};
      const G=rows('gastos').filter(g=>!daqui.has(g.id)&&mesmaEspecie(g)),E=rows('entradas').filter(e=>!daqui.has(e.id)&&!outroLocal(e)),C=rows('contas').filter(x=>!daqui.has(x.imp));
      for(const i of sai.filter(i=>i.parc))for(const o of G)if(numParc(o)&&mesmaParc(o,i,i.parc.parcela))add(i,o,parecida(o.descricao||'',i.desc)?0:2,Math.abs(cents(o.valor)-cv(i)),'parece');
      casar(sai.filter(i=>i.parc),G.filter(g=>!numParc(g)),g=>g.data+'|'+cents(g.valor)+'|'+g.mes,i=>k0(i)+'|'+mesGasto(i));
      casar(sai.filter(i=>!i.parc),G,g=>g.data+'|'+cents(g.valor),k0);
      const CP=credImp?[]:C.filter(x=>x.pago&&!contaCredito(x)&&x.dataPago&&!outroLocal(x)&&(tipoDoc==='beneficio'?formaBenef(x.forma):!formaBenef(x.forma)&&!/dinheiro|especie/.test(norm(x.forma||''))));
      if(!credImp)casar(sai.filter(i=>!i.parc),CP,x=>x.dataPago+'|'+contaValor(x),k0);
      if(credImp)casar(sai,C.filter(x=>contaCredito(x)&&cartaoKey(x)===cartImp),x=>mesFaturaConta(x)+'|'+contaValor(x),i=>mesGasto(i)+'|'+cv(i));
      casar(ent,E.filter(e=>e.quem===opc.quem),e=>e.data+'|'+cents(e.valor),k0);
      casar(ent,E.filter(e=>!e.quem),e=>e.data+'|'+cents(e.valor),k0);
      /* outro formato (OFX com a data de compensação, PDF com a da operação): já importado, até 3 dias, palavra em comum, data no período do arquivo; parcela não entra (todas têm a mesma data, valor e nome) */
      const ds=itens.map(i=>i.data).sort(),ini=ds[0],fim=ds[ds.length-1];
      for(const[lista,cand]of[[gImp.filter(g=>!daqui.has(g.id)&&mesmaEspecie(g)),sai.filter(i=>!i.parc)],[eImp.filter(e=>!daqui.has(e.id)),ent]])
        for(const g of lista){if(g.data<ini||g.data>fim)continue;const cg=cents(g.valor);
          for(const i of cand)if(cv(i)===cg&&dif(g.data,i.data)<=3&&parecida(g.descricao,i.desc))add(i,g,i.data===g.data?0:1,dif(g.data,i.data),'parece')}
      /* transferência entre locais já lançada (pelo outro extrato ou à mão): até 1 dia, mesmo valor e sentido */
      if(usaLocal)for(const t of rows('movs')){if(t.tipo!=='transf'||!t.data||(t.de!==opc.local&&t.para!==opc.local)||t.de===t.para||daqui.has(t.id))continue;
        const sa=t.de===opc.local,ct=Math.abs(cents(t.valor)),outro=sa?t.para:t.de;
        for(const i of sa?sai:livres.filter(i=>!ehSaida(i)))if(cv(i)===ct&&dif(t.data,i.data)<=1){const l=localFam(i);add(i,t,l&&l.id===outro?0:1,dif(t.data,i.data),'transf')}}
      /* pagamento de fatura já lançado: saída de R$ 10 ou mais do extrato da conta, até 3 dias, mesmo valor; Pix, TED e compra não são */
      if(tipoDoc==='conta')for(const t of rows('movs')){if(t.tipo!=='fatura'||daqui.has(t.id)||!t.dataPago||!numOk(t.valor)||(usaLocal&&t.local&&t.local!==opc.local))continue;const ct=cents(t.valor);
        for(const i of sai)if(cv(i)>=1000&&cv(i)===ct&&dif(t.dataPago,i.data)<=3&&!GASTO_NATO.test(norm(i.desc))&&!localFam(i)&&!candidatas(i).some(k=>contaValor(k)===cv(i)&&nomeBate(k,i)))add(i,t,PAG_FATURA.test(norm(i.desc))?0:1,dif(t.dataPago,i.data),'fatura')}
      for(const l of ar.values())l.sort((a,b)=>a.p-b.p||a.d-b.d);
      /* primeiro um registro livre (na ordem de prioridade); só se não houver, desloca outra linha para um registro dela */
      const dono=new Map(),fixo=new Set(),tenta=(i,vis,maxP)=>{const L=ar.get(i).filter(e=>e.p<=maxP);
        for(const e of L)if(!dono.has(e.o)&&!vis.has(e.o)){vis.add(e.o);dono.set(e.o,i);return true}
        for(const e of L){if(vis.has(e.o)||fixo.has(dono.get(e.o)))continue;vis.add(e.o);if(tenta(dono.get(e.o),vis,maxP)){dono.set(e.o,i);return true}}return false};
      const casado=new Set();for(const i of livres){const e=(ar.get(i)||[]).find(e=>e.p===0&&tipoReg.get(e.o)!=='parece'&&!dono.has(e.o));if(e){dono.set(e.o,i);fixo.add(i);casado.add(i)}}
      for(const maxP of[0,1,2])for(const i of livres)if(!casado.has(i)&&ar.has(i)&&tenta(i,new Set(),maxP))casado.add(i);
      for(const[o,i]of dono){explic.set(i,tipoReg.get(o));regCasado.set(i,o)}
      /* um pagamento só para várias contas fixas já pagas (aluguel + condomínio num Pix): as contas que sobraram, pagas até 3 dias da linha, somando o valor dela */
      {const usadas=new Set(dono.keys());for(const i of sai){if(i.parc||explic.has(i))continue;
        const g=somaContas(CP.filter(k=>!usadas.has(k)&&dif(k.dataPago,i.data)<=3),cv(i))[0];if(!g)continue;
        for(const k of g)usadas.add(k);explic.set(i,'contas');grupoPago.set(i,g)}}
      return explic},
    explicada=x=>explicSet().has(x),
    parece=x=>explicSet().get(x)==='parece',
    transfJa=x=>explicSet().get(x)==='transf',
    fatJa=x=>explicSet().get(x)==='fatura',
    contasJa=x=>explicSet().get(x)==='contas',
    nomesGrupo=g=>g.map(k=>'"'+k.nome+'"').join(' + ');
  let explic=null,explicSinal=null,grupoPago=new Map(),regCasado=new Map();
  /* planilha da fatura com o nome do portador: a compra do cartão adicional vai para a pessoa dele */
  const pal=t=>norm(t).split(/[^a-z0-9]+/).filter(Boolean);
  const quemDe=x=>{if(!x.pessoa||tipoDoc!=='fatura')return opc.quem;const ws=pal(x.pessoa);let melhor=[],top=0;
    /* ganha quem tem mais palavras do nome no portador ("Ana Paula" antes de "Ana"); no empate, quem tem o primeiro nome igual ao do portador */
    for(const p of c.pessoas||[]){const pw=pal(p);if(!pw.length||!ws.includes(pw[0]))continue;const n=pw.filter(w=>ws.includes(w)).length;if(n>top){top=n;melhor=[p]}else if(n===top)melhor.push(p)}
    if(melhor.length>1){const pri=melhor.filter(p=>pal(p)[0]===ws[0]);return pri.length===1?pri[0]:opc.quem}
    return melhor[0]||opc.quem};
  let sinal=r.sinal;const vistos={};
  const itens=r.itens.map(x=>{const n=norm(x.desc),base=x.data+'|'+Math.round(x.valor*100)+'|'+n+'|'+(x.ref||'')+'|'+norm(opc.forma)+'|'+norm(opc.cartao);vistos[base]=(vistos[base]||0)+1;
    return Object.assign({},x,{id:'imp-'+hashTxt(base+'|'+vistos[base]),cat:adivinharCategoria(x.desc,aprendido),parc:credImp?parcelaNaDesc(x.desc):null})});
  /* contas fixas a pagar que a saída do extrato pode estar pagando (mesmo mês ou o anterior) */
  const abertas=tipoDoc==='conta'?rows('contas').filter(k=>!k.pago&&!contaCredito(k)):[];
  const candidatas=x=>{const m=x.data.slice(0,7),ant=addMes(m,-1);return abertas.filter(k=>k.mes===m||k.mes===ant)};
  const GENERICAS=/^(conta|contas|pagamento|pagto|pgto|mensalidade|mensal|boleto|plano|fatura|servico|servicos|taxa|tarifa|debito|credito|compra|transf|transferencia|enviado|enviada|recebido|minha|nossa|casa|cartao|valor|parcela|fixa|fixo|mais)$/;
  const nomeBate=(k,x)=>{const d=' '+norm(x.desc).replace(/[^a-z0-9]+/g,' ')+' ';return norm(k.nome).split(/[^a-z0-9]+/).filter(w=>w.length>=4&&!GENERICAS.test(w)).some(w=>d.includes(' '+w+' '))};
  /* sugestão: valor igual ao da conta, ou o nome dela na descrição; cada conta para uma linha só */
  const sugestao={},sugGrupo={};
  const sugerir=()=>{for(const k in sugestao)delete sugestao[k];for(const k in sugGrupo)delete sugGrupo[k];const usadas=new Set();fatSug=null;
    for(const passo of[(k,x)=>contaValor(k)===cv(x)&&nomeBate(k,x),(k,x)=>nomeBate(k,x)&&k.mes===x.data.slice(0,7)&&Math.abs(cv(x)-contaValor(k))<=contaValor(k)*0.35])
      for(const x of itens){if(sugestao[x.id]||!ehSaida(x)||ids.has(x.id)||contasImp.has(x.id)||x.rep||explicada(x))continue;
        const ks=candidatas(x).filter(k=>!usadas.has(k.id)&&passo(k,x));if(ks.length===1){sugestao[x.id]=ks[0].id;usadas.add(ks[0].id)}}
    /* um pagamento só para várias contas a pagar (aluguel + condomínio): só quando uma única combinação das contas ainda livres soma o valor */
    for(const x of itens){if(sugestao[x.id]||!ehSaida(x)||ids.has(x.id)||contasImp.has(x.id)||x.rep||explicada(x)||localFam(x))continue;
      /* uma conta sozinha com o mesmo valor deixa a escolha em aberto */
      const cs=candidatas(x).filter(k=>!usadas.has(k.id));if(cs.some(k=>contaValor(k)===cv(x)))continue;
      const gs=somaContas(cs,cv(x));if(gs.length===1){sugGrupo[x.id]=gs[0].map(k=>k.id).join(',');for(const k of gs[0])usadas.add(k.id)}}};
  /* nome de alguém cadastrado em Pessoas na descrição (Pix para o cônjuge): dinheiro que fica na família */
  const nomesFam=c.pessoas.map(p=>norm(p).split(/\s+/)[0]).filter(w=>w.length>=3),familia=n=>tipoDoc==='conta'&&/\b(pix|ted|doc|transf|transferencia)\b/.test(n)&&n.split(/[^a-z]+/).some(p=>p.length>=3&&nomesFam.some(w=>w===p||(p.length>=6&&w.startsWith(p))));
  /* com locais cadastrados, o Pix entre as contas da casa é transferência: sai de um local e entra no outro, sem virar gasto nem entrada */
  const outrosLocais=x=>{const mes=x.data.slice(0,7);return usaLocal&&localAtivo(opc.local,mes)?locais().filter(l=>l.id!==opc.local&&localAtivo(l.id,mes)):[]};
  const pessoasNaDesc=n=>{const ps=n.split(/[^a-z]+/);return c.pessoas.filter(p=>{const w=norm(p).split(/\s+/)[0];return w.length>=3&&ps.some(q=>q.length>=3&&(w===q||(q.length>=6&&w.startsWith(q))))})};
  const localFam=x=>{const n=norm(x.desc);if(tipoDoc!=='conta'||!familia(n))return null;const ps=pessoasNaDesc(n),ls=outrosLocais(x).filter(l=>(l.tipo==='conta'||l.tipo==='poupanca')&&ps.includes(l.dono));return ls.length===1?ls[0]:null};
  /* Pix, TED ou compra: gasto por natureza; o valor igual ao de uma fatura pode ser coincidência */
  const GASTO_NATO=/^(pix|ted|doc|transf)|pix enviado|transferencia enviada|\bcompra\b/;
  /* faturas do app ainda não quitadas, perto da data da linha (mês da data, o anterior e o seguinte) */
  const fatMes={},fatAbertas=x=>{if(tipoDoc!=='conta'||!ehSaida(x))return[];const m0=x.data.slice(0,7);
    if(!fatMes[m0]){fatMes[m0]=[];for(const m of[addMes(m0,-1),m0,addMes(m0,1)])for(const ct of c.cartoes.concat(['Crédito'])){const tot=totalFatura(m,ct);if(!(tot>0))continue;
        const pgs=pagamentosFatura(m,ct),vals=valoresPagamentos(pgs,tot),pago=sum(pgs,y=>vals.get(y));if(pago<tot)fatMes[m0].push({k:m+'|'+ct,m,ct,tot,falta:tot-pago,venc:vencFatura(m,ct),rot:(ct==='Crédito'?'crédito':ct)+' de '+nomeMes(m)})}}
    /* a mais provável primeiro: a que vence mais perto da data da linha (sem dia de vencimento nos Ajustes, o dia 10 do mês em que vence) */
    const perto=f=>dif(f.venc||mesVencFatura(f.m,f.ct)+'-10',x.data);return fatMes[m0].slice().sort((a,b)=>perto(a)-perto(b))};
  /* linha que pode ser pagamento de fatura: saída de R$ 10 ou mais do extrato da conta que nenhuma etapa anterior explicou
     (já importada, repetida, transferência, conta fixa) e que não é Pix, TED ou compra */
  const livreBase=x=>tipoDoc==='conta'&&ehSaida(x)&&cv(x)>=1000&&!salvoAqui(x)&&!x.rep&&!sugestao[x.id]&&!sugGrupo[x.id]&&!explicada(x)&&!localFam(x),
    livreFat=x=>livreBase(x)&&!GASTO_NATO.test(norm(x.desc));
  /* as que falam de fatura ("PAGTO FATURA", "DEB AUTOM CARTAO") têm a preferência; depois, a ordem do arquivo */
  const ordemFat=L=>L.slice().sort((a,b)=>(PAG_FATURA.test(norm(b.desc))?1:0)-(PAG_FATURA.test(norm(a.desc))?1:0));
  /* a fatura que cada saída paga: o valor é exatamente o que ainda falta, descontando as linhas já atribuídas a ela */
  let fatSug=null,fatSugSinal=null,fatUsado={};const fatSugs=()=>{if(fatSug&&fatSugSinal===sinal)return fatSug;fatSug={};fatSugSinal=sinal;const usado=fatUsado={};
    for(const x of ordemFat(itens.filter(livreFat))){const f=fatAbertas(x).find(q=>q.falta-(usado[q.k]||0)===cv(x));if(f){fatSug[x.id]=f;usado[f.k]=(usado[f.k]||0)+cv(x)}}
    return fatSug};
  const fatDe=x=>fatSugs()[x.id]||null;
  /* nota da linha: a fatura sugerida, ou (Pix, TED, compra) uma fatura em aberto com o mesmo valor, só como aviso */
  const pagaFat=x=>{const f=fatDe(x)||(livreBase(x)&&GASTO_NATO.test(norm(x.desc))?(fatSugs(),fatAbertas(x).find(q=>q.falta-(fatUsado[q.k]||0)===cv(x))):null);return f?f.rot:''};
  const tipoInicial=x=>{const saida=ehSaida(x),n=norm(x.desc);
    if(ids.has(x.id)||contasImp.has(x.id)||x.rep||transfJa(x)||fatJa(x)||contasJa(x))return'ignorar';
    const lf=localFam(x);
    if(saida){if(sugestao[x.id])return'c:'+sugestao[x.id];if(sugGrupo[x.id])return'cs:'+sugGrupo[x.id];if(lf)return parece(x)?'ignorar':'t:'+lf.id;
      /* com locais, a saída com o valor da fatura já marca a fatura como paga */
      {const f=fatDe(x);if(f&&!GASTO_NATO.test(n)&&usaLocal&&localAtivo(opc.local,x.data.slice(0,7)))return'f:'+f.k}
      return familia(n)||PAG_FATURA.test(n)||(pagaFat(x)&&!GASTO_NATO.test(n))||/estorno|aplicacao|resgate|\baplic\b|\bres aplic|transferencia entre contas|\bmesma titularidade|\b(pix|pagamento|transferencia)( enviado| enviada)? (com|no|pelo) (cartao|credito)|^pix (cartao|credito)\b/.test(n)?'ignorar':'gasto'}
    if(parece(x))return'ignorar';
    if(lf)return't:'+lf.id;
    if(tipoDoc!=='fatura'&&entAprendida[n]&&tiposEnt.includes(entAprendida[n])){x.tent=x.tent||entAprendida[n];return'entrada'}
    /* crédito de empresa ("PIX RECEBIDO EMPRESA X S A", "TED ... LTDA") de valor alto: provavelmente salário */
    if(tipoDoc==='conta'&&cv(x)>=50000&&!familia(n)&&!/estorno|reembolso|devolu|resgate|rendimento|cashback/.test(n)&&(/\s(s a|s\/a|s\.a\.?)$|\b(ltda|eireli|epp)\b|\bspe\b/.test(n.trim())&&!/\bde (s a|s\/a)$/.test(n.trim())))return'entrada';
    if(sinal==='negativo'&&/salario|folha|proventos|vencimentos/.test(n))return'entrada';
    if(tipoDoc==='beneficio'&&/credito|recarga|disponibiliz|deposito|beneficio/.test(n))return'entrada';
    return'ignorar'};
  const linhas=[],lista=h('div',{class:'imp-lista'});
  const tiposEnt=c.tiposEntrada,entPadrao=tipoDoc==='beneficio'?((tiposEnt.find(k=>/alimenta|refei/.test(norm(k)))||tiposEnt.find(k=>/benef/.test(norm(k))))||tiposEnt[0]):tiposEnt.includes('Salário')?'Salário':tiposEnt[0];
  const totalBox=h('p',{class:'banner','role':'status',hidden:true});
  const desenharTotal=()=>{const t=conferirTotal(Object.assign({},r,{tipo:tipoDoc}),itens,sinal);totalBox.hidden=!t;if(t){totalBox.textContent=t.texto;totalBox.className='banner'+(t.ok===true?' ok':t.ok===false?' aviso':'')}};
  const desenhar=()=>{sugerir();desenharTotal();linhas.length=0;lista.replaceChildren(...itens.map(x=>{
    const ks=ehSaida(x)?candidatas(x):[],gs=ks.length>1?somaContas(ks,cv(x)):[];
    const tipo=h('select',{'aria-label':'O que fazer com '+x.desc},[['gasto','Gasto'],['entrada','Entrada'],['ignorar','Não lançar']].concat(ks.map(k=>['c:'+k.id,'Pagar: '+k.nome+(k.mes!==x.data.slice(0,7)?' ('+nomeMes(k.mes)+')':'')]),gs.map(g=>['cs:'+g.map(k=>k.id).join(','),'Pagar juntas: '+g.map(k=>k.nome).join(' + ')]),outrosLocais(x).map(l=>['t:'+l.id,(ehSaida(x)?'Transf. para ':'Transf. de ')+localRot(l)]),usaLocal&&localAtivo(opc.local,x.data.slice(0,7))?fatAbertas(x).map(f=>['f:'+f.k,'Pagar fatura: '+f.rot]):[]).map(([v,l])=>h('option',{value:v},l)));
    tipo.value=tipoInicial(x);
    const cat=h('select',{'aria-label':'Categoria de '+x.desc,onchange(){x.cat=cat.value}}),tent=h('select',{'aria-label':'Tipo de entrada de '+x.desc,onchange(){x.tent=tent.value}});
    const encher=(sel,lista,val)=>{if(sel.options.length)return;sel.append(...lista.map(k=>h('option',{value:k},k)));sel.value=lista.includes(val)?val:lista[0]};
    const aviso=ids.has(x.id)||contasImp.has(x.id)?'Já importado antes':transfJa(x)?'Transferência já lançada':fatJa(x)?'Pagamento de fatura já lançado':contasJa(x)?'Contas fixas já pagas: '+nomesGrupo(grupoPago.get(x)):parece(x)?'Parece já lançado':x.rep?'Repetido em outra aba da planilha':'';
    if(aviso&&!ids.has(x.id)&&tipo.value==='gasto')tipo.value='ignorar';
    const extra=[quemDe(x)!==opc.quem?quemDe(x):'',x.parc?'parcela '+x.parc.parcela+' de '+x.parc.parcelas:'',tipoDoc==='conta'&&ehSaida(x)?formaDaLinha(x.desc,tipoDoc):'',credImp&&mesGasto(x)!==x.data.slice(0,7)?'fatura de '+nomeMes(mesGasto(x)):'',ehSaida(x)&&familia(norm(x.desc))?'parece transferência na família':'',pagaFat(x)&&!PAG_FATURA.test(norm(x.desc))?'mesmo valor da fatura '+pagaFat(x)+(GASTO_NATO.test(norm(x.desc))?': se for o pagamento dela, escolha '+(usaLocal?'"Pagar fatura"':'"Não lançar"'):': parece o pagamento dela'):''].filter(Boolean).join(' · ');
    /* o select corta nomes compridos no celular: a escolha aparece por extenso embaixo */
    const dest=h('small',{class:'note imp-dest',hidden:true}),porExtenso=()=>{const v=tipo.value;
      if(v.startsWith('c:')){const k=ks.find(q=>q.id===v.slice(2));return k?'Marca como paga a conta fixa "'+k.nome+'" de '+nomeMes(k.mes)+'.':''}
      if(v.startsWith('cs:')){const g=gs.find(q=>'cs:'+q.map(k=>k.id).join(',')===v);return g?'Marca como pagas juntas as contas fixas '+nomesGrupo(g)+', cada uma com o valor dela.':''}
      if(v.startsWith('f:')){const f=fatAbertas(x).find(q=>'f:'+q.k===v);if(!f)return'';const outras=sum(linhas.filter(l2=>l2.x!==x&&l2.tipo.value===v),l2=>cv(l2.x)),falta=f.falta-outras;
        const dup=pagamentosFatura(f.m,f.ct).some(q=>q.dataPago===x.data&&numOk(q.valor)&&cents(q.valor)===cv(x)&&(q.local||'')===opc.local)||linhas.some(l2=>l2.x!==x&&l2.tipo.value===v&&l2.x.data===x.data&&cv(l2.x)===cv(x));
        if(dup)return'⚠ Já existe um pagamento igual (mesmo dia e valor) nesta fatura: o app guarda um só. Lance pela tela da fatura com o valor somado, ou escolha "Não lançar".';
        return'Registra o pagamento da fatura '+f.rot+', saindo de "'+((localDe(opc.local)||{}).nome||'')+'".'+(outras?' Outras linhas deste arquivo já pagam '+brl(outras)+' dela.':'')+(falta<=0?' ⚠ A fatura já fica paga pelas outras linhas.':cv(x)<falta?' Ainda ficam '+brl(falta-cv(x))+' a pagar.':cv(x)>falta?' ⚠ O valor passa '+brl(cv(x)-falta)+' do que falta nesta fatura.':' A fatura fica quitada.')}
      if(v.startsWith('t:')){const a='"'+((localDe(opc.local)||{}).nome||'')+'"',b='"'+localRot(localDe(v.slice(2))||{nome:''})+'"';return'Transferência: sai de '+(ehSaida(x)?a:b)+' e entra em '+(ehSaida(x)?b:a)+'.'}return''};
    const el=h('div',{class:'imp-item'},
      h('div',{class:'imp-top'},h('span',{class:'imp-desc'},x.desc),h('b',{class:'num '+(x.valor<0?'neg':'')},brl(Math.round(x.valor*100)))),
      h('div',{class:'imp-sub'},h('span',{class:'note'},dataBR(x.data)+(extra?' · '+extra:'')+(aviso?' · '+aviso:'')),tipo,cat,tent),dest);
    const vis=()=>{const tx=porExtenso();dest.textContent=tx;dest.hidden=!tx;cat.hidden=tipo.value!=='gasto';tent.hidden=tipo.value!=='entrada';
      if(!cat.hidden)encher(cat,c.categorias,x.cat);if(!tent.hidden)encher(tent,tiposEnt,x.tent||entPadrao);el.classList.toggle('off',tipo.value==='ignorar');el.classList.toggle('conta',tipo.value.startsWith('c:')||tipo.value.startsWith('cs:')||tipo.value.startsWith('t:')||tipo.value.startsWith('f:'))};
    tipo.addEventListener('change',()=>{vis();for(const l of linhas)if(l.tipo!==tipo&&l.tipo.value.startsWith('f:'))l.vis();conta()});linhas.push({x,tipo,cat,tent,vis});return el}));for(const l of linhas)l.vis();conta()};
  /* parcela prevista (criada pela fatura anterior) que esta fatura traz com outro valor: lançar acerta o valor */
  const acertaPrev=l=>{if(l.tipo.value!=='ignorar'||!parece(l.x))return false;const r=regCasado.get(l.x);return!!r&&!!r.prevista&&cents(r.valor)!==cv(l.x)};
  const conta=()=>{let ng=0,vg=0,ne=0,ve=0,nc=0,vc=0,nt=0,vt=0,nf=0,vf=0;const np=linhas.filter(acertaPrev).length;for(const l of linhas){const v=cv(l.x);if(l.tipo.value==='gasto'){ng++;vg+=v}else if(l.tipo.value==='entrada'){ne++;ve+=v}else if(l.tipo.value.startsWith('c:')){nc++;vc+=v}else if(l.tipo.value.startsWith('cs:')){nc+=l.tipo.value.split(',').length;vc+=v}else if(l.tipo.value.startsWith('t:')){nt++;vt+=v}else if(l.tipo.value.startsWith('f:')){nf++;vf+=v}}
    if(usaLocal){const n=linhas.filter(l=>l.tipo.value!=='ignorar'&&!localAtivo(opc.local,l.x.data.slice(0,7))).length;avisoLocal.hidden=!n;
      if(n)avisoLocal.textContent='⚠ '+n+(n===1?' lançamento é de antes':' lançamentos são de antes')+' de '+nomeMes(localDe(opc.local).desde)+', quando "'+localDe(opc.local).nome+'" começa a contar: '+(n===1?'ele entra sem local e não mexe':'eles entram sem local e não mexem')+' nos saldos.'}
    resumo.textContent=ng+(ng===1?' gasto':' gastos')+' ('+brl(vg)+') e '+ne+(ne===1?' entrada':' entradas')+' ('+brl(ve)+') serão lançados'+(nc?'; '+nc+(nc===1?' conta fixa será marcada como paga':' contas fixas serão marcadas como pagas')+' ('+brl(vc)+')':'')+(nt?'; '+nt+(nt===1?' transferência entre locais':' transferências entre locais')+' ('+brl(vt)+')':'')+(nf?'; '+nf+(nf===1?' pagamento de fatura':' pagamentos de fatura')+' ('+brl(vf)+')':'')+(np?'; '+np+(np===1?' parcela prevista terá o valor acertado pela fatura':' parcelas previstas terão o valor acertado pela fatura'):'')+'.';btnOk.disabled=!(ng+ne+nc+nt+nf+np);
    /* o que fica em "Não lançar" e faz diferença: estorno na fatura (a fatura do app fica maior) e linhas do extrato de um local (o saldo do local não acompanha o banco) */
    const fora=linhas.filter(l=>l.tipo.value==='ignorar'&&!ids.has(l.x.id)&&!contasImp.has(l.x.id)&&!l.x.rep&&!transfJa(l.x)&&!fatJa(l.x)&&!contasJa(l.x)&&!parece(l.x)),av=[];
    if(tipoDoc==='fatura'){const es=fora.filter(l=>!ehSaida(l.x)&&!PAG_FATURA.test(norm(l.x.desc))&&!/\b(pagamento|pagto|pgto)\b/.test(norm(l.x.desc))),v=sum(es,l=>cv(l.x));
      if(es.length)av.push('⚠ '+es.length+(es.length===1?' estorno ou crédito':' estornos ou créditos')+' de '+brl(v)+' não '+(es.length===1?'entra':'entram')+': a fatura no app fica '+brl(v)+' maior que a do banco. Para acertar, deixe em "Não lançar" a compra estornada ou diminua o valor dela.')}
    if(usaLocal&&fora.length){const sd=sum(fora.filter(l=>ehSaida(l.x)),l=>cv(l.x)),en=sum(fora.filter(l=>!ehSaida(l.x)),l=>cv(l.x));
      av.push(fora.length+(fora.length===1?' linha em "Não lançar" não mexe':' linhas em "Não lançar" não mexem')+' no saldo de "'+localDe(opc.local).nome+'" (saídas '+brl(sd)+', entradas '+brl(en)+'). Se o dinheiro saiu ou entrou mesmo, escolha Gasto, Entrada ou Transferir.')}
    avisoFora.textContent=av.join(' ');avisoFora.hidden=!av.length};
  const selSinal=h('select',{id:'imp-sinal',onchange(e){sinal=e.target.value;desenhar()}},h('option',{value:'negativo',selected:sinal==='negativo'},'com sinal de menos (conta)'),h('option',{value:'positivo',selected:sinal==='positivo'},'sem sinal (fatura do cartão)'));
  const btnOk=h('button',{type:'submit',class:'btn primary'},'Lançar');
  const usaLocal=!!opc.local&&!!localDe(opc.local)&&!credImp;
  const avisoLocal=h('p',{class:'banner aviso',role:'status',hidden:true});
  const lancar=async ev=>{ev.preventDefault();if(btnOk.disabled)return;err.hidden=true;
    /* a mesma conta fixa não pode ser paga por duas linhas */
    {const pf={};for(const l of linhas)if(l.tipo.value.startsWith('f:'))(pf[l.tipo.value]=pf[l.tipo.value]||[]).push(l);
      for(const k in pf){const L=pf[k];{const p0=k.indexOf('|'),mf=k.slice(2,p0),ct=k.slice(p0+1),tem=new Set(pagamentosFatura(mf,ct).map(q=>(q.dataPago||'')+'|'+(numOk(q.valor)?cents(q.valor):'-')+'|'+(q.local||'')));
          const rep=L.find(l=>tem.has(l.x.data+'|'+cv(l.x)+'|'+opc.local));if(rep){err.textContent='A fatura já tem um pagamento de '+brl(cv(rep.x))+' em '+dataBR(rep.x.data)+' saindo deste local: o app guarda um pagamento por dia e valor. Se for outro pagamento, lance pela tela da fatura com o valor somado.';err.hidden=false;return}}
        if(L.length<2)continue;const f=fatAbertas(L[0].x).find(q=>'f:'+q.k===k);if(!f)continue;
        const igual=L.find((l,i)=>L.some((l2,j)=>j<i&&l2.x.data===l.x.data&&cv(l2.x)===cv(l.x)));
        if(igual){err.textContent='Duas linhas de '+brl(cv(igual.x))+' no dia '+dataBR(igual.x.data)+' pagam a fatura '+f.rot+': o app guarda um pagamento por dia e valor. Lance uma delas e some o valor na outra pela tela da fatura.';err.hidden=false;return}
        const tot=sum(L,l=>cv(l.x));if(tot>f.falta){err.textContent='As linhas marcadas para a fatura '+f.rot+' somam '+brl(tot)+', mais do que falta pagar nela ('+brl(f.falta)+'). Confira qual linha paga qual fatura.';err.hidden=false;return}}}
    const esc={};for(const l of linhas){const v=l.tipo.value,ks2=v.startsWith('c:')?[v.slice(2)]:v.startsWith('cs:')?v.slice(3).split(','):[];
      for(const k of ks2){if(esc[k]){err.textContent='A conta "'+((rows('contas').find(q=>q.id===k)||{}).nome||'')+'" foi escolhida em duas linhas. Escolha uma só.';err.hidden=false;return}esc[k]=1}}
    btnOk.disabled=true;
    try{const agora=Date.now(),G=[],E=[],C=[],T=[],F=[],AJ=[];let i=0,semLocal=0,jaPagas=0,fut=0;
      for(const l of linhas){const x=l.x,v=Math.round(Math.abs(x.valor)*100)/100;i++;
        /* linha que é uma parcela prevista (criada pela fatura anterior): fica a da fatura, com o valor dela */
        if(l.tipo.value==='ignorar'&&parece(x)){const r=regCasado.get(x);if(r&&r.prevista&&rows('gastos').some(g=>g.id===r.id)){const n=Object.assign({},r,{valor:v});delete n.prevista;AJ.push(n)}}
        if(l.tipo.value==='gasto'){const mes=mesGasto(x),off=Math.max(0,mesesEntre(x.data.slice(0,7),mes));
          const o={id:x.id,descricao:cortar(x.desc,80),categoria:l.cat.value,forma:tipoDoc==='conta'?formaDaLinha(x.desc,tipoDoc):opc.forma,cartao:opc.cartao,data:x.data,essencial:false,quem:quemDe(x),valor:v,mes,ano:anoDe(mes),criado:agora+i,importado:true};if(usaLocal&&localAtivo(opc.local,mes))o.local=opc.local;else if(usaLocal)semLocal++;
          if(off)o.desloc=off;G.push(o);
          /* compra parcelada da fatura: a parcela fica marcada como parcela (como no lançamento à mão) e as seguintes entram nas próximas faturas;
             código fixo por compra e parcela, então importar de novo ou importar a fatura seguinte não repete */
          if(credImp&&x.parc){const p=x.parc,base=descSemParc(x.desc),gk='imp-'+hashTxt(norm(base)+'|'+x.data+'|'+cv(x)+'|'+p.parcelas+'|'+norm(opc.cartao));
            o.parcela=p.parcela;o.parcelas=p.parcelas;o.grupo=gk;
            for(let q=p.parcela+1;q<=p.parcelas;q++){if(parcJa(x,q))continue;const mq=addMes(mes,q-p.parcela);
              G.push(Object.assign({},o,{id:gk+'-'+q,descricao:cortar(base+' Parcela '+q+' de '+p.parcelas,80),parcela:q,mes:mq,ano:anoDe(mq),criado:agora+i,prevista:true}));fut++}}}
        else if(l.tipo.value==='entrada'){const mes=x.data.slice(0,7);E.push(Object.assign({id:x.id,tipo:l.tent.value,descricao:cortar(x.desc,80),valor:v,data:x.data,quem:opc.quem,mes,ano:anoDe(mes),criado:agora+i,importado:true},usaLocal&&localAtivo(opc.local,mes)?{local:opc.local}:(usaLocal&&semLocal++,{})))}
        else if(l.tipo.value.startsWith('c:')){const k=rows('contas').find(q=>q.id===l.tipo.value.slice(2));if(!k||k.pago){jaPagas++;continue}
          const o=Object.assign({},k,{pago:true,dataPago:x.data,valor:v,quem:opc.quem,imp:x.id});if(!o.forma)o.forma=formaDaLinha(x.desc,tipoDoc);
          /* local: o do extrato, se vale nessa data; senão fica o que a conta já tinha */
          if(usaLocal&&localAtivo(opc.local,x.data.slice(0,7)))o.local=opc.local;else if(usaLocal&&!o.local)semLocal++;
          C.push(o)}
        else if(l.tipo.value.startsWith('cs:')){
          /* várias contas pagas por uma linha: cada uma fica paga com o próprio valor, a data e o código da linha (importar de novo não repete) */
          for(const id of l.tipo.value.slice(3).split(',')){const k=rows('contas').find(q=>q.id===id);if(!k||k.pago){jaPagas++;continue}
            const o=Object.assign({},k,{pago:true,dataPago:x.data,valor:contaValor(k)/100,quem:opc.quem,imp:x.id});if(!o.forma)o.forma=formaDaLinha(x.desc,tipoDoc);
            if(usaLocal&&localAtivo(opc.local,x.data.slice(0,7)))o.local=opc.local;else if(usaLocal&&!o.local)semLocal++;
            C.push(o)}}
        else if(l.tipo.value.startsWith('t:')){const o=l.tipo.value.slice(2),mes=x.data.slice(0,7),sai=ehSaida(x);
          if(!localAtivo(o,mes)||!localAtivo(opc.local,mes)){semLocal++;continue}
          T.push({id:x.id,tipo:'transf',de:sai?opc.local:o,para:sai?o:opc.local,valor:v,data:x.data,mes,descricao:cortar(x.desc,80),criado:agora+i,importado:true})}
        else if(l.tipo.value.startsWith('f:')){const k=l.tipo.value.slice(2),p0=k.indexOf('|'),mf=k.slice(0,p0),ct=k.slice(p0+1);
          if(!usaLocal||!localAtivo(opc.local,x.data.slice(0,7))){semLocal++;continue}
          /* cada pagamento é um registro próprio da fatura, com o código da linha do extrato (importar de novo não repete) */
          F.push({id:x.id,tipo:'fatura',mes:mf,cartao:ct,local:opc.local,dataPago:x.data,valor:v,criado:agora+i,importado:true})}}
      /* ignorar: um lançamento que já existe nunca é sobrescrito */
      for(let k=0;k<G.length;k+=500)await putMany('gastos',G.slice(k,k+500),{novo:true,ignorar:true});
      for(const o of AJ)await put('gastos',o);
      for(let k=0;k<E.length;k+=500)await putMany('entradas',E.slice(k,k+500),{novo:true,ignorar:true});
      for(const o of C)await put('contas',o);
      for(let k=0;k<T.length;k+=500)await putMany('movs',T.slice(k,k+500),{novo:true,ignorar:true});
      if(F.length){await putMany('movs',F,{novo:true,ignorar:true});for(const o of F)ensureYear(anoDe(o.mes))}
      for(const y of new Set(G.concat(E).map(o=>o.ano)))ensureYear(y);
      dlg.close();toast((G.length-fut)+(G.length-fut===1?' gasto':' gastos')+(fut?' (mais '+fut+(fut===1?' parcela seguinte':' parcelas seguintes')+' nas próximas faturas)':'')+' e '+E.length+(E.length===1?' entrada lançada':' entradas lançadas')+(C.length?'; '+C.length+(C.length===1?' conta fixa paga':' contas fixas pagas'):'')+(T.length?'; '+T.length+(T.length===1?' transferência':' transferências'):'')+(F.length?'; '+F.length+(F.length===1?' fatura paga':' pagamentos de fatura'):'')+'.'+(AJ.length?' Parcela'+(AJ.length===1?' prevista confirmada':'s previstas confirmadas')+' pela fatura.':'')+(semLocal?' '+semLocal+(semLocal===1?' ficou':' ficaram')+' sem local por ser de antes do início do local.':'')+(jaPagas?' '+jaPagas+(jaPagas===1?' conta já estava paga e ficou':' contas já estavam pagas e ficaram')+' de fora.':''));
    }catch(e){if(!(e&&e.shown)){err.textContent='Não foi possível lançar. Tente de novo.';err.hidden=false}btnOk.disabled=false}};
  const nomes={conta:'Extrato da conta',fatura:'Fatura'+(opc.cartao?' do '+opc.cartao:' do cartão')+(opc.mesFatura?' de '+nomeMes(opc.mesFatura):''),beneficio:'Cartão alimentação/refeição'};
  dlg.replaceChildren(h('form',{novalidate:true,onsubmit:lancar,class:'imp'},h('h2',{id:'dlg-title'},'Conferir lançamentos'),
    h('p',{class:'note'},r.itens.length+(r.itens.length===1?' lançamento encontrado':' lançamentos encontrados')+' · '+nomes[tipoDoc]+' · '+opc.quem+'. Ajuste a categoria e escolha "Não lançar" no que não for gasto (pagamento de fatura, transferência entre contas).'+(abertas.length?' Quando uma saída paga uma conta fixa, escolha "Pagar conta".':'')+(usaLocal&&locais().length>1?' Dinheiro que só mudou de um local seu para outro (Pix para a conta do cônjuge, poupança): escolha "Transferir".':'')+(usaLocal&&c.cartoes.length?' O débito da fatura do cartão: escolha "Pagar fatura".':'')),
    totalBox,r.semSinal?h('p',{class:'banner aviso'},'⚠ Este arquivo não mostra se cada valor é entrada ou saída. Confira o que fazer em cada linha.'):null,avisoLocal,
    h('div',{class:'fld'},h('label',{for:'imp-sinal'},'Neste arquivo, as saídas aparecem'),selSinal),
    lista,resumo,avisoFora,err,
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn ghost',onclick:()=>dlg.close()},'Cancelar'),btnOk)));
  desenhar();mostraDlg(dlg);
}

/* outros lançamentos (toque longo no "+ Gasto" ou no "⋯") */
function menuLancar(){
  const dlg=$('#dlg'),fechar=fn=>()=>{fn()};
  const s=locais().length?saldosLocais(S.mes):null,fats=s&&!s.falta&&s.temAtivo?s.faturas.filter(f=>f.pend&&!f.pg||f.falta&&!f.pend):[];
  const op=[['saida','Gasto',()=>formGasto()],['entrada','Entrada',()=>formEntrada()],['contas','Conta fixa',()=>formConta()],['escudo','Reserva ou investimento',()=>formReserva()]];
  if(locais().length>1)op.push(['transf','Transferir ou sacar',()=>formTransf()]);
  for(const f of fats.concat(s&&!s.falta&&s.temAtivo?faturasVencendo(S.mes):[]))op.push(['cartao','Pagar fatura '+(f.cartao==='Crédito'?'do crédito':f.cartao)+(f.mes!==S.mes?' de '+nomeMes(f.mes):'')+' · '+brl(f.falta||f.total),()=>formFatura(f.mes,f.cartao,f.total,null,{novo:true})]);
  if(locais().length)op.push(['antecipar','Antecipar fatura do cartão',()=>abrirAntecipar()]);
  op.push(['mes','Calendário de vencimentos',()=>abrirCalendario(S.mes)]);if(rows('gastos').some(g=>g.marcador))op.push(['marcador','Marcadores',()=>abrirMarcadores()]);
  op.push(['importar','Importar extrato',()=>abrirImportar()],['busca','Buscar em todos os meses',()=>abrirBusca()]);
  dlg.replaceChildren(h('div',{class:'folha menu-lancar'},h('h2',{id:'dlg-title'},'Lançar em '+nomeMes(S.mes)),
    h('div',{class:'menu-ops'},op.map(([i,l,fn])=>h('button',{type:'button',class:'menu-op',onclick:fechar(fn)},h('span',{class:'mi icq acc','aria-hidden':'true'},svgIco(i,20)),h('span',null,l)))),
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg);
}
/* busca em todos os anos: quanto foi gasto com algo e quando */
function abrirBusca(){
  const dlg=$('#dlg'),q=h('input',{type:'search',id:'busca-q',placeholder:'Ex.: farmácia, Uber, Nubank',autocomplete:'off',value:S.busca||'','aria-label':'Buscar'});
  const tipo=h('select',{id:'busca-tipo','aria-label':'O que buscar'},[['gastos','Gastos'],['entradas','Entradas'],['contas','Contas fixas'],['tudo','Tudo']].map(([v,l])=>h('option',{value:v,selected:v===(S.buscaTipo||'gastos')},l)));
  const res=h('div',{class:'busca-res','aria-live':'polite'});let t=0;
  const anos=()=>{const a=new Set(S.mode==='cloud'&&S.anos?S.anos:[]);for(const k in S.store){const m=k.match(/:(\d{4})$/);if(m)a.add(Number(m[1]))}a.add(anoDe(S.mes));return[...a]};
  const desenhar=()=>{if(!dlg.open||!dlg.contains(q))return;S.busca=q.value;S.buscaTipo=tipo.value;
    if(S.mode==='cloud'&&!S.anosOk){res.replaceChildren(h('p',{class:'note'},S.anosErro?'Sem conexão para buscar em todos os anos. Tente de novo em instantes.':'Carregando os anos…'));clearTimeout(t);t=setTimeout(desenhar,500);return}
    const ys=anos();for(const y of ys)ensureYear(y);
    const falta=faltando(ys.flatMap(y=>YEARLY.map(c=>keyOf(c,y))));
    /* ano que falhou ao carregar: avisa (o app tenta de novo sozinho) em vez de ficar em "Carregando" */
    if(falta.length){const erro=falta.some(k=>S.falhas.has(k))||!navigator.onLine;
      res.replaceChildren(h('p',{class:'note'},erro?'Sem conexão para buscar em '+(new Set(falta.map(k=>k.slice(-4))).size>1?'alguns anos':'um dos anos')+'. Tentando de novo…':'Carregando os lançamentos de todos os anos…'));clearTimeout(t);t=setTimeout(desenhar,erro?1500:400);return}
    const termo=norm(q.value.trim());if(termo.length<2){res.replaceChildren(h('p',{class:'note'},'Digite pelo menos 2 letras. A busca olha descrição, categoria, marcador, forma, cartão, pessoa e local, em todos os meses.'));return}
    const cols=tipo.value==='tudo'?['gastos','entradas','contas']:[tipo.value],achou=[];
    for(const col of cols)for(const x of rows(col)){
      const txt=norm([x.descricao,x.categoria,x.tipo,x.nome,x.forma,x.cartao,x.quem,localNome(x.local),x.marcador].filter(Boolean).join(' '));if(!txt.includes(termo))continue;
      const v=col==='contas'?contaValor(x):cents(x.valor);achou.push({col,x,v:col==='entradas'?v:-v,mes:col==='gastos'?mesVisto(x):x.mes,data:col==='contas'?x.dataPago||'':x.data||''})}
    if(!achou.length){res.replaceChildren(h('p',{class:'empty'},'Nada encontrado com "'+q.value.trim()+'".'));return}
    achou.sort((a,b)=>b.mes.localeCompare(a.mes)||b.data.localeCompare(a.data));
    /* entradas e saídas somadas à parte (juntar salário com gastos não diria nada) */
    const soma=()=>({s:0,e:0}),T=soma(),porAno={},porMes={};
    for(const a of achou){const y=a.mes.slice(0,4),k=a.v>0?'e':'s',v=Math.abs(a.v);T[k]+=v;(porAno[y]=porAno[y]||soma())[k]+=v;(porMes[a.mes]=porMes[a.mes]||soma())[k]+=v}
    const fmt=o=>[o.s||!o.e?(T.e?'saídas ':'')+brl(o.s):'',o.e?(T.s?'entradas ':'')+brl(o.e):''].filter(Boolean).join(' e ');
    const LIM=150,out=[h('p',{class:'busca-tot num'},T.s&&T.e?[h('b',null,brl(T.s)),' de saídas e ',h('b',{class:'pos'},brl(T.e)),' de entradas']:h('b',null,brl(T.s||T.e)),' em '+achou.length+(achou.length===1?' lançamento':' lançamentos')),
      h('p',{class:'note num'},Object.keys(porAno).sort().reverse().map(y=>y+': '+fmt(porAno[y])).join(' · '))];
    let mesAtual='';
    for(const a of achou.slice(0,LIM)){if(a.mes!==mesAtual){mesAtual=a.mes;out.push(h('h3',{class:'sub num'},nomeMes(a.mes)+' · '+fmt(porMes[a.mes])))}
      const x=a.x,tit=a.col==='contas'?x.nome:a.col==='entradas'?(x.descricao?x.tipo+' · '+x.descricao:x.tipo):(x.descricao||x.categoria);
      out.push(h('button',{type:'button',class:'fat-item',onclick:()=>abrirRegistro(a.col,x),title:'Abrir'},h('span',{class:'fd num'},a.data?diaMes(a.data):'—'),
        h('span',{class:'ft'},tit,h('small',null,[a.col==='gastos'?x.categoria:a.col==='contas'?'Conta fixa':'Entrada',x.forma?x.forma+(x.cartao?' '+x.cartao:''):'',x.parcelas?x.parcela+'/'+x.parcelas:'',x.quem].filter(Boolean).join(' · '))),
        h('b',{class:'num '+(a.v>0?'pos':'')},brl(Math.abs(a.v)))))}
    if(achou.length>LIM)out.push(h('p',{class:'note'},'Mostrando os '+LIM+' mais recentes. O total acima conta todos.'));
    res.replaceChildren(...out)};
  q.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(desenhar,180)});tipo.addEventListener('change',desenhar);
  dlg.replaceChildren(h('div',{class:'folha busca'},h('h2',{id:'dlg-title'},'Buscar em todos os meses'),h('div',{class:'busca-campos'},q,tipo),res,
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg);desenhar();q.focus();
}

/* ---------- render ---------- */
let raf=0,pending=false;
function schedule(){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;render()})}
/* seletor de mês do cabeçalho: setas e o mês, que abre a escolha (com "Mês atual" e PDF) */
function pilulaMes(){const m=S.mes,n=MESES[Number(m.slice(5))-1];
  return h('div',{class:'pilula',role:'group','aria-label':'Mês'},h('button',{type:'button','aria-label':'Mês anterior',disabled:m<=limMes().min,onclick:()=>go(addMes(S.mes,-1))},svgIco('esq',18)),
    h('button',{type:'button',class:'pil-mes num',onclick:escolherMes,title:'Escolher o mês','aria-label':nomeMes(m)+': escolher o mês, ir para o mês atual ou exportar PDF'},n.slice(0,3),h('span',{class:'pil-ano'},h('span',{class:'pil-sec'},m.slice(0,2)),m.slice(2,4)),m!==hoje().slice(0,7)?h('i',{class:'pil-fora','aria-hidden':'true'}):null),
    h('button',{type:'button','aria-label':'Próximo mês',disabled:m>=limMes().max,onclick:()=>go(addMes(S.mes,1))},svgIco('dir',18)))}
function render(force){
  const app=$('#app'),ae=document.activeElement;
  if(!force&&ae&&app.contains(ae)&&/^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)&&ae.type!=='checkbox'){pending=true;return}
  pending=false;
  const y=window.scrollY;
  /* dia de fechamento, vencimento e limite digitados e ainda não salvos: uma atualização vinda do outro celular não apaga */
  const digitado=[...app.querySelectorAll('form.fech input[data-sujo]')].map(e=>[e.getAttribute('aria-label'),e.value]);
  S.mesPronto=false;memoSaldos=new Map();let nos;try{nos=[S.mode==='connecting'?h('p',{class:'empty'},'Conectando…'):S.mode==='falha'?viewFalha():S.mode==='login'?viewLogin():S.naoMembro?viewNaoMembro():S.view==='periodos'?viewPeriodos():S.view==='ajustes'?viewAjustes():viewMes()].flat(9).filter(Boolean)}finally{memoSaldos=null}
  app.replaceChildren(...nos);
  if(digitado.length)for(const e of app.querySelectorAll('form.fech input'))for(const[k,v]of digitado)if(e.getAttribute('aria-label')===k){e.value=v;e.dataset.sujo='1'}
  $('#sair').hidden=S.mode!=='cloud';
  const us=$('#usuario');us.hidden=S.mode!=='cloud'||!S.email;if(!us.hidden){us.replaceChildren(h('span',{class:'ola'},'Olá, '),h('b',null,euNome()));us.title='Conectado como '+S.email}document.querySelector('.tabs').hidden=S.mode==='login'||S.mode==='connecting'||S.mode==='falha';
  if($('#nav-mais')){const dentro=S.mode==='cloud'||S.mode==='local',vm=vistaMes()&&dentro&&!S.naoMembro;
    $('#nav-mais').style.visibility=vm&&S.mesPronto?'':'hidden';$('#nav-mais').disabled=!(vm&&S.mesPronto);
    $('#tela-tit').textContent=!dentro||S.naoMembro?'Finanças da casa':S.view==='mes'?MESES[Number(S.mes.slice(5))-1]:S.view==='lancamentos'?'Lançamentos':S.view==='contas'?'Contas':S.view==='periodos'?'Períodos':'Ajustes';
    $('#top-mes').replaceChildren(vm?pilulaMes():'');$('#top-aj').hidden=!dentro||S.naoMembro;
    if(S.view==='ajustes')$('#top-aj').setAttribute('aria-current','page');else $('#top-aj').removeAttribute('aria-current')}
  window.scrollTo(0,y);
  document.querySelectorAll('.tabs a').forEach(a=>{if(a.dataset.view===S.view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  const st=$('#status'),sp=st.querySelector('span');
  const allLoaded=[...S.subs].every(k=>S.loaded.has(k));
  const set=(cls,txt,dica)=>{st.className='status'+(cls?' '+cls:'');sp.textContent=txt;st.title=dica||txt};
  if(S.mode==='local')set('off','Demonstração','Modo de demonstração: nada é salvo');
  else if(S.mode==='falha')set('off','Sem conexão','O aplicativo não terminou de carregar');
  else if(S.mode==='login')set('','Desconectado');
  else if(S.mode==='connecting')set('','Conectando…');
  else if(!navigator.onLine||S.falhas.size||(S.mode==='cloud'&&S.anosErro)||(S.slow&&!allLoaded))set('off','Sem conexão','Sem resposta do servidor; os dados na tela podem estar desatualizados');
  else if(!allLoaded)set('','Carregando…');
  else if(S.naoMembro)set('off','Sem acesso','Esta conta não está na lista de membros');
  else if(S.rt===false)set('off','Reconectando…','A atualização ao vivo caiu; o app reconecta sozinho e recarrega os dados ao voltar');
  else set('ok','Sincronizado','Tudo salvo e atualizado');
}
document.addEventListener('focusout',()=>{if(pending)setTimeout(()=>{if(pending)render()},50)});
document.addEventListener('input',ev=>{const e=ev.target;if(e&&e.closest&&e.closest('form.fech'))e.dataset.sujo='1'});
document.addEventListener('submit',ev=>{const f=ev.target;if(f&&f.matches&&f.matches('form.fech'))for(const e of f.querySelectorAll('[data-sujo]'))delete e.dataset.sujo},true);
{const d=document.getElementById('dlg'),t=document.getElementById('toast');if(d){d.addEventListener('close',()=>setTimeout(desfazerDeVolta,150));
  /* formulário abrindo por cima do aviso de Desfazer: marca para o aviso voltar quando ele fechar (uma vez) */
  new MutationObserver(()=>{if(d.open&&t&&!t.hidden&&pilhaDesfazer.toast===toastN&&pilhaDesfazer.grupos.length)pilhaDesfazer.escondido=true}).observe(d,{attributes:true,attributeFilter:['open']})}}
/* a navegação fica entre 10 anos antes e 10 depois de hoje (cada ano aberto é carregado do banco) */
/* o app navega de 10 anos antes a 10 anos depois do ano atual */
const limMes=()=>{const a=anoDe(S.mesHoje);return{min:(a-10)+'-01',max:(a+10)+'-12'}};
function go(m){S.atencaoTodos=false;const L=limMes();S.mes=m<L.min?L.min:m>L.max?L.max:m;render(true)}
function route(){let v=location.hash.slice(1);if(v==='ano'){v='periodos';S.per='ano'}const antes=S.view;S.view=VISTAS.includes(v)?v:'mes';render(true);if(antes!==S.view)window.scrollTo(0,0)}
addEventListener('hashchange',route);
(()=>{let x0=null,y0=0,t0=0;const app=$('#app');
  app.addEventListener('touchstart',e=>{const t=e.target;if(e.touches.length!==1||t.closest('input,select,textarea,.scroll,.year-chart,dialog,.pills,.rapidos')){x0=null;return}x0=e.touches[0].clientX;y0=e.touches[0].clientY;t0=Date.now()},{passive:true});
  app.addEventListener('touchend',e=>{if(x0==null||$('#dlg').open||!(vistaMes()&&S.mesPronto||S.view==='periodos'))return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;
    if(!(Math.abs(dx)>80&&Math.abs(dy)<45&&Date.now()-t0<600))return;const n=dx<0?1:-1;
    if(vistaMes())go(addMes(S.mes,n));else{const P=periodoAtual();if(P.semana){S.semana=addDias(P.ini,7*n);render(true)}else go(addMes(S.mes,P.passo*n))}},{passive:true});
})();
/* aba do mês lembrada durante a sessão */
/* "+" do rodapé: abre o menu de lançar (Gasto é a primeira opção) */
if($('#nav-mais')){$('#nav-mais').addEventListener('click',()=>menuLancar());try{sessionStorage.removeItem('fin.recarga')}catch(_){}}
else{/* index.html antigo (guardado) com o app.js novo: busca a página de novo uma vez */
  try{if(!sessionStorage.getItem('fin.recarga')){sessionStorage.setItem('fin.recarga','1');location.reload()}}catch(_){}}
aplicarTema();
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',aplicarTema)}catch(_){}
/* iPhone: o teclado cobre a parte de baixo da tela sem o layout saber, e o Safari ainda desloca a página.
   Mede a área que continua visível (começo e fim) e centraliza o formulário exatamente nela. */
if(window.visualViewport){const vv=window.visualViewport,raiz=document.documentElement;let tk=0;
  const ajusta=()=>{const topo=Math.max(0,Math.round(vv.offsetTop)),kb=Math.max(0,Math.round(window.innerHeight-vv.height-vv.offsetTop)),aberto=kb>80&&vv.scale<1.05;
    raiz.style.setProperty('--kb',(aberto?kb:0)+'px');raiz.style.setProperty('--vvt',(aberto?topo:0)+'px');if(aberto)raiz.style.setProperty('--vvh',Math.round(vv.height)+'px');else raiz.style.removeProperty('--vvh');raiz.classList.toggle('kb',aberto);
    /* mantém o campo em uso à vista rolando só o formulário, nunca a página */
    clearTimeout(tk);if(aberto)tk=setTimeout(()=>{const e=document.activeElement,d=document.getElementById('dlg');
      if(!e||!d||!d.open||!d.contains(e))return;const r=e.getBoundingClientRect(),q=d.getBoundingClientRect(),ac=d.querySelector('.actions'),hb=ac&&!ac.contains(e)?ac.offsetHeight+8:16;
      if(r.top<q.top+8||r.bottom>q.bottom-hb)d.scrollTop+=r.top-q.top-Math.max(8,(q.height-hb-r.height)/2)},120)};
  vv.addEventListener('resize',ajusta);vv.addEventListener('scroll',ajusta);ajusta()}
route();connect();
/* guarda os arquivos do app para abrir mesmo sem internet (sempre busca a versão nova quando há rede) */
if('serviceWorker' in navigator&&window.isSecureContext)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
