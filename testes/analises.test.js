// analises.js: a rosca junta o que não cabe em "Outras" sem perder nada do total
const A=require('../analises.js'),a=require('assert'),L=[['a',10],['b',50],['c',30],['d',5],['e',4],['f',1],['z',0]];
const f=A.fatias(L,3);a.deepEqual(f.map(x=>x[0]),['b','c','a','Outras 3']);a.equal(f.reduce((s,x)=>s+x[1],0),100);a.equal(f[3][2].resto,true);
a.equal(A.fatias(L.slice(0,4),3).length,4,'uma sobra só aparece com o próprio nome');a.deepEqual(A.fatias([],4),[]);
console.log('analises: ok');
