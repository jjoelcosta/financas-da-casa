/* Finanças da casa: contas da previsão de caixa e a planilha (CSV) do relatório do ano.
   Só funções puras: recebem números e devolvem números ou texto; quem junta os dados do app é extras.js.
   Valores sempre em centavos. Funciona no navegador (globais Previsao e Planilha) e no Node (testes/previsao.test.js). */
(function(root){'use strict';
const R=n=>{n=Math.round(Number(n));return isFinite(n)?n:0};
/* saldo de hoje e uma linha por mês ({mes,entradas,contas,faturas,outros,variavel}): devolve cada mês com o saldo no fim dele,
   em dois cenários: só o que já é conhecido (saldo) e descontando também a média do dia a dia (saldoMedia) */
function projetar(saldo,linhas){let a=R(saldo),b=R(saldo);
  const out=(linhas||[]).map(l=>{const e=R(l.entradas),s=R(l.contas)+R(l.faturas)+R(l.outros),v=Math.max(0,R(l.variavel));a+=e-s;b+=e-s-v;
    return Object.assign({},l,{entradas:e,saidas:s,variavel:v,resultado:e-s,resultadoMedia:e-s-v,saldo:a,saldoMedia:b})});
  const res=k=>{let neg=null,min=null;for(const x of out){if(neg==null&&x[k]<0)neg=x.mes;if(min==null||x[k]<min.valor)min={mes:x.mes,valor:x[k]}}return{negativo:neg,menor:min}};
  return{inicio:R(saldo),linhas:out,conhecido:res('saldo'),media:res('saldoMedia')}}
/* média dos primeiros n valores maiores que zero (meses sem lançamento não puxam a média para baixo) */
function media(vals,n){const v=(vals||[]).map(R).filter(x=>x>0).slice(0,n||3);return v.length?Math.round(v.reduce((x,y)=>x+y,0)/v.length):0}
/* ---------- planilha ---------- */
/* número vira "1234,56" (o Excel em português entende); texto que começa com = + - @ ganha um apóstrofo para não virar fórmula */
function celula(v){if(v==null)return'';if(typeof v==='number')return isFinite(v)?v.toFixed(2).replace('.',','):'';
  let s=String(v).replace(/\r\n?/g,'\n');if(/^[=+\-@\t]/.test(s))s="'"+s;return /[";\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
/* arquivo que o Excel, o Numbers e o Google Planilhas abrem: ponto e vírgula entre as colunas e marca de UTF-8 no começo (acentos) */
function csv(linhas){return'\ufeff'+(linhas||[]).map(l=>(l||[]).map(celula).join(';')).join('\r\n')+'\r\n'}
/* linhas (grupo, mes "aaaa-mm", centavos) viram uma tabela grupo x 12 meses do ano, com total; maiores primeiro */
function matriz(itens,ano){const g=Object.create(null);for(const x of itens||[]){if(!x||!x.mes||String(x.mes).slice(0,4)!==String(ano))continue;const i=Number(String(x.mes).slice(5))-1;if(!(i>=0&&i<12))continue;
    const k=x.grupo||'Sem nome',o=g[k]||(g[k]={grupo:k,meses:Array(12).fill(0),total:0});o.meses[i]+=R(x.valor);o.total+=R(x.valor)}
  return Object.values(g).sort((a,b)=>b.total-a.total||a.grupo.localeCompare(b.grupo,'pt-BR'))}
const api={Previsao:{projetar,media},Planilha:{celula,csv,matriz}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else{root.Previsao=api.Previsao;root.Planilha=api.Planilha}
})(typeof self!=='undefined'?self:this);
