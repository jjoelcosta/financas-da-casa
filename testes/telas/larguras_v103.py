# v103: as telas principais nas larguras dos aparelhos da casa e vizinhas: 320 (o mais estreito), 390 (iPhone 12 a 15), 414 (11 Pro Max) e 440 (16 e 18 Pro Max).
# Confere que nada sai da tela nem cria rolagem lateral. Dados fictícios.
import asyncio,sys,json
import os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir,APP,aba
FORA="""(()=>{const W=document.documentElement.clientWidth,r=[];if(document.documentElement.scrollWidth>W+1)r.push('rolagem lateral '+document.documentElement.scrollWidth);
 const base=document.querySelector('#dlg[open]')||document.body;for(const e of base.querySelectorAll('*')){if(!e.getClientRects().length)continue;const b=e.getBoundingClientRect();if(b.width<2)continue;
  let p=e.parentElement,rola=false;while(p){const s=getComputedStyle(p);if(/(auto|scroll|hidden)/.test(s.overflowX)&&p!==document.body&&p!==document.documentElement){rola=true;break}p=p.parentElement}
  if(!rola&&(b.right>W+1||b.left<-1))r.push((e.className||e.tagName)+' '+Math.round(b.left)+'..'+Math.round(b.right))}return r.slice(0,6)})()"""
falhas=[]
async def main():
    async with async_playwright() as pw:
        for w in (320,390,414,440):
            br,p,errs=await abrir(pw,APP,w); W=p.wait_for_timeout; E=p.evaluate; out={}
            async def foto(n):
                out[n]=await E(FORA)
            await E("S.mes='2026-12';S.view='mes';location.hash='mes';render(true);0"); await W(900); await foto('inicio')
            await E("window.scrollTo(0,700);0"); await W(300); await foto('inicio2')
            await E("S.view='lancamentos';location.hash='lancamentos';render(true);window.scrollTo(0,0);0"); await W(800); await foto('lanc')
            await E("S.view='contas';location.hash='contas';render(true);0"); await W(800); await foto('contas')
            await E("S.view='periodos';S.per='mes';location.hash='periodos';render(true);0"); await W(900); await foto('analises')
            await aba(p,'categorias'); await W(400); c=p.locator('section.card:has(.gr-grade)'); await c.scroll_into_view_if_needed(); await W(300); await foto('grupos')
            await p.locator('.gr-card').first.click(); await W(600); await foto('grupo_dlg'); await E("document.querySelector('#dlg').close();0")
            await E("S.view='ajustes';location.hash='ajustes';render(true);window.scrollTo(0,0);0"); await W(800); await foto('ajustes')
            await E("S.view='mes';location.hash='mes';render(true);0"); await W(500)
            b=p.locator('[aria-label^=\"Novo lançamento\"]').first; await b.click(); await W(600); await foto('novo_menu')
            for n,v in out.items():
                print(('OK   ' if not v else 'FALHA'),f'{w}: nada sai da tela em {n}','' if not v else v)
                if v: falhas.append(f'{w} {n}')
            await br.close()
asyncio.run(main())
print('\nFALHAS:',len(falhas))
