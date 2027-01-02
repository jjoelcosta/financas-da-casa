/* Finanças da casa: avisos calculados no próprio aparelho (assinaturas, ritmo, resumo, alertas e perguntas prontas).
   Só funções puras: recebem os lançamentos e devolvem números e frases; nada é enviado para fora. Quem junta os dados do app é extras.js.
   Valores em centavos. Funciona no navegador (global Avisos) e no Node (testes/avisos.test.js).
   Gasto: {id, data:'aaaa-mm-dd', mes:'aaaa-mm' (mês em que ele aparece no app), valor, categoria, nome (comércio), chave (Comercio.chave),
   parc (é parcela de compra parcelada), nParc (número da parcela), grupo, marcador, nota (chave da nota), ref (o lançamento do app)} */
(function(root){'use strict';
const Com=()=>typeof module!=='undefined'&&module.exports?require('./comercio.js'):root.Comercio;
/* ---------- limiares ---------- */
const LIM={tolerancia:.15,saltoUltimo:.5,meses:3,janela:6,intervalo:18,aumento:.05,atraso:3,desiste:45,catPct:.3,catMin:5000,compraVezes:2,compraHist:3,dobroDias:2,fraseMin:1000};
/* ---------- datas e textos ---------- */
const pad=n=>String(n).padStart(2,'0');
const addMes=(m,n)=>{const[y,mo]=m.split('-').map(Number),t=y*12+mo-1+n;return Math.floor(t/12)+'-'+pad(t%12+1)};
const ultDia=m=>{const[y,mo]=m.split('-').map(Number);return new Date(Date.UTC(y,mo,0)).getUTCDate()};
const num=d=>Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))/864e5;
const iso=n=>new Date(n*864e5).toISOString().slice(0,10);
const addDias=(d,n)=>iso(num(d)+n);
const noMes=(m,dia)=>m+'-'+pad(Math.min(Math.max(1,dia),ultDia(m)));
const dataOk=d=>/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(d||''));
const mesOk=m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(String(m||''));
const semAcento=t=>String(t==null?'':t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const plano=t=>semAcento(t).replace(/[^a-z0-9]+/g,' ').trim();
const NF=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const brl=c=>NF.format(c/100).replace(/^-/,'-\u2060');
const MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const nomeMes=m=>MESES[+m.slice(5)-1]+' de '+m.slice(0,4);
const diaMes=d=>d.slice(8)+'/'+d.slice(5,7),dataBR=d=>diaMes(d)+'/'+d.slice(0,4);
const soma=L=>L.reduce((s,x)=>s+x.valor,0);
const mediana=v=>{const a=v.slice().sort((x,y)=>x-y),i=a.length>>1;return a.length?a.length%2?a[i]:Math.round((a[i-1]+a[i])/2):0};
/* dia em que o gasto conta dentro do mês em que ele aparece: a parcela 3 de uma compra do dia 31/12 conta em 28/02 */
function diaDe(x){if(!mesOk(x.mes))return dataOk(x.data)?x.data:'';return dataOk(x.data)?x.data.slice(0,7)===x.mes?x.data:noMes(x.mes,+x.data.slice(8)):x.mes+'-01'}
const catDe=x=>x.categoria||'Outros';
const chaveDe=x=>x.chave!=null?x.chave:x.nome?Com().chave(x.nome):'';
/* gastos prontos para as contas: dia, chave do comércio e valor inteiro */
/* lista marcada com fixa() (montada uma vez e nunca alterada depois): preparar de novo devolve o resultado já feito. O app pede a mesma
   lista várias vezes no mesmo desenho da tela; quem usa o resultado só lê. Lista não marcada é sempre preparada de novo */
const fixas=typeof WeakMap==='function'?new WeakMap():null;
const fixa=L=>{if(fixas&&Array.isArray(L)&&!fixas.has(L))fixas.set(L,null);return L};
function preparar(L){if(fixas&&Array.isArray(L)&&fixas.has(L)){let r=fixas.get(L);if(!r){r=preparar0(L);fixas.set(L,r)}return r}return preparar0(L)}
function preparar0(L){return(L||[]).filter(Boolean).map(x=>Object.assign({},x,{valor:Math.round(Number(x.valor)||0),/* saiu: conta fixa paga. Conta no mês dela (como nos quadros), e o dia é o do pagamento de verdade */dia:x.saiu&&dataOk(x.data)?x.data:diaDe(x),chave:chaveDe(x)})).filter(x=>x.dia)}
/* os 3 meses antes de m que têm algum gasto (mês sem nenhum lançamento não puxa a média para baixo) */
const mesesBase=(L,m)=>[1,2,3].map(i=>addMes(m,-i)).filter(k=>L.some(x=>x.mes===k));

/* ---------- 1. assinaturas e cobranças repetidas ---------- */
const perto=(a,b,t)=>Math.abs(a-b)<=b*t+.5;
/* sequência de cobranças com valor parecido e pelo menos 18 dias entre uma e outra; parte da mais próxima do valor de costume */
function sequencia(C){const med=mediana(C.map(x=>x.valor)),ord=C.slice().sort((a,b)=>a.dia.localeCompare(b.dia)||Math.abs(a.valor-med)-Math.abs(b.valor-med));
  let i0=0;ord.forEach((x,i)=>{if(Math.abs(x.valor-med)<Math.abs(ord[i0].valor-med))i0=i});
  const out=[ord[i0]];
  for(let i=i0+1,u=ord[i0];i<ord.length;i++)if(perto(ord[i].valor,u.valor,LIM.tolerancia)&&num(ord[i].dia)-num(u.dia)>=LIM.intervalo){u=ord[i];out.push(u)}
  for(let i=i0-1,p=ord[i0];i>=0;i--)if(perto(ord[i].valor,p.valor,LIM.tolerancia)&&num(p.dia)-num(ord[i].dia)>=LIM.intervalo){p=ord[i];out.unshift(p)}
  return out}
const nMeses=L=>new Set(L.map(x=>x.dia.slice(0,7))).size;
const contem=(a,b)=>{const p=k=>k.split(' ').filter(w=>w.length>=3),x=p(a),y=p(b);if(!x.length||!y.length)return a===b;const[me,ma]=x.length<=y.length?[x,y]:[y,x];return me.every(w=>ma.includes(w))};
/* gastos: preparados ou não; op: {hoje, ignorar:[chaves], contas:[{nome,valor}] (contas fixas cadastradas)} */
function assinaturas(gastos,op){const hoje=op.hoje,ini=addMes(hoje.slice(0,7),1-LIM.janela)+'-01',fixas=(op.contas||[]).map(c=>({nome:c.nome,chave:Com().chave(c.nome||''),valor:c.valor})).filter(c=>c.chave),
    ign=new Set(op.ignorar||[]),por={},fut={};
  for(const x of preparar(gastos)){if(x.parc||x.valor<=0||!x.chave||!dataOk(x.data)||x.dia<ini)continue;
    if(x.dia>hoje)(fut[x.chave]=fut[x.chave]||[]).push(x);else(por[x.chave]=por[x.chave]||[]).push(x)}
  const achadas=[];
  for(const k of Object.keys(por)){const C=por[k],m=nMeses(C);if(m<LIM.meses)continue;
    if(C.length*3<=m*4){/* cerca de uma compra por mês neste comércio */
      const s=sequencia(C);if(nMeses(s)<LIM.meses)continue;
      /* última cobrança com um salto maior que a tolerância: ainda é a mesma assinatura, que mudou de preço */
      const u=C.filter(x=>num(x.dia)-num(s[s.length-1].dia)>=LIM.intervalo).sort((a,b)=>a.dia.localeCompare(b.dia)).pop();
      if(u&&!s.includes(u)&&perto(u.valor,s[s.length-1].valor,LIM.saltoUltimo))s.push(u);
      achadas.push({id:k,chave:k,s})}
    else{/* comércio com várias compras por mês: só o que se repete com o mesmo valor, uma vez por mês, perto do mesmo dia */
      const vs={};for(const x of C)(vs[x.valor]=vs[x.valor]||[]).push(x);const usados=new Set();
      for(const v of Object.keys(vs)){const g=vs[v].sort((a,b)=>a.dia.localeCompare(b.dia)),n=nMeses(g);if(n<LIM.meses||g.length!==n)continue;
        const s=g.slice(),iv=s.slice(1).map((x,i)=>num(x.dia)-num(s[i].dia)),dias=s.map(x=>+x.dia.slice(8)),dm=mediana(dias),dist=(a,b)=>Math.min(Math.abs(a-b),30-Math.min(30,Math.abs(a-b)));
        if(iv.some(d=>d<LIM.intervalo)||dias.some(d=>dist(d,dm)>5))continue;
        s.forEach(x=>usados.add(x));achadas.push({id:k+'#'+v,chave:k,s,dm,dist})}
      for(const a of achadas)if(a.dm!=null&&a.chave===k){const u=a.s[a.s.length-1],p=C.find(x=>!usados.has(x)&&num(x.dia)-num(u.dia)>=LIM.intervalo&&a.dist(+x.dia.slice(8),a.dm)<=5&&perto(x.valor,u.valor,LIM.tolerancia));if(p){a.s.push(p);usados.add(p)}}}}
  const lista=[],ignoradas=[],nasContas=[];
  for(const a of achadas){const s=a.s,u=s[s.length-1],ant=s[s.length-2],mesU=u.dia.slice(0,7),prox=noMes(addMes(mesU,1),mediana(s.map(x=>+x.dia.slice(8)))),proxU=prox<addDias(u.dia,25)?noMes(addMes(mesU,1),+u.dia.slice(8)):prox;
    if(num(hoje)-num(proxU)>LIM.desiste)continue;/* não vem há mais de um mês e meio: acabou */
    const dif=u.valor-ant.valor,prog=(fut[a.chave]||[]).filter(x=>perto(x.valor,u.valor,LIM.tolerancia)).sort((x,y)=>x.dia.localeCompare(y.dia))[0]||null,
      faltou=!prog&&num(hoje)-num(proxU)>LIM.atraso;
    const o={id:a.id,chave:a.chave,nome:u.nome||a.chave,valor:u.valor,anterior:ant.valor,dif,pct:ant.valor?dif/ant.valor*100:0,aumentou:dif>0&&dif*100>=ant.valor*LIM.aumento*100,
      faltou,esperada:proxU,faltouEsteMes:faltou&&proxU.slice(0,7)===hoje.slice(0,7),veio:u.dia.slice(0,7)===hoje.slice(0,7),programada:prog?prog.dia:'',meses:nMeses(s),ultima:u.dia,categoria:catDe(u),refs:s.map(x=>x.ref||x)};
    if(ign.has(a.id)||ign.has(a.chave))ignoradas.push(o);
    else if(fixas.some(c=>c.chave===a.chave||contem(c.chave,a.chave)&&perto(o.valor,Math.round(c.valor||0),LIM.tolerancia)))nasContas.push(o);
    else lista.push(o)}
  const ord=(a,b)=>b.valor-a.valor||a.nome.localeCompare(b.nome,'pt-BR');lista.sort(ord);ignoradas.sort(ord);nasContas.sort(ord);
  const mes=soma(lista);return{lista,ignoradas,nasContas,totalMes:mes,totalAno:mes*12}}

/* ---------- 2. ritmo de gastos ---------- */
function ritmo(gastos,hoje){const H=hoje.slice(0,7),dia=+hoje.slice(8),L=preparar(gastos),fim=dia===ultDia(H),base=mesesBase(L,H);
  const ate=m=>soma(L.filter(x=>x.mes===m&&x.dia<=noMes(m,dia)));
  /* no último dia do mês não falta nada; num mês mais longo entram também os dias que o mês de hoje não tem */
  const resto=m=>fim?0:soma(L.filter(x=>x.mes===m&&x.dia>noMes(m,dia)));
  const media=f=>base.length?Math.round(base.reduce((s,m)=>s+f(m),0)/base.length):null;
  const atual=ate(H),ant=addMes(H,-1),r=media(resto);
  return{hoje,atual,programado:soma(L.filter(x=>x.mes===H&&x.dia>hoje)),semBase:!base.length,mesAnterior:base.includes(ant)?ate(ant):null,ateAnterior:noMes(ant,dia),
    media:media(ate),nMeses:base.length,restoMedio:r,projecao:r==null?null:atual+r,fechamentoMedio:media(m=>soma(L.filter(x=>x.mes===m)))}}

/* ---------- categorias contra a média dos 3 meses anteriores (usado no resumo e nos alertas) ---------- */
/* o esperado até o dia de hoje pode ser medido de dois jeitos: a média mensal proporcional ao dia, e o que costuma estar gasto nesse mesmo dia.
   Para dizer que subiu vale o maior dos dois; para dizer que caiu, o menor. Assim a mensalidade paga num dia só não vira alerta falso */
/* v104: fixas = contas fixas já pagas, com a categoria delas: somam nas categorias, mas não criam mês de base */
function categorias(L,mes,hoje,fixas){const base=mesesBase(L,mes),H=hoje.slice(0,7),anda=mes===H,ult=ultDia(mes),dia=anda?+hoje.slice(8):ult,n=base.length,o={};
  const de=c=>o[c]||(o[c]={categoria:c,atual:0,n:0,parc:0,total:0,mesmoDia:0});
  /* conta fixa não é proporcional ao dia do mês: o esperado dela é o valor cheio, qualquer que seja o dia do pagamento */
  for(const x of preparar(fixas))if(x.mes===mes||base.includes(x.mes)){const g=de(catDe(x)),F=g.F||(g.F=new Map()),k=plano(x.nome||''),q=F.get(k)||F.set(k,{ja:0,tem:false,tot:0,ms:new Set()}).get(k);if(x.mes===mes){g.atual+=x.valor;g.n++;q.ja+=x.valor;q.tem=true}else{q.tot+=x.valor;q.ms.add(x.mes)}}
  for(const x of L){const c=catDe(x);if(x.mes===mes){if(!anda||x.dia<=hoje){const g=de(c);g.atual+=x.valor;g.n++;if(x.nParc>1)g.parc+=x.valor}}
    else if(base.includes(x.mes)){const g=de(c);g.total+=x.valor;if(!anda||x.dia<=noMes(x.mes,dia))g.mesmoDia+=x.valor}}
  return{n,anda,lista:!n?[]:Object.values(o).map(g=>{const media=g.total/n,prop=media*dia/ult,igual=g.mesmoDia/n,/* cada conta é comparada com o costume dela, só nos meses em que houve; no mês em andamento, só as que já foram pagas; conta nova não tem costume */
      Q=g.F?[...g.F.values()]:[],uso=q=>q.ms.size?q.tot/q.ms.size:0,fx=soma(Q.map(q=>({valor:uso(q)}))),fxE=soma(Q.filter(q=>!anda||q.tem).map(q=>({valor:q.ms.size?uso(q):q.ja})));
    return{categoria:g.categoria,atual:g.atual,n:g.n,parc:g.parc,media:Math.round(media+fx),alto:Math.round(Math.max(prop,igual)+fxE),baixo:Math.round(Math.min(prop,igual)+fxE)}})}}
const txtBase=n=>n===1?'do mês anterior com gastos':'dos '+n+' meses anteriores';

/* ---------- 3. resumo da semana e do mês ---------- */
/* d: {gastos, entradas:[{valor,mes,data}], contas (total das contas fixas pagas no mês, em centavos)}; devolve de 0 a 5 frases {tipo,texto} */
function resumo(d,mes,hoje){const L=preparar(d.gastos),E=preparar(d.entradas),H=hoje.slice(0,7),anda=mes===H,out=[],doMes=x=>x.mes===mes&&(!anda||x.dia<=hoje);
  if(mes>H)return out;
  /* v90: d.totais {entradas,gastos} (centavos, opcional): os números que a tela mostra. Com eles a frase bate com "Saídas" e com a sobra
     (a parcela no crédito conta no mês da fatura desde o dia 1, e não só no dia da compra repetido no mês) */
  const T=d.totais&&isFinite(d.totais.entradas)&&isFinite(d.totais.gastos)?d.totais:null;
  const G=L.filter(doMes),ent=T?Math.round(T.entradas):soma(E.filter(doMes)),gas=T?Math.round(T.gastos):soma(G),ct=Math.round(d.contas||0);
  if(ent>0){const s=ent-gas,t=s-ct;
    /* v86: um número só de saídas (gastos + contas pagas), igual ao quadro "Saídas" da tela, com as duas partes entre parênteses; antes a frase
       falava só dos gastos e tirava as contas depois, e parecia que os números não batiam. d.saldo (centavos, opcional, só no mês em andamento):
       explica por que o saldo das contas não é igual à sobra do mês */
    const sd=anda&&d.saldo!=null&&isFinite(d.saldo)?Math.round(d.saldo):null;
    /* d.reservas (centavos, opcional): o que foi guardado no mês também é saída no quadro da tela; negativo = resgate */
    const rs=Math.round(d.reservas||0),tot=gas+ct+rs,sb=ent-tot,P=[gas?brl(gas)+' em gastos':'',ct>0?brl(ct)+' em contas pagas':'',rs>0?brl(rs)+' guardados em reservas':''].filter(Boolean),
      lista=P.length>1?P.slice(0,-1).join(', ')+' e '+P[P.length-1]:P[0]||'';
    /* v90: resgate maior que as saídas (ou sem saídas): a frase conta o resgate à parte, sem "saíram" negativo */
    const volta=rs<0&&tot<=0;
    out.push({tipo:'sobra',texto:(anda?'Até agora entraram ':'Entraram ')+brl(ent)+
      (volta?(P.length?' e saíram '+lista:', sem nenhuma saída')+', e voltaram '+brl(-rs)+' de reservas':
       !P.length?', sem nenhuma saída':P.length===1&&rs>=0?' e saíram '+lista:' e saíram '+brl(tot)+' ('+lista+(rs<0?', já descontados '+brl(-rs)+' resgatados de reservas':'')+')')+
      ': '+(sb>=0?'sobram '+brl(sb):'faltam '+brl(-sb))+' no mês.'+
      (sd!==null&&sd!==sb?' O saldo disponível hoje é '+brl(sd)+': ele também conta o que veio dos meses anteriores, e compra no crédito só sai da conta quando a fatura é paga. A conta completa está em Detalhes.':'')})}
  else if(gas>0)out.push({tipo:'sobra',texto:'Os gastos somam '+brl(gas)+', e ainda não há entradas lançadas neste mês.'});
  if(anda){const faixa=(a,b)=>{const de=addDias(hoje,-a),ate=addDias(hoje,-b);return soma(L.filter(x=>!(x.nParc>1)&&x.dia>=de&&x.dia<=ate))},a=faixa(6,0),b=faixa(13,7),df=a-b;
    if(a||b)out.push({tipo:'semana',texto:'Últimos 7 dias: '+brl(a)+(b?df?', '+brl(Math.abs(df))+(df>0?' a mais':' a menos')+' que nos 7 dias anteriores.':', igual aos 7 dias anteriores.':'; nos 7 dias anteriores não houve gasto.')})}
  const C=categorias(L,mes,hoje,d.fixas),ref=anda?'o normal até este dia':'a média '+txtBase(C.n);
  if(C.n){const up=C.lista.map(c=>({c,d:c.atual-c.alto})).filter(x=>x.d>=LIM.fraseMin).sort((a,b)=>b.d-a.d)[0],dn=C.lista.map(c=>({c,d:c.baixo-c.atual})).filter(x=>x.d>=LIM.fraseMin).sort((a,b)=>b.d-a.d)[0];
    if(up)out.push({tipo:'subiu',categoria:up.c.categoria,texto:'O que mais subiu: '+up.c.categoria+', com '+brl(up.c.atual)+(up.c.media?', '+brl(up.d)+' acima d'+ref+'.':' (não teve gasto n'+(C.n===1?'o mês anterior':'os meses anteriores')+').')});
    if(dn)out.push({tipo:'caiu',categoria:dn.c.categoria,texto:'O que mais caiu: '+dn.c.categoria+(dn.c.atual?', com '+brl(dn.c.atual):anda?', ainda sem gasto':', sem gasto')+', '+brl(dn.d)+' abaixo d'+ref+'.'})}
  const mg=G.concat(preparar(d.contasPagas).filter(x=>x.mes===mes)).filter(x=>x.valor>0).sort((a,b)=>b.valor-a.valor||a.dia.localeCompare(b.dia))[0];
  if(mg)out.push({tipo:'maior',ref:mg.ref||mg,texto:'Maior gasto do mês: '+(mg.nome||catDe(mg))+', '+brl(mg.valor)+' em '+diaMes(mg.dia)+'.'});
  return out}

/* ---------- 4. alertas fora do padrão (só no mês de hoje) ---------- */
function alertas(gastos,hoje,vistos,fixas){const L=preparar(gastos),H=hoje.slice(0,7),out=[],C=categorias(L,H,hoje,fixas);
  for(const c of C.lista){const d=c.atual-c.alto;if(d<LIM.catMin||c.atual*100<c.alto*Math.round(100+LIM.catPct*100))continue;
    /* uma compra só, que cabe na média do mês inteiro: é a mensalidade paga antes do dia de costume */
    if(c.n===1&&c.atual<=c.media)continue;
    /* sem gasto nos meses anteriores não existe "normal" para comparar: categoria nova não vira alerta */
    if(!c.media)continue;
    /* o que passou do normal são só parcelas de compras antigas: já era sabido */
    if(c.parc&&(d-c.parc<LIM.catMin||(c.atual-c.parc)*100<c.alto*Math.round(100+LIM.catPct*100)))continue;
    out.push({id:'cat:'+plano(c.categoria).slice(0,100),tipo:'categoria',categoria:c.categoria,peso:d,titulo:c.categoria+' acima do normal',
      texto:brl(c.atual)+' até hoje'+(c.media?'; o normal até este dia é '+brl(c.alto)+' (+'+Math.round(d/c.alto*100)+'%).':'; não teve gasto n'+(C.n===1?'o mês anterior':'os meses anteriores')+'.')})}
  const por={},ini=addMes(H,-12)+'-01';for(const x of L)if(!x.parc&&x.valor>0&&x.chave&&dataOk(x.data)&&x.dia<=hoje&&x.dia>=ini)(por[x.chave]=por[x.chave]||[]).push(x);
  for(const k of Object.keys(por)){const g=por[k].sort((a,b)=>a.dia.localeCompare(b.dia));
    g.forEach((x,i)=>{if(x.mes!==H||i<LIM.compraHist)return;const antes=g.filter(y=>y.dia<x.dia);if(antes.length<LIM.compraHist)return;const tip=mediana(antes.map(y=>y.valor));
      if(tip>0&&x.valor>=tip*LIM.compraVezes)out.push({id:'compra:'+x.id,tipo:'compra',peso:x.valor-tip,ref:x.ref||x,titulo:'Compra maior que o costume: '+x.nome,texto:brl(x.valor)+' em '+diaMes(x.dia)+'; o costume neste comércio é '+brl(tip)+'.'})});
    const vs={};for(const x of g)(vs[x.valor]=vs[x.valor]||[]).push(x);
    for(const v of Object.keys(vs)){const r=[];for(const x of vs[v]){const u=r[r.length-1];if(u&&num(x.dia)-num(u[u.length-1].dia)<=LIM.dobroDias)u.push(x);else r.push([x])}
      const reps=r.filter(q=>q.length>1);
      for(const q of reps){const u=q[q.length-1];if(u.mes!==H)continue;
        /* notas fiscais diferentes: são compras diferentes. Mesmo valor repetido em seguida outras duas vezes antes (ônibus, café): é costume */
        const nts=q.map(x=>x.nota);if(nts.every(Boolean)&&new Set(nts).size===q.length)continue;
        if(reps.filter(z=>z!==q&&z[z.length-1].dia<q[0].dia).length>=2)continue;
        out.push({id:'dobro:'+u.id,tipo:'dobro',peso:u.valor*(q.length-1),refs:q.map(x=>x.ref||x),titulo:'Possível cobrança em dobro: '+u.nome,
          texto:q.length+' vezes '+brl(u.valor)+(q[0].dia===u.dia?' em '+diaMes(u.dia):', em '+[...new Set(q.map(x=>diaMes(x.dia)))].join(' e '))+'. Confira se é a mesma compra.'})}}}
  const ORD={dobro:0,compra:1,categoria:2},v=new Set(vistos||[]);out.sort((a,b)=>ORD[a.tipo]-ORD[b.tipo]||b.peso-a.peso);
  return{ativos:out.filter(a=>!v.has(a.id)),vistos:out.filter(a=>v.has(a.id))}}

/* ---------- escolhas guardadas em config.avisos ---------- */
/* {ignorar:[assinaturas recusadas], vistos:{'aaaa-mm':[alertas dispensados]}}: só textos curtos, e dos vistos só o mês de hoje e o anterior */
function limpar(c,mesHoje){const o=c&&typeof c==='object'&&!Array.isArray(c)?c:{},txt=(a,n)=>[...new Set(Array.isArray(a)?a.filter(x=>typeof x==='string'&&!!x.trim()&&x.length<=200):[])].slice(-n),v={};
  const ov=o.vistos&&typeof o.vistos==='object'&&!Array.isArray(o.vistos)?o.vistos:{};
  for(const m of[addMes(mesHoje,-1),mesHoje])if(Object.prototype.hasOwnProperty.call(ov,m)){const l=txt(ov[m],300);if(l.length)v[m]=l}
  return{ignorar:txt(o.ignorar,500),vistos:v}}
/* soma as escolhas de uma cópia de segurança às daqui */
function juntar(aqui,copia,mesHoje){const a=limpar(aqui,mesHoje),b=limpar(copia,mesHoje),v={};for(const m of new Set(Object.keys(a.vistos).concat(Object.keys(b.vistos))))v[m]=(b.vistos[m]||[]).concat(a.vistos[m]||[]);
  return limpar({ignorar:b.ignorar.concat(a.ignorar),vistos:v},mesHoje)}

/* ---------- 5. perguntas prontas ---------- */
const NUMS={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12};
const MES_RE='janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro',ABR_RE='jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez';
const iMes=t=>MESES.findIndex(m=>semAcento(m).slice(0,3)===t.slice(0,3))+1;
const PREP='(?:(?:em|no|na|nos|nas|de|do|da|dos|das|durante|neste|nesse|nesta|nessa) )?(?:o |a |os |as )?';
/* tira o período da frase; devolve {resto, p:{rot, meses|de,ate}} */
function lerPeriodo(t,hoje){t=t.replace(/\b(\d{1,2}|[a-z]+) (ultim[oa]s) (meses|dias|semanas|anos)\b/,(x,a,b,c)=>/^\d/.test(a)||NUMS[a]?b+' '+a+' '+c:x);
  const H=hoje.slice(0,7),ano=+hoje.slice(0,4),mesmo=m=>({rot:'em '+nomeMes(m),meses:[m]}),anoP=y=>({rot:'em '+y,meses:Array.from({length:12},(_,i)=>y+'-'+pad(i+1))});
  const seg=addDias(hoje,-((new Date(num(hoje)*864e5).getUTCDay()+6)%7)),dias=(de,ate,rot)=>({rot,de,ate});
  const R=[
    [PREP+'(?:ultim[oa]s|passad[oa]s) (\\d{1,2}|'+Object.keys(NUMS).join('|')+') (mes|meses|dia|dias|semana|semanas|ano|anos)',m=>{const n=NUMS[m[1]]||+m[1];if(!n)return null;
      if(m[2][0]==='m')return n>60?null:{rot:n===1?'em '+nomeMes(H):'nos últimos '+n+' meses, de '+nomeMes(addMes(H,1-n))+' a '+nomeMes(H),meses:Array.from({length:n},(_,i)=>addMes(H,i+1-n))};
      if(m[2][0]==='a')return n>10?null:{rot:'nos últimos '+n*12+' meses',meses:Array.from({length:n*12},(_,i)=>addMes(H,i+1-n*12))};
      const d=m[2][0]==='s'?n*7:n;return dias(addDias(hoje,1-d),hoje,d===1?'hoje':'nos últimos '+d+' dias')}],
    ['(?:em |no mes de |de |do mes de |no |do )?('+MES_RE+') (?:de |do |deste |desse |este |esse )?(ano passado|ano|passado|20\\d\\d)',m=>{const k=pad(iMes(m[1])),a=m[2];
      return mesmo(a==='ano passado'?ano-1+'-'+k:a==='ano'?ano+'-'+k:a==='passado'?(ano+'-'+k<H?ano:ano-1)+'-'+k:a+'-'+k)}],
    ['(?:em |de |no |do )?('+ABR_RE+') (?:de )?(20\\d\\d|\\d\\d)',m=>mesmo((m[2].length===2?'20':'')+m[2]+'-'+pad(iMes(m[1])))],
    ['(?:em |de |no |do )?(0?[1-9]|1[0-2]) (20\\d\\d)',m=>mesmo(m[2]+'-'+pad(+m[1]))],
    ['(?:em |no mes de |de |do mes de |no |do )?('+MES_RE+')',m=>{const k=ano+'-'+pad(iMes(m[1]));return mesmo(k<=H?k:addMes(k,-12))}],
    ['(?:em |de )('+ABR_RE+')',m=>{const k=ano+'-'+pad(iMes(m[1]));return mesmo(k<=H?k:addMes(k,-12))}],
    [PREP+'(?:mes passado|ultimo mes|mes anterior)',()=>mesmo(addMes(H,-1))],
    ['(?:neste|nesse|deste|desse|este|esse|no|do) mes(?: atual)?|(?:no |do )?mes atual',()=>mesmo(H)],
    [PREP+'(?:ano passado|ultimo ano|ano anterior)',()=>anoP(ano-1)],
    ['(?:em |no ano de |de |do ano de |no |do )(20\\d\\d)',m=>anoP(+m[1])],
    ['(?:neste|nesse|deste|desse|este|esse|no|do) ano(?: atual)?|(?:no |do )?ano atual',()=>anoP(ano)],
    [PREP+'(?:semana passada|semana anterior|ultima semana)',()=>dias(addDias(seg,-7),addDias(seg,-1),'na semana passada, de '+diaMes(addDias(seg,-7))+' a '+diaMes(addDias(seg,-1)))],
    ['(?:nesta|nessa|desta|dessa|esta|essa|na|da) semana',()=>dias(seg,hoje,'nesta semana, desde '+diaMes(seg))],
    ['(?:de )?ontem',()=>dias(addDias(hoje,-1),addDias(hoje,-1),'ontem')],['(?:de |ate )?hoje',()=>dias(hoje,hoje,'hoje')]];
  for(const[re,f]of R){const m=new RegExp('(?:^| )(?:'+re+')(?= |$)').exec(t);if(!m)continue;const p=f(m);if(!p)return{resto:t,invalido:true};
    return{resto:(t.slice(0,m.index)+' '+t.slice(m.index+m[0].length)).replace(/\s+/g,' ').trim(),p}}
  return{resto:t,p:Object.assign(mesmo(H),{suposto:true})}}
const RE_TEMPO=new RegExp('\\b(?:'+MES_RE+'|mes|meses|ano|anos|semana|semanas|ontem|hoje|amanha|trimestre|semestre|20\\d\\d)\\b');
const V_GASTO='gastei|gastamos|gastou|gastaram|paguei|pagamos|pagou|comprei|compramos|comprou|foi gasto|foram gastos|foi|deu|custou|fui|fomos',V_REC='recebi|recebemos|recebeu|ganhei|ganhamos|entrou|entraram';
const INTENCOES=[
  ['vezes',new RegExp('\\bquantas vezes (?:eu |nos |a gente |ja )*(?:'+V_GASTO+'|usei|usamos)\\b')],
  ['recebi',new RegExp('\\bquanto (?:eu |nos |a gente |que |ja )*(?:'+V_REC+')\\b')],
  ['maior',/\b(?:qual |quais )?(?:foi |e |foram )?(?:o |a )?(?:meu |minha |nosso |nossa )?maior (?:gasto|compra|despesa)\b/],
  ['gastei',new RegExp('\\bquanto (?:eu |nos |a gente |que |ja )*(?:'+V_GASTO+')\\b')],
  ['gastei',/\b(?:gastei|gastamos) quanto\b/],['recebi',/\b(?:recebi|recebemos) quanto\b/],
  ['gastei',/\b(?:qual |quanto )?(?:foi |e )?(?:o )?(?:meu |nosso )?total (?:gasto|de gastos|dos gastos)\b/]];
const VAZIAS=new Set('em no na nos nas com de do da dos das o a os as ao para pra pro por eu gente foi foram e meu minha meus minhas nosso nossa ate agora aqui la que gasto gastos dinheiro tudo total'.split(' '));
/* tira as palavras de ligação das pontas ("na farmacia" vira "farmacia"), sem mexer no meio do nome */
function pontas(t){const p=t.split(' ').filter(Boolean);while(p.length&&VAZIAS.has(p[0]))p.shift();while(p.length&&VAZIAS.has(p[p.length-1]))p.pop();return p.join(' ')}
const raiz=w=>w.length>3?w.replace(/(?:s)$/,''):w;
const contemPal=(nome,s)=>{const n=plano(nome).split(' ').map(raiz),q=s.split(' ').filter(w=>!VAZIAS.has(w)||w.length>3).map(raiz);return q.length>0&&q.every(w=>n.some(z=>z===w||w.length>=4&&z.startsWith(w)))};
const igual=(nome,s)=>{const a=plano(nome);return a===s||a.split(' ').map(raiz).join(' ')===s.split(' ').map(raiz).join(' ')};
/* outro nome comum para a mesma categoria */
const SINONIMOS={delivery:'ifood e lanches','conta de luz':'energia eletrica',luz:'energia eletrica','conta de agua':'agua e esgoto',telefone:['celular e telefone','celular pos pago','celular (pos-pago)'],condominio:'aluguel e condominio'};
/* acha do que a pessoa está falando; categoria e marcador iguais vêm antes do comércio, e nome igual vem antes de nome parecido */
function acharAssunto(s,d,L){let so='';const m=/^(categoria|marcador|comercio|loja|conta) (?:d[eoa] )?(.+)$/.exec(s);
  const cats=[...new Set((d.categorias||[]).concat(L.map(catDe)))],marcs=[...new Set(L.map(x=>x.marcador).filter(Boolean).concat(d.marcadores||[]))],coms=new Map();
  for(const x of L)if(x.chave){const o=coms.get(x.chave)||coms.set(x.chave,new Set()).get(x.chave);o.add(x.nome||x.chave)}
  const buscar=(s,so)=>{const ks=(()=>{const k=Com().chave(s);return f=>[...coms].filter(([c,ns])=>f==='igual'?c===k||[...ns].some(n=>igual(n,s)):[...ns].some(n=>contemPal(n,s)))})(),
      contas=[...new Set((d.contas||[]).map(c=>c.nome).filter(Boolean))];
    const nomeCom=([,ns])=>[...ns].pop(),T={
      categoria:f=>{const s2=[].concat(SINONIMOS[s]||[]),l=cats.filter(c=>f==='igual'?igual(c,s)||s2.some(z=>igual(c,z)):contemPal(c,s)||s2.some(z=>contemPal(c,z)));return l.length?{tipo:'categoria',nomes:l,filtro:x=>l.includes(catDe(x))}:null},
      marcador:f=>{const l=marcs.filter(c=>f==='igual'?igual(c,s):contemPal(c,s));return l.length?{tipo:'marcador',nomes:l,filtro:x=>l.includes(x.marcador)}:null},
      /* comércio: o de nome igual junta com os de nome parecido ("padaria" pega "Padaria", "PADARIA PAO QUENTE" e "PADARIA DO ZE");
         antes o de nome igual escondia os outros e a resposta podia dar "nenhum gasto" */
      comercio:f=>{let l=ks(f);if(f==='igual'&&l.length){const ig=new Set(l.map(x=>x[0]));l=l.concat(ks('parecido').filter(p=>!ig.has(p[0])))}const k=new Set(l.map(x=>x[0]));return l.length?{tipo:'comercio',nomes:l.map(nomeCom),filtro:x=>k.has(x.chave)}:null},
      conta:f=>{const l=contas.filter(c=>f==='igual'?igual(c,s):contemPal(c,s));return l.length?{tipo:'conta',nomes:l,filtro:x=>l.includes(x.nome)}:null}};
    /* categoria sem nenhum lançamento (acabou de entrar na lista) não tapa o comércio de mesmo nome: "ifood" com a categoria iFood e lanches
       ainda vazia responde pelos gastos no IFOOD, em vez de R$ 0,00 */
    const usadas=new Set(L.map(catDe));
    for(const f of['igual','parecido'])for(const k of so?[so]:['categoria','marcador','comercio','conta']){const r=T[k](f);
      /* v104: a conta fixa com esse nome exato vale antes da categoria achada só por sinônimo ("condomínio" é a conta, não aluguel + condomínio) */
      if(r&&k==='categoria'&&!so&&f==='igual'&&!r.nomes.some(c=>igual(c,s))&&T.conta('igual'))continue;
      if(r&&k==='categoria'&&!so&&!r.nomes.some(c=>usadas.has(c))&&(T.comercio('igual')||T.comercio('parecido')))continue;
      if(r){if(!so&&k==='conta'){const c=T.categoria('igual')||T.categoria('parecido');if(c&&c.nomes.some(z=>usadas.has(z)))r.categoria=c.nomes.find(z=>usadas.has(z))}if(!so&&k!=='comercio'&&k!=='conta'){const c=T.comercio('igual');if(c)r.tambem=c.nomes[0]}return r}}
    return null};
  if(m){so=m[1]==='loja'?'comercio':m[1];const r=buscar(m[2],so);if(r)return r}
  return buscar(s,'')}
function acharEntrada(s,E,tipos){const T=[...new Set((tipos||[]).concat(E.map(x=>x.categoria).filter(Boolean)))];
  for(const ig of[igual,contemPal]){const l=T.filter(c=>ig(c,s));if(l.length)return{tipo:'tipo de entrada',nomes:l,filtro:x=>l.includes(x.categoria)};
    for(const[k,r]of[['quem','pessoa'],['marcador','marcador'],['nome','descrição']]){const v=[...new Set(E.map(x=>x[k]).filter(Boolean))].filter(c=>ig(c,s));if(v.length)return{tipo:r,nomes:v,filtro:x=>v.includes(x[k])}}}
  return null}
/* d: {gastos, entradas (categoria = tipo da entrada), contas:[{nome,valor,mes,data,ref}] já pagas, categorias, marcadores, tiposEntrada}.
   Devolve {ok:true, intencao, assunto, periodo, total, n, media, mediaMes, nMeses, lista, programados} ou {ok:false, motivo, termo} */
function responder(pergunta,d,hoje){const t=plano(pergunta);if(!t)return{ok:false,motivo:'vazia'};
  const per=lerPeriodo(t,hoje);if(per.invalido)return{ok:false,motivo:'periodo'};
  let intencao='',resto=per.resto;for(const[k,re]of INTENCOES){const m=re.exec(resto);if(m){intencao=k;resto=(resto.slice(0,m.index)+' '+resto.slice(m.index+m[0].length)).replace(/\s+/g,' ').trim();break}}
  if(!intencao)return{ok:false,motivo:'frase'};
  const s=pontas(resto),L=preparar(d.gastos),E=preparar(d.entradas),C=preparar(d.contas),p=per.p,ent=intencao==='recebi';
  let as=null;if(s){as=ent?acharEntrada(s,E,d.tiposEntrada):acharAssunto(s,{categorias:d.categorias,marcadores:d.marcadores,contas:C},d.fixasNoGasto?L.concat(C):L);
    /* sobrou pedaço de data ou outra pergunta na frase: melhor dizer que não entendeu do que responder outra coisa */
    if(!as)return{ok:false,motivo:RE_TEMPO.test(s)?'periodo':'assunto',termo:s}}
  /* v104 (d.fixasNoGasto): conta fixa paga é gasto; entra na categoria, no marcador e no total. Comércio e "quantas vezes" sem assunto seguem só com as compras */
  const comFixas=!ent&&!!d.fixasNoGasto&&(as?as.tipo==='categoria'||as.tipo==='marcador':intencao!=='vezes'),fonte=ent?E:as&&as.tipo==='conta'?C:comFixas?L.concat(C):L,ms=p.meses?new Set(p.meses):null,unico=intencao==='vezes'||!ms;
  const todos=fonte.filter(x=>(!as||as.filtro(x))&&(ms?ms.has(x.mes):x.dia>=p.de&&x.dia<=p.ate)&&!(unico&&x.nParc>1)),lista=todos.filter(x=>x.saiu||x.dia<=hoje);
  lista.sort(intencao==='maior'?(a,b)=>b.valor-a.valor||b.dia.localeCompare(a.dia):(a,b)=>b.dia.localeCompare(a.dia)||b.valor-a.valor);
  const total=soma(lista),n=lista.length,H=hoje.slice(0,7),/* a média por mês começa no primeiro mês com lançamentos: quem começou em outubro não divide por 12 */
    ini=fonte.reduce((a,x)=>x.mes&&(!a||x.mes<a)?x.mes:a,''),nM=p.meses?p.meses.filter(m=>m<=H&&m>=ini).length:0;
  return{ok:true,intencao,comFixas,assunto:as?{tipo:as.tipo,nomes:as.nomes,tambem:as.tambem||'',categoria:as.categoria||''}:null,periodo:{rot:p.rot,suposto:!!p.suposto,futuro:!!p.meses&&p.meses[0]>H},total,n,media:n?Math.round(total/n):0,nMeses:nM,mediaMes:nM>1?Math.round(total/nM):0,lista,programados:todos.length-n}}
/* exemplos com os nomes da própria pessoa; só entra o que o app sabe responder */
function exemplos(d,hoje){const d120=addDias(hoje,-120),L=preparar(d.gastos).filter(x=>x.dia<=hoje&&x.dia>=d120),mais=(k,f)=>{const n={};for(const x of L){const v=k(x);if(v)n[v]=(n[v]||0)+f(x)}return Object.keys(n).sort((a,b)=>n[b]-n[a])[0]};
  const cat=mais(catDe,x=>x.valor),nome=mais(x=>x.nome,()=>1);
  return['Quanto gastei este mês?',cat?'Quanto gastei com '+cat+' no mês passado?':'','Qual o maior gasto deste ano?',nome?'Quantas vezes fui em '+nome+' nos últimos 3 meses?':'','Quanto recebi este ano?'].filter(q=>q&&responder(q,d,hoje).ok)}
const api={LIM,fixa,preparar,diaDe,assinaturas,ritmo,categorias,resumo,alertas,limpar,juntar,responder,exemplos,lerPeriodo,plano};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Avisos=api;
})(typeof self!=='undefined'?self:this);
