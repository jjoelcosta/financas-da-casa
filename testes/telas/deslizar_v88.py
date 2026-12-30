# Listas (v88): deslizar para Repetir, Pagar, Editar e Excluir, com Desfazer; rolar a lista não abre nada; mouse e teclado; folha com Excluir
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
            async def gesto(x0,y0,dx,dy=0,n=8,ms=16):
                await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x0,'y':y0}]})
                for i in range(1,n+1):
                    await cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0+dx*i/n,'y':y0+dy*i/n}]});await p.wait_for_timeout(ms)
                await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});await p.wait_for_timeout(350)
            async def pos(s,i=0): return await E("([s,i])=>{const e=[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length)[i];e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return[r.left+r.width*.75,r.top+r.height/2,e.getAttribute('data-foco')]}",[s,i])
            ACS="[...document.querySelectorAll('.dz-acoes button')].map(b=>b.innerText.trim())"
            # correr os cartões de "Próximos a vencer" não troca o mês; deslizar o resto da tela continua trocando
            x,y,_=await pos('.at-carro .at-row');await gesto(min(x,w-20),y,-140);ok(f'{w}: correr os cartões de lado não troca o mês',await E("S.mes==='2026-12'&&document.querySelector('.at-lista').scrollLeft>20"),await E("[S.mes,document.querySelector('.at-lista').scrollLeft]"))
            x,y,_=await pos('.hero2');await gesto(x-100,y,150);ok(f'{w}: deslizar o quadro do saldo continua trocando o mês',await E("S.mes")=='2026-11',await E("S.mes"));await E("S.mes='2026-12';render(true)");await p.wait_for_timeout(200)
            await E("location.hash='lancamentos'");await p.wait_for_timeout(500)
            ok(f'{w}: a dica de deslizar aparece na primeira vez',await E("!!document.querySelector('.dz-dica')"))
            x,y,_=await pos('.lan-row[data-tipo=gastos]');await gesto(x,y,-150)
            ok(f'{w}: deslizar um gasto mostra Repetir, Editar e Excluir',await E(ACS)==['Repetir','Editar','Excluir'],await E(ACS))
            g=await E("[...document.querySelectorAll('.dz-acoes button')].map(b=>{const r=b.getBoundingClientRect(),c=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return[r.width>=44&&r.height>=44&&r.right<=innerWidth,b.contains(c)]})")
            ok(f'{w}: os botões têm tamanho de toque e ficam à vista',all(a and b for a,b in g),g)
            ok(f'{w}: o gesto não abriu a folha, e a dica sumiu',not await E("document.querySelector('#dlg').open||[...document.querySelectorAll('.dz-dica')].some(d=>getComputedStyle(d).visibility!=='hidden')"))  # v90: pelo gesto a dica fica invisível no lugar (a lista não pula) e some no desenho seguinte
            if os.environ.get('FOTO') and w==390: await p.screenshot(path=os.environ['FOTO'])
            await p.touchscreen.tap(60,y);await p.wait_for_timeout(350)
            ok(f'{w}: tocar na linha aberta só fecha',await E("!document.querySelector('.dz-acoes')&&!document.querySelector('#dlg').open"))
            await gesto(x,y,-14);ok(f'{w}: um deslize curto volta sozinho',await E("!document.querySelector('.dz-acoes')&&!document.querySelector('#dlg').open"))
            await gesto(x,y,-10,-160);ok(f'{w}: rolar a lista não abre as ações',await E("!document.querySelector('.dz-acoes')&&!document.querySelector('#dlg').open"))
            # excluir e desfazer
            x,y,k=await pos('.lan-row[data-tipo=gastos]',1);n0=await E("rows('gastos').length");s0=await E("JSON.stringify(rows('gastos').map(g=>g.id+g.valor).sort())")
            await gesto(x,y,-150);await p.locator('.dz-vermelho').tap();await p.wait_for_timeout(400)
            t=await E("document.querySelector('#toast').innerText")
            ok(f'{w}: Excluir tira na hora e o aviso traz o valor e Desfazer',await E("rows('gastos').length")==n0-1 and 'Gasto de R$' in t.replace('\xa0',' ') and 'Desfazer' in t,t)
            await p.locator('#toast .toast-btn').first.tap();await p.wait_for_timeout(500)
            ok(f'{w}: Desfazer devolve igual',await E("JSON.stringify(rows('gastos').map(g=>g.id+g.valor).sort())")==s0)
            # repetir e editar
            x,y,k=await pos('.lan-row[data-tipo=gastos]');await gesto(x,y,-150);await p.locator('.dz-azul').tap();await p.wait_for_timeout(400)
            ok(f'{w}: Editar abre o formulário do gasto',await E("document.querySelector('#dlg').open&&/Editar/.test(document.querySelector('#dlg-title').textContent)"));await E("document.querySelector('#dlg').close()");await p.wait_for_timeout(200)
            x,y,k=await pos('.lan-row[data-tipo=entradas]');await gesto(x,y,-150);await p.locator('.dz-verde').tap();await p.wait_for_timeout(400)
            v=await E("(k=>{const e=rows('entradas').find(r=>'lan:entradas:'+r.id===k);return[document.querySelector('#dlg-title').textContent,document.querySelector('#f-valor').value,brl(cents(e.valor)),document.querySelector('#f-descricao').value,e.descricao]})",k)
            ok(f'{w}: Repetir uma entrada abre uma nova, já preenchida',v[0].startswith('Nova entrada') and v[1].replace('\xa0',' ') in v[2].replace('\xa0',' ') and v[3]==v[4],v);await E("document.querySelector('#dlg').close()");await p.wait_for_timeout(200)
            # contas
            await E("location.hash='contas'");await p.wait_for_timeout(500)
            x,y,_=await pos('.tarefa[data-dz]:not(.feita)');await gesto(x-90,y,-150);ok(f'{w}: conta em aberto: Pagar, Editar e Excluir',await E(ACS)==['Pagar','Editar','Excluir'],await E(ACS))
            await p.locator('.dz-verde').tap();await p.wait_for_timeout(400);ok(f'{w}: Pagar abre o pagamento',await E("document.querySelector('#dlg').open"));await E("document.querySelector('#dlg').close()");await p.wait_for_timeout(200)
            x,y,_=await pos('.tarefa.feita[data-dz]');await gesto(x,y,-150);ok(f'{w}: conta paga: Editar e Excluir',await E(ACS)==['Editar','Excluir'],await E(ACS))
            await E("render(true)");await p.wait_for_timeout(150);ok(f'{w}: o redesenho da tela fecha as ações',await E("!document.querySelector('.dz-acoes')&&!Deslizar.aberto()"))
            # sem o dedo
            await E("location.hash='lancamentos'");await p.wait_for_timeout(500);await E("document.querySelector('.lan-row').focus()");await p.keyboard.press('ArrowLeft');await p.wait_for_timeout(300)
            ok(f'{w}: pelo teclado, a seta abre com o foco na primeira ação',await E("document.activeElement.classList.contains('dz-bt')"))
            await p.keyboard.press('Escape');await p.wait_for_timeout(350);ok(f'{w}: Esc fecha e devolve o foco à linha',await E("!document.querySelector('.dz-acoes')&&document.activeElement.classList.contains('lan-row')"))
            await E("(()=>{const e=document.querySelector('.lan-row');e.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))})()");await p.wait_for_timeout(300);ok(f'{w}: botão direito do mouse abre',len(await E(ACS))>=2);await E("Deslizar.fechar(true)")
            # folha
            for t in ('gastos','entradas','contas','reservas'):
                n=await E("t=>rows(t).length",t);await E("t=>{document.querySelector('.lan-row[data-tipo='+t+']').click()}",t);await p.wait_for_timeout(350)
                b=await E("(()=>{const r=document.querySelector('#dlg .vg-excluir')?.getBoundingClientRect();return r?[r.height>=44,r.right<=innerWidth,r.left>=0]:null})()")
                await p.locator('#dlg .vg-excluir').click();await p.wait_for_timeout(350)
                ok(f'{w}: folha de {t}: Excluir funciona e dá para desfazer',b and all(b) and await E("t=>rows(t).length",t)==n-1 and await E("!document.querySelector('#toast').hidden"),b)
                await p.locator('#toast .toast-btn').first.click();await p.wait_for_timeout(400);ok(f'{w}: {t} de volta',await E("t=>rows(t).length",t)==n)
            await E("rows('gastos').find(g=>g.descricao==='Supermercado'&&g.mes==='2026-12').itens=[{nome:'Ovos brancos',qtd:1,un:'UN',unit:20,total:20}];render(true)")
            await p.locator('.lan-busca').fill('ovos');await p.wait_for_timeout(200);ok(f'{w}: a busca acha pelo produto da compra',await E("[...document.querySelectorAll('.lan-row')].filter(r=>!r.hidden).length")==1)
            for v in ('mes','lancamentos','contas','periodos','ajustes'):
                await E("v=>{location.hash=v}",v);await p.wait_for_timeout(350);ok(f'{w}: título de {v} aparece inteiro',await E("(t=>t.scrollWidth<=t.clientWidth)(document.querySelector('#tela-tit'))"),await E("(t=>[t.scrollWidth,t.clientWidth])(document.querySelector('#tela-tit'))"))
            ok(f'{w}: sem rolagem lateral',await E("document.documentElement.scrollWidth<=innerWidth"));ok(f'{w}: sem erros',not errs,errs[:3]);await br.close()
    print('FALHAS' if falhas else 'tudo certo',falhas or '')
asyncio.run(main())
