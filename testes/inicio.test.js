// inicio.js: o que o anel da tela inicial compara
const I=require('../inicio.js'),a=require('assert');
a.deepEqual(I.conta({meta:280000,gastos:272197,entradas:1120000,saidas:577987}),{tipo:'meta',usado:272197,base:280000,p:97,resta:7803});
a.equal(I.conta({meta:100000,gastos:130000,entradas:0,saidas:0}).resta,-30000);
a.deepEqual(I.conta({meta:0,gastos:1,entradas:1000,saidas:1500}),{tipo:'entradas',usado:1500,base:1000,p:150,resta:-500});
a.equal(I.conta({meta:0,gastos:100,entradas:0,saidas:100}),null);
a.equal(I.conta({meta:NaN,gastos:0,entradas:0,saidas:0}),null);
console.log('inicio: ok');
