/* node testes/avisos.test.js (dados fictícios) */
const A=require('../avisos.js'),C=require('../comercio.js');
let ok=0,falhou=0;const t=(n,c,d)=>{if(c)ok++;else{falhou++;console.log('FALHA',n,d===undefined?'':JSON.stringify(d))}};
const sp=s=>String(s).replace(/\u00a0/g,' ').replace(/\u2060/g,'');let id=0;
const g=(nome,valor,data,ex)=>Object.assign({id:'g'+(++id),nome,valor:Math.round(valor*100),data,mes:data.slice(0,7),categoria:'Outros'},ex||{});
const mensal=(nome,vals,meses,dia,ex)=>meses.map((m,i)=>g(nome,Array.isArray(vals)?vals[i]:vals,m+'-'+dia,ex));
const HJ='2026-12-20',M6=['2026-07','2026-08','2026-09','2026-10','2026-11','2026-12'],as=(L,op)=>A.assinaturas(L,Object.assign({hoje:HJ},op));

/* ---------- 1. assinaturas ---------- */
{const r=as(mensal('Filmes Já',39.9,M6,'05'));
  t('mesma cobrança todo mês é assinatura',r.lista.length===1&&r.lista[0].valor===3990&&r.lista[0].meses===6&&!r.lista[0].aumentou&&!r.lista[0].faltou,r.lista);
  t('total por mês e por ano',r.totalMes===3990&&r.totalAno===47880,r)}
