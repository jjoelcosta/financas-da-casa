/* node testes/viagem.test.js : testes do viagem.js, sem dependências. Dados fictícios. */
const V = require('../viagem.js');
let ok = 0, falhas = [];
function eq(nome, got, exp) {
  const a = JSON.stringify(got), b = JSON.stringify(exp);
  if (a === b) ok++; else { falhas.push(nome); console.log('FALHA', nome, '\n   veio    ', a, '\n   esperado', b); }
}

const ferias = { id: 'v1', nome: 'Férias de janeiro', inicio: '2027-01-05', fim: '2027-01-09' };
const fds = { id: 'v2', nome: 'Pirenópolis', inicio: '2027-01-08', fim: '2027-01-09' };
const antiga = { id: 'v0', nome: 'Natal 2026', inicio: '2026-12-23', fim: '2026-12-26', ativa: false };

/* ---- validar ---- */
eq('validar: ok', V.validar(ferias, [fds]), []);
eq('validar: vazio', V.validar({}, []).length, 3);
eq('validar: fim antes do início', V.validar({ nome: 'X', inicio: '2027-01-10', fim: '2027-01-05' }), ['O fim não pode ser antes do início.']);
eq('validar: data impossível', V.validar({ nome: 'X', inicio: '2027-02-30', fim: '2027-03-01' }), ['Informe o dia de início.']);
eq('validar: mais de um ano', V.validar({ nome: 'X', inicio: '2027-01-01', fim: '2028-06-01' }), ['Uma viagem pode ter até um ano.']);
eq('validar: nome repetido (sem acento e maiúsculas)', V.validar({ id: 'n', nome: 'ferias de JANEIRO', inicio: '2027-07-01', fim: '2027-07-05' }, [ferias]), ['Já existe uma viagem com esse nome.']);
eq('validar: editar a própria não acusa repetição', V.validar(ferias, [ferias]), []);
eq('validar: nome longo', V.validar({ nome: 'x'.repeat(31), inicio: '2027-01-01', fim: '2027-01-02' }), ['O nome pode ter até 30 letras.']);

/* ---- qual viagem vale no dia ---- */
const vs = [ferias, fds, antiga];
eq('dia: antes', V.viagemDaData(vs, '2027-01-04'), null);
eq('dia: primeiro e último dia contam', [V.viagemDaData(vs, '2027-01-05').id, V.viagemDaData(vs, '2027-01-07').id], ['v1', 'v1']);
eq('dia: duas ao mesmo tempo, vale a que começou por último', V.viagemDaData(vs, '2027-01-08').id, 'v2');
eq('dia: depois', V.viagemDaData(vs, '2027-01-10'), null);
eq('dia: viagem desligada não marca', V.viagemDaData(vs, '2026-12-24'), null);
eq('dia: data inválida ou lista vazia', [V.viagemDaData(vs, ''), V.viagemDaData(null, '2027-01-06')], [null, null]);

/* ---- resumo ---- */
const L = [
  { valor: 1800, data: '2026-11-20', categoria: 'Passagens', descricao: 'Passagens aéreas', quem: 'Ana', forma: 'Crédito', marcador: 'Férias de janeiro' },
  { valor: 600, data: '2027-01-05', categoria: 'Hospedagem', descricao: 'Hotel (1ª parte)', quem: 'Ana', forma: 'Crédito', marcador: 'Férias de janeiro' },
  { valor: 120.5, data: '2027-01-05', categoria: 'Alimentação', descricao: 'Jantar', quem: 'Bruno', forma: 'Débito', marcador: 'férias de JANEIRO' },
  { valor: 250, data: '2027-01-07', categoria: 'Transporte', descricao: 'Locação de veículo', quem: 'Bruno', forma: 'Crédito', marcador: 'Férias de janeiro' },
  { valor: 180, data: '2027-01-07', categoria: 'Transporte', descricao: 'Gasolina', quem: 'Bruno', forma: 'Pix', marcador: 'Férias de janeiro' },
  { valor: 89.9, data: '2027-01-09', categoria: 'Alimentação', descricao: 'Almoço', quem: 'Ana', forma: 'Débito', marcador: 'Férias de janeiro' },
  { valor: 45, data: '2027-01-12', categoria: 'Transporte', descricao: 'Pedágio cobrado depois', quem: 'Ana', forma: 'Crédito', marcador: 'Férias de janeiro' },
  { valor: 300, data: '2027-01-06', categoria: 'Mercado', descricao: 'Mercado de casa', quem: 'Ana', forma: 'Débito' },
  { valor: 75, data: '2027-01-08', categoria: 'Lazer', descricao: 'Cachoeira', quem: 'Ana', forma: 'Dinheiro', marcador: 'Pirenópolis' },
  { valor: 0, data: '2027-01-06', categoria: 'Lazer', descricao: 'valor zero', marcador: 'Férias de janeiro' },
];
const r = V.resumoViagem(L, ferias);
eq('resumo: totais', [r.lancamentos, r.total, r.dias, r.antes, r.durante, r.depois, r.semData], [7, 3085.4, 5, 1800, 1240.4, 45, 0]);
eq('resumo: médias', [r.mediaDia, r.mediaDiaLocal], [617.08, 248.08]);
eq('resumo: por dia, com os dias sem gasto', r.porDia, [{ data: '2027-01-05', total: 720.5 }, { data: '2027-01-06', total: 0 }, { data: '2027-01-07', total: 430 }, { data: '2027-01-08', total: 0 }, { data: '2027-01-09', total: 89.9 }]);
eq('resumo: maior dia e maior gasto', [r.maiorDia, r.maior], [{ data: '2027-01-05', total: 720.5 }, { descricao: 'Passagens aéreas', valor: 1800, data: '2026-11-20', categoria: 'Passagens' }]);
eq('resumo: por categoria', r.porCategoria, [{ total: 1800, pct: 58.3, categoria: 'Passagens' }, { total: 600, pct: 19.4, categoria: 'Hospedagem' }, { total: 475, pct: 15.4, categoria: 'Transporte' }, { total: 210.4, pct: 6.8, categoria: 'Alimentação' }]);
eq('resumo: por pessoa e por forma', [r.porPessoa.map(x => [x.quem, x.total]), r.porForma.map(x => [x.forma, x.total])], [[['Ana', 2534.9], ['Bruno', 550.5]], [['Crédito', 2695], ['Débito', 210.4], ['Pix', 180]]]);
eq('resumo: soma das partes fecha com o total', Math.round((r.antes + r.durante + r.depois + r.semData) * 100), Math.round(r.total * 100));
eq('resumo: categorias fecham com o total', Math.round(r.porCategoria.reduce((a, x) => a + x.total, 0) * 100), Math.round(r.total * 100));
eq('resumo: itens em ordem de data', r.itens.map(x => x.data), ['2026-11-20', '2027-01-05', '2027-01-05', '2027-01-07', '2027-01-07', '2027-01-09', '2027-01-12']);

