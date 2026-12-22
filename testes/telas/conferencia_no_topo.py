"""v40: a conferência dos itens aparece junto do valor grande, no topo do formulário do gasto."""
import asyncio
from playwright.async_api import async_playwright
from comum import abrir,APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:600])
    if not c:F.append(n)
VAL="document.getElementById('f-valor').value.replace(/\\u00a0/g,' ')"
TOPO="(()=>{const t=document.querySelector('#dlg .valor-itens');if(!t||t.hidden)return null;const r=t.getBoundingClientRect(),v=document.getElementById('f-valor').getBoundingClientRect(),b=t.querySelector('.vi-bt');return {txt:t.querySelector('.vi-txt').textContent.replace(/\\u00a0/g,' '),cls:t.className,bt:!b.hidden,esq:Math.round(r.left),dir:Math.round(r.right),abaixo:r.top>=v.bottom-1,dist:Math.round(r.top-v.bottom),btH:b.hidden?0:Math.round(b.getBoundingClientRect().height)}})()"
async def digita(p,v):
    await p.evaluate("(v)=>{const e=document.getElementById('f-valor');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}",v); await p.wait_for_timeout(250)
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear()
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(500)
            ok(f'{w}: sem itens, nada aparece junto do valor',await p.evaluate(TOPO) is None)
            await digita(p,'5000'); r=p.locator('#dlg .it-rapido')
            ok(f'{w}: só o valor digitado, ainda sem itens: nada aparece',await p.evaluate(TOPO) is None)
            await r.fill('arroz 12,90'); await r.press('Enter'); await p.wait_for_timeout(400); t=await p.evaluate(TOPO)
            ok(f'{w}: total digitado e um item: o topo diz quanto falta e oferece usar a soma',t and t['txt']=='Itens somam R$ 12,90 · faltam R$ 37,10' and 'dif' in t['cls'] and t['bt'] and await p.evaluate(VAL)=='R$ 50,00',t)
            ok(f'{w}: fica logo abaixo do valor, dentro da tela, com o botão fácil de tocar',t and t['abaixo'] and t['dist']<=12 and t['esq']>=0 and t['dir']<=w and t['btH']>=36,t)
            await r.fill('carne 37,10'); await r.press('Enter'); await p.wait_for_timeout(400); t=await p.evaluate(TOPO)
            ok(f'{w}: quando os itens fecham com o total, o topo confirma em verde e o botão some',t and t['txt']=='✓ Fecha com os 2 itens' and 'ok' in t['cls'] and not t['bt'] and await p.evaluate(VAL)=='R$ 50,00',t)
            await r.fill('sal 2,00'); await r.press('Enter'); await p.wait_for_timeout(400); t=await p.evaluate(TOPO)
            ok(f'{w}: item a mais: o topo diz quanto passou; o valor digitado continua',t and t['txt']=='Itens somam R$ 52,00 · R$ 2,00 a mais (desconto?)' and t['bt'] and await p.evaluate(VAL)=='R$ 50,00',t)
            await p.locator('#dlg .valor-itens .vi-bt').click(); await p.wait_for_timeout(300); t=await p.evaluate(TOPO)
            ok(f'{w}: Usar a soma no topo troca o valor e confirma',await p.evaluate(VAL)=='R$ 52,00' and t and t['txt']=='✓ Fecha com os 3 itens',[await p.evaluate(VAL),t])
            await r.fill('bala 1'); await r.press('Enter'); await p.wait_for_timeout(400); t=await p.evaluate(TOPO)
            ok(f'{w}: depois disso o valor volta a acompanhar os itens',await p.evaluate(VAL)=='R$ 53,00' and t and t['txt']=='✓ Fecha com os 4 itens',[await p.evaluate(VAL),t])
            await digita(p,'6000'); t=await p.evaluate(TOPO)
            ok(f'{w}: mudar o valor à mão atualiza o topo na hora',t and t['txt']=='Itens somam R$ 53,00 · faltam R$ 7,00',t)
            await p.evaluate("document.querySelector('#dlg').close();0")
            # só itens, sem digitar valor
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(400); r=p.locator('#dlg .it-rapido')
            await r.fill('pão 6; leite 4,50'); await r.press('Enter'); await p.wait_for_timeout(400); t=await p.evaluate(TOPO)
            ok(f'{w}: lançando só os itens, o valor soma sozinho e o topo confirma',await p.evaluate(VAL)=='R$ 10,50' and t and t['txt']=='✓ Fecha com os 2 itens' and not t['bt'],[await p.evaluate(VAL),t])
            await p.evaluate("document.querySelector('#dlg').close();0")
            # gasto já lançado com itens e valor diferente; e parcela (sem botão)
            await p.evaluate("""(()=>{const g=rows('gastos').find(x=>x.descricao==='Feira'&&x.mes==='2026-12');g.itens=[{nome:'Banana',qtd:1,un:'KG',unit:8,total:8},{nome:'Ovos',qtd:1,un:'UN',unit:23,total:23}];formGasto(g)})();0"""); await p.wait_for_timeout(500); t=await p.evaluate(TOPO)
            ok(f'{w}: ao editar um gasto com itens que não fecham, o topo já mostra',t and t['txt']=='Itens somam R$ 31,00 · faltam R$ 53,00' and t['bt'],t)
            await p.evaluate("document.querySelector('#dlg').close();0")
            await p.evaluate("""(()=>{const k='gastos:2026';for(let i=1;i<=2;i++)S.store[k].push(Object.assign({id:'pc'+i,criado:9,descricao:'TV',categoria:'Mercado',forma:'Crédito',cartao:'Nubank',data:'2026-12-02',quem:'Ana',valor:100,mes:'2026-12',ano:2026,parcela:i,parcelas:2,grupo:'GTV'},i===1?{itens:[{nome:'TV',qtd:1,un:'UN',unit:150,total:150}]}:{}));formGasto(rows('gastos').find(x=>x.id==='pc1'))})();0"""); await p.wait_for_timeout(500); t=await p.evaluate(TOPO)
            ok(f'{w}: parcela: compara com o total da compra e não oferece trocar o valor da parcela',t and t['txt']=='Itens somam R$ 150,00 · faltam R$ 50,00 para o total da compra' and not t['bt'] and await p.evaluate(VAL)=='R$ 100,00',t)
            await p.evaluate("document.querySelector('#dlg').close();0")
            ov=await p.evaluate("(()=>{formGasto();const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()"); ok(f'{w}: formulário sem rolagem lateral',ov<=0,ov)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