t('dois meses ainda não é assinatura',as(mensal('Filmes Já',39.9,M6.slice(4),'05')).lista.length===0);
t('três meses com um pulado é',as(mensal('Filmes Já',39.9,['2026-09','2026-11','2026-12'],'05')).lista.length===1);
t('cobrança de mais de 6 meses atrás não conta',as(mensal('Filmes Já',39.9,['2026-05','2026-06','2026-12'],'05')).lista.length===0);
t('valores muito diferentes não são',as(mensal('Loja Boa',[20,90,300],M6.slice(3),'05')).lista.length===0);
t('diferença de 15% passa e de 16% não',as(mensal('Luz',[100,115,100],M6.slice(3),'05')).lista.length===1&&as(mensal('Luz',[100,116,100],M6.slice(3),'05')).lista.length===0);
{const L=mensal('Curso',100,M6,'05',{parc:true,grupo:'a'});t('parcelas não são assinatura',as(L).lista.length===0)}
{const r=as(mensal('Música',[20,20,20,20,20,21],M6,'05'));t('aumento de 5% aparece com a diferença',r.lista[0].aumentou&&r.lista[0].dif===100&&r.lista[0].anterior===2000,r.lista);
  t('4,5% não é destaque',!as(mensal('Música',[20,20,20,20,20,20.9],M6,'05')).lista[0].aumentou);
  t('queda não é aumento',!as(mensal('Música',[22,22,22,22,22,20],M6,'05')).lista[0].aumentou);
  const s=as(mensal('Música',[20,20,20,20,20,28],M6,'05'));t('último valor 40% maior: mesma assinatura, que aumentou',s.lista.length===1&&s.lista[0].valor===2800&&s.lista[0].aumentou&&!s.lista[0].faltou,s.lista)}
{const L=mensal('Filmes Já',39.9,M6.slice(0,5),'05'),r=as(L);t('não veio este mês, passado o dia de costume',r.lista[0].faltou&&r.lista[0].faltouEsteMes&&r.lista[0].esperada==='2026-12-05',r.lista);
  t('antes do dia de costume (e até 3 dias depois) não diz que faltou',!as(L,{hoje:'2026-12-08'}).lista[0].faltou&&as(L,{hoje:'2026-12-09'}).lista[0].faltou);
  t('programada para depois não conta como falta nem como vinda',(x=>x.programada==='2026-12-28'&&!x.faltou&&x.ultima==='2026-11-05')(as(L.concat(g('Filmes Já',39.9,'2026-12-28'))).lista[0]));
  t('sem cobrança há muito tempo sai da lista',as(mensal('Filmes Já',39.9,M6.slice(0,3),'05')).lista.length===0)}
{const L=[];for(const m of M6)for(const d of['02','06','10','14','18','22','26'])if(m+'-'+d<=HJ)L.push(g('Mercado Bom',50+(+d*7+ +m.slice(5)*13)%90,m+'-'+d));t('mercado várias vezes por mês não é assinatura',as(L).lista.length===0,as(L).lista)}
{const L=mensal('Loja de Apps',9.9,M6,'03').concat(mensal('Loja de Apps',27.5,M6,'15'));const r=as(L);t('duas assinaturas no mesmo comércio aparecem separadas',r.lista.length===2&&r.totalMes===3740,r.lista);
  t('recusar uma não tira a outra',(x=>x.lista.length===1&&x.ignoradas.length===1)(as(L,{ignorar:[r.lista[0].id]})));
  t('recusar o comércio tira as duas',as(L,{ignorar:['loja apps']}).lista.length===0,r.lista.map(x=>x.chave))}
{const L=mensal('Internet Fibra',100,M6,'05');const r=as(L,{contas:[{nome:'Internet',valor:10000}]});t('o que já é conta fixa fica à parte e fora do total',r.lista.length===0&&r.nasContas.length===1&&r.totalMes===0,r);
  t('conta fixa de valor bem diferente e nome só parecido não esconde',as(L,{contas:[{nome:'Internet',valor:30000}]}).lista.length===1)}
{const L=[g('Nuvem',10,'2026-09-30'),g('Nuvem',10,'2026-10-31'),g('Nuvem',10,'2026-12-01')];const r=as(L,{hoje:'2026-12-28'});t('cobrança que pula do dia 31 para o dia 1º não vira falta',r.lista.length===1&&!r.lista[0].faltou,r.lista)}
{const r=as([g('Nuvem',10,'2026-10-31'),g('Nuvem',10,'2026-11-30'),g('Nuvem',10,'2026-12-31'),g('Nuvem',10,'2027-01-31')],{hoje:'2027-02-28'});t('virada de ano e fevereiro de 28 dias: esperada em 28/02',r.lista[0].esperada==='2027-02-28'&&!r.lista[0].faltou,r.lista)}
t('mesmo nome escrito de outro jeito conta junto',as([g('Filmes Já',30,'2026-10-05'),g('FILMES JA LTDA',30,'2026-11-05'),g('filmes já',30,'2026-12-05')]).lista.length===1);
t('sem gastos não quebra',as([]).lista.length===0&&as(null).totalMes===0);

/* ---------- 2. ritmo ---------- */
{const L=[g('a',100,'2026-12-05'),g('a',999,'2026-12-30'),g('a',50,'2026-11-10'),g('a',70,'2026-11-25'),g('a',150,'2026-10-20'),g('a',30,'2026-10-31'),g('a',100,'2026-09-01')],r=A.ritmo(L,HJ);
  t('gasto até hoje sem o programado',r.atual===10000&&r.programado===99900,r);
  t('mês passado e média até o mesmo dia',r.mesAnterior===5000&&r.media===10000&&r.nMeses===3,r);
  t('projeção = até hoje + média do resto',r.restoMedio===3333&&r.projecao===13333,r)}
{const r=A.ritmo([g('a',10,'2026-12-05')],HJ);t('sem histórico diz que não há base',r.semBase&&r.projecao===null&&r.media===null&&r.mesAnterior===null,r)}
{const r=A.ritmo([g('a',10,'2026-12-05'),g('a',40,'2026-10-05'),g('a',20,'2026-10-25')],HJ);t('mês sem lançamento não entra na média',r.nMeses===1&&r.mesAnterior===null&&r.media===4000&&r.projecao===3000,r)}
{const L=[g('a',10,'2027-03-05'),g('a',5,'2027-02-28'),g('a',7,'2027-01-31')];const r=A.ritmo(L,'2027-03-30');t('dia 30 contra fevereiro de 28 dias: o mês inteiro',r.mesAnterior===500&&r.ateAnterior==='2027-02-28'&&r.restoMedio===Math.round(700/2),r);
  t('no último dia do mês a projeção é o que foi gasto',A.ritmo(L,'2027-03-31').projecao===1000);
  const f=A.ritmo([g('a',10,'2027-02-03'),g('a',7,'2027-01-31')],'2027-02-28');t('28 de fevereiro é o último dia: não soma o dia 31 de janeiro',f.projecao===1000&&f.mesAnterior===0,f)}
{const r=A.ritmo([g('a',10,'2027-01-05'),g('a',20,'2026-12-05'),g('a',30,'2026-11-05')],'2027-01-10');t('janeiro compara com dezembro do ano anterior',r.mesAnterior===2000&&r.media===2500&&r.ateAnterior==='2026-12-10',r)}
t('parcela conta no mês em que aparece, no dia da compra (31 vira 28)',A.diaDe({data:'2026-12-31',mes:'2027-02'})==='2027-02-28'&&A.diaDe({data:'',mes:'2027-02'})==='2027-02-01');

