/* Finanças da casa: descobre a categoria de uma compra pela loja e pelos itens da nota.
   Só funções puras e palavras escritas aqui: nada é enviado para fora. Quem junta os dados do app é extras.js.
   Funciona no navegador (global Categoria) e no Node (testes/categoria.test.js). */
(function(root){'use strict';
const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9%+]+/g,' ').replace(/\s+/g,' ').trim();
/* "Padaria e lanches" e "Restaurante e delivery" viraram três na versão 54: Padaria, Restaurante e iFood e lanches (delivery e lanche na rua).
   Quem ainda tem os nomes antigos recebe a sugestão neles (VIZINHAS) até separar em Ajustes */
const A={mer:'Mercado',fei:'Feira e hortifruti',aco:'Açougue e peixaria',beb:'Bebidas',lim:'Produtos de limpeza',pad:'Padaria',res:'Restaurante',ifo:'iFood e lanches',far:'Farmácia',sup:'Suplementos e vitaminas',
  bel:'Beleza e cuidados pessoais',bbe:'Bebê e infantil',pet:'Pets',com:'Combustível',ves:'Vestuário e calçados',joi:'Joias e acessórios',oti:'Ótica',con:'Material de construção',fer:'Ferramentas e jardim',
  cam:'Cama, mesa e banho',ute:'Utensílios e decoração',mov:'Móveis e eletrodomésticos',ele:'Eletrônicos',liv:'Livros e papelaria',bri:'Brinquedos',esp:'Artigos esportivos',pec:'Peças e acessórios do carro',
  onl:'Compras online',est:'Estacionamento e pedágio',laz:'Lazer',aca:'Academia e esportes',sau:'Saúde (consultas e exames)',fes:'Festas e eventos',lav:'Lavanderia e costura',via:'Viagens',
  sor:'Sorveteria e doces',bar:'Bares e happy hour',int:'Internet e TV',cel:'Celular e telefone',ene:'Energia elétrica',agu:'Água e esgoto',gas:'Gás de cozinha',alu:'Aluguel e condomínio',
  dia:'Diarista e serviços domésticos',tes:'Transporte escolar',mes:'Mesada',den:'Dentista',ter:'Terapia e psicólogo',vet:'Veterinário',ipv:'IPVA e licenciamento',seg:'Seguro do carro',mul:'Multas',
  doc:'Documentos e cartório',pas:'Passeios e parques',jog:'Jogos e apps'};
const PAD0='Padaria e lanches',RES0='Restaurante e delivery';
/* categorias de compra que entraram na versão 46 (na ordem em que aparecem na lista) */
const NOVAS=[A.fei,A.aco,A.beb,A.lim,A.sup,A.oti,A.bbe,A.bri,A.liv,A.con,A.fer,A.cam,A.ute,A.joi,A.esp,A.pec,A.lav,A.fes];
/* categorias do dia a dia que entraram na versão 54 (iFood e lanches vai logo depois da padaria; as outras antes de "Outros") */
const NOVAS54=[A.ifo,A.sor,A.bar,A.int,A.cel,A.ene,A.agu,A.gas,A.alu,A.dia,A.den,A.ter,A.vet,A.tes,A.mes,A.ipv,A.seg,A.mul,A.doc,A.pas,A.jog];
/* se a pessoa tirou a categoria da lista, a mais próxima que ela ainda tem */
const VIZINHAS={[A.fei]:[A.mer],[A.aco]:[A.mer],[A.beb]:[A.mer],[A.lim]:[A.mer,'Casa e manutenção'],[A.pad]:[PAD0,A.ifo,A.res,RES0,A.mer],[A.res]:[RES0,A.ifo,A.pad,PAD0],
  [A.ifo]:[RES0,PAD0,A.res,A.pad],[A.sor]:[A.pad,PAD0,A.ifo],[A.bar]:[A.res,RES0,A.laz],[A.int]:['Casa e manutenção','Assinaturas e streaming'],[A.cel]:[A.int,'Casa e manutenção'],
  [A.ene]:['Casa e manutenção'],[A.agu]:['Casa e manutenção'],[A.gas]:['Casa e manutenção'],[A.alu]:['Casa e manutenção'],[A.dia]:['Casa e manutenção'],[A.tes]:['Escola e material','Filhos','Transporte público'],
  [A.mes]:['Filhos'],[A.den]:[A.sau],[A.ter]:[A.sau],[A.vet]:[A.pet],[A.ipv]:['Impostos e taxas'],[A.seg]:['Seguros'],[A.mul]:['Impostos e taxas'],[A.doc]:['Impostos e taxas'],[A.pas]:[A.laz],
  [A.jog]:['Assinaturas e streaming',A.laz],
  'Dízimos e ofertas':['Doações e dízimo','Doações'],'Doações e dízimo':['Dízimos e ofertas','Doações'],'Doações':['Doações e dízimo','Dízimos e ofertas'],[A.sup]:[A.far],[A.bbe]:['Filhos',A.far],[A.oti]:[A.sau],
  [A.bri]:['Filhos','Presentes'],[A.liv]:['Escola e material'],[A.con]:['Casa e manutenção'],[A.fer]:['Casa e manutenção'],[A.cam]:['Casa e manutenção',A.mov],[A.ute]:['Casa e manutenção',A.mov],[A.mov]:['Casa e manutenção'],
  [A.joi]:[A.ves,'Presentes'],[A.esp]:[A.aca,A.ves],[A.pec]:['Manutenção do carro'],[A.fes]:[A.laz,'Presentes'],[A.lav]:[A.ves,'Casa e manutenção']};
