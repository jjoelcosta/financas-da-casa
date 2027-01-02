/* Rodar: node testes/categoria.test.js  (dados fictícios) */
const C=require('../categoria.js');let ok=0,f=0;const eq=(n,a,b)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{f++;console.log('FALHOU',n,JSON.stringify(a),'esperado',JSON.stringify(b))}};
const base=['Mercado','Padaria e lanches','Restaurante e delivery','Farmácia','Saúde (consultas e exames)','Escola e material','Combustível','Manutenção do carro','Vestuário e calçados','Beleza e cuidados pessoais','Casa e manutenção','Móveis e eletrodomésticos','Eletrônicos','Compras online','Filhos','Pets','Presentes','Lazer','Outros'];
/* lista como o app monta: guardada com os nomes antigos + as da versão 46 + as da versão 54 */
const L=C.comNovas54(C.comNovas(base)),I=(...a)=>a.map(x=>({nome:x[0],total:x[1]})),q=(loja,itens,l)=>C.daNota({loja,itens,categorias:l||L}),cat=(...a)=>{const r=q(...a);return r&&r.cat},cc=(...a)=>{const r=q(...a);return r&&[r.cat,r.certeza]};
/* loja */
for(const[n,c]of[['DROGARIA TESTE LTDA','Farmácia'],['RAIA DROGASIL S/A','Farmácia'],['SUPERMERCADO EXEMPLO LTDA','Mercado'],['ATACADAO S.A.','Mercado'],['PANIFICADORA PÃO BOM ME','Padaria e lanches'],['LANCHONETE DO ZÉ','Restaurante e delivery'],['RESTAURANTE BOA MESA','Restaurante e delivery'],
  ['AUTO POSTO CENTRAL','Combustível'],['AUTO PEÇAS CENTRAL','Peças e acessórios do carro'],['HORTIFRUTI VERDE','Feira e hortifruti'],['CASA DE CARNES BOI','Açougue e peixaria'],['ÓTICA VISÃO','Ótica'],['PET SHOP AU','Pets'],['LIVRARIA LER','Livros e papelaria'],['TINTAS COR','Material de construção'],['CALÇADOS PÉ','Vestuário e calçados'],['JOALHERIA OURO','Joias e acessórios']])
  eq('loja '+n,cc(n,I(['ITEM 1',10])),[c,'alta']);
