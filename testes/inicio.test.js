// inicio.js: o que o anel da tela inicial compara
const I=require('../inicio.js'),a=require('assert');
a.deepEqual(I.conta({meta:280000,gastos:272197,entradas:1120000,saidas:577987}),{tipo:'meta',usado:272197,base:280000,p:97,resta:7803,falta:0});
a.equal(I.conta({meta:100000,gastos:130000,entradas:0,saidas:0}).resta,-30000);
/* v104: as contas que ainda vão sair no mês (falta) saem do que resta da meta */
a.deepEqual(I.conta({meta:100000,gastos:60000,entradas:0,saidas:0,falta:25000}),{tipo:'meta',usado:60000,base:100000,p:60,resta:15000,falta:25000});
a.deepEqual(I.conta({meta:0,gastos:1,entradas:1000,saidas:1500}),{tipo:'entradas',usado:1500,base:1000,p:150,resta:-500});
a.equal(I.conta({meta:0,gastos:100,entradas:0,saidas:100}),null);
a.equal(I.conta({meta:NaN,gastos:0,entradas:0,saidas:0}),null);
/* v90: valores escondidos sem lookbehind (iOS antes do 16.4): mesmo resultado da expressão antiga */
{const src=require('fs').readFileSync(require('path').join(__dirname,'..','inicio.js'),'utf8');a.ok(!/\(\?<[!=]/.test(src),'inicio.js sem lookbehind')}
a.deepEqual(I.valoresDe('A pagar 4.225,00 · faltam R$\u00a050,00'),[{i:8,t:'4.225,00'},{i:26,t:'R$\u00a050,00'}]);
a.deepEqual(I.valoresDe('5,00-6,00').map(x=>x.t),['5,00','6,00']);
a.deepEqual(I.valoresDe('1,234,56'),[]);
a.equal(I.semValores('Saldo -\u2060R$ 12,30 e x9,99'),'Saldo valor oculto e xvalor oculto');
a.equal(I.semValores('sem dinheiro'),'sem dinheiro');
console.log('inicio: ok');
