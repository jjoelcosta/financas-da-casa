/* Finanças da casa: cópia de segurança (gerar o arquivo, ler e restaurar).
   Carregado quando Ajustes abre ou na primeira vez que a cópia é usada (função modulo, em app.js); usa as funções de app.js. */
'use strict';
async function todosRegistros(){
  if(S.mode!=='cloud'){const out=[];for(const col of COLS)for(const x of rows(col)){const d=Object.assign({},x);delete d.id;out.push({id:x.id,col,ano:YEARLY.includes(col)?d.ano:null,dados:d})}
    out.push({id:'geral',col:'config',ano:null,dados:cfg()});return out}
  let out=[];
  for(let from=0;;from+=1000){const{data,error}=await sb.from('registros').select('id,col,ano,dados').order('id').range(from,from+999);
    if(error){writeErr(error);throw error}out=out.concat(data);if(data.length<1000)break}
  return out;
}
async function exportar(modo,btn){
  btn.disabled=true;
  try{const regs=await todosRegistros();
    const txt=JSON.stringify({app:'financas-da-casa',versao:2,exportado:new Date().toISOString(),registros:regs},null,1);
    if(modo==='baixar'){const a=h('a',{href:URL.createObjectURL(new Blob([txt],{type:'application/json'})),download:'financas-da-casa-'+hoje()+'.json'});
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('Arquivo com '+regs.length+' registros baixado.')}
    else await navigator.clipboard.writeText(txt).then(()=>toast(regs.length+' registros copiados.'),()=>toast('O navegador não permitiu copiar. Use "Baixar arquivo".'));
  }catch(e){if(!(e&&e.shown))toast('Não foi possível gerar a cópia.')}
  finally{btn.disabled=false}
}
/* aceita o formato novo (registros) e o antigo (listas por tipo); devolve só registros válidos, agrupados */
const TEXTOS=['descricao','categoria','forma','cartao','quem','tipo','nome','data','dataPago','mes','prazo','grupo','metaId','lancadoPor','alteradoPor','local','de','para','marcador','parte'];
const DINHEIRO={entradas:['valor'],gastos:['valor'],reservas:['valor'],contas:['planejado'],metas:['alvo'],movs:[]};
function registroValido(col,d){
  for(const k of TEXTOS)if(d[k]!=null&&typeof d[k]!=='string')return false;
  for(const k of DINHEIRO[col])if(!numOk(d[k])||(col!=='reservas'&&d[k]<0))return false;
  if(col==='contas'&&d.valor!=null&&d.valor!==''&&!(numOk(d.valor)&&d.valor>=0))return false;
  const txtOk=v=>typeof v==='string'&&!!v&&v.length<=64;
  if(col==='movs'&&!((d.tipo==='transf'&&numOk(d.valor)&&d.valor>0&&txtOk(d.de)&&txtOk(d.para)&&d.de!==d.para)||(d.tipo==='fatura'&&txtOk(d.cartao)&&txtOk(d.local)&&(d.valor==null||numOk(d.valor)&&d.valor>=0))))return false;
  for(const k of['data','dataPago'])if(d[k]&&!dataReal(d[k]))return false;
  if(col!=='metas'&&!mesReal(d.mes))return false;
  if(col==='metas'&&d.prazo&&!mesReal(d.prazo))return false;
  if(d.ate!=null&&d.ate!==''&&!(typeof d.ate==='string'&&mesReal(d.ate)))return false;
  if(d.dia!=null&&d.dia!==''&&!(Number.isInteger(Number(d.dia))&&Number(d.dia)>=1&&Number(d.dia)<=31))return false;
  for(const k of['essencial','pago','importado'])if(d[k]!=null&&typeof d[k]!=='boolean')return false;
  for(const k of['parcela','parcelas'])if(d[k]!=null&&!(Number.isInteger(d[k])&&d[k]>=1&&d[k]<=999))return false;
  if(d.desloc!=null&&!Number.isInteger(d.desloc))return false;
  for(const k of['criado','atualizado'])if(d[k]!=null&&!Number.isFinite(d[k]))return false;
  /* itens da compra e dados da nota (opcionais): lista de até 300 itens com nome e total */
  /* tamanho contado em caracteres (emoji conta 1, como no cortar() do app que gravou) */
  const tam=t=>Array.from(t).length;
  if(d.itens!=null&&!(Array.isArray(d.itens)&&d.itens.length<=300&&d.itens.every(x=>x&&typeof x==='object'&&typeof x.nome==='string'&&tam(x.nome)<=120&&numOk(x.total)&&(x.qtd==null||numOk(x.qtd)&&x.qtd>0)&&(x.produto==null||typeof x.produto==='string'&&tam(x.produto)<=60))))return false;
  if(d.nota!=null&&!(typeof d.nota==='object'&&!Array.isArray(d.nota)&&['chave','cnpj','loja'].every(k=>d.nota[k]==null||typeof d.nota[k]==='string'&&tam(d.nota[k])<=80)&&(d.nota.url==null||typeof d.nota.url==='string'&&d.nota.url.length<=600)))return false;
  /* nota lida pelo QR e ainda sem itens; conta no cartão (data da cobrança, fatura que a reconheceu) */
  if(d.notaPend!=null&&!(typeof d.notaPend==='object'&&!Array.isArray(d.notaPend)&&(d.notaPend.chave==null||typeof d.notaPend.chave==='string'&&d.notaPend.chave.length<=80)&&typeof d.notaPend.url==='string'&&d.notaPend.url.length<=600))return false;
  if(d.dataCartao!=null&&d.dataCartao!==''&&!(typeof d.dataCartao==='string'&&dataReal(d.dataCartao)))return false;
  if(d.naFatura!=null&&!(typeof d.naFatura==='string'&&dataReal(d.naFatura)))return false;
  if(d.faturaConferida!=null&&typeof d.faturaConferida!=='boolean')return false;
  return true;
}
function lerBackup(txt){
  let j;try{j=JSON.parse(txt)}catch(_){throw new Error('O arquivo não é uma cópia de segurança válida (JSON).')}
  let regs=[],ignorados=0;
  if(j&&Array.isArray(j.registros))regs=j.registros;
  else if(j&&typeof j==='object'){for(const col of COLS)for(const x of(Array.isArray(j[col])?j[col]:[])){if(!x||typeof x!=='object'){ignorados++;continue}const d=Object.assign({},x);delete d.id;regs.push({id:x.id,col,dados:d})}
    if(j.config&&typeof j.config==='object')regs.push({id:'geral',col:'config',dados:j.config})}
  const grupos={};let config=null;
  for(const r of regs){
    if(!r||typeof r!=='object'||typeof r.dados!=='object'||!r.dados||Array.isArray(r.dados)||typeof r.id!=='string'||!r.id||r.id.length>64){ignorados++;continue}
    if(r.col==='config'){if(r.id==='geral')config=r.dados;else ignorados++;continue}
    /* "geral" é a linha dos Ajustes: nunca pode virar um lançamento */
    if(!COLS.includes(r.col)||r.id==='geral'){ignorados++;continue}
    const d=Object.assign({},r.dados);delete d.id;
    if(!registroValido(r.col,d)){ignorados++;continue}
    if(YEARLY.includes(r.col))d.ano=anoDe(d.mes);
    /* cada registro mantém o próprio código (a fatura pode ter mais de um pagamento) */
    {const idF=r.id,g=grupos[r.col]=grupos[r.col]||[],ja=g.findIndex(x=>x.id===idF);
      /* o mesmo código duas vezes no arquivo: vale o último (o banco recusaria o lote inteiro) */
      if(ja>=0){g[ja]=Object.assign(d,{id:idF});ignorados++}else g.push(Object.assign(d,{id:idF}))}
  }
  const total=sum(Object.values(grupos),g=>g.length);
  if(!total&&!config)throw new Error('Nenhum lançamento válido encontrado neste arquivo.');
  /* quando a cópia foi feita: o que foi apagado depois disso não volta (a não ser que a pessoa peça) */
  const ex=j&&typeof j.exportado==='string'?Date.parse(j.exportado):NaN;
  return{grupos,config,total,ignorados,exportado:Number.isFinite(ex)?ex:0};
}
/* o que está na cópia e foi apagado aqui depois dela (Ajustes > apagados): lançamentos, itens das listas, locais, viagens, regras e limites */
function apagadosDepois(lido,ap){ap=ap&&typeof ap==='object'?ap:(S.config&&S.config.apagados)||{};const exp=lido.exportado||0,dep=k=>Number(ap[k])>exp;
  const regs=new Set(),chaves=new Set();
  for(const col of COLS)for(const x of lido.grupos[col]||[])if(dep('reg:'+x.id))regs.add(x.id);
  const b=lido.config;if(b){const tmp=new Set();
    for(const k of Object.keys(CFG_LABELS))for(const x of Array.isArray(b[k])?b[k]:[])if(typeof x==='string')tmp.add('l:'+k+':'+norm(x));
    for(const x of Array.isArray(b.locais)?b.locais:[])if(x&&typeof x.id==='string')tmp.add('local:'+x.id);
    for(const x of Array.isArray(b.viagens)?b.viagens:[])if(x&&typeof x.id==='string')tmp.add('viagem:'+x.id);
    for(const r of Array.isArray(b.regrasCat)?b.regrasCat:[])if(r&&typeof r.t==='string')tmp.add('regra:'+norm(r.t.replace(/\s+/g,' ').trim()));
    for(const k of Object.keys(b.orcamentos&&typeof b.orcamentos==='object'?b.orcamentos:{}))tmp.add('orc:'+norm(k));
    for(const k of tmp)if(dep(k))chaves.add(k)}
  return{regs,chaves,n:regs.size+chaves.size}}
