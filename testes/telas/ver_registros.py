import asyncio,sys
from playwright.async_api import async_playwright
from comum import abrir,APP,BASE,CHROME
P=APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:500])
    if not c:F.append(n)
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
FECHA="document.querySelector('#dlg').close();0"
async def geo(p,w,n):
    bt=await p.evaluate("[...document.querySelectorAll('#dlg .actions button')].map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
    ov=await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()")
    ok(f'{w}: {n}: botões na tela com 44 px, sem rolagem lateral, sem campos de digitar',len(bt)>0 and all(b[0]>=0 and b[1]<=w and b[2]>=44 for b in bt) and ov<=0 and await p.locator('#dlg input,#dlg select,#dlg textarea').count()==0,[bt,ov])
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,P,w); errs.clear()
            await p.evaluate("""(()=>{S.store.movs=(S.store.movs||[]);S.store.movs.push({id:'tz1',tipo:'transf',de:'A',para:'C',valor:200,data:'2026-12-07',mes:'2026-12',descricao:'Saque',criado:1});
              const e=rows('entradas').find(x=>x.descricao==='Salário Ana'&&x.mes==='2026-12');e.marcador='Passeio';location.hash='#lancamentos';render(true)})();0""")
            await p.wait_for_timeout(700)
            # entrada
            await p.locator('.lan-row[data-tipo=entradas]',has_text='Salário Ana').first.click(); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: entrada abre para ver com valor e dados',all(x in t for x in ('Salário · Salário Ana' if False else 'Salário Ana','ENTRADA','R$ 6.200,00','Data','05/12/2026','Tipo','Salário','Entrou em','Conta Itaú','Quem','Ana','Marcador','Passeio')) or all(x in t.upper() for x in ('ENTRADA',)) and False,t)
            await geo(p,w,'entrada')
            if w==390: await p.wait_for_timeout(0)
            await p.get_by_role('button',name='Editar entrada').click(); await p.wait_for_timeout(400)
            ok(f'{w}: Editar entrada abre o formulário com os dados',await p.evaluate("document.querySelector('#dlg h2').textContent")=='Editar entrada' and (await p.input_value('#f-valor')).replace('\xa0',' ')=='R$ 6.200,00')
            await p.evaluate(FECHA)
            # conta paga em Lançamentos
            await p.locator('.lan-row[data-tipo=contas]',has_text='Aluguel').first.click(); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: conta paga abre para ver',all(x in t for x in ('Aluguel','R$ 2.200,00','Situação','Paga','Vencimento','dia 05','Paga em','05/12/2026','Saiu de','Conta Itaú')) and 'CONTA FIXA DE DEZEMBRO' in t.upper() and 'Pagar esta conta' not in t,t)
            await geo(p,w,'conta paga')
            await p.get_by_role('button',name='Editar conta').click(); await p.wait_for_timeout(400)
            ok(f'{w}: Editar conta abre o formulário',await p.evaluate("document.querySelector('#dlg h2').textContent")=='Editar conta' and await p.input_value('#f-nome')=='Aluguel')
            await p.evaluate(FECHA)
            # reserva
            await p.locator('.lan-row[data-tipo=reservas]').first.click(); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: reserva abre para ver',all(x in t for x in ('R$ 500,00','Data','06/12/2026','Saiu de','Conta Itaú','Quem','Ana')) and 'APORTE' in t.upper(),t)
            await geo(p,w,'reserva')
            await p.get_by_role('button',name='Editar reserva').click(); await p.wait_for_timeout(400)
            ok(f'{w}: Editar reserva abre o formulário',(await p.evaluate("document.querySelector('#dlg h2').textContent")).startswith('Editar reserva'))
            await p.evaluate(FECHA)
            # conta não paga na tela Contas
            await p.evaluate("location.hash='#contas';0"); await p.wait_for_timeout(700)
            await p.locator('.tf-hit',has_text='Faculdade').first.click(); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: conta a pagar abre para ver, com Pagar e Editar',all(x in t for x in ('Faculdade','R$ 801,00','Situação','Vencida','Vencimento','dia 25','Editar conta','Pagar esta conta')) and 'NOVEMBRO' in t.upper() and 'Paga em' not in t,t)
            await geo(p,w,'conta a pagar')
            if w==390: await p.wait_for_timeout(0)
            await p.get_by_role('button',name='Pagar esta conta').click(); await p.wait_for_timeout(500); t=await p.evaluate(T)
            ok(f'{w}: Pagar esta conta abre o pagamento',await p.locator('#dlg form').count()==1 and 'Faculdade' in t and 'Editar conta'!=await p.evaluate("document.querySelector('#dlg h2').textContent"),t[:200])
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(800)
            ok(f'{w}: pagar pela tela de ver grava a conta como paga',await p.evaluate("!!rows('contas').find(x=>x.nome==='Faculdade'&&x.mes==='2026-11').pago"))
            # marcar pelo quadradinho continua igual (não passa pela tela de ver)
            ok(f'{w}: o quadradinho de pagar continua na lista',await p.locator('.tarefa .tf-chk').count()>0)
            # transferência
            await p.evaluate("abrirRegistro('movs',rows('movs').find(x=>x.id==='tz1'));0"); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: transferência abre para ver',all(x in t for x in ('Saque','R$ 200,00','Saiu de','Conta Itaú','Foi para','Dinheiro','07/12/2026','não conta como gasto')),t)
            await geo(p,w,'transferência')
            await p.get_by_role('button',name='Editar transferência').click(); await p.wait_for_timeout(400)
            ok(f'{w}: Editar transferência abre o formulário',await p.evaluate("document.querySelector('#dlg h2').textContent")=='Editar transferência')
            await p.evaluate(FECHA)
            # novos lançamentos continuam abrindo o formulário
            await p.evaluate("formEntrada();0"); await p.wait_for_timeout(300)
            ok(f'{w}: nova entrada abre direto o formulário',await p.locator('#dlg form').count()==1); await p.evaluate(FECHA)
            for hsh in ('mes','lancamentos','contas','periodos'):
                await p.evaluate(f"location.hash='{hsh}';0"); await p.wait_for_timeout(500)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
