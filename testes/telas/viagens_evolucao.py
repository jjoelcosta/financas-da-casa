import asyncio,json
from playwright.async_api import async_playwright
from comum import *
F=[]
def ok(n,c,extra=''):
    print(('OK   ' if c else 'FALHA'),n,str(extra)[:420] if (not c or extra) else '')
    if not c:F.append(n)
SNAP="JSON.stringify([calc('2026-12'),saldosLocais('2026-12'),calc('2026-11'),saldosLocais('2026-11')],(k,v)=>typeof v==='function'?undefined:v)"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear()
            hojeM=await p.evaluate("S.mesHoje"); print('   mês de hoje no teste:',hojeM)
            await p.evaluate("saveConfig(f=>Object.assign({},f,{viagens:[{id:'v1',nome:'Férias de dezembro',inicio:'2026-12-10',fim:'2026-12-20',ativa:true}]}))"); await p.wait_for_timeout(300)
            n0=await p.evaluate(SNAP)
            # ---- conta fixa: campo marcador na edição, grava e não muda número nenhum
            await p.evaluate("formConta(rows('contas').find(c=>c.nome==='Internet'&&c.mes==='2026-12'))"); await p.wait_for_timeout(400)
            tem=await p.evaluate("!!document.getElementById('f-marcador')")
            ok(f'{w}: conta fixa tem o campo Marcador',tem)
            await p.evaluate("(()=>{const d=document.querySelector('#dlg details.mais');if(d)d.open=true;const e=document.getElementById('f-marcador');e.value='  férias de DEZEMBRO ';e.dispatchEvent(new Event('input',{bubbles:true}))})()")
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(700)
            c=await p.evaluate("(()=>{const c=rows('contas').find(c=>c.nome==='Internet'&&c.mes==='2026-12');return [c.marcador,c.pago,c.planejado]})()")
            ok(f'{w}: marcador gravado na conta com a grafia da viagem',c[0]=='Férias de dezembro',c)
            # ---- entrada: reembolso com marcador
            await p.evaluate("formEntrada()"); await p.wait_for_timeout(400)
            await p.evaluate("(()=>{const s=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))};s('f-valor','10000');s('f-descricao','Reembolso hotel');s('f-data','2026-12-15');const d=document.querySelector('#dlg details.mais');if(d)d.open=true;s('f-marcador','Férias de dezembro')})()")
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(700)
            e=await p.evaluate("(()=>{const e=rows('entradas').find(e=>e.descricao==='Reembolso hotel');return e?[e.marcador,e.valor,e.mes]:null})()")
            ok(f'{w}: entrada com marcador gravada',e==['Férias de dezembro',100,'2026-12'],e)
            # gasto marcado na viagem
            await p.evaluate("(()=>{const g=rows('gastos').find(g=>g.descricao==='Gasolina'&&g.mes==='2026-12');g.marcador='Férias de dezembro';render(true)})()")
            # ---- resumo da viagem soma gasto + conta − reembolso
            await p.evaluate("abrirViagem('Férias de dezembro')"); await p.wait_for_timeout(600)
            t=(await p.locator('#dlg').inner_text()).replace('\xa0',' ')
            ok(f'{w}: viagem = gasolina 240 + internet 119,90 − reembolso 100 = 259,90','R$ 259,90' in t and '3 lançamentos' in t and 'Internet' in t and 'Reembolso hotel' in t and 'Conta fixa' in t, t[:500])
            ok(f'{w}: resumo tem o botão PDF',await p.locator('#dlg button:has-text("PDF")').count()==1)
            # PDF: troca a impressão por um registro e confere o que iria para o papel
            await p.evaluate("window.__imp=0;window.print=()=>{window.__imp++};0")
            await p.locator('#dlg button:has-text("PDF")').click(); await p.wait_for_timeout(300)
            await p.emulate_media(media='print')
            pr=await p.evaluate("""(()=>{const c=document.querySelector('.impressao');const vis=e=>!!e&&e.getClientRects().length>0;
              return {chamou:window.__imp,classe:document.documentElement.classList.contains('imprime-folha'),copia:!!c&&vis(c),main:vis(document.querySelector('main')),dlg:vis(document.getElementById('dlg')),nav:vis(document.querySelector('nav.tabs')),
                botoes:c?c.querySelectorAll('button').length:-1,texto:c?c.innerText.replace(/\\u00a0/g,' ').slice(0,400):''}})()""")
            ok(f'{w}: PDF da viagem leva só o resumo, sem botões',pr['chamou']==1 and pr['classe'] and pr['copia'] and not pr['main'] and not pr['dlg'] and not pr['nav'] and pr['botoes']==0 and 'Férias de dezembro' in pr['texto'] and 'R$ 259,90' in pr['texto'],pr)
            await p.emulate_media(media='screen')
            await p.evaluate("window.dispatchEvent(new Event('afterprint'))"); await p.wait_for_timeout(200)
            ok(f'{w}: depois de imprimir a tela volta ao normal',await p.evaluate("!document.querySelector('.impressao')&&!document.documentElement.classList.contains('imprime-folha')"))
            # linha abre o formulário certo
            await p.locator('#dlg .row:has-text("Internet")').first.click(); await p.wait_for_timeout(500)
            ok(f'{w}: tocar na conta abre a conta para ver',(await p.inner_text('#dlg-title')).strip()=='Internet' and await p.locator('#dlg .ver-contas').count()==1, await p.inner_text('#dlg-title'))
            await p.evaluate("document.getElementById('dlg').close()")
            # ---- Marcadores: total igual e detalhe pelo resumo
            m=await p.evaluate("marcadores().map(x=>[x.nome,x.total,x.n,x.outros])")
            ok(f'{w}: Marcadores soma os três tipos',['Férias de dezembro',25990,3,2] in m,m)
            # ---- PDF do mês: linha das viagens
            await p.evaluate("location.hash='mes';S.mes='2026-12';render(true)"); await p.wait_for_timeout(500)
            lv=await p.evaluate("(()=>{const e=document.querySelector('.viagens-mes');return e?[e.textContent.replace(/\\u00a0/g,' '),getComputedStyle(e).display]:null})()")
            ok(f'{w}: linha da viagem no PDF do mês (escondida na tela)',bool(lv) and 'Férias de dezembro R$ 359,90 (reembolso de R$ 100,00 nas entradas)' in lv[0] and lv[1]=='none',lv)
            await p.emulate_media(media='print'); d=await p.evaluate("getComputedStyle(document.querySelector('.viagens-mes')).display"); await p.emulate_media(media='screen')
            ok(f'{w}: linha da viagem aparece na impressão',d!='none',d)
            # ---- números do mês: só mudaram pela entrada de R$ 100 (marcador não mexe em nada)
            def nums(sn):
                c,s=sn[0],sn[1]
                return json.dumps([{k:v for k,v in c.items() if isinstance(v,(int,float))},s.get('livre'),s.get('total'),s.get('aPagar'),[l.get('fim') for l in s.get('linhas',[])],
                    {k:v for k,v in sn[2].items() if isinstance(v,(int,float))},sn[3].get('livre')],sort_keys=True)
            n1=json.loads(await p.evaluate(SNAP)); a0=json.loads(n0)
            ok(f'{w}: com a entrada de R$ 100, só as entradas e o saldo mudam em R$ 100',n1[0]['entradas']-a0[0]['entradas']==10000 and n1[1]['livre']-a0[1]['livre']==10000 and n1[0].get('gastos')==a0[0].get('gastos') and n1[0].get('contas')==a0[0].get('contas'),[a0[0].get('entradas'),n1[0].get('entradas'),a0[1].get('livre'),n1[1].get('livre')])
            await p.evaluate("(()=>{const k='entradas:2026';S.store[k]=S.store[k].filter(e=>e.descricao!=='Reembolso hotel');render(true)})()")
            n2=json.loads(await p.evaluate(SNAP))
            ok(f'{w}: sem a entrada de teste, todo número do mês é igual ao de antes (marcador não mexe em conta nenhuma)',nums(n2)==nums(a0),[nums(a0)[:200],nums(n2)[:200]])
            # ---- renomear a viagem leva gasto, conta (e entrada)
            await p.evaluate("(()=>{const k='entradas:2026';S.store[k].push({id:'e-reemb',criado:1,ano:2026,descricao:'Reembolso hotel',tipo:'Extra',valor:100,mes:'2026-12',data:'2026-12-15',quem:'Ana',marcador:'Férias de dezembro'});render(true)})()")
            await p.evaluate("formViagem(viagensCfg()[0])"); await p.wait_for_timeout(400)
            await p.evaluate("(()=>{const e=document.getElementById('f-nome');e.value='Praia 2026';e.dispatchEvent(new Event('input',{bubbles:true}))})()")
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(1200)
            r=await p.evaluate("[rows('gastos').filter(g=>g.marcador==='Praia 2026').length,rows('contas').filter(g=>g.marcador==='Praia 2026').length,rows('entradas').filter(g=>g.marcador==='Praia 2026').length,['gastos','contas','entradas'].reduce((a,c)=>a+rows(c).filter(x=>x.marcador==='Férias de dezembro').length,0),viagensCfg()[0].nome]")
            ok(f'{w}: renomear a viagem regrava gasto, conta e entrada',r==[1,1,1,0,'Praia 2026'],r)
            await p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
            # ---- evolução: o mês de hoje aparece como em andamento
            await p.evaluate("S.mes=S.mesHoje;location.hash='periodos'"); await p.wait_for_timeout(900)
            b=p.locator('main button:has-text("Ano")')
            if await b.count(): await b.first.click(); await p.wait_for_timeout(900)
            await p.evaluate("document.querySelectorAll('main .card.fechado header button, main .card.fechado header').forEach(e=>0)")
            # abre o quadro de contas e o de dízimo
            for tit in ('Contas do dia a dia','Dízimos e ofertas'):
                await p.locator(f'main h2:has-text("{tit}")').first.click(); await p.wait_for_timeout(500)
            t=(await p.inner_text('main')).replace('\xa0',' ')
            i=t.find('Contas do dia a dia'); bloco=t[i:i+900]
            ok(f'{w}: contas mostram o mês de hoje como em andamento','mês em andamento' in bloco and 'até agora' in bloco, bloco[:500])
            bd=(await p.evaluate("(document.querySelector('.card[data-titulo=\"Dízimos e ofertas\"]')||{innerText:''}).innerText")).replace('\xa0',' ')
            ok(f'{w}: dízimos: o total é dos meses fechados (R$ 900,00); dezembro, em andamento, aparece só na tabela',('R$ 900,00' in bd and 'meses fechados' in bd and 'Dezembro 2026 (em andamento)' in bd and 'R$ 1.900,00' not in bd.split('Mês')[0]) if hojeM=='2026-12' else True, bd[:400])
            # detalhe de uma conta
            await p.locator('main button.evo-lin:has-text("Aluguel")').first.click(); await p.wait_for_timeout(500)
            td=(await p.inner_text('#dlg')).replace('\xa0',' ')
            ok(f'{w}: detalhe separa o mês em andamento dos meses fechados','em andamento' in td and 'até agora' in td and 'meses fechados' in td, td[:500])
            await p.evaluate("document.getElementById('dlg').close()")
            for hsh in ('mes','lancamentos','contas','periodos','ajustes'):
                await p.evaluate(f"location.hash='{hsh}'"); await p.wait_for_timeout(600)
                o=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
                ok(f'{w}: {hsh} sem rolagem lateral',o<=0,o)
            ok(f'{w}: sem erro de script',[e for e in errs if 'fonts' not in e]==[],[e for e in errs if 'fonts' not in e][:3])
            await br.close()
    print('FALHAS:',F)
asyncio.run(main())
