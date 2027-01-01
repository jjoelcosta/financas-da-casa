/* node testes/nota.test.js : testes do nota.js, sem dependências */
const N = require('../nota.js');
let ok = 0, falhas = [];
function eq(nome, got, exp) {
  const a = JSON.stringify(got), b = JSON.stringify(exp);
  if (a === b) ok++; else { falhas.push(nome); console.log('FALHA', nome, '\n   veio    ', a, '\n   esperado', b); }
}
const linha = r => r.itens.map(i => [i.nome, i.qtd, i.un, i.unit, i.total]);

/* ---- números ---- */
eq('numero BR', [N.numero('1.234,56'), N.numero('27,50'), N.numero('1.00'), N.numero('0.356'), N.numero('R$ 5,90')], [1234.56, 27.5, 1, 0.356, 5.9]);

/* ---- chave e QR (chave fictícia, com CNPJ de exemplo e dígito verificador calculado) ---- */
const CH = '53230211222333000181650020002174981849639912';
const c = N.lerChave(CH);
eq('chave: campos', [c.uf, c.mes, c.cnpj, c.modelo, c.serie, c.numero, c.valida, c.nfce], ['DF', '2023-02', '11222333000181', '65', 2, 217498, true, true]);
eq('chave: dígito errado', N.lerChave(CH.slice(0, 43) + '4').valida, false);
eq('chave: tamanho errado', N.lerChave('123'), null);
const URL1 = 'https://ww1.receita.fazenda.df.gov.br/DecVisualizador/Nfce/qrcode?p=' + CH + '%7C2%7C1%7C1%7CBCFD251D49A2995E08F57036A9E8844E539B66B9';
eq('QR v2 codificado', [N.lerQr(URL1).chave, N.lerQr(URL1).url === URL1], [CH, true]);
eq('QR v2 com barras', N.lerQr('http://www.fazenda.df.gov.br/nfce/qrcode?p=' + CH + '|2|1|1|ABCDEF').chave, CH);
eq('QR v1 chNFe', N.lerQr('http://x.gov.br/nfce?chNFe=' + CH + '&nVersao=100&tpAmb=1').chave, CH);
eq('QR: só a chave com espaços', N.lerQr('5323 0211 2223 3300 0181 6500 2000 2174 9818 4963 9912').chave, CH);
eq('QR: texto qualquer', N.lerQr('https://exemplo.com/promo'), null);
/* nota em contingência: 35º número da chave é 9; o QR traz o dia e o valor total */
{ const dv = c43 => { let s = 0, p = 2; for (let i = 42; i >= 0; i--) { s += Number(c43[i]) * p; p = p === 9 ? 2 : p + 1; } const r = 11 - (s % 11); return r >= 10 ? 0 : r; };
  const base = CH.slice(0, 34) + '9' + CH.slice(35, 43), CH9 = base + dv(base);
  eq('chave normal: não é contingência', [N.lerChave(CH).tpEmis, N.lerChave(CH).contingencia], [Number(CH[34]), false]);
  eq('chave com 9 na posição 35: contingência', [N.lerChave(CH9).valida, N.lerChave(CH9).tpEmis, N.lerChave(CH9).contingencia], [true, 9, true]);
  const q = N.lerQr('http://www.fazenda.df.gov.br/nfce/qrcode?p=' + CH9 + '|2|1|07|45.90|6b2f4a7a2d3142675a6f6d6d6a4f5a31|1|ABCDEF0123');
  eq('QR em contingência traz o valor e o dia', [q.chave, q.contingencia, q.valor, q.data, !!q.url], [CH9, true, 45.9, q.mes + '-07', true]);
  const q2 = N.lerQr('http://www.fazenda.df.gov.br/nfce/qrcode?p=' + CH + '|2|1|1|ABCDEF');
  eq('QR normal não traz valor nem dia', [q2.contingencia, q2.valor, q2.data], [false, undefined, undefined]);
  const q3 = N.lerQr('http://www.fazenda.df.gov.br/nfce/qrcode?p=' + CH + '|2|1|40|abc|x|1|ABC');
  eq('campos estranhos no QR não viram valor nem data', [q3.valor, q3.data], [undefined, undefined]);
  eq('endereço da Fazenda: só gov.br', [N.enderecoFazenda('http://www.fazenda.df.gov.br/nfce/qrcode?p=1'), N.enderecoFazenda('https://exemplo.com/gov.br'), N.enderecoFazenda('javascript:alert(1)')], [true, false, false]); }

/* ---- página da Fazenda (formato real do visualizador do DF; produtos e valores fictícios) ---- */
const FAZ = `Data/Hora da Consulta: 21/12/2026 18:40:12

Visualizar NFC-e Detalhada  Imprimir Danfe

DOCUMENTO AUXILIAR DA NOTA FISCAL DE CONSUMIDOR ELETRÔNICA

CNPJ: 11.222.333/0001-81
QN 7 CONJUNTO 2, 10, , RIACHO FUNDO, BRASILIA, DF

MERCADO EXEMPLO LTDA

ARROZ TIPO 1 5KG (Cód: 7891000100103) Vl. Total
Qtde.: 1.00 UN: UN Vl. Unit.: 12,90 12,90
BANANA PRATA KG (Cód: 2045) Vl. Total
Qtde.: 0.850 UN: KG Vl. Unit.: 6,99 5,94
LEITE INTEGRAL 1L (Cód: 7896004000015) Vl. Total
Qtde.: 2.00 UN: UN Vl. Unit.: 3,68 7,36

Qtd. total de itens: 3
Valor a pagar R$: 26,20
Forma de pagamento: Valor pago R$:
Cartão de Débito 26,20
Informação dos Tributos Totais Incidentes (Lei Federal 12.741/2012) R$: 3,10

Chave de acesso:
5323 0211 2223 3300 0181 6500 2000 2174 9818 4963 9912

Informações gerais da Nota
EMISSÃO NORMAL
Número: 217498 Série: 2 Emissão: 21/12/2026 18:31:07 - Via Consumidor`;
const f = N.lerNotaTexto(FAZ);
eq('fazenda: formato', f.formato, 'fazenda');
eq('fazenda: itens', linha(f), [['ARROZ TIPO 1 5KG', 1, 'UN', 12.9, 12.9], ['BANANA PRATA KG', 0.85, 'KG', 6.99, 5.94], ['LEITE INTEGRAL 1L', 2, 'UN', 3.68, 7.36]]);
eq('fazenda: total, soma, avisos', [f.total, f.soma, f.avisos], [26.2, 26.2, []]);
eq('fazenda: loja, cnpj, data, chave', [f.loja, f.cnpj, f.data, f.chave], ['MERCADO EXEMPLO LTDA', '11222333000181', '2026-12-21', CH]);
eq('fazenda: EAN só quando válido', f.itens.map(i => [i.cod, i.ean || '']), [['7891000100103', '7891000100103'], ['2045', ''], ['7896004000015', '7896004000015']]);

/* a mesma página copiada do Safari costuma vir com quebras diferentes: tudo numa linha por item, ou cada campo numa linha */
const FAZ1 = `MERCADO EXEMPLO LTDA
ARROZ TIPO 1 5KG (Cód: 7891000100103) Qtde.: 1.00 UN: UN Vl. Unit.: 12,90 Vl. Total 12,90
BANANA PRATA KG (Cód: 2045) Qtde.: 0.850 UN: KG Vl. Unit.: 6,99 Vl. Total 5,94
Valor a pagar R$: 18,84`;
eq('fazenda: uma linha por item', [linha(N.lerNotaTexto(FAZ1)), N.lerNotaTexto(FAZ1).loja, N.lerNotaTexto(FAZ1).avisos],
  [[['ARROZ TIPO 1 5KG', 1, 'UN', 12.9, 12.9], ['BANANA PRATA KG', 0.85, 'KG', 6.99, 5.94]], 'MERCADO EXEMPLO LTDA', []]);
const FAZ2 = `MERCADO EXEMPLO LTDA

ARROZ TIPO 1 5KG
(Cód: 7891000100103)
Vl. Total
Qtde.: 1.00
UN: UN
Vl. Unit.: 12,90
12,90
LEITE INTEGRAL 1L
(Cód: 7896004000015)
Vl. Total
Qtde.: 2.00
UN: UN
Vl. Unit.: 3,68
7,36
Valor a pagar R$:
20,26`;
const f2 = N.lerNotaTexto(FAZ2);
eq('fazenda: um campo por linha', [linha(f2), f2.total, f2.loja, f2.avisos], [[['ARROZ TIPO 1 5KG', 1, 'UN', 12.9, 12.9], ['LEITE INTEGRAL 1L', 2, 'UN', 3.68, 7.36]], 20.26, 'MERCADO EXEMPLO LTDA', []]);

/* total que não bate: avisa */
const f3 = N.lerNotaTexto(FAZ.replace('Valor a pagar R$: 26,20', 'Valor a pagar R$: 30,00'));
eq('fazenda: soma diferente avisa', f3.avisos.length, 1);
/* desconto: soma dos itens = total + desconto, sem aviso */
const f4 = N.lerNotaTexto(FAZ.replace('Valor a pagar R$: 26,20', 'Valor total R$: 26,20\nDescontos R$: 1,20\nValor a pagar R$: 25,00'));
eq('fazenda: com desconto', [f4.total, f4.desconto, f4.avisos], [25, 1.2, []]);

/* ---- cupom impresso (formatos comuns de impressora fiscal; amostras montadas, não vieram de nota real) ---- */
const CUP = `MERCADO EXEMPLO LTDA
CNPJ: 11.222.333/0001-81
Documento Auxiliar da Nota Fiscal de Consumidor Eletronica
# CODIGO DESCRICAO QTD UN VL UNIT VL TOTAL
001 7891000100103 ARROZ TIPO 1 5KG 1 UN X 12,90 12,90
002 2045 BANANA PRATA KG 0,850 KG X 6,99 5,94
003 7896004000015 LEITE INTEGRAL 1L
2 UN x 3,68 7,36
QTD. TOTAL DE ITENS 3
VALOR TOTAL R$ 26,20
Cartao de Debito 26,20`;
const cu = N.lerNotaTexto(CUP);
eq('cupom: itens', [cu.formato, linha(cu)], ['cupom', [['ARROZ TIPO 1 5KG', 1, 'UN', 12.9, 12.9], ['BANANA PRATA KG', 0.85, 'KG', 6.99, 5.94], ['LEITE INTEGRAL 1L', 2, 'UN', 3.68, 7.36]]]);
eq('cupom: total e avisos', [cu.total, cu.avisos, cu.cnpj], [26.2, [], '11222333000181']);

/* ---- lista livre ---- */
const LIV = `pão francês 4,50
Queijo mussarela R$ 18,90
detergente 2,80
TOTAL 26,20`;
const li = N.lerNotaTexto(LIV);
eq('livre', [linha(li), li.total, li.avisos], [[['pão francês', 1, 'UN', 4.5, 4.5], ['Queijo mussarela', 1, 'UN', 18.9, 18.9], ['detergente', 1, 'UN', 2.8, 2.8]], 26.2, []]);
eq('cupom: código curto depois do número do item', linha(N.lerNotaTexto('004 111 UHT LEITE DESN 1L 1 UN X 4,10 4,10\n005 22 PAO FRANCES KG\n0,300 KG x 15,00 4,50')).map(x => x[0]), ['UHT LEITE DESN 1L', 'PAO FRANCES KG']);
/* tamanho no nome não é quantidade: só pede conferência quando há dois valores depois da unidade e a conta não fecha */
const conf = t => N.lerNotaTexto(t).itens.map(i => [i.nome, i.qtd, i.total, !!i.conferir]);
eq('lista livre com tamanho no nome não pede conferência', conf('ARROZ 5KG 12,90\nLEITE INTEGRAL 1L 7,36\nOLEO 900ML 8,49\nOVOS C/30 22,00\nSABAO PO 1,6KG 21,90'),
  [['ARROZ 5KG', 1, 12.9, false], ['LEITE INTEGRAL 1L', 1, 7.36, false], ['OLEO 900ML', 1, 8.49, false], ['OVOS C/30', 1, 22, false], ['SABAO PO 1,6KG', 1, 21.9, false]]);
eq('quantidade e unitário sem o X: lê quando a conta fecha', conf('ARROZ 2 UN 6,45 12,90'), [['ARROZ', 2, 12.9, false]]);
eq('quantidade e unitário que não fecham: entra pelo total e pede conferência', conf('ARROZ 2 UN 6,45 13,90'), [['ARROZ 2 UN 6,45', 1, 13.9, true]]);
eq('texto sem item', [N.lerNotaTexto('obrigado pela preferência').itens.length, N.lerNotaTexto('').avisos.length], [0, 1]);
eq('linhas de pagamento não viram item', N.lerNotaTexto('Dinheiro 50,00\nTroco 3,80\nPIX 10,00\nCartão de Crédito 39,40').itens.length, 0);

/* ---- produto padronizado ---- */
const P = n => N.padronizar(n).produto;
eq('leite: grafias diferentes, um produto só', ['LEITE INTEGRAL 1L', 'LEITE INT ITALAC 1LT', 'LTE UHT DESN PIRACANJUBA 1L', 'Leite Semidesnatado Zero Lactose 1 L', 'LEITE UHT INTEGRAL TP 1L'].map(P),
  ['Leite', 'Leite', 'Leite', 'Leite', 'Leite']);
eq('leite: derivados são outros produtos', ['LEITE EM PO NINHO 380G', 'LEITE PO INTEGRAL ITALAC 400G', 'LEITE INTEGRAL EM PO 800G', 'LEITE COND MOCA 395G', 'LEITE CONDENSADO ITALAC', 'CREME DE LEITE NESTLE 200G',
  'CR LEITE PIRACANJUBA', 'DOCE DE LEITE 400G', 'LEITE DE COCO SOCOCO 200ML', 'LEITE FERMENTADO YAKULT', 'LEITE DE SOJA ADES 1L'].map(P),
  ['Leite em pó', 'Leite em pó', 'Leite em pó', 'Leite condensado', 'Leite condensado', 'Creme de leite', 'Creme de leite', 'Doce de leite', 'Leite de coco', 'Leite fermentado', 'Bebida vegetal']);
eq('leite no meio do nome não vira Leite', ['CHOCOLATE AO LEITE LACTA 90G', 'PAO DE LEITE 300G', 'SABONETE LEITE DE AVEIA', 'BISC LEITE MABEL', 'CAFE COM LEITE 3 CORACOES', 'ACHOC PO NESCAU 400G'].map(P),
  ['Chocolate', 'Pão', 'Sabonete', 'Biscoito', 'Café', 'Achocolatado']);
eq('outros produtos', ['ARROZ TIPO 1 TIO JOAO 5KG', 'FEIJ CARIOCA KICALDO 1KG', 'ACUCAR CRISTAL 2KG', 'OLEO SOJA SOYA 900ML', 'MAC ESPAGUETE 500G', 'MIOJO GALINHA 85G', 'DETERG YPE NEUTRO 500ML',
  'SABAO PO OMO 1,6KG', 'LAVA ROUPAS LIQ OMO 3L', 'SABAO BARRA YPE', 'PAP HIG NEVE C/12', 'AGUA SANITARIA QBOA 2L', 'AGUA MIN CRYSTAL 1,5L', 'REFRIG COCA COLA 2L', 'QJO MUSS FAT KG',
  'MOLHO TOMATE POMAROLA 340G', 'TOMATE KG', 'BATATA PALHA 100G', 'BATATA INGLESA KG', 'SHAMPOO SEDA 325ML', 'COND SEDA 325ML', 'BANANA PRATA KG', 'OVOS BRANCOS C/12', 'FGO CONG COXA SOBRECOXA KG'].map(P),
  ['Arroz', 'Feijão', 'Açúcar', 'Óleo', 'Macarrão', 'Macarrão instantâneo', 'Detergente', 'Sabão em pó', 'Sabão líquido', 'Sabão em barra', 'Papel higiênico', 'Água sanitária', 'Água mineral', 'Refrigerante', 'Queijo',
   'Molho de tomate', 'Tomate', 'Batata palha', 'Batata', 'Shampoo', 'Condicionador', 'Banana', 'Ovos', 'Frangos e aves']);
eq('fora da lista: junta grafias iguais e avisa que não conhece', [N.padronizar('PILHA ALCALINA AA C/4'), N.padronizar('Pilha  Alcalina AA c/4').produto],
  [{ produto: 'Pilha alcalina aa', conhecido: false, certeza: 'baixa', tamanho: { valor: 4, base: 'un' } }, 'Pilha alcalina aa']);
eq('apelido do usuário vale antes da lista', [N.padronizar('PILHA ALCALINA AA C/4', { 'PILHA ALCALINA AA C 4': 'Pilha' }).produto, N.padronizar('LEITE INT 1L', { 'LEITE INT 1L': 'Leite integral' }).produto], ['Pilha', 'Leite integral']);
eq('tamanho da embalagem', ['ARROZ TIPO 1 5KG', 'LEITE INT 1LT', 'OLEO 900ML', 'CAFE 500 G', 'SUCO 12X200ML', 'SABAO PO 1,6KG', 'OVOS C/12', 'PAPEL HIG 16 UN', 'BANANA PRATA KG', 'OVOS DUZIA'].map(n => N.tamanho(n)),
  [{ valor: 5, base: 'kg' }, { valor: 1, base: 'L' }, { valor: 0.9, base: 'L' }, { valor: 0.5, base: 'kg' }, { valor: 2.4, base: 'L' }, { valor: 1.6, base: 'kg' }, { valor: 12, base: 'un' }, { valor: 16, base: 'un' }, null, { valor: 12, base: 'un' }]);

/* ---- quando perguntar "é o mesmo produto?" ---- */
eq('certeza', ['LEITE INT 1L', 'CAFE COM LEITE 3 CORACOES', 'UHT LEITE INTEGRAL 1L', 'PILHA AA'].map(n => N.padronizar(n).certeza), ['alta', 'alta', 'media', 'baixa']);
const duv = N.conferir([{ nome: 'LEITE INT 1L' }, { nome: 'UHT LEITE INTEGRAL 1L' }, { nome: 'UHT  LEITE integral 1L' }, { nome: 'PILHA DURACELL AA C/2' }, { nome: 'VELA ANIVERSARIO' }, { nome: 'GELO 5KG', produto: 'Gelo' }], {}, ['Pilha', 'Leite', 'Arroz']);
eq('conferir: só o incerto e o parecido, uma vez por grafia', duv, [
  { nome: 'UHT LEITE INTEGRAL 1L', produto: 'Leite', motivo: 'incerto', sugestoes: ['Leite'], outro: 'Uht leite integral' },
  { nome: 'PILHA DURACELL AA C/2', produto: 'Pilha duracell aa', motivo: 'parecido', sugestoes: ['Pilha'], outro: 'Pilha duracell aa' }]);
eq('conferir: depois de confirmado não pergunta de novo', N.conferir([{ nome: 'UHT LEITE INTEGRAL 1L' }, { nome: 'PILHA DURACELL AA C/2' }], { 'UHT LEITE INTEGRAL 1L': 'Leite', 'PILHA DURACELL AA C 2': 'Pilha' }, ['Pilha']), []);
eq('conferir: lista vazia', N.conferir(null), []);

/* ---- comparativo ---- */
const compras = [
  { data: '2026-12-01', loja: 'Mercado A', itens: [{ nome: 'LEITE INTEGRAL 1L', qtd: 2, un: 'UN', total: 7.36 }, { nome: 'ARROZ TIPO 1 5KG', qtd: 1, un: 'UN', total: 24.9 }, { nome: 'LEITE EM PO NINHO 380G', qtd: 1, un: 'UN', total: 18.9 }] },
  { data: '2026-12-10', loja: 'Mercado B', itens: [{ nome: 'LTE UHT INT PIRACANJUBA 1LT', qtd: 6, un: 'UN', total: 20.34 }, { nome: 'Banana prata', qtd: 1.2, un: 'KG', total: 7.19 }, { nome: 'ARROZ TIO JOAO 2KG', qtd: 1, un: 'UN', total: 11.5 }] },
  { data: '2026-12-21', loja: 'Mercado A', itens: [{ nome: 'LEITE DESN ITALAC 2L', qtd: 1, un: 'UN', total: 7.5 }, { nome: 'BANANA  PRATA KG', qtd: 0.85, un: 'KG', total: 5.94 }] },
];
const rp = N.resumoProdutos(compras);
eq('resumo: três leites viram um; pó fica separado', rp.map(p => [p.produto, p.base, p.vezes, p.qtd, p.gasto]),
  [['Arroz', 'kg', 2, 7, 36.4], ['Leite', 'L', 3, 10, 35.2], ['Leite em pó', 'kg', 1, 0.38, 18.9], ['Banana', 'kg', 2, 2.05, 13.13]]);
const leite = rp[1];
eq('resumo: leite por litro', [leite.menor.loja, leite.menor.unit, leite.maior.unit, leite.ultimo.unit, leite.unitMedio, leite.nomes.length], ['Mercado B', 3.39, 3.75, 3.75, 3.52, 3]);
const cm = N.compararMercados(compras);
eq('mercados: produtos em 2 lojas, maior diferença percentual primeiro', cm.map(p => [p.produto, p.base, p.pct]), [['Banana', 'kg', 16.6], ['Arroz', 'kg', 15.5], ['Leite', 'L', 10.6]]);
eq('mercados: leite compara por litro, embalagens diferentes', cm[2].lojas.map(l => [l.loja, l.unit, l.nome]), [['Mercado B', 3.39, 'LTE UHT INT PIRACANJUBA 1LT'], ['Mercado A', 3.75, 'LEITE DESN ITALAC 2L']]);
eq('mercados: arroz de 5 kg e de 2 kg por quilo', cm[1].lojas.map(l => [l.loja, l.unit]), [['Mercado A', 4.98], ['Mercado B', 5.75]]);
eq('produto definido à mão no item vale mais', N.resumoProdutos([{ data: '2026-12-01', loja: 'A', itens: [{ nome: 'LEITE INT 1L', produto: 'Leite integral', qtd: 1, un: 'UN', total: 4 }] }])[0].produto, 'Leite integral');
/* ---- ovos, carnes e consumo por mês ---- */
eq('ovos: tamanhos de cartela', ['OVOS BRANCOS C/30', 'OVOS VERMELHOS 30UN', 'OVOS CARTELA 30', 'BANDEJA C/ 30 OVOS', 'OVOS BDJ COM 20', 'OVO CAIPIRA C/10', 'OVOS BRANCOS'].map(n => [N.padronizar(n).produto, N.tamanho(n) && N.tamanho(n).valor]),
  [['Ovos', 30], ['Ovos', 30], ['Ovos', 30], ['Ovos', 30], ['Ovos', 20], ['Ovos', 10], ['Ovos', null]]);
