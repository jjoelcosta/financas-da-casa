/* Rodar: node testes/versao.test.js — a versão tem de ser a mesma no app.js (VERSAO), no sw.js (CACHE) e nos endereços do index.html (?v=) */
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..'),ler=f=>fs.readFileSync(path.join(R,f),'utf8');let ok=0,f=0;
const eq=(n,a,b)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{f++;console.log('FALHOU',n,JSON.stringify(a),'esperado',JSON.stringify(b))}};
const v=(ler('app.js').match(/VERSAO='(\d+)'/)||[])[1],c=(ler('sw.js').match(/CACHE='financas-v(\d+)'/)||[])[1],idx=ler('index.html');
eq('sw.js CACHE = VERSAO',c,v);
const locais=[...idx.matchAll(/<script src="([^":]+)"|<link rel="stylesheet" href="([^":]+)"/g)].map(m=>m[1]||m[2]);
eq('index.html: todo script e estilo do app com ?v=VERSAO',locais.filter(u=>!u.endsWith('?v='+v)),[]);
eq('index.html: os do app estão lá',locais.length>=12,true);
console.log('\n'+ok+' verificações passaram, '+f+' falharam');process.exit(f?1:0);