/* nome da loja -> categoria. Vale a palavra que aparece PRIMEIRO no nome (o tipo da loja vem no começo: "Supermercado Rio Claro",
   "Lanchonete das Flores", "Padaria Ipiranga"); empate na mesma posição: a mais comprida ("terapia capilar" > "terapia"); depois, a ordem da lista.
   Marcas com nome de palavra comum (Claro, Vivo, Tim, Oi, Sky, Net) só com o nome completo da empresa ou sozinhas */
const LOJAS=[[/\b(drogaria|drogarias|farmacia|farmacias|drogasil|droga|raia|panvel|farma|pague menos|farmaceutic\w*)\b/,A.far],
  [/\b(veterinari\w*|clinica vet\w*|hospital vet\w*)\b/,A.vet],
  [/\b(pet ?shop|petz|cobasi|petlove|agropet|racoes)\b/,A.pet],
  /* contas e serviços da casa (empresas de luz, água, gás, internet e celular) */
  [/\b(enel|neoenergia|cemig|copel|celesc|coelba|celpe|cosern|equatorial|energisa|cpfl|elektro|ceb|energia eletrica|conta de luz)\b/,A.ene],
  [/\b(caesb|sabesp|copasa|cedae|sanepar|embasa|compesa|cagece|saneago|casan|corsan|agua e esgoto|saneamento)\b/,A.agu],
  [/\b(ultragaz|liquigas|supergasbras|copagaz|nacional gas|consigaz|comgas|naturgy|gas de cozinha|botijao)\b/,A.gas],
  [/^(sky|net)$|\b(net virtua|claro net|net servicos|net combo|vivo fibra|oi fibra|tim live|sky (brasil|servicos|tv|pre|pos)|brisanet|internet|provedor|banda larga|fibra optica|tv por assinatura)\b/,A.int],
  [/^(vivo|claro|tim|oi)$|\b(vivo|claro|tim|oi) (s ?a|movel|celular|brasil|telecom|pos|controle|pre|easy|flex)\b|\b(recarga (de )?(celular|vivo|claro|tim|oi)|nextel|algar telecom|telefonica|telefonia|telecomunicac\w*)\b/,A.cel],
  [/\b(aluguel(?! de (carros?|veiculos?|roupas?|trajes?|brinquedos?|equipamentos?|maquinas?|festas?|mesas?|cadeiras?))|condominio|imobiliaria)\b/,A.alu],[/\b(diarista|faxina|faxineira|empregada domestica|passadeira)\b/,A.dia],
  [/\b(transporte escolar|van escolar|perua escolar)\b/,A.tes],[/\b(mesada)\b/,A.mes],
  [/\b(odonto\w*|dentista|ortodont\w*|clinica dentaria)\b/,A.den],[/\b(psicolog\w*|terapia|terapeuta|psiquiatr\w*|psicanalis\w*)\b/,A.ter],
  [/\b(detran|ipva|licenciamento)\b/,A.ipv],[/\b(multas? (de )?transito|infracao de transito|auto de infracao)\b/,A.mul],[/\b(cartorio|tabeliao|tabelionato|despachante)\b/,A.doc],
  [/\b(seguro auto|seguro do carro|seguro veicular)\b/,A.seg],
  [/\b(steam|playstation store|psn|xbox live|nintendo eshop|google play|riot games|epic games|garena|roblox)\b/,A.jog],
  [/\b(mercado ?livre|amazon|shopee|shein|aliexpress|magalu|magazine luiza|americanas|temu)\b/,A.onl],
  [/\b(hortifruti\w*|sacolao|verdurao|quitanda|frutaria|hortifruti|hortalicas|feira)\b/,A.fei],
  [/\b(acougue|casa de carnes?|carnes|frigorifico|peixaria|pescados|boutique de carnes?|avicola)\b/,A.aco],
  /* posto antes de mercado: "Auto Posto Extra" é posto, não o mercado Extra */
  [/\b(posto|postos|auto posto|combustive\w*|petrol\w*|derivados de petroleo|ipiranga|shell)\b/,A.com],
  [/\b(supermercados?|hipermercados?|mercado|mercadinho|minimercado|mercearia|atacad\w*|atacarejo|assai|carrefour|pao de acucar|big box|extra|dia brasil|emporio|supermerc\w*|cash carry|cencosud|sendas)\b/,A.mer],
  [/\b(auto ?pecas|autopecas|pneus|pneu|baterias|lubrificantes|som automotivo|auto center)\b/,A.pec],
  [/\b(otica|oticas|optica|oculos|chilli beans)\b/,A.oti],[/\b(joalheria|joias|semijoias|bijuterias?|relojoaria|vivara|pandora)\b/,A.joi],
  [/\b(suplementos?|nutricao esportiva|growth|integralmedica)\b/,A.sup],
  [/\b(material de construcao|materiais de construcao|materiais para construcao|construcao|construcoes|madeireira|leroy merlin|telhanorte|tintas|hidraulic\w*|eletricos?|ceramicas?)\b/,A.con],
  [/\b(ferragens|ferragista|ferramentas|jardinagem|garden|floricultura|flores|plantas|viveiro)\b/,A.fer],
  [/\b(livraria|papelaria|livros|saraiva|leitura|kalunga|editora)\b/,A.liv],[/\b(brinquedos?|ri happy|pbkids)\b/,A.bri],
  /* festa antes de bebê: "Buffet infantil" é festa */
  [/\b(festas?|buffet infantil|buffet (de|para) festas?|eventos)\b/,A.fes],
  [/\b(baby|bebe|enxovais?|infantil|kids)\b/,A.bbe],
  [/\b(calcados|sapataria|modas?|confeccoes|vestuario|roupas|boutique|renner|riachuelo|c&a|c a modas|marisa|zara|hering|havaianas|arezzo|jeans)\b/,A.ves],
  [/\b(centauro|decathlon|netshoes|artigos esportivos|esportivos?|sport|sports)\b/,A.esp],
  [/\b(boticario|natura|sephora|perfumaria|cosmeticos?|salao|barbearia|cabeleireir\w*|estetica|esmalteria|terapia capilar|terapeuta capilar)\b/,A.bel],
  [/\b(cama mesa|colchoes|tok stok|camicado|utilidades|decoracoes|decoracao|daiso|le biscuit)\b/,A.ute],
  [/\b(moveis|eletrodomesticos?|casas bahia|ponto frio|eletromoveis)\b/,A.mov],[/\b(eletronicos?|informatica|celulares|fast shop|kabum|samsung|iplace|tecnologia)\b/,A.ele],
  [/\b(sorveteria|sorvetes?|gelateria|acai|acaiteria|top aca\w*|doceria|chocolateria|cacau show|kopenhagen|brigaderia|bombonier\w*)\b/,A.sor],
  [/\b(padaria|panificadora|panific\w*|paes|confeitaria|cafeteria|cafe|cafes|bolos|boleria)\b/,A.pad],
  /* delivery e lanche na rua: depois da padaria ("Padaria e lanchonete" é padaria) e antes do restaurante ("Pizzaria delivery" é delivery) */
  [/\b(ifood|i food|rappi|aiqfome|uber ?eats|ze delivery|delivery|lanchonete|lanches|lanche|lancheria|salgados|salgadinhos?|salgaderia|salgado do|pastelaria|pastel|hamburgueria|hamburguer\w*|burger\w*|burguer\w*|mc ?donald\w*|mc ?lanche|hadco|dog d[aeo]s?|hot dogs|arcos dourados|bk brasil|burger king|subway|bobs|habibs|giraffas|spoleto|china in box|cachorro quente|hot dog|dogao|food ?truck|espetinho\w*|pamonharia|tapiocaria|creperia)\b/,A.ifo],
  [/\b(restaurantes?|pizzaria|pizzas?|churrascaria|grill|sushi|temakeria|bistro|refeicoes|gastronomia|marmitaria|galeteria|cantina|self service|rodizio|buffet|por quilo)\b/,A.res],
  [/\b(bar|bares|boteco|botequim|choperia|chopperia|pub)\b/,A.bar],
  [/\b(adega|bebidas|distribuidora de bebidas|cervejaria)\b/,A.beb],[/\b(estacionamentos?|parking|estapar|pedagio)\b/,A.est],[/\b(parque (aquatico|de diversoes|de diversao|tematico|nacional|ecologico|estadual)|zoologico|aquario|museu|thermas|termas|beto carrero|hopi hari|beach park)\b/,A.pas],[/\b(cinema|cinemark|cinepolis|teatro|ingressos?)\b/,A.laz],
  [/\b(lavanderia|costura|costureira|5 a sec)\b/,A.lav],[/\b(hotel|hoteis|pousada|hospedagem|operadora de turismo|agencia de viage\w*|turismo)\b/,A.via],
  [/\b(produtos de limpeza|limpeza)\b/,A.lim]];
