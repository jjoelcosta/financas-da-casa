import asyncio,sys,json
from playwright.async_api import async_playwright
from comum import abrir,APP,BASE,CHROME
P=APP
GERA="""(seed)=>{let s=seed;const rnd=()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296},pick=a=>a[Math.floor(rnd()*a.length)],val=(a,b)=>Math.round((a+rnd()*(b-a))*100)/100,pad=n=>String(n).padStart(2,'0');
 const padrao=cfg(),cf=Object.assign({},padrao,S.config||{});cf.pessoas=['Ana','Bruno'];cf.cartoes=rnd()<.2?[]:['Nubank','Itaú'];
 const comLoc=rnd()<.8;cf.locais=comLoc?[{id:'A',nome:'Conta',tipo:'conta',dono:'Ana',inicial:val(0,5000),desde:'2026-09'},{id:'C',nome:'Dinheiro',tipo:'dinheiro',dono:'',inicial:val(0,300),desde:'2026-09'}]:[];
 if(rnd()<.6){cf.fechamento={Nubank:1+Math.floor(rnd()*28),'Itaú':1+Math.floor(rnd()*28)};cf.vencCartao={Nubank:1+Math.floor(rnd()*28),'Itaú':1+Math.floor(rnd()*28)}}else{cf.fechamento={};cf.vencCartao={}}
 cf.limiteCartao=rnd()<.5?{Nubank:3000,'Itaú':1500}:{};cf.orcamentos=rnd()<.5?{Mercado:500}:{};cf.regrasCat=rnd()<.5?[{t:'merc',c:'Mercado',f:'Crédito',k:'Nubank'}]:[];
 S.config=cf;S.store={};let n=0;const add=(col,d)=>{const k=['entradas','gastos','contas'].includes(col)?col+':'+d.mes.slice(0,4):col;(S.store[k]=S.store[k]||[]).push(Object.assign({id:'z'+(n++),criado:1700000000000+n},d.mes?{ano:+d.mes.slice(0,4)}:{},d))};
 const meses=['2026-09','2026-10','2026-11','2026-12','2027-01','2027-02'],cats=cf.categorias.slice(0,8),formas=['Dinheiro','Débito','Pix','Crédito'];
 const addMesL=(m,k)=>{let[y,mo]=m.split('-').map(Number);mo+=k;while(mo>12){mo-=12;y++}return y+'-'+pad(mo)};
 for(const m of meses){const fut=m>'2026-12';
  if(!fut||rnd()<.3){add('entradas',{descricao:'Sal',tipo:'Salário',valor:val(3000,9000),mes:m,data:m+'-05',local:comLoc?'A':'',quem:pick(cf.pessoas)});if(rnd()<.4)add('entradas',{tipo:pick(cf.tiposEntrada||['Outros']),valor:val(50,800),mes:m,data:m+'-'+pad(1+Math.floor(rnd()*27)),local:comLoc?'A':'',quem:'Ana',marcador:rnd()<.3?'Praia':undefined})}
  const ng=fut?Math.floor(rnd()*3):3+Math.floor(rnd()*25);
  for(let i=0;i<ng;i++){const fo=pick(formas),dia=1+Math.floor(rnd()*27),data=m+'-'+pad(dia),cr=fo==='Crédito',ct=cr&&cf.cartoes.length&&rnd()<.9?pick(cf.cartoes):'';
   const base={descricao:rnd()<.8?pick(['Mercado X','Padaria','Posto','Farmácia','iFood','=SOMA(1)','Loja; com "aspas"','-desconto']):'',categoria:pick(cats),forma:fo,data,quem:pick(cf.pessoas),essencial:rnd()<.3,marcador:rnd()<.15?'Praia':undefined};
   if(cr){if(ct)base.cartao=ct;const d=deslocFatura('Crédito',ct,data),m0=addMesL(m,d||0),np=rnd()<.25?2+Math.floor(rnd()*5):1,v=val(5,600);
     if(np>1){const g='G'+n;for(let p=1;p<=np;p++)add('gastos',Object.assign({},base,{valor:v,mes:addMesL(m0,p-1),parcela:p,parcelas:np,grupo:g},p===1&&rnd()<.5?{itens:[{nome:'Coisa',qtd:1,un:'UN',unit:v*np,total:v*np}]}:{}))}
     else add('gastos',Object.assign({},base,{valor:v,mes:m0}))}
   else add('gastos',Object.assign({},base,{valor:val(2,400),mes:m,local:comLoc?pick(['A','C']):''},rnd()<.2?{itens:[{nome:'Leite 1L',qtd:2,un:'UN',unit:4.5,total:9},{nome:'Banana',qtd:0.7,un:'KG',unit:7,total:4.9}]}:{}))}
  if(!fut||rnd()<.5)for(const nome of ['Aluguel','Luz','Internet','Streaming','Plano de saúde']){if(rnd()<.15)continue;const cr=nome==='Streaming'&&cf.cartoes.length&&rnd()<.7,dia=1+Math.floor(rnd()*27),pago=!cr&&!fut&&rnd()<.7,pl=val(30,1500);
   add('contas',Object.assign({nome,planejado:pl,dia,mes:m},cr?{forma:'Crédito',cartao:'Nubank',dataCartao:m+'-'+pad(dia)}:pago?{pago:true,valor:rnd()<.3?val(30,1500):undefined,dataPago:m+'-'+pad(dia),local:comLoc?'A':'',quem:'Ana',forma:'Pix'}:{},rnd()<.1?{ate:addMesL(m,2)}:{}))}
  if(!fut&&rnd()<.6)add('reservas',{nome:pick(['Poupança','Previdência PGBL']),tipo:pick(cf.tiposReserva||['Reserva']),valor:rnd()<.2?-val(50,300):val(50,700),mes:m,data:m+'-10',local:comLoc?'A':'',quem:'Ana'});
 }
 if(comLoc){const ks=new Set();for(const g of (S.store['gastos:2026']||[]))if(g.forma==='Crédito')ks.add(g.mes+'|'+(g.cartao||'Crédito'));
  for(const x of ks){if(rnd()<.45){const[mes,k]=x.split('|');if(mes>'2026-12')continue;const tot=totalFatura(mes,k);if(!tot)continue;const parcial=rnd()<.4;
   add('movs',{tipo:'fatura',mes,cartao:k,valor:parcial?Math.round(tot*rnd())/100:tot/100,dataPago:mes+'-'+pad(1+Math.floor(rnd()*27)),local:'A'})}}
  if(rnd()<.5)add('movs',{tipo:'transf',de:'A',para:'C',valor:100,data:'2026-12-03',mes:'2026-12'})}
 add('metas',{nome:'Viagem',alvo:5000,prazo:'2027-08'});
 memoSaldos=null;S.mes='2026-12';render(true);return n}"""
