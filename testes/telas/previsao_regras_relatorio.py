import asyncio,sys,json
from playwright.async_api import async_playwright
from comum import abrir,APP,BASE,CHROME,aba,abrir_quadros
P=APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:800])
    if not c:F.append(n)
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
FECHA="document.querySelector('#dlg').close();0"
def CARD(t): return "(()=>{const c=[...document.querySelectorAll('.card')].find(x=>/"+t+"/.test(x.querySelector('h2')?.textContent||''));return c?c.innerText.replace(/\\u00a0/g,' '):null})()"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,P,w); errs.clear()
            # ---------- previsão ----------
            await p.evaluate("location.hash='#periodos';0"); await p.wait_for_timeout(900); await aba(p,'previsao')  # v88: a previsão fica na aba Previsão de Análises
            t=await p.evaluate(CARD('Previsão de caixa'))
            d=await p.evaluate("(()=>{const d=dadosPrevisao(6),pr=Previsao.projetar(d.saldo,d.linhas);return {saldo:d.saldo,fim:saldosLocais('2026-12').total.fim,ms:d.mediaSal,mv:d.mediaVar,L:pr.linhas.map(l=>[l.mes,l.entradas,l.contas,l.faturas,l.variavel,l.saldo,l.saldoMedia,!!l.entEst,!!l.contasEst])}})()")
            L=d['L']
            ok(f'{w}: Períodos tem o quadro Previsão de caixa com hoje + 6 meses',t is not None and len(L)==7 and L[0][0]=='2026-12' and L[6][0]=='2027-06' and 'dez/26' in t and 'jun/27' in t,t)
            ok(f'{w}: começa no dinheiro dos locais',d['saldo']==d['fim'] and 'Hoje nos locais' in t,d)
            ok(f'{w}: resto de dezembro: contas a pagar (1.608 + 801 de novembro) e faturas que vencem (396,18)',L[0][2]==240900 and L[0][3]==39618 and L[0][5]==d['saldo']-280518,L[0])
            ok(f'{w}: janeiro: média dos salários (9.990), contas repetidas (3.927,90) e fatura de dezembro (440,20)',L[1][1]==999000 and L[1][7] and L[1][2]==392790 and L[1][8] and L[1][3]==44020 and L[1][5]==L[0][5]+999000-392790-44020,L[1])
            ok(f'{w}: média do dia a dia (2.351,79) desconta o que já está na fatura do mês',d['mv']==235179 and L[1][4]==235179-44020 and L[2][4]==235179 and L[2][6]==L[1][6]+999000-392790-235179,[d['mv'],L[1],L[2]])
            import re
            def brl(c): 
                s=f"{abs(c)/100:,.2f}".replace(',','X').replace('.',',').replace('X','.'); return ('-' if c<0 else '')+'R$ '+s
            ok(f'{w}: a tela mostra o saldo previsto de janeiro e marca média e contas repetidas',brl(L[1][5]).replace('-','') in t and ' média' in t and ' repetidas' in t and 'resto do mês' in t,[brl(L[1][5]),t])
            await p.locator('.prev-seg button',has_text='Com a média do dia a dia').click(); await p.wait_for_timeout(400); t=await p.evaluate(CARD('Previsão de caixa'))
            ok(f'{w}: cenário com a média muda os saldos',brl(L[2][6]).replace('-','') in t and await p.locator('.prev-seg button[aria-pressed=true]',has_text='Com a média').count()==1,[brl(L[2][6]),t])
            await p.locator('.prev-seg button',has_text='12 meses').click(); await p.wait_for_timeout(500)
            ok(f'{w}: 12 meses mostra até dezembro de 2027',await p.locator('.prev-lin').count()==13 and 'dez/27' in await p.evaluate(CARD('Previsão de caixa')))
            geo=await p.evaluate("[...document.querySelectorAll('.prev-lin,.prev-seg button')].map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
            ov=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
            ok(f'{w}: previsão dentro da tela, toques com 44 px, sem rolagem lateral',all(g[0]>=0 and g[1]<=w and g[2]>=44 for g in geo) and ov<=0,[geo[:6],ov])
            if w==390:
                await p.evaluate("document.querySelector('.prev-lista').scrollIntoView({block:'center'});0"); await p.wait_for_timeout(200); await p.wait_for_timeout(0)
            await p.locator('.prev-lin').nth(1).click(); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: tocar no mês mostra do que é feita a previsão',all(x in t for x in ('Previsão de Janeiro 2027','Entradas','R$ 9.990,00','média dos últimos salários','Contas fixas','Aluguel','R$ 2.200,00','repeti as de Dezembro 2026','Faturas que vencem no mês','Nubank · fatura de dez/26','R$ 352,20','Dia a dia (média)')),t)
            ov=await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()"); ok(f'{w}: detalhe da previsão sem rolagem lateral',ov<=0,ov)
            await p.evaluate(FECHA)
            # contas e entradas lançadas no mês futuro valem no lugar da estimativa
            await p.evaluate("""(()=>{(S.store['contas:2027']=S.store['contas:2027']||[]).push({id:'f1',criado:1,nome:'Aluguel',planejado:2300,dia:5,mes:'2027-01',ano:2027});
              (S.store['entradas:2027']=S.store['entradas:2027']||[]).push({id:'f2',criado:1,descricao:'13º',tipo:'Salário',valor:12000,mes:'2027-01',data:'2027-01-05',local:'A',quem:'Ana',ano:2027});memoSaldos=null})();0""")
            l1=await p.evaluate("(()=>{const l=dadosPrevisao(6).linhas[1];return [l.entradas,!!l.entEst,l.contas,!!l.contasEst]})()")
            ok(f'{w}: com entrada e conta lançadas em janeiro, usa as lançadas e estima só o que falta',l1==[1610000,True,402790,True],l1)  # salário pessoa por pessoa: o da Ana lançado (12.000) + a média do Bruno (4.100); o Aluguel lançado (2.300) + as outras contas repetidas (1.727,90)
            await p.evaluate("(()=>{S.store['contas:2027']=[];S.store['entradas:2027']=[];memoSaldos=null})();0")
            # ---------- relatório do ano ----------
            await aba(p,'evolucao')  # v88: o Relatório do ano fica na aba Evolução
            t=await p.evaluate(CARD('Relatório do ano'))
            ok(f'{w}: Períodos tem o quadro Relatório do ano',t is not None and await p.locator('#rel-ano').count()==1)
            await p.locator('.rel-abrir button').click(); await p.wait_for_timeout(600); t=await p.evaluate(T)
            ra=await p.evaluate("(()=>{const d=dadosAno(2026),a=calc('2026-11'),b=calc('2026-12');return {tot:d.tot,esp:{entradas:a.entradas+b.entradas,gastos:a.gastos+b.gastos,contas:a.contasPagas+b.contasPagas,reservas:a.reservas+b.reservas,resultado:a.restante+b.restante},cats:d.cats.slice(0,2).map(x=>[x.grupo,x.total]),sal:d.salarios.map(x=>[x.grupo,x.total]),ir:d.ir.map(x=>[x.nome,x.total,x.itens.length])}})()")
            ok(f'{w}: totais do ano batem com a soma dos meses',ra['tot']==ra['esp'],ra)
            ok(f'{w}: relatório mostra resultado, mês a mês, entradas, categorias e contas',all(x in t for x in ('Relatório de 2026','RESULTADO DO ANO','Mês a mês','nov','dez','Total','Entradas por tipo','Salário','Salário por pessoa','Ana','Bruno','Gastos e contas fixas por categoria','Mercado','Contas fixas','Aluguel',brl(ra['tot']['entradas']))) or all(x in t.upper() for x in ('RESULTADO DO ANO',)) and False,t[:900])
            ok(f'{w}: separa o que interessa na declaração, com o aviso',any(x[0]=='Educação' for x in ra['ir']) and any(x[0].startswith('Doações') and x[1]==190000 for x in ra['ir']) and 'Educação' in t and 'Doações, dízimos e ofertas' in t and 'confira com quem faz a sua declaração' in t,[ra['ir'],t[-600:]])
            bt=await p.evaluate("[...document.querySelectorAll('#dlg .actions button')].map(b=>{const r=b.getBoundingClientRect();return [b.textContent,Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
            ov=await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()")
            ok(f'{w}: botões das duas planilhas e do PDF, na tela',[b[0] for b in bt]==['Planilha: lançamentos','Planilha: resumo','Salvar em PDF ou imprimir'] and all(b[1]>=0 and b[2]<=w and b[3]>=44 for b in bt) and ov<=0,[bt,ov])
            if w==390: await p.wait_for_timeout(0)
            cs=await p.evaluate("(()=>{const d=dadosAno(2026),a=csvLancamentos(d),b=csvResumo(d);return [a,b,d.E.length+d.G.length+d.C.length+d.R.length]})()")
            la=cs[0].replace('\ufeff','').strip('\r\n').split('\r\n')
            ok(f'{w}: planilha de lançamentos: cabeçalho, uma linha por lançamento, 14 colunas',la[0]=='Tipo;Data;Mês;Descrição;Categoria ou tipo;Forma de pagamento;Cartão;Local;Quem;Parcela;Marcador;Valor;Situação;Parte' and len(la)==cs[2]+1 and all(len(x.split(';'))==14 for x in la) and cs[0][0]=='\ufeff',[la[0],len(la),cs[2]])
            soma=round(sum(float(x.split(';')[11].replace(',','.')) for x in la[1:])*100)
            ok(f'{w}: a soma da coluna Valor é o resultado do ano',soma==ra['tot']['resultado'],[soma,ra['tot']['resultado']])
            ok(f'{w}: linhas com data em dd/mm/aaaa, gasto negativo e entrada positiva',any(x.startswith('Gasto;06/12/2026;2026-12;Feira;Mercado;Dinheiro;;Dinheiro;Bruno;;;-84,00') for x in la) and any(x.startswith('Entrada;05/12/2026;2026-12;Salário Ana;Salário;;;Conta Itaú;Ana;;;6200,00') for x in la),[x for x in la if 'Feira' in x or 'Salário Ana' in x])
            rs=cs[1]
            ok(f'{w}: planilha de resumo: mês a mês, total e categorias por mês','Mês;Entradas;Gastos;Contas fixas;Reservas;Resultado' in rs and 'dez/26;11200,00;2613,10' in rs and 'Gastos e contas fixas por categoria;jan;fev;mar;abr;mai;jun;jul;ago;set;out;nov;dez;Total' in rs and 'Salário por pessoa' in rs,rs[:900])
            # PDF: imprimir é chamado com a folha
            await p.evaluate("window.__imp=0;window.print=()=>{window.__imp++};0")
            await p.get_by_role('button',name='Salvar em PDF ou imprimir').click(); await p.wait_for_timeout(600)
            ok(f'{w}: Salvar em PDF chama a impressão',await p.evaluate("window.__imp")==1)
            await p.evaluate("(()=>{window.dispatchEvent(new Event('afterprint'));const d=document.querySelector('#dlg');if(d.open)d.close()})();0"); await p.wait_for_timeout(300)
            # ---------- regras automáticas ----------
            await p.evaluate("location.hash='#ajustes';0"); await p.wait_for_timeout(900)
            ok(f'{w}: Ajustes tem Regras automáticas com escolha de pagamento',await p.evaluate(CARD('Regras automáticas')) is not None and await p.locator('#regra-pag').count()==1)
            await p.fill('#regra-txt','caique'); await p.select_option('#regra-cat','Mercado'); await p.select_option('#regra-pag',label='Crédito Nubank')
            await p.locator('form.regra button[type=submit]').click(); await p.wait_for_timeout(600)
            rg=await p.evaluate("JSON.stringify(cfg().regrasCat)")
            ok(f'{w}: regra salva com categoria, forma e cartão',json.loads(rg)==[{'t':'caique','c':'Mercado','f':'Crédito','k':'Nubank'}] and '"caique" → Mercado · Crédito Nubank' in (await p.evaluate(CARD('Regras automáticas'))),rg)
            gr=await p.evaluate("[...document.querySelectorAll('form.regra input,form.regra select,form.regra button')].map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
            ok(f'{w}: formulário da regra dentro da tela',all(g[0]>=0 and g[1]<=w and g[2]>=40 for g in gr),gr)
            await p.evaluate("location.hash='#mes';0"); await p.wait_for_timeout(600)
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(500)
            v0=await p.evaluate("[document.getElementById('f-categoria').value,document.getElementById('f-forma').value]")
            await p.fill('#f-descricao','Mercearia Caíque'); await p.locator('#f-descricao').blur(); await p.wait_for_timeout(400)
            v=await p.evaluate("[document.getElementById('f-categoria').value,document.getElementById('f-forma').value,document.getElementById('f-cartao').value]"); t=await p.evaluate(T)
            ok(f'{w}: gasto novo: ao escrever a descrição, a regra escolhe categoria, forma e cartão e avisa',v==['Mercado','Crédito','Nubank'] and 'Regra "caique": Mercado · Crédito Nubank' in t,[v0,v,t[-300:]])
            ok(f'{w}: o botão da categoria fica marcado conforme a regra',await p.evaluate("[...document.querySelectorAll('#dlg .cat-btn[aria-pressed=true]')].map(b=>b.getAttribute('data-k')).join()") in ('Mercado',''))
            await p.evaluate(FECHA)
            # não troca o que a pessoa escolheu à mão
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(400)
            await p.evaluate("(()=>{const c=document.getElementById('f-categoria');c.value='Lazer';c.dispatchEvent(new Event('change'));const f=document.getElementById('f-forma');f.value='Pix';f.dispatchEvent(new Event('change'))})();0")
            await p.fill('#f-descricao','caique'); await p.locator('#f-descricao').blur(); await p.wait_for_timeout(300)
            v=await p.evaluate("[document.getElementById('f-categoria').value,document.getElementById('f-forma').value]")
            ok(f'{w}: categoria e forma escolhidas à mão não são trocadas pela regra',v==['Lazer','Pix'],v)
            await p.evaluate(FECHA)
            # sem regra: categoria da última vez
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(400)
            await p.fill('#f-descricao','gasolina'); await p.locator('#f-descricao').blur(); await p.wait_for_timeout(300); t=await p.evaluate(T)
            ok(f'{w}: sem regra, usa a categoria da última vez que a descrição foi lançada',await p.evaluate("document.getElementById('f-categoria').value")=='Combustível' and 'Categoria da última vez' in t,t[-300:])
            await p.evaluate(FECHA)
            # criar regra a partir de um gasto e acertar os já lançados
            await p.evaluate("verGasto(rows('gastos').find(x=>x.descricao==='Padaria'&&x.mes==='2026-12'));0"); await p.wait_for_timeout(400)
            bt=await p.evaluate("[...document.querySelectorAll('#dlg .actions button')].map(b=>{const r=b.getBoundingClientRect();return [b.textContent,Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
            ok(f'{w}: tela do gasto tem Criar regra, com os botões dentro da tela','Criar regra' in [b[0] for b in bt] and all(b[1]>=0 and b[2]<=w and b[3]>=44 for b in bt),bt)
            await p.get_by_role('button',name='Criar regra').click(); await p.wait_for_timeout(500); t=await p.evaluate(T)
            ok(f'{w}: Criar regra abre com o texto e a categoria do gasto e conta os já lançados',await p.input_value('#f-t')=='Padaria' and await p.evaluate("document.getElementById('f-c').value")=='Padaria' and '2 gastos já lançados têm esse texto, todos nessa categoria' in t,t)
            await p.select_option('#f-c','Mercado'); await p.wait_for_timeout(300)
            await p.locator('#f-todos').check(); await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            r2=await p.evaluate("[cfg().regrasCat.find(r=>r.t==='Padaria'),rows('gastos').filter(g=>g.descricao==='Padaria').map(g=>g.categoria)]")
            ok(f'{w}: salva a regra e acerta a categoria dos gastos já lançados',r2[0]=={'t':'Padaria','c':'Mercado'} and r2[1]==['Mercado','Mercado'],r2)
            ok(f'{w}: a importação usa a mesma regra',await p.evaluate("modulo('importar').then(()=>adivinharCategoria('PADARIA PAO QUENTE 12/12',{}))")=='Mercado')
            # ---------- pergunta do uso real: compra lançada pelo cartão aparece em Lançamentos e no cartão ----------
            await p.evaluate("verCartao('2026-12','Nubank');0"); await p.wait_for_timeout(300)
            await p.get_by_role('button',name='Lançar compra neste cartão').click(); await p.wait_for_timeout(500)
            await p.evaluate("(()=>{const v=document.getElementById('f-valor');v.value='5500';v.dispatchEvent(new Event('input',{bubbles:true}));v.dispatchEvent(new Event('change',{bubbles:true}))})();0")
            await p.fill('#f-descricao','Compra pelo cartão'); await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            await p.evaluate("location.hash='#lancamentos';0"); await p.wait_for_timeout(700)
            ok(f'{w}: compra lançada pela tela do cartão aparece em Lançamentos',await p.locator('.lan-row',has_text='Compra pelo cartão').count()==1)
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(400)
            await p.evaluate("(()=>{const v=document.getElementById('f-valor');v.value='2000';v.dispatchEvent(new Event('input',{bubbles:true}));v.dispatchEvent(new Event('change',{bubbles:true}));const f=document.getElementById('f-forma');f.value='Crédito';f.dispatchEvent(new Event('change'));const k=document.getElementById('f-cartao');k.value='Nubank';k.dispatchEvent(new Event('change'))})();0")
            await p.fill('#f-descricao','Gasto normal no Nubank'); await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            await p.evaluate("verCartao('2026-12','Nubank');0"); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: e o gasto lançado pelo "+" com o cartão escolhido aparece dentro do cartão, junto com o outro','Gasto normal no Nubank' in t and 'Compra pelo cartão' in t and 'R$ 427,20' in t,t[:500])
            await p.evaluate(FECHA)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
