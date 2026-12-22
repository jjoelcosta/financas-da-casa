import asyncio,json
from playwright.async_api import async_playwright
from comum import *
F=[]
def ok(n,c,extra=''):
    print(('OK   ' if c else 'FALHA'),n,str(extra)[:420] if (not c or extra) else '')
    if not c:F.append(n)
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            for marcar in (True,False):
                br,p,errs=await abrir(pw,APP,w); errs.clear()
                await p.evaluate("saveConfig(f=>Object.assign({},f,{viagens:[{id:'v1',nome:'Férias de dezembro',inicio:'2026-12-10',fim:'2026-12-20',ativa:true}]}))"); await p.wait_for_timeout(300)
                await p.evaluate("modulo('importar')"); await p.wait_for_timeout(600)
                await p.evaluate("""revisar({formato:'CSV',tipo:'conta',itens:[
                  {id:'imp-t1',data:'2026-12-12',desc:'POSTO BR ESTRADA',valor:-180},
                  {id:'imp-t2',data:'2026-12-15',desc:'RESTAURANTE PRAIA',valor:-95.5},
                  {id:'imp-t3',data:'2026-12-22',desc:'PADARIA BAIRRO',valor:-22}],totais:{}},
                  {tipo:'conta',forma:'Débito',cartao:'',quem:'Ana',local:'A'})""")
                await p.wait_for_timeout(700)
                t=await p.inner_text('#dlg')
                ok(f'{w}/{marcar}: conferência oferece marcar com a viagem','Marcar com a viagem' in t and 'Férias de dezembro' in t, t[:300])
                chk=p.locator('#imp-viagem')
                ok(f'{w}/{marcar}: opção vem marcada',await chk.is_checked())
                if not marcar: await chk.uncheck()
                await p.evaluate("[...document.querySelectorAll('#dlg .imp-lista select')].filter(s=>[...s.options].some(o=>o.value==='gasto')).forEach(s=>{s.value='gasto';s.dispatchEvent(new Event('change',{bubbles:true}))})"); await p.wait_for_timeout(400)
                tipos=await p.evaluate("[...document.querySelectorAll('#dlg .imp-lista select')].map(s=>s.value).slice(0,9)")
                await p.locator('#dlg button[type=submit]').click(); await p.wait_for_timeout(1500)
                g=await p.evaluate("['POSTO BR ESTRADA','RESTAURANTE PRAIA','PADARIA BAIRRO'].map(d=>{const g=rows('gastos').find(x=>x.descricao===d);return g?[g.data,g.marcador||'',g.valor]:null})")
                esp=[['2026-12-12','Férias de dezembro' if marcar else '',180],['2026-12-15','Férias de dezembro' if marcar else '',95.5],['2026-12-22','',22]]
                if g!=esp: print('   tipos na tela:',tipos,'| erro na tela:',(await p.inner_text('#dlg'))[-300:] if await p.evaluate("document.getElementById('dlg').open") else '')
                ok(f'{w}/{marcar}: gastos importados nas datas da viagem '+('saem marcados' if marcar else 'ficam sem marcador'),g==esp,g)
                ok(f'{w}/{marcar}: sem erro de script',[e for e in errs if 'fonts' not in e]==[],errs[:3])
                await br.close()
        # sem viagem cadastrada, a opção não aparece
        br,p,errs=await abrir(pw,APP,390); await p.evaluate("modulo('importar')"); await p.wait_for_timeout(600)
        await p.evaluate("revisar({formato:'CSV',tipo:'conta',itens:[{id:'imp-t9',data:'2026-12-12',desc:'POSTO',valor:-10}],totais:{}},{tipo:'conta',forma:'Débito',cartao:'',quem:'Ana',local:'A'})"); await p.wait_for_timeout(500)
        ok('sem viagem: a opção não aparece',await p.locator('#imp-viagem').count()==0)
        await br.close()
    print('FALHAS:',F)
asyncio.run(main())