eq('carnes separadas', ['CARNE SUINA PERNIL KG', 'BISTECA SUINA KG', 'LOMBO KG', 'BACON FATIADO 250G', 'ACEM BOVINO KG', 'CARNE MOIDA KG', 'PATINHO KG', 'FILE PEITO FRANGO KG', 'COXA SOBRECOXA KG'].map(P),
  ['Carne suína', 'Carne suína', 'Carne suína', 'Bacon', 'Carne bovina', 'Carne bovina', 'Carne bovina', 'Frangos e aves', 'Frangos e aves']);
const feira = [
  { data: '2026-11-05', loja: 'Mercado A', itens: [{ nome: 'OVOS BRANCOS C/30', qtd: 1, un: 'UN', total: 21 }, { nome: 'ACEM KG', qtd: 1.5, un: 'KG', total: 52.5 }] },
  { data: '2026-12-03', loja: 'Mercado A', itens: [{ nome: 'OVOS BRANCOS C/30', qtd: 2, un: 'UN', total: 45 }, { nome: 'PATINHO KG', qtd: 2, un: 'KG', total: 90 }, { nome: 'ALHO 200G', qtd: 3, un: 'UN', total: 18 }] },
  { data: '2026-12-18', loja: 'Mercado B', itens: [{ nome: 'OVOS VERMELHOS 30UN', qtd: 1, un: 'UN', total: 24 }, { nome: 'FILE PEITO FRANGO KG', qtd: 1.8, un: 'KG', total: 36 }, { nome: 'CEBOLA KG', qtd: 0.75, un: 'KG', total: 4.5 }] },
];
const rf = N.resumoProdutos(feira);
eq('resumo: quilos, unidades e embalagens', rf.map(p => [p.produto, p.qtd, p.base, p.embalagens, p.gasto, p.unitMedio]),
  [['Carne bovina', 3.5, 'kg', 0, 142.5, 40.71], ['Ovos', 120, 'un', 4, 90, 0.75], ['Frangos e aves', 1.8, 'kg', 0, 36, 20], ['Alho', 0.6, 'kg', 3, 18, 30], ['Cebola', 0.75, 'kg', 0, 4.5, 6]]);
const ov = N.consumoMensal(feira, null, 'ovos');
eq('ovos mês a mês, com variação e média', [ov.length, ov[0].produto, ov[0].meses, ov[0].total], [1, 'Ovos',
  [{ mes: '2026-11', qtd: 30, embalagens: 1, embPacotes: 1, gasto: 21, vezes: 1, unitMedio: 0.7, variacao: null }, { mes: '2026-12', qtd: 90, embalagens: 3, embPacotes: 3, gasto: 69, vezes: 2, unitMedio: 0.77, variacao: 10 }],
  { qtd: 120, embalagens: 4, embPacotes: 4, gasto: 90, unitMedio: 0.75, mesesNoPeriodo: 2, mediaMensal: 60, gastoMedioMensal: 45 }]);
eq('consumo mensal de tudo: ordem por gasto', N.consumoMensal(feira).map(p => [p.produto, p.meses.length]), [['Carne bovina', 2], ['Ovos', 2], ['Frangos e aves', 1], ['Alho', 1], ['Cebola', 1]]);
eq('comparativo vazio', [N.resumoProdutos([]), N.compararMercados(null)], [[], []]);
eq('consumo mensal vazio', N.consumoMensal([]), []);

/* ---- média conta os meses sem compra; vale para quilo e litro também ---- */
const espacado = [{ data: '2026-09-10', loja: 'A', itens: [{ nome: 'ARROZ 5KG', qtd: 2, un: 'UN', total: 50 }] }, { data: '2026-12-10', loja: 'A', itens: [{ nome: 'ARROZ 5KG', qtd: 1, un: 'UN', total: 28 }] }];
const ar = N.consumoMensal(espacado, null, 'Arroz')[0];
eq('arroz: média mensal em 4 meses, variação set -> dez', [ar.base, ar.total.qtd, ar.total.mesesNoPeriodo, ar.total.mediaMensal, ar.total.gastoMedioMensal, ar.meses[1].variacao], ['kg', 15, 4, 3.75, 19.5, 12]);

/* ---- tamanho padrão do produto quando a nota não diz ---- */
const semTam = [{ data: '2026-12-01', loja: 'A', itens: [{ nome: 'OVOS BRANCOS', qtd: 2, un: 'UN', total: 44 }, { nome: 'OVOS VERMELHOS C/12', qtd: 1, un: 'UN', total: 12 }, { nome: 'LEITE INTEGRAL', qtd: 3, un: 'UN', total: 12 }] }];
eq('sem padrão: vale o tamanho habitual do produto (ovos de 12 na outra compra); leite sem hábito conta por unidade', N.resumoProdutos(semTam).map(p => [p.produto, p.qtd, p.base, p.presumidos || 0]), [['Ovos', 36, 'un', 1], ['Leite', 3, 'un', 0]]);
const aj = { padroes: { OVOS: { valor: 30, base: 'un' }, LEITE: { valor: 1, base: 'L' } } };
eq('com padrão: ovos 2x30 + 12, leite em litros; o tamanho da nota vale mais que o padrão', N.resumoProdutos(semTam, aj).map(p => [p.produto, p.qtd, p.base, p.embalagens, p.unitMedio]), [['Ovos', 72, 'un', 3, 0.78], ['Leite', 3, 'L', 3, 4]]);
eq('ajustes com apelidos e padrões juntos', N.resumoProdutos([{ data: '2026-12-01', loja: 'A', itens: [{ nome: 'CARTELA GRANJA X', qtd: 1, un: 'UN', total: 21 }] }], { apelidos: { 'CARTELA GRANJA X': 'Ovos' }, padroes: aj.padroes }).map(p => [p.produto, p.qtd]), [['Ovos', 30]]);
eq('padrão inválido é ignorado', N.resumoProdutos(semTam, { padroes: { OVOS: { valor: -3, base: 'un' }, LEITE: { valor: 1, base: 'xícara' } } }).map(p => [p.produto, p.qtd, p.base]), [['Ovos', 36, 'un'], ['Leite', 3, 'un']]);

/* ---- aviso de preço ao lançar ---- */
const hist = [
  { data: '2026-11-20', loja: 'Mercado A', itens: [{ nome: 'LEITE INTEGRAL 1L', qtd: 2, un: 'UN', total: 7.36 }, { nome: 'ACEM KG', qtd: 1, un: 'KG', total: 35 }, { nome: 'OVOS C/30', qtd: 1, un: 'UN', total: 24 }] },
  { data: '2026-12-10', loja: 'Mercado B', itens: [{ nome: 'LTE UHT INT 1LT', qtd: 6, un: 'UN', total: 24 }] },
  { data: '2026-06-01', loja: 'Mercado C', itens: [{ nome: 'PATINHO KG', qtd: 1, un: 'KG', total: 20 }] },
];
const al = N.alertasPreco({ data: '2026-12-21', loja: 'Mercado B', itens: [{ nome: 'LEITE DESN 2L', qtd: 1, un: 'UN', total: 8.2 }, { nome: 'PATINHO KG', qtd: 2, un: 'KG', total: 60 }, { nome: 'OVOS BRANCOS C/30', qtd: 1, un: 'UN', total: 24.3 }, { nome: 'SABAO PO 1KG', qtd: 1, un: 'UN', total: 15 }] }, hist);
/* v82: na carne a comparação é entre o mesmo corte: o patinho de agora não se compara com o acém (o patinho anterior é de mais de 90 dias e mais barato: sem aviso) */
eq('avisos: leite mais caro que o menor dos 90 dias; carne só com o mesmo corte; ovos e produto novo sem aviso', al.map(a => [a.produto, a.base, a.unit, a.tipo, a.pct, a.ref.loja, a.ref.unit]),
  [['Leite', 'L', 4.1, 'mais_caro', 11.4, 'Mercado A', 3.68]]);
eq('avisos: acém mais barato que o último acém', N.alertasPreco({ data: '2026-12-21', loja: 'Mercado B', itens: [{ nome: 'ACEM KG', qtd: 1, un: 'KG', total: 30 }] }, hist).map(a => [a.produto, a.item, a.tipo, a.pct, a.ref.unit]),
  [['Carne bovina', 'Acém', 'mais_barato', -14.3, 35]]);
eq('avisos: sem histórico não avisa', [N.alertasPreco({ data: '2026-12-21', loja: 'X', itens: [{ nome: 'LEITE 1L', qtd: 1, un: 'UN', total: 9 }] }, []), N.alertasPreco(null, null)], [[], []]);

/* ---- digitação rápida (compra sem nota fiscal) ---- */
const R = x => { const i = N.lerItemRapido(x); return i ? [i.nome, i.qtd, i.unit, i.total] : null; };
eq('rápido: produto e valor', ['arroz 12,90', 'Feijão carioca 8,5', 'pão 6', 'leite R$ 4,99', 'café 1.234,50', 'sabão 12.9'].map(R),
  [['Arroz', 1, 12.9, 12.9], ['Feijão carioca', 1, 8.5, 8.5], ['Pão', 1, 6, 6], ['Leite', 1, 4.99, 4.99], ['Café', 1, 1234.5, 1234.5], ['Sabão', 1, 12.9, 12.9]]);
eq('rápido: quantidade na frente (o valor é o total da linha)', ['2 leite 9,00', '3x refrigerante 21', '6 un ovos 5,40', '12 pão francês 9'].map(R),
  [['Leite', 2, 4.5, 9], ['Refrigerante', 3, 7, 21], ['Ovos', 6, 0.9, 5.4], ['Pão francês', 12, 0.75, 9]]);
eq('rápido: quantidade x preço de cada um', ['queijo 3x7,50', '3 x 7,50 queijo', 'banana 0,850 x 6,99', 'iogurte 4*2,25'].map(R),
  [['Queijo', 3, 7.5, 22.5], ['Queijo', 3, 7.5, 22.5], ['Banana', 0.85, 6.99, 5.94], ['Iogurte', 4, 2.25, 9]]);
eq('rápido: tamanho fica no nome', ['arroz 5kg 24,90', 'coca 2l 9', 'leite integral 1L 4,10', '2 óleo 900ml 17,00', 'ovos c/30 22'].map(R),
  [['Arroz 5kg', 1, 24.9, 24.9], ['Coca 2l', 1, 9, 9], ['Leite integral 1L', 1, 4.1, 4.1], ['Óleo 900ml', 2, 8.5, 17], ['Ovos c/30', 1, 22, 22]]);
eq('rápido: valor na frente', ['12,90 arroz', '1.250,00 geladeira'].map(R), [['Arroz', 1, 12.9, 12.9], ['Geladeira', 1, 1250, 1250]]);
eq('rápido: sem valor, sem nome ou zerado não é item', ['arroz', 'leite 1l', '12,90', '', '   ', 'arroz 0', 'arroz 0,00', '3x'].map(R), [null, null, null, null, null, null, null, null]);
eq('rápido: tamanho padroniza e compara como os outros', (i => [N.padronizar(i.nome).produto, N.tamanho(i.nome)])(N.lerItemRapido('leite integral 1L 4,10')), ['Leite', { valor: 1, base: 'L' }]);
const varios = N.lerItensRapidos('arroz 12,90; 2 leite 9,00\nqueijo 3x7,50;;  \nsó o nome\n pão 6 ');
eq('rápido: vários de uma vez, por linha ou ponto e vírgula', [varios.itens.map(i => [i.nome, i.qtd, i.total]), varios.recusados], [[['Arroz', 1, 12.9], ['Leite', 2, 9], ['Queijo', 3, 22.5], ['Pão', 1, 6]], ['só o nome']]);
eq('rápido: vazio', N.lerItensRapidos(null), { itens: [], recusados: [] });

/* ---- uma regra só de medida: nota + digitado dão a mesma estatística ---- */
const notaM = N.lerNotaTexto('MERCADO GRANDE LTDA\nARROZ TIPO 1 5KG (Cód: 7891000100103) Vl. Total\nQtde.: 1.00 UN: UN Vl. Unit.: 24,90 24,90\nBANANA PRATA KG (Cód: 2045) Vl. Total\nQtde.: 0.850 UN: KG Vl. Unit.: 6,99 5,94\nLEITE INTEGRAL 1L (Cód: 7896004000015) Vl. Total\nQtde.: 2.00 UN: UN Vl. Unit.: 4,10 8,20\nOVOS BRANCOS C/30 (Cód: 99) Vl. Total\nQtde.: 1.00 UN: UN Vl. Unit.: 21,00 21,00\nValor a pagar R$: 60,04').itens;
const digit = N.lerItensRapidos('arroz 26,00; banana 0,5 x 7,00; banana 300g x 8,00; 2 leite 9,40; ovos 23; banana 5,40; alho 3; presunto 0,2kg x 60').itens;
eq('digitado: quantidade com vírgula ou com g/kg é peso', digit.filter(i => /Banana|Presunto/.test(i.nome)).map(i => [i.nome, i.qtd, i.un, i.unit, i.total]),
  [['Banana', 0.5, 'KG', 7, 3.5], ['Banana', 0.3, 'KG', 8, 2.4], ['Banana', 1, 'UN', 5.4, 5.4], ['Presunto', 0.2, 'KG', 60, 12]]);
const mist = [{ data: '2026-12-10', loja: 'Mercado Grande', itens: notaM }, { data: '2026-12-20', loja: 'Mercearia', itens: digit }];
const rm = N.resumoProdutos(mist);
eq('misto: item digitado sem tamanho herda o tamanho habitual e cai na mesma linha', rm.filter(p => !p.semMedida).map(p => [p.produto, p.qtd, p.base, p.embalagens, p.gasto, p.presumidos || 0]),
  [['Arroz', 10, 'kg', 2, 50.9, 1], ['Ovos', 60, 'un', 2, 44, 1], ['Leite', 4, 'L', 4, 17.6, 1], ['Presunto', 0.2, 'kg', 0, 12, 0], ['Banana', 1.65, 'kg', 0, 11.84, 0], ['Alho', 1, 'un', 1, 3, 0]]);
eq('misto: banana sem peso entra no gasto, numa linha "sem medida"', rm.filter(p => p.semMedida).map(p => [p.produto, p.gasto, p.base]), [['Banana', 5.4, 'un']]);
eq('misto: o gasto total não perde nada', Math.round(rm.reduce((a, p) => a + p.gasto, 0) * 100), Math.round((60.04 + 26 + 3.5 + 2.4 + 9.4 + 23 + 5.4 + 3 + 12) * 100));
const cmm = N.compararMercados(mist);
eq('misto: comparação entre mercados sem número absurdo', cmm.map(p => [p.produto, p.base, p.lojas.map(l => [l.loja, Math.round(l.unit * 100) / 100])]),
  [['Leite', 'L', [['Mercado Grande', 4.1], ['Mercearia', 4.7]]], ['Banana', 'kg', [['Mercado Grande', 6.99], ['Mercearia', 8]]], ['Ovos', 'un', [['Mercado Grande', 0.7], ['Mercearia', 0.77]]], ['Arroz', 'kg', [['Mercado Grande', 4.98], ['Mercearia', 5.2]]]]);
eq('misto: banana sem peso não aparece na comparação', cmm.some(p => p.produto === 'Banana' && p.base === 'un'), false);
eq('hábitos: tamanho mais frequente e produto vendido a peso', (h => [h.OVOS, h.BANANA, h.ALHO])(N.habitos(mist)), [{ tam: { valor: 30, base: 'un' }, granel: null, medido: null }, { tam: null, granel: 'kg', medido: 'kg' }, { tam: null, granel: null, medido: null }]);
eq('hábito: empate fica com o mais recente', N.habitos([{ data: '2026-01-01', itens: [{ nome: 'OVOS C/12', qtd: 1, total: 9 }] }, { data: '2026-06-01', itens: [{ nome: 'OVOS C/30', qtd: 1, total: 21 }] }]).OVOS.tam, { valor: 30, base: 'un' });
const habM = N.habitos(mist);
eq('como mede: para avisar na hora de digitar', ['ovos 23', 'ovos c/12 9', 'banana 5', 'alho 3', 'banana 0,5 x 7'].map(x => { const c = N.comoMede(N.lerItemRapido(x), { habitos: habM }); return [c.produto, c.base, c.presumido, c.semMedida, c.tam ? c.tam.valor : null]; }),
  [['Ovos', 'un', true, false, 30], ['Ovos', 'un', false, false, null], ['Banana', 'un', false, true, null], ['Alho', 'un', false, false, null], ['Banana', 'kg', false, false, null]]);
eq('hábitos passados pelo app valem mesmo num período sem a compra de referência', N.resumoProdutos([mist[1]], { habitos: habM }).filter(p => p.produto === 'Ovos').map(p => [p.qtd, p.base, p.presumidos]), [[30, 'un', 1]]);
const alM = N.alertasPreco({ data: '2026-12-21', loja: 'Mercearia', itens: N.lerItensRapidos('ovos 27; banana 5').itens }, [mist[0]]);
eq('aviso de preço usa o tamanho habitual e ignora item sem medida', alM.map(a => [a.produto, a.base, a.unit, a.tipo]), [['Ovos', 'un', 0.9, 'mais_caro']]);
eq('tamanho padrão de Ajustes vale mais que o hábito', N.resumoProdutos(mist, { padroes: { OVOS: { valor: 20, base: 'un' } } }).filter(p => p.produto === 'Ovos').map(p => [p.qtd, p.presumidos || 0]), [[50, 0]]);

/* revisão da v31: medida na frente não é quantidade, litro com "x" é a embalagem, inteiro solto depois do valor é recusado */
eq('rápido: "100 g presunto 4,50" é o tamanho, não 100 unidades', R('100 g presunto 4,50'), ['100 g presunto', 1, 4.5, 4.5]);
eq('rápido: "100 g presunto" mede 0,1 kg', N.tamanho(N.lerItemRapido('100 g presunto 4,50').nome), { valor: 0.1, base: 'kg' });
eq('rápido: "coca 2l x 8,99" é uma garrafa de 2 litros a 8,99', R('coca 2l x 8,99'), ['Coca 2l', 1, 8.99, 8.99]);
eq('rápido: "suco 500ml x 6,00" é uma embalagem de 500 ml', R('suco 500ml x 6,00'), ['Suco 500ml', 1, 6, 6]);
eq('rápido: peso com "x" continua sendo peso', R('banana 500g x 7,00'), ['Banana', 0.5, 7, 3.5]);
eq('rápido: "arroz 12,90 2" é ambíguo e volta para a pessoa', N.lerItemRapido('arroz 12,90 2'), null);
eq('rápido: "agua 10 3,50" continua com 10 no nome', R('agua 10 3,50'), ['Agua 10', 1, 3.5, 3.5]);
eq('rápido: "12 ovos 9,00" continua sendo 12 unidades', R('12 ovos 9,00'), ['Ovos', 12, 0.75, 9]);

