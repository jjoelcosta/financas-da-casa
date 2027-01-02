/* Busca (v92): quanto foi gasto com alguma coisa num período. Um tipo de gasto (dízimo, mercado), um produto das notas (carne, café),
   um corte (picanha), um marcador, um comércio ou qualquer texto da descrição. Botões de período (este mês, 3, 6 e 12 meses, este ano,
   ano passado, tudo) e atalhos: os sugeridos pelos dados e os que a pessoa salva (ficam nos Ajustes, nos dois celulares).
   Os números seguem as mesmas regras das telas do app (dadosPeriodo): compra no cartão conta no mês em que foi vista, conta fixa só quando
   saiu, entrada agendada só a partir da data. Produto e corte vêm só das compras lançadas com os itens da nota (e isso é dito na tela). */
(function () {
  'use strict';
  const PERS = [['mes', 'Este mês'], ['3m', '3 meses'], ['6m', '6 meses'], ['12m', '12 meses'], ['ano', 'Este ano'], ['anoPass', 'Ano passado'], ['tudo', 'Tudo']];
  const TIPOS = { cat: 'Tipo de gasto', sec: 'Produtos', prod: 'Produto', corte: 'Corte', marc: 'Marcador', loja: 'Comércio', texto: 'Texto' };
  const SEP = '\u0001', MAX_SALVAS = 12, LIM = 150;
  const perOk = k => PERS.some(p => p[0] === k);
  const rotPer = k => (PERS.find(p => p[0] === k) || PERS[PERS.length - 1])[1];

  /* ---------- períodos ---------- */
  function anosConhecidos() {
    /* S.anos: os anos que têm lançamento no banco (um Set); o "Tudo" carrega só esses, sem acrescentar o de antes e o de depois
       (cada ano carregado vira uma chave nova do S.store, e acrescentar vizinhos fazia a lista crescer sem parar) */
    const a = new Set(S.mode === 'cloud' && S.anos && typeof S.anos[Symbol.iterator] === 'function' ? S.anos : []);
    for (const k in S.store) { const m = k.match(/:(\d{4})$/); if (m) a.add(Number(m[1])); }
    a.add(anoDe(S.mesHoje));
    return [...a].sort((x, y) => x - y);
  }
  function listaMeses(ini, fim) { const o = []; for (let m = ini; m <= fim && o.length < 600; m = addMes(m, 1)) o.push(m); return o; }
  /* meses do período, meses do período anterior do mesmo tamanho (para comparar) e como dizer cada um */
  function periodo(k) {
    const M = S.mesHoje, y = anoDe(M), n = { '3m': 3, '6m': 6, '12m': 12 }[k];
    if (k === 'mes') return { k, meses: [M], ant: [addMes(M, -1)], rot: nomeMes(M), antRot: nomeMes(addMes(M, -1)) };
    if (n) { const ini = addMes(M, -(n - 1)); return { k, meses: listaMeses(ini, M), ant: listaMeses(addMes(ini, -n), addMes(M, -n)), rot: 'últimos ' + n + ' meses (' + mesAbr(ini) + ' a ' + mesAbr(M) + ')', antRot: 'os ' + n + ' meses anteriores' }; }
    if (k === 'ano') return { k, meses: listaMeses(y + '-01', M), ant: listaMeses((y - 1) + '-01', addMes(M, -12)), rot: String(y) + (M.slice(5) === '12' ? '' : ' (até ' + mesAbr(M) + ')'), antRot: 'o mesmo período de ' + (y - 1) };
    if (k === 'anoPass') return { k, meses: listaMeses((y - 1) + '-01', (y - 1) + '-12'), ant: listaMeses((y - 2) + '-01', (y - 2) + '-12'), rot: String(y - 1), antRot: String(y - 2) };
    const ys = anosConhecidos();
    return { k: 'tudo', meses: listaMeses(ys[0] + '-01', ys[ys.length - 1] + '-12'), ant: null, rot: 'todos os meses', antRot: '' };
  }
  /* anos que o período precisa: o de antes (compra de dezembro no cartão vista em janeiro) e o de depois (parcela guardada no ano seguinte) */
  function anosDe(meses) {
    if (!meses || !meses.length) return [];
    const a = anoDe(meses[0]) - 1, b = anoDe(meses[meses.length - 1]) + 1, o = [];
    for (let y = a; y <= b; y++) o.push(y);
    return o;
  }
  function faltaCarregar(anos) { for (const y of anos) ensureYear(y); return faltando(anos.flatMap(y => YEARLY.map(c => keyOf(c, y)))); }
  const dadosDe = meses => dadosPeriodo({ meses, passo: meses.length, label: '' });

  /* ---------- o que foi escolhido ---------- */
  /* v95: "Carnes, peixes e aves" na tela, como na aba Compras (o valor guardado não muda) */
  const rotSec = v => typeof Nota !== 'undefined' && typeof Nota.rotuloSecao === 'function' ? Nota.rotuloSecao(v) : v;
  function rotSel(sel) {
    if (!sel) return '';
    if (sel.t === 'corte') { const p = String(sel.v).split(SEP); return p[1] + ' (' + p[0] + ')'; }
    if (sel.t === 'texto') return '"' + sel.v + '"';
    if (sel.t === 'sec') return rotSec(sel.v);
    return sel.t === 'cat' && typeof catAtual === 'function' ? catAtual(sel.v) : sel.v;
  }
  const mesmaSel = (a, b) => !!a && !!b && a.t === b.t && norm(String(a.v)) === norm(String(b.v)) && (a.c || '') === (b.c || '');
  const chMarc = t => norm(String(t || '').replace(/\s+/g, ' ').trim());
  /* v104: a conta fixa tem a categoria dela (escolhida ou pelo nome) */
  const catDe = (x, col) => col === 'contas' || 'planejado' in x ? catDaConta(x) : x.categoria || '';
  const txtDe = x => norm([x.descricao, catDe(x), x.tipo, x.nome, x.forma, x.cartao, x.quem, localNome(x.local), x.marcador, x.marcador && x.parte].filter(Boolean).join(' '));
  const colsDoTipo = c => c === 'gastos' ? { gastos: 1 } : c === 'entradas' ? { entradas: 1 } : c === 'contas' ? { contas: 1 } : { gastos: 1, contas: 1, entradas: 1 };

  /* lançamentos (gastos, contas que saíram, entradas) do período que batem com a escolha; contas que ainda não saíram vêm à parte, fora do total */
  function predicado(sel) {
    if (sel.t === 'cat') { const c = norm(rotSel(sel)); return (x, col) => col !== 'entradas' && norm(catDe(x, col)) === c; }
    if (sel.t === 'marc') { const m = chMarc(sel.v); return x => !!x.marcador && chMarc(x.marcador) === m; }
    if (sel.t === 'loja') { const l = norm(sel.v); return (x, col) => col === 'gastos' && norm(lojaDe(x)) === l; }
    const t = norm(String(sel.v).trim()); return x => txtDe(x).includes(t);
  }
  function lancamentos(meses, sel) {
    const D = dadosDe(meses), pr = predicado(sel), cols = sel.t === 'texto' ? colsDoTipo(sel.c) : { gastos: 1, contas: 1, entradas: sel.t === 'marc' ? 1 : 0 };
    const L = [], fora = [], set = new Set(meses);
    if (cols.gastos) for (const x of D.G) if (pr(x, 'gastos')) L.push({ col: 'gastos', x, v: cents(x.valor), mes: mesVisto(x) });
    if (cols.contas) { const saiu = new Set(D.C);
      for (const x of D.C) if (pr(x, 'contas')) L.push({ col: 'contas', x, v: contaValor(x), mes: x.mes });
      for (const x of rows('contas')) if (set.has(x.mes) && !saiu.has(x) && pr(x, 'contas'))
        fora.push({ col: 'contas', x, v: contaValor(x), mes: x.mes, fora: contaFolha(x) ? 'desconto em folha' : !contaQuitada(x) ? 'a pagar' : 'prevista' }); }
    if (cols.entradas) for (const x of D.E) if (pr(x, 'entradas')) L.push({ col: 'entradas', x, v: cents(x.valor), mes: x.mes, ent: true });
    for (const a of L.concat(fora)) a.data = dataSaida({ col: a.col, x: a.x });
    const ord = (a, b) => b.mes.localeCompare(a.mes) || String(b.data).localeCompare(String(a.data));
    return { L: L.sort(ord), fora: fora.sort(ord) };
  }

  /* ---------- produtos das notas ---------- */
  const temNota = () => typeof Nota !== 'undefined' && typeof Nota.produtoDe === 'function';
  function carregarNota() { if (typeof Nota === 'undefined') modulo('nota').then(() => { if (aberta()) desenhar(); }, () => {}); }
  /* produto de cada compra com itens, só o que bate com a escolha (seção, produto ou corte) */
  function comprasFiltradas(meses, sel) {
    const C = comprasDe(dadosDe(meses).G, true), aj = ajustesNota();
    let ok;
    if (sel.t === 'sec') {
      /* a seção é a mesma da aba Compras no mesmo período (a de "Lanches" de um item desconhecido vem do tipo do gasto) */
      const ks = new Set(Nota.resumoProdutos(C, aj).filter(p => (typeof Nota.secaoDoResumo === 'function' ? Nota.secaoDoResumo(p) : Nota.secaoDe(p.produto)) === sel.v).map(p => Nota.chave(p.produto)));
      ok = (it, c) => ks.has(Nota.chave(Nota.produtoDe(it, aj, c)));
    } else if (sel.t === 'prod') { const k = Nota.chave(sel.v); ok = (it, c) => Nota.chave(Nota.produtoDe(it, aj, c)) === k; }
    else { const p = String(sel.v).split(SEP), k = Nota.chave(p[0]), c = norm(p[1] || ''); ok = (it, cp) => Nota.chave(Nota.produtoDe(it, aj, cp)) === k && norm(Nota.nomeDoItem(it.nome)) === c; }
    return C.map(c => { const its = c.itens.filter(it => it && it.nome && Number(it.total) > 0 && ok(it, c)); return its.length ? Object.assign({}, c, { itens: its }) : null; }).filter(Boolean);
  }
  /* compras do período lançadas sem os itens, nos tipos de gasto em que esse produto foi comprado com itens (para carne, o mercado) */
  function semItens(meses, C) {
    const cats = new Set(); for (const c of C) if (c.ref && c.ref.categoria) cats.add(c.ref.categoria);
    let v = 0, n = 0; for (const g of dadosDe(meses).G) if (cats.has(g.categoria) && !(Array.isArray(g.itens) && g.itens.length)) { v += cents(g.valor); n++; }
    return { v, n, cats: [...cats].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR')) };
  }
  /* índice de tudo o que já foi comprado com itens (para as sugestões), refeito quando os dados mudam */
  let idx = null;
  function indiceProdutos() {
    if (!temNota()) return null;
    if (idx && idx.ver === dadosVer) return idx;
    const rp = Nota.resumoProdutos(comprasDe(rows('gastos'), true), ajustesNota()), prods = {}, secs = {}, cortes = {};
    for (const p of rp) {
      const sc = typeof Nota.secaoDoResumo === 'function' ? Nota.secaoDoResumo(p) : Nota.secaoDe(p.produto);
      const k = Nota.chave(p.produto); prods[k] = prods[k] || { nome: p.produto, gasto: 0 }; prods[k].gasto += cents(p.gasto);
      secs[sc] = (secs[sc] || 0) + cents(p.gasto);
      for (const c of p.cortes || []) { const kc = k + SEP + norm(c.nome); cortes[kc] = cortes[kc] || { p: p.produto, c: c.nome, gasto: 0 }; cortes[kc].gasto += cents(c.gasto); }
    }
    const ord = (a, b) => b.gasto - a.gasto;
    idx = { ver: dadosVer, prods: Object.keys(prods).map(k => prods[k]).sort(ord), secs: Object.keys(secs).map(s => ({ nome: s, gasto: secs[s] })).sort(ord), cortes: Object.keys(cortes).map(k => cortes[k]).sort(ord) };
    return idx;
  }

  /* ---------- atalhos ---------- */
  function salvas() {
    const L = cfg().buscas;
    return (Array.isArray(L) ? L : []).filter(b => b && TIPOS[b.t] && typeof b.v === 'string' && b.v.trim() && b.v.length <= 160 && perOk(b.p)).slice(0, MAX_SALVAS);
  }
  /* sugeridos pelos dados: dízimo no ano, carnes em 6 meses, mercado no mês e os tipos de gasto que mais saíram nos últimos 3 meses */
  function sugeridos() {
    const o = [], usado = {}, M = S.mesHoje, ini = addMes(M, -2);
    for (const x of rows('gastos')) { const m = mesVisto(x) || ''; if (x.categoria && m >= ini && m <= M) usado[x.categoria] = (usado[x.categoria] || 0) + cents(x.valor); }
    for (const x of rows('contas')) { const m = x.mes || ''; const k = catDaConta(x); if (m >= ini && m <= M && !contaFolha(x) && contaSaiu(x)) usado[k] = (usado[k] || 0) + contaValor(x); }
    const todas = new Set(rows('gastos').map(x => x.categoria).concat(rows('contas').map(catDaConta)).filter(Boolean));
    const diz = [...todas].find(c => /DIZIM/.test(norm(c).toUpperCase()));
    if (diz) o.push({ t: 'cat', v: diz, p: 'ano' });
    const ix = indiceProdutos(); if (ix && ix.secs.some(s => s.nome === 'Carnes e peixes')) o.push({ t: 'sec', v: 'Carnes e peixes', p: '6m' });
    if (todas.has('Mercado')) o.push({ t: 'cat', v: 'Mercado', p: 'mes' });
    for (const c of Object.keys(usado).sort((a, b) => usado[b] - usado[a])) { if (o.length >= 6) break; if (!o.some(s => s.t === 'cat' && s.v === c)) o.push({ t: 'cat', v: c, p: '3m' }); }
    return o;
  }
  function salvar(sel, p) {
    const nova = { t: sel.t, v: String(sel.v), p }; if (sel.c) nova.c = sel.c;
    return saveConfig(f => { const L = (Array.isArray(f.buscas) ? f.buscas : []).filter(b => b && !(mesmaSel(b, nova) && b.p === p));
      return Object.assign({}, f, { buscas: [nova].concat(L).slice(0, MAX_SALVAS) }); }).then(ok => { if (ok) { toast('Busca salva nos atalhos.'); desenhar(); } });
  }
  function tirar(b) {
    const igual = x => x && mesmaSel(x, b) && x.p === b.p;
    tirarDosAjustes('Atalho "' + rotSel(b) + '" tirado.', f => Object.assign({}, f, { buscas: (Array.isArray(f.buscas) ? f.buscas : []).filter(x => !igual(x)) }),
      f => (Array.isArray(f.buscas) ? f.buscas : []).some(igual) ? null : Object.assign({}, f, { buscas: [b].concat(Array.isArray(f.buscas) ? f.buscas : []).slice(0, MAX_SALVAS) })).then(() => desenhar());
  }

  /* ---------- tela ---------- */
  let q = null, tipo = null, res = null, bts = null, volta = null, tm = 0;
  const aberta = () => { const d = $('#dlg'); return !!(d && d.open && q && d.contains(q)); };
  const escolher = (sel, p) => { if (p) S.buscaPer = p; S.buscaSel = sel; desenhar(); const d = $('#dlg'); if (d) d.scrollTop = 0; };
  const chip = (rot, fn, extra) => h('button', Object.assign({ type: 'button', class: 'chip-btn', onclick: fn }, extra || {}), rot);
  const grupo = (tit, nos) => nos.length ? h('div', { class: 'bq-grupo' }, h('h3', { class: 'sub' }, tit), h('div', { class: 'bq-chips' }, nos)) : null;
  function abrirLanc(col, x) { abrirRegistro(col, x); voltarDepois(() => abrir({ voltando: true })); }

  function linha(a) {
    const x = a.x, tit = a.col === 'contas' ? x.nome : a.col === 'entradas' ? titEntrada(x) : (x.descricao || x.categoria);
    return h('button', { type: 'button', class: 'fat-item', onclick: () => abrirLanc(a.col, x), title: 'Abrir' }, h('span', { class: 'fd num' }, a.data ? diaMes(a.data) : '—'),
      h('span', { class: 'ft' }, tit, h('small', null, [a.col === 'gastos' ? x.categoria : a.col === 'contas' ? catDaConta(x) + ' · Conta fixa' + (a.fora ? ' (' + a.fora + ')' : '') : 'Entrada',
        x.forma ? x.forma + (x.cartao ? ' ' + x.cartao : '') : '', x.parcelas > 1 && x.parcela ? x.parcela + '/' + x.parcelas : '', x.quem].filter(Boolean).join(' · '))),
      h('b', { class: 'num' + (a.ent ? ' pos' : '') + (a.fora ? ' muted' : '') }, brl(a.v)));
  }
  /* mês a mês (até 24 meses; em "Tudo", ano a ano). Meses futuros ficam de fora */
  function barras(P, porMes) {
    let L;
    if (P.k === 'tudo') { const pa = {}; for (const m in porMes) pa[m.slice(0, 4)] = (pa[m.slice(0, 4)] || 0) + porMes[m]; L = Object.keys(pa).sort().map(y => [y, pa[y]]); }
    else L = P.meses.filter(m => m <= S.mesHoje).map(m => [mesAbr(m), porMes[m] || 0]);
    if (L.length < 2 || L.length > 24) return null;
    const mx = Math.max(1, ...L.map(x => x[1]));
    return h('div', { class: 'bq-barras' }, h('h3', { class: 'sub' }, P.k === 'tudo' ? 'Ano a ano' : 'Mês a mês'), h('div', { class: 'hb' }, L.map(([r, v]) => h('div', { class: 'hb-row' },
      h('div', { class: 'lab' }, h('span', null, r), h('span', { class: 'num' }, v ? brl(v) : '—')), h('div', { class: 'track' }, h('i', { style: 'width:' + (v / mx * 100) + '%' }))))));
  }
  function comparar(P, total, antTotal) {
    if (antTotal == null || !P.ant) return null;
    if (!antTotal) return total ? h('p', { class: 'note' }, 'Em ' + P.antRot + ': nada.') : null;
    const d = total - antTotal;
    if (!d) return h('p', { class: 'note num' }, 'Igual a ' + P.antRot + ' (' + brl(antTotal) + ').');
    const pc = Math.round(Math.abs(d) / antTotal * 100);
    return h('p', { class: 'note num bq-cmp ' + (d > 0 ? 'mais' : 'menos') }, (d > 0 ? '▲ ' : '▼ ') + pc + '% · ' + brl(Math.abs(d)) + (d > 0 ? ' a mais' : ' a menos') + ' que ' + P.antRot + ' (' + brl(antTotal) + ')');
  }
  const mesesAte = P => P.meses.filter(m => m <= S.mesHoje).length;
  const media = (P, total) => { const n = mesesAte(P); return P.k !== 'mes' && P.k !== 'tudo' && n > 1 && total ? h('p', { class: 'note num' }, 'Média de ' + brl(Math.round(total / n)) + ' por mês.') : null; };
  function botaoSalvar(sel, p) {
    const ja = salvas().some(b => mesmaSel(b, sel) && b.p === p);
    return ja ? h('span', { class: 'note bq-salva' }, '✓ Nos seus atalhos') : h('button', { type: 'button', class: 'btn small ghost', onclick: () => salvar(sel, p) }, '☆ Salvar esta busca nos atalhos');
  }

  /* resultado de tipo de gasto, marcador, comércio ou texto */
  function resultadoLanc(P, sel, antOk) {
    const r = lancamentos(P.meses, sel), sai = r.L.filter(a => !a.ent), ent = r.L.filter(a => a.ent);
    const tS = sai.reduce((s, a) => s + a.v, 0), tE = ent.reduce((s, a) => s + a.v, 0), porMes = {};
    for (const a of (sai.length || !ent.length ? sai : ent)) porMes[a.mes] = (porMes[a.mes] || 0) + a.v;
    const ant = antOk && P.ant ? lancamentos(P.ant, sel).L : null, tAnt = ant ? ant.filter(a => sai.length || !ent.length ? !a.ent : a.ent).reduce((s, a) => s + a.v, 0) : null;
    const tot = sai.length || !ent.length ? tS : tE, nome = TIPOS[sel.t] + ' · ' + rotSel(sel);
    const out = [h('p', { class: 'bq-oque' }, nome),
      totalMarcador(tot, plural(r.L.length, 'lançamento', 'lançamentos') + ' · ' + P.rot, false),
      sai.length && ent.length ? h('p', { class: 'busca-tot num' }, h('b', null, brl(tS)), ' de saídas e ', h('b', { class: 'pos' }, brl(tE)), ' de entradas') : null,
      media(P, tot), comparar(P, tot, tAnt), barras(P, porMes),
      h('div', { class: 'bq-acoes' }, botaoSalvar(sel, P.k), sel.t === 'marc' ? h('button', { type: 'button', class: 'btn small ghost', onclick: () => { abrirMarcadores(sel.v); voltarDepois(() => abrir({ voltando: true })); } }, 'Ver o marcador completo ›') : null)];
    if (!r.L.length && !r.fora.length) out.push(h('p', { class: 'empty' }, 'Nada encontrado em ' + P.rot + '.'));
    let mes = '';
    for (const a of r.L.slice(0, LIM)) { if (a.mes !== mes) { mes = a.mes; out.push(h('h3', { class: 'sub num' }, nomeMes(a.mes))); } out.push(linha(a)); }
    if (r.L.length > LIM) out.push(h('p', { class: 'note' }, 'Mostrando os ' + LIM + ' mais recentes. O total acima conta todos.'));
    if (r.fora.length) { out.push(h('h3', { class: 'sub' }, 'Ainda não saiu · fora do total'), h('p', { class: 'note' }, 'Conta fixa a pagar, prevista ou descontada em folha: aparece aqui, mas não entra no total.')); for (const a of r.fora.slice(0, LIM)) out.push(linha(a)); }
    return out;
  }
  /* resultado de produto, seção de produtos ou corte (só compras com itens) */
  function resultadoProd(P, sel, antOk) {
    if (!temNota()) { carregarNota(); return [h('p', { class: 'note' }, 'Carregando os produtos…')]; }
    const C = comprasFiltradas(P.meses, sel), aj = ajustesNota(), soma = L => L.reduce((s, c) => s + c.itens.reduce((t, it) => t + cents(it.total), 0), 0);
    const tot = soma(C), porMes = {};
    for (const c of C) { const m = c.ref ? mesVisto(c.ref) : String(c.data).slice(0, 7); porMes[m] = (porMes[m] || 0) + c.itens.reduce((t, it) => t + cents(it.total), 0); }
    const tAnt = antOk && P.ant ? soma(comprasFiltradas(P.ant, sel)) : null, si = semItens(P.meses, C);
    const out = [h('p', { class: 'bq-oque' }, TIPOS[sel.t] + ' · ' + rotSel(sel)), totalMarcador(tot, plural(C.length, 'compra', 'compras') + ' com itens · ' + P.rot, false)];
    const rp = C.length ? Nota.resumoProdutos(C, aj) : [];
    if (sel.t !== 'sec') for (const p of rp) if (!p.semMedida && p.qtd > 0) {
      const un = p.base === 'un' ? ' un' : p.base === 'kg' ? ' kg' : p.base === 'm' ? ' m' : ' L', base = p.base === 'un' ? ' a unidade' : p.base === 'kg' ? ' o quilo' : p.base === 'm' ? ' o metro' : ' o litro';
      out.push(h('p', { class: 'note num' }, 'Quantidade: ' + NF_QTD.format(p.qtd) + un + ' · preço médio ' + brl(Math.round(p.unitMedio * 100)) + base + '.')); }
    out.push(media(P, tot), comparar(P, tot, tAnt), barras(P, porMes), h('div', { class: 'bq-acoes' }, botaoSalvar(sel, P.k)));
    if (si.n) out.push(h('p', { class: 'note bq-aviso' }, 'Conta só as compras lançadas com os itens da nota. Em ' + P.rot + ', ' + plural(si.n, 'compra', 'compras') + ' de ' + si.cats.join(', ') + ' somando ' + brl(si.v) + (si.n === 1 ? ' foi lançada' : ' foram lançadas') + ' sem os itens e não ' + (si.n === 1 ? 'entra' : 'entram') + ' aqui.'));
    if (!C.length) { out.push(h('p', { class: 'empty' }, 'Nenhuma compra com esse produto em ' + P.rot + '.')); return out; }
    if (sel.t === 'sec') {
      /* a seção lista os produtos dela (toque para ver um só) */
      const pp = {}; for (const p of rp) { const k = Nota.chave(p.produto); pp[k] = pp[k] || { nome: p.produto, v: 0 }; pp[k].v += cents(p.gasto); }
      out.push(h('h3', { class: 'sub' }, 'Produtos'));
      for (const p of Object.keys(pp).map(k => pp[k]).sort((a, b) => b.v - a.v)) out.push(h('button', { type: 'button', class: 'fat-item', onclick: () => escolher({ t: 'prod', v: p.nome }) },
        h('span', { class: 'fd' }, ''), h('span', { class: 'ft' }, p.nome, h('small', null, pct(p.v, tot) + ' do total')), h('b', { class: 'num' }, brl(p.v))));
      return out;
    }
    let mes = '';
    const L = C.slice().sort((a, b) => String(b.data).localeCompare(String(a.data)));
    for (const c of L.slice(0, LIM)) {
      const m = String(c.data).slice(0, 7); if (m !== mes) { mes = m; out.push(h('h3', { class: 'sub num' }, nomeMes(m))); }
      const v = c.itens.reduce((t, it) => t + cents(it.total), 0), its = c.itens.map(it => { const un = Nota.rotuloUn(it.un), peso = /^(kg|g|L|ml|m)$/.test(un);
        return Nota.nomeDoItem(it.nome) + (it.qtd > 0 && (it.qtd !== 1 || peso) ? ' ' + NF_QTD.format(it.qtd) + (un ? ' ' + un : '') : ''); }).join(', ');
      out.push(h('button', { type: 'button', class: 'fat-item', onclick: () => { if (c.ref) abrirLanc('gastos', c.ref); }, title: 'Abrir' }, h('span', { class: 'fd num' }, c.data ? diaMes(c.data) : '—'),
        h('span', { class: 'ft' }, c.loja || (c.ref && c.ref.categoria) || 'Compra', h('small', null, its)), h('b', { class: 'num' }, brl(v))));
    }
    if (L.length > LIM) out.push(h('p', { class: 'note' }, 'Mostrando as ' + LIM + ' mais recentes. O total acima conta todas.'));
    return out;
  }

  /* sugestões para o texto digitado */
  function sugestoes(termo) {
    const t = norm(termo), M = 4;
    const cats = [...new Set(cfg().categorias.concat(rows('gastos').map(x => x.categoria), rows('contas').map(catDaConta)).filter(Boolean))].filter(c => norm(c).includes(t)).slice(0, M);
    const ix = indiceProdutos();
    const prods = ix ? [].concat(ix.secs.filter(s => norm(s.nome).includes(t) || norm(rotSec(s.nome)).includes(t)).slice(0, 2).map(s => ({ t: 'sec', v: s.nome, r: rotSec(s.nome) + ' (todos)' })),
      ix.prods.filter(p => norm(p.nome).includes(t)).slice(0, 5).map(p => ({ t: 'prod', v: p.nome, r: p.nome })),
      ix.cortes.filter(c => norm(c.c).includes(t)).slice(0, 4).map(c => ({ t: 'corte', v: c.p + SEP + c.c, r: c.c + ' (' + c.p + ')' }))) : [];
    const marcs = (typeof marcadores === 'function' ? marcadores() : []).filter(m => norm(m.nome).includes(t)).slice(0, 3);
    /* comércio: só a loja que veio da nota (a descrição digitada já entra na busca pelo texto, logo abaixo) */
    const lojas = []; const vistas = new Set(cats.map(norm));
    for (const g of rows('gastos')) { if (!(g.nota && g.nota.loja)) continue; const l = lojaDe(g), k = norm(l); if (!vistas.has(k) && k.includes(t)) { vistas.add(k); lojas.push(l); if (lojas.length >= 3) break; } }
    /* a sugestão usa o período escolhido nos botões na hora do toque */
    return [grupo('Tipo de gasto', cats.map(c => chip(c, () => escolher({ t: 'cat', v: c })))),
      !ix && typeof Nota === 'undefined' ? h('p', { class: 'note' }, 'Carregando os produtos das notas…') : grupo('Produtos das notas', prods.map(p => chip(p.r, () => escolher({ t: p.t, v: p.v })))),
      grupo('Marcador', marcs.map(m => chip(m.nome, () => escolher({ t: 'marc', v: m.nome })))),
      grupo('Comércio', lojas.map(l => chip(l, () => escolher({ t: 'loja', v: l }))))].filter(Boolean);
  }
  function atalhos() {
    const sv = salvas(), sg = sugeridos().filter(s => !sv.some(b => mesmaSel(b, s) && b.p === s.p)), out = [];
    const rot = b => rotSel(b) + ' · ' + rotPer(b.p).toLowerCase();
    if (sv.length) out.push(h('div', { class: 'bq-grupo' }, h('h3', { class: 'sub' }, 'Seus atalhos'), h('div', { class: 'bq-chips' }, sv.map(b => h('span', { class: 'bq-salvo' },
      chip(rot(b), () => escolher({ t: b.t, v: b.v, c: b.c }, b.p)), h('button', { type: 'button', class: 'bq-x', 'aria-label': 'Tirar o atalho ' + rot(b), onclick: () => tirar(b) }, '×'))))));
    if (sg.length) out.push(grupo('Sugestões', sg.map(b => chip(rot(b), () => escolher({ t: b.t, v: b.v }, b.p)))));
    out.push(h('p', { class: 'note' }, 'Escolha o período nos botões acima e digite o que procura: um tipo de gasto (dízimo, mercado), um produto das notas (carne, café), um corte (picanha), um marcador, um comércio ou qualquer texto da descrição. Toque numa sugestão para ver o total, a média, a comparação com o período anterior e o mês a mês.'));
    return out;
  }

  function desenhar() {
    if (!aberta()) return;
    clearTimeout(tm);
    if (!perOk(S.buscaPer)) S.buscaPer = 'tudo';
    S.busca = q.value; S.buscaTipo = tipo.value;
    const sel = S.buscaSel || null, P = periodo(S.buscaPer);
    for (const b of bts.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === S.buscaPer));
    tipo.hidden = !!sel;
    volta.textContent = sel ? '‹ Voltar às sugestões' : '‹ Voltar';
    if (S.mode === 'cloud' && P.k === 'tudo' && !S.anosOk) { res.replaceChildren(h('p', { class: 'note' }, S.anosErro ? 'Sem conexão para buscar em todos os anos. Tente de novo em instantes.' : 'Carregando os anos…')); tm = setTimeout(desenhar, 500); return; }
    const anos = P.k === 'tudo' ? anosConhecidos() : anosDe(P.meses.concat(P.ant || []).sort()), falta = faltaCarregar(anos);
    /* o período anterior só compara quando já carregou; o período escolhido precisa estar todo carregado */
    const doP = P.k === 'tudo' ? anos : anosDe(P.meses), faltaP = falta.filter(k => doP.some(y => k.slice(-4) === String(y)));
    if (faltaP.length) { const erro = faltaP.some(k => S.falhas.has(k)) || !navigator.onLine;
      res.replaceChildren(h('p', { class: 'note' }, erro ? 'Sem conexão para carregar ' + P.rot + '. Tentando de novo…' : 'Carregando os lançamentos de ' + P.rot + '…')); tm = setTimeout(desenhar, erro ? 1500 : 400); return; }
    if (falta.length) tm = setTimeout(desenhar, 600);
    const antOk = !falta.length;
    let out;
    try {
      if (sel) out = sel.t === 'sec' || sel.t === 'prod' || sel.t === 'corte' ? resultadoProd(P, sel, antOk) : resultadoLanc(P, sel, antOk);
      else {
        const termo = q.value.replace(/\s+/g, ' ').trim();
        if (norm(termo).length < 2) out = atalhos();
        else {
          if (typeof Nota === 'undefined') carregarNota();
          const sg = sugestoes(termo);
          /* o texto é o nome de um marcador: o total dele (o mesmo do detalhe, em todos os meses) vem em destaque, como na busca de antes (v57) */
          const tM = typeof marcadores === 'function' && marcadores().some(x => norm(x.nome) === norm(termo)) ? totalDoMarcador(termo) : null;
          const dest = tM ? h('div', { class: 'lan-marc-tot' }, totalMarcador(tM.c, plural(tM.n, 'lançamento', 'lançamentos') + ' com o marcador' + (tM.ini ? ' · ' + (tM.ini === tM.fim ? nomeMes(tM.ini) : 'de ' + mesAbr(tM.ini) + ' a ' + mesAbr(tM.fim)) : ''), S.mode === 'cloud' && !S.anosOk, tM.nome),
            h('button', { type: 'button', class: 'btn small ghost', onclick: () => { abrirMarcadores(tM.nome); voltarDepois(() => abrir({ voltando: true })); } }, 'Ver o detalhe ›')) : null;
          out = [dest].concat(sg.length ? [h('div', { class: 'bq-sugs' }, sg)] : [], [h('h3', { class: 'sub bq-qq' }, 'Em qualquer campo da descrição')], resultadoLanc(P, { t: 'texto', v: termo, c: tipo.value }, antOk).slice(1));
        }
      }
    } catch (e) { console.error(e); out = [h('p', { class: 'note' }, 'Não foi possível montar a busca. Feche e abra de novo.')]; }
    res.replaceChildren(...out.filter(Boolean));
  }

  /* abre a busca. op.voltando: reaberta ao fechar um lançamento aberto dela (mantém o que estava escolhido e não abre o teclado) */
  function abrir(op) {
    op = op || {};
    const dlg = $('#dlg');
    if (!op.voltando && op.sel !== undefined) S.buscaSel = op.sel;
    if (op.per && perOk(op.per)) S.buscaPer = op.per;
    if (!perOk(S.buscaPer)) S.buscaPer = 'tudo';
    q = h('input', { type: 'search', id: 'busca-q', placeholder: 'Ex.: dízimo, carne, Uber, Natal', autocomplete: 'off', value: S.busca || '', 'aria-label': 'Buscar' });
    tipo = h('select', { id: 'busca-tipo', 'aria-label': 'Onde procurar o texto' }, [['gastos', 'Gastos'], ['entradas', 'Entradas'], ['contas', 'Contas fixas'], ['tudo', 'Tudo']].map(([v, l]) => h('option', { value: v, selected: v === (S.buscaTipo || 'gastos') }, l)));
    res = h('div', { class: 'busca-res', 'aria-live': 'polite' });
    bts = h('div', { class: 'cp-bts bq-per', role: 'group', 'aria-label': 'Período da busca' }, PERS.map(([k, l]) => h('button', { type: 'button', class: 'pill', 'data-p': k, 'aria-pressed': 'false', onclick: () => { S.buscaPer = k; desenhar(); } }, l)));
    volta = h('button', { type: 'button', class: 'btn small ghost', onclick: () => { if (S.buscaSel) { S.buscaSel = null; desenhar(); try { q.focus({ preventScroll: true }); } catch (_) {} } else dlg.close(); } }, '‹ Voltar');
    q.addEventListener('input', () => { if (S.buscaSel) S.buscaSel = null; clearTimeout(tm); tm = setTimeout(desenhar, 180); });
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const b = res.querySelector('.bq-sugs .chip-btn'); if (b) b.click(); } });
    tipo.addEventListener('change', desenhar);
    dlg.replaceChildren(h('div', { class: 'folha busca bq' }, h('div', { class: 'folha-volta' }, volta), h('h2', { id: 'dlg-title' }, 'Buscar'),
      h('div', { class: 'busca-campos' }, q, tipo), bts, res,
      h('div', { class: 'actions' }, h('div', { class: 'left' }), h('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Fechar'))));
    mostraDlg(dlg); desenhar();
    if (!op.voltando && !S.buscaSel) q.focus();
    refazAoMudar(desenhar);
    if (typeof Nota === 'undefined') carregarNota();
  }

  window.Busca = { abrir, periodo, _t: { anosDe, listaMeses, rotSel, mesmaSel } };
})();
