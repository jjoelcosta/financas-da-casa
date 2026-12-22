/* node testes/previsao.test.js */
const {Previsao,Planilha}=require('../previsao.js');
let ok=0,falhou=0;const t=(n,c,d)=>{if(c)ok++;else{falhou++;console.log('FALHA',n,d===undefined?'':JSON.stringify(d))}};
{const p=Previsao.projetar(100000,[{mes:'2027-01',entradas:500000,contas:300000,faturas:100000,variavel:150000},{mes:'2027-02',entradas:500000,contas:300000,faturas:400000,outros:5000,variavel:150000}]);
  t('saldo conhecido soma entradas e tira contas e faturas',p.linhas[0].saldo===200000&&p.linhas[1].saldo===-5000,p.linhas.map(x=>x.saldo));
  t('saldo com a média tira também o dia a dia',p.linhas[0].saldoMedia===50000&&p.linhas[1].saldoMedia===-305000,p.linhas.map(x=>x.saldoMedia));
  t('primeiro mês negativo em cada cenário',p.conhecido.negativo==='2027-02'&&p.media.negativo==='2027-02');
  t('menor saldo',p.conhecido.menor.valor===-5000&&p.conhecido.menor.mes==='2027-02'&&p.media.menor.valor===-305000);
  t('resultado do mês',p.linhas[0].resultado===100000&&p.linhas[0].resultadoMedia===-50000&&p.linhas[1].saidas===705000);
  t('começo guardado',p.inicio===100000)}
{const p=Previsao.projetar(0,[{mes:'2027-01',entradas:1000,contas:500}]);t('sem negativo: negativo fica null',p.conhecido.negativo===null&&p.media.negativo===null&&p.linhas[0].saldo===500)}
{const p=Previsao.projetar('x',[]);t('sem linhas e saldo inválido não quebra',p.linhas.length===0&&p.inicio===0&&p.conhecido.menor===null)}
{const p=Previsao.projetar(0,[{mes:'2027-01',entradas:100,variavel:-50}]);t('variável negativa conta como zero',p.linhas[0].saldoMedia===100)}
t('média ignora zeros e usa só os 3 primeiros',Previsao.media([0,300,600,900,5000],3)===600);
t('média sem valores é zero',Previsao.media([0,0],3)===0&&Previsao.media([],3)===0);
t('média arredonda',Previsao.media([100,101],3)===101||Previsao.media([100,101],3)===100);
t('número com vírgula decimal',Planilha.celula(1234.5)==='1234,50'&&Planilha.celula(-3)==='-3,00'&&Planilha.celula(0)==='0,00');
t('texto com ponto e vírgula, aspas ou quebra vai entre aspas',Planilha.celula('a;b')==='"a;b"'&&Planilha.celula('diz "oi"')==='"diz ""oi"""'&&Planilha.celula('a\nb')==='"a\nb"');
t('texto que começaria fórmula ganha apóstrofo',Planilha.celula('=SOMA(A1)')==="'=SOMA(A1)"&&Planilha.celula('+55')==="'+55"&&Planilha.celula('-x')==="'-x"&&Planilha.celula('@a')==="'@a");
t('vazio e nulo',Planilha.celula(null)===''&&Planilha.celula(undefined)===''&&Planilha.celula(NaN)==='');
{const c=Planilha.csv([['Tipo','Valor'],['Gasto',-12.3],['Feira; sábado',8]]);
  t('csv começa com a marca de UTF-8 e usa CRLF',c.charCodeAt(0)===0xFEFF&&c.endsWith('\r\n')&&c.split('\r\n').length===4);
  t('csv separa com ponto e vírgula',c.includes('Tipo;Valor\r\nGasto;-12,30\r\n"Feira; sábado";8,00'),c)}
{const m=Planilha.matriz([{grupo:'Mercado',mes:'2026-01',valor:1000},{grupo:'Mercado',mes:'2026-12',valor:500},{grupo:'Lazer',mes:'2026-03',valor:4000},{grupo:'Lazer',mes:'2025-03',valor:999},{grupo:'',mes:'2026-02',valor:1}],2026);
  t('matriz soma por grupo e mês do ano, maiores primeiro',m.length===3&&m[0].grupo==='Lazer'&&m[0].meses[2]===4000&&m[0].total===4000&&m[1].grupo==='Mercado'&&m[1].meses[0]===1000&&m[1].meses[11]===500&&m[1].total===1500,m);
  t('matriz ignora outro ano e dá nome ao grupo vazio',m[2].grupo==='Sem nome'&&m[2].total===1)}
console.log(ok+' verificações passaram, '+falhou+' falharam');process.exit(falhou?1:0);