/* ---- v53: produtos sempre juntos e peso no começo do nome ---- */
const resumo1 = (itens, aj) => N.resumoProdutos([{ data: '2026-12-21', loja: 'Feira', itens }], aj || {}).map(p => [p.produto, p.qtd, p.base, p.gasto, p.unitMedio]);
eq('mandioca gravada como "2kg de mandioca," 2 x 7: 2 kg a R$ 7 o quilo (antes 4 kg, "De mandioca")', resumo1([{ nome: '2kg de mandioca,', qtd: 2, un: 'UN', unit: 7, total: 14 }]), [['Mandioca', 2, 'kg', 14, 7]]);
eq('"2kg de mandioca" com quantidade 1: 2 kg', resumo1([{ nome: '2kg de mandioca', qtd: 1, un: 'UN', unit: 14, total: 14 }]), [['Mandioca', 2, 'kg', 14, 7]]);
eq('"1kg de feijão" em 3 pacotes: 3 kg', resumo1([{ nome: '1kg de feijao', qtd: 3, un: 'UN', unit: 8, total: 24 }]), [['Feijão', 3, 'kg', 24, 8]]);
eq('"ARROZ 5KG" em 2 pacotes continua 10 kg (tamanho no fim é embalagem)', resumo1([{ nome: 'ARROZ TIPO 1 5KG', qtd: 2, un: 'UN', unit: 25, total: 50 }]), [['Arroz', 10, 'kg', 50, 5]]);
eq('"COCA COLA 2L" 2 garrafas continua 4 L', resumo1([{ nome: 'COCA COLA 2L', qtd: 2, un: 'UN', unit: 9, total: 18 }]), [['Refrigerante', 4, 'L', 18, 4.5]]);
eq('mandioca de várias formas fica junta', resumo1([{ nome: '2kg de mandioca,', qtd: 2, un: 'UN', unit: 7, total: 14 }, { nome: 'MANDIOCA KG', qtd: 1.5, un: 'KG', unit: 6, total: 9 }, { nome: 'Aipim', qtd: 1, un: 'KG', unit: 6, total: 6 }]), [['Mandioca', 4.5, 'kg', 29, 6.44]]);
eq('rápido: "2kg de mandioca, 2x7" vira 2 kg a R$ 7 o quilo', (i => [i.nome, i.qtd, i.un, i.unit, i.total])(N.lerItemRapido('2kg de mandioca, 2x7')), ['Mandioca', 2, 'KG', 7, 14]);
eq('rápido: "arroz 5kg 2x25" continua 2 pacotes de 5 kg', (i => [i.nome, i.qtd, i.un, i.total])(N.lerItemRapido('arroz 5kg 2x25')), ['Arroz 5kg', 2, 'UN', 50]);
eq('rápido: vírgula no fim sai do nome ("Manteiga, 25")', R('Manteiga, 25'), ['Manteiga', 1, 25, 25]);
eq('nome próprio sem o "de" do começo', ['2KG DE MANDIOCA', 'Coco seco,', 'BISNAGUINHA PAO 300G'].map(x => N.padronizar(x).produto), ['Mandioca', 'Coco', 'Pão']);
eq('lanche com carne é prato pronto, não a carne do mercado', ['FRANGO NA CHAPA', 'BIFE A PARMEGIANA', 'FILE DE TILAPIA EMPANADO', 'FRANGO INTEIRO CONGELADO KG', 'PEITO DE FRANGO KG'].map(x => N.padronizar(x).produto), ['Pratos prontos', 'Pratos prontos', 'Pratos prontos', 'Frangos e aves', 'Frangos e aves']);
eq('miúdos à parte da carne', ['FIGADO BOVINO kg', 'CORACAO DE FRANGO', 'MOELA FGO', 'AT CUPIM KG', 'CARNE MOIDA'].map(x => N.padronizar(x).produto), ['Miúdos bovinos', 'Miúdos de frango', 'Miúdos de frango', 'Carne bovina', 'Carne bovina']);
eq('hortifruti com nome próprio', ['BATATA DOCE KG', 'BATATA INGLESA', 'CEBOLINHA MACO', 'CEBOLA KG', 'AGUA DE COCO 1L', 'AGUA MINERAL 500ML', 'CAMISETA MANGA LONGA', 'MANGA PALMER KG', 'FLOCAO DE MILHO', 'MILHO VERDE 5UN'].map(x => N.padronizar(x).produto),
  ['Batata doce', 'Batata', 'Cheiro-verde', 'Cebola', 'Água de coco', 'Água mineral', 'Camiseta manga longa', 'Manga', 'Cuscuz', 'Milho verde']);
eq('singular e plural juntos', N.resumoProdutos([{ data: '2026-12-01', itens: [{ nome: 'Cocadas', qtd: 2, total: 2 }, { nome: 'Cocada', qtd: 1, total: 1 }, { nome: 'Cocada', qtd: 1, total: 1 }] }], {}).map(p => [p.produto, p.qtd]), [['Cocada', 4]]);
eq('mês a mês acha o produto pelo nome no plural', N.consumoMensal([{ data: '2026-12-01', itens: [{ nome: 'Cocada', qtd: 1, total: 1 }] }], {}, 'Cocadas').length, 1);
eq('tamanho padrão de Ajustes vale no plural', resumo1([{ nome: 'Bisnaguinhas', qtd: 2, un: 'UN', unit: 5, total: 10 }], { padroes: { BISNAGUINHA: { valor: 10, base: 'un' } } }), [['Bisnaguinhas', 20, 'un', 10, 0.5]]);


/* ---------- nota lida de uma FOTO (texto com letras trocadas; loja, CNPJ e itens fictícios) ---------- */
{ const F=N.lerNotaFoto, A=N.acertarItem;
  eq('conta fecha: nada muda', (r=>[r.qtd,r.unit,r.total,r.ok,r.consertou])(A('2,000','4,50','9,00')), [2,4.5,9,true,'']);
  eq('preço lido errado (19,93 por 19,99)', (r=>[r.qtd,r.unit,r.total,r.ok])(A('0,260','19,93','5,20')), [0.26,19.99,5.2,true]);
  eq('preço com número a mais (29,539)', (r=>[r.unit,r.total,r.ok])(A('0,200','29,539','6,00')), [29.99,6,true]);
  eq('quantidade lida errada (0,695 por 0,895)', (r=>[r.qtd,r.unit,r.total,r.ok])(A('0,695','2,99','2,68')), [0.895,2.99,2.68,true]);
  eq('empate: guarda a outra saída para a soma decidir', (r=>[r.total,r.outro])(A('0,340','35,99','12,28')), [12.28,12.24]);
  eq('não dá para consertar: marca para conferir', (r=>[r.ok,r.total])(A('3,000','7,77','99,99')), [false,99.99]);
  eq('CNPJ: dígitos conferidos', [N.cnpjValido('11222333000181'),N.cnpjValido('11222333000182'),N.cnpjValido('11111111111111')], [true,false,false]);
  const limpo=['NPJ: 11222333000181 - MERCADO EXEMPLO LTDA','RUA DAS FLORES 100','eee. EMITIDA EM CONTINGEM"ERA','PF/CNPJ do Consumidor: 00000000191','o... WICOD] DESCI QTD| UN| VL UN R$] ML ITEM R$',
    '1 0000000001234 PRO FRANCES KG        0,260Kg 19,93     5,20','2 000000000774] PAO ESPECIAIS KG      0,200K4 29,899     6,00','3 000000N007633 LARAHJA PERA KG       0,695Kg 2,99     2,68',
    '14 06060000075723 BANANA NANICA KG      0,605Kg 4,99     4,02','5 0000900009539 KIWI KG               0,340Ka 35,99    12,24','6 0ONNNNNNAGII9 SACOLA BIO VERDE      1,000Un — 0,25     0,25',
    'Itde, Total de Ttens:                                       6','OTAL R$                                                    30,39','artao de Debito                                          30,39','X/Serie:609 Nun. NFCe:50093 Enis:26:12:2026 10:45:19'].join('\n');
  const r=F([limpo]);
  eq('foto: 6 itens, soma fecha com o total, confiança alta', [r.formato,r.itens.length,r.total,r.soma,r.confianca,r.avisos.length], ['foto',6,30.39,30.39,'alta',0]);
  eq('foto: números consertados pela conta', r.itens.map(x=>[x.qtd,x.un,x.unit,x.total]), [[0.26,'KG',19.99,5.2],[0.2,'KG',29.99,6],[0.895,'KG',2.99,2.68],[0.805,'KG',4.99,4.02],[0.34,'KG',35.99,12.24],[1,'UN',0.25,0.25]]);
  eq('foto: nomes sem lixo e sem acento inventado', [r.itens[2].nome,r.itens[5].nome,r.itens.some(x=>x.conferir)], ['LARAHJA PERA KG','SACOLA BIO VERDE',false]);
  eq('foto: loja, CNPJ, data e contingência; nada do consumidor', [r.loja,r.cnpj,r.data,r.contingencia,JSON.stringify(r).includes('00000000191')], ['MERCADO EXEMPLO LTDA','11222333000181','2026-12-26',true,false]);
  /* segunda leitura da mesma foto: erros em outros lugares; juntas, dão a nota certa e os nomes mais repetidos */
  const outra=limpo.replace('PRO FRANCES','PAO FRANCES').replace('LARAHJA','LARANJA').replace('12,24','12,28').replace('1 0000000001234','| 0000000001234').replace('29,899','29,539');
  const r2=F([outra]); eq('foto: valor do item lido errado (12,28): a soma com o TOTAL decide', [r2.itens[4].total,r2.itens[4].qtd,r2.soma,r2.confianca], [12.24,0.34,30.39,'alta']);
  const r3=F([limpo,outra]); eq('foto: duas leituras não duplicam item', [r3.itens.length,r3.soma,r3.confianca], [6,30.39,'alta']);
  const r4=F([outra,limpo,outra]); eq('foto: nome mais repetido entre as leituras', [r4.itens[0].nome,r4.itens[2].nome], ['PAO FRANCES KG','LARANJA PERA KG']);
  /* item que ficou de fora numa leitura entra pela outra */
  const falta=limpo.split('\n').filter(l=>!/KIWI/.test(l)).join('\n'); const r5=F([falta,limpo]);
  eq('foto: item que uma leitura perdeu vem da outra, na ordem', [r5.itens.length,r5.itens[4].nome,r5.soma], [6,'KIWI KG',30.39]);
  const r6=F([falta]); eq('foto: faltando item, avisa que a soma não fecha', [r6.itens.length,r6.confianca,/diferente do total/.test(r6.avisos.join(' '))], [5,'baixa',true]);
  /* código do produto com letras no lugar dos zeros não entra no nome; nome que começa com número continua inteiro */
  { const c=F(['1 000P0POOPNO1234 ARROZ TIPO 1 5KG        2,000Un  24,90     49,80\n2 7UP LATA 350ML                      1,000Un   4,50      4,50\n3 0OOOOOOO5678) FEIJAO 1KG            1,000Un   8,49      8,49\nTOTAL R$ 62,79']);
    eq('foto: código ilegível fica fora do nome', c.itens.map(x=>x.nome), ['ARROZ TIPO 1 5KG','7UP LATA 350ML','FEIJAO 1KG']); eq('foto: e a soma fecha', [c.soma,c.confianca], [62.79,'alta']); }
  /* não inventa */
  eq('foto sem nota: nenhum item', [F(['uma paisagem qualquer\n12 34']).itens.length,F(['']).itens.length,F([]).itens.length], [0,0,0]);
  eq('foto: linha de total e de pagamento não viram item', F([limpo]).itens.some(x=>/TOTAL|DEBITO|CARTAO/i.test(x.nome)), false);
  eq('foto: CNPJ com dígito errado não é aceito', F([limpo.replace('11222333000181','11222333000189')]).cnpj, '');
  eq('foto: chave só entra se o dígito confere', [F([limpo+'\n5323 0211 2223 3300 0181 6500 2000 2174 9818 4963 9912']).chave.length, F([limpo+'\n5323 0211 2223 3300 0181 6500 2000 2174 9818 4963 9910']).chave], [44,'']);
  eq('foto: chave de outra loja (CNPJ diferente do da nota) não entra', F([limpo+'\n5323 0211 4447 7700 0161 6500 2000 2174 9818 4963 9912']).chave, '');
  /* com desconto: vale o VALOR A PAGAR (como na nota colada); a soma dos itens confere com o total antes do desconto */
  { const its='1 ARROZ TIPO 1 5KG        1,000Un  24,90     24,90\n2 FEIJAO 1KG               1,000Un   8,49      8,49\n3 CAFE 500G                1,000Un  24,90     24,90\n';
    const d=F([its+'VALOR TOTAL R$ 58,29\nDESCONTO R$ 3,29\nVALOR A PAGAR R$ 55,00\nDinheiro 55,00']);
    eq('foto com desconto: total = valor a pagar, desconto lido, soma fecha com o bruto', [d.total,d.desconto,d.bruto,d.confianca,!!d.fechaBruto], [55,3.29,58.29,'alta',true]);
    const d2=F([its+'TOTAL R$ 58,29\nDESCONTO 3,29\nCartao Debito 55,00']);
    eq('foto só com o total bruto e o desconto: pago = total - desconto', [d2.total,d2.confianca], [55,'alta']);
    const t=F([its+'Dinheiro 100,00\nTroco 41,71']);
    eq('foto sem o total, pago em dinheiro com troco: valor = entregue - troco', [t.total,t.confianca], [58.29,'alta']);
    const g=A('30,512','5,899','179,99');
    eq('foto: preço com 3 casas que fecha com quantidade fracionada (combustível) é o certo', [g.ok,g.unit,g.total], [true,5.899,179.99]);
    const g2=A('1,000','29,539','29,53');
    eq('foto: preço com 3 casas em quantidade inteira continua sendo número a mais', [g2.unit,g2.total], [29.53,29.53]); }
  const semTotal=limpo.split('\n').filter(l=>!/30,39/.test(l)).join('\n'); eq('foto sem o total: avisa', [F([semTotal]).confianca,/Não achei o total/.test(F([semTotal]).avisos.join(' '))], ['media',true]);
}
/* v76: média por embalagem só com o que veio em embalagem; "compras" conta compras, não linhas da nota */
{ const C = (data, loja, itens) => ({ data, loja, itens });
  const carne = N.resumoProdutos([C('2026-12-02', 'A', [{ nome: 'CARNE MOIDA 500G', qtd: 1, un: 'UN', total: 20 }]), C('2026-12-09', 'B', [{ nome: 'CARNE MOIDA', qtd: 1.2, un: 'KG', total: 60 }])])[0];
  eq('pacote + granel: 1 embalagem de R$ 20 (o granel fica fora da média por embalagem)', [carne.qtd, carne.base, carne.embPacotes, carne.gastoPacotes, carne.gasto, carne.vezes], [1.7, 'kg', 1, 20, 80, 2]);
  const ov = N.resumoProdutos([C('2026-12-02', 'A', [{ nome: 'OVOS C/30', qtd: 1, un: 'UN', total: 22 }, { nome: 'OVOS C/30', qtd: 1, un: 'UN', total: 22 }]), C('2026-12-09', 'B', [{ nome: 'OVOS C/30', qtd: 1, un: 'UN', total: 21 }])])[0];
  eq('mesmo item em duas linhas da nota: 2 compras, 3 cartelas', [ov.vezes, ov.embalagens, ov.embPacotes, ov.qtd], [2, 3, 3, 90]);
  const cm = N.consumoMensal([C('2026-12-02', 'A', [{ nome: 'OVOS C/30', qtd: 1, un: 'UN', total: 22 }, { nome: 'OVOS C/30', qtd: 1, un: 'UN', total: 22 }])], null, 'Ovos')[0];
  eq('mês a mês: duas linhas na mesma nota = 1 compra', [cm.meses[0].vezes, cm.meses[0].embalagens], [1, 2]);
  const fe = N.resumoProdutos([C('2026-12-02', 'A', [{ nome: 'FEIJAO CARIOCA 1KG', qtd: 3, un: 'UN', total: 21 }])])[0];
  eq('feijão 1 kg x 3: 3 pacotes de R$ 7', [fe.qtd, fe.embPacotes, fe.gastoPacotes], [3, 3, 21]);
  const af = N.resumoProdutos([C('2026-12-02', 'A', [{ nome: 'AIR FRYER', qtd: 1, un: 'UN', total: 450 }])])[0];
  eq('unidade solta não é embalagem', [af.qtd, af.base, af.embPacotes], [1, 'un', 0]);
  const pr = N.resumoProdutos([C('2028-01-10', 'A', [{ nome: 'OVOS C/30', qtd: 1, un: 'UN', total: 22 }]), C('2028-02-10', 'B', [{ nome: 'OVOS', qtd: 1, un: 'UN', total: 23 }, { nome: 'OVOS', qtd: 1, un: 'UN', total: 23 }])])[0];
  eq('tamanho presumido conta compras, não linhas', [pr.vezes, pr.presumidos, pr.embPacotes], [2, 1, 3]);
  const fm = N.consumoMensal([C('2026-12-02', 'A', [{ nome: 'FEIJAO CARIOCA 1KG', qtd: 3, un: 'UN', total: 21 }, { nome: 'FEIJAO CARIOCA', qtd: 1, un: 'KG', total: 8 }])], null, 'Feijão')[0];
  eq('mês a mês: embalagens de tamanho conhecido (o granel fica fora)', [fm.meses[0].qtd, fm.meses[0].embPacotes, fm.total.embPacotes], [4, 3, 3]); }
/* v77: quantidade quebrada em unidade é peso de balança, não fração de embalagem */
{ const C = (data, loja, itens) => ({ data, loja, itens }), I = (nome, qtd, un, total) => ({ nome, qtd, un, total });
  const q1 = N.resumoProdutos([C('2026-11-02', 'A', [I('QUEIJO MUSSARELA 500G', 1, 'UN', 25)]), C('2026-12-02', 'B', [I('QUEIJO MUSSARELA', 0.352, 'UN', 14.08)])])[0];
  eq('mussarela 0,352 UN com hábito de 500 g: 0,352 kg, 1 embalagem só (a de 500 g)', [q1.base, q1.qtd, q1.embPacotes, q1.gastoPacotes, q1.presumidos || 0], ['kg', 0.852, 1, 25, 0]);
  const q2 = N.resumoProdutos([C('2026-12-02', 'B', [I('QUEIJO PRATO', 0.214, 'UN', 10.70)])])[0];
  eq('sem histórico: em quilo, como o item digitado', [q2.base, q2.qtd, q2.unitMedio, q2.embPacotes], ['kg', 0.214, 50, 0]);
  const q3 = N.resumoProdutos([C('2026-12-02', 'B', [I('QUEIJO MUSSARELA 500G', 0.352, 'UN', 14.08)])])[0];
  eq('tamanho no nome e quantidade quebrada: o peso, não 0,352 embalagem', [q3.base, q3.qtd, q3.embPacotes], ['kg', 0.352, 0]);
  const q4 = N.resumoProdutos([C('2026-11-02', 'P', [I('GASOLINA COMUM', 30, 'L', 180)]), C('2026-12-02', 'P', [I('GASOLINA COMUM', 30.512, 'UN', 179.99)])])[0];
  eq('produto que costuma vir em litro fica em litro', [q4.base, q4.qtd], ['L', 60.512]);
  const h4 = N.habitos([C('2026-12-02', 'P', [I('LEITE A GRANEL', 1.5, 'UN', 6)])]);
  eq('peso deduzido não ensina hábito', [h4[Object.keys(h4)[0]].granel, h4[Object.keys(h4)[0]].medido], [null, null]);
  const q5 = N.resumoProdutos([C('2026-12-02', 'A', [I('OVOS C/30', 2, 'UN', 44)])])[0];
  eq('quantidade inteira não muda', [q5.base, q5.qtd, q5.embPacotes], ['un', 60, 2]);
  eq('item digitado com quantidade quebrada: sem aviso de tamanho', (m => [m.base, !!m.presumido, !!m.semMedida])(N.comoMede(I('QUEIJO MUSSARELA', 0.352, 'UN', 14.08), { habitos: N.habitos([C('2026-11-02', 'A', [I('QUEIJO MUSSARELA 500G', 1, 'UN', 25)])]) })), ['kg', false, false]); }
/* v78: o peso deduzido fica marcado ("peso presumido") e não ensina hábito, nem quando o tamanho vem do nome */
{ const C = (data, loja, itens) => ({ data, loja, itens }), I = (nome, qtd, un, total) => ({ nome, qtd, un, total });
  const r1 = N.resumoProdutos([C('2026-11-02', 'A', [I('QUEIJO MUSSARELA 500G', 1, 'UN', 25)]), C('2026-12-02', 'B', [I('QUEIJO MUSSARELA', 0.352, 'UN', 14.08), I('QUEIJO MUSSARELA', 0.2, 'UN', 8)])])[0];
  eq('peso presumido conta compras (duas linhas na mesma nota = 1)', [r1.pesoPresumido, r1.presumidos || 0, r1.qtd], [1, 0, 1.052]);
  eq('peso de verdade (KG) não é presumido', N.resumoProdutos([C('2026-12-02', 'B', [I('QUEIJO MUSSARELA', 0.352, 'KG', 14.08)])])[0].pesoPresumido || 0, 0);
  const h5 = N.habitos([C('2026-12-02', 'B', [I('QUEIJO MUSSARELA 500G', 0.352, 'UN', 14.08)])]), k5 = Object.keys(h5)[0];
  eq('tamanho no nome com quantidade quebrada não ensina hábito de granel', [h5[k5].granel, h5[k5].medido], [null, null]); }
/* v82: compra a compra de um produto (data, loja, quantidade, valor pago, preço na medida) */
{ const C = (data, loja, itens) => ({ data, loja, itens }), I = (nome, qtd, un, total) => ({ nome, qtd, un, total });
  const cq = [C('2026-12-02', 'A', [I('QUEIJO MUSSARELA', 0.352, 'KG', 14.08)]), C('2026-12-20', 'B', [I('QUEIJO MUSSARELA', 0.3, 'KG', 13.5), I('QUEIJO MUSSARELA', 0.2, 'KG', 9)]), C('2026-12-10', 'A', [I('QUEIJO MUSSARELA 500G', 1, 'UN', 25)]), C('2026-12-11', 'A', [I('ARROZ 5KG', 1, 'UN', 25)])];
  const q = N.comprasProduto(cq, null, 'Queijo');
  eq('queijo: um grupo (kg), 3 compras, da mais recente', [q.length, q[0].base, q[0].compras.map(x => x.data)], [1, 'kg', ['2026-12-20', '2026-12-10', '2026-12-02']]);
  eq('duas linhas na mesma nota = uma compra (soma quantidade e valor; preço do kg)', (x => [x.qtd, x.gasto, x.unit, x.linhas, x.loja])(q[0].compras[0]), [0.5, 22.5, 45, 2, 'B']);
  eq('embalagem de 500 g: 0,5 kg, preço do kg 50', (x => [x.qtd, x.gasto, x.unit, x.embPacotes])(q[0].compras[1]), [0.5, 25, 50, 1]);
  eq('a peso: 0,352 kg por R$ 14,08 = R$ 40 o kg', (x => [x.qtd, x.unit, x.embPacotes])(q[0].compras[2]), [0.352, 40, 0]);
  eq('soma das compras = gasto do resumo', Math.round(q[0].compras.reduce((a, x) => a + x.gasto * 100, 0)) / 100, N.resumoProdutos(cq).find(p => N.chave(p.produto) === N.chave('Queijo')).gasto);
  const sc = N.comprasProduto([C('2026-12-02', 'A', [I('SACOLA BIO VERDE', 2, 'UN', 0.3)]), C('2026-12-05', 'A', [I('SACOLA BIO VERDE', 3, 'UN', 0.45)])], null, 'Sacola bio verde')[0];
  eq('sacola: unidade, quantidade e preço da unidade em cada compra', [sc.base, sc.compras.map(x => [x.data, x.qtd, x.gasto, x.unit])], ['un', [['2026-12-05', 3, 0.45, 0.15], ['2026-12-02', 2, 0.3, 0.15]]]);
  const pa = N.comprasProduto([C('2026-12-02', 'P', [I('PAO FRANCES', 0.45, 'KG', 8.1)]), C('', 'P', [I('PAO FRANCES', 0.3, 'KG', 6)])], null, 'Pão')[0];
  eq('pão a peso: preço do kg; compra sem data no fim', pa.compras.map(x => [x.data, x.qtd, x.unit]), [['2026-12-02', 0.45, 18], ['', 0.3, 20]]);
  eq('produto que não existe: lista vazia', N.comprasProduto(cq, null, 'Feijão'), []);
  const pp = N.comprasProduto([C('2026-12-02', 'B', [I('QUEIJO MUSSARELA', 0.352, 'UN', 14.08)])], null, 'Queijo')[0].compras[0];
  eq('peso presumido marcado na compra', [pp.qtd, !!pp.pesoDed], [0.352, true]); }
