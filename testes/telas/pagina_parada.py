import asyncio
from playwright.async_api import async_playwright
from comum import abrir,APP,BASE,CHROME
P=APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:500])
    if not c:F.append(n)
TOPO="Math.round(document.querySelector('.kpis').getBoundingClientRect().top)"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,P,w); errs.clear()
            for nome,abre in (('gasto',"formGasto()"),('entrada',"formEntrada()"),('ver gasto',"verGasto(rows('gastos')[0])"),('conta',"formConta()"),('fatura',"verCartao('2026-12','Nubank')")):
                await p.evaluate("window.scrollTo(0,420);0"); await p.wait_for_timeout(200)
                y0=await p.evaluate("window.scrollY"); t0=await p.evaluate(TOPO)
                await p.evaluate(abre+";0"); await p.wait_for_timeout(500)
                t1=await p.evaluate(TOPO); est=await p.evaluate("[getComputedStyle(document.body).position,document.documentElement.classList.contains('dlg-aberto')]")
                ok(f'{w}: {nome}: ao abrir, a página de trás fica presa no mesmo lugar',y0==420 and est==['fixed',True] and abs(t1-t0)<=1,[y0,est,t0,t1])
                # arrastar o dedo/rolar: em cima do fundo, e dentro da folha até passar do fim
                await p.mouse.move(w/2,40); await p.mouse.wheel(0,600); await p.wait_for_timeout(200)
                await p.mouse.move(w/2,600); 
                for _ in range(8): await p.mouse.wheel(0,900)
                await p.wait_for_timeout(300)
                for _ in range(8): await p.mouse.wheel(0,-900)
                await p.wait_for_timeout(300)
                await p.evaluate("window.scrollBy(0,300);0"); await p.wait_for_timeout(100)
                t2=await p.evaluate(TOPO)
                ok(f'{w}: {nome}: rolar com a folha aberta não mexe na página de trás',abs(t2-t0)<=1 and await p.evaluate("window.scrollY")==0,[t0,t2])
                await p.evaluate("document.querySelector('#dlg').close();0"); await p.wait_for_timeout(400)
                fim=await p.evaluate("[window.scrollY,getComputedStyle(document.body).position,document.documentElement.classList.contains('dlg-aberto'),document.body.style.top]"); t3=await p.evaluate(TOPO)
                ok(f'{w}: {nome}: ao fechar, a página volta ao mesmo ponto e rola normalmente',fim[0]==420 and fim[1]!='fixed' and fim[2]==False and fim[3]=='' and abs(t3-t0)<=1,[fim,t0,t3])
            # pelo botão + de verdade, salvar e continuar no ponto
            await p.evaluate("window.scrollTo(0,300);0"); await p.wait_for_timeout(200)
            await p.locator('.fab, #fab, button[aria-label*="Lançar"], button[aria-label*="Novo"]').first.click(); await p.wait_for_timeout(400)
            ok(f'{w}: o menu do + também prende a página',await p.evaluate("getComputedStyle(document.body).position")=='fixed',await p.evaluate("document.querySelector('dialog[open]')?.id"))
            await p.locator('dialog[open] button',has_text='Gasto').first.click(); await p.wait_for_timeout(500)
            ok(f'{w}: escolher Gasto abre o formulário com a página ainda presa',await p.locator('#dlg form').count()==1 and await p.evaluate("getComputedStyle(document.body).position")=='fixed')
            await p.evaluate("(()=>{const v=document.getElementById('f-valor');v.value='1234';v.dispatchEvent(new Event('input',{bubbles:true}));v.dispatchEvent(new Event('change',{bubbles:true}))})();0")
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            fim=await p.evaluate("[window.scrollY,getComputedStyle(document.body).position,!!document.querySelector('dialog[open]')]")
            ok(f'{w}: depois de salvar, a página está solta e no mesmo ponto',fim[1]!='fixed' and fim[2]==False and abs(fim[0]-300)<=2,fim)
            await p.evaluate("window.scrollTo(0,0);0"); await p.mouse.move(w/2,400); await p.mouse.wheel(0,500); await p.wait_for_timeout(300)
            ok(f'{w}: sem folha aberta a página rola normalmente',await p.evaluate("window.scrollY")>100)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