/* itens, sem loja conhecida */
eq('cesta',cc('COMERCIAL XYZ LTDA',I(['ARROZ T1 5KG',25],['DETERGENTE YPE',3],['BANANA PRATA KG',6],['CERVEJA LATA',30],['PICANHA KG',60])),['Mercado','alta']);
eq('remédio',cc('XYZ LTDA',I(['DIPIRONA 500MG C/10',8],['SHAMPOO 200ML',15])),['Farmácia','alta']);
eq('lanche (lista antiga, antes de separar: o nome antigo)',cc('XYZ',I(['X-SALADA',18],['COCA COLA LATA',6])),['Restaurante e delivery','alta']);
eq('padaria',cat('XYZ',I(['PAO FRANCES KG',8],['COXINHA',7],['SUCO LARANJA',6])),'Padaria e lanches');
eq('só hortifruti',cat('XYZ',I(['TOMATE KG',8],['ALFACE UN',3],['BANANA KG',5])),'Feira e hortifruti');
eq('só carne',cat('XYZ',I(['PICANHA BOV KG',90],['LINGUICA TOSCANA',20])),'Açougue e peixaria');
eq('gasolina',cc('XYZ',I(['GASOLINA COMUM',150])),['Combustível','alta']);
eq('roupa',cat('XYZ',I(['CAMISETA BASICA M',40],['MEIA SOQUETE',10])),'Vestuário e calçados');
eq('obra',cat('XYZ',I(['CIMENTO CP2 50KG',40],['TUBO PVC 25MM',12])),'Material de construção');
eq('toalha',cat('XYZ',I(['TOALHA BANHO',40])),'Cama, mesa e banho');
/* posto e loja de tudo: valem os itens */
eq('conveniência',cat('AUTO POSTO CENTRAL',I(['COXINHA',9],['COCA COLA 350ML',7])),'Restaurante e delivery');eq('conveniência (separado)',cat('AUTO POSTO CENTRAL',I(['COXINHA',9],['COCA COLA 350ML',7]),['Padaria','iFood e lanches','Restaurante','Combustível']),'iFood e lanches');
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
eq('novas antes de Outros',[L[L.length-1],L.length],['Outros',base.length+C.NOVAS.length+C.NOVAS54.length-1]);eq('sem repetir',C.comNovas(L),L);eq('mesmo nome sem acento',C.comNovas(['otica']).filter(x=>/[oó]tica/i.test(x)).length,1);
eq('sem Outros vai para o fim',C.comNovas(['Mercado'])[0],'Mercado');
/* grupos: ninguém some nem repete */
{const g=C.agrupar(L.concat('Minha categoria')),t=g.flatMap(x=>x.itens);eq('grupos completos',[t.length,new Set(t).size,g[g.length-1].nome,g[g.length-1].itens],[L.length+1,L.length+1,'Outras',['Outros','Minha categoria']])}
/* palavras que não podem confundir */
for(const[n,c]of[['PAPEL HIGIENICO','Beleza e cuidados pessoais'],['SACO DE LIXO 50L','Produtos de limpeza'],['LEITE CONDENSADO','Mercado'],['AREIA GATO 4KG','Pets'],['AREIA MEDIA M3','Material de construção'],['VELA ANIVERSARIO','Festas e eventos'],['CADEIRA','Móveis e eletrodomésticos'],['ZYX','']])eq('item '+n,C.doItem(n),c);
/* versão 54: categorias do dia a dia */
{const L2=C.comNovas54(C.comNovas(base));
 eq('v54: com os nomes antigos, iFood e lanches só entra ao separar',L2.includes('iFood e lanches'),false);
 eq('v54: lista nova recebe iFood logo depois de Padaria',(l=>l.slice(l.indexOf('Padaria'),l.indexOf('Padaria')+2))(C.comNovas54(['Mercado','Padaria','Restaurante','Outros'])),['Padaria','iFood e lanches']);
 eq('v54: entram antes de Outros e sem repetir',[L2[L2.length-1],L2.filter(x=>x==='Internet residencial').length,C.comNovas54(L2).length===L2.length],['Outros',1,true]);
 eq('v54: todas as novas na lista (menos iFood, antes de separar)',C.NOVAS54.every(x=>x==='iFood e lanches'||L2.includes(x)),true);
 const N=['Mercado','Padaria','iFood e lanches','Restaurante','Sorveteria e doces','Bares e happy hour','Pets','Veterinário','Combustível','Outros'];
 for(const[n,c]of[['PANIFICADORA PÃO BOM ME','Padaria'],['LANCHONETE DO ZÉ','iFood e lanches'],['IFOOD *PIZZARIA X','iFood e lanches'],['RESTAURANTE BOA MESA','Restaurante'],['SORVETERIA GELO','Sorveteria e doces'],['BAR DO ZE','Bares e happy hour'],['CLINICA VETERINARIA AU','Veterinário'],['PET SHOP AU','Pets']])
   eq('v54 loja '+n,cat(n,I(['ITEM 1',10]),N),c);
 eq('v54: padaria pelos itens',cat('XYZ',I(['PAO FRANCES KG',8],['COXINHA',7],['SUCO LARANJA',6]),N),'Padaria');
 eq('v54: açaí pelos itens',cat('XYZ',I(['ACAI 500ML',22]),N),'Sorveteria e doces');
 eq('v54: prato feito é restaurante',cat('XYZ',I(['PRATO FEITO',25],['SUCO',8]),N),'Restaurante');
 eq('v54: lista antiga recebe o nome antigo',[cat('PANIFICADORA X',I(['A',1]),base),cat('LANCHONETE X',I(['A',1]),base),cat('RESTAURANTE X',I(['A',1]),base)],['Padaria e lanches','Restaurante e delivery','Restaurante e delivery']);
 eq('v54: contas da casa pelo nome da empresa',['ENEL DISTRIBUICAO','CAESB','ULTRAGAZ','VIVO FIBRA','TIM S A','CONDOMINIO RES X','DETRAN DF','ODONTO SORRISO','CARTORIO 1 OFICIO','STEAM GAMES','PARQUE AQUATICO X'].map(C.daLoja),
   ['Energia elétrica','Água e esgoto','Gás de cozinha','Internet residencial','Celular (pós-pago)','Aluguel e condomínio','IPVA e licenciamento','Dentista','Documentos e cartório','Jogos e apps','Passeios e parques']);
 eq('v54: sem a categoria nova, a vizinha',[C.naLista('Internet residencial',['Casa e manutenção']),C.naLista('Veterinário',['Pets']),C.naLista('Dentista',['Saúde (consultas e exames)'])],['Casa e manutenção','Pets','Saúde (consultas e exames)']);
 eq('v54: é lanche',['IFOOD *X','LANCHONETE DO ZE','HAMBURGUERIA Y','PADARIA PAO BOM','RESTAURANTE BOA MESA','PIX QRS PADARIA DO ZE'].map(C.ehLanche),[true,true,true,false,false,false]);
 const G=C.agrupar(C.comNovas54(C.comNovas(base)).concat(['iFood e lanches'])),gr=n=>(G.find(g=>g.itens.includes(n))||{}).nome;
 eq('v54: grupos',['iFood e lanches','Internet residencial','Transporte escolar','Veterinário','Multas','Dentista','Jogos e apps','Documentos e cartório'].map(gr),['Alimentação','Casa','Família e estudo','Família e estudo','Transporte','Saúde e cuidados','Lazer e viagens','Contas, impostos e doações']);}

