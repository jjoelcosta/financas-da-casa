/* Rodar: node testes/lancar.test.js — categoria sugerida pelo histórico (dados fictícios) */
const L=require('../lancar.js');let ok=0,f=0;const eq=(n,a,b)=>{if(a===b)ok++;else{f++;console.log('FALHOU',n,JSON.stringify(a),'esperado',JSON.stringify(b))}};
const C=['Mercado','Combustível','Lazer','Farmácia'],g=(categoria,valor,data,x)=>Object.assign({categoria,valor,data,quem:'Ana'},x||{});
const H=[g('Mercado',300,'2026-12-20'),g('Mercado',280,'2026-12-13'),g('Mercado',310,'2026-12-06'),g('Combustível',180,'2026-12-18'),g('Combustível',175,'2026-12-04'),g('Farmácia',40,'2026-12-10')];
const s=(q,h)=>L.sugerir(h||H,Object.assign({hoje:'2026-12-28',categorias:C,quem:'Ana'},q));
eq('sem valor: a mais lançada',s({}),'Mercado');eq('valor de combustível',s({valor:178}),'Combustível');eq('valor de mercado',s({valor:295}),'Mercado');eq('valor de farmácia',s({valor:42}),'Farmácia');
eq('menos de 5 gastos: não arrisca',s({},H.slice(0,4)),null);
eq('fora da lista de categorias não conta',s({valor:178,categorias:['Mercado']},H.concat([g('Mercado',290,'2026-12-01'),g('Mercado',290,'2026-12-02')])),'Mercado');
eq('mais de 180 dias não conta',s({},H.map(x=>Object.assign({},x,{data:'2026-01-10'}))),null);
eq('data futura não conta',s({},H.map(x=>Object.assign({},x,{data:'2027-01-10'}))),null);
eq('parcela 2 em diante não conta; a 1ª vale pelo total',s({valor:600},H.concat([g('Lazer',200,'2026-12-15',{parcela:1,parcelas:3}),g('Lazer',200,'2026-12-15',{parcela:2,parcelas:3})])),'Lazer');
eq('valor estranho no histórico não quebra',s({valor:178},H.concat([g('Lazer',0,'2026-12-20'),g('Lazer','x','2026-12-20'),{categoria:'Lazer'},null])),'Combustível');
eq('jeito de lançar sem aparelho: rápido',L.modo(),'rapido');
console.log('\n'+ok+' verificações passaram, '+f+' falharam');process.exit(f?1:0);
