/* node testes/comercio.test.js */
const C=require('../comercio.js');
let ok=0,falhou=0;const t=(n,c,d)=>{if(c)ok++;else{falhou++;console.log('FALHA',n,d===undefined?'':JSON.stringify(d))}};
t('acento, maiúscula e tipo de empresa não mudam a chave',C.chave('Caíque')==='caique'&&C.chave('CAIQUE LTDA')==='caique'&&C.chave('Caique Comércio de Alimentos ME')==='caique alimentos',[C.chave('CAIQUE LTDA'),C.chave('Caique Comércio de Alimentos ME')]);
t('prefixo de maquininha sai',C.chave('PAG*Caique')==='caique'&&C.chave('MP *Padaria Sol')==='padaria sol'&&C.chave('IFD*Pizza Boa')==='pizza boa',[C.chave('PAG*Caique'),C.chave('MP *Padaria Sol')]);
t('data e parcela no fim saem',C.chave('Mercado Bom 12/12')==='mercado bom'&&C.chave('Loja X 02/06')==='loja x'&&C.chave('Loja X parc 2/6')==='loja x',[C.chave('Mercado Bom 12/12'),C.chave('Loja X parc 2/6')]);
t('nome só com palavras descartadas não fica vazio',C.chave('Da Sa')!==''&&C.chave('E')!=='' ,[C.chave('Da Sa'),C.chave('E')]);
t('nomes diferentes continuam diferentes',C.chave('Padaria Sol')!==C.chave('Padaria Lua'));
{const r=C.agrupar([{nome:'Caíque',valor:2620,data:'2026-12-21',mes:'2026-12'},{nome:'CAIQUE LTDA',valor:1000,data:'2026-11-05',mes:'2026-11'},{nome:'Caíque',valor:500,data:'2026-12-02',mes:'2026-12'},{nome:'Posto Sul',valor:20000,data:'2026-12-10',mes:'2026-12'},{nome:'',valor:700,data:'2026-12-01',mes:'2026-12'},{nome:'  ',valor:300}]);
  t('agrupa pelo mesmo comércio e soma',r.lista.length===2&&r.lista[0].nome==='Posto Sul'&&r.lista[1].total===4120&&r.lista[1].n===3&&r.lista[1].medio===1373,r.lista.map(x=>[x.nome,x.total,x.n,x.medio]));
  t('o nome mostrado é o mais usado',r.lista[1].nome==='Caíque'&&r.lista[1].nomes.length===2,r.lista[1].nomes);
  t('primeira e última compra',r.lista[1].primeira==='2026-11-05'&&r.lista[1].ultima==='2026-12-21');
  t('gasto sem nome fica de fora, contado à parte',r.semNome===2&&r.semNomeTotal===1000,[r.semNome,r.semNomeTotal]);
  const m=C.mensal(r.lista[1].compras);t('mês a mês com compras, gasto e médio',m.length===2&&m[0].mes==='2026-11'&&m[0].total===1000&&m[1].n===2&&m[1].total===3120&&m[1].medio===1560,m)}
{const L=[{nome:'Mercearia Caique',valor:100,data:'2026-12-01'},{nome:'Caíque',valor:200,data:'2026-12-02'},{nome:'Padaria Sol',valor:300,data:'2026-12-03'},{nome:'Padaria',valor:50,data:'2026-12-04'},{nome:'Posto Sul',valor:10,data:'2026-12-05'}];
  const r=C.agrupar(L),s=C.sugestoes(r.lista);
  t('sugere juntar quando um nome contém o outro',s.length===1&&s[0].par==='caique|mercearia caique',s);
  t('o nome mais curto é o destino',s[0].a==='caique'&&s[0].b==='mercearia caique'&&s[0].nomeA==='Caíque',s);
  t('palavra genérica sozinha não gera sugestão (Padaria x Padaria Sol)',!s.some(x=>x.par.includes('padaria')));
  t('par já recusado não volta',C.sugestoes(r.lista,['caique|mercearia caique']).length===0);
  const j=C.agrupar(L,{'mercearia caique':'caique'});
  t('com o apelido, os dois viram um só',j.lista.length===4&&j.lista.find(x=>x.chave==='caique').total===300&&j.lista.find(x=>x.chave==='caique').n===2&&j.lista.find(x=>x.chave==='caique').chaves.length===2,j.lista.map(x=>[x.chave,x.total]));
  t('depois de juntar não sugere de novo',C.sugestoes(j.lista).length===0)}
{const r=C.agrupar([{nome:'A Loja',valor:1},{nome:'B Loja',valor:1}],{'a loja':'b loja','b loja':'a loja'});t('apelidos em círculo não travam',r.lista.length>=1)}
t('listas vazias',C.agrupar([]).lista.length===0&&C.agrupar(null).semNome===0&&C.mensal([]).length===0&&C.sugestoes([]).length===0);
/* v53: marca antes do "*" não é prefixo de maquininha */
{const r=['UBER *TRIP','UBER *EATS','Uber','PAG*PADARIA ZE'].map(C.chave);t('UBER *TRIP é Uber; PAG* continua prefixo',r.join('|')==='uber|uber|uber|padaria ze',r)}

/* v95: o importador grava as parcelas seguintes como "LOJA Parcela 4 de 10": é a mesma loja; "7 de Setembro" no nome continua */
{const r=['MAGAZINE LUIZA 03/10','MAGAZINE LUIZA Parcela 4 de 10','Magazine Luiza parc. 5 de 10','Loja 7 de Setembro'].map(C.chave);t('"Parcela N de M" sai da chave',r[0]==='magazine luiza'&&r[1]===r[0]&&r[2]===r[0]&&r[3]==='loja 7 setembro',r)}

console.log(ok+' verificações passaram, '+falhou+' falharam');process.exit(falhou?1:0);
