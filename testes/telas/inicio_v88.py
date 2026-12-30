# Tela inicial em painel (v88): saldo com a sobra do mês, a vencer em cartões, anel do mês, dica, ocultar valores, busca e perfil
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
            n=await E("S.mesHoje");await E("m=>{S.mes=m;render(true)}",'2026-12');await p.wait_for_timeout(200)
            ok(f'{w}: a sobra bate com entradas menos saídas',await E("(()=>{const c=calc(S.mes);return document.querySelector('.hero-sobra b').textContent.includes(brl(Math.abs(c.entradas-c.saidas)))})()"))
            ok(f'{w}: A pagar, por dia (só no mês atual) e Detalhes continuam no saldo',await E("!!document.querySelector('.hero-apagar')&&!!document.querySelector('.hero-det')"))
            at=await E("(()=>{const s=document.querySelector('.card.atencao');if(!s)return null;const L=[...s.querySelectorAll('.at-row')],l=s.querySelector('.at-lista');return{n:+s.querySelector('.at-n').textContent,vis:L.filter(e=>e.getClientRects().length).length,pg:L.every(e=>{const b=e.querySelector('.at-pagar');return !b||b.getBoundingClientRect().height>=44}),lado:l.scrollWidth>=l.clientWidth,tit:s.querySelector('h2').textContent}})()")
            ok(f'{w}: todos os itens a vencer estão nos cartões, com botão de tamanho de toque',at and at['vis']==at['n'] and at['pg'],at)
            if at and at['n']>3:
                await p.locator('.at-todos').click();await p.wait_for_timeout(250)
                ok(f'{w}: "Ver todos" vira lista e volta, com o foco no botão',await E("!document.querySelector('.at-carro')&&document.activeElement.classList.contains('at-todos')&&!!document.querySelector('.at-contas')"))
                await p.locator('.at-todos').click();await p.wait_for_timeout(200)
                ok(f'{w}: "Mostrar menos" volta aos cartões',await E("!!document.querySelector('.at-carro')"))
            await E("document.querySelector('.at-pagar').click()");await p.wait_for_timeout(300)
            ok(f'{w}: Pagar abre o pagamento',await E("document.querySelector('#dlg').open"));await E("document.querySelector('#dlg').close()")
            ok(f'{w}: sem meta, o anel compara com o que entrou',await E("(()=>{const c=calc(S.mes);return document.querySelector('.anel b').textContent===Math.round(c.saidas/c.entradas*100)+'%'})()"))
            await E("S.config.metaGastos=1000;render(true)")
            ok(f'{w}: com meta estourada, diz quanto passou, em vermelho',await E("document.querySelector('.pm-sub').textContent.startsWith('Passou ')&&!!document.querySelector('.anel.ruim')"),await E("document.querySelector('.painel-mes').innerText"))
            await p.locator('.pm-meta').click();await p.wait_for_timeout(300)
            ok(f'{w}: o botão Meta abre as metas do mês',await E("document.querySelector('#dlg').open&&document.querySelector('#dlg-title').textContent==='Metas do mês'"));await E("document.querySelector('#dlg').close();delete S.config.metaGastos;render(true)")
            # valores escondidos em todas as telas
            await p.locator('.hero-olho').click();await p.wait_for_timeout(200)
            for v in ('mes','lancamentos','contas','periodos'):
                await E("v=>{location.hash=v}",v);await p.wait_for_timeout(450)
                r=await E(r"""(()=>{const w=document.createTreeWalker(document.querySelector('#app'),NodeFilter.SHOW_TEXT),L=[];while(w.nextNode()){const t=w.currentNode,e=t.parentElement;if(/R\$|\d,\d\d(?!\d)/.test(t.data)&&e.tagName!=='OPTION'&&!e.closest('.val-oculto'))L.push(t.data.slice(0,60))}return[L.length,L.slice(0,4),document.querySelectorAll('.val-oculto').length]})()""")
                ok(f'{w}: valores ocultos em {v}',r[0]==0 and r[2]>0,r)
            await E("location.hash='mes'");await p.wait_for_timeout(400);await p.locator('.hero-olho').click();await p.wait_for_timeout(200)
            ok(f'{w}: mostrar de novo devolve tudo',await E("!document.querySelector('.val-oculto')&&!localStorage.getItem('fin.oculto')"))
            if w>360:
                await p.locator('#top-busca').click();await p.wait_for_timeout(300);ok(f'{w}: a lupa abre a busca, com a escolha do período (este mês até tudo)',await E("document.querySelector('#dlg').open&&document.querySelector('#dlg-title').textContent==='Buscar'&&/Este mês/.test(document.querySelector('#dlg').innerText)&&/Tudo/.test(document.querySelector('#dlg').innerText)"));await E("document.querySelector('#dlg').close()")
            await p.locator('#top-aj').click();await p.wait_for_timeout(400);ok(f'{w}: o perfil abre os Ajustes',await E("S.view==='ajustes'"));await E("location.hash='mes'");await p.wait_for_timeout(400)
            for cor in ('azul','grafite-claro','azul-profundo'):
                await E("c=>{document.documentElement.setAttribute('data-cor',c)}",cor);await p.wait_for_timeout(80)
                ok(f'{w} {cor}: sem rolagem lateral e título inteiro',await E("document.documentElement.scrollWidth<=innerWidth&&(t=>t.scrollWidth<=t.clientWidth+1)(document.querySelector('#tela-tit'))"),await E("[document.documentElement.scrollWidth,document.querySelector('#tela-tit').scrollWidth,document.querySelector('#tela-tit').clientWidth]"))
            ok(f'{w}: sem erros',not errs,errs[:3]);await br.close()
    print('FALHAS' if falhas else 'tudo certo',falhas or '')
asyncio.run(main())
