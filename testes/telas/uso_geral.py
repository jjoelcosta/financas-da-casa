import asyncio,json,re
from playwright.async_api import async_playwright
from comum import *
F=[]
def ok(n,c,extra=''):
    print(('OK   ' if c else 'FALHA'),n,str(extra)[:260] if not c or extra else '')
    if not c:F.append(n)
NOTA='''MERCADO EXEMPLO LTDA
ARROZ TIPO 1 5KG (Cód: 7891000100103) Vl. Total
Qtde.: 1.00 UN: UN Vl. Unit.: 12,90 12,90
BANANA PRATA KG (Cód: 2045) Vl. Total
Qtde.: 0.850 UN: KG Vl. Unit.: 6,99 5,94
LEITE INTEGRAL 1L (Cód: 7896004000015) Vl. Total
Qtde.: 2.00 UN: UN Vl. Unit.: 3,68 7,36
Valor a pagar R$: 26,20'''
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear()
            snap=lambda: p.evaluate("JSON.stringify([calc('2026-12').saidas||0,saldosLocais('2026-12').livre,saldosLocais('2026-12').total])")
            n0=await snap()
            ok(f'{w}: módulos carregados',await p.evaluate("typeof Nota+typeof Viagem+typeof Evolucao+typeof campoItens")!='', await p.evaluate("[typeof Nota,typeof Viagem,typeof Evolucao,typeof campoItens].join()"))
            # ---- gasto novo com nota colada
            await p.evaluate("formGasto()"); await p.wait_for_timeout(500)
            txt=await p.inner_text('#dlg')
            ok(f'{w}: seção Itens da compra no formulário','Itens da compra' in txt or 'Colar nota' in txt, txt[:200])
            if await p.locator('#dlg >> text=Itens da compra').count(): 
                try: await p.locator('#dlg summary:has-text("Itens da compra")').first.click(timeout=1500)
                except Exception: pass
            await p.locator('#dlg button:has-text("Colar nota")').first.click(); await p.wait_for_timeout(300)
            ta=p.locator('dialog[open] textarea').last; await ta.fill(NOTA)
            await p.locator('dialog[open] button:has-text("Ler itens")').last.click(); await p.wait_for_timeout(700)
            typ=await p.evaluate("typeof Nota")
            t2=(await p.locator('dialog[open]').last.inner_text()).replace('\xa0',' ')
            tudo=(await p.evaluate("[...document.querySelectorAll('dialog[open] input')].map(e=>e.value).join('|')"))+t2
            ok(f'{w}: nota lida (3 itens visíveis)',all(x in tudo.upper() for x in ('ARROZ','BANANA','LEITE')), t2[:300])
            val=await p.evaluate("(document.querySelector('#dlg [name=valor]')||document.getElementById('f-valor')||{}).value")
            ok(f'{w}: valor sugerido pelo total da nota','26,20' in (val or ''), val)
            desc=await p.evaluate("(document.getElementById('f-descricao')||{}).value")
            print('   descrição sugerida:',desc)
            antes=await p.evaluate("rows('gastos').length")
            await p.locator('#dlg button[type=submit], #dlg button.primary:has-text("Salvar")').last.click(); await p.wait_for_timeout(900)
            aberto=await p.evaluate("document.getElementById('dlg').open")
            if aberto: print('   formulário não fechou:',(await p.inner_text('#dlg'))[-300:])
            g=await p.evaluate("(()=>{const g=rows('gastos').filter(x=>Array.isArray(x.itens)).pop();return g?{valor:g.valor,n:g.itens.length,it:g.itens,nota:g.nota||null,desc:g.descricao,mes:g.mes}:null})()")
            ok(f'{w}: gasto salvo com 3 itens',bool(g) and g['n']==3 and await p.evaluate("rows('gastos').length")==antes+1, g)
            if g:
                ok(f'{w}: valor do gasto = total da nota',abs(g['valor']-26.2)<0.001,g['valor'])
                ok(f'{w}: itens com nome, qtd, total; sem texto bruto nem CPF',all(set(i).issubset({'nome','qtd','un','unit','total','cod','ean','produto','conferir'}) for i in g['it']) and [i['total'] for i in g['it']]==[12.9,5.94,7.36],g['it'][0])
            n1=json.loads(await snap()); a0=json.loads(n0)
            ok(f'{w}: saídas subiram exatamente R$ 26,20 (itens não contam em dobro)',n1[0]-a0[0] in (2620,26.2) or abs((n1[0]-a0[0])-2620)<1, (a0,n1))
            # ---- chip na lista de lançamentos
            await p.evaluate("location.hash='lancamentos'"); await p.wait_for_timeout(600)
            ok(f'{w}: lançamento mostra "3 itens"','3 itens' in await p.inner_text('main'))
            # ---- reabrir o gasto: itens aparecem
            await p.evaluate("formGasto(rows('gastos').filter(x=>Array.isArray(x.itens)).pop())"); await p.wait_for_timeout(500)
            tx=(await p.inner_text('#dlg'))+await p.evaluate("[...document.querySelectorAll('#dlg input')].map(e=>e.value).join('|')")
            ok(f'{w}: ao abrir o gasto, os itens aparecem','ARROZ' in tx.upper() and 'LEITE' in tx.upper(), tx[:200])
            await p.evaluate("document.getElementById('dlg').close()"); await p.wait_for_timeout(200)
            # ---- viagem: cadastro e marcação automática
            await p.evaluate("saveConfig(f=>Object.assign({},f,{viagens:[{id:'v1',nome:'Férias de dezembro',inicio:'2026-12-10',fim:'2026-12-20',ativa:true}]}))"); await p.wait_for_timeout(400)
            await p.evaluate("S.hoje&&0"); 
            r=await p.evaluate("[viagemDaDataApp('2026-12-12')&&viagemDaDataApp('2026-12-12').nome,viagemDaDataApp('2026-12-25')]")
            ok(f'{w}: viagem do dia',r==['Férias de dezembro',None],r)
            await p.evaluate("formGasto()"); await p.wait_for_timeout(400)
            await p.evaluate("(()=>{const d=document.getElementById('f-data');d.value='2026-12-12';d.dispatchEvent(new Event('input',{bubbles:true}));d.dispatchEvent(new Event('change',{bubbles:true}))})()"); await p.wait_for_timeout(300)
            tv=await p.inner_text('#dlg')
            ok(f'{w}: formulário avisa a viagem e deixa desmarcar','Viagem: Férias de dezembro' in tv and 'Faz parte da viagem' in tv, tv[:300])
            await p.evaluate("(()=>{const v=document.getElementById('f-valor');v.value='5000';v.dispatchEvent(new Event('input',{bubbles:true}))})()")
            await p.locator('#dlg button[type=submit], #dlg button.primary:has-text("Salvar")').last.click(); await p.wait_for_timeout(800)
            gm=await p.evaluate("(()=>{const g=rows('gastos').slice().sort((a,b)=>b.criado-a.criado)[0];return [g.data,g.marcador||'',g.valor]})()")
            ok(f'{w}: gasto nas datas da viagem sai marcado',gm[0]=='2026-12-12' and gm[1]=='Férias de dezembro',gm)
            await p.evaluate("formGasto()"); await p.wait_for_timeout(400)
            await p.evaluate("(()=>{const d=document.getElementById('f-data');d.value='2026-12-25';d.dispatchEvent(new Event('input',{bubbles:true}));d.dispatchEvent(new Event('change',{bubbles:true}));const v=document.getElementById('f-valor');v.value='700';v.dispatchEvent(new Event('input',{bubbles:true}))})()"); await p.wait_for_timeout(300)
            await p.locator('#dlg button[type=submit], #dlg button.primary:has-text("Salvar")').last.click(); await p.wait_for_timeout(800)
            gm=await p.evaluate("(()=>{const g=rows('gastos').slice().sort((a,b)=>b.criado-a.criado)[0];return [g.data,g.marcador||'']})()")
            ok(f'{w}: gasto fora das datas não é marcado',gm==['2026-12-25',''],gm)
            # resumo da viagem
            await p.evaluate("abrirViagem('Férias de dezembro')"); await p.wait_for_timeout(600)
            tv=(await p.locator('dialog[open]').last.inner_text()).replace('\xa0',' ')
            ok(f'{w}: resumo da viagem abre com total e dias','Férias de dezembro' in tv and '11 dias' in tv and 'R$ 50,00' in tv, tv[:400])
            await p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
            # aviso de viagem em curso no mês (hoje = 21/12 no relógio do teste?)
            # ---- Períodos: quadros novos
            await p.evaluate("location.hash='periodos'"); await p.wait_for_timeout(1200)
            tp=(await p.evaluate("document.querySelector('main').textContent")).replace('\xa0',' ')  # v88: os quadros ficam em abas e recolhidos; o texto de todos continua na página
            achou=[k for k in ('Contas do dia a dia','Comparar dois meses','Cartão de crédito','Salários','Dízimos e ofertas','Viagens e passeios','Gasto por produto') if k.lower() in tp.lower()]
            ok(f'{w}: quadros novos em Períodos',len(achou)>=6,achou)
            print('   títulos de quadro:',await p.evaluate("[...document.querySelectorAll('main h2')].map(e=>e.textContent.trim()).join(' | ')"))
            # ---- Ajustes
            await p.evaluate("location.hash='ajustes'"); await p.wait_for_timeout(900)
            ta=await p.inner_text('main')
            ok(f'{w}: Ajustes tem tamanho padrão do produto e a versão','Tamanho padrão' in ta and ('Versão '+await p.evaluate('VERSAO')) in ta, ta[-200:])
            # ---- rolagem lateral em cada tela
            for hsh in ('mes','lancamentos','contas','periodos','ajustes'):
                await p.evaluate(f"location.hash='{hsh}'"); await p.wait_for_timeout(700)
                o=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
                ok(f'{w}: {hsh} sem rolagem lateral',o<=0,o)
            # números: só mudaram pelos gastos lançados (26,20 + 50,00 + 7,00)
            n2=json.loads(await snap())
            ok(f'{w}: saídas = antes + os três gastos lançados',abs((n2[0]-a0[0])-(2620+5000+700))<1,(a0[0],n2[0]))
            ok(f'{w}: sem erro de script',[e for e in errs if 'fonts.googleapis' not in e]==[],[e for e in errs if 'fonts.googleapis' not in e][:3])
            await br.close()
    print('FALHAS:',F)
asyncio.run(main())