/* nome do item -> categoria; as mais específicas primeiro */
const ITENS=[[/\b(gasolina|etanol|diesel|gnv|gas natural veicular|alcool hidratado)\b/,A.com],
  [/\b(whey|creatina|bcaa|hipercalorico|pre treino|termogenico|albumina|glutamina|colageno|multivitaminico|omega 3|vitamina [a-e]|vit [a-e]\d*)\b/,A.sup],
  [/\b(racao|petisco|sache (gato|cao|caes)|areia (higienica|sanitaria|gato|p gato)|pedigree|whiskas|golden|premier|antipulgas|coleira|caes|p caes|p gatos?|bravecto|nexgard)\b/,A.pet],
  [/\b(\d+ ?mg|\d+ ?mcg|dipirona|novalgina|paracetamol|tylenol|ibuprofeno|dorflex|neosaldina|amoxicilina|azitromicina|losartana|omeprazol|loratadina|dexametasona|nimesulida|buscopan|sertralina|comprimidos?|compr|cprs?|caps|capsulas?|xarope|pomada|colirio|gotas|soro fisiologico|soro nasal|antigripal|benegrip|antialergico|antibiotico|curativo|band aid|gaze|esparadrapo|termometro|seringa|teste (gravidez|covid)|preservativo|generico)\b/,A.far],
  /* ingrediente, corte e utensílio com nome de salgado ou de bolo: antes da padaria, que pegaria "pastel", "coxinha", "bolo" */
  [/\b(coxinhas? (da |de )?asa|asinhas?|meio da asa)\b/,A.aco],
  [/\b(massa (p |para |de )?(pastel|pizza|lasanha|torta|empada|bolo)|disco (de )?pizza|mistura (p |para )?bolo|fermento)\b/,A.mer],
  [/\bforma de bolo\b/,A.ute],
  [/\b(fraldas?|mamadeira|chupeta|lenco umed\w*|lencos umed\w*|formula infantil|aptamil|nan|ninho fases|mucilon|papinha|pampers|huggies|pom pom|body bebe|carrinho bebe)\b/,A.bbe],
  [/\b(x ?(salada|burguer|burger|bacon|tudo|egg|frango)|hamburguer artesanal|combo (lanche|burger|burguer|hamburguer|x|big|mc\w*|whopper|nuggets|frango|duplo|kids|dog|hot dog|\d+)|dog (simples|duplo|completo|especial|prensado)|sanduiche|milk ?shake|sundae|sun (choco|morango|caramelo)\w*|mc ?flurry|mc ?oferta|mcfritas|big mac|mc ?chicken|mc ?nuggets|nuggets|mcoferta|whopper|batata frita (p|m|g|grande|media)|cachorro quente|hot dog|pastel(?! (de forno|cong\w*|congelado))|taxa de entrega)\b/,A.ifo],
  [/\b(prato feito|prato executivo|prato do dia|prato (kids|infantil|individual)|pf|marmit\w*|marmitex|rodizio|self service|refeicao|refeicoes|porcao|couvert|taxa de servico|chopp?|buffet|sushi|temaki|yakisoba|executivo|almoco|jantar|petit gateau|espetinho|espeto(?! ?(de )?(madeira|bambu|inox|metal|aco))|parmegiana|(frango|carne|picanha|file|bife|calabresa|lombo|peixe|tilapia|alcatra|maminha|fraldinha) na chapa|frango a passarinho|pizza (g|m|gd|grande|media|broto|gigante))\b/,A.res],
  [/\b(acai|sorvete casquinha|casquinha|picole|pudim|brigadeiros?|trufas?|bolo de pote|gelato)\b/,A.sor],
  [/\b(coxinha|pao de queijo|croissant|cafe (expresso|espresso|coado|com leite)|cafezinho|cappuccino|capuccino|empada|esfiha|esfirra|misto quente|salgado|quibe|kibe|enroladinho|sonho|bolo|torta|pao frances|pao|paes|baguete|rosca|broa|biscoito de queijo)\b/,A.pad],
  [/\b(gin|vodka|vodca|whisky|cachaca|licor|tequila|espumante|vinho|cerveja|cerv|heineken|brahma|skol|budweiser|amstel|spaten|corona|refrig\w*|coca cola|coca|guarana|pepsi|fanta|sprite|energetico|red bull|monster|suco|agua (min\w*|c gas|s gas|mineral|de coco)|isotonico|gatorade|cha gelado|gelo)\b/,A.beb],
  [/\b(detergente|det liq|sabao|lava roupas?|lava loucas?|amaciante|amac|agua sanit\w*|candida|desinf\w*|alvejante|multiuso|limpador|limpa (vidros?|pisos?)|esponja|bombril|la de aco|saco (de )?lixo|sacos? p lixo|inseticida|vassoura|rodo|pano de (chao|prato)|flanela|veja|ype|omo|ariel|vanish|downy|comfort|papel toalha|lustra moveis|cera)\b/,A.lim],
  [/\b(shampoo|sh|condicionador|cond|sabonete|sab|creme dental|crem dent|escova (dental|de dentes|dent)|fio dental|enxaguante|desodorante|desod|antitransp\w*|perfume|colonia|batom|esmalte|base liq\w*|rimel|mascara capilar|hidratante|protetor solar|absorvente|papel hig\w*|algodao|hastes? flex\w*|cotonete|barbeador|gilette|gillette|creme (p )?(pentear|facial|corporal)|tintura|coloracao|acetona|maquiagem|serum|sabon)\b/,A.bel],
  [/\b(picanha|alcatra|contra ?file|file mignon|maminha|fraldinha|patinho|coxao|acem|musculo|costela|cupim|carne|bife|moida|frango|peito (de )?frango|sobrecoxa|coxa|asa|linguica|lombo|pernil|suin\w*|bovin\w*|tilapia|salmao|sardinha fresca|camarao|peixe|merluza|cacao posta|bacalhau|figado|calabresa)\b/,A.aco],
  [/\b(bananas?|maca|macas|laranjas?|tangerina|limao|mamao|manga|abacaxi|melancia|melao|uvas?|morangos?|abacate|goiaba|pera|kiwi|maracuja|tomates?|cebolas?|batatas?( doce| inglesa| lavada)?|cenouras?|alface|couve|brocolis|repolho|pepino|pimentao|abobrinha|abobora|beterraba|chuchu|berinjela|mandioca|aipim|inhame|alho|cheiro verde|coentro|salsinha|rucula|espinafre|quiabo|jilo|gengibre|ovos?|hortela)\b/,A.fei],
  [/\b(camisas?|camisetas?|blusas?|calcas?|bermudas?|shorts?|vestidos?|saias?|jaquetas?|casacos?|moletom|cuecas?|calcinhas?|sutias?|meias?|pijamas?|tenis|sapatos?|sandalias?|chinelos?|botas?|sapatilhas?|cintos?|bones?|biquinis?|sungas?|jeans|legging|polo|regata|cropped)\b/,A.ves],
  [/\b(cimento|argamassa|tijolos?|areia (media|fina|lavada)|brita|rejunte|piso|porcelanato|azulejo|tinta (acrilica|latex|esmalte)|massa corrida|tubo pvc|cano|conexao|joelho|registro|torneira|disjuntor|fio \d|cabo flex\w*|tomada|interruptor|lampadas?|telhas?|cal|gesso|impermeabilizante|silicone|vedacao|vaso sanitario|chuveiro)\b/,A.con],
  [/\b(furadeira|parafusadeira|martelo|alicate|chave (de fenda|philips|phillips|inglesa)|parafusos?|buchas?|pregos?|trena|serra|broca|mangueira|adubo|terra vegetal|vaso (planta|p planta)|sementes?|fertilizante|escada)\b/,A.fer],
  [/\b(cadernos?|canetas?|lapis|borracha|apontador|mochila|estojo|cola (branca|bastao)|papel (a4|sulfite)|resma|livro|agenda|marca texto|cartolina|regua|tesoura escolar|gibi|revista)\b/,A.liv],
  [/\b(boneca|bonecos?|lego|quebra cabeca|hot wheels|brinquedos?|pelucia|massinha|jogo (de tabuleiro|infantil)|barbie|pista|patinete)\b/,A.bri],
  [/\b(celular|smartphone|iphone|notebook|fone|headphone|carregador|cabo (usb|hdmi|tipo c)|mouse|teclado|monitor|tablet|smart ?tv|tv \d+|pen ?drive|caixa de som|smartwatch|pelicula|capinha|hd externo|ssd|roteador|impressora|cartucho|console|playstation|xbox)\b/,A.ele],
  [/\b(geladeira|refrigerador|fogao|microondas|micro ondas|maquina de lavar|lavadora|air ?fryer|fritadeira|liquidificador|batedeira|cafeteira|ventilador|ar condicionado|aspirador|ferro de passar|sofa|mesa (de )?jantar|cadeiras?|guarda roupa|rack|estante|colchao|cama box|armario|comoda|purificador)\b/,A.mov],
  [/\b(toalhas?|lencol|lencois|edredom|cobertor|fronhas?|travesseiros?|colcha|manta|jogo de cama|cortina|tapete)\b/,A.cam],
  [/\b(balao|baloes|bexigas?|chapeu festa|vela aniversario|lembrancinha|descartave(l|is))\b/,A.fes],
  [/\b(panelas?|frigideira|pratos? (raso|fundo|ceramica)|copos?|talheres|garfos?|colheres|facas?|tacas?|potes?|garrafa termica|assadeira|forma de bolo|tabua|escorredor|quadro decor\w*|vela|porta retrato|organizador|cesto)\b/,A.ute],
  [/\b(pneus?|oleo (motor|\d+w\d+)|filtro (de )?(oleo|ar|combustivel)|bateria (automotiva|\d+ ?ah)|palheta|vela de ignicao|pastilhas? (de )?freio|aditivo|fluido (de )?freio|limpa parabrisa)\b/,A.pec],
  [/\b(armacao|lentes?( de contato)?|oculos)\b/,A.oti],[/\b(brincos?|colar|pulseiras?|aneis|anel|relogio|alianca|pingente|bolsa|carteira)\b/,A.joi],
  [/\b(halter\w*|bola (futebol|volei|basquete)|raquete|luva (boxe|academia)|colchonete|caneleira|chuteira|bicicleta|capacete|kimono)\b/,A.esp],
  [/\b(estacionamento|ticket estac\w*)\b/,A.est],
  [/\b(arroz|feijao|macarrao|mac|massa|molho|extrato (de )?tomate|leite|lte|iogurte|iog|queijo|mussarela|muc\w*|presunto|mortadela|salsicha|manteiga|margarina|requeijao|acucar|sal|oleo|azeite|vinagre|farinha|fuba|cafe|achocolatado|nescau|toddy|biscoito|bisc|bolacha|chocolate|bombom|cereal|aveia|granola|maionese|catchup|ketchup|mostarda|milho|ervilha|atum|sardinha|tempero|caldo|creme de leite|leite cond\w*|gelatina|sorvete|pipoca|amendoim|castanha|tapioca|polvilho|hamburguer|nuggets|lasanha|pizza|empanado|petit suisse|danone|bebida lactea|salgadinho|doritos|ruffles|fermento|trigo|coco ralado|goiabada|mel|sucrilhos|guardanapo|fosforo|carvao)\b/,A.mer]];
