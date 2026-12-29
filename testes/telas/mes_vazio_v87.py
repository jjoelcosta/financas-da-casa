# Mês sem nenhum lançamento abre sem erro em todos os visuais (o Azul profundo dava erro: virada do mês)
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir,APP
async def main():
    async with async_playwright() as pw:
        br,p,errs=await abrir(pw,APP,390);errs.clear()
        for cor in ('azul','verde','roxo','grafite','vinho','grafite-claro','azul-profundo'):
            r=await p.evaluate("""c=>{const r=document.documentElement;c==='azul'?r.removeAttribute('data-cor'):r.setAttribute('data-cor',c);const guarda=S.store;try{S.mes='2027-01';render(true);S.store={};render(true);S.store=guarda;return document.querySelector('#app').innerText.length>50?'ok':'vazio'}catch(e){S.store=guarda;return String(e)}}""",cor)
            print('OK   ' if r=='ok' else 'FALHA',cor,'' if r=='ok' else r)
        await br.close()
asyncio.run(main())
