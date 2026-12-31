import asyncio,sys
from playwright.async_api import async_playwright
from comum import abrir,APP,BASE,CHROME,itens
P=APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:500])
    if not c:F.append(n)
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
VAL="document.getElementById('f-valor').value.replace(/\\u00a0/g,' ')"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,P,w); errs.clear()
            await p.evaluate("""(()=>{const G=rows('gastos'),f=G.find(x=>x.descricao==='Feira'&&x.mes==='2026-12');
              f.itens=[{nome:'Banana',qtd:1.2,un:'KG',unit:7,total:8.4},{nome:'Ovos c/30',qtd:1,un:'UN',unit:23,total:23},{nome:'Tomate',qtd:1,un:'KG',unit:9.9,total:9.9}];
              for(const g of G)delete g.parcelas;
              const k='gastos:2026';for(let i=1;i<=3;i++)S.store[k].push(Object.assign({id:'pz'+i,criado:1800000000000+i,descricao:'Geladeira',categoria:'Mercado',forma:'Crédito',cartao:'Nubank',data:'2026-12-02',quem:'Ana',valor:100,mes:'2026-'+String(11+i>12?11+i-12:11+i).padStart(2,'0'),ano:11+i>12?2027:2026,parcela:i,parcelas:3,grupo:'GZ'},i===1?{itens:[{nome:'Geladeira 400L',qtd:1,un:'UN',unit:300,total:300}]}:{}));
              location.hash='#lancamentos';render(true)})();0""")
            await p.wait_for_timeout(700)
            # 1 tocar no lançamento abre para ver
            await p.locator('.lan-row',has_text='Feira').first.click(); await p.wait_for_timeout(500)
            t=await p.evaluate(T)
            ok(f'{w}: tocar no gasto abre a compra para ver, sem campos de digitar',await p.locator('#dlg[open]').count()==1 and await p.locator('#dlg input, #dlg select, #dlg textarea').count()==0 and 'Feira' in t and 'R$ 84,00' in t and 'VALOR DO GASTO' in t.upper(),t[:200])
            ok(f'{w}: mostra os dados do gasto',all(x in t for x in ('Data','06/12/2026','Categoria','Mercado','Pagamento','Dinheiro','Saiu de','Quem','Bruno')),t[:400])
            ok(f'{w}: mostra os itens que formam o valor, com quantidade e total',all(x in t for x in ('Itens da compra','3 itens · R$ 41,30','Banana','1,2 kg × R$ 7,00','R$ 8,40','Ovos c/30','R$ 23,00','Tomate','R$ 9,90')),t)
            ok(f'{w}: avisa quanto falta para fechar o valor','faltam R$ 42,70 para fechar o valor do gasto' in t,t[-400:])
            bt=await p.evaluate("[...document.querySelectorAll('#dlg .actions button')].map(b=>{const r=b.getBoundingClientRect();return [b.textContent,Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
            ok(f'{w}: botões Editar itens, Lançar de novo, Criar regra e Editar gasto, dentro da tela e com 44 px',[b[0] for b in bt]==['Editar itens','Lançar de novo','Criar regra','Excluir','Editar gasto'] and all(b[1]>=0 and b[2]<=w and b[3]>=44 for b in bt),bt)
            ov=await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()"); ok(f'{w}: tela de ver sem rolagem lateral',ov<=0,ov)
            if w==390: await p.wait_for_timeout(0)
            # 2 Editar gasto
            await p.get_by_role('button',name='Editar gasto').click(); await p.wait_for_timeout(500)
            ok(f'{w}: Editar gasto abre o formulário com os dados, sem abrir o teclado',await p.evaluate("document.querySelector('#dlg h2').textContent")=='Editar gasto' and await p.evaluate(VAL)=='R$ 84,00' and await p.evaluate("document.activeElement.tagName")=='H2' and await p.input_value('#f-descricao')=='Feira')
            ordem=await p.evaluate("(()=>{const y=s=>document.querySelector(s).getBoundingClientRect().top;return [y('#f-valor'),y('#dlg .itens-fld'),y('#dlg .cats')]})()")
            ok(f'{w}: a ordem é valor, categoria e, logo abaixo, os itens',ordem[0]<ordem[2]<ordem[1],ordem)
            ok(f'{w}: itens em linhas prontas para mexer, com o campo de digitar',await p.locator('#dlg .itens-lista .item-cmp').count()==3 and await p.locator('#dlg .it-novo-nome').is_visible())
            # valor guardado diferente da soma: não troca, mostra a diferença e oferece usar a soma
            await itens(p,'alface 3,00'); await p.wait_for_timeout(400)
            t=await p.evaluate(T)
            ok(f'{w}: gasto já lançado com outro valor: o valor fica e o resumo diz quanto falta',await p.evaluate(VAL)=='R$ 84,00' and 'Soma dos itens R$ 44,30: faltam R$ 39,70 para chegar ao valor do gasto (R$ 84,00)' in t and '4 itens · R$ 44,30' in t,t[:600])
            us=p.locator('#dlg .it-usar'); ok(f'{w}: botão para usar a soma como valor',await us.is_visible() and 'R$ 44,30' in (await us.inner_text()).replace('\xa0',' '))
            await us.click(); await p.wait_for_timeout(300); t=await p.evaluate(T)
            ok(f'{w}: usar a soma troca o valor e o resumo fecha',await p.evaluate(VAL)=='R$ 44,30' and 'A soma dos itens é o valor do gasto' in t and not await us.is_visible(),t[:300])
            # item aberto: campos com nome, medida
            await p.locator('#dlg .itens-lista .ic-ab').nth(3).click(); await p.wait_for_timeout(300)
            rot=await p.evaluate("[...document.querySelectorAll('#dlg .item-lin .il-c>span')].map(s=>s.textContent)")
            ok(f'{w}: item aberto tem cada campo com nome',rot==['Nome (como na nota ou como você chama)','Produto, para somar e comparar preços','Quantidade','Medida','Quantas vêm em cada','Preço da unidade','Total (R$)'],rot)
            await p.select_option('#dlg .item-lin .it-uns','KG'); await p.fill('#dlg .item-lin .it-qtd','0,3'); await p.fill('#dlg .item-lin .it-tot','4,00'); await p.wait_for_timeout(300)
            ok(f'{w}: mudar o total de um item muda o valor (que agora acompanha)',await p.evaluate(VAL)=='R$ 45,30',await p.evaluate(VAL))
            cx=await p.evaluate("[...document.querySelectorAll('#dlg .item-lin input, #dlg .item-lin select, #dlg .item-lin button')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
            ok(f'{w}: campos do item dentro da tela',all(c[0]>=0 and c[1]<=w and c[2]>=34 for c in cx),cx)
            if w==390: await p.wait_for_timeout(0)
            await p.locator('#dlg .item-lin .ic-ok').click(); await p.wait_for_timeout(300)
            await p.evaluate("document.querySelector('#dlg').scrollTop=600;0"); await p.wait_for_timeout(200)
            st=await p.evaluate("(()=>{const d=document.getElementById('dlg').getBoundingClientRect(),t=document.querySelector('#dlg .form-top').getBoundingClientRect();return [Math.round(d.top),Math.round(t.top),Math.round(t.bottom)]})()")
            ok(f'{w}: o título e o X ficam à vista ao rolar',st[1]>=st[0]-1 and st[1]<=st[0]+12,st)
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(800)
            g=await p.evaluate("(()=>{const g=rows('gastos').find(x=>x.descricao==='Feira'&&x.mes==='2026-12');return [g.valor,g.itens.length,g.itens[3]]})()")
            ok(f'{w}: salva valor, itens e a medida escolhida',g[0]==45.3 and g[1]==4 and g[2]['un']=='KG' and g[2]['qtd']==0.3 and g[2]['total']==4,g)
            await p.locator('.lan-row',has_text='Feira').first.click(); await p.wait_for_timeout(500); t=await p.evaluate(T)
            ok(f'{w}: ao ver de novo, a soma fecha com o valor','A soma dos itens fecha com o valor do gasto' in t and '4 itens · R$ 45,30' in t and '0,3 kg' in t,t[-400:])
            # 3 Lançar de novo
            await p.get_by_role('button',name='Lançar de novo').click(); await p.wait_for_timeout(500)
            ok(f'{w}: Lançar de novo abre um gasto novo com os mesmos dados e sem itens',(await p.evaluate("document.querySelector('#dlg h2').textContent")).startswith('Novo gasto') and await p.evaluate(VAL)=='R$ 45,30' and await p.input_value('#f-descricao')=='Feira' and await p.locator('#dlg .item-cmp').count()==0)
            await p.evaluate("document.querySelector('#dlg').close();0")
            # 4 gasto sem itens
            await p.locator('.lan-row',has_text='Padaria').first.click(); await p.wait_for_timeout(500); t=await p.evaluate(T)
            ok(f'{w}: gasto sem itens: diz que não tem e oferece adicionar','ainda não tem itens' in t and await p.get_by_role('button',name='Adicionar itens').count()==1,t[-300:])
            await p.get_by_role('button',name='Adicionar itens').click(); await p.wait_for_timeout(500)
            ok(f'{w}: Adicionar itens abre a edição já no campo de digitar',await p.evaluate("document.activeElement.classList.contains('it-novo-nome')"))
            await itens(p,'pão 20; leite 4,50'); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: valor do gasto lançado antes fica; resumo diz quanto falta',await p.evaluate(VAL)=='R$ 37,50' and 'faltam R$ 13,00 para chegar ao valor do gasto (R$ 37,50)' in t,t[:500])
            await p.evaluate("document.querySelector('#dlg').close();0")
            # 5 parcelado
            await p.evaluate("verGasto(rows('gastos').find(x=>x.id==='pz2'));0"); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: parcela: mostra qual é, o total da compra e os itens da 1ª parcela','PARCELA 2 DE 3' in t.upper() and 'compra de R$ 300,00 no total' in t and 'Geladeira 400L' in t and 'guardados na 1ª parcela' in t and 'fecha com o valor da compra' in t and 'Fatura' in t,t)
            await p.get_by_role('button',name='Editar itens').click(); await p.wait_for_timeout(500)
            ok(f'{w}: Editar itens da parcela abre a 1ª parcela',await p.locator('#dlg .item-cmp').count()==1 and await p.evaluate(VAL)=='R$ 100,00')
            await p.evaluate("document.querySelector('#dlg').close();0")
            # 6 outros caminhos abrem para ver; entrada segue abrindo o formulário
            await p.evaluate("abrirRegistro('gastos',rows('gastos').find(x=>x.descricao==='Uber'));0"); await p.wait_for_timeout(300)
            ok(f'{w}: busca e listas abrem o gasto para ver',await p.locator('#dlg .ver-gasto').count()==1 and await p.locator('#dlg form').count()==0)
            await p.evaluate("document.querySelector('#dlg').close();0")
            await p.locator('.lan-row[data-tipo=entradas]').first.click(); await p.wait_for_timeout(400)
            ok(f'{w}: entrada abre para ver, com Editar entrada',await p.locator('#dlg form').count()==0 and await p.locator('#dlg .ver-entradas').count()==1 and 'Editar entrada' in await p.evaluate(T))
            await p.evaluate("document.querySelector('#dlg').close();0")
            # 7 gasto novo
            ng=await p.evaluate("rows('gastos').length")
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(500)
            ok(f'{w}: gasto novo abre com o cursor no valor',await p.evaluate("document.activeElement.id")=='f-valor')
            ordem=await p.evaluate("(()=>{const y=s=>document.querySelector(s).getBoundingClientRect().top;return [y('#f-valor'),y('#dlg .itens-fld'),y('#dlg .cats')]})()")
            ok(f'{w}: gasto novo: valor, categoria e, logo abaixo, os itens',ordem[0]<ordem[2]<ordem[1],ordem)
            alt=await p.evaluate("Math.round(document.querySelector('#dlg .itens-fld').getBoundingClientRect().height)")
            ok(f'{w}: sem itens, o quadro de itens tem só os campos do item novo e os botões da nota (v99)',alt<=(500 if w>=390 else 530),alt)
            ok(f'{w}: os campos do item novo ficam à mostra (item, quantidade, medida, preço e total)',all([await p.locator('#dlg .it-campos '+x).is_visible() for x in ('.it-novo-nome','.it-qtd','.it-uns','.it-pu','.it-tot','.it-campos-add')]))
            # regra atual (v32): o valor acompanha a soma enquanto estiver vazio ou com o número que o próprio app pôs; valor digitado nunca é trocado
            await itens(p,'arroz 12,90'); await p.wait_for_timeout(400)
            ok(f'{w}: valor vazio: o primeiro item já faz o valor ser a soma',await p.evaluate(VAL)=='R$ 12,90',await p.evaluate(VAL))
            await itens(p,'feijão 8; 2 leite 9,00'); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: cada item soma no valor e no total do alto do quadro',await p.evaluate(VAL)=='R$ 29,90' and '3 itens · R$ 29,90' in t and 'A soma dos itens é o valor do gasto' in t,t[:500])
            vis=await p.evaluate("(()=>{const d=document.getElementById('dlg').getBoundingClientRect(),v=document.getElementById('f-valor').getBoundingClientRect(),c=document.querySelector('#dlg .itens-cab').getBoundingClientRect(),a=document.querySelector('#dlg .actions').getBoundingClientRect();return [v.top>=d.top&&v.bottom<=a.top, c.top>=d.top&&c.bottom<=a.top]})()")
            ok(f'{w}: ao digitar itens, o total fica à vista (valor grande ou total do quadro)',vis[0] or vis[1],vis)
            if w==390: await p.wait_for_timeout(0)
            await p.locator('#dlg .itens-lista .it-del').first.click(); await p.wait_for_timeout(300)
            ok(f'{w}: tirar um item diminui o valor',await p.evaluate(VAL)=='R$ 17,00',await p.evaluate(VAL))
            # valor corrigido à mão (desconto) fica até mexer nos itens de novo
            await p.evaluate("(()=>{const v=document.getElementById('f-valor');v.value='1600';v.dispatchEvent(new Event('input',{bubbles:true}));v.dispatchEvent(new Event('change',{bubbles:true}))})();0"); await p.wait_for_timeout(300); t=await p.evaluate(T)
            ok(f'{w}: valor corrigido à mão (desconto): resumo mostra a diferença','R$ 1,00 a mais que o valor do gasto (R$ 16,00). Desconto?' in t,t[:500])
            await itens(p,'sal 2,00'); await p.wait_for_timeout(400); t=await p.evaluate(T)
            us=p.locator('#dlg .it-usar')
            ok(f'{w}: valor digitado à mão não é trocado por item novo; mostra a diferença e o botão de usar a soma',await p.evaluate(VAL)=='R$ 16,00' and 'R$ 3,00 a mais que o valor do gasto' in t and await us.is_visible() and 'R$ 19,00' in (await us.inner_text()).replace('\xa0',' '),[await p.evaluate(VAL),t[:400]])
            await us.click(); await p.wait_for_timeout(300)
            ok(f'{w}: Usar a soma troca o valor',await p.evaluate(VAL)=='R$ 19,00',await p.evaluate(VAL))
            await itens(p,'bala 1,00'); await p.wait_for_timeout(400)
            ok(f'{w}: depois de usar a soma, o valor volta a acompanhar os itens',await p.evaluate(VAL)=='R$ 20,00',await p.evaluate(VAL))
            await p.evaluate("(()=>{const v=document.getElementById('f-valor');v.value='1600';v.dispatchEvent(new Event('input',{bubbles:true}));v.dispatchEvent(new Event('change',{bubbles:true}))})();0"); await p.wait_for_timeout(300)
            lp=p.locator('#dlg .it-limpar'); await lp.click(); await p.wait_for_timeout(200)
            ok(f'{w}: Limpar itens pede um segundo toque',await p.locator('#dlg .item-cmp').count()==4 and 'Confirmar: tirar os 4 itens' in await lp.inner_text())
            await lp.click(); await p.wait_for_timeout(300)
            ok(f'{w}: confirmando, tira os itens e o valor digitado à mão fica',await p.locator('#dlg .item-cmp').count()==0 and await p.evaluate(VAL)=='R$ 16,00',await p.evaluate(VAL))
            # nota lida com o valor digitado: o valor fica; com o valor vazio: passa a ser o total da nota
            await p.locator('#dlg button',has_text='Colar nota').click(); await p.wait_for_timeout(300)
            await p.fill('#dlg .nota-txt','arroz 12,90\nleite 9,00\ncafé 18,10'); await p.locator('#dlg button',has_text='Ler itens').click(); await p.wait_for_timeout(600); t=await p.evaluate(T)
            ok(f'{w}: nota lida com valor já digitado: o valor fica e o resumo mostra a diferença',await p.evaluate(VAL)=='R$ 16,00' and await p.locator('#dlg .item-cmp').count()==3 and 'R$ 24,00 a mais que o valor do gasto' in t,[await p.evaluate(VAL),t[:300]])
            await p.evaluate("(()=>{const v=document.getElementById('f-valor');v.value='';v.dispatchEvent(new Event('input',{bubbles:true}));v.dispatchEvent(new Event('change',{bubbles:true}))})();0"); await p.wait_for_timeout(200)
            await p.locator('#dlg .it-limpar').click(); await p.locator('#dlg .it-limpar').click(); await p.wait_for_timeout(300)
            await p.locator('#dlg button',has_text='Colar nota').click(); await p.wait_for_timeout(300)
            await p.fill('#dlg .nota-txt','arroz 12,90\nleite 9,00\ncafé 18,10'); await p.locator('#dlg button',has_text='Ler itens').click(); await p.wait_for_timeout(600)
            ok(f'{w}: nota lida com o valor vazio: o valor passa a ser o total',await p.evaluate(VAL)=='R$ 40,00' and await p.locator('#dlg .item-cmp').count()==3,await p.evaluate(VAL))
            await p.evaluate("(()=>{const d=document.getElementById('f-descricao');d.value='Mercearia Teste';d.dispatchEvent(new Event('change',{bubbles:true}))})();0")
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(800)
            g=await p.evaluate("(()=>{const g=rows('gastos').find(x=>x.descricao==='Mercearia Teste');return g?[g.valor,g.itens.length]:null})()")
            ok(f'{w}: salva o gasto novo com valor e itens',g==[40,3] and await p.evaluate("rows('gastos').length")==ng+1 and await p.locator('#dlg[open]').count()==0,g)
            ov=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"); ok(f'{w}: página sem rolagem lateral',ov<=0,ov)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
