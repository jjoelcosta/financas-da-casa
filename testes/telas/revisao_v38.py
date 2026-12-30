import asyncio
from playwright.async_api import async_playwright
from comum import abrir,APP,BASE,CHROME
P=APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:500])
    if not c:F.append(n)
NUM="JSON.stringify(['2026-11','2026-12'].map(m=>{const c=calc(m),s=saldosLocais(m);return [c.entradas,c.gastos,c.contasPagas,c.restante,s.total.fim,s.livre]}))"
async def main():
    async with async_playwright() as pw:
        br,p,errs=await abrir(pw,P,390); errs.clear()
        await p.evaluate("(()=>{S.store['gastos:2026'].push({id:'o1',criado:3,descricao:'Antiga',categoria:'Mercado',forma:'Crédito',cartao:'Nubank',data:'2026-10-10',valor:90,mes:'2026-10',ano:2026,quem:'Ana'});memoSaldos=null;render(true)})();0"); await p.wait_for_timeout(300)
        r=await p.evaluate("faturasInicio(S.mesHoje).map(r=>r.k+' '+r.mes+' '+r.st.txt)")
        ok('com locais: fatura de outubro, vencida e não paga, aparece no quadro',any(x.startswith('Nubank 2026-10 Vencida') for x in r),r)
        await p.evaluate("(()=>{S.config.locais=[];memoSaldos=null;render(true)})();0"); await p.wait_for_timeout(300)
        r=await p.evaluate("faturasInicio(S.mesHoje).map(r=>r.k+' '+r.mes+' '+r.st.txt)")
        ok('sem locais: a que já venceu sai do quadro; a que vence este mês e a aberta ficam',not any('2026-10' in x for x in r) and any('Nubank 2026-11' in x for x in r) and any('Nubank 2026-12 Aberta' in x for x in r),r)
        await br.close()
        br,p,errs=await abrir(pw,P,390); errs.clear()
        # previsão: entrada lançada sem salário
        await p.evaluate("(()=>{(S.store['entradas:2027']=S.store['entradas:2027']||[]).push({id:'e9',criado:1,descricao:'Restituição',tipo:'Outros',valor:500,mes:'2027-01',data:'2027-01-10',local:'A',quem:'Ana',ano:2027});memoSaldos=null})();0")
        l=await p.evaluate("(()=>{const l=dadosPrevisao(6).linhas[1];return [l.entradas,l.entEst,l.entLanc]})()")
        ok('previsão: mês com outra entrada lançada e sem salário soma a média dos salários',l==[1049000,True,50000],l)
        await p.evaluate("(()=>{const d=dadosPrevisao(6),pr=Previsao.projetar(d.saldo,d.linhas);dlgPrevisaoMes(pr.linhas[1],false)})();0"); await p.wait_for_timeout(300)
        t=(await p.inner_text('#dlg')).replace('\xa0',' ')
        ok('o detalhe explica a conta','Já lançado: R$ 500,00' in t and 'somei a média dos últimos salários' in t,t[:400])
        await p.evaluate("document.querySelector('#dlg').close();0")
        await p.evaluate("(()=>{S.store['entradas:2027'].push({id:'e10',criado:2,descricao:'Sal',tipo:'Salário',valor:7000,mes:'2027-01',data:'2027-01-05',local:'A',quem:'Ana',ano:2027});memoSaldos=null})();0")
        l=await p.evaluate("(()=>{const l=dadosPrevisao(6).linhas[1];return [l.entradas,l.entEst]})()")
        ok('com o salário de uma pessoa lançado, usa o dela e estima só o da outra',l==[1160000,True],l)  # salário pessoa por pessoa: o da Ana lançado (7.000 + 500) e a média do Bruno (4.100), que ainda não lançou
        # troca de tela com folha aberta
        await p.evaluate("window.scrollTo(0,500);0"); await p.wait_for_timeout(200)
        await p.evaluate("formGasto();0"); await p.wait_for_timeout(300)
        await p.evaluate("location.hash='#contas';0"); await p.wait_for_timeout(400)
        await p.evaluate("document.querySelector('#dlg').close();0"); await p.wait_for_timeout(400)
        ok('tela trocada com a folha aberta: ao fechar, a tela nova começa do topo',await p.evaluate("window.scrollY")==0 and await p.evaluate("getComputedStyle(document.body).position")!='fixed')
        await p.evaluate("location.hash='#mes';0"); await p.wait_for_timeout(400)
        await p.evaluate("window.scrollTo(0,500);0"); await p.wait_for_timeout(200); await p.evaluate("formGasto();0"); await p.wait_for_timeout(300); await p.evaluate("document.querySelector('#dlg').close();0"); await p.wait_for_timeout(400)
        ok('sem trocar de tela, volta ao mesmo ponto',await p.evaluate("window.scrollY")==500)
        ok('sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
        await br.close()
        # tema aplicado antes do app.js
        br=await pw.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
        ctx=await br.new_context(viewport={'width':390,'height':844},service_workers='block'); p=await ctx.new_page()
        async def rc(route): await route.fulfill(body='window.FINANCAS_CONFIG={}',content_type='application/javascript')
        await p.route('**/config.js',rc)
        async def trava(route): await route.abort()
        await p.route('**/app.js',trava); await p.route('https://**',trava)
        await p.add_init_script("try{localStorage.setItem('fin.tema','escuro');localStorage.setItem('fin.cor','roxo')}catch(e){}")
        await p.goto('file://'+P+'/index.html'); await p.wait_for_timeout(600)
        v=await p.evaluate("[document.documentElement.getAttribute('data-theme'),document.documentElement.getAttribute('data-cor'),getComputedStyle(document.body).backgroundColor]")
        ok('tema e cor escolhidos valem antes de o app carregar (sem piscar claro)',v==['dark','roxo','rgb(15, 18, 32)'],v)
        await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
