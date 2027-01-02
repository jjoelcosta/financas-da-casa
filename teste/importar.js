/* Finanças da casa: importar extrato e fatura (CSV, OFX, planilha .xlsx e PDF).
   Carregado só quando se abre "Importar" (função modulo, em app.js); usa as funções de app.js. */
'use strict';
/* ---------- importar extrato do banco ou do cartão (CSV ou OFX) ---------- */
/* lê "05/12/2026", "05/12/26", "2026-12-05", "05-12-2026" */
function lerDataExtrato(t){t=String(t||'').trim();let m=t.match(/^(\d{4})-(\d\d)-(\d\d)/);if(m){const d=m[1]+'-'+m[2]+'-'+m[3];return dataReal(d)?d:null}
  m=t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);if(!m)return null;const y=m[3].length===2?'20'+m[3]:m[3];
  const d=y+'-'+pad(m[2])+'-'+pad(m[1]);return dataReal(d)?d:null}
function lerValorExtrato(t){t=String(t||'').replace(/[R$\s]/g,'').replace(/[\u2212\u2013]/g,'-');let neg=false;
  const dc=t.match(/([DC])$/i);if(dc){t=t.slice(0,-1);if(dc[1].toUpperCase()==='D')neg=true}
  t=t.replace(/^\+/,'');
  if(/^\(.*\)$/.test(t)){neg=true;t=t.slice(1,-1)}if(/^-/.test(t)){neg=!neg;t=t.slice(1)}if(/-$/.test(t)){neg=!neg;t=t.slice(0,-1)}
  const v=parseMoney(t);return v==null?null:(neg?-v:v)}
function dividirLinha(l,sep){const out=[];let cur='',q=false;
  for(let i=0;i<l.length;i++){const ch=l[i];if(q){if(ch==='"'){if(l[i+1]==='"'){cur+='"';i++}else q=false}else cur+=ch}
    else if(ch==='"'&&cur.trim()==='')q=true;else if(ch===sep){out.push(cur);cur=''}else cur+=ch}
  out.push(cur);return out.map(x=>x.trim())}
/* linha que não é lançamento: saldos, totais, limites, cabeçalhos */
const LINHA_RESUMO=/^(saldo\b|s a l d o\b|sdo cta|total (desta|da|de|do|dos|das|geral|a pagar|para|parcial|nacional|internacional)\b|subtotal|sub-total|limite (de|do|disponivel|total)\b|lancamentos (nacionais|internacionais|atuais|futuros)$|pagamento minimo|valor minimo|melhor dia|vencimento\b|fechamento\b|(data|descricao|historico|lancamentos?|valor|total)$|limite\b)|\bsaldo (anterior|do dia|final)\b|total (desta|da) fatura/;
/* CSV e OFX: só as linhas de saldo que alguns bancos põem no meio dos lançamentos */
const LINHA_SALDO=/^(saldo (anterior|do dia|final|atual|total|disponivel|em conta)|sdo cta|saldo|s a l d o)\b/;
/* data sem ano ("05/12", "05 dez"): o ano vem da data de referência do arquivo (vencimento ou a data mais recente);
   uma data que ficaria mais de 10 dias depois da referência é do ano anterior */
function dataComAno(d,m,y,ref,folga){if(!(d>=1&&d<=31&&m>=1&&m<=12))return null;
  if(y){const s=y+'-'+pad(m)+'-'+pad(d);return dataReal(s)?s:null}
  const ry=Number(ref.slice(0,4));let s=ry+'-'+pad(m)+'-'+pad(d);if(s>addDias(ref,folga==null?10:folga))s=(ry-1)+'-'+pad(m)+'-'+pad(d);return dataReal(s)?s:null}
/* data no começo do texto: "05/12/2026", "05/12/26", "05/12", "05 DEZ", "05 de dezembro de 2026" */
function dataNoInicio(t){t=String(t||'').trim();let m=t.match(/^(\d{4})-(\d\d)-(\d\d)(?=\s|$|T)/);if(m)return{d:+m[3],m:+m[2],y:+m[1],len:m[0].length};
  m=t.match(/^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{4}|\d{2}))?(?=\s|$)/);if(m)return{d:+m[1],m:+m[2],y:m[3]?(m[3].length===2?2000+Number(m[3]):+m[3]):null,len:m[0].length};
  const n=norm(t);m=n.match(/^(\d{1,2})\s?(?:de\s)?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\.?(?![a-z])(?:\s?(?:de\s)?(\d{4}))?(?=\s|$|\/)/);
  if(m)return{d:+m[1],m:MESES_ABR.indexOf(m[2].slice(0,3))+1,y:m[3]?+m[3]:null,len:m[0].length};return null}
/* valores em reais no texto, com a posição: "1.234,56", "-1.234,56", "1.234,56-", "1.234,56 D", "R$ 10,00"; dólar fica de fora */
const RE_VALOR=/(^|[\s(:])([-+\u2212]\s?)?(R\$\s?)?(\d{1,3}(?:\.\d{3})+|\d+),(\d\d)(?:\s?([-\u2212DC])(?![A-Za-z\d]))?(?=$|[\s)*])/g;
function valoresNoTexto(t){const out=[];t=String(t||'');RE_VALOR.lastIndex=0;let m;
  while((m=RE_VALOR.exec(t))){const ini=m.index+m[1].length,num=ini+(m[2]||'').length+(m[3]||'').length;
    if(/(US\$|U\$|USD|\$)\s?$/i.test(t.slice(Math.max(0,num-5),num))&&!m[3])continue;
    const s=m[6]||'',neg=/[-\u2212]/.test(m[2]||'')!==(s==='-'||s==='\u2212'||s==='D');
    const par=t[ini-1]==='('&&t[RE_VALOR.lastIndex]===')',v=Number(m[4].replace(/\./g,'')+'.'+m[5]);out.push({v:neg!==par?-v:v,ini,fim:RE_VALOR.lastIndex,dc:s==='D'||s==='C'})}
  return out}
/* tipo do documento pelo texto: fatura de cartão, cartão de benefício ou extrato de conta */
/* tipo do documento pelo cabeçalho (o texto antes dos lançamentos; nunca pelas descrições das compras) */
function tipoPeloTexto(n){
  if(/total (desta|da) fatura|valor (total )?(desta|da) fatura|vencimento da fatura|pagamento minimo|melhor dia (de|para) compra|limite (de credito|do cartao)|fatura (do|de) cartao de credito|fatura (paga|fechada|aberta|atual)\b|voce pagou/.test(n))return'fatura';
  if(/\b(alelo|pluxee|sodexo|swile)\b|ticket (alimentacao|refeicao)|\bvr (beneficios|refeicao|alimentacao)|\bcaju beneficios|flash beneficios|vale[- ]?(alimentacao|refeicao)|cartao (alimentacao|refeicao|beneficio)/.test(n))return'beneficio';
  return'conta'}
function lerOFX(t){const itens=[];
  for(const b of t.split(/<STMTTRN>/i).slice(1)){const tag=n=>{const m=b.match(new RegExp('<'+n+'>\\s*([^<\\r\\n]*)','i'));return m?m[1].trim():''};
    const dt=tag('DTPOSTED'),bruto=tag('TRNAMT'),v=/^[-+]?\d+([.,]\d+)?$/.test(bruto)?Number(bruto.replace(',','.')):(lerValorExtrato(bruto)||NaN);if(!/^\d{8}/.test(dt)||!isFinite(v)||!v)continue;
    const data=dt.slice(0,4)+'-'+dt.slice(4,6)+'-'+dt.slice(6,8);if(!dataReal(data))continue;
    let desc=(tag('MEMO')||tag('NAME')||'Sem descrição').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&apos;|&#39;/gi,"'").replace(/\s+/g,' ').trim(),dia=data;
    /* Itaú: o nome cortado com a data da operação no fim ("PIX TRANSF ARENA B27 11"); o OFX traz a data de compensação
       (o Pix de sábado entra na segunda). Vale a data da operação, como no extrato em PDF, e a descrição fica igual todo mês */
    const md=desc.match(/^(.*[^\d\s])\s?(\d{2}) (\d{2})$/)||desc.match(/^(.*\S)\s(\d{2}) (\d{2})$/);if(md&&/^(pix|ted|doc|pay|compra|rshop|sispag|int pag|pag)\b/.test(norm(desc))&&!/\b(parc|parcela|prest|prestacao)$/.test(norm(md[1]))){const dd=dataComAno(+md[2],+md[3],null,data,0);if(dd&&dd<=data&&dd>=addDias(data,-7)){desc=md[1].trim();dia=dd}}
    itens.push({data:dia,valor:v,desc:desc||'Sem descrição',ref:tag('FITID')})}
  /* OFX: valor negativo é saída, tanto em conta quanto em cartão */
  const fora=itens.filter(x=>!LINHA_SALDO.test(norm(x.desc)));
  if(!fora.length)throw new Error('Não encontrei lançamentos neste arquivo OFX.');
  const cartao=/<CCSTMTRS>|<CREDITCARDMSGSRSV1>|<CCACCTFROM>/i.test(t);
  return{itens:fora,sinal:'negativo',tipo:cartao?'fatura':'conta',formato:'OFX'}}
/* linhas do CSV: a quebra de linha dentro de um campo entre aspas vira espaço */
function linhasCSV(t){const out=[];let cur='',q=false;
  for(let i=0;i<t.length;i++){const ch=t[i],ant=cur.slice(-1);
    if(ch==='"'){if(!q){if(cur===''||ant===';'||ant===','||ant==='\t')q=true}else if(t[i+1]==='"'){cur+='""';i++;continue}else q=false}
    if((ch==='\n'||ch==='\r')&&!q){if(ch==='\r'&&t[i+1]==='\n')i++;out.push(cur);cur=''}else cur+=(ch==='\n'||ch==='\r')?' ':ch}
  out.push(cur);
  /* aspas que não fecham: divide só pelas quebras de linha, como um CSV simples */
  return q?t.split(/\r?\n/):out}