/* ---------- 3. resumo ---------- */
{const G=[g('Bom',300,'2026-12-18',{categoria:'Mercado'}),g('Cine',20,'2026-12-10',{categoria:'Lazer'})];for(const m of['2026-09','2026-10','2026-11'])G.push(g('Bom',100,m+'-05',{categoria:'Mercado'}),g('Cine',90,m+'-05',{categoria:'Lazer'}));
  const E=[{id:'e',valor:100000,mes:'2026-12',data:'2026-12-05',categoria:'Salário'},{id:'f',valor:50000,mes:'2026-12',data:'2026-12-28',categoria:'Extra'}],r=A.resumo({gastos:G,entradas:E,contas:20000},'2026-12',HJ),T=r.map(x=>sp(x.texto));
  t('cinco frases',r.length===5&&r.map(x=>x.tipo).join()==='sobra,semana,subiu,caiu,maior',T);
  t('quanto sobrou, sem a entrada futura, e com as contas pagas',T[0]==='Até agora entraram R$ 1.000,00 e saíram R$ 520,00 (R$ 320,00 em gastos e R$ 200,00 em contas pagas): sobram R$ 480,00 no mês.',T[0]);
  /* v86: com o saldo das contas, a frase explica a diferença (1.000 − 520 = 480 de sobra; saldo de 1.500 porque veio dinheiro de antes) */
  {const r2=A.resumo({gastos:G,entradas:E,contas:20000,saldo:150000},'2026-12',HJ),x=sp(r2[0].texto);
    t('com o saldo, explica por que ele não é igual à sobra',r2.length===5&&x.endsWith('sobram R$ 480,00 no mês. O saldo disponível hoje é R$ 1.500,00: ele também conta o que veio dos meses anteriores, e compra no crédito só sai da conta quando a fatura é paga. A conta completa está em Detalhes.'),x);
    const r3=A.resumo({gastos:G,entradas:E,contas:20000,saldo:48000},'2026-12',HJ);t('saldo igual à sobra: sem a explicação',sp(r3[0].texto).endsWith('sobram R$ 480,00 no mês.'),r3[0].texto);
    const r5=A.resumo({gastos:G,entradas:E,contas:20000,reservas:10000},'2026-12',HJ);t('com reserva guardada: três partes, somando 620 e sobrando 380',sp(r5[0].texto)==='Até agora entraram R$ 1.000,00 e saíram R$ 620,00 (R$ 320,00 em gastos, R$ 200,00 em contas pagas e R$ 100,00 guardados em reservas): sobram R$ 380,00 no mês.',r5[0].texto);
    const r4=A.resumo({gastos:G,entradas:E,contas:0},'2026-12',HJ);t('sem contas pagas: só os gastos',sp(r4[0].texto)==='Até agora entraram R$ 1.000,00 e saíram R$ 320,00 em gastos: sobram R$ 680,00 no mês.',r4[0].texto)
    /* v90: com os números da tela (totais), a frase usa eles: a parcela do crédito que já está em "Saídas" entra mesmo antes do dia da compra */
    const r6=A.resumo({gastos:G,entradas:E,contas:20000,totais:{entradas:100000,gastos:132000}},'2026-12',HJ);t('totais da tela: saíram 1.520 (1.320 + 200) e faltam 520',sp(r6[0].texto)==='Até agora entraram R$ 1.000,00 e saíram R$ 1.520,00 (R$ 1.320,00 em gastos e R$ 200,00 em contas pagas): faltam R$ 520,00 no mês.',r6[0].texto);
    /* v90: resgate maior que as saídas: sem "saíram" negativo e sem "sem nenhuma saída" sobrando mais do que entrou */
    const r7=A.resumo({gastos:[],entradas:E,contas:0,reservas:-8000,totais:{entradas:10000,gastos:0}},'2026-12',HJ);t('só resgate: conta o resgate à parte',sp(r7[0].texto)==='Até agora entraram R$ 100,00, sem nenhuma saída, e voltaram R$ 80,00 de reservas: sobram R$ 180,00 no mês.',r7[0].texto);
    const r8=A.resumo({gastos:[],entradas:E,contas:0,reservas:-8000,totais:{entradas:10000,gastos:3000}},'2026-12',HJ);t('resgate maior que os gastos: sem valor negativo',sp(r8[0].texto)==='Até agora entraram R$ 100,00 e saíram R$ 30,00 em gastos, e voltaram R$ 80,00 de reservas: sobram R$ 150,00 no mês.'&&!/-R\$/.test(sp(r8[0].texto)),r8[0].texto);
    const r9=A.resumo({gastos:[],entradas:E,contas:0,reservas:-2000,totais:{entradas:10000,gastos:3000}},'2026-12',HJ);t('resgate menor que os gastos: frase de antes',sp(r9[0].texto)==='Até agora entraram R$ 100,00 e saíram R$ 10,00 (R$ 30,00 em gastos, já descontados R$ 20,00 resgatados de reservas): sobram R$ 90,00 no mês.',r9[0].texto)}
  t('7 dias contra os 7 anteriores',T[1]==='Últimos 7 dias: R$ 300,00, R$ 280,00 a mais que nos 7 dias anteriores.',T[1]);
  t('a que mais subiu',T[2]==='O que mais subiu: Mercado, com R$ 300,00, R$ 200,00 acima do normal até este dia.',T[2]);
  t('a que mais caiu (pelo menor esperado)',T[3]==='O que mais caiu: Lazer, com R$ 20,00, R$ 38,06 abaixo do normal até este dia.',T[3]);
  t('maior gasto',T[4]==='Maior gasto do mês: Bom, R$ 300,00 em 18/12.',T[4]);
  const p=A.resumo({gastos:G,entradas:[],contas:0},'2026-11',HJ).map(x=>x.tipo);t('mês passado não tem a frase dos 7 dias',!p.includes('semana')&&p.includes('maior'),p);
  t('mês futuro não tem resumo',A.resumo({gastos:G},'2027-01',HJ).length===0)}