/* revisão fria da v54: o tipo da loja vem no começo do nome; palavra solta no meio não decide */
for(const[n,c]of[['Supermercado Rio Claro','Mercado'],['Auto Posto Rio Claro','Combustível'],['Bar Tim Tim','Bares e happy hour'],['Pizzaria Claro de Lua','Restaurante'],['Operadora de Turismo CVC','Viagens'],
  ['Sky Burger','iFood e lanches'],['Restaurante Sky','Restaurante'],['Minimercado Condominio Solar','Mercado'],['Localiza Aluguel de Carros',''],['Supermercado Equatorial','Mercado'],['Terapia Capilar','Beleza e cuidados pessoais'],
  ['Auto Posto Feira de Santana','Combustível'],['Pastel de feira','iFood e lanches'],['Lanchonete das Flores','iFood e lanches'],['Restaurante e Buffet Sabor','Restaurante'],['Buffet por quilo','Restaurante'],['Buffet Infantil Alegria','Festas e eventos'],
  ['Padaria Ipiranga','Padaria'],['Supermercado Petrolina','Mercado'],['MAGAZINE PARQUE DAS NACOES',''],['CINEMARK PARQUE SHOPPING','Lazer'],['PET SHOP E VETERINARIA AMIGO','Pets'],['PIZZARIA DELIVERY','iFood e lanches'],
  ['DROGARIA SP DELIVERY','Farmácia'],['CLARO S A','Celular (pós-pago)'],['VIVO','Celular (pós-pago)'],['SKY BRASIL SERVICOS','TV a cabo'],['AUTO POSTO EXTRA','Combustível']])
  eq('frio54 loja '+n,C.daLoja(n),c);
{const N=['Mercado','Padaria','iFood e lanches','Restaurante','Pets','Veterinário','Celular (pós-pago)','Utensílios e decoração','Produtos de limpeza','Outros'];
 eq('frio54: combo de mercado não é lanche',cat('SUPERMERCADO X',I(['COMBO SHAMPOO+COND',20],['KIT COMBO DETERGENTE',15],['ARROZ 5KG',25]),N),'Mercado');
 eq('frio54: combo de lanche é lanche',cat('XYZ',I(['COMBO BIG MAC',35],['COCA LATA',6]),N),'iFood e lanches');
 eq('frio54: prato raso não é restaurante',C.doItem('PRATO RASO CERAMICA'),'Utensílios e decoração');
 eq('frio54: pastel congelado não é lanche',C.doItem('PASTEL DE FORNO CONG')!=='iFood e lanches',true);
 eq('frio54: ração na veterinária é Pets',cc('CLINICA VETERINARIA AU',I(['RACAO GOLDEN 15KG',120]),N),['Pets','alta']);eq('frio54: consulta na veterinária',cc('CLINICA VETERINARIA AU',I(['CONSULTA',150]),N),['Veterinário','alta']);
 eq('frio54: itens de outro ramo baixam a certeza',cc('SUPERMERCADO RIO CLARO',I(['GASOLINA COMUM',200]),N.concat(['Combustível'])),['Mercado','media']);
 eq('frio54: é lanche por app',['iFood Padaria Real','Ifood Auto Posto','UBER *EATS'].map(C.ehLanche),[true,true,true]);}