/* loja e itens do mesmo ramo: o nome da loja continua decidindo */
const RAMOS=[new Set([A.mer,A.fei,A.aco,A.beb,A.lim,A.pad,A.bel,A.pet,A.bbe,A.ute,A.ifo,A.res,A.sor,A.bar]),new Set([A.pet,A.vet]),new Set([A.far,A.bel,A.bbe,A.sup,A.oti]),
  new Set([A.con,A.fer,A.ute,A.mov,A.cam,A.lim]),new Set([A.ele,A.mov,A.onl]),new Set([A.ves,A.joi,A.esp,A.bel]),new Set([A.liv,A.bri,A.fes])];
const parecidas=(a,b)=>a===b||RAMOS.some(r=>r.has(a)&&r.has(b));
/* grupos que um supermercado vende: uma cesta com vários deles é compra de mercado */
const CESTA=new Set([A.mer,A.fei,A.aco,A.beb,A.lim,A.pad,A.bel,A.pet,A.bbe,A.ute]),COMIDA=new Set([A.mer,A.fei,A.aco,A.beb,A.pad]);
const APPS=/\b(ifood|i food|rappi|aiqfome|uber ?\*? ?eats|ze delivery)\b/;
/* {c: categoria, i: posição da palavra no nome, t: tamanho} ou null (a importação junta com as palavras do extrato pela mesma regra) */
const lojaPos=nome=>{const n=norm(nome);if(!n)return null;let m=null;
  for(const l of LOJAS){const r=l[0].exec(n);if(r&&(!m||r.index<m.i||(r.index===m.i&&r[0].length>m.t)))m={i:r.index,t:r[0].length,c:l[1]}}
  /* restaurante com entrega ("Pizzaria delivery") é delivery */
  if(m&&m.c===A.res&&/\bdelivery\b/.test(n))m.c=A.ifo;
  return m};
