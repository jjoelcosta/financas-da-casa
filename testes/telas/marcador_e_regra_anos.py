"""v39: o filtro por marcador vale para gasto, entrada e conta; "Criar regra" acerta os gastos de todos os anos."""
import asyncio
from playwright.async_api import async_playwright
from comum import abrir,APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:600])
    if not c:F.append(n)
VIS="[...document.querySelectorAll('.lan-row')].filter(r=>!r.hidden).map(r=>r.getAttribute('data-tipo')+':'+r.querySelector('.lan-t').textContent)"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear()
            await p.evaluate("""(()=>{const m='2026-12',G=rows('gastos').filter(x=>x.mes===m);G[0].marcador='Festa';G[1].marcador='Festa';
              rows('entradas').find(x=>x.mes===m&&x.descricao==='Salário Bruno').marcador='Festa';rows('contas').find(x=>x.mes===m&&x.nome==='Internet').marcador='Festa';
              (S.store['gastos:2025']=S.store['gastos:2025']||[]).push({id:'a25',criado:1,descricao:'Padaria do bairro',categoria:'Lazer',forma:'Pix',data:'2025-03-10',mes:'2025-03',ano:2025,valor:12,quem:'Ana'});
              location.hash='#lancamentos';render(true)})();0""")
            await p.wait_for_timeout(700)
            # marcador fica fora dos filtros só de gasto e aparece em qualquer tipo
            ok(f'{w}: o filtro Marcadores aparece sem abrir "Filtrar gastos"',await p.locator('.lan-marc .filtro-bt').is_visible())
            await p.locator('.lan-marc .filtro-bt').click(); await p.wait_for_timeout(200)
            await p.locator('.lan-marc .filtro-ops:not([hidden]) .chip-btn',has_text='Festa').click(); await p.wait_for_timeout(300)
            # desde 25/12: com um marcador escolhido a tela fica só com ele (seletor, total, os lançamentos dele e o botão de voltar)
            v=await p.evaluate(VIS); tot=(await p.inner_text('.lan-marc-tot')).replace('\xa0',' ')
            ok(f'{w}: filtrar por marcador mostra gasto, entrada e conta marcados, com o total do marcador',sorted(x.split(':')[0] for x in v)==['contas','entradas','gastos','gastos'] and 'R$ 3.283,70' in tot and '4 lançamentos' in tot,[v,tot])  # total do marcador = saídas (816,30) menos a entrada marcada (4.100,00)
            so=await p.evaluate("[document.querySelector('.pills').getClientRects().length,document.querySelector('.lan-add')?.getClientRects().length||0,document.querySelector('.lan-marc .filtro-bt').getClientRects().length,[...document.querySelectorAll('.lancs button')].filter(b=>b.getClientRects().length&&/Ver todos os lançamentos/.test(b.textContent)).length]")
            ok(f'{w}: com o marcador, saem os tipos e os botões de lançar; ficam o seletor e "Ver todos os lançamentos"',so==[0,0,1,1],so)
            await p.get_by_role('button',name='Ver todos os lançamentos').click(); await p.wait_for_timeout(400)
            ok(f'{w}: "Ver todos os lançamentos" tira o marcador e devolve os tipos',await p.evaluate("S.filtro.marcador")=='' and len(await p.evaluate(VIS))>10 and await p.locator('.pill[data-t=entradas]').is_visible())
            # os filtros só de gasto continuam valendo sem marcador
            await p.locator('.lan-fil-bt').click(); await p.wait_for_timeout(200)
            await p.locator('.lan-filtro:not(.lan-marc) .filtro-bt',has_text='Formas').click(); await p.wait_for_timeout(200)
            await p.locator('.filtro-ops:not([hidden]) .chip-btn',has_text='Dinheiro').click(); await p.wait_for_timeout(300); v=await p.evaluate(VIS)
            ok(f'{w}: filtro de forma de pagamento mostra só os gastos em dinheiro',v==['gastos:Feira'],v)
            await p.get_by_role('button',name='Limpar filtros').click(); await p.wait_for_timeout(400)
            ok(f'{w}: Limpar filtros devolve tudo',len(await p.evaluate(VIS))>10)
            ov=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"); ok(f'{w}: Lançamentos sem rolagem lateral',ov<=0,ov)
            # Criar regra: todos os anos
            await p.evaluate("verGasto(rows('gastos').find(x=>x.descricao==='Padaria'&&x.mes==='2026-12'));0"); await p.wait_for_timeout(300)
            await p.get_by_role('button',name='Criar regra').click(); await p.wait_for_timeout(500)
            t=(await p.inner_text('#dlg')).replace('\xa0',' ')
            ok(f'{w}: a regra conta também o gasto de 2025','3 gastos já lançados têm esse texto; 1 está em outra categoria' in t and '(todos os anos)' in t,t[:600])
            await p.fill('#f-t','ab'); await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(500)
            ok(f'{w}: texto curto demais mostra o motivo, não um erro genérico','Escreva pelo menos 3 letras do nome' in (await p.inner_text('#dlg')) and await p.evaluate("(cfg().regrasCat||[]).length")==0)
            await p.fill('#f-t','Padaria'); await p.locator('#f-t').blur(); await p.wait_for_timeout(300)
            # enquanto os outros anos carregam: avisa e não grava nada
            await p.evaluate("window.__at=anosTodos;anosTodos=()=>['gastos:2024'];0")
            await p.locator('#f-todos').check(); await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(600)
            t=(await p.inner_text('#dlg')).replace('\xa0',' ')
            ok(f'{w}: com anos ainda carregando, avisa e não salva regra nem troca gasto','Ainda carregando os lançamentos de todos os anos. Tente de novo em instantes.' in t and 'Não foi possível concluir' not in t and await p.evaluate("(cfg().regrasCat||[]).length")==0 and await p.evaluate("rows('gastos').find(x=>x.id==='a25').categoria")=='Lazer',t[:300])
            await p.evaluate("anosTodos=window.__at;0")
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            r=await p.evaluate("[cfg().regrasCat,rows('gastos').filter(g=>/padaria/i.test(g.descricao||'')).map(g=>g.mes+' '+g.categoria).sort()]")
            ok(f'{w}: com tudo carregado, salva a regra e acerta os gastos de 2025 e 2026',r[0]==[{'t':'Padaria','c':'Padaria'}] and r[1]==['2025-03 Padaria','2026-11 Padaria','2026-12 Padaria'],r)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