/* v82: carnes por tipo (bovina, suína, frangos e aves, peixes, frutos do mar, miúdos bovinos, miúdos de frango, cordeiro e cabrito) */
{ const P = x => N.padronizar(x).produto;
  const casos = [['CHAMBARIL BOVINO KG', 'Carne bovina'], ['CHAMBARIL KG', 'Carne bovina'], ['OSSOBUCO KG', 'Carne bovina'], ['CAPA DE FILE KG', 'Carne bovina'], ['CORACAO DA ALCATRA', 'Carne bovina'],
    ['CARNE DE SOL', 'Carne bovina'], ['CHARQUE', 'Carne bovina'], ['PEIXINHO KG', 'Carne bovina'], ['PICANHA SUINA', 'Carne suína'], ['PANCETA SUINA KG', 'Carne suína'], ['PE DE PORCO', 'Carne suína'],
    ['ORELHA SUINA', 'Carne suína'], ['CARRE SUINO', 'Carne suína'], ['GALINHA CAIPIRA', 'Frangos e aves'], ['PERU TEMPERADO KG', 'Frangos e aves'], ['CODORNA', 'Frangos e aves'], ['PATO INTEIRO CONG', 'Frangos e aves'],
    ['TILAPIA FILE KG', 'Peixes'], ['SALMAO POSTA', 'Peixes'], ['COSTELA DE TAMBAQUI', 'Peixes'], ['FILE DE CACAO', 'Peixes'], ['CAMARAO CINZA', 'Frutos do mar'], ['LULA ANEIS', 'Frutos do mar'],
    ['POLVO KG', 'Frutos do mar'], ['MEXILHAO', 'Frutos do mar'], ['FIGADO BOVINO', 'Miúdos bovinos'], ['FIGADO', 'Miúdos bovinos'], ['RABADA', 'Miúdos bovinos'], ['MOCOTO', 'Miúdos bovinos'], ['LINGUA BOVINA', 'Miúdos bovinos'],
    ['CORACAO BOVINO', 'Miúdos bovinos'], ['FIGADO DE FRANGO', 'Miúdos de frango'], ['CORACAO DE FRANGO', 'Miúdos de frango'], ['CORACAO', 'Miúdos de frango'], ['MOELA FGO', 'Miúdos de frango'], ['PE DE FRANGO', 'Miúdos de frango'],
    ['PALETA DE CORDEIRO', 'Cordeiro e cabrito'], ['CARRE DE CORDEIRO', 'Cordeiro e cabrito']];
  eq('cortes e miúdos no tipo de carne certo', casos.map(c => P(c[0])), casos.map(c => c[1]));
  const fora = [['PEITO DE PERU FATIADO', 'Peito de peru'], ['CHOCOLATE LINGUA DE GATO', 'Chocolate'], ['BISCOITO PEIXINHO', 'Biscoito'], ['AMACIANTE DE CARNE', 'Caldo e tempero'], ['CALDO DE GALINHA', 'Caldo e tempero'],
    ['LINGUICA TOSCANA', 'Linguiça'], ['HAMBURGUER BOVINO', 'Hambúrguer'], ['SARDINHA LATA', 'Sardinha'], ['FRANGO NA CHAPA', 'Pratos prontos']];
  eq('não é carne crua (frios, doce, tempero, embutido, prato pronto)', fora.map(c => P(c[0])), fora.map(c => c[1]));
  eq('nome com carne no meio não vira carne', ['RABO DE GALO', 'GARRAFAO VAZIO 20L', 'PATO GEL ADESIVO', 'CACAU SHOW'].map(P).some(x => /Carne|Frango|Peixe|Miúdos|mar/.test(x)), false);
  eq('correção antiga do usuário ("Frango", "Peixe", "Camarão", "Miúdos") vai para o grupo novo', [P.call(null, 'X') && N.padronizar('X', { X: 'Frango' }).produto, N.padronizar('Y', { Y: 'Peixe' }).produto, N.padronizar('Z', { Z: 'Camarão' }).produto,
    N.padronizar('MOELA', { MOELA: 'Miúdos' }).produto, N.padronizar('FIGADO', { FIGADO: 'Miúdos' }).produto], ['Frangos e aves', 'Peixes', 'Frutos do mar', 'Miúdos de frango', 'Miúdos bovinos']);
  const C = (data, loja, itens) => ({ data, loja, itens }), I = (nome, qtd, un, total, produto) => (produto ? { nome, qtd, un, total, produto } : { nome, qtd, un, total });
  const rb = N.resumoProdutos([C('2026-12-02', 'A', [I('CHAMBARIL KG', 1.2, 'KG', 42)]), C('2026-12-09', 'A', [I('PATINHO MOIDO', 0.5, 'KG', 22.5)]), C('2026-12-10', 'B', [I('COXINHA DA ASA', 1, 'KG', 18, 'Frango')])]);
  eq('chambaril e patinho somam na carne bovina; produto digitado "Frango" entra em frangos e aves', rb.map(p => [p.produto, p.qtd, p.gasto, p.vezes]), [['Carne bovina', 1.7, 64.5, 2], ['Frangos e aves', 1, 18, 1]]); }
/* v82: limpeza, hortifrúti e itens em que o número do nome é capacidade (contam por unidade) */
{ const C = (itens) => ({ data: '2026-12-02', loja: 'A', itens }), I = (nome, qtd, un, total) => ({ nome, qtd, un, total });
  const M = (x, q) => (r => [r.produto, r.qtd, r.base])(N.resumoProdutos([C([I(x, q || 1, 'UN', 10)])])[0]);
  eq('saco de lixo conta sacos (os litros são o tamanho do saco) e junta os nomes', [M('SACO P/ LIXO 50L C/30'), M('SACO LIXO 100L 10UN', 2), M('SACO PARA LIXO 30 LITROS'), M('SACOS DE LIXO 15L C/50')],
    [['Saco de lixo', 30, 'un'], ['Saco de lixo', 20, 'un'], ['Saco de lixo', 1, 'un'], ['Saco de lixo', 50, 'un']]);
  eq('utensílio e descartável por unidade', [M('BALDE 10L'), M('POTE PLASTICO 500ML', 2), M('GARRAFA TERMICA 1L'), M('COPO DESCARTAVEL 200ML C/100'), M('MARMITA DESCARTAVEL 750ML C/10'), M('GARRAFAO VAZIO 20L')].map(x => [x[1], x[2]]),
    [[1, 'un'], [2, 'un'], [1, 'un'], [100, 'un'], [10, 'un'], [1, 'un']]);
  eq('conteúdo continua na medida (sorvete, arroz, gelo, água)', [M('SORVETE POTE 1,5L'), M('ARROZ SACO 5KG'), M('SACO DE GELO 5KG'), M('AGUA MINERAL 20L')],
    [['Sorvete', 1.5, 'L'], ['Arroz', 5, 'kg'], ['Saco de gelo', 5, 'kg'], ['Água mineral', 20, 'L']]);
  eq('marmita descartável não é prato pronto; marmita de comida é', [M('MARMITA DESCARTAVEL 750ML C/10')[0] !== 'Pratos prontos', M('MARMITA FIT FRANGO')[0]], [true, 'Pratos prontos']);
  const P = x => N.padronizar(x).produto;
  const lim = [['ALCOOL 70 1L', 'Álcool'], ['ALCOOL GEL 500ML', 'Álcool'], ['LIMPADOR MULTIUSO VEJA 500ML', 'Limpador multiuso'], ['LIMPADOR SANITARIO 500ML', 'Limpador sanitário'], ['PATO GEL ADESIVO', 'Limpador sanitário'],
    ['LIMPA VIDROS 500ML', 'Limpa-vidros'], ['LUSTRA MOVEIS 200ML', 'Lustra-móveis'], ['PALHA DE ACO BOMBRIL C/8', 'Palha de aço'], ['ALVEJANTE 1L', 'Alvejante'], ['VANISH 450G', 'Tira-manchas'], ['INSETICIDA SBP', 'Inseticida'],
    ['BOM AR AEROSOL', 'Odorizador'], ['LUVA LATEX M', 'Luva'], ['PANO DE CHAO', 'Pano de limpeza'], ['PANO MULTIUSO PERFEX C/5', 'Pano de limpeza'], ['ESPONJA MULTIUSO C/3', 'Esponja'], ['CERVEJA SEM ALCOOL', 'Cerveja']];
  eq('limpeza: nomes de lojas diferentes no mesmo produto', lim.map(c => P(c[0])), lim.map(c => c[1]));
  const hf = [['BERINJELA KG', 'Berinjela'], ['BATATA BAROA KG', 'Mandioquinha'], ['MANDIOQUINHA KG', 'Mandioquinha'], ['ALHO PORO', 'Alho-poró'], ['ALHO KG', 'Alho'], ['CHAMPIGNON 100G', 'Cogumelo'],
    ['PIMENTA DO REINO 50G', 'Temperos e especiarias'], ['PIMENTAO VERDE KG', 'Pimentão'], ['KIWI KG', 'Kiwi'], ['PESSEGO KG', 'Pêssego'], ['SUCO DE PESSEGO 1L', 'Suco'], ['AMEIXA SECA 200G', 'Ameixa seca'], ['AMEIXA KG', 'Ameixa'], ['ACELGA', 'Acelga'],
    ['AGRIAO', 'Agrião'], ['HORTELA', 'Hortelã'], ['MANJERICAO', 'Manjericão'], ['BATATA DOCE KG', 'Batata doce'], ['BATATA INGLESA KG', 'Batata']];
  eq('hortifrúti: nomes no produto certo', hf.map(c => P(c[0])), hf.map(c => c[1])); }
/* v82, revisão: falsos positivos, menor e maior preço como na tabela, comparação pelo mesmo corte, tamanho padrão antigo */
{ const P = x => N.padronizar(x).produto, C = (data, loja, itens) => ({ data, loja, itens }), I = (nome, qtd, un, total) => ({ nome, qtd, un, total });
  const cs = [['BANANINHA PARAIBUNA 300G', 'Bananinha paraibuna'], ['BANANINHA SEM ACUCAR 200G', 'Bananinha sem acucar'], ['ASSADO DE TIRA KG', 'Carne bovina'], ['FRANGO ASSADO', 'Pratos prontos'],
    ['PTO PERU SADIA FAT KG', 'Peito de peru'], ['PERU FATIADO SADIA KG', 'Peito de peru'], ['SALAME DE PERU', 'Salame'], ['MORTADELA DE PERU', 'Mortadela'], ['PEITO DE PERU TEMPERADO KG', 'Frangos e aves'],
    ['RIM BOVINO KG', 'Miúdos bovinos'], ['BANHA DE PORCO 1KG', 'Banha'], ['PELE DE PORCO SALGADINHO', 'Torresmo'], ['BOLINHO DE BACALHAU', 'Pratos prontos'], ['SARDINHA FRESCA KG', 'Peixes'], ['SARDINHA LATA', 'Sardinha'],
    ['BOMBOM CORACAO', 'Chocolate'], ['PIRULITO CORACAO', 'Bala e chiclete'], ['HEINEKEN ZERO ALCOOL', 'Heineken zero alcool'], ['CERVEJA SEM ALCOOL', 'Cerveja'], ['LEITE ZERO LACTOSE 1L', 'Leite'], ['ACUCAR UNIAO 1KG', 'Açúcar'],
    ['GELATINA PESSEGO', 'Gelatina'], ['CHA DE PESSEGO', 'Chá'], ['GELEIA DE AMEIXA', 'Geleia'], ['BALA HORTELA', 'Bala e chiclete'], ['SALGADINHO PIMENTA', 'Salgadinho'], ['MOLHO DE PIMENTA', 'Molho de pimenta'],
    ['COBERTURA SORVETE', 'Cobertura e casquinha'], ['CHA DE DENTRO KG', 'Carne bovina'], ['MARMITA ALUM 750ML C/10', 'Embalagem descartável'], ['MARMITA FIT FRANGO', 'Pratos prontos'], ['EMBALIXO SACO LIXO 50L C/30', 'Saco de lixo'], ['SC LIXO 30L C/50', 'Saco de lixo']];
  eq('revisão: cada nome no produto certo', cs.map(c => P(c[0])), cs.map(c => c[1]));
  const M = x => (r => [r.qtd, r.base])(N.resumoProdutos([C('2026-12-02', 'A', [I(x, 1, 'UN', 10)])])[0]);
  eq('saco de lixo com a marca na frente e abreviado conta sacos; marmita abreviada por unidade; pote de sorvete e saco de pão pelo conteúdo', [M('EMBALIXO SACO LIXO 50L C/30'), M('SC LIXO 30L C/50'), M('MARMITA 750ML C/10'), M('POTE SORVETE 2L'), M('SACO PAO 1KG')],
    [[30, 'un'], [50, 'un'], [10, 'un'], [2, 'L'], [1, 'kg']]);
  const pc = N.resumoProdutos([C('2026-12-02', 'A', [I('PICANHA BOVINA KG', 1, 'KG', 80), I('PICANHA BOVINA KG', 1, 'KG', 60)]), C('2026-12-05', 'B', [I('ACEM KG', 1, 'KG', 30)])])[0];
  eq('menor e maior preço pela linha da tabela (duas linhas iguais na nota somam) e com o item', [pc.menor.unit, pc.menor.item, pc.maior.unit, pc.maior.item, pc.variosItens], [30, 'Acém', 70, 'Picanha', true]);
  const cm = N.compararMercados([C('2026-12-02', 'A', [I('PICANHA KG', 1, 'KG', 80), I('ACEM KG', 1, 'KG', 30)]), C('2026-12-05', 'B', [I('PICANHA KG', 1, 'KG', 70), I('CAMARAO KG', 1, 'KG', 90)]), C('2026-12-06', 'C', [I('LULA KG', 1, 'KG', 40)])]);
  eq('preço entre mercados na carne: só o mesmo corte (picanha com picanha); camarão não se compara com lula', cm.map(x => [x.produto, x.item, x.lojas.map(l => l.loja + ' ' + l.unit)]), [['Carne bovina', 'Picanha', ['B 70', 'A 80']]]);
  eq('tamanho padrão salvo como "Frango" continua valendo', N.resumoProdutos([C('2026-12-02', 'A', [I('FRANGO PASSARINHO', 2, 'UN', 30)])], { padroes: { FRANGO: { valor: 1.5, base: 'kg' } } })[0].qtd, 3);
  eq('nome do item com acento', ['ACEM KG', 'COXAO MOLE KG', 'MUSCULO BOVINO', 'PAO FRANCES KG'].map(N.nomeDoItem), ['Acém', 'Coxão mole', 'Músculo', 'Pão francês']); }
/* v82, segunda revisão: sabor no nome, comida em saco/pote/copo, marmitex, utensílios, pratos com carne, cortes; centavos */
{ const P = x => N.padronizar(x).produto, T = x => (p => p.tamanho ? p.tamanho.valor + ' ' + p.tamanho.base : '')(N.padronizar(x));
  const cs = [['CR DENT COLGATE HORTELA', 'Creme dental'], ['FIO DENTAL HORTELA', 'Fio dental'], ['REFRESCO PESSEGO', 'Refresco'], ['DESODORANTE KIWI', 'Desodorante'], ['BOLO DE AMEIXA', 'Bolo'],
    ['AMENDOIM PIMENTA', 'Amendoim'], ['FAROFA DOURADA', 'Farofa dourada'], ['DOURADA KG', 'Peixes'], ['ALCOOL COMUM', 'Alcool comum'], ['PIMENTA DEDO DE MOCA', 'Pimenta'], ['PESSEGO KG', 'Pêssego'],
    ['MARMITEX', 'Pratos prontos'], ['MARMITEX FRANGO', 'Pratos prontos'], ['MARMITEX N8 C/100', 'Embalagem descartável'], ['MARMITA DE ALUMINIO 750ML', 'Embalagem descartável'], ['COPO DESCARTAVEL CAFE 50ML C/100', 'Copo descartável'],
    ['JARRA SUCO 1,5L', 'Jarra suco'], ['COPO TULIPA', 'Copo tulipa'], ['GALINHA PINTADINHA COPO', 'Galinha pintadinha copo'], ['TULIPA FGO KG', 'Frangos e aves'], ['CASQUINHA DE SIRI', 'Pratos prontos'], ['MOLHO DE OSTRA', 'Molho de ostra'],
    ['COLHER DE CHA INOX', 'Colher de cha inox'], ['PALITO DE SORVETE C/50', 'Palito de sorvete'], ['REVISTA VEJA', 'Revista veja'], ['VEJA MULTIUSO 500ML', 'Limpador multiuso'], ['APRESUNTADO DE PERU', 'Apresuntado'],
    ['PESCOCO DE PERU', 'Frangos e aves'], ['EMPADA FRANGO', 'Pratos prontos'], ['COXINHA FRANGO', 'Pratos prontos'], ['COXINHA DA ASA KG', 'Frangos e aves'], ['STROGONOFF DE CARNE', 'Pratos prontos'], ['RABO DE PORCO SALGADO', 'Carne suína'],
    ['LOMBO DE ATUM', 'Peixes'], ['LOMBO SUINO KG', 'Carne suína'], ['BIFE DE FIGADO', 'Miúdos bovinos'], ['BIFE DE ALCATRA', 'Carne bovina']];
  eq('segunda revisão: cada nome no produto certo', cs.map(c => P(c[0])), cs.map(c => c[1]));
  eq('comida em saco, pote e copo fica com o peso; utensílio vazio conta por unidade', ['SACO LIMAO TAHITI 1KG', 'SACO DE CAFE 500G', 'POTE NUTELLA 350G', 'COPO PUDIM 120G', 'POTE SORVETE 2L', 'BALDE 10L', 'COPO DESCARTAVEL 200ML C/100', 'SACO DE LIXO 30 LITROS 30 SACOS'].map(T),
    ['1 kg', '0.5 kg', '0.35 kg', '0.12 kg', '2 L', '', '100 un', '30 un']);
  eq('chã de dentro com til', N.nomeDoItem('CHA DE DENTRO KG'), 'Chã de dentro');
  const cp = N.comprasProduto([{ data: '2026-12-02', loja: 'A', itens: [{ nome: 'ACEM KG', qtd: 0.3335, un: 'KG', total: 11.25 }, { nome: 'ACEM KG', qtd: 0.2, un: 'KG', total: 6.75 }] }], null, 'Carne bovina')[0].compras[0];
  eq('preço da linha com a quantidade sem arredondar (R$ 18,00 / 0,5335 kg)', [cp.qtd, Math.round(cp.unit * 100) / 100], [0.534, 33.74]); }