const daLoja=nome=>{const m=lojaPos(nome);return m?m.c:''};
const doItem=nome=>{const n=norm(nome);if(!n)return'';const x=ITENS.find(l=>l[0].test(n));return x?x[1]:''};
/* a categoria (ou a vizinha) que existe na lista da pessoa */
function naLista(cat,lista){const L=lista||[],ach=c=>L.find(x=>norm(x)===norm(c));let r=ach(cat);if(r)return r;for(const v of VIZINHAS[cat]||[])if((r=ach(v)))return r;return''}
/* {loja, itens:[{nome,total}], categorias:[lista da pessoa]} -> {cat, certeza:'alta'|'media', motivo, outras:[...]} ou null se não dá para saber */
function daNota(d){const itens=(d.itens||[]).filter(x=>x&&x.nome),loja=daLoja(d.loja),peso={},n={};let tot=0,rec=0,nRec=0;
  for(const x of itens){const p=Math.max(1,Math.round((Number(x.total)||0)*100)),c=doItem(x.nome);tot+=p;if(c){rec+=p;nRec++;peso[c]=(peso[c]||0)+p;n[c]=(n[c]||0)+1}}
  const ord=Object.keys(peso).sort((a,b)=>peso[b]-peso[a]||a.localeCompare(b)),parte=c=>rec?(peso[c]||0)/rec:0,cobre=tot?rec/tot:0,soma=s=>ord.filter(c=>s.has(c)).reduce((t,c)=>t+parte(c),0);
  let it='',forca=0;
  if(ord.length){it=ord[0];forca=parte(it);
    const saude=new Set([A.far,A.bel,A.bbe,A.sup]);
    if(parte(A.far)>=.3&&soma(saude)>=.8){it=A.far;forca=soma(saude)}
    else if(Math.max(parte(A.res),parte(A.ifo))>=.35&&parte(A.res)+parte(A.ifo)+parte(A.sor)+soma(COMIDA)>=.8){it=parte(A.ifo)>parte(A.res)?A.ifo:A.res;forca=parte(A.res)+parte(A.ifo)+parte(A.sor)+soma(COMIDA)}
    else if(parte(A.pad)>=.5&&soma(COMIDA)>=.8&&nRec<=8){it=A.pad;forca=soma(COMIDA)}
    else if(ord.length>1&&forca<.8&&soma(CESTA)>=.6&&soma(COMIDA)>=.2){it=A.mer;forca=soma(CESTA)}}
  const txtItens=nRec+' de '+itens.length+(itens.length===1?' item':' itens'),certoItens=it&&cobre>=.5&&forca>=.6;
  let cat='',certeza='media',motivo='';
  if(loja){cat=loja;certeza='alta';motivo='pelo nome da loja';
    /* posto que vendeu lanche; loja de tudo (online): valem os itens */
    /* comida na loja de conveniência do posto é lanche na rua */
    if(loja===A.com&&certoItens&&it!==A.com){cat=COMIDA.has(it)||it===A.res||it===A.ifo||it===A.sor?A.ifo:it;motivo='pelos itens ('+txtItens+')'}
    else if(loja===A.onl&&certoItens){cat=it;motivo='pelos itens ('+txtItens+')'}
    /* ração e petisco comprados na clínica veterinária são gasto do bicho (Pets), não consulta */
    else if(loja===A.vet&&certoItens&&it===A.pet){cat=A.pet;motivo='pelos itens ('+txtItens+')'}
    else if(certoItens&&it===loja)motivo='pela loja e pelos itens';
    /* mercado (nome que muitas lojas usam, como "Extra") cujos itens são de outro tipo, como gasolina: não escolhe sozinho, só sugere */
    /* itens de outro tipo que a loja (pet shop com veterinário que vendeu ração; mercado que vendeu gasolina): não escolhe sozinho, só sugere */
    else if(certoItens&&!parecidas(loja,it)){certeza='media';motivo='pelo nome da loja (os itens parecem '+it+')'}}
  else if(it){cat=it;certeza=certoItens?'alta':'media';motivo='pelos itens ('+txtItens+')'}
  if(!cat)return null;
  const L=d.categorias||[],c1=naLista(cat,L),outras=[];
  for(const c of [loja,it].concat(ord,VIZINHAS[cat]||[])){const r=c&&naLista(c,L);if(r&&r!==c1&&!outras.includes(r))outras.push(r)}
  if(!c1)return outras.length?{cat:outras[0],certeza:'media',motivo,outras:outras.slice(1,4)}:null;
  return{cat:c1,certeza,motivo,outras:outras.slice(0,3)}}
