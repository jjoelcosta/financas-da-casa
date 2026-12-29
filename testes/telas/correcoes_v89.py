# Correções da v89 (achados da revisão fria da 88): excluir respeita a alteração do outro celular, ocultar valores borra só o valor,
# título do quadro do que vence, troca de tipo leva a data, PDF sem o botão "Ver todos", deslizar para a direita numa linha volta um mês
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
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w);errs.clear();E=p.evaluate
            cdp=await p.context.new_cdp_session(p)
            async def gesto(x0,y0,dx,n=8):
                await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x0,'y':y0}]})
                for i in range(1,n+1):
                    await cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0+dx*i/n,'y':y0}]});await p.wait_for_timeout(16)
                await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});await p.wait_for_timeout(350)
            # 1. excluir com o lançamento alterado no outro celular
            MUDA="(id=>{const k='entradas:2026',L=S.store[k],i=L.findIndex(r=>r.id===id);L[i]=Object.assign({},L[i],{valor:900,atualizado:'v2'})})"
            await E("(()=>{for(const r of rows('entradas'))r.atualizado='v1'})();location.hash='lancamentos'");await p.wait_for_timeout(500)
            idE=await E("document.querySelector('.lan-row[data-tipo=entradas]').getAttribute('data-foco').split(':')[2]");n=await E("rows('entradas').length")
            await E("document.querySelector('.lan-row[data-tipo=entradas]').click()");await p.wait_for_timeout(300);await E(MUDA,idE)
            await p.locator('#dlg .vg-excluir').click();await p.wait_for_timeout(400);t=await E("document.querySelector('#toast').innerText")
            ok(f'{w}: folha aberta e lançamento alterado no outro celular: Excluir não apaga e avisa',await E("rows('entradas').length")==n and 'alterad' in t.lower(),t)
            await E("render(true)");await p.wait_for_timeout(200);await E("document.querySelector('.lan-row[data-tipo=entradas]').click()");await p.wait_for_timeout(300);await p.locator('#dlg .vg-excluir').click();await p.wait_for_timeout(400)
            ok(f'{w}: com a tela atualizada, Excluir apaga e oferece Desfazer',await E("rows('entradas').length")==n-1 and 'Desfazer' in await E("document.querySelector('#toast').innerText"))
            await p.locator('#toast .toast-btn').first.click();await p.wait_for_timeout(400)
            # o mesmo pelo gesto: a linha desenhada antes da alteração não exclui
            r=await E("(()=>{const e=document.querySelector('.lan-row[data-tipo=entradas]');e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return[b.left+b.width*.75,b.top+b.height/2,e.getAttribute('data-foco').split(':')[2]]})()")
            await E("(()=>{for(const r of rows('entradas'))r.atualizado='v1'})();render(true)");await p.wait_for_timeout(200);n=await E("rows('entradas').length")
            r=await E("(()=>{const e=document.querySelector('.lan-row[data-tipo=entradas]');e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return[b.left+b.width*.75,b.top+b.height/2,e.getAttribute('data-foco').split(':')[2]]})()")
            await gesto(r[0],r[1],-150);await E(MUDA,r[2]);await p.locator('.dz-vermelho').tap();await p.wait_for_timeout(400)
            ok(f'{w}: pelo gesto, com a linha desatualizada: não apaga e avisa',await E("rows('entradas').length")==n and 'alterad' in (await E("document.querySelector('#toast').innerText")).lower())
            await E("document.querySelector('#toast').hidden=true;render(true)")
            # 2. deslizar para a direita numa linha volta um mês; para a esquerda continua sendo da linha
            await E("S.mes='2026-12';render(true)");await p.wait_for_timeout(200)
            r=await E("(()=>{const e=document.querySelector('.lan-row');e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return[b.left+40,b.top+b.height/2]})()")
            await gesto(r[0],r[1],150);ok(f'{w}: deslizar a linha para a direita volta um mês',await E("S.mes")=='2026-11',await E("S.mes"))
            await E("S.mes='2026-12';render(true)");await p.wait_for_timeout(200)
            r=await E("(()=>{const e=document.querySelector('.lan-row');e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return[b.left+b.width*.8,b.top+b.height/2]})()")
            await gesto(r[0],r[1],-150);ok(f'{w}: para a esquerda abre as ações e o mês fica',await E("S.mes==='2026-12'&&!!document.querySelector('.dz-acoes')"))
            await gesto(40,r[1],150);ok(f'{w}: fechar a linha aberta deslizando de volta não troca o mês',await E("S.mes==='2026-12'&&!Deslizar.aberto()"),await E("[S.mes,Deslizar.aberto()]"))
            # 3. ocultar valores
            await E("Inicio.guardar(true);S.config.orcamentos={Mercado:500};location.hash='periodos'");await p.wait_for_timeout(700);await E("escolherAbaPer('resumo');render(true)");await p.wait_for_timeout(300)
            ok(f'{w}: o total no meio da rosca fica oculto',await E("!!document.querySelector('.an-meio b').closest('.val-oculto')"))
            FORA=r"""(()=>{const w=document.createTreeWalker(document.querySelector('#app'),NodeFilter.SHOW_TEXT),L=[];while(w.nextNode()){const t=w.currentNode,e=t.parentElement;if(/R\$|\d,\d\d(?!\d)/.test(t.data)&&e.tagName!=='OPTION'&&!e.closest('.val-oculto'))L.push(t.data.slice(0,50))}return L})()"""
            for v in ('mes','lancamentos','contas','periodos'):
                await E("v=>{location.hash=v}",v);await p.wait_for_timeout(450);f=await E(FORA);ok(f'{w}: nenhum valor à vista em {v}',not f,f[:4])
            await E("location.hash='lancamentos'");await p.wait_for_timeout(400)
            i=await E("(()=>{const e=document.querySelector('.filtro-info');return[e.classList.contains('val-oculto'),e.querySelectorAll('.val-oculto').length,e.innerText.includes('lançamentos')]})()")
            ok(f'{w}: a frase continua legível, só os valores ficam borrados',i[0]==False and i[1]>=1 and i[2],i)
            await p.locator('.lan-busca').fill('a');await p.wait_for_timeout(300);ok(f'{w}: depois de buscar, o texto trocado continua oculto',not await E(FORA),await E(FORA))
            await p.locator('.lan-busca').fill('');await E("Inicio.guardar(false);render(true)");ok(f'{w}: mostrar de novo devolve tudo',await E("!document.querySelector('.val-oculto')"))
            # 4. título do quadro do que vence
            await E("location.hash='mes'");await p.wait_for_timeout(400)
            ok(f'{w}: com conta vencida o quadro chama "Contas a pagar"',await E("document.querySelector('.card.atencao h2').textContent.startsWith('Contas a pagar')&&!!document.querySelector('.card.atencao .chip.vencida')"),await E("document.querySelector('.card.atencao h2').textContent"))
            await p.emulate_media(media='print');ok(f'{w}: o botão "Ver todos" não sai no PDF',await E("(b=>!b||b.getClientRects().length===0)(document.querySelector('.at-todos'))"));await p.emulate_media(media='screen')
            # 5. trocar de Gasto para Entrada leva a data escolhida
            await E("localStorage.setItem('fin.lancar','rapido');Lancar.abrir()");await p.wait_for_timeout(500)
            await p.locator('#dlg .lr-abre').click();await p.wait_for_timeout(300);await p.locator('#dlg .lr-chip',has_text='Ontem').click();await p.wait_for_timeout(200);d=await E("document.querySelector('#f-data').value")
            await E("document.querySelector('#dlg .lr-tipos [data-tipo=entrada]').click()");await p.wait_for_timeout(400)
            ok(f'{w}: a troca para Entrada leva a data de ontem',await E("document.querySelector('#f-data').value")==d and d!=await E("hoje()"),[d,await E("document.querySelector('#f-data').value")])
            await E("document.querySelector('#dlg').close()")
            ok(f'{w}: sem erros',not errs,errs[:3]);await br.close()
    print('FALHAS' if falhas else 'tudo certo',falhas or '')
asyncio.run(main())