INV="""()=>{const out=[],H=S.mesHoje,eq=(n,a,b)=>{if(a!==b)out.push(n+': '+a+' != '+b)};
 // previsão: a soma das faturas das linhas é a soma das faturas que vencem de (hoje-12) até (hoje+n), cada uma uma vez só
 for(const n of [6,12]){const d=dadosPrevisao(n);if(d.falta){out.push('previsao falta');continue}
   let esp=0;const vistos=new Set();const sl=locais().length?saldosLocais(H):null,janF=sl?addMes(sl.primeiro,-1):'';/* a mesma regra do app: com locais, nada de antes do início deles; sem locais, a fatura que já venceu conta como paga; e o pagamento de fatura com data num mês seguinte sai nesse mês */
   for(let i=1;i<=n;i++)esp+=sum(pagosFaturaEm(addMes(H,i)),f=>f.valor);
   for(let i=-12;i<=n;i++)for(const f of faturasVencem(addMes(H,i)).filter(f=>i>0||(sl?f.mes>=janF:!faturaVenceu(f.mes,f.k)))){const k=f.mes+'|'+f.k;if(vistos.has(k))out.push('fatura contada duas vezes '+k);vistos.add(k);esp+=f.valor}
   eq('previsao faturas '+n,sum(d.linhas,l=>l.faturas),esp);
   const pr=Previsao.projetar(d.saldo,d.linhas);let a=d.saldo;for(const l of pr.linhas){a+=l.entradas-l.contas-l.faturas-(l.outros||0);eq('saldo '+l.mes,l.saldo,a);if(l.saldoMedia>l.saldo)out.push('media maior que conhecido '+l.mes)}
   for(const l of d.linhas)for(const k of ['entradas','contas','faturas','variavel'])if(!(Number.isInteger(l[k])&&l[k]>=0))out.push('valor estranho '+l.mes+' '+k+' '+l[k])}
 // relatório e planilha
 for(const ano of [2026,2027]){const d=dadosAno(ano);let r=0,e=0;for(let i=1;i<=12;i++){const c=calc(ano+'-'+pad(i));r+=c.restante;e+=c.entradas}
   eq('relatorio resultado '+ano,d.tot.resultado,r);eq('relatorio entradas '+ano,d.tot.entradas,e);
   eq('categorias somam gastos e contas '+ano,sum(d.cats,x=>x.total),d.tot.gastos+d.tot.contas);eq('fixas somam contas '+ano,sum(d.fixas,x=>x.total),d.tot.contas);eq('tipos somam entradas '+ano,sum(d.tipos,x=>x.total),d.tot.entradas);
   const L=csvLancamentos(d).replace('\\ufeff','').trim().split('\\r\\n');const col=l=>{const o=[];let c='',q=false;for(let i=0;i<l.length;i++){const ch=l[i];if(q){if(ch==='"'){if(l[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}else if(ch==='"')q=true;else if(ch===';'){o.push(c);c=''}else c+=ch}o.push(c);return o};
   let s=0;for(const l of L.slice(1)){const c=col(l);if(c.length!==14)out.push('linha com '+c.length+' colunas: '+l.slice(0,60));s+=Math.round(parseFloat(c[11].replace(',','.'))*100);if(/^[=+@-]/.test(c[3]))out.push('texto que vira fórmula: '+c[3]);if(c[11]==='-0,00')out.push('menos zero')}
   eq('planilha soma '+ano,s,d.tot.resultado);csvResumo(d)}
 // comércios: a soma dos grupos mais os gastos sem nome é a soma de todos os gastos; juntar não muda o total
 {/* v97: só compras são comércio; pagamentos e serviços ficam fora, contados à parte (fora) */const G0=rows('gastos'),CC=comprasComercio(G0),G=G0.filter(compraEmComercio),r=Comercio.agrupar(CC,{}),tot=sum(G,g=>cents(g.valor));eq('comercios somam as compras',sum(r.lista,x=>x.total)+r.semNomeTotal,tot);eq('compras mais o que ficou de fora dão todos os gastos',tot+CC.fora.total,sum(G0,g=>cents(g.valor)));{const F=G0.filter(g=>!compraEmComercio(g)),par=g=>g.grupo&&(Number(g.parcelas)||0)>1;eq('o que ficou de fora é o que não é compra (parcelada conta uma vez)',CC.fora.n,F.filter(g=>!par(g)).length+new Set(F.filter(par).map(g=>g.grupo)).size);const PG=Comercio.agrupar(comprasPagamento(G0),{});eq('pagamentos somam o que ficou de fora',sum(PG.lista,x=>x.total)+PG.semNomeTotal,CC.fora.total);eq('nenhum pagamento fica sem nome',PG.semNome,0)}/* compra parcelada conta uma vez (as parcelas se juntam) */eq('comercios contam as compras',sum(r.lista,x=>x.n)+r.semNome,G.filter(g=>!(g.grupo&&(Number(g.parcelas)||0)>1)).length+new Set(G.filter(g=>g.grupo&&(Number(g.parcelas)||0)>1).map(g=>g.grupo)).size);
   if(r.lista.length>1){const j=Comercio.agrupar(comprasComercio(G0),{[r.lista[1].chave]:r.lista[0].chave});eq('juntar mantém o total',sum(j.lista,x=>x.total)+j.semNomeTotal,tot);eq('juntar tira um grupo',j.lista.length,r.lista.length-1)}
   for(const x of r.lista)eq('mensal soma o grupo '+x.chave,sum(Comercio.mensal(x.compras),m=>m.total),x.total)}
 // cartões no Início
 for(const r of faturasInicio(H)){eq('fatura tot '+r.k+' '+r.mes,r.tot,totalFatura(r.mes,r.k));if(r.pagoAntes>r.pago)out.push('pagoAntes maior que pago');if(r.falta<0)out.push('falta negativa')}
 for(const k of new Set(faturasInicio(H).map(r=>r.k)))if(faturasInicio(H).filter(r=>r.k===k&&r.aberta).length!==1)out.push('cartão '+k+' sem exatamente uma fatura aberta');
 return out}"""