/* lista de categorias guardada antes da versão 46: entram as novas, antes de "Outros", sem repetir as que já existem */
function comNovas(lista){const L=(lista||[]).slice(),tem=new Set(L.map(norm)),add=NOVAS.filter(x=>!tem.has(norm(x))),i=L.findIndex(x=>norm(x)==='outros');
  L.splice(i<0?L.length:i,0,...add);return L}
/* lista guardada antes da versão 54: entram as do dia a dia, sem repetir. iFood e lanches logo depois da padaria (ou do restaurante);
   as outras antes de "Outros". Os nomes antigos (Padaria e lanches, Restaurante e delivery) ficam: separar mexe nos gastos e é feito em Ajustes */
function comNovas54(lista){const L=(lista||[]).slice(),tem=new Set(L.map(norm));
  /* com os nomes antigos, iFood e lanches só entra ao separar (Ajustes): antes disso, delivery e lanche continuam em Restaurante e delivery */
  const antigos=tem.has(norm(PAD0))||tem.has(norm(RES0));
  for(const x of NOVAS54){if(tem.has(norm(x))||(antigos&&x===A.ifo))continue;tem.add(norm(x));
    let i=-1;if(x===A.ifo){for(const k of[A.pad,PAD0,A.res,RES0]){const j=L.findIndex(z=>norm(z)===norm(k));if(j>=0){i=j+1;break}}}
    if(i<0){i=L.findIndex(z=>norm(z)==='outros');if(i<0)i=L.length}
    L.splice(i,0,x)}
  return L}
