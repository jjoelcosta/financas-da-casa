/* node testes/partes.test.js : partes do marcador (extras.js) com o resto do app trocado por dublês. Dados fictícios. */
const vm = require('vm'), fs = require('fs'), path = require('path');
let ok = 0, falhas = [];
function eq(nome, got, exp) {
  const a = JSON.stringify(got), b = JSON.stringify(exp);
  if (a === b) ok++; else { falhas.push(nome); console.log('FALHA', nome, '\n   veio    ', a, '\n   esperado', b); }
}
let banco = { partesMarc: {} }, local = { partesMarc: {} }, registros = [];
const ctx = {
  console, setTimeout, addEventListener() {}, navigator: {}, localStorage: { getItem() { return null; }, setItem() {} },
  document: { addEventListener() {}, querySelector() { return null; } },
  norm: s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(),
  cents: v => Math.round(Number(v) * 100), contaValor: c => Math.round(Number(c.planejado) * 100),
  cfg: () => local,
  nomeLimpo: t => String(t == null ? '' : t).replace(/\s+/g, ' ').trim(),
  rows: col => registros.filter(o => o.col === col).map(o => o.r),
  /* como o do app: a função recebe a versão relida do banco */
  saveConfig: async fn => { const n = fn(JSON.parse(JSON.stringify(banco))); if (!n) return false; banco = n; local = JSON.parse(JSON.stringify(n)); return true; }
};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'extras.js'), 'utf8'), ctx);
const run = c => vm.runInContext(c, ctx);

eq('chave sem acento, espaço e caixa', run("chaveMarc('  Férias   Resort ')"), 'ferias resort');
eq('lista: sem repetidos, aparada', run("listaPartes([' Uber ','uber','Ceia','','  '])"), ['Uber', 'Ceia']);
eq('lista: no máximo 30', run("listaPartes(Array.from({length:40},(_,i)=>'P'+i)).length"), 30);
eq('lista: sem limite quando pedido', run("listaPartes(Array.from({length:40},(_,i)=>'P'+i),Infinity).length"), 40);
eq('nome longo cortado em 30', run("listaPartes(['x'.repeat(50)])[0].length"), 30);

(async () => {
  await run("guardarPartes('Natal',['Uber','Ceia'])");
  eq('grava a lista na chave do marcador', banco.partesMarc.natal, ['Uber', 'Ceia']);
  eq('partesDe com outra grafia do marcador', run("partesDe(' natal ')"), ['Uber', 'Ceia']);
  eq('grafia da lista: "uber " vira "Uber"', run("parteLimpa('Natal','uber ')"), 'Uber');
  registros = [{ col: 'gastos', r: { id: 'a', marcador: 'Natal', parte: 'Táxi', valor: 10 } }];
  eq('grafia de um lançamento: "taxi" vira "Táxi"', run("parteLimpa('Natal','taxi')"), 'Táxi');
  eq('sem marcador não há parte', run("parteLimpa('','Uber')"), '');

  /* outro celular pôs "Presentes" e este aparelho ainda não recebeu */
  banco.partesMarc.natal = ['Uber', 'Ceia', 'Presentes'];
  await run("lembrarParte('Natal','Bebidas')");
  eq('lembrar parte nova não apaga a do outro celular', banco.partesMarc.natal, ['Uber', 'Ceia', 'Presentes', 'Bebidas']);
  local = { partesMarc: { natal: ['Uber', 'Ceia'] } }; banco.partesMarc.natal = ['Uber', 'Ceia', 'Presentes'];
  await run("guardarPartes('Natal',['Ceia'],false,['Uber','Ceia'])");
  eq('organizar: tira o que a pessoa tirou e mantém o que chegou do outro celular', banco.partesMarc.natal, ['Ceia', 'Presentes']);
  await run("guardarPartes('Natal',[])");
  eq('lista vazia apaga a chave', 'natal' in banco.partesMarc, false);

  /* somas: gasto e conta somam, entrada abate; partes com nomes que existem em todo objeto não quebram */
  local = { partesMarc: { natal: ['Ceia', 'Decoração'] } };
  registros = [
    { col: 'gastos', r: { id: '1', marcador: 'Natal', parte: 'Ceia', valor: 100 } },
    { col: 'gastos', r: { id: '2', marcador: 'Natal', parte: 'ceia', valor: 20.5 } },
    { col: 'gastos', r: { id: '3', marcador: 'Natal', parte: 'constructor', valor: 5 } },
    { col: 'contas', r: { id: '4', marcador: 'Natal', planejado: 30 } },
    { col: 'entradas', r: { id: '5', marcador: 'Natal', valor: 10 } }
  ];
  const P = run("partesDoMarcador('Natal')");
  eq('total = gastos + contas − entradas', P.total, 10000 + 2050 + 500 + 3000 - 1000);
  eq('soma das partes = total', P.grupos.reduce((s, g) => s + g.total, 0), P.total);
  eq('ordem: lista, depois as dos lançamentos, "Sem parte" no fim', P.grupos.map(g => g.rot), ['Ceia', 'Decoração', 'constructor', 'Sem parte']);
  eq('"ceia" e "Ceia" são a mesma parte', P.grupos[0].itens.length, 2);
  eq('parte da lista sem lançamento aparece com zero', P.grupos[1].total, 0);
  eq('"Sem parte" junta conta e entrada sem parte', P.grupos[3].total, 2000);
  eq('usadas', P.usadas, true);

  console.log('\n' + ok + ' verificações passaram, ' + falhas.length + ' falharam' + (falhas.length ? ': ' + falhas.join(' | ') : ''));
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.log('EXCEÇÃO', e); process.exit(1); });