t('sem dados não há frase',A.resumo({gastos:[],entradas:[]},'2026-12',HJ).length===0);
{const r=A.resumo({gastos:[g('X',10,'2026-12-01')],entradas:[]},'2026-12',HJ);t('só um gasto: sem frase de semana, de subiu ou de caiu',r.map(x=>x.tipo).join()==='sobra,maior',r)}
{const r=A.resumo({gastos:[g('X',100,'2026-12-01')],entradas:[{valor:5000,mes:'2026-12',data:'2026-12-01'}]},'2026-12',HJ);t('gastou mais do que entrou',sp(r[0].texto).includes('faltam R$ 50,00'),r[0])}
t('nenhuma frase com lixo',![].concat(A.resumo({gastos:[g('',10,'2026-12-19',{categoria:''}),g('X',500,'2026-11-01')],entradas:[]},'2026-12',HJ)).some(x=>/null|undefined|NaN|\[object/.test(x.texto)));

/* ---------- 4. alertas ---------- */
const al=(L,h,v)=>A.alertas(L,h||HJ,v).ativos;
{const h=(v,n)=>['2026-09','2026-10','2026-11'].map(m=>g('H'+n,v,m+'-05',{categoria:'Lazer'})),x=(...v)=>v.map((q,i)=>g('N'+i,q,'2026-12-'+(10+i),{categoria:'Lazer'}));
  t('categoria 30% e R$ 50 acima',al(h(200,1).concat(x(130,130))).some(a=>a.tipo==='categoria'&&a.categoria==='Lazer'));
  t('29% acima não alerta',!al(h(200,1).concat(x(129,129))).some(a=>a.tipo==='categoria'));
  t('30% mas menos de R$ 50 não alerta',!al(h(100,1).concat(x(70,70))).some(a=>a.tipo==='categoria'));
  t('mensalidade paga num dia só, dentro da média do mês, não alerta',!al(['2026-09','2026-10','2026-11'].map(m=>g('Escola',800,m+'-25',{categoria:'Curso'})).concat(g('Escola',800,'2026-12-05',{categoria:'Curso'}))).some(a=>a.tipo==='categoria'));
  t('parcelas de compra antiga não são novidade',al([g('L',200,'2026-11-05',{categoria:'Eletro',parc:true,nParc:2}),g('L',900,'2026-12-05',{categoria:'Eletro',parc:true,nParc:3})]).length===0);
  t('sem histórico não alerta',al(x(500,500)).length===0);
  t('gasto futuro não entra no alerta',!al(h(200,1).concat(g('N',900,'2026-12-28',{categoria:'Lazer'}))).some(a=>a.tipo==='categoria'))}
{const L=['2026-09-02','2026-10-02','2026-11-02'].map(d=>g('Padaria Sol',30,d)),x=g('Padaria Sol',60,'2026-12-10');
  t('compra 2 vezes o costume',al(L.concat(x)).some(a=>a.id==='compra:'+x.id&&a.ref===x||a.id==='compra:'+x.id));
  t('1,99 vez não',!al(L.concat(g('Padaria Sol',59.7,'2026-12-10'))).some(a=>a.tipo==='compra'));
  t('com 2 compras de histórico não',!al(L.slice(1).concat(g('Padaria Sol',90,'2026-12-10'))).some(a=>a.tipo==='compra'));
  t('dispensado não volta e fica contado',(r=>r.ativos.every(a=>a.tipo!=='compra')&&r.vistos.length===1)(A.alertas(L.concat(x),HJ,['compra:'+x.id])))}
{const a=g('Posto Sul',80,'2026-12-10'),d=(dt,ex,v)=>al([a,g('Posto Sul',v||80,dt,ex)]).filter(z=>z.tipo==='dobro');
  t('mesmo valor no mesmo dia, 1 e 2 dias depois',['2026-12-10','2026-12-11','2026-12-12'].every(x=>d(x).length===1));
  t('3 dias depois não',d('2026-12-13').length===0);t('valor diferente não',d('2026-12-10',null,81).length===0);
  t('virada de mês: 30/11 e 01/12 aparece em dezembro',al([g('P',9,'2026-11-30'),g('P',9,'2026-12-01')]).length===1);
  t('par só do mês passado não aparece',al([g('P',9,'2026-11-29'),g('P',9,'2026-11-30')]).length===0);
  t('parcelas não são cobrança em dobro',al([g('L',50,'2026-12-10',{parc:true,grupo:'z'}),g('L',50,'2026-12-10',{parc:true,grupo:'z'})]).length===0);
  t('duas notas fiscais diferentes são duas compras',al([g('L',50,'2026-12-10',{nota:'n1'}),g('L',50,'2026-12-10',{nota:'n2'})]).length===0&&al([g('L',50,'2026-12-10',{nota:'n1'}),g('L',50,'2026-12-10',{nota:'n1'})]).length===1);
  t('três iguais dão um alerta só',(r=>r.length===1&&sp(r[0].texto).startsWith('3 vezes'))(al([a,g('Posto Sul',80,'2026-12-10'),g('Posto Sul',80,'2026-12-11')])));
  const bus=['2026-11-03','2026-11-04','2026-11-10','2026-11-11','2026-12-08','2026-12-09'].map(x=>g('Ônibus',5.5,x));t('passagem que se repete sempre é costume',al(bus).length===0)}
/* escolhas guardadas */
{const c=A.limpar({ignorar:['a','a',3,'',null,'x'.repeat(201)],vistos:{'2026-12':['z',{}],'2026-11':['w'],'2026-10':['velho'],lixo:['q']},outra:1},'2026-12');
  t('limpa escolhas inválidas e meses antigos',JSON.stringify(c)==='{"ignorar":["a"],"vistos":{"2026-11":["w"],"2026-12":["z"]}}',c);
  t('config vazia ou estragada',['x',null,[],3,{ignorar:'a',vistos:[]}].every(x=>JSON.stringify(A.limpar(x,'2026-12'))==='{"ignorar":[],"vistos":{}}'));
  t('virada de ano guarda dezembro',Object.keys(A.limpar({vistos:{'2026-12':['a'],'2026-11':['b']}},'2027-01').vistos).join()==='2026-12');
  t('juntar com a cópia não perde nem repete',JSON.stringify(A.juntar({ignorar:['a'],vistos:{'2026-12':['1']}},{ignorar:['b','a'],vistos:{'2026-12':['2'],'2026-01':['3']}},'2026-12'))==='{"ignorar":["b","a"],"vistos":{"2026-12":["2","1"]}}')}

/* ---------- 5. perguntas ---------- */
const D={categorias:['Mercado','Farmácia','Restaurante e delivery','Saúde (consultas e exames)','Plano de saúde','Lazer'],tiposEntrada:['Salário','Extra'],
  gastos:[g('Mercado Bom',100,'2026-12-03',{categoria:'Mercado'}),g('Mercado Bom',50,'2026-11-30',{categoria:'Mercado'}),g('Feira',30,'2026-11-04',{categoria:'Mercado'}),g('Drogaria Sol',40,'2026-11-10',{categoria:'Farmácia'}),
    g('Uber',20,'2026-12-01',{categoria:'Transporte'}),g('Uber Viagens',25,'2026-10-02',{categoria:'Transporte',marcador:'Férias'}),g('Pizza Boa',90,'2025-12-10',{categoria:'Restaurante e delivery'}),g('Pizza Boa',70,'2025-03-10',{categoria:'Restaurante e delivery'}),
    g('Futuro',500,'2026-12-29',{categoria:'Lazer'}),g('Loja TV',200,'2026-10-15',{categoria:'Lazer',parc:true,grupo:'k',nParc:1}),Object.assign(g('Loja TV',200,'2026-10-15',{categoria:'Lazer',parc:true,grupo:'k',nParc:2}),{mes:'2026-11'})],
  entradas:[{id:'e1',valor:500000,mes:'2026-12',data:'2026-12-05',categoria:'Salário',nome:'',quem:'Ana'},{id:'e2',valor:400000,mes:'2026-11',data:'2026-11-05',categoria:'Salário',nome:'',quem:'Bruno'},{id:'e3',valor:10000,mes:'2026-11',data:'2026-11-09',categoria:'Extra',nome:'Bazar',quem:'Ana'}],
  contas:[{id:'c1',nome:'Aluguel',valor:200000,mes:'2026-12',data:'2026-12-05'},{id:'c2',nome:'Aluguel',valor:190000,mes:'2026-11',data:'2026-11-05'}]};
const P=(q,h)=>A.responder(q,D,h||HJ),tot=(q,v,n,h)=>{const r=P(q,h);t(q,r.ok&&r.total===Math.round(v*100)&&r.n===n,r.ok?[r.total,r.n,r.periodo,r.assunto]:r)};
tot('Quanto gastei em mercado em novembro?',80,2);tot('QUANTO GASTEI COM FARMACIA MÊS PASSADO',40,1);tot('quanto gastei na farmácia em novembro de 2026',40,1);tot('quanto gastei este mês',120,2);tot('quanto gastei com mercado',100,1);
/* v53: o comércio de nome igual junta com os parecidos ("Uber" e "Uber Viagens") */tot('quanto gastei com uber este ano',45,2);tot('quanto gastei com férias este ano',25,1);tot('quanto gastei no restaurante em 2025',160,2);tot('quanto gastei com pizza boa em dezembro de 2025',90,1);tot('quanto gastei com pizza no ano passado',160,2);
{const D2={gastos:A.preparar([g('Padaria',30,'2026-10-05'),g('PADARIA PAO QUENTE',20,'2026-12-03'),g('PADARIA DO ZE',15,'2026-12-10')].map(x=>Object.assign(x,{chave:x.chave||x.nome.toLowerCase()}))),entradas:[],contas:[]};const r=A.responder('quanto gastei na padaria em dezembro',D2,HJ);t('padaria: o comércio de nome igual não esconde os outros',r.ok&&r.total===3500&&r.n===2,r)}
{const D4={categorias:['Mercado','iFood e lanches','Restaurante'],gastos:A.preparar([g('IFOOD *RESTAURANTE',45.1,'2026-11-05',{categoria:'Restaurante',chave:'ifood'}),g('IFOOD *PIZZA',30,'2026-12-05',{categoria:'Restaurante',chave:'ifood'})]),entradas:[],contas:[]};
 const r=A.responder('quanto gastei com ifood em 2026',D4,HJ);t('categoria vazia não tapa o comércio (ifood)',r.ok&&r.total===7510&&r.n===2,r);
 const D5={categorias:['Mercado','iFood e lanches'],gastos:A.preparar([g('IFOOD *X',40,'2026-12-02',{categoria:'iFood e lanches',chave:'ifood'}),g('LANCHONETE',10,'2026-12-03',{categoria:'iFood e lanches',chave:'lanchonete'})]),entradas:[],contas:[]};
 const r2=A.responder('quanto gastei com delivery em dezembro',D5,HJ);t('delivery = iFood e lanches',r2.ok&&r2.total===5000&&r2.n===2,r2)}
{const D3={gastos:A.preparar([g('LOJA DE MOVEIS',300,'2026-10-03',{chave:'loja moveis'}),g('Sofá',800,'2026-12-03',{categoria:'Móveis e eletrodomésticos',chave:'sofa'})]),entradas:[],contas:[]};const r=A.responder('quanto gastei com móveis em dezembro',D3,HJ);t('comércio só parecido não passa na frente da categoria parecida',r.ok&&r.total===80000&&r.assunto&&r.assunto.tipo==='categoria',r)}
tot('quanto gastei nos últimos 3 meses',665,8);tot('quanto gastei com mercado nos últimos três meses',180,3);tot('quanto gastei com mercado nos 3 últimos meses',180,3);tot('quanto gastei no mercado bom este ano',150,2);tot('quanto gastei na loja mercado bom em 11/2026',50,1);
tot('quanto recebi este ano',9100,3);tot('quanto recebi de salário em novembro',4000,1);tot('quanto recebemos em 2026',9100,3);tot('quanto recebi de extra mês passado',100,1);
tot('quantas vezes fui na feira em novembro',30,1);tot('quantas vezes comprei em loja tv nos últimos 3 meses',200,1);tot('quanto gastei com aluguel nos últimos 2 meses',3900,2);tot('quanto gastei com lazer em 2026',400,2);
tot('quanto gastei em nov/2026 com mercado',80,2);tot('quanto gastei em dezembro passado',90,1);tot('quanto eu já gastei hoje',0,0);tot('quanto gastei com mercado em agosto',0,0);
t('em janeiro, "dezembro" é o do ano anterior e "mês passado" também',P('quanto gastei com mercado em dezembro','2027-01-10').total===10000&&P('quanto gastei com mercado mes passado','2027-01-10').total===10000&&P('quanto gastei com mercado em fevereiro','2027-01-10').periodo.rot==='em fevereiro de 2026');
{const r=P('Qual o maior gasto deste ano?');t('maior gasto',r.ok&&r.intencao==='maior'&&r.lista[0].valor===20000,r)}
{const r=P('qual foi o meu maior gasto com mercado em novembro');t('maior gasto de uma categoria',r.ok&&r.lista[0].valor===5000&&r.n===2,r)}
{const r=P('quanto gastei este mês');t('programado fica de fora e é avisado',r.programados===1,r);t('média por lançamento',r.media===6000);t('período suposto só quando não foi dito',!r.periodo.suposto&&P('quanto gastei com mercado').periodo.suposto)}
t('média por mês só desde o primeiro mês com lançamentos',P('quanto recebi este ano').nMeses===2&&P('quanto recebi este ano').mediaMes===455000);
{const r=P('quanto gastei com saúde este ano');t('nome parecido em duas categorias soma as duas e diz quais',r.ok&&r.assunto.nomes.length===2,r)}
for(const q of['','   ','bom dia','qual a previsão do tempo','mercado','quanto gastei em xyzabc','quanto gastei com mercado e farmácia','quanto gastei com mercado em outubro e novembro','quanto gastei de outubro a dezembro','quanto gastei no trimestre','quanto recebi de mercado','quanto gastei nos últimos 99 meses']){const r=P(q);t('não entende: "'+q+'"',!r.ok&&!!r.motivo&&r.total===undefined,r)}
t('motivo claro quando não acha o nome',P('quanto gastei em xyzabc').motivo==='assunto'&&P('quanto gastei em xyzabc').termo==='xyzabc'&&P('quanto gastei com mercado em outubro e novembro').motivo==='periodo');
{const e=A.exemplos(D,HJ);t('todo exemplo tem resposta',e.length>=4&&e.every(q=>P(q).ok),e);t('exemplos sem dados',A.exemplos({gastos:[],entradas:[]},HJ).every(q=>A.responder(q,{gastos:[],entradas:[]},HJ).ok))}
/* conta independente em 300 combinações: categoria x mês */
{let mal=0,s=7;const rnd=n=>(s=(s*1103515245+12345)%2147483648)%n,cats=['Mercado','Lazer','Farmácia'],nm=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'],L=[];
  for(let i=0;i<400;i++)L.push(g('N'+rnd(9),rnd(9000)/100+1,(2025+rnd(2))+'-'+String(rnd(12)+1).padStart(2,'0')+'-'+String(rnd(28)+1).padStart(2,'0'),{categoria:cats[rnd(3)]}));
  for(let i=0;i<300;i++){const c=cats[rnd(3)],k=rnd(12),y=2025+rnd(2),r=A.responder('quanto gastei com '+c+' em '+nm[k]+' de '+y,{gastos:L,categorias:cats},HJ),m=y+'-'+String(k+1).padStart(2,'0');let e=0,n=0;for(const x of L)if(x.categoria===c&&x.data.startsWith(m)&&x.data<=HJ){e+=x.valor;n++}if(!r.ok||r.total!==e||r.n!==n)mal++}
  t('300 perguntas conferem com a soma feita à parte',mal===0,mal)}
console.log(ok+' verificações passaram, '+falhou+' falharam');process.exit(falhou?1:0);
