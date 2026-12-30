/* Finanças da casa: estatística por comércio (loja da nota ou descrição do gasto).
   Só funções puras; quem junta os dados do app é extras.js. Valores em centavos.
   Funciona no navegador (global Comercio) e no Node (testes/comercio.test.js). */
(function(root){'use strict';
const semAcento=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* palavras que não distinguem um comércio do outro: tipo de empresa e sobras de extrato */
const SOBRA=/\b(ltda|ltd|me|mei|epp|eireli|s\s?a|cia|comercio|com|de|do|da|dos|das|e)\b/g;
/* chave para agrupar: sem acento, sem prefixo de maquininha ("PAG*", "MP *", "IFD*"), sem data ou parcela no fim, sem tipo de empresa */
/* marcas cujo nome vem antes do "*" (não é prefixo de maquininha): "UBER *TRIP" e "UBER *EATS" são Uber, não "trip" */
const MARCA_ASTERISCO=/^\s*(uber|lyft|azul|gol|tam|meta)\s?\*.*$/;
function chave(nome){let n=semAcento(nome).replace(MARCA_ASTERISCO,'$1').replace(/^\s*[a-z]{2,4}\s?\*\s*/,'').replace(/\b\d{2}\/\d{2}(\/\d{2,4})?\b/g,' ').replace(/\bparc(ela)?\.?\s*\d{1,2}\s+de\s+\d{1,2}\b/g,' ').replace(/\b(parc(ela)?\.?\s*)?\d{1,2}\s?\/\s?\d{1,2}\b/g,' ')
    .replace(/[^a-z0-9 ]+/g,' ').replace(SOBRA,' ').replace(/\s+/g,' ').trim();
  return n.length>=2?n:semAcento(nome).replace(/[^a-z0-9]+/g,' ').trim()}
/* compras: [{nome,valor(centavos),data,mes,ref}]; apelidos: {chave: 'chave de destino'}; devolve um grupo por comércio, maiores primeiro */
function agrupar(compras,apelidos){const ap=apelidos||{},g={};let semNome=0,semNomeTotal=0;
  const destino=k=>{const vistos=new Set();while(ap[k]&&!vistos.has(k)){vistos.add(k);k=ap[k]}return k};
  for(const c of compras||[]){const nome=String(c&&c.nome||'').replace(/\s+/g,' ').trim(),k0=nome?chave(nome):'';
    if(!k0){semNome++;semNomeTotal+=Math.round(c&&c.valor||0);continue}
    const k=destino(k0),o=g[k]||(g[k]={chave:k,nomes:{},total:0,n:0,primeira:'',ultima:'',compras:[],chaves:new Set()});
    o.chaves.add(k0);o.nomes[nome]=(o.nomes[nome]||0)+1;o.total+=Math.round(c.valor||0);o.n++;o.compras.push(c);
    if(c.data){if(!o.primeira||c.data<o.primeira)o.primeira=c.data;if(c.data>o.ultima)o.ultima=c.data}}
  const lista=Object.values(g).map(o=>{/* v97: no empate de vezes, o nome escrito com maiúscula no começo vem antes ("Igreja", não "igreja") */
    const mai=s=>/^[A-ZÀ-Ý]/.test(s)?1:0,nomes=Object.keys(o.nomes).sort((a,b)=>o.nomes[b]-o.nomes[a]||mai(b)-mai(a)||a.length-b.length||a.localeCompare(b,'pt-BR'));
    return{chave:o.chave,nome:nomes[0],nomes,chaves:[...o.chaves].sort(),total:o.total,n:o.n,medio:o.n?Math.round(o.total/o.n):0,primeira:o.primeira,ultima:o.ultima,compras:o.compras}});
  lista.sort((a,b)=>b.total-a.total||a.nome.localeCompare(b.nome,'pt-BR'));
  return{lista,semNome,semNomeTotal}}
/* pares que parecem o mesmo lugar: uma chave é a outra com palavras a mais ("mercearia caique" e "caique"); nunca junta sozinho, só sugere.
   diferentes: ["a|b"] já recusados pela pessoa */
function sugestoes(lista,diferentes){const nao=new Set(diferentes||[]),out=[],par=(a,b)=>[a,b].sort().join('|');
  const pal=k=>k.split(' ').filter(w=>w.length>=3);
  for(let i=0;i<lista.length;i++)for(let j=i+1;j<lista.length;j++){const a=lista[i],b=lista[j],pa=pal(a.chave),pb=pal(b.chave);if(!pa.length||!pb.length)continue;
    const menor=pa.length<=pb.length?pa:pb,maior=menor===pa?pb:pa;
    /* todas as palavras da chave menor aparecem na maior, e a menor não é uma palavra genérica sozinha */
    if(menor.every(w=>maior.includes(w))&&!(menor.length===1&&GENERICA.has(menor[0]))&&!nao.has(par(a.chave,b.chave))){/* a: o nome mais curto (o geral), que fica como destino ao juntar */const[x,y]=menor===pa?[a,b]:[b,a];out.push({a:x.chave,b:y.chave,nomeA:x.nome,nomeB:y.nome,par:par(a.chave,b.chave)})}}
  return out.slice(0,5)}
const GENERICA=new Set(['mercado','supermercado','padaria','farmacia','drogaria','posto','restaurante','lanchonete','loja','feira','mercearia','acougue','bar','pizzaria','hortifruti','atacado','atacadao','shopping','gasolina','combustivel','uber','compra','compras','pagamento']);
/* mês a mês de um comércio: compras, gasto e valor médio; mais recente por último */
function mensal(compras){const m={};for(const c of compras||[]){const k=c.mes||(c.data||'').slice(0,7)||'';const o=m[k]||(m[k]={mes:k,n:0,total:0});o.n++;o.total+=Math.round(c.valor||0)}
  return Object.values(m).sort((a,b)=>a.mes.localeCompare(b.mes)).map(o=>Object.assign(o,{medio:o.n?Math.round(o.total/o.n):0}))}
const api={chave,agrupar,sugestoes,mensal};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Comercio=api;
})(typeof self!=='undefined'?self:this);
