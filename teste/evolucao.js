/* evolucao.js: evolução mês a mês de contas, faturas, entradas e qualquer grupo de lançamentos.
   Só funções puras, sem DOM, sem rede e sem dependências. Navegador (window.Evolucao) e Node (require).
   Entrada comum: lancs = [{ grupo:'Luz', mes:'2026-12', valor: 238 }]  (valor em reais; o app decide o que é o grupo:
   nome da conta fixa, cartão, tipo de entrada, pessoa, categoria...). */
(function (root) {
  'use strict';

  function cent(v) { var n = Math.round(Number(v) * 100); return isFinite(n) ? n : 0; }
  function real(c) { return c / 100; }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function mesOk(m) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(m || ''); }
  function addMes(m, n) { var t = Number(m.slice(0, 4)) * 12 + Number(m.slice(5)) - 1 + n; return Math.floor(t / 12) + '-' + ('0' + (t % 12 + 1)).slice(-2); }
  function distancia(a, b) { return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5)); }
  /* variação em %, com uma casa; null quando não há base (mês anterior zerado) */
  function pct(novo, base) { return base > 0 ? Math.round((novo - base) / base * 1000) / 10 : null; }

  /* meses de 'de' a 'ate', inclusive; no máximo 120 (dez anos) */
  function meses(de, ate) {
    if (!mesOk(de) || !mesOk(ate) || ate < de) return [];
    /* mais de dez anos: fica com os 120 meses mais recentes (os antigos saem, nunca os do fim) */
    if (distancia(de, ate) > 119) de = addMes(ate, -119);
    var out = [], n = distancia(de, ate);
    for (var i = 0; i <= n; i++) out.push(addMes(de, i));
    return out;
  }

  /* soma por mês, preenchendo os meses sem lançamento com zero, e a variação em relação ao mês anterior */
  function serieMensal(lancs, de, ate) {
    var por = {}, vistos = [];
    (lancs || []).forEach(function (l) { if (!l || !mesOk(l.mes)) return; por[l.mes] = (por[l.mes] || 0) + cent(l.valor); vistos.push(l.mes); });
    vistos.sort();
    var a = mesOk(de) ? de : vistos[0], b = mesOk(ate) ? ate : vistos[vistos.length - 1];
    if (!a || !b) return [];
    return meses(a, b).map(function (m, i, arr) {
      var anterior = i ? arr[i - 1] : addMes(m, -1), temAnt = i > 0 || vistos.length && vistos[0] <= anterior;
      var v = por[m] || 0, ant = temAnt ? (por[anterior] || 0) : null;
      return { mes: m, valor: real(v), diferenca: ant == null ? null : real(v - ant), variacao: ant == null ? null : pct(v, ant) };
    });
  }

  /* números de uma série: total, média, menor, maior, variação no período, tendência e mesmo mês do ano anterior */
  function resumoSerie(serie) {
    var S = serie || [];
    if (!S.length) return { meses: 0, comValor: 0, total: 0, media: 0, mediaComValor: 0, menor: null, maior: null, primeiro: null, ultimo: null, variacaoPeriodo: null, tendencia: 'sem dados', anoAnterior: null };
    var todosC = S.map(function (x) { return cent(x.valor); }), total = todosC.reduce(function (a, v) { return a + v; }, 0);
    /* meses antes do primeiro lançamento não entram na média nem na tendência: a conta ainda não existia */
    var ini = 0; while (ini < todosC.length - 1 && todosC[ini] === 0) ini++;
    var c = todosC.slice(ini), nMeses = c.length;
    var com = S.filter(function (x) { return cent(x.valor) > 0; }), naoZero = S.filter(function (x) { return cent(x.valor) !== 0; }).length;
    var menor = com.reduce(function (a, x) { return !a || x.valor < a.valor ? x : a; }, null), maior = com.reduce(function (a, x) { return !a || x.valor > a.valor ? x : a; }, null);
    var prim = com[0] || null, ult = com[com.length - 1] || null;
    /* tendência: média dos 3 meses mais recentes contra a dos 3 anteriores (precisa de 6 meses); 5% de folga */
    var tend = 'sem dados';
    if (c.length >= 6) {
      var m3 = function (k) { return (c[k] + c[k + 1] + c[k + 2]) / 3; }, rec = m3(c.length - 3), ant = m3(c.length - 6);
      tend = ant <= 0 ? (rec > 0 ? 'subindo' : 'estável') : rec > ant * 1.05 ? 'subindo' : rec < ant * 0.95 ? 'caindo' : 'estável';
    }
    var fim = S[S.length - 1], doze = S.filter(function (x) { return x.mes === addMes(fim.mes, -12); })[0] || null;
    return {
      meses: S.length, comValor: com.length, total: real(total), media: Math.round(total / nMeses) / 100, mediaComValor: naoZero ? Math.round(total / naoZero) / 100 : 0,
      menor: menor && { mes: menor.mes, valor: menor.valor }, maior: maior && { mes: maior.mes, valor: maior.valor },
      primeiro: prim && { mes: prim.mes, valor: prim.valor }, ultimo: ult && { mes: ult.mes, valor: ult.valor },
      variacaoPeriodo: prim && ult && prim !== ult ? pct(cent(ult.valor), cent(prim.valor)) : null,
      tendencia: tend,
      anoAnterior: doze ? { mes: doze.mes, valor: doze.valor, diferenca: real(cent(fim.valor) - cent(doze.valor)), variacao: pct(cent(fim.valor), cent(doze.valor)) } : null
    };
  }

  function agrupar(lancs) {
    var g = {};
    (lancs || []).forEach(function (l) { if (!l || !mesOk(l.mes)) return; var nome = String(l.grupo || '').replace(/\s+/g, ' ').trim() || 'Sem nome', k = norm(nome);
      (g[k] = g[k] || { grupo: nome, L: [] }).L.push(l); });
    return g;
  }

  /* uma série por grupo (cada conta, cada cartão, cada tipo de entrada), do que mais pesou para o que menos pesou.
     Todas as séries cobrem o mesmo período, para poder pôr lado a lado. */
  function evolucaoPorGrupo(lancs, de, ate) {
    var todos = (lancs || []).filter(function (l) { return l && mesOk(l.mes); }), ms = todos.map(function (l) { return l.mes; }).sort();
    var a = mesOk(de) ? de : ms[0], b = mesOk(ate) ? ate : ms[ms.length - 1];
    if (!a || !b) return [];
    var g = agrupar(todos);
    return Object.keys(g).map(function (k) { var s = serieMensal(g[k].L, a, b); return { grupo: g[k].grupo, serie: s, resumo: resumoSerie(s) }; })
      .filter(function (x) { return x.resumo.total !== 0; })
      .sort(function (x, y) { return y.resumo.total - x.resumo.total || x.grupo.localeCompare(y.grupo); });
  }

  /* dois meses lado a lado, grupo por grupo: o que subiu e o que caiu, do maior impacto para o menor */
  function compararMeses(lancs, mesA, mesB) {
    if (!mesOk(mesA) || !mesOk(mesB)) return { a: mesA, b: mesB, totalA: 0, totalB: 0, diferenca: 0, variacao: null, grupos: [] };
    var g = agrupar(lancs), ta = 0, tb = 0, out = [];
    Object.keys(g).forEach(function (k) {
      var a = 0, b = 0; g[k].L.forEach(function (l) { if (l.mes === mesA) a += cent(l.valor); if (l.mes === mesB) b += cent(l.valor); });
      if (!a && !b) return; ta += a; tb += b;
      out.push({ grupo: g[k].grupo, a: real(a), b: real(b), diferenca: real(b - a), variacao: pct(b, a), situacao: !a ? 'novo' : !b ? 'não teve' : b > a ? 'subiu' : b < a ? 'caiu' : 'igual' });
    });
    out.sort(function (x, y) { return Math.abs(y.diferenca) - Math.abs(x.diferenca) || x.grupo.localeCompare(y.grupo); });
    return { a: mesA, b: mesB, totalA: real(ta), totalB: real(tb), diferenca: real(tb - ta), variacao: pct(tb, ta), grupos: out };
  }

  /* quanto uma coisa representa de outra, mês a mês (dízimo sobre as entradas, uma conta sobre o total de contas...) */
  function proporcao(parte, base, de, ate) {
    var ms = (parte || []).concat(base || []).filter(function (l) { return l && mesOk(l.mes); }).map(function (l) { return l.mes; }).sort();
    var a = mesOk(de) ? de : ms[0], b = mesOk(ate) ? ate : ms[ms.length - 1];
    if (!a || !b) return { meses: [], parte: 0, base: 0, pct: null };
    var sp = serieMensal(parte, a, b), sb = serieMensal(base, a, b), tp = 0, tb = 0;
    var linhas = sp.map(function (x, i) { var p = cent(x.valor), q = cent(sb[i].valor); tp += p; tb += q; return { mes: x.mes, parte: x.valor, base: sb[i].valor, pct: q > 0 ? Math.round(p / q * 1000) / 10 : null }; });
    return { meses: linhas, parte: real(tp), base: real(tb), pct: tb > 0 ? Math.round(tp / tb * 1000) / 10 : null };
  }

  /* o que fugiu do normal no mês: valor pelo menos `limite`% acima ou abaixo da média dos 3 meses anteriores com valor */
  function destaques(evolucao, mes, limite) {
    var lim = limite > 0 ? limite : 10, out = [];
    (evolucao || []).forEach(function (e) {
      var i = e.serie.map(function (x) { return x.mes; }).indexOf(mes); if (i < 0) return;
      var ant = e.serie.slice(0, i).filter(function (x) { return x.valor > 0; }).slice(-3); if (!ant.length) return;
      var media = Math.round(ant.reduce(function (a, x) { return a + cent(x.valor); }, 0) / ant.length), v = cent(e.serie[i].valor), p = pct(v, media);
      if (p == null || Math.abs(p) < lim) return;
      out.push({ grupo: e.grupo, mes: mes, valor: real(v), mediaAnterior: real(media), diferenca: real(v - media), variacao: p, tipo: v === 0 ? 'não teve' : p > 0 ? 'acima' : 'abaixo', mesesNaMedia: ant.length });
    });
    return out.sort(function (a, b) { return Math.abs(b.diferenca) - Math.abs(a.diferenca); });
  }

  var api = { meses: meses, serieMensal: serieMensal, resumoSerie: resumoSerie, evolucaoPorGrupo: evolucaoPorGrupo, compararMeses: compararMeses, proporcao: proporcao, destaques: destaques };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Evolucao = api;
})(typeof window !== 'undefined' ? window : this);
