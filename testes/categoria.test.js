/* Rodar: node testes/categoria.test.js  (dados fictícios) */
const C=require('../categoria.js');let ok=0,f=0;const eq=(n,a,b)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{f++;console.log('FALHOU',n,JSON.stringify(a),'esperado',JSON.stringify(b))}};
const base=['Mercado','Padaria e lanches','Restaurante e delivery','Farmácia','Saúde (consultas e exames)','Escola e material','Combustível','Manutenção do carro','Vestuário e calçados','Beleza e cuidados pessoais','Casa e manutenção','Móveis e eletrodomésticos','Eletrônicos','Compras online','Filhos','Pets','Presentes','Lazer','Outros'];
const L=C.comNovas(base),I=(...a)=>a.map(x=>({nome:x[0],total:x[1]})),q=(loja,itens,l)=>C.daNota({loja,itens,categorias:l||L}),cat=(...a)=>{const r=q(...a);return r&&r.cat},cc=(...a)=>{const r=q(...a);return r&&[r.cat,r.certeza]};
/* loja */
for(const[n,c]of[['DROGARIA TESTE LTDA','Farmácia'],['RAIA DROGASIL S/A','Farmácia'],['SUPERMERCADO EXEMPLO LTDA','Mercado'],['ATACADAO S.A.','Mercado'],['PANIFICADORA PÃO BOM ME','Padaria e lanches'],['LANCHONETE DO ZÉ','Padaria e lanches'],['RESTAURANTE BOA MESA','Restaurante e delivery'],
  ['AUTO POSTO CENTRAL','Combustível'],['AUTO PEÇAS CENTRAL','Peças e acessórios do carro'],['HORTIFRUTI VERDE','Feira e hortifruti'],['CASA DE CARNES BOI','Açougue e peixaria'],['ÓTICA VISÃO','Ótica'],['PET SHOP AU','Pets'],['LIVRARIA LER','Livros e papelaria'],['TINTAS COR','Material de construção'],['CALÇADOS PÉ','Vestuário e calçados'],['JOALHERIA OURO','Joias e acessórios']])
  eq('loja '+n,cc(n,I(['ITEM 1',10])),[c,'alta']);
/* itens, sem loja conhecida */
eq('cesta',cc('COMERCIAL XYZ LTDA',I(['ARROZ T1 5KG',25],['DETERGENTE YPE',3],['BANANA PRATA KG',6],['CERVEJA LATA',30],['PICANHA KG',60])),['Mercado','alta']);
eq('remédio',cc('XYZ LTDA',I(['DIPIRONA 500MG C/10',8],['SHAMPOO 200ML',15])),['Farmácia','alta']);
eq('lanche',cc('XYZ',I(['X-SALADA',18],['COCA COLA LATA',6])),['Restaurante e delivery','alta']);
eq('padaria',cat('XYZ',I(['PAO FRANCES KG',8],['COXINHA',7],['SUCO LARANJA',6])),'Padaria e lanches');
eq('só hortifruti',cat('XYZ',I(['TOMATE KG',8],['ALFACE UN',3],['BANANA KG',5])),'Feira e hortifruti');
eq('só carne',cat('XYZ',I(['PICANHA BOV KG',90],['LINGUICA TOSCANA',20])),'Açougue e peixaria');
eq('gasolina',cc('XYZ',I(['GASOLINA COMUM',150])),['Combustível','alta']);
eq('roupa',cat('XYZ',I(['CAMISETA BASICA M',40],['MEIA SOQUETE',10])),'Vestuário e calçados');
eq('obra',cat('XYZ',I(['CIMENTO CP2 50KG',40],['TUBO PVC 25MM',12])),'Material de construção');
eq('toalha',cat('XYZ',I(['TOALHA BANHO',40])),'Cama, mesa e banho');
/* posto e loja de tudo: valem os itens */
eq('conveniência',cat('AUTO POSTO CENTRAL',I(['COXINHA',9],['COCA COLA 350ML',7])),'Padaria e lanches');
eq('posto com gasolina',cat('AUTO POSTO CENTRAL',I(['GASOLINA ADITIVADA',200])),'Combustível');
eq('online',cat('AMAZON SERVICOS',I(['FONE BLUETOOTH',99])),'Eletrônicos');eq('online sem pista',cat('AMAZON SERVICOS',I(['ZZZ 123',99])),'Compras online');
eq('supermercado que só vendeu carne continua mercado',cat('SUPERMERCADO X',I(['PICANHA',90])),'Mercado');
/* não inventa */
eq('nada reconhecido',q('XYZ LTDA',I(['ZZZ 123',10])),null);eq('sem nada',q('',[]),null);
eq('pouca pista: só sugere',cc('XYZ',I(['ARROZ',5],['ZZZ',50],['YYY',40])),['Mercado','media']);
/* categoria que a pessoa tirou: cai na vizinha */
eq('vizinha',cat('HORTIFRUTI VERDE',[],base),'Mercado');eq('vizinha 2',cat('AUTO PECAS X',[],base),'Manutenção do carro');eq('sem vizinha',q('HOTEL X',[],base),null);
eq('outras não repete',(()=>{const r=q('DROGARIA X',I(['FRALDA P',50],['SHAMPOO',10]));return r.outras.includes('Farmácia')||new Set(r.outras).size!==r.outras.length||r.outras.length>3})(),false);
/* lista antiga ganha as novas uma vez, antes de Outros */
eq('novas antes de Outros',[L[L.length-1],L.length],['Outros',base.length+C.NOVAS.length]);eq('sem repetir',C.comNovas(L),L);eq('mesmo nome sem acento',C.comNovas(['otica']).filter(x=>/[oó]tica/i.test(x)).length,1);
eq('sem Outros vai para o fim',C.comNovas(['Mercado'])[0],'Mercado');
/* grupos: ninguém some nem repete */
{const g=C.agrupar(L.concat('Minha categoria')),t=g.flatMap(x=>x.itens);eq('grupos completos',[t.length,new Set(t).size,g[g.length-1].nome,g[g.length-1].itens],[L.length+1,L.length+1,'Outras',['Outros','Minha categoria']])}
/* palavras que não podem confundir */
for(const[n,c]of[['PAPEL HIGIENICO','Beleza e cuidados pessoais'],['SACO DE LIXO 50L','Produtos de limpeza'],['LEITE CONDENSADO','Mercado'],['AREIA GATO 4KG','Pets'],['AREIA MEDIA M3','Material de construção'],['VELA ANIVERSARIO','Festas e eventos'],['CADEIRA','Móveis e eletrodomésticos'],['ZYX','']])eq('item '+n,C.doItem(n),c);
console.log('\n'+ok+' verificações passaram, '+f+' falharam');process.exit(f?1:0);
