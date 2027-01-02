# v104: conta fixa é gasto planejado. Depois de paga, soma na categoria dela (quadro do mês e do período, janela da categoria, limite, grupos, rosca).
# A categoria vem do nome da conta ou da escolha da pessoa (formulário da conta e Ajustes). Dados fictícios.
import asyncio,sys,os,re
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir,APP,aba,abrir_quadros
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(x)[:700])
    if not c: falhas.append(n)
def cent(t): return int(re.sub(r'\D','',t))*(-1 if '−' in t or '-' in t else 1)
LIN="(sel)=>[...document.querySelectorAll(sel+' .cat-lin')].filter(b=>b.getClientRects().length||true).map(b=>[b.querySelector('.lab span').textContent.trim(),b.querySelector('.selo').textContent.replace(/\\u00a0/g,' ')])"
async def main():
    async with async_playwright() as pw:
        for w in (320,390,440):
            br,p,errs=await abrir(pw,APP,w); errs.clear(); E=p.evaluate; W=p.wait_for_timeout
            # uma conta sem pista no nome, uma não paga e uma no cartão ainda não cobrada
            await E("""(()=>{const k='contas:2026';S.store[k].push({id:'c104a',criado:1800000070001,nome:'Xpto mensal',planejado:50,dia:8,mes:'2026-12',ano:2026,pago:true,dataPago:'2026-12-08',local:'A',quem:'Ana'},
              {id:'c104b',criado:1800000070002,nome:'Água',planejado:90,valor:97.35,dia:12,mes:'2026-12',ano:2026,pago:true,dataPago:'2026-12-12',local:'A',quem:'Ana',forma:'Pix'},
              {id:'c104c',criado:1800000070003,nome:'Gás',planejado:120,dia:28,mes:'2026-12',ano:2026,pago:false});
              S.mes='2026-12';S.view='mes';location.hash='mes';render(true)})();0"""); await W(800)
            R=await E("(()=>{const c=calc('2026-12'),cats={};for(const g of c.GC)cats[g.categoria||'Outros']=(cats[g.categoria||'Outros']||0)+cents(g.valor);return {gastos:c.gastos,pagas:c.contasPagas,saidas:c.saidas,gc:c.gastosC,cats,soma:Object.values(cats).reduce((a,b)=>a+b,0),n:c.GC.length,nG:c.G.length,ag:cats['Água e esgoto'],gas:cats['Gás de cozinha']||0,sem:cats[SEM_CAT_CONTA],alu:cats['Aluguel e condomínio'],int:cats['Internet residencial']}})()")
            ok(f'{w}: mês: a soma das categorias é gastos + contas pagas, e as saídas não mudam',R['soma']==R['gastos']+R['pagas']==R['gc'] and R['saidas']>=R['gc'],R)
            ok(f'{w}: mês: a conta paga soma na categoria do nome (valor pago, não o planejado); a não paga não entra; a sem pista fica à parte',R['ag']==9735 and R['gas']==0 and R['sem']==5000 and R['alu']>0 and R['int']>0,R)
            await E("S.view='mes';location.hash='mes';render(true);0"); await W(600); await abrir_quadros(p)
            tx=await E("(()=>{const s=[...document.querySelectorAll('section.card')].find(x=>/^Gastos por categoria/.test((x.querySelector('h2')||{}).textContent||''));return s?s.textContent.replace(/\\u00a0/g,' '):''})()")
            ok(f'{w}: mês: o quadro "Gastos por categoria" mostra o total com as contas e a linha da categoria da conta','Água e esgoto' in tx and 'R$ 97,35' in tx and ('R$ '+f"{R['gc']/100:,.2f}".replace(',','X').replace('.',',').replace('X','.')) in tx,tx[:400])
            # período
            await E("S.view='periodos';S.per='mes';S.perCompras=0;S.mes='2026-12';location.hash='periodos';render(true);0"); await W(900); await aba(p,'categorias'); await W(300)
            D=await E("(()=>{const D=dadosPeriodo(periodoAtual());return {g:D.gastos,c:D.contas,gc:D.gastosC,s:D.saidas}})()")
            lin=await E("(()=>{const s=[...document.querySelectorAll('section.card')].find(x=>/^Gastos por categoria/.test((x.querySelector('h2')||{}).textContent||''));return [s.querySelector('header .tot').textContent,[...s.querySelectorAll('.cat-lin')].map(b=>[b.querySelector('.lab span').textContent.trim(),b.querySelector('.selo').textContent])]})()")
            ok(f'{w}: período: o total do quadro é gastos + contas pagas e é a soma das linhas',cent(lin[0])==D['g']+D['c']==D['gc']==sum(cent(x[1]) for x in lin[1]),[lin[0],D,sum(cent(x[1]) for x in lin[1])])
            gr=await E("[...document.querySelectorAll('.gr-card')].map(b=>cents(0)+Number(b.querySelector('.sc-tot').textContent.replace(/\\D/g,'')))")
            ok(f'{w}: os grupos somam o mesmo total das categorias',sum(gr)==D['gc'],[sum(gr),D])
            # janela da categoria: a conta aparece com a etiqueta e abre a conta
            await p.locator('.cat-lin',has_text='Água e esgoto').first.click(); await W(500)
            t=await E("document.querySelector('#dlg').innerText.replace(/\\u00a0/g,' ')")
            ok(f'{w}: janela da categoria: lista a conta com "Conta fixa" e o aviso de quanto é conta fixa','Água' in t and 'Conta fixa' in t and 'Contas fixas pagas: R$ 97,35' in t,t[:400])
            await p.locator('#dlg .cat-rows .row .hit').first.click(); await W(500)
            t=await E("document.querySelector('#dlg').innerText.replace(/\\u00a0/g,' ')")
            ok(f'{w}: tocar na linha abre a conta (com Planejado e Editar conta)','Água' in t and 'Editar conta' in t and 'Planejado' in t,t[:400])
            await E("document.querySelector('#dlg').close();0"); await W(300)
            # contas sem categoria: linha própria, atalho para escolher; a escolha move a soma
            await p.locator('.cat-lin',has_text='Contas fixas sem categoria').first.click(); await W(500)
            ok(f'{w}: "Contas fixas sem categoria" abre a lista com o atalho para escolher',await p.locator('#dlg .cat-escolher').count()==1)
            await p.locator('#dlg .cat-escolher').click(); await W(500)
            nomes=await E("[...document.querySelectorAll('#dlg .gr-conta')].map(l=>[l.querySelector('span').firstChild.textContent,l.querySelector('.cc-vai').textContent,l.classList.contains('cc-falta')])")
            ok(f'{w}: o editor lista cada conta com a sugestão pelo nome e marca a que falta',['Xpto mensal','Sem categoria: escolha',True] in nomes and any(n[0]=='Energia' and 'Energia elétrica' in n[1] for n in nomes) and any(n[0]=='Gás' and 'Gás de cozinha' in n[1] for n in nomes),nomes)
            await p.locator('#dlg .gr-conta',has_text='Xpto mensal').locator('select').select_option('Lazer'); await W(900)
            await E("document.querySelector('#dlg').close();0"); await W(300)
            R2=await E("(()=>{const c=calc('2026-12'),cats={};for(const g of c.GC)cats[g.categoria||'Outros']=(cats[g.categoria||'Outros']||0)+cents(g.valor);return {sem:cats[SEM_CAT_CONTA]||0,soma:Object.values(cats).reduce((a,b)=>a+b,0),gc:c.gastosC,saidas:c.saidas,map:cfg().catsContas}})()")
            ok(f'{w}: escolher a categoria move a conta para ela, sem mudar o total nem as saídas',R2['sem']==0 and R2['soma']==R2['gc']==R['gc'] and R2['saidas']==R['saidas'] and list(R2['map'].values())==['Lazer'],R2)
            g2=await E("(()=>{const T=somaGrupos(dadosPeriodo(periodoAtual()),gruposAgora());return {lazer:(T['Lazer']||{cats:{}}).cats['Lazer'],tot:Object.values(T).reduce((a,o)=>a+o.total,0),casaContas:Object.keys((T['Casa']||{contas:{}}).contas).length,casaAlu:(T['Casa']||{cats:{}}).cats['Aluguel e condomínio']}})()")
            ok(f'{w}: nos grupos, a conta segue o grupo da categoria e aparece como categoria',g2['tot']==D['gc'] and g2['casaContas']==0 and g2['casaAlu']>0,g2)
            # limite da categoria conta a conta paga
            await E("saveConfig(f=>Object.assign({},f,{orcamentos:Object.assign({},f.orcamentos||{},{'Água e esgoto':100})})).then(()=>{S.view='mes';location.hash='mes';render(true)});0"); await W(900); await abrir_quadros(p)
            tx=await E("(()=>{const s=[...document.querySelectorAll('section.card')].find(x=>/^Gastos por categoria/.test((x.querySelector('h2')||{}).textContent||''));return s?s.textContent.replace(/\\u00a0/g,' '):''})()")
            ok(f'{w}: o limite da categoria conta a conta fixa paga (97% de R$ 100,00)','de R$ 100,00 · 97% do limite' in tx,tx[:500])
            # formulário da conta: campo Categoria; escolher grava para o nome
            await E("formConta(rows('contas').find(x=>x.id==='c104c'));0"); await W(600)
            sel=p.locator('#dlg #f-categoriaC'); ok(f'{w}: o formulário da conta tem o campo Categoria, em "Automática" por padrão',await sel.count()==1 and await sel.input_value()=='Automática (pelo nome)',await sel.count())
            await sel.select_option('Casa e manutenção'); await p.locator('#dlg button[type=submit]').first.click(); await W(1200)
            ok(f'{w}: salvar a conta com outra categoria grava a escolha para esse nome e não grava nada na conta',await E("[catDaConta({nome:'Gás'}),catDaConta({nome:'GÁS '}),'categoriaC' in rows('contas').find(x=>x.id==='c104c')]")==['Casa e manutenção','Casa e manutenção',False],await E("[cfg().catsContas,rows('contas').find(x=>x.id==='c104c')]"))
            # renomear a categoria leva a escolha junto
            await E("renomearCat('Lazer','Lazer e passeios').then(()=>render(true));0"); await W(1500)
            ok(f'{w}: renomear a categoria leva junto a escolha da conta',await E("catDaConta({nome:'Xpto mensal'})")=='Lazer e passeios',await E("cfg().catsContas"))
            # perguntas, filtro dos lançamentos e busca geral
            r=await E("(()=>{const f=q=>{const r=Avisos.responder(q,dadosPergunta(),hoje());return [r.ok,r.total,r.comFixas,r.assunto&&r.assunto.tipo]};return {ag:f('quanto gastei com água e esgoto este mês'),tot:f('quanto gastei este mês'),cond:f('quanto gastei com condomínio este mês'),ger:calc('2026-12').gastosC}})()")
            ok(f'{w}: perguntas: a categoria e o total incluem as contas pagas; o nome exato de uma conta responde por ela',r['ag'][:3]==[True,9735,True] and r['tot'][0] and r['tot'][2] and r['cond'][3]=='conta',r)
            await E("S.view='lancamentos';S.filtro={q:'',cat:'Água e esgoto',quem:'',forma:'',cartao:'',marcador:'',tipo:'tudo'};location.hash='lancamentos';render(true);0"); await W(700)
            v=await E("[...document.querySelectorAll('.lan-row')].filter(x=>!x.hidden&&x.getClientRects().length).map(x=>x.querySelector('.lan-t').textContent)")
            ok(f'{w}: Lançamentos: o filtro de categoria traz a conta fixa dela',v==['Água'],v)
            await E("S.filtro={q:'',cat:'',quem:'',forma:'',cartao:'',marcador:'',tipo:'tudo'};render(true);0"); await W(300)
            # 2ª parte (revisão): a escolha não se perde, a categoria renomeada leva a conta, perguntas batem com a tela, sem alerta falso, meta com contas
            await E("salvaCatConta('Xpto mensal','Lazer e passeios').then(()=>formConta());0"); await W(700)
            await p.locator('#dlg #f-nome').fill('xpto mensal'); await E("document.querySelector('#dlg #f-nome').dispatchEvent(new Event('change',{bubbles:true}))"); await W(300)
            ok(f'{w}: conta nova com nome que já tem categoria: o campo mostra a escolhida',await p.locator('#dlg #f-categoriaC').input_value()=='Lazer e passeios',await p.locator('#dlg #f-categoriaC').input_value())
            await p.locator('#dlg #f-nome').fill('Conta de gaz'); await E("document.querySelector('#dlg #f-nome').dispatchEvent(new Event('change',{bubbles:true}))"); await W(300)
            ok(f'{w}: o formulário diz para qual categoria o nome leva','Gás de cozinha' in await E("document.querySelector('#dlg').innerText"))
            await p.locator('#dlg #f-nome').fill('Xpto mensal'); await E("document.querySelector('#dlg #f-nome').dispatchEvent(new Event('change',{bubbles:true}))"); await W(200)
            await p.locator('#dlg #f-valorC').fill('50,00'); await p.locator('#dlg button[type=submit]').first.click(); await W(900)
            ok(f'{w}: conta recusada (já lançada no mês) não mexe na categoria',await E("document.querySelector('#dlg').open&&catDaConta({nome:'Xpto mensal'})")=='Lazer e passeios')
            await E("document.querySelector('#dlg').close();0"); await W(300)
            await E("renomearCat('Energia elétrica','Luz de casa').then(()=>render(true));0"); await W(1200)
            ok(f'{w}: renomear a categoria leva a conta automática junto',await E("[catDaConta({nome:'Energia'}),catDaConta({nome:'Conta de luz'})]")==['Luz de casa','Luz de casa'],await E("catDaConta({nome:'Energia'})"))
            await E("(()=>{S.store['contas:2026'].push({id:'c104d',criado:1800000070009,nome:'Diarista',planejado:150,dia:5,mes:'2026-12',ano:2026,pago:true,dataPago:'2026-11-30',local:'A',quem:'Ana'});S.store['contas:2026'].push({id:'c104e',criado:1800000070010,nome:'Mesada',planejado:70,dia:5,mes:'2026-12',ano:2026,pago:true,dataPago:'2026-12-30',local:'A',quem:'Ana'});render(true)})();0"); await W(600)
            r=await E("(()=>{const f=q=>Avisos.responder(q,dadosPergunta(),hoje());const sg=(()=>{let t=0;for(const g of rows('gastos'))if(g.mes==='2026-12'&&g.data<=hoje()&&!isCredito(g.forma))t+=cents(g.valor);return t})();const c=calc('2026-12'),q=f('quanto gastei este mês');return {cat:f('quanto gastei com categoria diarista e serviços domésticos este mês').total,fix:q.lista.filter(x=>x.ref&&'planejado' in x.ref).reduce((a,x)=>a+x.valor,0),pagas:c.contasPagas,mes:f('quanto gastei com mesada este mês').total,nov:f('quanto gastei com diarista em novembro').total}})()")
            ok(f'{w}: perguntas: conta paga adiantada conta no mês dela e a programada não conta, igual à tela',r['cat']==15000 and r['fix']==r['pagas'] and not r['mes'] and not r['nov'],r)
            al=await E("(()=>{const G=['2026-09','2026-10','2026-11','2026-12'].map((m,i)=>({id:'a'+i,valor:1000,mes:m,data:m+'-03',categoria:'Mercado',nome:'x',chave:'x'})),F=['2026-09','2026-10','2026-11'].flatMap((m,i)=>[{id:'f'+i,saiu:true,valor:200000,mes:m,data:m+'-20',categoria:'Aluguel e condomínio',nome:'Aluguel'}]).concat([{id:'f9',saiu:true,valor:210000,mes:'2026-12',data:'2026-12-02',categoria:'Aluguel e condomínio',nome:'Aluguel'}]);const a=Avisos.alertas(G,'2026-12-05',[],F),s=Avisos.resumo({gastos:G,fixas:F.slice(0,3),entradas:[],contas:0},'2026-12','2026-12-05');return [(a.ativos||a).filter(x=>x.tipo==='categoria').length,s.filter(x=>x.tipo==='caiu'&&/Aluguel/.test(x.texto)).length]})()")
            ok(f'{w}: aluguel pago mais cedo não vira alerta, e conta ainda não paga não aparece como "caiu"',al==[0,0],al)
            # conta que só existia no mês passado: o costume é o valor dela, não a média de meses em que não havia conta; mais barata no mês aparece como queda
            al=await E("(()=>{const G=['2026-09','2026-10','2026-11','2026-12'].map((m,i)=>({id:'a'+i,valor:1000,mes:m,data:m+'-03',categoria:'Mercado',nome:'x',chave:'x'})),c=(m,v,cat,n)=>({id:m+n,saiu:true,valor:v,mes:m,data:m+'-10',categoria:cat,nome:n}),F=[c('2026-11',200000,'Aluguel e condomínio','Aluguel'),c('2026-12',200000,'Aluguel e condomínio','Aluguel'),c('2026-11',20000,'Energia elétrica','Energia'),c('2026-12',6000,'Energia elétrica','Energia'),c('2026-12',30000,'Aluguel e condomínio','Conta nova')];const a=Avisos.alertas(G,'2026-12-12',[],F),s=Avisos.resumo({gastos:G,fixas:F,entradas:[],contas:0},'2026-12','2026-12-12');return [(a.ativos||a).filter(x=>x.tipo==='categoria').map(x=>x.titulo),s.filter(x=>x.tipo==='caiu').map(x=>x.categoria)]})()")
            ok(f'{w}: conta cadastrada há um mês ou nova não vira alerta; a que veio mais barata aparece como queda',al==[[],['Energia elétrica']],al)
            # grupo escolhido para "Dívidas e empréstimos" vale para as contas dela; financiamento do carro segue no Carro
            gg=await E("(()=>{const G=gruposAgora().map(g=>Object.assign({},g,{cats:g.cats.filter(z=>z!=='Dívidas e empréstimos')})).concat({nome:'Minhas dívidas',cats:['Dívidas e empréstimos']}),c=Object.assign({},cfg(),{gruposContas:{}}),f=n=>grupoDaContaAgora({nome:n},G,c,c.categorias);return ['Empréstimo','Parcela do sofá','Financiamento do carro','Parcela do apartamento'].map(f)})()")
            ok(f'{w}: o grupo escolhido para as dívidas vale para as contas',gg==['Minhas dívidas','Minhas dívidas','Carro','Casa'],gg)
            # a meta desconta o que ainda vai sair (a pagar, programada e no cartão)
            await E("(()=>{S.store['contas:2026'].push({id:'c104f',criado:1800000070011,nome:'Filmes',planejado:55,dia:30,mes:'2026-12',ano:2026,pago:false,forma:'Crédito',quem:'Ana'});render(true)})();0"); await W(300)
            fa=await E("(()=>{const c=calc('2026-12');return [c.contasFalta,c.contasPend,sum(c.C,contaValor)-c.contasPagas]})()")
            ok(f'{w}: o que falta sair é todas as contas do mês menos as pagas (com a programada e a do cartão)',fa[0]==fa[2] and fa[0]>=fa[1]+7000+5500,fa)
            mt=await E("(()=>{S.config.metaGastos=9000;S.view='periodos';location.hash='periodos';render(true);const D=dadosPeriodo(periodoAtual());return D.gastos+D.contas})()"); await W(900); await aba(p,'resumo'); await W(300)
            tm=await E("(()=>{const s=[...document.querySelectorAll('section.card')].find(x=>/^Meta de gastos/.test((x.querySelector('h2')||{}).textContent||''));return s?s.textContent.replace(/\\u00a0/g,' '):''})()")
            ok(f'{w}: a meta do mês conta gastos e contas pagas e mostra as duas partes',('Gastou R$ '+f"{mt/100:,.2f}".replace(',','X').replace('.',',').replace('X','.')) in tm and 'Contas fixas pagas: R$' in tm and 'Dia a dia: R$' in tm and ('Ainda pode gastar R$ '+f"{(900000-mt-fa[0])/100:,.2f}".replace(',','X').replace('.',',').replace('X','.')) in tm,tm[:400])
            await E("delete S.config.metaGastos;render(true);0"); await W(300)
            # rosca do Resumo: sem a fatia "Contas" e com o total das saídas
            await E("S.view='periodos';location.hash='periodos';render(true);0"); await W(900); await aba(p,'resumo'); await W(300)
            ro=await E("(()=>{const s=document.querySelector('.an-rosca');if(!s)return null;return [s.querySelector('svg[role=img]').getAttribute('aria-label'),s.querySelector('.an-meio b').textContent]})()")
            ok(f'{w}: a rosca não tem mais a fatia "Contas" (elas estão nas categorias) e o total continua o das saídas',ro is not None and 'Contas ' not in ro[0].replace('Contas fixas sem categoria','') and cent(ro[1]) in (await E("(()=>{const s=dadosPeriodo(periodoAtual()).saidas;return [s,Math.round(s/100)]})()")),ro)
            ok(f'{w}: nada sai da tela',await E("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"))
            ok(f'{w}: sem erro de script',not errs,errs[:3])
            await br.close()
    print('\nFALHAS:',len(falhas)); [print(' -',f) for f in falhas]
asyncio.run(main())