/* casos reais que passaram (dez/2026): nome com espaço, cachorro-quente, salgado, açaí, prato pronto */
for(const[n,c]of[['Mc Donalds','iFood e lanches'],['MC DONALDS','iFood e lanches'],['DOG DA IGREJINHA PATIO BRASIL LTDA','iFood e lanches'],['HOT DOG DO ZE','iFood e lanches'],['Salgado do Paraíba','iFood e lanches'],['PIX TRANSF TOP ACA','Sorveteria e doces'],['HADCO COMERCIO DE ALIMENTOS LTDA','iFood e lanches'],['DOG SHOP PET',''],['Dogs e Cats',''],['Banho e Tosa Dog',''],['Dr Joao Salgado','']])eq('real loja '+n,C.daLoja(n),c);
for(const[n,c]of[['COMBO DOG SIMPLES','iFood e lanches'],['FRANGO NA CHAPA','Restaurante'],['Cafezinho','Padaria'],['Sun Choco BL','iFood e lanches'],['PEITO DE FRANGO KG','Açougue e peixaria'],['PAO NA CHAPA','Padaria'],['FILE FRANGO EMPANADO SADIA','Açougue e peixaria'],['ESPETO DE MADEIRA',''],['Espetinho','Restaurante']])eq('real item '+n,C.doItem(n),c);