function lerCSV(t){
  const linhas=linhasCSV(t.replace(/^\uFEFF/,'')).filter(l=>l.trim());if(linhas.length<2)throw new Error('O arquivo não tem lançamentos.');
  let hi=-1,sep=';',col=null;
  for(let i=0;i<Math.min(15,linhas.length)&&hi<0;i++)for(const sp of[';',',','\t']){const c=dividirLinha(linhas[i],sp).map(norm);if(c.length<2)continue;
    const di=c.findIndex(x=>/^(data|date|dt)\b/.test(x)&&!/^data (de |do |da )?(vencimento|fechamento|pagamento|emissao)/.test(x)),eValor=x=>/(valor|amount|value|quantia)/.test(x)&&!/(us\$|usd|dolar|saldo)/.test(x);
    const vi=c.findIndex(x=>eValor(x)&&/(r\$|brl|real)/.test(x))>=0?c.findIndex(x=>eValor(x)&&/(r\$|brl|real)/.test(x)):c.findIndex(eValor);
    /* colunas separadas de entrada e saída (crédito/débito) */
    const ci=c.findIndex(x=>/^(credito|creditos|entrada|entradas|deposito)s?\b/.test(x)&&!/saldo/.test(x)),bi=c.findIndex(x=>/^(debito|debitos|saida|saidas|retirada)s?\b/.test(x)&&!/saldo/.test(x));
    if(di>=0&&(vi>=0||ci>=0&&bi>=0)){const pri=[/descri/,/(title|titulo|estabelecimento)/,/(historico|memo|detalhe|lancamento|identificador)/];let ti=-1;
      for(const re of pri){ti=c.findIndex((x,j)=>j!==di&&j!==vi&&j!==ci&&j!==bi&&re.test(x));if(ti>=0)break}
      /* Itaú (e o Excel ao converter o PDF): "Lançamentos" (PIX ENVIADO) e "Descrição" (o nome) em colunas separadas: junta as duas */
      const t2=ti<0?-1:c.findIndex((x,j)=>j!==ti&&j!==di&&j!==vi&&j!==ci&&j!==bi&&/^(lancamentos?|historico|detalhes?)$/.test(x.trim()));
      const t3=c.findIndex((x,j)=>j!==ti&&j!==t2&&/^(parcelas?|parcelamento)$/.test(x.trim())),
        pi=c.findIndex((x,j)=>j!==ti&&j!==t2&&j!==di&&/^(nome|portador|nome do (portador|titular)|nome (no|do) cartao|titular do cartao)$/.test(x.trim()));
      /* coluna que diz se a linha é débito ou crédito ("D/C", "Tipo"), com o valor sempre positivo */
      const dci=vi>=0?c.findIndex((x,j)=>j!==di&&j!==vi&&j!==ti&&/^(d\/c|c\/d|dc|deb_cred|deb\/cred|debito\/credito|credito\/debito|natureza|tipo|tipo (de |da |do )?(lancamento|transacao|movimentacao|operacao))$/.test(x.trim())):-1;
      hi=i;sep=sp;col={d:di,v:vi,t:ti,t2,t3,p:pi,pn:pi>=0?c[pi].trim():'',c:vi<0?ci:-1,b:vi<0?bi:-1,dc:dci,dcn:dci>=0?c[dci].trim():''};break}}
  /* sem cabeçalho (ex.: data;descrição;valor): acha as colunas pelo conteúdo */
  if(hi<0)for(const sp of[';',',','\t']){const amostra=linhas.slice(0,20).map(l=>dividirLinha(l,sp));const n=amostra[0].length;if(n<3)continue;
    const di=[...Array(n).keys()].find(j=>amostra.every(c=>dataNoInicio(c[j])));if(di==null)continue;
    const vi=[...Array(n).keys()].reverse().find(j=>j!==di&&amostra.every(c=>c[j]===''||lerValorExtrato(c[j])!=null)&&amostra.some(c=>/\d/.test(c[j]||'')));if(vi==null)continue;
    const ti=[...Array(n).keys()].filter(j=>j!==di&&j!==vi).sort((a,b)=>sum(amostra,c=>(c[b]||'').length)-sum(amostra,c=>(c[a]||'').length))[0];
    hi=-1;sep=sp;col={d:di,v:vi,t:ti==null?-1:ti,t2:-1,t3:-1,p:-1,c:-1,b:-1,dc:-1};break}
  if(!col)throw new Error('Não encontrei as colunas de data e de valor. O arquivo precisa ter um cabeçalho com "Data" e "Valor".');
  const corpo=linhas.slice(hi+1).map(l=>dividirLinha(l,sep));
  /* CSV separado por vírgula com o valor em vírgula decimal sem aspas ("-12,50" vira "-12" e "50"): a linha fica com colunas a mais que o
     cabeçalho; junta de volta o número com os centavos (sem isso os centavos se perdiam calados) */
  if(hi>=0&&sep===','){const nh=dividirLinha(linhas[hi],sep).length;
    for(const c of corpo)for(let k=0;c.length>nh&&k<6;k++){const j=c.findIndex((x,q)=>q+1<c.length&&/^\s*[-+(]?\s*(R\$\s*)?\d{1,3}(\.\d{3})*\s*$|^\s*[-+(]?\s*(R\$\s*)?\d+\s*$/.test(x)&&/^\d{2}\s*\)?\s*$/.test(c[q+1]));if(j<0)break;c.splice(j,2,c[j]+','+c[j+1])}
    /* ainda sobrando coluna: vírgula dentro da descrição sem aspas ("LOJA A, B"); junta de volta na coluna da descrição (antes a linha sumia calada) */
    if(col.t>=0)for(const c of corpo)if(c.length>nh){const ex=c.length-nh;c.splice(col.t,ex+1,c.slice(col.t,col.t+ex+1).join(','))}}
  /* datas sem ano: o ano vem da data completa mais recente do arquivo (ou de hoje) */
  const completas=corpo.map(c=>lerDataExtrato(c[col.d])).filter(Boolean).sort(),ref=completas.length?completas[completas.length-1]:hoje();
  const itens=[];
  /* a coluna D/C só vale se quase todas as linhas dizem débito ou crédito */
  const eDeb=q=>/^(d|deb|debito|saida|despesa)$/.test(norm(q||'').replace(/[^a-z]/g,'')),eCre=q=>/^(c|cred|credito|entrada|receita)$/.test(norm(q||'').replace(/[^a-z]/g,''));
  if(col.dc>=0){const com=corpo.filter(c=>dataNoInicio(c[col.d])),n=com.filter(c=>eDeb(c[col.dc])||eCre(c[col.dc])).length;if(!com.length||n<com.length*0.8)col.dc=-1;
    /* coluna chamada só "Tipo" com "Débito"/"Crédito" pode ser a função do cartão (compra no débito ou no crédito): não muda o sinal */
    else if(col.dcn==='tipo'&&com.some(c=>/^(deb|debito|cred|credito)$/.test(norm(c[col.dc]||'').replace(/[^a-z]/g,'')))&&!com.some(c=>DE_CONTA.test(norm(c.join(' ')))))col.dc=-1}
  for(const c of corpo){const dn=dataNoInicio(c[col.d]),data=dn&&dataComAno(dn.d,dn.m,dn.y,ref);
    let valor;if(col.v>=0){valor=lerValorExtrato(c[col.v]);if(valor!=null&&col.dc>=0)valor=eDeb(c[col.dc])?-Math.abs(valor):eCre(c[col.dc])?Math.abs(valor):valor}else{const cr=lerValorExtrato(c[col.c])||0,db=lerValorExtrato(c[col.b])||0;valor=Math.abs(cr)-Math.abs(db)}
    const desc=(col.t2>=0&&col.t2>col.t?[c[col.t],c[col.t2]]:[col.t2>=0?c[col.t2]:'',col.t>=0?c[col.t]:'']).concat(col.t3>=0&&!/^(unica|a vista|avista|-+|1\/1|01\/01)$/.test(norm(c[col.t3]||'').trim())?[c[col.t3]]:[]).map(q=>(q||'').replace(/\s+/g,' ').trim()).filter(Boolean).join(' ')||'Sem descrição';
    if(!data||valor==null||!valor||[col.t2>=0?c[col.t2]:'',desc].some(q=>LINHA_SALDO.test(norm(q||'').trim())))continue;itens.push(Object.assign({data,valor,desc,ref:''},col.p>=0&&(c[col.p]||'').trim()?{pessoa:c[col.p].trim()}:{}))}
  if(!itens.length)throw new Error('Não encontrei lançamentos com data e valor neste arquivo.');
  /* fatura de cartão costuma trazer as compras positivas; extrato de conta traz as saídas negativas */
  const pos=itens.filter(x=>x.valor>0).length,todo=norm(linhas.slice(0,Math.max(hi,0)).join('\n'));
  /* sem cabeçalho de fatura, só é fatura se quase tudo vem positivo (compras) e o arquivo não separa crédito e débito */
  /* antes da tabela: "Vencimento" e "Valor"/"Total" com o dado na linha de baixo, na mesma coluna (planilha da fatura do Itaú) */
  let vencCab=null,totCab=null;const cab=linhas.slice(0,Math.max(hi,0)).map(l=>dividirLinha(l,sep));
  for(let i=0;i+1<cab.length;i++)cab[i].forEach((x,j)=>{const nx=norm(x).trim(),y=cab[i+1][j]||'';
    if(/^(data de )?vencimento$/.test(nx)&&!vencCab){const d=lerDataExtrato(y);if(d)vencCab=d}
    if(/^(valor|total)( (total|da fatura|desta fatura))?$/.test(nx)&&totCab==null){const v=lerValorExtrato(y);if(v!=null&&v)totCab=Math.abs(v)}});
  return Object.assign(fecharCSV(itens,todo,{venc:vencCab,tot:totCab,cd:col.c>=0||col.dc>=0,fat:col.t3>=0||(col.p>=0&&!/^nome$/.test(col.pn))}),{formato:'CSV'})}
/* sinal das compras numa fatura: pagamentos, estornos e créditos não votam (uma fatura com 1 compra e 2 pagamentos continua com a compra
   do lado certo); se o arquivo traz o total, vale o sinal que faz a soma bater com ele. No empate, compra positiva */
/* descrições que só aparecem em extrato de conta */
const DE_CONTA=/\bpix (recebido|enviado|transf|qrs)|\bted\b|\btransferencia (recebida|enviada)|\bsaque\b|\brend(imento)? pago|\bsalario\b/;
const LINHA_PAG=/\b(pagamento|pagto|pgto|credito|desconto|cashback)\b|estorno|devoluc/;
function sinalFatura(itens,alvo){const comp=itens.filter(x=>!LINHA_PAG.test(norm(x.desc)));
  if(alvo){const a=Math.round(Math.abs(alvo)*100);for(const L of[comp,itens]){const t=Math.round(sum(L,x=>x.valor)*100);if(t===a)return'positivo';if(-t===a)return'negativo'}}
  const L=comp.length?comp:itens,pos=L.filter(x=>x.valor>0).length;return pos>=L.length-pos?'positivo':'negativo'}
/* tipo e sinal do CSV (ou das abas juntas de uma planilha) */
function fecharCSV(itens,todo,cab){
  const tt=tipoPeloTexto(todo),semPag=itens.filter(x=>!/^(pagamento|pagto|pgto)\b|pagamento recebido|estorno/.test(norm(x.desc))),posSP=semPag.filter(x=>x.valor>0).length,
    deConta=itens.some(x=>DE_CONTA.test(norm(x.desc))),
    /* quadro com o vencimento, ou coluna de parcela ou de portador: é fatura mesmo com poucas compras */
    tipo=tt!=='conta'?tt:cab.cd||deConta?'conta':cab.venc||cab.fat||(semPag.length&&posSP>=semPag.length*0.8)?'fatura':'conta';
  return{itens,sinal:cab.cd?'negativo':tipo==='fatura'?sinalFatura(itens,cab.tot):'negativo',tipo,venc:tipo==='fatura'?cab.venc:null,totais:tipo==='fatura'&&cab.tot!=null?{fatura:cab.tot}:{},textoCartao:todo,cab}}
/* ---------- planilha Excel (.xlsx): lida aqui mesmo (um .xlsx é um zip de XML), vira CSV e segue o caminho do CSV ---------- */
async function unzipArquivos(buf,quer){
  const u=new Uint8Array(buf),dv=new DataView(buf);let e=-1;
  for(let i=u.length-22;i>=Math.max(0,u.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break}
  if(e<0)throw new Error('zip');
  const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const out={},dec=new TextDecoder('utf-8');
  for(let k=0;k<n;k++){if(dv.getUint32(p,true)!==0x02014b50)break;
    const met=dv.getUint16(p+10,true),tam=dv.getUint32(p+20,true),ln=dv.getUint16(p+28,true),le=dv.getUint16(p+30,true),lc=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
    const nome=dec.decode(u.subarray(p+46,p+46+ln));p+=46+ln+le+lc;if(!quer(nome))continue;
    const ini=off+30+dv.getUint16(off+26,true)+dv.getUint16(off+28,true),dados=u.subarray(ini,ini+tam);
    if(met===0)out[nome]=dec.decode(dados);
    else if(met===8){if(typeof DecompressionStream==='undefined')throw new Error('semzip');
      out[nome]=await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()}}
  return out}
const xmlTexto=s=>s.replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi,(_,d)=>String.fromCodePoint(parseInt(d,16))).replace(/&amp;/g,'&').replace(/_x([0-9A-F]{4})_/gi,(_,d)=>String.fromCharCode(parseInt(d,16)));
/* uma aba da planilha em texto CSV (separador ;) */
function abaCSV(folha,textos,ehData,d1904){
  const col=r=>{let n=0;for(const ch of r.replace(/\d+$/,''))n=n*26+ch.charCodeAt(0)-64;return n-1};
  const linhas=[];
  for(const m of folha.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)){const lin=[];
    for(const c of m[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){const at=c[1],corpo=c[2]||'',ref=(at.match(/\br="([A-Z]+\d+)"/)||[])[1],t=(at.match(/\bt="(\w+)"/)||[])[1],s=+((at.match(/\bs="(\d+)"/)||[])[1]||0);
      const v=(corpo.match(/<v>([\s\S]*?)<\/v>/)||[])[1];let val='';
      if(t==='s')val=v!=null?textos[+v]||'':'';else if(t==='inlineStr')val=[...corpo.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(q=>xmlTexto(q[1])).join('');
      else if(t==='str'||t==='e')val=v!=null?xmlTexto(v):'';else if(t==='b')val=v==='1'?'VERDADEIRO':'FALSO';
      else if(v!=null&&v!==''){const num=Number(v);
        if(isFinite(num)&&ehData(s)&&num>(d1904?18000:20000)&&num<80000){const d=new Date(Math.round((num+(d1904?1462:0)-25569)*86400000));val=pad(d.getUTCDate())+'/'+pad(d.getUTCMonth()+1)+'/'+d.getUTCFullYear()}
        else if(isFinite(num))val=Number.isInteger(num)?String(num):(Math.round(num*100+Math.sign(num)*1e-6)/100).toFixed(2).replace('.',',');else val=v}
      const k=ref?col(ref):lin.length;lin[k]=val.replace(/\s+/g,' ').trim()}
    for(let k=0;k<lin.length;k++)if(lin[k]==null)lin[k]='';
    if(lin.some(x=>x))linhas.push(lin)}
  if(!linhas.length)return'';
  const n=Math.max(...linhas.map(l=>l.length)),q=x=>/[;"\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x;
  return linhas.map(l=>{const a=l.slice();while(a.length<n)a.push('');return a.map(q).join(';')}).join('\n')}
async function lerXLSX(buf){
  let z;try{z=await unzipArquivos(buf,n=>/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/.test(n))}
  catch(e){throw new Error(e&&e.message==='semzip'?'Este aparelho não consegue abrir planilhas do Excel. Atualize o sistema ou salve a planilha como CSV.':'Não foi possível abrir esta planilha. Salve como CSV e tente de novo.')}
  /* tira o prefixo de namespace das tags (<x:row> de alguns programas) */
  for(const k in z)z[k]=z[k].replace(/<(\/?)[A-Za-z_][\w.-]*:(?=[A-Za-z_])/g,'<$1');
  const wb=z['xl/workbook.xml']||'',rels=z['xl/_rels/workbook.xml.rels']||'',d1904=/<workbookPr\b[^>]*date1904="(1|true)"/.test(wb);
  /* abas na ordem da planilha (as ocultas ficam de fora) */
  const alvos=[];for(const sh of wb.matchAll(/<sheet\b[^>]*>/g)){const tag=sh[0];if(/state="(hidden|veryHidden)"/.test(tag))continue;const id=(tag.match(/\br:id="([^"]+)"/)||[])[1];if(!id)continue;
    const rl=[...rels.matchAll(/<Relationship\b[^>]*>/g)].map(x=>x[0]).find(x=>x.includes('Id="'+id+'"'));const tg=rl&&(rl.match(/Target="([^"]+)"/)||[])[1];
    if(tg){const t=tg.replace(/^\//,'');alvos.push(t.startsWith('xl/')?t:'xl/'+t)}}
  const folhas=(alvos.length?alvos:Object.keys(z).filter(k=>/^xl\/worksheets\//.test(k)).sort()).map(k=>z[k]).filter(Boolean);
  if(!folhas.length)throw new Error('Não encontrei nenhuma aba nesta planilha.');
  const textos=[...(z['xl/sharedStrings.xml']||'').matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m=>[...(m[1]||'').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(t=>xmlTexto(t[1])).join(''));
  /* formatos de data (para os números que são datas) */
  const st=z['xl/styles.xml']||'',fmt={};for(const m of st.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g))fmt[m[1]]=xmlTexto(m[2]);
  const xfs=((st.match(/<cellXfs\b[\s\S]*?<\/cellXfs>/)||[''])[0].match(/<xf\b[^>]*>/g)||[]).map(x=>{const m=x.match(/numFmtId="(\d+)"/);return m?+m[1]:0});
  const ehData=s=>{const id=xfs[s];if(id==null)return false;if((id>=14&&id<=22)||(id>=45&&id<=47))return true;const c=fmt[id];return!!c&&/[dy]/i.test(c.replace(/\[[^\]]*\]|"[^"]*"|\\.|_.|\*./g,''))};
  const abas=[];let erro=null;
  for(const f of folhas){const csv=abaCSV(f,textos,ehData,d1904);if(!csv)continue;try{const r=lerCSV(csv);if(r.itens.length)abas.push(r)}catch(e){erro=erro||e}}
  if(!abas.length){if(erro)throw erro;throw new Error('A planilha não tem lançamentos.')}
  /* o Excel, ao converter um PDF, repete páginas em abas diferentes: a aba contida noutra maior é ignorada; a que repete a maior parte
     entra só com o que falta; a que tem poucas linhas em comum (outra página, outro cartão) entra inteira */
  const chave=x=>x.data+'|'+cents(x.valor)+'|'+norm(x.desc),cont={},itens=[];let usadas=0;
  for(const r of abas.slice().sort((a,b)=>b.itens.length-a.itens.length)){
    const aqui={};for(const x of r.itens){const k=chave(x);aqui[k]=(aqui[k]||0)+1}
    let comuns=0;for(const k in aqui)comuns+=Math.min(aqui[k],cont[k]||0);
    /* aba inteira repetida (3 linhas ou mais): fica de fora */
    if(comuns>=3&&comuns>=r.itens.length)continue;usadas++;
    /* repete a maior parte de outra aba: as linhas repetidas saem. Poucas linhas iguais podem ser repetição (o Excel põe a mesma página
       em duas abas) ou lançamentos de verdade (duas corridas iguais no mesmo dia, a mesma compra em dois cartões): entram marcadas,
       e a conferência mostra "repetido em outra aba" já em "Não lançar", para a pessoa decidir */
    const larga=comuns>=3&&comuns*2>=r.itens.length,vis={};
    for(const x of r.itens){const k=chave(x);vis[k]=(vis[k]||0)+1;const rep=vis[k]<=(cont[k]||0);if(rep&&larga)continue;itens.push(rep?Object.assign({},x,{rep:true}):x)}
    for(const k in aqui)cont[k]=Math.max(cont[k]||0,aqui[k])}
  const ach=c=>(abas.find(a=>a.cab[c]!=null)||{cab:{}}).cab[c],
    r=fecharCSV(itens,abas.map(a=>a.textoCartao).join('\n'),{venc:ach('venc')||null,tot:ach('tot'),cd:abas.some(a=>a.cab.cd),fat:abas.some(a=>a.cab.fat)});
  r.formato=usadas>1?'Planilha ('+usadas+' abas)':'Planilha';return r}
function lerExtrato(txt){return /<STMTTRN>/i.test(txt)?lerOFX(txt):lerCSV(txt)}
/* ---------- PDF: o texto vem com a posição de cada pedaço; vira linhas e colunas ---------- */
let pdfjsP=null;
function carregarPdfjs(){
  if(!pdfjsP)pdfjsP=import('../vendor/pdfjs/pdf.min.mjs').then(m=>{m.GlobalWorkerOptions.workerSrc=new URL('../vendor/pdfjs/pdf.worker.min.mjs',location.href).href;return m}).catch(e=>{pdfjsP=null;throw e});
  return pdfjsP}
/* linhas do PDF: [{p,y,t,cel:[{x,x2,s}]}]; senha errada ou pedida vira erro com .senha (1 pedida, 2 errada) */
async function linhasPdf(buf,senha){
  let pdfjs;try{pdfjs=await carregarPdfjs()}catch(_){throw new Error('Não foi possível carregar o leitor de PDF. Confira a conexão e tente de novo.')}
  const tarefa=pdfjs.getDocument({data:new Uint8Array(buf),password:senha||undefined,isEvalSupported:false,disableFontFace:true,stopAtErrors:false});
  let doc;try{doc=await tarefa.promise}
  catch(e){tarefa.destroy();if(e&&e.name==='PasswordException'){const x=new Error('senha');x.senha=e.code===2?2:1;throw x}throw new Error('Não foi possível abrir este PDF.')}
  const out=[];
  try{for(let p=1;p<=Math.min(doc.numPages,80);p++){const pg=await doc.getPage(p),tc=await pg.getTextContent();
      const its=tc.items.filter(i=>i.str&&i.str.trim()).map(i=>({x:i.transform[4],y:i.transform[5],w:i.width||0,h:Math.abs(i.transform[3])||i.height||8,s:i.str}));
      out.push(...montarLinhas(its,p));pg.cleanup()}}
  finally{tarefa.destroy()}
  return out}
/* junta pedaços de texto na mesma altura em linhas, e pedaços próximos em células */
function montarLinhas(its,p){
  its=its.slice().sort((a,b)=>b.y-a.y||a.x-b.x);const grupos=[];
  for(const it of its){const g=grupos[grupos.length-1];if(g&&Math.abs(g.y-it.y)<=Math.max(1.5,Math.min(g.h,it.h)*0.4))g.its.push(it);else grupos.push({y:it.y,h:it.h,its:[it]})}
  return grupos.map(g=>{g.its.sort((a,b)=>a.x-b.x);const cel=[];
    for(const it of g.its){const u=cel[cel.length-1],gap=u?it.x-u.x2:0;
      if(u&&gap<=Math.max(it.h,u.h)*0.9){u.s+=(gap>Math.max(it.h,u.h)*0.12&&!/\s$/.test(u.s)&&!/^\s/.test(it.s)?' ':'')+it.s;u.x2=Math.max(u.x2,it.x+it.w)}
      else cel.push({x:it.x,x2:it.x+it.w,s:it.s})}
    for(const c of cel)c.s=c.s.replace(/\s+/g,' ').trim();
    return{p,y:g.y,h:g.h,t:cel.map(c=>c.s).join('   '),cel:cel.filter(c=>c.s)}})}
/* lançamentos a partir das linhas do PDF (função pura: testável sem o leitor de PDF) */
/* fatura em duas colunas. Página com o cabeçalho da tabela repetido lado a lado ("DATA ... VALOR   DATA ... VALOR"): do cabeçalho
   para baixo a página é lida em duas faixas, a esquerda inteira e depois a direita (um título ou um total numa coluna não se mistura
   com a compra que está na mesma altura na outra). Nas outras páginas, a linha que tem outra data depois de um valor vira duas */
function separarColunas(linhas){const out=[],seg=(l,cel,col2)=>{const o={p:l.p,y:l.y,h:l.h,t:cel.map(q=>q.s).join('   '),cel};if(col2)o.col2=true;return o};
  const eData=c=>/^data$/.test(norm(c.s).trim()),porLinha=l=>{let sg=[],temValor=false;
    for(const c of l.cel){if(temValor&&sg.length&&dataNoInicio(c.s)){out.push(seg(l,sg));sg=[];temValor=false}
      sg.push(c);if(valoresNoTexto(c.s).length)temValor=true}
    if(sg.length)out.push(seg(l,sg))};
  const pags=[];for(const l of linhas){const u=pags[pags.length-1];if(u&&u[0].p===l.p)u.push(l);else pags.push([l])}
  const soValores=cs=>cs.every(c=>!/[a-z]/.test(norm(c.s).replace(/us\$|r\$|usd|brl/g,'')));
  for(const L of pags){let hi=-1,sx=0;
    for(let i=0;i<L.length&&hi<0;i++){const ds=L[i].cel.filter(eData),eVal=c=>/valor|r\$/.test(norm(c.s));
      /* cabeçalho repetido: "DATA ... VALOR" duas vezes, um valor em cada faixa ("Data | Data | Histórico | Valor" de extrato não é) */
      if(ds.length>=2&&!valoresNoTexto(L[i].t).length&&L[i].cel.some(c=>c.x>ds[1].x&&eVal(c))&&L[i].cel.some(c=>c.x>ds[0].x&&c.x<ds[1].x-6&&eVal(c))){hi=i;sx=ds[1].x-6}}
    if(hi<0){for(const l of L)porLinha(l);continue}
    for(let i=0;i<hi;i++)porLinha(L[i]);
    const dir=[];for(let i=hi;i<L.length;i++){const e=L[i].cel.filter(c=>c.x<sx),d=L[i].cel.filter(c=>c.x>=sx);
      /* linha de largura inteira (rótulo à esquerda e só o valor à direita: "Total dos lançamentos atuais ... 900,00", tabela de compras internacionais) fica inteira */
      if(e.length&&d.length&&!e.some(c=>valoresNoTexto(c.s).length)&&!dataNoInicio(d[0].s)&&soValores(d)&&!SECAO_FUTURA.test(norm(e.map(c=>c.s).join(' ')))&&!SECAO_ATUAL.test(norm(e.map(c=>c.s).join(' ')))){const o=seg(L[i],L[i].cel);o.larga=true;out.push(o);continue}
      if(e.length)out.push(seg(L[i],e));if(d.length)dir.push(seg(L[i],d,true))}
    out.push(...dir)}
  return out}
/* seções que não são lançamentos desta fatura (parcelas das próximas) e as que voltam a ser */
const SECAO_FUTURA=/^((compras parceladas|parcelas|lancamentos)\s*-?\s*(das |para as |nas )?proximas faturas|lancamentos futuros|proximas faturas|parcelas futuras|demais faturas)/;
const SECAO_ATUAL=/^(lancamentos:?\s*(compras|produtos|nacionais|internacionais|no cartao)|compras e saques|produtos e servicos|outros lancamentos|lancamentos (nacionais|internacionais)|despesas do mes)/;
function lerLinhasExtrato(linhas0,tipoEscolhido){
  const linhas=separarColunas(linhas0);let futura=false,futTit=null;
  /* cabeçalho: o texto antes do primeiro lançamento (data + valor) ou do título da tabela */
  let fimCab=linhas.findIndex(l=>{const n=norm(l.t);return(/^(data|dt)\b/.test(n)&&/\b(valor|saldo|debito|credito|r\$)/.test(n)&&!valoresNoTexto(l.t).length)||(dataNoInicio(l.cel[0]?l.cel[0].s:'')&&valoresNoTexto(l.t).length)});
  if(fimCab<0)fimCab=Math.min(linhas.length,40);
  const cab0=norm(linhas.slice(0,Math.min(fimCab,60)).map(l=>l.t).join('\n')),detectado=tipoPeloTexto(cab0),tipo=tipoEscolhido||detectado;
  const dataBR=/\b(\d{2})\/(\d{2})\/(\d{4})\b/g,isoDe=m=>m[3]+'-'+m[2]+'-'+m[1];
  /* datas completas num texto, com a posição: "10/12/2026", "10 JAN 2027", "10 de janeiro de 2027" */
  const datasEm=t=>{const nt=norm(t),out=[];for(const m of nt.matchAll(dataBR))if(dataReal(isoDe(m)))out.push({iso:isoDe(m),idx:m.index});
    for(const m of nt.matchAll(/\b(\d{1,2})\s?(?:de\s)?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\.?(?![a-z])\s?(?:de\s)?(\d{4})\b/g)){
      const d=m[3]+'-'+pad(MESES_ABR.indexOf(m[2].slice(0,3))+1)+'-'+pad(+m[1]);if(dataReal(d))out.push({iso:d,idx:m.index})}
    return out.sort((a,b)=>a.idx-b.idx)};
  /* vencimento (só fatura): a data depois da palavra "vencimento" na mesma linha; se o rótulo está sozinho (quadro com
     "Fechamento | Vencimento | Total" e as datas na linha de baixo), a data que está na coluna do rótulo */
  let venc=null;
  if(tipo==='fatura')for(let i=0;i<linhas.length&&!venc;i++){const L=linhas[i],n=norm(L.t),k=n.search(/vencimento|\bvence\b|\bvenc\b/);if(k<0)continue;
    const depois=datasEm(L.t).find(q=>q.idx>k);if(depois){venc=depois.iso;break}
    const cr=L.cel.find(c=>/vencimento|\bvence\b|\bvenc\b/.test(norm(c.s)))||L.cel[0],cx=(cr.x+cr.x2)/2;
    for(const l of[linhas[i+1],linhas[i+2]].filter(Boolean)){const cs=l.cel.flatMap(c=>datasEm(c.s).map(q=>({iso:q.iso,dx:Math.abs((c.x+c.x2)/2-cx)})));
      if(cs.length){cs.sort((a,b)=>a.dx-b.dx);venc=cs[0].iso;break}}}
  /* ano das datas sem ano: o vencimento da fatura, ou a data completa mais recente que não esteja muito no futuro */
  const lim=addDias(hoje(),60),completas=[];for(const l of linhas)for(const m of l.t.matchAll(dataBR)){const d=isoDe(m);if(dataReal(d)&&d<=lim)completas.push(d)}
  completas.sort();const ref=venc||completas[completas.length-1]||hoje(),folga=venc?0:10;
  /* colunas pelo cabeçalho (vale para as linhas seguintes, também nas páginas seguintes) */
  let cols=null;const totais={};const itens=[];let curData=null,semSinal=true,temDC=false;
  const papel=s=>{const n=norm(s);return /saldo/.test(n)?'saldo':/(us\$|dolar|usd|u\$)/.test(n)?'usd':/^(debito|debitos|saida|saidas|retirada)s?\b/.test(n)?'debito':/^(credito|creditos|entrada|entradas|deposito)s?\b/.test(n)?'credito':/(valor|r\$|^em reais)/.test(n)?'valor':null};
  /* tab: faixa horizontal da tabela de lançamentos (pelo cabeçalho); o que fica fora dela é outro quadro da página
     (na fatura do Itaú, à direita: encargos, limites e parcelas das próximas faturas) */
  let tab=null,duas=null,esq=null,curCab=false,secSinal=0,pendTot=null,ultLinha=null,ultItem=null;const diarios=[];
  const TIT_RESUMO=/^(resumo|totais|demonstrativo|posicao (consolidada|financeira)|informacoes (complementares|adicionais|gerais))\b/;
  for(const l0 of linhas){const n0=norm(l0.t);
    const cab=l0.cel.map(c=>({c,papel:papel(c.s)})).filter(x=>x.papel);
    /* cabeçalho da tabela: define as colunas e volta a contar depois de uma seção de próximas faturas */
    if(/\b(data|dt)\b/.test(n0)&&cab.length&&!valoresNoTexto(l0.t).length){const x0=Math.min(...l0.cel.map(c=>c.x)),x1=Math.max(...l0.cel.map(c=>c.x2));
      if(tab&&x0>tab.x1&&!l0.col2)continue;/* cabeçalho de outro quadro, todo à direita da tabela */
      /* a segunda coluna da página continua "próximas faturas" se o título dessa seção está nela, acima deste cabeçalho */
      const cs=cab.map(x=>({papel:x.papel,cx:(x.c.x+x.c.x2)/2,x2:x.c.x2}));
      /* na página seguinte (sem cabeçalho) valem as duas colunas juntas, não só a da direita */
      if(!l0.col2)esq={p:l0.p,x0,cols:cs};
      duas=l0.col2&&esq&&esq.p===l0.p&&esq.x0<x0?{p:l0.p,tab:{x0:esq.x0,x1:Math.max(x1,duas&&duas.p===l0.p?duas.tab.x1:x1)},cols:esq.cols.concat(cs)}:null;
      futura=!!(l0.col2&&futTit&&futTit.p===l0.p&&(futTit.x>=x0-30||(futura&&!futTit.fechada)));
      tab={x0,x1,p:l0.p};ultLinha=l0;cols=cs;continue}
    if(duas&&l0.p!==duas.p){tab=Object.assign({p:l0.p},duas.tab);cols=duas.cols;duas=null}
    const cel=tab&&!l0.larga?l0.cel.filter(c=>c.x>=tab.x0-30&&c.x<tab.x1+6):l0.cel;if(!cel.length)continue;
    const l=cel===l0.cel?l0:{p:l0.p,y:l0.y,h:l0.h,t:cel.map(c=>c.s).join('   '),cel},n=norm(l.t);
    const semValor=!valoresNoTexto(l.t).length;
    if(semValor&&SECAO_FUTURA.test(n)){futura=true;futTit={p:l.p,x:l.cel[0].x};continue}if(semValor&&SECAO_ATUAL.test(n)){futura=false;futTit=null}
    if(futura){if(futTit&&/^total\b.*proximas faturas/.test(n))futTit.fechada=true;continue}
    /* extrato que separa as entradas das saídas (Nubank: "Total de entradas", "Total de saídas") */
    if(curData||dataNoInicio(l.cel[0]?l.cel[0].s:'')){if(/\btotal de entradas\b|^entradas$/.test(n))secSinal=1;else if(/\btotal de saidas\b|^saidas$/.test(n))secSinal=-1}
    /* totais e saldos para a conferência */
    const vals=valoresNoTexto(l.t);
    /* rótulo do total sozinho na linha: o valor vem na linha de baixo, na mesma coluna */
    if(!vals.length&&/total (desta|da) fatura(?! anterior)|valor total (desta|da) fatura/.test(n)&&totais.fatura==null){const cr=l.cel.find(c=>/total/.test(norm(c.s)))||l.cel[0];pendTot={cx:(cr.x+cr.x2)/2,resta:2}}
    else if(pendTot&&vals.length){const cs=l.cel.flatMap(c=>valoresNoTexto(c.s).map(v=>({v:v.v,dx:Math.abs((c.x+c.x2)/2-pendTot.cx)})));cs.sort((a,b)=>a.dx-b.dx);if(cs.length&&totais.fatura==null)totais.fatura=Math.abs(cs[0].v);pendTot=null}
    else if(pendTot&&!--pendTot.resta)pendTot=null;
    if(vals.length){const ult=vals[vals.length-1].v;
      if(/total (desta|da) fatura(?! anterior)|valor total (desta|da) fatura|^total a pagar/.test(n)&&!/anterior/.test(n)&&totais.fatura==null)totais.fatura=Math.abs(ult);
      else if(/total dos lancamentos atuais|lancamentos atuais|total de lancamentos|total das compras|total de compras/.test(n)&&totais.lancamentos==null)totais.lancamentos=Math.abs(ult);
      else if(/saldo (anterior|inicial)/.test(n)&&totais.saldoAnterior==null)totais.saldoAnterior=ult;
      else if(/saldo (final|atual|em conta)|^saldo do dia|saldo total|saldo disponivel/.test(n))totais.saldoFinal=ult}
    const dn=dataNoInicio(l.cel[0]?l.cel[0].s:l.t);
    let resto=l.cel.slice();if(dn){const s=resto[0].s.slice(dn.len).trim();resto=s?[Object.assign({},resto[0],{s})].concat(resto.slice(1)):resto.slice(1)}
    const data=dn?dataComAno(dn.d,dn.m,dn.y,ref,folga):null;
    /* só a data na linha: cabeçalho do dia ("05 DEZ") para as linhas seguintes */
    if(dn&&!vals.length){const rs=resto.map(c=>c.s).join(' ').trim(),hm=rs.match(/^\d{2}:\d{2}\s+(\S.{2,})$/);
      /* "01/12 10:22 Padaria do Zé" logo abaixo do lançamento (Banco do Brasil): é o nome de quem recebeu o Pix */
      if(hm&&ultItem&&ultLinha&&ultLinha.p===l.p&&ultLinha.item===ultItem&&Math.abs(ultLinha.y-l.y)<=2.5*(l.h||10)&&!ultItem.det){ultItem.desc+=' '+hm[1];ultItem.det=1}
      else if(data&&rs.length<3){curData=data;curCab=true}continue}
    /* título de quadro de resumo ("Resumo do período", "Totais"): o que vem abaixo não é lançamento */
    if(!vals.length){if(TIT_RESUMO.test(n))ultLinha=null;else if(ultLinha&&ultLinha.p===l.p&&Math.abs(ultLinha.y-l.y)<=2.5*(l.h||10))ultLinha=l;continue}
    /* linha sem data só é lançamento no formato com a data como título do dia ("05 DEZ" sozinho na linha) */
    /* extrato da conta: sem data, só a linha logo abaixo de um lançamento do mesmo dia (rodapé e quadros de limite ficam de fora) */
    const colada=!!ultLinha&&ultLinha.p===l.p&&Math.abs(ultLinha.y-l.y)<=2.5*(l.h||10);
    if(data){curData=data;curCab=false}else if(tipo==='fatura'?!curCab&&!(tab&&/^(repasse (de )?)?iof\b/.test(n)):!curCab&&!colada)continue;
    else if(tipo!=='fatura'&&!curCab&&/^(entradas|saidas|resumo)\b/.test(n)){ultLinha=null;continue}
    const d=data||curData;if(!d)continue;ultLinha=l;
    /* valores de cada célula, com o papel da coluna mais próxima */
    const vs=[],desc=[];
    for(const c of resto){const vc=valoresNoTexto(c.s);if(!vc.length){desc.push(c.s);continue}
      let pap=null,bd=1e9;if(cols){const cx=(c.x+c.x2)/2;let best=null;for(const k of cols){const dd=Math.min(Math.abs(k.cx-cx),Math.abs(k.x2-c.x2));if(dd<bd){bd=dd;best=k}}if(best&&bd<60)pap=best.papel}
      const antes=c.s.slice(0,vc[0].ini).trim();if(antes&&!/^(R\$|US\$|-|\+)$/i.test(antes))desc.push(antes);
      for(const v of vc)vs.push({v:v.v,dc:v.dc,pap,bd})}
    const descTxt=desc.join(' ').replace(/\s+/g,' ').trim();const nd=norm(descTxt);
    /* data só com o saldo (saldo do fim do dia, no extrato do Itaú): serve para a conferência */
    if(!descTxt){if(data&&vs.length&&vs.every(x=>x.pap==='saldo'))diarios.push({data,v:vs[vs.length-1].v});continue}
    if(LINHA_RESUMO.test(nd.replace(/^[^a-z0-9]+/,''))||!/[a-z].*[a-z]/.test(nd))continue;
    let valor=null;
    const deCol=vs.filter(x=>x.pap==='valor'||x.pap==='debito'||x.pap==='credito');
    /* coluna "valor": um valor por linha (o segundo é de outro quadro na mesma altura) */
    if(deCol.length){valor=0;const dv=deCol.filter(x=>x.pap==='valor').sort((a,b)=>a.bd-b.bd)[0];for(const x of deCol){if(x.pap==='valor'&&x!==dv)continue;valor+=x.pap==='debito'?-Math.abs(x.v):x.pap==='credito'?Math.abs(x.v):x.v}if(deCol.some(x=>x.pap!=='valor'))semSinal=false}
    else{const util=vs.filter(x=>x.pap!=='saldo'&&x.pap!=='usd');if(util.length)valor=util[0].v}
    if(!valor)continue;
    if(vs.some(x=>x.dc))temDC=true;if(valor<0)semSinal=false;
    const sl=vs.find(x=>x.pap==='saldo')||(!cols&&vs.length>=2?vs[vs.length-1]:null);
    ultItem={data:d,valor,desc:descTxt,ref:'',saldo:sl&&sl!==vs[0]?sl.v:null,sec:secSinal};ultLinha.item=ultItem;itens.push(ultItem)}
  if(!itens.length)throw new Error('Não encontrei lançamentos neste PDF. Ele pode ser uma imagem (escaneado) ou ter um formato diferente: tente o OFX ou o CSV do banco.');
  /* valores sem sinal no extrato da conta: o sinal vem da diferença entre o saldo de uma linha e o da anterior */
  let sem=tipo!=='fatura'&&semSinal&&!temDC;
  if(sem){let ant=totais.saldoAnterior!=null?totais.saldoAnterior:null,acertos=0;
    for(const x of itens){if(x.saldo!=null&&ant!=null){const d=Math.round((x.saldo-ant)*100);if(Math.abs(d)===Math.round(Math.abs(x.valor)*100)){x.valor=d<0?-Math.abs(x.valor):Math.abs(x.valor);x.ok=1;acertos++}}if(x.saldo!=null)ant=x.saldo}
    /* o que o saldo não explicou: o sinal da seção (entradas/saídas) ou saída (o mais comum), com o aviso para conferir */
    if(itens.every(x=>x.ok||x.sec))sem=false;for(const x of itens)if(!x.ok)x.valor=x.sec===1?Math.abs(x.valor):-Math.abs(x.valor)}
  for(const x of itens){delete x.saldo;delete x.ok;delete x.sec;delete x.det}
  /* fatura: compras sem sinal (ou com sinal de menos, em alguns bancos) */
  const sinal=tipo==='fatura'?sinalFatura(itens,totais.lancamentos!=null?totais.lancamentos:totais.fatura):'negativo';
  /* saldos do fim de cada dia: do primeiro ao último dia, sem depender de "saldo anterior" impresso */
  if(diarios.length>=2){diarios.sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:0);totais.diaIni=diarios[0];totais.diaFim=diarios[diarios.length-1]}
  return{itens,sinal,tipo,detectado,venc,totais,formato:'PDF',semSinal:sem,textoCartao:cab0,linhas:linhas0}}
async function lerPdfExtrato(buf,senha){return lerLinhasExtrato(await linhasPdf(buf,senha))}
/* código fixo por lançamento do extrato: importar o mesmo arquivo de novo não duplica */
function hashTxt(t){let a=0x811c9dc5,b=0x01000193;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519)}return(a>>>0).toString(36)+(b>>>0).toString(36)}
/* palavras do extrato -> categoria. Decide a palavra que aparece PRIMEIRO na descrição (o nome da loja vem antes do resto: "DROGARIA SP DELIVERY" é farmácia,
   "PADARIA PAO E LANCHES" é padaria); empate: a mais comprida ("UBER *EATS" é delivery, "UBER *TRIP" é Uber). Junta com o reconhecimento da nota
   (Categoria.lojaPos), para o extrato e a nota darem a mesma resposta. Marcas com nome de palavra comum (Vivo, Claro, Tim, Oi, Sky, Net) só no começo
   ou com o nome da empresa */
const INI_CONTA='(?:^|deb(?:ito)? aut\\w* |da |pagto |pgto |pag |pagamento |conta )';
const PALAVRAS_CAT=[[/mercado ?livre|mercadolivre|mercado ?pago|amazon|shopee|magalu|magazine ?luiza|aliexpress|shein|americanas|\btemu\b/,'Compras online'],[/supermerc|mercado|atacad|assai|atacadao|carrefour|pao de acucar|hortifruti|sacolao|big box|dia%|extra hiper/,'Mercado'],
  [/ifood|rappi|aiqfome|ze delivery|uber ?\*? ?eats|lanchonete|lanches|burger|burguer|hamburgu|mc ?donald|bobs|subway|habibs|giraffas|pastel|hot dog|cachorro quente|delivery|bk brasil|burger king|dogao|china in box|spoleto/,'iFood e lanches'],
  [/sorvete|sorveteria|acai|\btop aca|doceria|cacau show|kopenhagen/,'Sorveteria e doces'],[/padaria|panific|confeitaria|cafeteria|\bcafe\b/,'Padaria'],
  [/restaurante|pizza|churrasc|sushi|self service|rodizio/,'Restaurante'],[/\bbar\b|boteco|choperia|\bpub\b/,'Bares e happy hour'],
  [/drogaria|farmacia|droga ?raia|\braia\b|drogasil|\brd saude|\bdroga\b|pague menos|panvel/,'Farmácia'],[/uber|99 ?app|99pop|cabify|indriver/,'Uber e apps de transporte'],[/posto|combust|shell|ipiranga|petrobras|br mania|\bale\b/,'Combustível'],
  [/netflix|spotify|prime video|disney|hbo|max\.com|youtube|globoplay|deezer|apple\.com|icloud|google one|paramount/,'Assinaturas e streaming'],
  [/universida|faculdade|centro universitario|\bestacio\b|anhanguera|\bunip\b|uniceub|mensalidade escolar/,'Faculdade'],[/igreja|paroquia|dizimo|\boferta\b|congregacao/,'Dízimos e ofertas'],[/consigaz|ultragaz|liquigas|supergasbras|copagaz|nacional gas|\bgas (glp|de cozinha)/,'Gás de cozinha'],
  [/\benel\b|neoenergia|cemig|copel|celesc|coelba|equatorial|energisa|cpfl|\bceb\b|conta de luz/,'Energia elétrica'],[/caesb|sabesp|copasa|cedae|sanepar|embasa|compesa|saneago/,'Água e esgoto'],
  [new RegExp(INI_CONTA+'sky\\b|sky (brasil|tv|servicos)|'+INI_CONTA+'(claro|oi|vivo) tv\\b|tv por assinatura|tv a cabo'),'TV a cabo'],[/internet (do |de |no )?celular|internet movel|pacote de (dados|internet)|dados moveis/,'Internet celular'],[new RegExp(INI_CONTA+'net\\b|vivo fibra|claro net|net virtua|net servicos|net combo|brisanet|internet|banda larga'),'Internet residencial'],
  [new RegExp(INI_CONTA+'(vivo|claro|tim|oi)\\b|\\b(vivo|claro|tim|oi) (s ?a|movel|celular|fixo|pos|controle|telecom|brasil)\\b|recarga (de )?celular|telefonia'),'Celular (pós-pago)'],
  [/condominio|aluguel(?! de (carros?|veiculos?|roupas?|trajes?|brinquedos?|equipamentos?|maquinas?|festas?))|imobiliaria/,'Aluguel e condomínio'],
  [/detran|ipva|licenciamento/,'IPVA e licenciamento'],[/multas? (de )?transito|infracao de transito|auto de infracao/,'Multas'],[/cartorio|tabeli/,'Documentos e cartório'],[/odonto|dentista|ortodon/,'Dentista'],[/psicolog|terapia|terapeuta/,'Terapia e psicólogo'],
  [/veterin/,'Veterinário'],[/steam|playstation|\bpsn\b|xbox|nintendo|google play|riot games|epic games|garena|roblox/,'Jogos e apps'],[/diarista|faxina/,'Diarista e serviços domésticos'],[/academia|smart ?fit|bluefit|crossfit|wellhub|gympass|totalpass|natacao/,'Academia e esportes'],
  [/estacion|sem parar|conectcar|veloe|pedagio/,'Estacionamento e pedágio'],[/parque (aquatico|de diversoes|tematico)|zoologico|aquario|museu|beto carrero|hopi hari|beach park/,'Passeios e parques'],[/cinema|ingresso|cinemark|teatro|\bshow\b/,'Lazer'],[/pet ?shop|petz|cobasi/,'Pets'],
  [/hotel|airbnb|booking|latam|gol linhas|azul linhas|decolar/,'Viagens'],[/tarifa|\btar\b|pacote (de )?serv|cesta (de )?serv|anuidade|juros|iof\b|encargos/,'Tarifas bancárias e juros']];
/* prefixo da maquininha ou do intermediário ("MERCADO PAGO*PADARIA", "PG *TON LANCHES"): a loja é o que vem depois do "*" */
const semIntermediario=n=>{for(let k=0;k<2;k++)n=n.replace(/^(mercado ?pago|mercadopago|mp|pg|pag|pagseguro|sumup|picpay|ton|stone|cielo|getnet|ec|ebanx|paypal)\s?\*\s?/,'');return n};
/* as categorias que servem para a descrição, da palavra que aparece primeiro para a última */
function palavrasDaDesc(n){const x=semIntermediario(n),ach=[];
  PALAVRAS_CAT.forEach((p,k)=>{const r=p[0].exec(x);if(r)ach.push({i:r.index,t:r[0].length,k,c:p[1]})});
  const lp=typeof Categoria==='object'?Categoria.lojaPos(x):null;if(lp)ach.push({i:lp.i,t:lp.t,k:PALAVRAS_CAT.length,c:lp.c});
  return ach.sort((a,b)=>a.i-b.i||b.t-a.t||a.k-b.k).map(a=>a.c)}
const semDataFim=n=>n.replace(/\s?\d{2}[\/ ]\d{2}$/,'').trim();
function adivinharCategoria(desc,aprendido){const conf=cfg(),c=conf.categorias,n=norm(desc),n2='\u0001'+semDataFim(n);
  /* regra escrita em Ajustes ("descrição com IFOOD → Restaurante"): vale antes de tudo; entre duas que servem, a de texto mais comprido */
  {const rs=(conf.regrasCat||[]).filter(r=>r&&r.t&&c.includes(r.c)&&n.includes(norm(r.t))).sort((a,b)=>norm(b.t).length-norm(a.t).length);if(rs.length)return rs[0].c}
  if(aprendido[n]&&c.includes(aprendido[n]))return aprendido[n];
  if(aprendido[n2]&&c.includes(aprendido[n2]))return aprendido[n2];
  /* a categoria da palavra, ou a mais próxima que a pessoa tem (Gás de cozinha → Casa e manutenção; iFood e lanches → Restaurante e delivery) */
  for(const cat of palavrasDaDesc(n)){const x=c.includes(cat)?cat:Categoria.naLista(cat,c);if(x)return x}
  return c.includes('Outros')?'Outros':c[0]}
/* espera os anos das datas do arquivo carregarem, para reconhecer o que já foi lançado */
function esperarAnos(anos){for(const y of anos)ensureYear(y);const keys=anos.flatMap(y=>['gastos','entradas','contas'].map(c=>keyOf(c,y)));
  return new Promise(res=>{const t0=Date.now();(function ver(){if(!faltando(keys).length||Date.now()-t0>10000)return res(!faltando(keys).length);setTimeout(ver,200)})()})}
/* forma de pagamento usada para cada tipo de documento */
function formaDoTipo(tipo){const f=cfg().formas;
  if(tipo==='fatura')return f.find(isCredito)||'Crédito';
  if(tipo==='beneficio')return f.find(x=>/vale|alimenta|refei|benef|\b(vr|va)\b|ticket|sodexo|alelo|caju|flash|pluxee|swile/.test(norm(x)))||'Vale-alimentação';
  return f.find(x=>isDebito(x))||(f.includes('Pix')?'Pix':f[0]||'Débito')}
/* no extrato da conta, cada saída tem a forma dela: Pix ou débito */
function formaDaLinha(desc,tipo){const f=cfg().formas;if(tipo!=='conta')return formaDoTipo(tipo);
  return /\bpix\b/.test(norm(desc))&&f.includes('Pix')?'Pix':formaDoTipo('conta')}
function abrirImportarJa(){
  const dlg=$('#dlg'),c=cfg(),err=h('p',{class:'err',hidden:true,role:'alert'}),info=h('p',{class:'note imp-detect','aria-live':'polite',hidden:true});
  const tipo=h('select',{id:'imp-tipo'},[['conta','Extrato da conta'],['fatura','Fatura do cartão'],['beneficio','Cartão alimentação/refeição']].map(([v,l])=>h('option',{value:v},l)));
  const cartao=h('select',{id:'imp-cartao'},[['','Sem cartão definido']].concat(c.cartoes.map(x=>[x,x])).map(([v,l])=>h('option',{value:v},l)));
  const quem=h('select',{id:'imp-quem'},c.pessoas.map(x=>h('option',{value:x,selected:x===quemDefault()},x)));
  const local=h('select',{id:'imp-local'},[['','Não informar']].concat(locais().map(l=>[l.id,localRot(l)])).map(([v,l])=>h('option',{value:v,selected:v===localDefault()},l)));
  const mesFat=h('input',{type:'month',id:'imp-mesfat'});
  const formaSel=h('select',{id:'imp-forma'}),wForma=h('div',{class:'fld',hidden:true},h('label',{for:'imp-forma'},'Forma de pagamento'),formaSel);
  const formasDo=t=>t==='fatura'?c.formas.filter(isCredito):t==='beneficio'?c.formas.filter(x=>!isCredito(x)&&/vale|alimenta|refei|benef|\b(vr|va)\b|ticket|sodexo|alelo|caju|flash|pluxee|swile/.test(norm(x))):[];
  const senha=h('input',{type:'password',id:'imp-senha',autocomplete:'off'});
  const wLocal=h('div',{class:'fld',hidden:true},h('label',{for:'imp-local'},'Local (conta ou cartão do extrato)'),local);
  const wCart=h('div',{class:'fld',hidden:true},h('label',{for:'imp-cartao'},'Cartão'),cartao);
  const wMes=h('div',{class:'fld',hidden:true},h('label',{for:'imp-mesfat'},'Fatura de (mês do vencimento)'),mesFat,h('small',{class:'hint'},'Todas as compras do arquivo vão para esta fatura. Vazio: cada compra vai para a fatura pela data dela.'));
  const avisoSenha=h('p',{class:'err',role:'alert',hidden:true});
  const wSenha=h('div',{class:'fld',hidden:true},h('label',{for:'imp-senha'},'Senha do PDF'),senha,h('small',{class:'hint'},'A mesma que o banco pede para abrir o arquivo. Ela não é guardada.'),avisoSenha);
  /* botão próprio (como na cópia de segurança): o campo de arquivo do navegador é pequeno e mostra texto em inglês no iPhone */
  const arq=h('input',{type:'file',id:'imp-arq',class:'arq-campo','aria-label':'Escolher o arquivo do extrato ou da fatura','aria-describedby':'imp-arq-nome',accept:'.csv,.ofx,.txt,.pdf,.xlsx,text/csv,application/pdf,application/x-ofx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const btnLer=h('button',{type:'submit',class:'btn primary'},'Conferir lançamentos');
  let lido=null,lendo=null;const mexeu={};
  const atual=deQuem=>{const t=tipo.value,fs=formasDo(t),ant=formaSel.value,pad0=formaDoTipo(t);formaSel.replaceChildren(...fs.map(x=>h('option',{value:x},x)));if(fs.length)formaSel.value=fs.includes(ant)?ant:fs.includes(pad0)?pad0:fs[0];wForma.hidden=fs.length<2;
    wCart.hidden=t!=='fatura'||!c.cartoes.length;wMes.hidden=t!=='fatura';wLocal.hidden=t==='fatura'||!locais().length;
    /* extrato do vale vai para o local do vale; extrato da conta não vai para o vale */
    if(!mexeu.local&&locais().length&&t!=='fatura'){const bom=l=>t==='beneficio'?l.tipo==='beneficio':l.tipo!=='beneficio',atu=localDe(local.value),ok=atu&&bom(atu);
      /* ao trocar "De quem", o local passa a ser o da pessoa (a conta corrente antes da poupança e da carteira) */
      if(!ok||deQuem){const cand=locais().filter(bom).sort((a,b)=>(a.tipo==='conta'?0:1)-(b.tipo==='conta'?0:1)),l=cand.find(x=>x.dono===quem.value)||(ok?atu:cand[0]);if(l)local.value=l.id;else if(t==='beneficio')local.value=''}}};
  /* o que o usuário escolheu à mão não é trocado pelo que o arquivo sugere */
  for(const[k,el]of[['tipo',tipo],['cartao',cartao],['mes',mesFat],['local',local]])el.addEventListener('change',()=>{mexeu[k]=1});
  quem.addEventListener('change',()=>atual(true));
  /* mês da fatura e cartão tirados do arquivo, sem trocar o que foi escolhido à mão */
  const preencherFatura=(venc,texto)=>{if(venc&&!mexeu.mes)mesFat.value=venc.slice(0,7);
    if(texto&&!mexeu.cartao){const tx=' '+norm(texto).replace(/[^a-z0-9]+/g,' ')+' ';
      let ks=c.cartoes.filter(x=>{const w=norm(x).replace(/[^a-z0-9]+/g,' ').trim();return w&&(tx.includes(' '+w+' ')||tx.includes(' '+w+'card '))});
      ks=ks.filter(x=>!ks.some(y=>y!==x&&norm(y).includes(norm(x))));if(ks.length===1)cartao.value=ks[0]}};
  /* tipo trocado à mão para fatura num arquivo que o app leu como extrato: relê o vencimento e o cartão na hora */
  tipo.addEventListener('change',()=>{if(lido&&tipo.value==='fatura'&&lido.tipo!=='fatura'){let v=lido.cab?lido.cab.venc:null,tx=lido.textoCartao;
      if(lido.linhas)try{const r2=lerLinhasExtrato(lido.linhas,'fatura');v=r2.venc;tx=r2.textoCartao}catch(_){}
      preencherFatura(v,tx)}atual()});
  const arqN=h('span',{class:'note arq-nome',id:'imp-arq-nome'},'Nenhum arquivo escolhido');
  const lerArquivo=async()=>{err.hidden=true;avisoSenha.hidden=true;lido=null;const f=arq.files[0];if(!f){info.hidden=true;return}
    const ehPdf=/\.pdf$/i.test(f.name)||f.type==='application/pdf',ehXls=/\.xlsx$/i.test(f.name);
    if(/\.xls$/i.test(f.name)){err.textContent='Planilha no formato antigo do Excel (.xls): abra no Excel e salve como .xlsx ou CSV.';err.hidden=false;info.hidden=true;return}
    if(f.size>(ehPdf?20e6:5e6)){err.textContent='Arquivo grande demais (máximo '+(ehPdf?'20':'5')+' MB).';err.hidden=false;info.hidden=true;return}
    info.textContent='Lendo o arquivo…';info.hidden=false;btnLer.disabled=true;
    try{let r;
      if(ehPdf)r=await lerPdfExtrato(await f.arrayBuffer(),senha.value||undefined);
      else if(ehXls)r=await lerXLSX(await f.arrayBuffer());
      else{const buf=await f.arrayBuffer();let txt;try{txt=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(_){txt=new TextDecoder('windows-1252').decode(buf)}
        if(/^%PDF/.test(txt.slice(0,5)))r=await lerPdfExtrato(buf,senha.value||undefined);else r=lerExtrato(txt)}
      if(!dlg.open||!dlg.contains(arq)||arq.files[0]!==f)return;
      lido=r;wSenha.hidden=true;
      if(r.tipo&&!mexeu.tipo)tipo.value=r.tipo;
      /* cartão citado no cabeçalho do arquivo: o nome cadastrado em Ajustes como palavra inteira; na dúvida, nenhum */
      if(r.tipo==='fatura')preencherFatura(r.venc,r.textoCartao);
      const nomes={conta:'extrato da conta',fatura:'fatura do cartão',beneficio:'extrato do cartão alimentação/refeição'};
      info.textContent=r.formato+': '+r.itens.length+(r.itens.length===1?' lançamento':' lançamentos')+', parece '+nomes[r.tipo||'conta']+(r.venc?' com vencimento em '+dataBR(r.venc):'')+'. Confira o tipo abaixo.';
      atual()}
    catch(e){if(!dlg.open||arq.files[0]!==f)return;info.hidden=true;
      if(e&&e.senha){wSenha.hidden=false;avisoSenha.textContent=e.senha===2?'Senha incorreta. Digite de novo e toque em "Conferir lançamentos".':'Este PDF tem senha. Digite a senha e toque em "Conferir lançamentos".';avisoSenha.hidden=false;try{senha.focus()}catch(_){}}
      else{err.textContent=e&&e.message||'Não foi possível ler o arquivo.';err.hidden=false}}
    finally{btnLer.disabled=false}};
  /* arquivo novo: começa do zero (o mês e o cartão do arquivo anterior não valem para este) */
  arq.addEventListener('change',()=>{arqN.textContent=arq.files[0]?arq.files[0].name:'Nenhum arquivo escolhido';senha.value='';wSenha.hidden=true;for(const k in mexeu)delete mexeu[k];mesFat.value='';cartao.value='';tipo.value='conta';atual();lendo=lerArquivo()});
  const ir=async ev=>{ev.preventDefault();
    if(!arq.files[0]){err.textContent='Escolha o arquivo do extrato ou da fatura.';err.hidden=false;return}
    if(lendo)await lendo;
    /* lido agora (depois da senha): mostra o que foi reconhecido antes de seguir */
    if(!lido){lendo=lerArquivo();await lendo;return}
    const f=arq.files[0],t=tipo.value,mf=t==='fatura'&&mesReal(mesFat.value)?mesFat.value:'';let r=lido;
    /* PDF: o tipo escolhido muda a leitura (sinal dos valores, vencimento) */
    if(r.linhas&&t!==r.tipo){try{r=lerLinhasExtrato(r.linhas,t)}catch(e){err.textContent=e.message;err.hidden=false;return}}
    /* CSV e planilha: o sinal foi escolhido pelo tipo que o app adivinhou; com outro tipo ele é refeito (extrato: saída é o valor negativo) */
    else if(r.cab&&t!==r.tipo){
      r=Object.assign({},r,{tipo:t,sinal:r.cab.cd||t!=='fatura'?'negativo':sinalFatura(r.itens,r.cab.tot),venc:t==='fatura'?r.cab.venc||null:null,totais:t==='fatura'&&r.cab.tot!=null?{fatura:r.cab.tot}:{}})}
    btnLer.disabled=true;let completo=true;
    try{completo=await esperarAnos([...new Set(r.itens.flatMap(x=>{const m=x.data.slice(0,7);return[anoDe(m),anoDe(addMes(m,2)),anoDe(addMes(m,-1))]}).concat(mf?[anoDe(mf)]:[]))])}
    finally{btnLer.disabled=false}
    if(!dlg.open||!dlg.contains(arq)||arq.files[0]!==f)return;
    /* sem os lançamentos antigos na tela, o app não sabe o que já foi lançado: não segue, para não lançar em dobro */
    if(completo===false){err.textContent='Ainda não foi possível carregar todos os lançamentos (conexão lenta). Espere um pouco e toque de novo em "Conferir lançamentos".';err.hidden=false;return}
    revisar(r,{tipo:t,forma:formasDo(t).includes(formaSel.value)?formaSel.value:formaDoTipo(t),cartao:t==='fatura'?cartao.value:'',mesFatura:mf,quem:quem.value,local:t==='fatura'?'':localValido(local.value)})};
  dlg.replaceChildren(h('form',{novalidate:true,onsubmit:ir},h('h2',{id:'dlg-title'},'Importar extrato ou fatura'),
    h('p',{class:'note'},'Baixe no app ou no site do banco o extrato da conta, a fatura do cartão ou o extrato do cartão alimentação, em OFX, CSV, PDF ou planilha do Excel (.xlsx). O arquivo é lido aqui no aparelho; você confere tudo antes de lançar, e importar o mesmo arquivo de novo não duplica nada.'),
    h('div',{class:'fld'},h('span',{class:'lbl'},'Arquivo (OFX, CSV, PDF ou planilha do Excel)'),h('div',{class:'arq-linha'},h('label',{class:'btn arq-bt'},'Escolher arquivo',arq),arqN)),info,wSenha,
    h('div',{class:'fld'},h('label',{for:'imp-tipo'},'O que é este arquivo'),tipo),
    wForma,wCart,wMes,wLocal,h('div',{class:'fld'},h('label',{for:'imp-quem'},'De quem'),quem),err,
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn ghost',onclick:()=>dlg.close()},'Cancelar'),btnLer)));
  atual();mostraDlg(dlg);
}
/* linha do extrato que é pagamento de fatura (o valor sai da conta quando a fatura é marcada como paga, não como gasto) */
const CARTAO_TERMO=/cart(ao|oes)|\bcart\b|credito|\bcard\b|nubank|\bnu\b|\bitau\b|itaucard|\binter\b|santander|bradesco|bradescard|\bc6\b|\bxp\b|picpay|mercado ?pago|ourocard|\bbb\b|\bcaixa\b|\bneon\b|\bnext\b|sicoob|sicredi|\bbtg\b|digio|credicard|hipercard|\bvisa\b|\bmaster(card)?\b|\belo\b|amex|porto ?seguro|will bank|\bpan\b|carrefour|atacadao|riachuelo|renner|marisa|\bc ?& ?a\b|pernambucanas|havan|\bzara\b/;
/* "Pagamento de fatura" sozinho (Nubank), seguido de data/número ou do nome do cartão; "PAG FATURA CEMIG" (conta de luz) e seguros/planos de saúde não */
const PAG_FATURA={test(n){
  n=n.replace(/\s+/g,' ');if(/saude|seguro|segurad|odonto|\bplano\b/.test(n)&&!/cart(ao|oes)|credito/.test(n))return false;
  /* saída que é gasto por natureza: Pix/TED para alguém, compra, consórcio, empréstimo */
  if(/^(pix|ted|doc|transf)|pix enviado|transferencia enviada|\bcompra\b|consorcio|emprestimo|financiamento|credito pessoal/.test(n))return false;
  /* cartões que não são de crédito: benefício, presente, cartão de desconto */
  if(/cartao (de )?(alimentacao|refeicao|presente|beneficio|transporte|combustivel|todos|desconto|saude)|sodexo|alelo|ticket|\bvr\b|\bva\b|visa vale|flash|caju|swile|pluxee|gift ?card|pet card|recarga/.test(n)&&!/credito/.test(n))return false;
  const m=n.match(/\b(pag(amento|to)?|pgto|deb(ito)?[ .:-]*aut(om(atico)?)?)[ .:-]*(de |da |do )?fat(ura)?\b(.*)$/);
  if(m){const resto=m[8].replace(/[^a-z ]/g,' ').trim();if(!resto||CARTAO_TERMO.test(resto))return true}
  return /^fatura paga\b|fatura (do |de )?cartao|\b(pag(amento|to)?|pgto|deb(ito)?([ .:-]*aut(om(atico)?)?)?)[ .:-]*(de |da |do )?cart(ao|oes)\b(?! (de )?debito)|cart(ao|oes) (de )?credito .*\b(pag|deb)|\bcard\b.*\bdeb(ito)?[ .:-]*aut|fatura paga$|\bda cartao|itaucard|\bdeb(ito)?[ .:-]*aut(om(atico)?)?[ .:-]*(ourocard|itaucard|bradescard|credicard|hipercard|nubank|santander card)|bradescard|pagamento recebido|(boleto|\btit(ulo)?\b|cobranca).*\bnu pagamentos/.test(n)}};
/* conferência do total lido com o total impresso no arquivo (fatura) ou com os saldos (conta) */
function conferirTotal(r,itens,sinal){const t=r.totais||{};if(!t)return null;
  const assin=x=>Math.round((sinal==='negativo'?x.valor:-x.valor)*100);/* positivo = entrou dinheiro */
  if(r.tipo==='fatura'){const alvo=t.lancamentos!=null?t.lancamentos:t.fatura;if(alvo==null)return null;
    const soma=-sum(itens.filter(x=>!PAG_FATURA.test(norm(x.desc))&&!/^(pagamento|pagto|pgto)\b/.test(norm(x.desc))&&!(assin(x)>0&&/\b(pagamento|pagto|pgto)\b/.test(norm(x.desc)))),assin),a=Math.round(alvo*100);
    if(r.formato!=='PDF'&&t.lancamentos==null&&soma!==a&&-sum(itens,assin)!==a)return{ok:null,texto:'Total da fatura no arquivo: '+brl(a)+'; compras lidas: '+brl(soma)+'. A diferença costuma ser saldo da fatura anterior, pagamentos ou juros: confira as compras com a fatura.'};
    if(t.lancamentos==null&&soma!==a&&-sum(itens,assin)===a)return{ok:true,texto:'✓ Compras menos pagamentos lidos = total da fatura do arquivo ('+brl(a)+').'};
    return{ok:soma===a,texto:soma===a?'✓ A soma das compras confere com o '+(t.lancamentos!=null?'total dos lançamentos':'total da fatura')+' do arquivo ('+brl(a)+').'
      :'⚠ A soma lida ('+brl(soma)+') não bate com o '+(t.lancamentos!=null?'total dos lançamentos':'total da fatura')+' impresso ('+brl(a)+'): diferença de '+brl(Math.abs(a-soma))+'.'+(t.lancamentos==null?' O total da fatura pode incluir saldo anterior, juros ou pagamentos.':' Confira se falta algum lançamento.')}}
  if(t.diaIni&&t.diaFim&&t.diaIni.data<t.diaFim.data&&!(t.saldoAnterior!=null&&t.saldoFinal!=null)){const a=t.diaIni,b=t.diaFim,ini=Math.round(a.v*100),fim=Math.round(b.v*100);
    const calc=ini+sum(itens.filter(x=>x.data>a.data&&x.data<=b.data),assin);
    return{ok:calc===fim,texto:calc===fim?'✓ Saldo de '+dataBR(a.data)+' + lançamentos lidos = saldo de '+dataBR(b.data)+' ('+brl(fim)+'). Nada ficou de fora.'
      :'⚠ Saldo de '+dataBR(a.data)+' + lançamentos lidos dá '+brl(calc)+', mas o saldo de '+dataBR(b.data)+' no arquivo é '+brl(fim)+': diferença de '+brl(Math.abs(fim-calc))+'. Confira se falta algum lançamento.'}}
  if(t.saldoAnterior!=null&&t.saldoFinal!=null){const ini=Math.round(t.saldoAnterior*100),fim=Math.round(t.saldoFinal*100),calc=ini+sum(itens,assin);
    return{ok:calc===fim,texto:calc===fim?'✓ Saldo anterior + lançamentos lidos = saldo final do arquivo ('+brl(fim)+'). Nada ficou de fora.'
      :'⚠ Saldo anterior + lançamentos lidos dá '+brl(calc)+', mas o saldo final impresso é '+brl(fim)+': diferença de '+brl(Math.abs(fim-calc))+'. Confira se falta algum lançamento.'}}
  return null}
function revisar(r,opc){
  const dlg=$('#dlg'),c=cfg(),err=h('p',{class:'err',hidden:true,role:'alert'}),resumo=h('p',{class:'note num imp-resumo','aria-live':'polite'}),avisoFora=h('p',{class:'banner aviso',role:'status',hidden:true});
  const tipoDoc=opc.tipo||(isCredito(opc.forma)?'fatura':'conta');
  const aprendido={};for(const g of rows('gastos').slice().sort((a,b)=>(a.criado||0)-(b.criado||0)))if(g.descricao){const n=norm(g.descricao);aprendido[n]=g.categoria;aprendido['\u0001'+semDataFim(n)]=g.categoria}
  /* entradas já lançadas com a mesma descrição (o salário que chega por Pix todo mês): vêm como entrada, do mesmo tipo */
  const entAprendida={};for(const e of rows('entradas').slice().sort((a,b)=>(a.criado||0)-(b.criado||0)))if(e.descricao)entAprendida[norm(e.descricao)]=e.tipo;
  const ids=new Set([...rows('gastos'),...rows('entradas'),...rows('movs')].map(x=>x.id)),contasImp=new Set(rows('contas').map(x=>x.imp).filter(Boolean));
  /* parcela ("LOJA 04/10"): a data é a da compra, igual em todas; vale a data, o valor e o mês da fatura */
  const numParc=g=>g.parcela||(parcelaNaDesc(g.descricao||'',g.data)||{}).parcela||0;
  /* descrição sem o "Parcela 2 de 3" do fim; parcela q da mesma compra já no app (mesmo cartão, data, valor) ou em outra linha deste arquivo */
  const descSemParc=d=>d.replace(/\s*(?:parc(?:ela)?\.?\s*)?\d{1,2}\s*(?:\/|de)\s*\d{1,2}\s*$/i,'').trim()||d;
  /* mesma compra: mesma data, mesmo número de parcelas e valor igual ou com a diferença de centavos da divisão (até 1 centavo por parcela) */
  const totParc=g=>g.parcelas||(parcelaNaDesc(g.descricao||'',g.data)||{}).parcelas||0;
  /* a data pode diferir em até 3 dias (lançada à mão no dia seguinte ou o banco com a data da compensação) */
  const mesmaParc=(g,x,q)=>!!g.data&&(g.data===x.data||dif(g.data,x.data)<=3)&&numParc(g)===q&&(!totParc(g)||totParc(g)===x.parc.parcelas)&&Math.abs(cents(g.valor)-cv(x))<=x.parc.parcelas;
  const parcJa=(x,q)=>rows('gastos').some(g=>isCredito(g.forma)&&(g.cartao||'')===(opc.cartao||'')&&mesmaParc(g,x,q))
    ||itens.some(y=>y!==x&&y.parc&&y.parc.parcela===q&&y.parc.parcelas===x.parc.parcelas&&y.data===x.data&&Math.abs(cv(y)-cv(x))<=x.parc.parcelas);
  /* conta fixa no cartão não tem data exata: vale o mês e o valor */
  const credImp=isCredito(opc.forma),cartImp=opc.cartao||'Crédito';
  /* mês da fatura de cada compra: o escolhido na importação, ou pela data e o fechamento do cartão */
  /* sem o mês da fatura (o CSV da Nubank não traz o vencimento), a parcela q de uma compra antiga vai q−1 faturas depois da compra, como no lançamento à mão */
  const mesGasto=x=>{const m0=x.data.slice(0,7);if(credImp&&opc.mesFatura&&opc.mesFatura>=m0)return opc.mesFatura;return addMes(m0,(deslocFatura(opc.forma,opc.cartao,x.data)||0)+(credImp&&x.parc?Math.max(0,x.parc.parcela-1):0))};
  /* o mesmo lançamento vindo de outro formato (OFX com a data de compensação, PDF com a da operação): até 3 dias de diferença,
     mesmo valor, já importado, da mesma espécie (cartão ou conta) e com uma palavra do nome em comum */
  const GEN=/^(pix|qrs|transf|transferencia|enviad[oa]|recebid[oa]|pagamento|pagto|compra|debito|credito|cartao|boleto|saque|para|com)$/,
    palavras=s=>norm(s||'').split(/[^a-z0-9]+/).filter(w=>w.length>=4&&!GEN.test(w)&&!/^\d+$/.test(w)),
    parecida=(a,b)=>{const pb=palavras(b);return palavras(a).some(w=>pb.some(v=>w.startsWith(v)||v.startsWith(w)))},
    dif=(a,b)=>Math.abs(Date.parse(a)-Date.parse(b))/864e5,
    /* combinações de 2 a 4 contas fixas que somam exatamente o valor (no máximo 4 combinações; a maior conta primeiro) */
    somaContas=(lista,alvo)=>{const r=[],L=lista.filter(k=>contaValor(k)>0&&contaValor(k)<alvo).sort((a,b)=>contaValor(b)-contaValor(a)),ac=[];
      const ir=(j0,resto)=>{if(resto===0){if(ac.length>=2)r.push(ac.slice());return}if(ac.length>=4)return;
        for(let j=j0;j<L.length&&r.length<4;j++){const v=contaValor(L[j]);if(v>resto)continue;ac.push(L[j]);ir(j+1,resto-v);ac.pop()}};
      ir(0,alvo);return r},
    gImp=rows('gastos').filter(g=>g.importado&&g.data&&!!isCredito(g.forma)===!!credImp&&(!credImp||!g.cartao||!opc.cartao||g.cartao===opc.cartao)),
    /* entrada de quem importa, sem pessoa, ou no mesmo local do extrato (lançada pelo outro, na mesma conta) */
    entDaqui=e=>!e.quem||e.quem===opc.quem||!!(opc.local&&e.local===opc.local),
    eImp=rows('entradas').filter(e=>e.importado&&e.data&&entDaqui(e));
  const ehSaida=x=>sinal==='negativo'?x.valor<0:x.valor>0,cv=x=>Math.round(Math.abs(x.valor)*100),
    /* O que já está no app: UMA correspondência só entre as linhas do arquivo e TODOS os registros já salvos que podem
       explicá-las — gastos, contas pagas, contas fixas no cartão, entradas, transferências entre locais e pagamentos de fatura.
       Cada registro explica no máximo uma linha e cada linha no máximo um registro. A escolha é uma correspondência máxima por
       prioridade (caminhos de aumento): uma linha só troca de registro se isso explica mais uma linha, então nenhuma ordem de
       etapas esconde uma linha nova nem deixa passar uma duplicata.
       Prioridade das ligações: 0 = chave exata com uma palavra do nome em comum, mesma data no outro formato, transferência que
       cita o outro local, débito que fala de fatura; 1 = outro formato / transferência / pagamento de fatura com data próxima
       (o mais perto primeiro); 2 = chave exata sem nome em comum; 3 = lançado à mão até 3 dias de diferença, sem nome em comum.
       A linha já importada (mesmo código) é explicada pelo próprio registro e fica fora; registros desta mesma importação não contam.
       Só valem registros da mesma espécie do arquivo: extrato da conta não casa com compra no crédito nem no vale, e vice-versa. */
    salvoAqui=i=>ids.has(i.id)||contasImp.has(i.id),
    formaBenef=f=>/vale|alimenta|refei|benef|\b(vr|va)\b|ticket|sodexo|alelo|caju|flash|pluxee|swile/.test(norm(f||'')),
    tipoVale=f=>{const n=norm(f||'');return/alimenta|\bva\b|mercado/.test(n)?'a':/refei|\bvr\b/.test(n)?'r':''},
    outroLocal=x=>!!(opc.local&&x.local&&x.local!==opc.local),
    /* gasto com local de outro lugar (outra conta, carteira) também não é deste arquivo */
    mesmaEspecie=g=>(credImp?isCredito(g.forma)&&(!g.cartao||!opc.cartao||g.cartao===opc.cartao):tipoDoc==='beneficio'?formaBenef(g.forma)&&(!tipoVale(g.forma)||!tipoVale(opc.forma)||tipoVale(g.forma)===tipoVale(opc.forma)):!isCredito(g.forma)&&!formaBenef(g.forma)&&!/dinheiro|especie/.test(norm(g.forma||'')))
      &&!(opc.local&&g.local&&g.local!==opc.local),
    explicSet=()=>{if(explic&&explicSinal===sinal)return explic;explic=new Map();explicSinal=sinal;grupoPago=new Map();regCasado=new Map();
      const daqui=new Set(itens.map(i=>i.id)),livres=itens.filter(i=>!salvoAqui(i)&&!i.rep),k0=i=>i.data+'|'+cv(i);
      const sai=livres.filter(ehSaida),ent=credImp?[]:livres.filter(i=>!ehSaida(i));
      const ar=new Map(),tipoReg=new Map(),add=(i,o,p,d,t)=>{tipoReg.set(o,t);let l=ar.get(i);if(!l)ar.set(i,l=[]);const e=l.find(e=>e.o===o);if(e){if(p<e.p||(p===e.p&&d<e.d)){e.p=p;e.d=d}}else l.push({o,p,d})};
      const casar=(cand,lista,chaveReg,chaveLin)=>{const m={};for(const o of lista){const k=chaveReg(o);(m[k]=m[k]||[]).push(o)}
        for(const i of cand){const l=m[chaveLin(i)];if(l)for(const o of l)add(i,o,parecida(o.descricao||o.nome||'',i.desc)?0:2,0,'parece')}};
      const G=rows('gastos').filter(g=>!daqui.has(g.id)&&mesmaEspecie(g)),E=rows('entradas').filter(e=>!daqui.has(e.id)&&!outroLocal(e)),C=rows('contas').filter(x=>!daqui.has(x.imp));
      for(const i of sai.filter(i=>i.parc))for(const o of G)if(numParc(o)&&mesmaParc(o,i,i.parc.parcela)){const mesmo=o.data===i.data,pr=parecida(o.descricao||'',i.desc);
        add(i,o,mesmo?(pr?0:2):(pr?1:3),Math.abs(cents(o.valor)-cv(i))+(mesmo?0:100*dif(o.data,i.data)),'parece')}
      casar(sai.filter(i=>i.parc),G.filter(g=>!numParc(g)),g=>g.data+'|'+cents(g.valor)+'|'+g.mes,i=>k0(i)+'|'+mesGasto(i));
      casar(sai.filter(i=>!i.parc),G,g=>g.data+'|'+cents(g.valor),k0);
      /* gasto lançado à mão com a data um pouco diferente da do banco (lançado no dia seguinte, ou a compra passou no banco antes): mesmo valor,
         até 3 dias e uma palavra do nome em comum (prioridade 1). Só a categoria em comum ("Mercado" e "MERCADO LIVRE") vale menos que o mesmo
         dia e valor sem nome (prioridade 3). O importado de outro formato tem a regra dele mais abaixo */
      for(const g of G){if(g.importado||numParc(g)||!g.data)continue;const cg=cents(g.valor);
        for(const i of sai)if(!i.parc&&cv(i)===cg&&i.data!==g.data&&dif(g.data,i.data)<=3){if(parecida(g.descricao||'',i.desc))add(i,g,1,dif(g.data,i.data),'parece');else if(parecida(g.categoria||'',i.desc))add(i,g,3,dif(g.data,i.data),'parece')}}
      const CP=credImp?[]:C.filter(x=>x.pago&&!contaCredito(x)&&x.dataPago&&!outroLocal(x)&&(tipoDoc==='beneficio'?formaBenef(x.forma):!formaBenef(x.forma)&&!/dinheiro|especie/.test(norm(x.forma||''))));
      if(!credImp)casar(sai.filter(i=>!i.parc),CP,x=>x.dataPago+'|'+contaValor(x),k0);
      /* conta paga à mão num dia e debitada pelo banco em outro (até 3 dias), mesmo valor: com o nome em comum prioridade 1, sem nome 3 */
      for(const x of CP){const vx=contaValor(x);for(const i of sai)if(!i.parc&&cv(i)===vx&&i.data!==x.dataPago&&dif(x.dataPago,i.data)<=3)add(i,x,parecida(x.nome||'',i.desc)?1:3,dif(x.dataPago,i.data),'parece')}
      /* conta fixa no cartão: mesma fatura e mesmo valor. Com uma palavra do nome em comum vale sempre; sem nome, só cobrada até 5 dias da data da conta
         (ou no dia em que uma importação anterior a achou) — uma compra comum que por acaso tem o mesmo valor ("RESTAURANTE 39,90" e a Netflix de 39,90) não é a conta */
      if(credImp)for(const o of C){if(!contaCredito(o)||cartaoKey(o)!==cartImp)continue;const vo=contaValor(o),mo=mesFaturaConta(o),dto=dataItem(o);
        for(const i of sai){if(mesGasto(i)!==mo||cv(i)!==vo)continue;if(parecida(o.nome||'',i.desc)){add(i,o,0,0,'parece');continue}
          const dd=o.naFatura===i.data?0:dto?dif(dto,i.data):99;if(dd<=5)add(i,o,2,dd,'parece')}}
      /* conta fixa no cartão que mudou de preço (assinatura que trocou de plano): a linha não vira gasto novo (ficaria em dobro) e a conta fica com o valor da fatura.
         Só a linha que é mesmo da conta: mesma fatura, nome parecido, cobrada até 5 dias da data da conta e no máximo 3 vezes maior ou menor
         ("IFOOD *PIZZARIA" de R$ 62 não é o clube de R$ 5,95). Entre várias, a de mais palavras em comum, depois a de data mais perto, depois a de valor mais perto.
         Conta que já apareceu numa fatura importada, ou que outra linha tem com o valor exato e o nome, fica de fora.
         Prioridade 1: o nome e a data valem mais que o valor exato sem nome em comum (prioridade 2) */
      if(credImp){const comuns=(a,b)=>{const pb=palavras(b);return palavras(a).filter(w=>pb.some(v=>w.startsWith(v)||v.startsWith(w))).length};
        for(const o of C){if(!contaCredito(o)||cartaoKey(o)!==cartImp||o.naFatura)continue;const vo=contaValor(o),dto=dataItem(o),mo=mesFaturaConta(o);if(!(vo>0)||!dto)continue;
          if(sai.some(i=>!i.parc&&mesGasto(i)===mo&&cv(i)===vo&&parecida(o.nome||'',i.desc)))continue;let melhor=null,ms=null;
          for(const i of sai){if(i.parc||mesGasto(i)!==mo)continue;const vi=cv(i);if(vi===vo||vi>vo*3||vi*3<vo)continue;const n=comuns(o.nome||'',i.desc),dd=dif(dto,i.data);if(!n||!(dd<=5))continue;
            const sc=[-n,dd,Math.abs(vo-vi)];if(!ms||sc[0]<ms[0]||sc[0]===ms[0]&&(sc[1]<ms[1]||sc[1]===ms[1]&&sc[2]<ms[2])){melhor=i;ms=sc}}
          if(melhor)add(melhor,o,1,ms[2],'parece')}}
      casar(ent,E.filter(entDaqui),e=>e.data+'|'+cents(e.valor),k0);
      /* entrada lançada à mão com a data um pouco diferente da do banco (salário lançado no dia seguinte): mesmo valor, até 3 dias;
         com o nome em comum prioridade 1, sem nome 3 ("Salário" e "TED RECEBIDA ACME") */
      for(const e of E){if(e.importado||!e.data||!entDaqui(e))continue;const ce=cents(e.valor);
        for(const i of ent)if(cv(i)===ce&&i.data!==e.data&&dif(e.data,i.data)<=3)add(i,e,parecida(e.descricao||'',i.desc)?1:3,dif(e.data,i.data),'parece')}
      /* outro formato (OFX com a data de compensação, PDF com a da operação): já importado, até 3 dias, palavra em comum, data no período do arquivo; parcela não entra (todas têm a mesma data, valor e nome) */
      const ds=itens.map(i=>i.data).sort(),ini=ds[0],fim=ds[ds.length-1];
      for(const[lista,cand]of[[gImp.filter(g=>!daqui.has(g.id)&&mesmaEspecie(g)),sai.filter(i=>!i.parc)],[eImp.filter(e=>!daqui.has(e.id)),ent]])
        for(const g of lista){if(!g.data||g.data<addDias(ini,-3)||g.data>addDias(fim,3))continue;const cg=cents(g.valor);
          for(const i of cand)if(cv(i)===cg&&dif(g.data,i.data)<=3&&parecida(g.descricao,i.desc))add(i,g,i.data===g.data?0:1,dif(g.data,i.data),'parece')}
      /* transferência entre locais já lançada (pelo outro extrato ou à mão): até 1 dia, mesmo valor e sentido */
      if(usaLocal)for(const t of rows('movs')){if(t.tipo!=='transf'||!t.data||(t.de!==opc.local&&t.para!==opc.local)||t.de===t.para||daqui.has(t.id))continue;
        const sa=t.de===opc.local,ct=Math.abs(cents(t.valor)),outro=sa?t.para:t.de;
        for(const i of sa?sai:livres.filter(i=>!ehSaida(i)))if(cv(i)===ct&&dif(t.data,i.data)<=1){const l=localFam(i);add(i,t,l&&l.id===outro?0:1,dif(t.data,i.data),'transf')}}
      /* pagamento de fatura já lançado: saída de R$ 10 ou mais do extrato da conta, até 3 dias, mesmo valor; Pix, TED e compra não são */
      if(tipoDoc==='conta')for(const t of rows('movs')){if(t.tipo!=='fatura'||daqui.has(t.id)||!t.dataPago||!numOk(t.valor)||(usaLocal&&t.local&&t.local!==opc.local))continue;const ct=cents(t.valor);
        for(const i of sai)if(cv(i)>=1000&&cv(i)===ct&&dif(t.dataPago,i.data)<=3&&!GASTO_NATO.test(norm(i.desc))&&!localFam(i)&&!candidatas(i).some(k=>contaValor(k)===cv(i)&&nomeBate(k,i)))add(i,t,PAG_FATURA.test(norm(i.desc))?0:1,dif(t.dataPago,i.data),'fatura')}
      for(const l of ar.values())l.sort((a,b)=>a.p-b.p||a.d-b.d);
      /* primeiro um registro livre (na ordem de prioridade); só se não houver, desloca outra linha para um registro dela */
      const dono=new Map(),fixo=new Set(),tenta=(i,vis,maxP)=>{const L=ar.get(i).filter(e=>e.p<=maxP);
        for(const e of L)if(!dono.has(e.o)&&!vis.has(e.o)){vis.add(e.o);dono.set(e.o,i);return true}
        for(const e of L){if(vis.has(e.o)||fixo.has(dono.get(e.o)))continue;vis.add(e.o);if(tenta(dono.get(e.o),vis,maxP)){dono.set(e.o,i);return true}}return false};
      const casado=new Set();for(const i of livres){const e=(ar.get(i)||[]).find(e=>e.p===0&&tipoReg.get(e.o)!=='parece'&&!dono.has(e.o));if(e){dono.set(e.o,i);fixo.add(i);casado.add(i)}}
      for(const maxP of[0,1,2,3])for(const i of livres)if(!casado.has(i)&&ar.has(i)&&tenta(i,new Set(),maxP))casado.add(i);
      for(const[o,i]of dono){explic.set(i,tipoReg.get(o));regCasado.set(i,o)}
      /* um pagamento só para várias contas fixas já pagas (aluguel + condomínio num Pix): as contas que sobraram, pagas até 3 dias da linha, somando o valor dela */
      {const usadas=new Set(dono.keys());for(const i of sai){if(i.parc||explic.has(i))continue;
        const g=somaContas(CP.filter(k=>!usadas.has(k)&&dif(k.dataPago,i.data)<=3),cv(i))[0];if(!g)continue;
        for(const k of g)usadas.add(k);explic.set(i,'contas');grupoPago.set(i,g)}}
      return explic},
    explicada=x=>explicSet().has(x),
    parece=x=>explicSet().get(x)==='parece',
    transfJa=x=>explicSet().get(x)==='transf',
    fatJa=x=>explicSet().get(x)==='fatura',
    contasJa=x=>explicSet().get(x)==='contas',
    nomesGrupo=g=>g.map(k=>'"'+k.nome+'"').join(' + ');
  let explic=null,explicSinal=null,grupoPago=new Map(),regCasado=new Map();
  /* uma importação (com as tentativas de "Lançar de novo"): o que existia antes, o que ela criou e a versão de antes do que ela alterou */
  const sessao={ja:null,antes:{gastos:new Map(),contas:new Map()},criados:{gastos:new Set(),entradas:new Set(),movs:new Set()},depois:new Map(),gravou:false,concluida:false};
  /* Desfazer: apaga pelos códigos que a própria importação criou (mesmo que ainda não tenham chegado na tela) e volta as contas e parcelas
     alteradas — só as que ninguém mexeu depois (o outro celular pode ter mudado nesse meio-tempo) */
  const desfazerImp=async()=>{try{let pulou=0;
      /* o que a importação criou: apaga, menos o que o outro celular mudou depois (ou que ele mesmo tinha importado: a versão não é a gravada aqui) */
      /* versões que esta importação gravou (lista: uma tentativa pode ter gravado sem a resposta chegar) */
      const meuV=(col,id)=>{const a=sessao.depois.get(col+'|'+id);return a==null?null:Array.isArray(a)?a:[a]};
      /* várias exclusões ao mesmo tempo (emParalelo); um erro de rede para tudo e o que não saiu continua na lista para o próximo Desfazer */
      const apagar=[];for(const col of['gastos','entradas','movs'])for(const id of[...sessao.criados[col]])apagar.push([col,id]);
      await emParalelo(apagar,async([col,id])=>{const cur=rows(col).find(q=>q.id===id),meu=meuV(col,id);
        if(cur&&meu&&!meu.includes(cur.atualizado||0)){pulou++;sessao.criados[col].delete(id);return}
        /* apaga só se ainda for a versão gravada pela importação (a que ainda não chegou na tela também é conferida no banco) */
        try{await del(col,id,cur?(cur.atualizado==null?null:cur.atualizado):meu||undefined,true)}catch(e){if(!(e&&e.message==='conflito'))throw e;pulou++}
        sessao.criados[col].delete(id)});
      for(const col of['gastos','contas']){const M=sessao.antes[col];for(const[id,a]of[...M]){const cur=rows(col).find(q=>q.id===id);
        if(!cur){M.delete(id);continue}
        const meu=meuV(col,id);if(meu&&!meu.includes(cur.atualizado||0)){pulou++;M.delete(id);continue}
        try{await put(col,Object.assign({},a,{atualizado:cur.atualizado}))}catch(e){if(!(e&&e.message==='conflito'))throw e;pulou++}M.delete(id)}}
      toast('Importação desfeita.'+(pulou?' '+pulou+(pulou===1?' registro foi alterado no outro celular depois da importação e ficou como está.':' registros foram alterados no outro celular depois da importação e ficaram como estão.'):''))}
    /* sem conexão no meio: o que falta continua guardado; tentar de novo apaga o resto e volta as contas e parcelas */
    catch(e){const conf=!!e&&/conflito|apagado/.test(e.message||'');
      setTimeout(()=>toastAcao(conf?'Um registro mudou no outro celular durante o Desfazer. Toque em "Tentar de novo" para terminar com a versão atual.':'Não foi possível desfazer a importação toda agora. Confira a internet.',[['Tentar de novo',desfazerImp]],20000),2600)}};
  /* planilha da fatura com o nome do portador: a compra do cartão adicional vai para a pessoa dele */
  const pal=t=>norm(t).split(/[^a-z0-9]+/).filter(Boolean);
  const quemDe=x=>{if(!x.pessoa||tipoDoc!=='fatura')return opc.quem;const ws=pal(x.pessoa);let melhor=[],top=0;
    /* ganha quem tem mais palavras do nome no portador ("Ana Paula" antes de "Ana"); no empate, quem tem o primeiro nome igual ao do portador */
    for(const p of c.pessoas||[]){const pw=pal(p);if(!pw.length||!ws.includes(pw[0]))continue;const n=pw.filter(w=>ws.includes(w)).length;if(n>top){top=n;melhor=[p]}else if(n===top)melhor.push(p)}
    if(melhor.length>1){const pri=melhor.filter(p=>pal(p)[0]===ws[0]);return pri.length===1?pri[0]:opc.quem}
    return melhor[0]||opc.quem};
  let sinal=r.sinal;const vistos={};
  const itens=r.itens.map(x=>{const n=norm(x.desc),base=x.data+'|'+Math.round(x.valor*100)+'|'+n+'|'+(x.ref||'')+'|'+norm(opc.forma)+'|'+norm(opc.cartao);vistos[base]=(vistos[base]||0)+1;
    return Object.assign({},x,{id:'imp-'+hashTxt(base+'|'+vistos[base]),cat:adivinharCategoria(x.desc,aprendido),parc:credImp?parcelaNaDesc(x.desc,x.data):null})});
  /* contas fixas a pagar que a saída do extrato pode estar pagando (mesmo mês ou o anterior) */
  const abertas=tipoDoc==='conta'?rows('contas').filter(k=>!contaQuitada(k)):[];
  const candidatas=x=>{const m=x.data.slice(0,7),ant=addMes(m,-1);return abertas.filter(k=>k.mes===m||k.mes===ant)};
  const GENERICAS=/^(conta|contas|pagamento|pagto|pgto|mensalidade|mensal|boleto|plano|fatura|servico|servicos|taxa|tarifa|debito|credito|compra|transf|transferencia|enviado|enviada|recebido|minha|nossa|casa|cartao|valor|parcela|fixa|fixo|mais|com|dos|das|nos|nas|por|sem|seu|sua|uma|mes|ano|pix|ted|doc|ltd|cia|ref)$/;
  const nomeBate=(k,x)=>{const d=' '+norm(x.desc).replace(/[^a-z0-9]+/g,' ')+' ';/* palavras de 3 letras também ("Conta de luz" × "CEMIG ... CONTA DE LUZ", "Gás", "NET"), menos as comuns da lista acima */
    return norm(k.nome).split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!GENERICAS.test(w)).some(w=>d.includes(' '+w+' '))};
  /* sugestão: valor igual ao da conta, ou o nome dela na descrição; cada conta para uma linha só */
  const sugestao={},sugGrupo={};
  const sugerir=()=>{for(const k in sugestao)delete sugestao[k];for(const k in sugGrupo)delete sugGrupo[k];const usadas=new Set();fatSug=null;
    for(const passo of[(k,x)=>contaValor(k)===cv(x)&&nomeBate(k,x),(k,x)=>nomeBate(k,x)&&k.mes===x.data.slice(0,7)&&Math.abs(cv(x)-contaValor(k))<=contaValor(k)*0.35])
      for(const x of itens){if(sugestao[x.id]||!ehSaida(x)||ids.has(x.id)||contasImp.has(x.id)||x.rep||explicada(x))continue;
        const ks=candidatas(x).filter(k=>!usadas.has(k.id)&&passo(k,x));if(ks.length===1){sugestao[x.id]=ks[0].id;usadas.add(ks[0].id)}}
    /* um pagamento só para várias contas a pagar (aluguel + condomínio): só quando uma única combinação das contas ainda livres soma o valor */
    for(const x of itens){if(sugestao[x.id]||!ehSaida(x)||ids.has(x.id)||contasImp.has(x.id)||x.rep||explicada(x)||localFam(x))continue;
      /* uma conta sozinha com o mesmo valor deixa a escolha em aberto */
      const cs=candidatas(x).filter(k=>!usadas.has(k.id));if(cs.some(k=>contaValor(k)===cv(x)))continue;
      /* só vem marcado se todas as contas têm o nome na linha: soma igual por coincidência ("SUPERMERCADO" = luz + água) não basta;
         sem o nome, "Pagar juntas" continua na lista para escolher */
      /* todas as contas do grupo com o nome na linha: "SABESP CONTA AGUA" não marca Internet + Água só porque a água bate */
      const gs=somaContas(cs,cv(x));if(gs.length===1&&gs[0].every(k=>nomeBate(k,x))){sugGrupo[x.id]=gs[0].map(k=>k.id).join(',');for(const k of gs[0])usadas.add(k.id)}}};
  /* nome de alguém cadastrado em Pessoas na descrição (Pix para o cônjuge): dinheiro que fica na família */
  const nomesFam=c.pessoas.map(p=>norm(p).split(/\s+/)[0]).filter(w=>w.length>=3),familia=n=>tipoDoc==='conta'&&/\b(pix|ted|doc|transf|transferencia)\b/.test(n)&&n.split(/[^a-z]+/).some(p=>p.length>=3&&nomesFam.some(w=>w===p||(p.length>=6&&w.startsWith(p))));
  /* com locais cadastrados, o Pix entre as contas da casa é transferência: sai de um local e entra no outro, sem virar gasto nem entrada */
  const outrosLocais=x=>{const mes=x.data.slice(0,7);return usaLocal&&localAtivo(opc.local,mes)?locais().filter(l=>l.id!==opc.local&&localAtivo(l.id,mes)):[]};
  const pessoasNaDesc=n=>{const ps=n.split(/[^a-z]+/);return c.pessoas.filter(p=>{const w=norm(p).split(/\s+/)[0];return w.length>=3&&ps.some(q=>q.length>=3&&(w===q||(q.length>=6&&w.startsWith(q))))})};
  const localFam=x=>{const n=norm(x.desc);if(tipoDoc!=='conta'||!familia(n))return null;const ps=pessoasNaDesc(n),ls=outrosLocais(x).filter(l=>(l.tipo==='conta'||l.tipo==='poupanca')&&ps.includes(l.dono));return ls.length===1?ls[0]:null};
  /* Pix, TED ou compra: gasto por natureza; o valor igual ao de uma fatura pode ser coincidência */
  const GASTO_NATO=/^(pix|ted|doc|transf)|pix enviado|transferencia enviada|\bcompra\b/;
  /* faturas do app ainda não quitadas, perto da data da linha (mês da data, o anterior e o seguinte) */
  const fatMes={},fatAbertas=x=>{if(tipoDoc!=='conta'||!ehSaida(x))return[];const m0=x.data.slice(0,7);
    if(!fatMes[m0]){fatMes[m0]=[];for(const m of[addMes(m0,-1),m0,addMes(m0,1)])for(const ct of c.cartoes.concat(['Crédito'])){const tot=totalFatura(m,ct);if(!(tot>0))continue;
        const pgs=pagamentosFatura(m,ct),vals=valoresPagamentos(pgs,tot),pago=sum(pgs,y=>vals.get(y));if(pago<tot)fatMes[m0].push({k:m+'|'+ct,m,ct,tot,falta:tot-pago,venc:vencFatura(m,ct),rot:(ct==='Crédito'?'crédito':ct)+' de '+nomeMes(m)})}}
    /* a mais provável primeiro: a que vence mais perto da data da linha (sem dia de vencimento nos Ajustes, o dia 10 do mês em que vence) */
    const perto=f=>dif(f.venc||mesVencFatura(f.m,f.ct)+'-10',x.data);return fatMes[m0].slice().sort((a,b)=>perto(a)-perto(b))};
  /* linha que pode ser pagamento de fatura: saída de R$ 10 ou mais do extrato da conta que nenhuma etapa anterior explicou
     (já importada, repetida, transferência, conta fixa) e que não é Pix, TED ou compra */
  const livreBase=x=>tipoDoc==='conta'&&ehSaida(x)&&cv(x)>=1000&&!salvoAqui(x)&&!x.rep&&!sugestao[x.id]&&!sugGrupo[x.id]&&!explicada(x)&&!localFam(x),
    livreFat=x=>livreBase(x)&&!GASTO_NATO.test(norm(x.desc));
  /* valor igual ao que falta numa fatura só vira "Pagar fatura" marcado quando a linha fala de fatura ou cartão, ou quando não tem nome de loja e a fatura
     já fechou na data da linha. "BAR DO ZE -80,00" com uma fatura aberta de 80,00 é o gasto no bar (antes quitava a fatura e o gasto sumia) */
  const fechaFatura=(m,ct)=>{const cc=cartaoCfg(ct),df=diaFechamento(cc),dv=vencFatura(m,ct);if(df==null||!dv)return null;
    const mf=df<Number(dv.slice(8))?m:addMes(m,-1),[y,mo]=mf.split('-').map(Number);return mf+'-'+pad(Math.min(df,new Date(y,mo,0).getDate()))};
  const temLoja=x=>palavrasDaDesc(norm(x.desc)).length>0;
  const podeSerFatura=(x,f)=>{if(PAG_FATURA.test(norm(x.desc)))return true;if(temLoja(x))return false;const fe=fechaFatura(f.m,f.ct);return!!fe&&x.data>=fe};
  /* as que falam de fatura ("PAGTO FATURA", "DEB AUTOM CARTAO") têm a preferência; depois, a ordem do arquivo */
  const ordemFat=L=>L.slice().sort((a,b)=>(PAG_FATURA.test(norm(b.desc))?1:0)-(PAG_FATURA.test(norm(a.desc))?1:0));
  /* a fatura que cada saída paga: o valor é exatamente o que ainda falta, descontando as linhas já atribuídas a ela */
  let fatSug=null,fatSugSinal=null,fatUsado={};const fatSugs=()=>{if(fatSug&&fatSugSinal===sinal)return fatSug;fatSug={};fatSugSinal=sinal;const usado=fatUsado={};
    for(const x of ordemFat(itens.filter(livreFat))){const f=fatAbertas(x).find(q=>q.falta-(usado[q.k]||0)===cv(x)&&podeSerFatura(x,q));if(f){fatSug[x.id]=f;usado[f.k]=(usado[f.k]||0)+cv(x)}}
    return fatSug};
  const fatDe=x=>fatSugs()[x.id]||null;
  /* nota da linha: a fatura sugerida, ou (Pix, TED, compra) uma fatura em aberto com o mesmo valor, só como aviso */
  const pagaFat=x=>{const f=fatDe(x)||(livreBase(x)&&GASTO_NATO.test(norm(x.desc))?(fatSugs(),fatAbertas(x).find(q=>q.falta-(fatUsado[q.k]||0)===cv(x))):null);return f?f.rot:''};
  const tipoInicial=x=>{const saida=ehSaida(x),n=norm(x.desc);
    if(ids.has(x.id)||contasImp.has(x.id)||x.rep||transfJa(x)||fatJa(x)||contasJa(x))return'ignorar';
    const lf=localFam(x);
    if(saida){if(sugestao[x.id])return'c:'+sugestao[x.id];if(sugGrupo[x.id])return'cs:'+sugGrupo[x.id];if(lf)return parece(x)?'ignorar':'t:'+lf.id;
      /* com locais, a saída com o valor da fatura já marca a fatura como paga */
      {const f=fatDe(x);if(f&&!GASTO_NATO.test(n)&&usaLocal&&localAtivo(opc.local,x.data.slice(0,7)))return'f:'+f.k}
      return familia(n)||PAG_FATURA.test(n)||(pagaFat(x)&&!GASTO_NATO.test(n))||/estorno|aplicacao|resgate|\baplic\b|\bres aplic|transferencia entre contas|\bmesma titularidade|\b(pix|pagamento|transferencia)( enviado| enviada)? (com|no|pelo) (cartao|credito)|^pix (cartao|credito)\b/.test(n)?'ignorar':'gasto'}
    if(parece(x))return'ignorar';
    if(lf)return't:'+lf.id;
    if(tipoDoc!=='fatura'&&entAprendida[n]&&tiposEnt.includes(entAprendida[n])){x.tent=x.tent||entAprendida[n];return'entrada'}
    /* crédito de empresa ("PIX RECEBIDO EMPRESA X S A", "TED ... LTDA") de valor alto: provavelmente salário */
    if(tipoDoc==='conta'&&cv(x)>=50000&&!familia(n)&&!/estorno|reembolso|devolu|resgate|rendimento|cashback/.test(n)&&(/\s(s a|s\/a|s\.a\.?)$|\b(ltda|eireli|epp)\b|\bspe\b/.test(n.trim())&&!/\bde (s a|s\/a)$/.test(n.trim())))return'entrada';
    if(sinal==='negativo'&&/salario|folha|proventos|vencimentos/.test(n))return'entrada';
    if(tipoDoc==='beneficio'&&/credito|recarga|disponibiliz|deposito|beneficio/.test(n))return'entrada';
    return'ignorar'};
  const linhas=[],lista=h('div',{class:'imp-lista'});
  const tiposEnt=c.tiposEntrada,entPadrao=tipoDoc==='beneficio'?((tiposEnt.find(k=>/alimenta|refei/.test(norm(k)))||tiposEnt.find(k=>/benef/.test(norm(k))))||tiposEnt[0]):tiposEnt.includes('Salário')?'Salário':tiposEnt[0];
  const totalBox=h('p',{class:'banner','role':'status',hidden:true});
  const desenharTotal=()=>{const t=conferirTotal(Object.assign({},r,{tipo:tipoDoc}),itens,sinal);totalBox.hidden=!t;if(t){totalBox.textContent=t.texto;totalBox.className='banner'+(t.ok===true?' ok':t.ok===false?' aviso':'')}};
  const desenhar=()=>{sugerir();desenharTotal();linhas.length=0;lista.replaceChildren(...itens.map(x=>{
    const ks=ehSaida(x)?candidatas(x):[],gs=ks.length>1?somaContas(ks,cv(x)):[];
    const tipo=h('select',{'aria-label':'O que fazer com '+x.desc},[['gasto','Gasto'],['entrada','Entrada'],['ignorar','Não lançar']].concat(ks.map(k=>['c:'+k.id,'Pagar: '+k.nome+(k.mes!==x.data.slice(0,7)?' ('+nomeMes(k.mes)+')':'')]),gs.map(g=>['cs:'+g.map(k=>k.id).join(','),'Pagar juntas: '+g.map(k=>k.nome).join(' + ')]),outrosLocais(x).map(l=>['t:'+l.id,(ehSaida(x)?'Transf. para ':'Transf. de ')+localRot(l)]),usaLocal&&localAtivo(opc.local,x.data.slice(0,7))?fatAbertas(x).map(f=>['f:'+f.k,'Fatura '+(f.ct==='Crédito'?'crédito':f.ct)+' '+mesAbr(f.m)]):[]).map(([v,l])=>h('option',{value:v},l)));
    tipo.value=tipoInicial(x);
    const cat=h('select',{'aria-label':'Categoria de '+x.desc,onchange(){x.cat=cat.value}}),tent=h('select',{'aria-label':'Tipo de entrada de '+x.desc,onchange(){x.tent=tent.value}});
    const encher=(sel,lista,val)=>{if(sel.options.length)return;sel.append(...lista.map(k=>h('option',{value:k},k)));sel.value=lista.includes(val)?val:lista[0]};
    const aviso=ids.has(x.id)||contasImp.has(x.id)?'Já importado antes':transfJa(x)?'Transferência já lançada':fatJa(x)?'Pagamento de fatura já lançado':contasJa(x)?'Contas fixas já pagas: '+nomesGrupo(grupoPago.get(x)):parece(x)?'Parece já lançado':x.rep?'Repetido em outra aba da planilha':'';
    if(aviso&&!ids.has(x.id)&&tipo.value==='gasto')tipo.value='ignorar';
    const extra=[quemDe(x)!==opc.quem?quemDe(x):'',x.parc?'parcela '+x.parc.parcela+' de '+x.parc.parcelas:'',tipoDoc==='conta'&&ehSaida(x)?formaDaLinha(x.desc,tipoDoc):'',credImp&&mesGasto(x)!==x.data.slice(0,7)?'fatura de '+nomeMes(mesGasto(x)):'',ehSaida(x)&&familia(norm(x.desc))?'parece transferência na família':'',pagaFat(x)&&!PAG_FATURA.test(norm(x.desc))?'mesmo valor da fatura '+pagaFat(x)+(GASTO_NATO.test(norm(x.desc))?': se for o pagamento dela, escolha '+(usaLocal?'"Pagar fatura"':'"Não lançar"'):': parece o pagamento dela'):''].filter(Boolean).join(' · ');
    /* o select corta nomes compridos no celular: a escolha aparece por extenso embaixo */
    const dest=h('small',{class:'note imp-dest',hidden:true}),porExtenso=()=>{const v=tipo.value;
      if(v.startsWith('c:')){const k=ks.find(q=>q.id===v.slice(2));return k?'Marca como paga a conta fixa "'+k.nome+'" de '+nomeMes(k.mes)+'.':''}
      if(v.startsWith('cs:')){const g=gs.find(q=>'cs:'+q.map(k=>k.id).join(',')===v);return g?'Marca como pagas juntas as contas fixas '+nomesGrupo(g)+', cada uma com o valor dela.':''}
      if(v.startsWith('f:')){const f=fatAbertas(x).find(q=>'f:'+q.k===v);if(!f)return'';const outras=sum(linhas.filter(l2=>l2.x!==x&&l2.tipo.value===v),l2=>cv(l2.x)),falta=f.falta-outras;
        const dup=pagamentosFatura(f.m,f.ct).some(q=>q.dataPago===x.data&&numOk(q.valor)&&cents(q.valor)===cv(x)&&(q.local||'')===opc.local)||linhas.some(l2=>l2.x!==x&&l2.tipo.value===v&&l2.x.data===x.data&&cv(l2.x)===cv(x));
        if(dup)return'⚠ Já existe um pagamento igual (mesmo dia e valor) nesta fatura: o app guarda um só. Lance pela tela da fatura com o valor somado, ou escolha "Não lançar".';
        return'Registra o pagamento da fatura '+f.rot+', saindo de "'+((localDe(opc.local)||{}).nome||'')+'".'+(outras?' Outras linhas deste arquivo já pagam '+brl(outras)+' dela.':'')+(falta<=0?' ⚠ A fatura já fica paga pelas outras linhas.':cv(x)<falta?' Ainda ficam '+brl(falta-cv(x))+' a pagar.':cv(x)>falta?' ⚠ O valor passa '+brl(cv(x)-falta)+' do que falta nesta fatura.':' A fatura fica quitada.')}
      if(v==='ignorar'&&parece(x)){const r=contaMudou(x);if(r)return'É a conta fixa "'+r.nome+'" ('+brl(contaValor(r))+'): ela fica com o valor desta fatura, '+brl(cv(x))+', também nos meses seguintes.'}
      if(v.startsWith('t:')){const a='"'+((localDe(opc.local)||{}).nome||'')+'"',b='"'+localRot(localDe(v.slice(2))||{nome:''})+'"';return'Transferência: sai de '+(ehSaida(x)?a:b)+' e entra em '+(ehSaida(x)?b:a)+'.'}return''};
    const el=h('div',{class:'imp-item'},
      h('div',{class:'imp-top'},h('span',{class:'imp-desc'},x.desc),h('b',{class:'num '+(x.valor<0?'neg':'')},brl(Math.round(x.valor*100)))),
      h('div',{class:'imp-sub'},h('span',{class:'note'},dataBR(x.data)+(extra?' · '+extra:'')+(aviso?' · '+aviso:'')),tipo,cat,tent),dest);
    const vis=()=>{const tx=porExtenso();dest.textContent=tx;dest.hidden=!tx;cat.hidden=tipo.value!=='gasto';tent.hidden=tipo.value!=='entrada';
      if(!cat.hidden)encher(cat,c.categorias,x.cat);if(!tent.hidden)encher(tent,tiposEnt,x.tent||entPadrao);el.classList.toggle('off',tipo.value==='ignorar');el.classList.toggle('conta',tipo.value.startsWith('c:')||tipo.value.startsWith('cs:')||tipo.value.startsWith('t:')||tipo.value.startsWith('f:'))};
    tipo.addEventListener('change',()=>{vis();for(const l of linhas)if(l.tipo!==tipo&&l.tipo.value.startsWith('f:'))l.vis();conta()});linhas.push({x,tipo,cat,tent,vis});return el}));for(const l of linhas)l.vis();conta()};
  /* parcela prevista (criada pela fatura anterior) que esta fatura traz com outro valor: lançar acerta o valor */
  /* conta fixa do cartão ligada a esta linha com outro valor (a assinatura mudou de preço) */
  const contaMudou=x=>{if(!credImp||!parece(x))return null;const r=regCasado.get(x);return r&&'planejado' in r&&contaCredito(r)&&contaValor(r)!==cv(x)?r:null};
  /* conta fixa do cartão que esta linha mostra na fatura: marca que apareceu (naFatura), a data em que o banco cobrou (dataCartao, se cai na
     mesma fatura e até um mês de distância) e, com preço novo, o valor. Lê a versão atual da conta: "Lançar de novo" não grava duas vezes */
  const contaNaFatura=x=>{if(!credImp||!parece(x))return null;const r=regCasado.get(x);if(!r||!('planejado' in r)||!contaCredito(r))return null;
    const k=rows('contas').find(c=>c.id===r.id);if(!k)return null;const v=Math.round(Math.abs(x.valor)*100)/100,mudou=contaValor(k)!==cv(x);
    const dc=!k.dataCartao&&!k.pago&&Math.abs(mesesEntre(k.mes,x.data.slice(0,7)))<=1&&mesFaturaConta(Object.assign({},k,{dataCartao:x.data}))===mesFaturaConta(k)?{dataCartao:x.data}:{};
    if(k.naFatura===x.data&&!mudou&&!dc.dataCartao)return null;
    return{k,mudou,upd:Object.assign({},k,{naFatura:x.data},dc,mudou?{valor:v,planejado:v}:{})}};
  const acertaPrev=l=>{if(l.tipo.value!=='ignorar'||!parece(l.x))return false;const r=regCasado.get(l.x);return!!r&&!!r.prevista&&cents(r.valor)!==cv(l.x)};
  const conta=()=>{let ng=0,vg=0,ne=0,ve=0,nc=0,vc=0,nt=0,vt=0,nf=0,vf=0;const np=linhas.filter(acertaPrev).length,nk=linhas.filter(l=>l.tipo.value==='ignorar'&&contaMudou(l.x)).length,nm=linhas.filter(l=>{if(l.tipo.value!=='ignorar')return false;const f=contaNaFatura(l.x);return!!f&&!f.mudou}).length;for(const l of linhas){const v=cv(l.x);if(l.tipo.value==='gasto'){ng++;vg+=v}else if(l.tipo.value==='entrada'){ne++;ve+=v}else if(l.tipo.value.startsWith('c:')){nc++;vc+=v}else if(l.tipo.value.startsWith('cs:')){nc+=l.tipo.value.split(',').length;vc+=v}else if(l.tipo.value.startsWith('t:')){nt++;vt+=v}else if(l.tipo.value.startsWith('f:')){nf++;vf+=v}}
    if(usaLocal){const n=linhas.filter(l=>l.tipo.value!=='ignorar'&&!localAtivo(opc.local,l.x.data.slice(0,7))).length;avisoLocal.hidden=!n;
      if(n)avisoLocal.textContent='⚠ '+n+(n===1?' lançamento é de antes':' lançamentos são de antes')+' de '+nomeMes(localDe(opc.local).desde)+', quando "'+localDe(opc.local).nome+'" começa a contar: '+(n===1?'ele entra sem local e não mexe':'eles entram sem local e não mexem')+' nos saldos.'}
    resumo.textContent=ng+(ng===1?' gasto':' gastos')+' ('+brl(vg)+') e '+ne+(ne===1?' entrada':' entradas')+' ('+brl(ve)+') serão lançados'+(nc?'; '+nc+(nc===1?' conta fixa será marcada como paga':' contas fixas serão marcadas como pagas')+' ('+brl(vc)+')':'')+(nt?'; '+nt+(nt===1?' transferência entre locais':' transferências entre locais')+' ('+brl(vt)+')':'')+(nf?'; '+nf+(nf===1?' pagamento de fatura':' pagamentos de fatura')+' ('+brl(vf)+')':'')+(np?'; '+np+(np===1?' parcela prevista terá o valor acertado pela fatura':' parcelas previstas terão o valor acertado pela fatura'):'')+(nk?'; '+nk+(nk===1?' conta fixa do cartão terá o valor acertado pela fatura':' contas fixas do cartão terão o valor acertado pela fatura'):'')+(nm?'; '+nm+(nm===1?' conta fixa do cartão fica marcada como cobrada nesta fatura':' contas fixas do cartão ficam marcadas como cobradas nesta fatura'):'')+'.';btnOk.disabled=!(ng+ne+nc+nt+nf+np+nk+nm);
    /* o que fica em "Não lançar" e faz diferença: estorno na fatura (a fatura do app fica maior) e linhas do extrato de um local (o saldo do local não acompanha o banco) */
    const fora=linhas.filter(l=>l.tipo.value==='ignorar'&&!ids.has(l.x.id)&&!contasImp.has(l.x.id)&&!l.x.rep&&!transfJa(l.x)&&!fatJa(l.x)&&!contasJa(l.x)&&!parece(l.x)),av=[];
    if(tipoDoc==='fatura'){const es=fora.filter(l=>!ehSaida(l.x)&&!PAG_FATURA.test(norm(l.x.desc))&&!/\b(pagamento|pagto|pgto)\b/.test(norm(l.x.desc))),v=sum(es,l=>cv(l.x));
      if(es.length)av.push('⚠ '+es.length+(es.length===1?' estorno ou crédito':' estornos ou créditos')+' de '+brl(v)+' não '+(es.length===1?'entra':'entram')+': a fatura no app fica '+brl(v)+' maior que a do banco. Para acertar, deixe em "Não lançar" a compra estornada ou diminua o valor dela.')}
    if(usaLocal&&fora.length){const sd=sum(fora.filter(l=>ehSaida(l.x)),l=>cv(l.x)),en=sum(fora.filter(l=>!ehSaida(l.x)),l=>cv(l.x));
      av.push(fora.length+(fora.length===1?' linha em "Não lançar" não mexe':' linhas em "Não lançar" não mexem')+' no saldo de "'+localDe(opc.local).nome+'" (saídas '+brl(sd)+', entradas '+brl(en)+'). Se o dinheiro saiu ou entrou mesmo, escolha Gasto, Entrada ou Transferir.')}
    avisoFora.textContent=av.join(' ');avisoFora.hidden=!av.length};
  const selSinal=h('select',{id:'imp-sinal',onchange(e){sinal=e.target.value;desenhar()}},h('option',{value:'negativo',selected:sinal==='negativo'},'com sinal de menos (conta)'),h('option',{value:'positivo',selected:sinal==='positivo'},'sem sinal (fatura do cartão)'));
  const btnOk=h('button',{type:'submit',class:'btn primary'},'Lançar');
  /* viagens cadastradas que cobrem alguma linha do arquivo: oferece marcar os gastos dessas datas */
  const vgNomes=typeof viagemDaDataApp==='function'?[...new Set(r.itens.map(x=>{const tv=viagemDaDataApp(x.data);return tv?tv.nome:''}).filter(Boolean))]:[];
  const chkVg=vgNomes.length?h('input',{type:'checkbox',id:'imp-viagem'}):null;if(chkVg)chkVg.checked=true;
  const boxVg=chkVg?h('label',{class:'row sel-lin',for:'imp-viagem'},chkVg,h('span',{class:'t'},'Marcar com a viagem os gastos lançados nas datas dela ('+vgNomes.join(', ')+')')):null;
  const usaLocal=!!opc.local&&!!localDe(opc.local)&&!credImp;
  const avisoLocal=h('p',{class:'banner aviso',role:'status',hidden:true});
  const lancar=async ev=>{ev.preventDefault();if(btnOk.disabled)return;err.hidden=true;
    /* a mesma conta fixa não pode ser paga por duas linhas */
    {const pf={};for(const l of linhas)if(l.tipo.value.startsWith('f:'))(pf[l.tipo.value]=pf[l.tipo.value]||[]).push(l);
      for(const k in pf){const L=pf[k];{const p0=k.indexOf('|'),mf=k.slice(2,p0),ct=k.slice(p0+1),tem=new Set(pagamentosFatura(mf,ct).map(q=>(q.dataPago||'')+'|'+(numOk(q.valor)?cents(q.valor):'-')+'|'+(q.local||'')));
          const rep=L.find(l=>tem.has(l.x.data+'|'+cv(l.x)+'|'+opc.local));if(rep){err.textContent='A fatura já tem um pagamento de '+brl(cv(rep.x))+' em '+dataBR(rep.x.data)+' saindo deste local: o app guarda um pagamento por dia e valor. Se for outro pagamento, lance pela tela da fatura com o valor somado.';err.hidden=false;return}}
        if(L.length<2)continue;const f=fatAbertas(L[0].x).find(q=>'f:'+q.k===k);if(!f)continue;
        const igual=L.find((l,i)=>L.some((l2,j)=>j<i&&l2.x.data===l.x.data&&cv(l2.x)===cv(l.x)));
        if(igual){err.textContent='Duas linhas de '+brl(cv(igual.x))+' no dia '+dataBR(igual.x.data)+' pagam a fatura '+f.rot+': o app guarda um pagamento por dia e valor. Lance uma delas e some o valor na outra pela tela da fatura.';err.hidden=false;return}
        const tot=sum(L,l=>cv(l.x));if(tot>f.falta){err.textContent='As linhas marcadas para a fatura '+f.rot+' somam '+brl(tot)+', mais do que falta pagar nela ('+brl(f.falta)+'). Confira qual linha paga qual fatura.';err.hidden=false;return}}}
    const esc={};for(const l of linhas){const v=l.tipo.value,ks2=v.startsWith('c:')?[v.slice(2)]:v.startsWith('cs:')?v.slice(3).split(','):[];
      for(const k of ks2){if(esc[k]){err.textContent='A conta "'+((rows('contas').find(q=>q.id===k)||{}).nome||'')+'" foi escolhida em duas linhas. Escolha uma só.';err.hidden=false;return}esc[k]=1}}
    btnOk.disabled=true;
    try{const agora=Date.now(),G=[],E=[],C=[],T=[],F=[],AJ=[],NF=[],MUD=[];let i=0,semLocal=0,jaPagas=0,fut=0;
      for(const l of linhas){const x=l.x,v=Math.round(Math.abs(x.valor)*100)/100;i++;
        /* linha que é uma parcela prevista (criada pela fatura anterior): fica a da fatura, com o valor dela */
        if(l.tipo.value==='ignorar'&&parece(x)){const r=regCasado.get(x),ag=r&&r.prevista?rows('gastos').find(g=>g.id===r.id):null;
          /* a versão atual da parcela ("Lançar de novo" depois de uma falha: a primeira tentativa pode já ter gravado) */
          if(ag&&ag.prevista){const n=Object.assign({},ag,{valor:v});delete n.prevista;AJ.push(n)}
          /* conta fixa no cartão reconhecida na fatura: fica marcada (o aviso "não apareceu na fatura" usa isso); preço novo: o planejado também muda,
             para a cópia do mês seguinte vir com ele (os meses seguintes já lançados mudam abaixo) */
          const nf=contaNaFatura(x);if(nf&&!NF.some(c=>c.id===nf.k.id)){NF.push(nf.upd);if(nf.mudou)MUD.push([nf.k,v])}}
        if(l.tipo.value==='gasto'){const mes=mesGasto(x),off=Math.max(0,mesesEntre(x.data.slice(0,7),mes));
          const o={id:x.id,descricao:cortar(x.desc,80),categoria:l.cat.value,forma:tipoDoc==='conta'?formaDaLinha(x.desc,tipoDoc):opc.forma,cartao:opc.cartao,data:x.data,essencial:false,quem:quemDe(x),valor:v,mes,ano:anoDe(mes),criado:agora+i,importado:true};if(usaLocal&&localAtivo(opc.local,mes))o.local=opc.local;else if(usaLocal)semLocal++;
          /* gasto nas datas de uma viagem cadastrada: vem com o marcador dela (as parcelas seguintes também) */
          if(chkVg&&chkVg.checked){const tv=viagemDaDataApp(x.data);if(tv)o.marcador=tv.nome}
          /* fatura seguinte do cartão: a da compra (a parcela q já está q−1 meses depois) */
          {const od=credImp&&x.parc?Math.max(0,off-(x.parc.parcela-1)):off;if(od)o.desloc=od}G.push(o);
          /* compra parcelada da fatura: a parcela fica marcada como parcela (como no lançamento à mão) e as seguintes entram nas próximas faturas;
             código fixo por compra e parcela, então importar de novo ou importar a fatura seguinte não repete */
          if(credImp&&x.parc){const p=x.parc,base=descSemParc(x.desc),gk='imp-'+hashTxt(norm(base)+'|'+x.data+'|'+cv(x)+'|'+p.parcelas+'|'+norm(opc.cartao));
            o.parcela=p.parcela;o.parcelas=p.parcelas;o.grupo=gk;
            for(let q=p.parcela+1;q<=p.parcelas;q++){if(parcJa(x,q))continue;const mq=addMes(mes,q-p.parcela);
              G.push(Object.assign({},o,{id:gk+'-'+q,descricao:cortar(base+' Parcela '+q+' de '+p.parcelas,80),parcela:q,mes:mq,ano:anoDe(mq),criado:agora+i,prevista:true}));fut++}}}
        else if(l.tipo.value==='entrada'){const mes=x.data.slice(0,7);E.push(Object.assign({id:x.id,tipo:l.tent.value,descricao:cortar(x.desc,80),valor:v,data:x.data,quem:opc.quem,mes,ano:anoDe(mes),criado:agora+i,importado:true},usaLocal&&localAtivo(opc.local,mes)?{local:opc.local}:(usaLocal&&semLocal++,{})))}
        else if(l.tipo.value.startsWith('c:')){const k=rows('contas').find(q=>q.id===l.tipo.value.slice(2));if(!k||contaQuitada(k)){jaPagas++;continue}
          const o=Object.assign({},k,{pago:true,dataPago:x.data,valor:v,quem:opc.quem,imp:x.id});if(!o.forma)o.forma=formaDaLinha(x.desc,tipoDoc);
          /* local: o do extrato, se vale nessa data; senão fica o que a conta já tinha */
          if(usaLocal&&localAtivo(opc.local,x.data.slice(0,7)))o.local=opc.local;else if(usaLocal&&!o.local)semLocal++;
          C.push(o)}
        else if(l.tipo.value.startsWith('cs:')){
          /* várias contas pagas por uma linha: cada uma fica paga com o próprio valor, a data e o código da linha (importar de novo não repete) */
          for(const id of l.tipo.value.slice(3).split(',')){const k=rows('contas').find(q=>q.id===id);if(!k||contaQuitada(k)){jaPagas++;continue}
            const o=Object.assign({},k,{pago:true,dataPago:x.data,valor:contaValor(k)/100,quem:opc.quem,imp:x.id});if(!o.forma)o.forma=formaDaLinha(x.desc,tipoDoc);
            if(usaLocal&&localAtivo(opc.local,x.data.slice(0,7)))o.local=opc.local;else if(usaLocal&&!o.local)semLocal++;
            C.push(o)}}
        else if(l.tipo.value.startsWith('t:')){const o=l.tipo.value.slice(2),mes=x.data.slice(0,7),sai=ehSaida(x);
          if(!localAtivo(o,mes)||!localAtivo(opc.local,mes)){semLocal++;continue}
          T.push({id:x.id,tipo:'transf',de:sai?opc.local:o,para:sai?o:opc.local,valor:v,data:x.data,mes,descricao:cortar(x.desc,80),criado:agora+i,importado:true})}
        else if(l.tipo.value.startsWith('f:')){const k=l.tipo.value.slice(2),p0=k.indexOf('|'),mf=k.slice(0,p0),ct=k.slice(p0+1);
          if(!usaLocal||!localAtivo(opc.local,x.data.slice(0,7))){semLocal++;continue}
          /* cada pagamento é um registro próprio da fatura, com o código da linha do extrato (importar de novo não repete) */
          F.push({id:x.id,tipo:'fatura',mes:mf,cartao:ct,local:opc.local,dataPago:x.data,valor:v,criado:agora+i,importado:true})}}
      /* um ano ainda carregando: o que já existe nele não estaria na lista abaixo (o Desfazer apagaria o que é de antes) */
      {const ks=[...new Set(G.concat(E).map(o=>o.ano).concat(T.map(o=>anoDe(o.mes)),F.map(o=>anoDe(o.mes))))].filter(Boolean).flatMap(y=>{ensureYear(y);return['gastos','entradas','movs'].filter(c=>YEARLY.includes(c)).map(c=>keyOf(c,y))})
          /* conta com preço novo: as contas dela no ano e no seguinte precisam estar carregadas */
          .concat(MUD.flatMap(([k])=>{const y=anoDe(k.mes);ensureYear(y);ensureYear(y+1);return[keyOf('contas',y),keyOf('contas',y+1)]}));
        /* espera o ano carregar (normalmente leva um instante) antes de desistir */
        let fal=faltando(ks);for(let t=0;t<50&&fal.length;t++){await new Promise(r=>setTimeout(r,200));fal=faltando(ks)}
        if(fal.length){err.textContent='Ainda carregando os lançamentos de '+fal.map(k=>k.split(':')[1]).filter((y,i,a)=>a.indexOf(y)===i).join(', ')+'. Tente de novo em instantes.';err.hidden=false;btnOk.disabled=false;return}}
      /* conta com preço novo: os meses seguintes já lançados da mesma conta, no mesmo cartão e ainda com o preço antigo, passam para o novo */
      for(const[k,v]of MUD)for(const c of contasSeguintes(k))if(contaCredito(c)&&cartaoKey(c)===cartaoKey(k)&&cents(c.planejado)===contaValor(k)&&!NF.some(q=>q.id===c.id))NF.push(Object.assign({},c,{planejado:v}));
      /* para o Desfazer: o que já existia e a versão de antes do que vai ser alterado. Guardado na primeira tentativa: "Lançar de novo" depois
         de uma falha não toma o que a primeira já gravou como "de antes" */
      if(!sessao.ja)sessao.ja=new Set(['gastos','entradas','movs'].flatMap(col=>rows(col).map(o=>o.id)));const ja=sessao.ja;
      for(const[col,L]of[['gastos',AJ],['contas',C.concat(NF)]])for(const o of L){const a=rows(col).find(q=>q.id===o.id);if(a&&!sessao.antes[col].has(o.id))sessao.antes[col].set(o.id,Object.assign({},a))}
      for(const[col,L]of[['gastos',G],['entradas',E],['movs',T.concat(F)]])for(const o of L)if(!ja.has(o.id))sessao.criados[col].add(o.id);
      /* ignorar: um lançamento que já existe nunca é sobrescrito */
      /* a versão de cada registro logo depois de gravado (também se parar no meio): o Desfazer só mexe no que ninguém mudou depois */
      const vs=sessao.depois,depoisDe=(col,o)=>{const a=rows(col).find(q=>q.id===o.id);if(a)vs.set(col+'|'+o.id,a.atualizado||0)};
      try{for(let k=0;k<G.length;k+=500){await putMany('gastos',G.slice(k,k+500),{novo:true,ignorar:true,versoes:vs});sessao.gravou=true}
        for(const o of AJ){await put('gastos',o);sessao.gravou=true;depoisDe('gastos',o)}
        for(let k=0;k<E.length;k+=500){await putMany('entradas',E.slice(k,k+500),{novo:true,ignorar:true,versoes:vs});sessao.gravou=true}
        for(const o of C){await put('contas',o);sessao.gravou=true;depoisDe('contas',o)}
        for(const o of NF){await put('contas',o);sessao.gravou=true;depoisDe('contas',o)}
        for(let k=0;k<T.length;k+=500){await putMany('movs',T.slice(k,k+500),{novo:true,ignorar:true,versoes:vs});sessao.gravou=true}
        if(F.length){await putMany('movs',F,{novo:true,ignorar:true,versoes:vs});sessao.gravou=true;for(const o of F)ensureYear(anoDe(o.mes))}}
      catch(e){
        /* parou no meio: o que já foi gravado continua. Fechar sem lançar de novo oferece desfazer o que entrou */
        if(sessao.gravou&&!sessao.avisoMetade){sessao.avisoMetade=true;dlg.addEventListener('close',()=>{if(!sessao.concluida)setTimeout(()=>toastAcao('A importação ficou pela metade: parte dos lançamentos foi gravada.',[['Desfazer o que entrou',desfazerImp]],20000),300)},{once:true})}
        throw e}
      for(const y of new Set(G.concat(E).map(o=>o.ano)))ensureYear(y);
      sessao.concluida=true;
      dlg.close();(msg=>toastAcao(msg,[['Desfazer importação',desfazerImp]],20000))((G.length-fut)+(G.length-fut===1?' gasto':' gastos')+(fut?' (mais '+fut+(fut===1?' parcela seguinte':' parcelas seguintes')+' nas próximas faturas)':'')+' e '+E.length+(E.length===1?' entrada lançada':' entradas lançadas')+(C.length?'; '+C.length+(C.length===1?' conta fixa paga':' contas fixas pagas'):'')+(T.length?'; '+T.length+(T.length===1?' transferência':' transferências'):'')+(F.length?'; '+F.length+(F.length===1?' fatura paga':' pagamentos de fatura'):'')+'.'+(AJ.length?' Parcela'+(AJ.length===1?' prevista confirmada':'s previstas confirmadas')+' pela fatura.':'')+(semLocal?' '+semLocal+(semLocal===1?' ficou':' ficaram')+' sem local por ser de antes do início do local.':'')+(jaPagas?' '+jaPagas+(jaPagas===1?' conta já estava paga e ficou':' contas já estavam pagas e ficaram')+' de fora.':''));
    }catch(e){if(!(e&&e.shown)){err.textContent='Não foi possível lançar. Tente de novo.';err.hidden=false}btnOk.disabled=false}};
  const nomes={conta:'Extrato da conta',fatura:'Fatura'+(opc.cartao?' do '+opc.cartao:' do cartão')+(opc.mesFatura?' de '+nomeMes(opc.mesFatura):''),beneficio:'Cartão alimentação/refeição'};
  dlg.replaceChildren(h('form',{novalidate:true,onsubmit:lancar,class:'imp'},h('h2',{id:'dlg-title'},'Conferir lançamentos'),
    h('p',{class:'note'},r.itens.length+(r.itens.length===1?' lançamento encontrado':' lançamentos encontrados')+' · '+nomes[tipoDoc]+' · '+opc.quem+'. Ajuste a categoria e escolha "Não lançar" no que não for gasto (pagamento de fatura, transferência entre contas).'+(abertas.length?' Quando uma saída paga uma conta fixa, escolha "Pagar conta".':'')+(usaLocal&&locais().length>1?' Dinheiro que só mudou de um local seu para outro (Pix para a conta do cônjuge, poupança): escolha "Transferir".':'')+(usaLocal&&c.cartoes.length?' O débito da fatura do cartão: escolha "Pagar fatura".':'')),
    totalBox,r.semSinal?h('p',{class:'banner aviso'},'⚠ Este arquivo não mostra se cada valor é entrada ou saída. Confira o que fazer em cada linha.'):null,avisoLocal,
    h('div',{class:'fld'},h('label',{for:'imp-sinal'},'Neste arquivo, as saídas aparecem'),selSinal),
    boxVg,lista,resumo,avisoFora,err,
    h('div',{class:'actions'},h('div',{class:'left'}),h('button',{type:'button',class:'btn ghost',onclick:()=>dlg.close()},'Cancelar'),btnOk)));
  desenhar();mostraDlg(dlg);
}
