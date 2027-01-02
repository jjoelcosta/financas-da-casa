# v103: "Voltar" na janela da categoria devolve à janela do grupo; internet, TV e celular em quatro categorias do grupo Casa. Dados fictícios.
import asyncio,sys,os,re
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir,APP,aba
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(x)[:700])
    if not c: falhas.append(n)
def cent(t): return int(re.sub(r'\D','',t))
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear(); E=p.evaluate; W=p.wait_for_timeout
            L=await E("cfg().categorias")
            ok(f'{w}: as quatro categorias estão na lista, uma vez cada',all(L.count(x)==1 for x in ['Internet residencial','TV a cabo','Celular (pós-pago)','Internet celular']) and await E("cfg().catsV")==103,L)
            ok(f'{w}: lista gravada com os nomes de antes ganha as duas novas ao lado, sem perder nada',await E("comCatsNovas({categorias:['Mercado','Internet e TV','Celular e telefone','Bicicleta','Outros'],catsV:102}).categorias")==['Mercado','Internet e TV','TV a cabo','Celular e telefone','Internet celular','Bicicleta','Outros'])
            ok(f'{w}: quem tirou uma das novas depois de gravar não a recebe de volta',await E("comCatsNovas({categorias:['Mercado','Outros'],catsV:103}).categorias")==['Mercado','Outros'])
            await E("""(()=>{const k='gastos:2026';let n=0;const add=(d,cat,v,data)=>S.store[k].push({id:'g103'+(n++),criado:1800000060000+n,descricao:d,categoria:cat,forma:'Pix',local:'A',quem:'Ana',data,mes:'2026-12',ano:2026,valor:v});
              add('Provedor Fibra','Internet residencial',99.9,'2026-12-05');add('TV Sat','TV a cabo',80,'2026-12-06');add('Operadora Um','Celular (pós-pago)',59.9,'2026-12-07');add('Pacote de dados','Internet celular',20,'2026-12-08');
              add('Conta antiga','Internet e TV',10,'2026-12-09');
              S.view='periodos';S.per='mes';S.perCompras=0;S.mes='2026-12';location.hash='periodos';render(true)})();0"""); await W(800); await aba(p,'categorias'); await W(300)
            antes=cent(await E("document.querySelector('.gr-card[data-grupo=\"Casa\"] .sc-tot').textContent"))
            await p.locator('.gr-card[data-grupo="Casa"]').click(); await W(500)
            t=await E("document.querySelector('#dlg').innerText.replace(/\\u00a0/g,' ')")
            ok(f'{w}: as quatro (e o nome de antes) somam no grupo Casa',all(x in t for x in ['Internet residencial','TV a cabo','Celular (pós-pago)','Internet celular','Internet e TV','R$ 99,90','R$ 80,00','R$ 59,90','R$ 20,00']),t[:500])
            await E("document.querySelector('#dlg').scrollTop=60;0")
            await p.locator('#dlg .gr-cats .row',has_text='TV a cabo').first.locator('.hit').click(); await W(500)
            t2=await E("[document.querySelector('#dlg-title').textContent,document.querySelector('#dlg .cat-fechar').textContent]")
            ok(f'{w}: a categoria abre com o botão "Voltar"',t2[0].startswith('TV a cabo') and t2[1]=='Voltar',t2)
            await p.locator('#dlg .cat-fechar').click(); await W(500)
            t3=await E("[document.querySelector('#dlg').open,document.querySelector('#dlg-title').textContent,!!document.querySelector('#dlg .gr-cats'),document.querySelector('#dlg').scrollTop]")
            ok(f'{w}: "Voltar" devolve à janela do grupo Casa, aberta, na mesma altura',t3[0] and t3[1].startswith('Casa') and t3[2] and (t3[3]==60 or await E("document.querySelector('#dlg').scrollHeight<=document.querySelector('#dlg').clientHeight+60")),t3)
            await p.locator('#dlg .actions .btn',has_text='Fechar').click(); await W(300)
            ok(f'{w}: "Fechar" no grupo fecha a janela e o quadro continua igual',not await E("document.querySelector('#dlg').open") and cent(await E("document.querySelector('.gr-card[data-grupo=\"Casa\"] .sc-tot').textContent"))==antes)
            # a categoria aberta pelo quadro "Gastos por categoria" continua com "Fechar"
            await E("abrirCategoria('TV a cabo','2026-12');0"); await W(400)
            ok(f'{w}: aberta fora do grupo, a categoria continua com "Fechar"',await E("document.querySelector('#dlg .cat-fechar').textContent")=='Fechar')
            await p.locator('#dlg .cat-fechar').click(); await W(300); ok(f'{w}: e fecha',not await E("document.querySelector('#dlg').open"))
            ok(f'{w}: sem erro de script',not errs,errs[:3])
            await br.close()
    print('\nFALHAS:',len(falhas)); [print(' -',f) for f in falhas]
asyncio.run(main())
