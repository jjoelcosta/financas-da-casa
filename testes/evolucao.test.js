/* node testes/evolucao.test.js : testes do evolucao.js, sem dependências. Dados fictícios. */
const E = require('../evolucao.js');
let ok = 0, falhas = [];
function eq(nome, got, exp) {
  const a = JSON.stringify(got), b = JSON.stringify(exp);
  if (a === b) ok++; else { falhas.push(nome); console.log('FALHA', nome, '\n   veio    ', a, '\n   esperado', b); }
}
const L = (grupo, pares) => pares.map(([mes, valor]) => ({ grupo, mes, valor }));

/* ---- meses ---- */
eq('meses: virada de ano', E.meses('2026-11', '2027-02'), ['2026-11', '2026-12', '2027-01', '2027-02']);
eq('meses: inválidos', [E.meses('2026-13', '2027-01'), E.meses('2027-01', '2026-12'), E.meses('', '')], [[], [], []]);
eq('meses: limite de 120', E.meses('2000-01', '2030-12').length, 120);

/* ---- série ---- */
const luz = L('Luz', [['2026-07', 180], ['2026-08', 198], ['2026-10', 150], ['2026-10', 30], ['2026-11', 225], ['2026-12', 238]]);
const s = E.serieMensal(luz);
eq('série: preenche mês sem conta e soma dois lançamentos do mesmo mês', s.map(x => [x.mes, x.valor, x.diferenca, x.variacao]),
  [['2026-07', 180, null, null], ['2026-08', 198, 18, 10], ['2026-09', 0, -198, -100], ['2026-10', 180, 180, null], ['2026-11', 225, 45, 25], ['2026-12', 238, 13, 5.8]]);
eq('série: período pedido maior que os dados', E.serieMensal(luz, '2026-06', '2026-08').map(x => [x.mes, x.valor]), [['2026-06', 0], ['2026-07', 180], ['2026-08', 198]]);
eq('série: vazia e mês inválido', [E.serieMensal([]), E.serieMensal(null), E.serieMensal([{ mes: '2026-1', valor: 5 }])], [[], [], []]);

/* ---- resumo ---- */
const r = E.resumoSerie(s);
eq('resumo: totais e médias', [r.meses, r.comValor, r.total, r.media, r.mediaComValor], [6, 5, 1021, 170.17, 204.2]);
eq('resumo: menor, maior, primeiro, último', [r.menor, r.maior, r.primeiro, r.ultimo], [{ mes: '2026-07', valor: 180 }, { mes: '2026-12', valor: 238 }, { mes: '2026-07', valor: 180 }, { mes: '2026-12', valor: 238 }]);
eq('resumo: variação no período e tendência', [r.variacaoPeriodo, r.tendencia, r.anoAnterior], [32.2, 'subindo', null]);
eq('resumo: menos de 6 meses não tem tendência', E.resumoSerie(E.serieMensal(L('X', [['2026-10', 10], ['2026-11', 20]]))).tendencia, 'sem dados');
eq('resumo: caindo e estável', [E.resumoSerie(E.serieMensal(L('X', [['2026-01', 100], ['2026-02', 100], ['2026-03', 100], ['2026-04', 80], ['2026-05', 80], ['2026-06', 80]]))).tendencia,
  E.resumoSerie(E.serieMensal(L('X', [['2026-01', 100], ['2026-02', 100], ['2026-03', 100], ['2026-04', 102], ['2026-05', 100], ['2026-06', 99]]))).tendencia], ['caindo', 'estável']);
const anual = E.resumoSerie(E.serieMensal(L('Água', [['2025-12', 90], ['2026-06', 100], ['2026-12', 117]])));
eq('resumo: mesmo mês do ano anterior', anual.anoAnterior, { mes: '2025-12', valor: 90, diferenca: 27, variacao: 30 });
eq('resumo: série vazia', (x => [x.meses, x.total, x.maior, x.tendencia])(E.resumoSerie([])), [0, 0, null, 'sem dados']);

/* ---- por grupo ---- */
const contas = [].concat(luz, L('Internet', [['2026-07', 119.9], ['2026-08', 119.9], ['2026-09', 119.9], ['2026-10', 119.9], ['2026-11', 129.9], ['2026-12', 129.9]]),
  L('Água', [['2026-11', 95], ['2026-12', 142.5]]), L('  luz ', [['2026-09', 210]]), L('Zerada', [['2026-10', 0]]));
