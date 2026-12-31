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
            # v99: o item entra pelos campos; como ele vai contar aparece na frase de conferência, antes de adicionar
            CT="((document.querySelector('#dlg .it-campos .it-conta')||{}).innerText||'').replace(/\\u00a0/g,' ')"
            await item(p,'ovos',total='23',add=False); t=await p.evaluate(CT)
            ok(f'{w}: ovos sem tamanho: a conferência diz que contou 30 por embalagem, pelo hábito','Conta como 30 un a R$ 0,77 a unidade (tamanho das outras compras deste produto).' in t,t)
            await p.locator('#dlg .it-campos .it-campos-add').click(); await p.wait_for_timeout(350)
            await item(p,'banana',total='5',add=False); t=await p.evaluate(CT)
            ok(f'{w}: banana sem peso: a medida já vem em quilo (hábito) e a frase pede o peso; sem ele entra só no gasto',await p.evaluate("document.querySelector('#dlg .it-campos .it-uns').value")=='KG' and 'Informe a quantidade em quilos para comparar o preço. Sem ela, o item entra só no gasto.' in t,t)
            await p.locator('#dlg .it-campos .it-campos-add').click(); await p.wait_for_timeout(350)
            await itens(p,'banana 0,5 x 7,00'); await item(p,'leite',total='4,50',add=False); t=await p.evaluate(CT)
            ok(f'{w}: leite sem tamanho herda 1 L','Conta como 1 L a R$ 4,50 o litro (tamanho das outras compras deste produto).' in t,t)
            await p.locator('#dlg .it-campos .it-campos-add').click(); await p.wait_for_timeout(350); await itens(p,'arroz 5kg 26')
            linhas=(await p.locator('#dlg .itens-lista').inner_text()).replace('\xa0',' ')
            ok(f'{w}: banana a peso aparece em quilo na lista','0,5 kg' in linhas,linhas[:300])
            await p.evaluate("(()=>{const d=document.getElementById('f-descricao');d.value='Mercearia do bairro';d.dispatchEvent(new Event('input',{bubbles:true}))})()")
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            ok(f'{w}: salvou',await p.evaluate("!!rows('gastos').find(x=>x.descricao==='Mercearia do bairro')"))
            await p.evaluate("S.mes='2026-12';location.hash='periodos'"); await p.wait_for_timeout(1000)
            await aba(p,'produtos')  # v94: aba Compras, quadros abertos e a lista inteira de produtos
            import re
            tx=re.sub(r'\s+',' ',(await p.inner_text('main')).replace('\xa0',' ').replace('\u00ad',''))  # v74: produtos e mercados em cartões; o texto vem em linhas soltas
            i=tx.find('Gasto por produto'); bl=tx[i:tx.find('Gasto por comércio')]
            ok(f'{w}: ovos somam 60 unidades em 2 embalagens, com o presumido indicado','Quantidade 60 un Embalagens 2' in bl and 'tamanho presumido em 1 compra' in bl,bl[:700])
            ok(f'{w}: banana sem peso fica numa linha à parte, fora da comparação','Banana sem peso ou tamanho' in bl and 'fica fora da comparação de preço' in bl,bl[:900])
            j=tx.find('Preço entre mercados'); bm=tx[j:j+1500]
            ok(f'{w}: entre mercados: ovos a R$ 0,70 e R$ 0,77 a unidade, sem número absurdo',re.search(r'Ovos Mercado Grande( mais barato)? R\$ 0,70 a unidade Mercearia do bairro R\$ 0,77 a unidade',bm) and 'R$ 23,00' not in bm,bm[:600])
            ok(f'{w}: entre mercados: leite por litro, banana por quilo, arroz por quilo','R$ 4,50 o litro' in bm and 'R$ 7,00 o quilo' in bm and 'R$ 5,20 o quilo' in bm,bm[:700])
            o=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"); ok(f'{w}: sem rolagem lateral',o<=0,o)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('FALHAS:',F)
asyncio.run(main())
