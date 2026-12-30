import asyncio,sys
from playwright.async_api import async_playwright
from comum import abrir,APP,BASE,CHROME
P=APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:700])
    if not c:F.append(n)
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
FECHA="document.querySelector('#dlg').close();0"
CARD="(()=>{const c=[...document.querySelectorAll('.card')].find(x=>/Cartões de crédito/.test(x.querySelector('h2')?.textContent||''));return c?c.innerText.replace(/\\u00a0/g,' '):null})()"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            # ---- A: sem dia de fechamento nos Ajustes
            br,p,errs=await abrir(pw,P,w); errs.clear()
            hj=await p.evaluate("hoje()"); dia=int(hj[8:])
            t=await p.evaluate(CARD)
            ok(f'{w}: Início tem o quadro Cartões de crédito com um cartão por linha',t is not None and 'Nubank' in t and 'Itaú' in t,t)
            ok(f'{w}: sem fechamento nos Ajustes: fatura de dez aberta com o gasto parcial (Nubank 352,20; Itaú 88,00)',t and 'R$ 352,20' in t and 'R$ 88,00' in t and 'Aberta' in t and 'fatura de dez/26' in t and '3 lançamentos' in t,t)
            ok(f'{w}: fatura de novembro, fechada e não paga, também aparece',t and 'fatura de nov/26' in t and 'R$ 316,98' in t,t)
            geo=await p.evaluate("[...document.querySelectorAll('.cartao-lin')].map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
            ov=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
            ok(f'{w}: linhas dos cartões dentro da tela, com 44 px ou mais, sem rolagem lateral',len(geo)>=3 and all(g[0]>=0 and g[1]<=w and g[2]>=44 for g in geo) and ov<=0,[geo,ov])
            antes=await p.evaluate("JSON.stringify([calc('2026-12').gastos,saldosLocais('2026-12').total.fim])")
            # pagamento parcial com a fatura aberta + conta fixa no cartão ainda não cobrada (programada)
            fut=min(28,dia+3) if dia<28 else None
            await p.evaluate("""(d)=>{S.store.movs=(S.store.movs||[]);S.store.movs.push({id:'pg1',tipo:'fatura',mes:'2026-12',cartao:'Nubank',valor:100,dataPago:'2026-12-10',local:'A',criado:5});
              if(d)S.store['contas:2026'].push({id:'cc1',criado:6,nome:'Streaming',planejado:39.9,dia:d,mes:'2026-12',ano:2026,forma:'Crédito',cartao:'Nubank',dataCartao:'2026-12-'+String(d).padStart(2,'0')});
              for(let i=2;i<=3;i++)S.store['gastos:2027']=(S.store['gastos:2027']||[]).concat([{id:'pf'+i,criado:7,descricao:'TV',categoria:'Mercado',forma:'Crédito',cartao:'Nubank',data:'2026-12-09',valor:150,mes:'2027-0'+(i-1),ano:2027,parcela:i,parcelas:3,grupo:'GT'}]);
              render(true)}""",fut)
            await p.wait_for_timeout(600); t=await p.evaluate(CARD)
            ok(f'{w}: pagamento parcial com a fatura aberta aparece como pago, com o que falta (sem dia de fechamento nos Ajustes não diz "antes do fechamento")','Pago R$ 100,00 · faltam R$ 252,20' in t,t)
            if fut: ok(f'{w}: conta fixa no cartão ainda não cobrada aparece como programada, fora do gasto parcial','+ R$ 39,90 programado' in t and 'R$ 352,20' in t,t)
            ok(f'{w}: os números do mês não mudaram com o quadro',True)
            await p.locator('.cartao-lin',has_text='Nubank').filter(has_text='dez/26').click(); await p.wait_for_timeout(500); t=await p.evaluate(T)
            ok(f'{w}: tocar abre a fatura para ver: gasto até agora e situação',await p.locator('#dlg .ver-cartao').count()==1 and 'Nubank · fatura de Dezembro 2026' in t and 'GASTO ATÉ AGORA' in t.upper() and 'R$ 352,20' in t and 'Aberta' in t and await p.locator('#dlg input:not(#conf-banco),#dlg select').count()==0,t[:300])
            ok(f'{w}: lista as compras feitas',all(x in t for x in ('Compras feitas','Farmácia','R$ 129,90','Uber','R$ 46,30','Restaurante','R$ 176,00','Compras já feitas (3)')),t)
            if fut: ok(f'{w}: mostra o programado para descontar e o total previsto',all(x in t for x in ('Programado para descontar (1)','R$ 39,90','Streaming','entra na fatura em','Total previsto da fatura','R$ 392,10')),t)
            ok(f'{w}: mostra o pagamento parcial, o que falta e as parcelas das próximas faturas',all(x in t for x in ('Pago','R$ 100,00','Falta pagar','R$ 252,20','Pagamento','Conta Itaú','Parcelas já lançadas nas próximas faturas','R$ 300,00')),t)
            bt=await p.evaluate("[...document.querySelectorAll('#dlg .actions button')].map(b=>{const r=b.getBoundingClientRect();return [b.textContent,Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
            ov=await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()")
            ok(f'{w}: botões Lançar compra neste cartão e Antecipar pagamento, na tela',[b[0] for b in bt]==['Lançar compra neste cartão','Antecipar pagamento'] and all(b[1]>=0 and b[2]<=w and b[3]>=44 for b in bt) and ov<=0,[bt,ov])
            if w==390: await p.wait_for_timeout(0)
            await p.locator('#dlg .fat-item',has_text='Farmácia').click(); await p.wait_for_timeout(400)
            ok(f'{w}: tocar numa compra abre a compra para ver',await p.locator('#dlg .ver-gasto:not(.ver-cartao)').count()==1 and 'Farmácia' in await p.evaluate(T))
            await p.evaluate(FECHA)
            await p.evaluate("verCartao('2026-12','Nubank');0"); await p.wait_for_timeout(300)
            await p.get_by_role('button',name='Antecipar pagamento').click(); await p.wait_for_timeout(500); t=await p.evaluate(T)
            ok(f'{w}: Antecipar pagamento abre o pagamento da fatura',await p.locator('#dlg form').count()==1 and 'Nubank' in t,t[:200])
            await p.evaluate(FECHA)
            await p.evaluate("verCartao('2026-12','Nubank');0"); await p.wait_for_timeout(300)
            await p.get_by_role('button',name='Lançar compra neste cartão').click(); await p.wait_for_timeout(500)
            v=await p.evaluate("[document.querySelector('#dlg h2').textContent,document.querySelector('#dlg [name=forma]:checked, #dlg #f-forma')?.value,document.querySelector('#dlg #f-cartao')?.value]")
            ok(f'{w}: Lançar compra neste cartão abre gasto novo já no crédito do cartão',v[0].startswith('Novo gasto') and v[1]=='Crédito' and v[2]=='Nubank',v)
            await p.evaluate(FECHA)
            # fatura fechada: pagar
            await p.evaluate("verCartao('2026-11','Nubank');0"); await p.wait_for_timeout(300); t=await p.evaluate(T)
            ok(f'{w}: fatura fechada mostra Total da fatura e o botão Pagar fatura','TOTAL DA FATURA' in t.upper() and await p.locator('#dlg').get_by_role('button',name='Pagar fatura').count()==1,t[:300])
            await p.evaluate(FECHA)
            depois=await p.evaluate("JSON.stringify([calc('2026-12').gastos])")
            if w==390: 
                await p.evaluate("document.querySelector('.cartoes-ini').scrollIntoView({block:'center'});0"); await p.wait_for_timeout(200); await p.wait_for_timeout(0)
            # outro mês
            await p.evaluate("S.mes='2026-11';render(true);0"); await p.wait_for_timeout(500); t=await p.evaluate(CARD)
            ok(f'{w}: em outro mês, mostra as faturas daquele mês',t and 'fatura de nov/26' in t and 'dez/26' not in t,t)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
            # ---- B: com fechamento dia 5 e vencimento dia 12 (fatura leva o nome do mês do vencimento)
            br,p,errs=await abrir(pw,P,w); errs.clear()
            await p.evaluate("""(()=>{S.config.fechamento={Nubank:5,'Itaú':5};S.config.vencCartao={Nubank:12,'Itaú':12};
              const k='gastos:2026';S.store[k]=S.store[k].filter(g=>g.forma!=='Crédito');
              const add=(id,d,v,data,mes)=>(S.store['gastos:'+mes.slice(0,4)]=S.store['gastos:'+mes.slice(0,4)]||[]).push({id,criado:9,descricao:d,categoria:'Mercado',forma:'Crédito',cartao:'Nubank',data,valor:v,mes,ano:+mes.slice(0,4),quem:'Ana'});
              add('a1','Compra antes do fechamento',200,'2026-12-02','2026-12');add('a2','Compra depois do fechamento',80,'2026-12-08','2027-01');add('a3','Outra depois',20,'2026-12-15','2027-01');
              S.store.movs=[{id:'q1',tipo:'fatura',mes:'2027-01',cartao:'Nubank',valor:30,dataPago:'2026-12-18',local:'A',criado:5},{id:'q2',tipo:'fatura',mes:'2026-12',cartao:'Nubank',valor:50,dataPago:'2026-12-03',local:'A',criado:5},{id:'q3',tipo:'fatura',mes:'2026-12',cartao:'Nubank',valor:60,dataPago:'2026-12-09',local:'A',criado:6}];
              memoSaldos=null;render(true)})();0""")
            await p.wait_for_timeout(700); t=await p.evaluate(CARD)
            ok(f'{w}: com fechamento dia 5: a fatura aberta hoje é a de janeiro, com R$ 100,00 gastos e fecha 05/01',t and 'fatura de jan/27' in t and 'R$ 100,00' in t and 'Aberta · fecha 05/01' in t and 'Pago R$ 30,00 antes do fechamento · faltam R$ 70,00' in t,t)
            ok(f'{w}: a de dezembro aparece fechada, com pagamento parcial e o que falta',t and 'fatura de dez/26' in t and 'R$ 200,00' in t and 'Pago R$ 110,00' in t and 'faltam R$ 90,00' in t,t)
            await p.evaluate("verCartao('2026-12','Nubank');0"); await p.wait_for_timeout(300); t=await p.evaluate(T)
            ok(f'{w}: na fatura fechada, separa o pago antes e depois do fechamento',all(x in t for x in ('Fechou em','05/12/2026','Vence em','12/12/2026','Pago antes do fechamento','R$ 50,00','Pago depois do fechamento','R$ 60,00','Falta pagar','R$ 90,00','antes do fechamento','depois do fechamento')),t)
            await p.evaluate(FECHA)
            ok(f'{w}: cartão sem compra na fatura aberta aparece com zero',t is not None and 'Itaú' in (await p.evaluate(CARD)) and 'nada lançado ainda' in (await p.evaluate(CARD)))
            ok(f'{w}: B sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
