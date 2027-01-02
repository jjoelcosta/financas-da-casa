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
/* v95: partes que só existem no PDF são montadas na hora (lista inteira de produtos com uma seção aberta) */
function prepararImpressao(){for(const el of document.querySelectorAll('.prod-pdf')){if(el._encher){try{el._encher()}catch(_){}el._encher=null}}}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('beforeprint',prepararImpressao);
/* Safari antigo pode imprimir sem beforeprint: a mudança para impressão também prepara */
if(typeof window!=='undefined'&&window.matchMedia){const mqP=window.matchMedia('print');if(mqP&&mqP.addListener)mqP.addListener(m=>{if(m.matches)prepararImpressao()})}
function exportarPDF(){prepararImpressao();try{window.print()}catch(_){toast('Este navegador não abriu a impressão. Use o menu do navegador e escolha Imprimir.')}}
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
/* código de registro novo. Dentro do Salvar de um formulário, os códigos são os mesmos a cada tentativa (na mesma ordem): se a internet
   cair depois de o banco gravar, salvar de novo regrava o mesmo registro em vez de criar outro */
let idsDoForm=null;
const geraId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
/* chave: o código fica preso ao que ele representa ("grupo", "conta|2026-12"), não à ordem em que foi pedido. Pela ordem, uma tentativa com
   outro número de parcelas (à vista e depois 3x) ou com um mês a menos trocava os papéis dos códigos e deixava um registro a mais no banco */
const newId=chave=>{const f=idsDoForm;if(!f)return geraId();const k=chave!=null?'k:'+chave:'#'+(f.k++);let id=f.M.get(k);if(!id){id=geraId();f.M.set(k,id)}f.usados.add(k);return id};
/* o código que uma tentativa anterior deste formulário já deu para a chave (sem reservar) */
const idDoForm=chave=>idsDoForm?idsDoForm.M.get('k:'+chave)||null:null;
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* forma de pagamento: o resultado fica guardado por texto (norm() é chamado milhares de vezes por desenho da tela) */
const memoForma={credito:new Map(),debito:new Map()},pelaForma=(f,w)=>{const M=memoForma[w],k=f==null?'':String(f);let v=M.get(k);if(v===undefined){v=norm(k).includes(w);if(M.size<500)M.set(k,v)}return v};
const isCredito=f=>pelaForma(f,'credito');
/* ícone por palavra no nome da categoria ou conta (a primeira que bater vale) */
/* ícones de traço (24×24, traço 1,8, pontas redondas, na cor do texto). R = retângulo x,y,l,a,raio; C = círculo x,y,raio; o resto é caminho */
const IC={mes:'R4,5,16,15,3|M4 10h16M9 3v4M15 3v4',lista:'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',mais:'M12 5v14M5 12h14',
  contas:'R3,7,18,11,2|C12,12.5,2.2',periodos:'M5 20V11M12 20V4M19 20v-6',ajustes:'M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4',
  banco:'M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18',cartao:'R3,6,18,13,2.5|M3 10.5h18M7 15h3',dinheiro:'R3,7,18,11,2|C12,12.5,2.2',
  alerta:'M12 4l9 16H3z|M12 10v4M12 17h.01',energia:'M13 3L5 13h6l-1 8 8-10h-6z',predio:'R5,3,14,18,1.5|M9 8h.01M15 8h.01M9 12h.01M15 12h.01M10 21v-4h4v4',
  entrada:'M12 5v14M6 13l6 6 6-6',saida:'M12 19V5M6 11l6-6 6 6',dir:'M9 6l6 6-6 6',esq:'M15 6l-6 6 6 6',busca:'C11,11,6.5|M16 16l4 4',
  monitor:'M4 6h16v10H4zM9 20h6',talheres:'M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M16 3c-2 2-2 8 0 9v9',carro:'M4 16l1.5-6h13L20 16v3H4z|M7.5 16h.01M16.5 16h.01',bicicleta:'C6,16,3.5|C18,16,3.5|M6 16l4-8h6l2 8M10 8l3 8M13 16l3-8M8.5 8h3M15 6h2.5',
  globo:'C12,12,8.5|M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17',maleta:'R3,7,18,12,2|M9 7V5h6v2',
  carrinho:'M3 5h2.5l2 10h10l2-7H7|C9,19,1.3|C17,19,1.3',farmacia:'R4,4,16,16,4|M12 8v8M8 12h8',check:'M5 12.5l4.5 4.5L19 7',fechar:'M6 6l12 12M18 6L6 18',
  casa:'M4 11l8-7 8 7v9H4z|M10 20v-5h4v5',coracao:'M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z',
  estrela:'M12 4l2.5 5 5.5.8-4 3.9.9 5.5L12 16.6l-4.9 2.6.9-5.5-4-3.9 5.5-.8z',
  copo:'M7 4h10l-1.5 16h-7z|M7.6 10h8.8',folha:'M5 19c0-9 5-14 14-14 0 9-5 14-14 14z|M5 19l8-8',faca:'M4 20l9-9|M13 11l6-7c1 4 0 8-3 10z',
  spray:'R8,10,8,11,2|M10 10V6h4v4|M14 6h3|M19 4v.01M20 7v.01M19 10v.01',oculos:'C7,14,3|C17,14,3|M10 14h4|M4 14l1-6M20 14l-1-6',
  ferramenta:'M14.5 6a4 4 0 00-5 5L4 16.5 7.5 20l5.5-5.5a4 4 0 005-5l-2.5 2.5-2.5-2.5z',tijolo:'R3,6,18,12,1|M3 12h18M9 6v6M15 12v6',
  cama:'M3 18V7M3 14h18v4M21 14v-2a3 3 0 00-3-3h-7v5|C7,11,1.5',diamante:'M6 4h12l3 5-9 11L3 9z|M3 9h18',bola:'C12,12,8.5|M12 3.5v17M4.5 8c4 2 11 2 15 0M4.5 16c4-2 11-2 15 0',
  ticket:'M4 8a2 2 0 012-2h12a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2a2 2 0 000-4z|M14 7v10',sorvete:'M8 10a4 4 0 018 0|M7 10h10l-5 11z',
  pao:'M5 11a4 4 0 014-4h6a4 4 0 014 4c0 1-1 2-2 2v5H7v-5c-1 0-2-1-2-2z',roupa:'M8 4L4 7l2 3 2-1v11h8V9l2 1 2-3-4-3c-1 1.5-2.5 2-4 2s-3-.5-4-2z',
  presente:'R4,9,16,11,1.5|M4 13h16M12 9v11M12 9c-2-4-6-3-5-1s5 1 5 1M12 9c2-4 6-3 5-1s-5 1-5 1',pata:'C12,15,3.5|M7 9h.01M10 6h.01M14 6h.01M17 9h.01',
  telefone:'R7,3,10,18,2|M11 17h2',gota:'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z',fogo:'M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-3 2-4 2-6 1 1 2 2 3 2 0-2-1-4 0-6z',
  escudo:'M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z',recibo:'M6 3h12v18l-3-2-3 2-3-2-3 2z|M9 8h6M9 12h6',aviao:'M3 13l18-7-7 18-2-8z',
  alvo:'C12,12,8|C12,12,4|M12 12h.01',grafico:'M4 17l5-5 4 4 7-7|M15 9h5v5',haltere:'M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12',
  livro:'M5 4h9a3 3 0 013 3v13H8a3 3 0 01-3-3z|M5 17a3 3 0 013-3h9',onibus:'R5,4,14,13,2|M5 11h14M8 20v-3M16 20v-3M8.5 14h.01M15.5 14h.01',
  pacote:'M4 8l8-4 8 4v9l-8 4-8-4z|M4 8l8 4 8-4M12 12v9',transf:'M7 7h12l-3-3M17 17H5l3 3',antecipar:'M5 6l7 6-7 6zM13 6l7 6-7 6z',importar:'M12 4v11M7 10l5 5 5-5M5 20h14',
  marcador:'M4 4h7l9 9-7 7-9-9z|M8 8h.01',pergunta:'C12,12,8.5|M9.5 9.5a2.5 2.5 0 015 0c0 1.7-2.5 2-2.5 4M12 17h.01',pessoa:'C12,8,3.5|M5 20c1-4 4-6 7-6s6 2 7 6',
  combustivel:'M5 20V5a1 1 0 011-1h7a1 1 0 011 1v15M4 20h11M14 9h2l2 2v6a1.5 1.5 0 003 0V8l-3-3M7 8h5',tesoura:'C6,7,2.5|C6,17,2.5|M8 8.5L20 17M8 15.5L20 7',
  sofa:'M4 12V9a2 2 0 012-2h12a2 2 0 012 2v3M3 12h18v5H3zM5 17v2M19 17v2',porquinho:'M5 11a6 5 0 0112 0v3l2 1v3h-3l-1 2h-2v-2H9v2H7l-1-2a5 5 0 01-1-7z|M15 10h.01',
  generico:'C12,12,8.5|C12,12,3',editar:'M4 20h4L19 9l-4-4L4 16z',pontos:'C6,12,1.2|C12,12,1.2|C18,12,1.2',ovo:'M12 3c3.5 0 6 5.5 6 10a6 6 0 0 1-12 0c0-4.5 2.5-10 6-10z',spray:'M9 9h6v11H9z|M10 9V5h4l2 2M10 5H7',lixo:'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',repetir:'M20 11a8 8 0 1 0-2 6M20 5v6h-6',subir:'M12 19V5M6 11l6-6 6 6',descer:'M12 5v14M6 13l6 6 6-6',lupa:'C11,11,6.5|M16 16l4 4',olho:'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z|C12,12,2.8',olhoFechado:'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z|C12,12,2.8|M4.5 19.5l15-15',dica:'M9 17a5.5 5.5 0 1 1 6 0v2H9z|M10 21.5h4',apagar:'M9 6h11v12H9l-5-6z|M12.5 10l4 4M16.5 10l-4 4',
  qr:'R4,4,6,6,1.2|R14,4,6,6,1.2|R4,14,6,6,1.2|M14 14h2.5v2.5H14zM18.5 14H20M14 19.5h2M18.5 17.5V20H20',camera:'M4 8.5h3l1.6-2.3h6.8L17 8.5h3v10.5H4z|C12,13.5,3.2',colar:'R6,5,12,15,2|M9.5 5V3.8h5V5|M9.5 11h5M9.5 15h3.5'};
const temIc=k=>Object.prototype.hasOwnProperty.call(IC,k);
/* ícone montado uma vez por nome e tamanho; cada uso leva uma cópia (a tela do mês desenha centenas) */
const icoCache=new Map();function svgIco(k,tam){const kk=temIc(k)?k:'generico',ck=kk+'|'+(tam||20);let t=icoCache.get(ck);if(!t){t=svgIco0(kk,tam);icoCache.set(ck,t)}return t.cloneNode(true)}
function svgIco0(k,tam){const NS='http://www.w3.org/2000/svg',sv=document.createElementNS(NS,'svg'),z=String(tam||20);
  for(const[a,b]of[['viewBox','0 0 24 24'],['width',z],['height',z],['fill','none'],['stroke','currentColor'],['stroke-width','1.8'],['stroke-linecap','round'],['stroke-linejoin','round'],['aria-hidden','true'],['focusable','false']])sv.setAttribute(a,b);
  sv.setAttribute('class','svi');
  for(const part of IC[temIc(k)?k:'generico'].split('|')){let el;
    if(part[0]==='R'){const[x,y,w,hh,r]=part.slice(1).split(',');el=document.createElementNS(NS,'rect');el.setAttribute('x',x);el.setAttribute('y',y);el.setAttribute('width',w);el.setAttribute('height',hh);el.setAttribute('rx',r)}
    else if(part[0]==='C'){const[x,y,r]=part.slice(1).split(',');el=document.createElementNS(NS,'circle');el.setAttribute('cx',x);el.setAttribute('cy',y);el.setAttribute('r',r)}
    else{el=document.createElementNS(NS,'path');el.setAttribute('d',part)}
    sv.append(el)}
  return sv}
/* categoria, conta ou tipo → ícone (pela palavra no nome; sem palavra conhecida, o genérico) */
const ICONES=[['biciclet','bicicleta'],['bike','bicicleta'],['transporte escolar','onibus'],['ifood','talheres'],['sorvet','sorvete'],['bares','copo'],['diarista','casa'],['mesada','porquinho'],['dentista','coracao'],['terapia','coracao'],
  ['veterinario','pata'],['multa','recibo'],['documento','recibo'],['cartorio','recibo'],['passeio','estrela'],['jogos','monitor'],['plano de saude','coracao'],['emprestimo','cartao'],['financiamento','cartao'],['divida','cartao'],['mercado','carrinho'],['padaria','pao'],['lanche','talheres'],['restaurante','talheres'],['delivery','carro'],
  ['farmacia','farmacia'],['remedio','farmacia'],['saude','coracao'],['faculdade','livro'],['curso','livro'],['escola','livro'],['educacao','livro'],['transporte publico','onibus'],['uber','carro'],['combustivel','combustivel'],['gasolina','combustivel'],
  ['carro','carro'],['estacionamento','carro'],['transporte','carro'],['lazer','ticket'],['viage','aviao'],['ferias','aviao'],['assinatura','monitor'],['streaming','monitor'],['vestuario','roupa'],['beleza','tesoura'],['academia','haltere'],
  ['wellhub','haltere'],['gympass','haltere'],['natacao','estrela'],['resort','aviao'],['aluguel','casa'],['condominio','predio'],['casa','casa'],['moveis','sofa'],['eletronico','telefone'],['compras online','pacote'],['filhos','pessoa'],
  ['pets','pata'],['presente','presente'],['doac','coracao'],['dizimo','coracao'],['seguro','escudo'],['imposto','recibo'],['iptu','recibo'],['ipva','recibo'],['cartao','cartao'],['tarifa','banco'],['juros','banco'],
  ['tv a cabo','monitor'],['internet','globo'],['luz','energia'],['energia','energia'],['agua','gota'],['gas','fogo'],['telefone','telefone'],['celular','telefone'],['salario','maleta'],['beneficio','cartao'],['alimentacao','talheres'],['13','maleta'],
  ['bonus','estrela'],['ferias','maleta'],['rendimento','grafico'],['reserva','escudo'],['renda fixa','grafico'],['renda variavel','grafico'],['previdencia','pessoa'],['caixinha','porquinho'],['meta','alvo'],
  ['feira','folha'],['acougue','faca'],['bebida','copo'],['limpeza','spray'],['suplemento','farmacia'],['otica','oculos'],['brinquedo','bola'],['livro','livro'],['construcao','tijolo'],['ferramenta','ferramenta'],
  ['cama, mesa','cama'],['utensilio','sofa'],['joia','diamante'],['esportivo','haltere'],['lavanderia','roupa'],['festa','presente'],['bebe','pessoa']];
/* nome curto da categoria para os botões: "Uber e apps de transporte" → "Uber", "Saúde (consultas e exames)" → "Saúde" */
const nomeCurto=k=>{const c=String(k).replace(/\s*\(.*\)\s*/,' ').trim().split(/ e /)[0].trim();return c.length>=3?c:k};
const iconeKey=nome=>{const n=norm(nome);for(const[k,i]of ICONES)if(n.includes(k))return i;return 'generico'};
const icone=(nome,tam)=>svgIco(iconeKey(nome),tam);
/* quadrado do ícone (40 px): fundo suave e ícone na cor forte; tom: acc, ok, warn, bad ou s1…s6 (cor da categoria) */
/* v87: cada tipo de categoria tem a sua cor (pelo desenho do ícone), igual em todas as telas. Vermelho fica de fora: é só para avisos e negativos */
const TONS={azul:['carrinho','banco','cartao','monitor','telefone','pacote','globo'],laranja:['talheres','pao','sorvete','copo','faca','fogo','tijolo'],verde:['combustivel','farmacia','folha','grafico','haltere','escudo','porquinho'],
  roxo:['energia','ticket','livro','estrela','diamante','oculos','alvo'],rosa:['presente','coracao','tesoura','roupa','pessoa','pata'],ciano:['aviao','gota','onibus','carro','spray','bola'],ambar:['casa','predio','sofa','cama','maleta','ferramenta']};
const tomDe=nome=>{const k=temIc(nome)?nome:iconeKey(nome);for(const t in TONS)if(TONS[t].includes(k))return'ct ct-'+t;return'ct ct-cinza'};
const icq=(k,tom)=>h('span',{class:'icq '+(!tom||/^s\d$/.test(tom)?(tom?tom+' ':'')+tomDe(k):tom),'aria-hidden':'true'},svgIco(temIc(k)?k:iconeKey(k),20));
const isDebito=f=>pelaForma(f,'debito');
/* o aviso guardado em variável: dentro da janela, ele sai da página por um instante quando o conteúdo é trocado (e volta logo) */
let toastEl=null;const elToast=()=>toastEl||(toastEl=document.getElementById('toast'));
/* com uma janela aberta, o aviso vai para dentro dela (a janela é modal: cobre e bloqueia o resto da página); fechou, volta para a página */
function lugarToast(){const d=$('#dlg'),t=elToast();if(!d||!t)return;const alvo=d.open?d:document.body;if(t.parentNode!==alvo)alvo.appendChild(t)}
let toastT,toastN=0;function toast(msg){
  /* exclusão ainda não desfeita (falha de rede, ou aviso de Desfazer na tela): o aviso novo mantém o botão */
  const P=pilhaDesfazer;if(P.grupos.length&&(P.falhou||P.toast===toastN&&!elToast().hidden)){P.toast=toastAcao(msg+' Ainda dá para desfazer a exclusão.',[['Desfazer',restaurarPilha]],P.falhou?15000:7000);return}
  guardaAcao();toastN++;const t=elToast();t.textContent=msg;t.classList.remove('acao');t.hidden=false;lugarToast();clearTimeout(toastT);toastT=setTimeout(fimToast,Math.min(12000,Math.max(4500,String(msg).length*70)))}
/* o aviso só tem um lugar: um aviso novo cobre o que estava na tela. Se o de antes tinha botão (Desfazer importação, Desfazer do renomear…)
   e ainda valia (na tela, ou coberto por um formulário há menos de 1 minuto), ele fica guardado: o botão vai junto no aviso novo que tem botões
   (quando o nome não se repete) e o aviso volta quando o novo sai, pelo tempo que faltava (pelo menos 6 s, até 1 minuto depois).
   O Desfazer das exclusões tem o caminho próprio (vai junto no aviso novo) */
let acaoAntes=null;
function guardaAcao(){const t=elToast(),a=acaoVolta;if(!a||!t)return;
  const naTela=!a.esc&&a.n===toastN&&!t.hidden,coberto=a.esc&&Date.now()-a.quando<60000;
  if(naTela||coberto){acaoAntes={msg:a.msg,acoes:a.acoes,ms:Math.max(6000,(a.ms||7000)-(Date.now()-a.quando)),quando:Date.now()};acaoVolta=null}}
function fimToast(){const t=elToast();if(t)t.hidden=true;setTimeout(voltaAntes,300)}
function voltaAntes(){const a=acaoAntes,t=elToast(),d=$('#dlg');if(!a||!t||!t.hidden||d&&d.open)return;acaoAntes=null;if(Date.now()-a.quando<60000)toastAcao(a.msg,a.acoes,a.ms)}
/* aviso com botões (Desfazer, Trocar…): fica mais tempo na tela */
function toastAcao(msg,acoes,ms){const P=pilhaDesfazer;
  /* exclusão ainda desfazível (aviso de Desfazer na tela ou falha de rede): o aviso novo leva o botão junto */
  const manter=P.grupos.length&&(P.falhou||P.toast===toastN&&!elToast().hidden)&&!acoes.some(a=>a[1]===restaurarPilha);
  if(manter)acoes=acoes.concat([['Desfazer exclusão',restaurarPilha]]);
  guardaAcao();const ant=acaoAntes;
  if(ant&&ant.acoes.every(a=>!acoes.some(b=>b[0]===a[0])))acoes=acoes.concat(ant.acoes.map(([l,fn])=>[l,()=>{acaoAntes=null;fn()}]));
  toastN++;if(manter)P.toast=toastN;const t=elToast();clearTimeout(toastT);t.classList.add('acao');
  t.replaceChildren(h('span',null,msg),...acoes.map(([l,fn])=>h('button',{type:'button',class:'toast-btn',onclick(){const tinha=t.contains(document.activeElement);clearTimeout(toastT);t.hidden=true;acaoVolta=null;fn();setTimeout(voltaAntes,300);
    /* o botão tocado some com o aviso: o foco vai para um lugar à vista da tela (o leitor de tela não volta ao começo da página) */
    /* vai para o título da tela no cabeçalho, que fica fora da parte redesenhada (o redesenho depois do Desfazer refaz a tela e levaria o foco junto) */
    if(tinha)setTimeout(()=>{const d=$('#dlg');if(d&&d.open){const a=document.activeElement;if(!a||a===document.body||!d.contains(a)){const tt=d.querySelector('h2');if(tt){if(!tt.hasAttribute('tabindex'))tt.setAttribute('tabindex','-1');try{tt.focus({preventScroll:true})}catch(_){}}}return}
      if(t.contains(document.activeElement)&&!t.hidden)return;const a=document.activeElement;if(a&&a!==document.body&&document.body.contains(a))return;
      const e=$('#tela-tit');if(e&&e.getClientRects().length){if(!e.hasAttribute('tabindex'))e.setAttribute('tabindex','-1');try{e.focus({preventScroll:true})}catch(_){}}else voltarFoco({sel:'h1 .titulo',i:0})},350)}},l)));
  t.hidden=false;lugarToast();toastT=setTimeout(fimToast,ms||7000);
  acaoVolta=acoes.some(a=>a[1]===restaurarPilha)?null:{n:toastN,msg,acoes,ms,quando:Date.now(),esc:false};return toastN}
/* aviso com botão (Desfazer importação, Desfazer do renomear…) coberto por um formulário aberto logo depois: volta quando ele fecha (uma vez, até 1 minuto) */
let acaoVolta=null;
function acaoDeVolta(){const a=acaoVolta,t=elToast(),d=$('#dlg');if(!a||!a.esc||d&&d.open||!t||!t.hidden){voltaAntes();return}acaoVolta=null;if(Date.now()-a.quando<60000)toastAcao(a.msg,a.acoes,a.ms)}
/* aviso de erro: com um formulário aberto, aparece dentro dele (o aviso comum ficaria atrás do formulário) */
/* põe a mensagem de erro do diálogo à vista: o diálogo tem cabeçalho (valor) e botões fixos, e a rolagem desconta a altura deles
   (sem isso a mensagem parava atrás da barra dos botões) */
function errAVista(e){const raiz=e.closest('dialog'),alt=sel=>{const x=raiz&&raiz.querySelector(sel);return x?x.getBoundingClientRect().height:0};
  e.style.scrollMarginTop=Math.ceil(alt('.form-top')+8)+'px';e.style.scrollMarginBottom=Math.ceil(alt('.actions')+8)+'px';try{e.scrollIntoView({block:'nearest'})}catch(_){}}
function aviso(msg){const d=$('#dlg'),e=d&&d.open?d.querySelector('.err'):null;
  if(e){e.textContent=msg;e.hidden=false;errAVista(e)}else toast(msg)}
function lsGet(k){try{return localStorage.getItem(k)}catch(_){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(_){}}

/* ---------- estado e armazenamento ---------- */
const DEF={
  pessoas:['Pessoa 1','Pessoa 2'],
  tiposEntrada:['Salário','Adiantamento','Benefícios','Auxílio-alimentação','13º salário','Férias','Bônus anual','Extra','Rendimentos','Outros'],
  categorias:Categoria.comNovas103(Categoria.comNovas54(Categoria.comNovas(['Mercado','Padaria','Restaurante','Farmácia','Saúde (consultas e exames)','Plano de saúde','Faculdade','Cursos','Escola e material','Transporte público','Uber e apps de transporte','Combustível','Manutenção do carro','Estacionamento e pedágio','Lazer','Viagens','Férias','Assinaturas e streaming','Vestuário e calçados','Beleza e cuidados pessoais','Academia e esportes','Casa e manutenção','Móveis e eletrodomésticos','Eletrônicos','Compras online','Filhos','Pets','Presentes','Dízimos e ofertas','Doações','Seguros','Impostos e taxas','Dívidas e empréstimos','Tarifas bancárias e juros','Bicicleta','Outros']))),catsV:103,
  formas:['Débito','Crédito','Pix','Dinheiro','Vale-alimentação'],
  cartoes:[],
  tiposReserva:['Reserva de emergência','Meta','Renda fixa','Renda variável','Previdência','Caixinha'],
  orcamentos:{},
  regrasCat:[],
  usuarios:{},
  fechamento:{},
  vencCartao:{},
  limiteCartao:{},
  comercios:{apelidos:{},diferentes:[]},
  avisos:{ignorar:[],vistos:{}},
  catItens:{},
  divisao:'nao',
  locais:[]
};
const CFG_LABELS={pessoas:['Pessoas','Quem lança e de quem é a entrada ou o gasto.'],tiposEntrada:['Tipos de entrada','Salário, benefícios, 13º, férias, bônus e outros.'],categorias:['Categorias de gasto',''],formas:['Formas de pagamento','Uma forma com "crédito" no nome habilita cartão e parcelas.'],cartoes:['Cartões de crédito','Opcional. Separa o total da fatura por cartão.'],tiposReserva:['Tipos de reserva e investimento','']};
const YEARLY=['entradas','gastos','contas'];
const S={mode:'connecting',store:{},subs:new Set(),loaded:new Set(),slow:false,config:null,cfgConfirmed:false,readonly:false,mes:hoje().slice(0,7),mesHoje:hoje().slice(0,7),view:'mes',per:'mes',semana:null,
  falhas:new Set(),tent:{},timers:{},gen:{},wseq:0,ultimaCarga:0,mesPronto:false,email:null,rt:null,naoMembro:false};
/* telas: as três primeiras são do mês (mesma montagem, cada uma mostra a sua parte) */
const VISTAS=['mes','lancamentos','contas','periodos','ajustes','saidas','entradas'],vistaMes=()=>S.view==='mes'||S.view==='lancamentos'||S.view==='contas'||S.view==='saidas'||S.view==='entradas';
const marcado=e=>{if(e&&typeof e==='object')e.shown=true;return e};
/* ajustes gravados antes da versão 46 (e da 54): a lista de categorias ganha as novas (uma vez só; depois de gravada com catsV, vale o que a pessoa deixar,
   inclusive tirar uma das novas). Só acrescenta nomes: nenhum gasto muda */
let memoCats=null;
/* v102: "Bicicleta" (revisão, manutenção, peças e acessórios) entra uma vez na lista, antes de "Outros" */
const comBicicleta=L=>{const B=Categoria.BICICLETA;if(L.some(x=>/^(biciclet|bike)/.test(norm(x))))return L;const i=L.indexOf('Outros');return i<0?L.concat(B):L.slice(0,i).concat(B,L.slice(i))};
const comCatsNovas=c=>{if(!c||!Array.isArray(c.categorias)||c.catsV>=103)return c;if(memoCats&&memoCats[0]===c)return memoCats[1];
  let L=c.categorias;if(!(c.catsV>=46))L=Categoria.comNovas(L);if(!(c.catsV>=54))L=Categoria.comNovas54(L);if(!(c.catsV>=102))L=comBicicleta(L);L=Categoria.comNovas103(L);
  const n=Object.assign({},c,{categorias:L,catsV:103});memoCats=[c,n];return n};
const cfg=()=>Object.assign({},DEF,comCatsNovas(S.config)||{});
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
  if(col==='config'){S.config=novo;S.cfgConfirmed=true}else{if(!igual)dadosVer++;S.store[k]=novo}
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
function writeErr(e,oQue){
  marcado(e);const c=e&&e.code;
  if(c==='42501')aviso('Sua conta não está autorizada a gravar. Confira se o seu e-mail está na tabela "membros" do Supabase.');
  else aviso('Não foi possível '+(oQue||'salvar')+' agora. Verifique a internet e tente de novo.');
}
function removeLocal(col,id){dadosVer++;for(const k in S.store)if(k===col||k.startsWith(col+':'))S.store[k]=S.store[k].filter(x=>x.id!==id)}
function removeAny(id){dadosVer++;for(const k in S.store)S.store[k]=S.store[k].filter(x=>x.id!==id)}
/* muda a cada lançamento gravado, apagado ou recebido: as listas abertas na janela (busca, calendário, categoria, fatura) se refazem */
let dadosVer=0;
function applyLocal(col,id,body){dadosVer++;
  removeLocal(col,id);const k=keyOf(col,body.ano);if(YEARLY.includes(col))notarAno(body.ano);
  if(S.mode==='local'||S.loaded.has(k))(S.store[k]=S.store[k]||[]).push(Object.assign({},body,{id}));
  schedule();
}
function podeGravar(){if(S.mode!=='cloud'&&S.mode!=='local'){aviso('Entre na sua conta para lançar.');throw marcado(new Error('offline'))}}
/* nome atual de uma categoria: se ela não está mais na lista e foi renomeada (Ajustes > renomes), segue para o nome novo */
function catAtual(n){const c=S.config;if(!c||!Array.isArray(c.categorias)||c.categorias.includes(n))return n;const rn=c.renomes&&typeof c.renomes==='object'?c.renomes:{};
  let x=n;for(let i=0;i<6;i++){const m=rn[norm(x)];if(typeof m!=='string'||m===x)break;x=m;if(c.categorias.includes(x))return x}return n}
/* monta a linha do banco; preservar (restauração) mantém quem lançou, quem alterou e a versão da cópia */
function linhaDe(col,obj,opts){
  const preservar=opts&&opts.preservar,novo=!obj.id||(opts&&opts.novo);
  const id=obj.id||newId(),body=Object.assign({},obj);delete body.id;
  for(const k in body)if(body[k]===undefined)delete body[k];
  /* categoria renomeada enquanto o formulário estava aberto aqui ou no outro celular (ou vinda de uma cópia antiga): grava com o nome novo */
  if((col==='gastos'||col==='contas')&&typeof body.categoria==='string')body.categoria=catAtual(body.categoria);
  if(preservar){if(!body.atualizado)body.atualizado=Date.now()}
  else{body.atualizado=Date.now();
    /* registra quem lançou (novo) ou quem alterou (edição); semAutor: troca feita pelo app (nome da pessoa), sem "alterado por" */
    if(S.email&&!(opts&&opts.semAutor)){if(novo)body.lancadoPor=S.email;else body.alteradoPor=S.email}}
  return{id,col,ano:YEARLY.includes(col)?body.ano:null,dados:body};
}
/* grava vários lançamentos numa única chamada: no banco entra tudo ou nada */
async function putMany(col,objs,opts){
  podeGravar();
  const linhas=objs.map(obj=>linhaDe(col,obj,opts));
  if(!linhas.length)return[];
  if(S.mode==='cloud'){S.wseq++;
    /* versoes (Map): quem chamou guarda as versões enviadas de cada um (lista), antes de enviar: a resposta pode se perder numa tentativa
       que gravou, e com ignorar a tentativa seguinte não muda o que está no banco — a versão lá é uma destas */
    if(opts&&opts.versoes)for(const l of linhas){const k=col+'|'+l.id,a=opts.versoes.get(k),L=Array.isArray(a)?a:a!=null?[a]:[];if(!L.includes(l.dados.atualizado||0))L.push(l.dados.atualizado||0);opts.versoes.set(k,L)}
    /* ignorar: só cria o que ainda não existe (a cópia de contas não apaga o que o outro celular já marcou) */
    const{error}=await sb.from('registros').upsert(linhas,opts&&opts.ignorar?{onConflict:'id',ignoreDuplicates:true}:undefined);
    if(error){writeErr(error);throw error}
    S.wseq++;
    for(const l of linhas)notarEnvio(l.id,l.dados.atualizado);
    if(opts&&opts.ignorar){for(const l of linhas)notarAno(l.ano);recarregar([...new Set(linhas.map(l=>keyOf(col,l.ano)))]);return linhas.map(l=>l.id)}
  }
  for(const l of linhas)applyLocal(col,l.id,l.dados);
  return linhas.map(l=>l.id);
}
const msgAlterado=()=>$('#dlg').open?'Este lançamento foi alterado em outro aparelho. Feche e abra de novo para ver a versão atual.'
  :'Este lançamento foi alterado em outro aparelho. A tela foi atualizada; confira e tente de novo.';
/* versão que este aparelho mandou gravar em cada registro (mesmo que a resposta não tenha chegado): ao salvar de novo,
   achar no banco a própria versão da tentativa anterior não é mudança do outro celular */
const enviados=new Map(),meusEnvios=new Map();
/* as últimas versões que este aparelho gravou em cada registro: o eco atrasado de uma delas não desfaz a seguinte na tela */
function notarEnvio(id,v){const L=meusEnvios.get(id)||[];L.push(v);if(L.length>6)L.shift();meusEnvios.set(id,L);if(meusEnvios.size>3000)meusEnvios.delete(meusEnvios.keys().next().value)}
/* gravação conferida de um registro: só grava se a versão no banco ainda for ver (ou a última que este aparelho enviou).
   Devolve true, ou o registro como está no banco (null se foi apagado; undefined se nem a leitura funcionou) */
async function gravaCond(l,ver){
  const antes=enviados.get(l.id);enviados.delete(l.id);enviados.set(l.id,l.dados.atualizado);if(enviados.size>3000)enviados.delete(enviados.keys().next().value);notarEnvio(l.id,l.dados.atualizado);
  const tenta=async v=>{let q=sb.from('registros').update({ano:l.ano,dados:l.dados}).eq('id',l.id);q=v!=null?q.eq('dados->>atualizado',String(v)):q.is('dados->atualizado',null);
    S.wseq++;const{data,error}=await q.select('id');S.wseq++;if(error){writeErr(error);throw error}return!!(data&&data.length)};
  if(await tenta(ver))return true;
  const{data:atual}=await sb.from('registros').select('id,ano,dados').eq('id',l.id).maybeSingle().then(r=>r,()=>({data:undefined}));
  if(atual&&antes!=null&&atual.dados&&atual.dados.atualizado===antes&&antes!==ver&&await tenta(antes))return true;
  return atual}
const daLinha=r=>Object.assign({},r.dados,{ano:r.ano!=null?r.ano:r.dados.ano});
async function put(col,obj){
  if(!(obj.id&&S.mode==='cloud'))return(await putMany(col,[obj]))[0];
  podeGravar();
  /* edição: recusa se o lançamento foi apagado ou alterado em outro aparelho depois que a tela foi aberta */
  const cur=rows(col).find(x=>x.id===obj.id);
  if(!cur){aviso('Este lançamento foi excluído em outro aparelho.');throw marcado(new Error('apagado'))}
  /* a versão da tela pode ser a que este aparelho mesmo gravou numa tentativa cuja resposta se perdeu (o eco do tempo real chegou antes) */
  const meus=meusEnvios.get(obj.id),ver=(cur.atualizado||0)!==(obj.atualizado||0)&&meus&&meus.includes(cur.atualizado)?cur.atualizado:obj.atualizado;
  if((cur.atualizado||0)!==(ver||0)){aviso(msgAlterado());throw marcado(new Error('conflito'))}
  /* a mesma conferência no banco: só grava se a versão lá ainda for a que estava na tela */
  const l=linhaDe(col,obj),r=await gravaCond(l,ver);
  if(r!==true){
    if(r===null){removeLocal(col,l.id);schedule();aviso('Este lançamento foi excluído em outro aparelho.')}
    else{if(r)applyLocal(col,r.id,daLinha(r));aviso(msgAlterado())}
    throw marcado(new Error('conflito'));
  }
  applyLocal(col,l.id,l.dados);return l.id;
}
/* gravação em lote que confere a versão: antes, lê no banco a versão atual de cada registro e só grava os que não mudaram desde que chegaram
   aqui (a mudança do outro celular cujo aviso ao vivo não chegou não é apagada); os que mudaram ficam como estão e a tela recebe a versão nova */
/* cada um é gravado com a condição da versão (a leitura antes e a gravação depois deixavam uma brecha de uma ida e volta à rede).
   Se a internet cair no meio, salvar de novo termina: o que este aparelho já gravou é reconhecido pela versão enviada */
async function putManyConferido(col,objs,opts){
  if(S.mode!=='cloud'){for(let i=0;i<objs.length;i+=300)await putMany(col,objs.slice(i,i+300));return{feitos:objs.length,pulados:0}}
  podeGravar();
  let feitos=0,pulados=0,erro=null;const fila=objs.slice();
  const um=async o=>{const l=linhaDe(col,o,opts),r=await gravaCond(l,o.atualizado);
    if(r===true){applyLocal(col,l.id,l.dados);feitos++;return}
    pulados++;if(r)applyLocal(col,r.id,daLinha(r));else if(r===null)removeLocal(col,o.id)};
  const trab=async()=>{while(fila.length&&!erro){const o=fila.shift();try{await um(o)}catch(e){erro=erro||e}}};
  await Promise.all(Array.from({length:Math.min(6,fila.length)},trab));
  if(feitos||pulados)schedule();
  if(erro)throw erro;
  return{feitos,pulados}}
/* exclusão conferida: só apaga se a versão no banco ainda for ver. Devolve 'ok', 'sumiu' (já não existia) ou o registro como está no banco */
async function delCond(id,ver){let q=sb.from('registros').delete().eq('id',id);q=ver!=null?q.eq('dados->>atualizado',String(ver)):q.is('dados->atualizado',null);
  S.wseq++;const{data,error}=await q.select('id');S.wseq++;if(error){writeErr(error,'excluir');throw error}
  if(data&&data.length)return'ok';
  const{data:atual,error:e2}=await sb.from('registros').select('id,ano,dados').eq('id',id).maybeSingle();if(e2){writeErr(e2,'excluir');throw e2}
  return atual||'sumiu'}
/* exclui conferindo a versão (a da tela, ou ver): mudado no outro celular, não apaga — a tela recebe a versão nova e avisa (quieto: só recusa) */
async function del(col,id,ver,quieto){
  podeGravar();
  if(S.mode==='cloud'){const cur=rows(col).find(x=>x.id===id);if(ver===undefined&&cur)ver=cur.atualizado==null?null:cur.atualizado;
    if(ver===undefined){S.wseq++;const{error}=await sb.from('registros').delete().eq('id',id);S.wseq++;if(error){writeErr(error,'excluir');throw error}}
    else{const vs=Array.isArray(ver)?ver:[ver];let r;for(const v of vs){r=await delCond(id,v);if(r==='ok'||r==='sumiu')break}
      if(r!=='ok'&&r!=='sumiu'){applyLocal(col,r.id,daLinha(r));if(!quieto)aviso(msgAlterado());throw marcado(new Error('conflito'))}}}
  removeLocal(col,id);anotarApagados([id],false);schedule();
}
/* "Desfazer" das exclusões: exclusões seguidas, enquanto o aviso de Desfazer está na tela, entram no mesmo Desfazer.
   Se desfazer falhar (sem conexão), nada se perde: as exclusões ficam guardadas, a próxima exclusão se junta a elas
   e o aviso volta com "Tentar de novo" até dar certo */
let pilhaDesfazer={grupos:[],toast:-1,falhou:false};
async function restaurarPilha(){
  const grupos=pilhaDesfazer.grupos;pilhaDesfazer={grupos:[],toast:-1,falhou:false};if(!grupos.length)return;
  let k=0;
  /* ignorar: só volta o que não existe no banco. Uma exclusão sem confirmação (internet) que não aconteceu, ou um registro que o outro celular
     mudou depois, não é regravado com a cópia antiga por cima */
  try{for(;k<grupos.length;k++){const[c,r]=grupos[k];await putMany(c,r,{preservar:true,ignorar:true});anotarApagados(r.map(x=>x.id),true);for(const x of r)if(x.ano)ensureYear(x.ano)}
    toast(grupos.length>1?'Exclusões desfeitas.':(grupos[0][3]||'Exclusão desfeita.'))}
  catch(_){pilhaDesfazer.grupos=grupos.slice(k).concat(pilhaDesfazer.grupos);pilhaDesfazer.falhou=true;
    setTimeout(()=>{if(pilhaDesfazer.falhou&&pilhaDesfazer.grupos.length)pilhaDesfazer.toast=toastAcao('Não foi possível desfazer agora. Confira a internet.',[['Tentar de novo',restaurarPilha]],15000)},2600)}
}
function oferecerDesfazer(col,recs,msg,msgFeito){
  const t=elToast(),visivel=pilhaDesfazer.toast===toastN&&!t.hidden;
  if(!visivel&&!pilhaDesfazer.falhou)pilhaDesfazer.grupos=[];
  /* excluir de novo o que já está no Desfazer (resposta perdida e nova tentativa) não entra duas vezes nem conta em dobro */
  const ja=new Set();for(const x of pilhaDesfazer.grupos)for(const r of x[1])ja.add(x[0]+'|'+r.id);
  const novos=recs.filter(r=>!ja.has(col+'|'+r.id));if(novos.length||!pilhaDesfazer.grupos.length)pilhaDesfazer.grupos.push([col,novos,msg,msgFeito]);
  const g=pilhaDesfazer.grupos,n=new Set(g.flatMap(x=>x[1].map(r=>x[0]+'|'+r.id))).size;
  pilhaDesfazer.msg=g.length>1?(n===1?'1 lançamento excluído.':n+' lançamentos excluídos.'):msg;pilhaDesfazer.quando=Date.now();{const d=$('#dlg');if(d&&d.open)pilhaDesfazer.escondido=true}
  pilhaDesfazer.toast=toastAcao(pilhaDesfazer.msg,[['Desfazer',restaurarPilha]],pilhaDesfazer.falhou?15000:7000);
}
/* o aviso de Desfazer fica atrás de um formulário aberto (não dá para tocar): quando o formulário fecha,
   uma exclusão do último minuto que ainda não foi desfeita ganha o aviso de volta */
function desfazerDeVolta(){const P=pilhaDesfazer,t=elToast(),d=$('#dlg');if(d&&d.open||t&&!t.hidden&&P.toast!==toastN)return;const volta=P.escondido;P.escondido=false;
  if(volta&&P.grupos.length&&P.msg&&Date.now()-(P.quando||0)<60000&&t&&t.hidden)P.toast=toastAcao(P.msg,[['Desfazer',restaurarPilha]],P.falhou?15000:7000);
}
/* exclui na hora e oferece "Desfazer" por alguns segundos: grava de novo exatamente o que foi apagado */
async function apagarComDesfazer(col,recs,msg,msgFeito){
  /* a versão guardada na tela (o formulário pode ter recebido uma cópia já alterada) */
  recs=recs.filter(Boolean);
  if(recs.some(x=>{const at=rows(col).find(r=>r.id===x.id),meus=meusEnvios.get(x.id);return at&&x.atualizado&&at.atualizado&&at.atualizado!==x.atualizado&&!(meus&&meus.includes(at.atualizado))}))
    throw Object.assign(new Error(msgAlterado()),{field:true});
  recs=recs.map(x=>Object.assign({},rows(col).find(r=>r.id===x.id)||x));if(!recs.length)return;
  /* se a conexão cair no meio, o que já foi apagado continua com Desfazer */
  /* sem resposta na exclusão em andamento, ela pode ter acontecido no banco: entra no Desfazer (regravar o que ainda existe não muda nada) */
  /* sem resposta (internet): a exclusão pode ter acontecido ou não. Confere no banco: o que sumiu sai da tela e entra no Desfazer; o que existe fica.
     Sem conseguir conferir, fica na tela e entra no Desfazer "sem confirmação" (o Desfazer só devolve o que não existir) */
  const feitos=[],incertos=[];let erro=null;
  try{await emParalelo(recs,async x=>{try{await del(col,x.id)}catch(e){if(!(e&&e.message==='conflito'))incertos.push(x);throw e}feitos.push(x)})}catch(e){erro=e}
  const r=await resolverIncertos(col,incertos);for(const x of r.sumiram)feitos.push(x);
  const resta=recs.length-feitos.length;
  if(feitos.length===recs.length){oferecerDesfazer(col,recs,msg||(recs.length===1?'Lançamento excluído.':recs.length+' lançamentos excluídos.'),msgFeito);return}
  if(feitos.length||r.duvida.length)oferecerDesfazer(col,feitos.concat(r.duvida),msgExcluidos(feitos.length,r.duvida.length,'lançamento','lançamentos'),msgFeito);
  if(resta>0)throw erro||new Error('falha');
}
/* exclusões sem resposta: quais sumiram do banco (aconteceram) e quais ficaram sem confirmação (não deu para conferir) */
async function resolverIncertos(col,L){const out={sumiram:[],duvida:[]};if(!L.length)return out;
  let ex=null;if(S.mode==='cloud'){try{const{data,error}=await sb.from('registros').select('id').in('id',L.map(x=>x.id));if(!error)ex=new Set((data||[]).map(x=>x.id))}catch(_){}}
  if(!ex){out.duvida=L.slice();return out}
  for(const x of L)if(!ex.has(x.id)){removeLocal(col,x.id);anotarApagados([x.id],false);out.sumiram.push(x)}
  if(out.sumiram.length)schedule();return out}
const msgExcluidos=(n,d,um,varios,fem)=>{const o=fem?'a':'o';return(n?n+' '+(n===1?um+' excluíd'+o:varios+' excluíd'+o+'s'):'')+(d?(n?'; ':'')+d+' '+(d===1?um+' pode ter sido excluíd'+o:varios+' podem ter sido excluíd'+o+'s')+' (sem resposta da internet)':'')+'.'};
/* exclusões de vários registros: até n ao mesmo tempo (antes, uma depois da outra: 100 lançamentos levavam ~20 s no celular).
   No primeiro erro não começa mais nenhuma, espera as que já estão em andamento e devolve esse primeiro erro */
async function emParalelo(itens,fn,n){const L=itens.slice();let i=0,erro=null;
  const trab=async()=>{while(!erro&&i<L.length){const x=L[i++];try{await fn(x)}catch(e){if(!erro)erro=e||new Error('falha')}}};
  await Promise.all(Array.from({length:Math.min(n||6,L.length)},trab));if(erro)throw erro}
/* fn recebe as listas mais recentes do banco e devolve as novas (ou null para cancelar),
   assim uma alteração feita no outro aparelho não é apagada */
let salvandoCfg=false;
/* tirar um item dos Ajustes (o "×"): sai na hora e o aviso deixa Desfazer, que o põe de volta (no mesmo lugar, se ainda não voltou) */
function tirarDosAjustes(msg,tirar,voltar){return saveConfig(tirar).then(ok=>{if(ok)toastAcao(msg,[['Desfazer',()=>saveConfig(voltar).then(v=>{if(v)toast('Desfeito.')})]],8000);return ok})}
/* categorias que entraram sozinhas (versões 46 e 54) e que nunca tiveram gasto, limite nem regra: dá para tirar de uma vez (com Desfazer).
   Só conta com todos os anos carregados */
function catsSemUso(c){if(typeof Categoria!=='object'||(typeof anosTodos==='function'&&anosTodos().length))return[];
  /* Padaria, Restaurante e iFood e lanches vieram da separação pedida: nunca entram na limpeza */
  const novas=new Set(Categoria.NOVAS.concat(Categoria.NOVAS54,Categoria.NOVAS103,[Categoria.INT0,Categoria.CEL0]).filter(x=>x!=='Padaria'&&x!=='Restaurante'&&x!==IFOOD)),usadas=new Set(rows('gastos').map(g=>g.categoria)),o=c.orcamentos||{},rg=new Set((c.regrasCat||[]).map(r=>r&&r.c));
  return(c.categorias||[]).filter(x=>novas.has(x)&&!usadas.has(x)&&!o[x]&&!rg.has(x))}
function formTirarSemUso(){const L=catsSemUso(cfg());if(!L.length){toast('Nenhuma categoria sem uso agora.');return}
  openForm({title:'Tirar as que nunca usei',salvarTexto:'Tirar '+L.length,values:{},
    fields:[{name:'qtd',type:'info',text:()=>'Saem da lista '+L.length+(L.length===1?' categoria que entrou':' categorias que entraram')+' sozinhas nas atualizações e nunca tiveram gasto, limite nem regra: '+L.join(', ')+'. Dá para desfazer logo depois, ou pôr de volta uma por uma em "Adicionar".'}],
    async onSave(){const tira=new Set(catsSemUso(cfg()));if(!tira.size)return;const antes=cfg().categorias.slice();
      const ok=await tirarDosAjustes(tira.size+(tira.size===1?' categoria saiu da lista.':' categorias saíram da lista.'),f=>{const r=(f.categorias||[]).filter(x=>!tira.has(x));return r.length&&r.length<(f.categorias||[]).length?Object.assign({},f,{categorias:r}):null},
        f=>{const tem=new Set((f.categorias||[]).map(norm)),volta=antes.filter(x=>tira.has(x)&&!tem.has(norm(x)));if(!volta.length)return null;
          /* volta cada uma para o lugar de antes (logo depois da que vinha antes dela na lista) */
          const r=(f.categorias||[]).slice();for(const x of volta){const i=antes.indexOf(x);let j=-1;for(let k=i-1;k>=0&&j<0;k--)j=r.indexOf(antes[k]);r.splice(j+1,0,x)}return Object.assign({},f,{categorias:r})});
      if(!ok)throw{field:1,message:'Não foi possível salvar agora. Tente de novo.'}}})}
let envioAtual=null;
/* o que foi apagado, com a data (Ajustes > apagados): restaurar uma cópia mais antiga não traz de volta.
   Itens de lista, locais, viagens, regras e limites: pela diferença entre o lido e o gravado em cada saveConfig (o que volta sai da anotação).
   Lançamentos: anotados logo depois de excluir (e tirados no Desfazer), numa gravação discreta dos Ajustes */
const APAG_MAX=1500,APAG_DIAS=400;
function chavesCfg(c){const s=new Set();if(!c)return s;
  for(const k of Object.keys(CFG_LABELS))for(const x of Array.isArray(c[k])?c[k]:[])if(typeof x==='string')s.add('l:'+k+':'+norm(x));
  for(const x of Array.isArray(c.locais)?c.locais:[])if(x&&x.id)s.add('local:'+x.id);
  for(const x of Array.isArray(c.viagens)?c.viagens:[])if(x&&x.id)s.add('viagem:'+x.id);
  for(const r of Array.isArray(c.regrasCat)?c.regrasCat:[])if(r&&typeof r.t==='string')s.add('regra:'+norm(r.t));
  for(const k of Object.keys(c.orcamentos&&typeof c.orcamentos==='object'?c.orcamentos:{}))s.add('orc:'+norm(k));
  return s}
function anotarCfg(base,next){
  const a=Object.assign({},next.apagados&&typeof next.apagados==='object'&&!Array.isArray(next.apagados)?next.apagados:{}),agora=Date.now(),antes=chavesCfg(base),depois=chavesCfg(next);
  for(const k of antes)if(!depois.has(k))a[k]=agora;
  for(const k of depois)delete a[k];
  for(const[k,v]of Object.entries(apagPend))if(v)a['reg:'+k]=v;else delete a['reg:'+k];
  let L=Object.entries(a).filter(([k,v])=>Number.isFinite(v)&&agora-v<APAG_DIAS*864e5);
  if(L.length>APAG_MAX)L=L.sort((x,y)=>y[1]-x[1]).slice(0,APAG_MAX);
  const o=Object.assign({},next);o.apagados={};for(const[k,v]of L)o.apagados[k]=v;return o}
let apagPend={},apagT=null,apagEnv=null;
function anotarApagados(ids,voltou){if(S.mode!=='cloud'||!ids.length)return;const t=Date.now();for(const id of ids)apagPend[id]=voltou?0:t;clearTimeout(apagT);apagT=setTimeout(gravarApagados,1500)}
async function gravarApagados(){if(!Object.keys(apagPend).length||S.mode!=='cloud')return;
  if(salvandoCfg||!S.cfgConfirmed){clearTimeout(apagT);apagT=setTimeout(gravarApagados,3000);return}
  const env=apagPend;apagEnv=env;
  /* a anotação vai junto em qualquer gravação dos Ajustes (anotarCfg lê apagPend); esta só garante que ela aconteça */
  const ok=await saveConfig(f=>f,{quieto:true});
  if(ok){for(const k of Object.keys(env))if(apagPend[k]===env[k])delete apagPend[k]}
  else{clearTimeout(apagT);apagT=setTimeout(gravarApagados,15000)}}
async function saveConfig(fn,opts){
  /* chamado ao enviar um formulário da tela: o que foi digitado nele deixa de ser rascunho só quando salva de verdade */
  const env=envioAtual,quieto=!!(opts&&opts.quieto),avisa=t=>{if(!quieto)aviso(t)};
  if(S.mode==='cloud'&&!S.cfgConfirmed){avisa('Os ajustes ainda estão carregando. Tente de novo em instantes.');return false}
  /* outra gravação dos Ajustes em andamento (a anotação dos apagados, os produtos lembrados…): espera ela terminar (até 15 s) em vez de recusar */
  for(let i=0;salvandoCfg&&i<150;i++)await new Promise(r=>setTimeout(r,100));
  if(salvandoCfg){avisa('Aguarde: salvando os ajustes…');return false}
  salvandoCfg=true;
  try{
    /* gravação conferida: cada gravação sobe a versão (cfgV) e só grava se a versão no banco ainda for a lida. Se o outro celular salvou
       nesse meio-tempo, lê de novo e refaz a mudança por cima da versão dele (antes, a mudança dele se perdia) */
    let base=S.config,next;
    for(let tent=0;;tent++){
      if(S.mode==='cloud'){const{data,error}=await sb.from('registros').select('dados').eq('id','geral').maybeSingle();if(error){if(quieto)marcado(error);else writeErr(error);return false}base=data?data.dados:null}
      const b0=Object.assign({},DEF,comCatsNovas(base)||{});next=fn(b0);if(!next)return false;next=anotarCfg(b0,next);
      if(S.mode!=='cloud')break;
      const v0=base&&base.cfgV!=null?Number(base.cfgV):null;next=Object.assign({},next,{cfgV:(v0||0)+1});
      S.wseq++;let gravou=false;
      if(!base){const{error}=await sb.from('registros').upsert({id:'geral',col:'config',ano:null,dados:next});if(error){if(quieto)marcado(error);else writeErr(error);return false}gravou=true}
      else{let q=sb.from('registros').update({dados:next}).eq('id','geral');q=v0!=null?q.eq('dados->>cfgV',String(base.cfgV)):q.is('dados->cfgV',null);
        const{data,error}=await q.select('id');if(error){if(quieto)marcado(error);else writeErr(error);return false}gravou=!!(data&&data.length)}
      S.wseq++;if(gravou)break;
      if(tent>=2){avisa('Os ajustes estão sendo mudados no outro celular agora. Tente de novo em instantes.');return false}}
    if(env)for(const[e,v]of env)if(e.value===v)delete e.dataset.sujo;
    {const ap=next.apagados||{};for(const k of Object.keys(apagPend))if(apagPend[k]?ap['reg:'+k]===apagPend[k]:!('reg:'+k in ap))delete apagPend[k]}
    S.config=next;if(!quieto)render(true);return true;
  }catch(e){if(!(e&&e.shown)&&!quieto)aviso('Não foi possível salvar os ajustes. Tente de novo.');return false}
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
    /* eco atrasado de uma gravação deste aparelho (chega depois da seguinte): não volta a tela para a versão anterior */
    else{const r=p.new;if(r.col==='config'){const v=r.dados&&Number(r.dados.cfgV),a=S.config&&Number(S.config.cfgV);if(!(Number.isFinite(a)&&Number.isFinite(v)&&v<a))S.config=r.dados}
      else{const k=keyOf(r.col,r.ano),cur=S.loaded.has(k)&&S.store[k].find(x=>x.id===r.id);
        if(cur&&cur.atualizado&&r.dados&&cur.atualizado===r.dados.atualizado&&cur.local===r.dados.local&&cur.de===r.dados.de&&cur.para===r.dados.para)return;/* eco do que este aparelho já tem */
        {const meus=meusEnvios.get(r.id);if(cur&&r.dados&&meus&&r.dados.atualizado!==cur.atualizado&&meus.includes(r.dados.atualizado)&&meus.includes(cur.atualizado)&&meus.indexOf(r.dados.atualizado)<meus.indexOf(cur.atualizado))return}
        removeAny(r.id);notarAno(r.ano);dadosVer++;if(S.loaded.has(k))S.store[k].push(Object.assign({},r.dados,{id:r.id}))}}
    clearTimeout(rtT);rtT=setTimeout(schedule,120)}).subscribe(st=>{
      /* canal ao vivo caiu: mostra "Reconectando…" e, quando voltar, recarrega o que pode ter mudado nesse meio-tempo */
      if(canal!==ch)return;
      if(st==='SUBSCRIBED'){if(S.rt===false)reloadAll(true);S.rt=true}
      else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'||st==='CLOSED')S.rt=false;
      schedule()})}
  setTimeout(()=>{if(!S.loaded.size){S.slow=true;schedule()}},10000);
  render(true);
}
function sair(){backupPend=null;acaoAntes=null;acaoVolta=null;pilhaDesfazer={grupos:[],toast:-1,falhou:false};{const t=elToast();if(t)t.hidden=true}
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
  const err=h('p',{class:'err',hidden:true,role:'alert'});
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
/* conta descontada no contracheque (ex.: plano de saúde): o salário já é lançado líquido, então ela não sai de local nenhum,
   não fica "a pagar" e não entra nas saídas do mês; aparece à parte (calc().F e .folha), só para saber quanto custa */
const FOLHA='Desconto em folha';
const contaFolha=c=>!!c&&norm(c.forma||'')===norm(FOLHA);
const contaQuitada=c=>!!c&&(!!c.pago||contaCredito(c)||contaFolha(c));
/* conta fixa no crédito só soma (fatura, saídas do mês, limite, lançamentos) a partir do dia em que é cobrada no cartão,
   como na fatura do banco; antes desse dia ela aparece só para acompanhamento. Compra no crédito e as outras contas: sempre */
const contaCobrada=c=>!c||!('planejado' in c)||!contaCredito(c)||dataItem(c)<=hoje();
/* valor de um item da fatura: compra no crédito ou conta fixa no crédito */
const valorCompra=x=>'planejado' in x?contaValor(x):cents(x.valor);
/* mês da fatura de uma conta no crédito: cobrada no dia do vencimento dela (ou dia 1), segue o fechamento do cartão como um gasto */
const mesFaturaConta=c=>{if(/^\d{4}-\d\d-\d\d$/.test(c.dataCartao||''))return addMes(c.dataCartao.slice(0,7),deslocFatura('Crédito',c.cartao||'',c.dataCartao)||0);
  const[y,mo]=c.mes.split('-').map(Number),d=c.mes+'-'+pad(Math.min(c.dia||1,new Date(y,mo,0).getDate()));return addMes(c.mes,deslocFatura('Crédito',c.cartao||'',d)||0)};
/* mês em que o gasto aparece nas telas de mês e de período: no crédito é o mês da compra (a parcela k, k-1 meses depois),
   mesmo que a fatura seja a do mês seguinte; fora do crédito é o mês do lançamento. A fatura continua no g.mes. */
/* número da parcela: o campo gravado; no importado antigo (sem o campo), o "N/M" do fim da descrição, como o importador faz */
function nParc(g){return g.parcela||(g.importado&&isCredito(g.forma)?(parcelaNaDesc(g.descricao||'',g.data)||{}).parcela||0:0)}
function mesVisto(g){if(g._conta||!isCredito(g.forma))return g.mes;const b=mesDaData(g.data,g.mes),k=nParc(g);return k>1?addMes(b,k-1):b}
/* v104: conta fixa é gasto planejado. Depois de paga, entra nas estatísticas por categoria (quadro do mês e do período, limite, evolução,
   grupos) como um gasto da categoria dela. A categoria vem da escolha da pessoa (config.catsContas, pelo nome da conta: vale para todos os
   meses) ou, sem escolha, do que o nome indica; sem pista nenhuma fica em "Contas fixas sem categoria" até a pessoa escolher */
const SEM_CAT_CONTA='Contas fixas sem categoria',CAT_AUTO='Automática (pelo nome)';
/* grava (ou tira, com CAT_AUTO) a categoria escolhida para as contas com este nome */
const catContaEscolhida=nome=>{const cf=cfg(),m=cf.catsContas&&typeof cf.catsContas==='object'?cf.catsContas:{},k=Categoria.chave(nomeLimpo(nome));
  if(!k||!Object.prototype.hasOwnProperty.call(m,k)||typeof m[k]!=='string')return'';return(cf.categorias||[]).includes(m[k])?m[k]:catRenomeada(m[k])};
/* devolve true quando a escolha ficou como pedido (mesmo que já estivesse assim) */
const salvaCatConta=async(nome,cat)=>{const k=Categoria.chave(nomeLimpo(nome)),quer=!cat||cat===CAT_AUTO?'':cat;if(!k||catContaEscolhida(nome)===quer)return true;
  await saveConfig(f=>{const m=Object.assign({},f.catsContas&&typeof f.catsContas==='object'?f.catsContas:{});
    if(!quer)delete m[k];else m[k]=quer;
    {const ks=Object.keys(m);if(ks.length>300)for(const z of ks.slice(0,ks.length-300))delete m[z]}return Object.assign({},f,{catsContas:m})});
  return catContaEscolhida(nome)===quer};
/* nome atual de uma categoria renomeada (Ajustes > renomear), seguindo mais de uma troca; '' se não está na lista */
function catRenomeada(n){const cf=cfg(),L=cf.categorias||[],rn=cf.renomes&&typeof cf.renomes==='object'?cf.renomes:{};
  for(let i=0;i<6;i++){const k=norm(n);if(!Object.prototype.hasOwnProperty.call(rn,k))return'';n=rn[k];if(L.includes(n))return n}return''}
const catAutoConta=nome=>Categoria.daConta(nomeLimpo(nome),cfg().categorias||[],catRenomeada);
function catDaConta(c){const n=nomeLimpo(c&&c.nome);return catContaEscolhida(n)||catAutoConta(n)||SEM_CAT_CONTA}
/* a conta paga vista como gasto (só para somar e listar por categoria): _conta guarda a conta de verdade, que é a que abre e edita */
const contaGasto=c=>({_conta:c,id:c.id,categoria:catDaConta(c),valor:contaValor(c)/100,descricao:nomeLimpo(c.nome)||'Conta',data:c.dataPago||dataItem(c),forma:c.forma||'',cartao:c.cartao||'',quem:c.quem||'',marcador:c.marcador||'',parte:c.parte||'',mes:c.mes,criado:c.criado||0});
const comContas=(G,C)=>C.length?G.concat(C.map(contaGasto)):G;
function calc(m){
  const Ga=rows('gastos').filter(x=>mesVisto(x)===m),Ra=rows('reservas').filter(x=>x.mes===m),G=Ga.filter(x=>!saiDepois(x)),GP=Ga.filter(saiDepois),R=Ra.filter(x=>!saiDepois(x)),RP=Ra.filter(saiDepois);
  const E=rows('entradas').filter(x=>x.mes===m),Cm=rows('contas').filter(x=>x.mes===m),C=Cm.filter(x=>!contaFolha(x)),F=Cm.filter(contaFolha);
  /* entrada programada (mês de hoje, data depois de hoje) fica "a receber": só soma no dia marcado, como no saldo do topo. E continua com todas (listas) */
  const Erec=E.filter(x=>!entradaAReceber(x)),entradas=sum(Erec,x=>cents(x.valor)),aReceber=sum(E,x=>cents(x.valor))-entradas,gastos=sum(G,x=>cents(x.valor));
  const contasPagas=sum(C.filter(contaSaiu),contaValor),contasPend=sum(C.filter(c=>!contaQuitada(c)),contaValor);
  const reservas=sum(R,x=>cents(x.valor));
  const saidas=gastos+contasPagas+reservas,programado=sum(GP,x=>cents(x.valor))+sum(RP,x=>cents(x.valor))+sum(C.filter(contaProgMes),contaValor);
  /* GC e gastosC: os gastos mais as contas fixas que já saíram, para as estatísticas por categoria */
  let gc=null;return{E,Erec,G,GP,C,F,R,RP,get GC(){return gc||(gc=comContas(G,C.filter(contaSaiu)))},gastosC:gastos+contasPagas,/* contas do mês que ainda vão sair: a pagar, programadas e no cartão ainda não cobradas */contasFalta:sum(C.filter(x=>!contaSaiu(x)),contaValor),entradas,aReceber,gastos,contasPagas,contasPend,reservas,saidas,programado,restante:entradas-saidas,folha:sum(F,contaValor),
    debito:sum(G.filter(g=>isDebito(g.forma)),x=>cents(x.valor))+sum(C.filter(x=>contaSaiu(x)&&isDebito(x.forma)),contaValor),
    credito:sum(G.filter(g=>isCredito(g.forma)),x=>cents(x.valor))+sum(C.filter(c=>contaCredito(c)&&contaCobrada(c)),contaValor)};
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
  for(const c of rows('contas'))if(c.mes<m&&c.mes>=ini&&contaQuitada(c)&&contaCobrada(c)&&!contaFolha(c))v-=contaValor(c);
  for(const r of rows('reservas'))if(r.mes<m&&r.mes>=ini)v-=cents(r.valor);
  return v}
function parcelas(totalC,n){const base=Math.floor(totalC/n);const out=Array(n).fill(base);out[0]+=totalC-base*n;return out}

/* ---------- formulário em diálogo ---------- */
/* foco de volta depois do formulário: a tela é redesenhada, então guarda "qual botão era" (tipo, classe e posição)
   e devolve o foco ao equivalente; sem isso o leitor de tela voltava ao topo da página a cada lançamento */
/* data-foco: o mesmo item (a caixa da mesma conta), mesmo que a lista mude de ordem depois de salvar */
function chaveFoco(el){const app=$('#app');if(el&&el.id&&!app.contains(el)&&!el.closest('dialog')&&document.body.contains(el))return{id:el.id};if(!el||!app||!app.contains(el))return null;
  if(el.getAttribute('data-foco'))return{foco:el.getAttribute('data-foco'),alt:el.getAttribute('data-foco-alt'),sel:el.tagName.toLowerCase(),i:0};
  const sel=el.tagName.toLowerCase()+[...el.classList].map(c=>'.'+CSS.escape(c)).join('');return{sel,i:[...app.querySelectorAll(sel)].indexOf(el)}}
function voltarFoco(k){const app=$('#app');if(!k||!app||$('#dlg').open)return;
  if(k.id){const e=document.getElementById(k.id);if(e&&!e.disabled&&e.style.visibility!=='hidden'){try{e.focus({preventScroll:true})}catch(_){}return}k={sel:'h1 .titulo',i:0}}
  /* só um elemento à vista recebe o foco: o equivalente escondido (outra aba de Períodos, quadro fechado) mandava o foco para o BODY */
  const vis=e=>!!e&&e.getClientRects().length>0;
  /* data-foco-alt: o item sumiu da lista (a compra ganhou itens): o foco vai para o vizinho */
  if(k.foco){const ach=f=>f?[...app.querySelectorAll('[data-foco]')].find(x=>x.getAttribute('data-foco')===f&&vis(x)):null,e=ach(k.foco)||ach(k.alt);if(e){try{e.focus({preventScroll:true})}catch(_){}return}k={sel:'h1 .titulo',i:0}}
  const l=app.querySelectorAll(k.sel);let el=l[Math.min(k.i,l.length-1)];
  if(!vis(el))el=[...app.querySelectorAll('.abas-per [aria-pressed="true"],h1 .titulo,h2')].find(vis)||null;if(el){if(!el.hasAttribute('tabindex')&&!/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName))el.setAttribute('tabindex','-1');try{el.focus({preventScroll:true})}catch(_){}}}
/* a falha aqui não passa calada: o formulário continua aberto com o erro, e salvar de novo termina a limpeza (os códigos continuam guardados) */
async function apagarSobras(ids){if(!ids.length)return;
  if(S.mode==='cloud'){S.wseq++;const{error}=await sb.from('registros').delete().in('id',ids).then(r=>r,e=>({error:e}));S.wseq++;
    if(error)throw{field:1,message:'Salvo, mas '+(ids.length===1?'um lançamento da tentativa anterior ainda não saiu':ids.length+' lançamentos da tentativa anterior ainda não saíram')+' do banco (internet). Toque em Salvar de novo para terminar.'}}
  for(const id of ids)removeAny(id);schedule()}
function openForm(o){const idsForm=new Map();
  const dlg=$('#dlg'),ctl={};
  if(!dlg.open){const k=chaveFoco(document.activeElement);if(k)dlg.addEventListener('close',()=>setTimeout(()=>voltarFoco(k),80),{once:true})}
  const err=h('p',{class:'err',hidden:true,role:'alert',id:'form-err'});let invalido=null,errCasa=null;
  const show=()=>{for(const f of o.fields){
    if(f.showIf){const vis=!!f.showIf(vals());ctl[f.name].wrap.hidden=!vis}
    if(f.type==='info'){const t=f.text(vals())||'';ctl[f.name].el.textContent=t;ctl[f.name].wrap.hidden=!t}}
    for(const f of o.fields)if(ctl[f.name]&&ctl[f.name].sync)ctl[f.name].sync();
    if(o.maisResumo&&ctl.__mais)ctl.__mais.textContent=o.maisResumo(vals())};
  const vals=()=>{const v={};for(const f of o.fields){if(f.type==='info')continue;/* campo ainda não montado (um campo do meio pode pedir os valores enquanto o formulário é montado) */if(!ctl[f.name])continue;if(f.type==='custom'){v[f.name]=ctl[f.name].get();continue}const el=ctl[f.name].el;
    if(!el)continue;v[f.name]=f.type==='check'?el.checked:f.type==='money'?parseMoney(el.value):f.type==='number'?(el.validity&&el.validity.badInput)?NaN:(t=>t===''?null:/^\d+$/.test(t)?parseInt(t,10):NaN)(el.value.trim()):el.value.trim()}return v};
  const fields=o.fields.map(f=>{
    const id='f-'+f.name;let el;const val=o.values&&o.values[f.name];
    if(f.type==='info'){el=h('p',{class:'note info-campo',id,'aria-live':'polite'});const wrap=h('div',{class:'fld'},el);ctl[f.name]={el,wrap};return wrap}
    /* campo montado por quem chama (itens da compra): devolve {wrap, get, atualizar} */
    if(f.type==='custom'){const r=f.render(val,{ctl,vals:()=>vals(),it:f.it||null,dataInicial:f.dataInicial,soLer:f.soLer||null,extra:f.extra||null});ctl[f.name]={el:r.el,wrap:r.wrap,get:r.get,sync:r.atualizar};if(f.mostraAoMudar&&r.el)r.el.addEventListener('change',show);return r.wrap}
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
    if(f.type==='select'||f.type==='cats'){const opc=op=>{const[v,l]=Array.isArray(op)?op:[op,op];return h('option',{value:v},l)};
      /* a lista completa de categorias vem em grupos (Alimentação, Casa, Compras...) */
      /* categorias: as que já foram usadas vêm nos grupos; as nunca usadas ficam juntas no fim (continuam na lista e na busca) */
      const catGrupos=()=>{const us=new Set(rows('gastos').map(x=>x.categoria));for(const k of f.destaques||[])us.add(k);if(val)us.add(String(val));
        const usadas=f.options.filter(k=>us.has(k)),resto=f.options.filter(k=>!us.has(k));
        return usadas.length>=5&&resto.length?Categoria.agrupar(usadas).concat({nome:'Ainda não usadas',itens:resto}):Categoria.agrupar(f.options)};
      el=h('select',{id},f.type==='cats'?catGrupos().map(g=>h('optgroup',{label:g.nome},g.itens.map(opc))):f.options.map(opc));
      if(val!=null&&val!==''){if(![...el.options].some(x=>x.value===String(val)))el.append(h('option',{value:val},val));el.value=val}}
    /* categoria em botões grandes (as mais usadas) e a lista completa embaixo */
    if(f.type==='cats'){const bts=f.destaques.map(k=>h('button',{type:'button',class:'cat-btn','data-k':k,onclick(){el.value=k;el.dispatchEvent(new Event('change'))}},h('span',{class:'ci '+tomDe(k),'aria-hidden':'true'},icone(k)),h('span',{class:'cn'+(nomeCurto(k).split(' ').some(w=>w.length>=10)?' longo':''),title:k},nomeCurto(k))));
      const marcar=()=>{for(const b of bts)b.setAttribute('aria-pressed',String(b.getAttribute('data-k')===el.value))};
      el.addEventListener('change',marcar);el.classList.add('cats-sel');el.setAttribute('aria-label',f.label+' (lista completa)');marcar();el.addEventListener('change',()=>{if(o.aoMudar)o.aoMudar(f.name,ctl,vals);show()});
      /* busca: digitar parte do nome mostra as categorias que combinam, em botões; um toque escolhe */
      const achados=h('div',{class:'cats-achados',role:'group','aria-label':'Categorias encontradas',hidden:true});
      const buscaCat=f.options.length>=12?h('input',{type:'search',class:'cats-busca',placeholder:'Buscar categoria',autocomplete:'off','aria-label':'Buscar categoria',oninput(){const q=norm(buscaCat.value.trim());achados.replaceChildren();achados.hidden=!q;if(!q)return;
        const L=f.options.filter(k=>norm(k).includes(q)).sort((a,b)=>norm(a).indexOf(q)-norm(b).indexOf(q)||a.localeCompare(b,'pt-BR')).slice(0,8);
        if(!L.length){achados.append(h('span',{class:'note'},'Nenhuma categoria com esse nome.'));return}
        achados.append(...L.map(k=>h('button',{type:'button',class:'chip-btn','aria-pressed':String(k===el.value),onclick(){el.value=k;el.dispatchEvent(new Event('change'));buscaCat.value='';achados.replaceChildren();achados.hidden=true}},k)))},
        onkeydown(e){if(e.key==='Enter'){e.preventDefault();const b=achados.querySelector('button');if(b)b.click()}}}):null;
      /* "Outra…": quinto botão. Abre a lista completa (com busca) logo abaixo; quando a categoria escolhida não é uma das quatro, ele mostra o nome dela */
      el.id=id;const mais=h('div',{class:'cats-mais',hidden:true},h('label',{class:'cats-todas',for:id},'Todas as categorias'),buscaCat,achados,el);
      const outraT=h('span',{class:'cn'},'Outra…'),btOutra=h('button',{type:'button',class:'cat-btn cat-outra','aria-pressed':'false','aria-expanded':'false',onclick(){mais.hidden=!mais.hidden;btOutra.setAttribute('aria-expanded',String(!mais.hidden));
        if(!mais.hidden)try{(buscaCat||el).focus({preventScroll:true});mais.scrollIntoView({block:'nearest'})}catch(_){}}},h('span',{class:'ci','aria-hidden':'true'},svgIco('generico')),outraT);
      const sincOutra=()=>{const fora=!!el.value&&!f.destaques.includes(el.value),nm=fora?nomeCurto(el.value):'';btOutra.setAttribute('aria-pressed',String(fora));outraT.textContent=fora?nm:'Outra…';
        /* nome comprido: letra menor e quebra dentro da palavra, como nos quatro botões */outraT.classList.toggle('longo',fora&&nm.split(' ').some(w=>w.length>=10));outraT.title=fora?el.value:'';btOutra.setAttribute('aria-label',fora?el.value+' (trocar por outra categoria)':'Outra categoria: abrir a lista completa')};
      el.addEventListener('change',()=>{const ae=document.activeElement,dentro=!!ae&&mais.contains(ae);sincOutra();mais.hidden=true;btOutra.setAttribute('aria-expanded','false');
        /* escolheu na lista ou na busca (que somem agora): o foco fica no "Outra…", sem cair na página atrás da janela */if(dentro)try{btOutra.focus({preventScroll:true})}catch(_){}});sincOutra();
      const wrap=h('div',{class:'fld'},h('span',{class:'lbl'},f.label),h('div',{class:'cats cats5',role:'group','aria-label':f.label},bts,btOutra),mais);
      ctl[f.name]={el,wrap};return wrap}
    if(f.type==='select'&&f.seg&&el.options.length>=2&&el.options.length<=6){const sel=el;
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
    if(f.type==='money'&&o.fields.some(z=>z&&z.type==='info'))el.addEventListener('input',show);
    /* atalhos: os nomes que já existem (marcadores e viagens) viram botões para escolher com um toque, sem digitar; tocar no escolhido limpa.
       Os 8 mais recentes aparecem; "mais N" mostra o resto. Digitar continua valendo (com a lista de sugestões) */
    let at=null;
    if(f.atalhos&&f.lista&&f.lista.length&&el.tagName==='INPUT'){const inp=el,N=8,nn=t=>norm(String(t).replace(/\s+/g,' ').trim());
      const sync=()=>bts.forEach(b=>b.setAttribute('aria-pressed',String(!!nn(inp.value)&&nn(inp.value)===nn(b.textContent))));
      const bts=f.lista.map((x,i)=>h('button',{type:'button',class:'marc-bt','aria-pressed':'false',hidden:i>=N&&!(nn(inp.value)&&nn(inp.value)===nn(x)),onclick(){
        inp.value=nn(inp.value)&&nn(inp.value)===nn(x)?'':x;inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change'));sync()}},x));
      /* o que já está escolhido aparece mesmo sendo antigo; "mais N" conta só os escondidos e, ao abrir, o foco vai para o primeiro que apareceu */
      const esc=bts.filter(b=>b.hidden),mais=esc.length?h('button',{type:'button',class:'marc-bt marc-mais',onclick(){esc.forEach(b=>{b.hidden=false});try{esc[0].focus({preventScroll:true})}catch(_){}mais.remove()}},'mais '+esc.length):null;
      inp.addEventListener('input',sync);sync();
      at=h('div',{class:'marc-bts',role:'group','aria-label':'Escolher um '+f.label.replace(/ \(opcional\)$/,'').toLowerCase()+' que já existe'},bts,mais)}
    const wrap=f.type==='check'?h('div',{class:'fld check'},el,h('label',{for:id},f.label))
      :h('div',{class:'fld'+(f.grande?' valor-grande':'')},h('label',{for:id},f.label),el,at,f.lista&&f.lista.length?h('datalist',{id:id+'-lst'},f.lista.map(x=>h('option',{value:x}))):null,f.hint&&h('small',null,f.hint));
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
  /* a mensagem aparece logo abaixo do campo com erro (no fim do formulário ela ficava fora da tela no celular); sem campo, no lugar de sempre, à vista */
  const mostrarErro=msg=>{err.textContent=msg;if(form.mostrarCampo)form.mostrarCampo(invalido);
    /* o campo grande do valor fica acima do <form>, no mesmo diálogo: vale qualquer campo que ainda esteja na tela */
    if(invalido&&invalido.isConnected)invalido.insertAdjacentElement('afterend',err);else if(errCasa&&errCasa.parentNode)errCasa.parentNode.insertBefore(err,errCasa);
    err.hidden=false;errAVista(err)};
  const run=async(fn,salvando)=>{if(busy)return;busy=true;salvar.disabled=true;err.hidden=true;invalido=null;
    /* cada tentativa começa com a mensagem no lugar de sempre (acima dos botões); só um erro de campo a leva para baixo do campo */
    if(!errCasa)errCasa=err.nextSibling;else if(errCasa.parentNode&&err.nextSibling!==errCasa)errCasa.parentNode.insertBefore(err,errCasa);if(salvando)salvar.textContent='Salvando…';
    try{const r=await fn();if(r!==false)dlg.close()}
    catch(e){if(e&&e.field)mostrarErro(e.message);
      else if(!(e&&e.shown))mostrarErro('Não foi possível concluir. Tente de novo.')}
    busy=false;salvar.disabled=false;salvar.textContent=txtSalvar};
  /* excluir age na hora e o aviso oferece "Desfazer"; só o que não dá para desfazer (local do dinheiro) pede confirmação */
  const delBtn=o.onDelete&&h('button',{type:'button',class:'btn danger txt-del',onclick(){if(!o.confirmarExclusao||delBtn.dataset.sure){run(o.onDelete)}else{delBtn.dataset.sure='1';delBtn.textContent='Confirmar exclusão'}}},'Excluir');
  const extra=(o.extra||[]).map(x=>{const b=h('button',{type:'button',class:'btn danger txt-del',onclick(){if(!x.confirmar||b.dataset.sure){run(x.run)}else{b.dataset.sure='1';b.textContent='Confirmar: '+x.label.toLowerCase()}}},x.label);return b});
  const foco=el=>{if(form.mostrarCampo)form.mostrarCampo(el);const d=el.closest('details');if(d)d.open=true;el.setAttribute('aria-invalid','true');el.setAttribute('aria-describedby','form-err');
    el.addEventListener('input',()=>{el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby')},{once:true});
    const c=Object.keys(ctl).map(k=>ctl[k]).find(x=>x&&x.el===el);invalido=c&&c.wrap||el;el.focus()};
  const form=h('form',{method:'dialog',novalidate:true,onsubmit(ev){ev.preventDefault();run(async()=>{const v=vals();
      for(const f of o.fields){if(f.type==='info'||f.type==='custom'||ctl[f.name].wrap.hidden)continue;
        if(f.type==='month'&&v[f.name]&&!mesReal(v[f.name])){foco(ctl[f.name].el);throw{field:1,message:'Mês inválido em "'+f.label+'". Use o formato AAAA-MM, com ano entre 2000 e 2100.'}}
        if(f.type==='money'&&ctl[f.name].el.value.trim()&&v[f.name]==null){foco(ctl[f.name].el);throw{field:1,message:'Valor inválido em "'+f.label+'". Digite só os números, com os centavos.'}}
        if(f.required&&(v[f.name]==null||v[f.name]==='')){foco(ctl[f.name].el);throw{field:1,message:'Preencha o campo "'+f.label+'".'}}
        if(f.type==='money'&&v[f.name]!=null&&v[f.name]<0){foco(ctl[f.name].el);throw{field:1,message:'"'+f.label+'" não pode ser negativo.'}}
        if(f.type==='money'&&f.required&&v[f.name]===0){foco(ctl[f.name].el);throw{field:1,message:'Informe em "'+f.label+'" um valor maior que zero.'}}
        if(f.type==='number'&&v[f.name]!=null){const mn=f.min||1,mx=f.max||48;if(isNaN(v[f.name])||v[f.name]<mn||v[f.name]>mx){foco(ctl[f.name].el);throw{field:1,message:'"'+f.label+'" vai de '+mn+' a '+mx+'.'}}}
        if(f.type==='date'&&v[f.name]){const d=v[f.name];if(!dataReal(d)){foco(ctl[f.name].el);throw{field:1,message:'Data inválida em "'+f.label+'". Confira o dia, o mês e o ano.'}}}}
      const fid={M:idsForm,k:0,usados:new Set()};idsDoForm=fid;try{await o.onSave(v)}finally{if(idsDoForm===fid)idsDoForm=null}
      /* uma tentativa anterior usou códigos que esta não usou (a pessoa mudou o número de parcelas ou os meses): saem do banco; só saem da lista
         depois de apagados */
      const sobra=[...idsForm.keys()].filter(k=>!fid.usados.has(k));if(sobra.length){await apagarSobras(sobra.map(k=>idsForm.get(k)));for(const k of sobra)idsForm.delete(k)}},true)}},
    h('div',{class:'form-top'},h('span',{class:'alca','aria-hidden':'true'}),h('h2',{id:'dlg-title'},o.title),h('button',{type:'button',class:'fechar','aria-label':'Fechar sem salvar',onclick:()=>dlg.close()},svgIco('fechar',20))),
    o.top||null,packed,err,
    h('div',{class:'actions acoes-form'},delBtn||extra.length?h('div',{class:'acoes-del'},delBtn,extra):null,salvar));
  ctl.__mais=resumoMais;dlg.replaceChildren(form);show();
  /* v87: gasto e entrada novos abrem na tela rápida (valor, categoria e teclado); os outros campos ficam em "Mais detalhes" (lancar.js) */
  if(o.rapido&&typeof Lancar!=='undefined'){try{Lancar.montar({dlg,form,ctl,o,vals,show})}catch(e){console.error(e)}}
  if(!dlg.open)dlg.showModal();
  /* lançamento rápido: cursor já no valor, selecionado para digitar por cima */
  const sfp=semFocoProx;semFocoProx=false;
  if(o.focus&&ctl[o.focus]&&!sfp){const e=ctl[o.focus].el;e.focus();try{e.select()}catch(_){}}
  /* senão, o primeiro campo do formulário (não um botão da lista do alto, nem o X) */
  else if(o.semFoco||sfp){const t=form.querySelector('h2');if(t){t.setAttribute('tabindex','-1');t.focus({preventScroll:true})}dlg.scrollTop=0}
  else{const vis=e=>!e.closest('.form-top')&&e.type!=='hidden'&&e.tabIndex>=0&&!e.disabled&&e.offsetParent;
    const p=[...form.querySelectorAll('input,select,textarea')].find(e=>vis(e)&&!(o.top&&o.top.contains(e)))||[...form.querySelectorAll('input,select,textarea,button')].find(vis);if(p)p.focus()}
}
/* abre o diálogo (ou mantém aberto) e, se o foco ficou fora dele ou no X, põe no título: leitor de tela e teclado continuam dentro */
/* a página de trás fica parada enquanto uma folha (formulário, detalhe, câmera) está aberta: no iPhone ela rolava junto com o dedo.
   Vale para qualquer <dialog>, abra por onde abrir; ao fechar, a página volta ao ponto em que estava */
(function(){let y=0,travado=false;const b=document.body,r=document.documentElement;
  const sync=()=>{const ab=!!document.querySelector('dialog[open]');if(ab===travado)return;travado=ab;
    if(ab){y=window.scrollY;b.style.top=(-y)+'px';r.classList.add('dlg-aberto')}
    else{r.classList.remove('dlg-aberto');b.style.top='';try{window.scrollTo({top:y,left:0,behavior:'instant'})}catch(_){window.scrollTo(0,y)}}};
  /* a tela mudou com a folha aberta: ao fechar, a página nova começa do topo */
  window.travaTopo=()=>{if(travado){y=0;b.style.top='0px'}};
  new MutationObserver(sync).observe(r,{attributes:true,attributeFilter:['open'],subtree:true});
  window.travaPagina=sync})();
/* reabrir a tela de antes quando um formulário fecha (volta do marcador, da parte, da janela de Saídas): não esconde o aviso de Desfazer
   que acabou de aparecer (o observador do diálogo roda depois, numa microtarefa; o contador zera na próxima volta do laço) */
let reabrindo=0;
function reabrir(fn){reabrindo++;try{fn()}finally{setTimeout(()=>{reabrindo--},0)}}
let dlgConteudo=null;
function mostraDlg(dlg){if(!dlg.open)dlg.showModal();
  /* tela nova na janela começa no topo (antes herdava a rolagem da anterior); quem refaz a mesma tela repõe a rolagem depois */
  if(dlg.firstChild!==dlgConteudo){dlgConteudo=dlg.firstChild;dlg.scrollTop=0}if(window.travaPagina)window.travaPagina();const a=document.activeElement;
  /* campo de digitar (ou marcado com autofocus) fica com o foco; botão não (aparecia com contorno, como se estivesse escolhido): o foco vai para o título */
  if(a&&dlg.contains(a)&&a!==dlg&&!a.closest('.form-top,.fechar')&&(/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)||a.hasAttribute('autofocus')))return;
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
/* novo: gasto acabado de lançar — sem outro aviso, confirma o valor e a categoria (a categoria vem escolhida; assim a pessoa vê onde entrou) */
/* antes: a versão de antes da edição (o Desfazer volta para ela); novo: o Desfazer exclui. Sem nenhum dos dois, só o aviso */
function avisoGasto(o,_d,novo,antes){const v=mesVisto(o);ensureYear(anoDe(o.mes));let msg='';
  if(isCredito(o.forma)&&(v!==S.mes||o.mes!==S.mes))msg='Entra na fatura '+(o.cartao?o.cartao+' ':'')+'de '+nomeMes(o.mes)+(v!==S.mes?'; aparece em '+nomeMes(v)+', o mês da compra':'')+'.';
  else if(!isCredito(o.forma)&&o.mes!==S.mes)msg='Lançado em '+nomeMes(o.mes)+', o mês da data informada.';
  if(novo||antes){avisoSalvo('gastos',o.id,antes||null,(antes?'Gasto salvo: ':'Gasto lançado: ')+brl(cents(o.valor))+' em '+o.categoria+'.'+(msg?' '+msg:''));return}
  if(msg)toast(msg)}
/* aviso depois de salvar, com Desfazer: lançamento novo sai (conferindo a versão); edição volta ao que era, se ninguém mudou depois.
   mes: o mês do lançamento, para avisar quando ele não aparece no mês aberto */
function avisoSalvo(col,id,antes,msg,mes){if(mes&&mes!==S.mes){ensureYear(anoDe(mes));msg+=' Está em '+nomeMes(mes)+', o mês da data informada.'}
  toastAcao(msg,[['Desfazer',()=>desfazerSalvo(col,id,antes).catch(e=>{if(!(e&&e.shown))toast('Não foi possível desfazer agora. Confira a internet.')})]]);
  /* este aviso não volta depois de um formulário (o lançamento pode ter sido mudado nele): sai quando outro formulário abre */
  acaoVolta=null}
async function desfazerSalvo(col,id,antes){const cur=rows(col).find(x=>x.id===id);if(!cur){toast('Este lançamento já não existe.');return}
  if(antes)await put(col,Object.assign({},antes,{atualizado:cur.atualizado}));else await del(col,id,cur.atualizado==null?null:cur.atualizado);
  toast(antes?'Voltou como estava.':'Lançamento desfeito.')}
function avisoMes(mes,fatura){if(mes!==S.mes){ensureYear(anoDe(mes));toast(fatura?'Lançado na fatura de '+nomeMes(mes)+'.':'Lançado em '+nomeMes(mes)+', o mês da data informada.')}}

/* entrada de auxílio-alimentação ou refeição (o crédito que cai no cartão, como o Caju) vai para o local desse cartão; as outras, para uma conta */
const entradaVale=t=>/alimenta|refei|\bvale\b/.test(norm(t||''));
const localDaEntrada=(tipo,quem,atual,mes)=>localDaForma(entradaVale(tipo)?'Vale-alimentação':'Pix',quem,atual,mes)||atual;
function formEntrada(it,modelo){
  const t0=cfg().tiposEntrada[0],q0=quemDefault();let mexeuLocal=false;
  openForm({title:it?'Editar entrada':'Nova entrada de '+nomeMes(S.mes),
    values:it?Object.assign({},it,{local:localValido(it.local)}):modelo?Object.assign({tipo:cfg().tiposEntrada.includes(modelo.tipo)?modelo.tipo:t0,descricao:modelo.descricao||'',valor:modelo.valor,data:dataDefault(),quem:modelo.quem||q0,local:localValido(modelo.local)||localDefault()}):{tipo:t0,data:dataDefault(),quem:q0,local:locais().length?localDaEntrada(t0,q0,localDefault(),S.mes):localDefault()},
    aoMudar(nome,ctl,vals){if(nome==='local'){mexeuLocal=true;return}
      if(nome==='tipo'){const[r,ex]=perfilEntrada(vals().tipo);rotuloCampo('descricao',r+' (opcional)',ex)}
      if(nome==='tipo'&&!it&&!mexeuLocal&&ctl.local){const v=vals(),mes=mesDaData(v.data,S.mes);ctl.local.el.value=localDaEntrada(v.tipo,v.quem,entradaVale(v.tipo)?'':ctl.local.el.value,mes)}},
    salvarTexto:it?'Salvar alterações':'Salvar entrada',rapido:it?null:{tipo:'entrada'},
    fields:[{name:'valor',label:'Valor',type:'money',required:true,grande:true},{name:'tipo',label:'Tipo',type:'select',options:cfg().tiposEntrada},
      {name:'descricao',label:'Descrição (opcional)'},{name:'data',label:'Data',type:'date',required:true,half:true},quemField(),
      {name:'progTxt',type:'info',text:v=>v.data&&v.data>hoje()?'Data futura: o valor só entra no saldo em '+diaMes(v.data)+'. Até lá aparece como "a receber".':''}].concat(localCampo('Onde o valor entrou'),[Object.assign(campoMarcador(),{hint:'Reembolso ou ajuda de custo de uma viagem: abate do total dela.'}),campoParte()]),
    async onSave(v){const mes=mesDaData(v.data,it?it.mes:S.mes);exigirLocalAtivo(v.local,mes,!!it&&(it.local||'')===(v.local||'')&&it.data===v.data);lsSet(quemKey(),v.quem);localLembrar(v.local);
      v.marcador=marcadorLimpo(v.marcador);pareParte(v);const oE=Object.assign({},it,v,{mes,ano:anoDe(mes),criado:it?it.criado:Date.now()});if(!oE.marcador)delete oE.marcador;fimParte(oE);
      const id=await put('entradas',oE);lembraParte(oE);avisoSalvo('entradas',id,it||null,(it?'Entrada salva: ':'Entrada lançada: ')+brl(cents(oE.valor))+'.',mes)},
    onDelete:it&&(()=>apagarComDesfazer('entradas',[it],'Entrada excluída.'))});
  {const[r,ex]=perfilEntrada(it?it.tipo:t0);rotuloCampo('descricao',r+' (opcional)',ex)}
}
/* editar a partir da tela de ver: o formulário abre sem focar um campo (no iPhone, o teclado não sobe sozinho) */
let semFocoProx=false;const semFoco=fn=>()=>{semFocoProx=true;try{fn()}finally{semFocoProx=false}};
/* entrada, conta fixa, reserva e transferência também abrem primeiro para ver; editar (e pagar, na conta) são botões */
/* v88: excluir direto da lista ou da folha, com as mesmas regras e o mesmo Desfazer do formulário */
function excluirRegistro(col,x){const at=rows(col).find(r=>r.id===x.id);if(!at){toast('Este lançamento já não existe.');return}
  if(col==='reservas'){const msg=metaNegativa(at,null);if(msg){toast(msg);return}}
  const v=brl(Math.abs(col==='contas'?contaValor(at):cents(at.valor)));
  const msg=col==='gastos'?(at.grupo?'Parcela '+at.parcela+'/'+at.parcelas+' de '+v+' excluída.':'Gasto de '+v+' excluído.'):col==='entradas'?'Entrada de '+v+' excluída.':col==='contas'?'Conta '+at.nome+' de '+nomeMes(at.mes)+' excluída.':col==='reservas'?'Reserva de '+v+' excluída.':'Transferência de '+v+' excluída.';
  /* v90: antes de excluir, guarda a linha vizinha (a seguinte, ou a anterior na última): depois, sem foco em lugar nenhum, ele vai para ela */
  const L=[...document.querySelectorAll('#app [data-dz-id]')].filter(e=>e.getClientRects().length),i=L.findIndex(e=>e.getAttribute('data-dz-id')===col+':'+x.id),
    viz=i<0?null:(L[i+1]||L[i-1]||null),vk=viz&&viz.getAttribute('data-dz-id');
  /* v89: vai a versão que a pessoa estava vendo (x): se o outro celular mudou o lançamento depois, não exclui e avisa, como no formulário */
  return apagarComDesfazer(col,[x],msg).then(()=>{setTimeout(()=>focoDepoisDeExcluir(vk),120);return true},e=>{if(e&&e.field&&e.message)toast(e.message);else if(!(e&&e.shown))console.error(e);return false})}
function focoDepoisDeExcluir(vk){const a=document.activeElement;if($('#dlg').open||a&&a!==document.body&&document.body.contains(a))return;
  const e=vk?[...document.querySelectorAll('#app [data-dz-id]')].find(z=>z.getAttribute('data-dz-id')===vk&&z.getClientRects().length):null;
  if(!e){voltarFoco({sel:'h1 .titulo',i:0});return}
  const b=/^(BUTTON|A)$/.test(e.tagName)?e:e.querySelector('button,a[href]')||e;if(b===e&&!/^(BUTTON|A)$/.test(e.tagName)&&!e.hasAttribute('tabindex'))e.setAttribute('tabindex','-1');try{b.focus({preventScroll:true})}catch(_){}}
/* as ações de uma linha ao deslizar: Repetir (gasto e entrada), Pagar (conta em aberto), Editar e Excluir */
function acoesDaLinha(col,x){const at=()=>rows(col).find(r=>r.id===x.id)||x;
  return[col==='gastos'?['Repetir','repetir','verde',()=>formGasto(null,at())]:col==='entradas'?['Repetir','repetir','verde',()=>formEntrada(null,at())]
      :col==='contas'&&!contaQuitada(x)&&!contaCredito(x)&&!contaFolha(x)?['Pagar','check','verde',()=>pagarConta(at())]:null,
    ['Editar','editar','azul',()=>{const r=at();if(col==='gastos')formGasto(r);else if(col==='entradas')formEntrada(r);else if(col==='contas')formConta(r);else if(col==='reservas')formReserva(r);else formTransf(r)}],
    ['Excluir','lixo','vermelho',()=>excluirRegistro(col,x)]]}
const deslizavel=(el,col,x)=>{if(typeof Deslizar==='undefined'||!x||!x.id)return el;el.setAttribute('data-dz-id',col+':'+x.id);return Deslizar.ligar(el,()=>acoesDaLinha(col,x))};
const btExcluir=(col,x)=>h('button',{type:'button',class:'btn danger txt-del vg-excluir',onclick(){$('#dlg').close();excluirRegistro(col,x)}},svgIco('lixo',18),'Excluir');
function verRegistro(col,x){
  if(col==='gastos'){verGasto(x);return}
  const dlg=$('#dlg'),por=x.lancadoPor?nomeDe(x.lancadoPor):'',L=[];let titulo='',rot='',valor=0,bts=[];
  const lin=(r,v)=>{if(v)L.push(h('div',{class:'vg-lin'},h('span',null,r),h('b',null,v)))};
  if(col==='entradas'){titulo=x.descricao||x.tipo||'Entrada';rot='Entrada';valor=cents(x.valor);
    lin('Data',dataBR(x.data));if(programado(x))lin('Situação','Programada: só entra no saldo em '+diaMes(x.data));lin('Tipo',x.tipo);lin(programado(x)?'Vai entrar em':'Entrou em',localNome(x.local));lin('Quem',x.quem);lin('Marcador',x.marcador);lin('Parte',x.marcador?x.parte:'');
    bts=[['Lançar de novo',()=>formEntrada(null,x),0],['Editar entrada',semFoco(()=>formEntrada(x)),1]]}
  else if(col==='contas'){const cr=contaCredito(x),fo=contaFolha(x),quit=contaQuitada(x);let st=null;try{st=situacaoConta(x)}catch(_){}
    titulo=x.nome||'Conta fixa';rot='Conta fixa de '+nomeMes(x.mes);valor=contaValor(x);
    const prog=contaProgramada(x);lin('Situação',cr?'No cartão de crédito':fo?'Descontada em folha':prog?'Programada: só sai do saldo em '+diaMes(x.dataPago):x.pago?'Paga':st&&st.txt?st.txt:'A pagar');
    lin('Vencimento',x.dia?'dia '+pad(x.dia):'');if(x.pago&&cents(x.planejado)!==valor)lin('Planejado',brl(cents(x.planejado)));
    lin(prog?'Pagamento em':'Paga em',x.pago&&x.dataPago?dataBR(x.dataPago):'');lin('Pagamento',x.forma?(x.forma+(cr&&x.cartao?' '+x.cartao:'')):'');
    if(cr)lin('Fatura',nomeMes(mesFaturaConta(x)));else if(x.pago)lin(prog?'Vai sair de':'Saiu de',localNome(x.local));
    if(parcConta(x)){const se=serieConta(x),cheia=se.length&&se[se.length-1].parcN===x.parcT&&se.every((c,i)=>c.parcN===se[0].parcN+i),
        fal=se.filter(c=>contaFolha(c)?c.mes>S.mesHoje:contaCredito(c)?!contaCobrada(c):!contaSaiu(c)),vf=sum(fal,contaValor);
      lin('Parcela',x.parcN+' de '+x.parcT+(cheia?(fal.length?' · faltam '+fal.length+' ('+brl(vf)+')':' · todas pagas'):''))}
    lin('Quem',quit?x.quem:'');lin('Repete até',x.ate?nomeMes(x.ate):'');lin('Marcador',x.marcador);lin('Parte',x.marcador?x.parte:'');
    bts=quit?[['Editar conta',semFoco(()=>formConta(x)),1]]:[['Editar conta',semFoco(()=>formConta(x)),0],['Pagar esta conta',()=>pagarConta(x),1]]}
  else if(col==='reservas'){const v=cents(x.valor),mt=x.metaId?rows('metas').find(z=>z.id===x.metaId):null;
    titulo=x.nome||'Reserva';rot=v<0?'Resgate (retirei)':'Aporte (guardei)';valor=Math.abs(v);
    const prog=programado(x);lin('Data',dataBR(x.data));if(prog)lin('Situação','Programada: só '+(v<0?'volta para':'sai d')+'o saldo em '+diaMes(x.data));lin('Tipo',x.tipo);lin('Meta',mt?mt.nome:'');lin(v<0?(prog?'Vai voltar para':'Voltou para'):(prog?'Vai sair de':'Saiu de'),localNome(x.local));lin('Quem',x.quem);
    bts=[['Editar reserva',semFoco(()=>formReserva(x)),1]]}
  else if(col==='movs'&&x.tipo==='transf'){titulo=x.descricao||'Transferência';rot='Transferência ou saque';valor=Math.abs(cents(x.valor));
    lin('Saiu de',localNome(x.de)||'?');lin('Foi para',localNome(x.para)||'?');lin('Data',dataBR(x.data));
    L.push(h('p',{class:'note'},'Transferência não conta como gasto nem como entrada.'));
    bts=[['Editar transferência',semFoco(()=>formTransf(x)),1]]}
  else{abrirRegistro(col,x,true);return}
  if(por&&por!==x.quem)lin('Lançado por',por);
  if(!dlg.open){const k=chaveFoco(document.activeElement);if(k)dlg.addEventListener('close',()=>setTimeout(()=>voltarFoco(k),80),{once:true})}
  const sec=bts.filter(b=>!b[2]),pri=bts.filter(b=>b[2]);
  dlg.replaceChildren(h('div',{class:'folha ver-gasto ver-'+col},
    h('div',{class:'form-top'},h('span',{class:'alca','aria-hidden':'true'}),h('h2',{id:'dlg-title'},titulo),h('button',{type:'button',class:'fechar','aria-label':'Fechar',onclick:()=>dlg.close()},svgIco('fechar',20))),
    h('div',{class:'vg-valor'},h('span',null,rot),h('b',{class:'num'},brl(valor))),
    h('div',{class:'vg-dados'},L.filter(e=>e.className==='vg-lin')),L.filter(e=>e.className!=='vg-lin'),
    h('div',{class:'actions acoes-form'},h('div',{class:'vg-sec'},sec.map(b=>h('button',{type:'button',class:'btn',onclick:b[1]},b[0])),btExcluir(col,x)),
      pri.map(b=>h('button',{type:'button',class:'btn primary salvar vg-editar',onclick:b[1]},b[0])))));
  mostraDlg(dlg);dlg.scrollTop=0;
}

/* regra automática que serve para uma descrição: a de texto mais comprido entre as que aparecem nela.
   {t: texto, c: categoria, f: forma de pagamento (opcional), k: cartão (opcional)} */
function regraDe(desc){const c=cfg(),n=norm(desc||'');if(!n)return null;
  return(c.regrasCat||[]).filter(r=>r&&r.t&&c.categorias.includes(r.c)&&n.includes(norm(r.t))).sort((a,b)=>norm(b.t).length-norm(a.t).length)[0]||null}
const regraPag=r=>r&&r.f?r.f+(r.k?' '+r.k:''):'';
/* criar ou trocar uma regra a partir de um gasto: o texto, a categoria e, se quiser, o pagamento; pode acertar os gastos já lançados */
function formRegra(x){const c=cfg(),pag=x.forma&&c.formas.includes(x.forma)?x.forma+(isCredito(x.forma)&&x.cartao&&c.cartoes.includes(x.cartao)?' '+x.cartao:''):'';
  /* os gastos já lançados com o texto, em todos os anos: os anos que ainda não estavam abertos começam a carregar agora */
  const faltaAnos=()=>typeof anosTodos==='function'?anosTodos().length>0:false;faltaAnos();
  const iguais=t=>{const n=norm(t||'');return n.replace(/[^a-z0-9]/g,'').length<3?[]:rows('gastos').filter(g=>g.descricao&&norm(g.descricao).includes(n))};
  openForm({title:'Regra automática',salvarTexto:'Salvar regra',values:{t:x.descricao||'',c:c.categorias.includes(x.categoria)?x.categoria:c.categorias[0],usarPag:false,todos:false},
    fields:[{name:'t',label:'Quando a descrição tiver',required:true,hint:'Pode ser só um pedaço do nome, como "caique". Vale para gasto novo e para a importação do extrato e da fatura.'},
      {name:'c',label:'A categoria será',type:'select',options:c.categorias},
      pag?{name:'usarPag',label:'E o pagamento será '+pag,type:'check'}:null,
      {name:'qtd',type:'info',text:v=>{const L=iguais(v.t),d=L.filter(g=>g.categoria!==v.c).length;return L.length?L.length+(L.length===1?' gasto já lançado tem':' gastos já lançados têm')+' esse texto'+(d?'; '+d+(d===1?' está':' estão')+' em outra categoria.':', todos nessa categoria.')+(faltaAnos()?' Ainda carregando os outros anos: a conta pode aumentar.':''):faltaAnos()?'Carregando os lançamentos dos outros anos…':''}},
      {name:'todos',label:'Trocar também a categoria dos gastos já lançados (todos os anos)',type:'check',showIf:v=>iguais(v.t).some(g=>g.categoria!==v.c)}].filter(Boolean),
    async onSave(v){const t=String(v.t||'').replace(/\s+/g,' ').trim().slice(0,40);
      if(norm(t).replace(/[^a-z0-9]/g,'').length<3)throw{field:1,message:'Escreva pelo menos 3 letras do nome.'};
      if(v.todos&&faltaAnos())throw{field:1,message:'Ainda carregando os lançamentos de todos os anos. Tente de novo em instantes.'};
      const atuais=(cfg().regrasCat||[]).filter(r=>r&&r.t);if(atuais.length>=200&&!atuais.some(r=>norm(r.t)===norm(t)))throw{field:1,message:'Limite de 200 regras. Apague alguma em Ajustes.'};
      const r={t,c:v.c};if(pag&&v.usarPag){r.f=x.forma;if(isCredito(x.forma)&&x.cartao&&c.cartoes.includes(x.cartao))r.k=x.cartao}
      const ok=await saveConfig(f=>Object.assign({},f,{regrasCat:(f.regrasCat||[]).filter(q=>q&&norm(q.t)!==norm(t)).concat([r])}));if(!ok)throw{field:1,message:'Não foi possível salvar a regra agora. Tente de novo.'};
      const n=v.todos?await trocaEmLote(()=>iguais(t).filter(g=>g.categoria!==v.c),g=>Object.assign({},g,{categoria:v.c})):0;
      toast('Regra salva: "'+t+'" vai para '+v.c+(regraPag(r)?', '+regraPag(r):'')+(n?'. '+n+(n===1?' gasto acertado.':' gastos acertados.'):'.'))}})}

/* renomear categoria: a lista, os gastos já lançados (todos os anos), as regras e o limite passam para o nome novo; Desfazer volta tudo */
/* retomável: se a internet caiu depois de gravar a lista e antes de trocar todos os gastos, chamar de novo termina a troca */
async function renomearCat(velho,novo){let jaFeito=false;
  const ok=await saveConfig(f=>{const base=f.categorias||[];
    if(!base.includes(velho)){const rn=f.renomes&&typeof f.renomes==='object'?f.renomes:{};if(base.includes(novo)&&rn[norm(velho)]===novo)jaFeito=true;return null}
    const o=Object.assign({},f.orcamentos||{});if(velho in o){o[novo]=o[velho];delete o[velho]}
    /* "pede itens da compra" continua como estava: a escolha da pessoa vai para o nome novo, e a de fábrica (que vem do nome)
       fica gravada quando o nome novo daria outra resposta ("Mercado" -> "Compras do mês") */
    const ci=Object.assign({},f.catItens||{}),meu=Object.prototype.hasOwnProperty.call(ci,velho),era=meu?!!ci[velho]:padraoItens(norm(velho));delete ci[velho];
    if(meu||padraoItens(norm(novo))!==era)ci[novo]=era;else delete ci[novo];
    /* renomes: o gasto salvo depois com o nome antigo (formulário aberto antes, aqui ou no outro celular) vai para o nome novo */
    const rn=Object.assign({},f.renomes&&typeof f.renomes==='object'?f.renomes:{});rn[norm(velho)]=novo;delete rn[norm(novo)];
    {const ks=Object.keys(rn);if(ks.length>100)for(const k of ks.slice(0,ks.length-100))delete rn[k]}
    return Object.assign({},f,{renomes:rn,catItens:ci,categorias:base.map(z=>z===velho?novo:z),catsV:Math.max(f.catsV||0,54),orcamentos:o,regrasCat:(f.regrasCat||[]).map(r=>r&&r.c===velho?Object.assign({},r,{c:novo}):r)},
      f.catsContas&&typeof f.catsContas==='object'?{catsContas:Object.fromEntries(Object.entries(f.catsContas).map(([k,z])=>[k,z===velho?novo:z]))}:{},
      /* v102: a categoria renomeada continua no mesmo grupo de gasto */
      Array.isArray(f.grupos)?{grupos:f.grupos.map(g=>g&&Array.isArray(g.cats)?Object.assign({},g,{cats:g.cats.map(z=>z===velho?novo:z)}):g),gruposVistas:(f.gruposVistas||[]).map(z=>z===velho?novo:z)}
      /* sem grupos gravados, o grupo vem do nome: se o nome novo daria outro grupo ("Padaria" -> "Pães do dia"), os grupos de agora ficam gravados com o nome novo */
      :Categoria.grupoPadraoDe(velho)!==Categoria.grupoPadraoDe(novo)?{grupos:Categoria.gruposPadrao(base).map(g=>({nome:g.nome,cats:g.cats.map(z=>z===velho?novo:z),base:g.base})),gruposVistas:base.map(z=>z===velho?novo:z)}:{})});
  if(!ok&&!jaFeito)throw{field:1,message:'Não foi possível salvar agora. Tente de novo.'};
  return trocaEmLote(()=>rows('gastos').filter(g=>g.categoria===velho),g=>Object.assign({},g,{categoria:novo}))}
/* renomeação que ficou pela metade (a internet caiu): gastos com um nome que saiu da lista e foi renomeado. {velho: [novo, quantos]}.
   Enquanto a separação automática não termina, os nomes antigos dela ficam com ela (ela mesma continua a troca) */
function renomesPendentes(c){const L=c.categorias||[],rn=c.renomes&&typeof c.renomes==='object'?c.renomes:{},out={},sep=precisaSeparar(c);
  for(const g of rows('gastos')){const k=g.categoria;if(!k||L.includes(k)||(sep&&(k===Categoria.PAD0||k===Categoria.RES0)))continue;const nv=rn[norm(k)];if(nv&&L.includes(nv)){if(!out[k])out[k]=[nv,0];out[k][1]++}}
  return out}
function cardRenomesPendentes(c){const P=renomesPendentes(c),ks=Object.keys(P);if(!ks.length)return null;
  return card('Renomear categoria pela metade',null,null,h('p',{class:'note',style:'margin-bottom:8px'},'A internet caiu no meio de uma troca de nome. '+ks.map(k=>P[k][1]+(P[k][1]===1?' gasto ainda está':' gastos ainda estão')+' em "'+k+'" (agora "'+P[k][0]+'")').join('; ')+'.'),
    h('div',{class:'card-pe'},h('button',{type:'button',class:'btn primary',async onclick(ev){const b=ev.currentTarget;b.disabled=true;
      try{if(typeof anosTodos==='function'&&anosTodos().length){toast('Ainda carregando os lançamentos de todos os anos. Tente de novo em instantes.');return}
        let n=0;for(const k of ks)n+=await renomearCat(k,P[k][0]);toast('Pronto: '+n+(n===1?' gasto acertado.':' gastos acertados.'))}
      catch(e){toast(e&&e.message||'Não foi possível terminar agora. Tente de novo.')}finally{b.disabled=false}}},'Terminar')))}
/* troca em lote que não apaga a mudança do outro celular: grava conferindo a versão; o que tinha mudado volta com a versão nova
   e a troca é feita de novo em cima dela (até 3 vezes). Devolve quantos foram trocados */
async function trocaEmLote(quais,troca){let feitos=0;
  for(let t=0;t<3;t++){const L=quais();if(!L.length)break;const r=await putManyConferido('gastos',L.map(troca));feitos+=r.feitos;if(!r.pulados)break}
  return feitos}
function formRenomearCat(velho){
  const faltaAnos=()=>typeof anosTodos==='function'?anosTodos().length>0:false;faltaAnos();
  const n=()=>rows('gastos').filter(g=>g.categoria===velho).length;
  openForm({title:'Renomear categoria',salvarTexto:'Renomear',values:{nome:velho},
    fields:[{name:'nome',label:'Novo nome',required:true},
      {name:'qtd',type:'info',text:()=>(n()?n()+(n()===1?' gasto já lançado passa':' gastos já lançados passam')+' para o nome novo, em todos os anos.':'Nenhum gasto lançado nesta categoria.')+' As regras e o limite desta categoria também mudam.'+(faltaAnos()?' Ainda carregando os outros anos…':'')}],
    async onSave(v){const novo=String(v.nome||'').replace(/\s+/g,' ').trim().slice(0,40);
      if(!novo)throw{field:1,message:'Escreva o nome novo.'};if(novo===velho)return;
      const ja=cfg().categorias.find(z=>z!==velho&&norm(z)===norm(novo));
      if(ja)throw{field:1,message:'Já existe a categoria "'+ja+'". Escolha outro nome.'};
      if(faltaAnos())throw{field:1,message:'Ainda carregando os lançamentos de todos os anos. Tente de novo em instantes.'};
      const q=await renomearCat(velho,novo);
      toastAcao('"'+velho+'" agora é "'+novo+'"'+(q?': '+q+(q===1?' gasto acertado.':' gastos acertados.'):'.'),
        [['Desfazer',()=>renomearCat(novo,velho).then(()=>toast('Voltou para "'+velho+'".'),()=>toast('Não foi possível desfazer agora.'))]])}})}

/* versão 54: "Padaria e lanches" e "Restaurante e delivery" viram Padaria, Restaurante e iFood e lanches. Os gastos antigos de delivery e lanche
   (iFood, lanchonete, hamburgueria… pela descrição ou pela loja da nota) vão para iFood e lanches; o resto segue o nome novo. Feito sozinho, sem botão,
   em todos os anos, quando os ajustes e os lançamentos de todos os anos já chegaram (separarSozinho, chamado pelo render).
   O que vai mudar fica anotado nos ajustes (config.separar) ANTES de mexer nos gastos: se a internet cair no meio, a próxima tentativa continua de onde
   parou. Cada etapa pode ser repetida sem estragar nada. Um Desfazer que ficou pela metade na versão 54 (etapa 'desfazendo') é separado de novo */
const IFOOD='iFood e lanches';
const textoLanche=g=>[g.descricao,g.nota&&g.nota.loja].filter(Boolean).join(' ');
const estadoSeparar=c=>{const sp=c.separar&&typeof c.separar==='object'?c.separar:null,L=c.categorias||[];
  if(sp&&(sp.etapa==='separando'||sp.etapa==='desfazendo'))return'separando';
  if(!sp&&(L.includes(Categoria.PAD0)||L.includes(Categoria.RES0)))return'novo';return''};
const precisaSeparar=c=>!!estadoSeparar(c);
const NOVO_DE={};NOVO_DE[Categoria.PAD0]='Padaria';NOVO_DE[Categoria.RES0]='Restaurante';
/* lista com iFood e lanches logo depois da padaria (ou do restaurante), sem trazer de volta outras que a pessoa tirou */
function comIfood(L){if(L.includes(IFOOD))return L;const r=L.slice();let i=-1;
  for(const k of['Padaria',Categoria.PAD0,'Restaurante',Categoria.RES0]){const j=r.indexOf(k);if(j>=0){i=j+1;break}}
  if(i<0){i=r.findIndex(z=>norm(z)==='outros');if(i<0)i=r.length}r.splice(i,0,IFOOD);return r}
const lanchesAntigos=()=>rows('gastos').filter(g=>(g.categoria===Categoria.PAD0||g.categoria===Categoria.RES0)&&Categoria.ehLanche(textoLanche(g)));
async function separarLanches(){const P0=Categoria.PAD0,R0=Categoria.RES0;let ja='';
  {const L=cfg().categorias;for(const v of[P0,R0]){const ex=L.includes(v)&&L.find(z=>norm(z)===norm(NOVO_DE[v]));if(ex)throw{field:1,message:'Já existe a categoria "'+ex+'". Renomeie "'+v+'" para outro nome em Ajustes, ou tire uma das duas.'}}}
  /* 1. anota o que vai mudar (ou continua o que ficou anotado), põe iFood e lanches na lista e passa as regras automáticas de lanche */
  const cand=lanchesAntigos();
  const ok=await saveConfig(f=>{const L=f.categorias||[],sp0=f.separar&&typeof f.separar==='object'?f.separar:null;
    if(!sp0&&!L.includes(P0)&&!L.includes(R0)){ja='feito';return null}
    if(sp0&&sp0.etapa!=='separando'&&sp0.etapa!=='desfazendo'){ja='feito';return null}
    const sp=sp0?Object.assign({},sp0,{etapa:'separando',lan:Object.assign({},sp0.lan),regras:(sp0.regras||[]).slice()}):{etapa:'separando',temP:L.includes(P0),temR:L.includes(R0),tinhaIfood:L.includes(IFOOD),lan:{},regras:[]};
    for(const g of cand)if(!(g.id in sp.lan))sp.lan[g.id]=g.categoria;
    const rg=(f.regrasCat||[]).map(r=>{if(r&&(r.c===P0||r.c===R0)&&Categoria.ehLanche(r.t)){if(!sp.regras.some(x=>x[0]===norm(r.t)))sp.regras=sp.regras.concat([[norm(r.t),r.c]]);return Object.assign({},r,{c:IFOOD})}return r});
    return Object.assign({},f,{categorias:comIfood(L),regrasCat:rg,separar:sp,catsV:Math.max(f.catsV||0,54)})},{quieto:true});
  if(ja==='feito')throw{field:1,message:'As categorias já foram separadas (talvez no outro celular).'};
  if(!ok)throw{field:1,message:'Não foi possível salvar agora. Tente de novo.'};
  const sp=cfg().separar;
  /* 2. os de lanche vão para iFood e lanches (com o nome antigo, ou com o novo se a renomeação já passou por eles) */
  const nL=await trocaEmLote(()=>rows('gastos').filter(g=>g.id in sp.lan&&(g.categoria===sp.lan[g.id]||g.categoria===NOVO_DE[sp.lan[g.id]])),g=>Object.assign({},g,{categoria:IFOOD}));
  /* 3. os nomes antigos viram os novos (lista, gastos, limite, regras) */
  const nP=sp.temP?await renomearSePreciso(P0,'Padaria'):0,nR=sp.temR?await renomearSePreciso(R0,'Restaurante'):0;
  /* 4. pronto: fica a anotação para o Desfazer */
  await saveConfig(f=>f.separar&&f.separar.etapa==='separando'?Object.assign({},f,{separar:Object.assign({},f.separar,{etapa:'feito'})}):null,{quieto:true});
  return{nL:Object.keys(sp.lan).length?rows('gastos').filter(g=>g.id in sp.lan&&g.categoria===IFOOD).length:nL,nP,nR}}
/* renomeia, ou termina a renomeação que ficou pela metade (lista já trocada, gastos ainda não); sem nada a fazer, 0 */
function renomearSePreciso(velho,novo){const c=cfg(),L=c.categorias||[],rn=c.renomes&&typeof c.renomes==='object'?c.renomes:{};
  return L.includes(velho)||(L.includes(novo)&&rn[norm(velho)]===novo)?renomearCat(velho,novo):Promise.resolve(0)}
/* separa sozinho: só no banco de verdade, com os ajustes e todos os anos carregados, uma vez por vez (o render chama a cada desenho).
   Internet caiu: tenta de novo depois (15 s, 30 s… até 5 min). O outro celular já separou, ou já existe "Padaria"/"Restaurante" com o nome
   novo: para nesta abertura (no caso do nome repetido, avisa uma vez o que fazer) */
function separarSozinho(){const st=separarSozinho;
  if(st.rodando||st.parou||Date.now()<(st.depois||0)||S.mode!=='cloud'||S.naoMembro||typeof Categoria!=='object')return;
  if(faltando(['config']).length)return;const c=cfg();if(!precisaSeparar(c))return;
  if(typeof anosTodos==='function'&&anosTodos().length)return;
  st.rodando=true;
  separarLanches().then(r=>{st.falhas=0;st.parou=true;
      toast('Categorias separadas: Padaria, Restaurante e '+IFOOD+(r.nL?' ('+r.nL+(r.nL===1?' gasto foi':' gastos foram')+' para '+IFOOD+')':'')+'.')},
    e=>{if(e&&e.field){st.parou=true;if(!/já foram separadas/.test(e.message||''))toast(e.message)}
      else{st.falhas=(st.falhas||0)+1;const ms=Math.min(300000,15000*st.falhas);st.depois=Date.now()+ms;setTimeout(()=>render(),ms+50)}})
    .then(()=>{st.rodando=false;render()})}

/* lançamento programado: com data depois de hoje, só mexe no saldo do local no dia marcado */
const programado=x=>!!(x&&x.data&&x.data>hoje());
/* gasto ou reserva do mês de hoje com data depois de hoje (fora do cartão, que sai pela fatura): só vira saída na data */
const saiDepois=x=>!!x&&x.mes===S.mesHoje&&programado(x)&&!isCredito(x.forma);
/* conta que já é saída: paga (no cartão, já cobrada); a paga com data depois de hoje no mês de hoje fica programada */
/* conta do mês de hoje paga com data depois de hoje: programada, só entra nas saídas na data (em outro mês o mês é visto inteiro, como no saldo) */
const contaProgMes=c=>!!c&&c.mes===S.mesHoje&&contaProgramada(c);
const contaSaiu=c=>contaQuitada(c)&&contaCobrada(c)&&!contaProgMes(c);
/* entrada "a receber": do mês de hoje com data depois de hoje. Fora dos totais do mês até o dia (mês passado ou futuro é visto inteiro, como no saldo) */
const entradaAReceber=e=>!!e&&e.mes===S.mesHoje&&programado(e);
const chipProg=x=>programado(x)?chip('programado para '+diaMes(x.data),'late'):null;

/* troca o rótulo (e o exemplo) de um campo do formulário aberto: os formulários se adaptam ao que a pessoa escolheu */
function rotuloCampo(nome,rotulo,exemplo){const lb=document.querySelector('#dlg label[for="f-'+nome+'"]'),el=document.getElementById('f-'+nome);if(lb)lb.textContent=rotulo;if(el&&exemplo!=null&&'placeholder' in el)el.placeholder=exemplo}
/* o que escrever na descrição de uma entrada, conforme o tipo */
const perfilEntrada=tipo=>{const n=norm(tipo||'');return /salario|adiantamento|13|decimo|ferias|bonus|pro.?labore/.test(n)?['De onde vem','Ex.: nome da empresa']:/beneficio|auxilio|vale/.test(n)?['Qual benefício','Ex.: vale-alimentação']
  :/rendimento|juros|dividendo|aluguel/.test(n)?['De onde vem','Ex.: poupança, CDB, aluguel']:['O que foi','Ex.: venda, reembolso, presente']};

/* ---------- o formulário do gasto muda conforme a categoria ----------
   Compra de produtos (mercado, farmácia, roupas…) pede os itens e a nota; serviço (Uber, restaurante, plano de saúde…) não mostra essa parte.
   A pessoa pode trocar categoria por categoria em Ajustes (config.catItens); o que ela não mexeu segue esta lista pelo nome. */
const RE_COM_ITENS=/mercado|supermerc|atacad|mercearia|padaria|farmac|drogar|feira|hortifruti|acougue|vestuario|calcado|roupa|casa e manut|moveis|eletrodom|eletronic|compras online|\bpets?\b|presente|material|papelaria|beleza|cuidados pessoais|filhos|bebe\b|construc|ferrament|limpeza|higiene|bebidas|suplement|\botica|brinquedo|livros|cama, mesa|utensilio|joias|artigos esport|pecas e acess|festas/;
/* v98: combustível também pede itens por padrão (litros e preço por litro); a regra de comércio continua só pela lista acima */
const padraoItens=n=>RE_COM_ITENS.test(n)||/combust|biciclet|\bbike\b/.test(n);
const pedeItens=cat=>{const o=cfg().catItens||{};return Object.prototype.hasOwnProperty.call(o,cat)?!!o[cat]:padraoItens(norm(cat||''))};
/* o que escrever na descrição, conforme a categoria: [quando, rótulo, exemplo] */
const PERFIS_DESC=[[/uber|taxi|apps? de transporte/,'Trajeto ou motivo','Ex.: casa ao trabalho'],[/transporte publico|onibus|metro\b|passagem/,'Trajeto ou motivo','Ex.: recarga do cartão'],
  [/combust|gasolina|etanol|\bposto\b/,'Posto','Ex.: Posto da esquina'],[/estacionamento|pedagio/,'Onde foi','Ex.: shopping'],[/biciclet|\bbike\b/,'Oficina ou loja','Ex.: revisão na oficina, loja de peças'],[/manutencao do carro|oficina|mecanic/,'Oficina ou serviço','Ex.: troca de óleo'],
  [/ifood|lanche|delivery/,'Onde foi','Ex.: iFood, lanchonete, pastelaria'],[/restaurante|\bbar\b|bares|pizzar|sorvet|doces/,'Onde foi','Ex.: nome do lugar'],
  [/internet|tv a cabo|celular|telefone|energia|agua e esgoto|gas de cozinha/,'Qual empresa','Ex.: Vivo, Enel, Ultragaz'],[/aluguel|condominio/,'Qual','Ex.: aluguel de janeiro'],
  [/diarista|domestic/,'Serviço','Ex.: faxina da semana'],[/transporte escolar/,'Quem leva','Ex.: van da escola'],[/mesada/,'Para quem','Ex.: mesada da semana'],
  [/veterinario/,'Clínica ou serviço','Ex.: vacina do cachorro'],[/terapia|psicolog/,'Profissional','Ex.: sessão de terapia'],
  [/ipva|licenciamento|multa|documento|cartorio|seguro do carro/,'Qual','Ex.: IPVA 2027, multa, reconhecer firma'],[/passeio|parque|jogos/,'O que foi','Ex.: parque, jogo novo'],[/saude|medic|consulta|exame|dentista|plano/,'Médico, clínica ou plano','Ex.: consulta com dentista'],
  [/faculdade|curso|escola|educa/,'Curso ou escola','Ex.: mensalidade'],[/assinatura|streaming|academia|\besporte|\bseguro/,'Qual serviço','Ex.: Netflix'],[/doac|dizimo|oferta/,'Para quem','Ex.: igreja'],
  [/imposto|taxa|tarifa|divida|emprestimo|juros/,'Qual','Ex.: IPVA, parcela do empréstimo'],[/viage|ferias|lazer/,'O que foi','Ex.: cinema, hotel, passagem']];
const perfilDesc=cat=>{const n=norm(cat||'');if(pedeItens(cat)&&!/combust|biciclet|\bbike\b/.test(n))return['Onde comprou','Ex.: nome do mercado ou da loja'];const p=PERFIS_DESC.find(x=>x[0].test(n));return p?[p[1],p[2]]:['Descrição','']};

/* tocar num gasto abre primeiro a compra para ver: valor, dados e os itens que formam esse valor. Editar é um botão aqui dentro */
function verGasto(x){
  const dlg=$('#dlg'),cr=isCredito(x.forma),parc=!!x.grupo&&x.parcelas>1,irm=x.grupo?rows('gastos').filter(g=>g.grupo===x.grupo):[],
    temIt=g=>Array.isArray(g.itens)&&g.itens.length>0,dono=temIt(x)?x:irm.find(temIt)||null,
    itens=dono?dono.itens.filter(i=>i&&typeof i==='object'):[],nota=dono&&dono.nota||(x.nota&&typeof x.nota==='object'?x.nota:null),
    inteira=!x.grupo||irm.length===x.parcelas,total=x.grupo?sum(irm,g=>cents(g.valor)):cents(x.valor),soma=sum(itens,i=>cents(i.total)),dif=total-soma;
  if(!dlg.open){const k=chaveFoco(document.activeElement);if(k)dlg.addEventListener('close',()=>setTimeout(()=>voltarFoco(k),80),{once:true})}
  const fq=n=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:3,useGrouping:false});
  const lin=(r,v)=>v?h('div',{class:'vg-lin'},h('span',null,r),h('b',null,v)):null;
  /* v98: a medida pelo rótulo curto ("KGS" e "QUILO" aparecem como kg), mesmo antes de o nota.js carregar; grama e mililitro mostram o preço do quilo e do litro */
  const rotUn=u=>{if(typeof Nota!=='undefined'&&Nota.rotuloUn)return Nota.rotuloUn(u);const t=norm(String(u||'UN')).replace(/[^a-z0-9]/g,'');return/^(kg|kgs|k|kilos?|quilos?)$/.test(t)?'kg':/^(g|gr|grs|gramas?)$/.test(t)?'g':/^(l|lt|lts|litros?)$/.test(t)?'L':/^(m|mt|mts|metros?)$/.test(t)?'m':/^(un|und|unid|unidades?|u)$/.test(t)?'un':t||'un'};
  const qtd=i=>{const r=rotUn(i.un);if((r==='g'||r==='ml')&&(i.qtd||1)!==1&&i.total>0)return fq(i.qtd)+' '+r+' × '+brl(cents(i.total/i.qtd*1000))+(r==='g'?' o kg':' o L');return qtd0(i)};
  const qtd0=i=>fq(i.qtd||1)+' '+rotUn(i.un)+(i.porEmb>1?' com '+i.porEmb:'')+((i.qtd||1)!==1&&i.unit?' × '+brl(cents(i.unit)):'');
  const editar=(alvo,foco)=>()=>formGasto(alvo,null,foco?{foco:'itens'}:null);
  const por=x.lancadoPor?nomeDe(x.lancadoPor):'';
  dlg.replaceChildren(h('div',{class:'folha ver-gasto'},
    h('div',{class:'form-top'},h('span',{class:'alca','aria-hidden':'true'}),h('h2',{id:'dlg-title'},x.descricao||x.categoria||'Gasto'),h('button',{type:'button',class:'fechar','aria-label':'Fechar',onclick:()=>dlg.close()},svgIco('fechar',20))),
    h('div',{class:'vg-valor'},h('span',null,parc?'Parcela '+x.parcela+' de '+x.parcelas:'Valor do gasto'),h('b',{class:'num'},brl(cents(x.valor))),
      parc&&inteira?h('small',{class:'num'},'compra de '+brl(total)+' no total'):null),
    h('div',{class:'vg-dados'},lin('Data',dataBR(x.data)),!cr&&programado(x)?lin('Situação','Programado: só sai do saldo em '+diaMes(x.data)):null,lin('Categoria',x.categoria),lin('Pagamento',(x.forma||'')+(x.cartao?' '+x.cartao:'')),
      cr?lin('Fatura',nomeMes(x.mes)):lin('Saiu de',localNome(x.local)),lin('Quem',x.quem),lin('Marcador',x.marcador),x.marcador?lin('Parte',x.parte):null,x.essencial?lin('Tipo','Gasto essencial'):null,
      por&&por!==x.quem?lin('Lançado por',por):null,nota&&(nota.loja||nota.chave)?lin('Nota fiscal',[nota.loja||'',(()=>{const c=nota.chave&&typeof Nota==='object'&&Nota.lerChave(nota.chave);return c&&c.numero?'nº '+c.numero:''})(),!itens.length&&nota.total>0?'total '+brl(cents(nota.total)):''].filter(Boolean).join(' · ')||'guardada'):null),
    !itens.length&&!pedeItens(x.categoria)&&!x.notaPend&&!nota?null:h('section',{class:'vg-itens','aria-label':'Itens da compra'},
      h('div',{class:'itens-cab'},h('span',{class:'lbl'},!itens.length&&nota?'Nota fiscal':'Itens da compra'),itens.length?h('span',{class:'num vg-soma'},itens.length+(itens.length===1?' item · ':' itens · ')+brl(soma)):null),
      itens.length?[h('div',{class:'itens-ler',role:'list'},itens.map(i=>h('div',{class:'item-ler',role:'listitem'},
          h('span',{class:'il-n'},h('span',null,i.nome||'(sem nome)'),h('small',{class:'num'},(i.produto&&norm(i.produto)!==norm(i.nome||'')?i.produto+' · ':'')+qtd(i))),h('b',{class:'num'},brl(cents(i.total)))))),
        inteira&&dif>0?h('p',{class:'note vg-dif'},'Os itens somam '+brl(soma)+': faltam '+brl(dif)+' para fechar o valor '+(x.grupo?'da compra':'do gasto')+' (item que não foi lançado?).')
          :inteira&&dif<0?h('p',{class:'note vg-dif'},'Os itens somam '+brl(soma)+': '+brl(-dif)+' a mais que o valor '+(x.grupo?'da compra':'do gasto')+' (desconto?).')
          :inteira?h('p',{class:'note vg-dif pos'},'A soma dos itens fecha com o valor '+(x.grupo?'da compra':'do gasto')+'.'):null,
        dono!==x?h('p',{class:'note'},'Itens da compra inteira, guardados na 1ª parcela.'):null]
        :nota?[h('p',{class:'note'},'Este gasto guarda só a nota fiscal, sem os itens.'),typeof urlNotaPend==='function'&&urlNotaPend(dono||x,true)?h('a',{class:'btn small vg-nota-abrir',href:urlNotaPend(dono||x,true),target:'_blank',rel:'noopener noreferrer'},'Abrir a nota na Fazenda'):null]
        :x.notaPend&&typeof urlNotaPend==='function'&&urlNotaPend(x)?[h('p',{class:'note'},'A nota foi lida pelo QR code, mas a Fazenda ainda não tinha os itens (a loja envia depois). Tente de novo: se abrir, copie o texto e use "Colar nota" em Adicionar itens.'),
            h('a',{class:'btn small vg-nota-pend',href:urlNotaPend(x),target:'_blank',rel:'noopener noreferrer'},'Tentar abrir a nota na Fazenda')]
        :h('p',{class:'note'},'Esta compra ainda não tem itens. Adicione para saber o que formou esse valor e comparar preços.')),
    h('div',{class:'actions acoes-form'},
      h('div',{class:'vg-sec'},typeof campoItens==='function'&&(itens.length||pedeItens(x.categoria)||x.notaPend||nota)?h('button',{type:'button',class:'btn',onclick:editar(dono||(x.grupo&&irm.find(g=>g.parcela===1))||x,true)},itens.length?'Editar itens':nota?'Nota e itens':'Adicionar itens'):null,
        h('button',{type:'button',class:'btn',onclick:()=>formGasto(null,x)},'Lançar de novo'),
        x.descricao?h('button',{type:'button',class:'btn',onclick:()=>formRegra(x)},'Criar regra'):null,btExcluir('gastos',x)),
      h('button',{type:'button',class:'btn primary salvar vg-editar',onclick:editar(x)},'Editar gasto'))));
  mostraDlg(dlg);dlg.scrollTop=0;
}

function formGasto(it,modelo,op){
  const c=cfg(),cred=v=>isCredito(v.forma),regra=v=>deslocFatura(v.forma,v.cartao,v.data);
  /* categorias mais usadas nos últimos 4 meses viram botões (completa com a ordem dos Ajustes) */
  const destaques=(()=>{const lim=addDias(hoje(),-120),n={};for(const x of rows('gastos'))if(x.data>=lim&&c.categorias.includes(x.categoria)&&!(nParc(x)>1))n[x.categoria]=(n[x.categoria]||0)+1;
    const top=Object.keys(n).sort((a,b)=>n[b]-n[a]);for(const k of c.categorias)if(top.length<4&&!top.includes(k))top.push(k);return top.slice(0,4)})();
  const base0={categoria:destaques[0]||c.categorias[0],forma:c.formas[0],data:dataDefault(),quem:quemDefault(),parcelas:1,essencial:false,local:localDefault(),naViagem:true};
  /* viagem em curso na data do gasto novo: vem marcado com o nome dela (dá para desmarcar); itens da compra no gasto avulso ou na 1ª parcela */
  const comExtras=typeof campoItens==='function',viagemNa=v=>!it&&comExtras&&!v.marcador?viagemDaDataApp(v.data):null,comItens=comExtras&&(!it||!it.grupo||it.parcela===1),
    p1=comExtras&&it&&it.grupo&&it.parcela>1?rows('gastos').find(x=>x.grupo===it.grupo&&x.parcela===1&&Array.isArray(x.itens)&&x.itens.length):null;
  /* forma e cartão: os últimos que essa pessoa usou neste aparelho */
  {const u=ultGasto(base0.quem);if(u&&c.formas.includes(u.forma)){base0.forma=u.forma;if(c.cartoes.includes(u.cartao))base0.cartao=u.cartao}}
  /* modelo: um gasto frequente; repete tudo menos a data (hoje) e as parcelas */
  if(modelo)Object.assign(base0,{descricao:modelo.descricao,categoria:modelo.categoria,forma:modelo.forma,cartao:modelo.cartao||'',essencial:!!modelo.essencial,
    quem:quemDefault()},modelo.parcelas?{}:{valor:modelo.valor});
  /* op.base: só troca o ponto de partida (ex.: abrir já no crédito de um cartão) */
  if(!it&&op&&op.base)Object.assign(base0,op.base);
  const textoFatura=v=>{
    if(!cred(v)||(it&&it.grupo))return'';const r=regra(v);
    if(r==null)return it?'':'Dica: cadastre em Ajustes o dia em que a fatura'+(v.cartao?' do '+v.cartao:'')+' fecha e vence, e o app escolhe a fatura sozinho.';
    /* na edição o mês só muda se a data, o cartão ou a forma mudarem */
    if(it&&v.data===it.data&&(v.cartao||'')===(it.cartao||'')&&isCredito(it.forma))return'';
    const n=it?1:Math.min(Math.max(v.parcelas||1,1),48),vc=diaVencCartao(v.cartao);
    return(v.cartao||'O cartão')+' fecha dia '+diaFechamento(v.cartao)+(vc?' e vence dia '+vc:'')+': '+(n>1?'a 1ª parcela':'esta compra')+' entra na fatura '+(vc?'que vence em ':'de ')+nomeMes(addMes(v.data.slice(0,7),r))+'.'};
  if(!it&&locais().length&&!isCredito(base0.forma))base0.local=localDaForma(base0.forma,base0.quem,base0.local,S.mes);
  let mexeuLocal=false,mexeuCat=false,mexeuPag=false,aplicando=false,regraTxt='',forcarItens=!!(op&&op.foco==='itens');
  /* a parte de itens aparece se a categoria pede, se a pessoa pediu ("Detalhar itens") ou se já há itens ou texto digitado ali */
  const mostraItens=v=>forcarItens||pedeItens(v.categoria)||!!(it&&(it.notaPend||it.nota))||!!(v.itens&&(v.itens.n>0||v.itens.pend||v.itens.nota));
  /* rótulo e exemplo da descrição conforme a categoria */
  const ajustaDesc=cat=>{const[r,ex]=perfilDesc(cat);rotuloCampo('descricao',r+' (opcional)',ex)};
  /* botão que aparece no lugar dos itens quando a categoria não pede: a opção continua a um toque */
  const campoPedirItens=(val,api)=>{const abre=nota=>{forcarItens=true;const w=api.ctl.itens&&api.ctl.itens.wrap;if(w&&w.modoNota)w.modoNota(nota);aplicando=true;try{api.ctl.categoria.el.dispatchEvent(new Event('change'))}finally{aplicando=false}return w};
    /* dois caminhos: só ler a nota (guarda a nota, sem itens) ou detalhar item por item */
    const btNota=h('button',{type:'button',class:'btn small ghost pedir-nota',onclick(){const w=abre(true);if(w){try{w.scrollIntoView({block:'center'})}catch(_){}}}},h('span',{class:'nb-i','aria-hidden':'true'},svgIco('recibo',18)),'Ler a nota fiscal'),
      bt=h('button',{type:'button',class:'btn small ghost pedir-itens',onclick(){abre(false);
      const e=document.querySelector('#dlg .it-novo-nome');if(e){try{e.scrollIntoView({block:'center'})}catch(_){}e.focus()}}},h('span',{class:'nb-i','aria-hidden':'true'},svgIco('lista',18)),'Detalhar os itens desta compra'),wrap=h('div',{class:'fld pedir-itens-fld'},btNota,bt);
    return{wrap,el:bt,get:()=>null,atualizar(){}}};
  /* gasto novo: ao escrever a descrição, a regra dos Ajustes escolhe a categoria (e o pagamento, se a regra tiver); sem regra, a categoria da última vez
     que essa descrição foi lançada. Nunca troca o que a pessoa já escolheu à mão */
  const aplicarRegra=(ctl,vals)=>{const d=vals().descricao||'',r=regraDe(d);regraTxt='';
    const por=(nome,valor)=>{const el=ctl[nome]&&ctl[nome].el;if(!el||el.value===valor||![...el.options].some(o=>o.value===valor))return false;aplicando=true;try{el.value=valor;el.dispatchEvent(new Event('change'))}finally{aplicando=false}return true};
    if(r){const fez=[];if(!mexeuCat){por('categoria',r.c);fez.push(r.c)}
      if(r.f&&!mexeuPag&&c.formas.includes(r.f)){por('forma',r.f);if(isCredito(r.f)&&r.k&&c.cartoes.includes(r.k))por('cartao',r.k);fez.push(regraPag(r))}
      if(fez.length)regraTxt='Regra "'+r.t+'": '+fez.join(' · ');return}
    if(mexeuCat||!norm(d))return;const ult=rows('gastos').filter(g=>g.descricao&&norm(g.descricao)===norm(d)&&c.categorias.includes(g.categoria)).sort((a,b)=>(b.criado||0)-(a.criado||0))[0];
    if(ult){por('categoria',ult.categoria);regraTxt='Categoria da última vez que você lançou "'+ult.descricao+'": '+ult.categoria}};
  /* categoria descoberta pela nota: só entra sozinha em gasto novo, quando a pessoa não escolheu outra e nenhuma regra dela já decidiu */
  const extraNota={podeCat:()=>!it&&!mexeuCat&&!regraTxt,porCat(ctl,k){const el=ctl.categoria&&ctl.categoria.el;if(!el||![...el.options].some(o=>o.value===k))return false;aplicando=true;try{el.value=k;el.dispatchEvent(new Event('change'))}finally{aplicando=false}return true}};
  const rap=!it&&!modelo?frequentes():[];
  openForm({title:it?'Editar gasto':'Novo gasto de '+nomeMes(S.mes),focus:it?null:'valor',semFoco:!!it,maisAberto:!!it,
    /* gasto novo: trocar a forma leva o local junto (vale, dinheiro), a não ser que a pessoa já tenha escolhido o local à mão */
    aoMudar(nome,ctl,vals){if(!aplicando){if(nome==='categoria')mexeuCat=true;if(nome==='forma'||nome==='cartao')mexeuPag=true}
      if(nome==='categoria')ajustaDesc(vals().categoria);
      if(nome==='descricao'&&!it&&!aplicando)aplicarRegra(ctl,vals);
      if(nome==='local')mexeuLocal=true;else if(nome==='forma'&&!it&&!mexeuLocal&&ctl.local){const v=vals();if(!isCredito(v.forma))ctl.local.el.value=localDaForma(v.forma,v.quem,ctl.local.el.value,S.mes)}},
    maisResumo:v=>[dataResumo(v.data),v.quem?'de '+v.quem:'',cred(v)&&!it&&(v.parcelas||1)>1?v.parcelas+' parcelas':'',v.essencial?'essencial':'',v.marcador?v.marcador+(v.parte?' · '+v.parte:''):''].filter(Boolean).join(' · '),
    salvarTexto:it?'Salvar alterações':'Salvar gasto',
    rapido:it?null:{tipo:'gasto',detalhes:forcarItens,podeSugerir:()=>!modelo&&!(op&&op.base&&op.base.categoria)&&extraNota.podeCat(),
      sugere:(valor,quem)=>Lancar.sugerir(rows('gastos'),{valor,quem,hoje:hoje(),categorias:c.categorias}),por:k=>extraNota.porCat({categoria:{el:document.getElementById('f-categoria')}},k)},
    top:rap.length?h('div',{class:'rapidos no-form'},h('span',{class:'note'},'Repetir:'),rap.map(x=>h('button',{class:'chip-btn',type:'button',title:x.categoria+' · '+x.forma+(x.cartao?' '+x.cartao:''),onclick:()=>formGasto(null,x,op)},rotFreq(x,rap)))):null,
    values:it?Object.assign({},it,{local:localValido(it.local)||(isCredito(it.forma)?localDefault():'')}):base0,
    fields:[{name:'valor',label:it?'Valor':'Valor total',type:'money',required:true,grande:true},
      {name:'categoria',label:'Categoria',type:'cats',options:c.categorias,destaques},
      /* itens da compra logo abaixo da categoria, só quando ela pede (mercado, farmácia…): escolher a categoria não empurra o que está acima do dedo.
         Nas outras parcelas de uma compra com itens, só para ler */
      {name:'forma',label:'Forma de pagamento',type:'select',options:c.formas,seg:true},
      {name:'cartao',label:'Cartão',type:'select',options:[['','Sem cartão definido']].concat(c.cartoes.map(x=>[x,x])),showIf:v=>cred(v)&&c.cartoes.length>0}]
      .concat(localCampo('De onde saiu o dinheiro',{showIf:v=>!cred(v),seg:true}),
      /* itens depois de como e de onde saiu o dinheiro: o essencial (valor, categoria, forma, local) fica junto no alto */
      comItens?[{name:'itens',type:'custom',it:it||null,dataInicial:base0.data,extra:extraNota,render:campoItens,showIf:mostraItens},{name:'pedirItens',type:'custom',render:campoPedirItens,showIf:v=>!mostraItens(v)}]:p1?[{name:'itens',type:'custom',it:p1,soLer:p1.itens,render:campoItens}]:[],[
      {name:'descricao',label:'Descrição (opcional)'},
      {name:'regraTxt',type:'info',text:()=>it?'':regraTxt},
      {name:'viagemTxt',type:'info',text:v=>{const t=viagemNa(v);return t?'Viagem: '+t.nome+' ('+periodoViagem(t)+')':''}},
      {name:'naViagem',label:'Faz parte da viagem',type:'check',showIf:v=>!!viagemNa(v)},
      {name:'fatura',type:'info',text:textoFatura},
      {name:'progTxt',type:'info',text:v=>!cred(v)&&v.data&&v.data>hoje()?'Data futura: o valor só sai do saldo em '+diaMes(v.data)+'. Até lá aparece como programado.':''},
      {name:'data',label:'Data da compra',type:'date',required:true,half:true,mais:true},Object.assign(quemField(),{mais:true}),
      {name:'parcelas',label:'Número de parcelas',type:'number',hint:'Cada parcela entra em um mês, a partir do mês escolhido.',showIf:v=>cred(v)&&!it,mais:true},
      {name:'proximo',label:'Primeira parcela na fatura do mês seguinte',type:'check',showIf:v=>cred(v)&&!it&&regra(v)==null,mais:true},
      {name:'essencial',label:'Gasto essencial',type:'check',mais:true},
      {name:'marcador',label:'Marcador (opcional)',max:30,lista:nomesMarcadores(),atalhos:true,hint:'Junta gastos de categorias e meses diferentes: "Viagem a Natal", "Reforma".',mais:true},
      campoParte(v=>{if(v.marcador)return v.marcador;const t=v.naViagem?viagemNa(v):null;return t?t.nome:''})]
),
    async onSave(v){{const t=v.naViagem?viagemNa(v):null;delete v.naViagem;if(t)v.marcador=t.nome}
      const iv=comItens?prepararItens(v,it):null;delete v.itens;delete v.pedirItens;
      lsSet(quemKey(),v.quem);v.descricao=v.descricao||'';v.marcador=marcadorLimpo(v.marcador);pareParte(v);if(!it)lsSet(ultKey(v.quem),JSON.stringify({forma:v.forma,cartao:isCredito(v.forma)?v.cartao||'':''}));
      const credito=isCredito(v.forma);if(!credito)v.cartao='';
      if(it&&it.grupo&&!credito&&isCredito(it.forma))throw{field:1,message:'Compra parcelada fica no crédito: as parcelas seguem as faturas do cartão. Para pagar de outro jeito, exclua as parcelas e lance de novo.'};
      /* no crédito o dinheiro só sai do local quando a fatura é paga */
      if(credito){if(locais().length)v.local=''}else{exigirLocalAtivo(v.local,it&&it.grupo?it.mes:mesDaData(v.data,it?it.mes:S.mes),!!it&&(it.local||'')===(v.local||'')&&it.data===v.data&&!isCredito(it.forma));localLembrar(v.local)}
      if(it){const o=Object.assign({},it,v);delete o.proximo;if(!o.marcador){delete o.marcador;delete o.parcN;delete o.parcT}fimParte(o);if(it.parcelas)o.parcelas=it.parcelas;else delete o.parcelas;
        /* parcela fica no mês dela; gasto avulso só muda de mês se a data (ou crédito/não crédito) mudar,
           e o crédito lançado na fatura do mês seguinte continua um mês depois da data */
        let mes=it.mes;
        /* importado da fatura: o mês veio do arquivo do banco; só muda se a data de uma compra à vista mudar ou se deixar de ser crédito */
        const daFatura=!!it.importado&&isCredito(it.forma)&&credito&&(v.data===it.data||!!parcelaNaDesc(it.descricao||'',it.data));
        if(!it.grupo&&!daFatura&&(v.data!==it.data||credito!==isCredito(it.forma)||(credito&&(v.cartao||'')!==(it.cartao||'')))){
          const r=regra(v);
          /* "fatura do mês seguinte" só é herdada se o cartão de antes também não tinha fechamento (aí era escolha da pessoa); com fechamento,
             o mês seguinte vinha da regra daquele cartão e não vale para o novo (Nubank fecha dia 5 → Itaú sem fechamento: fatura do mês) */
          const herda=isCredito(it.forma)&&deslocFatura(it.forma,it.cartao,it.data)==null;
          const off=!credito?0:r!=null?r:herda?(it.desloc!=null?it.desloc:(it.data&&it.mes===addMes(it.data.slice(0,7),1)?1:0)):0;
          mes=addMes(mesDaData(v.data,it.mes),off);if(off)o.desloc=off;else delete o.desloc}
        if(iv)aplicarItens(o,iv);
        /* data, forma e cartão são da compra, iguais em todas as parcelas: mudar numa muda nas outras. No crédito, o mês de cada parcela
           é refeito como no lançamento (mês da data + parcela − 1 + fatura seguinte do cartão), para seguir a fatura do banco.
           As parcelas podem estar em outros anos (os de antes e os de depois): precisam estar carregadas */
        let irm=[],mesesNovos=null;const mudouF=v.forma!==it.forma||(v.cartao||'')!==(it.cartao||''),ck=t=>norm(String(t==null?'':t).replace(/\s+/g,' ').trim()),mudouM=ck(o.marcador)!==ck(it.marcador)||ck(o.marcador&&o.parte)!==ck(it.marcador&&it.parte);
        if(it.grupo&&(mudouF||v.data!==it.data)){const np=nParc(it)||1,tot=Math.max(Number(it.parcelas)||np,np);
          const offAnt=isCredito(it.forma)&&it.data&&deslocFatura(it.forma,it.cartao,it.data)==null?Math.max(0,mesesEntre(mesDaData(it.data,it.mes),it.mes)-(np-1)):0,r=credito?regra(v):null;
          const off=!credito?0:r!=null?r:offAnt;
          const mesDe=pc=>credito?addMes(mesDaData(v.data,it.mes),pc-1+off):null;
          const ys=new Set();for(let y=anoDe(addMes(it.mes,1-np));y<=anoDe(addMes(it.mes,tot-np));y++)ys.add(y);if(credito){ys.add(anoDe(mesDe(1)));ys.add(anoDe(mesDe(tot)))}
          const ks=[];for(const y of ys){ensureYear(y);ks.push(keyOf('gastos',y))}
          if(faltando(ks).length)throw{field:1,message:'Ainda carregando as outras parcelas desta compra. Tente de novo em instantes.'};
          const ajusta=(g,pc)=>{g.data=v.data;g.forma=v.forma;g.cartao=v.cartao||'';if(mudouF){if(v.local)g.local=v.local;else delete g.local}
            if(credito){g.mes=mesDe(pc);g.ano=anoDe(g.mes);if(off)g.desloc=off;else delete g.desloc}return g};
          irm=rows('gastos').filter(g=>g.grupo===it.grupo&&g.id!==it.id).map(g=>ajusta(Object.assign({},g),Number(g.parcela)||1));
          if(credito){mes=mesDe(np);if(off)o.desloc=off;else delete o.desloc;
            const ms=irm.map(g=>g.mes).concat([mes]).sort();if(ms.join()!==rows('gastos').filter(g=>g.grupo===it.grupo).map(g=>g.mes).sort().join())mesesNovos=[ms[0],ms[ms.length-1]]}}
        /* marcador e parte são da compra: mudar numa parcela muda nas outras (sem refazer meses nem datas, que só mudam pela regra acima) */
        if(it.grupo&&mudouM){if(!irm.length){const np=nParc(it)||1,tot=Math.max(Number(it.parcelas)||np,np),ks=[];
            for(let y=anoDe(addMes(it.mes,1-np));y<=anoDe(addMes(it.mes,tot-np));y++){ensureYear(y);ks.push(keyOf('gastos',y))}
            if(faltando(ks).length)throw{field:1,message:'Ainda carregando as outras parcelas desta compra. Tente de novo em instantes.'};
            irm=rows('gastos').filter(g=>g.grupo===it.grupo&&g.id!==it.id).map(g=>Object.assign({},g))}
          for(const g of irm){if(o.marcador)g.marcador=o.marcador;else delete g.marcador;if(o.marcador&&o.parte)g.parte=o.parte;else delete g.parte}}
        /* as outras parcelas primeiro, cada uma gravada só se ainda for a versão da tela (a mudada no outro celular não é apagada); se a internet
           cair no meio, salvar de novo termina (o que já foi gravado daqui é reconhecido). Depois a parcela aberta, com a conferência de sempre */
        let pulados=0;if(irm.length)pulados=(await putManyConferido('gastos',irm)).pulados;
        o.mes=mes;o.ano=anoDe(mes);await put('gastos',o);lembraParte(o);if(iv)lembrarProdutos(iv);if(!it.grupo)avisoGasto(o,null,false,it);
        else if(pulados)toast(plural(pulados,'parcela desta compra foi mudada','parcelas desta compra foram mudadas')+' no outro celular e '+(pulados===1?'ficou como estava':'ficaram como estavam')+'. Abra para conferir '+(mudouF||v.data!==it.data?'a data e o cartão.':'o marcador e a parte.'));
        else if(mesesNovos)toast('As parcelas desta compra foram para as faturas de '+nomeMes(mesesNovos[0])+' a '+nomeMes(mesesNovos[1])+', como no banco.');return}
      const n=credito?Math.min(Math.max(v.parcelas||1,1),48):1,total=cents(v.valor),grupo=n>1?newId('grupo'):'',r=regra(v),desloc=!credito?0:r!=null?r:(v.proximo?1:0),base=mesDaData(v.data,S.mes);
      if(total<n)throw{field:1,message:'O valor é pequeno demais para '+n+' parcelas.'};
      const ps=parcelas(total,n),agora=Date.now(),lista=[];
      for(let i=0;i<n;i++){const mes=addMes(base,i+desloc);
        const o={descricao:v.descricao,categoria:v.categoria,forma:v.forma,cartao:v.cartao||'',data:v.data,essencial:v.essencial,quem:v.quem,valor:ps[i]/100,mes,ano:anoDe(mes),criado:agora+i};
        if(v.local)o.local=v.local;if(v.marcador){o.marcador=v.marcador;if(v.parte)o.parte=v.parte}
        if(n>1){o.parcela=i+1;o.parcelas=n;o.grupo=grupo}
        if(desloc)o.desloc=desloc;
        if(iv&&i===0)aplicarItens(o,iv);
        lista.push(o)}
      const idsG=await putMany('gastos',lista);if(lista[0])lembraParte(lista[0]);if(iv)lembrarProdutos(iv);
      for(const o of lista)ensureYear(o.ano);
      if(n>1)toast(n+' parcelas lançadas, uma por mês de '+mesAbr(mesVisto(lista[0]))+' a '+mesAbr(mesVisto(lista[n-1]))+' (faturas de '+mesAbr(lista[0].mes)+' a '+mesAbr(lista[n-1].mes)+').');else avisoGasto(Object.assign({},lista[0],{id:idsG&&idsG[0]}),!!desloc,!!(idsG&&idsG[0]))},
    onDelete:it&&(()=>apagarComDesfazer('gastos',[it],it.grupo?'Parcela '+it.parcela+'/'+it.parcelas+' excluída.':'Gasto excluído.')),
    extra:it&&it.grupo?[{label:'Excluir todas as parcelas',async run(){
      podeGravar();
      /* guarda todas as parcelas (inclusive de anos não abertos) para poder desfazer */
      let grupo=rows('gastos').filter(g=>g.grupo===it.grupo).map(g=>Object.assign({},g));
      let mudadas=0;
      if(S.mode==='cloud'){const{data,error:e1}=await sb.from('registros').select('id,ano,dados').eq('col','gastos').eq('dados->>grupo',it.grupo);if(e1){writeErr(e1,'excluir');throw e1}
        grupo=(data||[]).map(r=>Object.assign({},r.dados,{id:r.id,ano:r.ano!=null?r.ano:r.dados.ano}));
        /* cada parcela só sai se ainda for a versão lida: a mudada no outro celular nesse meio-tempo fica (com a versão nova na tela) */
        /* sem resposta numa parcela: confere no banco se ela saiu (resolverIncertos); só a confirmada sai da tela e conta como excluída */
        const feitas=[],incertas=[];let erro=null;
        try{await emParalelo(grupo,async g=>{let r;try{r=await delCond(g.id,g.atualizado==null?null:g.atualizado)}catch(e){incertas.push(g);throw e}if(r==='ok'||r==='sumiu')feitas.push(g);else{mudadas++;applyLocal('gastos',r.id,daLinha(r))}})}
        catch(e){erro=e}
        if(erro){const rs=await resolverIncertos('gastos',incertas);for(const g of rs.sumiram)feitas.push(g);
          const faltam=grupo.length-mudadas-feitas.length;
          if(faltam>0){if(feitas.length||rs.duvida.length){for(const g of feitas)removeLocal('gastos',g.id);anotarApagados(feitas.map(g=>g.id),false);schedule();
              oferecerDesfazer('gastos',feitas.concat(rs.duvida),msgExcluidos(feitas.length,rs.duvida.length,'parcela','parcelas',true).replace(/\.$/,' antes de a conexão cair.'),'Parcelas restauradas.')}
            throw erro}}
        grupo=feitas;for(const g of grupo)removeLocal('gastos',g.id)}
      else for(const g of rows('gastos').filter(g=>g.grupo===it.grupo))removeLocal('gastos',g.id);
      anotarApagados(grupo.map(g=>g.id),false);schedule();
      oferecerDesfazer('gastos',grupo,(grupo.length===1?'1 parcela excluída.':grupo.length+' parcelas excluídas.')+(mudadas?' '+mudadas+(mudadas===1?' parcela mudou no outro celular e ficou.':' parcelas mudaram no outro celular e ficaram.'):''),'Parcelas restauradas.')}}]:[]});
  ajustaDesc((it||base0).categoria);
  if(op&&op.foco==='itens'){const e=document.querySelector('#dlg .it-novo-nome');if(e){try{e.scrollIntoView({block:'center'})}catch(_){}e.focus()}}
}
/* marcando: veio da caixa "paga" da lista; aí sugere o local pelo mês de hoje */
/* a mesma conta (mesmo nome) nos meses seguintes que ainda podem mudar: não paga; no cartão, nem já cobrada pelo "Pagar" (data da cobrança ou valor próprio)
   nem dentro de fatura que já tem pagamento; até o "Repete até", se houver */
function faturaComPagamento(c){const mf=mesFaturaConta(c),k=cartaoKey(c);return rows('movs').some(x=>x.tipo==='fatura'&&x.mes===mf&&x.cartao===k)}
const contaTravada=c=>!!c.pago||contaCredito(c)&&(!!c.dataCartao||c.valor!=null&&c.valor!==''||faturaComPagamento(c));
function contasSeguintes(x,ate){const n0=norm(x.nome);return rows('contas').filter(c=>c.id!==x.id&&c.mes>x.mes&&(!ate||c.mes<=ate)&&norm(c.nome)===n0&&!contaTravada(c)).sort((a,b)=>a.mes.localeCompare(b.mes))}
const faixaMeses=l=>l.length===1?mesAbr(l[0].mes):mesAbr(l[0].mes)+' a '+mesAbr(l[l.length-1].mes);
/* anos que a mudança nos meses seguintes precisa ter carregados: contas até o ano seguinte e os pagamentos de fatura até dois anos depois */
const faltaSeguintes=mes=>{const y=anoDe(mes);for(const a of[y,y+1,y+2])ensureYear(a);return faltando([keyOf('contas',y),keyOf('contas',y+1),keyOf('movs',y),keyOf('movs',y+1),keyOf('movs',y+2)]).length>0};
/* leva o valor (e, na edição, nome, forma, cartão, quem e dia) para as contas seguintes. Vai anotando em r.feitos (para o Desfazer, mesmo se parar no meio)
   e em r.pulados o mês que, com a mudança, cairia em fatura já paga ou repetiria um nome já lançado nele */
async function aplicarSeguintes(lista,mod,r){
  for(const c of lista){const o=Object.assign({},c,{planejado:mod.planejado,valor:null});
    if('forma' in mod){o.forma=mod.forma;if(isCredito(mod.forma)&&mod.cartao)o.cartao=mod.cartao;else delete o.cartao;delete o.dataCartao;
      o.quem=isCredito(mod.forma)||contaFolha({forma:mod.forma})?mod.quem||'':'';o.pago=false;o.dataPago='';if('local' in o)o.local=''}
    if('dia' in mod){if(mod.dia)o.dia=mod.dia;else delete o.dia}
    if(mod.nome)o.nome=mod.nome;
    if('marcador' in mod){if(mod.marcador)o.marcador=mod.marcador;else delete o.marcador;if(mod.marcador&&mod.parte)o.parte=mod.parte;else delete o.parte}
    if(contaCredito(o)&&faturaComPagamento(o)||norm(o.nome)!==norm(c.nome)&&rows('contas').some(z=>z.mes===c.mes&&z.id!==c.id&&norm(z.nome)===norm(o.nome))){r.pulados.push(c);continue}
    await put('contas',o);const at=rows('contas').find(z=>z.id===c.id);r.feitos.push({c,at:at?at.atualizado:null})}
  return r}
/* desfaz só o que ainda está como ficou (se outro aparelho mexeu depois, aquele mês fica como está) */
async function desfazerSeguintes(feitos){let n=0;for(const f of feitos){const cur=rows('contas').find(r=>r.id===f.c.id);if(cur&&cur.atualizado===f.at){await put('contas',Object.assign({},f.c,{atualizado:cur.atualizado}));n++}}return n}
const msgSeguintes=r=>(r.feitos.length?' Também em '+faixaMeses(r.feitos.map(f=>f.c))+'.':'')+(r.pulados.length?' Fora: '+r.pulados.map(c=>mesAbr(c.mes)).join(', ')+' (fatura já paga ou nome repetido).':'');
function formConta(it,marcando,base){
  const mesF=it?it.mes:base&&mesReal(base.mes)?base.mes:S.mes,conf=cfg(),cred=v=>isCredito(v.forma),fol=v=>contaFolha(v),novo=!it;
  const formas=(it&&!it.forma?[['','Não informada']]:[]).concat(conf.formas.filter(f=>!contaFolha({forma:f})&&(!formaVale(f)||!!it&&it.forma===f)).map(f=>[f,f]),[[FOLHA,'Desconto em folha (contracheque)']]),formaPadrao=conf.formas.includes('Pix')?'Pix':conf.formas.filter(f=>!isCredito(f)&&!formaVale(f)&&!contaFolha({forma:f}))[0]||'';
  /* conta nova: nome, valor, dia e os meses (pode ser mais de um); forma, quem e de onde saiu ficam para o "Pagar".
     Na edição, o que é do pagamento aparece se a conta está paga; o resto fica em "Mais opções" */
  if(novo)ensureYear(anoDe(addMes(mesF,11)));else ensureYear(anoDe(mesF)+1);
  const segAbrir=novo?[]:contasSeguintes(it,it.ate);
  const vAtual=it?contaValor(it)/100:null;
  let mexeuCatC=false;
  openForm({title:it?'Editar conta':'Nova conta fixa',rapido:it?null:{tipo:'conta'},maisAberto:!!(novo&&base&&base.marcador),
    aoMudar(nome,ctl,vs){
      /* parcelas que passam do ano: já começa a carregar os anos delas */
      if(novo&&nome==='nParc'){const n=Math.min(99,Number(ctl.nParc&&ctl.nParc.el.value)||0);for(let i=0;i<=n;i+=6)ensureYear(anoDe(addMes(mesF,i)))}if(nome==='pago'&&ctl.pago&&ctl.pago.el.checked&&ctl.dataPago&&!ctl.dataPago.el.value)ctl.dataPago.el.value=hoje();
      if(nome==='categoriaC')mexeuCatC=true;
      /* o nome digitado já tem categoria escolhida: o campo mostra essa */
      if(nome==='nome'&&!mexeuCatC&&ctl.categoriaC)ctl.categoriaC.el.value=catContaEscolhida(ctl.nome.el.value)||(it&&catContaEscolhida(it.nome))||CAT_AUTO;
      if(novo&&nome==='forma')rotuloCampo('dia',cred(vs())?'Dia da cobrança no cartão':'Dia do vencimento')},
    values:it?Object.assign({},it,{categoriaC:catContaEscolhida(it.nome)||CAT_AUTO,valorC:vAtual,forma:it.forma||'',cartao:it.cartao||(contaCredito(it)?'':conf.cartoes[0]||''),ate:it.ate||'',quem:(it.pago||contaCredito(it)||contaFolha(it))&&it.quem?it.quem:quemDefault(),local:localValido(it.local)||(it.pago&&!marcando?'':localConta(it.forma,quemDefault(),localDefault(marcando||!it.pago?hoje().slice(0,7):null),hoje().slice(0,7)))}):Object.assign({categoriaC:base&&catContaEscolhida(base.nome)||CAT_AUTO,meses:mesF,forma:formaPadrao,cartao:conf.cartoes[0]||'',quem:quemDefault()},base?{marcador:base.marcador||'',parte:base.parte||''}:{}),
    fields:[{name:'nome',label:'Nome',required:true,lista:novo?[...new Set(rows('contas').map(c=>c.nome))].sort((a,b)=>a.localeCompare(b,'pt-BR')):null},
      {name:'valorC',label:it&&it.pago?'Valor pago':'Valor',type:'money',required:true,half:true,hint:novo?'Muda todo mês (água, luz, gás)? Use uma estimativa: ao pagar você informa o valor real.':null},
      {name:'dia',label:'Dia do vencimento',type:'number',min:1,max:31,half:true,hint:'Opcional.',showIf:v=>!(novo&&fol(v))},
      /* v104: a categoria vale para a conta com este nome, em todos os meses */
      {name:'categoriaC',label:'Categoria',type:'select',options:[CAT_AUTO].concat(conf.categorias)},
      {name:'avisoCat',type:'info',text:v=>{const n=nomeLimpo(v.nome),a=n?catAutoConta(n):'';return(v.categoriaC!==CAT_AUTO||!n?'':a?'Pelo nome, vai para "'+a+'". ':'O nome não indica a categoria: escolha uma. ')+'Depois de paga, a conta soma nesta categoria. Vale para todos os meses.'}},
      segAbrir.length?{name:'proximos',label:'Aplicar também aos próximos meses',type:'check'}:null,
      segAbrir.length?{name:'avisoProx',type:'info',text:v=>v.proximos?'Também em '+segAbrir.length+(segAbrir.length===1?' mês':' meses')+' ('+faixaMeses(segAbrir)+'): nome, valor, forma de pagamento, cartão e dia (o marcador e a parte só se você mudar aqui). Os meses já pagos ficam como estão.':''}:null,
      novo?{name:'forma',label:'Como paga',type:'select',options:formas}:null,
      novo?{name:'cartao',label:'Cartão',type:'select',options:[['','Sem cartão definido']].concat(conf.cartoes.map(x=>[x,x])),showIf:v=>cred(v)&&conf.cartoes.length>0,half:true}:null,
      novo?{name:'quem',label:'Quem paga',type:'select',options:conf.pessoas,showIf:v=>cred(v)||fol(v),half:true}:null,
      novo?{name:'avisoForma',type:'info',text:v=>cred(v)?'Entra todo mês na fatura '+(v.cartao?'do cartão '+v.cartao:'do crédito')+' e é paga junto com ela: não fica "a pagar" separada.'
        :fol(v)?'Já vem descontada do salário líquido: não sai de nenhum local, não fica "a pagar" e não entra nas saídas. Aparece à parte, só para saber quanto custa.':''}:null,
      novo?{name:'meses',label:'Em quais meses',type:'meses',inicio:mesF}:null]
    .concat(novo?[campoMarcador(),campoParte(),
      {name:'nParc',label:'Quantas parcelas (opcional)',type:'number',min:2,max:99,mais:true,showIf:v=>!!String(v.marcador||'').trim(),
        hint:'Pagamento parcelado no Pix ou boleto: ponha o total, como 10. Os meses saem sozinhos, um por mês a partir do primeiro mês escolhido acima. "Valor" é o de cada parcela.'},
      {name:'avisoParc',type:'info',mais:true,text:v=>{const n=Math.floor(Number(v.nParc)||0),i0=Math.max(1,Math.floor(Number(v.parcIni)||1)),m0=String(v.meses||mesF).split(',').filter(mesReal).sort()[0]||mesF,q=n-i0+1,val=numOk(v.valorC)&&v.valorC>0?cents(v.valorC):0;
        return String(v.marcador||'').trim()&&n>=2&&n<=99&&i0<=n?'Parcelas '+i0+' a '+n+': de '+mesAbr(m0)+' a '+mesAbr(addMes(m0,n-i0))+', uma por mês'+(val?' · '+q+' × '+brl(val)+' = '+brl(q*val):'')+'.':''}},
      {name:'parcIni',label:'Começa na parcela (opcional)',type:'number',min:1,max:99,mais:true,showIf:v=>!!String(v.marcador||'').trim(),
      hint:'Para parcelas em vários meses. Já pagou a 1ª de outro jeito? Ponha 2: os meses ficam 2/10, 3/10…'}]:[
      {name:'pago',label:'Conta paga',type:'check',showIf:v=>!cred(v)&&!fol(v)},{name:'dataPago',label:'Data do pagamento',type:'date',showIf:v=>v.pago&&!cred(v)&&!fol(v),half:true},
      {name:'quem',label:'Quem paga',type:'select',options:conf.pessoas,showIf:v=>v.pago&&!fol(v)||cred(v)||fol(v),half:true}].concat(localCampoConta('De onde saiu o dinheiro',{showIf:v=>v.pago&&!cred(v)&&!fol(v)},it&&it.local),[
      {name:'planejado',label:'Valor planejado',type:'money',hint:'Para comparar com o valor pago, no Resumo.',showIf:v=>v.pago&&!cred(v)&&!fol(v),mais:true},
      {name:'forma',label:'Forma de pagamento',type:'select',options:formas,mais:true},
      {name:'cartao',label:'Cartão',type:'select',options:[['','Sem cartão definido']].concat(conf.cartoes.concat(it&&it.cartao&&!conf.cartoes.includes(it.cartao)?[it.cartao]:[]).map(x=>[x,x])),showIf:v=>cred(v)&&(conf.cartoes.length>0||!!(it&&it.cartao)),mais:true},
      {name:'avisoCartao',type:'info',text:v=>fol(v)?'Descontada no contracheque: já vem fora do salário líquido, não sai de nenhum local e não entra nas saídas.':!cred(v)?'':'Entra na fatura '+(v.cartao?'do cartão '+v.cartao:'do crédito')+' de '+nomeMes(mesFaturaConta({mes:mesF,dia:v.dia,cartao:v.cartao,dataCartao:it&&it.dataCartao}))+' e é paga junto com ela: não fica "a pagar" separada.',mais:true},
      {name:'ate',label:'Repete até (opcional)',type:'month',hint:'Último mês desta conta para o "Copiar do mês anterior".',mais:true},
      /* vai junto para os próximos meses ("Aplicar também aos próximos meses") e na cópia do mês seguinte */
      campoMarcador(),campoParte()])).filter(Boolean),
    async onSave(v){delete v.avisoCartao;delete v.avisoForma;delete v.avisoProx;delete v.avisoCat;const ce=v.categoriaC;delete v.categoriaC;
      /* a categoria é gravada só depois de a conta ser salva, e só se a pessoa mexeu nela; conta que mudou de nome leva a escolha, se o nome novo não tem a dele */
      const gravaCat=async()=>{const velha=it?catContaEscolhida(it.nome):'',quer=mexeuCatC?ce:it&&velha&&Categoria.chave(nomeLimpo(it.nome))!==Categoria.chave(nomeLimpo(v.nome))&&!catContaEscolhida(v.nome)?velha:null;
        if(quer==null)return;let ok=false;try{ok=await salvaCatConta(v.nome,quer)}catch(_){}if(!ok)toast('A conta foi salva, mas a categoria não. Escolha de novo em Ajustes, Categoria das contas fixas.')};
      const temMk=!!String(v.marcador||'').trim(),parcIni=temMk?v.parcIni:null,nParc=temMk?v.nParc:null;delete v.parcIni;delete v.nParc;delete v.avisoParc;const prox=!novo&&!!v.proximos;delete v.proximos;const val=v.valorC;delete v.valorC;
      if(prox&&faltaSeguintes(mesF))throw{field:1,message:'Ainda carregando os próximos meses. Tente de novo em instantes.'};
      if(v.dia!=null&&(v.dia<1||v.dia>31))throw{field:1,message:'O dia do vencimento vai de 1 a 31.'};
      if(novo){
        /* "Quantas parcelas": um mês para cada parcela que falta, a partir deste */
        const np=nParc==null||nParc===''?0:Math.floor(Number(nParc)),i0=Math.max(1,Math.floor(Number(parcIni)||1));
        if(np&&(np<2||np>99))throw{field:1,message:'"Quantas parcelas" vai de 2 a 99.'};
        if(np&&i0>np)throw{field:1,message:'"Começa na parcela" não pode passar de "Quantas parcelas".'};
        const sel=String(v.meses||mesF).split(',').filter(mesReal).sort(),m0=sel[0]||mesF,meses=np?Array.from({length:np-i0+1},(_,k)=>addMes(m0,k)):sel;if(!meses.length)throw{field:1,message:'Escolha pelo menos um mês.'};
        for(const m of meses)ensureYear(anoDe(m));
        if(faltando([...new Set(meses.map(anoDe))].map(y=>keyOf('contas',y))).length)throw{field:1,message:'Ainda carregando os meses escolhidos. Tente de novo em instantes.'};
        /* mês que já tem conta com o mesmo nome fica de fora */
        /* a conta gravada por uma tentativa anterior deste mesmo formulário (resposta perdida, eco já na tela) não é "já existia": é regravada */
        const n0=norm(v.nome),ja=meses.filter(m=>rows('contas').some(c=>c.mes===m&&norm(c.nome)===n0&&c.id!==idDoForm('conta|'+m))),livres=meses.filter(m=>ja.indexOf(m)<0);
        if(!livres.length)throw{field:1,message:'"'+v.nome+'" já está lançada '+(ja.length===1?'em '+nomeMes(ja[0]):'em todos os meses escolhidos')+'.'};
        const agora=Date.now();
        const fz=v.forma||formaPadrao,crN=isCredito(fz),foN=contaFolha({forma:fz});
        /* marcador e parte (opcionais) vão em todos os meses escolhidos: uma viagem paga em 10x no Pix fica toda no marcador */
        const mk={marcador:marcadorLimpo(v.marcador||''),parte:v.parte};pareParte(mk);
        /* com marcador e mais de um mês são parcelas de um pagamento: cada mês guarda "3 de 10" e todas terminam no último mês ("Repete até") */
        const parc=!!mk.marcador&&(meses.length>1||np>0),ult=meses[meses.length-1],ini=i0;
        if(parc&&ini>99)throw{field:1,message:'"Começa na parcela" vai de 1 a 99.'};
        if(ini>1&&!parc)throw{field:1,message:'"Começa na parcela" vale para a conta lançada em mais de um mês, com marcador.'};
        await putMany('contas',livres.map((m,k)=>Object.assign({id:newId('conta|'+m),nome:v.nome,planejado:val,valor:null,forma:fz,pago:false,dataPago:'',quem:crN||foN?v.quem||'':'',mes:m,ano:anoDe(m),criado:agora+k},
          v.dia?{dia:v.dia}:{},crN&&v.cartao?{cartao:v.cartao}:{},mk.marcador?{marcador:mk.marcador}:{},mk.marcador&&mk.parte?{parte:mk.parte}:{},
          parc?{parcN:meses.indexOf(m)+ini,parcT:np||meses.length+ini-1,ate:ult}:{})),{novo:true});
        lembraParte(mk);
        toast('Conta lançada '+(livres.length===1?'em '+nomeMes(livres[0]):'em '+livres.length+' meses, de '+mesAbr(livres[0])+' a '+mesAbr(livres[livres.length-1]))+'.'
          +(ja.length?' Já existia em '+ja.map(mesAbr).join(', ')+': não repeti.':''));
        await gravaCat();return}
      /* conta paga: o valor é o pago e o planejado fica para a comparação; não paga: o valor é o planejado */
      if(fol(v)){v.pago=false;v.dataPago=''}
      if(v.pago&&!cred(v)){const pl=v.planejado!=null?v.planejado:it.planejado;v.planejado=pl;v.valor=cents(val)===cents(pl)?null:val}
      /* era paga e foi desmarcada: o campo mostrava o valor pago; a conta volta ao planejado */
      else if(it.pago&&!cred(v)&&!fol(v)){v.planejado=it.planejado;v.valor=null}else{v.planejado=val;v.valor=null}
      if(v.ate&&!mesReal(v.ate))throw{field:1,message:'Mês de término inválido.'};
      if(v.ate&&v.ate<mesF)throw{field:1,message:'"Repete até" não pode ser antes de '+nomeMes(mesF)+'.'};
      if(cred(v)||fol(v)){v.pago=false;v.dataPago='';if('local' in v)v.local=''}if(!cred(v))v.cartao='';
      if(v.pago&&!v.dataPago)v.dataPago=hoje();if(!v.pago){v.dataPago='';if(!cred(v)&&!fol(v))v.quem='';if('local' in v)v.local=''}else{
      /* sem local, a data errada (ano trocado) tiraria a conta do "a pagar" sem sair de saldo nenhum */
      {const mpC=mesDaData(v.dataPago,mesF),ini=inicioLocais();
        if(ini&&!v.local&&mesF>=ini&&mpC<addMes(ini,-1)&&!(it&&it.pago&&it.dataPago===v.dataPago))throw{field:1,message:'A data do pagamento é anterior a '+nomeMes(addMes(ini,-1))+'. Confira o ano.'}}
      exigirLocalAtivo(v.local,mesDaData(v.dataPago,mesF),(!!it&&!!it.pago&&!marcando&&(it.local||'')===(v.local||'')&&it.dataPago===v.dataPago)||antesDosLocais(mesDaData(v.dataPago,mesF),mesF));localLembrar(v.local)}if(v.valor==null)v.valor=null;
      if(v.dia!=null&&(v.dia<1||v.dia>31))throw{field:1,message:'O dia do vencimento vai de 1 a 31.'};
      if(!v.ate)delete v.ate;if(!v.cartao)delete v.cartao;
      if('marcador' in v){v.marcador=marcadorLimpo(v.marcador);pareParte(v)}
      const o=Object.assign({},it,v,{mes:mesF,ano:anoDe(mesF),criado:it?it.criado:Date.now()});if(!v.ate)delete o.ate;if(!v.cartao)delete o.cartao;if(!cred(v))delete o.dataCartao;if(!o.marcador){delete o.marcador;delete o.parcN;delete o.parcT}fimParte(o);
      const mudouMk=norm(marcadorLimpo(it.marcador||''))!==norm(o.marcador||'')||(it.marcador&&it.parte||'')!==(o.parte||'');
      await put('contas',o);lembraParte(o);await gravaCat();
      if(prox){const seg=contasSeguintes(it,o.ate),r={feitos:[],pulados:[]};let erro=false;
        try{await aplicarSeguintes(seg,Object.assign({nome:o.nome,planejado:contaValor(o)/100,forma:o.forma||'',cartao:o.cartao||'',quem:o.quem||'',dia:o.dia||null},mudouMk?{marcador:o.marcador||'',parte:o.parte||''}:{}),r)}catch(e){erro=true}
        toastAcao(o.nome+': salva em '+nomeMes(mesF)+'.'+msgSeguintes(r)+(erro?' Parei antes do fim (alteração em outro aparelho?): confira os meses seguintes.':''),
          r.feitos.length?[['Desfazer nos seguintes',()=>desfazerSeguintes(r.feitos).then(n=>toast(n===r.feitos.length?'Meses seguintes voltaram ao que eram.':n+' de '+r.feitos.length+' meses voltaram; os outros foram alterados depois.')).catch(()=>{})]]:[]);return}
      if(mesF!==S.mes)toast(o.nome+' de '+nomeMes(mesF)+' salva.')},
    onDelete:it&&(()=>apagarComDesfazer('contas',[it],'Conta excluída.')),
    /* série de parcelas (3/10): esta e as próximas ainda não pagas saem de uma vez, com Desfazer; as já pagas ficam */
    extra:it&&parcConta(it)&&Number(it.parcN)<Number(it.parcT)?[{label:'Excluir esta e as próximas parcelas',confirmar:true,async run(){
      const fim=it.ate&&mesReal(it.ate)?it.ate:addMes(it.mes,Number(it.parcT)-Number(it.parcN)),anos=[];for(let y=anoDe(it.mes);y<=anoDe(fim);y++){ensureYear(y);anos.push(keyOf('contas',y))}
      if(faltando(anos).length)throw{field:1,message:'Ainda carregando os próximos meses. Tente de novo em instantes.'};
      const prox=serieConta(it).filter(c=>c.id!==it.id&&Number(c.parcN)>Number(it.parcN)&&c.mes>it.mes),seg=prox.filter(c=>!contaTravada(c)),ficam=prox.length-seg.length;
      await apagarComDesfazer('contas',[it].concat(seg),(seg.length?(seg.length+1)+' parcelas excluídas, da '+it.parcN+'/'+it.parcT+' em diante.':'Parcela excluída.')+(ficam?' '+ficam+(ficam===1?' já paga ficou.':' já pagas ficaram.'):''))}}]:null});
}
/* meta: o guardado não pode ficar negativo em nenhum mês — nem no do resgate, nem depois (um resgate já lançado mais à frente conta;
   diminuir um aporte, tirá-lo da meta ou excluí-lo também). Se já estava negativo antes, não piora.
   it = a reserva que sai (editada ou excluída), novo = {mes,metaId,c} no lugar dela (null ao excluir). Devolve a mensagem ou '' */
function metaNegativa(it,novo){
  const pior=L=>{let min=Infinity,em='';for(const m2 of[...new Set(L.map(r=>r.mes))].sort()){const s2=sum(L.filter(r=>r.mes<=m2),r=>r.c);if(s2<min){min=s2;em=m2}}return{min,em}};
  for(const id of [novo&&novo.metaId,it&&it.metaId].filter((x,i,a)=>x&&a.indexOf(x)===i)){const mt=rows('metas').find(z=>z.id===id),
      resto=rows('reservas').filter(r=>r.metaId===id&&(!it||r.id!==it.id)).map(r=>({mes:r.mes,c:cents(r.valor)})),
      antes=pior(resto.concat(it&&it.metaId===id?[{mes:it.mes,c:cents(it.valor)}]:[])),
      depois=pior(resto.concat(novo&&novo.metaId===id?[{mes:novo.mes,c:novo.c}]:[]));
    if(depois.min<0&&depois.min<antes.min){const nome='"'+(mt?mt.nome:'meta')+'"';
      if(!novo)return'Sem esta reserva, '+nome+' ficaria com '+brl(depois.min)+' em '+nomeMes(depois.em)+', por causa de um resgate já lançado. Exclua ou diminua o resgate antes.';
      const tem=sum(resto.filter(r=>r.mes<=novo.mes),r=>r.c);
      return novo.c<0&&novo.metaId===id&&depois.em===novo.mes?'O resgate ('+brl(-novo.c)+') é maior que o guardado em '+nome+' até '+nomeMes(novo.mes)+' ('+brl(Math.max(0,tem))+'). Confira o valor ou escolha "Nenhuma" na meta.'
        :'Assim '+nome+' ficaria com '+brl(depois.min)+' em '+nomeMes(depois.em)+', por causa de um resgate já lançado. Confira o valor ou a meta.'}}
  return''}
function formReserva(it){
  const metas=rows('metas');
  const vals=it?Object.assign({},it,{valor:Math.abs(it.valor),mov:it.valor<0?'resgate':'aporte',metaId:metas.some(m=>m.id===it.metaId)?it.metaId:'',local:localValido(it.local)}):{tipo:cfg().tiposReserva[0],mov:'aporte',data:dataDefault(),quem:quemDefault(),metaId:'',local:localDefault()};
  const rotLocal=mov=>rotuloCampo('local',mov==='resgate'?'Para onde o dinheiro voltou':'De onde saiu o dinheiro');
  openForm({title:it?'Editar reserva ou investimento':'Nova reserva ou investimento de '+nomeMes(S.mes),values:vals,
    aoMudar(nome,ctl,vs){if(nome==='mov')rotLocal(vs().mov)},
    fields:[{name:'nome',label:'Nome',required:true},{name:'tipo',label:'Tipo',type:'select',options:cfg().tiposReserva,half:true},
      {name:'mov',label:'Movimento',type:'select',options:[['aporte','Aporte (guardei)'],['resgate','Resgate (retirei)']],half:true},
      {name:'valor',label:'Valor',type:'money',required:true,half:true},{name:'data',label:'Data',type:'date',required:true,half:true},
      {name:'metaId',label:'Conta para a meta',type:'select',options:[['','Nenhuma']].concat(metas.map(m=>[m.id,m.nome])),half:true,showIf:()=>metas.length>0||!!(it&&it.metaId)},quemField()].concat(localCampo(vals.mov==='resgate'?'Para onde o dinheiro voltou':'De onde saiu o dinheiro')),
    async onSave(v){const mes=mesDaData(v.data,it?it.mes:S.mes);exigirLocalAtivo(v.local,mes,!!it&&(it.local||'')===(v.local||'')&&it.data===v.data);
      {const msg=metaNegativa(it,{mes,metaId:v.metaId,c:v.mov==='resgate'?-cents(v.valor):cents(v.valor)});if(msg)throw{field:1,message:msg}}
      lsSet(quemKey(),v.quem);localLembrar(v.local);
      const o=Object.assign({},it,v,{valor:v.mov==='resgate'?-Math.abs(v.valor):Math.abs(v.valor),mes,criado:it?it.criado:Date.now()});delete o.mov;delete o.ano;await put('reservas',o);avisoMes(mes)},
    onDelete:it&&(()=>{const msg=metaNegativa(it,null);if(msg)throw{field:1,message:msg};return apagarComDesfazer('reservas',[it],'Reserva excluída.')})});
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
/* só conta que pode ir para m: parcela de um pagamento (já criada em todos os meses) e conta que terminou antes de m não contam */
const copiavel=(x,m)=>!x.parcT&&(!x.ate||x.ate>=m);
function mesComContas(m){ensureYear(anoDe(addMes(m,-12)));let melhor='';for(const x of rows('contas'))if(x.mes<m&&x.mes>=addMes(m,-12)&&x.mes>melhor&&copiavel(x,m))melhor=x.mes;return melhor}
async function copiarContas(btn){
  if(copiando)return;copiando=true;if(btn)btn.disabled=true;
  try{
    const m=S.mes,ant=mesComContas(m);
    const ja=new Set(rows('contas').filter(c=>c.mes===m).map(c=>norm(c.nome)));
    if(!ant){toast('Não há contas nos meses anteriores para copiar.');return}
    const todas=rows('contas').filter(c=>c.mes===ant&&!c.parcT),vale=todas.filter(c=>!c.ate||c.ate>=m),prev=vale.filter(c=>!ja.has(norm(c.nome))).sort((a,b)=>a.criado-b.criado),agora=Date.now();
    if(vale.length&&!prev.length){toast('As contas de '+nomeMes(ant)+' já estão neste mês.');return}
    if(!prev.length){toast('As contas de '+nomeMes(ant)+' terminaram antes de '+nomeMes(m)+' ("Repete até").');return}
    /* código fixo por conta e mês (sem acumular os "cp-" das cópias anteriores): dois celulares copiando juntos não duplicam */
    const base=id=>String(id).replace(/^(cp-\d{4}-\d\d-)+/,'');
    await putMany('contas',prev.map((c,i)=>Object.assign({id:'cp-'+m+'-'+base(c.id),nome:c.nome,planejado:c.planejado,valor:null,pago:false,dataPago:'',mes:m,ano:anoDe(m),criado:agora+i},
      c.dia?{dia:c.dia}:{},c.forma?{forma:c.forma}:{},contaCredito(c)&&c.cartao?{cartao:c.cartao}:{},(contaCredito(c)||contaFolha(c))&&c.quem?{quem:c.quem}:{},c.ate?{ate:c.ate}:{},c.ate&&c.marcador?{marcador:c.marcador}:{},c.ate&&c.marcador&&c.parte?{parte:c.parte}:{})),{novo:true,ignorar:true});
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
/* v85: total do quadro num selo em destaque (cor do tema, borda e relevo), como o total das seções da aba Compras */
function seloTot(sec){const t=sec&&sec.querySelector('header .tot');if(t)t.classList.add('selo');return sec}
function cardDobra(k,padrao,title,tot,actions,...body){const sec=card(title,tot,actions,...body),ab=dobraAberta(k,padrao),h2=sec.querySelector('h2');
  const bt=h('button',{type:'button',class:'dobra-bt','aria-expanded':String(ab),onclick(){const fechou=sec.classList.toggle('fechado');bt.setAttribute('aria-expanded',String(!fechou));dobraGuardar(k,!fechou);
      if(!fechou){sec.classList.add('abrindo');setTimeout(()=>sec.classList.remove('abrindo'),300)}}},
    h('span',null,title),h('span',{class:'dobra-seta','aria-hidden':'true'},'▾'));
  h2.replaceChildren(bt);sec.classList.add('dobra');sec.setAttribute('data-titulo',title);sec.setAttribute('data-dobra',k);if(!ab)sec.classList.add('fechado');return sec}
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
  /* pagamento com data depois de hoje ainda não saiu: a fatura fica "pagamento programado" (e vencida, se já venceu) até a data */
  const hj=hoje(),prog=pg.filter(x=>(x.dataPago||'')>hj),pagoHj=pago-sum(prog,x=>vals.get(x)||0),dProg=prog.length?prog[0].dataPago:'';
  /* mesma regra dos saldos: com fechamento e vencimento nos Ajustes, a fatura de antes do início foi paga antes dos saldos iniciais */
  const pr=inicioSaldos(),cc=cartaoCfg(k),antes=!pg.length&&!!pr&&mes<pr&&diaFechamento(cc)!=null&&diaVencCartao(cc)!=null;
  const prevV=sum(comprasFatura(mes,k).filter(x=>!contaCobrada(x)),valorCompra),fe=fechaFatura(mes,k),aberta=fe?hoje()<fe:mes>=S.mesHoje;
  const st=antes?{cls:'',txt:'Antes do início dos saldos'}:pg.length&&pagoHj>=tot&&(!aberta||pagoHj>=tot+prevV)?{cls:'ok',txt:'Paga'+(ult?' em '+diaMes(ult):'')}
    :prog.length&&pago>=tot?{cls:venceu?'vencida':'',txt:(venceu?(dv?'Vencida em '+diaMes(dv):'Vencida')+' · p':'P')+'agamento programado para '+diaMes(dProg)}
    :pg.length&&pago>=tot?{cls:'',txt:'Pago até hoje · '+brl(prevV)+' programado'}
    /* fatura sem nada a pagar (sem compras, ou só com o que ainda não foi cobrado) não fica "vencida" */
    :tot<=0&&!pg.length?{cls:'',txt:prevV>0?brl(prevV)+' programado':'Sem compras'}
    :venceu?{cls:'vencida',txt:(dv?'Vencida em '+diaMes(dv):'Vencida')+(pg.length?' · faltam '+brl(tot-pago):'')}
    :pg.length?{cls:'late',txt:'Faltam '+brl(tot-pago)}:{cls:dv&&diasAte(dv)<=3?'late':'',txt:dv?'Vence '+diaMes(dv):'A pagar'};
  return{tot,pago,pagoHj,prog,antes,st}}
/* conta "feita" (riscada e contada como paga na aba Contas): paga de verdade, ou no cartão com a fatura dela já paga.
   Diferente de contaQuitada, que só diz que ela não fica "a pagar" sozinha */
/* conta marcada como paga com data depois de hoje: pagamento programado (o dinheiro sai no dia, como no saldo do topo); ainda não está feita */
const contaProgramada=x=>!!x&&!!x.pago&&!contaCredito(x)&&!contaFolha(x)&&!!x.dataPago&&x.dataPago>hoje();
const contaFeita=x=>!!x.pago&&!contaProgramada(x)||contaCredito(x)&&contaCobrada(x)&&(e=>e.st.cls==='ok'||e.antes)(estadoFatura(mesFaturaConta(x),cartaoKey(x)));
/* cartões e compras de cada fatura: durante o desenho da tela vêm de um índice montado uma vez (antes, cada chamada varria todos os
   gastos e contas: ~65% do tempo do Mês e de Períodos). Fora do desenho, a conta de sempre */
const cartoesDaFatura=mes=>{const ix=indiceFatura();if(ix){const c=ix.cart.get(mes);return c?[...c].sort():[]}return cartoesDaFatura0(mes)};
const cartoesDaFatura0=mes=>[...new Set(rows('gastos').filter(g=>isCredito(g.forma)&&g.mes===mes).map(cartaoKey).concat(rows('contas').filter(x=>contaCredito(x)&&mesFaturaConta(x)===mes).map(cartaoKey)))].sort();
const linhaFatura=(mes,k,titulo,e)=>{const pago=e.st.cls==='ok'||e.antes||e.prog.length>0&&e.pago>=e.tot;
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
/* número grande do topo: a partir de 7 dígitos (R$ 1.234.567,89) a letra diminui para caber em 320 px */
const numGrande=t=>{const m=String(t).match(/^(-?R\$\s?)(.*)(,\d\d)$/);return h('strong',{class:'num'+(String(t).length>13?' longo':'')},m?[h('span',{class:'ng-rs'},m[1]),m[2],h('span',{class:'ng-c'},m[3])]:t)};
function row(o){
  const txt=o.meta.filter(x=>typeof x==='string'&&x),els=o.meta.filter(x=>x&&typeof x!=='string');
  return h('div',{class:'row'+(o.check?'':' nocheck')+(o.rowCls?' '+o.rowCls:''),'data-foco':o.foco||null},o.check?h('label',{class:'chk'},o.check):null,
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
  if(contaFolha(x))return{cls:'ok',txt:'Descontada em folha'};
  if(contaCredito(x)){const mf=mesFaturaConta(x),fat=(x.cartao||'do crédito')+(mf!==x.mes?' de '+nomeMes(mf):'');
    return contaCobrada(x)?{cls:'acc',txt:'Na fatura '+fat}:{cls:'',txt:'Prevista no cartão '+diaMes(dataItem(x))+' (soma na fatura '+fat+' nesse dia)'}}
  if(contaProgramada(x)){const v=vencConta(x),venc=v<hoje();return{cls:venc?'vencida':'acc',txt:(venc?'Vencida em '+diaMes(v)+' · p':'P')+'agamento programado para '+diaMes(x.dataPago),programada:true,vencida:venc}}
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
  /* o leitor de tela anunciava só "2026": o título diz o que é a janela */
  const desenha=()=>{tit.replaceChildren(h('span',{class:'so-leitor'},'Escolher o mês, ano '),String(ano));antA.disabled=ano<=anoDe(L.min);proxA.disabled=ano>=anoDe(L.max);grade.replaceChildren(...MESES.map((n,i)=>{const m=ano+'-'+pad(i+1);
    return h('button',{type:'button',class:'btn'+(m===S.mes?' primary':'')+(m===hoje().slice(0,7)?' atual':''),'aria-current':m===S.mes?'date':null,'aria-label':n+' de '+ano+(m===hoje().slice(0,7)?' (mês atual)':''),onclick:()=>{dlg.close();go(m)}},n.slice(0,3))}))};
  dlg.replaceChildren(h('div',{class:'picker'},
    h('div',{class:'picker-top'},antA,tit,proxA),
    grade,h('div',{class:'actions'},h('button',{class:'btn ghost',type:'button',onclick:()=>{dlg.close();if(S.view==='saidas'||S.view==='entradas'){S.view='mes';S.veioDoMes=false;history.replaceState(null,'','#mes');render(true)}exportarPDF()}},'Exportar PDF'),h('button',{class:'btn ghost',type:'button',onclick:()=>{dlg.close();go(hoje().slice(0,7))}},'Mês atual'),h('button',{class:'btn',type:'button',onclick:()=>dlg.close()},'Fechar'))));
  desenha();mostraDlg(dlg);
}
const chip=(t,cls)=>t?h('span',{class:'chip'+(cls?' '+cls:'')},t):null;
const chipMarc=(t,p)=>h('span',{class:'chip chip-ic chip-marc'},svgIco('marcador',12),t+(p?' · '+p:''));
const chipParte=p=>p?h('span',{class:'chip chip-parte',hidden:true},p):null;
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
    c.C.length?(c.contasPend?'faltam '+brl(c.contasPend)+' em contas':c.C.every(contaFeita)?'todas as contas pagas':c.C.some(contaProgramada)?'contas com pagamento programado':c.C.every(contaCredito)?'contas no cartão':'resto na fatura do cartão'):null,
    c.contasPend&&c.sobra!==null?'sobra depois das contas: '+brl(c.restante-c.contasPend):null].filter(Boolean);
  return h('section',{class:'hero'+(c.restante<0?' neg':''),'aria-label':'Resumo do mês'},
    h('div',{class:'hero-top'},h('span',null,c.restante<0?(c.saidas>c.entradas?'Saídas acima das entradas':'Faltou dinheiro nos meses anteriores'):'Resta para gastar'),numGrande(c.sobra===null?'…':brl(c.restante))),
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
  /* o mesmo total da fatura das outras telas (conta fixa no cartão só a partir da cobrança) */
  for(const k of cartoesDaFatura(prox)){const t=totalFatura(prox,k);if(t>0)por[k]=t}
  for(const k in por){const c=cartaoCfg(k);if(diaFechamento(c)==null)continue;const dv=vencFatura(prox,k);if(!dv)continue;
    const pgs=pagamentosFatura(prox,k),vals=valoresPagamentos(pgs,por[k]),resta=por[k]-sum(pgs,x=>vals.get(x));if(resta<=0)continue;
    const dias=diasAte(dv);if(dias>=0&&dias<=5)out.push({mes:prox,cartao:k,total:por[k],falta:pgs.length?resta:0,dias})}
  return out}
/* v49: a importação da fatura marca a conta fixa do cartão que reconheceu (naFatura). Só vale para conta cobrada e fatura importada
   depois da v49 no ar (uma importação feita antes não marcava, e o aviso sairia à toa) */
const DESDE_NA_FATURA='2026-12-24',DESDE_NA_FATURA_MS=new Date(2026,11,24).getTime();
function contasSemFatura(){const hj=hoje(),lim=addDias(hj,-3),out=[];
  for(const x of rows('contas')){if(!contaCredito(x)||x.naFatura||x.faturaConferida||!contaCobrada(x))continue;const d=dataItem(x);if(d<DESDE_NA_FATURA||d>lim||d<addDias(hj,-45))continue;
    /* só depois de importar uma fatura desse cartão com compras de depois da cobrança */
    if(rows('gastos').some(g=>g.importado&&isCredito(g.forma)&&cartaoKey(g)===cartaoKey(x)&&(g.data||'')>d&&(Number(g.criado)||0)>=DESDE_NA_FATURA_MS))out.push(x)}
  return out}
/* "Dispensar" o aviso: a pessoa já conferiu essa conta com a fatura do banco */
async function dispensarSemFatura(x){const k=rows('contas').find(c=>c.id===x.id);if(!k)return;
  try{await put('contas',Object.assign({},k,{faturaConferida:true}));
    toastAcao('Aviso de "'+k.nome+'" dispensado.',[['Desfazer',async()=>{const a=rows('contas').find(c=>c.id===k.id);if(!a)return;const n=Object.assign({},a);delete n.faturaConferida;try{await put('contas',n)}catch(_){aviso('Não foi possível desfazer agora. Tente de novo.')}}]])}
  catch(e){if(!(e&&e.shown))aviso('Não foi possível dispensar agora. Tente de novo.')}}
/* o que precisa de atenção no mês: contas vencendo, faturas a pagar, lançamentos fora dos saldos. Cada item abre o formulário para resolver */
function cardAtencao(c,m,s){
  const hj=hoje(),mh=hj.slice(0,7);if(m>mh)return null;
  const itens=[],add=(o)=>itens.push(o);
  /* paga com data futura (programada) só aparece aqui se já venceu, como a fatura programada */
  for(const x of c.C.slice().sort(ordemContas)){const pg=contaProgramada(x);if(contaQuitada(x)&&!(pg&&vencConta(x)<hj))continue;const st=situacaoConta(x);
    if(st.vencida||st.perto||m<mh)add({ico:icone(x.nome),t:x.nome,d:m<mh&&!st.vencida?'não paga':st.txt.toLowerCase(),v:contaValor(x),cls:st.vencida||m<mh?'vencida':'late',q:vencConta(x),abrir:()=>verRegistro('contas',x),pagar:pg?null:()=>pagarConta(x)})}
  if(s&&!s.falta&&s.temAtivo){
    for(const x of s.contasAnt)if(!x.pago)add({ico:icone(x.nome),t:x.nome+' · '+mesAbr(x.mes),d:'atrasada',v:contaValor(x),cls:'vencida',q:vencConta(x),abrir:()=>verRegistro('contas',x),pagar:()=>pagarConta(x)});
    const nomeF=f=>'Fatura '+(f.cartao==='Crédito'?'do crédito':f.cartao)+(f.mes!==m?' · '+mesAbr(f.mes):'');
    for(const f of s.faturas){const nome=nomeF(f);
      if(f.pend&&!f.pg){const dv=vencFatura(f.mes,f.cartao);let d=null,urg=false;
        if(dv){const dias=diasAte(dv);if(dias<0){d='vencida há '+(-dias)+(dias===-1?' dia':' dias');urg=true}else if(dias===0){d='vence hoje';urg=true}else if(dias<=5)d='vence em '+dias+(dias===1?' dia':' dias')}
        /* sem dia de vencimento: a fatura vence no mês seguinte ao dela */
        else{const mv=mesVencFatura(f.mes,f.cartao);if(mv<mh){d='atrasada';urg=true}else if(mv===mh)d='vence neste mês'}
        if(d)add({ico:svgIco('cartao'),t:nome,d,v:f.total,cls:urg?'vencida':'late',q:dv||mesVencFatura(f.mes,f.cartao)+'-01',abrir:()=>formFatura(f.mes,f.cartao,f.total,null),pagar:()=>formFatura(f.mes,f.cartao,f.total,null)})}
      /* vencida, com o pagamento marcado só para um mês seguinte: continua aqui (igual ao topo, que ainda conta como a pagar) */
      else if(f.pend&&f.pg){const dv=vencFatura(f.mes,f.cartao),venc=dv?dv<hj:mesVencFatura(f.mes,f.cartao)<mh,pp=(f.pgs||[]).find(x=>(x.dataPago||'')>hj);
        /* ainda não venceu, mas o pagamento está marcado para depois do vencimento: também fica aqui (o topo conta como a pagar) */
        const mvf=mesVencFatura(f.mes,f.cartao),depois=!!pp&&(dv?pp.dataPago>dv:pp.dataPago.slice(0,7)>mvf);
        if(venc||depois)add({ico:svgIco('cartao'),t:nome,d:(venc?(dv?'vencida em '+diaMes(dv):'atrasada'):dv?'vence '+diaMes(dv):'vence neste mês')+(pp?' · pagamento programado para '+diaMes(pp.dataPago):''),v:f.total,cls:venc?'vencida':'late',q:dv||mvf+'-01',abrir:()=>verFatura(f.mes,f.cartao)})}
      /* paga em parte: vencida conta como vencida (igual à aba Contas) */
      else if(f.falta&&!f.pend){const dv=vencFatura(f.mes,f.cartao),venc=dv?dv<hj:mesVencFatura(f.mes,f.cartao)<mh,pg=()=>formFatura(f.mes,f.cartao,f.total,null,{novo:true});
        add({ico:svgIco('cartao'),t:nome,d:(venc?(dv?'vencida em '+diaMes(dv):'atrasada')+' · ':'')+'faltam '+brl(f.falta)+(venc?'':' do total das compras'),v:f.falta,cls:venc?'vencida':'late',q:dv||mesVencFatura(f.mes,f.cartao)+'-01',abrir:pg,pagar:pg})}}
    for(const f of faturasVencendo(m))add({ico:svgIco('cartao'),t:nomeF(f),d:f.dias===0?'vence hoje':'vence em '+f.dias+(f.dias===1?' dia':' dias'),v:f.falta||f.total,cls:f.dias===0?'vencida':'late',q:addDias(hj,f.dias),abrir:()=>formFatura(f.mes,f.cartao,f.total,null,{novo:true}),pagar:()=>formFatura(f.mes,f.cartao,f.total,null,{novo:true})})
    for(const[col,x]of s.sem.itens)add({ico:svgIco('pergunta'),t:(col==='movs'?(x.tipo==='transf'?'Transferência':'Pagamento de fatura'):x.descricao||x.nome||x.tipo||x.categoria||'Lançamento'),
      d:'sem local'+(x.local&&localDe(x.local)?' ativo neste mês':'')+': fora dos saldos',v:Math.abs(col==='contas'?contaValor(x):col==='movs'&&x.tipo==='fatura'&&!numOk(x.valor)?totalFatura(x.mes,x.cartao):cents(x.valor)),cls:'late',abrir:()=>abrirRegistro(col,x)})}
  /* conta fixa no cartão já cobrada (há 3 dias ou mais) que não apareceu na fatura importada depois dessa data: valor mudou ou a cobrança falhou */
  if(m===mh)for(const x of contasSemFatura())add({ico:icone(x.nome),t:x.nome,d:'não apareceu na fatura do '+(x.cartao||'crédito'),v:contaValor(x),cls:'late',q:dataItem(x),abrir:()=>verRegistro('contas',x),acao:['Dispensar',()=>dispensarSemFatura(x)]});
  /* sem locais: conta dos dois meses anteriores ainda não paga */
  if(!locais().length&&m===mh){ensureYear(anoDe(addMes(m,-2)));
    for(const x of rows('contas').filter(x=>!contaQuitada(x)&&(x.mes===addMes(m,-1)||x.mes===addMes(m,-2))).sort((a,b)=>a.mes.localeCompare(b.mes)||ordemContas(a,b)))
      add({ico:icone(x.nome),t:x.nome+' · '+mesAbr(x.mes),d:'atrasada',v:contaValor(x),cls:'vencida',q:vencConta(x),abrir:()=>verRegistro('contas',x),pagar:()=>pagarConta(x)})}
  if(!itens.length)return null;
  /* o mais urgente primeiro: vencido antes do resto; em cada parte, a data mais antiga (o mais atrasado) e, no mesmo dia, o maior valor.
     Sem data (lançamento fora dos saldos) vai para o fim. "Ver todos" abre o resto */
  itens.sort((a,b)=>(a.cls==='vencida'?0:1)-(b.cls==='vencida'?0:1)||(a.q||'9999').localeCompare(b.q||'9999')||b.v-a.v);
  /* v88: os cartões correm de lado, com "Pagar" em cada um; "Ver todos" abre a lista inteira, um embaixo do outro. No PDF saem os três primeiros, em lista */
  const MAX=3,todos=!!S.atencaoTodos&&itens.length>MAX,titAt=!itens.every(o=>o.pagar)?'Precisa de atenção':itens.some(o=>o.cls==='vencida')?'Contas a pagar':'Próximos a vencer';
  const btTodos=h('button',{type:'button',class:'at-todos so-tela','aria-expanded':String(todos),onclick(){S.atencaoTodos=!todos;render(true);const b=document.querySelector('.at-todos');if(b)b.focus({preventScroll:true})}},todos?'Mostrar menos':'Ver todos ('+itens.length+')');
  return h('section',{class:'card atencao'+(todos?'':' at-carro')+(itens.length===1?' at-um':''),'aria-label':titAt},h('div',{class:'at-top'},h('h2',null,titAt,h('span',{class:'at-n num'},itens.length)),
      itens.length>MAX?btTodos:h('a',{class:'lk',href:'#contas',onclick(){S.planIr='contas'}},'Ver contas')),
    h('div',{class:'at-lista'},itens.map((o,i)=>h('div',{class:'at-row'+(!todos&&i>=MAX?' at-extra':'')},/* os de fora aparecem só no PDF */
      h('span',{class:'icq '+(o.cls==='vencida'?'bad':'warn'),'aria-hidden':'true'},o.ico),
      h('button',{class:'at-hit',type:'button',onclick:o.abrir,title:'Abrir'},h('span',{class:'at-t'},o.t),h('span',{class:'at-sub'},chip(o.d,o.cls),h('b',{class:'num at-v'},brl(o.v)))),
      o.pagar?h('button',{class:'btn contorno at-pagar',type:'button','aria-label':'Pagar '+o.t,onclick:()=>o.pagar()},'Pagar'):o.acao?h('button',{class:'btn contorno at-pagar',type:'button','aria-label':o.acao[0]+': '+o.t,onclick:()=>o.acao[1]()},o.acao[0]):null))),
    todos?h('a',{class:'lk at-contas so-tela',href:'#contas',onclick(){S.planIr='contas'}},'Ver contas'):null);
}
/* topo do mês com locais cadastrados: saldo disponível de verdade, o saldo de cada local e o total */
/* locais lado a lado no topo (até 3 por linha; mais que isso quebra a linha) */
function locaisTopo(s){const at=s.linhas.filter(x=>x.ativo);
  /* v74: com três locais ou mais, três por linha; aí o "R$" fica só para o leitor de tela e o número cabe inteiro */
  const valLoc=v=>{const t=brl(v),i=t.indexOf('R$');return i<0?t:[t.slice(0,i),h('span',{class:'hl-rs'},'R$\u00a0'),t.slice(i+2).trim()]};
  return h('div',{class:'hero-locais num'+(at.length>=3?' hl-tres':'')},at.map(x=>h('div',{class:'hl-item'},h('span',{class:'hl-nome'},svgIco(ICO_LOCAL[x.l.tipo]||'generico',14),h('span',{title:localRot(x.l)},localCurto(x.l,at.map(y=>y.l)))),h('b',{class:x.fim<0?'neg':''},valLoc(x.fim)))))}
/* o que falta pagar, linha a linha (Detalhes e PDF) */
function listaAPagar(s){const P=s.aPagar,pc=P.contas+P.contasAnt,pf=P.fat+P.fatAnt;
  const lin=(a,b,cls)=>h('div',{class:cls||null},h('span',null,a),h('span',{class:'num'},b));
  const pv=s.previsto||{entra:0,sai:0};
  return h('div',{class:'hero-lista'},pc?lin('Contas fixas a pagar',brl(pc)):null,pf?lin('Faturas a pagar',brl(pf)):null,P.cartao?lin('Nas próximas faturas',brl(P.cartao)):null,
    pv.sai?lin('Programado para sair no mês',brl(pv.sai)):null,pv.entra?lin('A receber no mês',brl(pv.entra)):null,
    lin('Livre depois de pagar tudo',brl(s.livre),'hl'))}
/* o que sobra para o "por dia": o dinheiro dos locais, mais o que entra e menos o que sai programado no mês, menos contas, faturas e compras no cartão a pagar.
   O topo e os Detalhes usam esta mesma conta */
function baseDia(s){const P=s.aPagar,pv=s.previsto||{entra:0,sai:0};return s.total.fim+pv.entra-pv.sai-(P.contas+P.contasAnt)-(P.fat+P.fatAnt)-P.cartao}
function textoComo(c,s){const P=s.aPagar,pc=P.contas+P.contasAnt,pf=P.fat+P.fatAnt,tem=!!(pc||pf||P.cartao),livre=s.total.fim;
  return[h('p',null,livre<0?'Os locais somam um valor negativo.':'O saldo disponível é todo o dinheiro dos locais.'),
    tem?h('p',null,'Conta fixa'+(P.contasAnt?' (inclusive de meses anteriores)':'')+' sai do saldo quando você paga. Compra no cartão sai quando você paga a fatura'+(P.fatAnt?' (as faturas a pagar incluem meses anteriores)':'')+'.'):null,
    (()=>{const prog=!!(s.previsto&&(s.previsto.entra||s.previsto.sai)),desc=[P.cartao||pf?'o que está no cartão':'',pc?'as contas a pagar':''].filter(Boolean);if(!desc.length&&!prog)return null;
      return h('p',null,'O "por dia" '+(desc.length?'já desconta '+desc.join(' e '):'')+(prog?(desc.length?' e ':'')+'conta o programado do mês (entrada com data depois de hoje soma, saída desconta)':'')+'.')})(),
    h('p',{class:'num'},'Orçamento do mês (entradas − saídas): '+brl(c.restante))]}
/* Detalhes do topo: o que falta pagar, o por dia com o ritmo, como é calculado e o saldo de cada local (com entradas, saídas e avisos) */
function abrirDetalhesSaldo(c,m){const s=saldosLocais(m),P=s.aPagar,pc=P.contas+P.contasAnt,pf=P.fat+P.fatAnt,tem=!!(pc||pf||P.cartao),dlg=$('#dlg');
  const loc=cardLocais(c,m);loc.classList.remove('fechado');const b=loc.querySelector('.dobra-bt');if(b){b.replaceWith(h('span',null,'Saldo em cada local'))}
  dlg.replaceChildren(h('div',{class:'folha detalhes-saldo'},h('div',{class:'folha-top'},h('h2',{id:'dlg-title'},'Detalhes do saldo'),h('button',{type:'button',class:'fechar','aria-label':'Fechar',onclick:()=>dlg.close()},svgIco('fechar',20))),
    h('section',{class:'hero det-hero'},h('div',{class:'hero-top'},h('span',null,s.total.fim<0?'Saldo negativo':'Saldo disponível'),numGrande(brl(Math.abs(s.total.fim)))),
      tem?listaAPagar(s):null,porDia(c,m,baseDia(s),!tem,'')),
    h('div',{class:'det-como'},h('h3',{class:'rot-secao'},'Como é calculado'),textoComo(c,s)),loc,
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg)}
function heroSaldo(c,m,s){
  /* o topo é o dinheiro dos locais: conta fixa e cartão só saem do saldo quando são pagos; o que falta pagar aparece embaixo, para controle */
  const P=s.aPagar,pc=P.contas+P.contasAnt,pf=P.fat+P.fatAnt,livre=s.total.fim,tem=!!(pc||pf||P.cartao),aPagar=pc+pf+P.cartao;
  /* por dia: o dinheiro de todos os locais (o Caju entra: é usado primeiro) menos o que já está comprometido — compras no cartão e contas a pagar */
  /* o programado do mês (gasto ou entrada com data depois de hoje) ainda não está no topo, mas já conta para o que sobra até o fim do mês */
  const dia=porDia(c,m,baseDia(s),!tem,'');
  return h('section',{class:'hero hero2'+(livre<0?' neg':''),'aria-label':'Saldo disponível'},
    h('div',{class:'hero-top'},h('span',null,livre<0?'Saldo negativo':'Saldo disponível'),numGrande(brl(livre<0?-livre:livre))),
    typeof Inicio!=='undefined'?[Inicio.olho(),Inicio.sobra(c,m)]:null,
      /* v86: em vez de frases corridas, uma faixa de quadrinhos: A pagar, A receber e Vai sair (cada um com o nome em cima, o valor no meio e a explicação embaixo) */
      h('div',{class:'hero-faixa num'},
        h('span',{class:'hero-apagar hf-cel'},h('small',{class:'hf-rot'},'A pagar'),h('b',null,tem?brl(aPagar):'Nada'),h('small',{class:'hf-sub'},'contas e faturas')),
        s.previsto&&s.previsto.entra?h('span',{class:'hero-apagar hero-prog hf-cel'},h('small',{class:'hf-rot'},'A receber'),h('b',null,brl(s.previsto.entra)),h('small',{class:'hf-sub'},'entra no saldo na data')):null,
        s.previsto&&s.previsto.sai?h('span',{class:'hero-apagar hero-prog hf-cel'},h('small',{class:'hf-rot'},'Vai sair'),h('b',null,brl(s.previsto.sai)),h('small',{class:'hf-sub'},'programado, sai na data')):null),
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
  for(const x of c.C)if(contaSaiu(x))soma(x.quem,contaValor(x));
  const coletiva=p=>/^(casal|conjunto|familia|todos|ambos|nos|casa)$/.test(norm(p).trim());
  const pessoas=conf.pessoas.filter(p=>!coletiva(p)&&(pago[p]||!/^Pessoa \d+$/.test(p)));
  if(pessoas.length<2||!sum(pessoas,p=>pago[p]||0))return null;
  const doCasal=sum(Object.keys(pago).filter(p=>!pessoas.includes(p)),p=>pago[p]);
  const total=sum(pessoas,p=>pago[p]||0),ent={};for(const e of c.Erec)if(pessoas.includes(e.quem))ent[e.quem]=(ent[e.quem]||0)+cents(e.valor);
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
/* nome do local com o dono, quando o nome ainda não diz de quem é ("Nubank (Ana)"; "Conta Ana" fica assim) */
const localRot=l=>l.nome+(l.dono&&!pessoaNoNome(l.nome,l.dono)?' ('+l.dono+')':'');
/* o nome do local já diz de quem é ("Conta Bru" é do Bruno)? então não precisa repetir a pessoa */
const pessoaNoNome=(nome,pessoa)=>{const p=norm(String(pessoa||'').split(' ')[0]);if(!p)return false;const ws=norm(nome||'').split(/[^a-z0-9]+/);return ws.some(w=>w===p||w.length>=3&&p.startsWith(w))};
/* nome curto no topo: só o nome do local; a pessoa entra quando outro local tem o mesmo nome */
const localCurto=(l,L)=>!l.dono||pessoaNoNome(l.nome,l.dono)||!L.some(o=>o!==l&&norm(o.nome)===norm(l.nome))?l.nome:localRot(l);
/* linha de baixo do lançamento: quem lançou e o local, sem repetir a pessoa que já está no nome do local */
const quemLocal=x=>{const ln=localNome(x.local);return ln&&x.quem&&pessoaNoNome(ln,x.quem)?[ln]:[x.quem,ln]};
const localNome=id=>{const l=localDe(id);return l?l.nome:''};
const localKey=()=>'fin.local'+(S.email?':'+S.email:'');
/* local sugerido: o último usado neste aparelho; sem isso, a conta de quem está lançando */
const localDefault=mesRef=>{const mr=mesRef||S.mes,ok=locais().filter(l=>(l.desde||mr)<=mr),q=lsGet(localKey());if(ok.some(l=>l.id===q))return q;const eu=quemDefault(),l=ok.find(x=>x.dono===eu&&x.tipo==='conta')||ok[0];return l?l.id:''};
const localLembrar=id=>{if(localDe(id))lsSet(localKey(),id)};
const localValido=id=>localDe(id)?id:'';
/* local que combina com a forma de pagamento: vale → cartão de benefício; dinheiro → espécie; as outras → um local que não seja nenhum dos dois.
   O que já está escolhido fica se combina; sem local do tipo certo, também fica */
const formaVale=f=>/vale|alimenta|refei|benef|\b(vr|va)\b|ticket|sodexo|alelo|caju|flash|pluxee|swile/.test(norm(f||''));
const localDaForma=(forma,quem,atual,mes)=>{const n=norm(forma||''),tipo=formaVale(forma)?'beneficio':/dinheiro|especie/.test(n)?'dinheiro':null;
  const bom=l=>tipo?l.tipo===tipo:(l.tipo!=='beneficio'&&l.tipo!=='dinheiro'),a=localDe(atual);if(a&&bom(a))return atual;
  const cand=locais().filter(l=>localAtivo(l.id,mes)&&bom(l)).sort((x,y)=>(x.tipo==='conta'?0:1)-(y.tipo==='conta'?0:1)),d=localDefault(mes),l=cand.find(x=>x.id===d)||cand.find(x=>x.dono===quem)||cand[0];return l?l.id:atual};
/* campo "local" dos formulários: só existe quando há locais cadastrados em Ajustes */
/* conta fixa não se paga com o cartão de auxílio-alimentação: ele só aparece se já estava gravado na conta */
const localCampoConta=(label,extra,atual)=>localCampo(label,Object.assign({options:[['','Não informar']].concat(locais().filter(l=>l.tipo!=='beneficio'||l.id===atual).map(l=>[l.id,localRot(l)]))},extra||{}));
/* local sugerido para pagar conta fixa: o que combina com a forma, nunca o cartão de auxílio-alimentação */
const localConta=(forma,quem,atual,mes)=>{const r=localDaForma(formaVale(forma)?'Pix':forma,quem,atual,mes),l=localDe(r);return l&&l.tipo==='beneficio'?'':r};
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
/* os saldos dependem do dia (lançamento programado entra na data): virou o dia com o app aberto, refaz a conta */
let memoDia='';
function saldosLocais(m){if(memoSaldos&&memoDia!==hoje()){memoSaldos.clear();memoDia=hoje()}if(!memoSaldos)return saldosLocais0(m);if(!memoSaldos.has(m))memoSaldos.set(m,saldosLocais0(m));return memoSaldos.get(m)}
function saldosLocais0(m){
  const L=locais();if(!L.length)return null;
  const primeiro=L.reduce((a,l)=>(l.desde||m)<a?(l.desde||m):a,m);
  /* todos os anos que existem no banco (ver carregarAnos), mais o do mês aberto */
  if(S.mode==='cloud'&&!S.anosOk)return{falta:['anos']};
  const chaves=['movs','reservas'],anos=new Set(S.mode==='cloud'?S.anos:[]);anos.add(anoDe(m));
  for(const y of anos){ensureYear(y);for(const c of YEARLY)chaves.push(keyOf(c,y))}
  const falta=faltando(chaves);if(falta.length)return{falta};
  const mapa=new Map(L.map(l=>[l.id,{l,ativo:(l.desde||m)<=m,novo:(l.desde||m)===m,vindo:cents(l.inicial),entrou:0,saiu:0,aEntrar:0,aSair:0}]));
  /* programado: entrada, gasto, reserva ou transferência do mês de hoje com data depois de hoje. Só entra (ou sai) do local no dia marcado;
     até lá fica à parte, como "a receber" ou "programado para sair". Em mês passado ou futuro a regra não se aplica: o mês é visto inteiro */
  const corte=m===S.mesHoje?hoje():null,previsto={entra:0,sai:0,itens:[]};
  const temAtivo=[...mapa.values()].some(x=>x.ativo),sem={entrou:0,saiu:0,n:0,itens:[]};
  const conta=(id,mes)=>{const x=id?mapa.get(id):null;return!!x&&!!mes&&mes>=(x.l.desde||mes)};
  /* v > 0 entra no local, v < 0 sai */
  const fora=ref=>{if(ref&&!sem.itens.some(r=>r[1].id===ref[1].id))sem.itens.push(ref)};
  const mov=(id,mes,v,ref,data,interno)=>{
    if(!v||!mes||mes>m)return;const x=id?mapa.get(id):null;
    /* sem local, ou antes do início do local: não mexe no saldo (o saldo inicial já cobre); no mês aberto, entra no aviso para não sumir calado.
       Vale também para o programado (data depois de hoje): fora dos saldos desde já, e não só depois da data */
    if(!x||mes<(x.l.desde||mes)){if(mes===m&&temAtivo){sem.n++;if(v>0)sem.entrou+=v;else sem.saiu-=v;fora(ref)}return}
    if(corte&&data&&data>corte&&mes===m){if(v>0)x.aEntrar+=v;else x.aSair-=v;
      if(!interno){if(v>0)previsto.entra+=v;else previsto.sai-=v}if(ref&&!previsto.itens.some(r=>r.ref[1].id===ref[1].id))previsto.itens.push({ref,data,v:interno?0:v});return}
    if(mes<m)x.vindo+=v;else if(v>0)x.entrou+=v;else x.saiu-=v};
  /* fatura do mês anterior ao início ainda sem pagamento também entra no "a pagar" (ex.: fatura de novembro paga em dezembro) */
  const janela=addMes(primeiro,-1);
  const fat={},aPagar={contas:0,contasAnt:0,fat:0,fatAnt:0,cartao:0},contasAnt=[],futuro={},ateM={};
  for(const e of rows('entradas'))mov(e.local,e.mes,cents(e.valor),['entradas',e],e.data);
  for(const g of rows('gastos')){if(isCredito(g.forma)){const k=g.mes+'|'+cartaoKey(g);fat[k]=(fat[k]||0)+cents(g.valor);
      if(g.mes>m&&mesDaData(g.data,g.mes)<=m){ateM[k]=(ateM[k]||0)+cents(g.valor);/* parcela 2 em diante só conta quando está na próxima fatura a pagar (vence até o mês seguinte): as mais distantes ainda não pesam */
        if(!(nParc(g)>1)||mesVencFatura(g.mes,cartaoKey(g))<=addMes(m,1))futuro[k]=(futuro[k]||0)+cents(g.valor)}}
    else mov(g.local,g.mes,-cents(g.valor),['gastos',g],g.data)}
  for(const c of rows('contas')){if(contaFolha(c))continue;
    if(contaCredito(c)){if(!contaCobrada(c))continue;const mf=mesFaturaConta(c),k=mf+'|'+cartaoKey(c),v=contaValor(c);fat[k]=(fat[k]||0)+v;
      if(mf>m&&c.mes<=m){ateM[k]=(ateM[k]||0)+v;futuro[k]=(futuro[k]||0)+v}continue}
    const mp=c.pago?mesDaData(c.dataPago,c.mes):null;
    /* com a data: pago com data depois de hoje fica programado (sai do local no dia), igual ao gasto */
    if(c.pago)mov(c.local,mp,-contaValor(c),['contas',c],c.dataPago);
    if(c.mes<=m&&c.mes>=primeiro&&(!c.pago||mp>m)){if(c.mes===m)aPagar.contas+=contaValor(c);else{aPagar.contasAnt+=contaValor(c);contasAnt.push(c)}}}
  for(const r of rows('reservas'))mov(r.local,r.mes,-cents(r.valor),['reservas',r],r.data);
  /* uma fatura (mês + cartão) pode ser paga em mais de uma vez: cada pagamento sai do local na data dele */
  const pagosL=new Map();let interno=0;
  for(const x of rows('movs')){
    if(x.tipo==='transf'){const v=Math.abs(cents(x.valor));mov(x.de,x.mes,-v,['movs',x],x.data,true);mov(x.para,x.mes,v,['movs',x],x.data,true);if(x.mes===m&&conta(x.de,x.mes)&&conta(x.para,x.mes)&&!(corte&&x.data&&x.data>corte))interno+=v}
    else if(x.tipo==='fatura'&&x.cartao&&x.mes){const k=x.mes+'|'+x.cartao;if(!pagosL.has(k))pagosL.set(k,[]);pagosL.get(k).push(x)}}
  const pagos=new Map(),valPg=new Map();
  for(const[k,l]of pagosL){const lista=listaPagamentos(l);pagos.set(k,lista);for(const[x,v]of valoresPagamentos(lista,fat[k]||0))valPg.set(x,v)}
  for(const[,lista]of pagos)for(const x of lista)mov(x.local,mesDaData(x.dataPago,x.mes),-valPg.get(x),['movs',x],x.dataPago);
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
  previsto.itens.sort((a,b)=>a.data.localeCompare(b.data));
  return{linhas,sem,total,previsto,faturas,transf,aPagar,usoCartao,contasAnt,primeiro,temAtivo,inicio:L.reduce((a,l)=>!a||(l.desde&&l.desde<a)?l.desde||a:a,''),livre:total.fim+previsto.entra-previsto.sai-aPagar.contas-aPagar.contasAnt-aPagar.fat-aPagar.fatAnt-aPagar.cartao,temAnterior:at.some(x=>!x.novo)};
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
    for(const c of rows('contas'))if(contaCredito(c)&&contaCobrada(c)&&c.mes<=m&&aberta(mesFaturaConta(c),cartaoKey(c)))uso[cartaoKey(c)]=(uso[cartaoKey(c)]||0)+contaValor(c)}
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
/* ---------- cartões no Início: quanto já foi gasto em cada fatura, o que está programado e o que já foi pago ---------- */
/* dia em que a fatura fecha (a compra desse dia já vai para a seguinte); sem dia de fechamento nos Ajustes, não se sabe */
const fechaFatura=(mes,k)=>{const c=cartaoCfg(k),f=diaFechamento(c),v=diaVencCartao(c);if(f==null)return null;
  const mf=v!=null&&v<=f?addMes(mes,-1):mes,[y,mo]=mf.split('-').map(Number);return mf+'-'+pad(Math.min(f,new Date(y,mo,0).getDate()))};
/* fatura que recebe uma compra feita hoje */
const faturaAbertaHoje=k=>addMes(S.mesHoje,deslocFatura('Crédito',cartaoCfg(k),hoje())||0);
/* resultado guardado durante um desenho da tela: a mesma conta é pedida várias vezes (topo, faturas, previsão de vários meses).
   Fora do desenho (ver fatura, pagar), sempre a conta nova. Quem usa o resultado só lê */
let memoDesenho=null,memoDesenhoDe=null;
function porDesenho(chave,fn){if(!memoSaldos)return fn();if(memoDesenhoDe!==memoSaldos){memoDesenho=new Map();memoDesenhoDe=memoSaldos}
  if(!memoDesenho.has(chave))memoDesenho.set(chave,fn());return memoDesenho.get(chave)}
const resumoFatura=(mes,k)=>porDesenho('fat|'+mes+'|'+k,()=>resumoFatura0(mes,k));
function resumoFatura0(mes,k){const L=comprasFatura(mes,k),feitas=L.filter(contaCobrada),prev=L.filter(x=>!contaCobrada(x)),tot=sum(feitas,valorCompra),previsto=sum(prev,valorCompra),
    pgs=pagamentosFatura(mes,k),vals=valoresPagamentos(pgs,tot),fech=fechaFatura(mes,k),hj=hoje(),aberta=fech?hj<fech:mes>=S.mesHoje,e=estadoFatura(mes,k);
  let pago=0,pagoAntes=0;for(const x of pgs){const v=vals.get(x)||0;pago+=v;if(fech&&(x.dataPago||'')<fech)pagoAntes+=v}
  const quit=e.antes||pgs.length>0&&e.pagoHj>=tot&&!aberta||pgs.length>0&&e.pagoHj>=tot+previsto,dv=vencFatura(mes,k);
  const st=quit?{cls:'ok',txt:e.antes?e.st.txt:'Paga'}:e.prog.length&&pago>=tot?e.st:aberta?{cls:'',txt:fech?'Aberta · fecha '+diaMes(fech):'Aberta'}:e.st.cls==='vencida'?e.st:{cls:e.st.cls||'late',txt:'Fechada'+(dv?' · vence '+diaMes(dv):'')};
  return{mes,k,feitas,prev,tot,previsto,pgs,vals,pago,pagoAntes,falta:Math.max(0,tot-pago),fech,aberta,quit,st,
    futuras:sum((indiceFatura()?indiceFatura().grupo.get(k)||[]:rows('gastos').filter(g=>isCredito(g.forma)&&cartaoKey(g)===k&&g.grupo)).filter(g=>g.mes>mes),g=>cents(g.valor))}}
/* quais faturas o Início mostra: no mês de hoje, a que está aberta em cada cartão e as fechadas ainda não pagas; em outro mês, as faturas daquele mês */
function faturasInicio(m){const out=[],add=(mes,k)=>{if(!out.some(x=>x.mes===mes&&x.k===k))out.push(resumoFatura(mes,k))};
  if(m!==S.mesHoje){for(const k of cartoesDaFatura(m))add(m,k);return out}
  ensureYear(anoDe(addMes(m,2)));const ks=new Set(cfg().cartoes);for(let i=-2;i<=2;i++)for(const k of cartoesDaFatura(addMes(m,i)))ks.add(k);
  for(const k of[...ks].sort((a,b)=>a.localeCompare(b,'pt-BR'))){const ab=faturaAbertaHoje(k);
    for(const mes of[addMes(ab,-2),addMes(ab,-1)]){const r=resumoFatura(mes,k);if(r.tot>0&&!r.quit&&!r.aberta&&(locais().length||!faturaVenceu(mes,k)))out.push(r)}
    add(ab,k)}
  return out}
const nomeDoCartao=k=>k==='Crédito'?'Crédito sem cartão':k;
/* título de uma entrada: "Salário · Bônus"; quando a descrição já começa com o tipo ("Salário Bruno"), só a descrição */
const titEntrada=x=>!x.descricao?x.tipo:norm(x.descricao).startsWith(norm(x.tipo))?x.descricao:x.tipo+' · '+x.descricao;
function cardFaturasInicio(m){const L=faturasInicio(m);if(!L.length)return null;const hojeM=m===S.mesHoje;
  /* limite de cada cartão (Ajustes) junto da fatura: uma barra antes das faturas do cartão */
  const u=hojeM?usoCartoes():null,lims=u&&u.cartoes?u.cartoes:[],vistos=new Set();
  const barra=k=>{const x=lims.find(z=>z.nome===nomeDoCartao(k)||k==='Crédito'&&z.nome==='Crédito sem cartão');if(!x||vistos.has(k))return null;vistos.add(k);
    const disp=x.limite-x.usado,p=Math.max(0,Math.min(100,Math.round(x.usado/x.limite*100)));
    return h('div',{class:'cartao-lim'},h('div',{class:'lab'},h('span',null,'Limite '+nomeDoCartao(k)),h('strong',{class:'num'+(disp<0?' neg':'')},disp<0?'Passou '+brl(-disp):brl(disp)+' livre')),
      h('div',{class:'track',role:'img','aria-label':'Usado '+Math.round(x.usado/x.limite*100)+'% do limite'},h('i',{class:p>=90?'over':'',style:'width:'+p+'%'})),h('span',{class:'note num'},'Usado '+brl(x.usado)+' de '+brl(x.limite)))};
  const sec=cardDobra('faturasIni',true,'Cartões de crédito',null,null,h('div',{class:'cartoes-ini'},L.map(r=>{const lim=barra(r.k);
      const dvF=!r.aberta&&!r.quit?vencFatura(r.mes,r.k):null;
      const n=r.feitas.length,det=[dvF?'vence '+dvF.slice(8,10)+'/'+dvF.slice(5,7):'',n?n+(n===1?' lançamento':' lançamentos'):'nada lançado ainda',r.previsto?'+ '+brl(r.previsto)+' programado':''].filter(Boolean).join(' · ');
      const pg=r.pago?(r.pagoAntes>=r.pago?'Pago '+brl(r.pago)+' antes do fechamento':'Pago '+brl(r.pago))+(r.quit||/faltam/i.test(r.st.txt)?'':r.falta?' · faltam '+brl(r.falta):''):'';
      return{k:r.k,lim,bt:h('button',{type:'button',class:'cartao-lin',onclick:()=>verCartao(r.mes,r.k),title:'Ver a fatura '+nomeDoCartao(r.k)+' de '+nomeMes(r.mes)},
        h('span',{class:'icq acc','aria-hidden':'true'},svgIco('cartao',20)),
        h('span',{class:'cl-meio'},h('span',{class:'cl-t'},nomeDoCartao(r.k)),h('span',{class:'cl-d'},chip(r.st.txt,r.st.cls),h('span',null,h('span',{class:'cl-fd'},'fatura de '),mesAbr(r.mes))),
          h('span',{class:'cl-n num'},det),pg?h('span',{class:'cl-n cl-pg num'},pg):null),
        h('span',{class:'cl-dir'},h('b',{class:'num'},brl(r.tot)),h('small',{class:'so-tela'},'ver ›')))}})
      .reduce((a,o)=>{let g=a.find(z=>z.k===o.k);if(!g){g={k:o.k,lim:null,bts:[]};a.push(g)}if(o.lim)g.lim=o.lim;g.bts.push(o.bt);return a},[])
      .map(g=>[g.lim,h('div',{class:'cartao-grupo'},h('div',{class:'cg-cab'},h('span',{class:'icq acc','aria-hidden':'true'},svgIco('cartao',20)),h('b',null,nomeDoCartao(g.k))),g.bts)])),
    comoCalc(vistos.size?'O limite é a conta de hoje pelas compras lançadas: as já feitas e ainda não pagas, com as parcelas que vão vencer. '+(u.estimado?'Cada fatura conta como paga quando o vencimento passa. ':'A fatura libera o limite quando é marcada como paga. ')+'Pode diferir do banco por juros e compras ainda não lançadas.':null,hojeM?'Para cada cartão, a fatura que está aberta hoje (o que já foi comprado nela) e as fechadas que ainda não foram pagas. O programado são contas fixas no cartão que ainda vão ser cobradas. Toque para ver as compras e os pagamentos.'
      :'Faturas de '+nomeMes(m)+' de cada cartão. Toque para ver as compras e os pagamentos.'));
  /* se todos os limites já apareceram aqui, o quadro separado de limite não precisa aparecer */
  sec.limitesJuntos=lims.length>0&&lims.every(z=>[...vistos].some(k=>z.nome===nomeDoCartao(k)));sec.classList.add('cartoes-dest');return sec}
/* a fatura de um cartão para ver: compras feitas, o que está programado para descontar e os pagamentos (antes ou depois do fechamento) */
/* conferir a fatura com o valor que o app do banco mostra: diz se bate e o que costuma explicar a diferença */
function conferirBanco(r){if(!r.feitas.length&&!r.prev.length)return null;
  const inp=h('input',{type:'text',inputmode:'numeric',id:'conf-banco',class:'conf-inp',placeholder:'R$ 0,00',autocomplete:'off'}),res=h('div',{class:'conf-res','aria-live':'polite'});mascaraMoeda(inp);
  const nome=x=>'planejado' in x?x.nome:(x.descricao||x.categoria),lista=L=>h('div',{class:'vg-dados prev-lst'},L.slice(0,6).map(x=>h('div',{class:'vg-lin'},h('span',null,(dataItem(x)?diaMes(dataItem(x))+' · ':'')+nome(x)),h('b',{class:'num'},brl(valorCompra(x))))));
  const calcular=()=>{res.replaceChildren();const v=parseMoney(inp.value);if(v==null||!(v>=0)||!inp.value)return;const d=r.tot-Math.round(v*100);
    if(!d){res.append(h('p',{class:'conf-ok'},svgIco('check',16),' Bate com o banco.'));return}
    /* o banco às vezes mostra a fatura já descontando o que foi pago (pagamento antecipado): a diferença é esse pagamento, não uma compra a mais */
    const pg=[r.pagoAntes,r.pago].filter((p,i,a)=>p>0&&a.indexOf(p)===i).find(p=>d===p);
    if(pg){res.append(h('p',{class:'conf-ok'},svgIco('check',16),' Bate com o banco: ele mostra a fatura já descontando o que foi pago (',h('b',{class:'num'},brl(pg)),').'));return}
    if(d>0){const igual=r.feitas.filter(x=>valorCompra(x)===d),rec=r.feitas.filter(x=>!('planejado' in x)&&x.data&&x.data>=addDias(hoje(),-3));
      res.append(h('div',null,h('p',{class:'conf-dif'},'O app tem ',h('b',{class:'num'},brl(d)),' a mais que o banco.'),
        igual.length?[h('p',{class:'note'},'Do mesmo valor da diferença (ainda não passou no banco, ou foi lançado duas vezes?):'),lista(igual)]:null,
        rec.length?[h('p',{class:'note'},'Compras dos últimos 3 dias, que o banco às vezes ainda não mostra:'),lista(rec)]:null,
        r.pago?h('p',{class:'note'},'Se o banco mostra a fatura já descontando o que foi pago ('+brl(r.pago)+'), compare com '+brl(Math.max(0,r.tot-r.pago))+'.'):null,
        h('p',{class:'note'},'Confira também compra lançada no cartão errado ou com valor diferente, ou estorno que o banco já abateu: diminua o valor da compra estornada (ou apague-a, se o estorno foi total).')))}
    /* tudo dentro de um h(): ele abre as listas e ignora o que é nulo (o append do navegador escreveria "[object ...]") */
    else res.append(h('div',null,h('p',{class:'conf-dif'},'O banco tem ',h('b',{class:'num'},brl(-d)),' a mais que o app.'),
      r.prev.length?[h('p',{class:'note'},'O banco pode já ter cobrado uma conta fixa que aqui ainda está programada:'),lista(r.prev)]:null,
      h('p',{class:'note'},'Ou falta lançar uma compra aqui, ou é parcela, anuidade, juros ou tarifa.')))};
  inp.addEventListener('input',calcular);
  return h('details',{class:'fat-det conf-banco'},h('summary',null,'Conferir com o banco'),
    h('label',{for:'conf-banco',class:'note'},'Digite o valor da fatura'+(r.aberta?' parcial':'')+' que aparece no app do banco:'),inp,res)}
function verCartao(mes,k){const volta=()=>voltarDepois(()=>verCartao(mes,k));const dlg=$('#dlg'),r=resumoFatura(mes,k),dv=vencFatura(mes,k);
  if(!dlg.open){const kf=chaveFoco(document.activeElement);if(kf)dlg.addEventListener('close',()=>setTimeout(()=>voltarFoco(kf),80),{once:true})}
  const lin=(a,b,cls)=>h('div',{class:'vg-lin'+(cls?' '+cls:'')},h('span',null,a),h('b',{class:'num'},b));
  const item=g=>'planejado' in g
    ?h('button',{type:'button',class:'fat-item',onclick:()=>{verRegistro('contas',g);volta()},title:'Ver a conta'},h('span',{class:'fd num'},diaMes(dataItem(g))),
      h('span',{class:'ft'},g.nome,h('small',null,contaCobrada(g)?'conta fixa':'conta fixa: entra na fatura em '+diaMes(dataItem(g)))),h('b',{class:'num'+(contaCobrada(g)?'':' prevista')},brl(contaValor(g))))
    :h('button',{type:'button',class:'fat-item',onclick:()=>{verGasto(g);volta()},title:'Ver a compra'},h('span',{class:'fd num'},diaMes(g.data)),
      h('span',{class:'ft'},(g.descricao||g.categoria)+(g.parcelas>1&&g.parcela?' ('+g.parcela+'/'+g.parcelas+')':''),h('small',null,[g.descricao?g.categoria:'',g.quem].filter(Boolean).join(' · '))),h('b',{class:'num'},brl(cents(g.valor))));
  const sec=(t,v,corpo)=>h('section',{class:'vc-sec'},h('div',{class:'itens-cab'},h('span',{class:'lbl'},t),v!=null?h('span',{class:'num vg-soma'},v):null),corpo);
  const pagar=()=>formFatura(mes,k,r.tot,null,{novo:true,antecipar:r.aberta});
  dlg.replaceChildren(h('div',{class:'folha ver-gasto ver-cartao'},
    h('div',{class:'form-top'},h('span',{class:'alca','aria-hidden':'true'}),h('h2',{id:'dlg-title'},nomeDoCartao(k)+' · fatura de '+nomeMes(mes)),h('button',{type:'button',class:'fechar','aria-label':'Fechar',onclick:()=>dlg.close()},svgIco('fechar',20))),
    h('div',{class:'vg-valor'},h('span',null,r.aberta?'Gasto até agora':'Total da fatura'),h('b',{class:'num'},brl(r.tot)),h('small',null,chip(r.st.txt,r.st.cls))),
    h('div',{class:'vg-dados'},
      r.fech?lin(r.aberta?'Fecha em':'Fechou em',dataBR(r.fech)):null,dv?lin('Vence em',dataBR(dv)):null,
      lin('Compras já feitas ('+r.feitas.length+')',brl(r.tot)),
      r.previsto?lin('Programado para descontar ('+r.prev.length+')',brl(r.previsto)):null,r.previsto?lin('Total previsto da fatura',brl(r.tot+r.previsto)):null,
      r.pagoAntes?lin('Pago antes do fechamento',brl(r.pagoAntes),'pos'):null,r.pago-r.pagoAntes>0?lin(r.pagoAntes?'Pago depois do fechamento':'Pago',brl(r.pago-r.pagoAntes),'pos'):null,
      r.pago?lin(r.falta?'Falta pagar':'Falta pagar',brl(r.falta)):null,
      r.futuras?lin('Parcelas já lançadas nas próximas faturas',brl(r.futuras)):null),
    conferirBanco(r),
    sec('Compras feitas',r.feitas.length?brl(r.tot):null,r.feitas.length?h('div',{class:'fat-lista'},r.feitas.map(item)):h('p',{class:'note'},'Nenhuma compra lançada nesta fatura ainda.')),
    r.prev.length?sec('Programado para descontar',brl(r.previsto),[h('div',{class:'fat-lista'},r.prev.map(item)),h('p',{class:'note'},'Contas fixas no cartão que ainda não foram cobradas: somam na fatura no dia de cada uma.')]):null,
    r.pgs.length?sec(r.pgs.length===1?'Pagamento':'Pagamentos',brl(r.pago),h('div',{class:'fat-lista'},r.pgs.map(x=>h('button',{type:'button',class:'fat-item',onclick:()=>formFatura(mes,k,r.tot,x),title:'Abrir este pagamento'},
      h('span',{class:'fd num'},x.dataPago?diaMes(x.dataPago):'—'),h('span',{class:'ft'},localNome(x.local)||'Pagamento',h('small',null,r.fech?((x.dataPago||'')<r.fech?'antes do fechamento':'depois do fechamento'):(r.aberta?'fatura ainda aberta':''))),h('b',{class:'num pos'},brl(r.vals.get(x)||0)))))):null,
    h('div',{class:'actions acoes-form'},h('div',{class:'vg-sec'},h('button',{type:'button',class:'btn',onclick:()=>formGasto(null,null,{base:{forma:cfg().formas.find(isCredito)||'Crédito',cartao:k==='Crédito'?'':k}})},'Lançar compra neste cartão')),
      locais().length?(r.quit?(r.pgs.length?h('button',{type:'button',class:'btn primary salvar vg-editar',onclick:()=>formFatura(mes,k,r.tot,null)},'Ver o pagamento'):null)
        :r.tot>0||r.pago?h('button',{type:'button',class:'btn primary salvar vg-editar',onclick:pagar},r.aberta?'Antecipar pagamento':'Pagar fatura'):null):null)));
  mostraDlg(dlg);dlg.scrollTop=0;refazAoMudar(()=>verCartao(mes,k))}
/* ---------- gastos por categoria: cores, barra do mês e detalhe de uma categoria ---------- */
/* as 6 categorias que mais pesam no ano do mês aberto ganham uma cor, sempre na mesma ordem: a cor acompanha a categoria
   de um mês para o outro. As demais somam em "Outras", em cinza */
function coresCategorias(m){const ano=m.slice(0,4),tot={};for(const g of rows('gastos'))if((g.mes||'').slice(0,4)===ano){const k=g.categoria||'Outros';tot[k]=(tot[k]||0)+cents(g.valor)}
  /* v104: as contas fixas pagas contam na categoria delas também para a ordem das cores */
  for(const x of rows('contas'))if((x.mes||'').slice(0,4)===ano&&!contaFolha(x)&&contaSaiu(x)){const k=catDaConta(x);tot[k]=(tot[k]||0)+contaValor(x)}
  const o={};Object.keys(tot).sort((a,b)=>tot[b]-tot[a]||a.localeCompare(b,'pt-BR')).slice(0,6).forEach((k,i)=>{o[k]=i+1});return o}
/* o mês inteiro numa barra: um bloco por categoria (na ordem das cores), com toque para abrir a categoria */
function barraCategorias(catList,total,cores,abrir){if(!(total>0))return null;
  const com=catList.filter(x=>cores[x[0]]&&x[1]>0).sort((a,b)=>cores[a[0]]-cores[b[0]]),resto=catList.filter(x=>!cores[x[0]]&&x[1]>0),vr=sum(resto,x=>x[1]);
  const rot=(n,v)=>n+': '+brl(v)+' ('+pct(v,total)+')';
  /* a barra é um resumo para quem vê: os pedaços (alguns com poucos pixels) não entram na ordem do Tab nem no leitor de tela;
     a lista ao lado (ou "Ver todas") tem as mesmas categorias com alvo de toque inteiro. O leitor lê a divisão inteira de uma vez */
  const desc=com.concat(vr>0?[['Outras categorias',vr]]:[]).map(([n,v])=>n+' '+pct(v,total)).join(', ');
  return h('div',{class:'cat-barra',role:'img','aria-label':'Divisão dos gastos por categoria: '+desc},
    com.map(([n,v])=>h('button',{type:'button',class:'s'+cores[n],style:'flex-grow:'+v,title:rot(n,v),tabindex:'-1','aria-hidden':'true',onclick:()=>abrir(n)})),
    vr>0?h('span',{class:'s0',style:'flex-grow:'+vr,title:rot(resto.length===1?resto[0][0]:'Outras categorias ('+resto.length+')',vr),'aria-hidden':'true'}):null)}
/* orçamento da categoria: quanto resta e, no mês corrente, quanto dá por dia até o fim do mês */
function textoOrc(lim,v,m){if(v>lim)return'⚠ passou '+brl(v-lim)+' do orçamento';const r=lim-v,hj=hoje(),mh=hj.slice(0,7);
  if(m===mh){const[y,mo,d]=hj.split('-').map(Number),dias=new Date(y,mo,0).getDate()-d+1;return'restam '+brl(r)+(r>0&&dias>1?' · '+brl(Math.floor(r/dias))+' por dia':'')}
  return(m<mh?'sobrou ':'restam ')+brl(r)+' do orçamento'}
/* detalhe de uma categoria: números do período, comparação com o anterior e os gastos, que abrem para editar */
function dlgCategoria(o){
  const L=o.L.slice().sort((a,b)=>(b.data||'').localeCompare(a.data||'')||b.criado-a.criado),tot=sum(L,x=>cents(x.valor)),d=o.ant?tot-o.ant.v:0,maior=L.slice().sort((a,b)=>cents(b.valor)-cents(a.valor))[0];
  const num=(r,v,sub,cls)=>h('div',null,h('small',null,r),h('b',{class:'num'},v),sub?h('small',{class:'num'+(cls?' '+cls:'')},sub):null);
  const dlg=$('#dlg');dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},o.nome+' · '+o.titulo),
    h('div',{class:'cat-nums'},num(o.rotTotal||'Total',brl(tot),pct(tot,o.total)+' dos gastos e contas'),
      o.ant?num(o.ant.rot,brl(o.ant.v),o.ant.v?(d===0?'igual':(d>0?'▲ ':'▼ ')+brl(Math.abs(d))+(d>0?' a mais agora':' a menos agora')):'sem gastos'):null,
      o.lim?num('Orçamento do mês',brl(o.lim),textoOrc(o.lim,tot,o.mes),tot>o.lim?'neg':''):null,
      maior?num('Maior gasto',brl(cents(maior.valor)),maior.descricao||''):null),
    (()=>{const cf=L.filter(x=>x._conta),vf=sum(cf,x=>cents(x.valor));return cf.length?h('p',{class:'note num cat-fixas'},'Contas fixas pagas: '+brl(vf)+(L.length>cf.length?' · Gastos do dia a dia: '+brl(tot-vf):'')):null})(),
    o.nome===SEM_CAT_CONTA&&typeof dlgCatsContas==='function'?h('p',{class:'note'},'Estas contas ainda não têm categoria. ',h('button',{type:'button',class:'btn small ghost cat-escolher',onclick:()=>dlgCatsContas()},'Escolher as categorias')):null,
    o.lim?h('div',{class:'track',role:'img','aria-label':'Usado '+Math.round(tot/o.lim*100)+'% do orçamento'},h('i',{class:tot>o.lim?'over':'',style:'width:'+Math.min(100,tot/o.lim*100)+'%'})):null,
    L.length?[h('p',{class:'note'},L.length+(L.length===1?' lançamento. Toque para ver ou editar.':' lançamentos. Toque em um para ver ou editar.')),h('div',{class:'rows cat-rows'},L.map(x=>row({title:x.descricao||x.categoria,value:brl(cents(x.valor)),acao:'ver',onclick:()=>{if(x._conta)verRegistro('contas',x._conta);else verGasto(x);if(o.refaz)voltarDepois(o.refaz)},
      icon:icone(x.categoria),meta:[x._conta?chip('Conta fixa','acc'):null,x.forma?x.forma+(x.cartao?' '+x.cartao:''):null,dataBR(x.data).slice(0,o.variosAnos?10:5),x.quem,x.parcelas>1&&x.parcela?chip(x.parcela+'/'+x.parcelas,'acc'):chipParcConta(x),x.marcador?chipMarc(x.marcador,x.parte):null,x.marcador?chipParte(x.parte):null,x.essencial?chip('Essencial'):null]})))]
      :h('p',{class:'empty'},'Nenhum gasto nesta categoria.'),
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn cat-fechar',onclick:()=>o.voltar?o.voltar():dlg.close()},o.voltar?'Voltar':'Fechar'))));mostraDlg(dlg);if(o.refaz)refazAoMudar(o.refaz)}
function abrirCategoria(nome,m){const da=G=>G.filter(g=>(g.categoria||'Outros')===nome),c=calc(m),ant=addMes(m,-1);
  dlgCategoria({refaz:()=>abrirCategoria(nome,m),nome,titulo:nomeMes(m),rotTotal:'Total do mês',L:da(c.GC),total:c.gastosC,ant:{rot:nomeMes(ant),v:sum(da(calc(ant).GC),x=>cents(x.valor))},lim:cents((cfg().orcamentos||{})[nome]),mes:m})}
/* ---------- marcadores: um nome livre no gasto ("Viagem a Natal") que soma gastos de várias categorias e meses ---------- */
function marcadores(){const por={},de=(r,k,mm)=>por[k]=por[k]||{nome:String(r.marcador).replace(/\s+/g,' ').trim(),total:0,n:0,ini:mm,fim:mm,G:[],outros:0,ks:new Set()},
    /* o número de lançamentos conta cada compra uma vez (as parcelas de uma compra ou de uma série de conta contam 1), como nas outras telas */
    faixa=(o,mm,kc)=>{o.ks.add(kc);o.n=o.ks.size;if(mm<o.ini)o.ini=mm;if(mm>o.fim)o.fim=mm};
  /* a chave junta espaços a mais ("Casa  nova" é "Casa nova"), como o resumo da viagem e o marcadorLimpo */
  const ch=m=>norm(String(m).replace(/\s+/g,' ').trim());
  for(const g of rows('gastos')){if(!g.marcador)continue;const mv=mesVisto(g),o=de(g,ch(g.marcador),mv);o.total+=cents(g.valor);o.G.push(g);faixa(o,mv,chaveCompra('gastos',g))}
  /* conta fixa com marcador soma; entrada com marcador (reembolso) abate. O detalhe desses abre pelo resumo de viagem */
  for(const c of rows('contas')){if(!c.marcador)continue;const o=de(c,ch(c.marcador),c.mes);o.total+=contaValor(c);o.outros++;faixa(o,c.mes,chaveCompra('contas',c))}
  for(const e of rows('entradas')){if(!e.marcador)continue;const o=de(e,ch(e.marcador),e.mes);o.total-=cents(e.valor);o.outros++;faixa(o,e.mes,'entradas:'+e.id)}
  return Object.values(por).sort((a,b)=>b.fim.localeCompare(a.fim)||b.total-a.total)}
/* marcador digitado num formulário: tira espaços a mais e usa a grafia do que já existe */
function marcadorLimpo(t){const m=String(t||'').replace(/\s+/g,' ').trim();if(!m)return'';const vg=typeof viagemDoNome==='function'?viagemDoNome(m):null;if(vg)return vg.nome;const igual=marcadores().find(x=>norm(x.nome)===norm(m));return igual?igual.nome:m}
/* total do marcador (ou da viagem) em destaque, no alto do detalhe: é o número que a família quer ver */
const totalMarcador=(c,sub,carregando,nome)=>{const rot=(carregando?'Total até agora':'Total')+(nome?' · '+nome:'');
  return h('div',{class:'hero total-marc'+(c<0?' neg':''),role:'group','aria-label':rot},h('div',{class:'hero-top'},h('span',null,rot),h('strong',{class:'num'},brl(c))),sub?h('p',{class:'hero-info num'},sub):null)};
/* total de um marcador em todos os meses, o mesmo número do detalhe: com viagem cadastrada (ou com conta fixa e entrada), o resumo
   da viagem; marcador só de gastos, a lista de marcadores. null se não há nada com esse nome */
function totalDoMarcador(nome){const ch=norm(String(nome||'').replace(/\s+/g,' ').trim());if(!ch)return null;
  const um=marcadores().find(x=>norm(x.nome)===ch),vg=typeof viagemDoNome==='function'?viagemDoNome(nome):null,v=vg||(um&&um.outros?{nome:um.nome}:null);
  if(v&&typeof Viagem!=='undefined'&&typeof lancViagem==='function'){const r=Viagem.resumoViagem(lancViagem(),v);return{nome:v.nome,c:cents(r.total),n:r.lancamentos,ini:um?um.ini:'',fim:um?um.fim:''}}
  return um?{nome:um.nome,c:um.total,n:um.n,ini:um.ini,fim:um.fim}:null}
/* nomes para escolher: marcadores já usados e viagens cadastradas (mesmo sem gasto ainda), do mais recente para o mais antigo */
function nomesMarcadores(){const vd=n=>typeof viagemDoNome==='function'?viagemDoNome(n):null;
  const M=marcadores().map(x=>{const v=vd(x.nome);return{nome:v?v.nome:x.nome,k:String(x.fim||'')}}),vs=typeof viagensCfg==='function'?viagensCfg():[];
  for(const v of vs)if(!M.some(x=>norm(x.nome)===norm(v.nome)))M.push({nome:v.nome,k:String(v.fim||'').slice(0,7)});
  return M.sort((a,b)=>b.k.localeCompare(a.k)).map(x=>x.nome)}
/* parte do marcador (opcional): aparece com um marcador escolhido, com as partes dele em botões de um toque. Parte nova digitada aqui entra na lista dele ao salvar */
/* ef(v): o marcador que o lançamento vai ter (no gasto novo durante uma viagem cadastrada, o nome dela, mesmo com o campo vazio) */
const campoParte=ef=>{const mk=v=>String((ef?ef(v):v.marcador)||'').trim();return{name:'parte',label:'Parte do marcador (opcional)',type:'custom',mais:true,mostraAoMudar:true,showIf:v=>!!mk(v),
  render(val,o){const inp=h('input',{id:'f-parte',type:'text',value:val||'',maxLength:30,autocomplete:'off'}),bts=h('div',{class:'marc-bts',role:'group','aria-label':'Escolher uma parte deste marcador'}),dica=h('small',null,'');
    const nn=t=>norm(String(t==null?'':t).replace(/\s+/g,' ').trim());let ult=null,mAnt=null;
    const marca=()=>{for(const b of bts.children)b.setAttribute('aria-pressed',String(!!nn(inp.value)&&nn(inp.value)===nn(b.textContent)))};
    const atualizar=()=>{const m=mk(o.vals()),L=m&&typeof partesDe==='function'?partesDe(m):[],sig=nn(m)+'|'+L.join('|');
      /* sem marcador ao abrir, a parte começa vazia. Trocou de marcador (mesmo passando por vazio no meio): a parte do anterior que não existe
         no novo sai (não leva "Uber" do Natal para a Reforma). mAnt é o último marcador preenchido */
      if(mAnt===null&&!nn(m))inp.value='';
      if(nn(m)){if(mAnt&&nn(m)!==mAnt&&nn(inp.value)&&!L.some(p=>nn(p)===nn(inp.value)))inp.value='';mAnt=nn(m)}else if(mAnt===null)mAnt='';
      if(sig!==ult){ult=sig;bts.replaceChildren(...L.map(p=>h('button',{type:'button',class:'marc-bt','aria-pressed':'false',onclick(){inp.value=nn(inp.value)===nn(p)?'':p;inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change'));marca()}},p)));
        bts.hidden=!L.length;dica.textContent=L.length?'Separa o marcador em partes. Continua somando no total do marcador.':'Este marcador ainda não tem partes: digite uma ("Uber", "Presentes") e ela entra na lista dele.'}
      marca()};
    inp.addEventListener('input',marca);
    return{el:inp,wrap:h('div',{class:'fld'},h('label',{for:'f-parte'},'Parte do marcador (opcional)'),inp,bts,dica),get:()=>inp.value.replace(/\s+/g,' ').trim(),atualizar}}}};
/* grava a parte só com marcador, na grafia que já existe; e lembra a parte nova na lista do marcador */
/* parcela de um pagamento fora do cartão (conta fixa com marcador em vários meses, ou um gasto marcado como uma delas): "3/10" */
const parcConta=x=>x&&x.parcN>0&&x.parcT>1&&!x.parcelas?x.parcN+'/'+x.parcT:'';
const chipParcConta=x=>{const t=parcConta(x);return t?h('span',{class:'chip acc',title:'Parcela '+x.parcN+' de '+x.parcT},t):null};
/* série de parcelas de um pagamento (mesmo nome, marcador e total de parcelas): "Parcela 3 de 10 · faltam …" e "Excluir esta e as próximas" */
const chaveSerie=x=>norm(String(x.nome||'').replace(/\s+/g,' ').trim())+'|'+norm(String(x.marcador||'').replace(/\s+/g,' ').trim())+'|'+x.parcT+'|'+(x.ate||'');
const serieConta=x=>parcConta(x)?rows('contas').filter(c=>parcConta(c)&&c.parcT===x.parcT&&chaveSerie(c)===chaveSerie(x)).sort((p,q)=>p.parcN-q.parcN):[];
/* a mesma compra conta uma vez em todas as telas: as parcelas no cartão (grupo) e a série de parcelas de uma conta */
const chaveCompra=(col,x)=>col==='gastos'&&x.grupo?'g:'+x.grupo:col==='contas'&&parcConta(x)?'s:'+chaveSerie(x):col+':'+x.id;
/* situação da parcela de uma conta (3/10): paga em dd/mm, programada, atrasada ou a pagar */
const chipSitParc=x=>{if(!x||!x.mes||!parcConta(x)||contaCredito(x)||contaFolha(x))return null;if(contaProgramada(x))return chip('programada para '+diaMes(x.dataPago),'late');
  if(x.pago)return chip(x.dataPago?'paga em '+diaMes(x.dataPago):'paga','ok');return vencConta(x)<hoje()?chip('atrasada','vencida'):chip('a pagar')};
const pareParte=v=>{v.parte=v.marcador&&typeof parteLimpa==='function'?parteLimpa(v.marcador,v.parte):''};
const fimParte=o=>{if(!o.marcador||!o.parte)delete o.parte};
const lembraParte=o=>{if(o.marcador&&o.parte&&typeof lembrarParte==='function')lembrarParte(o.marcador,o.parte)};
const campoMarcador=()=>({name:'marcador',label:'Marcador (opcional)',max:30,lista:nomesMarcadores(),atalhos:true,hint:'Liga este lançamento a uma viagem ou a outro marcador ("Férias de janeiro", "Reforma").',mais:true});
/* op.noMes {m, total}: aberto pelo card de Saídas (só aquele mês): a tela avisa que o total soma todos os meses e mostra o do mês */
const notaNoMes=op=>{if(!op||!op.noMes)return null;const m=op.noMes.m,g=cardsSaidas(m).marcs.find(x=>x.k===op.noMes.k)||{total:0,aPagar:0};
  return h('p',{class:'note num'},'Total somando todos os meses · em '+nomeMes(m)+': '+brl(g.total)+(g.aPagar?' nas saídas, '+brl(g.aPagar)+' a pagar':''))};
function abrirMarcadores(qual,op){
  if(qual&&typeof viagemDoNome==='function'&&viagemDoNome(qual)){abrirViagem(qual,op);return}
  const dlg=$('#dlg'),M=marcadores(),um=qual&&M.find(x=>norm(x.nome)===norm(qual)),
    /* marcador com conta fixa ou entrada: o detalhe é o resumo de viagem, que sabe mostrar e abrir os três tipos */
    _v=um&&um.outros&&typeof abrirViagem==='function'?(abrirViagem(um.nome,op),true):false,mesCurto=m=>MESES_ABR[Number(m.slice(5))-1]+'/'+m.slice(2,4);
  const fechar=h('div',{class:'actions'},h('div',{class:'left'},um?h('button',{type:'button',class:'btn ghost',onclick:()=>abrirMarcadores()},'‹ Todos'):null),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'));
  if(_v)return;
  if(um){const cats={};for(const g of um.G)cats[g.categoria||'Outros']=(cats[g.categoria||'Outros']||0)+cents(g.valor);
    /* organizado em partes: os gastos ficam só dentro de cada parte (sem a lista geral e sem as etiquetas de categoria) */
    const pt=typeof temPartes==='function'&&temPartes(um.nome);
    const L=um.G.slice().sort((a,b)=>(b.data||'').localeCompare(a.data||'')||b.criado-a.criado);
    dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},um.nome),
      (c=>totalMarcador(um.total,um.n+(um.n===1?' gasto':' gastos')+(um.ini===um.fim?' · '+nomeMes(um.ini):' · de '+mesCurto(um.ini)+' a '+mesCurto(um.fim))+(c?' · ainda carregando os outros anos…':''),c))(S.mode==='cloud'&&(!S.anosOk||(typeof anosTodos==='function'&&anosTodos().length>0))),
      pt?null:h('div',{class:'tags'},Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([k,v])=>h('span',{class:'tag fixa num'},k+' · '+brl(v)))),
      notaNoMes(op),resumoPago(um.nome),blocoOrc(um.nome,()=>abrirMarcadores(um.nome,op)),secaoPartes(um.nome,()=>abrirMarcadores(um.nome,op)),
      pt?null:h('div',{class:'rows cat-rows'},L.map(x=>row({title:x.descricao||x.categoria,value:brl(cents(x.valor)),acao:'ver',onclick:()=>{verGasto(x);voltarDepois(()=>abrirMarcadores(um.nome,op))},icon:icone(x.categoria),meta:[x.descricao?x.categoria:'',x.forma+(x.cartao?' '+x.cartao:''),dataBR(x.data),x.quem,x.parcelas>1&&x.parcela?chip(x.parcela+'/'+x.parcelas,'acc'):null,x.parte?chip(x.parte):null]}))),fechar))}
  else dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},'Marcadores'),
    h('p',{class:'note'},'O marcador é um nome livre que você põe no gasto, em "Mais opções". Aqui aparece o total de cada um, somando todos os meses.'+(S.mode==='cloud'&&!S.anosOk?' Ainda carregando os outros anos…':'')),
    M.length?h('div',{class:'rows cat-rows'},M.map(x=>row({title:x.nome,icon:'marcador',value:brl(x.total),acao:'ver ›',onclick:()=>abrirMarcadores(x.nome),meta:[x.n+(x.outros?(x.n===1?' lançamento':' lançamentos'):(x.n===1?' gasto':' gastos')),x.ini===x.fim?nomeMes(x.ini):'de '+mesCurto(x.ini)+' a '+mesCurto(x.fim)]})))
      :h('p',{class:'empty'},'Nenhum gasto com marcador ainda.'),fechar));
  mostraDlg(dlg)}
/* ---------- calendário de vencimentos do mês: contas fixas pelo dia e faturas pelo vencimento do cartão ---------- */
function vencimentosDoMes(m){const[y,mo]=m.split('-').map(Number),ult=new Date(y,mo,0).getDate(),out=[],comLocais=locais().length>0;
  for(const x of rows('contas'))if(x.mes===m&&!contaCredito(x)&&!contaFolha(x))out.push({dia:x.dia?Math.min(x.dia,ult):0,nome:x.nome,v:contaValor(x),pago:!!x.pago,abrir:()=>verRegistro('contas',x),tipo:'Conta fixa'});
  /* a fatura aparece no mês em que vence (mesVencFatura: no mês dela com fechamento e vencimento nos Ajustes; senão, no seguinte): olha as faturas de m-1 e m */
  /* os mesmos cartões da aba Contas (inclui cartão que saiu dos Ajustes mas tem fatura) */
  for(const mf of[addMes(m,-1),m])for(const ct of cartoesDaFatura(mf)){const t=totalFatura(mf,ct);if(!(t>0))continue;const vf=vencFatura(mf,ct);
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
    h('div',{class:'rows'},its.map(v=>row({title:v.nome,value:brl(v.v),onclick:()=>{v.abrir();voltarDepois(()=>abrirCalendario(m))},acao:'ver ›',meta:[v.tipo,v.semSit?null:v.pago?chip('Paga','ok'):v.parcial?chip('Paga em parte: '+brl(v.parcial),'acc'):d&&m+'-'+pad(d)<hj?chip('Atrasada','vencida'):chip('A pagar')]}))));
  dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},'Vencimentos de '+nomeMes(m)),
    V.length?[h('p',{class:'note num'},'A pagar: '+brl(aPagar)+' · Pago: '+brl(pago)),
      h('div',{class:'cal',role:'group','aria-label':'Dias de '+nomeMes(m)},['D','S','T','Q','Q','S','S'].map(x=>h('span',{class:'cal-sem','aria-hidden':'true'},x)),cels),
      h('p',{class:'note cal-leg'},'• a pagar   ! atrasado   ✓ pago. Toque no dia para ver o que vence.'),
      h('div',{class:'cal-lista'},Object.keys(porDia).map(Number).sort((a,b)=>(a||99)-(b||99)).map(d=>grupo(d,porDia[d])))]
      :h('p',{class:'empty'},'Nenhuma conta fixa nem fatura vencendo em '+nomeMes(m)+'. As contas aparecem pelo dia de vencimento e as faturas pelo dia de vencimento do cartão (Ajustes).'),
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));mostraDlg(dlg);refazAoMudar(()=>abrirCalendario(m))}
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
      /* pagamento novo: confere no banco (e na tela) se outro pagamento desta fatura entrou depois que o formulário abriu (o outro celular
         pagou ao mesmo tempo). Se com este a fatura passa do total, avisa uma vez; Salvar de novo registra assim mesmo */
      if(!it){const meu=idDoForm('pag'),abertos=new Set(pgs.map(x=>x.id));let L=rows('movs').filter(x=>x.tipo==='fatura'&&x.mes===m&&x.cartao===cartao);
        if(S.mode==='cloud'){try{const{data,error}=await sb.from('registros').select('id,dados').eq('col','movs').eq('dados->>tipo','fatura').eq('dados->>mes',m).eq('dados->>cartao',cartao);
          if(!error&&data)L=data.map(r=>Object.assign({},r.dados,{id:r.id}))}catch(_){}}
        L=listaPagamentos(L.filter(x=>x.id!==meu));const novos=L.filter(x=>!abertos.has(x.id));
        if(novos.length){const tot=totalFatura(m,cartao),vs=valoresPagamentos(L,tot),pago=sum(L,x=>vs.get(x)),sig=novos.map(x=>x.id).sort().join();
          if(pago+cents(v.valor)>tot&&formFatura.confirmado!==sig){formFatura.confirmado=sig;
            throw{field:1,message:'Esta fatura recebeu '+(novos.length===1?'outro pagamento':novos.length+' outros pagamentos')+' ('+brl(sum(novos,x=>vs.get(x)))+(novos[0].dataPago?' em '+dataBR(novos[0].dataPago):'')+') depois que você abriu este formulário: já foram pagos '+brl(pago)+' de '+brl(tot)+'. '+(pago>=tot?'A fatura já está quitada. ':'Faltam '+brl(tot-pago)+'. ')+'Feche para conferir, ou toque em Salvar de novo para registrar este pagamento assim mesmo.'}}}}
      if(it){await put('movs',Object.assign({},it,{local:v.local,dataPago:v.dataPago,valor:v.valor}));avisoSalvo('movs',it.id,it,'Pagamento da fatura salvo: '+brl(cents(v.valor))+'.')}
      else{/* código próprio: um Desfazer ou outro aparelho registrando ao mesmo tempo nunca sobrescreve outro pagamento */
        const ids=await putMany('movs',[{id:newId('pag'),tipo:'fatura',mes:m,cartao,local:v.local,dataPago:v.dataPago,valor:v.valor,criado:Date.now()}],{novo:true});
        if(ids&&ids[0])avisoSalvo('movs',ids[0],null,'Pagamento da fatura lançado: '+brl(cents(v.valor))+'.')}},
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
function abrirRegistro(col,x,direto){
  if(!direto&&(col==='entradas'||col==='gastos'||col==='contas'||col==='reservas'||col==='movs'&&x.tipo==='transf')){verRegistro(col,x);return}
  if(col==='entradas')formEntrada(x);else if(col==='gastos')verGasto(x);else if(col==='contas')formConta(x);else if(col==='reservas')formReserva(x);
  else if(col==='movs'){if(x.tipo==='transf')formTransf(x);else formFatura(x.mes,x.cartao,totalFatura(x.mes,x.cartao),x)}}
/* compras de uma fatura (mês + cartão), na ordem da data */
const dataItem=x=>{if(!('planejado' in x))return x.data||'';if(/^\d{4}-\d\d-\d\d$/.test(x.dataCartao||''))return x.dataCartao;const[y,mo]=x.mes.split('-').map(Number);return x.mes+'-'+pad(Math.min(x.dia||1,new Date(y,mo,0).getDate()))};
const comprasFatura0=(m,cartao)=>rows('gastos').filter(g=>isCredito(g.forma)&&g.mes===m&&cartaoKey(g)===cartao)
  .concat(rows('contas').filter(c=>contaCredito(c)&&mesFaturaConta(c)===m&&cartaoKey(c)===cartao)).sort((a,b)=>dataItem(a).localeCompare(dataItem(b))||a.criado-b.criado);
/* índice "mês|cartão" -> compras (gastos e contas no cartão) já ordenadas; vale só enquanto existe o memoSaldos do desenho
   (criado no começo do render e apagado no fim), então nunca fica velho. Devolve cópia da lista */
let memoFat=null,memoFatDe=null;
function indiceFatura(){if(!memoSaldos)return null;if(memoFatDe===memoSaldos)return memoFat;
  const por=new Map(),cart=new Map(),grupo=new Map(),add=(mes,ct,x)=>{const k=mes+'|'+ct;let l=por.get(k);if(!l){por.set(k,l=[]);let c=cart.get(mes);if(!c)cart.set(mes,c=new Set());c.add(ct)}l.push(x)};
  for(const g of rows('gastos'))if(isCredito(g.forma)){const ct=cartaoKey(g);add(g.mes,ct,g);if(g.grupo){let l=grupo.get(ct);if(!l)grupo.set(ct,l=[]);l.push(g)}}
  for(const c of rows('contas'))if(contaCredito(c))add(mesFaturaConta(c),cartaoKey(c),c);
  for(const l of por.values())l.sort((a,b)=>dataItem(a).localeCompare(dataItem(b))||a.criado-b.criado);
  memoFat={por,cart,grupo};memoFatDe=memoSaldos;return memoFat}
const comprasFatura=(m,cartao)=>{const ix=indiceFatura();return ix?(ix.por.get(m+'|'+cartao)||[]).slice():comprasFatura0(m,cartao)};
const totalFatura=(m,cartao)=>sum(comprasFatura(m,cartao).filter(contaCobrada),valorCompra);
function detalheFatura(m,cartao,aberto,volta){const vol=()=>{if(volta)voltarDepois(volta)};const L=comprasFatura(m,cartao);if(!L.length)return null;const prev=L.filter(x=>!contaCobrada(x));
  return h('details',{class:'fat-det',open:!!aberto},h('summary',null,'Ver '+(L.length===1?(L[0].planejado!=null?'a conta':'a compra'):(L.some(x=>'planejado' in x)?'os '+L.length+' lançamentos':'as '+L.length+' compras'))+' ('+brl(sum(L.filter(contaCobrada),valorCompra))+(prev.length?' + '+brl(sum(prev,valorCompra))+' previsto':'')+')'),
    h('div',{class:'fat-lista'},L.map(g=>'planejado' in g
      ?h('button',{type:'button',class:'fat-item',onclick:()=>{verRegistro('contas',g);vol()},title:'Ver a conta'},h('span',{class:'fd num'},g.dia?'dia '+pad(g.dia):'—'),
        h('span',{class:'ft'},g.nome,h('small',null,(contaCobrada(g)?'conta fixa':'conta fixa prevista: soma na fatura em '+diaMes(dataItem(g)))+(g.quem?' · '+g.quem:''))),h('b',{class:'num'+(contaCobrada(g)?'':' prevista')},brl(contaValor(g))))
      :h('button',{type:'button',class:'fat-item',onclick:()=>{verGasto(g);vol()},title:'Ver a compra'},h('span',{class:'fd num'},diaMes(g.data)),
        h('span',{class:'ft'},(g.descricao||g.categoria)+(g.parcelas>1&&g.parcela?' ('+g.parcela+'/'+g.parcelas+')':''),g.quem?h('small',null,g.quem):null),h('b',{class:'num'},brl(cents(g.valor)))))))}
/* fatura tocada na lista de gastos: com locais, abre o pagamento (com as compras); sem locais, só as compras */
function verFatura(m,cartao){
  if(locais().length){formFatura(m,cartao,totalFatura(m,cartao),null);return}
  const dlg=$('#dlg');dlg.replaceChildren(h('div',{class:'folha'},h('h2',{id:'dlg-title'},'Fatura '+(cartao==='Crédito'?'do crédito':cartao)+' de '+nomeMes(m)),detalheFatura(m,cartao,true,()=>verFatura(m,cartao))||h('p',{class:'empty'},'Nenhuma compra nesta fatura.'),
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));mostraDlg(dlg);refazAoMudar(()=>verFatura(m,cartao))}
/* conta paga com um toque: data de hoje e o local de costume; o aviso deixa desfazer ou trocar */
function pagarConta(x,cb){if(cb)cb.checked=false;formPagarConta(x)}
/* pagar conta fixa: valor (o planejado já vem preenchido), data e de onde saiu; o aviso deixa desfazer */
function formPagarConta(x){const hj=hoje(),mp0=mesDaData(x.dataPago||hj,x.mes),comLocal=locais().length>0,conf=cfg(),pl=cents(x.planejado);faltaSeguintes(x.mes);const segAbrir=contasSeguintes(x,x.ate);
  /* formas para pagar uma conta: as dos Ajustes menos o auxílio-alimentação e o desconto em folha; no crédito ela vai para a fatura */
  const formas=conf.formas.filter(f=>!formaVale(f)&&!contaFolha({forma:f})),fz0=formas.includes(x.forma)&&!isCredito(x.forma)?x.forma:formas.includes('Pix')?'Pix':formas.filter(f=>!isCredito(f))[0]||'';
  const cred=v=>isCredito(v.forma),ini0=localValido(x.local)&&localDe(x.local).tipo!=='beneficio'&&localAtivo(x.local,mp0)?x.local:localDefault(mp0);
  openForm({title:'Pagar '+x.nome+' de '+nomeMes(x.mes),focus:'valorP',
    values:{valorP:contaValor(x)/100,forma:fz0,cartao:x.cartao||conf.cartoes[0]||'',dataPago:x.dataPago||hj,local:comLocal?localConta(fz0,quemDefault(),ini0,mp0):''},
    aoMudar(nome,ctl,vals){if(nome==='forma'&&ctl.local){const v=vals();if(!cred(v))ctl.local.el.value=localConta(v.forma,quemDefault(),ctl.local.el.value,mesDaData(v.dataPago||hj,x.mes))}},
    fields:[{name:'previsto',type:'info',text:v=>{const d=cents(v.valorP)-pl;return 'Previsto: '+brl(pl)+(v.valorP==null||v.valorP===''||!d?'':d>0?' · pagando '+brl(d)+' a mais':' · pagando '+brl(-d)+' a menos')}},
      {name:'valorP',label:'Valor pago',type:'money',required:true,half:true,hint:'Mudou este mês? Troque aqui.'},
      {name:'proximos',label:'Usar este valor também nos próximos meses',type:'check',showIf:v=>segAbrir.length>0&&v.valorP!=null&&cents(v.valorP)!==pl},
      {name:'avisoProx',type:'info',text:v=>v.proximos&&segAbrir.length&&v.valorP!=null&&cents(v.valorP)!==pl?'O previsto de '+segAbrir.length+(segAbrir.length===1?' mês':' meses')+' ('+faixaMeses(segAbrir)+') passa a '+brl(cents(v.valorP))+'. Os meses já pagos ficam como estão.':''},{name:'dataPago',label:'Data do pagamento',type:'date',required:true,half:true},
      {name:'forma',label:'Forma de pagamento',type:'select',options:formas.map(f=>[f,f]),half:true},
      {name:'cartao',label:'Cartão',type:'select',options:[['','Sem cartão definido']].concat(conf.cartoes.map(k=>[k,k])),showIf:v=>cred(v)&&conf.cartoes.length>0,half:true},
      {name:'avisoCartao',type:'info',text:v=>cred(v)?'Cobrada no cartão na data acima: vai para a fatura '+(v.cartao?'do cartão '+v.cartao:'do crédito')+' de '+nomeMes(mesFaturaConta({mes:x.mes,cartao:v.cartao,dataCartao:v.dataPago||hj}))+' e sai do saldo quando a fatura for paga.':''}]
      .concat(localCampoConta('De onde saiu o dinheiro',{showIf:v=>!cred(v)},null)),
    async onSave(v){const antes=Object.assign({},x),val=cents(v.valorP)===pl?null:v.valorP,prox=!!v.proximos&&val!=null;let o;
      if(prox&&faltaSeguintes(x.mes))throw{field:1,message:'Ainda carregando os próximos meses. Tente de novo em instantes.'};
      if(cred(v)){if(!/^\d{4}-\d\d-\d\d$/.test(v.dataPago||''))throw{field:1,message:'Informe o dia da cobrança no cartão.'};
        o=Object.assign({},x,{forma:v.forma,pago:false,dataPago:'',dataCartao:v.dataPago,quem:quemDefault(),valor:val},comLocal?{local:''}:{});if(v.cartao)o.cartao=v.cartao;else delete o.cartao}
      else{const mp=mesDaData(v.dataPago,x.mes),ini=inicioLocais();
        if(comLocal){if(localDe(v.local)&&localDe(v.local).tipo==='beneficio')throw{field:1,message:'Conta fixa não se paga com o cartão de auxílio-alimentação. Escolha outro local.'};
          if(ini&&!v.local&&x.mes>=ini&&mp<addMes(ini,-1))throw{field:1,message:'A data do pagamento é anterior a '+nomeMes(addMes(ini,-1))+'. Confira o ano.'};
          exigirLocalAtivo(v.local,mp,antesDosLocais(mp,x.mes))}
        o=Object.assign({},x,{forma:v.forma,pago:true,dataPago:v.dataPago,quem:quemDefault(),valor:val},comLocal?{local:v.local||''}:{});delete o.cartao;delete o.dataCartao}
      await put('contas',o);if(!cred(v)&&v.local)localLembrar(v.local);
      const rs={feitos:[],pulados:[]};let erroS=false;if(prox){try{await aplicarSeguintes(contasSeguintes(x,x.ate),{planejado:v.valorP},rs)}catch(e){erroS=true}}
      const msg=(cred(v)?x.nome+': vai na fatura '+(v.cartao||'do crédito')+'.':x.nome+': paga'+(v.local?' com '+localNome(v.local):'')+(v.dataPago!==hoje()?' em '+dataBR(v.dataPago):'')+'.')+msgSeguintes(rs)+(erroS?' Parei antes do fim (alteração em outro aparelho?): confira os meses seguintes.':'');
      toastAcao(msg,[['Desfazer',async()=>{const cur=rows('contas').find(r=>r.id===x.id);if(!cur)return;
        const vol=Object.assign({},cur,{forma:antes.forma,pago:!!antes.pago,dataPago:antes.dataPago||'',quem:antes.quem||'',local:antes.local||'',valor:antes.valor!=null?antes.valor:null});if(antes.cartao)vol.cartao=antes.cartao;else delete vol.cartao;if(antes.dataCartao)vol.dataCartao=antes.dataCartao;else delete vol.dataCartao;
        try{await put('contas',vol);if(rs.feitos.length)await desfazerSeguintes(rs.feitos);toast('Pagamento desfeito.')}catch(_){}}]])}})}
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
      /* deixa o local de saída negativo: avisa antes (valor digitado errado); tocar em Salvar de novo confirma */
      {const sl=saldosLocais(mes),x=sl&&!sl.falta&&sl.linhas?sl.linhas.find(y=>y.l.id===v.de&&y.ativo):null;
        if(x){const fim=x.fim-cents(v.valor)+(it&&it.de===v.de&&it.mes===mes?cents(it.valor):0),sig=v.de+'|'+cents(v.valor)+'|'+mes;
          if(fim<0&&formTransf.confirmado!==sig){formTransf.confirmado=sig;throw{field:1,message:'"'+localRot(x.l)+'" fica com '+brl(fim)+' no fim de '+nomeMes(mes)+' depois desta transferência. Confira o valor; para transferir mesmo assim, toque em Salvar de novo.'}}}}
      const o=Object.assign({},it,v,{tipo:'transf',mes,criado:it?it.criado:Date.now()}),id=await put('movs',o);formTransf.confirmado=null;
      avisoSalvo('movs',id,it||null,(it?'Transferência salva: ':'Transferência lançada: ')+brl(cents(o.valor))+'.',mes)},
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
      h('div',{class:'loc-det num'},h('span',null,(x.novo?'Saldo inicial: ':'Veio de '+ant+': ')+brl(x.vindo)),h('span',null,'↑ Entrou: '+brl(x.entrou)),h('span',null,'↓ Saiu: '+brl(x.saiu)),
        x.aEntrar?h('span',{class:'loc-prog'},'⏳ A receber: '+brl(x.aEntrar)):null,x.aSair?h('span',{class:'loc-prog'},'⏳ Programado para sair: '+brl(x.aSair)):null))};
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
    /* local que começa a contar neste mês: o saldo inicial dele entra no "Começou o mês com" e precisa de linha própria para a conta fechar */
    s.temAnterior&&s.linhas.some(x=>x.ativo&&x.novo&&x.vindo)?leg('Saldo inicial de '+(s.linhas.filter(x=>x.ativo&&x.novo&&x.vindo).length===1?'local novo':'locais novos')+' neste mês',brl(sum(s.linhas.filter(x=>x.ativo&&x.novo),x=>x.vindo))):null,
    leg(s.previsto.itens.length?'Total nos locais hoje':'Total nos locais no fim de '+nomeMes(m),brl(s.total.fim),'hl'),
    s.previsto.entra?leg('A receber até o fim do mês (ainda não somado)',brl(s.previsto.entra)):null,
    s.previsto.sai?leg('Programado para sair até o fim do mês (ainda não descontado)',brl(s.previsto.sai)):null,
    leg('Contas fixas ainda a pagar',brl(P.contas)),
    P.contasAnt?leg('Contas de meses anteriores não pagas',brl(P.contasAnt)):null,
    s.faturas.some(f=>!f.antiga)?leg('Faturas do cartão ainda a pagar',brl(P.fat)):null,
    P.fatAnt?leg('Faturas de meses anteriores não pagas',brl(P.fatAnt)):null,
    P.cartao?leg('Compras e contas no cartão para as próximas faturas',brl(P.cartao)):null,
    leg('Livre depois de pagar tudo',brl(s.livre),'hl')));
  /* cartão sem dia de vencimento: cada tela supõe um mês (a fatura do mês no topo, o mês seguinte na aba Contas e na previsão). Com o dia
     cadastrado, todas usam a mesma data */
  {const semV=[...new Set(s.faturas.map(f=>f.cartao))].filter(k=>k!=='Crédito'&&diaVencCartao(cartaoCfg(k))==null);
    if(semV.length)corpo.push(h('p',{class:'note'},'Sem o dia de vencimento de '+semV.join(', ')+', o app supõe que a fatura vence no mês seguinte e as telas podem mostrá-la em meses diferentes. Cadastre o fechamento e o vencimento em Ajustes > Cartões de crédito.'))}
  if(s.faturas.length||cfg().cartoes.length)corpo.push(h('h3',{class:'sub'},'Faturas do cartão'),h('button',{type:'button',class:'btn small',onclick:()=>abrirAntecipar()},svgIco('antecipar',16),' Antecipar fatura'),h('div',{class:'rows'},s.faturas.map(f=>row({title:'Fatura '+f.cartao+(f.antiga?' de '+nomeMes(f.mes):''),icon:'cartao',value:brl(f.total),onclick:()=>formFatura(f.mes,f.cartao,f.total,null),
    meta:f.pg?(f.pend?[(f.pgs.length>1?f.pgs.length+' pagamentos ('+brl(f.pagoTudo)+') a partir de '+dataBR(f.pg.dataPago)+': cada um sai do saldo no mês da data dele':(f.pagoTudo<f.total?'pagamento de '+brl(f.pagoTudo)+' em ':'paga em ')+dataBR(f.pg.dataPago)+': sai do saldo em '+nomeMes(mesDaData(f.pg.dataPago,f.pg.mes))),f.pagoTudo<f.total?chip('A pagar','late'):chip('Paga','ok')]
        :['paga com '+(localNome(f.ult.local)||'local removido'),diaMes(f.ult.dataPago),f.nAte>1?f.nAte+' pagamentos':null,f.pago!==f.total?'pago '+brl(f.pago):null,
          f.falta?chip('Faltam '+brl(f.falta)+' do total das compras','late'):f.sobra?(f.total?'as compras somam '+brl(f.sobra)+' a menos que o pago':'sem compras; toque para desfazer'):null,chip('Paga','ok')])
      :['toque para marcar como paga',f.antiga&&faturaVenceu(f.mes,f.cartao)?chip('Atrasada','vencida'):chip(f.antiga&&vencFatura(f.mes,f.cartao)?'Vence '+diaMes(vencFatura(f.mes,f.cartao)):'A pagar')]}))));
  if(s.contasAnt.length)corpo.push(h('h3',{class:'sub'},'Contas de meses anteriores ainda não pagas'),h('div',{class:'rows'},s.contasAnt.map(x=>row({title:x.nome+' de '+nomeMes(x.mes),icon:icone(x.nome),value:brl(contaValor(x)),acao:'ver',onclick:()=>verRegistro('contas',x),
    meta:[x.pago?'paga em '+dataBR(x.dataPago)+': sai do saldo depois deste mês':'toque para marcar como paga ou corrigir',x.pago?null:vencConta(x)<hoje()?chip('Atrasada','vencida'):chip('Vence '+diaMes(vencConta(x)))]}))));
  if(s.transf.length)corpo.push(h('h3',{class:'sub'},'Transferências e saques'),h('div',{class:'rows'},s.transf.map(x=>row({title:(localNome(x.de)||'?')+' → '+(localNome(x.para)||'?'),icon:'transf',value:brl(Math.abs(cents(x.valor))),acao:'ver',onclick:()=>verRegistro('movs',x),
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

/* ---------- telas de Saídas e de Entradas (tocar no card do Mês). Lançamentos continua como está ---------- */
/* de onde saiu cada saída do mês: os mesmos lançamentos e o mesmo total do card Saídas (gastos, contas fixas pagas e guardado), separados
   pelo meio: cartão de crédito (um card, com cada cartão dentro), Pix, débito de cada conta, vale pelo nome do local (Caju), dinheiro… */
function gruposSaidas(m){const c=calc(m),G={};
  /* nome curto do local ("Conta da Ana" → "Ana"); local apagado ou sem local → '' (o rótulo fica sem o " · ") */
  const curto=id=>{const n=localNome(id);return n.replace(/^conta\s+(d[aeo]s?\s+)?/i,'').trim()||n};
  const poe=(k,rot,ordem,it,sub)=>{const g=G[k]||(G[k]={k,rot,ordem,itens:[],total:0,sub:{}});g.itens.push(it);g.total+=it.v;if(sub!=null)g.sub[sub]=(g.sub[sub]||0)+it.v};
  /* ordem: guardado, cartão, vale pelo local (Caju: o que saiu de lá, mesmo lançado como Pix/Débito), Pix, débito por conta, outras formas */
  const meio=(col,x,v)=>{const it={col,x,v},f=String(x.forma||'').replace(/\s+/g,' ').trim(),nf=norm(f),ld=x.local?localDe(x.local):null,l=ld?ld.id:'';
    if(col==='reservas')return poe('guardado','Guardado',9,it);
    if(isCredito(f))return poe('cartao','Cartão',1,it,x.cartao||'Sem cartão definido');
    if(ld&&ld.tipo==='beneficio')return poe('benef|'+l,localNome(l),4,it);
    if(nf==='pix')return poe('pix','Pix',2,it,l?localNome(l):'Sem conta definida');
    if(isDebito(f))return poe('debito|'+l,'Débito · '+(l?curto(l):'sem conta'),3,it);
    return poe('forma|'+nf,f||'Sem forma',5,it,l?localNome(l):'Sem local')};
  for(const x of c.G)meio('gastos',x,cents(x.valor));
  for(const x of c.C.filter(contaSaiu))meio('contas',x,contaValor(x));
  for(const x of c.R)meio('reservas',x,cents(x.valor));
  return{c,grupos:Object.keys(G).map(k=>G[k]).sort((a,b)=>a.ordem-b.ordem||a.rot.localeCompare(b.rot,'pt-BR'))}}
const dataSaida=it=>it.col==='contas'?(/^\d{4}-\d\d-\d\d$/.test(it.x.dataPago||'')?it.x.dataPago:dataItem(it.x)):(it.x.data||'');
const linhaSaida=(it,nomeM)=>{const x=it.x,col=it.col,d=dataSaida(it);
  return row({foco:'sl:'+col+':'+x.id,title:col==='contas'?x.nome:col==='reservas'?(x.descricao||x.tipo||'Guardado'):(x.descricao||x.categoria),value:brl(it.v),acao:'ver',onclick:()=>abrirRegistro(col,x),
    icon:icone(col==='reservas'?(x.tipo||'reserva'):(x.categoria||x.nome||'')),
    /* conta paga em outro mês (adiantada ou atrasada): conta no mês dela e mostra quando saiu */
    meta:[col==='contas'?'Conta fixa':col==='reservas'?'Guardado':x.descricao?x.categoria:'',x.forma?x.forma+(x.cartao?' '+x.cartao:''):'',localNome(x.local),
      col==='contas'&&x.pago&&dataReal(x.dataPago)&&x.dataPago.slice(0,7)!==x.mes?'paga em '+dataBR(x.dataPago):d?dataBR(d).slice(0,5):'',x.quem,col==='gastos'&&x.parcelas>1&&x.parcela?chip(x.parcela+'/'+x.parcelas,'acc'):chipParcConta(x),x.marcador?chipMarc(nomeM?nomeM(x.marcador):marcadorLimpo(x.marcador),x.parte):null]})};
const voltaMes=()=>h('div',{class:'tela-volta'},h('button',{class:'btn small ghost',type:'button',onclick:()=>{if(S.veioDoMes){S.veioDoMes=false;history.back()}else location.replace('#mes')}},'‹ Mês'));
/* os cards de Saídas de um mês: Todos, de onde saiu (soma = total) e os marcadores com saídas no mês (as mesmas saídas, não somam de novo).
   Os marcadores continuam também em Lançamentos e no detalhe do marcador, como antes */
function cardsSaidas(m){const{c,grupos}=gruposSaidas(m),todos={k:'todos',rot:'Todos',itens:[].concat(...grupos.map(g=>g.itens)),total:c.saidas,sub:{}};
  const chM=t=>norm(String(t||'').replace(/\s+/g,' ').trim()),porM={},novoM=(k,t)=>porM[k]||(porM[k]={k:'marc|'+k,rot:marcadorLimpo(t),marc:true,itens:[],total:0,sub:{},pagar:[],aPagar:0,folha:[],emFolha:0});
  for(const it of todos.itens){const k=chM(it.x.marcador);if(!k)continue;
    const g=novoM(k,it.x.marcador);g.itens.push(it);g.total+=it.v}
  /* conta do mês com marcador ainda não paga (ou no cartão ainda não cobrada): o card do marcador aparece mesmo assim, com "a pagar" à parte;
     não entra nas saídas nem no total do card (Saídas é só o que já saiu) */
  const jaC=new Set(todos.itens.filter(it=>it.col==='contas').map(it=>it.x.id));
  for(const x of c.C){if(jaC.has(x.id))continue;const k=chM(x.marcador);if(!k)continue;const v=contaValor(x);
    const g=novoM(k,x.marcador);g.pagar.push({col:'contas',x,v});g.aPagar+=v}
  /* gasto ou reserva programado (data depois de hoje): também ainda não saiu */
  for(const [col,L] of [['gastos',c.GP],['reservas',c.RP]])for(const x of L){const k=chM(x.marcador);if(!k)continue;const v=cents(x.valor);
    const g=novoM(k,x.marcador);g.pagar.push({col,x,v});g.aPagar+=v}
  /* conta em folha (descontada do salário) com marcador: entra no total do marcador; no card aparece à parte, "em folha" (não é saída do mês) */
  for(const x of c.F){const k=chM(x.marcador);if(!k)continue;const v=contaValor(x),g=novoM(k,x.marcador);g.folha.push({col:'contas',x,v});g.emFolha+=v}
  const nomeM=t=>{const g=porM[chM(t)];return g?g.rot:marcadorLimpo(t)};
  const marcs=Object.keys(porM).map(k=>porM[k]).sort((a,b)=>b.total+b.aPagar+b.emFolha-a.total-a.aPagar-a.emFolha||a.rot.localeCompare(b.rot,'pt-BR'));
  return{c,todos,marcs,nomeM,cards:[todos].concat(grupos.length>1?grupos:[],marcs)}}
const nLanc=n=>n+(n===1?' lançamento':' lançamentos');
/* o que a janela do card mostra: muda quando um lançamento dele é criado, editado ou apagado (aqui ou no outro aparelho) */
const assinaSaida=g=>g.total+'|'+g.itens.concat(g.pagar||[],g.folha||[]).map(it=>it.col+':'+it.x.id+':'+(it.x.atualizado==null?'':it.x.atualizado)+':'+it.v).join(',');
const cardVazio=(k,rot,marc)=>({k,rot,marc,itens:[],total:0,sub:{},pagar:[],aPagar:0,folha:[],emFolha:0});
let rolFolha=null;
function folhaSaida(g,m,nomeM){const dlg=$('#dlg'),L=g.itens.slice().sort((a,b)=>dataSaida(b).localeCompare(dataSaida(a))||(b.x.criado||0)-(a.x.criado||0)),
    subs=Object.keys(g.sub).map(k=>[k,g.sub[k]]).sort((a,b)=>b[1]-a[1]);
  const guarda=ev=>{const l=ev&&ev.target&&ev.target.closest?ev.target.closest('[data-foco]'):null;rolFolha={k:g.k,m,y:dlg.scrollTop,foco:l?l.getAttribute('data-foco'):null}};
  return h('div',{class:'folha folha-said','data-k':g.k,'data-mes':m,'data-rot':g.rot,'data-marc':g.marc?'1':'','data-ass':assinaSaida(g),onpointerdown:guarda,onkeydown:guarda},
    h('div',{class:'folha-volta'},h('button',{type:'button',class:'btn small ghost',onclick:()=>dlg.close()},'‹ Voltar')),
    h('h2',{id:'dlg-title'},g.marc?[svgIco('marcador',18),' ',g.rot]:g.rot),
    totalMarcador(g.total,nLanc(L.length)+' · '+nomeMes(m)+(g.marc?' · só deste mês':''),false),
    subs.length>1?h('div',{class:'tags'},subs.map(([k,v])=>h('span',{class:'tag fixa num'},k+' · '+brl(v)))):null,
    g.marc?h('div',{class:'folha-volta'},h('button',{type:'button',class:'btn small ghost',onclick:()=>abrirMarcadores(g.rot)},'Ver o marcador completo ›')):null,
    L.length?h('div',{class:'rows cat-rows'},L.map(it=>linhaSaida(it,nomeM))):h('p',{class:'empty'},'Nenhuma saída aqui em '+nomeMes(m)+'.'),
    (g.pagar||[]).length?[h('h3',null,'A pagar · '+brl(g.aPagar)),h('p',{class:'note'},'Ainda não saiu: não entra nas saídas. Ao pagar, passa para a lista de cima.'),
      h('div',{class:'rows cat-rows'},g.pagar.slice().sort((a,b)=>dataSaida(a).localeCompare(dataSaida(b))).map(it=>linhaSaida(it,nomeM)))]:null,
    (g.folha||[]).length?[h('h3',null,'Em folha · '+brl(g.emFolha)),h('p',{class:'note'},'Descontado direto do salário: não entra nas saídas, mas conta no total do marcador.'),
      h('div',{class:'rows cat-rows'},g.folha.map(it=>linhaSaida(it,nomeM)))]:null,
    h('div',{class:'actions'},h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'‹ Voltar aos cards')))}
const ehFolhaSaida=el=>!!(el&&el.classList&&el.classList.contains('folha-said'));
/* janela do card. "‹ Voltar" fecha e volta aos cards (foco no card tocado). O que se abre a partir dela (um lançamento, a edição,
   o marcador completo) volta para ela ao fechar, já com os dados novos */
/* card de marcador organizado em partes: vai direto para a tela do marcador (as partes); ao fechar, o foco volta ao card */
let focoSaida=null;
function abrirMarcadorSaida(g,m){const dlg=$('#dlg'),estava=dlg.open;abrirMarcadores(g.rot,{noMes:{m,k:g.k}});if(estava)return;
  const tk={};focoSaida=tk;
  const ouvir=()=>dlg.addEventListener('close',()=>setTimeout(()=>{if(focoSaida!==tk)return;if(dlg.open){ouvir();return}focoSaida=null;voltarFoco({foco:'said:'+g.k,sel:'button',i:0})},80),{once:true});ouvir()}
function abrirFolhaSaida(g,m,nomeM){const dlg=$('#dlg'),estava=dlg.open;
  /* aberta pelo toque no card: começa do zero; reaberta ao fechar um lançamento dela (reabrir): volta na mesma rolagem e na linha tocada */
  if(!estava&&!reabrindo){focoSaida=null;rolFolha=null}dlg.replaceChildren(folhaSaida(g,m,nomeM));
  /* fechou e outra tela abriu logo em seguida (salvar uma lista e voltar ao marcador, por exemplo): espera o próximo fechamento */
  const ouvir=()=>dlg.addEventListener('close',()=>{const daFolha=ehFolhaSaida(dlg.firstChild);
    setTimeout(()=>{if(dlg.open){if(!daFolha)ouvir();return}
      if(!daFolha&&S.view==='saidas'&&S.mes===m&&!(g.marc&&typeof temPartes==='function'&&temPartes(g.rot))){const n=cardsSaidas(m);reabrir(()=>abrirFolhaSaida(n.cards.find(x=>x.k===g.k)||cardVazio(g.k,g.rot,g.marc),m,n.nomeM));return}
      voltarFoco({foco:'said:'+g.k,sel:'button',i:0})},80)},{once:true});
  if(!estava)ouvir();
  mostraDlg(dlg);if(rolFolha&&rolFolha.k===g.k&&rolFolha.m===m){dlg.scrollTop=rolFolha.y;
    if(rolFolha.foco){const l=[...dlg.querySelectorAll('[data-foco]')].find(x=>x.getAttribute('data-foco')===rolFolha.foco),b=l&&l.querySelector('button');if(b)try{b.focus({preventScroll:true})}catch(_){}}}}
/* com a janela do card aberta, um redesenho (dado novo daqui ou do outro aparelho) refaz o conteúdo dela, sem perder a rolagem e o foco */
function atualizaFolhaSaida(m,n){const dlg=$('#dlg'),f=dlg.open?dlg.firstChild:null;if(!ehFolhaSaida(f)||f.getAttribute('data-mes')!==m)return;
  const k=f.getAttribute('data-k'),g=n.cards.find(x=>x.k===k)||cardVazio(k,f.getAttribute('data-rot'),!!f.getAttribute('data-marc'));
  if(assinaSaida(g)===f.getAttribute('data-ass'))return;
  const st=dlg.scrollTop,fs=f.scrollTop,ae=document.activeElement,bs0=[...f.querySelectorAll('button')],idx=ae&&f.contains(ae)?bs0.indexOf(ae):-1,
    lf=ae&&f.contains(ae)&&ae.closest('[data-foco]')?ae.closest('[data-foco]').getAttribute('data-foco'):null;
  const nf=folhaSaida(g,m,n.nomeM);dlg.replaceChildren(nf);dlgConteudo=nf;dlg.scrollTop=st;nf.scrollTop=fs;
  if(lf){const el=nf.querySelector('[data-foco="'+lf+'"] button');if(el){try{el.focus({preventScroll:true})}catch(_){}return}}
  if(idx>=0){const bs=nf.querySelectorAll('button'),b=bs[Math.min(idx,bs.length-1)];if(b)try{b.focus({preventScroll:true})}catch(_){}}}
function telaSaidas(m){const n=cardsSaidas(m),{c,todos,marcs,cards}=n,p=calc(addMes(m,-1));
  const bt=g=>{const subs=Object.keys(g.sub).map(k=>[k,g.sub[k]]).sort((a,b)=>b[1]-a[1]);
    return h('button',{type:'button',class:'said-card'+(g.k==='todos'?' said-todos':'')+(g.marc?' said-marc':''),'data-foco':'said:'+g.k,'aria-haspopup':'dialog',onclick:()=>{if(g.marc&&typeof temPartes==='function'&&temPartes(g.rot))abrirMarcadorSaida(g,m);else abrirFolhaSaida(g,m,n.nomeM)}},
      h('span',{class:'said-rot'},g.marc?[svgIco('marcador',12),' ',g.rot]:g.rot),
      /* marcador só com o que falta pagar neste mês: o valor é o a pagar; com saídas, o a pagar vem embaixo */
      g.itens.length||!(g.pagar||[]).length&&!(g.folha||[]).length?h('strong',{class:'num'},brl(g.total)):h('strong',{class:'num said-apagar'},brl((g.pagar||[]).length?g.aPagar:g.emFolha)),
      h('small',{class:'num'},(g.itens.length||!(g.pagar||[]).length&&!(g.folha||[]).length?nLanc(g.itens.length)+((g.pagar||[]).length?' · a pagar '+brl(g.aPagar):'')
        :(g.pagar||[]).length?'a pagar · '+nLanc(g.pagar.length):'em folha · '+nLanc(g.folha.length))+(g.emFolha&&(g.itens.length||(g.pagar||[]).length)?' · em folha '+brl(g.emFolha):'')+' ›'),
      subs.length>1?h('span',{class:'said-sub num'},subs.map(([k,v])=>h('span',null,k+' '+brl(v)))):null)};
  const bts=cards.map(bt),nF=cards.length-marcs.length;
  atualizaFolhaSaida(m,n);
  return h('div',{class:'tela-said'},voltaMes(),totalMarcador(c.saidas,nLanc(todos.itens.length)+' · mês anterior '+brl(p.saidas),false,'Saídas de '+MESES[Number(m.slice(5))-1]),
    todos.itens.length?h('div',{class:'said-cards',role:'group','aria-label':'De onde saiu'},bts.slice(0,nF)):h('p',{class:'empty'},'Nenhuma saída em '+nomeMes(m)+'.'),
    c.programado?h('p',{class:'note num'},'Programado para os próximos dias: '+brl(c.programado)+'. Entra nas saídas na data marcada.'):null,
    /* os marcadores aparecem mesmo sem saídas no mês (só com contas a pagar) */
    marcs.length?[h('h3',{class:'sub'},'Marcadores'),h('p',{class:'note said-nota'},(todos.itens.length?'Só o que é deste mês. Já estão contados nos cards de cima.':'Só o que é deste mês.')+(marcs.some(g=>g.aPagar)?' O "a pagar" ainda não saiu e não soma.':'')),h('div',{class:'said-cards',role:'group','aria-label':'Marcadores deste mês'},bts.slice(nF))]:null)}
/* entradas do mês por pessoa: são poucas, então cada uma aparece (tipo, data, conta, valor); a de data futura fica marcada "a receber" */
function telaEntradas(m){const c=calc(m),p=calc(addMes(m,-1)),pes=cfg().pessoas||[],por={};
  const E=c.E.slice().sort((a,b)=>(a.data||'').localeCompare(b.data||'')||(a.criado||0)-(b.criado||0));
  for(const e of E){const q=e.quem||'Sem pessoa';(por[q]=por[q]||[]).push(e)}
  const ordem=Object.keys(por).sort((a,b)=>{const ia=pes.indexOf(a),ib=pes.indexOf(b);return(ia<0?99:ia)-(ib<0?99:ib)||a.localeCompare(b,'pt-BR')});
  const aRec=c.aReceber,nE=n=>n+(n===1?' entrada':' entradas'),recQ=q=>sum(por[q].filter(x=>!entradaAReceber(x)),x=>cents(x.valor)),arQ=q=>sum(por[q].filter(entradaAReceber),x=>cents(x.valor));
  return h('div',{class:'tela-said'},voltaMes(),
    totalMarcador(c.entradas,nE(E.length)+(aRec?' · + '+brl(aRec)+' a receber (soma no dia marcado)':'')+' · mês anterior '+brl(p.entradas),false,'Entradas de '+MESES[Number(m.slice(5))-1]),
    E.length?ordem.map(q=>card(q,brl(recQ(q))+(arQ(q)?' + '+brl(arQ(q))+' a receber':''),null,h('div',{class:'rows cat-rows'},por[q].map(e=>deslizavel(row({title:e.tipo+(e.descricao?' · '+e.descricao:''),value:brl(cents(e.valor)),acao:'ver',
      onclick:()=>abrirRegistro('entradas',e),icon:icone(e.tipo||''),meta:[e.data?dataBR(e.data).slice(0,5):'',localNome(e.local),entradaAReceber(e)?chip('a receber','acc'):null]}),'entradas',e)))))
      :h('p',{class:'empty'},'Nenhuma entrada em '+nomeMes(m)+'.'),
    h('div',{class:'card-pe'},addBtn('Entrada',()=>formEntrada())))}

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
  /* Entradas e Saídas abrem as telas próprias (por pessoa; de onde saiu); Lançamentos continua com a lista completa */
  const kpi=(cls,label,val,prev,bomSubir)=>h('button',{class:'kpi '+cls,type:'button',title:label==='Saídas'?'Ver de onde saiu':label==='Entradas'?'Ver as entradas do mês':'Ver e editar os lançamentos',
    onclick:()=>{if(label==='Saídas'){S.veioDoMes=true;location.hash='saidas'}else if(label==='Entradas'){S.veioDoMes=true;location.hash='entradas'}else irLista(LISTA[label])}},h('small',null,label),h('strong',{class:'num'},brl(val)),label==='Entradas'&&c.aReceber?h('span',{class:'num kpi-arec'},'+ '+brl(c.aReceber)+' a receber'):null,h('span',{class:'num'},'Mês anterior: '+brl(prev)),variacao(val,prev,bomSubir));
  const out=[];
  const falta=faltando([...new Set([anoDe(m),anoDe(addMes(m,-1)),anoDe(addMes(m,2))])].flatMap(y=>YEARLY.map(col=>keyOf(col,y))).concat(['reservas','metas','movs','config']));
  S.mesPronto=!falta.length;
  if(falta.length){out.push(aguardando(falta,'os lançamentos de '+nomeMes(m)));return out}
  if(S.view==='saidas'){out.push(telaSaidas(m));return out}
  if(S.view==='entradas'){out.push(telaEntradas(m));return out}
  out.push(h('p',{class:'print-only'},'Finanças da casa · Resumo de '+nomeMes(m)+' · gerado em '+dataBR(hoje())));
  {const lv=typeof linhaViagensMes==='function'?linhaViagensMes(m):null;if(lv)out.push(lv)}
  if(S.email&&!(cfg().usuarios||{})[S.email])out.push(h('div',{class:'banner'},h('span',null,'Como você quer aparecer nos lançamentos? Hoje aparece "'+euNome()+'".'),h('a',{class:'btn small',href:'#ajustes',onclick:()=>{S.ajIr='conta';if(location.hash==='#ajustes'){S.ajSec='conta';S.ajIr='';render();scrollTo(0,0)}}},'Definir meu nome')));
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
  const antC=mesComContas(m),jaC=new Set(rows('contas').filter(x=>x.mes===m).map(x=>norm(x.nome))),faltaCp=antC?rows('contas').filter(x=>x.mes===antC&&copiavel(x,m)&&!jaC.has(norm(x.nome))).length:0,prevTem=faltaCp>0;
  const resumo=[],vazioMes=!c.E.length&&!c.G.length&&!c.GP.length&&!c.C.length&&!c.F.length&&!c.R.length&&!c.RP.length;
  if(!vazioMes)resumo.push(h('div',{class:'kpis'},kpi('in','Entradas',c.entradas,p.entradas,true),kpi('out','Saídas',c.saidas,p.saidas,false)));

  /* painéis */
  const leg=(a,b,cls)=>h('div',{class:cls},h('span',null,a),h('span',{class:'num'},b));
  const legS=(sw,a,b)=>h('div',null,h('span',null,h('i',{class:'sw '+sw,'aria-hidden':'true'}),a),h('span',{class:'num'},b));
  const pRest=cS.sobra===null?cardDobra('ondeFoi',false,'Para onde foi o dinheiro',null,null,h('p',{class:'note'},'Somando os meses anteriores…')):cardDobra('ondeFoi',false,'Para onde foi o dinheiro',null,null,barraDinheiro(cS,c),h('div',{class:'legend'},
    cS.sobra?leg(cS.sobra>0?'Veio dos meses anteriores':'Faltou nos meses anteriores',brl(cS.sobra)):null,
    legS('s1','Contas pagas'+(c.C.some(contaCredito)?' (e no cartão)':''),brl(c.contasPagas)),legS('s2','Gastos',brl(c.gastos)),legS('s3','Reservas e investimentos',brl(c.reservas)),
    cS.entradas+Math.max(cS.sobra||0,0)>0?legS('sobra','Sobra',brl(Math.max(cS.restante,0))):null,
    leg('Contas ainda a pagar',brl(c.contasPend),'hl'),leg('Sobra depois das contas a pagar',brl(cS.restante-c.contasPend)),
    c.folha?leg('Descontado em folha (já fora do salário líquido)',brl(c.folha)):null),
    /* reservas e uso do débito e do crédito: cada linha leva à lista, com a comparação com o mês anterior */
    h('div',{class:'pd-mais'},[['Reservas e investimentos',c.reservas,p.reservas,true],['Uso do débito',c.debito,p.debito,false],['Uso do crédito',c.credito,p.credito,false]].map(([l,v,pv,bom])=>
      h('button',{type:'button',class:'pd-item',onclick:()=>irLista(LISTA[l]),title:'Ver e editar os lançamentos'},h('span',{class:'pd-l'},l,variacao(v,pv,bom)),h('b',{class:'num'},brl(v)),svgIco('dir',16)))));
  const maxC=Math.max(1,...c.C.map(x=>Math.max(cents(x.planejado),contaValor(x))));
  const pContas=cardDobra('planreal',false,'Contas: planejado e real',null,null,c.C.length?h('div',{class:'hb'},c.C.slice().sort(ordemContas).map(x=>{const pl=cents(x.planejado),re=contaValor(x),q=contaFeita(x),naFat=!q&&contaCredito(x);
    /* no cartão com a fatura ainda aberta: nem paga nem "a pagar" sozinha; aparece como "na fatura" */
    return h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,x.nome),h('span',{class:'num'},naFat?brl(re)+' · na fatura':!q?brl(pl)+' · a pagar':pl!==re&&pl?brl(pl)+' → '+brl(re):brl(re))),
      h('div',{class:'track pr',role:'img','aria-label':naFat?'Na fatura do cartão '+brl(re):q?'Pago '+brl(re)+(pl!==re&&pl?', planejado '+brl(pl):''):'A pagar '+brl(pl)},
        h('i',{class:!q?'pend':re>pl&&pl?'over':'',style:'width:'+((q||naFat?re:pl)/maxC*100)+'%'}),q&&pl&&pl!==re?h('b',{class:'marca',style:'left:calc('+(pl/maxC*100)+'% - 1px)'}):null))})):h('p',{class:'empty'},'Cadastre as contas fixas para comparar o planejado com o que foi pago.'));
  const cGC=c.GC,cats={};for(const g of cGC)cats[g.categoria||'Outros']=(cats[g.categoria||'Outros']||0)+cents(g.valor);
  const catList=Object.entries(cats).sort((a,b)=>b[1]-a[1]),maxCat=Math.max(1,...catList.map(x=>x[1]));
  const ess=sum(c.G.filter(g=>g.essencial),x=>cents(x.valor));
  /* orçamento mensal por categoria (Ajustes): alerta a partir de 80% do limite */
  const orc={};for(const[k,v]of Object.entries(conf.orcamentos||{}))if(cents(v)>0)orc[k]=cents(v);
  const alertas=Object.entries(orc).map(([k,lim])=>({k,lim,g:cats[k]||0})).filter(a=>a.g>=a.lim*0.8).sort((a,b)=>b.g/b.lim-a.g/a.lim);
  if(alertas.length){const estourou=alertas.some(a=>a.g>a.lim);
    avisos.push(h('div',{class:'banner orc '+(estourou?'erro':'aviso'),role:'status'},h('div',{class:'alertas'},h('b',null,'Orçamento do mês'),
      alertas.map(a=>h('button',{type:'button',class:'num orc-lin',onclick:()=>abrirCategoria(a.k,m),title:'Ver os gastos de '+a.k},h('span',null,a.g>a.lim?'⚠ '+a.k+': passou do limite em '+brl(a.g-a.lim)+' ('+brl(a.g)+' de '+brl(a.lim)+')'
        :a.k+': '+Math.round(a.g/a.lim*100)+'% do limite ('+brl(a.g)+' de '+brl(a.lim)+') · '+textoOrc(a.lim,a.g,m)),h('span',{class:'so-tela orc-ver'},'ver ›'))))))}
  /* mês anterior, por categoria, para a variação de cada linha */
  const catsAnt={};for(const g of p.GC)catsAnt[g.categoria||'Outros']=(catsAnt[g.categoria||'Outros']||0)+cents(g.valor);
  const coresCat=coresCategorias(m),antNome=MESES_ABR[Number(addMes(m,-1).slice(5))-1];
  /* categoria com orçamento e ainda sem gasto no mês também aparece, com o que resta */
  const catLinhas=catList.concat(Object.keys(orc).filter(k=>!cats[k]&&conf.categorias.includes(k)).sort((a,b)=>a.localeCompare(b,'pt-BR')).map(k=>[k,0]));
  const pCat=seloTot(cardDobra('porCategoria',false,'Gastos por categoria',catList.length?brl(c.gastosC):null,null,catLinhas.length?[barraCategorias(catList,c.gastosC,coresCat,n=>abrirCategoria(n,m)),
    h('div',{class:'hb'+(S.catTodas?' todas':'')},catLinhas.map(([n,v],ix)=>{const lim=orc[n],ant=catsAnt[n]||0,d=v-ant;
    return h('button',{class:'hb-row cat-lin'+(ix>=6?' cat-mais':''),type:'button',title:'Ver os gastos de '+n,onclick:()=>abrirCategoria(n,m)},
      h('span',{class:'lab'},h('span',null,h('i',{class:'sw s'+(coresCat[n]||0),'aria-hidden':'true'}),n),h('span',{class:'num cat-val'},h('b',{class:'selo'},brl(v)),lim?' de '+brl(lim)+' · '+Math.round(v/lim*100)+'% do limite':' · '+pct(v,c.gastosC))),
      h('span',{class:'track'},h('i',{class:lim&&v>lim?'over':'s'+(coresCat[n]||0),style:'width:'+(lim?Math.min(100,v/lim*100):v/maxCat*100)+'%'})),
      /* com orçamento: quanto ainda dá para gastar; sem orçamento: a comparação com o mês anterior */
      h('span',{class:'cat-var num'},h('span',{class:lim&&v>lim?'neg':null},lim?textoOrc(lim,v,m):ant?(d===0?'Igual a '+antNome:(d>0?'▲ ':'▼ ')+brl(Math.abs(d))+(d>0?' a mais':' a menos')+' que em '+antNome):'Não teve em '+antNome),h('span',{class:'so-tela'},'ver ›')))})),
    catLinhas.length>6?h('button',{type:'button',class:'btn small ghost cat-todas',onclick(ev){const hb=ev.currentTarget.previousElementSibling;S.catTodas=!hb.classList.contains('todas');hb.classList.toggle('todas',S.catTodas);ev.currentTarget.textContent=S.catTodas?'Mostrar menos':'Ver todas ('+catLinhas.length+')'}},S.catTodas?'Mostrar menos':'Ver todas ('+catLinhas.length+')'):null,
    catList.length?(()=>{const mg=cGC.slice().sort((a,b)=>cents(b.valor)-cents(a.valor))[0];return h('p',{class:'note num',style:'margin-top:10px'},'Maior categoria: '+catList[0][0]+' ('+brl(catList[0][1])+') · Maior gasto: '+(mg.descricao||mg.categoria)+' ('+brl(cents(mg.valor))+')')})():null,
    h('p',{class:'note num',style:'margin-top:4px'},'No dia a dia, essenciais: '+brl(ess)+' ('+pct(ess,c.gastos)+') · Não essenciais: '+brl(c.gastos-ess)+(c.contasPagas?' · Contas fixas pagas: '+brl(c.contasPagas):''))]:h('p',{class:'empty'},'Os gastos do mês aparecem aqui divididos por categoria.')));
  /* cartões logo depois do resumo do mês: o gasto parcial de cada fatura fica à vista sem rolar muito */
  const cFat=cardFaturasInicio(m);resumo.push(cFat);
  if(vazioMes)resumo.push(card('Nada lançado em '+nomeMes(m),null,null,h('p',{class:'note'},'Comece pelas entradas e pelas contas fixas do mês. Os gastos você lança ao longo do mês, pelo botão "+" no rodapé.'),
    h('div',{class:'vazio-acoes'},h('button',{class:'btn primary',type:'button',onclick:()=>formEntrada()},svgIco('entrada',18),' Lançar entrada'),
      prevTem?h('button',{class:'btn tonal',type:'button',disabled:copiando,onclick:ev=>copiarContas(ev.currentTarget)},'Copiar '+faltaCp+(faltaCp===1?' conta':' contas')+' de '+nomeMes(antC)):h('button',{class:'btn tonal',type:'button',onclick:()=>formConta()},svgIco('contas',18),' Lançar conta fixa'),
      h('button',{class:'btn tonal',type:'button',onclick:()=>formGasto()},svgIco('saida',18),' Lançar gasto'))));
  else resumo.push(h('div',{class:'panels'},pRest,pContas,pCat));
  resumo.push(cardAcerto(c));
  {const cl=cardLocais(c,m);if(cl){if(sTopo&&sTopo.temAtivo)cl.classList.add('so-print');resumo.push(cl)}}
  if(!(cFat&&cFat.limitesJuntos))resumo.push(cardCartoes(m));

  /* metas */
  const metas=rows('metas').slice().sort((a,b)=>a.criado-b.criado),allR=rows('reservas');
  const corpoMetas=()=>metas.length?h('div',{class:'metas'},metas.map(mt=>{
    const todas=allR.filter(r=>r.metaId===mt.id&&r.mes<=m),mine=todas.filter(r=>!programado(r)),progV=sum(todas.filter(programado),r=>cents(r.valor)),tot=sum(mine,r=>cents(r.valor)),mesV=sum(mine.filter(r=>r.mes===m),r=>cents(r.valor)),alvo=cents(mt.alvo),falta=Math.max(0,alvo-tot);
    return h('button',{class:'meta',type:'button',onclick:()=>formMeta(mt),'aria-label':'Editar meta '+mt.nome},
      h('h3',null,h('span',null,mt.nome),h('span',{class:'num'},brl(alvo))),
      h('dl',{class:'num'},h('dt',null,'Reservado neste mês'),h('dd',null,brl(mesV)),h('dt',null,'Total já reservado'),h('dd',null,brl(tot)),h('dt',null,'Falta para completar'),h('dd',null,falta?brl(falta):'Meta completa'),progV?[h('dt',null,'Programado'),h('dd',null,brl(progV))]:null,
        planoMeta(mt,m,tot,mesV,alvo),typeof previsaoMeta==='function'?previsaoMeta(mt):null),
      h('div',{class:'track'},h('i',{class:'res',style:'width:'+Math.min(100,alvo?tot/alvo*100:0)+'%'})))
  })):h('p',{class:'empty'},'Crie uma meta (reserva de emergência, um curso, uma viagem) e ligue a ela os valores guardados em Reservas e investimentos.');
  resumo.push(cardDobra('metas',false,'Metas',null,addBtn('Meta',()=>formMeta()),corpoMetas()));

  /* listas */
  const lContas=abaContas(c,m,{prevTem,copiando,faltaCp,antC});
  const lanc=listaLancamentos(c,m,metas,allR);
  /* as três abas do mês (Mês, Lançamentos, Contas) saem da mesma montagem: cada aba mostra a sua parte e o PDF mostra tudo */
  /* "Mais análises": os quadros que ficam fechados (para onde foi, planejado e real, categorias, metas) viram uma lista só */
  {const pn=resumo.find(e=>e&&e.classList&&e.classList.contains('panels')),mt=resumo.find(e=>e&&e.getAttribute&&e.getAttribute('data-dobra')==='metas');
    if(pn){pn.classList.add('mais-analises');if(mt){resumo.splice(resumo.indexOf(mt),1);pn.append(mt)}resumo.splice(resumo.indexOf(pn),0,h('h3',{class:'rot-secao mais-tit'},'Mais análises'))}}
  const kpiCedo=resumo[0]&&resumo[0].classList&&resumo[0].classList.contains('kpis')?resumo.shift():null;
  out.push(h('div',{class:'mes-corpo vista-'+S.view},h('div',{class:'so-resumo'},heroEl,typeof avisoViagem==='function'?avisoViagem(m):null,atEl,avisos,typeof Inicio!=='undefined'?[Inicio.anel(c,m),Inicio.dica(m)]:null,kpiCedo,typeof cardAvisos==='function'&&!vazioMes?cardAvisos(m):null,resumo),h('div',{class:'so-contas'},S.view==='contas'&&typeof Analises!=='undefined'?Analises.planejar(lContas,m,c,corpoMetas):lContas),h('div',{class:'so-lanc'},lanc)));
  return out;
}
/* aba Contas: resumo (pagas, falta, barra), vencidas de meses anteriores, contas do mês como lista de tarefas e faturas */
function abaContas(c,m,o){
  const hj=hoje(),pr=inicioSaldos();
  const linha=(x,velha)=>{const cr=contaCredito(x),fo=contaFolha(x);
    const cb=cr||fo?null:h('input',{type:'checkbox',checked:!!x.pago,'data-foco':'conta:'+x.id,'aria-label':(x.pago?'Desmarcar ':'Marcar ')+x.nome+(x.pago?' (voltar para não paga)':' como paga'),onchange(){
      /* marcar como paga abre o pagamento: valor, data e de onde saiu */
      /* gravando: outro toque não vale (a caixa não é desabilitada, para o foco ficar nela) */
      if(cb.dataset.gravando){cb.checked=!cb.checked;return}
      if(cb.checked){pagarConta(x,cb);return}
      cb.dataset.gravando='1';cb.setAttribute('aria-busy','true');const antes=Object.assign({},x);
      put('contas',Object.assign({},x,{pago:false,dataPago:'',quem:'',valor:null},locais().length?{local:''}:{}))
        .then(()=>toastAcao(x.nome+' desmarcada: não paga.',[['Desfazer',()=>{const at=rows('contas').find(r=>r.id===antes.id);if(at&&(contaFolha(at)||contaCredito(at))){toast('A conta mudou de forma de pagamento: não dá para desfazer.');return}
          put('contas',Object.assign({},at||antes,{pago:true,dataPago:antes.dataPago,quem:antes.quem,valor:antes.valor!=null?antes.valor:null},locais().length?{local:antes.local}:{})).then(()=>toast(x.nome+' paga de novo'+(antes.dataPago?' em '+dataBR(antes.dataPago):'')+'.')).catch(()=>{})}]]))
        .catch(()=>{cb.checked=!cb.checked}).finally(()=>{delete cb.dataset.gravando;cb.removeAttribute('aria-busy');render(true)})}});
    const st=velha?{cls:'vencida',txt:'Vencida em '+diaMes(vencConta(x))}:situacaoConta(x),quit=contaQuitada(x),feita=contaFeita(x);
    const det=[x.pago?localNome(x.local):'',fo?x.quem||'':'',!x.pago&&!cr&&!fo?x.forma:'',x.pago&&cents(x.planejado)!==contaValor(x)?'planejado '+brl(cents(x.planejado)):'',
      x.dia&&quit?'vence dia '+pad(x.dia):'',parcConta(x),x.ate?(x.ate===m?'último mês':'até '+nomeMes(x.ate)):'',x.marcador?marcadorLimpo(x.marcador):''].filter(Boolean);
    return deslizavel(h('div',{class:'tarefa'+(feita?' feita':'')+(velha||st.vencida?' vencida':'')},
      cr?h('span',{class:'tf-cr',title:'Conta no cartão: sai do saldo quando a fatura for paga'},svgIco('cartao',20))
        :fo?h('span',{class:'tf-cr',title:'Descontada no contracheque: já vem fora do salário líquido'},svgIco('recibo',20))
        :x.pago?h('label',{class:'tf-chk'},cb):(cb.removeAttribute('data-foco'),cb.tabIndex=-1,cb.setAttribute('aria-hidden','true'),[h('span',{class:'tf-cr tf-ico '+tomDe(x.nome),'aria-hidden':'true'},icone(x.nome,20)),h('label',{class:'tf-chk tf-chk-fora','aria-hidden':'true'},cb)]),
      h('button',{type:'button',class:'tf-hit',onclick:()=>verRegistro('contas',x),title:'Abrir para ver ou editar'},h('span',{class:'tf-t'},velha?x.nome+' · '+mesAbr(x.mes):x.nome),
        h('span',{class:'tf-d'},chip(st.txt,st.cls),det.length?h('span',null,det.join(' · ')):null,quit?porChip(x):null)),
      cb&&!x.pago?h('span',{class:'tf-dir'},h('span',{class:'tf-v num'},brl(contaValor(x))),h('button',{type:'button',class:'btn contorno tf-pagar','data-foco':'conta:'+x.id,'aria-label':'Pagar '+x.nome,onclick(){cb.click()}},'Pagar')):h('span',{class:'tf-v num'},brl(contaValor(x)))),'contas',x)};
  const velhas=m>=hj.slice(0,7)?rows('contas').filter(x=>x.mes<m&&x.mes>=addMes(m,-12)&&!(pr&&x.mes<pr)&&!contaQuitada(x)&&vencConta(x)<hj).sort((a,b)=>a.mes.localeCompare(b.mes)||ordemContas(a,b)):[];
  const fats=linhasFaturas(m),fatVelhas=m>=hj.slice(0,7)?faturasVencidas(m):[];
  /* não pagas primeiro (vencidas, vence hoje, a vencer: pela data), depois as pagas */
  const lista=c.C.slice().sort((a,b)=>contaQuitada(a)-contaQuitada(b)||ordemContas(a,b));
  const feitas=c.C.filter(contaFeita),nPag=feitas.length,progC=c.C.filter(contaProgramada),pTxt=progC.length?plural(progC.length,'conta programada','contas programadas'):'',pagoV=sum(feitas,contaValor),tot=sum(c.C,contaValor);/* total de todas as contas do mês, para acompanhar (inclui a do cartão ainda não cobrada) */
  const copiar=o.prevTem?h('button',{class:'btn small tonal',type:'button',disabled:o.copiando,onclick:ev=>copiarContas(ev.currentTarget)},c.C.length||c.F.length?'Copiar '+o.faltaCp+(o.faltaCp===1?' conta':' contas')+' de '+nomeMes(o.antC):o.antC!==addMes(m,-1)?'Copiar de '+nomeMes(o.antC):'Copiar do mês anterior'):null;
  const cal=h('button',{class:'btn small',type:'button','aria-label':'Calendário de vencimentos',title:'Calendário de vencimentos',onclick:()=>abrirCalendario(m)},svgIco('mes',18),h('span',null,' Calendário'));
  const resumoC=h('section',{class:'card ct-resumo','aria-label':'Contas fixas de '+nomeMes(m)},
    c.C.length?[h('div',{class:'ct-top'},h('h2',{class:'ct-n num'},nPag+' de '+c.C.length+(c.C.length===1?' paga':' pagas')),h('span',{class:'ct-falta num'},c.contasPend?['Faltam ',h('b',null,brl(c.contasPend)),pTxt?' · '+pTxt:'']:pTxt?pTxt+(nPag+progC.length<c.C.length?' · resto na fatura do cartão':''):nPag<c.C.length?'Resto na fatura do cartão':'Tudo pago')),
      h('div',{class:'ct-barra',role:'img','aria-label':brl(pagoV)+' pagos de '+brl(tot)},h('i',{style:'width:'+(tot?Math.round(pagoV/tot*100):0)+'%'})),
      h('div',{class:'ct-pe num'},h('span',null,'Pago '+brl(pagoV)),h('span',null,'Total '+brl(tot)))]
      :c.F.length?h('p',{class:'empty'},'Nenhuma conta a pagar em '+nomeMes(m)+': só as descontadas em folha, logo abaixo.')
      :h('p',{class:'empty'},'Nenhuma conta fixa em '+nomeMes(m)+'. Toque em "+ Conta" e escolha um mês, vários ou o ano todo.'),
    h('div',{class:'ct-acoes'},copiar,cal));
  const secao=(tit,acao,corpo,cls)=>h('section',{class:'ct-secao'+(cls?' '+cls:''),'data-titulo':tit},h('div',{class:'rot-linha'},h('h2',{class:'rot-secao'},tit),acao),h('div',{class:'card tarefas'},corpo));
  const vencAnt=velhas.length||fatVelhas.length?secao('Vencidas de meses anteriores',null,velhas.map(x=>linha(x,true)).concat(fatVelhas),'vencidas'):null;
  const fixas=secao('Contas fixas',h('button',{type:'button',class:'lk',onclick:()=>formConta(),'aria-label':'Nova conta fixa'},svgIco('mais',16),'Conta'),
    lista.length?lista.map(x=>linha(x,false)):h('p',{class:'empty'},'Nenhuma conta neste mês.'));
  /* descontadas no contracheque: só para saber quanto custam (o salário já é lançado líquido) */
  const folhaS=c.F.length?secao('Descontadas em folha',h('span',{class:'ct-falta num'},brl(c.folha)),c.F.slice().sort(ordemContas).map(x=>linha(x,false)),'descfolha'):null;
  if(folhaS)folhaS.append(h('p',{class:'note'},'Já vêm descontadas do salário líquido: não saem de nenhum local e não entram nas saídas do mês.'));
  const fatS=fats.length?secao('Faturas do cartão',h('button',{type:'button',class:'lk',onclick:()=>abrirAntecipar(),'aria-label':'Antecipar fatura do cartão'},svgIco('antecipar',16),'Antecipar'),fats):null;
  return[resumoC,vencAnt,fixas,folhaS,fatS];
}
/* aba Lançamentos: busca, tipo em pílulas e a lista do mês agrupada por dia. A linha inteira abre a edição.
   Filtrar esconde linhas sem redesenhar a tela, para não perder o foco ao digitar */
function listaLancamentos(c,m,metas,allR){
  const f=S.filtro||(S.filtro={q:'',cat:'',quem:'',forma:'',cartao:'',marcador:'',tipo:'tudo'});if(!f.tipo)f.tipo='tudo';if(!f.cartao)f.cartao='';if(!f.marcador)f.marcador='';
  if(S.irTipo){f.tipo=S.irTipo;S.irTipo=null}
  const hj=hoje(),ontem=addDias(hj,-1),cores=coresCategorias(m),itens=[];
  const metaNome=id=>{const mt=metas.find(z=>z.id===id);return mt?mt.nome:''};
  for(const x of c.E){const v=cents(x.valor);itens.push({tipo:'entradas',x,data:x.data||'',v,sinal:1,t:titEntrada(x),ico:icq(x.tipo,'ok'),
    det:['Entrada',pct(v,c.entradas+c.aReceber)+' do total'].concat(quemLocal(x)),chips:[chipProg(x),x.marcador?chipMarc(x.marcador,x.parte):null,x.marcador?chipParte(x.parte):null,porChip(x)],abrir:()=>verRegistro('entradas',x),txt:[x.tipo,x.descricao,x.quem,localNome(x.local),x.marcador,x.marcador&&x.parte]})}
  for(const x of c.G.concat(c.GP)){const v=cents(x.valor),cr=isCredito(x.forma);itens.push({tipo:'gastos',x,data:x.data||'',v,sinal:-1,t:x.descricao||x.categoria,ico:icq(x.categoria,'s'+(cores[x.categoria||'Outros']||0)),
    det:[x.descricao?x.categoria:'',x.forma?x.forma+(x.cartao?' '+x.cartao:''):''].concat(cr?[x.quem]:quemLocal(x),[cr&&x.mes!==m?'fatura de '+mesAbr(x.mes):'']),
    chips:[x.parcelas>1&&x.parcela?chip(x.parcela+'/'+x.parcelas,'acc'):chipParcConta(x),x.marcador?chipMarc(x.marcador,x.parte):null,x.marcador?chipParte(x.parte):null,x.essencial?chip('Essencial'):null,Array.isArray(x.itens)&&x.itens.length?chip(x.itens.length+(x.itens.length===1?' item':' itens')):null,!isCredito(x.forma)?chipProg(x):null,porChip(x)],abrir:()=>verGasto(x),
    txt:[x.descricao,x.categoria,x.forma,x.cartao,x.quem,dataBR(x.data),x.marcador,x.marcador&&x.parte,x.comercio,x.nota&&x.nota.loja].concat(Array.isArray(x.itens)?x.itens.flatMap(i=>i?[i.nome,i.produto]:[]):[])})}
  for(const x of c.C.filter(x=>contaQuitada(x)&&contaCobrada(x))){const v=contaValor(x),cr=contaCredito(x);itens.push({tipo:'contas',x,data:cr?dataItem(x):(x.dataPago||''),v,sinal:-1,t:x.nome,ico:icq(x.nome),
    det:[cr?'Conta fixa no cartão':'Conta fixa paga',catDaConta(x)===SEM_CAT_CONTA?'':catDaConta(x),cr?(x.cartao||''):x.forma,cr?'':localNome(x.local)],chips:[contaProgMes(x)?chip('programado para '+diaMes(x.dataPago),'late'):null,chipParcConta(x),x.marcador?chipMarc(x.marcador,x.parte):null,x.marcador?chipParte(x.parte):null,porChip(x)],abrir:()=>verRegistro('contas',x),txt:[x.nome,catDaConta(x),x.forma,x.cartao,localNome(x.local),x.marcador,x.marcador&&x.parte]})}
  for(const x of c.R.concat(c.RP)){const v=cents(x.valor);itens.push({tipo:'reservas',x,data:x.data||'',v:Math.abs(v),sinal:v<0?1:-1,t:x.nome||x.tipo||'Reserva',ico:icq(x.tipo,'s3'),
    det:[x.tipo,x.metaId&&metaNome(x.metaId)?'meta '+metaNome(x.metaId):''].concat(quemLocal(x)),chips:[v<0?chip('Resgate'):null,chipProg(x),porChip(x)],abrir:()=>verRegistro('reservas',x),txt:[x.nome,x.tipo,x.quem,localNome(x.local),metaNome(x.metaId)]})}
  for(const it of itens)it.txt.push(brl(it.v));
  /* mais recente primeiro; sem data no fim */
  itens.sort((a,b)=>(!a.data)-(!b.data)||b.data.localeCompare(a.data)||(b.x.criado||0)-(a.x.criado||0));
  const rotDia=d=>{if(!d)return'Sem data';const dt=new Date(d+'T12:00:00'),sem=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][dt.getDay()];
    return(d===hj?'Hoje':d===ontem?'Ontem':sem)+', '+Number(d.slice(8))+' '+MESES_ABR[Number(d.slice(5,7))-1]+(d.slice(0,4)!==hj.slice(0,4)?' '+d.slice(0,4):'')};
  const linha=it=>{const ch=it.chips.filter(Boolean);
    return deslizavel(it.el=h('button',{type:'button',class:'lan-row','data-tipo':it.tipo,'data-foco':it.x&&it.x.id?'lan:'+it.tipo+':'+it.x.id:null,onclick:it.abrir,title:'Abrir para ver ou editar'},it.ico,
      h('span',{class:'lan-txt'},h('span',{class:'lan-t'},it.t),h('span',{class:'lan-d'},it.det.filter(Boolean).join(' · ')),ch.length?h('span',{class:'lan-ch'},ch):null),
      h('span',{class:'lan-v num'+(it.sinal>0?' pos':'')},(it.sinal>0?'+ ':'− ')+brl(it.v)),h('span',{class:'lan-seta'},svgIco('dir',18))),it.tipo,it.x)};
  const grupos=[];for(const it of itens){const g=grupos[grupos.length-1];if(g&&g.d===it.data)g.L.push(it);else grupos.push({d:it.data,L:[it]})}
  for(const g of grupos){g.tot=h('span',{class:'num so-tela dia-tot'});let ta=0;for(const it of g.L)ta+=it.sinal*it.v;
    g.el=h('section',{class:'dia-grupo'},h('h3',{class:'rot-secao'},h('span',null,rotDia(g.d)),g.tot,h('span',{class:'num so-print'},(ta>=0?'+ ':'− ')+brl(Math.abs(ta)))),h('div',{class:'card lan-lista'},g.L.map(linha)))}
  /* filtros só dos gastos: categoria, pessoa e forma */
  const distintos=k=>[...new Set(c.G.concat(c.GP).map(x=>x[k]).filter(Boolean).map(String))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const paineis=[];
  const abre=(k,rot,todos,opL)=>{const op=opL||distintos(k);if(f[k]&&op.indexOf(f[k])<0)f[k]='';
    const txt=h('span',null,rot+': '+(f[k]||todos));
    const bt=h('button',{type:'button',class:'btn small filtro-bt','aria-expanded':'false',onclick(){const abrir=painel.hidden;for(const p of paineis){p.el.hidden=true;p.bt.setAttribute('aria-expanded','false')}
      painel.hidden=!abrir;bt.setAttribute('aria-expanded',String(abrir))}},txt,h('span',{class:'dobra-seta','aria-hidden':'true'},'▾'));
    const ops=[['',todos]].concat(op.map(v=>[v,v]));
    const chips=ops.map(([v,l])=>h('button',{type:'button',class:'chip-btn','aria-pressed':String((f[k]||'')===v),onclick(){f[k]=v;
      chips.forEach((b,i)=>b.setAttribute('aria-pressed',String(ops[i][0]===v)));txt.textContent=rot+': '+(v||todos);painel.hidden=true;bt.setAttribute('aria-expanded','false');aplicar()}},l));
    const painel=h('div',{class:'filtro-ops',role:'group','aria-label':rot,hidden:true},chips);paineis.push({el:painel,bt});return[bt,painel]};
  /* v104: o filtro de categoria também traz as contas fixas pagas dela (em "Tudo") */
  const opCat=[...new Set(distintos('categoria').concat(itens.filter(it=>it.tipo==='contas').map(it=>catDaConta(it.x))))].sort((a,b)=>a.localeCompare(b,'pt-BR'));if(f.cat&&opCat.indexOf(f.cat)<0)f.cat='';
  const selCat=h('select',{'aria-label':'Categorias',onchange(e){f.cat=e.target.value;aplicar()}},h('option',{value:''},'Categorias'),opCat.map(v=>h('option',{value:v,selected:f.cat===v},v)));
  const[btP,pnP]=abre('quem','Pessoas','Todas'),[btF,pnF]=abre('forma','Formas','Todas');
  /* cartão e marcador só aparecem quando o mês tem algum */
  const[btC,pnC]=distintos('cartao').length?abre('cartao','Cartões','Todos'):(f.cartao='',[null,null]),marcs=[...itens.reduce((mm,it)=>{const v=it.x.marcador;if(v&&!mm.has(norm(String(v))))mm.set(norm(String(v)),String(v));return mm},new Map()).values()].sort((a,b)=>a.localeCompare(b,'pt-BR')),[btM,pnM]=marcs.length?abre('marcador','Marcadores','Todos',marcs):(f.marcador='',[null,null]);
  /* o marcador vale para gasto, entrada e conta: fica fora dos filtros que são só dos gastos */
  const filtroM=btM?h('div',{class:'filtro lan-filtro lan-marc'},h('div',{class:'filtro-sel'},btM),pnM):null;
  /* filtros de gasto ficam atrás de um botão (abertos se algum estiver em uso) */
  const boxG=h('div',{class:'filtro lan-filtro',hidden:!(f.cat||f.quem||f.forma||f.cartao)},h('div',{class:'filtro-sel'},selCat,btP,btF,btC),pnP,pnF,pnC);
  const btFil=h('button',{type:'button',class:'btn small ghost lan-fil-bt','aria-expanded':String(!boxG.hidden),onclick(){boxG.hidden=!boxG.hidden;btFil.setAttribute('aria-expanded',String(!boxG.hidden))}},'Filtrar gastos');
  const filtrosG=itens.filter(it=>it.tipo==='gastos'||it.tipo==='contas').length>=4?h('div',{class:'lan-fil'},btFil,boxG):null;
  const busca=h('input',{type:'search',class:'lan-busca',placeholder:'Nome, produto ou valor',value:f.q,'aria-label':'Buscar lançamento neste mês',autocomplete:'off',oninput(e){f.q=e.target.value;aplicar()}});
  const TIPOS=[['tudo','Tudo'],['gastos','Gastos'],['entradas','Entradas'],['contas','Contas'],['reservas','Reservas']];
  const pills=TIPOS.map(([k,l])=>h('button',{type:'button',class:'pill','data-t':k,'aria-pressed':String(f.tipo===k),onclick(){f.tipo=k;aplicar()}},l));
  const info=h('p',{class:'note num filtro-info','aria-live':'polite'});
  /* marcador escolhido no filtro: o total dele em todos os meses fica em destaque (a lista abaixo é só deste mês) */
  const totM=h('div',{class:'lan-marc-tot',hidden:true});
  const limpar=h('button',{class:'btn small ghost',type:'button',onclick(){S.filtro={q:'',cat:'',quem:'',forma:'',cartao:'',marcador:'',tipo:f.tipo};render(true)}},'Limpar filtros');
  const acum={};for(const r of allR)if(r.mes<=m)acum[r.tipo||'Outros']=(acum[r.tipo||'Outros']||0)+cents(r.valor);
  const accRes=Object.keys(acum).length?h('p',{class:'note num acc-res'},'Reservas acumuladas até '+nomeMes(m)+': '+brl(sum(Object.values(acum),x=>x))+' ('+Object.entries(acum).map(([k,v])=>k+' '+brl(v)).join(' · ')+')'):null;
  /* busca: o texto (sem diferença de acento e com espaço comum no lugar do espaço do R$) ou o valor */
  const sp=t=>norm(String(t).replace(/\u00a0/g,' '));
  const numTxt=t=>String(t).replace(/[^\d,]/g,'');/* "R$ 1.234,56" -> "1234,56" */
  for(const it of itens){it.busca=sp(it.txt.filter(Boolean).join(' '));it.num=numTxt(brl(it.v))}
  /* "1000" ou "1.000" acha R$ 1.000,xx (não R$ 10,00 nem R$ 100,00); com vírgula, "33,3" acha R$ 33,3x */
  const casaValor=(n,qn)=>qn.indexOf(',')>=0?n.startsWith(qn):n.split(',')[0]===qn;
  const aplicar=()=>{const q=sp(f.q.trim()),qd=/^[\d.,\sr$]+$/i.test(q)&&/\d/.test(q)?numTxt(q):'',filG=!!filtrosG&&(f.tipo==='tudo'||f.tipo==='gastos')&&!!(f.cat||f.quem||f.forma||f.cartao);let n=0,ent=0,entAR=0,sai=0,saiP=0;
    for(const g of grupos){let t=0,vis=0;
      for(const it of g.L){const ok=f.marcador?norm(String(it.x.marcador||''))===norm(f.marcador):(f.tipo==='tudo'||it.tipo===f.tipo)&&(!filG||(it.tipo==='gastos'||it.tipo==='contas'&&!!f.cat)&&(!f.cat||(it.tipo==='contas'?catDaConta(it.x):it.x.categoria)===f.cat)&&(!f.quem||it.x.quem===f.quem)&&(!f.forma||it.x.forma===f.forma)&&(!f.cartao||it.x.cartao===f.cartao))&&(!f.marcador||norm(String(it.x.marcador||''))===norm(f.marcador))
          &&(!q||it.busca.includes(q)||!!qd&&casaValor(it.num,qd));
        /* resgate de reserva diminui as saídas (como no cálculo do mês), em vez de contar como entrada */
        it.el.hidden=!ok;if(ok){vis++;n++;t+=it.sinal*it.v;
          /* programado (data depois de hoje): fica à parte, como o "a receber" e como no total de Saídas */
          const prog=(it.tipo==='gastos'||it.tipo==='reservas')&&saiDepois(it.x)||it.tipo==='contas'&&contaProgMes(it.x);
          if(prog)saiP+=it.tipo==='reservas'?-it.sinal*it.v:it.v;else if(it.tipo==='reservas')sai-=it.sinal*it.v;else if(it.sinal>0){if(it.tipo==='entradas'&&entradaAReceber(it.x))entAR+=it.v;else ent+=it.v}else sai+=it.v}}
      g.el.hidden=!vis;g.tot.textContent=(t>=0?'+ ':'− ')+brl(Math.abs(t));g.tot.classList.toggle('pos',t>0)}
    pills.forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('data-t')===f.tipo)));
    if(filtrosG)filtrosG.hidden=!(f.tipo==='tudo'||f.tipo==='gastos');if(accRes)accRes.hidden=f.tipo!=='reservas';
    limpar.hidden=!(q||f.cat||f.quem||f.forma||f.cartao||f.marcador);
    info.textContent=!itens.length?'':n?n+(n===1?' lançamento':' lançamentos')+(ent||entAR?' · entradas '+brl(ent)+(entAR?' (+ '+brl(entAR)+' a receber)':''):'')+(sai||saiP?' · saídas '+brl(sai)+(saiP?' ('+(saiP>0?'+ ':'− ')+brl(Math.abs(saiP))+' programado)':''):''):'Nenhum lançamento encontrado com esses filtros.';
    const tM=f.marcador?totalDoMarcador(f.marcador):null;totM.hidden=!tM;
    if(tM){const carr=S.mode==='cloud'&&(!S.anosOk||(typeof anosTodos==='function'&&anosTodos().length>0)),per=tM.ini?(tM.ini===tM.fim?nomeMes(tM.ini):'de '+mesAbr(tM.ini)+' a '+mesAbr(tM.fim)):'';
      /* "neste mês" só com o marcador como único filtro, quando o mês não é tudo */
      const soMarc=true,noMes=sai-ent-entAR;
      totM.replaceChildren(totalMarcador(tM.c,tM.n+(tM.n===1?' lançamento':' lançamentos')+(per?' · '+per:'')+(soMarc&&n&&noMes!==tM.c?' · neste mês '+brl(noMes):'')+(carr?' · ainda carregando os outros anos…':''),carr,tM.nome),
        h('button',{type:'button',class:'btn small ghost',onclick:()=>abrirMarcadores(tM.nome)},'Ver o detalhe ›'))}
    soMarcador()};
  const rap=frequentes();
  const pillsEl=h('div',{class:'pills',role:'group','aria-label':'Tipo de lançamento'},pills),
    addEl=h('div',{class:'lan-add'},addBtn('Gasto',()=>formGasto()),addBtn('Entrada',()=>formEntrada()),addBtn('Reserva',()=>formReserva())),
    rapEl=rap.length?h('div',{class:'rapidos no-form'},h('span',{class:'note'},'Lançar de novo:'),rap.map(x=>h('button',{class:'chip-btn',type:'button',title:x.categoria+' · '+x.forma+(x.cartao?' '+x.cartao:''),onclick:()=>formGasto(null,x)},rotFreq(x,rap)))):null;
  /* com um marcador escolhido, a tela fica só com ele: o seletor, o total, os gastos dele e o botão de voltar. Busca, tipos, filtros,
     botões de lançar, "Lançar de novo", rodapé e a etiqueta do próprio marcador em cada linha saem (voltam ao tirar o marcador) */
  function soMarcador(){const mk=!!f.marcador;for(const e of[busca,pillsEl,addEl,rapEl,peEl])if(e)e.hidden=mk;
    if(mk){if(filtrosG)filtrosG.hidden=true;if(accRes)accRes.hidden=true}info.hidden=mk;limpar.textContent=mk?'Ver todos os lançamentos':'Limpar filtros';
    for(const it of itens){for(const cm of it.el.querySelectorAll('.chip-marc'))cm.hidden=mk;for(const cp of it.el.querySelectorAll('.chip-parte'))cp.hidden=!mk}}
  const peEl=h('div',{class:'card-pe'},h('button',{class:'btn small ghost',type:'button',onclick:()=>abrirBusca()},svgIco('busca',16),' Buscar'),marcadores().length?h('button',{class:'btn small ghost',type:'button',onclick:()=>abrirMarcadores()},svgIco('marcador',16),' Marcadores'):null,h('button',{class:'btn small ghost',type:'button',onclick:()=>abrirImportar()},svgIco('importar',16),' Importar extrato do banco ou do cartão'));
  const el=h('section',{class:'lancs','aria-label':'Lançamentos de '+nomeMes(m)},
    busca,pillsEl,filtrosG||filtroM?h('div',{class:'lan-filtros'},filtrosG,filtroM):null,totM,h('div',{class:'filtro-pe'},info,limpar),accRes,
    itens.length?h('div',{class:'lan-dias'},grupos.map((g,i)=>i===0&&typeof Deslizar!=='undefined'?[g.el,Deslizar.dica()]:g.el)):h('div',{class:'card'},h('p',{class:'empty'},'Nenhum lançamento em '+nomeMes(m)+'. Use o + para lançar gastos, entradas, contas e reservas.')),/* v74: "Lançar de novo" depois da lista (os mesmos atalhos também ficam no alto do formulário de gasto, em "Repetir") */rapEl,peEl);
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
/* v95: os anos de que um período precisa: na semana (e em dias ou datas) os da semana; em meses, os de cada mês e o seguinte ao último (compra de dezembro na fatura de janeiro) */
function anosDoPeriodo(P){if(P.semana)return anosSemana(P);const L=(P.meses||[]).map(anoDe);return L.length?[...new Set(L.concat([Math.max.apply(null,L)+1]))]:[]}
function anosSemana(P){const a=new Set([anoDe(P.ini)-1,anoDe(P.ini),anoDe(P.fim),anoDe(addMes(P.fim.slice(0,7),2))]);return[...a]}
function dadosPeriodo(P){
  let E,G,C,R;
  if(P.semana){
    const dentro=d=>!!d&&d>=P.ini&&d<=P.fim;
    for(const y of anosSemana(P))ensureYear(y);
    E=rows('entradas').filter(x=>dentro(x.data)&&!programado(x));
    G=rows('gastos').filter(x=>dentro(x.data)&&!(nParc(x)>1)&&!programado(x));
    C=rows('contas').filter(x=>x.pago&&!contaCredito(x)&&!contaFolha(x)&&dentro(x.dataPago)&&x.dataPago<=hoje()||contaCredito(x)&&dentro(dataItem(x))&&contaCobrada(x));
    R=rows('reservas').filter(x=>dentro(x.data)&&!programado(x));
  }else{
    ensureYear(anoDe(P.meses[0]));ensureYear(anoDe(P.meses[0])+1);const set=new Set(P.meses);
    E=rows('entradas').filter(x=>set.has(x.mes)&&!entradaAReceber(x));G=rows('gastos').filter(x=>set.has(mesVisto(x))&&!saiDepois(x));
    /* conta no cartão só conta a partir da data da cobrança (regra da v33, igual à aba Mês) */
    C=rows('contas').filter(x=>set.has(x.mes)&&contaSaiu(x)&&!contaFolha(x));R=rows('reservas').filter(x=>set.has(x.mes)&&!saiDepois(x));
  }
  const entradas=sum(E,x=>cents(x.valor)),gastos=sum(G,x=>cents(x.valor)),contas=sum(C,contaValor),reservas=sum(R,x=>cents(x.valor));
  let gc=null;return{E,G,C,R,get GC(){return gc||(gc=comContas(G,C))},gastosC:gastos+contas,entradas,gastos,contas,reservas,saidas:gastos+contas+reservas,saldo:entradas-gastos-contas-reservas};
}
/* v94: escolha do período de Análises, numa janela só. Calendário vale para todas as abas; dias, meses seguidos e datas valem para a aba Compras */
function abrirPeriodo(){
  const dlg=$('#dlg'),v=S.perCompras||0,f=typeof faixaCompras==='function'?faixaCompras():null,hj=hoje(),mc=typeof mesesCompras==='function'?mesesCompras(periodoAtual()):null;
  /* v95: depois de escolher (ou fechar), o foco volta ao título do período, que a tela nova refez */
  dlg.addEventListener('close',()=>setTimeout(()=>{const t=document.querySelector('#app .per-titulo');if(t){try{t.focus({preventScroll:true})}catch(_){}}},80),{once:true});
  /* v95: com período próprio das compras, o calendário que vale para as outras abas fica marcado à parte */
  const cal=(k,l)=>h('button',{type:'button',class:'pill'+(v&&S.per===k?' per-outras':''),'data-per':k,'aria-pressed':String(!v&&S.per===k),onclick(){const era=S.per;S.per=k;S.perCompras=0;S.prodTodos=false;
    if(k==='semana'&&era!=='semana')S.semana=segundaDe(hj.slice(0,7)===S.mes?hj:S.mes+'-01');dlg.close();render(true)}},l,v&&S.per===k?h('small',null,' · outras abas'):null);
  /* em uso: a opção escolhida, os últimos N dias até hoje ou os N meses que chegam ao mês de hoje */
  const usado=val=>typeof val==='number'?S.perCompras===val||!!(mc&&mc.ult&&mc.n===val):!!(f&&f.ult&&'d'+f.n===val);
  const prop=(val,l)=>h('button',{type:'button',class:'pill','data-per':String(val),'aria-pressed':String(usado(val)),onclick(){S.perCompras=val;S.prodTodos=false;if(typeof escolherAbaPer==='function')escolherAbaPer('produtos');dlg.close();render(true)}},l);
  const de=h('input',{type:'date',class:'per-de',value:f&&!f.ult?f.ini:addDias(hj,-29),'aria-label':'De'}),ate=h('input',{type:'date',class:'per-ate',value:f&&!f.ult?f.fim:hj,'aria-label':'Até'}),erro=h('p',{class:'note neg per-erro',role:'alert'});erro.hidden=true;
  const aplicar=()=>{const a=de.value,b=ate.value,ok=/^\d{4}-\d\d-\d\d$/;let msg='';
    if(!ok.test(a)||!ok.test(b))msg='Escolha as duas datas.';else if(a>b)msg='A data "De" não pode ser depois da data "Até".';else if(Math.round((Date.parse(b)-Date.parse(a))/864e5)+1>366)msg='Escolha até 366 dias. Para mais tempo, use "Ano" ou "12 meses".';
    /* o aviso aparece antes de receber o texto: assim o leitor de tela anuncia */
    if(msg){erro.hidden=false;erro.textContent=msg;return}
    S.perCompras='r:'+a+':'+b;S.prodTodos=false;if(typeof escolherAbaPer==='function')escolherAbaPer('produtos');dlg.close();render(true)};
  const grupo=(t,...x)=>h('div',{class:'per-grupo',role:'group','aria-label':t},h('span',{class:'per-rot'},t),h('div',{class:'per-ops'},x));
  dlg.replaceChildren(h('div',{class:'folha per-folha'},
    h('div',{class:'form-top'},h('span',{class:'alca','aria-hidden':'true'}),h('h2',{id:'dlg-title'},'Período'),h('button',{type:'button',class:'fechar','aria-label':'Fechar',onclick:()=>dlg.close()},svgIco('fechar',20))),
    grupo('Pelo calendário',cal('semana','Semana'),cal('mes','Mês'),cal('trimestre','Trimestre'),cal('semestre','Semestre'),cal('ano','Ano')),
    grupo('Últimos dias',[7,15,30,45,60,90].map(n=>prop('d'+n,n+' dias'))),
    grupo('Últimos meses',[2,3,6,12].map(n=>prop(n,n+' meses'))),
    h('div',{class:'per-grupo',role:'group','aria-label':'Escolher as datas'},h('span',{class:'per-rot'},'Escolher as datas'),
      h('div',{class:'per-datas'},h('label',null,h('span',null,'De'),de),h('label',null,h('span',null,'Até'),ate)),erro,
      h('button',{type:'button',class:'btn primary per-aplicar',onclick:aplicar},'Ver este período')),
    h('p',{class:'note'},'O calendário vale para todas as abas. Últimos dias, últimos meses e datas escolhidas valem para a aba Compras (produtos e comércios); as outras abas continuam no calendário.')));
  mostraDlg(dlg)}
/* v94: andar o período de Análises (setas e gesto de deslizar fazem o mesmo). Na aba Compras à vista, com dias ou datas escolhidas, anda esse mesmo número de dias */
/* v95: com meses seguidos também (antes andava o calendário escondido); nunca passa de hoje, e chegando a hoje volta a ser "Últimos …" */
function moverPeriodo(n){const P=periodoAtual(),bar=document.querySelector('#app .bar-per'),naCompras=!!(bar&&bar.classList.contains('em-compras')),hj=hoje(),mh=hj.slice(0,7);
  if(naCompras&&typeof faixaCompras==='function'){const f=faixaCompras(),mc=f?null:mesesCompras(P);
    if(f){if(n>0&&f.fim>=hj){toast('O período já vai até hoje.');return}let fim=addDias(f.fim,f.n*n);if(fim>hj)fim=hj;
      if(n<0&&addDias(fim,1-f.n)<limMes().min+'-01'){toast('Não dá para voltar mais.');return}
      S.perCompras=fim===hj?'d'+f.n:'r:'+addDias(fim,1-f.n)+':'+fim;S.prodTodos=false;render(true);return}
    if(mc){if(n>0&&mc.fim>=mh){toast('O período já vai até o mês de hoje.');return}let fim=addMes(mc.fim,mc.n*n);if(fim>mh)fim=mh;
      if(n<0&&addMes(fim,1-mc.n)<limMes().min){toast('Não dá para voltar mais.');return}
      S.perCompras='m'+mc.n+':'+(fim===mh?'hoje':fim);S.prodTodos=false;render(true);return}}
  if(P.semana){S.semana=addDias(P.ini,7*n);render(true)}else go(addMes(S.mes,P.passo*n))}
function viewPeriodos(){
  const P=periodoAtual(),D=dadosPeriodo(P),out=[];
  /* na aba Compras com dias ou datas escolhidas, as setas andam esse mesmo número de dias */
  const mover=moverPeriodo;
  const abrirMes=m=>{S.view='mes';location.hash='mes';go(m)};
  /* v94: um período só, numa linha. O título abre a escolha (calendário, últimos dias, últimos meses ou datas); com período próprio das compras, a aba Compras mostra o dele */
  const Pc=typeof periodoCompras==='function'?periodoCompras(P):P;
  const rotTit=P.semana?h('span',{class:'tit-sem'},h('span',null,'Semana'),h('small',{class:'num'},dataBR(P.ini).slice(0,5)+' a '+dataBR(P.fim))):P.label;
  const bar=stepper(Pc.proprio?[h('span',{class:'tit-cal'},rotTit),h('span',{class:'tit-comp'},h('span',null,Pc.titulo),h('small',{class:'num'},Pc.sub))]:rotTit,()=>mover(-1),()=>mover(1),h('button',{class:'btn small',type:'button',onclick:exportarPDF,'aria-label':'Exportar PDF'},h('span',{class:'so-largo'},'Exportar '),'PDF'),abrirPeriodo);
  bar.classList.add('bar-per');{const bs=bar.querySelectorAll('button[aria-label="Anterior"],button[aria-label="Próximo"]');if(bs[0])bs[0].setAttribute('aria-label','Período anterior');if(bs[1])bs[1].setAttribute('aria-label','Próximo período')}{const tb=bar.querySelector('.titulo');if(tb){tb.title='Escolher o período';tb.classList.add('per-titulo');tb.setAttribute('aria-haspopup','dialog');tb.prepend(h('span',{class:'per-ico','aria-hidden':'true'},svgIco('mes',16)))}}
  out.push(bar);
  /* v95: os anos do período das compras são pedidos antes de conferir; a espera diz qual período falta */
  /* v95: os anos do período das compras são pedidos aqui; enquanto chegam, só a aba Compras espera (extras.js) */
  const anosP=P.semana?anosSemana(P):[anoDe(P.meses[0]),anoDe(P.meses[0])+1];
  if(Pc.proprio)anosDoPeriodo(Pc).forEach(ensureYear);
  const falta=faltando([...new Set(anosP)].flatMap(y=>YEARLY.map(col=>keyOf(col,y))).concat(['reservas']));
  if(falta.length){
    /* na espera não há abas: o título e as setas são do calendário, que é o que está carregando (as setas saem do mês que não chega) */
    out.push(aguardando(falta,'os lançamentos de '+P.label.toLowerCase().replace(/^semana/,'a semana')));return out}
  out.push(h('p',{class:'print-only'},'Finanças da casa · Resumo '+(P.semana?'da '+P.label.toLowerCase():'de '+P.label)+' · gerado em '+dataBR(hoje())));
  const tot=(cls,label,v)=>h('div',{class:'kpi '+cls},h('small',null,label),h('strong',{class:'num'},brl(v)));
  /* abas de Períodos (periodos.js): cada quadro diz a que aba pertence; sem o arquivo, a tela fica como antes, tudo junto */
  const temAbas=typeof abasPeriodo==='function',aba=(k,x)=>temAbas?naAba(k,x):x;
  const kpis=aba('resumo',h('div',{class:'kpis'},tot('in','Entradas',D.entradas),tot('out','Saídas',D.saidas),tot('res','Guardado',D.reservas),tot('pay','Saldo do período',D.saldo)));
  out.push(kpis);
  if(P.semana)out.push(...aba('resumo',comoCalc('A semana usa a data de cada lançamento. Contas fixas entram pela data do pagamento, e de uma compra parcelada só entra a primeira parcela.')));
  const bars=(obj,total,vazio)=>{const l=Object.entries(obj).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...l.map(x=>x[1]));
    return l.length?h('div',{class:'hb'},l.map(([n,v])=>h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,n),h('span',{class:'num'},brl(v)+' · '+pct(v,total))),h('div',{class:'track'},h('i',{style:'width:'+(v/mx*100)+'%'}))))):h('p',{class:'empty'},vazio)};
  const cats={},tipos={};
  for(const g of D.GC)cats[g.categoria||'Outros']=(cats[g.categoria||'Outros']||0)+cents(g.valor);
  /* período anterior do mesmo tamanho, para a comparação de cada categoria (só quando os dados dele já carregaram) */
  const Pant=P.semana?{semana:true,ini:addDias(P.ini,-7),fim:addDias(P.fim,-7)}:{meses:P.meses.map(mm=>addMes(mm,-P.passo)),passo:P.passo},
    Dant=dadosPeriodo(Pant),antOk=!faltando((Pant.semana?anosSemana(Pant):[...new Set(Pant.meses.map(anoDe))]).flatMap(y=>YEARLY.map(col=>keyOf(col,y)))).length,
    antRot=P.semana?'semana anterior':P.passo===1?MESES_ABR[Number(Pant.meses[0].slice(5))-1]:'período anterior',antTit=P.semana?'Semana anterior':P.passo===1?nomeMes(Pant.meses[0]):'Período anterior',catsAnt={};
  let varS=null;/* Entradas e Saídas: ▲/▼ em % contra o período anterior do mesmo tamanho */
  if(antOk&&temAbas){const vt=variacoesTotais(P,D,Dant),ks=kpis.children;if(vt&&vt.e)ks[0].append(vt.e);if(vt&&vt.s){varS=vt.s.cloneNode(true);ks[1].append(vt.s)}}
  for(const g of Dant.GC)catsAnt[g.categoria||'Outros']=(catsAnt[g.categoria||'Outros']||0)+cents(g.valor);
  const catsPeriodo=()=>{const l=Object.entries(cats).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...l.map(x=>x[1])),da=(G,n)=>G.filter(g=>(g.categoria||'Outros')===n);
    const cores=coresCategorias(P.semana?P.ini.slice(0,7):P.meses[0]);
    const abre=n=>dlgCategoria({nome:n,titulo:P.label,rotTotal:'Total do período',L:da(D.GC,n),total:D.gastosC,ant:antOk?{rot:antTit,v:catsAnt[n]||0}:null,variosAnos:false});
    return l.length?[barraCategorias(l,D.gastosC,cores,abre),h('div',{class:'hb'},l.map(([n,v])=>{const ant=catsAnt[n]||0,d=v-ant;
      return h('button',{class:'hb-row cat-lin',type:'button',title:'Ver os gastos de '+n,onclick:()=>abre(n)},
        h('span',{class:'lab'},h('span',null,h('i',{class:'sw s'+(cores[n]||0),'aria-hidden':'true'}),n),h('span',{class:'num cat-val'},h('b',{class:'selo'},brl(v)),' · '+pct(v,D.gastosC))),h('span',{class:'track'},h('i',{class:'s'+(cores[n]||0),style:'width:'+(v/mx*100)+'%'})),
        h('span',{class:'cat-var num'},h('span',null,!antOk?'':ant?(d===0?'Igual: '+antRot:(d>0?'▲ ':'▼ ')+brl(Math.abs(d))+(d>0?' a mais':' a menos')+' que '+(P.semana?'na ':P.passo===1?'em ':'no ')+antRot):'Não teve '+(P.semana?'na ':P.passo===1?'em ':'no ')+antRot),h('span',{class:'so-tela'},'ver ›')))}))]
      :h('p',{class:'empty'},'Os gastos do período aparecem aqui por categoria.')};
  for(const e of D.E)tipos[e.tipo||'Outros']=(tipos[e.tipo||'Outros']||0)+cents(e.valor);
  const maiores=D.G.map(g=>({t:g.descricao||g.categoria,v:cents(g.valor),m:[chip(g.categoria,'acc'),chip(g.forma),g.parcelas>1&&g.parcela?chip('Parcela '+g.parcela+'/'+g.parcelas+' · fatura de '+nomeMes(g.mes)):null,chip(dataBR(g.data)),porChip(g)]}))
    .concat(D.C.map(c=>({t:c.nome,v:contaValor(c),m:[chip('Conta fixa','acc'),chip(dataBR(c.dataPago)),porChip(c)]}))).sort((a,b)=>b.v-a.v).slice(0,5);
  const topCat=Object.entries(cats).sort((a,b)=>b[1]-a[1])[0];
  out.push(h('div',{class:'panels'},
    aba('resumo',card('Maiores saídas do período',null,null,maiores.length?[topCat&&h('p',{class:'note num',style:'margin-bottom:6px'},'Categoria que mais pesou: '+topCat[0]+', com '+brl(topCat[1])+' ('+pct(topCat[1],D.gastosC)+' dos gastos e contas)'),
      h('div',{class:'rows'},maiores.map((x,i)=>h('div',{class:'row nocheck'},h('div',{class:'hit'},h('span',{class:'t'},(i+1)+'. '+x.t),h('span',{class:'v num'},brl(x.v)),h('span',{class:'m'},x.m.filter(Boolean))))))]:h('p',{class:'empty'},'Nenhum gasto ou conta paga neste período.'))),
    typeof quadroGrupos==='function'?aba('categorias',quadroGrupos(P,D,Dant,antOk,antRot)):null,
    aba('categorias',seloTot(card('Gastos por categoria',brl(D.gastosC),null,catsPeriodo()))),
    aba('categorias',card('Entradas por tipo',brl(D.entradas),null,bars(tipos,D.entradas,'Salário, 13º, férias e bônus do período aparecem aqui.'))),
    (()=>{/* saídas (gastos e contas pagas) agrupadas por quem lançou */
      const porQuem={},nome=x=>x.lancadoPor?nomeDe(x.lancadoPor):'Sem registro';
      for(const g of D.G)porQuem[nome(g)]=(porQuem[nome(g)]||0)+cents(g.valor);
      for(const c of D.C)porQuem[nome(c)]=(porQuem[nome(c)]||0)+contaValor(c);
      return aba('categorias',card('Gastos e contas por quem lançou',brl(D.gastos+D.contas),null,bars(porQuem,D.gastos+D.contas,'Os gastos e as contas pagas do período aparecem aqui, separados por quem lançou.')))})()));
  /* Resumo enxuto: categorias em poucas linhas (só na tela), meta de gastos, planejei guardar × guardei, fixos e variáveis */
  if(temAbas){const cores=coresCategorias(P.semana?P.ini.slice(0,7):P.meses[0]),abreCat=n=>dlgCategoria({nome:n,titulo:P.label,rotTotal:'Total do período',L:D.GC.filter(g=>(g.categoria||'Outros')===n),total:D.gastosC,ant:antOk?{rot:antTit,v:catsAnt[n]||0}:null,variosAnos:false});
    /* v88: o painel abre o Resumo; a rosca toma o lugar do quadro curto de categorias (que fica para quem não tem o analises.js) */
    let cc=null;if(typeof Analises!=='undefined')out.splice(out.indexOf(kpis),0,...aba('resumo',Analises.painel(P,D,{cats,cores,abre:abreCat,varS})));
    else{cc=quadroCategoriasCurto(cats,D.gastosC,cores,abreCat);if(cc)cc.classList.add('so-tela')}
    const novos=[cc,quadroMetaGastos(P,D,cats),quadroGuardar(P,D),quadroFixosVariaveis(D)].filter(Boolean);
    if(novos.length)out.push(aba('resumo',h('div',{class:'panels'},novos)))}
  if(P.semana){
    const dias=Array.from({length:7},(_,i)=>addDias(P.ini,i)),nomes=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
    const porDia=dias.map(d=>sum(D.G.filter(g=>g.data===d),g=>cents(g.valor))+sum(D.C.filter(c=>(contaCredito(c)?dataItem(c):c.dataPago)===d),contaValor)),mx=Math.max(1,...porDia);
    out.push(aba('categorias',card('Saídas por dia',null,null,h('div',{class:'hb'},dias.map((d,i)=>h('div',{class:'hb-row'},h('div',{class:'lab'},h('span',null,nomes[i]+' '+dataBR(d).slice(0,5)),h('span',{class:'num'},brl(porDia[i]))),h('div',{class:'track'},h('i',{style:'width:'+(porDia[i]/mx*100)+'%'}))))))));
  }else if(P.meses.length>1){
    const cs=P.meses.map(calc),max=Math.max(1,...cs.map(c=>Math.max(c.entradas,c.saidas))),T=k=>sum(cs,c=>c[k]),nm=m=>MESES[Number(m.slice(5))-1];
    /* muitos meses: no celular só a inicial, em letra legível */
    const rotMes=mm=>P.meses.length>6?h('small',null,h('span',{class:'so-largo'},nm(mm).slice(0,3)),h('span',{class:'so-curto'},nm(mm)[0])):h('small',null,nm(mm).slice(0,3));
    out.push(aba('evolucao',card('Entradas e saídas por mês',null,h('span',{class:'note leg-ano'},h('i',{class:'sw ent','aria-hidden':'true'}),'Entradas',h('i',{class:'sw sai','aria-hidden':'true'}),'Saídas'),h('div',{class:'year-chart'},cs.map((c,i)=>
      h('button',{class:'col',type:'button',title:nm(P.meses[i])+': entradas '+brl(c.entradas)+', saídas '+brl(c.saidas),onclick:()=>abrirMes(P.meses[i])},
        h('div',{class:'bars'},h('i',{style:'height:'+(c.entradas/max*100)+'%'}),h('i',{style:'height:'+(c.saidas/max*100)+'%'})),rotMes(P.meses[i])))))));
    /* evolução de uma categoria mês a mês */
    const porCat={};for(const g of D.GC){const k=g.categoria||'Outros';const mv=mesVisto(g);(porCat[k]=porCat[k]||{})[mv]=((porCat[k]||{})[mv]||0)+cents(g.valor)}
    const catsOrd=Object.keys(porCat).sort((a,b)=>sum(Object.values(porCat[b]),x=>x)-sum(Object.values(porCat[a]),x=>x));
    if(catsOrd.length){
      if(!catsOrd.includes(S.catEvo))S.catEvo=catsOrd[0];
      const vals=P.meses.map(mm=>(porCat[S.catEvo]||{})[mm]||0),mxv=Math.max(1,...vals),totv=sum(vals,x=>x);
      /* média só a partir do primeiro mês com lançamentos (quem começou em outubro não divide por 12) */
      const ateN=P.meses.filter(mm=>mm<=hoje().slice(0,7)).length,ate=ateN||P.meses.length,ini=Math.min(Math.max(0,cs.findIndex(c=>c.entradas||c.saidas)),Math.max(0,ate-1)),
        totMed=sum(vals.slice(ini,ate),x=>x),nMed=Math.max(1,ate-ini),iMax=vals.indexOf(Math.max(...vals));
      out.push(aba('evolucao',card('Evolução por categoria',null,h('select',{'aria-label':'Categoria',class:'sel-cat',onchange(e){S.catEvo=e.target.value;render(true)}},catsOrd.map(k=>h('option',{value:k,selected:k===S.catEvo},k))),
        h('div',{class:'year-chart uma'},vals.map((v,i)=>h('button',{class:'col',type:'button',title:nm(P.meses[i])+': '+brl(v),onclick:()=>abrirMes(P.meses[i])},
          h('div',{class:'bars'},h('i',{style:'height:'+(v/mxv*100)+'%'})),rotMes(P.meses[i])))),
        h('p',{class:'note num',style:'margin-top:8px'},'Total: '+brl(totv)+' · média por mês'+(ini>0?' desde '+nm(P.meses[ini]).toLowerCase():'')+(ateN&&ateN<P.meses.length?' até agora':'')+': '+brl(Math.round(totMed/nMed))+(totv?' · maior mês: '+nm(P.meses[iMax])+' ('+brl(vals[iMax])+')':'')))));
    }
    const td=(v,cls)=>h('td',{class:'num '+(cls||'')},brl(v));
    out.push(aba('evolucao',card('Resumo mês a mês',null,null,h('div',{class:'scroll'},h('table',null,
      h('thead',null,h('tr',null,['Mês','Entradas','Contas','Gastos','Reservas','Saldo'].map(x=>h('th',null,x)))),
      h('tbody',null,cs.map((c,i)=>h('tr',{tabindex:0,title:'Abrir '+nomeMes(P.meses[i]),onclick:()=>abrirMes(P.meses[i]),onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();abrirMes(P.meses[i])}}},h('td',null,nm(P.meses[i])),td(c.entradas),td(c.contasPagas),td(c.gastos),td(c.reservas),td(c.restante,c.restante<0?'neg':'')))),
      h('tfoot',null,h('tr',null,h('td',null,'Total'),td(T('entradas')),td(T('contasPagas')),td(T('gastos')),td(T('reservas')),td(T('restante'),T('restante')<0?'neg':''))))))));
  }
  if(typeof quadrosEvolucao==='function')out.push(...quadrosEvolucao(P));
  /* abas (periodos.js): só a parte escolhida aparece na tela; o PDF imprime tudo */
  if(temAbas)return abasPeriodo(out);
  /* sem periodos.js (página antiga no cache): atalhos que rolam até cada parte */
  {const tit=el=>el.getAttribute('data-titulo')||(el.matches('h2')?el.textContent:(el.querySelector('header h2')||{}).textContent)||'';
    const alvos=[['Previsão',/^Previsão de caixa/],['Viagens',/^Viagens/],['Avisos',/^Avisos$/],['Evolução',/^Evolução/],['Comércios',/^Gasto por comércio/],['Produtos',/produto/i],['Relatório',/^Relatório do ano/]]
      .map(([rot,re])=>[rot,out.find(el=>el&&el.nodeType===1&&re.test(tit(el)))]).filter(x=>x[1]);
    if(alvos.length>=2){for(const[,el]of alvos)el.classList.add('alvo-atalho');
      out.splice(2,0,h('nav',{class:'atalhos so-tela','aria-label':'Ir para'},h('span',{class:'note'},'Ir para:'),alvos.map(([rot,el])=>h('button',{type:'button',class:'chip-btn',onclick(){
        if(el.classList.contains('fechado')){const b=el.querySelector('.dobra-bt');if(b)b.click()}el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}},rot))))}}
  return out;
}
/* ---------- aparência: tema (claro, escuro ou o do aparelho) e cor principal; fica guardado neste aparelho ---------- */
const TEMAS=[['auto','Automático'],['claro','Claro'],['escuro','Escuro']],CORES=[['azul','Azul','#3346c9'],['verde','Verde','#0f6e52'],['roxo','Roxo','#6a3fc9'],['grafite','Grafite','#33415c'],['vinho','Vinho','#9c2f4a'],
  /* visuais (mudam também o quadro do saldo): Grafite claro = quadro branco com faixa grafite e detalhes em verde-petróleo; Azul profundo = quadro azul-marinho com o saldo no centro */
  ['grafite-claro','Grafite claro','#1f2937'],['azul-profundo','Azul profundo','#0b1f3a']];
const temaGuardado=()=>{try{const t=localStorage.getItem('fin.tema');return TEMAS.some(x=>x[0]===t)?t:'auto'}catch(_){return'auto'}};
const corGuardada=()=>{try{const t=localStorage.getItem('fin.cor');return CORES.some(x=>x[0]===t)?t:'azul'}catch(_){return'azul'}};
function aplicarAparencia(){const t=temaGuardado(),c=corGuardada(),r=document.documentElement;
  if(t==='auto')r.removeAttribute('data-theme');else r.setAttribute('data-theme',t==='escuro'?'dark':'light');
  if(c==='azul')r.removeAttribute('data-cor');else r.setAttribute('data-cor',c);
  const mt=document.querySelector('meta[name="theme-color"]');if(mt)mt.setAttribute('content',(CORES.find(x=>x[0]===c)||CORES[0])[2])}
aplicarAparencia();
function cardAparencia(){const t=temaGuardado(),c=corGuardada(),por=(k,v)=>{try{localStorage.setItem(k,v)}catch(_){}aplicarAparencia();render()};
  return card('Aparência',null,null,h('p',{class:'note',style:'margin-bottom:8px'},'Vale só neste aparelho. "Automático" segue o tema claro ou escuro do celular.'),
    h('span',{class:'lbl'},'Tema'),h('div',{class:'seg ap-tema',role:'group','aria-label':'Tema'},TEMAS.map(([k,l])=>h('button',{type:'button','aria-pressed':String(k===t),onclick:()=>por('fin.tema',k)},l))),
    h('span',{class:'lbl',style:'margin-top:10px;display:block'},'Cor'),h('div',{class:'ap-cores',role:'group','aria-label':'Cor principal'},CORES.map(([k,l,hex])=>h('button',{type:'button',class:'ap-cor','aria-pressed':String(k===c),onclick:()=>por('fin.cor',k)},h('i',{style:'background:'+hex,'aria-hidden':'true'}),l))),
    typeof Lancar==='undefined'?null:[h('span',{class:'lbl',style:'margin-top:10px;display:block'},'Jeito de lançar'),
      h('div',{class:'seg ap-lancar',role:'group','aria-label':'Jeito de lançar'},[['rapido','Rápido'],['completo','Completo']].map(([k,l])=>h('button',{type:'button','aria-pressed':String(Lancar.modo()===k),onclick(){Lancar.guardar(k);render()}},l))),
      h('p',{class:'note'},'Rápido: o + abre no valor, com teclado próprio, e o resto fica em "Mais detalhes". Completo: o + abre o menu e o formulário vem inteiro.')])}
/* ---------- nome de quem está logado ---------- */
/* troca "quem" de todos os lançamentos (todos os anos) de um nome para outro; devolve quantos mudaram */
/* troca o nome da pessoa em todos os lançamentos, conferindo a versão de cada um (o mudado no outro celular é lido de novo e trocado
   por cima, até 3 vezes). Devolve quantos foram trocados */
async function trocarQuem(velho,novo){let n=0;
  for(let t=0;t<3;t++){const r=await trocarQuem1(velho,novo);n+=r.feitos;if(!r.pulados)break}
  return n}
async function trocarQuem1(velho,novo){
  const recs=[];
  if(S.mode==='cloud'){for(let i=0;;i+=1000){const{data,error}=await sb.from('registros').select('id,col,ano,dados').eq('dados->>quem',velho).order('id').range(i,i+999);
      if(error){writeErr(error);throw error}
      for(const r of data||[])if(r.col!=='config')recs.push([r.col,Object.assign({},r.dados,{id:r.id,ano:r.ano!=null?r.ano:r.dados.ano})]);
      if(!data||data.length<1000)break}}
  else for(const col of COLS)for(const x of rows(col))if(x.quem===velho)recs.push([col,Object.assign({},x)]);
  const por={};for(const[c,x]of recs)(por[c]=por[c]||[]).push(Object.assign(x,{quem:novo}));
  /* semAutor: não marca cada lançamento como "alterado por"; a versão (atualizado) muda para o outro aparelho ver */
  let feitos=0,pulados=0;for(const c in por){const r=await putManyConferido(c,por[c],{semAutor:true});feitos+=r.feitos;pulados+=r.pulados}
  return{feitos,pulados}}
function cardUsuario(){
  const inp=h('input',{type:'text',id:'meu-nome',value:(cfg().usuarios||{})[S.email]||'',placeholder:euNome(),maxLength:30,autocomplete:'given-name','aria-label':'Seu nome'});
  return card('Seu nome no aplicativo',null,null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Conectado como '+S.email+'. Este nome aparece no topo da página e em cada lançamento que você fizer, inclusive nos relatórios e no PDF.'),
    h('form',{class:'addline',async onsubmit(ev){ev.preventDefault();let n=inp.value.trim().replace(/\s+/g,' ');if(!n){toast('Escreva seu nome.');inp.focus();return}
      /* "ana" com "Ana" na lista é a mesma pessoa: fica a grafia da lista */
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
/* campo das linhas de adicionar com o nome à vista (só o placeholder some ao digitar) */
const miniCampo=(txt,el)=>h('label',{class:'add-fld'},h('span',{class:'lbl'},txt),el);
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
      h('button',{type:'button','aria-label':'Remover limite de '+k,onclick:()=>tirarDosAjustes('Limite de '+k+' removido.',f=>{const o=Object.assign({},f.orcamentos||{});delete o[k];return Object.assign({},f,{orcamentos:o})},
        f=>(f.orcamentos||{})[k]!=null?null:Object.assign({},f,{orcamentos:Object.assign({},f.orcamentos||{},{[k]:v})}))},'×'))):h('span',{class:'note'},'Nenhum limite definido.')),
    h('form',{class:'addline orc',onsubmit:salvar},miniCampo('Categoria',cat),miniCampo('Limite por mês',val),h('button',{class:'btn',type:'submit'},'Definir')));
}

/* quais categorias mostram a parte de itens e nota no gasto: um toque liga ou desliga */
function cardCatItens(c){const o=c.catItens||{};
  return cardDobra('catItens',false,'Categorias com itens da compra',null,null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Nas categorias marcadas, o gasto mostra a parte de itens e nota fiscal (mercado, farmácia). Nas outras ela fica guardada atrás do botão "Detalhar os itens desta compra". Toque para marcar ou desmarcar.'),
    h('div',{class:'cat-itens',role:'group','aria-label':'Categorias com itens'},c.categorias.map(k=>h('button',{type:'button',class:'chip-btn','aria-pressed':String(pedeItens(k)),
      onclick:()=>saveConfig(f=>{const n=Object.assign({},f.catItens||{}),novo=!pedeItens(k);if(novo===padraoItens(norm(k)))delete n[k];else n[k]=novo;return Object.assign({},f,{catItens:n})})},k))),
    Object.keys(o).length?h('button',{type:'button',class:'btn small ghost',style:'margin-top:8px',onclick:()=>saveConfig(f=>Object.assign({},f,{catItens:{}}))},'Voltar ao padrão'):null)}
/* regras automáticas: "descrição que contém X → categoria Y" e, se quiser, o pagamento; valem no gasto novo e na importação do extrato e da fatura */
function cardRegras(c){
  const regras=(c.regrasCat||[]).filter(r=>r&&r.t&&r.c);
  const txt=h('input',{type:'text',id:'regra-txt',maxLength:40,autocomplete:'off',placeholder:'Ex.: ifood','aria-label':'Texto que aparece na descrição'});
  const cat=h('select',{id:'regra-cat','aria-label':'Categoria da regra'},c.categorias.map(x=>h('option',{value:x},x)));
  const pags=[['','Pagamento: não muda']];for(const f of c.formas){pags.push([f,f]);if(isCredito(f))for(const k of c.cartoes)pags.push([f+'\u0001'+k,f+' '+k])}
  const pag=h('select',{id:'regra-pag','aria-label':'Pagamento da regra'},pags.map(([v,l])=>h('option',{value:v},l)));
  const salvar=ev=>{ev.preventDefault();const t=txt.value.replace(/\s+/g,' ').trim(),k=cat.value;
    if(norm(t).replace(/[^a-z0-9]/g,'').length<3){toast('Escreva pelo menos 3 letras do nome que aparece no extrato.');txt.focus();return}
    if(regras.length>=200&&!regras.some(r=>norm(r.t)===norm(t))){toast('Limite de 200 regras.');return}
    const nova={t,c:k},pv=pag.value.split('\u0001');if(pv[0]){nova.f=pv[0];if(pv[1])nova.k=pv[1]}
    saveConfig(f=>Object.assign({},f,{regrasCat:(f.regrasCat||[]).filter(r=>r&&norm(r.t)!==norm(t)).concat([nova])})).then(ok=>{if(ok){txt.value='';toast('Regra salva: "'+t+'" vai para '+k+(regraPag(nova)?', '+regraPag(nova):'')+'.')}})};
  return card('Regras automáticas',null,null,
    h('p',{class:'note',style:'margin-bottom:8px'},'Quando a descrição tiver o texto, o gasto já vem na categoria escolhida e, se você quiser, com o pagamento. Vale ao lançar um gasto novo e na importação do extrato e da fatura; você ainda pode trocar. Também dá para criar a regra pelo botão "Criar regra" ao abrir um gasto.'),
    h('div',{class:'tags'},regras.length?regras.slice().sort((a,b)=>a.t.localeCompare(b.t,'pt-BR')).map(r=>h('span',{class:'tag'},'"'+r.t+'" → '+r.c+(c.categorias.includes(r.c)?'':' (categoria removida)')+(regraPag(r)?' · '+regraPag(r):''),
      h('button',{type:'button','aria-label':'Remover a regra de '+r.t,onclick:()=>tirarDosAjustes('Regra "'+r.t+'" removida.',f=>Object.assign({},f,{regrasCat:(f.regrasCat||[]).filter(q=>q&&norm(q.t)!==norm(r.t))}),
        f=>(f.regrasCat||[]).some(q=>q&&norm(q.t)===norm(r.t))?null:Object.assign({},f,{regrasCat:(f.regrasCat||[]).concat([r])}))},'×'))):h('span',{class:'note'},'Nenhuma regra.')),
    h('form',{class:'addline orc regra',onsubmit:salvar},miniCampo('Texto na descrição',txt),miniCampo('Categoria',cat),miniCampo('Pagamento',pag),h('button',{class:'btn',type:'submit'},'Adicionar')));
}

/* ---------- cópia de segurança: exportar tudo e restaurar ---------- */
/* partes usadas só às vezes ficam em arquivos próprios (backup.js, importar.js), baixados na primeira vez que são usados.
   VERSAO acompanha o CACHE do sw.js: o navegador não mistura um arquivo novo com outro guardado de versão antiga */
const VERSAO='104',MODULOS={};let versaoNova=false;
function modulo(nome){if(MODULOS[nome])return MODULOS[nome];
  /* versão nova publicada com o app aberto: a parte baixada agora já seria da versão nova, misturada com este app.js */
  if(versaoNova)return Promise.reject(new Error('Saiu uma versão nova do app. Feche e abra o app de novo (ou toque em Atualizar) para usar esta parte.'));
  MODULOS[nome]=new Promise((ok,falha)=>{const el=document.createElement('script');el.src=nome+'.js?v='+VERSAO;el.onload=()=>ok();
    el.onerror=()=>{delete MODULOS[nome];el.remove();falha(new Error('Não foi possível abrir esta parte do app. Confira a internet e tente de novo.'))};document.head.appendChild(el)});
  return MODULOS[nome]}
const COLS=['entradas','gastos','contas','reservas','metas','movs'];
const numOk=v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<=99999999.99;
const NOMES_COL={entradas:['entrada','entradas'],gastos:['gasto','gastos'],contas:['conta fixa','contas fixas'],reservas:['reserva','reservas'],metas:['meta','metas'],movs:['movimentação entre locais','movimentações entre locais']};
let backupPend=null,backupOcupado=false;/* cópia lida e ainda não restaurada: {lido,texto} */
function cardBackup(){
  setTimeout(()=>modulo('backup').catch(()=>{}),0);
  const msg=h('div',{class:'note restaurar-info','aria-live':'polite'},backupPend?backupPend.texto:null);
  let lido=backupPend?backupPend.lido:null;
  const confirmar=h('button',{class:'btn primary',type:'button',hidden:!lido,disabled:backupOcupado,async onclick(){
    if(!lido||backupOcupado)return;confirmar.disabled=true;backupOcupado=true;
    try{await modulo('backup');await restaurarBackup(lido,trazer.checked);
      lido=null;backupPend=null;confirmar.hidden=true;trazerL.hidden=true;trazer.checked=false;msg.textContent='';arq.value='';arqN.textContent='Nenhum arquivo escolhido';
    }catch(e){if(!(e&&e.shown))toast('A restauração parou no meio. Pode repetir: nada fica duplicado.')}
    finally{confirmar.disabled=false;backupOcupado=false;schedule()}}},'Restaurar agora');
  /* o que está na cópia mas foi apagado aqui depois dela: fica apagado, a não ser que marque */
  const trazer=h('input',{type:'checkbox',checked:!!(backupPend&&backupPend.trazer),onchange(){if(backupPend)backupPend.trazer=trazer.checked}}),trazerT=h('span',null),trazerL=h('label',{class:'restaurar-trazer',hidden:true},trazer,trazerT);
  const mostrarApagados=()=>{const a=lido&&typeof apagadosDepois==='function'?apagadosDepois(lido):{n:0};trazerL.hidden=!a.n;
    trazerT.textContent='Trazer de volta também '+(a.n===1?'1 item apagado':a.n+' itens apagados')+' aqui depois da cópia'};
  setTimeout(mostrarApagados,0);
  const preparar=async txt=>{lido=null;backupPend=null;confirmar.hidden=true;trazerL.hidden=true;trazer.checked=false;arqNome='';
    try{await modulo('backup');lido=lerBackup(txt);mostrarApagados();
      const partes=COLS.filter(c=>lido.grupos[c]).map(c=>lido.grupos[c].length+' '+NOMES_COL[c][lido.grupos[c].length===1?0:1]);
      msg.textContent='Encontrado: '+(partes.length?partes.join(', ')+(lido.config?' e as listas de Ajustes':''):lido.config?'só as listas de Ajustes':'nada para restaurar')+'.'+(lido.ignorados?' '+lido.ignorados+(lido.ignorados===1?' registro inválido ou repetido será ignorado.':' registros inválidos ou repetidos serão ignorados.'):'')+
        ' Lançamentos que já existem são atualizados com a versão da cópia, a não ser que tenham sido alterados aqui depois dela; nada é duplicado nem apagado.'+
        (apagadosDepois(lido).n?' O que foi apagado aqui depois da cópia continua apagado.':'');
      confirmar.hidden=false;backupPend={lido,texto:msg.textContent,trazer:false,arq:arqNome}}catch(e){msg.textContent=e.message}};
  /* campo de arquivo com botão próprio: o nome do arquivo escolhido fica à vista (o do navegador cortava e se perdia ao redesenhar a tela) */
  let arqNome=backupPend&&backupPend.arq||'';const arqN=h('span',{class:'note arq-nome'},arqNome||'Nenhum arquivo escolhido');
  const arq=h('input',{type:'file',class:'arq-campo',accept:'.json,.txt,application/json,text/plain','aria-label':'Escolher o arquivo da cópia de segurança',onchange(){const f=arq.files[0];if(!f)return;
    const nome=f.name;arqN.textContent=nome;
    if(f.size>20e6){msg.textContent='Arquivo grande demais.';return}f.text().then(t=>preparar(t).then(()=>{arqNome=nome;if(backupPend)backupPend.arq=nome}),()=>msg.textContent='Não foi possível ler o arquivo.')}});
  const arqL=h('div',{class:'arq-linha'},h('label',{class:'btn arq-bt'},'Escolher arquivo',arq),arqN);
  return card('Cópia de segurança',null,null,
    h('p',{class:'note',style:'margin-bottom:10px'},'Guarda todos os lançamentos de todos os anos, metas, reservas e listas de Ajustes em um arquivo.'),
    h('div',{class:'addline'},h('button',{class:'btn',type:'button',onclick(e){const b=e.currentTarget;modulo('backup').then(()=>exportar('baixar',b),er=>toast(er.message))}},'Baixar arquivo'),h('button',{class:'btn',type:'button',onclick(e){const b=e.currentTarget;modulo('backup').then(()=>exportar('copiar',b),er=>toast(er.message))}},'Copiar texto')),
    h('h3',{class:'sub'},'Restaurar uma cópia'),
    h('p',{class:'note',style:'margin-bottom:8px'},'Escolha o arquivo baixado antes. Você confere o que foi encontrado antes de restaurar.'),
    arqL,msg,trazerL,confirmar);
}

function viewAjustes(){
  const c=cfg(),out=[];
  /* sem os ajustes do banco, não mostrar as listas de fábrica como se fossem as reais */
  const falta=faltando(['config']);
  if(falta.length){out.push(aguardando(falta,'os ajustes'));if(S.mode==='cloud')out.push(h('div',{class:'card-pe'},h('button',{type:'button',class:'btn small',onclick:sairDaConta},'Sair da conta')));return out}
  const rp=cardRenomesPendentes(c);
  const cfgCard=(k=>{
    const inp=h('input',{type:'text',id:'cfg-'+k,placeholder:'Novo item',maxLength:40,'aria-label':'Novo item em '+CFG_LABELS[k][0]});
    const add=()=>{const v=inp.value.trim();if(!v)return;if(c[k].some(x=>norm(x)===norm(v))){toast('Esse item já existe.');return}
      if(k==='cartoes'&&norm(v)==='credito'){toast('"Crédito" é o nome usado para compras sem cartão definido. Use o nome do banco ou do cartão, como "Nubank".');return}
      /* o campo só esvazia depois de salvar: sem internet ou com outro ajuste salvando, o texto fica para tentar de novo */
      saveConfig(f=>f[k].some(x=>norm(x)===norm(v))?null:Object.assign({},f,{[k]:f[k].concat(v)})).then(ok=>{if(ok)inp.value=''})};
    return cardDobra('cfg-'+k,false,CFG_LABELS[k][0],c[k].length+(c[k].length===1?' item':' itens'),null,CFG_LABELS[k][1]&&h('p',{class:'note',style:'margin-bottom:8px'},CFG_LABELS[k][1]),
      (k==='categorias'&&c[k].length>12&&typeof Categoria==='object'?(tags=>Categoria.agrupar(c[k]).map(g=>h('div',{class:'cat-grupo'},h('p',{class:'cat-gr-t'},g.nome+' · '+g.itens.length),tags(g.itens)))):(tags=>tags(c[k])))(L=>h('div',{class:'tags'},L.length?L.map(x=>h('span',{class:'tag'},k==='categorias'?h('button',{type:'button',class:'tag-txt','aria-label':'Renomear '+x,onclick:()=>formRenomearCat(x)},x):x,h('button',{type:'button','aria-label':'Remover '+x,onclick:()=>{if(k!=='cartoes'&&c[k].length<=1){toast('Mantenha pelo menos um item.');return}
        const pos=c[k].indexOf(x);
        tirarDosAjustes('"'+x+'" saiu de '+CFG_LABELS[k][0]+'.',f=>{if(k!=='cartoes'&&f[k].filter(z=>z!==x).length<1){toast('Mantenha pelo menos um item.');return null}return Object.assign({},f,{[k]:f[k].filter(z=>z!==x)})},
          f=>f[k].some(z=>norm(z)===norm(x))?null:Object.assign({},f,{[k]:f[k].slice(0,Math.max(0,pos)).concat([x],f[k].slice(Math.max(0,pos)))}))}},'×'))):h('span',{class:'note'},'Nenhum item.'))),
      k==='categorias'&&catsSemUso(c).length?h('div',{class:'card-pe'},h('button',{type:'button',class:'btn small',onclick:formTirarSemUso},'Tirar as que nunca usei ('+catsSemUso(c).length+')')):null,
      h('form',{class:'addline',onsubmit(ev){ev.preventDefault();add()}},inp,h('button',{class:'btn',type:'submit'},'Adicionar')))});
  const lista=ks=>h('div',{class:'cfg'},ks.map(cfgCard)),n1=(n,um,varios)=>n+' '+(n===1?um:varios),nomesLoc=locais().filter(l=>l.ativo!==false).map(l=>l.nome).slice(0,3).join(', ');
  /* Ajustes em seções: a tela abre numa lista curta e cada linha leva à sua parte. As mesmas funções de antes, só separadas.
     S.ajSec: '' = a lista; o id de uma seção; 'tudo' = todas juntas numa página (como era) */
  const SECS=[
    ['Dinheiro',[['locais','Contas e locais do dinheiro',nomesLoc||'Onde o dinheiro fica',()=>[cardLocaisCfg()]],
      ['cartoes','Cartões de crédito',n1(c.cartoes.length,'cartão','cartões')+' · fechamento, vencimento e limite',()=>[lista(['cartoes']),cardFechamento(c)]],
      ['pessoas','Pessoas e acerto do casal',c.pessoas.join(' e ')||'Quem usa o aplicativo',()=>[lista(['pessoas']),cardDivisao(c)]]]],
    ['Lançamentos',[['categorias','Categorias e formas de pagamento',c.categorias.length+' de gasto · '+c.tiposEntrada.length+' de entrada · '+c.tiposReserva.length+' de reserva',()=>[lista(['categorias','tiposEntrada','tiposReserva','formas']),typeof cardCatsContas==='function'?cardCatsContas():null,typeof cardGrupos==='function'?cardGrupos():null]],
      ['regras','Regras automáticas',n1((c.regrasCat||[]).length,'regra','regras').replace(/^0 regras$/,'Nenhuma regra'),()=>[cardRegras(c)]],
      ['itens','Itens e produtos','Categorias com itens da compra · tamanho padrão',()=>[cardCatItens(c),typeof cardPadroes==='function'?cardPadroes():null]]]],
    ['Planejamento',[['metas','Metas do mês','Meta de gastos e quanto guardar',()=>[typeof cardMetasMes==='function'?cardMetasMes(c):null]],
      ['orcamento','Orçamento por categoria',n1(Object.values(c.orcamentos||{}).filter(v=>cents(v)>0).length,'limite definido','limites definidos').replace(/^0 limites definidos$/,'Nenhum limite definido'),()=>[cardOrcamento(c)]]]],
    ['Aparelho e dados',[['aparencia','Aparência','Tema '+((TEMAS.find(x=>x[0]===temaGuardado())||[])[1]||'').toLowerCase()+' · '+((CORES.find(x=>x[0]===corGuardada())||[])[1]||''),()=>[cardAparencia()]],
      ['backup','Cópia de segurança','Baixar ou restaurar todos os dados',()=>[cardBackup()]]]
      .concat(S.email?[['conta','Seu nome e sua conta',S.email,()=>[cardUsuario()]]]:[])]];
  /* entrar numa seção grava um passo no histórico: o "voltar" do celular (e o "‹ Ajustes") volta para a lista */
  const todas=SECS.flatMap(g=>g[1]),ir=id=>{const de=S.ajSec;if(id===de)return;
      if(!id&&history.state&&history.state.aj){history.back();return}
      if(id)try{history.pushState({aj:id},'',location.hash)}catch(_){}
      irAj(id,de)},atual=todas.find(x=>x[0]===S.ajSec);
  const rodape=[h('p',{class:'note'},'Remover um item de uma lista não altera os lançamentos já feitos com ele.'),h('p',{class:'note versao-app'},'Versão '+VERSAO+(typeof campoItens==='function'?'':' (carregando as funções novas…)'))];
  if(atual){/* numa seção, os quadros já vêm abertos */const nos=atual[3]().filter(Boolean);for(const n of nos)for(const d of[n].concat([...n.querySelectorAll('.dobra.fechado')]))if(d.classList&&d.classList.contains('fechado')){d.classList.remove('fechado');const b=d.querySelector('.dobra-bt');if(b)b.setAttribute('aria-expanded','true')}
    return[h('div',{class:'aj-topo'},h('button',{type:'button',class:'btn small aj-voltar',onclick:()=>ir('')},'‹ Ajustes'),h('h2',{class:'aj-tit',tabindex:-1},atual[1]))].concat(rp&&atual[0]==='categorias'?[rp]:[],nos,[rodape[0]])}
  if(S.ajSec==='tudo'){if(S.email)out.push(cardUsuario());if(rp)out.push(rp);out.push(h('div',{class:'aj-topo'},h('button',{type:'button',class:'btn small aj-voltar',onclick:()=>ir('')},'‹ Ajustes em seções')));
    out.push(cardLocaisCfg(),lista(Object.keys(CFG_LABELS)),cardFechamento(c),cardDivisao(c),cardAparencia());if(typeof cardMetasMes==='function')out.push(cardMetasMes(c));
    out.push(cardOrcamento(c),cardCatItens(c),cardRegras(c));if(typeof cardCatsContas==='function')out.push(cardCatsContas());if(typeof cardGrupos==='function')out.push(cardGrupos());if(typeof cardPadroes==='function')out.push(cardPadroes());out.push(cardBackup(),...rodape);return out}
  if(rp)out.push(rp);
  for(const[g,itens]of SECS)out.push(h('section',{class:'aj-grupo','aria-label':g},h('h3',{class:'rot-secao'},g),h('div',{class:'aj-lista'},itens.map(([id,t,sub])=>h('button',{type:'button',class:'aj-lin','data-sec':id,onclick:()=>ir(id)},h('span',{class:'aj-txt'},h('b',null,t),h('small',null,sub)),h('span',{class:'aj-seta','aria-hidden':'true'},'›'))))));
  out.push(h('div',{class:'card-pe aj-tudo'},h('button',{type:'button',class:'btn small ghost',onclick:()=>ir('tudo')},'Ver todos os ajustes numa página só')),rodape[1]);
  return out;
}

/* ---------- leitura comum a OFX, CSV e PDF ---------- */
const MESES_ABR=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
/* parcela no fim da descrição: "LOJA 03/10", "LOJA PARC 3/10", "LOJA PARCELA 3 DE 10" */
/* "LOJA 04/10" = parcela 4 de 10. Com a data da linha: "UBER TRIP 05/12" numa compra de 05/12 é a data, não parcela
   (só quando não vem escrito "parc"/"parcela" e o número é o dia e o total é o mês da própria data) */
function parcelaNaDesc(desc,data){const m=norm(desc).match(/(parc(?:ela)?\.?\s*)?\b(\d{1,2})\s*(\/|de)\s*(\d{1,2})\s*$/);
  if(!m)return null;const n=+m[2],t=+m[4];
  if(!m[1]&&m[3]==='/'&&typeof data==='string'&&/^\d{4}-\d\d-\d\d$/.test(data)&&n===+data.slice(8)&&t===+data.slice(5,7))return null;
  return n>=1&&t>=2&&n<=t&&t<=48?{parcela:n,parcelas:t}:null}
/* importar extrato: o código fica em importar.js, baixado na primeira vez que se abre (o app abre mais leve) */
function abrirImportar(){modulo('importar').then(()=>abrirImportarJa(),e=>toast(e.message))}
/* menu de lançamentos: o "+" no meio do rodapé */
function menuLancar(valor){
  /* v90: valor que veio da folha rápida ("…"): vai para o formulário escolhido, se ele abrir com o valor vazio */
  const leva=()=>{if(typeof valor!=='string'||!valor.trim())return;for(const id of['f-valor','f-valorC']){const el=document.getElementById(id);if(el&&$('#dlg').contains(el)&&!el.value.trim()){el.value=valor;el.dispatchEvent(new Event('input',{bubbles:true}));return}}};
  const dlg=$('#dlg'),fechar=fn=>()=>{fn();leva()};
  /* ao fechar o que foi aberto pelo menu, o foco volta para o "+" */
  if(!dlg.open){const k=chaveFoco(document.activeElement);if(k)dlg.addEventListener('close',()=>setTimeout(()=>voltarFoco(k),80),{once:true})}
  const s=locais().length?saldosLocais(S.mes):null,fats=s&&!s.falta&&s.temAtivo?s.faturas.filter(f=>f.pend&&!f.pg||f.falta&&!f.pend):[];
  const op=[['saida','Gasto',()=>formGasto()],['entrada','Entrada',()=>formEntrada()],['contas','Conta fixa',()=>formConta()],['escudo','Reserva ou investimento',()=>formReserva()]];
  if(locais().length>1)op.push(['transf','Transferir ou sacar',()=>formTransf()]);
  /* faturas a pagar: com duas ou mais, uma linha só ("Pagar fatura"), que abre a escolha; o menu não cresce com o número de faturas */
  {const fs=fats.concat(s&&!s.falta&&s.temAtivo?faturasVencendo(S.mes):[]),rot=f=>(f.cartao==='Crédito'?'Crédito':f.cartao)+' · '+nomeMes(f.mes),ir=f=>()=>formFatura(f.mes,f.cartao,f.total,null,{novo:true});
    if(fs.length===1)op.push(['cartao','Pagar fatura '+(fs[0].cartao==='Crédito'?'do crédito':fs[0].cartao)+' de '+nomeMes(fs[0].mes)+' · '+brl(fs[0].falta||fs[0].total),ir(fs[0])]);
    else if(fs.length>1)op.push(['cartao','Pagar fatura ('+fs.length+' a pagar)',()=>{
      dlg.replaceChildren(h('div',{class:'folha menu-lancar menu-faturas'},h('h2',{id:'dlg-title'},'Qual fatura pagar?'),
        h('div',{class:'menu-ops'},fs.map(f=>h('button',{type:'button',class:'menu-op',onclick:ir(f)},h('span',{class:'mi icq acc','aria-hidden':'true'},svgIco('cartao',20)),h('span',{class:'mf-t'},rot(f)),h('b',{class:'num mf-v'},brl(f.falta||f.total))))),
        h('div',{class:'actions'},h('div',{class:'left'},h('button',{type:'button',class:'btn ghost',onclick:()=>menuLancar()},'‹ Voltar')),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
      mostraDlg(dlg)}])}
  if(locais().length)op.push(['antecipar','Antecipar fatura do cartão',()=>abrirAntecipar()]);
  op.push(['mes','Calendário de vencimentos',()=>abrirCalendario(S.mes)]);if(typeof abrirViagens==='function'&&typeof Viagem!=='undefined')op.push(['globo','Viagem ou passeio',()=>abrirViagens()]);if(marcadores().length)op.push(['marcador','Marcadores',()=>abrirMarcadores()]);
  op.push(['importar','Importar extrato',()=>abrirImportar()],['busca','Buscar',()=>abrirBusca()]);
  dlg.replaceChildren(h('div',{class:'folha menu-lancar'},h('h2',{id:'dlg-title'},'Lançar em '+nomeMes(S.mes)),
    h('div',{class:'menu-ops menu-ops3'},op.map(([i,l,fn],n)=>h('button',{type:'button',class:'menu-op'+(n<3?' mo-dest':''),onclick:fechar(fn)},h('span',{class:'mi icq acc','aria-hidden':'true'},svgIco(i,20)),h('span',null,l)))),
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg);
}
/* v92: a busca (busca.js) tem período, tipo de gasto, produto das notas, corte, marcador, comércio e atalhos.
   Sem o arquivo (sem internet na primeira vez), abre a busca de texto em todos os meses, a de antes */
function abrirBusca(op){if(typeof Busca!=='undefined')return Busca.abrir(op);
  modulo('busca').then(()=>Busca.abrir(op),()=>abrirBuscaTexto())}
/* busca em todos os anos: quanto foi gasto com algo e quando */
function abrirBuscaTexto(){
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
    const termo=norm(q.value.trim());if(termo.length<2){res.replaceChildren(h('p',{class:'note'},'Digite pelo menos 2 letras. A busca olha descrição, categoria, marcador, parte, forma, cartão, pessoa e local, em todos os meses.'));return}
    const cols=tipo.value==='tudo'?['gastos','entradas','contas']:[tipo.value],achou=[];
    for(const col of cols)for(const x of rows(col)){
      const txt=norm([x.descricao,x.categoria,x.tipo,x.nome,x.forma,x.cartao,x.quem,localNome(x.local),x.marcador,x.marcador&&x.parte].filter(Boolean).join(' '));if(!txt.includes(termo))continue;
      /* conta fixa só é saída quando paga (no cartão, a partir da cobrança); a pagar, prevista e desconto em folha aparecem na lista, fora dos totais */
      const v=col==='contas'?contaValor(x):cents(x.valor),fora=col==='contas'&&(contaFolha(x)?'desconto em folha':!contaQuitada(x)?'a pagar':!contaCobrada(x)?'prevista':'');
      achou.push({col,x,v:col==='entradas'?v:-v,fora,mes:col==='gastos'?mesVisto(x):x.mes,data:col==='contas'?x.dataPago||'':x.data||''})}
    if(!achou.length){res.replaceChildren(h('p',{class:'empty'},'Nada encontrado com "'+q.value.trim()+'".'));return}
    achou.sort((a,b)=>b.mes.localeCompare(a.mes)||b.data.localeCompare(a.data));
    /* entradas e saídas somadas à parte (juntar salário com gastos não diria nada) */
    const soma=()=>({s:0,e:0}),T=soma(),porAno={},porMes={};
    const nFora=achou.filter(a=>a.fora).length;
    for(const a of achou){if(a.fora)continue;const y=a.mes.slice(0,4),k=a.v>0?'e':'s',v=Math.abs(a.v);T[k]+=v;(porAno[y]=porAno[y]||soma())[k]+=v;(porMes[a.mes]=porMes[a.mes]||soma())[k]+=v}
    const fmt=o=>[o.s||!o.e?(T.e?'saídas ':'')+brl(o.s):'',o.e?(T.s?'entradas ':'')+brl(o.e):''].filter(Boolean).join(' e ');
    /* o texto é o nome de um marcador: o total dele (o mesmo do detalhe) vem em destaque antes da soma da busca */
    const tM=marcadores().some(x=>norm(x.nome)===norm(q.value.replace(/\s+/g,' ').trim()))?totalDoMarcador(q.value):null;
    const nConta=achou.length-nFora,LIM=150,out=[tM?h('div',{class:'lan-marc-tot'},totalMarcador(tM.c,tM.n+(tM.n===1?' lançamento':' lançamentos')+' com o marcador'+(tM.ini?' · '+(tM.ini===tM.fim?nomeMes(tM.ini):'de '+mesAbr(tM.ini)+' a '+mesAbr(tM.fim)):''),S.mode==='cloud'&&!S.anosOk,tM.nome),
        h('button',{type:'button',class:'btn small ghost',onclick:()=>abrirMarcadores(tM.nome)},'Ver o detalhe ›')):null,h('p',{class:'busca-tot num'},T.s&&T.e?[h('b',null,brl(T.s)),' de saídas e ',h('b',{class:'pos'},brl(T.e)),' de entradas']:h('b',null,brl(T.s||T.e)),
        nConta?' em '+nConta+(nConta===1?' lançamento':' lançamentos'):' pagos até agora'),
      h('p',{class:'note num'},Object.keys(porAno).sort().reverse().map(y=>y+': '+fmt(porAno[y])).join(' · ')),
      nFora?h('p',{class:'note'},(nConta?'Além disso, ':'')+plural(nFora,'conta fixa ainda não paga (ou prevista, ou desconto em folha) aparece','contas fixas ainda não pagas (ou previstas, ou desconto em folha) aparecem')+' na lista, fora dos totais.'):null];
    let mesAtual='';
    for(const a of achou.slice(0,LIM)){if(a.mes!==mesAtual){mesAtual=a.mes;out.push(h('h3',{class:'sub num'},nomeMes(a.mes)+(porMes[a.mes]?' · '+fmt(porMes[a.mes]):'')))}
      const x=a.x,tit=a.col==='contas'?x.nome:a.col==='entradas'?titEntrada(x):(x.descricao||x.categoria);
      out.push(h('button',{type:'button',class:'fat-item',onclick:()=>{abrirRegistro(a.col,x);voltarDepois(abrirBuscaTexto)},title:'Abrir'},h('span',{class:'fd num'},a.data?diaMes(a.data):'—'),
        h('span',{class:'ft'},tit,h('small',null,[a.col==='gastos'?x.categoria:a.col==='contas'?'Conta fixa'+(a.fora?' ('+a.fora+')':''):'Entrada',x.forma?x.forma+(x.cartao?' '+x.cartao:''):'',x.parcelas>1&&x.parcela?x.parcela+'/'+x.parcelas:'',x.quem].filter(Boolean).join(' · '))),
        h('b',{class:'num '+(a.v>0?'pos':'')+(a.fora?' muted':'')},brl(Math.abs(a.v)))))}
    if(achou.length>LIM)out.push(h('p',{class:'note'},'Mostrando os '+LIM+' mais recentes. O total acima conta todos.'));
    res.replaceChildren(...out.filter(Boolean))};
  q.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(desenhar,180)});tipo.addEventListener('change',desenhar);
  dlg.replaceChildren(h('div',{class:'folha busca'},h('h2',{id:'dlg-title'},'Buscar em todos os meses'),h('div',{class:'busca-campos'},q,tipo),res,
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn',onclick:()=>dlg.close()},'Fechar'))));
  mostraDlg(dlg);desenhar();q.focus();refazAoMudar(desenhar);
}

/* ---------- render ---------- */
let raf=0,pending=false;
function schedule(){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;render()})}
/* seletor de mês do cabeçalho: setas e o mês, que abre a escolha (com "Mês atual" e PDF) */
function pilulaMes(){const m=S.mes,n=MESES[Number(m.slice(5))-1];
  return h('div',{class:'pilula',role:'group','aria-label':'Mês'},h('button',{type:'button','aria-label':'Mês anterior',disabled:m<=limMes().min,onclick:()=>go(addMes(S.mes,-1))},svgIco('esq',18)),
    h('button',{type:'button',class:'pil-mes num',onclick:escolherMes,title:'Escolher o mês','aria-label':nomeMes(m)+(m!==hoje().slice(0,7)?' (fora do mês atual)':'')+': escolher o mês, ir para o mês atual ou exportar PDF'},n.slice(0,3),h('span',{class:'pil-ano'},h('span',{class:'pil-sec'},m.slice(0,2)),m.slice(2,4)),m!==hoje().slice(0,7)?h('i',{class:'pil-fora','aria-hidden':'true'}):null),
    h('button',{type:'button','aria-label':'Próximo mês',disabled:m>=limMes().max,onclick:()=>go(addMes(S.mes,1))},svgIco('dir',18)))}
/* explicação comprida dentro de um quadro: aparecem duas linhas e "saiba mais" (um toque mostra tudo). O texto continua inteiro na página e no PDF */
function encurtarNotas(raiz){for(const p of raiz.querySelectorAll('.card p.note, .card>.note')){if(p.closest('.aj-topo,.foto-msg,.itens-fld')||p.classList.contains('versao-app')||p.querySelector('button,a,input,select'))continue;
    if((p.textContent||'').length<120||p.nextElementSibling&&p.nextElementSibling.classList.contains('nota-mais'))continue;
    /* aberta antes (o redesenho, por exemplo com dado do outro celular, refaz a nota): continua aberta */
    const k=(p.textContent||'').slice(0,90),ja=notasAbertas.has(k);if(ja)p.classList.add('nota-aberta');
    p.classList.add('nota-curta');const bt=h('button',{type:'button',class:'nota-mais so-tela','aria-expanded':String(ja),onclick(){const ab=p.classList.toggle('nota-aberta');if(ab)notasAbertas.add(k);else notasAbertas.delete(k);bt.setAttribute('aria-expanded',String(ab));bt.textContent=ab?'mostrar menos':'saiba mais'}},ja?'mostrar menos':'saiba mais');p.after(bt)}}
const notasAbertas=new Set();
function render(force){
  const app=$('#app'),ae=document.activeElement;
  if(!force&&ae&&app.contains(ae)&&/^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)&&ae.type!=='checkbox'){pending=true;return}
  pending=false;
  /* botão (ou caixa) em foco na tela: o redesenho troca os elementos e o foco ia para o BODY (o leitor de tela voltava ao topo a cada
     atualização do outro celular). Guarda qual era e devolve ao equivalente; campo de texto fica de fora (não abre o teclado sozinho) */
  /* só na mesma tela: trocar de tela (ou de mês, ou de período) começa do topo, como antes */
  const telaK=[S.view,S.mes,S.per||'',S.semana||''].join('|'),mesmaTela=render.ultTela===telaK;render.ultTela=telaK;
  const kFoco=mesmaTela&&ae&&ae!==document.body&&app.contains(ae)&&!(/^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)&&ae.type!=='checkbox')?chaveFoco(ae):null;
  const y=window.scrollY;
  /* dia de fechamento, vencimento e limite digitados e ainda não salvos: uma atualização vinda do outro celular não apaga */
  /* o que foi digitado e ainda não salvo nos formulários da tela (Ajustes: nome, novo item, orçamento, regra, produto; fechamento dos cartões):
     uma atualização do outro celular não apaga. Filtros e buscas ficam de fora: eles seguem o estado da tela */
  const chCampo=e=>e.id?'#'+e.id:e.getAttribute('aria-label')?'@'+e.getAttribute('aria-label'):'';
  const digitado=[...app.querySelectorAll('[data-sujo]')].map(e=>[chCampo(e),e.value]).filter(x=>x[0]);
  S.mesPronto=false;memoSaldos=new Map();let nos;try{nos=[S.mode==='connecting'?h('p',{class:'empty'},'Conectando…'):S.mode==='falha'?viewFalha():S.mode==='login'?viewLogin():S.naoMembro?viewNaoMembro():S.view==='periodos'?viewPeriodos():S.view==='ajustes'?viewAjustes():viewMes()].flat(9).filter(Boolean)}finally{memoSaldos=null}
  app.replaceChildren(...nos);
  try{encurtarNotas(app)}catch(e){console.error(e)}
  if(typeof Inicio!=='undefined')try{Inicio.esconder(app)}catch(e){console.error(e)}
  if(typeof atualizaTelaViva==='function')try{atualizaTelaViva()}catch(e){console.error(e)}
  try{atualizaTelaRefaz()}catch(e){console.error(e)}
  try{migrarApelidos91()}catch(e){console.error(e)}
  if(digitado.length){const novos=[...app.querySelectorAll('form input,form select,form textarea')];for(const[k,v]of digitado){const L=novos.filter(e=>chCampo(e)===k);
    if(L.length===1&&L[0].value!==v&&(L[0].tagName!=='SELECT'||[...L[0].options].some(o=>o.value===v))){L[0].value=v;L[0].dataset.sujo='1'}}}
  $('#sair').hidden=S.mode!=='cloud';
  const us=$('#usuario');us.hidden=S.mode!=='cloud'||!S.email;if(!us.hidden){us.replaceChildren(h('span',{class:'ola'},'Olá, '),h('b',null,euNome()));us.title='Conectado como '+S.email}document.querySelector('.tabs').hidden=S.mode==='login'||S.mode==='connecting'||S.mode==='falha';
  if($('#nav-mais')){const dentro=S.mode==='cloud'||S.mode==='local',vm=vistaMes()&&dentro&&!S.naoMembro,
      /* Períodos e Ajustes: o "+" fica (sem o buraco no rodapé) e leva ao Mês para lançar */
      fora=!vistaMes()&&dentro&&!S.naoMembro&&(S.view==='periodos'||S.view==='ajustes');
    $('#nav-mais').style.visibility=vm&&S.mesPronto||fora?'':'hidden';if(typeof Deslizar!=='undefined'&&Deslizar.aberto())Deslizar.fechar(true);$('#nav-mais').disabled=!(vm&&S.mesPronto||fora);
    $('#tela-tit').textContent=!dentro||S.naoMembro?'Finanças da casa':S.view==='mes'?MESES[Number(S.mes.slice(5))-1]:S.view==='lancamentos'?'Lançamentos':S.view==='contas'?'Planejar':S.view==='saidas'?'Saídas':S.view==='entradas'?'Entradas':S.view==='periodos'?'Análises':'Ajustes';
    $('#top-mes').replaceChildren(vm?pilulaMes():'');$('#top-aj').hidden=!dentro||S.naoMembro;
    /* v88: a inicial de quem usa, com a engrenagem no canto, abre os Ajustes; a lupa busca em todos os meses */
    {const nm=euNome(),aj=$('#top-aj');aj.replaceChildren(nm?h('b',{'aria-hidden':'true'},nm.trim()[0].toUpperCase()):svgIco('pessoa',20),h('i',{'aria-hidden':'true'},svgIco('ajustes',12)));
      const lp=$('#top-busca');if(lp){lp.hidden=!(S.view==='mes'&&vm&&S.mesPronto||S.view==='periodos'&&dentro&&!S.naoMembro);lp.onclick=()=>abrirBusca()}}
    if(S.view==='ajustes')$('#top-aj').setAttribute('aria-current','page');else $('#top-aj').removeAttribute('aria-current')}
  window.scrollTo(0,y);
  if(kFoco&&!app.contains(document.activeElement))voltarFoco(kFoco);
  if(!separarSozinho.parou)setTimeout(separarSozinho,0);
  document.querySelectorAll('.tabs a').forEach(a=>{if(a.dataset.view===S.view||a.dataset.view==='mes'&&(S.view==='saidas'||S.view==='entradas'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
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
{const marca=ev=>{const e=ev.target,app=$('#app');if(e&&e.closest&&app&&app.contains(e)&&e.closest('form')&&/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)&&!/^(checkbox|radio|file|hidden)$/.test(e.type))e.dataset.sujo='1'};
  document.addEventListener('input',marca);document.addEventListener('change',marca)}
/* lista aberta na janela que se refaz com dado novo: fn redesenha (a mesma tela ou o conteúdo dela), na mesma rolagem.
   Com o campo de busca em uso, espera (não tira o texto nem o teclado) */
/* v91: migração única das correções de produto salvas (Nota.migrarApelidos91). Grava apelidosV: 91 nos Ajustes para não rodar de novo;
   sem internet ou sem poder gravar, tenta outra vez depois de 1 minuto */
/* v95: depois da 91, a da 95 (filé de peito e contra filé abreviado com o próprio nome automático vão para o produto da regra) */
function apelidosMigrados(a,v){let r=(v||0)>=91?a:Nota.migrarApelidos91(a).apelidos;if((v||0)<95&&Nota.migrarApelidos95)r=Nota.migrarApelidos95(r).apelidos;return r}
let migr91=0,migrRecusas=0;
function migrarApelidos91(){if(typeof Nota==='undefined'||!Nota.migrarApelidos91||S.readonly||S.naoMembro||S.mode!=='cloud'&&S.mode!=='local')return;
  if(S.mode==='cloud'&&!S.cfgConfirmed)return;if((cfg().apelidosV||0)>=95||migrRecusas>=3||Date.now()-migr91<60000)return;migr91=Date.now();
  saveConfig(f=>(f.apelidosV||0)>=95?null:Object.assign({},f,{apelidos:apelidosMigrados(f.apelidos||{},f.apelidosV||0),apelidosV:95}),{quieto:true}).then(ok=>{if(ok){migrRecusas=0;render(true)}else migrRecusas++},()=>{migrRecusas++})}
let telaRefaz=null;
function refazAoMudar(fn){const d=$('#dlg');if(d.open&&d.firstChild)telaRefaz={el:d.firstChild,fn,ver:dadosVer}}
function atualizaTelaRefaz(){const t=telaRefaz,d=$('#dlg');if(!t)return;if(!d.open||d.firstChild!==t.el){telaRefaz=null;return}if(t.ver===dadosVer)return;
  const ae=document.activeElement;if(ae&&t.el.contains(ae)&&/^(INPUT|TEXTAREA)$/.test(ae.tagName))return;
  const y=d.scrollTop,ab=typeof abertosDe==='function'?abertosDe(t.el):[];t.ver=dadosVer;t.fn();if(d.open){if(d.firstChild&&ab.length)reporAbertos(d.firstChild,ab);d.scrollTop=y}}
/* enviado: o campo só deixa de ser "digitado e não salvo" quando o salvamento dá certo (saveConfig chamado pelo formulário);
   recusado ("pelo menos 3 letras", "o dia vai de 1 a 31") ou sem internet, o texto continua e sobrevive ao redesenho */
document.addEventListener('submit',ev=>{const f=ev.target;if(!f||!f.querySelectorAll)return;const env=[...f.querySelectorAll('[data-sujo]')].map(e=>[e,e.value]);
  envioAtual=env;setTimeout(()=>{if(envioAtual===env)envioAtual=null},0)},true);
{const d=document.getElementById('dlg'),t=document.getElementById('toast');if(d){d.addEventListener('close',()=>{lugarToast();setTimeout(()=>{desfazerDeVolta();acaoDeVolta()},150)});
  /* conteúdo da janela trocado (replaceChildren tira o aviso junto): o aviso volta para dentro dela; janela fechou: volta para a página na hora */
  new MutationObserver(()=>{if(t&&(!t.isConnected||!d.open&&t.parentNode===d))lugarToast()}).observe(d,{childList:true,attributes:true,attributeFilter:['open']});
  /* formulário abrindo por cima do aviso de Desfazer: marca para o aviso voltar quando ele fechar (uma vez) */
  new MutationObserver(()=>{if(!d.open||!t||t.hidden)return;
    /* janela que reabre depois da ação (excluir, lançar, salvar as partes): o aviso dela vem para dentro da janela, à vista e tocável */
    if(reabrindo){lugarToast();return}const pilha=pilhaDesfazer.toast===toastN&&pilhaDesfazer.grupos.length,volta=acaoVolta&&acaoVolta.n===toastN;
    if(pilha)pilhaDesfazer.escondido=true;if(volta)acaoVolta.esc=true;
    /* aviso que não volta ("Gasto lançado: R$ 50,00"): sai ao abrir o formulário, para não ficar na tela depois de editar com o valor antigo */
    if(!pilha&&!volta){clearTimeout(toastT);t.hidden=true}}).observe(d,{attributes:true,attributeFilter:['open']})}}
/* a navegação fica entre 10 anos antes e 10 depois de hoje (cada ano aberto é carregado do banco) */
/* o app navega de 10 anos antes a 10 anos depois do ano atual */
const limMes=()=>{const a=anoDe(S.mesHoje);return{min:(a-10)+'-01',max:(a+10)+'-12'}};
function go(m){S.atencaoTodos=false;const L=limMes();S.mes=m<L.min?L.min:m>L.max?L.max:m;render(true)}
/* troca a seção de Ajustes, com o foco no título da seção ou, de volta à lista, na linha de onde veio */
function irAj(id,de){S.ajSec=id;render(true);scrollTo(0,0);
  setTimeout(()=>{const alvo=id?document.querySelector('.aj-tit'):[...document.querySelectorAll('.aj-lin')].find(b=>b.getAttribute('data-sec')===de)||document.querySelector('.aj-lin');if(alvo)try{alvo.focus({preventScroll:true})}catch(_){}},0)}
addEventListener('popstate',e=>{if(S.view!=='ajustes'||location.hash!=='#ajustes')return;const id=(e.state&&e.state.aj)||'';if(id!==S.ajSec)irAj(id,S.ajSec)});
function route(){let v=location.hash.slice(1);if(v==='ano'){v='periodos';S.per='ano'}const antes=S.view;S.view=VISTAS.includes(v)?v:'mes';if(S.view!=='saidas'&&S.view!=='entradas')S.veioDoMes=false;/* entrar em Ajustes abre sempre na lista de seções (os testes de tela antigos pedem a página inteira com S.ajSec='tudo') *//* um atalho ("Definir meu nome") pode pedir uma seção ao entrar em Ajustes */if(antes!==S.view&&S.view==='ajustes'){const hs=history.state&&history.state.aj;if(S.ajIr)S.ajSec=S.ajIr;else if(hs)S.ajSec=hs;else if(S.ajSec!=='tudo')S.ajSec=''}S.ajIr='';if(antes!==S.view){const d=$('#dlg'),f=d&&d.open?d.firstChild:null;if(f&&f.tagName!=='FORM'&&!(S.view==='saidas'&&ehFolhaSaida(f)))d.close()}render(true);if(antes!==S.view){window.scrollTo(0,0);if(window.travaTopo)window.travaTopo()}}
addEventListener('hashchange',route);
/* app instalado que volta do segundo plano: procura versão nova (antes só ao abrir de novo) */
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&navigator.serviceWorker&&navigator.serviceWorker.getRegistration)navigator.serviceWorker.getRegistration().then(r=>{if(r)r.update()}).catch(()=>{})});
/* aviso com botão: enquanto o foco está nele (leitor de tela, teclado), não some; ao sair, ainda fica alguns segundos */
(()=>{const t=elToast();if(!t)return;t.addEventListener('focusin',()=>clearTimeout(toastT));
  t.addEventListener('focusout',e=>{if(t.contains(e.relatedTarget)||t.hidden)return;clearTimeout(toastT);toastT=setTimeout(fimToast,5000)})})();
/* folha no celular: puxar a alça (o topo da folha) para baixo fecha, como o "×" (Fechar sem salvar) */
(()=>{const d=$('#dlg');if(!d)return;let y0=null;
/* v87: a folha acompanha o dedo; solta antes de 80 px, volta para o lugar. Nos detalhes de um lançamento novo, puxar volta para o valor */
  const solta=()=>{y0=null;d.classList.remove('puxando');d.style.transform=''};
  d.addEventListener('touchstart',e=>{y0=e.touches.length===1&&e.target.closest('.form-top')&&!e.target.closest('button,input,select,a')?e.touches[0].clientY:null},{passive:true});
  d.addEventListener('touchmove',e=>{if(y0==null)return;const dy=e.touches[0].clientY-y0;if(e.cancelable)e.preventDefault();d.classList.add('puxando');d.style.transform=dy>0?'translateY('+Math.round(dy)+'px)':''},{passive:false});
  d.addEventListener('touchcancel',solta,{passive:true});d.addEventListener('close',solta);
  d.addEventListener('touchend',e=>{if(y0==null)return;const dy=e.changedTouches[0].clientY-y0;solta();if(!(dy>80&&d.open))return;
    const f=d.querySelector('form.lr[data-fase="detalhes"]');if(f&&f.faseLancar)f.faseLancar('rapida');else d.close()},{passive:true})})();
/* deslizar a tela troca o mês. v88: fora dos cartões que correm de lado e das linhas com ações (nelas o gesto é da linha) */
(()=>{let x0=null,y0=0,t0=0,naLinha=false,linhaAberta=false;const app=$('#app');
  app.addEventListener('touchstart',e=>{const t=e.target;if(e.touches.length!==1||t.closest('input,select,textarea,.scroll,.year-chart,dialog,.pills,.rapidos,.at-carro .at-lista,.dz-acoes')){x0=null;return}/* v89: numa linha com ações, deslizar para a direita ainda volta um mês (para a esquerda é da linha) */naLinha=!!t.closest('[data-dz]');linhaAberta=typeof Deslizar!=='undefined'&&Deslizar.aberto();x0=e.touches[0].clientX;y0=e.touches[0].clientY;t0=Date.now()},{passive:true});
  app.addEventListener('touchend',e=>{if(x0==null||$('#dlg').open||!(vistaMes()&&S.mesPronto||S.view==='periodos'))return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;
    if(!(Math.abs(dx)>80&&Math.abs(dy)<45&&Date.now()-t0<600))return;if(naLinha&&dx<0||linhaAberta)return;const n=dx<0?1:-1;
    if(vistaMes())go(addMes(S.mes,n));else moverPeriodo(n)},{passive:true});
})();
/* aba do mês lembrada durante a sessão */
/* "+" do rodapé: abre o menu de lançar (Gasto é a primeira opção) */
/* "+" fora do Mês: vai para o Mês e abre o menu quando o mês terminar de carregar (até 10 s) */
/* v87: o "+" abre direto no valor do gasto; Entrada, Conta e as outras opções ficam no alto da folha. No jeito "completo" (Aparência), abre o menu */
const abrirLancar=()=>typeof Lancar!=='undefined'?Lancar.abrir():menuLancar();
async function lancarDeFora(){if(vistaMes()){if(S.mesPronto)abrirLancar();return}
  location.hash='#mes';for(let i=0;i<100&&!(vistaMes()&&S.mesPronto);i++)await new Promise(r=>setTimeout(r,100));
  if(vistaMes()&&S.mesPronto&&!$('#dlg').open){const b=$('#nav-mais');if(b)try{b.focus({preventScroll:true})}catch(_){}abrirLancar()}}
if($('#nav-mais')){$('#nav-mais').addEventListener('click',()=>{if(vistaMes())abrirLancar();else lancarDeFora()});try{sessionStorage.removeItem('fin.recarga')}catch(_){}}
else{/* index.html antigo (guardado) com o app.js novo: busca a página de novo uma vez */
  try{if(!sessionStorage.getItem('fin.recarga')){sessionStorage.setItem('fin.recarga','1');location.reload()}}catch(_){}}
/* página (index.html) guardada de antes da versão 23: o navegador guarda a página por até 10 min e ela não pede viagem.js,
   evolucao.js e extras.js. Sem eles as opções novas sumiam sem aviso; este app.js carrega o que faltar e redesenha a tela */
if(typeof campoItens==='undefined')(typeof Viagem==='undefined'?modulo('viagem'):Promise.resolve())
  .then(()=>typeof Evolucao==='undefined'?modulo('evolucao'):null).then(()=>modulo('extras')).then(()=>render(true),()=>{});
/* periodos.js (abas de Períodos, versão 51) pela mesma razão: página antiga no cache não pede o arquivo */
if(typeof abasPeriodo==='undefined')modulo('periodos').then(()=>render(true),()=>{});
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
if('serviceWorker' in navigator&&window.isSecureContext){addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
  /* o sw.js de uma versão nova assume este app aberto (skipWaiting/claim): oferece abrir de novo; na primeira instalação não há o que avisar */
  const tinha=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!tinha||versaoNova)return;
    /* a página pode já ser da versão nova (a rede vem primeiro): só avisa se o sw.js novo for de outra versão que este app.js */
    fetch('sw.js',{cache:'no-store'}).then(r=>r.text()).then(t=>{const m=/financas-v(\d+)/.exec(t);if(!m||m[1]===VERSAO||versaoNova)return;versaoNova=true;
      toastAcao('Saiu uma versão nova do app.',[['Atualizar',()=>location.reload()]],15000)}).catch(()=>{})})}
