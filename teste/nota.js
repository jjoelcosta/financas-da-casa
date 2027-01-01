/* nota.js: leitura de nota fiscal (NFC-e) e comparativo de preços.
   Só funções puras, sem DOM, sem rede e sem dependências. Funciona no navegador (window.Nota) e no Node (require).
   - lerQr(texto):        o que está no QR code da nota -> chave de acesso, loja (CNPJ), mês, número
   - lerNotaTexto(texto): texto colado (página da Fazenda, cupom impresso ou lista livre) -> itens
   - padronizar(nome):    "LEITE INT ITALAC 1L" -> produto "Leite", embalagem de 1 L
   - resumoProdutos / compararMercados: quanto se gasta por produto e onde está mais barato */
(function (root) {
  'use strict';

  var UF = {11:'RO',12:'AC',13:'AM',14:'RR',15:'PA',16:'AP',17:'TO',21:'MA',22:'PI',23:'CE',24:'RN',25:'PB',26:'PE',27:'AL',28:'SE',29:'BA',
    31:'MG',32:'ES',33:'RJ',35:'SP',41:'PR',42:'SC',43:'RS',50:'MS',51:'MT',52:'GO',53:'DF'};
  var UNIDADES = 'UN|UND|UNID|KG|G|GR|L|LT|ML|PC|PCT|PCS|PT|CX|FD|DZ|BD|SC|FR|GF|LA|TP|VD|RL|MC|M|CJ|KIT|BJ|SH|PAR|EMB';

  function cent(v) { return Math.round(v * 100); }

  /* "1.234,56" -> 1234.56 ; "27,50" -> 27.5 ; "1.00" -> 1 ; "0.356" -> 0.356 (ponto sozinho = decimal) */
  function numero(s) {
    if (s == null) return NaN;
    s = String(s).replace(/[^\d.,-]/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  function soDigitos(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }

  /* dígito verificador da chave de acesso (módulo 11, pesos 2 a 9 da direita para a esquerda) */
  function dvChave(c43) {
    var soma = 0, peso = 2;
    for (var i = c43.length - 1; i >= 0; i--) { soma += Number(c43[i]) * peso; peso = peso === 9 ? 2 : peso + 1; }
    var r = 11 - (soma % 11);
    return r >= 10 ? 0 : r;
  }

  function lerChave(texto) {
    var c = soDigitos(texto);
    if (c.length !== 44) return null;
    var mes = Number(c.substr(4, 2));
    var o = {
      chave: c, uf: UF[Number(c.substr(0, 2))] || '', mes: '20' + c.substr(2, 2) + '-' + c.substr(4, 2),
      cnpj: c.substr(6, 14), modelo: c.substr(20, 2), serie: Number(c.substr(22, 3)), numero: Number(c.substr(25, 9)),
      valida: dvChave(c.substr(0, 43)) === Number(c[43]) && mes >= 1 && mes <= 12,
      /* 35º número da chave: como a nota foi emitida. 9 = contingência (a loja estava sem conexão e envia a nota à Fazenda depois) */
      tpEmis: Number(c[34])
    };
    o.nfce = o.modelo === '65';
    o.contingencia = o.tpEmis === 9;
    return o;
  }

  /* o QR da NFC-e é um endereço da Fazenda com a chave no parâmetro p (versão 2) ou chNFe (versão 1) */
  function lerQr(texto) {
    var t = String(texto || '').trim(), bruto = t, m;
    try { bruto = decodeURIComponent(t); } catch (e) { /* fica como veio */ }
    var cand = null;
    var partes = null;
    if ((m = /[?&]p=([^&#\s]+)/i.exec(bruto))) { partes = m[1].split('|'); cand = partes[0]; }
    else if ((m = /[?&]chNFe=(\d{44})/i.exec(bruto))) cand = m[1];
    else if ((m = /(?:^|\D)((?:\d[\s.]?){44})(?:\D|$)/.exec(bruto))) cand = m[1];
    var ch = cand ? lerChave(cand) : null;
    if (!ch) return null;
    ch.url = ch.valida && enderecoFazenda(t) ? t : '';
    /* QR de nota em contingência (versão 2) traz mais campos: chave|2|ambiente|dia|valor total|resumo|token|hash.
       O valor e o dia vêm no próprio QR, sem precisar da Fazenda */
    if (partes && partes.length >= 8 && /^\d{1,2}$/.test(partes[3]) && /^\d+(\.\d{1,2})?$/.test(partes[4])) {
      var dia = Number(partes[3]), vq = Number(partes[4]);
      ch.contingencia = true;
      if (vq > 0 && vq < 1e7) ch.valor = vq;
      if (dia >= 1 && dia <= 31) ch.data = ch.mes + '-' + (dia < 10 ? '0' : '') + dia;
    }
    return ch;
  }

  /* o botão "Abrir a nota na Fazenda" só aparece para endereço de órgão público (gov.br), sem usuário/senha no endereço.
     Um QR qualquer com "?p=" e 44 números não vira link. Aceita http porque o QR de alguns estados (DF incluído) é http. */
  function enderecoFazenda(t) {
    if (/\s/.test(t) || typeof URL !== 'function') return false;
    try {
      var u = new URL(t);
      return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password && /(^|\.)gov\.br$/i.test(u.hostname);
    } catch (e) { return false; }
  }

  function eanValido(cod) {
    var d = soDigitos(cod);
    if (d !== String(cod).trim() || [8, 12, 13, 14].indexOf(d.length) < 0) return false;
    if (/^0+$/.test(d)) return false;
    var soma = 0;
    for (var i = d.length - 2, p = 3; i >= 0; i--, p = p === 3 ? 1 : 3) soma += Number(d[i]) * p;
    return (10 - (soma % 10)) % 10 === Number(d[d.length - 1]);
  }

  var PARAR = new RegExp('^\\s*(?:(?:sub)?\\s*total\\b|valor\\s+(?:a\\s+pagar|total|pago|l[ií]quido)|vl\\.?\\s*total\\s*$|descontos?\\b|acr[ée]scimos?\\b|troco\\b|dinheiro\\b|' +
    'cart[ãa]o\\s+de\\b|cr[ée]dito\\b|d[ée]bito\\b|pix\\b|forma\\s+de\\s+pagamento|qtde?\\.?\\s*total|informa[çc][ãa]o\\s+dos\\s+tributos|tributos\\b|trib\\.?\\s+aprox|' +
    'cpf\\b|cnpj\\b|ie\\s*:|chave\\s+de\\s+acesso|protocolo|consumidor\\b|emiss[ãa]o\\b|n[úu]mero\\s*:|s[ée]rie\\s*:|documento\\s+auxiliar|danfe\\b|nfc-?e\\b|' +
    'consulte\\b|data/hora|visualizar\\b|imprimir\\b|informa[çc][õo]es\\s+gerais|operador\\b|caixa\\s*:?\\s*\\d+\\s*(?:$|-|operador|pdv|n[ºo°])|vendedor\\b|obrigad|volte\\s+sempre|' +
    'c[óo]digo\\s+descri|#|item\\s+c[óo]d|https?:|www\\.|' +
    /* pagamento e rodapé do cupom: nunca são item */
    'cart[ãa]o\\b|visa\\b|master|elo\\b|hipercard|amex\\b|american\\s+express|vale\\s+(?:refei|alim)|pagamento\\b|recebid|valor\\s+recebid|vl\\.?\\s*recebid|' +
    'valor\\s+aprox|val\\.?\\s+aprox|inf\\.?\\s+dos\\s+tributos|lei\\s+(?:federal\\s+)?12\\.?741|ibpt\\b|icms\\b|federal\\b|estadual\\b|municipal\\b|' +
    'valor\\s+dos\\s+produtos|economi|voc[êe]\\s+economiz|juros\\b|cashback|saldo\\b|outros\\b)', 'i');
  /* no cupom, depois da linha do total não há mais item */
  var FIM_ITENS = /^\s*(?:(?:sub)?\s*total\b|valor\s+(?:a\s+pagar|total)\b|qtde?\.?\s*(?:total|de\s+itens)|total\s+de\s+itens)/i;

  /* v98: uma tabela só para a unidade de medida, usada na nota colada, no QR code, na foto, na digitação e nas contas.
     A loja escreve de muitos jeitos ("KGS", "QUILO", "LTS", "GRAMAS", "MT", "DUZIA"): tudo vira uma destas grafias.
     Embalagem (pacote, caixa, fardo, garrafa, lata...) conta como unidade; o que não está na tabela fica como veio. */
  var UN_CANON = { KG: 'KG', KGS: 'KG', K: 'KG', KGR: 'KG', KILO: 'KG', KILOS: 'KG', QUILO: 'KG', QUILOS: 'KG', QUILOGRAMA: 'KG', QUILOGRAMAS: 'KG',
    G: 'G', GR: 'G', GRS: 'G', GRAMA: 'G', GRAMAS: 'G',
    L: 'L', LT: 'L', LTS: 'L', LTR: 'L', LITRO: 'L', LITROS: 'L',
    ML: 'ML', MLS: 'ML', MILILITRO: 'ML', MILILITROS: 'ML',
    M: 'M', MT: 'M', MTS: 'M', METRO: 'M', METROS: 'M',
    DZ: 'DZ', DUZIA: 'DZ', DUZIAS: 'DZ',
    UN: 'UN', UND: 'UN', UNS: 'UN', UNI: 'UN', UNID: 'UN', UNIDADE: 'UN', UNIDADES: 'UN', U: 'UN',
    BDJ: 'BDJ', BJ: 'BDJ', BANDEJA: 'BDJ', BANDEJAS: 'BDJ', BANDEJ: 'BDJ',
    PCT: 'PCT', PCTE: 'PCT', PACOTE: 'PCT', PACOTES: 'PCT', CX: 'CX', CXA: 'CX', CAIXA: 'CX', CAIXAS: 'CX', FD: 'FD', FARDO: 'FD', FARDOS: 'FD',
    GARRAFA: 'GF', GARRAFAS: 'GF', LATA: 'LA', LATAS: 'LA', POTE: 'PT', POTES: 'PT', SACO: 'SC', SACOS: 'SC', ROLO: 'RL', ROLOS: 'RL', FRASCO: 'FR', FRASCOS: 'FR', PECA: 'PC', PECAS: 'PC' };
  /* outras embalagens que aparecem em nota (galão, barra, tubo, cartela, vidro, ampola, blister, frasco...) e área/volume (m2, m3): contam como unidade, sem aviso */
  var UN_OUTRAS = /^(GL|BR|TB|CT|VC|CP|JG|AMP|CPR|BL|FL|M2|M3)$/;
  var UN_ROTULO = { UN: 'un', KG: 'kg', G: 'g', L: 'L', ML: 'ml', M: 'm', DZ: 'dz', PCT: 'pct', CX: 'cx', FD: 'fd', BDJ: 'bdj' };
  function unidade(u) {
    var t = String(u == null ? '' : u).replace(/\u00b2/g, '2').replace(/\u00b3/g, '3').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!t) return 'UN';
    return Object.prototype.hasOwnProperty.call(UN_CANON, t) ? UN_CANON[t] : t.slice(0, 6);
  }
  /* a unidade é uma das que o app sabe contar (medida ou embalagem)? A que não é aparece para conferir */
  function unidadeConhecida(u) { var c = unidade(u); return Object.prototype.hasOwnProperty.call(UN_ROTULO, c) || UN_OUTRAS.test(c) || new RegExp('^(' + UNIDADES + ')$').test(c); }
  function rotuloUn(u) { var c = unidade(u); return UN_ROTULO[c] || c.toLowerCase(); }

  function limparNome(s) {
    /* também vírgula e ponto e vírgula soltos nas pontas ("Manteiga, 25" deixava "Manteiga,") */
    return String(s || '').replace(/\s+/g, ' ').replace(/^[\s\-*.:,;]+|[\s\-*.:,;]+$/g, '').trim();
  }

  function item(nome, cod, qtd, un, unit, total) {
    qtd = isFinite(qtd) && qtd > 0 ? qtd : 1;
    if (!isFinite(total) && isFinite(unit)) total = Math.round(unit * qtd * 100) / 100;
    if (!isFinite(unit) && isFinite(total)) unit = Math.round(total / qtd * 100) / 100;
    cod = String(cod || '').trim();
    var o = { nome: limparNome(nome), qtd: qtd, un: unidade(un), unit: unit, total: total };
    if (cod) o.cod = cod;
    if (eanValido(cod)) o.ean = cod;
    return o;
  }

  /* página de consulta da Fazenda (DF e estados com o mesmo visualizador):
       FARFALLE TRADIZIONALE (Cód: 30516) Vl. Total
       Qtde.: 1.00 UN: UN Vl. Unit.: 27,50 27,50                                              */
  function itensFazenda(t) {
    /* a busca começa no "(Cód" (sem grupo preguiçoso antes dele): texto longo ou cheio de "(" não trava a página.
       Aceita "R$" antes dos valores e a unidade vazia. */
    var V = '(?:R\\$\\s*)?([\\d.,]+)';
    var re = new RegExp('\\(\\s*C[óo]d(?:igo)?\\.?\\s*:\\s*([^)\\n]*)\\)\\s*(?:Vl\\.?\\s*Total)?\\s*Qtde?\\.?\\s*:?\\s*([\\d.,]+)\\s*UN\\.?\\s*:?\\s*([A-Za-z]{0,6})\\.?\\s*' +
      'Vl\\.?\\s*Unit\\.?\\s*:?\\s*' + V + '\\s*(?:Vl\\.?\\s*Total)?\\s*:?\\s*' + V, 'gi');
    var out = [], m, primeiro = -1, fimAnt = 0;
    while ((m = re.exec(t))) {
      /* nome: do fim do item anterior (ou do começo da linha) até o "(Cód" */
      var ini = Math.max(fimAnt, t.lastIndexOf('\n', m.index - 1) + 1), nome = limparNome(t.slice(ini, m.index));
      if (!nome) {            /* nome na linha de cima */
        var antes = t.slice(0, m.index).split('\n').map(limparNome).filter(Boolean);
        nome = antes.length ? antes[antes.length - 1] : '';
        ini = Math.max(0, t.lastIndexOf(nome, m.index));
      }
      if (primeiro < 0) primeiro = ini;
      out.push(item(nome, m[1], numero(m[2]), m[3] || 'UN', numero(m[4]), numero(m[5])));
      fimAnt = re.lastIndex;
    }
    return { itens: out, inicio: primeiro };
  }

  /* cupom impresso lido pela câmera, ou lista livre "nome valor" */
  function itensCupom(t) {
    var linhas = t.split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var U = '(' + UNIDADES + ')';
    var cab = '^(?:(\\d{1,3})\\s+)?(?:(\\d{4,14})\\s+)?';
    /* qtd UN [x] unitário [tributo do item "(2,32)" ou alíquota "18,00%" ou código "T1"] [=] total [código] */
    var meio = '([\\d.,]+)\\s*' + U + '\\s*([xX*\u00d7]\\s*)?(?:R\\$\\s*)?([\\d.,]+)(?:\\s+(?:\\(\\s*[\\d.,]+\\s*\\)|[\\d.,]+\\s*%|\\S{1,3}))?\\s+(?:=\\s*)?(?:R\\$\\s*)?([\\d.,]+)\\s*\\S{0,3}$';
    var cheia = new RegExp(cab + '(.+?)\\s+' + meio, 'i');
    var qtdLinha = new RegExp('^' + meio, 'i');
    var nomeLinha = new RegExp(cab + '(.+)$');
    var livre = /^(.+?)\s+(?:R\$\s*)?(-?\d{1,3}(?:\.\d{3})*,\d{2})\s*\S?$/;
    /* "ARROZ 2 UN 6,45 12,90": depois da unidade vêm dois valores (unitário e total). "ARROZ 5KG 12,90" é só o tamanho no nome: não pede conferência */
    var pareceQtd = new RegExp('\\d\\s*' + U + '\\b\\s*[xX*\u00d7]?\\s*(?:R\\$\\s*)?\\d+[.,]\\d{2}\\b.*\\d,\\d{2}', 'i');
    /* com o número do item na frente ("004 111 NOME"), o número seguinte é o código do produto, mesmo curto */
    function sep(num, cod, nome) { if (num && !cod) { var x = /^(\d{1,3})\s+(?=\D)(.+)$/.exec(nome); if (x) return [x[1], x[2]]; } return [cod, nome]; }
    /* sem o "X" entre quantidade e preço só aceita quando a conta fecha (qtd x unitário = total), para não ler coluna errada */
    function fecha(q, sinal, un, tot) { if (sinal) return true; var a = numero(q), b = numero(un), c = numero(tot); return a > 0 && Math.abs(Math.round(a * b * 100) - Math.round(c * 100)) <= 1; }
    var out = [], m, pend = null;
    for (var i = 0; i < linhas.length; i++) {
      var l = linhas[i];
      if (FIM_ITENS.test(l)) break;
      if (PARAR.test(l)) { pend = null; continue; }
      /* posições em cheia: 1 nº item, 2 código, 3 nome, 4 qtd, 5 un, 6 sinal, 7 unitário, 8 total */
      if ((m = cheia.exec(l)) && fecha(m[4], m[6], m[7], m[8])) {
        var a1 = sep(m[1], m[2], m[3]); out.push(item(a1[1], a1[0], numero(m[4]), m[5], numero(m[7]), numero(m[8]))); pend = null; continue;
      }
      var prox = linhas[i + 1] || '', q = qtdLinha.exec(prox);
      if (q && fecha(q[1], q[3], q[4], q[5]) && !qtdLinha.test(l) && (m = nomeLinha.exec(l)) && /[A-Za-zÀ-ú]/.test(m[3])) {
        var a2 = sep(m[1], m[2], m[3]), nome2 = a2[1], cod2 = a2[0];
        /* descrição quebrada em mais de uma linha: junta com a linha que abriu o item (a que tem número ou código) */
        if (pend && !m[1] && !m[2]) { nome2 = pend.nome + ' ' + nome2; cod2 = pend.cod; }
        out.push(item(nome2, cod2, numero(q[1]), q[2], numero(q[4]), numero(q[5]))); pend = null; i++; continue;
      }
      if ((m = livre.exec(l)) && /[A-Za-zÀ-ú]{2}/.test(m[1])) {
        var c = nomeLinha.exec(m[1]), v = numero(m[2]);
        /* v99: lista colada à mão com quantidade vezes preço ("banana 0,5 x 7,00", "leite 3 x 4,50"): lê como quantidade e preço, não como nome */
        var rx = /\d\s*(kg|g|gr|l|lt|ml|m)?\s*[xX*\u00d7]\s*(R\$\s*)?\d+([.,]\d{1,2})?\s*$/i.test(l) && !/^\d{1,3}\s+\d{4,14}\s/.test(l) ? lerItemRapido(l) : null;
        if (rx) { out.push(rx); pend = null; continue; }
        if (v > 0) { var it = item(c ? c[3] : m[1], c ? c[2] : '', 1, 'UN', v, v); if (pareceQtd.test(l)) it.conferir = true; out.push(it); }
        pend = null; continue;
      }
      /* linha só de nome: guarda se abriu um item (número ou código na frente); se continua um nome guardado, junta */
      if ((m = nomeLinha.exec(l)) && /[A-Za-zÀ-ú]{2}/.test(m[3]) && !/\d,\d{2}/.test(l)) {
        if (m[1] || m[2]) { var a3 = sep(m[1], m[2], m[3]); pend = { nome: a3[1], cod: a3[0] }; }
        else if (pend) pend.nome += ' ' + m[3];
      } else pend = null;
    }
    return out;
  }

  /* "2026-02-31" não existe: devolve '' em vez de uma data que o campo de data recusa */
  function dataValida(d) { var x = new Date(d + 'T12:00:00Z'); return /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(x) && x.toISOString().slice(0, 10) === d ? d : ''; }
  function achar(t, re) { var m = re.exec(t); return m ? numero(m[1]) : NaN; }

  function lerNotaTexto(texto) {
    /* NFC: o "ó" pode vir decomposto (o + acento) quando copiado; 200 mil letras bastam para 300 itens com folga */
    var t = String(texto || '').slice(0, 200000).normalize('NFC').replace(/\r/g, '').replace(/[\u00a0\t]/g, ' ');
    var r = { formato: '', itens: [], total: NaN, desconto: NaN, loja: '', cnpj: '', data: '', chave: '', avisos: [] };
    var f = itensFazenda(t);
    if (f.itens.length) {
      r.formato = 'fazenda'; r.itens = f.itens;
      var cabeca = t.slice(0, f.inicio).split('\n').map(limparNome).filter(Boolean);
      /* a última linha do cabeçalho é o nome do 1º item quando ele veio em linha própria; a loja é a anterior ao 1º item */
      /* loja: a linha logo antes do "CNPJ" (portal padrão) ou, se não der, a última linha de nome antes dos itens.
         Fora: endereço (várias vírgulas), cabeçalho de colunas, rótulos e linhas só de números */
      var lojaOk = function (l) { return l && l !== f.itens[0].nome && !/^vl\.?\s*total$/i.test(l) && (l.match(/,/g) || []).length < 2 &&
        !/^(cnpj|inscri|ie\b|documento auxiliar|visualizar|imprimir|data\/hora|danfe|nfc-?e|consulta)|c[óo]digo.*descri|descri.*qtde?/i.test(l) && /[A-Za-zÀ-ú]{3}/.test(l); };
      var iCnpj = -1; cabeca.forEach(function (l, i) { if (iCnpj < 0 && /^cnpj\b/i.test(l)) iCnpj = i; });
      var validas = cabeca.filter(lojaOk);
      if (iCnpj > 0 && lojaOk(cabeca[iCnpj - 1])) r.loja = cabeca[iCnpj - 1];
      else if (validas.length) r.loja = validas[validas.length - 1];
    } else {
      r.itens = itensCupom(t);
      r.formato = r.itens.length ? 'cupom' : '';
    }
    r.total = achar(t, /valor\s+a\s+pagar\s*(?:R\$)?\s*:?\s*(?:R\$\s*)?([\d.,]+)/i);
    if (!isFinite(r.total)) r.total = achar(t, /(?:^|\n)\s*(?:valor\s+)?total\s*(?:R\$)?\s*:?\s*(?:R\$\s*)?([\d.,]+)/i);
    r.desconto = achar(t, /descontos?\s*(?:R\$)?\s*:?\s*(?:R\$\s*)?([\d.,]+)/i);
    var m;
    if ((m = /CNPJ\s*:?\s*(\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2})(?!\d)/i.exec(t)) || (m = /(?:^|\D)(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})(?!\d)/.exec(t))) r.cnpj = soDigitos(m[1]);
    if ((m = /emiss[ãa]o\s*:?\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/i.exec(t)) || (m = /(\d{2})\/(\d{2})\/(\d{4})\s+\d{2}:\d{2}/.exec(t)))
      r.data = dataValida(m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2));
    if ((m = /((?:\d{4}\s*){11})/.exec(t)) || (m = /(?:^|\D)(\d{44})(?!\d)/.exec(t))) { var ch = lerChave(m[1]); if (ch && ch.valida) { r.chave = ch.chave; if (!r.cnpj) r.cnpj = ch.cnpj; } }
    if (!r.itens.length) { r.avisos.push('Nenhum item reconhecido neste texto.'); return r; }
    var soma = r.itens.reduce(function (a, x) { return a + cent(x.total); }, 0);
    r.soma = soma / 100;
    if (isFinite(r.total)) {
      var esperado = cent(r.total) + (isFinite(r.desconto) ? cent(r.desconto) : 0);
      if (soma !== cent(r.total) && soma !== esperado)
        r.avisos.push('A soma dos itens (' + (soma / 100).toFixed(2) + ') é diferente do total da nota (' + r.total.toFixed(2) + '). Confira antes de salvar.');
    } else r.avisos.push('Não achei o total da nota no texto. Confira a soma dos itens.');
    r.itens.forEach(function (x, i) {
      if (!x.nome) r.avisos.push('Item ' + (i + 1) + ' sem nome.');
      if (isFinite(x.unit) && Math.abs(cent(x.unit * x.qtd) - cent(x.total)) > 1) x.conferir = true;
    });
    return r;
  }

  /* ---------- produto padronizado ---------- */
  function normalizar(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  }

  /* Cada mercado escreve o produto de um jeito ("LEITE INT ITALAC 1L", "LTE UHT INTEGRAL PIRACANJUBA 1LT").
     A regra dá um nome único ao produto, sem marca e sem tamanho. A lista é lida em ordem, e vale a regra cuja palavra
     aparece PRIMEIRO no nome: "CHOCOLATE AO LEITE" é Chocolate, "LEITE CONDENSADO" é Leite condensado (empate: a regra
     que vem antes na lista, por isso os compostos ficam acima do simples). */
  /* peixes (de água doce e salgada); "PEIXINHO" é corte bovino e não entra */
  var PEIXES = /^(TRAIRA|LAMBARI|PIAU|CURIMATA|CURIMBA|CAVALA|JARAQUI|MATRINXA)\b|\bOLHO\s+(DE\s+)?BOI\b|\bLOMBOS?\s+(DE\s+)?(ATUM|BACALHAU|SALMAO|TILAPIA|PEIXE)|\bSARDINHAS?\s+(FRESCA|INTEIRA|LIMPA|ESPALMADA|EVISCERADA)|\bPEIXES?\b|\bTILAPIA|\bSAINT\s+PETER|\bSALMAO|\bMERLUZA|\bPESCADA|\bPESCADINHA|\bBACALHAU|\bTAMBAQUI|\bTAMBACU|\bPANGA\b|\bTRUTA|^DOURAD[OA]\b|\bDOURAD[OA]\s+(KG|POSTA|FILE|INTEIR[OA]|LIMP[OA]|CONG\w*|RESF\w*|EM\s+POSTA)|\bPINTADO\b|\bCORVINA|\bLINGUADO|\bPESCADO|\bROBALO|\bTUCUNARE|\bPIRARUCU|\bPACU\b|\bSURUBIM|\bBADEJO|\bNAMORADO\b|\bPARGO|\bCAVALINHA|\bPOLACA|\bHADOCK|\bHADDOCK|\bANCHOVA|\bTAINHA|\bBAGRE|\bMANJUBA|\bPIRAMUTABA|\bSALMONETE|\bARRAIA|\bCACAO\s+(EM\s+)?(POSTAS?|FILE|KG)|\b(FILE|POSTAS?)\s+(DE\s+)?CACAO\b/;
  var REGRAS = [
    ['Leite condensado', /\b(LEITE|LTE?)\s+(COND|MOCA)/], ['Creme de leite', /\b(CREME|CR)\s+(DE\s+)?LEITE/], ['Doce de leite', /\bDOCE\s+(DE\s+)?LEITE/],
    ['Leite de coco', /\bLEITE\s+(DE\s+)?COCO/], ['Leite fermentado', /\bLEITE\s+FERM|\bYAKULT|\bCHAMYTO|\bKEFIR/], ['Bebida láctea', /\b(BEBIDAS?|BEB)\s+LAC(T(EAS?|EOS?)?)?\b/],
    ['Bebida vegetal', /\b(LEITE|BEBIDA|BEB)\s+(DE\s+)?(SOJA|AMENDOA|AVEIA|VEGETAL|ARROZ)/],
    ['Leite em pó', /\b(LEITE|LTE)\b.*\bPO\b|\bLEITE\s+NINHO|\bCOMPOSTO\s+LACTEO|\bMOLICO\b/], ['Leite', /\bLEITE\b|\bLTE\b|^LT\s+(UHT|INT\w*|DESN\w*|SEMI\w*|ZERO|INTEGRAL)\b|^LT\s+(?=.*\b(ITALAC|PIRACANJUBA|PARMALAT|ITAMBE|TIROL|ELEGE|NINHO|BATAVO|JUSSARA|LEITISSIMO|CCGL|LANGUIRU|PAULISTA)\b)|\bLT\s+(UHT|DESN\w*|SEMI\w*|INTEGRAL)\b/],
    ['Achocolatado', /\bACHOC|\bNESCAU|\bTODDY|\bNESQUIK/], ['Sorvete', /\bSORVETE|\bPICOLE|\bPALETAS?\s+(MEX\w*|MORANGO|LIMAO|NINHO|NUTELLA|CHOC\w*|COCO|MARACUJA|ACAI|UVA|BRIGADEIRO|DOCE\s+DE\s+LEITE|PISTACHE|CREME|FRUTAS?|ABACAXI|MANGA|KIWI|GOIABA|OREO|KIT\s*KAT|PRESTIGIO|PACOCA|AMENDOIM|BAUNILHA|FLOCOS|CEREJA|TAPIOCA|SORVETE)\b/], ['Chocolate', /\bCHOC|\bOVOS?\s+(DE\s+)?PASCOA|\bBOMBO(M|NS)\b/],
    ['Arroz', /\bARROZ/], ['Feijão', /\bFEIJ/], ['Açúcar', /\bACUCAR|\bACUC\b/], ['Adoçante', /\bADOCANTE|^ADOC\b/], ['Sal', /\bSAL\b/],
    ['Café', /\bCAFE\b/], ['Azeite', /\bAZEITE/], ['Óleo', /\bOLEO\b/], ['Vinagre', /\bVINAGRE/],
    ['Macarrão instantâneo', /\bMIOJO|\bLAMEN|\b(MACARR\w*|MAC|MASSA)\s+INST/], ['Macarrão', /\bMACARR|\bMAC\b|\bESPAGUET|\bPENNE|\bFARFALLE|\bFUSILLI|\bTALHARIM|\bPARAFUSO/],
    ['Farinha de mandioca', /\bFAR\w*\s+(DE\s+)?MAND/], ['Tapioca', /\bTAPIOCA|\bGOMA\b/], ['Polvilho', /\bPOLVILHO|\bAMIDO\s+(DE\s+)?MANDIOCA|\bFECULA\s+(DE\s+)?MANDIOCA/],
    ['Mandioca', /\bMANDIOCA|\bAIPIM|\bMACAXEIRA/], ['Cuscuz', /\bCUSCUZ|\bFLOCAO|\bFLOCOS?\s+(DE\s+)?MILHO/], ['Aveia', /\bAVEIA/], ['Granola', /\bGRANOLA/], ['Farinha de milho', /\bFAR\w*\s+(DE\s+)?MILHO/], ['Amido de milho', /\bAMIDO\b(?!\s+(DE\s+)?(MANDIOCA|BATATA|ARROZ)\b)|\bMAIZENA/], ['Creme de milho', /\bCREME\s+(DE\s+)?MILHO/],
    ['Farinha de trigo', /\bFAR\w*\s+(DE\s+)?TRIGO|\bFARINHA\b(?!\s+(DE\s+)?(ROSCA|AVEIA|ARROZ|LACTEA|PANKO|LINHACA|AMENDOA\w*|COCO|GRAO|CENTEIO|SOJA|BANANA))/], ['Fubá', /\bFUBA\b/],
    ['Pão de queijo', /\bPAO\s+(DE\s+)?QUEIJO/], ['Pão de forma', /\bPAO\s+(DE\s+)?FORMA/], ['Pão', /\bPAO\b|\bPAES\b/],
    ['Biscoito', /\bBISC|\bBOLACHA/], ['Manteiga', /\bMANT(EIGA)?\b/], ['Margarina', /\bMARG(ARINA)?\b|^(QUALY|DORIANA)\b/], ['Requeijão', /\bREQUEIJ|\bREQ\b|^CATUPIRY\b/],
    ['Queijo', /\bQUEIJO|\bQJO?\b|\bMUSSARELA|\bMUCARELA|\bMUSS\b|\bPARMESAO|\bPROVOLONE|\bGORGONZOLA|\bBRIE\b|\bCAMEMBERT|\bGOUDA\b|\bEMMENTAL|\bGRUYERE|\bPECORINO|^COTTAGE\b|^CHEDDAR\b(?!.*\bMOLHO\b)|^POLENGUINHO/], ['Presunto', /\bPRESUNTO|\bPRES\b/], ['Cooler (bebida)', /\bKEEP\s+COOLER|^COOLER\b(?=.*\d\s*ML\b)/], ['Patê', /\bPATES?\b(?!.*\b(GATOS?|CAES|CAO|CACHORROS?|PET|WHISKAS|FELIX|FRISKIES|PEDIGREE|GOURMET|SHEBA|PREMIER|GOLDEN|KITEKAT|DOGUITOS|SPECIAL\s+(DOG|CAT))\b)/], ['Apresuntado', /\bAPRESUNTADO|\bFIAMBRE|\bAPRES\b/], ['Iogurte', /\bIOG|\b(DANONINHO|DANONE|ACTIVIA|YOPRO|BATAVINHO|CORPUS|GREGO|PETIT\s+SUISSE)\b|\b(VIGOR|NESTLE)\b(?=.*\b(MORANGO|COCO|AMEIXA|PESSEGO|MARACUJA|FRUTAS?|BAUNILHA|NATURAL|GREGO|POLPA|SALADA)\b)/], ['Nata', /^NATA\b|\bCREME\s+(DE\s+)?NATA\b/], ['Ricota', /\bRICOTA\b/], ['Cream cheese', /\bCREA?M[E]?\s+CHEESE\b|\bPHILADELPHIA\b/], ['Coalhada', /\bCOALHADA\b/], ['Chantilly', /\bCHANTILL?Y\b/],
    ['Ovos', /\bOVOS?\b/],
    /* miúdos ficam à parte da carne: o preço do quilo é outro e puxaria a média da carne ("FIGADO BOVINO", "CORACAO DE FRANGO").
       Viram "Miúdos bovinos" ou "Miúdos de frango" pelo animal no nome (veja MIUDOS_DE). "CORACAO DA ALCATRA" é corte bovino, não miúdo */
    ['Miúdos', /\bFIGADO|\bMOELA|\bCORACA?O(ZINHO)?\b(?!\s+(DA|DE|DO)\s+(ALCATRA|PALETA|FILE|PICANHA))|\bCORACOES|\bDOBRADINHA|\bBUCHO|\bMOCOTO|\bRABADA|\bLINGUA\b(?!\s+(DE\s+)?GATO)|\bRIM\b|\bRINS\b|\bTRIPAS?\b|\bTUTANO|\bMIUDOS?\b|\bPESCOCO|\bPES?\s+(DE\s+)?(FRANGO|GALINHA|PORCO)|\bPE\s+SUINO|\bORELHAS?\b|\bFOCINHO|\bRABO\b(?!\s+(DE\s+)?GALO)/],
    /* frios de peru (peito fatiado, blanquet, salame, mortadela, tender) não são a ave; o peito de peru cru ("TEMPERADO", "INTEIRO", "CONGELADO") é ave */
    ['Peito de peru', /\b(PEITO|PTO)\s+(DE\s+)?PERU\b(?!.*\b(TEMPERAD\w*|INTEIRO|CONGELAD\w*|CONG|RESFRIAD\w*|ASSA\s+FACIL)\b)|\bPERU\s+(FAT|FATIAD\w*|DEFUMAD\w*)\b|\bBLANQUET/],
    ['Mortadela', /\bMORTADELA|\bMORT\b/], ['Salame', /\bSALAME|\bSALAMINHO/], ['Tender', /\bTENDER\b/],
    /* banha e pele de porco (torresmo) não são a carne suína */
    ['Banha', /\bBANHA\b/], ['Torresmo', /\bTORRESMO|\bPELE\s+(DE\s+)?PORCO|\bPELE\s+SUINA/],
    /* produtos com sabor de fruta, erva ou pimenta no nome ("GELATINA PESSEGO", "BALA HORTELA", "MOLHO DE PIMENTA") ficam no produto deles */
    ['Gelatina', /\bGELATINA/], ['Geleia', /\bGELEIA/], ['Chá gelado', /\bCHA\s+(GELADO|PRONTO)\b|\bICE\s*TEA\b|\bNESTEA\b|\bLIPTON\s+ICE\b|\bMATT?E\s+LEAO\b(?=.*(\b\d+([.,]\d+)?\s*(ML|L|LT)\b|\b(LIMAO|PESSEGO|ZERO|COPO|GELADO)\b))/], ['Chá', /\bCHA\b(?!\s+(DE\s+)?(DENTRO|FORA)\b)|\bICE\s*TEA|\bMATE\s+LEAO/],
    ['Bala e chiclete', /\bBALAS?\b|\bCHICLETES?\b|\bHALLS\b|\bTRIDENT\b|\bPIRULITOS?\b|\bJUJUBAS?\b|\bDROPS\b/],
    ['Salgadinho', /\bSALGADINHO|\bDORITOS|\bRUFFLES|\bCHEETOS|\bFANDANGOS|\bPRINGLES|\bELMA\s+CHIPS|\bBATATA\s+CHIPS/], ['Molho de pimenta', /\bMOLHO\s+(DE\s+)?PIMENTA/], ['Molho de ostra', /\bMOLHO\s+(DE\s+)?OSTRA/],
    ['Cobertura e casquinha', /^COBERTURA\b|\bCASQUINHAS?\b(?!\s+(DE\s+)?(SIRI|CARANGUEJO))/],
    /* embalagem e marmita descartável (também abreviadas: "MARMITA ALUM", "MARMITA 750ML") contam por unidade e não são prato pronto */
    ['Copo descartável', /\bCOPOS?\s+(DESC\w*|PLAST\w*|ISOPOR)/], ['Prato descartável', /\bPRATOS?\s+(DESC\w*|PLAST\w*|ISOPOR)/],
    ['Talher descartável', /\b(GARFOS?|FACAS?|COLHER(ES)?|TALHER(ES)?)\s+(DESC\w*|PLAST\w*)/],
    ['Embalagem descartável', /\bEMBALAGE\w*\s+(DESC\w*|MARMITA|PLAST\w*|ALUM\w*|ISOPOR)|\b(MARMITEX|MARMITAS?)\b(?=.*\b(C\s*\d+|([2-9]|\d\d+)\s*(UN|UND|UNID)|\d+\s*(ML|L|LT)|(N|NO|NR)\s*\d+|ALUM\w*|DESC\w*|PLAST\w*|ISOPOR)\b|\s+\d+\s*$)/], ['Kit feijoada', /\bKIT\s+(PARA\s+|P\s+)?FEIJOADA\b/], ['Linguiça', /\bLINGUICA|\bLING\b|\bCALABRESA\b|\bPAIO\b|\bTOSCANA\b/], ['Salsicha', /\bSALSICHA/],
    /* produtos que têm o nome de uma carne no meio ("RACAO ... CARNE", "CALDO DE GALINHA", "LASANHA ... FRANGO") não são carne: a palavra do produto vem antes
       e ganha (vale a que aparece primeiro no nome; no empate, a que vem antes nesta lista, por isso "AMACIANTE DE CARNE" fica aqui e não no amaciante de roupa) */
    ['Ração e petiscos pet', /\b(DOG|CAT)\s+CHOW\b|\bRACAO|\bPEDIGREE|\bWHISKAS|\bFRISKIES|\bFELIX\b|\bSHEBA|\bKITEKAT|\bPETISCO|\b(SACHE|PATE)\b.*\b(GATOS?|CAES|CAO|CACHORROS?|PET)\b|\b(GATOS?|CAES|CAO|CACHORROS?)\b.*\b(SACHE|PATE)\b|\bMILHO\s+(P\s+|PARA\s+|PRA\s+)?(GALINHAS?|AVES|PASSAROS|PINTINHOS|ANIMAIS|CRIACAO)\b|\bMILHO\s+(TRITURADO|QUEBRADO|DEBULHADO)\b(?=.*\b([5-9]|\d\d+)\s*KG\b)|\bBIFINHOS?\b|\bOSSINHOS?\b(?!.*\b(SUIN\w*|PORCO|DEFUMAD\w*)\b)|\bKELDOG|\bDREAMIES|\bQUATREE|\bMAGNUS\b|\bSPECIAL\s+(DOG|CAT)\b|\bSACHE\s+GOURMET|\b(SNACKS?|PETISCOS?)\s+(DOG|CAT|CAES|CAO|GATOS?)\b|\b(GOLDEN|PREMIER)\b.*\b(GATOS?|CAES|CAO|CACHORROS?|DOG|CAT|FILHOTES?|ADULTOS?|CASTRADOS?|RACAS?|FORMULA|NATTU|\d+\s*KG)\b|\bFILE\s+(DE\s+)?PEITO\b.*\b(DOG|CAT|CAES|CAO|GATOS?|PETS?)\b|\b(CAES|CAO|CACHORROS?|GATOS?|GATINHOS?|FILHOTES?|PETS?)\b.*\b(FRANGO|FRG|CARNE|BOV\w*|PEIXE|SALMAO|ATUM|FIGADO|PEITO|BISC\w*|BOLACHAS?|OSSOS?|ORELHAS?|DESIDRAT\w*|SNACKS?|CORDEIRO|PERU)\b|\b(FRANGO|FRG|CARNE|BOV\w*|PEIXE|SALMAO|ATUM|FIGADO|PEITO|BISC\w*|BOLACHAS?|OSSOS?|ORELHAS?|DESIDRAT\w*|SNACKS?|CORDEIRO|PERU)\b.*\b(CAES|CAO|CACHORROS?|GATOS?|GATINHOS?|FILHOTES?|PETS?)\b|\bBISC\w*\s+(DOG|CAT)\b|\bSACHES?\s+(PREMIER|GOLDEN|MAGNUS|QUATREE|SPECIAL|GRAN\s*PLUS|ORIGENS|FARMINA)\b|\bORELHAS?\b.*\bDESIDRAT/],
    /* v91: temperos secos e especiarias (cravo, canela, orégano…), azeitona, mostarda, bicarbonato e amendoim saíam em "Outros" */
    /* v91 (revisão): as regras novas só valem quando a palavra abre o nome (com uma marca ou prefixo conhecido antes): no meio do nome ela costuma ser
       sabor, cor ou perfume ("SABONETE ERVA DOCE", "CAMISA MOSTARDA", "MEIA CANELA"), e aí o item fica com o tipo do gasto */
    ['Temperos e especiarias', /^(?:TEMP|CONDIMENTOS?)\s+(?:BAIANO|MISTO|COMPLETO|ARABE|CHIMICHURRI|LEMON\s+PEPPER)\b|^CONDIMENTOS?\b|^(?:(?:TEMP(?:ERO)?|CONDIMENTO|ESPECIARIAS?|KITANO|HIKARI|BRASILSECO|SINHA|ARISCO|FLV|HORT\w*|HF|ORG\w*|GRANEL)\s+)?(?:CRAVO\b(?!\s+(?:DE\s+)?(?:DEFUNTO|FLOR|VERMELHO|BRANCO|ROSA|AMARELO|MESCLADO))|CANELA\b|OREGANO|LOURO\b|COLORAU|COLORIFICO|URUCUM|COMINHO|PAPRICA|NOZ\s*-?\s*MOSCADA|(?:PIMENTA|PIM)\s+(?:DO\s+|DA\s+)?(?:REINO|JAMAICA|SIRIA)\b|(?:PIMENTA|PIM)\s+(?:PRETA|BRANCA|CALABRESA|ROSA|EM\s+PO|MOIDA|EM\s+GRAOS?|GRAOS?)\b|ACAFRAO|CURCUMA|CHIMICHURRI|ERVAS?\s+FINAS|ALECRIM|TOMILHO|CURRY\b|ERVA\s*-?\s*DOCE|LEMON\s+PEPPER|GENGIBRE\s+(?:EM\s+)?PO\b|SALSA\s+(?:DESID\w*|EM\s+FLOCOS)|GERGELIM|CEBOLA\s+(?:EM\s+)?(?:PO|FLOCOS|DESID\w*)\b|ALHO\s+(?:EM\s+)?(?:PO|FLOCOS|DESID\w*|GRANULADO)\b)/],
    ['Azeitona', /^(?:PASTA\s+(?:DE\s+)?)?AZEITONAS?\b|^AZEIT\s+(?:VERDES?|VDE|VD|PRETAS?|PTA|PT|FAT\w*|S\s*C|C\s*C|RECH\w*)\b/], ['Mostarda (folha)', /^(?:FLV|HORT\w*|HF|ORG\w*)\s+MOSTARDA\b|^FOLHAS?\s+(?:DE\s+)?MOSTARDA\b|^MOSTARDA\b(?=.*\b(?:FOLHAS?|MACOS?|MC|HORTA|CRESPA|LISA)\b)/], ['Mostarda', /^MOSTARDA\b/],
    ['Bicarbonato', /^BICARB\w*/], ['Pasta de amendoim', /^(?:PASTA|PASTINHA|MANTEIGA|CREME)\s+(?:DE\s+)?AMENDOIM/], ['Amendoim', /^(?:AMENDOI(?:M|NS)|AMEND)\b/],
    /* v91: lanche pronto (lanchonete, carrinho, barraca): cachorro-quente ("DOG"), X-salada, sanduíche, salgado, espetinho, cafezinho */
    ['Lanches', /^(?:COMBO\s+)?(?:CACHORRO\s*-?\s*QUENTE|CACH\s+QUENTE|HOT\s*-?\s*DOGS?|DOG(?:AO|UINHO)?|SUPER\s+DOG|MINI\s+DOG|(?:X|XIS)(?:\s+|\s*-\s*)(?:SALADA|BURGUER|BURGER|BURG|TUDO|EGG|BACON|EGG\s+BACON|FRANGO|FRANGUINHO|PICANHA|CALABRESA|CALAB|CHEDDAR|FILE|CORACAO|CARNE|DUPLO|MINEIRO|CABOQUINHO|BAIANO|GAUCHO|ESPECIAL|LOMBO|PRESUNTO|QUEIJO|MISTO|SIMPLES|COMPLETO|MAIONESE|ALCATRA|CONTRA\s*FILE)|BIG\s+MAC|XBURGUER|XBURGER|XSALADA|XTUDO|XEGG|XBACON|SANDUICHES?|MISTO\s+QUENTE|BAURU|SALGADOS?|ESPETINHOS?|CAFEZINHO|LANCHES?)\b|^COMBO\s+(?:\d+|N\s*\d+|FAMILIA|INDIVIDUAL|CASAL|KIDS|INFANTIL|DUPLO|SIMPLES|ESPECIAL|PROMO\w*|DO\s+DIA|LANCHE)\b|^COMBO\s*$/],
    ['Caldo e tempero', /^SAL\s+(COM\s+|C\s+|E\s+)ALHO\b|^ALHO\s+E\s+SAL\b|\bCALDO\b(?!\s+(DE\s+)?CANA)|\bTEMPERO|\bSAZON\b|\bAMAC\w*\s+(DE\s+)?CARNE/],
    /* ingrediente e corte com nome de salgado ("MASSA PARA PASTEL", "FERMENTO P/ PIZZA", "COXINHA DA ASA") não são prato pronto:
       a palavra deles vem antes e ganha; salgadinho de pacote também não é prato */
    ['Fermento', /\bFERMENTO\b/], ['Mistura para bolo', /^(MIST(URA)?|PO|MASSA)\s+(P\s+|PARA\s+|PRA\s+|DE\s+)?BOLOS?\b/], ['Massa pronta', /\bMASSA\b.*\b(PASTEL|PIZZA|LASANHA|TORTA|EMPADA)\b|\bDISCO\s+(DE\s+)?PIZZA/],
    ['Frangos e aves', /\bFRANGO|\bFRANGUINHO|\bFGO\b|\bFRGO\b|\bGALINHA\b(?!\s+PINTADINHA)|\bGALETO|\bSOBRECOXA|\bCOXA\b|\bCOXINHAS?\s+(DA\s+|DE\s+)?ASA|\bMEIO\s+DA\s+ASA|\bTULIPAS?\s+(DE\s+)?(FRANGO|FGO|KG|CONG\w*|RESF\w*|TEMPERAD\w*)|\bASAS?\s+(DE\s+)?(FRANGO|GALINHA|PERU|PATO)|\bASINHAS?\b|\bSASSAMI|\bCHESTER\b|\bPERU\b|\bFRG\b|\bFRANG\b|\bDRUMET\w*|\bASAS?\s+(KG|TEMP\w*|INT\w*|RESF\w*|CONG\w*)\b|\bMEIO\s+(DA\s+)?ASA\b|\bPEITO\s+((S|C|SEM|COM)\s+OSSO|DESFIADO|FILE)\b(?!.*\b(PERU|BOV\w*|BOI|SUIN\w*|PORCO|CORDEIRO|PATO|CHESTER)\b)|\b(FILE|FL)\s+(DE\s+)?PTO\b|\bFL\s+(DE\s+)?PEITO\b|\bFILE(ZINHO)?\s+(DE\s+)?PEITO\b(?!.*\b(PERU|SUIN\w*|PORCO|BOV\w*|BOI|VITELA|CORDEIRO|CARNEIRO|OVINO|CABRITO|AVESTRUZ|PATO|CHESTER|PEIXES?|TILAPIA|SALMAO|BACALHAU|PESCADA|MERLUZA|ATUM|SARDINHA|CACAO|DOURADO|ROBALO|TAMBAQUI|PINTADO|SURUBIM|PANGA|POLACA|HADOCK|LINGUADO|PARGO|CORVINA|TRUTA|DEFUMAD\w*|FATIAD\w*|DESIDRATAD\w*|LIOFILIZAD\w*|PETS?|CAES|CAO|GATOS?|CACHORROS?|SACHES?|RACAO|PETISCOS?)\b)|\bCODORNAS?\b|\bMARRECO|\bMAGRET|\bPATO\s+(INTEIRO|CONG|RESF|KG|TEMPERADO)|\b(PEITO|COXA|SOBRECOXA)\s+(DE\s+)?PATO|\bDORSO\b|\bCARCACA/],
    ['Pratos prontos', /\bPARMEGIANA|\bMARMIT(AS?|EX)\b(?!.*\b(C\s*\d+|([2-9]|\d\d+)\s*(UN|UND|UNID)|\d+\s*(ML|L|LT)|(N|NO|NR)\s*\d+|ALUM\w*|DESC\w*|PLAST\w*|ISOPOR)\b|\s+\d+\s*$)|\bCASQUINHAS?\s+(DE\s+)?(SIRI|CARANGUEJO)|\bBOLINHOS?\s+(DE\s+)?(BACALHAU|CARNE|AIPIM|MANDIOCA|ARROZ|FEIJOADA|PEIXE|SIRI|CAMARAO)|\bREFEICAO|\bPRATO\s+FEITO|\bLASANHA|\bNUGGETS?\b|\bEMPANADO|\bSOPA\b|\bPIZZA|\bCOXINHA|\bPASTEL\b|\bESFIHA/],
    ['Hambúrguer', /\bHAMBURG|^HAMB\b/],
    ['Bacon', /\bBACON/], ['Carne suína', /\bCARNE\s+(DE\s+)?(SUIN|PORCO)|\bSUIN|\bPORCO\b|\bLEITAO|\bPERNIL|\bLOMBO\b(?!\s+(DE\s+)?(ATUM|BACALHAU|SALMAO|TILAPIA|PEIXE))|\bLOMBINHO|\bBISTECA|\bCOSTELINHA|\bPANCETA|\bBARRIGA\s+(DE\s+)?(PORCO|SUINA)|\bCOPA\s+(DE\s+)?LOMBO|\bJOELHO\s+(DE\s+)?PORCO|\bEISBEIN|\bTOUCINHO|\bSUAN?\b|\bCARRE\b(?!\s+(DE\s+)?(CORDEIRO|CARNEIRO))/],
    /* cordeiro, carneiro e cabrito: o preço do quilo é outro (não puxa a média da carne bovina) */
    ['Cordeiro e cabrito', /\bCORDEIRO|\bCARNEIRO|\bOVINO|\bCABRITO|\bCAPRINO|\bBODE\b/],
    /* corte que também existe suíno ou de peixe ("PICANHA SUINA", "COSTELA DE TAMBAQUI") só é bovino sem essa palavra logo depois */
    /* cortes bovinos: chambaril, ossobuco, capa de filé, cupim, carne de sol e charque também */
    ['Carne bovina', /\bBOV\b(?!.*\bPE\s+DE\s+MOLEQUE\b)|\bFRALDA\b(?=.*\b(BOV\w*|BOI|RESF\w*|CONG\w*)\b)|\bFRALDA\b(?=.*\bKG\b)(?!.*\b(PAMPERS|HUGGIES|BABYSEC|POM\s*POM|MONICA|PERSONAL|CREMER|BIGFRAL|TENA|PLENITUD|GERIATR\w*|INFANTIL|ADULTO|DESCART\w*|NOTURNA|PANTS|PANO|RN|P|M|G|GG|XG|XXG|EG|C\s*\d+|\d+\s*(UN|UNID))\b)|\bBOMBOM\s+(DE\s+)?(ALCATRA|BOV\w*)\b|^BOV\s+(MOID[AO]|CUBOS?|ISCAS?|TIRAS?|BIFES?|PEDACOS?|KG|RESF\w*|CONG\w*|FATIAD\w*|PICAD\w*|ACEM|PATINHO|MUSCULO|COXAO|ALCATRA|PICANHA|FRALDINHA|COSTELA|CUPIM|LAGARTO|MAMINHA|FILE|CONTRA|PALETA|PEITO|CHA|LOMBO|PESCOCO|OSSOBUCO)\b|\b(STROGONOFF|STROGONOFE|ESTROGONOFE|ESTROGONOFF)\s+(DE\s+)?BOV\w*\b(?!.*\b(PRONTO|PRONTA|CONG\w*|\d+\s*G)\b)|\bCARNE\b|\bBOVIN|\bCFILE\b|\bCTR\s+FILE\b|\b(FILE|MOIDA|MOIDO|PEITO|COSTELA|PALETA|CUBOS?|ISCAS?|TIRAS?|ALMONDEGAS?|PICADINHO|OSSO|RABO)\s+(DE\s+)?BOV\b|\bC\s+FILE\b(?!\s+(DE\s+)?(PEITO|FRANGO|FGO|PEIXE|TILAPIA|MERLUZA|SALMAO|PESCADA|MIGNON|SUIN\w*|PORCO))|\bBOI\b|\bVITELA|\bBIFES?\b(?!\s+(DE\s+)?(FIGADO|FRANGO|FGO|PEITO|PORCO|SUINO|LOMBO|PERU|SOJA|ATUM|SALMAO|PEIXE))|\bACEM\b|\bPATINHO|\bALCATRA|\bCONTRA\s*FILE|\bCOXAO|\bMUSCULO|\bFRALDINHA|\bFRALDAO|\bMAMINHA|\bCUPIM|\bLAGARTO|\bCHULETA|\bMIOLO\s+(DE\s+)?ALCATRA|\bCHAMBARIL|\bOSSO\s*BUCO|\bCAPA\s+(DE\s+)?FILE|\bABA\s+(DE\s+)?FILE|\bCHA\s+(DE\s+)?(DENTRO|FORA)|\bPONTA\s+(DE\s+)?AGULHA|\bPTA\s+(DE\s+)?AGULHA|\bPONTA\s+(DE\s+)?PEITO\b|^CX\s+(MOLE|DURO)\b|\bPEIXINHO\b|\bENTRECOTE?\b|\bANCHO\b|\bPRIME\s+RIB|\bSHORT\s+RIB|\bT\s*BONE|\bTOMAHAWK|\bSIRLOIN|\bDENVER|\bFLAT\s+IRON|\bBABY\s+BEEF|\bBIFE\s+(DE\s+)?CHORIZO|\bMATAMBRE|\bENTRANHA|\bASSADO\s+(DE\s+)?TIRAS?|\bCHARQUE|\bJERKED|\bCARNE\s+(DE\s+)?SOL|\bCARNE\s+SECA|\b(PICANHA|COSTELA|PALETA|FILE\s+MIGNON|MIGNON)\b(?!\s+(DE\s+)?(SUIN|PORCO|TAMBAQUI|PEIXE|CORDEIRO|FRANGO))/],
    ['Atum', /\bATUM/], ['Sardinha', /^SARD\b|\bSARDINHAS?\b(?!\s+(FRESCA|INTEIRA|LIMPA|ESPALMADA|EVISCERADA))/],
    ['Frutos do mar', /\bCAMARAO|\bCAMAROES|\bLULAS?\b|\bPOLVO|\bMEXILHA|\bMARISCO|\bSURURU|\bOSTRAS?\b|\bSIRI\b|\bCARANGUEJO|\bLAGOSTA|\bLAGOSTIM|\bVIEIRAS?\b|\bFRUTOS?\s+DO\s+MAR/],
    ['Peixes', PEIXES],
    ['Molho de tomate', /\bMOLHO\b.*\b(TOM|PIZZA)/], ['Extrato de tomate', /\bEXT\w*\s+(DE\s+)?TOM/], ['Maionese', /\bMAIONESE|\bMAION\b/], ['Ketchup', /\bKETCHUP|\bCATCHUP/],
    /* milho: o fresco (espiga, bandeja, a unidade ou o quilo), o em conserva (lata, sachê, vidro, marca ou gramas no nome), o de pipoca e a canjica têm preços diferentes */
    ['Milho de pipoca', /\bMILHO\s+(DE\s+|P\s+|PARA\s+|PRA\s+)?PIP(OCA)?\b/], ['Curau', /\bCURAU/], ['Canjica', /\bCANJI(CA|QUINHA)|\bMUNGUNZA|\bQUIRERA|\bMILHO\s+TRITURADO|\bMILHO\s+(DE\s+|P\s+|PARA\s+|PRA\s+)?(CANJI(CA|QUINHA)|MUNGUNZA|QUIRERA)|\bMILHO\s+BRANCO/],
    ['Barra de cereal', /\bBARR(AS?|INHAS?)\s+(DE\s+)?CER(EA\w*)?\b|\bNUTRY\b|\bCEREA\w*\s+(EM\s+)?BARR(AS?|INHAS?)\b/], ['Cereal matinal', /\bCEREA(L|IS)\b|\bSUCRILHOS|\bCORN\s+FLAKES|\bSNOW\s+FLAKES/],
    ['Milho em conserva', /\bMILHO\b(?=.*\b(LATA|LT|SACHE|SACH|CONSERVA|VIDRO|TP|TETRA|QUERO|BONDUELLE|PREDILECTA|FUGINI|OLE|CEPERA|JUREIA|GOIAS\s+VERDE|STELLA|ODERICH|BRASILSECO|\d+\s*(G|GR))\b)(?!.*\b(ESPIGAS?|BANDEJA|BDJ|IN\s+NATURA|CONG\w*|DEBULHADO)\b)/], ['Milho verde', /\bMILHO\b/], ['Bolo de milho', /^BOLO\s+(DE\s+)?MILHO/],
    /* v91: produtos que caíam em "Outros" ou no produto errado ("BOLO DE CENOURA" ia para a cenoura e mudava o preço do quilo dela) */
    ['Bolo', /^BOLOS?\b/], ['Palmito', /^PALMITOS?\b/], ['Paçoca e pé de moleque', /^(?:PACOCA|PACOQUITA|PE\s+(?:DE\s+)?MOLEQUE)\b/], ['Pipoca', /^PIPOCAS?\b/],
    ['Castanhas e nozes', /^(?:MIX\s+(?:DE\s+)?)?(?:CASTANHAS?|NOZES|NOZ\s+(?:PECA|PECAN|S\s*CASCA|C\s*CASCA|CHILENA|INTEIRA|MARIPOSA)|AMENDOAS?|PISTACHES?|MACADAMIA|AVELAS?)\b/],
    ['Molhos prontos', /^(?:MOLHOS?\s+(?:DE\s+|P\s+|PARA\s+)?(?:SHOYU|SHOYO|SOJA|INGLES|BARBECUE|BBQ|TARE|TERIYAKI|ROSE|CAESAR|ALHO|MOSTARDA|SALADA|BRANCO|BECHAMEL|PESTO|CHIPOTLE|SRIRACHA|AGRIDOCE|CURRY)\b|SHOYU\b|SHOYO\b|BARBECUE\b)/],
    ['Escova dental', /^(?:ESC|ESCOVAS?)\s+(?:DENTAL|DENTAIS|DENT|DENTES|DE\s+DENTES?)\b/], ['Fio dental', /^(?:FIO|FITA)\s+DENTAL/], ['Desodorante', /^(?:DESODORANTE|DESOD\w*|DES\s+(?:AERO\w*|ROLL|STICK|CREME)|ANTITRANSP\w*)\b/],
    ['Absorvente', /^(?:ABSORVENTES?|ABS\s+(?:SEMPRE|ALWAYS|INTIMUS|CAREFREE|NOTURNO|DIARIO|INTERNO|NATURAL|PROTETOR))\b/],
    ['Guardanapo', /^GUARDANAPOS?\b/], ['Papel alumínio', /^(?:PAPEL|PAP)\s+(?:DE\s+)?ALUM\w*/], ['Filme plástico', /^(?:FILME\s+(?:DE\s+)?(?:PVC|PLASTICO|ESTIRAVEL)|PAPEL\s+FILME|ROLO\s+FILME)/], ['Broa de milho', /^BROA\s+(DE\s+)?MILHO/], ['Ervilha', /\bERVILHA/], ['Batata palha', /\bBATATA\s+PALHA/],
    /* hortifrúti (v82); mandioquinha e alho-poró antes da batata e do alho (empate no começo do nome) */
    ['Mandioquinha', /\bMANDIOQUINHA|\bBATATA\s+(BAROA|SALSA)|\bBAROA\b/], ['Alho-poró', /\bALHO\s*PORO/], ['Berinjela', /\bBERINJELA|\bBERINGELA/],
    ['Acelga', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?ACELGA/], ['Agrião', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?AGRIAO/], ['Hortelã', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?HORTELA/], ['Manjericão', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?MANJERICAO/], ['Rabanete', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?RABANETE/], ['Salsão', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?(SALSAO|AIPO\b)/],
    /* o fresco: a conserva, a pimenta-do-reino, a ameixa seca e o pêssego em calda têm outro preço e ficam no nome deles */
    ['Cogumelo', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?(CHAMPIGNON|COGUMELOS?\b|SHIMEJI|SHI+TAKE|PORTOBELLO)(?!.*\b(CONSERVA|VIDRO|LATA|SACHE|DESIDRAT\w*|SECO)\b)/],
    ['Pimenta', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?PIMENTAS?\b(?!\s+(DO\s+REINO|REINO|PRETA|BRANCA|CALABRESA|SIRIA|JAMAICA|DA\s+JAMAICA|DA\s+SIRIA|ROSA|EM\s+PO|MOIDA|EM\s+GRAOS?|GRAOS?)\b)/],
    ['Kiwi', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?KIWI/], ['Nectarina', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?NECTARINAS?\b/], ['Pêssego', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?PESSEGOS?\b(?!.*\b(CALDA|LATA|DESIDRAT\w*)\b)/], ['Ameixa', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?AMEIXAS?\b(?!.*\b(SECA|SECAS|PRETA|CALDA|DESIDRAT\w*)\b)/], ['Caqui', /^((FLV|HORT\w*|HF|ORG\w*)\s+)?CAQUI/],
    ['Batata doce', /\bBATATA\s+DOCE/], ['Cheiro-verde', /\bCHEIRO\s+VERDE|\bSALSINHA|\bCEBOLINHA/], ['Couve-flor', /\bCOUVE\s*FLOR/],
    ['Banana', /\bBANANA/], ['Maçã', /\bMACA\b/], ['Laranja', /\bLARANJA/], ['Limão', /\bLIMAO/], ['Mamão', /\bMAMAO/], ['Tomate', /\bTOMATE/],
    ['Batata', /\bBATATA/], ['Cebola', /\bCEBOLA/], ['Alho', /\bALHO\b/], ['Cenoura', /\bCENOURA/], ['Alface', /\bALFACE/],
    ['Abacaxi', /\bABACAXI/], ['Melancia', /\bMELANCIA/], ['Melão', /\bMELAO/], ['Uva', /\bUVAS?\b/], ['Pera', /\bPERAS?\b/],
    ['Manga', /\bMANGAS?\b(?!\s+(LONGA|CURTA))/], ['Goiaba', /\bGOIABA\b(?!\s*DA)/], ['Abacate', /\bABACATE|\bAVOCADO/], ['Polpa de fruta', /\bPOLPAS?\s+(DE\s+)?(FRUTAS?|MARACUJA|ACEROLA|CAJU|GOIABA|MANGA|MORANGO|ABACAXI|UVA|CUPUACU|ACAI|GRAVIOLA|PITANGA|TAMARINDO|CAJA|MANGABA|LIMAO|LARANJA)\b|\bFRUTHOS\b/], ['Morango', /\bMORANGO/], ['Maracujá', /\bMARACUJA/],
    ['Tangerina', /\bTANGERINA|\bMEXERICA|\bPONKAN|\bBERGAMOTA/], ['Coco ralado', /\bCOCO\s+(RALADO|(EM\s+)?FLOCOS)\b/], ['Fruta em calda', /\b(ABACAXI|PESSEGOS?|FIGOS?|GOIABAS?|CEREJAS?|MANGAS?|AMEIXAS?|FRUTAS?|MAMAO|LARANJA|BANANAS?)\b.*\bCALDA\b/], ['Coco', /\bCOCO\b/], ['Abobrinha', /\bABOBRINHA/], ['Abóbora', /\bABOBORA/],
    ['Chuchu', /\bCHUCHU/], ['Pepino', /\bPEPINO/], ['Pimentão', /\bPIMENTAO/], ['Beterraba', /\bBETERRABA/], ['Repolho', /\bREPOLHO/],
    ['Couve', /\bCOUVE\b(?!\s+(DE\s+)?BRUXELAS)/], ['Brócolis', /\bBROCOLI/], ['Coentro', /\bCOENTRO/], ['Inhame', /\bINHAME/], ['Gengibre', /\bGENGIBRE/],
    ['Quiabo', /\bQUIABO/], ['Jiló', /\bJILO\b/], ['Vagem', /\bVAGEM/], ['Rúcula', /\bRUCULA/], ['Espinafre', /\bESPINAFRE/],
    ['Refrigerante', /\bREFRIG|\bREFRI\b|\bCOCA\s*COLA|\bGUARANA|\bFANTA|\bSPRITE|\bPEPSI|\bSUKITA|\bH2OH\b|\bKUAT\b|\bITUBAINA|\bSODA\s+LIMONADA|\bSCHWEPPES/], ['Refresco', /\bREFRESCOS?\b|\bSUCO\s+(TANG|CLIGHT|MID|FRISCO)\b|\bREFR\s+PO\b|\bSUCO\s+(EM\s+)?PO\b|\bTANG\b|\bCLIGHT\b|\b(FRESH|MID|FIT)\b(?=\s+(UVA|LARANJA|LIMAO|MORANGO|MARACUJA|ABACAXI|MANGA|PESSEGO|GOIABA|ACEROLA|CAJU|TANGERINA|MELANCIA|FRUTAS)\b)/], ['Suco', /\bSUCO(?!\s+(EM\s+)?PO\b)(?!\s+(TANG|CLIGHT|MID|FRISCO)\b)|\bNECTAR(?!INA)|\bKAPO\b|\bMAGUARY\b|\bDEL\s+VALLE\b|\bDAFRUTA\b|\bSUFRESH\b/], ['Cerveja', /\bCERVEJA|\bCERV\b/],
    ['Água sanitária', /\bAGUA\s+SANIT|\bAG\s+SANIT|\bQBOA/], ['Água de coco', /\bAGUA\s+(DE\s+)?COCO/], ['Proteína de soja', /\b(CARNE|PROTEINA|PROT|PTS)\s+(DE\s+)?SOJA\b|\bPROTEINA\s+TEXTURIZADA/], ['Água mineral', /\bAGUA\b|\bAG\s+MIN/],
    /* limpeza (v82): saco de lixo conta por saco (os litros do nome são o tamanho do saco); limpador sanitário antes do multiuso (empate no "LIMPADOR") */
    ['Saco de lixo', /\b(SACOS?|SC)\s+(P\s+|PARA\s+|DE\s+|PRA\s+)?LIXO|\bLIXO\s+SACOS?\b/], ['Álcool', /\bALCOOL\b(?!.*\b(COMUM|COMBUST\w*|ADITIVAD\w*|ETANOL)\b)/],
    ['Limpador sanitário', /\bHARPIC|\bPATO\s+(GEL|PURIF\w*|SANIT\w*|LIMP\w*|ACTIVE|PASTILHA|REFIL|ADES\w*|BANHEIRO)|\bPEDRA\s+SANITARIA|\b(LIMPADOR|GEL)\s+SANITARIO|\bDESENTUPIDOR/],
    ['Limpa-vidros', /\bLIMPA\s*VIDROS?|\bLIMPADOR\s+(DE\s+|P\s+|PARA\s+)?VIDROS?|\bVIDREX/],
    ['Limpador multiuso', /^MR\.?\s*MUSCULO\b|\bMULTI\s*USO|^VEJA\b|\bVEJA\s+(MULTI\w*|LIMP\w*|COZ\w*|BANH\w*|X\s*14|VIDR\w*|GOLD|ORIGINAL|PERF\w*|\d)|\bLIMPADOR\b/], ['Lustra-móveis', /\bLUSTRA\s*MOVEIS?|\bPEROBA\b|\bPOLIFLOR/],
    ['Palha de aço', /\bESPONJA\s+(DE\s+)?ACO|\bPALHA\s+(DE\s+)?ACO|\bLA\s+(DE\s+)?ACO|\bBOMBRIL|\bASSOLAN/], ['Tira-manchas', /\bTIRA\s*MANCHAS?|\bVANISH/], ['Alvejante', /\bALVEJANTE/],
    ['Inseticida', /\bINSETICIDA|\bRAID\b|\bSBP\b|\bBAYGON|\bMATA\s+(BARATAS?|MOSQUITOS?|FORMIGAS?|MOSCAS?)/], ['Odorizador', /\bODORIZADOR|\bAROMATIZADOR|\bPURIFICADOR\s+(DE\s+)?AR\b|\bBOM\s+AR\b|\bGLADE\b/],
    ['Luva', /\bLUVAS?\b/], ['Pano de limpeza', /\bPANOS?\s+(DE\s+|P\s+|PARA\s+)?(CHAO|PRATO|LIMPEZA|MULTI\s*USO|COPA|PIA)|\bFLANELA|\bPERFEX/],
    ['Detergente', /\bDETERG|\bDET\b/], ['Sabão em pó', /\b(SABAO|SAB|LAVA\s+ROUPAS?)\b.*\bPO\b|\bOMO\b/], ['Sabão líquido', /\bLAVA\s+ROUPAS?|\b(SABAO|SAB)\s+LIQ/],
    ['Sabonete', /\bSABONETE|\bSABON\b|\b(SABAO|SAB)\s+LIQ\w*\s+(PROTEX|DOVE|LUX|PALMOLIVE|NIVEA|GRANADO|PHEBO|LIFEBUOY|FRANCIS|ALBANY|REXONA|JOHNSONS?|EVEN|NAPOLLO|DERMACYD|POSSEIDON|SENADOR|MONANGE|TRIEX|CARINHO|INTIMO|ESFOLIANTE|HIDRAT\w*)\b/], ['Sabão em barra', /\bSABAO/], ['Amaciante', /\bAMAC/], ['Desinfetante', /\bDESINF/],
    ['Papel higiênico', /\bPAP\w*\s+HIG/], ['Papel toalha', /\bPAP\w*\s+TOALHA/], ['Shampoo', /\bSHAMPOO|\bSH\b/], ['Condicionador', /\bCONDICIONADOR|\bCOND\b/],
    ['Creme dental', /\b(CREME|CR)\s+DENT\w*|\bGEL\s+DENTAL|\bPASTA\s+(DE\s+)?DENTE/], ['Fralda', /\bFRALDA/], ['Esponja', /\bESPONJA/]
  ];

  /* carnes que dependem do animal; a ordem de ESPECIE decide quando o nome cita mais de um */
  var CARNES = { 'Carne bovina': 1, 'Carne suína': 1 };
  var ESPECIE = [['Carne suína', /\b(SUIN\w*|SUI|PORCO)\b/], ['Carne bovina', /\bBOVIN|\bBOV\b/], ['Frangos e aves', /\bFRANGO\b|\bGALINHA\b/],
    ['Cordeiro e cabrito', /\bCORDEIRO|\bCARNEIRO|\bOVINO|\bCABRITO/], ['Peixes', PEIXES]];
  /* miúdos pelo animal: bovino escrito no nome; porco (pé, orelha, rabo) vai para a carne suína; frango, galinha, moela, pescoço e coração sem animal
     (o coração do mercado é quase sempre de frango) são de frango; o resto (fígado, língua, bucho, rabada, mocotó) é bovino */
  function miudosDe(n) {
    if (/\bBOVIN|\bBOV\b|\bBOI\b|\bVITELA/.test(n)) return 'Miúdos bovinos';
    if (/\b(SUIN\w*|PORCO)\b|\bORELHAS?\b|\bFOCINHO|\bRABO\b/.test(n)) return 'Carne suína';
    if (/\bPERU\b|\bPATO\b|\bCHESTER|\bCODORNA/.test(n)) return 'Frangos e aves';
    if (/\bFRANGO|\bGALINHA|\bFGO\b|\bFRGO\b|\bMOELA|\bPESCOCO|\bCORACA?O(ZINHO)?\b|\bCORACOES\b/.test(n)) return 'Miúdos de frango';
    return 'Miúdos bovinos';
  }
  /* nomes de antes da versão 82, gravados em correções do usuário ou no produto digitado no item: passam para os grupos novos */
  var NOME_ANTIGO = { 'FRANGO': 'Frangos e aves', 'PEIXE': 'Peixes', 'CAMARAO': 'Frutos do mar' };
  /* o tamanho padrão salvo em Ajustes com o nome de antes continua valendo */
  var ANTIGO_DE = { 'Frangos e aves': 'FRANGO', 'Peixes': 'PEIXE', 'Frutos do mar': 'CAMARAO', 'Miúdos bovinos': 'MIUDOS', 'Miúdos de frango': 'MIUDOS', 'Milho verde': 'MILHO', 'Milho em conserva': 'MILHO', 'Milho de pipoca': 'MILHO' };
  function nomeAtual(produto, n) { var k = normalizar(produto); if (k === 'MIUDOS') return miudosDe(n || '');
    /* "Milho" de antes da versão 83: o milho que o nome do item diz (fresco, em conserva, de pipoca ou canjica) */
    if (k === 'MILHO') { var rm = regraDe(semComida(n || '')).melhor; return rm && /milho|^Canjica|^Curau|^Cuscuz|^Cereal|^Barra de cereal|^Ração/i.test(rm) ? rm : 'Milho verde'; } return NOME_ANTIGO[k] || produto; }

  var PREPARO_DE = { 'Frangos e aves': 1, 'Carne bovina': 1, 'Carne suína': 1, 'Peixes': 1, 'Cordeiro e cabrito': 1, 'Frutos do mar': 1, 'Linguiça': 1, 'Bacon': 1, 'Miúdos bovinos': 1, 'Miúdos de frango': 1 };
  var SO_ANIMAL = { 'Frangos e aves': 1, 'Carne bovina': 1, 'Carne suína': 1 };
  var ANIMAL_MIUDO = /^(FRANGO|FGO|FRGO|GALINHA|BOVIN\w*|BOV|BOI|SUIN\w*|PORCO)\s+(DE\s+)?(MOELAS?|FIGADO|CORACA?O(ZINHO)?|CORACOES|PES?|PESCOCOS?|MIUDOS?|BUCHO|LINGUA|RIM|RINS|MOCOTO|DOBRADINHA|TRIPAS?)\b(?!\s+(DA|DE|DO|D)?\s*(ALCATRA|PICANHA|MAMINHA|FRALDINHA|CONTRA\s*FILE|FILE|PATINHO|COXAO|LAGARTO|CUPIM|ACEM|PALETA)\b)/;
  var PREPARADO = /\bNA\s+CHAPA\b|\bPARMEGIANA|\bMILANESA|\bACEBOLAD|\bGRELHAD|\bASSAD[OA]S?\b(?!\s+(DE\s+)?TIRAS?\b)|\bFRIT[OA]S?\b|\bEMPANAD|\bESPETINHO|\bMARMITA|\bREFEICAO|\bPRATO\s+FEITO|\bPF\b|\bAO\s+MOLHO|\bXIS\b|^X\s+\w+|\bX\s+(SALADA|BURGUER|TUDO|EGG|BACON)\b|\bEMPAD|\bTORTA\b|\bSANDUICHE|\bSANDUBA|\bE?STROGONOF+E?\b|\bYAKISOBA|\bXADREZ\b|\bPASTEL|\bESFIRR|\bESFIH|\bCOXINHAS?\b(?!\s+(DA\s+|DE\s+)?ASA)|\bKIBE|\bQUIBE|\bRISOTO|\bPANQUECA|\bCANELONE|\bWRAP\b|\bBURRITO|\bLASANHA|\bCANJA\b|\bSOPA\b|\bCALDO\s+(DE\s+)?(FEIJAO|MOCOTO|CARNE|FRANGO|PEIXE)\b(?!.*\b(TABLETE|CUBOS?|PO|SACHE|KNORR|MAGGI)\b)|\bNHOQUE|\bCALZONE|\bFOGAZZA|\bTORTEI|\bRAVIOLI|\bCAPELET+[EI]|\bESCONDIDINHO|\bMOQUECA|\bQUICHE|\bEMPANADA/;

  /* tamanho da embalagem tirado do nome: "5KG", "1L", "500 G", "12X200ML", "C/12" */
  function tamanho(nomeOriginal) {
    var t = String(nomeOriginal || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(), m;
    /* v101: concentração de remédio não é tamanho: "250MG/5ML 150ML" é um frasco de 150 ml (antes lia 5 ml); "5G/100ML" e "10MG/ML" não dizem o tamanho */
    t = t.replace(/\d+(?:[.,]\d+)?\s*(?:MG|MCG|UI)\s*\/\s*(?:\d+(?:[.,]\d+)?\s*)?(?:ML|G|L)\b/g, ' ').replace(/\d+(?:[.,]\d+)?\s*G\s*\/\s*\d+(?:[.,]\d+)?\s*ML\b/g, ' ');
    var fator = { KG: ['kg', 1], KILO: ['kg', 1], KILOS: ['kg', 1], QUILO: ['kg', 1], QUILOS: ['kg', 1], G: ['kg', 0.001], GR: ['kg', 0.001], GRS: ['kg', 0.001], GRAMA: ['kg', 0.001], GRAMAS: ['kg', 0.001], L: ['L', 1], LT: ['L', 1], LTS: ['L', 1], LITRO: ['L', 1], LITROS: ['L', 1], ML: ['L', 0.001] };
    /* quantas embalagens vêm juntas: "C/12", "12UN", "CX 12", "FD 6", "PCT C/12" (fardo de latas, caixa de leite) */
    /* peso (G, KG) com "C/6", "6UN" ou bandeja ("IOG BANDEJA 540G 6UN", "IOG 480G C/6") é o peso da bandeja inteira: não multiplica.
       Só caixa, fardo e pacote ("CX 12 395G", "PACK C/3 85G") e os líquidos ("350ML C/12", lata por lata) multiplicam */
    function multiplo(s, peso) {
      var x = (peso ? /\b(?:CX|FD|FARDO|PCT|PC|PACK)\s*(?:C\s*\/?\s*|COM\s+)?(\d{1,3})\b(?!\s*(?:KG|G|GR|ML|L|LT|LTS)\b)/ : /\b(?:CX|FD|FARDO|PCT|PC|PACK|BANDEJA|BDJ)\s*(?:C\s*\/?\s*|COM\s+)?(\d{1,3})\b(?!\s*(?:KG|G|GR|ML|L|LT|LTS)\b)/).exec(s) ||
        (peso ? null : /\bC\s*\/\s*(\d{1,3})\b(?!\s*(?:KG|G|GR|ML|L|LT|LTS)\b)/.exec(s) || /\b(\d{1,3})\s*(?:UN|UND|UNID|UNIDADES)\b/.exec(s));
      return x && Number(x[1]) > 1 ? Number(x[1]) : 1;
    }
    if ((m = /(?:(\d{1,3})\s*X\s*)?(\d+(?:[.,]\d+)?)\s*(KG|KILOS?|QUILOS?|GRAMAS?|GRS?|G|LITROS?|LTS|LT|L|ML)\b/.exec(t))) {
      var num = m[2];
      /* "1.000G" e "1.500ML" são mil e mil e quinhentos, não 1,0 */
      var n = /^\d{1,3}\.\d{3}$/.test(num) && /^(G|GR|GRS|GRAMAS?|ML)$/.test(m[3]) ? Number(num.replace('.', '')) : Number(num.replace(',', '.'));
      var vezes = m[1] ? Number(m[1]) : multiplo(t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length), fator[m[3]][0] === 'kg');
      var v = n * fator[m[3]][1] * vezes;
      if (v > 0) return { valor: Math.round(v * 10000) / 10000, base: fator[m[3]][0] };
    }
    if (/\bMEIA\s+(DUZIA|DZ)\b/.test(t)) return { valor: 6, base: 'un' };
    if ((m = /\b(\d{1,2})\s*(?:DUZIAS?|DZ)\b/.exec(t))) { if (Number(m[1]) > 0) return { valor: 12 * Number(m[1]), base: 'un' }; }
    if ((m = /\b(?:CARTELA|CART|BANDEJA|BDJ|PENTE|CX|PCT)\s*(?:C\s*\/?\s*|COM\s+)?(\d{1,3})\b(?!\s*(?:KG|G|ML|L)\b)/.exec(t)) || (m = /\b(\d{1,3})\s*OVOS\b/.exec(t)) ||
        (m = /\bC\s*\/\s*(\d{1,3})\b/.exec(t)) || (m = /\b(\d{1,3})\s*(?:UN|UND|UNID|UNIDADES|ROLOS?|RL)\b/.exec(t))) { if (Number(m[1]) > 1) return { valor: Number(m[1]), base: 'un' }; }
    if (/\bDUZIA\b|\bDZ\b/.test(t)) return { valor: 12, base: 'un' };
    return null;
  }

  /* v82: itens em que o número do nome é a capacidade, não o conteúdo ("SACO P/ LIXO 50L C/30" são 30 sacos, não 1.500 litros;
     "BALDE 10L" é um balde; "COPO DESCARTAVEL 200ML C/100" são 100 copos): contam por unidade. Só quando o nome começa pelo utensílio
     ("SORVETE POTE 1,5L" e "ARROZ SACO 5KG" são conteúdo); saco de carvão, gelo ou alimento também é conteúdo */
  var CAPACIDADE = /^(SACOS?|SAQUINHOS?)\b(?!\s+(DE\s+)?(CARVAO|GELO|ARROZ|FEIJAO|ACUCAR|BATATA|CEBOLA|LARANJA|AREIA|RACAO|FARINHA|PAO|PAES))|^POTES?\b(?!\s+(DE\s+)?(SORVETE|ACAI|REQUEIJAO|DOCE|MEL|MARGARINA|MANTEIGA|IOGURTE|CREME))|^COPOS?\b(?!\s+(DE\s+)?(AGUA|REQUEIJAO|IOGURTE|ACAI|SUCO|GELATINA|MILK|LEITE))|^(BALDES?|BACIAS?|PANELAS?|JARRAS?|GARRAFAS?\s+(TERMICA|SQUEEZE|PLASTICA|DE\s+VIDRO)|SQUEEZE|LIXEIRAS?|CAIXAS?\s+(ORGANIZADORA|TERMICA)|ORGANIZADOR\w*|COOLER\b(?!.*\d\s*ML\b)|CANECAS?|TACAS?|PRATOS?\s+DESCART\w*|MARMITEX|MARMITAS?\s+(DESCART|ALUMINIO|PLASTIC|ISOPOR)\w*|EMBALAGE\w*\s+(DESCART|MARMITA|PLASTIC|ALUMINIO)\w*|GARRAFAO\s+VAZIO|GALAO\s+VAZIO|BORRIFADOR|PULVERIZADOR|REGADOR|FORMAS?\s+(DE\s+)?(BOLO|ALUMINIO|GELO)|ASSADEIRAS?)\b/;
  /* v83: seção de cada produto, para agrupar a aba Compras; o que não está na lista (nome próprio, correção com outro nome) fica em Outros */
  var SECOES = { "Carnes e peixes": ["Carne bovina", "Carne suína", "Frangos e aves", "Peixes", "Frutos do mar", "Miúdos bovinos", "Miúdos de frango", "Cordeiro e cabrito", "Linguiça", "Kit feijoada", "Salsicha", "Bacon", "Hambúrguer", "Banha", "Torresmo"], "Frios, laticínios e ovos": ["Leite", "Leite em pó", "Leite fermentado", "Bebida láctea", "Nata", "Ricota", "Cream cheese", "Coalhada", "Chantilly", "Bebida vegetal", "Creme de leite", "Iogurte", "Queijo", "Requeijão", "Manteiga", "Margarina", "Presunto", "Apresuntado", "Peito de peru", "Mortadela", "Salame", "Tender", "Patê", "Ovos"], "Hortifrúti": ["Mostarda (folha)", "Milho verde", "Mandioca", "Mandioquinha", "Alho-poró", "Berinjela", "Acelga", "Agrião", "Hortelã", "Manjericão", "Rabanete", "Salsão", "Cogumelo", "Pimenta", "Kiwi", "Pêssego", "Nectarina", "Ameixa", "Caqui", "Batata doce", "Cheiro-verde", "Couve-flor", "Banana", "Maçã", "Laranja", "Limão", "Mamão", "Tomate", "Batata", "Cebola", "Alho", "Cenoura", "Alface", "Abacaxi", "Melancia", "Melão", "Uva", "Pera", "Manga", "Goiaba", "Abacate", "Polpa de fruta", "Morango", "Maracujá", "Tangerina", "Coco", "Abobrinha", "Abóbora", "Chuchu", "Pepino", "Pimentão", "Beterraba", "Repolho", "Couve", "Brócolis", "Coentro", "Inhame", "Gengibre", "Quiabo", "Jiló", "Vagem", "Rúcula", "Espinafre"], "Padaria": ["Pão", "Pão de forma", "Pão de queijo", "Bolo", "Bolo de milho", "Broa de milho"], "Mercearia": ["Arroz", "Feijão", "Açúcar", "Adoçante", "Sal", "Temperos e especiarias", "Azeitona", "Mostarda", "Bicarbonato", "Palmito", "Molhos prontos", "Café", "Azeite", "Óleo", "Vinagre", "Macarrão", "Macarrão instantâneo", "Farinha de mandioca", "Farinha de trigo", "Farinha de milho", "Fubá", "Tapioca", "Polvilho", "Cuscuz", "Aveia", "Granola", "Amido de milho", "Coco ralado", "Fruta em calda", "Proteína de soja", "Creme de milho", "Milho em conserva", "Milho de pipoca", "Canjica", "Cereal matinal", "Ervilha", "Batata palha", "Molho de tomate", "Extrato de tomate", "Maionese", "Ketchup", "Molho de pimenta", "Molho de ostra", "Caldo e tempero", "Fermento", "Mistura para bolo", "Massa pronta", "Atum", "Sardinha", "Leite de coco", "Leite condensado", "Achocolatado", "Gelatina", "Geleia", "Chá"], "Doces e lanches": ["Barra de cereal", "Curau", "Chocolate", "Bala e chiclete", "Salgadinho", "Sorvete", "Cobertura e casquinha", "Biscoito", "Doce de leite", "Amendoim", "Pasta de amendoim", "Castanhas e nozes", "Paçoca e pé de moleque", "Pipoca"], "Bebidas": ["Refrigerante", "Suco", "Chá gelado", "Refresco", "Cerveja", "Água mineral", "Água de coco", "Cooler (bebida)"], "Pratos prontos": ["Pratos prontos"], "Lanches": ["Lanches"], "Limpeza e descartáveis": ["Água sanitária", "Saco de lixo", "Álcool", "Limpador sanitário", "Limpa-vidros", "Limpador multiuso", "Lustra-móveis", "Palha de aço", "Tira-manchas", "Alvejante", "Inseticida", "Odorizador", "Luva", "Pano de limpeza", "Detergente", "Sabão em pó", "Sabão líquido", "Sabão em barra", "Amaciante", "Desinfetante", "Esponja", "Papel toalha", "Copo descartável", "Guardanapo", "Papel alumínio", "Filme plástico", "Prato descartável", "Talher descartável", "Embalagem descartável"], "Higiene": ["Sabonete", "Shampoo", "Condicionador", "Creme dental", "Papel higiênico", "Fralda", "Escova dental", "Fio dental", "Desodorante", "Absorvente"], "Pet": ["Ração e petiscos pet"] };
  var SECAO_DE = {}; Object.keys(SECOES).forEach(function (sc) { SECOES[sc].forEach(function (p) { SECAO_DE[p] = sc; }); });
  /* v91: seção de um item desconhecido pelo tipo do gasto: lanche, iFood e restaurante são "Lanches" ("MOLHO DUPLO" do cachorro-quente);
     farmácia, roupa, presente… ficam com o nome do tipo. Mercado, padaria, compras online e "Outros" não dizem o que é o item: null (fica em "Outros") */
  function secaoDoGasto(cat) {
    var c = String(cat || '').trim(), k = normalizar(c);
    if (!c || /\b(MERCADO|MERCADINHO|SUPERMERCADO|MINIMERCADO|MERCEARIA|ATACAD\w*|ATACAREJO|PADARIA|HORTIFRUTI|SACOLAO|QUITANDA|EMPORIO|CONVENIENCIA|DISTRIBUIDORA|ACOUGUE|FEIRA|COMPRAS ONLINE|OUTROS|SEM CATEGORIA)\b/.test(k)) return null;
    if (/\b(LANCHES?|LANCHONETE|IFOOD|RESTAURANTES?|DELIVERY)\b/.test(k)) return 'Lanches';
    /* categoria parecida com uma seção que já existe vai para ela (não cria "Pets" ao lado de "Pet") */
    if (/\bPETS?\b/.test(k)) return 'Pet';
    if (/\bLIMPEZA\b/.test(k)) return 'Limpeza e descartáveis';
    if (/\b(DOCES?|SORVET\w*|CONFEIT\w*|BOMBONIERE)\b/.test(k)) return 'Doces e lanches';
    if (/\b(HIGIENE|PERFUMARIA)\b/.test(k)) return 'Higiene';
    if (/\bBEBIDAS?\b/.test(k)) return 'Bebidas';
    return c;
  }
  /* v91: produtos novos. Antes eles caíam em "Outros" com o próprio nome do item */
  var NOVO_V91 = {}; ['Temperos e especiarias', 'Azeitona', 'Mostarda (folha)', 'Mostarda', 'Bicarbonato', 'Mistura para bolo', 'Pasta de amendoim', 'Amendoim', 'Lanches', 'Bolo', 'Palmito', 'Paçoca e pé de moleque', 'Pipoca',
    'Castanhas e nozes', 'Molhos prontos', 'Escova dental', 'Fio dental', 'Desodorante', 'Absorvente', 'Guardanapo', 'Papel alumínio', 'Filme plástico'].forEach(function (k) { NOVO_V91[k] = 1; });
  /* as regras de antes da v91 (sem os produtos novos e sem a lista do que não é) */
  var V90 = { 'Ração e petiscos pet': /\bRACAO|\bPEDIGREE|\bWHISKAS|\bFRISKIES|\bFELIX\b|\bSHEBA|\bKITEKAT|\bPETISCO|\b(SACHE|PATE)\b.*\b(GATOS?|CAES|CAO|CACHORROS?|PET)\b|\b(GATOS?|CAES|CAO|CACHORROS?)\b.*\b(SACHE|PATE)\b|\bMILHO\s+(P\s+|PARA\s+|PRA\s+)?(GALINHAS?|AVES|PASSAROS|PINTINHOS|ANIMAIS|CRIACAO)\b|\bMILHO\s+(TRITURADO|QUEBRADO|DEBULHADO)\b(?=.*\b([5-9]|\d\d+)\s*KG\b)/,
    'Massa pronta': /\bMASSA\b.*\b(PASTEL|PIZZA|LASANHA|TORTA|EMPADA)\b|\bDISCO\s+(DE\s+)?PIZZA/,
    'Pimenta': /^((FLV|HORT\w*|HF|ORG\w*)\s+)?PIMENTAS?\b(?!\s+(DO\s+REINO|REINO|PRETA|BRANCA|CALABRESA|SIRIA|JAMAICA|ROSA|EM\s+PO|MOIDA|EM\s+GRAOS?|GRAOS?)\b)/ };
  function regraAntes91(nr) { var melhor = null, pos = Infinity;
    for (var i = 0; i < REGRAS.length; i++) { if (NOVO_V91[REGRAS[i][0]]) continue; var m = (V90[REGRAS[i][0]] || REGRAS[i][1]).exec(nr); if (m && m.index < pos) { pos = m.index; melhor = REGRAS[i][0]; } }
    return melhor; }
  /* migração única das correções salvas (o app grava apelidosV: 91 nos Ajustes e não roda de novo; até gravar, as telas aplicam na leitura).
     Só sai a correção que é o próprio nome que o app dava ao item ("Azeitona verde fatia"), e só quando uma regra nova o reconhece:
     1. nenhuma regra de antes reconhecia o item: era o nome automático, o item passa para o produto novo;
     2. uma regra de antes reconhecia o item no meio do nome ("DOG FRANGO" ia para o frango, e a resposta "É outro produto" dizia que não era frango)
        e agora uma regra nova de produto que junta itens com o nome reconhece o item pelo começo do nome: o item vai para o produto novo e aparece com o nome dele.
     Correção com outro nome (escolhido ou digitado: "Cachorro quente", "Lanche escola") nunca muda: o cartão e o nome continuam (a seção vem do nome, ver secaoDe) */
  function migrarApelidos91(apelidos) {
    var out = {}, mudou = 0;
    Object.keys(apelidos || {}).forEach(function (n) {
      var v = String(apelidos[n]), nr = semComida(n), vn = normalizar(v), rg = regraDe(nr), novo = rg.melhor;
      if (normalizar(nomeProprio(n, null)) === vn && NOVO_V91[novo] && (!regraAntes91(nr) || (GRUPO_DE_ITENS[novo] && rg.pos === 0))) { mudou++; return; }
      out[n] = apelidos[n];
    });
    return { apelidos: out, mudou: mudou };
  }
  /* v95: frango é frango. Correção antiga que é só o próprio nome automático de um filé de peito ("É outro produto" quando o app não o
     reconhecia) ou de um contra filé abreviado ("CFILE", "C/FILE", "CTR FILE"): as regras da 95 reconhecem o item, a correção sai e ele vai
     para Frangos e aves (ou Carne bovina). Correção com outro nome (escolhido ou digitado) nunca muda */
  var NOVO_V95 = /\bFILE(ZINHO)?\s+(DE\s+)?(PEITO|PTO)\b|\b(CFILE|CTR\s+FILE|C\s+FILE)\b|\bPEITO\s+((S|C|SEM|COM)\s+OSSO|DESFIADO|FILE)\b|\bFL\s+(DE\s+)?(PEITO|PTO)\b|\b(FRG|FRANG|DRUMET\w*)\b|\bASAS?\s+(KG|TEMP\w*|INT\w*|RESF\w*|CONG\w*)\b|\bMEIO\s+(DA\s+)?ASA\b|\bBOV\b|\b(BEB|BEBIDAS?)\s+LAC\w*|\bCHESTER\b/;
  /* o que a 94 reconhecia: o nome sem os pedaços que só as regras da 95 reconhecem (filé de peito, CFILE, C/FILE, CTR FILE, BOV) */
  function regraAntes95(nr) {
    var n = String(nr).replace(/\bFILE(ZINHO)?(\s+(DE\s+)?(PEITO|PTO))\b/g, 'QQFILE$2').replace(/\bFL\s+(DE\s+)?(PEITO|PTO)\b/g, 'QQ').replace(/\bCFILE\b/g, 'QQ')
      .replace(/\bC\s+FILE\b/g, 'C QQ FILE').replace(/\bCTR\s+FILE\b/g, 'CTR QQ FILE').replace(/\bBOV\b/g, 'QQBOV').replace(/\b(FRG|FRANG|DRUMET\w*)\b/g, 'QQ').replace(/\bPEITO(?=\s+((S|C|SEM|COM)\s+OSSO|DESFIADO|FILE)\b)/g, 'QQPEITO')
      .replace(/\bASAS?(?=\s+(KG|TEMP\w*|INT\w*|RESF\w*|CONG\w*)\b)/g, 'QQASA').replace(/\bMEIO\s+(DA\s+)?ASA\b/g, 'QQ')
      .replace(/\b(BEB|BEBIDAS?)\s+LAC\w*/g, 'QQ').replace(/\bCHESTER\b/g, 'QQ');
    return regraDe(n).melhor; }
  function migrarApelidos95(apelidos) {
    var out = {}, mudou = 0;
    Object.keys(apelidos || {}).forEach(function (n) {
      var v = String(apelidos[n]), nr = semComida(n), novo = NOVO_V95.test(normalizar(n)) ? regraDe(nr).melhor : null;
      if ((novo === 'Frangos e aves' || novo === 'Carne bovina' || novo === 'Bebida láctea') && normalizar(nomeProprio(n, null)) === normalizar(v) && !regraAntes95(nr)) { mudou++; return; }
      out[n] = apelidos[n];
    });
    return { apelidos: out, mudou: mudou };
  }
  /* seção de um produto do resumo: a que veio do tipo do gasto ou a do nome */
  function secaoDoResumo(p) { var s0 = (p && p.secaoNome) || secaoDe(p && p.produto); if (s0 !== 'Outros') return s0;
    /* o tipo do gasto vem primeiro (lanchonete, farmácia); v95: sem ele, o começo do nome (vinho, wafer, areia de gato) */
    var r = p && typeof p.sobra === 'string' ? p.sobra : sobraDosNomes(p && p.nomes, p && p.produto);
    /* bebida e doce continuam bebida e doce no restaurante e no lazer (como os que a regra reconhece: a Coca do restaurante é Bebidas) */
    if (r === 'Bebidas' || r === 'Doces e lanches') return r;
    return (p && p.secao) || r || 'Outros'; }
  /* v95: seção pelos nomes da nota (o nome limpo perde "MACO", "KG", "1/2"); o nome do cartão só conta quando foi escolhido pela pessoa
     (não é o nome automático de nenhum dos itens) */
  function sobraDosNomes(nomes, produto) {
    var L = (nomes || []).map(String).sort(), auto = false;
    for (var i = 0; i < L.length; i++) { var r = secaoSobra(L[i]); if (r) return r; if (normalizar(nomeProprio(normalizar(L[i]), null)) === normalizar(produto || '')) auto = true; }
    return auto ? '' : secaoSobra(produto); }
  /* v95: a seção pelos nomes, decidida pelo histórico todo (igual em qualquer período): o app passa em ajustes.sobras */
  function sobrasGasto(compras, ajustes) {
    var aj = lerAjustes(ajustes), nomes = {}, prod = {};
    (compras || []).forEach(function (c) { if (!c) return;
      (c.itens || []).forEach(function (it) { if (!it || !it.nome || !(it.total > 0)) return; var pr = produtoNoGasto(it, aj.apelidos, c); if (secaoDe(pr) !== 'Outros') return;
        var k = chave(pr); prod[k] = pr; (nomes[k] || (nomes[k] = {}))[it.nome] = 1; }); });
    var out = {}; Object.keys(nomes).forEach(function (k) { out[k] = sobraDosNomes(Object.keys(nomes[k]), prod[k]); });
    return out;
  }
  /* v91: seção de cada produto desconhecido pelo tipo do gasto, decidida pelo histórico todo (igual em qualquer período):
     todas as compras dele num mesmo tipo de gasto que diz o que ele é. O app passa em ajustes.secoes; sem isso, vale o período */
  function secoesGasto(compras, ajustes) {
    var aj = lerAjustes(ajustes), por = {};
    (compras || []).forEach(function (c) { if (!c) return; var sg = secaoDaCompra(c);
      (c.itens || []).forEach(function (it) { if (!it || !it.nome || !(it.total > 0)) return; var pr = produtoNoGasto(it, aj.apelidos, c); if (secaoDe(pr) !== 'Outros') return;
        var k = chave(pr); (por[k] || (por[k] = {}))[sg || ''] = 1; }); });
    var out = {}; Object.keys(por).forEach(function (k) { var L = Object.keys(por[k]); out[k] = L.length === 1 && L[0] ? L[0] : ''; });
    return out;
  }
  /* v91: produto de nome próprio que já tem cartão com esse nome ("Sacola bio verde"): fica com o nome e só ganha a seção */
  var SECAO_DO_NOME = [[/^SACOLAS?\b/, 'Limpeza e descartáveis']];
  /* v95: produto que nenhuma regra reconhece (nome próprio, "Vinho tinto", "Wafer bauducco") ficava em Outros; pelo começo do nome ganha a seção.
     Usada só por secaoDoResumo: não muda secaoDe, a seção pelo tipo do gasto nem o que vira lanche */
  var SECAO_SOBRA = [
    [/^COUVE\s+DE\s+BRUXELAS\b/, 'Hortifrúti'], [/^FARINHAS?\b/, 'Mercearia'],
    [/^(ALMEIRAO|CHICORIA|ESCAROLA|ENDIVIA|RADICCHIO|CATALONIA|NABOS?|MAXIXE|CARA(\s+(KG|ROXO|BRANCO|MC|UN))*$|ACEROLAS?|JABUTICABAS?|PITAYAS?|PITAIAS?|LICHIAS?|FIGOS?(?!.*\bCALDA\b)|FRAMBOESAS?|MIRTILOS?|BLUEBERRY|AMORAS?|CEREJAS?(?!.*\b(CALDA|MARRASQUINO)\b)|ROMA(\s+(KG|UN|BDJ))*$|CARAMBOLAS?|GRAVIOLAS?|CAJUS?|JACA|ATEMOIAS?|PINHA|FRUTA\s+DO\s+CONDE|LIMA\s+DA\s+PERSIA|GRAPEFRUIT|TORANJA|BROTOS?\s+DE|MOYASHI|ASPARGOS?(?!.*\b(CONSERVA|VIDRO|LATA)\b)|ORA\s+PRO\s+NOBIS|TAIOBA|FOLHAS?\s+DE\s+LOURO|SALADA\s+(PRONTA|HIGIENIZADA)|CUPUACU|SERIGUELA|UMBU|PEQUI|TAMARINDO|PITANGA|PHYSALIS)\b/, 'Hortifrúti'],
    [/^(KIT\s+CHURRASCO|CHURRASCO\s+MISTO|KANI|CHICKEN|TRAIRA|LAMBARI|PIAU|CURIMATA|CURIMBA|CAVALA|JARAQUI|MATRINXA)\b/, 'Carnes e peixes'],
    [/^(COPA\s+(FAT\w*|DEFUMADA)|ROSBIFE|PASTRAMI|TOFU|COTTAGE|CHEDDAR|POLENGUINHO|CATUPIRY|QUALY|DORIANA|SALAMINHO)\b/, 'Frios, laticínios e ovos'],
    [/^(OREO|PASSATEMPO|CLUB\s+SOCIAL|SEQUILHOS?|KIT\s*KAT|TABLETE|DIAMANTE\s+NEGRO|M\s+M|SNICKERS|TWIX|RAPADURA|MARIA\s+MOLE|SUSPIROS?|GELADINHO|SACOLE|ROSQUINHAS?)\b/, 'Doces e lanches'],
    [/^(EISENBAHN|BOHEMIA|PINGA|GATORADE|POWERADE|KERO\s+COCO|ADES|XAROPE\s+(DE\s+)?(GROSELHA|GUARANA)|GROSELHA|CAIPIRINHA|TONICA|PETRA|DEVASSA|BAVARIA|KAISER|VITAMINA\s+DE\s+(BANANA|ABACATE|MAMAO|FRUTAS?))\b/, 'Bebidas'],
    [/^(COLGATE|SORRISO|CLOSE\s*UP|ORAL\s*B|PROTETOR\s+DIARIO|GILLETTE|PRESTOBARBA|CREMES?\s+(DE\s+|PARA\s+|P\s+)?(PENTEAR|TRATAMENTO|CABELOS?)|GEL\s+(FIXADOR|DE\s+CABELO|CAPILAR)|LENCOS?\s+DE\s+PAPEL)\b/, 'Higiene'],
    [/^(CERA\s+(LIQ\w*|EM\s+PASTA|INCOLOR)|LIMPA\s+(PISOS?|ALUMINIO|FORNO|PEDRAS?|CARPETE|PORCELANATO)|SAPOLIO)\b/, 'Limpeza e descartáveis'],
    [/^(GRANULADO\s+(SANITARIO|HIGIENICO)|ALPISTE|PAINCO)\b/, 'Pet'],
    [/^(MEL\b(?!\s+ROSADO)|MELADO|GRAO\s+DE\s+BICO|LENTILHAS?|CACAU(?!\s+SHOW)|PO\s+(PARA\s+|P\s+|DE\s+)?(PUDIM|FLAN|SORVETE)|MOLHOS?\s+(A\s+)?(BOLONHESA|MADEIRA|FUNGHI|TARTARO|QUATRO\s+QUEIJOS)|PICLES|CHAMPIGNONS?|COGUMELOS?|ERVA\s+MATE|CAPP?UCC?INO|PROTEINA\s+(TEXTURIZADA|DE\s+SOJA)|CUP\s+NOODLES|CREME\s+DE\s+(GALINHA|FRANGO|ERVILHA|LEGUMES|ASPARGOS)|POLPA\s+DE\s+TOMATE|PASSATA|ADOC|PEPINOS?\s+(EM\s+)?CONSERVA|PIMENTAS?\b.*\bCONSERVA)\b/, 'Mercearia'],
    [/^(TAPETES?\s+(PET|HIGIENICOS?)|AREIA\s+((DE|P|PARA|PRA)\s+)?(GATOS?|SANITARIA|HIGIENICA)|(SAB|SABONETES?|SHAMPOOS?|SHAMP|CONDICIONADOR|LENCOS?|PERFUMES?|COLONIAS?|TALCOS?)\b.*\b(PET|PETS|CAES|CAO|GATOS?|CACHORROS?)|BIFINHOS?|OSSOS?\s+(PET|DE\s+COURO|NO|PARA\s+CAES?)|COLEIRAS?|PETISCOS?\s+(CAES?|CAO|GATOS?|PET|DOG)|ARRANHADOR\w*|COMEDOURO\w*|BEBEDOURO\s+PET|PATE\s+(GATOS?|CAES?|CAO|PET))\b/, 'Pet'],
    [/^(VINHOS?|CHOPPS?|CHOPES?|CONHAQUES?|CAMPARI|APEROL|SIDRAS?|PROSECCO|VERMUTE|VERMOUTH|MARTINI|CATUABA|RED\s+BULL|MONSTER(?!\s+HIGH)|SCHWEPPES|SUKITA|TUBAINA|FANTA|SPRITE|PEPSI|SMIRNOFF|ENERG|VODKA|CACHACAS?|WHISKY|WHISKEY|GIN|RUM|TEQUILA|LICOR|ESPUMANTES?|CHAMPAGNE|SAQUE(?!\s+(PIX|24\w*|BANCO\w*|DINHEIRO|CAIXA|CARTAO)\b)|ENERGETICOS?|ISOTONICOS?|CALDO\s+DE\s+CANA|REFRESCOS?|COCA(\s+COLA)?|GUARANA|HEINEKEN|BUDWEISER|STELLA|SKOL|BRAHMA|ANTARCTICA|ITAIPAVA|AMSTEL|SPATEN|CORONA(?!.*\b(DUCHA|CHUVEIRO|RESIST\w*|TORNEIRA|AQUECEDOR|ELETRIC\w*|\d+\s*(V|W))\b)|RABO\s+DE\s+GALO|CERVEJAS?|REFRIGERANTES?|REFRI|AGUA\s+(DE\s+COCO|MINERAL|TONICA|COM\s+GAS|SEM\s+GAS|GASEIFICADA)|CHA\s+(GELADO|PRONTO)|KOMBUCHA|SUCOS?)\b/, 'Bebidas'],
    [/^(NESTON\s+VITAMINA|(BEBIDAS?|BEB)\s+LACTEAS?)\b/, 'Frios, laticínios e ovos'],
    [/^(TORTAS?\s+(DE\s+)?(FRANGO|PALMITO|ATUM|SARDINHA|CARNE|LEGUMES|CAMARAO|BACALHAU|QUEIJO|RICOTA|PRESUNTO|CALABRESA)|NHOQUES?|CAPELET+[EI]|RAVIOLI|QUICHES?|ENROLADINHOS?|CALZONES?|FOGAZZAS?|PANQUECAS?|RISOTOS?|TAPIOCAS?\s+RECHEAD\w*|ANEIS\s+DE\s+CEBOLA|CEBOLA\s+EMPANADA)\b/, 'Pratos prontos'],
    [/^(PAPINHAS?|PURE\s+DE)\b/, 'Mercearia'], [/^BROTOS?\s+DE\b/, 'Hortifrúti'],
    [/^(TORTAS?\b(?!.*\bSALGAD)|ARROZ\s+DOCE|PAO\s+DE\s+MEL|MACA\s+DO\s+AMOR|BANANA\s+CHIPS|MOUSSES?|DONUTS?|FINI\b|CHIPS\s+(DE\s+)?BANANA|DOCES?\s+(DE\s+)?(COCO|BANANA|ABOBORA|GOIABA|AMENDOIM|MAMAO|FIGO|BATATA|CIDRA|LARANJA|CAJU|ABACAXI)|SONHOS?\s+DE\s+VALSA|BRIGADEIROS?|BEIJINHOS?|DOCINHOS?|ROSQUINHAS?|QUINDI(M|NS)|BANANADAS?|ALGODAO\s+DOCE|WAFERS?|BIS|BARRAS?\s+(DE\s+)?(PROTEINA|CEREAL|CEREAIS|CHOCOLATE)|BARRINHAS?(?!\s+(DE\s+)?(CABELO|STRASS|METAL\w*|PRESILHA))|GOIABADA|BANANINHAS?|DOCE\s+DE\s+(LEITE|BANANA|ABOBORA|GOIABA|AMENDOIM)|PE\s+DE\s+MOLEQUE|COPO\s+PUDIM|PUDIM(?!.*\b(MIX|PO|ROYAL|OETKER|APTI|FLEISCHMANN)\b)|POTE\s+NUTELLA|NUTELLA|ACAI(?!\s+(EM\s+PO|PO)\b)|SORVETES?|PICOLES?|ML\s+PIPOCA|PIPOCAS?|COCADAS?|BOMBONS?|TRUFAS?|BALAS?|PIRULITOS?|CHICLETES?|JUJUBAS?|MARSHMALLOWS?|BROWNIES?(?!\s+(MIX|EM\s+PO|PO)\b)|COOKIES?|SALGADINHOS?)\b/, 'Doces e lanches'],
    [/^(BISNAGUINHAS?|ROSCAS?(?!\s+(INTERNA|EXTERNA|PARA|P|SEM\s+FIM|SOBERBA|\d+)\b)(?!.*\b(PVC|INOX|MACHO|FEMEA|LAMPADA|E27|E14|METAL\w*|FERRO|ACO|LATAO|GALV\w*|SOLDAVEL|TORNEIRA|CANO|VEDA\w*|PIA|TUBO|PARAFUSO|NIPLE|LUVA|CONEXAO|MANGUEIRA|CHUVEIRO|SIFAO)\b)|SONHOS?(?!\s+(DE\s+)?VALSA)|CROISSANTS?|BRIOCHES?|SOVADOS?|BAGUETES?|CIABATTAS?|TORRADAS?|CUCAS?|PANET+ONES?|CHOCOT+ONES?|CHIPAS?|BROAS?)\b/, 'Padaria'],
    [/^(SELF\s*SERVICE|BUFFET(?!\s+INFANTIL)|ALMOCOS?|JANTAR|MARMITEX|MARMITAS?|PRATO\s+FEITO|REFEICAO|COMIDA\s+A\s+QUILO|KIBES?|QUIBES?|ESFIRRAS?|ESFIHAS?|EMPADINHAS?|MINI\s+SALGADOS?|SALGADOS?|COXINHAS?|PASTEL|PASTEIS|EMPADAS?|EMPADAO|CANJA|SOPAS?|SOPAO|PAMONHAS?|LASANHAS?|YAKISOBA|STROGONOFF|FEIJOADA|ESCONDIDINHO)\b/, 'Pratos prontos'],
    [/^((ABACAXI|BANANA|MANGA|MACA|COCO|UVA|DAMASCO|TAMARA|AMEIXA|FIGO|MAMAO|CRANBERRY)S?\s+(DESIDRATAD\w*|CRISTALIZAD\w*)|SELETA|FAROFAS?|AMEIXAS?\s+SECAS?|(PESSEGO|FIGO|ABACAXI|GOIABA)\s+EM\s+CALDA|COMPOTAS?|UVAS?\s+PASSAS?|DAMASCOS?|TAMARAS?|NESTON)\b/, 'Mercearia'],
    [/^(PAPEL\s+MANTEIGA|FILTROS?\s+(DE\s+)?(CAFE|PAPEL)|COADOR\w*)\b/, 'Limpeza e descartáveis'],
    [/^(DESODORANTES?|ODORIZADOR\w*|AROMATIZADOR\w*)\s+(SANITARIOS?|DE\s+AMBIENTES?|AMBIENTES?|PARA\s+AMBIENTES?|DE\s+VASO|PISOS?)\b/, 'Limpeza e descartáveis'],
    [/^(LEITE\s+DE\s+(ROSAS|COLONIA)|OLEO\s+(JOHNSONS?|CORPORAL|CAPILAR|DE\s+BANHO|BABY)|SAB\s+(LIQ\w*\s+)?(PROTEX|DOVE|LUX|PALMOLIVE|NIVEA|GRANADO|PHEBO|LIFEBUOY|FRANCIS|ALBANY|REXONA|JOHNSONS?|EVEN|NAPOLLO|DERMACYD|POSSEIDON|SENADOR|MONANGE|TRIEX|CARINHO|BABY|INFANTIL|HIDRAT\w*|ESFOLIANTE|INTIMO)(?!.*\b(ROUPAS?|YPE|TIXAN|MINUANO|ALVEJ\w*|LAVA\s+ROUPAS?|LAVAGEM|EM\s+PO)\b)|SABONETES?|LENCOS?\s+UMED\w*|TOALHAS?\s+UMEDECIDAS?|TOALHINHAS?\s+UMEDECIDAS?|ALGODAO(?!\s+(DOCE|CRU))|COTONETES?|HASTES?\s+FLEXIVEIS|APAR(ELHOS?)?\s+(DE\s+)?BARBEAR|(ESPUMA|CREME|GEL)\s+(DE\s+|P\s+|PARA\s+)?BARBEAR|ENXAGUANTES?|ANTISSEPTICOS?\s+BUCAL|LISTERINE|PASTA\s+(DE\s+)?DENTES?|PASTA\s+DENTAL|CREMES?\s+HIDRATANTES?|TALCOS?|LAMINAS?\s+(DE\s+)?BARBEAR|PROT(ETOR)?\s+SOLAR|BRONZEADOR|REPELENTES?|DESODORANTES?(?!\s+PARA\b)(?!.*\b(PISOS?|AMBIENTES?|SANITARIOS?|VASO|CARRO|AUTOMOTIV\w*|AUTO|VEICULAR|PEDRA)\b)|SHAMPOOS?|SHAMP|CONDICIONADOR|CREME\s+DENTAL|ESCOVA\s+DENTAL|FIO\s+DENTAL|ABSORVENTES?|FRALDAS?|HIDRATANTES?)\b/, 'Higiene'],
    [/^(SALSA\s+(MC|MACO|KG|UN)|CHEIRO\s+VERDE|SALSINHA|CEBOLINHA|COENTRO|SALADA\s+MIX|MIX\s+(DE\s+)?(FOLHAS|SALADA|LEGUMES)|LEGUMES\s+(CONG\w*|CONGELADOS|PICADOS)|SELETA\s+CONG\w*)\b/, 'Hortifrúti'],
    [/^(CREME\s+DE\s+CEBOLA|SOPA\s+(DE\s+)?CEBOLA|EXTRATO\s+DE\s+CARNE|MOLHO\s+(DE\s+)?CARNE|TOMATES?\s+(PELADOS?|SECOS?)|PASTA\s+DE\s+ALHO|ALHO\s+(FRITO|GRANULADO|DESIDRATADO|EM\s+PO|TRITURADO)|CEBOLA\s+(FRITA|DESIDRATADA|EM\s+PO)|BANANAS?\s+PASSAS?|BATATAS?\s+PALHA)\b/, 'Mercearia'],
    [/^(BATATAS?\s+(PRE\s*FRITAS?|FRITAS?|CONG\w*|SMILES|NOISETTE|RUSTICA\s+CONG\w*)|BATATAS?\s+.*\bMC\s*CAIN)\b/, 'Pratos prontos']
  ];
  /* produto fora da lista (nome escolhido pela pessoa: "Cachorro quente", "Amendoim japones", "Leite integral"): a seção da regra que reconhece o nome
     pelo começo; no meio do nome não ("Camiseta cor laranja" não é hortifrúti) */
  var PRATO_INI = /^(NHOQUES?|PURE|CAPELET+[EI]|RAVIOLI|QUICHES?|ENROLADINHOS?|CROISSANTS?|PUDIM|PAPINHAS?|TAPIOCAS?\s+RECHEAD\w*|TORTAS?|ESCONDIDINHO|CALZONES?|FOGAZZAS?|PANQUECAS?|RISOTOS?|SUFLES?|ROSCAS?|SONHOS?|CUCAS?|BROTOS?|ANEIS)\b/;
  var memSec = {};
  function secaoDe(produto) {
    if (Object.prototype.hasOwnProperty.call(SECAO_DE, produto)) return SECAO_DE[produto];
    var kp = String(produto || ''); if (Object.prototype.hasOwnProperty.call(memSec, kp)) return memSec[kp];
    var nn = normalizar(kp), r = 'Outros';
    for (var q = 0; q < SECAO_DO_NOME.length; q++) if (SECAO_DO_NOME[q][0].test(nn)) { r = SECAO_DO_NOME[q][1]; break; }
    if (r === 'Outros' && nn) { var nr = semComida(nn), rg = SO_UTENSILIO_INI.test(nr) || MULTIUSO_NAO_LIMPA.test(nr) ? null : regraDe(nr), pr = rg && rg.pos === 0 ? rg.melhor : null;
      if (pr && CARNES[pr]) { for (var j = 0; j < ESPECIE.length; j++) if (ESPECIE[j][1].test(nn)) { pr = ESPECIE[j][0]; break; } }
      if (pr === 'Miúdos') pr = miudosDe(nn);
      if (pr && Object.prototype.hasOwnProperty.call(SECAO_DE, pr)) r = SECAO_DE[pr]; }
    return (memSec[kp] = r); }
  /* v95: seção pelo começo do nome para o produto que ficaria em Outros; só na tela (secaoDoResumo), depois da seção que vem do tipo do gasto */
  var memSobra = {};
  function secaoSobra(produto) {
    var kp = String(produto || ''); if (Object.prototype.hasOwnProperty.call(memSobra, kp)) return memSobra[kp];
    var nn = normalizar(kp), r = '';
    if (nn) for (var w = 0; w < SECAO_SOBRA.length; w++) if (SECAO_SOBRA[w][0].test(nn)) { r = SECAO_SOBRA[w][1]; break; }
    return (memSobra[kp] = r); }
  /* produtos que sempre contam por unidade, qualquer que seja o tamanho no nome */
  var POR_UNIDADE = { 'Saco de lixo': 1, 'Embalagem descartável': 1, 'Copo descartável': 1, 'Prato descartável': 1, 'Talher descartável': 1 };
  /* utensílio que nunca vem com comida dentro: o tamanho é sempre a capacidade */
  /* ferramenta ou embalagem "multiuso" (tesoura, saco, fita…) não é o limpador: fica com o próprio nome */
  var MULTIUSO_NAO_LIMPA = /^(TESOURAS?|FACAS?|ESCOVAS?|TOALHAS?|PAPEL|PAPEIS|CARRINHOS?|BANQUETAS?|BANCOS?|MESAS?|CADEIRAS?|ESTANTES?|PRATELEIRAS?|BOLSAS?|DESENGRIPANTE\w*|LUBRIFICANTE\w*|OLEO|ALICATES?|CANIVETES?|FERRAMENTAS?|LANTERNAS?|ESCADAS?|SACOS?|SAQUINHOS?|SACOLAS?|FITAS?|ROLOS?|CAIXAS?|POTES?|CESTOS?|BALDES?|CABOS?|GANCHOS?|SUPORTES?|ELASTICOS?|LACRES?|ETIQUETAS?|ADESIVOS?|COLAS?|PRENDEDOR\w*|PREGADOR\w*)\b.*\bMULTI\s*USO/;
  var SO_UTENSILIO_INI = /^(FACAS?\b(?!\s+(DESC\w*|PLAST\w*))|TABUAS?|MARTELOS?|PORTA|ESPREMEDOR\w*|RALADOR\w*|CORTADOR\w*|ABRIDOR\w*|DESCASCADOR\w*|AMASSADOR\w*|PEGADOR\w*|SEMENTES?\s+DE\s+(ALFACE|TOMATE|COUVE|CENOURA|SALSA|COENTRO|RUCULA|PIMENTA\w*|ABOBORA|MELANCIA|PEPINO|QUIABO)|MUDAS?|FILTROS?|COADOR\w*|SABONETEIRAS?|COPOS?\s+(DE\s+|P\s+|PARA\s+)?(CERVEJA|CHOPP?|VINHO|WHISKY)\b(?=.*\b(VIDRO|CRISTAL|ACRILICO|PLASTICO|JOGO|C\s*\d+|\d+\s*UN)\b)|BACIAS?|PANELAS?|JARRAS?|GARRAFAS?\s+(TERMICA|SQUEEZE)|SQUEEZE|LIXEIRAS?|CAIXAS?\s+(ORGANIZADORA|TERMICA)|ORGANIZADOR\w*|COOLER\b(?!.*\d\s*ML\b)|TACAS?|BORRIFADOR|PULVERIZADOR|REGADOR|ASSADEIRAS?|GARRAFAO\s+VAZIO|GALAO\s+VAZIO)\b/;
  var SO_UTENSILIO = /^(BACIAS?|PANELAS?|JARRAS?|GARRAFAS?\s+(TERMICA|SQUEEZE)|SQUEEZE|LIXEIRAS?|CAIXAS?\s+(ORGANIZADORA|TERMICA)|ORGANIZADOR\w*|COOLER\b(?!.*\d\s*ML\b)|TACAS?|BORRIFADOR|PULVERIZADOR|REGADOR|ASSADEIRAS?|GARRAFAO\s+VAZIO|GALAO\s+VAZIO)\b|\bDESCART/;
  /* o tamanho do nome é capacidade (conta por unidade): saco de lixo e embalagem descartável sempre; o utensílio quando o tamanho é em litros
     e não há comida conhecida no nome (pote, copo, saco e balde também vendem comida: "POTE SORVETE 2L", "SACO LIMAO 1KG", "POTE NUTELLA 350G") */
  function capacidade(n, produto, tam, conhecido) {
    if (tam && tam.base === 'un') return tam;
    /* o que sempre conta por unidade: as unidades do nome, mesmo sem tamanho lido ("30 LITROS 30 SACOS") */
    if (POR_UNIDADE[produto]) return unidadesDoNome(n);
    if (!tam) return tam;
    if (SO_UTENSILIO.test(n) && CAPACIDADE.test(n)) return unidadesDoNome(n);
    return tam.base === 'L' && !conhecido && CAPACIDADE.test(n) ? unidadesDoNome(n) : tam;
  }
  /* quantas unidades o pacote traz ("C/30", "10UN", "30 SACOS"): o tamanho em unidade */
  function unidadesDoNome(n) {
    var m = /\bC\s*\/?\s*(\d{1,4})\b(?!\s*(KG|G|GR|ML|L|LT|LTS|LITROS?)\b)/.exec(n) || /\b(\d{1,4})\s*(UN|UND|UNID|UNIDADES|SACOS?|PECAS?|PCS)\b/.exec(n);
    return m && Number(m[1]) > 1 ? { valor: Number(m[1]), base: 'un' } : null;
  }

  /* "SEM ACUCAR", "ZERO ALCOOL", "SEM SAL" dizem o que o produto não tem, e "COLHER DE CHA", "PALITO DE SORVETE", "FORMA DE BOLO" dizem para que serve o utensílio:
     essas palavras saem antes de procurar (a bananinha sem açúcar não é açúcar; a colher de chá não é chá) */
  function semComida(n) {
    return n.replace(/\b(SEM|ZERO|0)\s+(ACUCARES|ACUCAR|ACUC|ALCOOL|LACTOSE|GLUTEN|SAL|GORDURAS?)\b/g, ' ')
      .replace(/\b(COLHER(ES|INHAS?)?|XICARAS?|CANECAS?|BULE|CHALEIRA|PALITOS?|PAZINHAS?|FORMAS?|FORMINHAS?)\s+(DE\s+|PARA\s+|P\s+|PRA\s+)?(CHA|CAFE|SOPA|SOBREMESA|SORVETE|PICOLE|CHURRASCO|DENTE|BOLO|PUDIM|GELO|BRIGADEIRO|DOCES?|PAO|PIZZA)\b/g, '$1');
  }
  /* v91: o que o nome diz que o produto não é, mesmo com a palavra da regra: a folha de mostarda é verdura, o cravo vermelho é flor,
     a tinta louro e a vela de canela não são tempero, o saco para lanche não é lanche, a mistura para bolo não é bolo, a manteiga de amendoim não é manteiga */
  var NAO_E = {
    'Temperos e especiarias': /\b(TINTA|TINTURA|COLORAC\w*|COLORANTE|DESCOLORANTE|MATIZADOR|IMEDIA|KOLESTON|NUTRISSE|SABONETE|SAB|SABAO|SHAMPOO|SHAMP|CONDICIONADOR|HIDRATANTE|CREME|LOCAO|PERFUME|COLONIA|DEO|SPRAY|ESSENCIA|AROMA\w*|INCENSO|DIFUSOR|ODORIZ\w*|VELAS?|FLOR|FLORES|VASO|MUDA|BUQUE|ADESIVO|REMOVEDOR|NASAL|FACIAL|ESMALTE|BATOM|MASCARA|ROSCA|ROCAMBOLE|CHURROS?|BOLO|BALA|BISC\w*|CHICLETE|BOVIN\w*|BOI|SUIN\w*|OSSO|CARNE|CHA|VELHO|MEIAS?|SAPATO)\b/,
    'Mostarda': /\b(FOLHAS?|MACOS?|MC|CRESPA|LISA)\b/,
    'Azeitona': /\b(CAMISA|CAMISETA|BLUSA|VESTIDO|CALCA|COR|ESMALTE|TINTA)\b/,
    'Lanches': /^(?:HOT\s+)?DOGS?\b.*\b(?:ADULTOS?|FILHOTES?|EXCELLENCE|MENU|SHOW|STAR|CLEAN|CARE|SHAMPOO|BIFINHO|SACHE|RACAO|RACA|PORTE|SENIOR|LIGHT|\d+(?:[.,]\d+)?\s*KG)\b|\b(P|PARA|PRA)\s+(LANCHES?|SALGADOS?|CACHORRO|HOT|DOG|ESPETINHOS?)\b|\b(BAMBU|MADEIRA|PALITOS?|CARVAO|CHOW|RACAO|LANCHEIRAS?|XICARAS?|TERMIC\w*|SHOP|PET|PETS|CAES|CAO|GATOS?|COLEIRA|BRINQUEDO|PETISCOS?)\b/,
    'Bolo': /\b(MISTURA|BOLEIRA|CONFEITOS?|CONFEITEIRO)\b/,
    'Iogurte': /^(PAPINHAS?|MUCILON|NESTON|CEREAL|MINGAU|MOLHOS?|SUPLEMENTO|WHEY)\b|^(?!.*\bIOG).*\b(VIGOR|NESTLE)\b.*\b(CHOC\w*|QUEIJO|REQUEIJ\w*|MANTEIGA|CREME|LEITE|BISC\w*|WAFER|SORVETES?|NESCAU|NINHO|MOCA|CAFE|CEREAL|BARRA|CALDA|ACHOC\w*)\b/, 'Refresco': /^(WHEY|SUPLEMENTO|COLGATE|CREME|GEL|ENXAGUANTE|DESOD\w*|SAB\w*)\b/,
    /* v95: marca "3 Corações" (café) não é coração; comida de pet, sopa, macarrão instantâneo, papinha e molho não são o frango nem a carne */
    'Miúdos': /^(?!.*\bFRANGO\b).*\b(3|TRES)\s+CORACOES\b|\bDESIDRAT\w*|\b(CAES|CAO|CACHORROS?|GATOS?|GATINHOS?|FILHOTES?|PETS?)\b/,
    'Frangos e aves': /\b(DOG|CAT|CAES|CAO|GATOS?|CACHORROS?|PETS?|RACAO|SACHES?|PETISCOS?|BIFINHOS?|OSSINHOS?|KELDOG|DREAMIES|GOLDEN|PREMIER|MAGNUS|QUATREE|WHISKAS|PEDIGREE|FRISKIES|SOPAO|NOODLES|NISSIN|MIOJO|LAMEN|PAPINHA|CHESTERFIELD)\b|\bCREME\s+DE\s+(GALINHA|FRANGO)\b|\bMOLHO\s+(P|PARA|DE|PRA)\s+(FRANGO|GALINHA)\b|\bCOXA\s+CREME\b/,
    'Carne bovina': /\b(MATA\s+CUPIM|JIMO|CUPINICIDA|INSETICIDA|BORRACHA|BRINQUEDO|DOG|CAT|CAES|CAO|GATOS?|CACHORROS?|PETS?|RACAO|BIFINHOS?|OSSINHOS?|KELDOG|PETISCOS?|AQUARIOS?|ORNAMENT\w*|SOJA|VEGETAL|VEGANA?)\b|^(MOLHO|EXTRATO|CALDO|TEMPERO|PAPINHAS?)\b|\bPALETAS?\s+(MEX\w*|MORANGO|LIMAO|NINHO|NUTELLA|CHOC\w*|COCO|MARACUJA|ACAI|UVA|BRIGADEIRO|DOCE\s+DE\s+LEITE|PISTACHE|CREME|FRUTAS?|ABACAXI|MANGA|KIWI|GOIABA|OREO|KIT\s*KAT|PRESTIGIO|PACOCA|AMENDOIM|BAUNILHA|FLOCOS|CEREJA|TAPIOCA|SORVETE)\b/,
    /* produto de pet não é o de gente; sabonete líquido de marca de sabonete não é sabão de roupa; parafuso e luva de obra */
    'Shampoo': /\b(PET|PETS|CAES|CAO|GATOS?|CACHORROS?)\b/,
    'Sabonete': /\b(PET|PETS|CAES|CAO|GATOS?|CACHORROS?)\b/,
    'Condicionador': /\b(PET|PETS|CAES|CAO|GATOS?|CACHORROS?)\b/,
    'Sabão líquido': /\b(SABAO|SAB)\s+LIQ\w*\s+(PROTEX|DOVE|LUX|PALMOLIVE|NIVEA|GRANADO|PHEBO|LIFEBUOY|FRANCIS|ALBANY|REXONA|JOHNSONS?|EVEN|NAPOLLO|DERMACYD|POSSEIDON|SENADOR|MONANGE|TRIEX|CARINHO|INTIMO|ESFOLIANTE|HIDRAT\w*)\b/,
    'Macarrão': /\bPARAFUSOS?\b.*\b(\d+\s*MM|MM|PHILIPS|SEXTAVADO|FENDA|MADEIRA|BUCHA|ACO|INOX|ZINCAD\w*|CHIPBOARD|ROSCA|POL)\b/,
    'Luva': /\b(SOLDAVEL|ROSCA|ESGOTO|CORRER|REDUCAO|\d+\s*MM)\b|\bPVC\s+\d/,
    'Coco': /^(ROSCAS?|SAB|SABAO|SABONETES?|CUCAS?|FARINHAS?)\b|\bDOCE\s+(DE\s+)?COCO\b|\b(COCADAS?|BEIJINHOS?|QUEIJADINHAS?|BALAS?|BOLOS?|BISC\w*|SORVETES?|PICOLES?|BARRAS?)\b/,
    /* v95: água oxigenada, destilada e de cheiro não são água mineral; carne de soja e molho/caldo de carne não são carne; fralda e bombom de carne
       não são a fralda de bebê nem o chocolate; batata, tomate, alho e cebola já preparados não são o hortifrúti fresco */
    'Água mineral': /\bAGUA\s+(TONICA|OXIGENADA|DESTILADA|RAZ|BORICADA|DE\s+CHEIRO|DE\s+COLONIA|MICELAR|TERMAL|DE\s+ROSAS|INGLESA)\b/,
    'Queijo': /^MOLHOS?\b/,
    'Fralda': /\b(BOV\w*|BOI|RESF\w*|CONG\w*)\b|^(?!.*\b(PAMPERS|HUGGIES|BABYSEC|POM\s*POM|MONICA|PERSONAL|CREMER|BIGFRAL|TENA|PLENITUD|GERIATR\w*|INFANTIL|ADULTO|DESCART\w*|NOTURNA|PANTS|PANO|RN|P|M|G|GG|XG|XXG|EG|C\s*\d+|\d+\s*(UN|UNID))\b).*\bKG\b/,
    'Chocolate': /\bBOMBOM\s+(DE\s+)?(ALCATRA|BOV\w*|PICANHA|CARNE)\b/,
    'Batata': /\b(PRE\s*FRITAS?|CONG\w*|PALHA|CHIPS|MC\s*CAIN|SMILES|RUFFLES|PRINGLES|LAYS)\b/,
    'Maçã': /\bMACA\s+DO\s+AMOR\b/, 'Pepino': /\b(CONSERVA|PICLES|VIDRO)\b/, 'Pimenta': /\b(CONSERVA|VIDRO)\b/, 'Refrigerante': /^ACAI\b/, 'Ervilha': /\b(TORTA|FRESCA|BDJ|BANDEJA)\b/, 'Arroz': /\bARROZ\s+DOCE\b|^FARINHAS?\b|^FLOCOS?\b/, 'Aveia': /^FARINHAS?\b/, 'Pão': /\bPAO\s+DE\s+MEL\b/, 'Atum': /^TORTAS?\b/,
    'Tomate': /\b(PELADOS?|SECOS?|EXTRATO|MOLHO|PASSATA|LATA|POLPA|PURE|CATCHUP|KETCHUP)\b/,
    'Alho': /\b(PASTA|FRITO|GRANULADO|DESIDRAT\w*|PO|TRITURADO|SAL)\b/,
    'Cebola': /\b(FRITA|DESIDRAT\w*|PO|CREME|SOPA|CHIPS|ANEIS|EMPANAD\w*)\b/,
    /* v95: rosca, pão e bolo de leite são da padaria; biscoito de bicho é do pet */
    'Leite': /^(ROSCAS?|PAO|PAES|BROAS?|BOLOS?|SONHOS?|CUCAS?|BISNAG\w*|HIDRAT\w*|LOCAO|CREME\s+(HIDRAT\w*|CORPORAL))\b|\bLEITE\s+(DE\s+)?(ROSAS|COLONIA|MAGNESIA)\b/,
    'Bebida vegetal': /^(HIDRAT\w*|LOCAO|CREME|SHAMPOOS?|COND\w*|SAB\w*)\b/,
    'Óleo': /\b(MOTOR|JOHNSONS?|BABY|CORPORAL|MINERAL|PEROBA|CAPILAR|CABELOS?|BRONZEADOR|LUBRIF\w*|\d+W\d+|SINGER|MAQUINA|DIESEL|2T|4T|REPARADOR|BIFASICO)\b/,
    'Sal': /\bSAL\s+(DE\s+)?(FRUTAS?|AMARGO|BANHO)\b|\bENO\b/,
    'Biscoito': /\b(CAES|CAO|CACHORROS?|GATOS?|GATINHOS?|FILHOTES?|PETS?|DOG|CAT)\b/,
    /* v95: feijoada pronta não é feijão; chá gelado é bebida; fruta em calda, uva passa e doce de fruta não são a fruta */
    'Feijão': /^(?!.*\bFEIJAO\b).*\bFEIJOADA\b/,
    'Chá': /\bCHA\s+(GELADO|PRONTO)\b/,
    'Abacaxi': /\b(CALDA|DESIDRAT\w*|CRISTALIZ\w*)\b/,
    'Goiaba': /\bCALDA\b|\bDOCE\s+(DE\s+)?GOIABA/,
    'Uva': /\bUVAS?\s+PASSAS?\b|\bCALDA\b/,
    'Banana': /\bDOCE\s+(DE\s+)?BANANA|\bBANANADA|^CUCAS?\b|\bBANANAS?\s+PASSAS?\b|\bBANANAS?\s+CHIPS\b/,
    'Abóbora': /\bDOCE\s+(DE\s+)?ABOBORA/,
    'Desodorante': /\b(AMB\w*|SANIT\w*|PEDRA|VASO|PISO|CARRO)\b/,
    'Absorvente': /\b(PET|PETS|TAPETE|PAPEL|TOALHA|PANO)\b/,
    'Manteiga': /\b(AMENDOIM|CACAU|KARITE)\b|^PAPEL\b/,
    'Pipoca': /\b(SACO|SAQUINHOS?|PANELA|PIPOQUEIRA|BALDE|EMBALAGE\w*)\b/,
    'Paçoca e pé de moleque': /\b(CARNE|CHARQUE|SOL)\b/,
    'Castanhas e nozes': /\b(BEBIDA|LEITE|OLEO|SABONETE|SAB|HIDRATANTE|HIDRAT\w*|SHAMPOO|SHAMP|CONDICIONADOR|COND|LOCAO|CREME|TINTURA|MASCARA)\b|\d\s*ML\b/,
    'Molhos prontos': /\b(RUFFLES|DORITOS|CHIPS|BATATA|BATATAS|SALGADINHO|ELMA|PRINGLES|LAYS|CEBOLITOS|FANDANGOS|AMENDOIM|PIPOCA|TORCIDA|SNACKS?)\b/
  };
  /* v95: a fruta só é a fruta quando abre o nome (depois de FLV, bandeja, caixa, quilo…); depois de outra palavra é o sabor ("DANONINHO MORANGO",
     "TANG UVA", "TORTA LIMAO"): a fruta não ganha, e o nome vai para outra regra ou fica com o próprio nome */
  var FRUTA_SABOR = { 'Banana': 1, 'Maçã': 1, 'Laranja': 1, 'Limão': 1, 'Mamão': 1, 'Abacaxi': 1, 'Melancia': 1, 'Melão': 1, 'Uva': 1, 'Pera': 1, 'Manga': 1, 'Goiaba': 1,
    'Abacate': 1, 'Morango': 1, 'Maracujá': 1, 'Tangerina': 1, 'Coco': 1, 'Kiwi': 1, 'Pêssego': 1, 'Ameixa': 1, 'Caqui': 1, 'Nectarina': 1 };
  var ANTES_DA_FRUTA = /^((FLV|HORT\w*|HF|ORG\w*|BDJ|BANDEJA|BAND|CX|CAIXA|PCT|PACOTE|SACO|SC|PENCA|CACHO|MACO|DZ|DUZIA|UN|UNID|KG|\d+\w*|FRUTAS?|MINI|BABY|FRESCO|FRESCA|IN\s+NATURA|UMA?|DUAS|DOIS|TRES|F\s+L\s+V|FRUT|FR|GRANEL|BJ|BJA|CUMBUCA|EMB|REDE|RD|IMP|IMPORTAD[AO]S?|NAC|NACIONAL|PROMO\w*|OFERTA|DE|DA|DO)\s+)+$/;
  var VARIEDADE = /^(BANANAS?\s+(PRATA|NANICA|DA\s+TERRA|MACA|OURO|CATURRA)|MACA\s+(GALA|FUJI|ARGENTINA|PINK)|LARANJA\s+(PERA|LIMA|BAHIA|SELETA|NATAL)|LIMAO\s+(TAHITI|TAITI|GALEGO|CRAVO)|MAMAO\s+(FORMOSA|PAPAYA|PAPAIA|HAVAI)|UVAS?\s+(ITALIA|RUBI|NIAGARA|THOMPSON|VITORIA|RED\s+GLOBE|CRIMSON|BENITAKA|S\s+SEMENTE|SEM\s+SEMENTE)|PERAS?\s+(WILLIAMS|PORTUGUESA|DANJOU|ARGENTINA|PACKHAM)|MANGAS?\s+(TOMMY|PALMER|ESPADA|HADEN|KENT)|ABACAXI\s+(PEROLA|HAVAI)|MELAO\s+(AMARELO|CANTALOUPE|ORANGE|REI|ESPANHOL|GALIA)|TANGERINA\s+(PONKAN|MURCOTE?)|GOIABA\s+(VERMELHA|BRANCA)|MARACUJA\s+(AZEDO|DOCE)|MORANGO\s+ORG\w*)\b/;
  var NAO_FRUTA_INI = /^(MOLHOS?|ESSENCIA|VELAS?|ESMALTES?|AROMA\w*|CREME|LOCAO|PERFUME|COLONIA|GEL|SPRAY|HIDRAT\w*|SUPLEMENTO|WHEY|VITAMINA|CAIPIRINHA|DRINK|COQUETEL|BATIDA|GELADINHO|SACOLE|PROTETOR|BRILHO|BATOM)\b/;
  function frutaMesmo(nr, i) { return !NAO_FRUTA_INI.test(nr) && !secaoSobra(nr) && !/\b(CRISTALIZ\w*|DESIDRAT\w*|LIOFILIZ\w*|CASCAS?|SEC[AO]S?|PASSAS?|CALDA|PO)\b/.test(nr) && (VARIEDADE.test(nr.slice(i)) || /\bKG$/.test(nr) || /^(MEI[AO]|METADE|FATIAS?|PEDACOS?|BANDA|POTE)\s+(DE\s+)?(MELANCIA|MELAO|MAMAO|ABACAXI|COCO|ABACATE|JACA)\b/.test(nr)); }
  function regraDe(nr) {
    var melhor = null, pos = Infinity;
    for (var i = 0; i < REGRAS.length; i++) { if (NAO_E[REGRAS[i][0]] && NAO_E[REGRAS[i][0]].test(nr)) continue; var m = REGRAS[i][1].exec(nr);
      if (m && m.index > 0 && FRUTA_SABOR[REGRAS[i][0]] && !ANTES_DA_FRUTA.test(nr.slice(0, m.index)) && !frutaMesmo(nr, m.index)) m = null;
      if (m && m.index < pos) { pos = m.index; melhor = REGRAS[i][0]; } }
    return { melhor: melhor, pos: pos };
  }
  /* apelidos: correções do usuário, { 'NOME NORMALIZADO DO ITEM': 'Produto' }. Valem antes da lista. */
  var memPad = {};
  function padronizar(nome, apelidos) {
    /* com correção do usuário para o nome, calcula sempre (a correção pode ter mudado); sem ela, o resultado só depende do nome e fica guardado */
    if (apelidos && apelidos[normalizar(nome)]) return padronizar0(nome, apelidos);
    var kp = String(nome), r = Object.prototype.hasOwnProperty.call(memPad, kp) ? memPad[kp] : (memPad[kp] = padronizar0(nome, null));
    /* cópia: quem usa o resultado pode mexer nele sem estragar o guardado */
    var o = {}; for (var c in r) o[c] = r[c]; if (r.tamanho) o.tamanho = { valor: r.tamanho.valor, base: r.tamanho.base }; return o;
  }
  function padronizar0(nome, apelidos) {
    var n = normalizar(nome), tam = tamanho(nome);
    if (apelidos && apelidos[n]) { var pa = nomeAtual(String(apelidos[n]), n); return { produto: pa, conhecido: true, confirmado: true, certeza: 'alta', tamanho: capacidade(n, pa, tam, !!regraDe(semComida(n)).melhor) }; }
    /* "SEM ACUCAR", "ZERO ALCOOL", "SEM SAL" dizem o que o produto não tem: saem antes de procurar (a bananinha sem açúcar não é açúcar, a cerveja zero álcool não é álcool) */
    var nr = semComida(n);
    /* o nome começa por um utensílio ("JARRA SUCO", "PANELA ARROZ"): o resto diz para que serve, não é o produto */
    var rg = SO_UTENSILIO_INI.test(nr) || MULTIUSO_NAO_LIMPA.test(nr) ? { melhor: null, pos: Infinity } : regraDe(nr), melhor = rg.melhor, pos = rg.pos;
    if (melhor && pos > 0 && !PREPARO_DE[melhor] && melhor !== 'Pratos prontos' && melhor !== 'Lanches' && PRATO_INI.test(nr)) { melhor = null; pos = Infinity; }
    /* carne: o animal escrito em qualquer parte do nome decide ("BISTECA BOVINA", "CARNE MOIDA DE PORCO", "PICANHA RESFRIADA SUINA") */
    if (melhor && CARNES[melhor]) { for (var j = 0; j < ESPECIE.length; j++) if (ESPECIE[j][1].test(n)) { melhor = ESPECIE[j][0]; break; } }
    if (melhor === 'Miúdos') melhor = miudosDe(n);
    /* carne já preparada (lanchonete, restaurante, rotisseria: "FRANGO NA CHAPA", "BIFE A PARMEGIANA") é prato pronto, não a carne crua do mercado */
    /* miúdo escrito depois do animal ("FRANGO MOELA", "FGO CORACAO") é miúdo */
    if (melhor && SO_ANIMAL[melhor] && ANIMAL_MIUDO.test(nr)) melhor = miudosDe(n);
    /* "P/ STROGONOFF", "PARA KIBE": a carne crua para o prato, não o prato pronto */
    if (melhor && PREPARO_DE[melhor] && PREPARADO.test(n.replace(/\b(P|PARA|PRA)\s+(O\s+|A\s+)?\w+/g, ' ').replace(/\b(DE\s+)?SOPA\b/g, ' '))) melhor = 'Pratos prontos';
    /* certeza alta só quando a palavra do produto abre o nome; no meio do nome ("CAFE COM LEITE", "UHT LEITE") vale conferir */
    if (melhor) return { produto: melhor, conhecido: true, certeza: pos === 0 ? 'alta' : 'media', tamanho: capacidade(n, melhor, tam, true) };
    tam = capacidade(n, '', tam, false);
    /* fora da lista: o próprio nome, sem números nem tamanho, para ao menos juntar grafias iguais */
    return { produto: nomeProprio(n, nome), conhecido: false, certeza: 'baixa', tamanho: tam };
  }
  /* o nome do item como produto próprio, sem números, tamanho nem marca de embalagem ("BISNAGUINHA PAO 300G" -> "Bisnaguinha pao") */
  function nomeProprio(n, original) {
    /* com o nome original, mantém os acentos ("Paçoca", não "Pacoca"), se o resultado for o mesmo sem eles */
    if (original != null) { var a = limpaProprio(String(original).toUpperCase().replace(/[^0-9A-ZÀ-Ý]+/g, ' ').trim()), b = limpaProprio(n);
      if (a && normalizar(a) === normalizar(b)) return a.charAt(0) + a.slice(1).toLowerCase(); }
    var r = limpaProprio(n);
    return r.charAt(0) + r.slice(1).toLowerCase();
  }
  function limpaProprio(n) {
    /* "2KG DE MANDIOCA" -> "Mandioca": o número, a medida e o "de" que sobra no começo saem (antes ficava "De mandioca", separado de "Mandioca") */
    var resto = n.replace(/\b(A|AO|POR|O)\s+(KG|QUILOS?)\b/g, ' ').replace(/\bC\s+\d{1,3}\b/g, ' ').replace(/\b\d+(\s+\d+)?(\s*X\s*\d+)?\s*(KG|GR|G|LTS|LT|L|ML|UN|UND|UNID)?\b(?!\s*CORA(COES|ÇÕES)\b)/g, ' ').replace(/\b(KG|UN|UND|UNID|PCT|CX|BDJ|BANDEJA|PACOTE|MACO|QUILOS?|GRAMAS?|LITROS?)\b/g, ' ')
      .replace(/\s+/g, ' ').trim().replace(/^((DE|DA|DO|DAS|DOS|COM|C|P|PARA|E)\s+)+/, '').replace(/(\s+(DE|DA|DO|DAS|DOS|COM|C|P|PARA|E))+$/, '').trim() || n;
    return resto;
  }

  /* Itens em que vale perguntar ao usuário "é o mesmo produto?". Não pergunta o que ele já confirmou (apelidos)
     nem o que a lista reconhece com certeza. produtosDoUsuario: nomes de produto que já existem no histórico dele.
     -> [{ nome, produto, motivo:'incerto'|'parecido', sugestoes:[...] }]  (uma pergunta por grafia, não por item) */
  function conferir(itens, apelidos, produtosDoUsuario) {
    var vistos = {}, out = [], conhecidos = (produtosDoUsuario || []).filter(Boolean);
    (itens || []).forEach(function (it) {
      if (!it || !it.nome || it.produto) return;
      var n = normalizar(it.nome); if (vistos[n]) return; vistos[n] = true;
      var pd = padronizar(it.nome, apelidos); if (pd.confirmado || pd.certeza === 'alta') return;
      /* outro: a resposta para "É outro produto", já calculada (o próprio nome do item, fora da lista) */
      if (pd.certeza === 'media') { out.push({ nome: it.nome, produto: pd.produto, motivo: 'incerto', sugestoes: [pd.produto], outro: nomeProprio(n, it.nome) }); return; }
      /* fora da lista: só pergunta se parecer com um produto que o usuário já tem (mesma palavra de 4 letras ou mais) */
      var palavras = n.split(' ').filter(function (w) { return w.length >= 4 && !/^\d/.test(w); });
      var sug = conhecidos.filter(function (c) { var cn = normalizar(c).split(' '); return normalizar(c) !== normalizar(pd.produto) && palavras.some(function (w) { return cn.indexOf(w) >= 0; }); });
      if (sug.length) out.push({ nome: it.nome, produto: pd.produto, motivo: 'parecido', sugestoes: sug.slice(0, 3), outro: pd.produto });
    });
    return out;
  }

  /* ---------- comparativo ---------- */
  /* compras: [{data:'2026-12-21', loja:'Caíque', itens:[...]}]
     O preço é sempre levado a uma base comum: por kg, por litro ou por unidade. Assim leite de 1 L e de 2 L se comparam. */
  /* ajustes do usuário: { apelidos:{'NOME NORMALIZADO':'Produto'}, padroes:{'PRODUTO NORMALIZADO':{valor:30,base:'un'}} }.
     Por compatibilidade, um mapa simples de apelidos também é aceito. */
  function lerAjustes(a) {
    if (a && (typeof a.apelidos === 'object' || typeof a.padroes === 'object')) return { apelidos: a.apelidos || null, padroes: a.padroes || null };
    return { apelidos: a || null, padroes: null };
  }
  /* ---- uma regra só para medir cada item, usada em todas as estatísticas ----
     1. vendido a peso ou volume na nota (UN: KG, L...): vale a quantidade da nota;
     2. tamanho escrito no nome ("5KG", "1L", "C/30"): quantidade x tamanho;
     3. tamanho padrão definido em Ajustes para o produto;
     4. tamanho habitual: o que esse produto mais teve nas outras compras (marcado como presumido);
     5. nada disso: conta por unidade. Se o produto costuma ser medido em quilo ou litro, o item fica "sem medida":
        entra no gasto, mas fora das comparações de preço. */
  /* v100: compra de farmácia conta por unidade: o "60ML" ou "20G" do nome do remédio é o conteúdo do frasco, não uma medida para comparar
     preço por litro ou quilo (um xarope de 60 ml não custa "R$ 500 o litro"). Quantidade de unidades no nome ("FRALDA C/30") continua valendo */
  function ehFarmacia(c) { return /\b(FARMACIAS?|DROGARIAS?|REMEDIOS?|MEDICAMENTOS?)\b/.test(normalizar(typeof c === 'string' ? c : (c && c.ref && c.ref.categoria) || '')); }
  /* v100: bandeja não tem quantidade certa (cada vez vem um tanto): sem a quantidade no nome ou no item, não presume a das outras compras */
  function ehBandeja(it) { return unidade(it.un) === 'BDJ' || /\b(BANDEJA|BANDEJAS|BDJ|BJ)\b/.test(normalizar(it.nome)); }
  /* v101: conteúdo do item que conta por unidade (remédio de farmácia, item com o tamanho no nome que entrou como unidade): só informativo,
     para a tela mostrar o preço do ml, do litro, do grama ou do quilo ao lado do preço da unidade. Não entra em soma, média nem comparação.
     Fica de fora o que tem o tamanho como capacidade (saco de lixo de 50 L, balde de 10 L) -> { base:'kg'|'L', qtd } ou null */
  var CONT_FORA = /^(MAMADEIRAS?|SERINGAS?|NEBULIZADOR\w*|INALADOR\w*|UMIDIFICADOR\w*|BOLSAS?|MOCHILAS?|COPOS?|GARRAFAS?|SQUEEZE|AGULHAS?|COLETOR\w*|BOMBAS?|ASPIRADOR\w*|FRALDAS?|ABSORVENTES?|LUVAS?|MASCARAS?|TERMOMETRO\w*|CHUPETAS?|BICOS?)\b/;
  /* o nome já diz quantas embalagens vêm ("C/12", "12X200ML", "CX 12", "6UN"): o "quantas vêm" do item não multiplica de novo */
  function nomeTemMultiplo(nome) { return /\d\s*X\s*\d|\bC\s*\/\s*\d|\b(CX|FD|FARDO|PCT|PACK)\s*(C\s*\/?\s*|COM\s+)?\d|\b\d{1,3}\s*(UN|UND|UNID|UNIDADES)\b/.test(String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()); }
  function conteudoDe(it, produto) {
    var t = tamanho(it.nome), n = normalizar(it.nome);
    if (!t || t.base === 'un' || POR_UNIDADE[produto] || CAPACIDADE.test(n) || SO_UTENSILIO.test(n) || CONT_FORA.test(n)) return null;
    /* comprimido e cápsula: o "1G" é a dose de cada um, não o conteúdo da caixa */
    if (t.base === 'kg' && (unidadesDoNome(n) || /(?:\b|\d)(CPR|CPRS|COMP|COMPRIMIDOS?|CAPS?|CAPSULAS?|DRG|DRAGEAS?)\b/.test(n))) return null;
    var por = Number(it.porEmb) > 1 && !nomeTemMultiplo(it.nome) ? Number(it.porEmb) : 1;
    var q = (it.qtd > 0 ? it.qtd : 1) * por * t.valor;
    return q > 0 ? { base: t.base, qtd: Math.round(q * 10000) / 10000 } : null;
  }
  function medidaDe(it, pd, padroes, produto, far) {
    if (far) {
      /* farmácia: por unidade, sem hábito de outras categorias nem tamanho padrão. Só o que a nota vendeu mesmo a peso ou volume (KG, G, ML, L) segue a regra geral.
         As unidades vêm do nome ("C/10", "24UN"), do "quantas vêm" ou da dúzia; "LT" é lata. origem 'far': tem medida, não ensina hábito */
      var uf = unidade(it.un), qf = it.qtd > 0 ? it.qtd : 1, rawLt = /^LT$/i.test(String(it.un || '').trim());
      if (!(uf === 'KG' || uf === 'G' || uf === 'ML' || (uf === 'L' && !rawLt))) {
        var cf = pd.tamanho && pd.tamanho.base === 'un' ? pd.tamanho : unidadesDoNome(normalizar(it.nome)), pf = Number(it.porEmb) > 1 ? Number(it.porEmb) : 0;
        var vezes = cf ? cf.valor : pf ? pf : uf === 'DZ' ? 12 : 1;
        if (uf === 'BDJ' && !cf && !pf) return { base: 'un', emBase: qf, emb: qf, origem: null };
        return { base: 'un', emBase: qf * vezes, emb: qf, origem: 'far' };
      }
    }
    var qtd = it.qtd > 0 ? it.qtd : 1, un = unidade(it.un), porEmb = Number(it.porEmb) > 1 ? Number(it.porEmb) : 0;
    if (un === 'KG') return { base: 'kg', emBase: qtd, emb: 0, origem: 'peso' };
    if (un === 'G') return { base: 'kg', emBase: qtd / 1000, emb: 0, origem: 'peso' };
    /* "LT" também é lata: com o tamanho no nome ("CERVEJA 350ML", 12 LT) e quantidade inteira, vale o tamanho do nome, como embalagem */
    var lata = un === 'L' && /^LT$/i.test(String(it.un || '').trim()) && pd.tamanho && Math.abs(qtd - Math.round(qtd)) < 1e-9;
    if (un === 'L' && !lata) return { base: 'L', emBase: qtd, emb: 0, origem: 'peso' };
    if (un === 'ML') return { base: 'L', emBase: qtd / 1000, emb: 0, origem: 'peso' };
    /* v98: metro (tecido, fio, mangueira) é medida própria; dúzia são 12 unidades; pacote, caixa ou fardo com "quantas vêm dentro"
       (dito pela pessoa no item) multiplica, pelo tamanho do nome quando ele é de peso ou volume ("CERVEJA 350ML", fardo com 12).
       origem 'emb': conta com medida, mas não ensina tamanho habitual ao produto */
    /* no hortifrúti "M" é maço ou molho (couve, cheiro-verde), não metro: conta como unidade */
    if (un === 'M' && secaoDe(produto) !== 'Hortifrúti') return { base: 'm', emBase: qtd, emb: 0, origem: 'peso' };
    if (un === 'M2' || un === 'M3') return { base: 'un', emBase: qtd, emb: qtd, origem: 'emb' };
    /* combustível marcado como unidade com mais de 1 (nota que escreveu "UN", ou "gasolina 30 x 5,89"): a quantidade são os litros.
       Com quantidade 1 ("gasolina 200", só o valor) não há litros: segue a regra geral. Tamanho no nome ("GASOLINA 30L", "ETANOL 70% 500ML",
       aditivo, álcool em gel) também segue a regra geral */
    if (un === 'UN' && qtd !== 1 && !pd.tamanho && /^(GASOLINA|ETANOL|DIESEL|GNV)\b(?!.*(\d\s*%|\bADITIV|\bGEL\b|\bEDT\b|\bPERFUME))/.test(normalizar(it.nome))) return { base: 'L', emBase: qtd, emb: 0, origem: 'peso' };
    /* dúzia: 12 unidades, a não ser que o nome já diga quantas vêm ("OVOS C/30", "OVOS 2 DUZIAS") */
    if (un === 'DZ' && !(pd.tamanho && pd.tamanho.base === 'un')) return { base: 'un', emBase: qtd * 12, emb: qtd, origem: 'emb' };
    /* "quantas vêm em cada": se o nome já traz a quantidade de embalagens com peso ou volume ("LEITE 1L C/12", "12X1L"), vale o nome (não multiplica de novo);
       se o nome traz unidades ("PAPEL C/12", fardo com 4), multiplica as duas */
    /* bandeja: o peso ou a quantidade escritos no nome são da bandeja inteira ("TOMATE 500G", "OVOS C/30"): o "quantas vêm" não multiplica */
    if (un === 'BDJ' && pd.tamanho) porEmb = 0;
    if (porEmb && pd.tamanho && pd.tamanho.base === 'un') return { base: 'un', emBase: qtd * porEmb * pd.tamanho.valor, emb: qtd * porEmb, origem: 'emb' };
    if (porEmb && !(pd.tamanho && nomeTemMultiplo(it.nome)))
      return pd.tamanho ? { base: pd.tamanho.base, emBase: qtd * porEmb * pd.tamanho.valor, emb: qtd * porEmb, origem: 'emb' } : { base: 'un', emBase: qtd * porEmb, emb: qtd, origem: 'emb' };
    /* peso ou volume escrito no COMEÇO do nome ("2kg de mandioca", "1,5 kg carne", "500g presunto") é quanto foi comprado, não o tamanho de uma
       embalagem: com a quantidade 1, ou repetindo o mesmo número ("2kg de mandioca" com 2 x R$ 7), conta uma vez só — antes dava 4 kg.
       Com outra quantidade ("1kg de feijão", 3 pacotes) multiplica, como embalagem */
    var ini = pd.tamanho && pd.tamanho.base !== 'un' ? /^\s*(\d+(?:[.,]\d+)?)\s*(KG|KILOS?|QUILOS?|GRAMAS?|GRS?|G|LITROS?|LTS|LT|L|ML)\b/i.exec(String(it.nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')) : null;
    if (ini && (qtd === 1 || Math.abs(qtd - Number(ini[1].replace(',', '.'))) < 1e-9)) return { base: pd.tamanho.base, emBase: pd.tamanho.valor, emb: 0, origem: 'peso' };
    var pad = padroes[normalizar(produto)] || padroes[chave(produto)] || (ANTIGO_DE[produto] && padroes[ANTIGO_DE[produto]]) || (NOVO_V91[produto] && padroes[normalizar(nomeProprio(normalizar(it.nome)))]);
    /* quantidade quebrada em unidade ("QUEIJO MUSSARELA 0,352 UN") é o peso da balança, não 0,352 embalagem: conta na medida do tamanho do nome
       ou do padrão; sem eles, em quilo, como o item digitado (fracao: a medida pode virar litro pelo hábito do produto) */
    if (Math.abs(qtd - Math.round(qtd)) > 1e-9 && !(pd.tamanho && pd.tamanho.base === 'un')) {
      var bp = pd.tamanho ? pd.tamanho.base : pad && pad.valor > 0 && /^(kg|L)$/.test(pad.base) ? pad.base : null;
      /* deduzido: o peso saiu de uma suposição (a nota dizia unidade); fica marcado no cartão e não ensina hábito */
      return bp ? { base: bp, emBase: qtd, emb: 0, origem: 'peso', deduzido: true } : { base: 'kg', emBase: qtd, emb: 0, origem: 'peso', fracao: true, deduzido: true };
    }
    if (pd.tamanho) return { base: pd.tamanho.base, emBase: qtd * pd.tamanho.valor, emb: qtd, origem: 'nome', tam: pd.tamanho };
    if (pad && pad.valor > 0 && /^(un|kg|L|m)$/.test(pad.base)) return { base: pad.base, emBase: qtd * pad.valor, emb: qtd, origem: 'padrao' };
    return { base: 'un', emBase: qtd, emb: qtd, origem: null };
  }
  /* chave que junta o mesmo produto escrito no singular e no plural ("PAÇOCAS" e "PAÇOCA", "BISNAGUINHAS"/"BISNAGUINHA") */
  function chave(produto) {
    return normalizar(produto).split(' ').map(function (w) { return w.length > 3 && /[AEIOU]S$/.test(w) ? w.slice(0, -1) : w; }).join(' ');
  }
  function produtoDoItem(it, apelidos) { var pd = padronizar(it.nome, apelidos); return { pd: pd, produto: it.produto ? nomeAtual(String(it.produto), normalizar(it.nome)) : pd.produto }; }
  /* v91: comprado num gasto de lanche ou restaurante, o que seria carne, hortifrúti, frios, padaria, mercearia ou prato pronto é lanche ("DOG FRANGO",
     "HAMBURGUER", "BATATA FRITA" da lanchonete não mudam o preço do quilo do frango, da carne e da batata do mercado). Bebida e doce continuam.
     O produto digitado pela pessoa no item continua valendo */
  /* prato pronto (marmitex, prato feito) continua prato pronto: não muda preço do mercado. A correção confirmada pela pessoa também continua.
     Numa compra de pet, "DOG ..." é do cachorro, não cachorro-quente */
  var VIRA_LANCHE = { 'Carnes e peixes': 1, 'Hortifrúti': 1, 'Frios, laticínios e ovos': 1, 'Padaria': 1, 'Mercearia': 1 };
  var memSG = {};
  function secaoDaCompra(c) { var k = String((c && c.ref && c.ref.categoria) || ''); return Object.prototype.hasOwnProperty.call(memSG, k) ? memSG[k] : (memSG[k] = secaoDoGasto(k)); }
  function noGasto(x, it, c) {
    if (it.produto || x.pd.confirmado || !c) return x.produto;
    var sg = secaoDaCompra(c);
    if (sg === 'Lanches' && VIRA_LANCHE[secaoDe(x.produto)]) return 'Lanches';
    if (sg === 'Pet' && (x.produto === 'Lanches' || secaoDe(x.produto) === 'Carnes e peixes')) return 'Ração e petiscos pet';
    return x.produto;
  }
  function produtoNoGasto(it, apelidos, c) { return noGasto(produtoDoItem(it, apelidos), it, c); }
  /* v91: nos produtos novos que juntam itens de tamanhos muito diferentes (o salgado de 500 g e o DOG, o shoyu de 1 L e o molho inglês),
     o tamanho habitual é de cada item: um item nunca presume o tamanho nem fica "sem medida" pelo outro */
  var HABITO_POR_ITEM = { 'Temperos e especiarias': 1, 'Lanches': 1, 'Castanhas e nozes': 1, 'Molhos prontos': 1, 'Amendoim': 1, 'Bolo': 1, 'Paçoca e pé de moleque': 1, 'Pipoca': 1 };
  function chaveHab(produto, nome) { return HABITO_POR_ITEM[produto] ? chave(produto) + '|' + nomeDoItem(nome) : chave(produto); }
  /* hábitos de cada produto no histórico: { 'PRODUTO': { tam:{valor,base}|null, granel:'kg'|'L'|null } }
     tam = o tamanho de embalagem mais frequente (empate: o mais recente); granel = costuma vir a peso ou volume */
  function habitos(compras, ajustes) {
    var aj = lerAjustes(ajustes), padroes = aj.padroes || {}, cont = {}, out = {};
    (compras || []).forEach(function (c) {
      if (!c) return;
      (c.itens || []).forEach(function (it) {
        if (!it || !it.nome || !(it.total > 0)) return;
        /* o produto como nas contas (a batata frita da lanchonete é lanche: não ensina tamanho à batata do mercado) */
        var x = produtoDoItem(it, aj.apelidos), pr = noGasto(x, it, c), m = medidaDe(it, x.pd, padroes, pr, ehFarmacia(c)), k = chaveHab(pr, it.nome), o = cont[k] || (cont[k] = { tams: {}, granel: {}, nomes: {} });
        if (!HABITO_POR_ITEM[pr]) o.nomes[normalizar(pr)] = 1;
        if (m.origem === 'nome') { var t = m.tam.valor + '|' + m.tam.base, e = o.tams[t] || (o.tams[t] = { n: 0, data: '', tam: m.tam }); e.n++; if ((c.data || '') > e.data) e.data = c.data || ''; }
        else if (m.origem === 'peso' && !m.deduzido) o.granel[m.base] = (o.granel[m.base] || 0) + 1;
        if (m.base !== 'un' && !m.deduzido) o.medido = m.base;
      });
    });
    Object.keys(cont).forEach(function (k) {
      var o = cont[k], melhor = null, bases = {};
      Object.keys(o.tams).forEach(function (t) { var e = o.tams[t]; bases[e.tam.base] = 1; if (!melhor || e.n > melhor.n || (e.n === melhor.n && e.data > melhor.data)) melhor = e; });
      /* em dúvida não presume: o produto já veio em medidas diferentes (unidade e quilo, quilo e litro), e o item sem tamanho pode ser de qualquer uma;
         com maioria clara (3 de cada 4 compras com tamanho numa medida, como o leite de 1 L comprado uma vez em caixa), presume a da maioria */
      if (Object.keys(bases).length > 1) {
        var nb = {}, tot = 0; Object.keys(o.tams).forEach(function (t) { var e = o.tams[t]; nb[e.tam.base] = (nb[e.tam.base] || 0) + e.n; tot += e.n; });
        var bm = Object.keys(nb).sort(function (a, b) { return nb[b] - nb[a]; })[0];
        melhor = null;
        if (nb[bm] / tot >= 0.75) Object.keys(o.tams).forEach(function (t) { var e = o.tams[t]; if (e.tam.base === bm && (!melhor || e.n > melhor.n || (e.n === melhor.n && e.data > melhor.data))) melhor = e; });
      }
      var g = Object.keys(o.granel).sort(function (a, b) { return o.granel[b] - o.granel[a]; })[0] || null;
      out[k] = { tam: melhor ? { valor: melhor.tam.valor, base: melhor.tam.base } : null, granel: g, medido: o.medido || null };
      /* também pelo nome escrito por extenso ("OVOS"), para quem procura assim; as contas daqui usam a chave (singular) */
      Object.keys(o.nomes).forEach(function (nn) { if (!out[nn]) out[nn] = out[k]; });
    });
    return out;
  }
  function indice(compras, ajustes) {
    var aj = lerAjustes(ajustes), apelidos = aj.apelidos, padroes = aj.padroes || {};
    /* os hábitos vêm de todo o histórico quando o app os passa em ajustes.habitos; senão, das próprias compras */
    var hab = (ajustes && typeof ajustes.habitos === 'object' && ajustes.habitos) || habitos(compras, ajustes);
    var mapa = {};
    (compras || []).forEach(function (c, ci) {
      if (!c) return;
      (c.itens || []).forEach(function (it) {
        if (!it || !it.nome || !(it.total > 0)) return;
        var x = produtoDoItem(it, apelidos), produto = noGasto(x, it, c), kh = chaveHab(produto, it.nome), m = fracaoPeloHabito(medidaDe(it, x.pd, padroes, produto, ehFarmacia(c)), hab[kh]), presumido = false, semMedida = false;
        if (!m.origem) { var hb = hab[kh], qtd = it.qtd > 0 ? it.qtd : 1;
          /* bandeja sem a quantidade: sempre sem medida (só o gasto), tenha o produto hábito ou não */
          if (ehBandeja(it)) semMedida = true;
          else if (hb && hb.tam) { m = { base: hb.tam.base, emBase: qtd * hb.tam.valor, emb: qtd }; presumido = true; }
          else if (hb && (hb.granel || hb.medido)) semMedida = true; }
        var k = chave(produto) + '|' + m.base + (semMedida ? '|sem' : '');
        var p = mapa[k] || (mapa[k] = { chave: k, produto: produto, base: m.base, nomes: [], registros: [], semMedida: semMedida, contaNome: {} });
        /* o nome mostrado é o mais usado entre as grafias juntadas (empate: ordem alfabética), igual em qualquer período */
        p.contaNome[produto] = (p.contaNome[produto] || 0) + 1;
        p.produto = Object.keys(p.contaNome).sort(function (a, b) { return p.contaNome[b] - p.contaNome[a] || (a < b ? -1 : a > b ? 1 : 0); })[0];
        if (p.nomes.indexOf(it.nome) < 0) p.nomes.push(it.nome);
        /* v91: item que o app não reconhece pelo nome: guarda o tipo do gasto de cada compra, para a seção (ver secaoDoGasto) */
        if (secaoDe(produto) === 'Outros') { var sg = secaoDaCompra(c); (p.secGasto || (p.secGasto = {}))[sg || ''] = 1; }
        var uNota = Number(it.unit), qNota = Number(it.qtd), unit = Math.round(it.total / m.emBase * 10000) / 10000;
        /* v96: vendido na mesma medida da nota (quilo ou unidade, sem embalagem convertida), sem desconto no item: vale o preço unitário da nota */
        var daNota = uNota > 0 && qNota > 0 && Math.abs(m.emBase - qNota) < 1e-9 && Math.abs(uNota * qNota - it.total) <= 0.011; if (daNota) unit = uNota;
        var r = { data: c.data || '', loja: c.loja || '', nome: it.nome, item: nomeDoItem(it.nome), emb: m.emb, qtd: Math.round(m.emBase * 10000) / 10000, total: it.total, unit: unit };
        if (daNota) r.uNota = true;
        /* v101: conteúdo informativo do item que conta por unidade */
        if (m.base === 'un') { var ct = conteudoDe(it, produto); if (ct) { r.cb = ct.base; r.cq = ct.qtd; } }
        if (presumido) r.presumido = true;
        /* ci: de qual compra veio (o mesmo item em duas linhas da nota é uma compra só).
           pac: o item veio em embalagem de tamanho conhecido (pelo nome, pelo padrão ou presumido), não a peso nem unidade solta */
        if (m.deduzido) r.pesoDed = true;
        r.ci = ci; if ((m.origem === 'nome' || m.origem === 'padrao' || m.origem === 'emb' || presumido) && m.emb > 0) r.pac = true;
        p.registros.push(r);
      });
    });
    return mapa;
  }
  /* para a tela, na hora de digitar um item: como ele vai ser medido -> { base, tam, presumido, semMedida, granel } */
  function comoMede(it, ajustes, cat) {
    var aj = lerAjustes(ajustes), x = produtoDoItem(it, aj.apelidos), hb = ((ajustes && ajustes.habitos) || {})[chaveHab(x.produto, it.nome)] || null, m = fracaoPeloHabito(medidaDe(it, x.pd, aj.padroes || {}, x.produto, ehFarmacia(cat || '')), hb);
    if (m.origem) return { produto: x.produto, base: m.base, presumido: false, semMedida: false };
    if (ehBandeja(it)) return { produto: x.produto, base: 'un', presumido: false, semMedida: true, granel: null };
    if (hb && hb.tam) return { produto: x.produto, base: hb.tam.base, tam: hb.tam, presumido: true, semMedida: false };
    if (hb && (hb.granel || hb.medido)) return { produto: x.produto, base: 'un', presumido: false, semMedida: true, granel: hb.granel || hb.medido };
    return { produto: x.produto, base: 'un', presumido: false, semMedida: false };
  }
  /* v98: para a tela mostrar a conferência de um item ("conta como 1,25 kg a R$ 49,92 o quilo"): a mesma conta das estatísticas */
  function contaComo(it, ajustes, cat) {
    var aj = lerAjustes(ajustes), x = produtoDoItem(it, aj.apelidos), hb = ((ajustes && ajustes.habitos) || {})[chaveHab(x.produto, it.nome)] || null,
      m = fracaoPeloHabito(medidaDe(it, x.pd, aj.padroes || {}, x.produto, ehFarmacia(cat || '')), hb), presumido = false, sem = false, qtd = it.qtd > 0 ? it.qtd : 1;
    if (!m.origem) { if (ehBandeja(it)) sem = true; else if (hb && hb.tam) { m = { base: hb.tam.base, emBase: qtd * hb.tam.valor, emb: qtd }; presumido = true; } else if (hb && (hb.granel || hb.medido)) sem = true; }
    var q = Math.round(m.emBase * 10000) / 10000;
    /* o preço de cada um que veio com o item, quando fecha com o total (R$ 39,90 o quilo, 350 g, R$ 13,97): a frase mostra o preço digitado, não 39,91 */
    var tb = Number(it.unit) > 0 && Number(it.qtd) > 0 && Math.abs(it.unit * it.qtd - it.total) <= 0.006 ? it.unit * it.qtd : it.total;
    return { produto: x.produto, base: m.base, qtd: q, unit: it.total > 0 && q > 0 ? Math.round(tb / q * 100) / 100 : 0, presumido: presumido, conteudo: (function () { if (m.base !== 'un') return null; var ct = conteudoDe(it, x.produto); return ct && it.total > 0 ? { base: ct.base, qtd: ct.qtd, unit: Math.round(it.total / ct.qtd * 100) / 100 } : null; })(), semMedida: sem, granel: sem && hb ? (hb.granel || hb.medido || null) : null, deduzido: !!m.deduzido };
  }
  /* peso deduzido de quantidade quebrada: produto que costuma vir em litro (combustível, leite a granel) fica em litro */
  function fracaoPeloHabito(m, hb) {
    if (!m.fracao || !hb) return m;
    var b = hb.granel || hb.medido || (hb.tam && hb.tam.base !== 'un' ? hb.tam.base : null);
    return b === 'L' ? { base: 'L', emBase: m.emBase, emb: 0, origem: 'peso', fracao: true, deduzido: true } : m;
  }
  function porData(a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; }
  /* em quantas compras diferentes os registros aparecem (registro sem compra conhecida conta sozinho) */
  /* grupos que juntam itens de preço diferente (cortes de carne, frutos do mar): a comparação de preço é entre o mesmo item, não entre picanha e acém */
  /* v91: os produtos que juntam itens de preço muito diferente (o cravo e o orégano, o X-salada e o cafezinho) também comparam item com item */
  var GRUPO_DE_ITENS = { 'Carne bovina': 1, 'Carne suína': 1, 'Frangos e aves': 1, 'Peixes': 1, 'Frutos do mar': 1, 'Miúdos bovinos': 1, 'Miúdos de frango': 1, 'Cordeiro e cabrito': 1,
    'Temperos e especiarias': 1, 'Lanches': 1, 'Castanhas e nozes': 1, 'Molhos prontos': 1, 'Amendoim': 1, 'Bolo': 1, 'Paçoca e pé de moleque': 1, 'Pipoca': 1 };
  /* uma linha por item em cada compra (o mesmo item em duas linhas da nota soma), como no compra a compra: base do menor e do maior preço */
  function porCompraItem(rs) {
    var por = {}, out = [];
    rs.forEach(function (r, i) { var id = (r.ci == null ? 'r' + i : 'c' + r.ci) + '|' + r.item, x = por[id];
      if (!x) { x = por[id] = { data: r.data, loja: r.loja, nome: r.nome, item: r.item, qtd: 0, total: 0, n: 0 }; out.push(x); }
      x.un = !x.n ? (r.uNota ? r.unit : null) : (x.un != null && r.uNota && r.unit === x.un ? x.un : null); x.n++;
      x.qtd += r.qtd; x.total += cent(r.total); });
    /* v96: com o preço da nota em todas as linhas, vale ele (o total arredondado dava um centavo a mais ou a menos) */
    out.forEach(function (x) { x.total = x.total / 100; x.unit = x.un != null ? x.un : x.qtd > 0 ? Math.round(x.total / x.qtd * 10000) / 10000 : 0; delete x.un; delete x.n; });
    return out;
  }
  function ehGrupo(p) { return !!GRUPO_DE_ITENS[p.produto] || Object.keys(p.contaNome || {}).some(function (n) { return !!GRUPO_DE_ITENS[n]; }); }
  function nCompras(rs) { var vistos = {}, n = 0; rs.forEach(function (r) { if (r.ci == null) { n++; return; } if (!vistos[r.ci]) { vistos[r.ci] = 1; n++; } }); return n; }

  /* quanto se gastou por produto, do que mais pesou para o que menos pesou */
  function resumoProdutos(compras, ajustes) {
    var mapa = indice(compras, ajustes);
    return Object.keys(mapa).map(function (k) {
      var p = mapa[k], rs = p.registros.slice().sort(porData);
      var gasto = rs.reduce(function (a, r) { return a + cent(r.total); }, 0) / 100;
      var qtd = Math.round(rs.reduce(function (a, r) { return a + r.qtd; }, 0) * 1000) / 1000;
      var lin = porCompraItem(rs), menor = lin.reduce(function (a, r) { return !a || r.unit < a.unit ? r : a; }, null);
      var maior = lin.reduce(function (a, r) { return !a || r.unit > a.unit ? r : a; }, null);
      var emb = Math.round(rs.reduce(function (a, r) { return a + r.emb; }, 0) * 1000) / 1000;
      /* só o que veio em embalagem de tamanho conhecido, e quanto custou: a média por embalagem não pode somar o que foi a peso */
      var pacs = rs.filter(function (r) { return r.pac; });
      var embPac = Math.round(pacs.reduce(function (a, r) { return a + r.emb; }, 0) * 1000) / 1000, gastoPac = pacs.reduce(function (a, r) { return a + cent(r.total); }, 0) / 100;
      /* embalagens: quantas caixas, cartelas ou pacotes (0 quando o produto é vendido a peso). vezes: em quantas compras apareceu */
      /* v101: conteúdo somado, só quando todas as compras do cartão têm o tamanho no nome e na mesma medida */
      var cbs = {}, cqs = 0, ctodos = rs.length > 0; rs.forEach(function (r) { if (r.cb) { cbs[r.cb] = 1; cqs += r.cq; } else ctodos = false; });
      var o = { chave: k, produto: p.produto, base: p.base, nomes: p.nomes, vezes: nCompras(rs), qtd: qtd, embalagens: emb, embPacotes: embPac, gastoPacotes: gastoPac, gasto: gasto,
        unitMedio: Math.round(gasto / qtd * 100) / 100, ultimo: rs[rs.length - 1], menor: menor, maior: maior };
      /* presumidos: compras em que o tamanho veio do hábito; semMedida: sem peso nem tamanho, fora das comparações */
      if (ctodos && Object.keys(cbs).length === 1 && cqs > 0) o.conteudo = { base: Object.keys(cbs)[0], qtd: Math.round(cqs * 10000) / 10000, unit: Math.round(gasto / cqs * 100) / 100 };
      var pres = nCompras(rs.filter(function (r) { return r.presumido; })); if (pres) o.presumidos = pres;
      /* pesoPresumido: compras em que o peso veio da quantidade quebrada de um item marcado como unidade */
      var pded = nCompras(rs.filter(function (r) { return r.pesoDed; })); if (pded) o.pesoPresumido = pded; if (p.semMedida) o.semMedida = true;
      /* variosItens: o produto junta itens diferentes (cortes, marcas): o menor e o maior preço dizem qual */
      var vi = {}; rs.forEach(function (r) { vi[r.item] = 1; }); if (Object.keys(vi).length > 1) o.variosItens = true;
      /* v91: nos grupos de cortes (carne bovina e suína, miúdos, aves, peixes…), os cortes com o nome, mesmo quando é um só ("Fígado", "Tender"), do maior gasto ao menor */
      if (ehGrupo(p)) { var ct = {}; rs.forEach(function (r) { ct[r.item] = (ct[r.item] || 0) + cent(r.total); });
        o.cortes = Object.keys(ct).sort(function (a, b) { return ct[b] - ct[a] || (a < b ? -1 : 1); }).map(function (k) { return { nome: k, gasto: ct[k] / 100 }; }); }
      /* a seção vem da grafia conhecida que o cartão junta ("Ovo" digitado com "Ovos" da nota é Frios, laticínios e ovos), mesmo quando o nome mostrado é a outra */
      var sNome = Object.keys(p.contaNome).map(secaoDe).filter(function (x) { return x !== 'Outros'; })[0]; if (sNome) o.secaoNome = sNome;
      var soH = ajustes && ajustes.sobras; if (soH && Object.prototype.hasOwnProperty.call(soH, chave(p.produto))) o.sobra = soH[chave(p.produto)];
      var secH = ajustes && ajustes.secoes; if (secH && Object.prototype.hasOwnProperty.call(secH, chave(p.produto))) { if (secH[chave(p.produto)]) o.secao = secH[chave(p.produto)]; }
      else if (p.secGasto) { var sgs = Object.keys(p.secGasto); if (sgs.length === 1 && sgs[0]) o.secao = sgs[0]; }
      return o;
    }).sort(function (a, b) { return b.gasto - a.gasto || a.produto.localeCompare(b.produto); });
  }

  /* mês a mês: quanto comprou, quanto gastou e o preço médio de cada produto. produto (opcional) filtra um só.
     -> [{ produto, base, total:{qtd,embalagens,gasto,unitMedio}, meses:[{ mes:'2026-12', qtd, embalagens, gasto, unitMedio, vezes }] }] */
  function consumoMensal(compras, ajustes, produto) {
    var mapa = indice(compras, ajustes), alvo = produto ? chave(produto) : '';
    return Object.keys(mapa).filter(function (k) { return !alvo || chave(mapa[k].produto) === alvo; }).map(function (k) {
      var p = mapa[k], porMes = {};
      p.registros.forEach(function (r) {
        var mes = (r.data || '').slice(0, 7) || 'sem data', x = porMes[mes] || (porMes[mes] = { mes: mes, qtd: 0, embalagens: 0, embPacotes: 0, gasto: 0, vezes: 0, rs: [] });
        x.qtd += r.qtd; x.embalagens += r.emb; if (r.pac) x.embPacotes += r.emb; x.gasto += cent(r.total); x.rs.push(r);
      });
      Object.keys(porMes).forEach(function (m) { var x = porMes[m]; x.vezes = nCompras(x.rs); delete x.rs; });
      var meses = Object.keys(porMes).sort().map(function (m) { var x = porMes[m];
        x.qtd = Math.round(x.qtd * 1000) / 1000; x.embalagens = Math.round(x.embalagens * 1000) / 1000; x.embPacotes = Math.round(x.embPacotes * 1000) / 1000; x.gasto = x.gasto / 100; x.unitMedio = Math.round(x.gasto / x.qtd * 100) / 100; return x; });
      var t = meses.reduce(function (a, x) { a.qtd += x.qtd; a.embalagens += x.embalagens; a.embPacotes += x.embPacotes; a.gasto += cent(x.gasto); return a; }, { qtd: 0, embalagens: 0, embPacotes: 0, gasto: 0 });
      t.qtd = Math.round(t.qtd * 1000) / 1000; t.embPacotes = Math.round(t.embPacotes * 1000) / 1000; t.gasto = t.gasto / 100; t.unitMedio = Math.round(t.gasto / t.qtd * 100) / 100;
      /* variação do preço médio em relação ao mês anterior em que houve compra */
      /* compra sem data não tem "mês anterior": fica fora da variação e da média por mês */
      var dat = meses.filter(function (x) { return /^\d{4}-\d\d$/.test(x.mes); });
      meses.forEach(function (x) { var i = dat.indexOf(x), ant = i > 0 ? dat[i - 1] : null; x.variacao = ant && ant.unitMedio > 0 ? Math.round((x.unitMedio - ant.unitMedio) / ant.unitMedio * 1000) / 10 : null; });
      /* média por mês: divide pelo número de meses entre a primeira e a última compra, contando os meses sem compra */
      var datados = meses.filter(function (x) { return /^\d{4}-\d\d$/.test(x.mes); });
      if (datados.length) { var a = datados[0].mes, b = datados[datados.length - 1].mes;
        t.mesesNoPeriodo = (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5)) + 1;
        var qd = datados.reduce(function (s2, x) { return s2 + x.qtd; }, 0), gd = datados.reduce(function (s2, x) { return s2 + cent(x.gasto); }, 0) / 100;
        t.mediaMensal = Math.round(qd / t.mesesNoPeriodo * 100) / 100; t.gastoMedioMensal = Math.round(gd / t.mesesNoPeriodo * 100) / 100; }
      var oc = { produto: p.produto, base: p.base, total: t, meses: meses }; if (p.semMedida) oc.semMedida = true;
      return oc;
    }).sort(function (a, b) { return b.total.gasto - a.total.gasto || a.produto.localeCompare(b.produto); });
  }

  /* Avisos de preço na hora de lançar uma compra nova, comparando com o histórico (mesmo produto, mesma base).
     -> [{ nome, produto, base, unit, tipo:'mais_caro'|'mais_barato', pct, ref:{loja,unit,data} }]
     mais_caro: pagou pelo menos 5% acima do menor preço dos últimos 90 dias; mais_barato: pelo menos 5% abaixo da última compra. */
  /* compra a compra de um produto, da mais recente para a mais antiga: data, loja, item, quantidade, valor pago e preço na medida (kg, L ou unidade).
     O mesmo item em duas linhas da mesma nota soma; itens diferentes (dois cortes) ficam em linhas separadas. Separado por medida, como no mês a mês.
     itens: o total de cada item (corte) no período */
  /* o item da nota sem tamanho, animal nem estado ("CHAMBARIL BOVINO KG" e "CHAMBARIL RESF" -> "Chambaril"): junta o mesmo corte escrito de jeitos diferentes */
  /* acento nas palavras mais comuns dos itens (a nota vem sem acento): "Acém", "Coxão mole", "Músculo", "Pão francês" */
  var ACENTO = { MACARRAO: 'MACARRÃO', RACAO: 'RAÇÃO', HAMBURGUER: 'HAMBÚRGUER', ALMONDEGA: 'ALMÔNDEGA', ALMONDEGAS: 'ALMÔNDEGAS', PICOLE: 'PICOLÉ', ENERGETICO: 'ENERGÉTICO', LINGUICA: 'LINGUIÇA', ACEM: 'ACÉM', COXAO: 'COXÃO', MUSCULO: 'MÚSCULO', FILE: 'FILÉ', MOIDO: 'MOÍDO', MOIDA: 'MOÍDA', PAO: 'PÃO', PAES: 'PÃES', FRANCES: 'FRANCÊS', FIGADO: 'FÍGADO', CORACAO: 'CORAÇÃO',
    LINGUA: 'LÍNGUA', MOCOTO: 'MOCOTÓ', SALMAO: 'SALMÃO', CAMARAO: 'CAMARÃO', TILAPIA: 'TILÁPIA', FEIJAO: 'FEIJÃO', ACUCAR: 'AÇÚCAR', LIMAO: 'LIMÃO', MAMAO: 'MAMÃO', MELAO: 'MELÃO', ABOBORA: 'ABÓBORA',
    BROCOLIS: 'BRÓCOLIS', CHA: 'CHÁ', SUINO: 'SUÍNO', SUINA: 'SUÍNA', AGUA: 'ÁGUA', SABAO: 'SABÃO', PO: 'PÓ', ALCOOL: 'ÁLCOOL', LIQUIDO: 'LÍQUIDO', SANITARIA: 'SANITÁRIA', HIGIENICO: 'HIGIÊNICO', CAFE: 'CAFÉ',
    REQUEIJAO: 'REQUEIJÃO', PESSEGO: 'PÊSSEGO', CAMAROES: 'CAMARÕES', CORACOES: 'CORAÇÕES', LEITAO: 'LEITÃO',
    PESCOCO: 'PESCOÇO', PE: 'PÉ', PES: 'PÉS', AGRIAO: 'AGRIÃO', MANJERICAO: 'MANJERICÃO', LINGUICA: 'LINGUIÇA', MACA: 'MAÇÃ', HORTELA: 'HORTELÃ', SALSAO: 'SALSÃO', PIMENTAO: 'PIMENTÃO',
    CORACAOZINHO: 'CORAÇÃOZINHO', OREGANO: 'ORÉGANO', ACAFRAO: 'AÇAFRÃO', PAPRICA: 'PÁPRICA', PACOCA: 'PAÇOCA', INGLES: 'INGLÊS', AVELA: 'AVELÃ', AVELAS: 'AVELÃS', INDIA: 'ÍNDIA',
    CURCUMA: 'CÚRCUMA', AMENDOA: 'AMÊNDOA', AMENDOAS: 'AMÊNDOAS', COLORIFICO: 'COLORÍFICO', SANDUICHE: 'SANDUÍCHE', DOGAO: 'DOGÃO', LAGARTO: 'LAGARTO', PERU: 'PERU', CHAMPIGNON: 'CHAMPIGNON', ACAI: 'AÇAÍ', ACOUGUE: 'AÇOUGUE', LOMBO: 'LOMBO' };
  var memItem = {};
  function nomeDoItem(nome) {
    var k = String(nome); if (Object.prototype.hasOwnProperty.call(memItem, k)) return memItem[k];
    return (memItem[k] = nomeDoItem0(k));
  }
  function nomeDoItem0(nome) {
    var n = normalizar(nome).replace(/\b(A|AO|POR|O)\s+(KG|QUILOS?)\b/g, ' ').replace(/\b(7|SETE)\s+BARBAS\b/g, 'SETE BARBAS').replace(/\b\d+([.,]\d+)?\s*(KG|GR|G|ML|L|LT)\b/g, ' ').replace(/\bIQF\b/g, ' ').replace(/^CX\s+(MOLE|DURO)\b/, 'COXAO $1').replace(/\bPTA\s+(DE\s+)?AGULHA\b|\bPONTA\s+AGULHA\b/g, 'PONTA DE AGULHA').replace(/\bS\s+CORDAO\b/g, 'SEM CORDAO').replace(/\bCARNE\s+P\s+PANELA\b/g, 'CARNE DE PANELA').replace(/\b(FRANGO|FGO|FRG)\s+INT\b/g, 'FRANGO INTEIRO').replace(/\b(ORELHA|COSTELA|CARNE|LINGUA|BARRIGA|PELE)(\s+\w+)?\s+SALG\b/g, '$1$2 SALGADA').replace(/\bSALG\b/g, 'SALGADO').replace(/\b(CALABRESA)\s+DEF\b/g, '$1 DEFUMADA').replace(/\b(CFILE|CONTRAFILE|CTR\s+FILE)\b/g, 'CONTRA FILE').replace(/^C\s+FILE\b(?!\s+(DE\s+)?(PEITO|FRANGO|FGO|PEIXE|TILAPIA|MERLUZA|SALMAO|PESCADA|MIGNON|SUIN\w*|PORCO))/, 'CONTRA FILE').replace(/\b(BOVIN\w*|BOV|SUIN\w*|SUI|RESFRIAD\w*|RESFR|RESF|CONGELAD\w*|CONG|TEMPERAD\w*|TEMP|A\s+GRANEL|GRANEL|KG|KGS|PECAS?|PC|PEDACOS?|EM\s+PEDACOS?|BANDEJA|BDJ|AT|IN\s+NATURA|EMB|FLV|HORT|HORTI|HORTIFRUTI|HF|FRIBOI|SWIFT|SEARA|SADIA|PERDIGAO|AURORA|MAFRIPAR|MINERVA|MARFRIG|BASSI|COPACOL|FRIMESA|PAMPLONA|ALIBEM)\b/g, ' ').replace(/\s+/g, ' ').trim();
    n = (n || normalizar(nome)).replace(/\b(S|SEM)\s+(OSSO|PELE|SAL|GAS|ACUCAR|LACTOSE|GLUTEN|GORDURA|CASCA|SEMENTES?)\b/g, 'SEM $2').replace(/\b(C|COM)\s+(OSSO|PELE|SAL|GAS|MAMINHA|GORDURA|CASCA|POLPA|ACUCAR)\b/g, 'COM $2')
      .replace(/\bSOBRE\s+COXA\b|\bSOBREC\b|\bSOBRECX\b/g, 'SOBRECOXA').replace(/\bCOXA\s+(E\s+|C\s+|COM\s+)?SOBRECOXA\b/g, 'COXA E SOBRECOXA')
      .replace(/\bCOXINHA\s+(DA\s+|DE\s+)?ASA\b/g, 'COXINHA DA ASA').replace(/\bLING\b/g, 'LINGUICA');
    /* v95: o mesmo corte com o mesmo nome em Peixes ("FL TILAPIA", "TILAPIA FILE" = "Filé de tilápia") e na carne moída */
    var pn = padronizar(nome).produto;
    if (pn === 'Peixes') n = n.replace(/\bFL\b/g, 'FILE').replace(/^FILE\s+(?!DE\b)/, 'FILE DE ').replace(/^(?:PEIXE\s+)?(\w+)\s+FILE$/, 'FILE DE $1');
    if (pn === 'Carne bovina' && /^MOID[AO]$/.test(n)) n = 'CARNE MOIDA';
    /* v95: "PEITO FRG S/OSSO", "PEITO FRANGO S/OSSO" e "PEITO S/OSSO" são o mesmo item de Frangos e aves (o produto já diz que é frango);
       "frango" no começo fica ("Frango inteiro", "Frango passarinho"), com a abreviação por extenso */
    if (pn === 'Frangos e aves' || pn === 'Miúdos de frango') {
      var na = n.replace(/\bPTO\b/g, 'PEITO').replace(/\bFL\b/g, 'FILE').replace(/\bFILE\s+PEITO\b|\bPEITO\s+FILE\b/g, 'FILE DE PEITO').replace(/\b(FRANG|FRG|FGO)\b/g, 'FRANGO')
        .replace(/(\S)\s+(DE\s+)?FRANGO\b/g, '$1').replace(/^FRANGO\s+(?=(COXA|COXAS|SOBRECOXA|PEITO|ASA|ASAS|COXINHA|FILE|SASSAMI|DRUMETE|MOELA|MOELAS|CORACAO|CORACOES|FIGADO|PE|PES|PESCOCO|CARCACA|MEIO|DORSO)\b)/, '').replace(/\s+/g, ' ').trim();
      if (na) n = na;
    }
    n = n.split(' ').map(function (w) { return ACENTO[w] || w; }).join(' ').replace(/\bCHÁ(\s+(DE\s+)?(DENTRO|FORA))\b/g, 'CHÃ$1');
    var r = limpaProprio(n).toLowerCase(); return r.charAt(0).toUpperCase() + r.slice(1);
  }
  /* v95: os itens de cada produto (fora os sem medida), numa passada só: quantidade e gasto de cada item (o mesmo nome do item da janela do produto) */
  /* v96: as marcas que o nome do item tira ("SALSICHA SADIA" e "SALSICHA PERDIGAO" são "Salsicha"): no preço, cada marca com ela mesma */
  var MARCA_ITEM = /\b(FRIBOI|SWIFT|SEARA|SADIA|PERDIGAO|AURORA|MAFRIPAR|MINERVA|MARFRIG|BASSI|COPACOL|FRIMESA|PAMPLONA|ALIBEM)\b/;
  /* v96: na conta do preço, o item é o mesmo nome do item, da mesma marca e no mesmo tamanho de embalagem (a lata não é a garrafa de 2 L);
     os de tamanho presumido ou deduzido ficam fora (a nota não disse o tamanho) */
  function itensDosProdutos(compras, ajustes) {
    var mapa = indice(compras, ajustes);
    return Object.keys(mapa).filter(function (k) { return !mapa[k].semMedida; }).map(function (k) {
      var p = mapa[k], por = {}, itens = [];
      var cortes = !!GRUPO_DE_ITENS[p.produto];
      p.registros.forEach(function (r) {
        if (r.presumido || r.pesoDed) return;
        var ni = nomeDoItem(r.nome), mm = cortes ? null : MARCA_ITEM.exec(normalizar(r.nome)), marca = mm ? mm[1] : '',
          tam = r.pac && r.emb > 0 && r.qtd > 0 ? Math.round(r.qtd / r.emb * 1000) / 1000 : 0, k = ni + '|' + marca + '|' + tam, y = por[k];
        if (!y) { y = por[k] = { nome: ni, chave: k, marca: marca, tam: tam, qtd: 0, gasto: 0 }; itens.push(y); }
        y.qtd += r.qtd; y.gasto += cent(r.total);
      });
      itens.forEach(function (y) { y.gasto = y.gasto / 100; });
      return { chave: k, produto: p.produto, base: p.base, itens: itens };
    });
  }
  function comprasProduto(compras, ajustes, produto) {
    var mapa = indice(compras, ajustes), alvo = chave(produto);
    return Object.keys(mapa).filter(function (k) { return chave(mapa[k].produto) === alvo; }).map(function (k) {
      var p = mapa[k], por = {}, lista = [], porItem = {}, itens = [];
      p.registros.forEach(function (r, i) {
        /* uma linha por item em cada compra: dois cortes na mesma nota são duas linhas (cada um com o seu preço do quilo); o mesmo item em duas linhas da nota soma */
        var ni = nomeDoItem(r.nome), ci = r.ci == null ? 'r' + i : 'c' + r.ci, id = ci + '|' + ni, x = por[id], y = porItem[ni];
        if (!x) { x = por[id] = { data: r.data || '', loja: r.loja || '', item: ni, qtd: 0, emb: 0, embPacotes: 0, gasto: 0, linhas: 0 }; lista.push(x); }
        x.un = !x.linhas ? (r.uNota ? r.unit : null) : (x.un != null && r.uNota && r.unit === x.un ? x.un : null);
        x.qtd += r.qtd; x.emb += r.emb; if (r.pac) x.embPacotes += r.emb; x.gasto += cent(r.total); x.linhas++;
        if (r.presumido) x.presumido = true; if (r.pesoDed) x.pesoDed = true;
        if (r.cb && x.cb !== false && (!x.cb || x.cb === r.cb)) { x.cb = r.cb; x.cq = (x.cq || 0) + r.cq; } else x.cb = false;
        /* por item (corte): quanto de cada um, quanto gastou e o preço médio */
        if (!y) { y = porItem[ni] = { nome: ni, qtd: 0, gasto: 0, compras: {} }; itens.push(y); }
        y.qtd += r.qtd; y.gasto += cent(r.total); y.compras[ci] = 1;
      });
      itens.forEach(function (y) { y.unit = y.qtd > 0 ? Math.round(y.gasto / y.qtd * 100) / 10000 : 0; y.qtd = Math.round(y.qtd * 1000) / 1000; y.gasto = y.gasto / 100; y.vezes = Object.keys(y.compras).length; delete y.compras; });
      itens.sort(function (a, b) { return b.gasto - a.gasto || (a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0); });
      lista.forEach(function (x) {
        x.unit = x.un != null ? x.un : x.qtd > 0 ? Math.round(x.gasto / x.qtd * 100) / 10000 : 0; x.gasto = x.gasto / 100; delete x.un;
        x.qtd = Math.round(x.qtd * 1000) / 1000; x.emb = Math.round(x.emb * 1000) / 1000; x.embPacotes = Math.round(x.embPacotes * 1000) / 1000;
        if (x.cb && x.cq > 0) x.conteudo = { base: x.cb, qtd: Math.round(x.cq * 10000) / 10000, unit: Math.round(x.gasto / x.cq * 100) / 100 }; delete x.cb; delete x.cq;
      });
      /* mais recente primeiro; sem data no fim */
      lista.sort(function (a, b) { return a.data === b.data ? 0 : !a.data ? 1 : !b.data ? -1 : a.data < b.data ? 1 : -1; });
      var o = { produto: p.produto, base: p.base, compras: lista, itens: itens }; if (p.semMedida) o.semMedida = true; return o;
    }).sort(function (a, b) { return b.compras.length - a.compras.length || (a.base < b.base ? -1 : a.base > b.base ? 1 : 0); });
  }

  function alertasPreco(nova, compras, ajustes) {
    var ajH = lerAjustes(ajustes); ajH.habitos = (ajustes && ajustes.habitos) || habitos(compras, ajustes);
    var hist = indice(compras, ajH), agora = indice([nova], ajH), out = [], dia = (nova && nova.data) || '';
    var limite = ''; if (/^\d{4}-\d\d-\d\d$/.test(dia)) { var d = new Date(dia + 'T12:00:00'); d.setDate(d.getDate() - 90); limite = d.toISOString().slice(0, 10); }
    Object.keys(agora).forEach(function (k) {
      var h = hist[k]; if (!h || h.semMedida || agora[k].semMedida) return;
      var ant = h.registros.filter(function (r) { return !dia || !r.data || r.data <= dia; }).sort(porData); if (!ant.length) return;
      var grupo = ehGrupo(agora[k]) || ehGrupo(h);
      agora[k].registros.forEach(function (r) {
        var antI = grupo ? ant.filter(function (x) { return x.item === r.item; }) : ant; if (!antI.length) return;
        var rec = antI.filter(function (x) { return !limite || x.data >= limite; });
        var menor = rec.reduce(function (a, x) { return !a || x.unit < a.unit ? x : a; }, null), ultimo = antI[antI.length - 1];
        var pct = function (ref) { return Math.round((r.unit - ref.unit) / ref.unit * 1000) / 10; };
        var base = { nome: r.nome, produto: agora[k].produto, base: agora[k].base, unit: r.unit }; if (grupo) base.item = r.item;
        if (menor && menor.unit > 0 && pct(menor) >= 5) { base.tipo = 'mais_caro'; base.pct = pct(menor); base.ref = { loja: menor.loja, unit: menor.unit, data: menor.data }; out.push(base); }
        else if (ultimo.unit > 0 && pct(ultimo) <= -5) { base.tipo = 'mais_barato'; base.pct = pct(ultimo); base.ref = { loja: ultimo.loja, unit: ultimo.unit, data: ultimo.data }; out.push(base); }
      });
    });
    return out.sort(function (a, b) { return Math.abs(b.pct) - Math.abs(a.pct); });
  }

  /* produtos comprados em duas lojas ou mais: último preço (na base comum) em cada uma, do mais barato para o mais caro */
  function compararMercados(compras, ajustes) {
    var mapa = indice(compras, ajustes), out = [];
    Object.keys(mapa).forEach(function (k) {
      var p = mapa[k];
      if (p.semMedida) return;   /* sem peso nem tamanho não há preço comparável */
      /* nos grupos de cortes, cada item à parte ("Carne bovina · Picanha"): picanha não se compara com acém */
      var partes = {}; p.registros.forEach(function (r) { var q = ehGrupo(p) ? r.item : ''; (partes[q] = partes[q] || []).push(r); });
      Object.keys(partes).forEach(function (q) {
        var ult = {};
        partes[q].slice().sort(porData).forEach(function (r) { if (r.loja) ult[normalizar(r.loja)] = r; });
        var lojas = Object.keys(ult).map(function (l) { return { loja: ult[l].loja, unit: ult[l].unit, data: ult[l].data, nome: ult[l].nome }; })
          .sort(function (a, b) { return a.unit - b.unit; });
        if (lojas.length < 2) return;
        var dif = Math.round((lojas[lojas.length - 1].unit - lojas[0].unit) * 10000) / 10000;
        var o = { chave: k + (q ? '|' + q : ''), produto: p.produto, base: p.base, lojas: lojas, diferenca: dif, pct: lojas[0].unit > 0 ? Math.round(dif / lojas[0].unit * 1000) / 10 : 0 }; if (q) o.item = q;
        out.push(o);
      });
    });
    return out.sort(function (a, b) { return b.pct - a.pct || a.produto.localeCompare(b.produto); });
  }

  /* v99: a tela não usa mais a linha de texto livre (o item sem nota é lançado pelos campos). A leitura abaixo ficou só como apoio:
     os testes de medida montam os itens com ela. */
  /* ---------- digitação rápida de itens (compra sem nota fiscal) ----------
     Uma linha vira um item: "arroz 12,90" · "2 leite 9,00" (2 unidades, 9,00 no total) · "queijo 3x7,50" (3 a 7,50 cada)
     · "arroz 5kg 24,90" (o tamanho fica no nome). Sem valor não é item. */
  function lerItemRapido(texto) {
    var t = String(texto || '').replace(/[\u00a0\t]/g, ' ').replace(/R\$\s*/gi, '').replace(/\s+/g, ' ').trim();
    if (!t || !/[A-Za-zÀ-ú]/.test(t)) return null;
    var DIN = '(\\d{1,3}(?:\\.\\d{3})+,\\d{1,2}|\\d+[.,]\\d{1,2}|\\d+)';
    var qtd = 1, total = NaN, unit = NaN, nome = t, m;
    /* quantidade x preço de cada um, em qualquer ponto da linha: "queijo 3x7,50", "3 x 7,50 queijo" */
    var un = 'UN';
    /* v98: combustível é sempre a litro: "gasolina 30 l x 5,89" são 30 litros a 5,89 cada (antes virava R$ 5,89 no total), e a quantidade
       quebrada sem medida ("gasolina 30,5 x 5,89") é litro, não quilo */
    var combust = /\b(gasolina|etanol|alcool\s+(comum|aditivado|combust\w*)|diesel|gnv|combustivel)\b/i.test(semAcento(t));
    var mv = new RegExp('(?:^|\\s)(\\d+(?:[.,]\\d{1,3})?)\\s*(litros?|lts?|l|ml)\\s*[xX*\u00d7]\\s*' + DIN + '(?=\\s|$)', 'i').exec(t);
    if (mv && combust && !/^ml$/i.test(mv[2]) && /[A-Za-zÀ-ú]/.test(t.replace(mv[0], ' '))) {
      qtd = numero(mv[1]); unit = numero(mv[3]); un = 'L'; total = Math.round(qtd * unit * 100) / 100; nome = t.replace(mv[0], ' ');
    } else if (mv && /[A-Za-zÀ-ú]/.test(t.replace(mv[0], ' '))) {
      /* volume com "x" ("coca 2l x 8,99"): é o tamanho da embalagem; o valor é o da embalagem */
      total = numero(mv[3]); nome = t.replace(mv[0], ' ' + mv[1] + (/^ml$/i.test(mv[2]) ? 'ml' : 'l') + ' ');
    } else if ((m = new RegExp('(?:^|\\s)(\\d+(?:[.,]\\d{1,3})?)\\s*(kg|quilos?|kilos?|gramas?|grs?|g|metros?|mts?|m)?\\s*[xX*\u00d7]\\s*' + DIN + '(?=\\s|$)', 'i').exec(t)) && numero(m[1]) > 0 && /[A-Za-zÀ-ú]/.test(t.replace(m[0], ' '))) {
      qtd = numero(m[1]); unit = numero(m[3]); nome = t.replace(m[0], ' ');
      /* "0,5 x 7,00" ou "500g x 7,00": é peso (ou volume), e o preço é o do quilo (ou litro); "2,5 m x 20,00" é metro.
         Metro só com o "x": sem ele ("trena 5m 25", "cabo 2m 30") o comprimento é do produto e fica no nome */
      var u = (m[2] || '').toLowerCase();
      if (/^g/.test(u)) { qtd = qtd / 1000; un = 'KG'; } else if (/^[kq]/.test(u)) un = 'KG'; else if (/^m/.test(u)) un = 'M';
      else if (Math.round(qtd) !== qtd) un = combust ? 'L' : 'KG';
      total = Math.round(qtd * unit * 100) / 100;
      /* "2kg de mandioca 2x7": o peso no começo do nome é o mesmo número da quantidade, então é o preço do quilo (2 kg a R$ 7), não 2 pacotes de 2 kg */
      var pz = un === 'UN' ? /^\s*(\d+(?:[.,]\d+)?)\s*(kg|quilos?|kilos?|litros?|lt|l)\b\s*(?:de\s+|d[aeo]s?\s+)?/i.exec(limparNome(nome)) : null;
      if (pz && numero(pz[1]) === qtd) { un = /^[kq]/i.test(pz[2]) ? 'KG' : 'L'; nome = limparNome(nome).slice(pz[0].length); }
    } else {
      /* o valor é o último número da linha; se a linha começa pelo valor ("12,90 arroz"), vale o do começo */
      if ((m = new RegExp('(?:^|\\s)' + DIN + '$').exec(t))) {
        /* "arroz 12,90 2": inteiro solto depois de um valor com centavos é ambíguo (quantidade? valor?): volta para a pessoa */
        if (/^\d+$/.test(m[1]) && /(?:^|\s)\d+,\d{2}\s*$/.test(t.slice(0, m.index))) return null;
        total = numero(m[1]); nome = t.slice(0, m.index); }
      else if ((m = /^(\d{1,3}(?:\.\d{3})+,\d{1,2}|\d+,\d{1,2})\s+(?=\D)/.exec(t))) { total = numero(m[1]); nome = t.slice(m[0].length); }
      else return null;
      /* quantidade na frente do nome: "2 leite", "2x leite", "2 un leite" (o valor é o total da linha) */
      /* "100 g presunto": número seguido de medida é o tamanho (fica no nome), não a quantidade */
      if ((m = /^(\d{1,3})\s*(?:x\s*|un\w{0,6}\s+|\s+)(?=[A-Za-zÀ-ú])(?!(?:kg|gr?|ml|lt?|litros?|quilos?|kilos?|gramas?|metros?|mts?|m)(?:\s|$))/i.exec(nome.trim())) && Number(m[1]) > 0) { qtd = Number(m[1]); nome = nome.trim().slice(m[0].length); }
    }
    nome = limparNome(nome);
    if (!nome || !/[A-Za-zÀ-ú]/.test(nome) || !(total > 0) || total > 9999999) return null;
    nome = nome.charAt(0).toUpperCase() + nome.slice(1);
    return item(nome.slice(0, 120), '', qtd, un, isFinite(unit) ? unit : NaN, total);
  }
  /* vários de uma vez: um por linha, ou separados por ponto e vírgula -> { itens, recusados } */
  function lerItensRapidos(texto) {
    var itens = [], recusados = [];
    String(texto || '').split(/[\n;]+/).forEach(function (p) { p = p.trim(); if (!p) return; var it = lerItemRapido(p); if (it) itens.push(it); else recusados.push(p); });
    return { itens: itens, recusados: recusados };
  }


  /* =====================================================================================
     NOTA LIDA DE UMA FOTO (cupom impresso, lido no aparelho)
     O texto que sai da leitura de uma foto vem com letras trocadas ("PRO" por "PAO", "19,93" por "19,99", "0,695" por "0,895").
     Os números de cada linha se conferem entre si (quantidade x preço = valor do item) e a soma dos itens confere com o TOTAL:
     quando um número foi lido errado e só um conserto fecha a conta, ele é consertado; quando não fecha, o item vem marcado para conferir.
     Recebe um ou mais textos da mesma foto (lida de jeitos diferentes) e junta o melhor de cada um. Nada do consumidor (CPF) é guardado.
     ===================================================================================== */
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function cnpjValido(c) { c = soDigitos(c); if (c.length !== 14 || /^(\d)\1{13}$/.test(c)) return false;
    function dv(n) { var s = 0, p = n - 7; for (var i = 0; i < n; i++) { s += Number(c[i]) * p; p = p === 2 ? 9 : p - 1; } var r = s % 11; return r < 2 ? 0 : 11 - r; }
    return dv(12) === Number(c[12]) && dv(13) === Number(c[13]); }
  /* quantas trocas de letra separam dois textos curtos */
  function distancia(a, b) { var m = a.length, n = b.length, d = [], i, j; if (Math.abs(m - n) > 3) return 9;
    for (i = 0; i <= m; i++) { d[i] = [i]; } for (j = 1; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n]; }
  function numFoto(s) { var x = String(s).replace(/[oO]/g, '0').replace(/[lI|]/g, '1').replace(/\./g, ','), p = x.split(','); if (p.length > 2) x = p.slice(0, -1).join('') + ',' + p[p.length - 1]; return Number(x.replace(',', '.')); }
  /* o valor do item sai exato da conta (arredondado ou cortado nos centavos), sem a folga de 1 centavo */
  function exata(q, u, t) { var x = q * u * 100, c = Math.round(t * 100); return Math.round(x) === c || Math.floor(x + 1e-6) === c; }
  function fechaConta(q, u, t) { return Math.abs(Math.round(q * u * 100) - Math.round(t * 100)) <= 1; }
  /* conserta um número de uma linha de item quando só um conserto fecha a conta */
  function acertarItem(qs, us, ts) {
    var q = numFoto(qs), u = numFoto(us), t = numFoto(ts), dq = soDigitos(qs), du = soDigitos(us), dt = soDigitos(ts);
    var r = { qtd: q, unit: u, total: t, ok: false, consertou: '' };
    if (!(q > 0) || !(t > 0) || !isFinite(u)) return r;
    /* preço com três casas é número a mais na leitura ("29,539"): só serve de pista para achar o preço certo */
    var uRuim = /[.,]\d{3}$/.test(String(us));
    /* ...a não ser que ele já feche a conta com uma quantidade fracionada (combustível "30,512 L x 5,899"): aí é o preço de verdade */
    if (fechaConta(q, u, t) && (!uRuim || Math.abs(q - Math.round(q)) > 1e-9)) { r.ok = true; return r; }
    var ops = [], c, k, s, d;
    /* preço lido errado: os preços que fecham a conta com a quantidade e o valor do item */
    for (k = Math.max(1, Math.floor((t - 0.015) / q * 100)); k <= Math.ceil((t + 0.015) / q * 100) && ops.length < 400; k++) {
      c = k / 100; if (fechaConta(q, c, t)) { s = String(k); d = distancia(du, s); ops.push({ campo: 'unit', v: c, d: d, ex: exata(q, c, t) }); } }
    /* quantidade lida errada (3 casas, como "0,895") */
    if (u > 0 && !uRuim) for (k = Math.max(1, Math.floor((t - 0.015) / u * 1000)); k <= Math.ceil((t + 0.015) / u * 1000) && ops.length < 800; k++) {
      c = k / 1000; if (fechaConta(c, u, t)) { s = ('000' + k).slice(-Math.max(4, String(k).length)); d = distancia(dq.replace(/^0+(?=\d{4})/, ''), s); ops.push({ campo: 'qtd', v: c, d: d, ex: exata(c, u, t) }); } }
    /* valor do item lido errado */
    if (u > 0 && !uRuim) { k = Math.round(q * u * 100); if (k > 0) { d = distancia(dt, String(k)); ops.push({ campo: 'total', v: k / 100, d: d }); } }
    /* entre preços igualmente parecidos com o que foi lido, o mais comum em etiqueta (final 99, depois 90/49/50/00, depois 9) */
    function comum(o) { if (o.campo !== 'unit') return 0; var z = ('0' + Math.round(o.v * 100)).slice(-2); return z === '99' ? 0 : /^(90|49|50|00)$/.test(z) ? 1 : z[1] === '9' ? 2 : 3; }
    ops.sort(function (a, b) { return a.d - b.d || comum(a) - comum(b); });
    if (ops.length && ops[0].d <= 2) {
      var melhor = ops[0], empate = ops.filter(function (o) { return o.d === melhor.d && o.campo !== melhor.campo; });
      /* mesma distância em campos diferentes: fica com o valor do item (coluna da direita, a mais confiável) e conserta o outro */
      if (empate.length) { var pref = ops.filter(function (o) { return o.d === melhor.d && o.campo !== 'total'; })[0], outro = ops.filter(function (o) { return o.d === melhor.d && o.campo === 'total'; })[0];
        if (pref) melhor = pref; /* a outra saída (trocar o valor do item) fica guardada: a soma com o TOTAL da nota decide */ if (outro) r.outro = outro.v; }
      /* v90: a conta aceita 1 centavo de folga; entre preços (ou quantidades) parecidos com o lido, o que dá o valor exato (arredondado ou cortado) ganha
         de um que só chega perto, se estiver a no máximo um número a mais de distância ("241,9)": 23,90 dá 23,42 exatos; 23,89 dá 23,41) */
      if (melhor.campo !== 'total' && !melhor.ex) { var exa = ops.filter(function (o) { return o.campo === melhor.campo && o.ex && o.d <= melhor.d + 1 && o.d <= 3; }).sort(function (a, b) { return a.d - b.d || comum(a) - comum(b); })[0]; if (exa) melhor = exa; }
      if (melhor.d <= 1 || melhor.campo !== 'total') { if (melhor.campo === 'total' ) r.outro = t; r[melhor.campo] = melhor.v; r.ok = true; r.consertou = melhor.campo; return r; }
    }
    /* não deu para consertar com segurança: fica o valor do item e o preço que fecha com a quantidade lida */
    r.unit = Math.round(t / q * 100) / 100; return r;
  }
  /* v98: a unidade lida da foto passa pela tabela ("GF" é garrafa e "LA" é lata: antes viravam grama e litro pela primeira letra).
     Só quilo e unidade continuam valendo pela primeira letra, para a letra trocada na leitura ("Kq", "Uh") */
  function unFoto(s) { var c = unidade(s); if (unidadeConhecida(c)) return c; return /^k/i.test(s) ? 'KG' : 'UN'; }
  /* código do produto lido com letras no lugar dos zeros ("000P0POOPNO1234 ARROZ"): não faz parte do nome.
     É a primeira palavra, comprida, sem minúsculas e com número no meio, seguida do nome de verdade */
  function codigoFora(s) { var m = /^\W*([0-9A-Z|)\]]{8,16})\W{0,2}\s+(.*[A-Za-z]{2}.*)$/.exec(String(s)); return m && /\d/.test(m[1]) && (m[1].match(/[0-9OQD]/g) || []).length >= m[1].length / 2 ? m[2] : s; }
  /* v90: aceita também o cupom impresso "NOME 1,554 KG x 29,90 46,46": o "x" entre a unidade e o preço, a quantidade inteira só quando vem o "x"
     ("2 UN x 4,99") e o preço meio borrado ("t1,93", "241,9)"), que só serve de pista: acertarItem acha o preço que fecha a conta */
  var LINHA_FOTO = /^\W{0,4}(?:([0-9IlOo|]{1,3})\W{0,2}\s+)?(?:([0-9OoNnDdCcQIlGgEeASsBb|)\]]{6,16})\W{0,2}\s+)?(.+?)\s+(\d{1,3}[.,]\s?\d{3}|\d{1,3}(?=\s*[A-Za-z][A-Za-z0-9]{0,3}\W{0,4}\s+[xX\u00d7*]\s))\s*([A-Za-z][A-Za-z0-9]{0,3})\W{0,4}\s+(?:[xX\u00d7*]\s+)?\W{0,3}(?:[A-Za-z](?=\d))?(\d{1,5}[.,]\d{1,3})\)?\s+\W{0,3}(\d{1,5}[.,]\d{2})\W{0,3}$/;
  /* v90: outros desenhos de linha de item (farmácia, restaurante, loja, padaria, cupom antigo), lidos do fim para o começo:
     VALOR (a coluna mais confiável) ← "=" ← PREÇO (pode vir borrado: só pista) ← "x" ← UNIDADE conhecida ← QUANTIDADE (inteira ou com casas).
     Aceita "R$" antes dos valores e o código fiscal depois do valor ("T1", "F"), que sai antes (semTaxa). A unidade precisa ser uma das conhecidas:
     é ela que impede um número solto no nome ("BISCOITO 2 PACOTES") de virar quantidade */
  var UN_GERAL = '(UNID|UNI|UND|UN|KGS|KG|GRS|GR|G|LTS|LT|L|ML|PCTS|PCT|PCS|PC|CXS|CX|DZ|FDS|FD|M2|M3|MT|M|SC|PAR|KIT|RL|TB|FR|GL|BD|BJ|EMB|POTE|VD)\\.?';
  var CAUDA_GERAL = '(\\d{1,4}(?:[.,]\\s?\\d{1,3})?)\\s*' + UN_GERAL + '\\s+(?:[xX\\u00d7*]\\s*)?(?:R\\$\\s*)?\\W{0,2}([0-9OoIlBSgZ|]{1,5}[.,][0-9OoIlBSgZ]{1,3})\\)?\\s+(?:=\\s*)?(?:R\\$\\s*)?\\W{0,3}(\\d{1,5}[.,]\\d{2})\\W{0,3}$';
  var LINHA_GERAL = new RegExp('^\\W{0,4}(?:([0-9IlOo|]{1,3})\\W{0,2}\\s+)?(?:([0-9OoNnDdCcQIlGgEeASsBb|)\\]]{6,16})\\W{0,2}\\s+)?(.+?)\\s+' + CAUDA_GERAL, 'i');
  /* a segunda linha de um item em duas linhas: só os números ("1 UN x 24,90 24,90") */
  var SO_NUMEROS = new RegExp('^\\W{0,3}' + CAUDA_GERAL, 'i');
  function semTaxa(l) { var m = /^(.*\d[.,]\d{2})\s+[A-Za-z]{1,2}\d{0,2}\W{0,2}$/.exec(l); return m ? m[1] : l; }
  /* letras que a foto põe no lugar de números, só dentro do preço (que é pista): B=8, S=5, g=9, Z=2 */
  function precoFoto(s) { return String(s).replace(/B/g, '8').replace(/S/g, '5').replace(/g/g, '9').replace(/Z/g, '2'); }
  function linhaItem(l, prox) { var m = LINHA_FOTO.exec(l); if (m) return { m: m, usa: 1 };
    m = LINHA_GERAL.exec(semTaxa(l)); if (m) return { m: m, usa: 1 };
    /* nome nesta linha, números na seguinte */
    if (prox && /[A-Za-z]{2}/.test(l) && !FIM_FOTO.test(l) && SO_NUMEROS.test(semTaxa(prox))) { var j = l + ' ' + prox; m = LINHA_FOTO.exec(j) || LINHA_GERAL.exec(semTaxa(j)); if (m) return { m: m, usa: 2 }; }
    return null; }
  var FIM_FOTO = /total|itens|cart[aã]o|d[eé]bito|cr[eé]dito|dinheiro|\bpix\b|troco|desconto|tribut|consumidor|chave de acesso/i;
  function lerUmaFoto(texto) {
    var linhas = String(texto || '').slice(0, 60000).replace(/\r/g, '').replace(/[\u2014\u2013]/g, '-').split('\n').map(function (l) { return l.replace(/[\u00a0\t]/g, ' ').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var o = { itens: [], total: NaN, bruto: NaN, desconto: NaN, loja: '', cnpj: '', data: '', chave: '', contingencia: false }, m, i, comecou = false, fim = -1;
    for (i = 0; i < linhas.length; i++) {
      var l = linhas[i], li = linhaItem(l, linhas[i + 1]);
      if (li && (m = li.m) && /[A-Za-z]{2}/.test(m[3])) { if (li.usa === 2) i++; m[6] = precoFoto(m[6]);
        var a = acertarItem(m[4].replace(/\s/g, ''), m[6], m[7]), nome = limparNome(semAcento(codigoFora(m[3])).replace(/^[^A-Za-z0-9]+/, '').replace(/[^A-Za-z0-9%.,+/ -]/g, ' ').replace(/\s+/g, ' ')).toUpperCase();
        var cod = String(m[2] || '').replace(/[OoQDd]/g, '0').replace(/[Il|]/g, '1'); if (!/^\d{6,14}$/.test(cod)) cod = '';
        var it = item(nome, cod, a.qtd, unFoto(m[5]), a.unit, a.total); it.num = m[1] ? Number(String(m[1]).replace(/[OoQ]/g, '0').replace(/[Il|]/g, '1')) || 0 : 0; it.ok = a.ok; it.pos = o.itens.length; if (a.outro != null) it.outro = { total: a.outro, qtd: numFoto(m[4].replace(/\s/g, '')), unit: numFoto(m[6]) };
        if (!a.ok) it.conferir = true; if (nome.length >= 2) { o.itens.push(it); comecou = true; } continue;
      }
      if (comecou && fim < 0 && FIM_FOTO.test(l)) fim = i;
    }
    /* número do item lido com um número a mais ("14" por "4") ou fora da sequência: vale a posição */
    var ant = 0; o.itens.forEach(function (it) { var esp = ant + 1; if (it.num && (it.num < esp || it.num > esp + 5)) it.num = it.num % 10 === esp % 10 ? esp : 0; if (it.num) ant = it.num; else ant = esp; });
    var t = linhas.join('\n');
    /* TOTAL: o que foi pago. Com desconto, a NFC-e traz "VALOR TOTAL" (antes do desconto), "DESCONTO" e "VALOR A PAGAR": vale o valor a pagar,
       como na nota colada. Sem essas linhas, "TOTAL R$ 30,39" (às vezes sem a primeira letra); sem o total, o valor da forma de pagamento menos o troco */
    var vp = /(?:^|\n)\W{0,3}(?:valor\s+|[a-z0-9]{2,6}\s+(?=(?:\w{0,2}tal\s+)?[aà]\s+pagar))?(?:\w{0,2}tal\s+)?[aà]\s+pagar\D{0,8}(\d{1,6}[.,]\d{2})/i.exec(t),
      /* v90: "VALOR" lido borrado ("AALOR TOTAL R$ 110,20") também vale */
      vt = /(?:^|\n)\W{0,3}(?:valor\s+|[a-z0-9]{2,6}\s+(?=total))?\w{0,2}tal\s*(?:a\s+pagar)?\s*R?\$?\s*:?\s*(\d{1,6}[.,]\d{2})\s*(?:\n|$)/i.exec(t),
      vd = /(?:^|\n)\W{0,3}\w{0,2}sconto\w{0,2}\D{0,12}(\d{1,6}[.,]\d{2})/i.exec(t);
    if (vd) { var dsc = numFoto(vd[1]); if (dsc > 0) o.desconto = dsc; }
    if (vp) { o.total = numFoto(vp[1]); if (vt && vt.index !== vp.index) o.bruto = numFoto(vt[1]); }
    else if (vt) { o.total = numFoto(vt[1]);
      /* só o total bruto foi lido, com o desconto: o que foi pago é o total menos o desconto */
      if (o.desconto > 0 && o.desconto < o.total) { o.bruto = o.total; o.total = Math.round((o.total - o.desconto) * 100) / 100; } }
    else if ((m = /(?:^|\n)\W{0,3}\w{0,2}(?:art[aã]o|inheiro|pix|d[eé]bito|cr[eé]dito)[^\n\d]{0,30}(\d{1,6}[.,]\d{2})\s*(?:\n|$)/i.exec(t))) {
      o.total = numFoto(m[1]);
      /* pago em dinheiro com troco: o gasto é o valor entregue menos o troco */
      var tr = /(?:^|\n)\W{0,3}\w{0,1}roco\D{0,8}(\d{1,6}[.,]\d{2})/i.exec(t); if (tr) { var trv = numFoto(tr[1]); if (trv > 0 && trv < o.total) o.total = Math.round((o.total - trv) * 100) / 100; } }
    /* loja: linha do CNPJ do emitente ("CNPJ: 00000000000000 - NOME"), nunca a do consumidor */
    for (i = 0; i < linhas.length && !o.cnpj; i++) { if (/consumidor|cpf/i.test(linhas[i])) continue;
      if ((m = /NPJ\W{0,3}(\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2})(?!\d)\s*[-:]?\s*(.*)$/i.exec(linhas[i])) && cnpjValido(m[1])) { o.cnpj = soDigitos(m[1]); var nm = limparNome(semAcento(m[2]).replace(/[^A-Za-z0-9&., -]/g, ' ').replace(/\s+/g, ' ')); if (/[A-Za-z]{3}/.test(nm)) o.loja = nm.toUpperCase(); } }
    if ((m = /e[mn]is\w{0,5}\W{0,3}(\d{2})\W(\d{2})\W(20\d{2})/i.exec(t)) || (m = /(\d{2})[\/:.](\d{2})[\/:.](20\d{2})\s+\d{2}:\d{2}/.exec(t))) o.data = dataValida(m[3] + '-' + m[2] + '-' + m[1]);
    var re = /((?:\d{4}\s+){10}\d{4})(?!\d)/g; while ((m = re.exec(t))) { var ch = lerChave(m[1]); if (ch && ch.valida) { o.chave = ch.chave; break; } }
    o.contingencia = /conting/i.test(t);
    return o;
  }
  function lerNotaFoto(textos) {
    var L = (Array.isArray(textos) ? textos : [textos]).map(lerUmaFoto).filter(function (x) { return x.itens.length; });
    var r = { formato: 'foto', itens: [], total: NaN, desconto: NaN, loja: '', cnpj: '', data: '', chave: '', contingencia: false, avisos: [], confianca: 'baixa' };
    var todos = (Array.isArray(textos) ? textos : [textos]).map(lerUmaFoto);
    function primeiro(k) { for (var i = 0; i < todos.length; i++) if (todos[i][k]) return todos[i][k]; return ''; }
    r.cnpj = primeiro('cnpj'); r.loja = primeiro('loja'); r.data = primeiro('data'); r.chave = primeiro('chave'); r.contingencia = todos.some(function (x) { return x.contingencia; });
    if (r.chave && r.cnpj && r.chave.substr(6, 14) !== r.cnpj) r.chave = '';
    if (!L.length) { r.avisos.push('Nenhum item reconhecido nesta foto.'); return r; }
    /* total: o valor mais repetido entre as leituras */
    var votos = {}, tv = NaN, tn = 0; todos.forEach(function (x) { if (isFinite(x.total) && x.total > 0) { var k = cent(x.total); votos[k] = (votos[k] || 0) + 1; if (votos[k] > tn) { tn = votos[k]; tv = k / 100; } } }); r.total = tv;
    /* desconto e total antes do desconto, das leituras que deram este total */
    todos.forEach(function (x) { if (isFinite(r.total) && cent(x.total) === cent(r.total)) { if (!(r.desconto > 0) && x.desconto > 0) r.desconto = x.desconto; if (!(r.bruto > 0) && x.bruto > 0) r.bruto = x.bruto; } });
    if (!(r.bruto > 0) && r.desconto > 0 && isFinite(r.total)) r.bruto = Math.round((r.total + r.desconto) * 100) / 100;
    function soma(its) { return its.reduce(function (a, x) { return a + cent(x.total); }, 0); }
    /* a soma dos itens é o valor antes do desconto: confere com o total pago ou, havendo desconto, com o total antes dele */
    function fecha(v) { return isFinite(r.total) && (v === cent(r.total) || r.bruto > 0 && v === cent(r.bruto)); }
    function nota(x) { return (fecha(soma(x.itens)) ? 1000 : 0) + x.itens.filter(function (i) { return i.ok; }).length * 10 + x.itens.length; }
    L.sort(function (a, b) { return nota(b) - nota(a); });
    var base = L[0].itens.map(function (x) { var c = {}; for (var k in x) c[k] = x[k]; return c; });
    /* item que não fechou nesta leitura: procura o mesmo item (mesmo número, ou mesma posição com o mesmo total de itens) numa leitura em que fechou */
    function mesmo(a, b) { return !!(a.num && a.num === b.num) || distancia(a.nome, b.nome) <= 1 || (cent(a.total) === cent(b.total) && (distancia(a.nome, b.nome) <= 3 || (!!a.cod && a.cod === b.cod))); }
    base.forEach(function (it, i) {
      var iguais = []; L.slice(1).forEach(function (o) { var c = o.itens.filter(function (z) { return mesmo(it, z); })[0]; if (!c && o.itens.length === base.length) c = o.itens[i]; if (c) { iguais.push(c); if (!it.num && c.num) it.num = c.num; } });
      if (!it.ok) { var bom = iguais.filter(function (z) { return z.ok; })[0]; if (bom) { it.qtd = bom.qtd; it.unit = bom.unit; it.total = bom.total; it.un = bom.un; it.ok = true; delete it.conferir; if (bom.outro) it.outro = bom.outro; else delete it.outro; } }
      /* consertou de um jeito aqui, mas outra leitura leu a linha sem precisar de conserto: vale a que fechou sozinha */
      else if (it.outro) { var limpo = iguais.filter(function (z) { return z.ok && !z.outro; })[0]; if (limpo) { it.qtd = limpo.qtd; it.unit = limpo.unit; it.total = limpo.total; delete it.outro; } }
      /* nome: o mais repetido entre as leituras */
      var nomes = {}, mn = it.nome, mc = 0; [it].concat(iguais).forEach(function (z) { nomes[z.nome] = (nomes[z.nome] || 0) + 1; }); for (var k in nomes) if (nomes[k] > mc) { mc = nomes[k]; mn = k; } it.nome = mn;
      if (!it.cod) { var cc = iguais.filter(function (z) { return z.cod; })[0]; if (cc) { it.cod = cc.cod; if (eanValido(cc.cod)) it.ean = cc.cod; } }
    });
    /* faltou item nesta leitura que outra leu (pelo número do item)? entra no lugar certo */
    L.slice(1).forEach(function (o) { o.itens.forEach(function (z) { if (z.num && !base.some(function (b) { return mesmo(b, z); })) { var c = {}; for (var k in z) c[k] = z[k]; base.push(c); } }); });
    if (base.every(function (b) { return b.num; })) base.sort(function (a, b) { return a.num - b.num; });
    /* a soma não bate com o TOTAL e um item tem outra saída (trocar o valor em vez da quantidade): usa a que faz a soma bater */
    if (isFinite(r.total) && !fecha(soma(base))) { for (var bi = 0; bi < base.length; bi++) { var b0 = base[bi]; if (b0.outro && fecha(soma(base) - cent(b0.total) + cent(b0.outro.total))) { b0.total = b0.outro.total; b0.qtd = b0.outro.qtd; b0.unit = b0.outro.unit; if (!fechaConta(b0.qtd, b0.unit, b0.total)) b0.unit = Math.round(b0.total / b0.qtd * 100) / 100; break; } } }
    r.itens = base.map(function (b) { var o = { nome: b.nome, qtd: b.qtd, un: b.un, unit: b.unit, total: b.total }; if (b.cod) o.cod = b.cod; if (b.ean) o.ean = b.ean; if (b.conferir) o.conferir = true; return o; });
    var s = soma(r.itens); r.soma = s / 100;
    var semConferir = !r.itens.some(function (x) { return x.conferir; });
    if (isFinite(r.total)) {
      if (fecha(s)) { r.confianca = semConferir ? 'alta' : 'media'; if (s !== cent(r.total)) r.fechaBruto = true; }
      else r.avisos.push('A soma dos itens lidos (' + (s / 100).toFixed(2).replace('.', ',') + ') é diferente do total da nota (' + r.total.toFixed(2).replace('.', ',') + '). Algum item pode ter ficado de fora ou com o valor errado: confira.');
    } else { r.avisos.push('Não achei o total da nota na foto. Confira a soma dos itens.'); if (semConferir) r.confianca = 'media'; }
    return r;
  }

  /* v95: nome da seção na tela (o nome guardado continua "Carnes e peixes"); usado na aba Compras, na busca e no PDF */
  function rotuloSecao(x) { return x === 'Carnes e peixes' ? 'Carnes, peixes e aves' : x; }

  var api = { unidade: unidade, unidadeConhecida: unidadeConhecida, rotuloUn: rotuloUn, contaComo: contaComo, lerItemRapido: lerItemRapido, lerItensRapidos: lerItensRapidos, numero: numero, lerChave: lerChave, lerQr: lerQr, enderecoFazenda: enderecoFazenda, eanValido: eanValido, lerNotaTexto: lerNotaTexto, lerNotaFoto: lerNotaFoto, acertarItem: acertarItem, cnpjValido: cnpjValido,
    normalizar: normalizar, chave: chave, padronizar: padronizar, conferir: conferir, tamanho: tamanho, habitos: habitos, comoMede: comoMede, resumoProdutos: resumoProdutos, consumoMensal: consumoMensal, comprasProduto: comprasProduto, itensDosProdutos: itensDosProdutos, nomeDoItem: nomeDoItem, nomeAtual: nomeAtual, secaoDe: secaoDe, produtoDe: function (it, ajustes, c) { return produtoNoGasto(it, lerAjustes(ajustes).apelidos, c); }, secoesGasto: secoesGasto, migrarApelidos91: migrarApelidos91, migrarApelidos95: migrarApelidos95, sobrasGasto: sobrasGasto, secaoDoResumo: secaoDoResumo, rotuloSecao: rotuloSecao, temCortes: function (pr) { return !!GRUPO_DE_ITENS[pr]; }, alertasPreco: alertasPreco, compararMercados: compararMercados };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Nota = api;
})(typeof window !== 'undefined' ? window : this);