/* gasto que é delivery ou lanche na rua, pela descrição ou pelo nome da loja (para separar os antigos de Padaria e lanches e de Restaurante e delivery) */
const ehLanche=t=>APPS.test(norm(t))||daLoja(t)===A.ifo;
/* grupos da lista completa, para achar mais rápido */
const GRUPOS=[['Alimentação',/^(mercado|supermerc|feira|acougue|padaria|restaurante|ifood|lanche|sorveteria|bares|bebidas)/],['Saúde e cuidados',/^(farmacia|saude|plano de saude|dentista|terapia|suplemento|otica|beleza|academia)/],
  ['Casa',/^(casa|moveis|produtos de limpeza|material de constr|ferramentas|cama|utensilios|lavanderia|aluguel|condominio|energia|agua|gas|internet|celular|telefone|diarista)/],['Compras',/^(vestuario|joias|eletronicos|compras online|livros|brinquedos|artigos esport|presentes|festas)/],
  ['Transporte',/^(transporte(?! escolar)|uber|combust|manutencao do carro|pecas|estacionamento|ipva|seguro do carro|multas)/],['Família e estudo',/^(filhos|bebe|pets|veterinario|faculdade|cursos|escola|transporte escolar|mesada)/],['Lazer e viagens',/^(lazer|passeios|jogos|viagens|ferias|assinaturas)/],
  ['Contas, impostos e doações',/^(seguros|impostos|documentos|dividas|tarifas|doacoes|dizimo|ofertas)/]];
function agrupar(lista){const g=GRUPOS.map(x=>({nome:x[0],itens:[]})),resto=[];for(const c of lista||[]){const i=GRUPOS.findIndex(x=>x[1].test(norm(c)));(i<0?resto:g[i].itens).push(c)}
  return g.concat({nome:'Outras',itens:resto}).filter(x=>x.itens.length)}
const api={NOVAS,NOVAS54,daLoja,lojaPos,doItem,naLista,daNota,comNovas,comNovas54,ehLanche,agrupar,PAD0,RES0,A};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Categoria=api;
})(typeof self!=='undefined'?self:this);
