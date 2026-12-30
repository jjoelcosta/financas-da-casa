# v95/v96: quadro "Preços que mudaram", evolução do preço por item na janela do produto, comércios em cartões e setas com "Últimos N meses".
# Dados fictícios: patinho a R$ 40 (ago e set) e a R$ 44 e R$ 46 (nov e dez); leite a R$ 5,00 (ago) e R$ 5,50 (nov); contra filé sempre a R$ 50.
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir,APP,aba
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(x)[:600])
    if not c: falhas.append(n)
SEED3="""(()=>{let n=0;const add=(d,data,itens)=>{const k='gastos:'+data.slice(0,4);(S.store[k]=S.store[k]||[]).push({id:'pm'+(n++),criado:1800000000000+n,descricao:d,categoria:'Mercado',forma:'Pix',local:'A',data,mes:data.slice(0,7),ano:+data.slice(0,4),valor:Math.round(itens.reduce((s,x)=>s+x.total,0)*100)/100,quem:'Ana',itens})};
const it=(nome,qtd,un,unit)=>({nome,qtd,un,unit,total:Math.round(qtd*unit*100)/100});
add('Mercado Bom Preço','2026-08-10',[it('Patinho bovino',1,'KG',40),it('Contra file',1,'KG',50),it('Leite integral 1L',2,'UN',5)]);
add('Atacado Central','2026-09-12',[it('Patinho bovino',2,'KG',40)]);
add('Mercado Bom Preço','2026-11-08',[it('Patinho bovino',1,'KG',44),it('Leite integral 1L',2,'UN',5.5)]);
add('Atacado Central','2026-12-15',[it('Patinho bovino',1,'KG',46),it('Contra file',1,'KG',50),it('Banana',2,'KG',6)]);
S.mes='2026-12';S.view='periodos';S.per='mes';location.hash='periodos';render(true)})()"""
TX=lambda s:"(document.querySelector('%s')?.innerText||'').replace(/\\u00a0/g,' ').replace(/\\u00ad/g,'').replace(/\\s+/g,' ')"%s
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w);errs.clear();E=p.evaluate
            await E(SEED3);await p.wait_for_timeout(900);await p.locator('.abas-per [data-aba-bt="produtos"]').click();await p.wait_for_timeout(600)
            # ---- Preços que mudaram
            ok(f'{w}: "Preços que mudaram" fica logo depois de "Gasto por produto" e começa fechado',await E("(()=>{const L=[...document.querySelectorAll('section.card[data-dobra]')].filter(s=>s.getClientRects().length).map(s=>s.dataset.dobra);return L.indexOf('precos')===L.indexOf('produtos')+1&&document.querySelector('[data-dobra=precos]').classList.contains('fechado')})()"))
            await aba(p,'produtos',lista=False);t=await E(TX('[data-dobra=precos]'))
            ok(f'{w}: compara os últimos 3 meses com os 3 anteriores',"out/26 a dez/26 contra jul/26 a set/26" in t,t[:300])
            ok(f'{w}: patinho subiu 12,5% (R$ 40,00 para R$ 45,00) e leite subiu 10% (R$ 5,00 para R$ 5,50)','Patinho Carne bovina · R$ 40,00 → R$ 45,00 o kg ▲ 12,5%' in t and 'R$ 5,00 → R$ 5,50 o L ▲ 10%' in t,t)
            ok(f'{w}: o que não mudou (contra filé) e o que só foi comprado num dos períodos (banana) ficam fora','Contra' not in t and 'Banana' not in t and await p.locator('[data-dobra=precos] .pm-lin').count()==2,t)
            ar=await E("[...document.querySelectorAll('[data-dobra=precos] .pm-lin')].map(b=>(b.getAttribute('aria-label')||'').replace(/\\u00a0/g,' '))")
            ok(f'{w}: cada linha é lida por extenso',ar[0]=='Patinho, Carne bovina: subiu 12,5%, de R$ 40,00 para R$ 45,00 o quilo',ar)
            g=await E("[...document.querySelectorAll('[data-dobra=precos] .pm-lin')].every(b=>{const r=b.getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth+.5})");ok(f'{w}: as linhas cabem na tela, com tamanho de toque',g)
            await p.locator('[data-dobra=precos] .pm-lin').first.click();await p.wait_for_timeout(800);d=await E(TX('#dlg'))
            ok(f'{w}: tocar abre a janela do produto nos 6 meses do quadro',await E("document.querySelector('#dlg').open") and d.startswith('Carne bovina') and 'Compras de jul/26 a dez/26' in d,d[:200])
            ok(f'{w}: no alto, todos os itens juntos (7 kg, R$ 310,00, R$ 44,29 o quilo)',all(x in d for x in ('Todos os 2 itens juntos','Comprado 7 kg','Gasto R$ 310,00','Preço médio R$ 44,29 o quilo')),d[:500])
            ok(f'{w}: por item: patinho 5 kg, R$ 210,00, R$ 42,00; contra filé 2 kg, R$ 100,00, R$ 50,00','Patinho 4 compras 5 kg R$ 210,00 R$ 42,00' in d and 'Contra filé 2 compras 2 kg R$ 100,00 R$ 50,00' in d,d[500:1100])
            ok(f'{w}: o item tocado vem aberto, com a comparação do quadro e a frase da evolução',await E("document.querySelector('#dlg details.pr-item')?.open===true") and 'No quadro: preço médio de out/26 a dez/26 contra jul/26 a set/26, subiu 12,5%' in d and 'Subiu 15% desde a 1ª compra (10/08/26, R$ 40,00 o quilo)' in d and 'mais caro em 15/12/26 (R$ 46,00, Atacado Central)' in d,d[1000:1700])
            ok(f'{w}: cada compra do item com quanto mudou desde a anterior (4,5% e 10%)','15/12/26 Atacado Central 1 kg R$ 46,00 R$ 46,00 ▲ subiu 4,5%' in d and '08/11/26 Mercado Bom Preço 1 kg R$ 44,00 R$ 44,00 ▲ subiu 10%' in d,d[1500:2100])
            ov=await E("(()=>{const x=document.getElementById('dlg');return x.scrollWidth-x.clientWidth})()");ok(f'{w}: a janela do produto cabe na largura',ov<=0,ov)
            await E("document.querySelector('#dlg').close()");await p.wait_for_timeout(200)
            # ---- comércios em cartões
            cs=await E("(()=>{const n=t=>Math.round(parseFloat(t.replace(/[^\\d,]/g,'').replace(',','.'))*100);const s=document.querySelector('[data-dobra=comercios]');return [[...s.querySelectorAll('.com-card .sc-tot')].reduce((a,e)=>a+n(e.textContent),0),n(s.querySelector('header .tot').textContent),s.querySelectorAll('.com-card').length]})()")
            ok(f'{w}: os cartões dos comércios somam o total do quadro',cs[0]==cs[1] and cs[2]>=6,cs)
            g=await E("[...document.querySelectorAll('[data-dobra=comercios] .com-card')].every(b=>{const r=b.getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth+.5})");ok(f'{w}: cartões dos comércios dentro da tela',g)
            await p.locator('[data-dobra=comercios] .com-card',has_text='Atacado Central').first.click();await p.wait_for_timeout(500);c=await E(TX('[data-dobra=comercios]'))
            ok(f'{w}: tocar abre as compras feitas lá no período (15/12, R$ 108,00, 3 itens)','Todos os comércios' in c and 'Atacado Central' in c and '15/12/2026' in c and 'R$ 108,00' in c and '3 itens' in c and 'Mês a mês e produtos' in c,c[:600])
            await p.locator('[data-dobra=comercios] button',has_text='Todos os comércios').click();await p.wait_for_timeout(300);ok(f'{w}: "Todos os comércios" volta aos cartões',await p.locator('[data-dobra=comercios] .com-card').count()>=6)
            # ---- setas com "Últimos N meses"
            await E("S.perCompras=3;render(true)");await p.wait_for_timeout(600)
            ok(f'{w}: "Últimos 3 meses" (out a dez)',' '.join((await p.locator('.per-titulo').inner_text()).split()).startswith('Últimos 3 meses out/26 a dez/26'))
            await p.locator('.bar-per button[aria-label="Período anterior"]').click();await p.wait_for_timeout(600);tt=' '.join((await p.locator('.per-titulo').inner_text()).split())
            ok(f'{w}: a seta volta os mesmos 3 meses (jul a set) e o título deixa de dizer "Últimos"',await E("S.perCompras")=='m3:2026-09' and tt.startswith('3 meses jul/26 a set/26'),[await E("S.perCompras"),tt])
            ok(f'{w}: o gasto por produto acompanha (ago e set: R$ 180,00)','R$ 180,00' in (await E("document.querySelector('[data-dobra=produtos] header .tot').textContent")).replace('\xa0',' '))
            await p.locator('.bar-per button[aria-label="Próximo período"]').click();await p.wait_for_timeout(600)
            ok(f'{w}: a outra seta volta a "Últimos 3 meses"',await E("S.perCompras")=='m3:hoje' and 'Últimos 3 meses' in await p.locator('.per-titulo').inner_text())
            await p.locator('.bar-per button[aria-label="Próximo período"]').click(force=True);await p.wait_for_timeout(500)
            ok(f'{w}: a seta não passa de hoje',await E("S.perCompras")=='m3:hoje' and await E("S.mes")=='2026-12')
            ok(f'{w}: sem rolagem lateral e sem erros',await E("document.documentElement.scrollWidth<=innerWidth") and [e for e in errs if 'fonts' not in e]==[],errs[:3]);await br.close()
    print('FALHAS' if falhas else 'tudo certo',falhas or '')
asyncio.run(main())
