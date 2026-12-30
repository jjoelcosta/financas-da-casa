"""v41: quadro "Gasto por comércio" em Períodos e a tela de um comércio."""
import asyncio
from playwright.async_api import async_playwright
from comum import abrir,APP,aba
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:700])
    if not c:F.append(n)
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
CARD="(()=>{const c=document.querySelector('.card[data-titulo=\"Gasto por comércio\"]');return c?c.innerText.replace(/\\u00a0/g,' '):null})()"
# v95: os comércios aparecem em cartões (como as seções de produtos); a lista .com-lin ficou só para o PDF
LIN="[...document.querySelectorAll('[data-dobra=comercios] .com-card')].map(b=>b.innerText.replace(/\\u00a0/g,' ').replace(/\\u00ad/g,'').replace(/\\n+/g,' | '))"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear()
            await p.evaluate("""(()=>{const k='gastos:2026';let n=0;const add=(d,v,data,ex)=>S.store[k].push(Object.assign({id:'cm'+(n++),criado:1800000000000+n,descricao:d,categoria:'Mercado',forma:'Pix',local:'A',data,mes:data.slice(0,7),ano:2026,valor:v,quem:'Ana'},ex||{}));
              add('Mercearia Caíque',26.2,'2026-12-21',{itens:[{nome:'Arroz 5kg',qtd:1,un:'UN',unit:16.2,total:16.2},{nome:'Leite 1L',qtd:2,un:'UN',unit:5,total:10}]});
              add('CAIQUE LTDA',10,'2026-12-10');add('Caíque',5,'2026-12-03');add('Caíque',8,'2026-11-20');add('',33,'2026-12-05');
              memoSaldos=null;S.mes='2026-12';S.per='mes';location.hash='#periodos';render(true)})();0""")
            await p.wait_for_timeout(1000); await aba(p,'produtos')  # v88/v94: o quadro fica na aba Compras e começa fechado
            t=await p.evaluate(CARD); L=await p.evaluate(LIN)
            ok(f'{w}: Períodos tem o quadro Gasto por comércio',t is not None and len(L)>=8,t)
            esp=await p.evaluate("sum(calc('2026-12').G.filter(g=>g.descricao&&compraEmComercio(g)),g=>cents(g.valor))")
            ok(f'{w}: o total do quadro é a soma das compras com descrição (pagamentos ficam fora)',t and ('R$ %s' % f"{esp/100:,.2f}".replace(',','X').replace('.',',').replace('X','.')) in t,[esp,t[:120] if t else t])
            ok(f'{w}: "Caíque" e "CAIQUE LTDA" já vêm juntos (acento, maiúscula e LTDA não separam)',any('| Caíque | R$ 15,00 | 2 compras | média R$ 7,50 · última 10/12' in x for x in L),L)
            # v97: comércio é onde se compra; pagamento e serviço (dízimo, curso, Uber, cinema) não entram, e o quadro diz quanto ficou de fora
            ok(f'{w}: dízimo, curso, Uber e cinema não aparecem como comércio',not any(n in ' '.join(L) for n in ('Dízimo','Curso','Uber','Cinema')) and all(any('| '+n+' |' in x for x in L) for n in ('Supermercado','Feira','Padaria','Farmácia','Gasolina','Restaurante')),L)
            ok(f'{w}: o quadro diz que os pagamentos ficam no quadro de baixo e quanto somam (4 gastos, R$ 1.333,30)',t and 'não são comércio: ficam no quadro "Pagamentos e serviços", logo abaixo (4 gastos, R$ 1.333,30)' in t,t[:500] if t else t)
            fora=await p.evaluate("""(()=>{const g=(o)=>Object.assign({descricao:'Loja X',valor:10,data:'2026-12-10',mes:'2026-12',forma:'Pix',categoria:'Outros'},o),c=o=>compraEmComercio(g(o));
              return [c({}),c({descricao:''}),c({categoria:'Barbearia',descricao:'Barbearia do João'}),c({nota:{loja:'LOJA X LTDA'},descricao:''}),c({itens:[{nome:'A',qtd:1,total:10}],descricao:''}),
                c({importado:true,forma:'Crédito',cartao:'Nubank'}),c({importado:true}),c({importado:true,forma:'Crédito',descricao:'IOF COMPRA INTERNACIONAL'}),c({descricao:'Pix para João'}),c({descricao:'Pagamento empréstimo'}),
                c({categoria:'Dízimos e ofertas',descricao:'Igreja'}),c({categoria:'Dízimos e ofertas',nota:{loja:'IGREJA'}}),c({categoria:'Combustível'}),c({categoria:'Internet e TV'}),c({categoria:'Escola e material',descricao:'Mensalidade Colégio'}),c({categoria:'Material de construção'}),c({categoria:'Lazer',descricao:'Cinema'})]})()""")
            # 1 Outros digitado com descrição entra; 2 sem descrição não; 3 categoria criada entra; 4 e 5 nota ou itens entram; 6 crédito da fatura entra; 7 Pix do extrato não; 8 IOF não; 9 e 10 descrição de pagamento não;
            # 11 dízimo não; 12 dízimo com nota entra; 13 posto entra; 14 internet não; 15 mensalidade em "Escola e material" não; 16 material de construção entra; 17 lazer não
            ok(f'{w}: regra do comércio, caso a caso',fora==[True,False,True,True,True,True,False,False,False,False,False,True,True,False,False,True,False],fora)
            ci=await p.evaluate("(()=>{const era=S.config;S.config=Object.assign({},S.config,{catItens:{'Mercado':false,'Dízimos e ofertas':true}});const r=[compraEmComercio({descricao:'Mercadinho',categoria:'Mercado'}),compraEmComercio({descricao:'Igreja',categoria:'Dízimos e ofertas'})];S.config=era;return r})()")
            ok(f'{w}: o ajuste "categorias com itens" não muda o que é comércio (Mercado desmarcado continua; dízimo marcado não vira)',ci==[True,False],ci)
            ok(f'{w}: avisa quantos gastos sem descrição ficaram de fora',t and '1 gasto sem descrição ficou de fora (R$ 33,00)' in t,t[:400] if t else t)
            ok(f'{w}: pergunta se "Mercearia Caíque" e "Caíque" são o mesmo lugar, sem juntar sozinho',t and '"Caíque" e "Mercearia Caíque" são o mesmo lugar?' in t and any('| Mercearia Caíque | R$ 26,20 | 1 compra' in x for x in L),[t[:500] if t else t])
            ok(f'{w}: não pergunta sobre nomes genéricos (Padaria, Supermercado)',await p.locator('.com-sug').count()==1)
            geo=await p.evaluate("[...document.querySelectorAll('[data-dobra=comercios] .com-card,.com-sug .btn')].map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
            ov=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
            ok(f'{w}: cartões e botões dentro da tela, com 44 px, sem rolagem lateral',len(geo)>=8 and all(g[0]>=0 and g[1]<=w and g[2]>=44 for g in geo) and ov<=0,[geo[:4],ov])
            ok(f'{w}: o quadro fica na aba Compras de Análises',await p.evaluate("document.querySelector('.abas-per [aria-pressed=true]').dataset.abaBt==='produtos'&&document.querySelector('[data-dobra=comercios]').getClientRects().length>0"))
            # juntar pela sugestão
            await p.locator('.com-sug .btn',has_text='Sim, juntar').click(); await p.wait_for_timeout(700)
            L=await p.evaluate(LIN); cf=await p.evaluate("JSON.stringify(cfg().comercios)")
            ok(f'{w}: Sim, juntar soma os dois nomes e guarda a escolha',any('3 compras' in x and 'R$ 41,20' in x and '2 nomes juntos' in x for x in L) and '"mercearia caique":"caique"' in cf and await p.locator('.com-sug').count()==0,[L[:6],cf])
            ok(f'{w}: os lançamentos não foram alterados',await p.evaluate("rows('gastos').filter(g=>g.descricao==='Mercearia Caíque').length")==1)
            # tela do comércio
            await p.locator('[data-dobra=comercios] .com-card',has_text='41,20').first.click(); await p.wait_for_timeout(600)
            ab=(await p.evaluate(CARD)).replace('\n',' | ')
            ok(f'{w}: tocar no cartão abre as compras feitas lá no período, com total, compras e média',all(x in ab for x in ('Todos os comércios','Caíque','R$ 41,20','Compras | 3','Média | R$ 13,73','21/12/2026','10/12/2026','03/12/2026','Mês a mês e produtos')) and not await p.evaluate("document.querySelector('#dlg').open"),ab[:700])
            await p.locator('[data-dobra=comercios] button',has_text='Mês a mês e produtos').click(); await p.wait_for_timeout(700); t=await p.evaluate(T)
            ok(f'{w}: "Mês a mês e produtos" abre o comércio em todos os meses, com os totais',await p.locator('#dlg .ver-comercio').count()==1 and all(x in t for x in ('GASTO NESTE COMÉRCIO','R$ 49,20','Compras','4','Valor médio por compra','R$ 12,30','Primeira compra','20/11/2026','Última compra','21/12/2026','Nomes juntos')) or all(x in t for x in ('R$ 49,20','Valor médio por compra','R$ 12,30','20/11/2026','21/12/2026','Nomes juntos')),t[:700])
            ok(f'{w}: mostra o mês a mês',all(x in t for x in ('Mês a mês','dez/26','41,20','nov/26','8,00')),t)
            ok(f'{w}: mostra os produtos comprados lá, das compras com itens','Produtos comprados aqui' in t and 'Arroz' in t and 'Leite' in t and 'Só das 1 compra lançadas com itens'.replace('das 1 compra lançadas','da 1 compra lançada') in t or ('Produtos comprados aqui' in t and 'Arroz' in t and 'Leite' in t),t)
            ok(f'{w}: lista as compras, da mais recente para a mais antiga',t.find('21/12/26')<t.find('10/12/26')<t.find('20/11/26') and t.find('21/12/26')>0,t[-900:])
            ov=await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()"); ok(f'{w}: tela do comércio sem rolagem lateral',ov<=0,ov)
            await p.locator('#dlg .fat-item:not(.com-prod)').first.click(); await p.wait_for_timeout(400)
            ok(f'{w}: tocar numa compra abre a compra para ver',await p.locator('#dlg .ver-gasto:not(.ver-comercio)').count()==1 and 'Mercearia Caíque' in await p.evaluate(T))
            await p.evaluate("document.querySelector('#dlg').close();0")
            # separar de novo e responder "são diferentes"
            await p.evaluate("dlgComercio('caique');0"); await p.wait_for_timeout(400)
            await p.locator('#dlg .com-separar').click(); await p.wait_for_timeout(700)
            ok(f'{w}: Separar volta a contar cada nome sozinho',await p.evaluate("JSON.stringify(cfg().comercios.apelidos)")=='{}' and 'R$ 23,00' in await p.evaluate(T))
            await p.evaluate("document.querySelector('#dlg').close();0"); await p.wait_for_timeout(400); await aba(p,'produtos')
            await p.locator('.com-sug .btn',has_text='Não, são diferentes').click(); await p.wait_for_timeout(700)
            ok(f'{w}: "Não, são diferentes" tira a pergunta e ela não volta',await p.locator('.com-sug').count()==0 and await p.evaluate("cfg().comercios.diferentes.length")==1)
            await p.evaluate("render(true);0"); await p.wait_for_timeout(400)
            ok(f'{w}: continua sem perguntar depois de redesenhar',await p.locator('.com-sug').count()==0)
            # juntar à mão
            await p.evaluate("dlgComercio('caique');0"); await p.wait_for_timeout(400)
            await p.select_option('#com-juntar',label='Mercearia Caíque'); await p.locator('#dlg .com-juntar .btn').click(); await p.wait_for_timeout(800); t=await p.evaluate(T)
            ok(f'{w}: juntar à mão pela tela do comércio',await p.evaluate("cfg().comercios.apelidos['mercearia caique']")=='caique' and 'R$ 49,20' in t,t[:300])
            await p.evaluate("document.querySelector('#dlg').close();0")
            # semana e ano também funcionam
            for per in ('ano','semana','trimestre'):
                await p.evaluate(f"S.per='{per}';if('{per}'==='semana')S.semana=segundaDe('2026-12-21');render(true);0"); await p.wait_for_timeout(600)
            ok(f'{w}: o quadro aparece em outros períodos sem erro',await p.evaluate(CARD) is not None)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
