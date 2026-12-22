import asyncio,json
from playwright.async_api import async_playwright
from comum import *
F=[]
def ok(n,c,extra=''):
    print(('OK   ' if c else 'FALHA'),n,str(extra)[:520] if (not c or extra) else '')
    if not c:F.append(n)
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear()
            # compra anterior com nota, em outro mercado
            await p.evaluate("""(()=>{const g=rows('gastos').find(x=>x.descricao==='Supermercado'&&x.mes==='2026-12');g.descricao='Mercado Grande';
              g.itens=[{nome:'OVOS BRANCOS C/30',qtd:1,un:'UN',total:21,unit:21},{nome:'BANANA PRATA KG',qtd:0.85,un:'KG',total:5.94,unit:6.99},{nome:'LEITE INTEGRAL 1L',qtd:2,un:'UN',total:8.2,unit:4.1},{nome:'ARROZ TIPO 1 5KG',qtd:1,un:'UN',total:24.9,unit:24.9}];render(true)})()""")
            await p.evaluate("formGasto()"); await p.wait_for_timeout(500)
            rap=p.locator('#dlg .it-rapido')
            await rap.fill('ovos 23'); await rap.press('Enter'); await p.wait_for_timeout(600)
            t=(await p.locator('#dlg .it-rap-med').inner_text()).replace('\xa0',' ')
            ok(f'{w}: ovos sem tamanho: avisa que contou 30 por embalagem','Ovos: contei 30 un por embalagem' in t,t)
            await rap.fill('banana 5'); await rap.press('Enter'); await p.wait_for_timeout(400)
            t=(await p.locator('#dlg .it-rap-med').inner_text()).replace('\xa0',' ')
            ok(f'{w}: banana sem peso: avisa que fica fora da comparação por quilo e mostra como escrever','Banana: sem o peso não entra na comparação por quilo' in t and '0,5 x 7,00' in t,t)
            await rap.fill('banana 0,5 x 7,00; leite 4,50; arroz 5kg 26'); await rap.press('Enter'); await p.wait_for_timeout(400)
            t=(await p.locator('#dlg .it-rap-med').inner_text()).replace('\xa0',' ')
            ok(f'{w}: leite sem tamanho herda 1 L; banana com peso e arroz com tamanho não geram aviso','Leite: contei 1 L por embalagem' in t and 'Banana' not in t and 'Arroz' not in t,t)
            linhas=(await p.locator('#dlg .itens-lista').inner_text()).replace('\xa0',' ')
            ok(f'{w}: banana a peso aparece em quilo na lista','0,5 kg' in linhas,linhas[:300])
            await p.evaluate("(()=>{const d=document.getElementById('f-descricao');d.value='Mercearia do bairro';d.dispatchEvent(new Event('input',{bubbles:true}))})()")
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            ok(f'{w}: salvou',await p.evaluate("!!rows('gastos').find(x=>x.descricao==='Mercearia do bairro')"))
            await p.evaluate("S.mes='2026-12';location.hash='periodos'"); await p.wait_for_timeout(1000)
            for tit in ('Preço entre mercados',):
                await p.locator(f'main h2:has-text("{tit}")').first.click(); await p.wait_for_timeout(500)
            tx=(await p.inner_text('main')).replace('\xa0',' ')
            i=tx.find('Gasto por produto'); bl=tx[i:i+1700]
            ok(f'{w}: ovos somam 60 unidades em 2 embalagens, com o presumido indicado','60 un · 2 embalagens' in bl and 'tamanho presumido em 1 compra' in bl,bl[:700])
            ok(f'{w}: banana sem peso fica numa linha à parte, fora da comparação','sem peso ou tamanho: fora da comparação de preço' in bl,bl[:900])
            j=tx.find('Preço entre mercados'); bm=tx[j:j+900]
            ok(f'{w}: entre mercados: ovos a R$ 0,70 e R$ 0,77 a unidade, sem número absurdo','Mercado Grande: R$ 0,70 a unidade' in bm and 'Mercearia do bairro: R$ 0,77 a unidade' in bm and 'R$ 23,00' not in bm,bm[:600])
            ok(f'{w}: entre mercados: leite por litro, banana por quilo, arroz por quilo','R$ 4,50 o litro' in bm and 'R$ 7,00 o quilo' in bm and 'R$ 5,20 o quilo' in bm,bm[:700])
            o=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"); ok(f'{w}: sem rolagem lateral',o<=0,o)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('FALHAS:',F)
asyncio.run(main())