/* v83: milho separado, hábito em dúvida, seções, achados da revisão da v82 */
{ const P = x => N.padronizar(x).produto;
  const cs = [['MILHO VERDE 5UN', 'Milho verde'], ['MILHO VERDE BANDEJA EMB', 'Milho verde'], ['MILHO VERDE 170G SACHE F', 'Milho em conserva'], ['MILHO VERDE QUERO 170G', 'Milho em conserva'], ['MILHO P PIPOCA YOKI 500G', 'Milho de pipoca'],
    ['CANJICA BRANCA 500G', 'Canjica'], ['FARINHA DE MILHO 500G', 'Farinha de milho'], ['AMIDO DE MILHO 500G', 'Amido de milho'], ['CREME DE MILHO 200G', 'Creme de milho'],
    ['PATINHO P/ STROGONOFF KG', 'Carne bovina'], ['FRANGO P/ YAKISOBA KG', 'Frangos e aves'], ['STROGONOFF DE FRANGO', 'Pratos prontos'], ['MARMITA 500G', 'Pratos prontos'], ['MARMITEX 2 CARNES', 'Pratos prontos'],
    ['MARMITA 750ML C/10', 'Embalagem descartável'], ['BIFE DE FIGADO ACEBOLADO', 'Pratos prontos'], ['MOELA AO MOLHO', 'Pratos prontos'], ['FRANGO MOELA KG', 'Miúdos de frango'], ['CANJA DE GALINHA', 'Pratos prontos'],
    ['PATE DE PERU', 'Patê'], ['OLHO DE BOI KG', 'Peixes'], ['TESOURA MULTIUSO', 'Tesoura multiuso'], ['CIF MULTIUSO 500ML', 'Limpador multiuso'], ['BOLO COBERTURA CHOCOLATE', 'Bolo'],
    ['ALCOOL HIDRATADO COMUM', 'Alcool hidratado comum'], ['COOLER KEEP MORANGO 275ML', 'Cooler (bebida)'], ['X FRANGUINHO', 'Lanches']];
  eq('v83: cada nome no produto certo', cs.map(c => P(c[0])), cs.map(c => c[1]));
  eq('v83: "Milho" antigo vai para o milho do nome', ['MILHO VERDE 170G SACHE', 'MILHO VERDE ESPIGA'].map(n => N.nomeAtual('Milho', N.normalizar(n))), ['Milho em conserva', 'Milho verde']);
  eq('v83: o mesmo corte abreviado é o mesmo item', ['PICANHA BOV KG', 'PICANHA BOVINA KG', 'ACEM BOV RESFR KG', 'FIGADO BOV', 'FLV ACELGA', 'PESCOCO DE FRANGO'].map(N.nomeDoItem), ['Picanha', 'Picanha', 'Acém', 'Fígado', 'Acelga', 'Pescoço']);
  const C1 = [{ data: '2026-12-01', loja: 'A', itens: [{ nome: 'PICANHA BOVINA KG', qtd: 1, un: 'KG', total: 80 }] }, { data: '2026-12-02', loja: 'B', itens: [{ nome: 'PICANHA BOV KG', qtd: 1, un: 'KG', total: 70 }] }];
  eq('v83: picanha abreviada compara entre mercados', N.compararMercados(C1).map(x => [x.item, x.lojas.length]), [['Picanha', 2]]);
  const MV = [{ data: '2026-12-23', loja: 'A', itens: [{ nome: 'MILHO VERDE 5UN', qtd: 1, un: 'UN', total: 5.49 }] }, { data: '2026-12-27', loja: 'B', itens: [{ nome: 'MILHO VERDE BANDEJA EMB', qtd: 1, un: 'UN', total: 6.99 }, { nome: 'MILHO VERDE 170G SACHE F', qtd: 1, un: 'UN', total: 3.29 }] }];
  /* v100: a bandeja sem a quantidade não presume a das outras compras: fica numa linha à parte, sem medida */
  eq('v83/v100: a bandeja não pega o peso do sachê nem presume a quantidade de outra bandeja', N.resumoProdutos(MV).map(p => [p.produto, p.base, p.qtd, !!p.semMedida]).sort((a, b) => String(a).localeCompare(String(b))), [['Milho em conserva', 'kg', 0.17, false], ['Milho verde', 'un', 1, true], ['Milho verde', 'un', 5, false]]);
  const B = [{ data: '2026-12-01', loja: 'A', itens: [{ nome: 'BANANA 6UN', qtd: 1, un: 'UN', total: 6 }, { nome: 'BANANA 1KG', qtd: 1, un: 'UN', total: 7 }] }, { data: '2026-12-02', loja: 'A', itens: [{ nome: 'BANANA PRATA', qtd: 1, un: 'UN', total: 5 }] }];
  eq('v83: em dúvida (unidade e quilo) o item sem tamanho não recebe tamanho', N.resumoProdutos(B).map(p => [p.base, !!p.semMedida, p.presumidos || 0]).sort(), [['kg', false, 0], ['un', false, 0], ['un', true, 0]].sort());
  eq('v83: seções', ['Carne bovina', 'Milho verde', 'Milho em conserva', 'Detergente', 'Creme dental', 'Pratos prontos', 'Tenis bibi'].map(N.secaoDe), ['Carnes e peixes', 'Hortifrúti', 'Mercearia', 'Limpeza e descartáveis', 'Higiene', 'Pratos prontos', 'Outros']);
  eq('v83: nome com correção do usuário é calculado de novo (sem guardar)', (() => { const ap = {}; const a = N.padronizar('PRODUTO XYZ 1KG', ap).produto; ap['PRODUTO XYZ 1KG'] = 'Arroz'; return [a, N.padronizar('PRODUTO XYZ 1KG', ap).produto]; })(), ['Produto xyz', 'Arroz']); }
/* v83, revisão fria: frango com miúdos, corte com coração, canjica, cereal, patê de pet, limpador abreviado, cooler, nome do item, maioria no hábito */
{ const P = x => N.padronizar(x).produto;
  const cs = [['FRANGO INTEIRO CONG C/ MIUDOS KG', 'Frangos e aves'], ['GALINHA CAIPIRA C/ MIUDOS', 'Frangos e aves'], ['FRANGO C/ PESCOCO', 'Frangos e aves'], ['ALCATRA CORACAO KG', 'Carne bovina'], ['ALCATRA C/ CORACAO', 'Carne bovina'],
    ['FRANGO MOELA KG', 'Miúdos de frango'], ['CORACAO BOV KG', 'Miúdos bovinos'], ['CARNE SUI PC', 'Carne suína'], ['MILHO P/ CANJICA YOKI 500G', 'Canjica'], ['CANJIQUINHA DE MILHO 500G', 'Canjica'], ['CEREAL MILHO', 'Cereal matinal'],
    ['BARRA DE CEREAL AMEIXA', 'Barra de cereal'], ['PATE WHISKAS 85G', 'Ração e petiscos pet'], ['PATE DE PERU', 'Patê'], ['LIMP MULTIUSO YPE CLASSICO 500ML', 'Limpador multiuso'], ['LIMPA TUDO MULTIUSO', 'Limpador multiuso'],
    ['COOLER INVICTA 5L', 'Cooler invicta'], ['COOLER KEEP MORANGO 275ML', 'Cooler (bebida)']];
  eq('v83 revisão: cada nome no produto certo', cs.map(c => P(c[0])), cs.map(c => c[1]));
  eq('v83 revisão: nome do item não apaga hortelã nem orgânico', ['BALA HORTELA', 'HORTELA MACO', 'LEITE A GRANEL', 'FRANGO INTEIRO ORGANICO KORIN KG'].map(N.nomeDoItem), ['Bala hortelã', 'Hortelã', 'Leite', 'Frango inteiro organico korin']);
  const Lt = []; for (let i = 0; i < 9; i++) Lt.push({ data: '2026-11-0' + (i + 1), loja: 'A', itens: [{ nome: 'LEITE INTEGRAL ITALAC 1L', qtd: 1, un: 'UN', total: 5 }] });
  Lt.push({ data: '2026-11-12', loja: 'A', itens: [{ nome: 'LEITE INTEGRAL ITALAC CX C/12', qtd: 1, un: 'UN', total: 55 }] }, { data: '2026-11-13', loja: 'A', itens: [{ nome: 'LEITE INTEGRAL ITALAC', qtd: 1, un: 'UN', total: 5 }] });
  eq('v83 revisão: com maioria clara (9 de 10 em litro) o item sem tamanho usa o litro', N.resumoProdutos(Lt).map(p => [p.base, p.qtd, p.presumidos || 0]).sort(), [['L', 10, 1], ['un', 12, 0]].sort());
  eq('v83 revisão: seções dos produtos novos', ['Cereal matinal', 'Barra de cereal'].map(N.secaoDe), ['Mercearia', 'Doces e lanches']); }
/* v83, 2ª revisão fria: carne de sopa, coração da alcatra, multiuso de qualquer marca, marmita, cereal, amido, pet, milho antigo */
{ const P = x => N.padronizar(x).produto;
  const cs = [['CARNE DE SOPA KG', 'Carne bovina'], ['FRANGO SOPA', 'Frangos e aves'], ['SOPA DE LEGUMES', 'Pratos prontos'], ['BOVINO CORACAO DA ALCATRA', 'Carne bovina'], ['FRANGO CORACAO', 'Miúdos de frango'],
    ['MINUANO MULTIUSO 500ML', 'Limpador multiuso'], ['SPRAY MULTIUSO', 'Limpador multiuso'], ['TESOURA MULTIUSO', 'Tesoura multiuso'], ['MARMITEX N8', 'Embalagem descartável'], ['MARMITA N 8 ALUMINIO', 'Embalagem descartável'],
    ['MARMITEX M 1UN', 'Pratos prontos'], ['MARMITA 500G', 'Pratos prontos'], ['BARRINHA DE CEREAL 20G', 'Barra de cereal'], ['CEREAL BARRA TRIO 3UN', 'Barra de cereal'], ['AMIDO DE MANDIOCA 500G', 'Polvilho'],
    ['AMIDO DE MILHO 500G', 'Amido de milho'], ['GATO PATE 85G', 'Ração e petiscos pet'], ['MILHO VERDE CONG 300G', 'Milho verde'], ['MILHO PARA GALINHA 5KG', 'Ração e petiscos pet'], ['MILHO PIP YOKI 500G', 'Milho de pipoca'],
    ['CURAU DE MILHO 200G', 'Curau'], ['BOLO DE MILHO KG', 'Bolo de milho'], ['SACO MULTIUSO', 'Saco multiuso'], ['PANO MULTIUSO PERFEX C/5', 'Pano de limpeza']];
  eq('v83 2ª revisão: cada nome no produto certo', cs.map(c => P(c[0])), cs.map(c => c[1]));
  eq('v83 2ª revisão: correção antiga "Milho" no amido continua amido', N.nomeAtual('Milho', 'AMIDO DE MILHO 500G'), 'Amido de milho');
  eq('v83 2ª revisão: tamanho padrão do "Milho" antigo vale no milho verde', N.resumoProdutos([{ data: '2026-11-01', loja: 'A', itens: [{ nome: 'MILHO VERDE', qtd: 2, un: 'UN', total: 10 }] }], { padroes: { MILHO: { valor: 5, base: 'un' } } }).map(p => [p.produto, p.qtd]), [['Milho verde', 10]]);
  eq('v83 2ª revisão: seção de nome estranho', N.secaoDe('constructor'), 'Outros'); }
/* v90: cupom impresso com "QTD UN x PREÇO TOTAL" (dados inventados, com os erros típicos da foto: preço borrado, "VALOR" sem a primeira letra) */
{ const F = N.lerNotaFoto, cab = 'MERCADO EXEMPLO LTDA\nCNPJ: 11.222.333/0001-81 - I.E: 0000000000000\nCod Descr. Qtd. Unid. Preco Total\n';
  const r = F([cab + '(1 RABADA K 1,554 KG x 23,90 46,46\n; ABOBORA BAIANA KG 0,970 KG x t1,93 5,81\n| COSTELA BOVINA KG 0,980 KG x 241,9) 23,42\nÉ | CARNE PANELA C/ OSSO 1,444 UN x 25,90 34,51\nQTD. TOTAL DE ITENS 4\nAALOR TOTAL R$ 110,20\nCartao de debito 110,20']);
  eq('v90 foto "x": 4 itens', r.itens.length, 4);
  eq('v90 foto "x": total pelo VALOR TOTAL borrado', r.total, 110.2);
  eq('v90 foto "x": preços consertados pela conta', r.itens.map(x => x.unit).join(' '), '29.9 5.99 23.9 23.9');
  eq('v90 foto "x": quantidades', r.itens.map(x => x.qtd + x.un).join(' '), '1.554KG 0.97KG 0.98KG 1.444UN');
  eq('v90 foto "x": confiança alta (soma = total)', r.confianca, 'alta');
  const q = F([cab + '1 ARROZ TIPO 1 5KG 2 UN x 24,90 49,80\n2 FEIJAO PRETO 1KG 1 UN x 8,49 8,49\nVALOR TOTAL R$ 58,29']);
  eq('v90 foto "x": quantidade inteira com "x"', q.itens.map(x => x.nome + ':' + x.qtd + 'x' + x.unit).join(' | '), 'ARROZ TIPO 1 5KG:2x24.9 | FEIJAO PRETO 1KG:1x8.49');
  eq('v90 foto "x": sem "x", número solto não vira quantidade', F([cab + 'BISCOITO 2 PACOTES 3,49 6,98\nTOTAL 6,98']).itens.length, 0); }
/* v91: outros desenhos de cupom (dados inventados): cada um precisa dar os itens certos e a soma igual ao total */
{ const F = N.lerNotaFoto, CAB = 'LOJA EXEMPLO LTDA\nCNPJ: 11.222.333/0001-81\nDOCUMENTO AUXILIAR DA NOTA FISCAL DE CONSUMIDOR ELETRONICA\n';
  const C = require('path').join(__dirname, 'cupons-foto.json'), L = JSON.parse(require('fs').readFileSync(C, 'utf8'));
  L.forEach(function (c) { const r = F([CAB + c.texto]); eq('v91 cupom ' + c.nome + ': itens e total', [r.itens.length, r.total, r.itens.length ? Math.round(r.itens.reduce(function (a, x) { return a + x.total * 100; }, 0)) : 0].join(' '), [c.itens, c.total, Math.round(c.soma * 100)].join(' ')); });
  ['Cartao de Credito 1 X 50,00', 'Tributos Totais Incidentes R$ 7,15', 'QTD. TOTAL DE ITENS 3', 'Rua 2 Lote 10 Casa 3,00 5,00', 'BISCOITO 2 PACOTES 3,49 6,98', 'Mesa 12 Pessoas 4 120,00', 'Troco R$ 50,00', 'Desconto 1 UN 2,00'].forEach(function (l) {
    eq('v91 não é item: ' + l, F([CAB + l + '\nTOTAL R$ 9,99']).itens.length, 0); }); }
