/* viagem.js: resumo de viagens, férias e passeios a partir dos lançamentos marcados.
   Só funções puras, sem DOM, sem rede e sem dependências. Navegador (window.Viagem) e Node (require).
   Uma viagem é um marcador com datas: { id, nome, inicio:'2027-01-05', fim:'2027-01-15', ativa? }.
   Um lançamento pertence à viagem quando o campo marcador dele é o nome dela.
   Lançamento: { valor (reais), data:'AAAA-MM-DD', categoria, descricao, quem, forma, marcador, tipo? } */
(function (root) {
  'use strict';

  function cent(v) { var n = Math.round(Number(v) * 100); return isFinite(n) ? n : 0; }
  function real(c) { return c / 100; }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function dataOk(d) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return false;
    var x = new Date(d + 'T12:00:00Z'); return !isNaN(x) && x.toISOString().slice(0, 10) === d;
  }
  function soma(d, n) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function dias(a, b) { return Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000) + 1; }

  /* confere uma viagem antes de gravar -> lista de problemas (vazia = pode salvar) */
  function validar(v, outras) {
    var e = [];
    if (!v || !String(v.nome || '').trim()) e.push('Dê um nome à viagem.');
    else if (String(v.nome).trim().length > 30) e.push('O nome pode ter até 30 letras.');
    if (!v || !dataOk(v.inicio)) e.push('Informe o dia de início.');
    if (!v || !dataOk(v.fim)) e.push('Informe o dia de fim.');
    if (v && dataOk(v.inicio) && dataOk(v.fim)) {
      if (v.fim < v.inicio) e.push('O fim não pode ser antes do início.');
      else if (dias(v.inicio, v.fim) > 366) e.push('Uma viagem pode ter até um ano.');
    }
    /* a própria viagem (mesmo objeto ou mesmo id) não conta como repetida; sem id, compara pelo nome do mesmo jeito */
    var outrasV = (outras || []).filter(function (o) { return o && o !== v && !(o.id && v && v.id && o.id === v.id); });
    if (v && v.nome && outrasV.some(function (o) { return norm(o.nome) === norm(v.nome); })) e.push('Já existe uma viagem com esse nome.');
    if (outrasV.length >= 200) e.push('Já há 200 viagens cadastradas. Exclua uma antiga para cadastrar outra.');
    return e;
  }

  /* qual viagem vale para um gasto lançado nesse dia. Só viagens ativas; com duas no mesmo dia, a que começou por último. */
  function viagemDaData(viagens, data) {
    if (!dataOk(data)) return null;
    var v = (viagens || []).filter(function (x) { return x && x.ativa !== false && dataOk(x.inicio) && dataOk(x.fim) && x.inicio <= data && data <= x.fim; });
    /* começou por último; empate no início: a que acaba antes (o passeio dentro das férias) */
    v.sort(function (a, b) { return a.inicio < b.inicio ? 1 : a.inicio > b.inicio ? -1 : a.fim < b.fim ? -1 : a.fim > b.fim ? 1 : 0; });
    return v[0] || null;
  }

  /* compra parcelada no cartão: as parcelas (mesmo campo grupo) viram um lançamento só, com o valor somado.
     O total não muda; muda a contagem, a lista e o "maior gasto". partes guarda as parcelas, para o app editar todas. */
  function juntarParcelas(L) {
    var out = [], porGrupo = {};
    L.forEach(function (l) {
      var g = l.grupo ? String(l.grupo) : '';
      if (!g) { out.push(l); return; }
      var x = porGrupo[g];
      if (!x) { x = porGrupo[g] = {}; for (var k in l) x[k] = l[k]; x.valor = 0; x.partes = []; out.push(x); }
      x.valor = real(cent(x.valor) + cent(l.valor)); x.partes.push(l);
      if (l.data && (!x.data || l.data < x.data)) x.data = l.data;
    });
    return out;
  }
  function daViagem(lancs, nome) { var k = norm(nome); return juntarParcelas((lancs || []).filter(function (l) { return l && k && norm(l.marcador) === k && cent(l.valor) !== 0; })); }
  var SEM = { categoria: 'Sem categoria', quem: 'Sem pessoa', forma: 'Sem forma' };
  function grupos(L, campo) {
    var m = {}, pos = 0;
    L.forEach(function (l) { var k = String(l[campo] || '').trim() || SEM[campo] || 'Sem ' + campo; m[k] = (m[k] || 0) + cent(l.valor); });
    Object.keys(m).forEach(function (k) { if (m[k] > 0) pos += m[k]; });
    /* % sobre o que foi gasto (só os grupos positivos): um reembolso não faz o hotel virar -200% */
    return Object.keys(m).map(function (k) { var o = { total: real(m[k]), pct: pos > 0 && m[k] > 0 ? Math.round(m[k] / pos * 1000) / 10 : null }; o[campo] = k; return o; })
      .sort(function (a, b) { return b.total - a.total || String(a[campo]).localeCompare(String(b[campo])); });
  }

  /* resumo de uma viagem. Sem datas na viagem (marcador comum), o período é o do primeiro ao último gasto. */
  function resumoViagem(lancs, viagem) {
    var v = viagem || {}, L = daViagem(lancs, v.nome);
    var datas = L.map(function (l) { return l.data; }).filter(dataOk).sort();
    var ini = dataOk(v.inicio) ? v.inicio : datas[0] || '', fim = dataOk(v.fim) ? v.fim : datas[datas.length - 1] || '';
    if (ini && fim && fim < ini) fim = ini;
    var total = L.reduce(function (a, l) { return a + cent(l.valor); }, 0), nd = ini && fim ? dias(ini, fim) : 0;
    var antes = 0, durante = 0, depois = 0, semData = 0, pagamentos = 0, porDiaM = {};
    L.forEach(function (l) {
      var c = cent(l.valor);
      /* parcela de um pagamento (o resort em 10x no Pix): é pagamento da viagem, não gasto de um dia; fica fora de antes/durante/depois e do "por dia" */
      if (l.pagamento) { pagamentos += c; return; }
      if (!dataOk(l.data)) { semData += c; return; }
      if (ini && l.data < ini) antes += c; else if (fim && l.data > fim) depois += c; else { durante += c; porDiaM[l.data] = (porDiaM[l.data] || 0) + c; }
    });
    var porDia = [];
    if (nd && nd <= 366) for (var i = 0; i < nd; i++) { var d = soma(ini, i); porDia.push({ data: d, total: real(porDiaM[d] || 0) }); }
    var maiorDia = porDia.reduce(function (a, x) { return !a || x.total > a.total ? x : a; }, null);
    /* maior gasto: só valores positivos (reembolso e entrada entram negativos e não são "gasto") */
    var maior = L.reduce(function (a, l) { return cent(l.valor) > 0 && (!a || cent(l.valor) > cent(a.valor)) ? l : a; }, null);
    return {
      nome: v.nome || '', inicio: ini, fim: fim, dias: nd, lancamentos: L.length, total: real(total),
      /* antes: o que foi pago antes de sair (passagem, reserva de hotel); depois: o que chegou depois de voltar */
      antes: real(antes), durante: real(durante), depois: real(depois), semData: real(semData), pagamentos: real(pagamentos),
      mediaDia: nd ? Math.round(total / nd) / 100 : 0,          /* tudo dividido pelos dias: o custo de cada dia de viagem */
      mediaDiaLocal: nd ? Math.round(durante / nd) / 100 : 0,   /* só o que foi gasto durante: o dia a dia no destino */
      porDia: porDia, maiorDia: maiorDia && maiorDia.total > 0 ? maiorDia : null,
      porCategoria: grupos(L, 'categoria'), porPessoa: grupos(L, 'quem'), porForma: grupos(L, 'forma'),
      maior: maior ? { descricao: maior.descricao || maior.categoria || '', valor: real(cent(maior.valor)), data: maior.data || '', categoria: maior.categoria || '' } : null,
      itens: L.slice().sort(function (a, b) { return (a.data || '') < (b.data || '') ? -1 : (a.data || '') > (b.data || '') ? 1 : 0; })
    };
  }

  /* todas as viagens lado a lado, da mais recente para a mais antiga. Inclui marcadores sem viagem cadastrada. */
  function compararViagens(lancs, viagens) {
    var vs = (viagens || []).filter(function (v) { return v && v.nome; }).slice(), vistos = {};
    vs.forEach(function (v) { vistos[norm(v.nome)] = 1; });
    /* índice por marcador, uma passada só: com muitas viagens e anos de lançamentos não refaz a busca para cada viagem */
    var porMarcador = {};
    (lancs || []).forEach(function (l) { var k = norm(l && l.marcador); if (!k) return; (porMarcador[k] = porMarcador[k] || []).push(l);
      if (!vistos[k]) { vistos[k] = 1; vs.push({ nome: String(l.marcador).replace(/\s+/g, ' ').trim() }); } });
    return vs.map(function (v) {
      var r = resumoViagem(porMarcador[norm(v.nome)] || [], v);
      return { id: v.id || '', nome: r.nome, cadastrada: !!v.id || dataOk(v.inicio), inicio: r.inicio, fim: r.fim, dias: r.dias, lancamentos: r.lancamentos, total: r.total, mediaDia: r.mediaDia, mediaDiaLocal: r.mediaDiaLocal,
        maiorCategoria: r.porCategoria[0] ? r.porCategoria[0].categoria : '' };
    /* cadastradas primeiro (da mais recente para a mais antiga); marcadores sem datas depois, do maior total para o menor */
    }).sort(function (a, b) { return a.cadastrada !== b.cadastrada ? (a.cadastrada ? -1 : 1) : a.cadastrada ? (a.inicio < b.inicio ? 1 : a.inicio > b.inicio ? -1 : a.nome.localeCompare(b.nome)) : b.total - a.total || a.nome.localeCompare(b.nome); });
  }

  /* gastos dentro das datas de uma viagem que ficaram sem marcador: para oferecer "marcar estes também?" */
  function semMarcador(lancs, viagem) {
    var v = viagem || {}; if (!dataOk(v.inicio) || !dataOk(v.fim)) return [];
    /* só gastos (valor positivo; uma entrada passada com sinal negativo não é sugerida); parcelas de uma compra contam uma vez */
    return juntarParcelas((lancs || []).filter(function (l) { return l && !norm(l.marcador) && dataOk(l.data) && l.data >= v.inicio && l.data <= v.fim && cent(l.valor) > 0; }));
  }

  var api = { validar: validar, viagemDaData: viagemDaData, resumoViagem: resumoViagem, compararViagens: compararViagens, semMarcador: semMarcador };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Viagem = api;
})(typeof window !== 'undefined' ? window : this);
