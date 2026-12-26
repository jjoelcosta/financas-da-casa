"""v42: cada formulário mostra só o que aquele tipo de lançamento precisa."""
import asyncio
from playwright.async_api import async_playwright
from comum import abrir,APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:600])
    if not c:F.append(n)
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
FECHA="document.querySelector('#dlg').close();0"
EST="(()=>{const v=s=>{const e=document.querySelector('#dlg '+s);return !!e&&!e.closest('[hidden]')&&e.getBoundingClientRect().height>0};return {itens:v('.itens-fld'),pedir:v('.pedir-itens'),rot:(document.querySelector('#dlg label[for=f-descricao]')||{}).textContent,ex:document.getElementById('f-descricao').placeholder,cat:document.getElementById('f-categoria').value}})()"
async def cat(p,k):
    await p.evaluate("(k)=>{const c=document.getElementById('f-categoria');c.value=k;c.dispatchEvent(new Event('change'))}",k); await p.wait_for_timeout(250)
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear()
            # ---- gasto novo: a parte de itens depende da categoria
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(500)
            casos=[('Mercado',True,'Onde comprou (opcional)'),('Farmácia',True,'Onde comprou (opcional)'),('Padaria e lanches',True,'Onde comprou (opcional)'),('Pets',True,'Onde comprou (opcional)'),
                   ('Uber e apps de transporte',False,'Trajeto ou motivo (opcional)'),('Combustível',False,'Posto (opcional)'),('Restaurante e delivery',False,'Onde foi (opcional)'),
                   ('Plano de saúde',False,'Médico, clínica ou plano (opcional)'),('Assinaturas e streaming',False,'Qual serviço (opcional)'),('Dízimo',False,'Para quem (opcional)'),
                   ('Impostos e taxas',False,'Qual (opcional)'),('Lazer',False,'O que foi (opcional)'),('Outros',False,'Descrição (opcional)')]
            for k,itens,rot in casos:
                await cat(p,k); e=await p.evaluate(EST)
                ok(f'{w}: {k}: '+('mostra' if itens else 'esconde')+' os itens e a descrição pede "'+rot+'"',e['itens']==itens and e['pedir']==(not itens) and e['rot']==rot,e)
            await cat(p,'Uber e apps de transporte'); t=await p.evaluate(T)
            ok(f'{w}: no Uber não aparece nota fiscal nem campo de item','Colar nota' not in t and 'Ler QR code' not in t and 'Itens da compra' not in t,t[:500])
            ordem=await p.evaluate("(()=>{const y=s=>Math.round((document.querySelector(s).closest('.fld')||document.querySelector(s)).getBoundingClientRect().top);return [y('#f-valor'),y('#dlg .cats'),y('#dlg .pedir-itens'),y('#f-forma')]})()")
            ok(f'{w}: a ordem é valor, categoria, forma de pagamento e depois os itens (ou o botão)',ordem[0]<ordem[1]<ordem[3]<ordem[2],ordem)
            # trocar de categoria não move a categoria debaixo do dedo
            y1=await p.evaluate("Math.round(document.querySelector('#dlg .cats').getBoundingClientRect().top)"); await cat(p,'Mercado')
            y2=await p.evaluate("Math.round(document.querySelector('#dlg .cats').getBoundingClientRect().top)")
            ok(f'{w}: escolher a categoria não desloca os botões de categoria',y1==y2,[y1,y2])
            # itens digitados não somem ao trocar de categoria
            r=p.locator('#dlg .it-rapido'); await r.fill('arroz 12,90'); await r.press('Enter'); await p.wait_for_timeout(300)
            await cat(p,'Uber e apps de transporte'); e=await p.evaluate(EST)
            ok(f'{w}: com item já lançado, trocar para Uber não esconde os itens',e['itens'] and not e['pedir'],e)
            await p.evaluate(FECHA)
            # botão "Detalhar os itens" numa categoria que não pede
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(400); await cat(p,'Restaurante e delivery')
            bt=p.locator('#dlg .pedir-itens'); g=await bt.bounding_box()
            ok(f'{w}: o botão de detalhar itens está na tela e tem 44 px',g and g['x']>=0 and g['x']+g['width']<=w and g['height']>=44,g)
            await bt.click(); await p.wait_for_timeout(400); e=await p.evaluate(EST)
            ok(f'{w}: Detalhar os itens abre a parte de itens com o cursor no campo, sem mudar a categoria',e['itens'] and not e['pedir'] and e['cat']=='Restaurante e delivery' and await p.evaluate("document.activeElement.classList.contains('it-rapido')"),e)
            await r.fill('pizza 60; refri 9'); await r.press('Enter'); await p.wait_for_timeout(300)
            await p.fill('#f-descricao','Pizzaria Teste'); await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            g=await p.evaluate("(()=>{const g=rows('gastos').find(x=>x.descricao==='Pizzaria Teste');return g?[g.valor,g.categoria,(g.itens||[]).length,'pedirItens' in g,'itens' in g&&!Array.isArray(g.itens)]:null})()")
            ok(f'{w}: salva o gasto com os itens e sem campo estranho no registro',g==[69,'Restaurante e delivery',2,False,False],g)
            # gasto de serviço: salva limpo
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(400); await cat(p,'Uber e apps de transporte')
            await p.evaluate("(()=>{const v=document.getElementById('f-valor');v.value='2350';v.dispatchEvent(new Event('input',{bubbles:true}));v.dispatchEvent(new Event('change',{bubbles:true}))})();0")
            await p.fill('#f-descricao','Corrida teste'); await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            g=await p.evaluate("(()=>{const g=rows('gastos').find(x=>x.descricao==='Corrida teste');return g?[g.valor,g.categoria,'itens' in g,'pedirItens' in g]:null})()")
            ok(f'{w}: Uber salva só o valor e os dados, sem itens',g==[23.5,'Uber e apps de transporte',False,False],g)
            # ver e editar
            await p.evaluate("verGasto(rows('gastos').find(x=>x.descricao==='Corrida teste'));0"); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: ao ver um Uber, não há seção de itens nem botão de adicionar itens','Itens da compra' not in t and 'Adicionar itens' not in t and 'Editar gasto' in t,t)
            await p.get_by_role('button',name='Editar gasto').click(); await p.wait_for_timeout(400); e=await p.evaluate(EST)
            ok(f'{w}: ao editar o Uber, os itens continuam guardados atrás do botão',not e['itens'] and e['pedir'] and e['rot']=='Trajeto ou motivo (opcional)',e)
            await p.evaluate(FECHA)
            await p.evaluate("verGasto(rows('gastos').find(x=>x.descricao==='Pizzaria Teste'));0"); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: gasto de restaurante que tem itens mostra os itens ao ver','Itens da compra' in t and 'pizza' in t.lower() and 'Editar itens' in t,t[:500])
            await p.get_by_role('button',name='Editar gasto').click(); await p.wait_for_timeout(400); e=await p.evaluate(EST)
            ok(f'{w}: e ao editar, os itens aparecem (porque existem)',e['itens'] and not e['pedir'],e)
            await p.evaluate(FECHA)
            await p.evaluate("verGasto(rows('gastos').find(x=>x.descricao==='Farmácia'&&x.mes==='2026-12'));0"); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: farmácia sem itens ainda oferece adicionar itens','ainda não tem itens' in t and 'Adicionar itens' in t,t[-300:])
            await p.evaluate(FECHA)
            # regra automática troca a categoria e o formulário acompanha
            await p.evaluate("(()=>{S.config.regrasCat=[{t:'uber',c:'Uber e apps de transporte'}]})();formGasto();0"); await p.wait_for_timeout(400); await cat(p,'Mercado')
            await p.evaluate("(()=>{mexeu=0})();0")
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(400)
            await p.fill('#f-descricao','Uber para casa'); await p.locator('#f-descricao').blur(); await p.wait_for_timeout(400); e=await p.evaluate(EST)
            ok(f'{w}: a regra automática muda a categoria e o formulário esconde os itens',e['cat']=='Uber e apps de transporte' and not e['itens'] and e['pedir'] and e['rot']=='Trajeto ou motivo (opcional)' and await p.input_value('#f-descricao')=='Uber para casa',e)
            await p.evaluate(FECHA)
            # ---- Ajustes: escolher as categorias
            await p.evaluate("location.hash='#ajustes';0"); await p.wait_for_timeout(900)
            await p.locator('.card[data-titulo="Categorias com itens da compra"] .dobra-bt').click(); await p.wait_for_timeout(300)
            pr=await p.evaluate("[...document.querySelectorAll('.cat-itens .chip-btn[aria-pressed=true]')].map(b=>b.textContent)")
            ok(f'{w}: Ajustes mostra as categorias que pedem itens','Mercado' in pr and 'Farmácia' in pr and 'Uber e apps de transporte' not in pr and 'Combustível' not in pr,pr)
            gg=await p.evaluate("[...document.querySelectorAll('.cat-itens .chip-btn')].map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
            ov=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
            ok(f'{w}: os botões das categorias cabem na tela',all(g[0]>=0 and g[1]<=w and g[2]>=36 for g in gg) and ov<=0,[gg[:3],ov])
            await p.locator('.cat-itens .chip-btn',has_text='Combustível').click(); await p.wait_for_timeout(500)
            await p.locator('.cat-itens .chip-btn',has_text='Presentes').click(); await p.wait_for_timeout(500)
            cf=await p.evaluate("JSON.stringify(cfg().catItens)")
            ok(f'{w}: marcar Combustível e desmarcar Presentes fica guardado',cf=='{"Combustível":true,"Presentes":false}',cf)
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(400); await cat(p,'Combustível'); e1=await p.evaluate(EST); await cat(p,'Presentes'); e2=await p.evaluate(EST)
            ok(f'{w}: o formulário passa a seguir a escolha',e1['itens'] and not e2['itens'],[e1,e2]); await p.evaluate(FECHA)
            await p.locator('.cat-itens .chip-btn',has_text='Combustível').click(); await p.wait_for_timeout(500)
            ok(f'{w}: desfazer a escolha volta ao padrão sem guardar sobra',await p.evaluate("JSON.stringify(cfg().catItens)")=='{"Presentes":false}')
            await p.get_by_role('button',name='Voltar ao padrão').click(); await p.wait_for_timeout(500)
            ok(f'{w}: Voltar ao padrão limpa as escolhas',await p.evaluate("JSON.stringify(cfg().catItens)")=='{}')
            # ---- entrada: a descrição muda com o tipo
            await p.evaluate("location.hash='#mes';0"); await p.wait_for_timeout(500)
            await p.evaluate("formEntrada();0"); await p.wait_for_timeout(400)
            rot=lambda: p.evaluate("[(document.querySelector('#dlg label[for=f-descricao]')||{}).textContent,document.getElementById('f-descricao').placeholder]")
            a=await rot(); await p.select_option('#f-tipo','Rendimentos'); await p.wait_for_timeout(200); b=await rot(); await p.select_option('#f-tipo','Extra'); await p.wait_for_timeout(200); c2=await rot(); await p.select_option('#f-tipo','Auxílio-alimentação'); await p.wait_for_timeout(200); d=await rot()
            ok(f'{w}: entrada: a descrição pede o que faz sentido para cada tipo',a[0]=='De onde vem (opcional)' and 'empresa' in a[1] and b[0]=='De onde vem (opcional)' and 'CDB' in b[1] and c2[0]=='O que foi (opcional)' and d[0]=='Qual benefício (opcional)',[a,b,c2,d])
            await p.evaluate(FECHA)
            # ---- reserva: rótulo do local conforme o movimento; meta só se existir
            await p.evaluate("formReserva();0"); await p.wait_for_timeout(400)
            l1=await p.evaluate("document.querySelector('#dlg label[for=f-local]').textContent"); await p.select_option('#f-mov','resgate'); await p.wait_for_timeout(200)
            l2=await p.evaluate("document.querySelector('#dlg label[for=f-local]').textContent")
            ok(f'{w}: reserva: o local diz "de onde saiu" no aporte e "para onde voltou" no resgate',l1=='De onde saiu o dinheiro' and l2=='Para onde o dinheiro voltou',[l1,l2])
            ok(f'{w}: reserva: com meta cadastrada, o campo da meta aparece',await p.locator('#f-metaId').is_visible())
            await p.evaluate(FECHA)
            await p.evaluate("(()=>{S.store.metas=[]})();formReserva();0"); await p.wait_for_timeout(400)
            ok(f'{w}: reserva: sem meta cadastrada, o campo da meta não aparece',not await p.locator('#f-metaId').is_visible())
            await p.evaluate(FECHA)
            # ---- conta fixa nova: o dia muda no cartão e some no desconto em folha
            await p.evaluate("formConta();0"); await p.wait_for_timeout(400)
            ops=await p.evaluate("[...document.getElementById('f-forma').options].map(o=>o.value)")
            d1=await p.evaluate("document.querySelector('#dlg label[for=f-dia]').textContent"); await p.select_option('#f-forma','Crédito'); await p.wait_for_timeout(200)
            d2=await p.evaluate("document.querySelector('#dlg label[for=f-dia]').textContent")
            ok(f'{w}: conta fixa: no cartão, o dia vira "Dia da cobrança no cartão"',d1=='Dia do vencimento' and d2=='Dia da cobrança no cartão',[d1,d2])
            folha=[o for o in ops if 'folha' in o.lower()]
            if folha:
                await p.select_option('#f-forma',folha[0]); await p.wait_for_timeout(200)
                ok(f'{w}: conta fixa: com desconto em folha, o dia do vencimento some',not await p.locator('#f-dia').is_visible())
            await p.evaluate(FECHA)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