/* tipo (col) de cada id que já existe: a cópia não pode trocar um lançamento de tipo */
async function colsExistentes(){
  const m=new Map();
  m.versao=new Map();
  if(S.mode!=='cloud'){for(const col of COLS)for(const x of rows(col)){m.set(x.id,col);m.versao.set(x.id,Number(x.atualizado)||0)}return m}
  for(let from=0;;from+=1000){const{data,error}=await sb.from('registros').select('id,col,atualizado:dados->>atualizado').order('id').range(from,from+999);
    if(error){writeErr(error);throw error}for(const r of data){m.set(r.id,r.col);m.versao.set(r.id,Number(r.atualizado!=null?r.atualizado:r.dados&&r.dados.atualizado)||0)}if(data.length<1000)break}
  return m;
}
/* restaura a cópia já lida (lerBackup): grava os lançamentos e soma as listas de Ajustes; avisa o resultado */
async function restaurarBackup(lido,trazerApagados){
      let n=0,pulados=0,mesmoLocal=0,maisNovos=0,ficaram=0;const existe=await colsExistentes();
      /* apagado aqui depois da cópia: continua apagado (com trazerApagados, volta e sai da anotação) */
      const apag=trazerApagados?{regs:new Set(),chaves:new Set(),n:0}:apagadosDepois(lido),voltaram=[];
      /* local da cópia com o mesmo nome e dono de um local que já existe aqui (com outro código): os lançamentos passam a usar o daqui */
      let atuais=locais(),divSalva=!!(S.config&&S.config.divisaoEscolhida===true);if(S.mode==='cloud'){const{data,error}=await sb.from('registros').select('dados').eq('id','geral').maybeSingle();if(error){writeErr(error);throw error}atuais=((data&&data.dados&&data.dados.locais)||[]).filter(l=>l&&l.id&&l.nome);divSalva=!!(data&&data.dados&&data.dados.divisaoEscolhida===true)}
      const troca={};{const bl=lido.config&&Array.isArray(lido.config.locais)?lido.config.locais:[];
        for(const x of bl){if(!x||typeof x.id!=='string'||typeof x.nome!=='string')continue;
          const igual=atuais.find(l=>l.id!==x.id&&norm(l.nome)===norm(x.nome)&&(l.dono||'')===(typeof x.dono==='string'?x.dono:''));
          if(igual&&!atuais.some(l=>l.id===x.id))troca[x.id]=igual.id}}
      const trocar=x=>{if(!Object.keys(troca).length)return x;const o=Object.assign({},x);for(const k of['local','de','para'])if(o[k]&&troca[o[k]])o[k]=troca[o[k]];return o};
      const velhos=[];
      for(const col of COLS){const g=(lido.grupos[col]||[]).filter(x=>{if(apag.regs.has(x.id)){ficaram++;return false}if(!existe.has(x.id))voltaram.push(x.id);const c=existe.get(x.id);if(c&&c!==col){pulados++;return false}return true}).map(trocar)
          .filter(x=>{if(x.tipo==='transf'&&x.de===x.para){mesmoLocal++;return false}return true})
          /* lançamento alterado aqui depois da cópia: fica a versão daqui, mais nova */
          .filter(x=>{const v=existe.versao.get(x.id);if(v&&Number(x.atualizado||0)<v){maisNovos++;return false}return true});
        /* preservar: mantém quem lançou, quem alterou e a versão gravados na cópia */
        for(let i=0;i<g.length;i+=500){await putMany(col,g.slice(i,i+500),{preservar:true});n+=Math.min(500,g.length-i)}
        /* pagamento de fatura igual a um da cópia (mesma data, valor e local) gravado aqui com outro código: sai, para não contar em dobro.
           Pagamento diferente (outra parte da fatura, feita depois da cópia) fica */
        if(col==='movs'){const daCopia=new Set(g.map(x=>x.id)),chave=x=>x.mes+'|'+x.cartao+'|'+(x.dataPago||'')+'|'+(numOk(x.valor)?cents(x.valor):'-')+'|'+(x.local||'');
          const iguais=new Set(g.filter(x=>x.tipo==='fatura').map(chave));
          for(const x of rows('movs'))if(x.tipo==='fatura'&&!daCopia.has(x.id)&&iguais.has(chave(x)))velhos.push(x.id)}}
      for(const id of new Set(velhos))await del('movs',id);
      let cfgOk=true;
      if(lido.config){const b=lido.config,txt=a=>Array.isArray(a)?a.filter(x=>typeof x==='string'&&x.trim()):[];
        const obj=(o,ok)=>{const r={};if(o&&typeof o==='object'&&!Array.isArray(o))for(const[k,v]of Object.entries(o))if(ok(v))r[k]=v;return r};
        /* v95: as correções de produto da cópia passam pela migração (91 e 95) antes de juntar: aqui ela já foi feita e não roda de novo */
        if(b.apelidos&&typeof Nota==='undefined'&&typeof modulo==='function'){try{await modulo('nota')}catch(_){}}
        const apB=b.apelidos&&typeof b.apelidos==='object'&&typeof Nota!=='undefined'&&typeof apelidosMigrados==='function'?apelidosMigrados(b.apelidos,Number(b.apelidosV)||0):b.apelidos;
        cfgOk=await saveConfig(f=>{const o=Object.assign({},f),apF=f.apagados&&typeof f.apagados==='object'?f.apagados:{},fora=k=>!trazerApagados&&Number(apF[k])>(lido.exportado||0);
          const semFora=(m,pre)=>{const r={};for(const[k,v]of Object.entries(m))if(!fora(pre+norm(k)))r[k]=v;return r};
          for(const k of Object.keys(CFG_LABELS)){const l=txt(b[k]).filter(x=>(k!=='cartoes'||norm(x)!=='credito')&&!fora('l:'+k+':'+norm(x)));
            /* nomes de fábrica "Pessoa 1", "Pessoa 2" num aparelho novo: ficam só os da cópia; as outras listas são somadas */
            const atual=k==='pessoas'&&JSON.stringify(f[k])===JSON.stringify(DEF[k])&&!rows('entradas').concat(rows('gastos'),rows('contas')).some(x=>DEF.pessoas.includes(x.quem))?[]:f[k]||[];if(l.length)o[k]=[...new Set([].concat(atual,l))]}
          o.orcamentos=Object.assign({},semFora(obj(b.orcamentos,v=>numOk(v)&&v>0),'orc:'),f.orcamentos||{});
          {const lim=t=>t.replace(/\s+/g,' ').trim(),tem=new Set((f.regrasCat||[]).map(r=>r&&norm(lim(String(r.t||'')))));o.regrasCat=(f.regrasCat||[]).concat((Array.isArray(b.regrasCat)?b.regrasCat:[]).filter(r=>r&&typeof r.t==='string'&&lim(r.t)&&lim(r.t).length<=40&&typeof r.c==='string'&&r.c.trim()&&!tem.has(norm(lim(r.t)))&&!fora('regra:'+norm(lim(r.t)))&&(tem.add(norm(lim(r.t))),true)).map(r=>{const o={t:lim(r.t),c:r.c.trim()};/* a forma e o cartão da regra também voltam */if(typeof r.f==='string'&&r.f.trim())o.f=r.f.trim();if(typeof r.k==='string'&&r.k.trim())o.k=r.k.trim();return o})).slice(0,200)}
          o.usuarios=Object.assign({},obj(b.usuarios,v=>typeof v==='string'&&v.trim()),f.usuarios||{});
          o.fechamento=Object.assign({},obj(b.fechamento,v=>Number.isInteger(v)&&v>=1&&v<=31),f.fechamento||{});
          o.vencCartao=Object.assign({},obj(b.vencCartao,v=>Number.isInteger(v)&&v>=1&&v<=31),f.vencCartao||{});
          o.limiteCartao=Object.assign({},obj(b.limiteCartao,v=>numOk(v)&&v>0),f.limiteCartao||{});
          o.catItens=Object.assign({},obj(b.catItens,v=>typeof v==='boolean'),f.catItens||{});
          /* v102: grupos de gasto: os daqui valem; sem grupos gravados aqui, entram os da cópia (só nomes e categorias em texto) */
          if(!Array.isArray(f.grupos)&&Array.isArray(b.grupos)){const gs=b.grupos.filter(g=>g&&typeof g.nome==='string'&&g.nome.trim()&&g.nome.length<=30).slice(0,30).map(g=>Object.assign({nome:g.nome.trim(),cats:txt(g.cats).slice(0,200)},typeof g.base==='string'&&g.base.length<=30?{base:g.base}:{}));if(gs.length){o.grupos=gs;o.gruposVistas=txt(b.gruposVistas)}}
          o.gruposContas=Object.assign({},obj(b.gruposContas,v=>typeof v==='string'&&v.length<=30),f.gruposContas||{});if(!Object.keys(o.gruposContas).length)delete o.gruposContas;
          /* v104: categoria escolhida para cada conta fixa (a daqui vale; a da cópia entra onde aqui não há escolha) */
          o.catsContas=Object.assign({},obj(b.catsContas,v=>typeof v==='string'&&v.length<=60),f.catsContas||{});if(!Object.keys(o.catsContas).length)delete o.catsContas;
          /* partes dos marcadores: a lista daqui fica como está; a da cópia entra só onde aqui não há lista */
          if(typeof listaPartes==='function'&&typeof arrPartes==='function'){const pb=obj(b.partesMarc,v=>Array.isArray(v)),pm=Object.assign({},f.partesMarc&&typeof f.partesMarc==='object'&&!Array.isArray(f.partesMarc)?f.partesMarc:{});
            /* só os marcadores que não têm lista aqui: partes tiradas de propósito numa lista daqui não voltam */
            for(const k of Object.keys(pb)){if(arrPartes(pm[k]).length)continue;const l=listaPartes(arrPartes(pb[k]));if(l.length)pm[k]=l}if(Object.keys(pm).length)o.partesMarc=pm}
          /* orçamento dos marcadores: o daqui fica; o da cópia entra só nos marcadores sem orçamento aqui */
          {const ob=obj(b.orcMarc,v=>v&&typeof v==='object'&&!Array.isArray(v)),om=Object.assign({},f.orcMarc&&typeof f.orcMarc==='object'&&!Array.isArray(f.orcMarc)?f.orcMarc:{});let mudou=false;
            for(const k of Object.keys(ob)){if(om[k]||k.length>80)continue;const x=ob[k],p={};if(x.p&&typeof x.p==='object'&&!Array.isArray(x.p))for(const[kp,vp]of Object.entries(x.p))if(kp.length<=80&&numOk(vp)&&vp>0)p[kp]=vp;
              const t=numOk(x.t)&&x.t>0?x.t:0;if(t||Object.keys(p).length){om[k]={t,p};mudou=true}}if(mudou)o.orcMarc=om}
          /* metas do mês (versão 51): a daqui vale; sem ela, entra a da cópia */
          for(const k of ['metaGastos','metaGuardar'])if(!(numOk(f[k])&&f[k]>0)&&numOk(b[k])&&b[k]>0)o[k]=b[k];
          /* comércios juntados à mão: entram os da cópia que ainda não existem aqui */
          {const bc=b.comercios&&typeof b.comercios==='object'?b.comercios:{},fc=f.comercios||{},curto=v=>typeof v==='string'&&!!v.trim()&&v.length<=120;
            o.comercios={apelidos:Object.assign({},obj(bc.apelidos,curto),fc.apelidos||{}),diferentes:[...new Set([].concat(fc.diferentes||[],txt(bc.diferentes).filter(curto)))].slice(-500)}}
          /* avisos: assinaturas recusadas e alertas já vistos (só textos curtos; dos vistos, só o mês de hoje e o anterior) */
          if(typeof Avisos!=='undefined')o.avisos=Avisos.juntar(f.avisos,b.avisos,S.mesHoje);
          /* locais do dinheiro: entram os que ainda não existem aqui (os atuais ficam como estão) */
          {const tem=new Set((f.locais||[]).map(x=>x&&x.id));
            const novos=(Array.isArray(b.locais)?b.locais:[]).filter(x=>x&&typeof x==='object'&&typeof x.id==='string'&&x.id&&x.id.length<=64&&!tem.has(x.id)
              &&typeof x.nome==='string'&&x.nome.trim()&&(x.inicial==null||numOk(x.inicial))&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x.desde||'')
              &&anoDe(x.desde)>=anoDe(S.mesHoje)-10&&anoDe(x.desde)<=anoDe(S.mesHoje)+1&&!troca[x.id]&&!fora('local:'+x.id)
              &&!(f.locais||[]).some(l=>l&&norm(l.nome)===norm(x.nome)&&(l.dono||'')===(typeof x.dono==='string'?x.dono:''))&&!!tem.add(x.id))
              .map(x=>({id:x.id,nome:cortar(x.nome.trim(),40),tipo:TIPOS_LOCAL.some(t=>t[0]===x.tipo)?x.tipo:'outro',dono:typeof x.dono==='string'?cortar(x.dono,40):'',inicial:x.inicial||0,desde:x.desde}));
            if(novos.length)o.locais=(f.locais||[]).concat(novos)}
          /* produtos lembrados, tamanho padrão e viagens: entram os que ainda não existem aqui */
          o.apelidos=Object.assign({},obj(apB,v=>typeof v==='string'&&v.trim()&&v.length<=60),f.apelidos||{});
          o.padroes=Object.assign({},obj(b.padroes,v=>v&&typeof v==='object'&&numOk(v.valor)&&v.valor>0&&['un','kg','L','m'].includes(v.base)),f.padroes||{});
          {const atuais=Array.isArray(f.viagens)?f.viagens:[],aceitas=atuais.slice();
            for(const x of Array.isArray(b.viagens)?b.viagens:[]){if(!x||typeof x!=='object'||typeof x.id!=='string'||!x.id||x.id.length>64||aceitas.some(z=>z&&z.id===x.id)||fora('viagem:'+x.id))continue;
              const v={id:x.id,nome:typeof x.nome==='string'?x.nome.replace(/\s+/g,' ').trim():'',inicio:x.inicio,fim:x.fim,ativa:x.ativa!==false};
              if(typeof Viagem!=='undefined'&&!Viagem.validar(v,aceitas).length)aceitas.push(v)}
            if(aceitas.length!==atuais.length)o.viagens=aceitas}
          if(!divSalva&&['metade','proporcional','nao'].includes(b.divisao)&&b.divisaoEscolhida===true){o.divisao=b.divisao;o.divisaoEscolhida=true}return o})}
      toast('Cópia restaurada: '+n+(n===1?' lançamento.':' lançamentos.')+(maisNovos?' '+maisNovos+(maisNovos===1?' ficou como estava aqui porque foi alterado depois da cópia.':' ficaram como estavam aqui porque foram alterados depois da cópia.'):'')+(pulados?' '+pulados+(pulados===1?' ignorado porque o código já é':' ignorados porque o código já é')+' de outro tipo de lançamento.':'')+(mesmoLocal?' '+mesmoLocal+(mesmoLocal===1?' transferência ignorada: os dois locais dela':' transferências ignoradas: os dois locais delas')+' são o mesmo local daqui.':'')+(cfgOk?'':' As listas de Ajustes não foram salvas; restaure de novo para tentar.')
        +((ficaram+apag.chaves.size)?' '+(ficaram+apag.chaves.size)+((ficaram+apag.chaves.size)===1?' item apagado aqui depois da cópia continuou apagado.':' itens apagados aqui depois da cópia continuaram apagados.'):''));
      /* trouxe de volta o que tinha sido apagado: sai da anotação */
      if(trazerApagados&&typeof anotarApagados==='function'){const ap=(S.config&&S.config.apagados)||{};const ids=voltaram.filter(id=>ap['reg:'+id]);if(ids.length)anotarApagados(ids,true)}}