/* ---- v102: grupos de gasto ---- */
{const cats=['Mercado','Padaria','Restaurante','iFood e lanches','Bares e happy hour','Sorveteria e doces','Feira e hortifruti','Açougue e peixaria','Bebidas','Farmácia','Combustível','Seguro do carro','Seguros','Transporte público','Transporte escolar','Uber e apps de transporte','Bicicleta','Pets','Veterinário','Gás de cozinha','Casa e manutenção','Cursos','Outros','Compras online','Dízimos e ofertas','Doações','Academia e esportes','Assinaturas e streaming','Aluguel e condomínio'];
 const P=C.gruposPadrao(cats),de=n=>P.find(g=>g.nome===n).cats;
 eq('v102: são 14 grupos de partida',P.map(g=>g.nome),['Comida em casa','Comer fora','Casa','Carro','Transporte','Bicicleta','Saúde','Educação','Filhos','Pessoal','Pets','Lazer','Igreja e doações','Contas e obrigações']);
 eq('v102: padaria fica em Comida em casa, não em Comer fora',[de('Comida em casa'),de('Comer fora')],[['Mercado','Padaria','Feira e hortifruti','Açougue e peixaria','Bebidas'],['Restaurante','iFood e lanches','Bares e happy hour','Sorveteria e doces']]);
 eq('v102: carro, transporte e bicicleta separados; transporte escolar é dos filhos',[de('Carro'),de('Transporte'),de('Bicicleta'),de('Filhos')],[['Combustível','Seguro do carro'],['Transporte público','Uber e apps de transporte'],['Bicicleta'],['Transporte escolar']]);
 eq('v102: cada categoria em um grupo só',P.flatMap(g=>g.cats).length,new Set(P.flatMap(g=>g.cats)).size);
 eq('v102: o que não casa fica sem grupo',['Outros','Compras online','Mercado'].map(c=>C.grupoDaCategoria(c,P)),['Sem grupo','Sem grupo','Comida em casa']);
 eq('v102: nomes antigos de categoria',[C.grupoPadraoDe('Padaria e lanches'),C.grupoPadraoDe('Restaurante e delivery'),C.grupoPadraoDe('Doações e dízimo')],['Comida em casa','Comer fora','Igreja e doações']);
 /* grupos salvos pela pessoa */
 const salvos=[{nome:'Comer fora',cats:['Restaurante','Padaria']},{nome:'Comida em casa',cats:['Mercado','Padaria']},{nome:'Bike',cats:['Bicicleta']},{nome:'Sem grupo',cats:['Outros']},{nome:'comer FORA',cats:['Bebidas']}];
 const S1=C.gruposDe(salvos,cats,cats);
 eq('v102: grupos salvos valem; categoria repetida fica só no primeiro; nome repetido e "Sem grupo" são ignorados',S1,[{nome:'Comer fora',cats:['Restaurante','Padaria']},{nome:'Comida em casa',cats:['Mercado']},{nome:'Bike',cats:['Bicicleta']}]);
 eq('v102: categoria que a pessoa já viu e deixou de fora continua de fora',C.grupoDaCategoria('iFood e lanches',S1),'Sem grupo');
 const S2=C.gruposDe(salvos,['Mercado','Padaria','Restaurante','Bicicleta'],cats);
 eq('v102: categoria criada depois entra sozinha no grupo de partida, se ele existe',[C.grupoDaCategoria('iFood e lanches',S2),C.grupoDaCategoria('Feira e hortifruti',S2),C.grupoDaCategoria('Farmácia',S2)],['Comer fora','Comida em casa','Sem grupo']);
 eq('v102: sem grupos salvos, os de partida',C.gruposDe(undefined,undefined,['Mercado']).find(g=>g.nome==='Comida em casa').cats,['Mercado']);
 eq('v102: lixo nos grupos salvos não quebra',C.gruposDe([null,{nome:'  '},{nome:'A',cats:'x'},{nome:'B',cats:[1,'Mercado',null]}],[],['Mercado']),[{nome:'A',cats:[]},{nome:'B',cats:['Mercado']}]);
 /* contas fixas */
 const gc=(n,m)=>C.grupoDaConta(n,m||{},P);
 eq('v102: conta fixa vai pelo nome',['Aluguel','Energia Enel','Plano de saúde Unimed','Netflix','Escola do João','Parcela do carro','Empréstimo banco','Academia','Coisa qualquer'].map(n=>gc(n)),['Casa','Casa','Saúde','Lazer','Educação','Carro','Contas e obrigações','Pessoal','Sem grupo']);
 eq('v102: a escolha da pessoa para a conta vale mais que o nome',[gc('Aluguel',{aluguel:'Lazer'}),gc('ALUGUEL',{aluguel:'Lazer'}),gc('Aluguel',{aluguel:''}),gc('Aluguel',{aluguel:'Grupo apagado'})],['Lazer','Lazer','Sem grupo','Sem grupo']);
 eq('v102 revisão: nomes que casavam demais ficam sem grupo de partida',['Petisco','Peças íntimas','Mercado Livre','Agua mineral','Celular novo','Camada','Escola de samba','Casamento','Peças','Ofertas relâmpago','Medicina veterinária'].map(C.grupoPadraoDe),['','','','','','','','','','','Pets']);
 eq('v102 2ª revisão: nomes que a pessoa cria para a bicicleta, o carro, a comida e o resto',['Revisão da bicicleta','Conserto e revisão bicicleta','Peças da bike','Acessórios de bike','Bikes','E-bike','Gasolina','Mecânico','Pneus','Lanche da tarde','Café da manhã','Mercadinho','Delivery','Pizza','Doação','Igreja','Consultas','Exames','Veterinária','Petshop','Material escolar','Streaming','Passeio','Salão de beleza','Barbearia','Táxi','Imposto','Juros','Filho','Fraldas'].map(C.grupoPadraoDe),
   ['Bicicleta','Bicicleta','Bicicleta','Bicicleta','Bicicleta','Bicicleta','Carro','Carro','Carro','Comida em casa','Comida em casa','Comida em casa','Comer fora','Comer fora','Igreja e doações','Igreja e doações','Saúde','Saúde','Pets','Pets','Educação','Lazer','Lazer','Pessoal','Pessoal','Transporte','Contas e obrigações','Contas e obrigações','Filhos','Filhos']);
 /* grupo renomeado: as regras pelo nome continuam achando o grupo (a base fica guardada) */
 {const R=C.gruposDe(P.map(g=>g.nome==='Casa'?{nome:'Moradia',cats:g.cats,base:g.base}:g.nome==='Comer fora'?{nome:'Restaurantes e lanches',cats:g.cats,base:g.base}:g),cats,cats.concat('Luz','Pizzaria nova'));
  eq('v102 2ª revisão: grupo renomeado continua recebendo a conta fixa e a categoria nova pelo nome',[C.grupoDaConta('Aluguel',{},R),C.grupoDaConta('Internet',{},R),C.grupoDaCategoria('Luz',R),C.grupoDaCategoria('Pizzaria nova',R),C.grupoDeBase(R,'Casa').nome],['Moradia','Moradia','Moradia','Restaurantes e lanches','Moradia']);
  eq('v102 2ª revisão: grupo criado pela pessoa com o nome de um de fábrica apagado também vale',C.grupoDaConta('Aluguel',{},[{nome:'casa',cats:[]}]),'casa');}
 eq('v102 2ª revisão: conta fixa com nome de categoria, no plural ou de marca',['Dízimos e ofertas','Doações','Seguros','Impostos e taxas','Manutenção do carro','Multas','Casa e manutenção','Lazer','Cursos','Dízimos','Ofertas','Assinaturas','Aluguel do carro','Prestação do carro','Seguro veicular','Financiamento imobiliário','Parcela do apartamento','Parcela do celular','Academia de inglês','TV por assinatura','Igreja','Bradesco Saúde','Max','Deezer'].map(n=>gc(n)),
   ['Igreja e doações','Igreja e doações','Contas e obrigações','Contas e obrigações','Carro','Carro','Casa','Lazer','Educação','Igreja e doações','Igreja e doações','Lazer','Carro','Carro','Carro','Casa','Casa','Contas e obrigações','Educação','Casa','Igreja e doações','Saúde','Lazer','Lazer']);
 /* v103: internet, TV e celular em quatro categorias */
 eq('v103: as quatro categorias ficam no grupo Casa',['Internet residencial','TV a cabo','Celular (pós-pago)','Internet celular','Internet e TV','Celular e telefone'].map(C.grupoPadraoDe),['Casa','Casa','Casa','Casa','Casa','Casa']);
 eq('v103: "Celular novo" e "TV nova" continuam sem grupo de partida',['Celular novo','TV nova'].map(C.grupoPadraoDe),['','']);
 eq('v103: contas fixas com esses nomes vão para Casa',['Internet residencial','TV a cabo','Celular (pós-pago)','Celular pós-pago','Internet celular','TV'].map(n=>gc(n)),['Casa','Casa','Casa','Casa','Casa','Casa']);
 eq('v103 revisão: "TV" dentro de outro nome não puxa a conta para Casa',['Apple TV','Smart TV parcela','Parcela da TV','TV Escola','TV Box','TV por assinatura'].map(n=>gc(n)),['Lazer','Contas e obrigações','Contas e obrigações','Educação','Sem grupo','Casa']);
 eq('v103: lojas',['SKY','CLARO TV','NET','VIVO FIBRA','VIVO','PACOTE DE DADOS TIM','INTERNET MOVEL'].map(n=>C.daLoja(n)),['TV a cabo','TV a cabo','Internet residencial','Internet residencial','Celular (pós-pago)','Internet celular','Internet celular']);
 eq('v103: quem ainda tem os nomes de antes recebe a sugestão neles',[C.naLista('Internet residencial',['Internet e TV']),C.naLista('TV a cabo',['Internet e TV']),C.naLista('Celular (pós-pago)',['Celular e telefone']),C.naLista('Internet celular',['Celular e telefone']),C.naLista('Internet e TV',['Internet residencial'])],['Internet e TV','Internet e TV','Celular e telefone','Celular e telefone','Internet residencial']);
 eq('v103: as duas novas entram ao lado das de antes, uma vez só',[C.comNovas103(['Mercado','Internet e TV','Celular e telefone','Outros']),C.comNovas103(['Mercado','Outros']),C.comNovas103(C.comNovas103(['Internet residencial','Celular (pós-pago)'])).length],
   [['Mercado','Internet e TV','TV a cabo','Celular e telefone','Internet celular','Outros'],['Mercado','TV a cabo','Internet celular','Outros'],4]);
 /* v104: categoria que o nome da conta fixa indica */
 {const LF=C.comNovas103(C.comNovas54(C.comNovas(['Mercado','Faculdade','Cursos','Escola e material','Plano de saúde','Academia e esportes','Assinaturas e streaming','Dízimos e ofertas','Doações','Seguros','Impostos e taxas','Dívidas e empréstimos','Tarifas bancárias e juros','Pets','Bicicleta','Casa e manutenção','Outros']))),dc=n=>C.daConta(n,LF);
  eq('v104: contas da casa',['Energia','Luz','Conta de luz','Água','Gás','Internet','Internet residencial','TV a cabo','TV','Celular','Celular pós-pago','Internet celular','Internet do celular','Aluguel','Condomínio','Diarista'].map(dc),
    ['Energia elétrica','Energia elétrica','Energia elétrica','Água e esgoto','Gás de cozinha','Internet residencial','Internet residencial','TV a cabo','TV a cabo','Celular (pós-pago)','Celular (pós-pago)','Internet celular','Internet celular','Aluguel e condomínio','Aluguel e condomínio','Diarista e serviços domésticos']);
  eq('v104: outras contas',['Faculdade','Escola','Curso de inglês','Plano de saúde','Unimed','Academia','Netflix','Dízimo','IPVA','Seguro do carro','Seguro de vida','Empréstimo','Parcela do celular','Financiamento do carro','IPTU','Ração','Revisão da bicicleta','Aluguel do carro'].map(dc),
    ['Faculdade','Escola e material','Cursos','Plano de saúde','Plano de saúde','Academia e esportes','Assinaturas e streaming','Dízimos e ofertas','IPVA e licenciamento','Seguro do carro','Seguros','Dívidas e empréstimos','Dívidas e empréstimos','Dívidas e empréstimos','Impostos e taxas','Pets','Bicicleta','']);
  eq('v104 revisão: nomes como a pessoa escreve',['Gaz','Internet pós pago do celular','Internet pós-pago celular','Internet cel','Plano de internet','Aluguéis','Condomínios','Planos de saúde','Plano saúde','Wi-fi','wifi','Net Claro','Sky','Smartfit','Globo Play','Igreja','Consignado','Empregada','Babá','Cond','Águas','Seguro celular','Escola de natação','Luz Clara (babá)'].map(dc),
    ['Gás de cozinha','Internet celular','Internet celular','Internet celular','Internet residencial','Aluguel e condomínio','Aluguel e condomínio','Plano de saúde','Plano de saúde','Internet residencial','Internet residencial','Internet residencial','TV a cabo','Academia e esportes','Assinaturas e streaming','Dízimos e ofertas','Dívidas e empréstimos','Diarista e serviços domésticos','Diarista e serviços domésticos','Aluguel e condomínio','Água e esgoto','Seguros','Academia e esportes','Diarista e serviços domésticos']);
  eq('v104 2ª revisão: combo, ar-condicionado e academia',['Internet e celular','Combo internet tv celular','Internet fibra 500 pós','Internet do celular','Internet celular','Ar cond','Manutenção ar condicionado','Sky fit','Babá eletrônica','Carro gás'].map(dc),['Internet residencial','Internet residencial','Internet residencial','Internet celular','Internet celular','','','Academia e esportes','','']);
  eq('v104 revisão: o que não deve casar',['Gás do carro','Água mineral','Água de coco','Ofertas Mercado'].map(dc),['','','','Mercado']);
  eq('v104 revisão: categoria renomeada: a conta acompanha',[C.daConta('Energia',['Luz de casa','Casa e manutenção'],n=>n==='Energia elétrica'?'Luz de casa':''),C.daConta('Xis',['Ypsilon'],n=>n==='Xis'?'Ypsilon':'')],['Luz de casa','Ypsilon']);
  eq('v104: nome igual ao de uma categoria vale primeiro; sem pista, vazio; nomes parecidos não casam',[dc('Mercado'),dc('Doações'),dc('Xpto'),dc(''),dc('Gasolina'),dc('Luzia'),dc('Aguardente')],['Mercado','Doações','','','','','']);
  eq('v104: sem a categoria nova na lista, cai na vizinha que a pessoa tem',[C.daConta('Energia',['Casa e manutenção','Outros']),C.daConta('Internet celular',['Celular e telefone']),C.daConta('Energia',['Outros'])],['Casa e manutenção','Celular e telefone','']);}
 eq('v102 2ª revisão: nome de grupo sem letra nem número é ignorado nos salvos',C.gruposDe([{nome:'!!!',cats:['Mercado']},{nome:'A',cats:[]}],[],[]).map(g=>g.nome),['A']);
 eq('v102 revisão: nomes comuns que a pessoa cria entram no grupo certo',['Luz','IPTU','Lanchonete','Pizzaria','Bar','Hortifruti','Remédios','Roupas','Cinema','Viagem','Seguro','Multa','Pedágio','Ônibus','Ração','Creche','Empréstimo','Bike'].map(C.grupoPadraoDe),['Casa','Casa','Comer fora','Comer fora','Comer fora','Comida em casa','Saúde','Pessoal','Lazer','Lazer','Contas e obrigações','Carro','Carro','Transporte','Pets','Filhos','Contas e obrigações','Bicicleta']);
 eq('v102 revisão: categorias de fábrica nos grupos',['Gás de cozinha','Casa e manutenção','Cama, mesa e banho','Bebê e infantil','Peças e acessórios do carro','Celular (pós-pago)','Água e esgoto','Seguros','Seguro do carro','Pets','iFood e lanches'].map(C.grupoPadraoDe),['Casa','Casa','Casa','Filhos','Carro','Casa','Casa','Contas e obrigações','Carro','Pets','Comer fora']);
 eq('v102 revisão: contas fixas comuns',['Seguro Max','Amazon Prime','Smart Fit','Prestação da casa','Cartão Nubank','Revisão bicicleta','Ração do cachorro','Seguro auto Porto','Seguro de vida','Financiamento Caixa','Plano odontológico'].map(n=>gc(n)),['Contas e obrigações','Lazer','Pessoal','Casa','Contas e obrigações','Bicicleta','Pets','Carro','Contas e obrigações','Contas e obrigações','Saúde']);
 eq('v102: grupo apagado pela pessoa não recebe conta pelo nome',C.grupoDaConta('Aluguel',{},P.filter(g=>g.nome!=='Casa')),'Sem grupo');
}

console.log('\n'+ok+' verificações passaram, '+f+' falharam');process.exit(f?1:0);