async def main():
    falhas=[]
    async with async_playwright() as pw:
        br,p,errs=await abrir(pw,P,390)
        for seed in range(1,41):
            errs.clear()
            await p.evaluate("document.querySelector('#dlg').open&&document.querySelector('#dlg').close();0")
            n=await p.evaluate(GERA,seed*7919); await p.wait_for_timeout(120)
            inv=await p.evaluate(INV)
            if inv: falhas.append((seed,'invariante',inv[:4]))
            if seed%2==0: await p.evaluate("(()=>{localStorage.setItem('fin.tema','escuro');aplicarAparencia()})();0")
            else: await p.evaluate("(()=>{localStorage.setItem('fin.tema','claro');aplicarAparencia()})();0")
            for hsh in ('mes','lancamentos','contas','periodos','ajustes'):
                await p.evaluate(f"location.hash='{hsh}';0"); await p.wait_for_timeout(180)
                ov=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
                if ov>0: falhas.append((seed,'rolagem lateral em '+hsh,ov))
            # abrir cada tipo de folha
            await p.evaluate("""(async()=>{const d=document.querySelector('#dlg'),G=rows('gastos'),fe=()=>{if(d.open)d.close()};
              for(const g of [G[0],G.find(x=>x.grupo&&x.parcela>1),G.find(x=>x.itens)].filter(Boolean)){verGasto(g);fe();formGasto(g);fe()}
              for(const c of rows('contas').slice(0,3)){verRegistro('contas',c);fe();formConta(c);fe()}
              for(const e of rows('entradas').slice(0,2)){verRegistro('entradas',e);fe()}for(const r of rows('reservas').slice(0,2)){verRegistro('reservas',r);fe()}
              for(const r of faturasInicio(S.mesHoje)){verCartao(r.mes,r.k);fe()}
              const pv=dadosPrevisao(6);if(!pv.falta){const pr=Previsao.projetar(pv.saldo,pv.linhas);for(const l of pr.linhas.slice(0,3)){dlgPrevisaoMes(l,true);fe()}}
              {const rc=Comercio.agrupar(comprasComercio(rows('gastos')),{});for(const x of rc.lista.slice(0,3)){dlgComercio(x.chave);fe()}}
              dlgRelatorioAno(2026);fe();formGasto();fe();formEntrada();fe();formConta();fe();formReserva();fe();
              for(const m of ['2026-10','2026-11','2027-01']){S.mes=m;render(true)}S.mes='2026-12';render(true)})()""")
            await p.wait_for_timeout(150)
            e=[x for x in errs if 'fonts' not in x]
            if e: falhas.append((seed,'erro de script',e[:2]))
        await br.close()
    print('conjuntos:',40,'falhas:',len(falhas))
    for f in falhas[:25]: print(f)
asyncio.run(main())