/* marcador sem viagem cadastrada: o período vem dos próprios gastos */
const m = V.resumoViagem([{ valor: 100, data: '2026-08-01', categoria: 'Material', marcador: 'Reforma' }, { valor: 50, data: '2026-08-10', categoria: 'Mão de obra', marcador: 'Reforma' }, { valor: 10, categoria: 'Material', marcador: 'Reforma' }], { nome: 'Reforma' });
eq('marcador comum: período pelos gastos; sem data conta no total', [m.inicio, m.fim, m.dias, m.total, m.semData, m.durante, m.mediaDia], ['2026-08-01', '2026-08-10', 10, 160, 10, 150, 16]);
eq('viagem sem gasto', (x => [x.total, x.lancamentos, x.dias, x.mediaDia, x.maior, x.maiorDia, x.porCategoria])(V.resumoViagem(L, { nome: 'Outra', inicio: '2027-03-01', fim: '2027-03-03' })), [0, 0, 3, 0, null, null, []]);
eq('entradas vazias', (x => [x.total, x.dias, x.porDia])(V.resumoViagem(null, null)), [0, 0, []]);

/* ---- comparar ---- */
const c = V.compararViagens(L.concat([{ valor: 40, data: '2026-09-02', categoria: 'Lazer', marcador: 'Passeio no lago' }]), vs);
eq('comparar: da mais recente para a mais antiga, com marcador solto', c.map(x => [x.nome, x.dias, x.total, x.mediaDia, x.cadastrada, x.maiorCategoria]),
  [['Pirenópolis', 2, 75, 37.5, true, 'Lazer'], ['Férias de janeiro', 5, 3085.4, 617.08, true, 'Passagens'], ['Natal 2026', 4, 0, 0, true, ''], ['Passeio no lago', 1, 40, 40, false, 'Lazer']]);
eq('comparar: vazio', V.compararViagens(null, null), []);

/* ---- gastos no período que ficaram sem marcador ---- */
eq('sem marcador no período', V.semMarcador(L, ferias).map(x => x.descricao), ['Mercado de casa']);
eq('sem marcador: viagem sem datas não sugere nada', V.semMarcador(L, { nome: 'Reforma' }), []);

/* revisão da v31: reembolso (valor negativo) nunca é o "maior gasto" */
eq('maior gasto ignora reembolso', (x => x.maior && x.maior.descricao)(V.resumoViagem([{ valor: -3500, data: '2027-01-05', descricao: 'Reembolso', marcador: 'Só reembolso' }, { valor: 40, data: '2027-01-05', descricao: 'Lanche', marcador: 'Só reembolso' }], { nome: 'Só reembolso' })), 'Lanche');
eq('só reembolso: sem maior gasto', V.resumoViagem([{ valor: -3500, data: '2027-01-05', descricao: 'Reembolso', marcador: 'R' }], { nome: 'R' }).maior, null);

console.log('\n' + ok + ' verificações passaram, ' + falhas.length + ' falharam' + (falhas.length ? ': ' + falhas.join(' | ') : ''));
process.exit(falhas.length ? 1 : 0);