/* v91: classificação dos produtos para as análises (nomes inventados) */
{ const P = n => N.padronizar(n).produto, S = n => N.secaoDe(P(n));
  const casos = [['CRAVO DA INDIA 10G', 'Temperos e especiarias'], ['CRAVO INDIA MARCA X 10G', 'Temperos e especiarias'], ['CANELA EM PO 30G', 'Temperos e especiarias'], ['OREGANO 10G', 'Temperos e especiarias'],
    ['AZEITONA 80G VERDE FATIA', 'Azeitona'], ['AZEITONA PRETA S/CAROCO', 'Azeitona'], ['MOSTARDA MARCA Y 180G', 'Mostarda'], ['BICARBONATO 100%', 'Bicarbonato'], ['AMENDOIM TORRADO', 'Amendoim'],
    ['COMBO DOG SIMPLES', 'Lanches'], ['DOG DUPLO', 'Lanches'], ['CACHORRO QUENTE', 'Lanches'], ['HOT DOG', 'Lanches'], ['X SALADA', 'Lanches'], ['MISTO QUENTE', 'Lanches'], ['ESPETINHO', 'Lanches'], ['CAFEZINHO', 'Lanches'],
    ['BOLO DE CENOURA', 'Bolo'], ['BOLO DE MILHO', 'Bolo de milho'], ['ESCOVA DENTAL MACIA', 'Escova dental'], ['FIO DENTAL 50M', 'Fio dental'], ['GUARDANAPO 50UN', 'Guardanapo'], ['PAPEL ALUMINIO 30CM', 'Papel alumínio'],
    ['MOLHO SHOYU 150ML', 'Molhos prontos'], ['PALMITO PUPUNHA', 'Palmito'], ['CASTANHA DE CAJU', 'Castanhas e nozes'], ['PACOCA', 'Paçoca e pé de moleque'], ['DOG CHOW 1KG', 'Ração e petiscos pet'],
    /* o que não é: verdura, flor, tinta, vela, saco, mistura, pão e salsicha do cachorro-quente, milho de pipoca */
    ['FOLHA DE MOSTARDA', 'Mostarda (folha)'], ['CRAVO VERMELHO', 'Cravo vermelho'], ['TINTA LOURO CLARO', 'Tinta louro claro'], ['VELA AROMATICA CANELA', 'Vela aromatica canela'], ['SACO P/ LANCHE', 'Saco p lanche'],
    ['MISTURA PARA BOLO', 'Mistura para bolo'], ['PAO HOT DOG', 'Pão'], ['SALSICHA HOT DOG', 'Salsicha'], ['MILHO DE PIPOCA', 'Milho de pipoca'], ['BISCOITO SALGADO', 'Biscoito'], ['MANTEIGA DE AMENDOIM', 'Pasta de amendoim'],
    ['CHA DE CANELA', 'Chá'], ['DESODORANTE SANITARIO', 'Desodorante sanitario'], ['PIMENTA DEDO DE MOCA', 'Pimenta']];
  eq('v91: cada nome no produto certo', casos.map(c => P(c[0])), casos.map(c => c[1]));
  eq('v91: nada disso cai em "Outros"', ['CRAVO DA INDIA 10G', 'AZEITONA 80G VERDE FATIA', 'MOSTARDA MARCA Y 180G', 'BICARBONATO 100%', 'AMENDOIM TORRADO', 'COMBO DOG SIMPLES', 'SACOLA BIO VERDE'].map(S).filter(x => x === 'Outros'), []);
  eq('v91: sacola fica com o nome e vai para Limpeza', [P('SACOLA BIO VERDE 48X55'), S('SACOLA BIO VERDE')], ['Sacola bio verde', 'Limpeza e descartáveis']);
  /* correção salva: o nome que o próprio app deu cede à regra nova; a correção com outro nome continua valendo */
  /* a correção salva vale sempre em padronizar; só a migração única (apelidosV 91) tira a que era o nome automático de um item que só regra nova reconhece */
  eq('v91: correção salva continua valendo em padronizar', P2('AZEITONA 80G VERDE FATIA', { 'AZEITONA 80G VERDE FATIA': 'Azeitona verde fatia' }), 'Azeitona verde fatia');
  { const m = N.migrarApelidos91({ 'AZEITONA 80G VERDE FATIA': 'Azeitona verde fatia', 'CAMISETA COR LARANJA': 'Camiseta cor laranja', 'COPO LEITE VIDRO': 'Copo leite vidro',
      'AMEND JAP MARCA 145G': 'Amendoim japones', 'TENDER MARCA KG': 'Carne suína', 'LEITE INT 1L': 'Leite integral', 'PILHA AA C 4': 'Pilha' });
    eq('v91 migração: tira só a correção que era o nome automático e que só regra nova reconhece', m.apelidos, { 'CAMISETA COR LARANJA': 'Camiseta cor laranja', 'COPO LEITE VIDRO': 'Copo leite vidro',
      'AMEND JAP MARCA 145G': 'Amendoim japones', 'TENDER MARCA KG': 'Carne suína', 'LEITE INT 1L': 'Leite integral', 'PILHA AA C 4': 'Pilha' });
    eq('v91 migração: "É outro produto" dado a uma regra de antes continua valendo', [P2('CAMISETA COR LARANJA', m.apelidos), P2('COPO LEITE VIDRO', m.apelidos)], ['Camiseta cor laranja', 'Copo leite vidro']);
    eq('v91 migração: nome escolhido pela pessoa nunca muda (o cartão dele continua), e ganha a seção pelo nome', [P2('AMEND JAP MARCA 145G', m.apelidos), N.secaoDe('Amendoim japones'), N.secaoDe('Cachorro quente'), N.secaoDe('Leite integral')], ['Amendoim japones', 'Doces e lanches', 'Lanches', 'Frios, laticínios e ovos']);
    eq('v91 migração: nome escolhido continua mesmo quando uma regra nova reconhece o nome', N.migrarApelidos91({ 'DOG FRANGO': 'Cachorro quente', 'TODDYNHO 200ML': 'Lanche escola', 'CAPSULA DOLCE GUSTO': 'Cafezinho', 'FLOR ARRANJO': 'Cravo', 'KIT CHURRASCO 5KG': 'Combo churrasco' }).mudou, 0);
    eq('v91 migração: "É outro produto" dado ao frango no DOG FRANGO vai para Lanches (a regra nova reconhece pelo começo); a camiseta laranja continua', N.migrarApelidos91({ 'DOG FRANGO': 'Dog frango', 'CAMISETA COR LARANJA': 'Camiseta cor laranja' }).apelidos, { 'CAMISETA COR LARANJA': 'Camiseta cor laranja' });
    eq('v91 migração: a regra de antes é a da v90 (DOG CHOW e mistura para bolo não eram reconhecidos)', N.migrarApelidos91({ 'MISTURA P BOLO': 'Mistura p bolo' }).apelidos, {});
    eq('v91: seção pelo nome só no começo (a camiseta laranja não é hortifrúti)', N.secaoDe('Camiseta cor laranja'), 'Outros');
    eq('v91 migração: sem nada para mudar', N.migrarApelidos91({ 'PILHA AA C 4': 'Pilha' }).mudou, 0); }
  /* v95: frango é frango: a correção que era só o nome automático do filé de peito (ou do contra filé abreviado) sai; nome escolhido continua */
  { const m = N.migrarApelidos95({ 'FILE DE PEITO SADIA 1KG': 'File de peito sadia', 'CFILE BOV KG': 'Cfile bov', 'FILE DE PEITO DE PERU': 'File de peito de peru', 'FILE PEITO GRELHADO': 'Almoço escola', 'PILHA AA C 4': 'Pilha' });
    eq('v95 migração: filé de peito e contra filé abreviado com o nome automático vão para o produto da regra', m.apelidos, { 'FILE DE PEITO DE PERU': 'File de peito de peru', 'FILE PEITO GRELHADO': 'Almoço escola', 'PILHA AA C 4': 'Pilha' });
    eq('v95 migração: depois dela o filé de peito é Frangos e aves', [P2('FILE DE PEITO SADIA 1KG', m.apelidos), P2('CFILE BOV KG', m.apelidos), P2('FILE PEITO GRELHADO', m.apelidos)], ['Frangos e aves', 'Carne bovina', 'Almoço escola']);
    eq('v95 migração: sem nada para mudar', N.migrarApelidos95({ 'PILHA AA C 4': 'Pilha' }).mudou, 0); }
  eq('v91: correção do usuário continua valendo', [P2('TENDER MARCA KG', { 'TENDER MARCA KG': 'Carne suína' }), P2('LEITE INT 1L', { 'LEITE INT 1L': 'Leite integral' })], ['Carne suína', 'Leite integral']);
  function P2(n, ap) { return N.padronizar(n, ap).produto; }
  /* cortes com nome em cada grupo (mesmo com um só), e seção pelo tipo do gasto para o que o app não conhece */
  const C2 = [{ data: '2026-12-20', loja: 'Barraca', ref: { categoria: 'iFood e lanches' }, itens: [{ nome: 'COMBO DOG SIMPLES', qtd: 1, un: 'UN', unit: 15, total: 15 }, { nome: 'MOLHO DUPLO', qtd: 1, un: 'UN', unit: 2, total: 2 }] },
    { data: '2026-12-21', loja: 'Mercado A', ref: { categoria: 'Mercado' }, itens: [{ nome: 'FIGADO BOVINO', qtd: 0.84, un: 'KG', unit: 20, total: 16.8 }, { nome: 'BISTECA SUINA', qtd: 1, un: 'KG', unit: 25, total: 25 }, { nome: 'PANCETA SUINA', qtd: 1, un: 'KG', unit: 30, total: 30 }, { nome: 'PRODUTO XPTO', qtd: 1, un: 'UN', unit: 3, total: 3 }] },
    { data: '2026-12-22', loja: 'Farmacia B', ref: { categoria: 'Farmácia' }, itens: [{ nome: 'REMEDIO QUALQUER 500MG', qtd: 1, un: 'UN', unit: 9, total: 9 }] },
    { data: '2026-12-23', loja: 'Loja C', ref: { categoria: 'Presentes' }, itens: [{ nome: 'MOLHO DUPLO', qtd: 1, un: 'UN', unit: 2, total: 2 }] }];
  const rp = N.resumoProdutos(C2), ac = pr => rp.find(p => p.produto === pr);
  eq('v91: carne suína com os cortes, do maior gasto', ac('Carne suína').cortes.map(x => x.nome), ['Panceta', 'Bisteca']);
  eq('v91: miúdo com o nome mesmo sendo um só', ac('Miúdos bovinos').cortes, [{ nome: 'Fígado', gasto: 16.8 }]);
  eq('v91: produto fora dos grupos não tem cortes; Lanches tem os itens', [ac('Produto xpto').cortes, ac('Lanches').cortes.map(x => x.nome)], [undefined, ['Combo dog simples']]);
  eq('v91: seção pelo tipo do gasto', [N.secaoDoResumo(ac('Lanches')), N.secaoDoResumo(ac('Remedio qualquer 500mg')), N.secaoDoResumo(ac('Produto xpto'))], ['Lanches', 'Farmácia', 'Outros']);
  eq('v91: item comprado em dois tipos de gasto fica em "Outros"', N.secaoDoResumo(ac('Molho duplo')), 'Outros');
  eq('v91: só no lanche, vai para Lanches', N.secaoDoResumo(N.resumoProdutos(C2.slice(0, 1)).find(p => p.produto === 'Molho duplo')), 'Lanches');
  eq('v91: compra sem tipo de gasto não quebra', N.secaoDoResumo(N.resumoProdutos([{ data: '2026-12-01', itens: [{ nome: 'PRODUTO XPTO', qtd: 1, total: 3 }] }])[0]), 'Outros'); }
  /* revisão fria: palavra no meio do nome é sabor, cor ou perfume (fica com o tipo do gasto); colorau; bolo confeitado; folha de mostarda; DOG */
  const meio = ['LAVA LOUCAS ALECRIM', 'TINTURA LOURO CLARO', 'MEIA CANELA ALTA', 'CAPPUCCINO CANELA 200G', 'CREAM CHEESE ERVAS FINAS', 'CAMISA MOSTARDA M', 'CALCINHA FIO DENTAL',
    'CREME PENTEAR CASTANHA', 'SUPORTE BOLO', 'ESPETINHO BAMBU C/50', 'PALITO ESPETINHO', 'MOLHO CACHORRO QUENTE 340G', 'XICARA CAFEZINHO', 'PORTA GUARDANAPO INOX', 'TAPETE ABSORVENTE PET', 'DESOD SANIT PEDRA', 'XAROPE GUACO'];
  /* v95: cream cheese ganhou produto (laticínio); as ervas finas continuam sem virar tempero */
  eq('v91 revisão: no meio do nome não vira o produto novo', meio.map(n => N.secaoDe(P(n))), meio.map(n => /^CREAM CHEESE/.test(n) ? 'Frios, laticínios e ovos' : 'Outros'));
  /* v95: produto que nenhuma regra reconhece ganha a seção pelo começo do nome (antes ficava em Outros); o meio do nome continua sem decidir */
  { const sob = [['SAB PROTEX ERVA DOCE 85G', 'Higiene'], ['EMPADA DE PALMITO', 'Pratos prontos'], ['VINHO TINTO 750ML', 'Bebidas'], ['COCA LATA', 'Bebidas'], ['WAFER BAUDUCCO 140G', 'Doces e lanches'],
      ['AREIA GATO 4KG', 'Pet'], ['BIFINHO KELDOG 65G', 'Pet'], ['BISNAGUINHA 300G', 'Padaria'], ['SELF SERVICE KG', 'Pratos prontos'], ['LENCO UMEDECIDO 48UN', 'Higiene'], ['NESTON VITAMINA 280ML', 'Frios, laticínios e ovos'],
      ['SALSA MC', 'Hortifrúti'], ['FAROFA DOURADA', 'Mercearia'], ['DESODORANTE SANITARIO', 'Limpeza e descartáveis'], ['AREIA MEDIA M3', 'Outros'], ['GARRAFA PET 2L', 'Outros'], ['PATE GOURMET 85G', 'Outros'],
      ['BOV PE DE MOLEQUE', 'Outros'], ['CAMISA MOSTARDA M', 'Outros']];
    /* a seção na tela (secaoDoResumo), num gasto de Mercado; secaoDe continua igual (alimenta a seção pelo tipo do gasto e o que vira lanche) */
    const naTela = (n, cat) => { const rp = N.resumoProdutos([{ data: '2026-12-01', loja: 'L', ref: { categoria: cat || 'Mercado' }, itens: [{ nome: n, qtd: 1, un: 'UN', unit: 5, total: 5 }] }]); return rp.map(p => p.produto + ' · ' + N.secaoDoResumo(p)).join(', '); };
    const secTela = (n, cat) => naTela(n, cat).split(' · ').pop();
    eq('v95: seção pelo começo do nome', sob.map(x => secTela(x[0])), sob.map(x => x[1]));
    eq('v95: secaoDe não muda com a sobra', ['VINHO TINTO 750ML', 'SAB PROTEX ERVA DOCE 85G', 'AREIA GATO 4KG'].map(n => N.secaoDe(P(n))), ['Outros', 'Outros', 'Outros']);
    /* revisão fria: o tipo do gasto vem antes da sobra (restaurante e farmácia ficam como eram) */
    eq('v95: tipo do gasto antes da sobra', [naTela('SELF SERVICE KG', 'Restaurante'), naTela('COCA LATA', 'Restaurante'), naTela('SONHO UN', 'Restaurante'), naTela('PROTETOR SOLAR 200ML', 'Farmácia')],
      ['Self service · Lanches', 'Coca lata · Bebidas', 'Sonho · Lanches', 'Protetor solar · Farmácia']);
    eq('v95: sabão de roupa não é sabonete', ['SAB EM BARRA YPE 5X180G', 'SAB TIXAN 1KG', 'SAB ROUPA', 'SAB MINUANO', 'SAB NEUTRO 1KG', 'SAB DOVE 90G', 'SAB LUX 85G'].map(n => secTela(n)), ['Outros', 'Outros', 'Outros', 'Outros', 'Outros', 'Higiene', 'Higiene']);
    eq('v95: filé de peito de outra espécie fica como era', ['FILE DE PEITO DE PERU SADIA', 'FILE PEITO PERU DEF', 'FILE DE PEITO SUINO'].map(P), ['Peito de peru', 'Peito de peru', 'Carne suína']);
    /* 2ª revisão fria: filé de peito de outra espécie (em qualquer ponto do nome) e mais falsos positivos */
    eq('v95: filé de peito de cordeiro e de peixe', ['FILE DE PEITO DE CORDEIRO', 'FILE PEITO BACALHAU', 'FILE PEITO SALMAO', 'FILE PEITO MERLUZA', 'FILE DE PEITO DEFUMADO', 'FILE DE PEITO SADIA 1KG'].map(n => naTela(n)),
      ['Cordeiro e cabrito · Carnes e peixes', 'Peixes · Carnes e peixes', 'Peixes · Carnes e peixes', 'Peixes · Carnes e peixes', 'File de peito defumado · Outros', 'Frangos e aves · Carnes e peixes']);
    /* revisões Fable: nomes originais na sobra, exceções nas regras, mais falsos positivos e nomes comuns */
    eq('v95: sobra pelos nomes originais e exceções nas regras', ['SALSA MACO', 'COMIDA A QUILO', 'CHA GELADO LEAO 450ML', 'FEIJOADA LATA 430G', 'FEIJAO PRETO P FEIJOADA', 'ABACAXI EM CALDA', 'UVA PASSA 200G', 'DOCE DE BANANA', 'BANANA PRATA'].map(n => secTela(n)),
      ['Hortifrúti', 'Pratos prontos', 'Bebidas', 'Pratos prontos', 'Mercearia', 'Mercearia', 'Mercearia', 'Doces e lanches', 'Hortifrúti']);
    eq('v95: ferragem, chuveiro, sabão de roupa e carro', ['ROSCA INOX 1/2', 'ROSCA 1/2 PVC', 'ROSCA LAMPADA E27', 'ROSCA CASEIRA', 'CORONA 220V CHUVEIRO', 'SAB GLICERINA YPE BARRA 5UN', 'SAB ERVA DOCE BARRA ROUPA', 'SAB DOVE 90G', 'DESODORANTE CARRO', 'BARRINHA DE CABELO', 'SAB CARINHO PET', 'PUDIM ROYAL BAUNILHA 50G'].map(n => secTela(n)),
      ['Outros', 'Outros', 'Outros', 'Padaria', 'Outros', 'Outros', 'Outros', 'Higiene', 'Outros', 'Outros', 'Pet', 'Outros']);
    eq('v95: nomes comuns que ficavam em Outros', ['PANETONE BAUDUCCO 400G', 'AREIA P/ GATOS 4KG', 'BEB LACTEA', 'PROT SOLAR', 'CHOPP', 'RED BULL 250ML', 'BRIGADEIRO', 'EMPADINHA', 'ENXAGUANTE BUCAL', 'C/FILE KG', 'CTR FILE', 'FILEZINHO DE PEITO SADIA'].map(n => secTela(n)),
      ['Padaria', 'Pet', 'Frios, laticínios e ovos', 'Higiene', 'Bebidas', 'Bebidas', 'Doces e lanches', 'Pratos prontos', 'Higiene', 'Carnes e peixes', 'Carnes e peixes', 'Carnes e peixes']);
    {const pet = N.resumoProdutos([{ data: '2026-12-01', loja: 'L', ref: { categoria: 'Pet shop' }, itens: [{ nome: 'FILE DE PEITO DESIDRATADO 50G', qtd: 1, un: 'UN', unit: 5, total: 5 }, { nome: 'FILE DE PEITO SADIA 1KG', qtd: 1, un: 'UN', unit: 5, total: 5 }] }]).map(p => N.secaoDoResumo(p));
      eq('v95: filé de peito comprado no pet shop é do pet', pet, ['Pet', 'Pet']);}
    eq('v95: contra filé abreviado tem o nome do corte', ['CFILE BOV KG', 'C/FILE KG', 'CTR FILE', 'CONTRA FILE'].map(n => N.nomeDoItem(n)), ['Contra filé', 'Contra filé', 'Contra filé', 'Contra filé']);
    eq('v95: mais falsos positivos', ['SAB GLICERINADO YPE', 'DESODORANTE PISO', 'ALGODAO CRU', 'TAPETE SANITARIO BANHEIRO', 'PUDIM MIX', 'ACAI EM PO', 'BUFFET INFANTIL', 'TAPETE HIGIENICO PET 30UN'].map(n => secTela(n)),
      ['Outros', 'Limpeza e descartáveis', 'Outros', 'Outros', 'Outros', 'Outros', 'Outros', 'Pet']);
    eq('v95: falsos positivos da sobra', ['SONHO DE VALSA 20G', 'ALGODAO DOCE', 'ROSCA INTERNA', 'ROSCA PARA PIA', 'ROSCA PRESTIGIO', 'CORONA DUCHA 220V', 'CORONA LONG NECK 330ML', 'SAQUE PIX', 'SAQUE 24H'].map(n => secTela(n)),
      ['Doces e lanches', 'Doces e lanches', 'Outros', 'Outros', 'Padaria', 'Outros', 'Bebidas', 'Outros', 'Outros']);
    eq('v95: filé de peito e contra filé abreviado', ['FILE DE PEITO SADIA 1KG', 'CFILE BOV KG'].map(P), ['Frangos e aves', 'Carne bovina']);
    /* revisões Fable do app inteiro */
    eq('v95 Fable: BOV, frango abreviado e pet', ['BISTECA BOV KG', 'FILE BOV KG', 'PEITO S/OSSO KG', 'ASA KG', 'DRUMETE KG', 'FRG INTEIRO', 'FILE PTO KG', 'FRANGO SOPA', 'KELDOG FILE DE PEITO 60G', 'BIFINHO FRANGO 500G', 'GOLDEN GATOS FRANGO 3KG', 'CHESTER KG'].map(P),
      ['Carne bovina', 'Carne bovina', 'Frangos e aves', 'Frangos e aves', 'Frangos e aves', 'Frangos e aves', 'Frangos e aves', 'Frangos e aves', 'Ração e petiscos pet', 'Ração e petiscos pet', 'Ração e petiscos pet', 'Frangos e aves']);
    eq('v95 Fable: falsos positivos', ['CAPPUCCINO 3 CORACOES 200G', 'CIGARRO CHESTERFIELD', 'SOPA DE FRANGO', 'CUP NOODLES FRANGO', 'MATA CUPIM 900ML', 'PATINHO DE BORRACHA', 'NECTARINA KG', 'PARAFUSO 6MM', 'LUVA SOLDAVEL 25MM', 'PEITO DE PERU S OSSO', 'BOV PE DE MOLEQUE'].map(P).map(x => /Frangos|Carne bovina|Miúdos|Suco|Macarrão|^Luva$/.test(x) ? 'errado: ' + x : 'ok'),
      ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok']);
    eq('v95 Fable: produtos certos', ['BEB LACTEA BATAVO MORANGO 900G', 'NECTAR DEL VALLE', 'MACARRAO PARAFUSO 500G', 'LUVA LATEX M', 'PALETA MEXICANA MORANGO', 'CUPIM KG', 'PATINHO MOIDO'].map(P),
      ['Bebida láctea', 'Suco', 'Macarrão', 'Luva', 'Sorvete', 'Carne bovina', 'Carne bovina']);
    eq('v95 Fable: bebida no restaurante é Bebidas', [secTela('VINHO TINTO', 'Restaurante'), secTela('HEINEKEN LONG NECK', 'Restaurante'), secTela('BEB LACTEA BATAVO', 'Mercado')], ['Bebidas', 'Bebidas', 'Frios, laticínios e ovos']);
    eq('v95 Fable: contra filé abreviado não vira filé mignon', ['C/FILE MIGNON', 'C/FILE KG'].map(n => N.nomeDoItem(n)), ['Filé mignon', 'Contra filé']);
    { const m = N.migrarApelidos95({ 'ASA KG': 'Asa', 'FILE BOV KG': 'File bov', 'C FILE MIGNON': 'C file mignon', 'BISTECA BOV KG': 'Minha bisteca' }).apelidos;
      eq('v95 Fable: migração só tira o nome automático antigo', Object.keys(m).sort(), ['BISTECA BOV KG', 'C FILE MIGNON']); }
    { const C = [{ data: '2026-11-01', loja: 'R', ref: { categoria: 'Restaurante' }, itens: [{ nome: 'COCA LATA', qtd: 1, un: 'UN', unit: 6, total: 6 }] }, { data: '2026-12-01', loja: 'M', ref: { categoria: 'Mercado' }, itens: [{ nome: 'COCA LATA', qtd: 1, un: 'UN', unit: 5, total: 5 }] }];
      const sb = N.sobrasGasto(C, {}), so = N.resumoProdutos([C[1]], { sobras: sb });
      eq('v95 Fable: seção da sobra não muda com o período', so.map(p => N.secaoDoResumo(p)), N.resumoProdutos(C, {}).map(p => N.secaoDoResumo(p))); }
    /* 3ª revisão */
    eq('v95 rev3: paleta de sorvete, pet, BOV no começo, bebida láctea abreviada', ['PALETA MEX. LIMAO', 'PALETA MORANGO', 'PALETA NINHO C/ NUTELLA', 'PALETA BOV KG', 'PALETA SUINA KG', 'BISCOITO P/ CAES CARNE', 'BISC DOG CARNE', 'SACHE PREMIER FRANGO', 'FRANGO DESFIADO PET', 'ORELHA BOV DESIDRATADA', 'BOV MOIDA 1KG', 'BEB LACT MOR', 'BEB LAC CHOC'].map(P),
      ['Sorvete', 'Sorvete', 'Sorvete', 'Carne bovina', 'Carne suína', 'Ração e petiscos pet', 'Ração e petiscos pet', 'Ração e petiscos pet', 'Ração e petiscos pet', 'Ração e petiscos pet', 'Carne bovina', 'Bebida láctea', 'Bebida láctea']);
    eq('v95 rev3: sem falso positivo', ['BISCOITO MAIZENA', 'AGUA MINERAL PET 1,5L', 'HOT DOG FRANGO', 'FIGADO BOVINO KG', 'PEIXINHO KG', 'LEITE INTEGRAL 1L', 'COCO SECO UN', 'BOV PE DE MOLEQUE'].map(P),
      ['Biscoito', 'Água mineral', 'Lanches', 'Miúdos bovinos', 'Carne bovina', 'Leite', 'Coco', 'Bov pe de moleque']);
    eq('v95 rev3: coco, rosca, nectarina, aquário', [secTela('DOCE DE COCO'), secTela('COCO RALADO 100G'), secTela('ROSCA DE LEITE'), secTela('NECTARINA KG'), P('PEIXINHO DOURADO AQUARIO') === 'Carne bovina' ? 'carne' : 'ok'],
      ['Doces e lanches', 'Mercearia', 'Padaria', 'Hortifrúti', 'ok']);
    eq('v95 rev3: nomes dos itens', ['CAFE 3 CORACOES 500G', 'COMIDA A QUILO', 'COMIDA POR KG', 'PEITO FRG S OSSO', 'PEITO S/OSSO KG', 'PEITO FRANGO S/OSSO', 'FILE PEITO FRANGO', 'FL PEITO KG', 'FGO PASSARINHO', 'FRANGO KG', 'COSTELA BOV C/OSSO', 'VITAMINA A'].map(n => N.nomeDoItem(n)),
      ['Café 3 corações', 'Comida', 'Comida', 'Peito sem osso', 'Peito sem osso', 'Peito sem osso', 'Filé de peito', 'Filé de peito', 'Frango passarinho', 'Frango', 'Costela com osso', 'Vitamina a']);
    eq('v95 rev3: migração tira o nome automático da bebida láctea abreviada', Object.keys(N.migrarApelidos95({ 'BEB LACT MOR': 'Beb lact mor', 'BEB LACT MOR 2': 'Iogurte da casa' }).apelidos), ['BEB LACT MOR 2']);
    /* v96: achados dos revisores da v95 */
    eq('v96: fruta com embalagem, peso ou marca antes continua fruta', ['PENCA DE BANANA', 'CACHO DE UVA', 'CAIXA DE MORANGO', 'SACO DE LARANJA 5KG', 'DUZIA DE LARANJA', 'MEIA MELANCIA', 'MEIO MAMAO', 'GRANEL BANANA PRATA KG', 'REDE LARANJA 3KG', 'FR MACA GALA KG', 'KG DE MACA', 'DUAS MANGAS', 'BENASSI LARANJA PERA KG'].map(P),
      ['Banana', 'Uva', 'Morango', 'Laranja', 'Laranja', 'Melancia', 'Mamão', 'Banana', 'Laranja', 'Maçã', 'Maçã', 'Manga', 'Laranja']);
    eq('v96: regras novas sem falso positivo', ['HEINEKEN LT ZERO 350ML', 'FRALDA PAMPERS M 6 A 10 KG', 'OSSINHO SUINO DEFUMADO KG', 'PAPINHA NESTLE FRUTAS SORTIDAS', 'NESTLE CHOC PRESTIGIO COCO', 'VIGOR QUEIJO PARMESAO NATURAL', 'SABAO LIQ PROTEX 250ML', 'ROSQUINHA DE NATA MABEL 400G', 'FARINHA DE ARROZ 1KG'].map(P).map(x => /^(Leite|Carne bovina|Ração|Iogurte|Sabão em barra|Nata|Arroz)$/.test(x) ? 'ERRADO ' + x : 'ok'),
      ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok']);
    eq('v96: o que já era certo continua', ['DANONINHO MORANGO', 'LT UHT INT 1L', 'FRALDA BOV KG', 'NATA 300G', 'VIGOR MORANGO 170G', 'SAB LIQ OMO 3L'].map(P), ['Iogurte', 'Leite', 'Carne bovina', 'Nata', 'Iogurte', 'Sabão líquido']);
    { const cp = (d, itens) => ({ data: d, loja: 'L', itens: itens });
      const it = N.itensDosProdutos([cp('2026-12-01', [{ nome: 'SALSICHA SADIA 500G', qtd: 1, un: 'UN', unit: 12, total: 12 }, { nome: 'SALSICHA PERDIGAO 500G', qtd: 1, un: 'UN', unit: 8, total: 8 }, { nome: 'COCA COLA 2L', qtd: 1, un: 'UN', unit: 10, total: 10 }, { nome: 'COCA COLA LATA 350ML', qtd: 6, un: 'UN', unit: 3.5, total: 21 }])], {});
      const sal = it.find(p => p.produto === 'Salsicha'), coca = it.filter(p => p.base === 'L').reduce((a, p) => a.concat(p.itens), []);
      eq('v96: preço por item separa a marca (salsicha Sadia × Perdigão)', sal && sal.itens.map(y => y.marca).sort(), ['PERDIGAO', 'SADIA']);
      eq('v96: preço por item separa o tamanho da embalagem (2 L × lata)', coca.map(y => y.tam).sort(), [0.35, 2]); }
    { const r = N.comprasProduto([{ data: '2026-12-01', loja: 'L', itens: [{ nome: 'PATINHO KG', qtd: 0.565, un: 'KG', unit: 51.9, total: 29.32 }] }], {}, 'Carne bovina');
      eq('v96: preço da compra é o da nota (R$ 51,90, não 51,89)', r[0] && r[0].compras[0].unit, 51.9); }
    /* 4ª revisão */
    eq('v95 rev4: o sabor depois da marca não é a fruta', ['DANONINHO MORANGO', 'VIGOR MORANGO 170G', 'TANG UVA', 'REFR PO TANG LARANJA', 'SUKITA LARANJA 2L', 'H2OH LIMAO', 'KAPO UVA', 'MAGUARY MARACUJA', 'CHA GELADO LIMAO 1,5L', 'MATTE LEAO LIMAO', 'NESQUIK MORANGO'].map(P),
      ['Iogurte', 'Iogurte', 'Refresco', 'Refresco', 'Refrigerante', 'Refrigerante', 'Suco', 'Suco', 'Chá gelado', 'Chá gelado', 'Achocolatado']);
    eq('v95 rev4: a fruta que abre o nome continua fruta', ['MORANGO BDJ', 'FLV LIMAO TAHITI', 'BDJ MORANGO', 'BANANA PRATA KG', 'KG LARANJA PERA', 'COCO SECO UN', 'UVA THOMPSON'].map(P),
      ['Morango', 'Limão', 'Morango', 'Banana', 'Laranja', 'Coco', 'Uva']);
    eq('v95 rev4: laticínios, carnes e falsos positivos', ['NATA 300G', 'RICOTA KG', 'CREAM CHEESE PHILADELPHIA', 'PROVOLONE', 'APRES SADIA', 'APRESUNTADO DE PERU', 'MORT PERDIGAO KG', 'LT UHT INT 1L', 'CALABRESA KG', 'MUSC BOV KG', 'FRALDA BOV KG', 'BOMBOM ALCATRA KG', 'BOMBOM GAROTO 250G', 'FRALDA PAMPERS G', 'CARNE DE SOJA', 'AGUA OXIGENADA 10V', 'AGUA MINERAL 500ML', 'KIT FEIJOADA', 'ABACAXI CALDA'].map(P),
      ['Nata', 'Ricota', 'Cream cheese', 'Queijo', 'Apresuntado', 'Apresuntado', 'Mortadela', 'Leite', 'Linguiça', 'Carne bovina', 'Carne bovina', 'Carne bovina', 'Chocolate', 'Fralda', 'Proteína de soja', 'Agua oxigenada 10v', 'Água mineral', 'Kit feijoada', 'Fruta em calda']);
    eq('v95 rev4: batata frita do lanche continua batata (vira Lanches); congelada não é hortifrúti', [P('BATATA FRITA'), secTela('BATATA FRITA CONG MC CAIN'), secTela('TOMATE PELADO LATA'), secTela('POLPA MARACUJA')], ['Batata', 'Pratos prontos', 'Mercearia', 'Hortifrúti']);
    eq('v95 rev4: o mesmo corte com o mesmo nome', ['COXA SOBRECOXA KG', 'COXA/SOBRECOXA FGO KG', 'COXA C/SOBRECOXA SEARA 1KG', 'FRG COXA SOBRECOXA KG', 'CORACAO FGO KG', 'CORACAO DE FRANGO', 'FILE TILAPIA', 'TILAPIA FILE KG', 'MOIDA BOV KG', 'LING TOSCANA KG', 'FRANGO INTEIRO', 'MANTEIGA S/SAL'].map(n => N.nomeDoItem(n)),
      ['Coxa e sobrecoxa', 'Coxa e sobrecoxa', 'Coxa e sobrecoxa', 'Coxa e sobrecoxa', 'Coração', 'Coração', 'Filé de tilápia', 'Filé de tilápia', 'Carne moída', 'Linguiça toscana', 'Frango inteiro', 'Manteiga sem sal']);
    { const it = N.itensDosProdutos([{ data: '2026-12-01', loja: 'L', itens: [{ nome: 'CAFE PILAO 500G', qtd: 2, un: 'UN', total: 40 }, { nome: 'CAFE MELITTA 500G', qtd: 1, un: 'UN', total: 30 }] }], {}).find(p => p.produto === 'Café');
      eq('v95 rev4: itens de cada produto (café por marca)', it && it.itens.map(y => y.nome + ' ' + y.gasto).sort(), ['Café melitta 30', 'Café pilao 40']); }
    eq('v95: nome da seção na tela', [N.rotuloSecao('Carnes e peixes'), N.rotuloSecao('Padaria')], ['Carnes, peixes e aves', 'Padaria']); }
  const rev = [['COLORAU 100G', 'Temperos e especiarias'], ['TEMP COLORAU 80G', 'Temperos e especiarias'], ['BOLO CONFEITADO MORANGO KG', 'Bolo'], ['BOLO CENOURA BANDEJA 400G', 'Bolo'], ['MIST BOLO LARANJA', 'Mistura para bolo'],
    ['MOSTARDA MACO', 'Mostarda (folha)'], ['HORT MOSTARDA', 'Mostarda (folha)'], ['MOSTARDA MARCA Y 180G', 'Mostarda'], ['DESOD AMB BOM AR', 'Odorizador'], ['CANELA BOVINA KG', 'Carne bovina'], ['ERVA DOCE CHA 10G', 'Chá'],
    ['DOG', 'Lanches'], ['DOG CALABRESA', 'Lanches'], ['DOGAO COMPLETO', 'Lanches'], ['CACH QUENTE', 'Lanches'], ['DOG FRANGO', 'Lanches'], ['X PICANHA', 'Lanches'], ['DOG ESPECIAL RACAO 10KG', 'Ração e petiscos pet'], ['DOG SHOP PET', 'Dog shop pet'],
    ['PIM REINO MOIDA 50G', 'Temperos e especiarias'], ['PIMENTA DA JAMAICA', 'Temperos e especiarias'], ['NOZ PECA', 'Castanhas e nozes'], ['AMEND TORRADO', 'Amendoim'], ['BICARB SODIO', 'Bicarbonato'], ['ESC DENTAL', 'Escova dental'],
    ['DES AERO MARCA', 'Desodorante'], ['ABS SEMPRE LIVRE', 'Absorvente'], ['PAP ALUMINIO', 'Papel alumínio'], ['MOLHO P/ SALADA', 'Molhos prontos'], ['PASTA DE AMENDOIM 500G', 'Pasta de amendoim'], ['ALHO PORO', 'Alho-poró'], ['ALHO EM PO', 'Temperos e especiarias']];
  eq('v91 revisão: cada nome no produto certo', rev.map(c => P(c[0])), rev.map(c => c[1]));
  /* aviso de preço: o cravo não é comparado com o orégano, nem o X-salada com o cafezinho */
  const histG = [{ data: '2026-11-01', loja: 'A', itens: [{ nome: 'OREGANO 10G', qtd: 1, un: 'UN', unit: 2, total: 2 }, { nome: 'CAFEZINHO', qtd: 1, un: 'UN', unit: 3, total: 3 }] }];
  eq('v91 revisão: sem aviso de preço entre itens diferentes do mesmo grupo', N.alertasPreco({ data: '2026-12-01', loja: 'B', itens: [{ nome: 'CRAVO DA INDIA 10G', qtd: 1, un: 'UN', unit: 6, total: 6 }, { nome: 'X SALADA', qtd: 1, un: 'UN', unit: 25, total: 25 }] }, histG, {}).filter(a => a.tipo === 'mais_caro').length, 0);
  /* lanche e restaurante: o que seria carne, hortifrúti, padaria… é lanche; bebida continua; produto digitado continua */
  { const CL = [{ data: '2026-12-10', loja: 'Lanchonete', ref: { categoria: 'iFood e lanches' }, itens: [{ nome: 'HAMBURGUER', qtd: 1, un: 'UN', total: 20 }, { nome: 'BATATA FRITA', qtd: 1, un: 'UN', total: 12 }, { nome: 'REFRIGERANTE LATA', qtd: 1, un: 'UN', total: 6 }, { nome: 'SUCO X', produto: 'Suco', qtd: 1, un: 'UN', total: 8 }] }];
    eq('v91 revisão: comprado no lanche vira Lanches (bebida e produto digitado continuam)', N.resumoProdutos(CL).map(p => p.produto).sort(), ['Lanches', 'Refrigerante', 'Suco']);
    eq('v91 revisão: o mesmo item no mercado continua no produto', N.resumoProdutos([{ data: '2026-12-10', loja: 'M', ref: { categoria: 'Mercado' }, itens: [{ nome: 'BATATA KG', qtd: 1, un: 'KG', total: 6 }] }]).map(p => p.produto), ['Batata']); }
  /* seção: produto conhecido não muda de seção; categoria parecida vai para a seção que já existe; a seção vem do histórico todo */
  { const C3 = [{ data: '2026-12-01', loja: 'M', ref: { categoria: 'Mercado' }, itens: [{ nome: 'OVOS BRANCOS 12UN', qtd: 1, un: 'UN', total: 15 }] }, { data: '2026-12-02', loja: 'F', ref: { categoria: 'Farmácia' }, itens: [{ nome: 'OVO X', produto: 'Ovo', qtd: 1, un: 'UN', total: 2 }] }];
    eq('v91 revisão: Ovos continua em Frios, laticínios e ovos', N.resumoProdutos(C3).map(p => N.secaoDoResumo(p)), ['Frios, laticínios e ovos']);
    const C4 = [{ data: '2026-12-03', loja: 'P', ref: { categoria: 'Pets' }, itens: [{ nome: 'BRINQUEDO XPTO', qtd: 1, un: 'UN', total: 10 }] }];
    eq('v91 revisão: categoria Pets vai para a seção Pet', N.secaoDoResumo(N.resumoProdutos(C4)[0]), 'Pet');
    const CH = [{ data: '2026-11-03', loja: 'L', ref: { categoria: 'iFood e lanches' }, itens: [{ nome: 'MOLHO DUPLO', qtd: 1, un: 'UN', total: 2 }] }, { data: '2026-12-03', loja: 'M', ref: { categoria: 'Mercado' }, itens: [{ nome: 'MOLHO DUPLO', qtd: 1, un: 'UN', total: 2 }] }];
    const sh = N.secoesGasto(CH), so = N.secoesGasto(CH.slice(0, 1));
    eq('v91 revisão: seção pelo histórico, igual em qualquer período', [N.secaoDoResumo(N.resumoProdutos(CH.slice(0, 1), { secoes: sh })[0]), N.secaoDoResumo(N.resumoProdutos(CH.slice(0, 1), { secoes: so })[0])], ['Outros', 'Lanches']); }
  /* revisão 2 */
  const rev2 = [['COMBO SHAMPOO COND', 'Shampoo'], ['COMBO FRALDA', 'Fralda'], ['COMBO CERVEJA', 'Cerveja'], ['COMBO LEITE 12UN', 'Leite'], ['COMBO COXA SOBRECOXA 5KG', 'Frangos e aves'], ['COMBO 1', 'Lanches'], ['COMBO FAMILIA', 'Lanches'], ['COMBO DOG SIMPLES', 'Lanches'], ['COMBO X SALADA', 'Lanches'],
    ['DOG EXCELLENCE ADULTO 15KG', 'Dog excellence adulto'], ['DOG MENU SACHE', 'Dog menu sache'], ['DOG CLEAN SHAMPOO 500ML', 'Shampoo'], ['COND ALECRIM 325ML', 'Condicionador'], ['COND CANELA', 'Condicionador'], ['X BOX CONTROLE', 'X box controle'], ['BARBECUE RUFFLES', 'Salgadinho'],
    ['MACADAMIA COND 300ML', 'Condicionador'], ['EMPADA AZEITONA', 'Empada azeitona'], ['COLGATE BICARBONATO', 'Colgate bicarbonato'], ['MOSTARDA CRESPA', 'Mostarda (folha)'], ['MISTURA P BOLO 400G', 'Mistura para bolo'], ['AZEIT PTA FAT', 'Azeitona'], ['AZEIT VDE', 'Azeitona'],
    ['XIS SALADA', 'Lanches'], ['X-BACON', 'Lanches'], ['TEMP BAIANO', 'Temperos e especiarias'], ['CONDIMENTO MISTO', 'Temperos e especiarias'], ['COMBO BIG MAC', 'Lanches'], ['PASTA DE AZEITONA', 'Azeitona']];
  eq('v91 revisão 2: cada nome no produto certo', rev2.map(c => P(c[0])), rev2.map(c => c[1]));
  { /* tamanho habitual de cada item nos produtos novos: o salgado de 500 g e a ração de 15 kg não mudam o DOG */
    const CL = [{ data: '2026-10-01', loja: 'L', ref: { categoria: 'iFood e lanches' }, itens: [{ nome: 'SALGADOS FESTA 500G', qtd: 1, un: 'UN', total: 30 }] },
      { data: '2026-11-01', loja: 'L', ref: { categoria: 'iFood e lanches' }, itens: [{ nome: 'DOG', qtd: 2, un: 'UN', total: 31 }, { nome: 'X SALADA', qtd: 1, un: 'UN', total: 25 }] },
      { data: '2026-11-05', loja: 'L', ref: { categoria: 'iFood e lanches' }, itens: [{ nome: 'SALGADOS SORTIDOS', qtd: 0.6, un: 'KG', total: 40 }] },
      { data: '2026-11-08', loja: 'M', ref: { categoria: 'Mercado' }, itens: [{ nome: 'SHOYU SAKURA 1L', qtd: 1, un: 'UN', total: 20 }, { nome: 'MOLHO INGLES', qtd: 1, un: 'UN', total: 8 }] }];
    const R2 = N.resumoProdutos(CL), un = R2.find(p => p.produto === 'Lanches' && p.base === 'un');
    eq('v91 revisão 2: DOG e X-salada por unidade, sem presumir tamanho nem ficar sem medida', [un && un.qtd, un && !un.semMedida, un && !un.presumidos], [3, true, true]);
    const mi = R2.find(p => p.produto === 'Molhos prontos' && p.base === 'un');
    eq('v91 revisão 2: o shoyu de 1 L não dá tamanho ao molho inglês', mi && mi.qtd, 1);
    eq('v91 revisão 2: sem aviso entre o DOG e o salgado', N.alertasPreco({ data: '2026-12-01', loja: 'L2', ref: { categoria: 'iFood e lanches' }, itens: [{ nome: 'DOG', qtd: 1, un: 'UN', total: 18 }] }, CL, {}).filter(x => x.tipo === 'mais_caro').map(x => x.pct), [16.1]); }
  { /* correção confirmada continua no gasto de lanche; compra de pet com DOG é ração; batata frita da lanchonete não ensina tamanho à batata do mercado; marmitex continua prato pronto */
    eq('v91 revisão 2: correção confirmada continua no gasto de restaurante', N.resumoProdutos([{ data: '2026-12-01', loja: 'R', ref: { categoria: 'Restaurante' }, itens: [{ nome: 'KIT ESPETO CRU', qtd: 1, un: 'UN', total: 40 }] }], { apelidos: { 'KIT ESPETO CRU': 'Carne bovina' } }).map(p => p.produto), ['Carne bovina']);
    eq('v91 revisão 2: DOG numa compra de pet não é lanche', N.produtoDe({ nome: 'DOG PREMIUM' }, {}, { ref: { categoria: 'Pets' } }), 'Ração e petiscos pet');
    eq('v91 revisão 2: marmitex no restaurante continua prato pronto', N.produtoDe({ nome: 'MARMITEX GRANDE' }, {}, { ref: { categoria: 'Restaurante' } }), 'Pratos prontos');
    const CB = [{ data: '2026-11-01', loja: 'I', ref: { categoria: 'iFood e lanches' }, itens: [{ nome: 'BATATA FRITA 400G', qtd: 1, un: 'UN', total: 15 }] }, { data: '2026-11-02', loja: 'M', ref: { categoria: 'Mercado' }, itens: [{ nome: 'BATATA LAVADA', qtd: 2, un: 'UN', total: 6 }] }];
    eq('v91 revisão 2: batata da lanchonete não ensina tamanho à do mercado', N.resumoProdutos(CB).filter(p => p.produto === 'Batata').map(p => [p.base, p.qtd, !!p.presumidos]), [['un', 2, false]]);
    eq('v91 revisão 2: cartão com o nome digitado também mostra os itens', N.resumoProdutos([{ data: '2026-12-01', loja: 'L', ref: { categoria: 'Lanches' }, itens: [{ nome: 'DOG', produto: 'Lanches', qtd: 1, un: 'UN', total: 10 }, { nome: 'X SALADA', qtd: 1, un: 'UN', total: 20 }] }]).map(p => (p.cortes || []).map(x => x.nome)), [['X salada', 'Dog']]);
    eq('v91 revisão 2: acentos nos itens novos', ['OREGANO 10G', 'ACAFRAO DA TERRA', 'PACOCA ROLHA', 'MOLHO INGLES', 'CRAVO DA INDIA'].map(N.nomeDoItem), ['Orégano', 'Açafrão da terra', 'Paçoca rolha', 'Molho inglês', 'Cravo da índia']); }
  /* tamanho padrão salvo com o nome antigo do item continua valendo */
  eq('v91 revisão: padrão com o nome antigo continua', N.resumoProdutos([{ data: '2026-12-01', loja: 'M', itens: [{ nome: 'PIMENTA DO REINO', qtd: 2, un: 'UN', total: 10 }] }], { padroes: { 'PIMENTA DO REINO': { valor: 0.05, base: 'kg' } } }).map(p => [p.base, p.qtd]), [['kg', 0.1]]);
/* ---- v98: unidade de medida ---- */
{
  const R = (its, aj) => N.resumoProdutos([{ data: '2026-12-01', loja: 'X', itens: its }], aj || {}).map(p => [p.produto, p.base, p.qtd, p.unitMedio]);
  const um = (nome, qtd, un, total) => R([{ nome, qtd, un, total, unit: Math.round(total / qtd * 100) / 100 }])[0].slice(1);
  eq('v98: grafias da unidade', ['KG', 'kgs', 'Quilo', 'K', 'KG.', 'GR', 'GRS', 'gramas', 'LT', 'LTS', 'Litros', 'ML', 'M', 'MT', 'metros', 'DZ', 'Dúzia', 'UND', 'Unid.', '', null, 'PACOTE', 'CAIXA', 'FARDO', 'GF', 'XYZ'].map(N.unidade),
    ['KG', 'KG', 'KG', 'KG', 'KG', 'G', 'G', 'G', 'L', 'L', 'L', 'ML', 'M', 'M', 'M', 'DZ', 'DZ', 'UN', 'UN', 'UN', 'UN', 'PCT', 'CX', 'FD', 'GF', 'XYZ']);
  eq('v98: unidade conhecida (medida ou embalagem) e desconhecida', ['KGS', 'GF', 'LA', 'PCT', 'DZ', 'M', 'XYZ', 'QQ'].map(N.unidadeConhecida), [true, true, true, true, true, true, false, false]);
  eq('v98: rótulo curto da unidade', ['KGS', 'LTS', 'GRAMAS', 'MT', 'UND', 'DUZIA', 'FARDO', 'GF'].map(N.rotuloUn), ['kg', 'L', 'g', 'm', 'un', 'dz', 'fd', 'gf']);
  eq('v98: "2 KGS" e "2 QUILO" contam em quilo (antes eram 2 unidades)', [um('CONTRA FILE', 2, 'KGS', 99.8), um('CONTRA FILE', 2, 'QUILO', 99.8)], [['kg', 2, 49.9], ['kg', 2, 49.9]]);
  eq('v98: "300 GRS" são 0,3 kg (antes eram 300 unidades)', um('PRESUNTO', 300, 'GRS', 12), ['kg', 0.3, 40]);
  eq('v98: "30 LITROS" de gasolina são 30 L', um('GASOLINA COMUM', 30, 'LITROS', 180), ['L', 30, 6]);
  eq('v98: combustível marcado como unidade, com mais de 1, conta em litro', um('GASOLINA COMUM', 30, 'UN', 180), ['L', 30, 6]);
  eq('v98 revisão: combustível só com o valor (quantidade 1) não vira 1 litro', um('Gasolina', 1, 'UN', 200), ['un', 1, 200]);
  eq('v98 revisão: com o histórico em litro, "gasolina 200" fica sem medida e não mexe no preço médio do litro', N.resumoProdutos([{ data: '2026-12-01', loja: 'P', itens: [{ nome: 'GASOLINA COMUM', qtd: 35, un: 'L', unit: 5.89, total: 206.15 }] }, { data: '2026-12-10', loja: 'P', itens: [{ nome: 'GASOLINA COMUM', qtd: 30, un: 'L', unit: 5.99, total: 179.7 }] }, { data: '2026-12-20', loja: 'P', itens: [{ nome: 'Gasolina comum', qtd: 1, un: 'UN', unit: 200, total: 200 }] }], {}).map(p => [p.base, p.qtd, p.unitMedio, !!p.semMedida]), [['L', 65, 5.94, false], ['un', 1, 200, true]]);
  eq('v98 revisão: combustível com os litros no nome continua pelo nome', [um('Gasolina 30l', 1, 'UN', 180), um('Gasolina 35,2l', 1, 'UN', 207.33)], [['L', 30, 6], ['L', 35.2, 5.89]]);
  eq('v98 revisão: álcool 70%, aditivo e perfume seguem o tamanho do nome', [um('ETANOL 70% 500ML', 2, 'UN', 20), um('GASOLINA ADITIVO BARDAHL 200ML', 2, 'UN', 40), um('DIESEL FUEL FOR LIFE EDT 75ML', 1, 'UN', 300)].map(x => x[0] + ' ' + x[1]), ['L 1', 'L 0.4', 'L 0.075']);
  eq('v98 revisão: "quantas vêm" não multiplica de novo quando o nome já traz a quantidade', [R([{ nome: 'LEITE INTEGRAL 1L C/12', qtd: 1, un: 'CX', porEmb: 12, total: 55, unit: 55 }])[0][2], R([{ nome: 'LEITE 12X1L', qtd: 1, un: 'CX', porEmb: 12, total: 55, unit: 55 }])[0][2], R([{ nome: 'CERVEJA LATA 350ML C/12', qtd: 1, un: 'FD', porEmb: 12, total: 42, unit: 42 }])[0][2]], [12, 12, 4.2]);
  eq('v98 revisão: nome com unidades e "quantas vêm" multiplicam (fardo com 4 pacotes de 12)', R([{ nome: 'PAPEL HIGIENICO C/12', qtd: 1, un: 'FD', porEmb: 4, total: 80, unit: 80 }])[0].slice(1, 3), ['un', 48]);
  eq('v98 revisão: dúzia respeita a quantidade do nome', [um('OVOS BRANCOS C/30', 1, 'DZ', 20), um('OVOS 2 DUZIAS', 1, 'DZ', 24)].map(x => x[1]), [30, 24]);
  eq('v98 revisão: "M" no hortifrúti é maço, não metro', [um('COUVE', 1, 'M', 4), um('CHEIRO VERDE', 2, 'M', 6)].map(x => x[0]), ['un', 'un']);
  eq('v98 revisão: m² e m³ não viram metro linear nem quilo', [N.unidade('M²'), N.unidade('M3'), um('PISO CERAMICO', 12.5, 'M²', 300)[0], N.unidadeConhecida('M²')], ['M2', 'M3', 'un', true]);
  eq('v98 revisão: "LT" de lata com o tamanho no nome vale o tamanho', [um('CERVEJA 350ML', 12, 'LT', 40), um('LEITE EM PO 400G', 2, 'LT', 30), um('GASOLINA COMUM', 32.5, 'LT', 190)].map(x => x[0] + ' ' + x[1]), ['L 4.2', 'kg 0.8', 'L 32.5']);
  eq('v98 revisão: embalagens comuns de nota são conhecidas', ['GL', 'BR', 'TB', 'CT', 'AMP', 'BL', 'FL', 'POTE', 'LATA', 'SACO', 'ROLO', 'FRASCO', 'PECA', 'PCTE', 'CXA', 'GARRAFA'].map(N.unidadeConhecida).every(Boolean), true);
  eq('v98 revisão: grafias de embalagem', ['PCTE', 'CXA', 'GARRAFA', 'LATA'].map(N.unidade), ['PCT', 'CX', 'GF', 'LA']);
  eq('v98: "2 DZ" de ovos são 24 unidades', um('OVOS BRANCOS', 2, 'DZ', 24), ['un', 24, 1]);
  eq('v98: metro é medida própria (antes "2,5 M" virava 2,5 kg)', [um('TECIDO ALGODAO', 2.5, 'M', 50), um('TECIDO ALGODAO', 3, 'MT', 60)], [['m', 2.5, 20], ['m', 3, 20]]);
  eq('v98: garrafa e lata lidas da nota são embalagem (unidade)', [um('CERVEJA', 6, 'GF', 30), um('MILHO VERDE', 12, 'LA', 36)].map(x => x[0] + ' ' + x[1]), ['un 6', 'un 12']);
  eq('v98: fardo com "quantas vêm" multiplica pelo tamanho do nome', R([{ nome: 'CERVEJA LATA 350ML', qtd: 1, un: 'FD', porEmb: 12, total: 42, unit: 42 }])[0].slice(1), ['L', 4.2, 10]);
  eq('v98: caixa com "quantas vêm" sem tamanho no nome conta as unidades', R([{ nome: 'SABONETE', qtd: 2, un: 'CX', porEmb: 6, total: 24, unit: 12 }])[0].slice(1), ['un', 12, 2]);
  eq('v98: papel higiênico com "30M" no nome continua por unidade', um('PAPEL HIGIENICO NEVE 30M C/12', 1, 'UN', 20), ['un', 12, 1.67]);
  eq('v98: tamanho por extenso e meia dúzia no nome', [N.tamanho('GASOLINA 32 LITROS'), N.tamanho('ARROZ 5 QUILOS'), N.tamanho('PRESUNTO 300 GRAMAS'), N.tamanho('MEIA DUZIA DE OVOS'), N.tamanho('OVOS 1 DUZIA')],
    [{ valor: 32, base: 'L' }, { valor: 5, base: 'kg' }, { valor: 0.3, base: 'kg' }, { valor: 6, base: 'un' }, { valor: 12, base: 'un' }]);
  const rap = t => { const i = N.lerItemRapido(t); return i ? [i.nome, i.qtd, i.un, i.unit, i.total] : null; };
  eq('v98 rápido: combustível com "l x" é litro vezes preço', rap('gasolina 30 l x 5,89'), ['Gasolina', 30, 'L', 5.89, 176.7]);
  eq('v98 rápido: combustível com quantidade quebrada é litro', rap('gasolina 30,5 x 5,89'), ['Gasolina', 30.5, 'L', 5.89, 179.65]);
  eq('v98 rápido: refrigerante "2l x" continua sendo o tamanho da garrafa', rap('coca 2l x 8,99'), ['Coca 2l', 1, 'UN', 8.99, 8.99]);
  eq('v98 rápido: metro só com "x"', [rap('tecido 2,5 m x 20,00'), rap('fio 10 metros x 3,00')], [['Tecido', 2.5, 'M', 20, 50], ['Fio', 10, 'M', 3, 30]]);
  eq('v98 revisão rápido: comprimento do produto fica no nome', [rap('trena 5m 25'), rap('cabo hdmi 2m 30'), rap('papel higienico 30 m c/12 18'), rap('1 metro de tecido 20')].map(x => [x[0], x[1], x[2]]), [['Trena 5m', 1, 'UN'], ['Cabo hdmi 2m', 1, 'UN'], ['Papel higienico 30 m c/12', 1, 'UN'], ['1 metro de tecido', 1, 'UN']]);
  eq('v98 revisão rápido: "2 quilos de mandioca 2x7" são 2 kg a R$ 7', rap('2 quilos de mandioca 2x7'), ['Mandioca', 2, 'KG', 7, 14]);
  eq('v98 revisão rápido: combustível só com o valor ou com os litros no nome', [rap('gasolina 200'), rap('gasolina 30l 180')], [['Gasolina', 1, 'UN', 200, 200], ['Gasolina 30l', 1, 'UN', 180, 180]]);
  eq('v98 rápido: "quilos" e "gramas" por extenso com "x"', [rap('carne 2 quilos x 45'), rap('queijo 300 gramas x 60,00')], [['Carne', 2, 'KG', 45, 90], ['Queijo', 0.3, 'KG', 60, 18]]);
  eq('v98 rápido: "3m" sozinho no nome não vira metro (marca)', rap('fita 3m 5,00'), ['Fita 3m', 1, 'UN', 5, 5]);
  eq('v98: conta como (a mesma conta das estatísticas)', [N.contaComo({ nome: 'CONTRA FILE', qtd: 1.25, un: 'KG', total: 62.4 }, {}), N.contaComo({ nome: 'PRESUNTO', qtd: 300, un: 'G', total: 11.97 }, {})].map(c => [c.base, c.qtd, c.unit, c.semMedida]),
    [['kg', 1.25, 49.92, false], ['kg', 0.3, 39.9, false]]);
  const foto = N.lerNotaFoto(['001 7891000100103 CERVEJA LONG NECK 6,000 GF x 5,00 30,00\n002 7891000100104 MILHO VERDE 2,000 LA x 3,00 6,00\nTOTAL R$ 36,00']);
  eq('v98 foto: "GF" e "LA" não viram grama e litro', foto.itens.map(i => [i.qtd, i.un]), [[6, 'GF'], [2, 'LA']]);
}
/* ---- v100: farmácia por unidade e bandeja sem presumir ---- */
{
  const far = its => N.resumoProdutos([{ data: '2026-12-01', loja: 'Drogaria', ref: { categoria: 'Farmácia' }, itens: its }], {}).map(p => [p.base, p.qtd, p.unitMedio]);
  eq('v100: remédio líquido de farmácia conta por unidade, não por litro', far([{ nome: 'XAROPE INFANTIL 60ML', qtd: 1, un: 'UN', unit: 31.84, total: 31.84 }]), [['un', 1, 31.84]]);
  eq('v100: pomada de 20 g na farmácia conta por unidade', far([{ nome: 'POMADA 20G', qtd: 2, un: 'UN', unit: 15, total: 30 }]), [['un', 2, 15]]);
  eq('v100: na farmácia, quantidade de unidades no nome continua valendo', far([{ nome: 'FRALDA INFANTIL C/30', qtd: 1, un: 'UN', unit: 45, total: 45 }]), [['un', 30, 1.5]]);
  eq('v100: o mesmo xarope comprado no mercado continua pelo tamanho', N.resumoProdutos([{ data: '2026-12-01', loja: 'M', ref: { categoria: 'Mercado' }, itens: [{ nome: 'XAROPE INFANTIL 60ML', qtd: 1, un: 'UN', unit: 31.84, total: 31.84 }] }], {}).map(p => [p.base, p.qtd]), [['L', 0.06]]);
  eq('v100: conferência na farmácia também é por unidade', [N.contaComo({ nome: 'XAROPE INFANTIL 60ML', qtd: 1, un: 'UN', total: 31.84 }, {}, 'Farmácia'), N.contaComo({ nome: 'XAROPE INFANTIL 60ML', qtd: 1, un: 'UN', total: 31.84 }, {}, 'Mercado')].map(c => [c.base, c.qtd]), [['un', 1], ['L', 0.06]]);
  const hist = [{ data: '2026-12-01', loja: 'M', itens: [{ nome: 'MILHO VERDE BANDEJA C/5', qtd: 1, un: 'UN', unit: 6, total: 6 }] }, { data: '2026-12-10', loja: 'M', itens: [{ nome: 'MILHO VERDE BANDEJA', qtd: 1, un: 'UN', unit: 6.5, total: 6.5 }] }];
  eq('v100: bandeja sem a quantidade não presume 5: fica sem medida', N.resumoProdutos(hist, {}).map(p => [p.base, p.qtd, !!p.semMedida]).sort((a, b) => String(a).localeCompare(String(b))), [['un', 1, true], ['un', 5, false]]);
  eq('v100: bandeja com "quantas vêm" informado conta as unidades', N.resumoProdutos([hist[0], { data: '2026-12-10', loja: 'M', itens: [{ nome: 'MILHO VERDE BANDEJA', qtd: 1, un: 'BDJ', porEmb: 4, unit: 6.5, total: 6.5 }] }], {}).map(p => [p.base, p.qtd, !!p.semMedida]), [['un', 9, false]]);
  eq('v100: ovos sem tamanho continuam presumindo a cartela das outras compras', N.resumoProdutos([{ data: '2026-12-01', loja: 'M', itens: [{ nome: 'OVOS BRANCOS C/30', qtd: 1, un: 'UN', unit: 21, total: 21 }] }, { data: '2026-12-10', loja: 'M', itens: [{ nome: 'OVOS BRANCOS', qtd: 1, un: 'UN', unit: 23, total: 23 }] }], {}).map(p => [p.base, p.qtd]), [['un', 60]]);
  eq('v100: grafias de bandeja', ['BDJ', 'BJ', 'Bandeja'].map(N.unidade), ['BDJ', 'BDJ', 'BDJ']);
}
/* ---- v101: conteúdo informativo do item que conta por unidade ---- */
{
  const R = (cat, its) => N.resumoProdutos([{ data: '2026-12-01', loja: 'D', ref: { categoria: cat }, itens: its }], {}).map(p => [p.produto, p.base, p.qtd, p.unitMedio, p.conteudo || null]);
  eq('v101: remédio de farmácia conta por unidade e traz o conteúdo (60 ml, R$ 530,67 o litro)', R('Farmácia', [{ nome: 'XAROPE INFANTIL 60ML', qtd: 1, un: 'UN', total: 31.84 }]), [['Xarope infantil', 'un', 1, 31.84, { base: 'L', qtd: 0.06, unit: 530.67 }]]);
  eq('v101: duas pomadas de 20 g: conteúdo de 40 g', R('Farmácia', [{ nome: 'POMADA 20G', qtd: 2, un: 'UN', total: 30 }])[0][4], { base: 'kg', qtd: 0.04, unit: 750 });
  eq('v101: item que já conta por litro não repete o conteúdo', R('Mercado', [{ nome: 'LEITE 1L', qtd: 2, un: 'UN', total: 9 }])[0].slice(1), ['L', 2, 4.5, null]);
  eq('v101: capacidade não é conteúdo (saco de lixo de 50 L, balde de 10 L)', R('Mercado', [{ nome: 'SACO DE LIXO 50L C/30', qtd: 1, un: 'UN', total: 12 }, { nome: 'BALDE 10L', qtd: 1, un: 'UN', total: 20 }]).map(x => x[4]), [null, null]);
  eq('v101: sem tamanho no nome, sem conteúdo', R('Farmácia', [{ nome: 'DIPIRONA 500MG C/10', qtd: 1, un: 'UN', total: 8 }])[0][4], null);
  const duas = N.resumoProdutos([{ data: '2026-12-01', loja: 'D', ref: { categoria: 'Farmácia' }, itens: [{ nome: 'XAROPE INFANTIL 60ML', qtd: 1, un: 'UN', total: 30 }] }, { data: '2026-12-10', loja: 'D', ref: { categoria: 'Farmácia' }, itens: [{ nome: 'XAROPE INFANTIL 120ML', qtd: 1, un: 'UN', total: 42 }] }], {})[0];
  eq('v101: frascos de tamanhos diferentes somam o conteúdo (180 ml por R$ 72,00)', [duas.qtd, duas.conteudo], [2, { base: 'L', qtd: 0.18, unit: 400 }]);
  const cp = N.comprasProduto([{ data: '2026-12-01', loja: 'D', ref: { categoria: 'Farmácia' }, itens: [{ nome: 'XAROPE INFANTIL 60ML', qtd: 1, un: 'UN', total: 30 }] }, { data: '2026-12-10', loja: 'D', ref: { categoria: 'Farmácia' }, itens: [{ nome: 'XAROPE INFANTIL 120ML', qtd: 1, un: 'UN', total: 42 }] }], {}, 'Xarope infantil')[0];
  eq('v101: cada compra mostra o seu conteúdo (o frasco maior saiu mais barato por litro)', cp.compras.map(x => [x.data, x.conteudo]), [['2026-12-10', { base: 'L', qtd: 0.12, unit: 350 }], ['2026-12-01', { base: 'L', qtd: 0.06, unit: 500 }]]);
  eq('v101: conferência do item traz o conteúdo', N.contaComo({ nome: 'xarope infantil 60ml', qtd: 1, un: 'UN', total: 31.84 }, {}, 'Farmácia').conteudo, { base: 'L', qtd: 0.06, unit: 530.67 });
  eq('v101: o conteúdo não muda a conta por unidade nem o gasto', [duas.base, duas.gasto, duas.unitMedio], ['un', 72, 36]);
}
/* ---- v101, revisão independente das versões 100 e 101 ---- */
{
  const C = (cat, data, its) => ({ data, loja: cat === 'Farmácia' ? 'Drogaria' : 'Mercado', ref: { categoria: cat }, itens: its });
  const res = cs => N.resumoProdutos(cs, { habitos: N.habitos(cs, {}) }).map(p => [p.produto, p.base, p.qtd, p.unitMedio, !!p.semMedida, p.presumidos || 0]);
  eq('revisão: farmácia por unidade mesmo com o mesmo produto comprado no mercado (hábito de outra categoria não entra)',
    res([C('Mercado', '2026-12-01', [{ nome: 'XAROPE INFANTIL 60ML', qtd: 1, un: 'UN', total: 25 }]), C('Farmácia', '2026-12-10', [{ nome: 'XAROPE INFANTIL 120ML', qtd: 1, un: 'UN', total: 42 }])]).sort((a, b) => String(a).localeCompare(String(b))),
    [['Xarope infantil', 'L', 0.06, 416.67, false, 0], ['Xarope infantil', 'un', 1, 42, false, 0]]);
  eq('revisão: leite em pó de 800 g na farmácia é 1 unidade, não 1 litro de leite', res([C('Mercado', '2026-12-01', [{ nome: 'LEITE INTEGRAL 1L', qtd: 2, un: 'UN', total: 9 }]), C('Farmácia', '2026-12-10', [{ nome: 'LEITE NAN 800G', qtd: 1, un: 'UN', total: 69.9 }])]).filter(x => x[1] === 'un').map(x => x.slice(1, 4)), [['un', 1, 69.9]]);
  const um = (nome, qtd, un, total, x) => N.resumoProdutos([C('Farmácia', '2026-12-01', [Object.assign({ nome, qtd, un, total }, x || {})])], {})[0];
  eq('revisão: na farmácia a quantidade de unidades do nome vale, mesmo com peso junto', [um('FRALDA XG 11-15KG 24UN', 1, 'UN', 50), um('DIPIRONA 1G C/10', 1, 'UN', 14.9), um('ALGODAO 50G C/2', 1, 'UN', 8), um('SERINGA 5ML C/10', 1, 'UN', 12)].map(p => [p.base, p.qtd]), [['un', 24], ['un', 10], ['un', 2], ['un', 10]]);
  eq('revisão: "LT" na farmácia é lata (unidade), não litro', [um('LEITE NAN 800G', 1, 'LT', 69.9), um('CERVEJA 350ML', 6, 'LT', 30)].map(p => [p.base, p.qtd]), [['un', 1], ['un', 6]]);
  eq('revisão: na farmácia o tamanho padrão dos Ajustes não passa por cima', N.resumoProdutos([C('Farmácia', '2026-12-01', [{ nome: 'ALCOOL 70% 500ML', qtd: 1, un: 'UN', total: 9 }])], { padroes: { ALCOOL: { valor: 1, base: 'L' } } }).map(p => [p.base, p.qtd]), [['un', 1]]);
  eq('revisão: farmácia vendida a peso de verdade na nota continua a peso', um('ERVA DOCE GRANEL', 0.15, 'KG', 6).base, 'kg');
  eq('revisão: farmácia com caixa e "quantas vêm" conta as unidades e o conteúdo inteiro', [um('SORO FISIOLOGICO 500ML', 1, 'CX', 60, { porEmb: 12 })].map(p => [p.base, p.qtd, p.conteudo]), [['un', 12, { base: 'L', qtd: 6, unit: 10 }]]);
  eq('revisão: concentração do remédio não é o tamanho', [N.tamanho('AMOXICILINA SUSP 250MG/5ML 150ML'), N.tamanho('XAROPE 15MG/5ML 120ML'), N.tamanho('CREME 5G/100ML'), N.tamanho('GOTAS 10MG/ML 20ML')], [{ valor: 0.15, base: 'L' }, { valor: 0.12, base: 'L' }, null, { valor: 0.02, base: 'L' }]);
  eq('revisão: comprimido de 1 g não tem "conteúdo de 1 g"; utensílio também não', [um('DIPIRONA 1G C/10', 1, 'UN', 14.9), um('VITAMINA C 1G 10CPR', 1, 'UN', 20), um('MAMADEIRA 240ML', 1, 'UN', 22), um('FRALDA XG 11-15KG 24UN', 1, 'UN', 50)].map(p => p.conteudo || null), [null, null, null, null]);
  const bd = cs => N.resumoProdutos(cs, { habitos: N.habitos(cs, {}) }).map(p => [p.base, p.qtd, !!p.semMedida]).sort((a, b) => String(a).localeCompare(String(b)));
  eq('revisão: bandeja sem quantidade fica sem medida mesmo sem tamanho habitual (não vira "1 unidade" na comparação)',
    bd([C('Mercado', '2026-12-01', [{ nome: 'Tomate cereja', qtd: 2, un: 'BDJ', porEmb: 12, total: 15 }]), C('Mercado', '2026-12-10', [{ nome: 'Tomate cereja', qtd: 1, un: 'BDJ', total: 8 }])]), [['un', 1, true], ['un', 24, false]]);
  eq('revisão: "MILHO VERDE BANDEJA" com milho avulso no histórico fica sem medida', bd([C('Mercado', '2026-12-01', [{ nome: 'MILHO VERDE', qtd: 3, un: 'UN', total: 6 }]), C('Mercado', '2026-12-10', [{ nome: 'MILHO VERDE BANDEJA', qtd: 1, un: 'UN', total: 5 }])]), [['un', 1, true], ['un', 3, false]]);
  eq('revisão: bandeja com peso ou quantidade no nome: o "quantas vêm" não multiplica', [N.resumoProdutos([C('Mercado', '2026-12-01', [{ nome: 'TOMATE 500G', qtd: 1, un: 'BDJ', porEmb: 6, total: 8 }])], {})[0], N.resumoProdutos([C('Mercado', '2026-12-01', [{ nome: 'OVOS C/30', qtd: 1, un: 'BDJ', porEmb: 30, total: 20 }])], {})[0]].map(p => [p.base, p.qtd]), [['kg', 0.5], ['un', 30]]);
  eq('revisão: conferência de bandeja escolhida sem "quantas vêm": sem medida', [N.contaComo({ nome: 'tomate cereja', qtd: 2, un: 'BDJ', total: 15 }, {}, 'Mercado')].map(c => [c.semMedida, c.base]), [[true, 'un']]);
}
console.log('\n' + ok + ' verificações passaram, ' + falhas.length + ' falharam' + (falhas.length ? ': ' + falhas.join(' | ') : ''));
process.exit(falhas.length ? 1 : 0);