const ev = E.evolucaoPorGrupo(contas);
eq('grupos: junta "Luz" e " luz ", tira o zerado, ordena por total', ev.map(x => [x.grupo, x.resumo.total, x.serie.length]), [['Luz', 1231, 6], ['Internet', 739.4, 6], ['Água', 237.5, 6]]);
eq('grupos: todas as séries no mesmo período', ev.map(x => [x.serie[0].mes, x.serie[5].mes]), [['2026-07', '2026-12'], ['2026-07', '2026-12'], ['2026-07', '2026-12']]);
eq('grupos: internet subiu 8,3% no período', [ev[1].resumo.variacaoPeriodo, ev[1].serie[4].variacao, ev[1].resumo.tendencia], [8.3, 8.3, 'subindo']);
eq('grupos: vazio', E.evolucaoPorGrupo([]), []);

/* ---- dois meses lado a lado ---- */
const c = E.compararMeses(contas.concat(L('Gás', [['2026-11', 110]])), '2026-11', '2026-12');
eq('comparar: totais', [c.totalA, c.totalB, c.diferenca, c.variacao], [559.9, 510.4, -49.5, -8.8]);
eq('comparar: grupo a grupo, maior impacto primeiro', c.grupos.map(x => [x.grupo, x.a, x.b, x.diferenca, x.variacao, x.situacao]),
  [['Gás', 110, 0, -110, -100, 'não teve'], ['Água', 95, 142.5, 47.5, 50, 'subiu'], ['Luz', 225, 238, 13, 5.8, 'subiu'], ['Internet', 129.9, 129.9, 0, 0, 'igual']]);
eq('comparar: conta nova no mês', E.compararMeses(L('Streaming', [['2026-12', 40]]), '2026-11', '2026-12').grupos, [{ grupo: 'Streaming', a: 0, b: 40, diferenca: 40, variacao: null, situacao: 'novo' }]);
eq('comparar: soma dos grupos fecha com o total', Math.round(c.grupos.reduce((a, x) => a + x.diferenca, 0) * 100), Math.round(c.diferenca * 100));
eq('comparar: mês inválido', E.compararMeses(contas, 'x', '2026-12').grupos, []);

/* ---- proporção: dízimo sobre as entradas ---- */
const dizimo = L('Dízimo', [['2026-10', 1000], ['2026-11', 1030], ['2026-12', 1500]]).concat(L('Oferta', [['2026-12', 100]]));
const entradas = L('Salário', [['2026-10', 10000], ['2026-11', 10300], ['2026-12', 10300]]).concat(L('13º salário', [['2026-12', 5150]]));
const p = E.proporcao(dizimo, entradas);
eq('proporção: mês a mês e total', [p.meses, p.parte, p.base, p.pct], [[{ mes: '2026-10', parte: 1000, base: 10000, pct: 10 }, { mes: '2026-11', parte: 1030, base: 10300, pct: 10 }, { mes: '2026-12', parte: 1600, base: 15450, pct: 10.4 }], 3630, 35750, 10.2]);
eq('proporção: mês sem entrada', E.proporcao(L('Dízimo', [['2026-12', 100]]), []).meses, [{ mes: '2026-12', parte: 100, base: 0, pct: null }]);
eq('proporção: vazio', E.proporcao(null, null), { meses: [], parte: 0, base: 0, pct: null });

/* ---- salários por pessoa ---- */
const sal = E.evolucaoPorGrupo(L('Ana', [['2026-10', 6000], ['2026-11', 6000], ['2026-12', 6300]]).concat(L('Bruno', [['2026-10', 4000], ['2026-11', 4300], ['2026-12', 4300]])));
eq('salários: reajuste de cada um', sal.map(x => [x.grupo, x.resumo.variacaoPeriodo, x.serie.map(y => y.variacao)]), [['Ana', 5, [null, 0, 5]], ['Bruno', 7.5, [null, 7.5, 0]]]);

/* ---- o que fugiu do normal ---- */
const d = E.destaques(ev, '2026-12', 10);
eq('destaques: só o que passou de 10% da média dos 3 meses anteriores', d.map(x => [x.grupo, x.valor, x.mediaAnterior, x.variacao, x.tipo, x.mesesNaMedia]), [['Água', 142.5, 95, 50, 'acima', 1], ['Luz', 238, 205, 16.1, 'acima', 3]]);
eq('destaques: limite maior, mês sem dado, primeiro mês', [E.destaques(ev, '2026-12', 40).map(x => x.grupo), E.destaques(ev, '2027-05'), E.destaques(ev, '2026-07')], [['Água'], [], []]);
eq('destaques: conta que não veio no mês', E.destaques(E.evolucaoPorGrupo(L('Gás', [['2026-10', 100], ['2026-11', 100]]), '2026-10', '2026-12'), '2026-12').map(x => [x.grupo, x.tipo, x.variacao]), [['Gás', 'não teve', -100]]);

console.log('\n' + ok + ' verificações passaram, ' + falhas.length + ' falharam' + (falhas.length ? ': ' + falhas.join(' | ') : ''));
process.exit(falhas.length ? 1 : 0);
