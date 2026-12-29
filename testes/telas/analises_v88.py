# Menu novo (Início, Lançamentos, Planejar, Análises), painel de Análises e as partes de Planejar
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir,APP
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else x)
    if not c: falhas.append(n)
async def main():
    async with async_playwright() as pw:
        for w in (320,390,1200):
            br,p,errs=await abrir(pw,APP,w);errs.clear();E=p.evaluate
            m=await E("[...document.querySelectorAll('.tabs a')].map(a=>[a.textContent.trim(),a.scrollWidth<=a.clientWidth+1])")
            ok(f'{w}: menu Início, Lançamentos, Planejar e Análises, sem cortar',[x[0] for x in m]==['Início','Lançamentos','Planejar','Análises'] and all(x[1] for x in m),m)
            await p.locator('.tabs a[data-view=periodos]').click();await p.wait_for_timeout(900)
            ok(f'{w}: Análises abre no Resumo com o painel no alto',await E("document.querySelector('#tela-tit').textContent==='Análises'&&(document.querySelector('.an-rosca').getBoundingClientRect().top<document.querySelector('.kpis').getBoundingClientRect().top)"))
            v=await E("(()=>{const P=periodoAtual(),D=dadosPeriodo(P);return[document.querySelector('.an-meio b').textContent.replace(/\\D/g,''),Math.round((D.gastos+D.contas+Math.max(0,D.reservas))/100)+'',[...document.querySelectorAll('.an-lin b')].map(b=>+b.textContent.replace(/\\D/g,'')).reduce((a,b)=>a+b,0)]})()")
            ok(f'{w}: a rosca soma as saídas do mês',v[0]==v[1] and abs(v[2]-int(v[1]))<=3,v)
            t=await E("[...document.querySelectorAll('.an-lin,.an-tile,.an-ir,.an-prod')].map(e=>{const r=e.getBoundingClientRect();return[e.className,Math.round(r.height),r.left>=0&&r.right<=innerWidth]})")
            ok(f'{w}: tudo cabe na tela e dá para tocar',all(x[2] and x[1]>=36 for x in t),[x for x in t if not(x[2] and x[1]>=36)])
            ok(f'{w}: a previsão do cartão é a mesma do quadro',await E("(()=>{const d=dadosPrevisao(6),l=Previsao.projetar(d.saldo,d.linhas).linhas[1];return document.querySelector('.an-escuro .an-v').textContent.replace(/[^\\d-]/g,'')===String(Math.round(l.saldo/100))})()"))
            for sel,aba in (('.an-rosca .an-ir','categorias'),('.an-tile:not(.an-escuro)','evolucao'),('.an-escuro','previsao')):
                await E("escolherAbaPer('resumo');render(true)");await p.wait_for_timeout(250);await p.locator(sel).click();await p.wait_for_timeout(300)
                ok(f'{w}: o cartão leva a {aba}',await E("document.querySelector('[data-aba-bt][aria-pressed=true]').getAttribute('data-aba-bt')")==aba)
            await E("escolherAbaPer('resumo');render(true)");await p.wait_for_timeout(250);await p.locator('.an-lin').first.click();await p.wait_for_timeout(400)
            ok(f'{w}: tocar numa fatia abre os lançamentos dela',await E("document.querySelector('#dlg').open||S.view!=='periodos'"));await E("document.querySelector('#dlg').close();location.hash='periodos'");await p.wait_for_timeout(500)
            for per in ('semana','trimestre','semestre','ano','mes'):
                await E("k=>{S.per=k;if(k==='semana')S.semana=segundaDe('2026-12-10');render(true)}",per);await p.wait_for_timeout(300);ok(f'{w}: painel em {per}',await E("!!document.querySelector('.an-rosca')&&document.documentElement.scrollWidth<=innerWidth"))
            await E("(()=>{const g=rows('gastos').find(g=>g.descricao==='Supermercado'&&g.mes==='2026-12');g.itens=[{nome:'Ovos 30un',qtd:3,un:'UN',unit:17,total:51}];render(true)})()");await p.wait_for_timeout(1200)
            ok(f'{w}: compras mostram produto com quantidade e preço médio',await E("/Ovos/.test(document.querySelector('.an-compras').innerText)&&/a unidade/.test(document.querySelector('.an-compras').innerText)"),await E("document.querySelector('.an-compras')?.innerText"))
            await p.locator('.an-prod').first.click();await p.wait_for_timeout(500);ok(f'{w}: tocar no produto abre Compras já filtrada',await E("document.querySelector('.prod-busca').value.length>0&&document.querySelector('[data-aba-bt=produtos]').getAttribute('aria-pressed')==='true'"));await E("S.prodBusca=''")
            # planejar
            await p.locator('.tabs a[data-view=contas]').click();await p.wait_for_timeout(500);VIS="[...document.querySelectorAll('.pl-parte')].map(e=>e.getClientRects().length>0)"
            ok(f'{w}: Planejar abre em Contas',await E(VIS)==[True,False,False] and await E("!!document.querySelector('.pl-parte .ct-resumo')"))
            await p.locator('[data-plan=cartoes]').click();ok(f'{w}: Cartões mostra as faturas e Antecipar',await E(VIS)==[False,True,False] and await E("/Nubank/.test(document.querySelectorAll('.pl-parte')[1].innerText)&&/Antecipar/.test(document.querySelectorAll('.pl-parte')[1].innerText)"))
            await p.locator('[data-plan=metas]').click();t=await E("document.querySelectorAll('.pl-parte')[2].innerText");ok(f'{w}: Metas e limites',all(x in t for x in('Metas do mês','Limites por categoria','Viagem de férias','Previsão de caixa')),t[:200])
            await E("render(true)");ok(f'{w}: a parte escolhida fica lembrada',await E(VIS)==[False,False,True])
            await p.locator('.pl-parte:not(.fora-plan) button',has_text='Definir limites').click();await p.wait_for_timeout(400);ok(f'{w}: Definir limites abre o orçamento em Ajustes',await E("S.view==='ajustes'&&S.ajSec==='orcamento'"),await E("[S.view,S.ajSec]"));await E("S.ajSec='';location.hash='contas'");await p.wait_for_timeout(400)
            await p.locator('.pl-prev').click();await p.wait_for_timeout(500);ok(f'{w}: Previsão de caixa abre em Análises',await E("S.view==='periodos'&&document.querySelector('[data-aba-bt=previsao]').getAttribute('aria-pressed')==='true'"))
            await E("location.hash='mes'");await p.wait_for_timeout(400);await E("S.atencaoTodos=false;render(true)");lk=p.locator('.at-top .lk');
            if await lk.count(): await lk.click();await p.wait_for_timeout(400);ok(f'{w}: "Ver contas" abre a parte Contas',await E(VIS)==[True,False,False])
            await p.emulate_media(media='print');await E("location.hash='contas'");await p.wait_for_timeout(300);await E("S.planIr='metas';render(true)");ok(f'{w}: o PDF sai com as contas, seja qual for a parte aberta',await E(VIS)[0:1] if False else (await E(VIS))[0]==True and (await E(VIS))[2]==False,await E(VIS));await p.emulate_media(media='screen')
            ok(f'{w}: sem erros',not errs,errs[:3]);await br.close()
    print('FALHAS' if falhas else 'tudo certo',falhas or '')
asyncio.run(main())
