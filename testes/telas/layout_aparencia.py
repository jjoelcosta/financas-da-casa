import asyncio,json
from playwright.async_api import async_playwright
from comum import abrir,APP,BASE,CHROME,abrir_quadros
P=APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:700])
    if not c:F.append(n)
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
def CARD(t): return "(()=>{const c=[...document.querySelectorAll('.card')].find(x=>/"+t+"/.test(x.getAttribute('data-titulo')||x.querySelector('h2')?.textContent||''));return c?[c.innerText.replace(/\\u00a0/g,' '),c.classList.contains('fechado')]:null})()"
NUM="JSON.stringify(['2026-11','2026-12'].map(m=>{const c=calc(m),s=saldosLocais(m);return [c.entradas,c.gastos,c.contasPagas,c.restante,s.total.fim,s.livre]}))"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,P,w); errs.clear()
            await p.evaluate("(()=>{S.config.limiteCartao={Nubank:2000,'Itaú':1500};S.config.orcamentos={Mercado:700};const g=rows('gastos').filter(x=>x.mes==='2026-12');g[0].marcador='Festa';g[1].marcador='Festa';memoSaldos=null;render(true)})();0"); await p.wait_for_timeout(500)
            # 1 Início curto
            for t,fech in (('Para onde foi o dinheiro',True),('Gastos por categoria',True),('Metas',True),('Cartões de crédito',False)):
                c=await p.evaluate(CARD(t)); ok(f'{w}: Início: "{t}" '+('recolhido' if fech else 'aberto')+' por padrão',c is not None and c[1]==fech,c)
            c=await p.evaluate(CARD('Gastos por categoria')); ok(f'{w}: recolhido, "Gastos por categoria" ainda mostra o total (v104: gastos 2.613,10 + contas pagas 2.319,90)','R$ 4.933,00' in c[0],c)
            await p.locator('.card[data-titulo="Gastos por categoria"] .dobra-bt').click(); await p.wait_for_timeout(300)
            c=await p.evaluate(CARD('Gastos por categoria')); ok(f'{w}: um toque abre e mostra as categorias',not c[1] and 'Mercado' in c[0] and 'Maior categoria' in c[0],c)
            await p.evaluate("render(true);0"); await p.wait_for_timeout(300)
            ok(f'{w}: o aparelho lembra que ficou aberto',(await p.evaluate(CARD('Gastos por categoria')))[1]==False)
            pos=await p.evaluate("(()=>{const y=t=>{const c=[...document.querySelectorAll('.card,.hero,.kpis')].find(x=>t.test(x.getAttribute('data-titulo')||x.getAttribute('aria-label')||x.className));return c?Math.round(c.getBoundingClientRect().top+scrollY):-1};return [Math.round(document.querySelector('.hero').getBoundingClientRect().top+scrollY),y(/Precisa de atenção|Próximos a vencer|Contas a pagar/),y(/Cartões de crédito/),y(/Para onde foi/)]})()")
            ok(f'{w}: ordem: saldo, o que vence, cartões e depois o resto',0<=pos[0]<pos[1]<pos[2]<pos[3],pos)
            # 2 limite junto do cartão
            c=await p.evaluate(CARD('Cartões de crédito'))
            ok(f'{w}: limite de cada cartão aparece dentro de Cartões de crédito',all(x in c[0] for x in ('Limite Nubank','R$ 1.330,82 livre','Usado R$ 669,18 de R$ 2.000,00','Limite Itaú','R$ 1.332,80 livre')),c)
            ok(f'{w}: o quadro separado "Limite dos cartões" some',await p.evaluate(CARD('Limite dos cartões')) is None)
            ok(f'{w}: uma barra por cartão, mesmo com duas faturas',await p.locator('.cartao-lim').count()==2 and await p.locator('.cartao-lin').count()==4)
            await p.evaluate("(()=>{S.config.limiteCartao={Nubank:2000,'':900};memoSaldos=null;render(true)})();0"); await p.wait_for_timeout(300)
            ok(f'{w}: limite que não cabe ali (crédito sem cartão, sem compras) mantém o quadro antigo',await p.evaluate(CARD('Limite dos cartões')) is not None)
            await p.evaluate("(()=>{S.config.limiteCartao={Nubank:2000,'Itaú':1500};memoSaldos=null;render(true)})();0"); await p.wait_for_timeout(300)
            # 7 orçamento
            bn=await p.evaluate("(()=>{const b=document.querySelector('.banner.orc');return b?b.innerText.replace(/\\u00a0/g,' '):null})()")
            ok(f'{w}: aviso de orçamento diz a porcentagem e quanto resta',bn and 'Mercado: 99% do limite (R$ 696,40 de R$ 700,00)' in bn and 'restam R$ 3,60' in bn,bn)
            await p.locator('.orc-lin').first.click(); await p.wait_for_timeout(400)
            ok(f'{w}: tocar no aviso abre a categoria',await p.locator('#dlg[open]').count()==1 and 'Mercado' in await p.evaluate(T))
            await p.evaluate("document.querySelector('#dlg').close();0")
            ov=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"); ok(f'{w}: Início sem rolagem lateral',ov<=0,ov)
            # 4 filtros
            await p.evaluate("location.hash='#lancamentos';0"); await p.wait_for_timeout(700)
            await p.locator('.lan-fil-bt').click(); await p.wait_for_timeout(200)
            bts=await p.evaluate("[...document.querySelectorAll('.filtro-sel .filtro-bt')].map(b=>b.innerText.trim())")
            ok(f'{w}: filtros de gasto têm Cartões e Marcadores',any('Cartões' in b for b in bts) and any('Marcadores' in b for b in bts),bts)
            await p.locator('.filtro-bt',has_text='Cartões').click(); await p.wait_for_timeout(200)
            await p.locator('.filtro-ops:not([hidden]) .chip-btn',has_text='Nubank').click(); await p.wait_for_timeout(300)
            vis=await p.evaluate("[...document.querySelectorAll('.lan-row')].filter(r=>!r.hidden).map(r=>r.querySelector('.lan-t').textContent)")
            inf=(await p.inner_text('.filtro-info')).replace('\xa0',' ')
            ok(f'{w}: filtrar por cartão mostra só as compras dele, com o total',sorted(vis)==['Farmácia','Restaurante','Uber'] and '3 lançamentos' in inf and 'saídas R$ 352,20' in inf,[vis,inf])
            await p.locator('.filtro-bt',has_text='Cartões').click(); await p.locator('.filtro-ops:not([hidden]) .chip-btn',has_text='Todos').click(); await p.wait_for_timeout(200)
            await p.locator('.filtro-bt',has_text='Marcadores').click(); await p.wait_for_timeout(200)
            await p.locator('.filtro-ops:not([hidden]) .chip-btn',has_text='Festa').click(); await p.wait_for_timeout(300)
            vis=await p.evaluate("[...document.querySelectorAll('.lan-row')].filter(r=>!r.hidden).length"); inf=(await p.inner_text('.lan-marc-tot')).replace('\xa0',' ')
            ok(f'{w}: filtrar por marcador mostra só os marcados',vis==2 and '2 lançamentos' in inf,[vis,inf])
            await p.get_by_role('button',name='Ver todos os lançamentos').click(); await p.wait_for_timeout(400)  # com marcador escolhido, o botão de limpar tem este nome
            ok(f'{w}: Limpar filtros volta tudo',await p.evaluate("[...document.querySelectorAll('.lan-row')].filter(r=>!r.hidden).length")>10 and await p.evaluate("S.filtro.cartao+S.filtro.marcador")=='')
            ov=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"); ok(f'{w}: Lançamentos sem rolagem lateral',ov<=0,ov)
            # 3 e 5 Períodos
            await p.evaluate("location.hash='#periodos';0"); await p.wait_for_timeout(900)
            # v88/v94: os atalhos viraram as abas de Análises (uma fileira que rola); o Relatório do ano tem uma linha de atalho na aba Compras
            at=await p.evaluate("[...document.querySelectorAll('.abas-per .pill')].map(b=>{b.scrollIntoView({inline:'nearest',block:'nearest'});const r=b.getBoundingClientRect();return [b.textContent,Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
            ok(f'{w}: Análises tem abas para as partes, cada uma alcançável dentro da tela','Previsão' in [a[0] for a in at] and 'Compras' in [a[0] for a in at] and len(at)>=3 and all(a[1]>=0 and a[2]<=w and a[3]>=40 for a in at),at)
            await p.locator('.abas-per [data-aba-bt="produtos"]').click(); await p.wait_for_timeout(500); await p.locator('.la-bt').click(); await p.wait_for_timeout(2000)
            y=await p.evaluate("(()=>{const c=[...document.querySelectorAll('.card')].find(x=>/Relatório do ano/.test(x.querySelector('h2')?.textContent||''));return Math.round(c.getBoundingClientRect().top)})()")
            ok(f'{w}: o atalho leva até o Relatório do ano (fica à vista)',0<=y<700,y)
            await p.evaluate("(()=>{const o=JSON.parse(localStorage.getItem(DOBRAS)||'{}');o.previsao=false;localStorage.setItem(DOBRAS,JSON.stringify(o));render(true)})();0"); await p.wait_for_timeout(500)
            await p.locator('.abas-per [data-aba-bt="previsao"]').click(); await p.wait_for_timeout(600)
            fe=(await p.evaluate(CARD('Previsão de caixa')))[1]; await abrir_quadros(p)
            ok(f'{w}: na aba Previsão, o quadro recolhido abre com um toque',fe==True and (await p.evaluate(CARD('Previsão de caixa')))[1]==False,fe)
            g=await p.evaluate("(()=>{const g=document.querySelector('.prev-graf');if(!g)return null;const r=g.getBoundingClientRect();return [g.getAttribute('aria-label').replace(/\\u00a0/g,' '),g.querySelectorAll('circle').length,Math.round(r.left),Math.round(r.right),Math.round(r.height),g.querySelector('.pg-eixo').innerText]})()")
            ok(f'{w}: previsão tem gráfico com um ponto por mês e descrição para leitor de tela',g and g[1]==8 and 'Saldo previsto de hoje a jun/27' in g[0] and 'o menor é' in g[0] and g[2]>=0 and g[3]<=w and g[4]>=100 and 'hoje' in g[5] and 'jun/27' in g[5],g)
            await p.locator('.prev-seg button',has_text='12 meses').click(); await p.wait_for_timeout(400)
            ok(f'{w}: o gráfico acompanha 12 meses',await p.locator('.prev-graf circle').count()==14)
            ov=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"); ok(f'{w}: Períodos sem rolagem lateral',ov<=0,ov)
            # 6 aparência
            await p.evaluate("location.hash='#ajustes';0"); await p.wait_for_timeout(900)
            ok(f'{w}: Ajustes tem Aparência com tema e cor',await p.locator('.ap-tema button').count()==3 and await p.locator('.ap-cor').count()==7)  # v72: Grafite claro e Azul profundo
            cl=await p.evaluate("[getComputedStyle(document.body).backgroundColor,getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()]")
            await p.locator('.ap-tema button',has_text='Escuro').click(); await p.wait_for_timeout(400)
            es=await p.evaluate("[getComputedStyle(document.body).backgroundColor,getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),document.documentElement.getAttribute('data-theme'),localStorage.getItem('fin.tema'),getComputedStyle(document.querySelector('.card')).backgroundColor,getComputedStyle(document.querySelector('.card')).color]")
            ok(f'{w}: Escuro troca o fundo e o texto e fica guardado',cl[0]=='rgb(244, 245, 249)' and es[0]=='rgb(15, 18, 32)' and es[2]=='dark' and es[3]=='escuro' and es[4]=='rgb(24, 28, 46)' and es[5]=='rgb(236, 238, 251)',[cl,es])
            await p.locator('.ap-cor',has_text='Verde').click(); await p.wait_for_timeout(400)
            vd=await p.evaluate("[getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),document.documentElement.getAttribute('data-cor'),document.querySelector('meta[name=theme-color]').content,localStorage.getItem('fin.cor')]")
            ok(f'{w}: Verde troca a cor principal (no escuro, a versão clara do verde)',vd==['#4fd1a5','verde','#0f6e52','verde'],vd)
            await p.locator('.ap-tema button',has_text='Claro').click(); await p.wait_for_timeout(400)
            vc=await p.evaluate("[getComputedStyle(document.body).backgroundColor,getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()]")
            ok(f'{w}: Claro com verde',vc==['rgb(244, 245, 249)','#0f6e52'],vc)
            await p.evaluate("location.hash='#mes';0"); await p.wait_for_timeout(600)
            ok(f'{w}: o topo do Início usa a cor escolhida',await p.evaluate("getComputedStyle(document.querySelector('.hero')).backgroundColor")=='rgb(15, 110, 82)')
            if w==390: await p.wait_for_timeout(0)
            await p.evaluate("(()=>{localStorage.setItem('fin.tema','auto');localStorage.setItem('fin.cor','azul');aplicarAparencia()})();0")
            ok(f'{w}: Automático e Azul voltam ao padrão',await p.evaluate("[document.documentElement.getAttribute('data-theme'),document.documentElement.getAttribute('data-cor')]")==[None,None])
            gr=await p.evaluate("location.hash='#ajustes';0"); await p.wait_for_timeout(700)
            gr=await p.evaluate("[...document.querySelectorAll('form.regra input,form.regra select,form.regra button,.ap-cor,.ap-tema button')].map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(r.width),Math.round(r.height)]})")
            ok(f'{w}: campos da regra e da aparência com largura boa e dentro da tela',all(g[0]>=0 and g[1]<=w and g[2]>=60 and g[3]>=40 for g in gr),gr)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
        # automático segue o aparelho
        br=await pw.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
        ctx=await br.new_context(viewport={'width':390,'height':844},service_workers='block',color_scheme='dark'); p=await ctx.new_page()
        async def rc(route): await route.fulfill(body='window.FINANCAS_CONFIG={}',content_type='application/javascript')
        await p.route('**/config.js',rc)
        async def ab(route): await route.abort()
        await p.route('https://**',ab)
        await p.goto('file://'+P+'/index.html'); await p.wait_for_timeout(1500)
        ok('aparelho em modo escuro: o Automático abre escuro',await p.evaluate("getComputedStyle(document.body).backgroundColor")=='rgb(15, 18, 32)')
        await p.emulate_media(media='print'); 
        ok('no PDF as cores são sempre as claras',await p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--surface').trim()")=='#fff')
        await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
