/* Finanças da casa: lançar em poucos toques (versão 87).
   Lancar.sugerir: conta pura (testada em testes/lancar.test.js). O resto monta a tela rápida POR CIMA do formulário de sempre:
   os campos, os nomes (f-valor, f-categoria…), as regras e o Salvar são os mesmos do app.js; aqui só se muda onde cada um aparece.
   Duas partes na mesma folha: "rapida" (valor, categoria, teclado) e "detalhes" (todo o resto). */
const Lancar=(()=>{
  const DIA=86400000,dMs=d=>Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10));
  /* categoria mais provável para um gasto novo, pelo que já foi lançado nos últimos 180 dias: conta mais o que tem valor parecido,
     o que é recente, da mesma pessoa e no mesmo dia da semana. Com menos de 5 gastos na conta, não arrisca (null) */
  function sugerir(gastos,q){const hj=dMs(q.hoje),sem=new Date(hj).getUTCDay(),pt={};let n=0;
    for(const g of gastos){if(!g||!/^\d{4}-\d\d-\d\d$/.test(g.data||'')||!(g.valor>0)||!q.categorias.includes(g.categoria)||Number(g.parcela)>1)continue;
      const dias=(hj-dMs(g.data))/DIA;if(dias<0||dias>180)continue;n++;
      let p=Math.exp(-dias/60);if(q.quem&&g.quem===q.quem)p*=1.3;if(new Date(dMs(g.data)).getUTCDay()===sem)p*=1.25;
      if(q.valor>0){const tot=Number(g.valor)*(Number(g.parcelas)>1?Number(g.parcelas):1),r=Math.log(q.valor/tot)/.35;p*=.15+3*Math.exp(-r*r/2)}
      pt[g.categoria]=(pt[g.categoria]||0)+p}
    if(n<5)return null;const L=Object.keys(pt).sort((a,b)=>pt[b]-pt[a]||a.localeCompare(b,'pt-BR'));return L[0]||null}
  /* jeito de lançar, guardado neste aparelho: "rapido" (padrão) ou "completo" (o formulário inteiro de uma vez, como antes da 87) */
  const CH='fin.lancar',modo=()=>{try{return localStorage.getItem(CH)==='completo'?'completo':'rapido'}catch(_){return'rapido'}};
  const guardar=m=>{try{localStorage.setItem(CH,m)}catch(_){}};
  /* veio do "+" (ou da troca Gasto/Entrada/Conta): a conta fixa também mostra a troca no alto */
  let doMais=false;
  /* v89: a troca leva também o que foi escolhido em "Mais detalhes" e existe no outro tipo (data, quem e conta).
     v90: o que foi levado continua marcado como escolhido (Gasto → Entrada → Gasto não volta para hoje), e o marcador vai junto */
  const evValor=()=>{try{return new InputEvent('input',{bubbles:true})}catch(_){return new Event('input',{bubbles:true})}};
  function porValor(el,valor){if(!valor||!el)return;el.value=valor;el.dispatchEvent(evValor())}
  function trocar(k,valor,leva){doMais=true;try{if(k==='gasto')formGasto();else if(k==='entrada')formEntrada();else formConta()}finally{doMais=false}
    porValor(document.getElementById(k==='conta'?'f-valorC':'f-valor'),valor);
    for(const[id,v]of Object.entries(leva||{})){const c=document.getElementById(id);if(!c||v==null)continue;if(c.tagName==='SELECT'&&![...c.options].some(o=>o.value===v))continue;
      c.dataset.mexido='1';if(c.value===v)continue;c.value=v;c.dispatchEvent(new Event('change',{bubbles:true}))}}
  /* o que vai junto na troca: data, quem e conta escolhidos, e o marcador escrito */
  function oQueLeva(){const leva={};for(const id of['f-data','f-quem','f-local']){const c=document.getElementById(id);if(c&&c.dataset.mexido)leva[id]=c.value}
    const mk=document.getElementById('f-marcador');if(mk&&mk.value.trim())leva['f-marcador']=mk.value;return leva}
  const TIPOS=[['gasto','Gasto'],['entrada','Entrada'],['conta','Conta']];
  function barraTipos(atual,valorEl,podeTrocar){
    return h('div',{class:'lr-tipos',role:'group','aria-label':'O que lançar'},TIPOS.map(([k,l])=>h('button',{type:'button','data-tipo':k,'aria-pressed':String(k===atual),onclick(){if(k!==atual&&podeTrocar())trocar(k,valorEl&&valorEl.value,oQueLeva())}},l)),
      h('button',{type:'button',class:'lr-outros','aria-label':'Outras opções: reserva, transferência, pagar fatura, viagem e mais',onclick(){if(podeTrocar())menuLancar(valorEl&&valorEl.value)}},svgIco('pontos',20)))}
  /* botões para escolher o valor de um <select> que continua no formulário (escondido): tocar troca o select e avisa como sempre */
  function botoes(c,rotulo,op){op=op||{};const sel=c.el,ops=[...sel.options].sort((a,b)=>!a.value-!b.value),max=op.max||99,bts=[];
    const muda=v=>{if(sel.value===v)return;sel.dataset.mexido='1';sel.value=v;sel.dispatchEvent(new Event('change'))};
    ops.forEach((o,i)=>{bts.push(h('button',{type:'button',class:op.classe||'lr-chip','data-v':o.value,hidden:i>=max,'aria-pressed':'false',onclick:()=>muda(o.value)},op.rosto?op.rosto(o):o.textContent))});
    const mais=ops.length>max?h('button',{type:'button',class:'lr-chip lr-chip-mais','aria-expanded':'false',onclick(){bts.forEach(b=>{b.hidden=false});mais.remove();try{bts[max].focus({preventScroll:true})}catch(_){}}},'Outros…'):null;
    const sinc=()=>bts.forEach(b=>{const e=b.getAttribute('data-v')===sel.value;b.setAttribute('aria-pressed',String(e));if(e)b.hidden=false});
    const g=h('div',{class:op.grupo||'lr-chips',role:'group','aria-label':rotulo},bts,mais);
    const s0=c.sync;c.sync=()=>{if(s0)s0();sinc()};sel.addEventListener('change',sinc);sinc();
    /* o que o campo mostrava antes (lista ou botões simples) sai de vista; o select continua valendo */
    for(const f of [...c.wrap.children])if(f!==sel&&!f.matches('.lbl,label,small'))f.remove();
    for(const l of c.wrap.querySelectorAll('label[for]'))if(l.htmlFor===sel.id)l.removeAttribute('for');
    sel.classList.add('seg-sel');sel.tabIndex=-1;sel.setAttribute('aria-hidden','true');c.wrap.insertBefore(g,sel);return g}
  /* data: Hoje, Ontem ou Outro dia (o campo de data aparece quando não é hoje nem ontem) */
  function botoesData(c){const el=c.el,hj=hoje(),on=addDias(hj,-1);
    const por=v=>{el.dataset.mexido='1';el.value=v;outro=false;el.dispatchEvent(new Event('change'));sinc()};let outro=false;
    const b=[h('button',{type:'button',class:'lr-chip',onclick:()=>por(hj)},'Hoje'),h('button',{type:'button',class:'lr-chip',onclick:()=>por(on)},'Ontem'),
      h('button',{type:'button',class:'lr-chip',onclick(){outro=true;sinc();try{el.focus({preventScroll:true});if(el.showPicker)el.showPicker()}catch(_){}}},svgIco('mes',17),'Outro dia')];
    const sinc=()=>{const v=el.value,q=!outro&&v===hj?0:!outro&&v===on?1:2;b.forEach((x,i)=>x.setAttribute('aria-pressed',String(i===q)));el.hidden=q!==2};
    const s0=c.sync;c.sync=()=>{if(s0)s0();sinc()};el.addEventListener('change',e=>{if(e&&e.isTrusted)el.dataset.mexido='1';if(el.value===hj||el.value===on)outro=false;sinc()});sinc();
    c.wrap.insertBefore(h('div',{class:'lr-chips',role:'group','aria-label':'Quando'},b),el)}
  const icoLocal=t=>({conta:'banco',dinheiro:'dinheiro',beneficio:'cartao'})[t]||'banco';
  /* contas em cartões, com o saldo de hoje de cada uma */
  function cartoesLocal(c,rotulo){let fim=new Map();
    try{const s=saldosLocais(S.mesHoje||S.mes);if(s&&!s.falta)fim=new Map(s.linhas.map(x=>[x.l.id,x]))}catch(_){}
    botoes(c,rotulo,{classe:'lr-conta',grupo:'lr-contas',rosto(o){const x=fim.get(o.value),l=x?x.l:locais().find(z=>z.id===o.value);
      if(!l)return[h('span',{class:'lr-c-nome'},o.textContent)];
      return[svgIco(icoLocal(l.tipo),18),h('span',{class:'lr-c-nome'},o.textContent),x&&x.ativo?h('span',{class:'lr-c-val num'+(x.fim<0?' neg':'')},brl(x.fim).replace(/R\$\s*/,'')):null]}})}
  /* valor grande desenhado por cima do campo (o "R$" e os centavos menores); o campo de verdade continua ali, com o mesmo texto */
  function rostoValor(c){const el=c.el,r=h('div',{class:'lr-valor num','aria-hidden':'true'}),cx=h('div',{class:'lr-valor-cx'});
    el.parentNode.insertBefore(cx,el);cx.append(r,el);
    const pinta=()=>{const m=String(el.value||'').replace(/\u00a0/g,' ').match(/([\d.]+),(\d\d)/),i=m?m[1]:'0',d=m?m[2]:'00';
      r.replaceChildren(h('span',{class:'lr-rs'},'R$'),h('span',{class:'lr-int'},i),h('span',{class:'lr-cent'},','+d));
      r.classList.toggle('vazio',!m);r.setAttribute('data-tam',i.length>7?'p':i.length>5?'m':'g')};
    el.addEventListener('input',pinta);el.addEventListener('change',pinta);const s0=c.sync;c.sync=()=>{if(s0)s0();pinta()};pinta()}
  /* teclado próprio: escreve no campo de valor (mesma máscara). O primeiro número substitui um valor que já veio pronto */
  function teclado(el,jaVeio){let novo=!!jaVeio;const manda=(v,tipo)=>{el.value=v;let ev;try{ev=new InputEvent('input',{bubbles:true,inputType:tipo})}catch(_){ev=new Event('input',{bubbles:true})}el.dispatchEvent(ev)};
    const num=t=>()=>{const a=novo?'':el.value.replace(/\D/g,'').replace(/^0+/,'');novo=false;if(!a&&/^0+$/.test(t))return;if((a+t).length>10)return;manda(a+t,'insertText')};
    const apaga=()=>{const a=el.value.replace(/\D/g,'').replace(/^0+/,'');novo=false;manda(a.slice(0,-1),'deleteContentBackward')};
    el.addEventListener('keydown',()=>{novo=false});
    const t=(r,f,x)=>h('button',Object.assign({type:'button',class:'lr-tecla',onclick:f,onpointerdown:e=>e.preventDefault()},x||{}),r);
    return h('div',{class:'lr-teclado lr-so-rap',role:'group','aria-label':'Teclado do valor'},['1','2','3','4','5','6','7','8','9'].map(n=>t(n,num(n))),
      t('00',num('00'),{class:'lr-tecla menor'}),t('0',num('0')),t(svgIco('apagar',24),apaga,{class:'lr-tecla menor','aria-label':'Apagar o último número'}))}
  /* chamado pelo openForm depois de montar o formulário. x: {dlg,form,ctl,o,vals,show} */
  function montar(x){const{form,ctl,o,vals}=x,r=o.rapido,topo=form.querySelector('.form-top'),tit=topo.querySelector('h2');
    if(modo()!=='rapido')return null;
    if(r.tipo==='conta'){if(doMais)topo.after(barraTipos('conta',ctl.valorC&&ctl.valorC.el,()=>{const n=ctl.nome&&ctl.nome.el;if(!n||!n.value.trim())return true;toast('Esta conta já tem nome. Salve ou feche antes de trocar.');return false}));return null}
    const err=form.querySelector('.err'),acoes=form.querySelector('.acoes-form'),V=ctl.valor,K=ctl.categoria||ctl.tipo,tituloDet='Mais detalhes',titulo=tit.textContent;
    form.classList.add('lr');
    const temConteudo=()=>{const v=vals();return !!(v.itens&&(v.itens.n>0||v.itens.pend||v.itens.nota)||v.descricao)};
    /* 1. tudo o que não é valor nem categoria vai para os detalhes */
    const det=h('div',{class:'lr-det'}),rep=o.top||null;
    for(const n of [...form.children])if(![topo,V.wrap,K.wrap,rep,err,acoes].includes(n))det.append(n);
    form.insertBefore(det,err);
    /* 2. dentro dos detalhes: quando, de onde, como e quem em botões, no alto; parcelas (no crédito) à vista; o resto como sempre */
    const ordem=['data','local','forma','cartao','parcelas','proximo','quem','progTxt','fatura','viagemTxt','naViagem'].map(k=>ctl[k]&&ctl[k].wrap).filter(Boolean);
    for(const w of ordem.reverse())det.insertBefore(w,det.firstChild);
    for(const g of det.querySelectorAll('.grid2'))if(!g.children.length)g.remove();
    const lb=(k,t)=>{const l=ctl[k]&&ctl[k].wrap.querySelector('label,.lbl');if(l)l.textContent=t;const f=(o.fields||[]).find(z=>z&&z.name===k);if(f)f.label=t};
    if(ctl.data){botoesData(ctl.data);lb('data','Quando')}
    if(ctl.quem&&ctl.quem.el.options.length<=8){botoes(ctl.quem,'De quem');lb('quem','De quem')}
    if(ctl.cartao&&ctl.cartao.el.options.length<=8)botoes(ctl.cartao,'Cartão');
    if(ctl.local){cartoesLocal(ctl.local,r.tipo==='gasto'?'De onde saiu':'Onde entrou');lb('local',r.tipo==='gasto'?'De onde saiu':'Onde entrou')}
    if(ctl.tipo)botoes(ctl.tipo,'Tipo',{max:5});
    /* o resumo de "Mais opções" não repete a data e a pessoa, que agora estão à vista */
    const resumoAnt=o.maisResumo;if(resumoAnt)o.maisResumo=v=>resumoAnt(Object.assign({},v,{data:'',quem:'',parcelas:1}));
    /* 3. valor grande, selo com o resumo, atalhos e teclado */
    rostoValor(V);lb('valor','Quanto foi?');
    const selo=h('button',{type:'button',class:'lr-selo lr-so-rap','aria-label':'Mudar data, conta e pessoa',onclick:()=>fase('detalhes')});
    const seloTxt=()=>{const v=vals(),P=[],cr=v.forma!=null&&isCredito(v.forma),pl=(i,t)=>{if(t)P.push(h('span',{class:'lr-s-it'},i?svgIco(i,15):null,t))};
      pl('mes',v.data===hoje()?'Hoje':v.data===addDias(hoje(),-1)?'Ontem':dataResumo(v.data)||'Sem data');
      if(cr)pl('cartao',v.cartao||'Crédito');else{const l=v.local&&locais().find(z=>z.id===v.local);if(l)pl(icoLocal(l.tipo),l.nome);else if(v.forma)pl('',v.forma)}
      if(cr&&(v.parcelas||1)>1)pl('',v.parcelas+'x');pl('',v.quem);if(v.marcador)pl('marcador',v.marcador);
      selo.replaceChildren(...P);selo.setAttribute('aria-label',P.map(x=>x.textContent).filter(Boolean).join(', ')+'. Mudar data, conta e pessoa')};
    V.wrap.after(selo);if(rep){rep.classList.add('lr-so-rap');K.wrap.before(rep)}
    const qr=r.tipo==='gasto'&&ctl.itens?h('button',{type:'button',class:'lr-atalho',onclick(){fase('detalhes');
      /* categoria que não pede itens: entra no modo "só a nota"; nos dois casos a câmera abre neste mesmo toque */
      if(ctl.itens.wrap.hidden){const n=form.querySelector('.pedir-nota');if(n)n.click()}
      const b=form.querySelector('.it-qr');if(b)b.click()}},svgIco('qr',18),'Ler QR code'):null;
    const bMais=h('button',{type:'button',class:'lr-atalho lr-abre',onclick:()=>fase('detalhes')},svgIco('mais',18),'Mais detalhes');
    K.wrap.after(h('div',{class:'lr-atalhos lr-so-rap'},qr,bMais));
    form.insertBefore(teclado(V.el,V.el.value),err);
    const volta=h('button',{type:'button',class:'fechar lr-volta','aria-label':'Voltar para o valor',onclick:()=>fase('rapida')},svgIco('esq',20));
    topo.insertBefore(volta,tit);const tipos=barraTipos(r.tipo,V.el,()=>{if(!temConteudo())return true;toast('Este lançamento já tem descrição ou itens. Salve ou feche antes de trocar.');return false});
    topo.insertBefore(tipos,tit);
    /* mês aberto diferente do atual: diz em que mês o lançamento está sendo feito */
    if(S.mes!==hoje().slice(0,7))V.wrap.insertBefore(h('p',{class:'lr-mes lr-so-rap'},'Lançando em '+nomeMes(S.mes)),V.wrap.firstChild);
    /* 4. categoria sugerida pelo histórico: enquanto a pessoa não escolher outra (nem uma regra ou nota decidir), acompanha o valor digitado */
    if(r.sugere){const dica=h('span',{class:'lr-sug',hidden:true},'sugerida pelo seu histórico'),lbk=K.wrap.querySelector('.lbl');if(lbk)lbk.append(dica);let t=0,ult=null;
      /* v90: a categoria que muda sozinha é anunciada ao leitor de tela */
      const fala=h('span',{class:'so-leitor','aria-live':'polite'});K.wrap.append(fala);
      const temNota=v=>!!(v.itens&&(v.itens.n>0||v.itens.pend||v.itens.nota||v.itens.qr));
      const rodar=()=>{t=0;if(!form.isConnected)return;const v=vals();if(!r.podeSugerir()||temNota(v)){dica.hidden=true;return}const k=r.sugere(v.valor,v.quem);if(!k){dica.hidden=true;return}ult=k;
        if(K.el.value!==k){r.por(k);if(K.el.value===k)fala.textContent='Categoria '+k+', sugerida pelo seu histórico'}dica.hidden=K.el.value!==k};
      /* v90: valor posto pelo app (soma dos itens, total da nota) chega como Event simples; o do teclado próprio e o digitado, como InputEvent */
      V.el.addEventListener('input',e=>{if(!(e.isTrusted||typeof InputEvent!=='undefined'&&e instanceof InputEvent))return;clearTimeout(t);t=setTimeout(rodar,350)});K.el.addEventListener('change',()=>{if(K.el.value!==ult||!r.podeSugerir())dica.hidden=true});
      form.addEventListener('submit',()=>clearTimeout(t),true);if(r.podeSugerir())rodar()}
    const fase=(f,semFoco)=>{const d=f==='detalhes';form.setAttribute('data-fase',f);tit.textContent=d?tituloDet:titulo;V.el.inputMode=d?'numeric':'none';
      if(!d)seloTxt();if(semFoco)return;const a=document.activeElement;if(a&&a.blur&&a!==document.body)a.blur();x.dlg.scrollTop=0;
      const alvo=d?tit:selo;if(d)tit.setAttribute('tabindex','-1');try{alvo.focus({preventScroll:true})}catch(_){}};
    const s0=ctl.valor.sync;ctl.valor.sync=()=>{if(s0)s0();seloTxt()};
    form.faseLancar=fase;fase(r.detalhes?'detalhes':'rapida',true);x.show();
    /* um erro num campo que está nos detalhes abre os detalhes */
    form.mostrarCampo=el=>{if(form.getAttribute('data-fase')==='rapida'&&(!el||det.contains(el)))fase('detalhes',true)};
    return form}
  return{sugerir,modo,guardar,montar,trocar,abrir(){if(modo()==='rapido')trocar('gasto');else menuLancar()}}
})();
if(typeof module!=='undefined')module.exports=Lancar;
