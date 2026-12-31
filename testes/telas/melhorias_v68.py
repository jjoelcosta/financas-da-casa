"""(na 67 o primeiro lançamento ficava a 637 px do topo em 390 px, com a faixa de demonstração; aqui, a 501)
v68: melhorias de layout (Lançamentos compacto, menu + com uma linha de fatura, busca de categoria, ordem do formulário,
Contas com botão Pagar, "Mais análises", ícones) e etiqueta de parcela só em compra parcelada. Nenhuma função some."""
import asyncio
from playwright.async_api import async_playwright
from comum import abrir,APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:600])
    if not c:F.append(n)
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
SEM_LATERAL="(()=>{const d=document.documentElement;return d.scrollWidth-d.clientWidth})()"
async def ver(p,v):
    await p.evaluate("(v)=>{const d=document.querySelector('#dlg');if(d.open)d.close();S.view=v;render(true);scrollTo(0,0)}",v); await p.wait_for_timeout(600)
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            for tema in ('light','dark'):
                br,p,errs=await abrir(pw,APP,w); errs.clear(); r=f'{w}/{tema}'
                await p.evaluate("(t)=>document.documentElement.setAttribute('data-theme',t)",tema)
                # --- defeito: nada de "undefined" nas telas; compra à vista sem etiqueta de parcela, parcelada com ela
                await p.evaluate("(()=>{const g=rows('gastos').find(x=>x.descricao==='Farmácia'&&x.mes==='2026-12');g.descricao='Geladeira';g.parcelas=10;g.parcela=3;g.grupo='gz';g.data='2026-10-09';render(true)})()")
                tx=''
                for v in ('mes','lancamentos','contas','periodos'):
                    await ver(p,v); tx+=await p.evaluate("document.querySelector('#app').innerText")
                ok(f'{r}: nenhuma tela escreve undefined, null ou NaN',not any(k in tx for k in ('undefined','NaN','[object')) and ' null' not in tx,[k for k in ('undefined','NaN','[object',' null') if k in tx])
                await ver(p,'lancamentos')
                ch=await p.evaluate("[...document.querySelectorAll('.lan-row')].map(e=>[e.querySelector('.lan-t').innerText,[...e.querySelectorAll('.chip')].map(c=>c.innerText)])")
                gel=[c for c in ch if c[0]=='Geladeira']; ok(f'{r}: compra parcelada mostra 3/10 e compra à vista não mostra parcela',bool(gel) and '3/10' in gel[0][1] and not any('/1'==x[-2:] for c in ch for x in c[1]),ch[:6])
                # --- 1. Lançamentos compacto
                m=await p.evaluate("(()=>{const r=[...document.querySelectorAll('.lan-row')].filter(e=>e.getClientRects().length),top=r[0].getBoundingClientRect().top,alt=r.map(e=>e.getBoundingClientRect().height);return {top:Math.round(top),max:Math.round(Math.max(...alt)),n:r.filter(e=>e.getBoundingClientRect().bottom<=innerHeight-90).length,add:!!document.querySelector('.lancs .lan-add'),rap:!!document.querySelector('.lancs .rapidos'),pe:[...document.querySelectorAll('.lancs .card-pe button')].length,fil:[...document.querySelectorAll('.lan-filtros>*')].map(e=>Math.round(e.getBoundingClientRect().top))}})()")
                ok(f'{r}: primeiro lançamento aparece mais alto e cabem mais na tela',m['top']<=(510 if w==390 else 580) and m['n']>=2,m)
                ok(f'{r}: os botões de lançar saem daqui; "Lançar de novo", busca, marcadores e importar continuam',not m['add'] and m['rap'] and m['pe']>=2,m)
                if w==390: ok(f'{r}: "Filtrar gastos" e "Marcadores" na mesma linha',len(m['fil'])==2 and abs(m['fil'][0]-m['fil'][1])<=4,m['fil'])
                await p.locator('.lan-fil-bt').click(); await p.wait_for_timeout(200)
                ok(f'{r}: os filtros de gasto continuam abrindo (categoria, pessoa, forma, cartão)',await p.locator('.lan-fil .lan-filtro select').is_visible() and await p.locator('.lan-fil .filtro-bt').count()>=2 and await p.evaluate(SEM_LATERAL)<=0)
                # v69: o detalhe do lançamento não corta o local nem a pessoa (até duas linhas)
                dt=await p.evaluate("[...document.querySelectorAll('.lan-row .lan-d')].filter(e=>e.getClientRects().length).map(e=>[e.innerText,e.scrollWidth>e.clientWidth+1,Math.round(e.getBoundingClientRect().height)])")
                # v74 (pedido do dono, para ficar como no desenho): o detalhe ocupa uma linha; o que não cabe termina em reticências e aparece inteiro ao tocar no lançamento
                ok(f'{r}: o detalhe ocupa uma linha e o texto inteiro continua no lançamento (local e pessoa)',len(dt)>=10 and max(x[2] for x in dt)<=20 and any('Conta Itaú' in x[0] for x in dt) and any('Bruno' in x[0] for x in dt),dt[:4])
                # v69: sem "undefined" no detalhe do marcador nem na busca em todos os meses (gasto à vista com parcelas:1)
                await p.evaluate("abrirMarcadores('Passeio');0"); await p.wait_for_timeout(600); tm=await p.evaluate(T)
                await p.evaluate("(()=>{document.querySelector('#dlg').close();abrirBusca()})()"); await p.wait_for_timeout(700)  # a busca é um módulo carregado na hora
                await p.evaluate("(()=>{const q=document.getElementById('busca-q');q.value='Cinema';q.dispatchEvent(new Event('input'))})()"); await p.wait_for_timeout(900); tb=await p.evaluate(T)
                ok(f'{r}: marcador e busca em todos os meses sem "undefined"','Cinema' in tm and 'Cinema' in tb and 'undefined' not in tm+tb,[tm[-200:],tb[-200:]])
                await p.evaluate("document.querySelector('#dlg').close()")
                # --- 3. menu +: uma linha de fatura que abre a escolha; todas as funções do menu continuam
                await ver(p,'mes'); await p.locator('nav button[aria-label^=Novo]').click(); await p.wait_for_timeout(500)
                ops=await p.evaluate("[...document.querySelectorAll('#dlg .menu-op')].map(e=>e.innerText.trim())")
                ok(f'{r}: menu + tem todas as funções e uma linha só de fatura',all(any(k in o for o in ops) for k in ('Gasto','Entrada','Conta fixa','Reserva','Transferir','Antecipar','Calendário','Importar','Buscar')) and sum('Pagar fatura' in o for o in ops)==1,ops)
                await p.locator('#dlg .menu-op',has_text='Pagar fatura').click(); await p.wait_for_timeout(400)
                fs=await p.evaluate("[...document.querySelectorAll('#dlg .menu-faturas .menu-op')].map(e=>{const r=e.getBoundingClientRect();return [e.innerText.replace(/\\s+/g,' '),r.left>=0&&r.right<=innerWidth,Math.round(r.height)]})")
                ok(f'{r}: a escolha lista as 4 faturas com o valor, dentro da tela',len(fs)==4 and all(x[1] and x[2]>=44 and 'R$' in x[0] for x in fs),fs)
                await p.locator('#dlg .menu-faturas .menu-op').first.click(); await p.wait_for_timeout(600)
                ok(f'{r}: tocar numa fatura abre o pagamento dela','fatura' in (await p.evaluate(T)).lower() and await p.locator('#dlg #f-valor').count()==1)
                await p.evaluate("document.querySelector('#dlg').close()"); await p.locator('nav button[aria-label^=Novo]').click(); await p.wait_for_timeout(400); await p.locator('#dlg .menu-op',has_text='Pagar fatura').click(); await p.wait_for_timeout(300)
                await p.get_by_role('button',name='‹ Voltar').click(); await p.wait_for_timeout(300); ok(f'{r}: Voltar retorna ao menu',await p.locator('#dlg .menu-op',has_text='Conta fixa').count()==1)
                # --- 4 e 5. formulário: ordem dos campos e busca de categoria
                await p.evaluate("document.querySelector('#dlg').close();formGasto();0"); await p.wait_for_timeout(600)
                o=await p.evaluate("(()=>{const y=s=>{const e=document.querySelector('#dlg '+s);return e&&e.getClientRects().length?Math.round(e.getBoundingClientRect().top+document.querySelector('#dlg').scrollTop):null};return {valor:y('#f-valor'),cat:y('.cats'),forma:y('#f-forma')||y('.seg-form'),local:y('[id^=f-local]'),itens:y('.it-novo-nome'),nOp:document.querySelectorAll('#f-categoria option').length,nCfg:cfg().categorias.length,grupos:[...document.querySelectorAll('#f-categoria optgroup')].map(g=>g.label)}})()")
                ok(f'{r}: ordem: valor, categoria, forma, local e só depois os itens',o['valor']<o['cat']<o['forma']<o['local']<o['itens'],o)
                ok(f'{r}: a lista completa continua com todas as categorias (nunca usadas no fim)',o['nOp']==o['nCfg'] and o['grupos'][-1]=='Ainda não usadas',[o['nOp'],o['nCfg'],o['grupos']])
                await p.locator('#dlg .cat-outra').click(); await p.wait_for_timeout(200)  # v72: a busca fica atrás de "Outra…"
                b=p.locator('#dlg .cats-busca'); await b.fill('otic'); await p.wait_for_timeout(200)
                ac=await p.evaluate("[...document.querySelectorAll('#dlg .cats-achados button')].map(e=>{const r=e.getBoundingClientRect();return [e.innerText,r.left>=0&&r.right<=innerWidth,Math.round(r.height)]})")
                ok(f'{r}: buscar "otic" acha Ótica (sem acento), em botão de 40 px ou mais',len(ac)>=1 and ac[0][0]=='Ótica' and all(x[1] and x[2]>=40 for x in ac),ac)
                await p.locator('#dlg .cats-achados button').first.click(); await p.wait_for_timeout(300)
                ok(f'{r}: um toque escolhe a categoria e limpa a busca',await p.evaluate("document.getElementById('f-categoria').value")=='Ótica' and await b.input_value()=='' and await p.locator('#dlg .cats-achados').is_hidden())
                await p.locator('#dlg .cat-outra').click(); await p.wait_for_timeout(200)
                await b.fill('zzzz'); await p.wait_for_timeout(150); ok(f'{r}: busca sem resultado avisa','Nenhuma categoria' in await p.locator('#dlg .cats-achados').inner_text())
                await b.fill(''); await p.locator('#f-valor').fill('1250'); await p.locator('#f-descricao').fill('Ótica Teste'); n0=await p.evaluate("rows('gastos').length")
                await p.evaluate("(()=>{const b=[...document.querySelectorAll('#dlg button[type=submit]')].filter(e=>e.getClientRects().length);b[b.length-1].click()})()"); await p.wait_for_timeout(1000)
                g=await p.evaluate("(()=>{const g=rows('gastos').find(x=>x.descricao==='Ótica Teste');return g?[g.valor,g.categoria,'parcela' in g]:null})()")
                ok(f'{r}: o gasto salva com a categoria da busca',await p.evaluate("rows('gastos').length")==n0+1 and g and g[0]==12.5 and g[1]=='Ótica',g)
                # --- 6 e 7. Contas: nome sem vermelho, botão Pagar em todas as não pagas, círculo verde nas pagas
                await ver(p,'contas')
                c=await p.evaluate("(()=>{const L=[...document.querySelectorAll('.tarefa')].filter(e=>e.querySelector('.tf-t'));const cor=e=>getComputedStyle(e).color;const ink=getComputedStyle(document.body).color;return L.map(e=>{const bt=e.querySelector('.tf-pagar'),chk=e.querySelector('.tf-chk:not(.tf-chk-fora) input'),r=bt&&bt.getBoundingClientRect();return {t:e.querySelector('.tf-t').innerText,venc:e.classList.contains('vencida'),feita:e.classList.contains('feita'),nomeNormal:cor(e.querySelector('.tf-t'))===ink,pagar:!!bt,btOk:!bt||(r.right<=innerWidth&&r.height>=40),check:!!chk&&chk.checked,chipV:!!e.querySelector('.chip.vencida')}})})()")
                venc=[x for x in c if x['venc']]; pagas=[x for x in c if x['feita']]; nao=[x for x in c if not x['feita']]
                ok(f'{r}: conta vencida: nome em cor normal e etiqueta vermelha',len(venc)>=2 and all(x['nomeNormal'] and x['chipV'] for x in venc),venc)
                ok(f'{r}: toda conta não paga tem o botão Pagar dentro da tela',len(nao)>=3 and all(x['pagar'] and x['btOk'] for x in nao),nao)
                ok(f'{r}: conta paga mostra o círculo verde marcado, sem botão Pagar',len(pagas)>=2 and all(x['check'] and not x['pagar'] for x in pagas),pagas)
                # v69: uma parada de Tab por conta não paga (o botão); a caixa escondida fica fora do foco e do leitor de tela
                fo=await p.evaluate("(()=>{const L=[...document.querySelectorAll('.tarefa')].filter(e=>e.querySelector('.tf-chk-fora'));return L.map(e=>{const c=e.querySelector('.tf-chk-fora input'),b=e.querySelector('.tf-pagar');return [c.tabIndex,c.getAttribute('aria-hidden'),c.hasAttribute('data-foco'),b.getAttribute('data-foco')]})})()")
                ok(f'{r}: conta não paga: só o botão Pagar recebe foco',len(fo)>=3 and all(x[0]==-1 and x[1]=='true' and not x[2] and (x[3] or '').startswith('conta:') for x in fo),fo)
                await p.locator('.tarefa .tf-pagar[aria-label="Pagar Energia"]').focus(); await p.keyboard.press('Enter'); await p.wait_for_timeout(700)
                ok(f'{r}: o botão Pagar da conta abre o pagamento',await p.evaluate("document.querySelector('#dlg').open") and 'Pagar Energia' in await p.evaluate(T))
                await p.evaluate("(()=>{const b=[...document.querySelectorAll('#dlg button[type=submit]')].filter(e=>e.getClientRects().length);b[b.length-1].click()})()"); await p.wait_for_timeout(1000)
                await p.wait_for_timeout(400); ok(f'{r}: depois de pagar, o foco fica na mesma conta (não no Pagar de outra)','Energia' in (await p.evaluate("(document.activeElement.getAttribute('aria-label')||'')")),await p.evaluate("(document.activeElement.getAttribute('aria-label')||document.activeElement.tagName)"))
                ok(f'{r}: pagar marca a conta como paga',await p.evaluate("!!rows('contas').find(x=>x.nome==='Energia'&&x.mes==='2026-12').pago"),await p.evaluate(T) if await p.evaluate("document.querySelector('#dlg').open") else '')
                await p.evaluate("document.querySelector('#dlg').open&&document.querySelector('#dlg').close()"); await ver(p,'contas')
                await p.locator('.tarefa.feita .tf-chk input[aria-label^="Desmarcar Energia"]').click(); await p.wait_for_timeout(900)
                ok(f'{r}: tocar no círculo verde desfaz o pagamento',await p.evaluate("!rows('contas').find(x=>x.nome==='Energia'&&x.mes==='2026-12').pago"))
                ok(f'{r}: Contas sem rolagem lateral',await p.evaluate(SEM_LATERAL)<=0)
                # --- 8. Mês: Mais análises
                await ver(p,'mes')
                ma=await p.evaluate("(()=>{const pn=document.querySelector('.panels.mais-analises');if(!pn)return null;const c=[...pn.children];return {n:c.length,tit:!!document.querySelector('.mais-tit'),keys:c.map(e=>e.getAttribute('data-dobra')),alt:Math.round(pn.getBoundingClientRect().height),fech:c.every(e=>e.classList.contains('fechado'))}})()")
                ok(f'{r}: "Mais análises" junta os quatro quadros numa lista baixa',ma and ma['tit'] and ma['keys']==['ondeFoi','planreal','porCategoria','metas'] and (not ma['fech'] or ma['alt']<=230),ma)
                await p.locator('.mais-analises [data-dobra=porCategoria] .dobra-bt').click(); await p.wait_for_timeout(300)
                ok(f'{r}: cada quadro continua abrindo',await p.evaluate("!document.querySelector('.mais-analises [data-dobra=porCategoria]').classList.contains('fechado')") and await p.evaluate(SEM_LATERAL)<=0)
                await p.locator('.mais-analises [data-dobra=porCategoria] .dobra-bt').click()
                await p.emulate_media(media='print'); pr=await p.evaluate("[...document.querySelectorAll('.panels.mais-analises>.card')].map(e=>{const s=getComputedStyle(e);return [parseFloat(s.borderTopWidth)>=1,parseFloat(s.marginBottom)>=8]})"); await p.emulate_media(media='screen')
                ok(f'{r}: no PDF cada quadro de Mais análises tem moldura e espaço',len(pr)==4 and all(x[0] and x[1] for x in pr),pr)
                # --- 10. ícones próprios
                ic=await p.evaluate("['Lazer','Bebidas','Feira e hortifruti','Açougue e peixaria','Produtos de limpeza','Ótica','Padaria','Material de construção','Ferramentas e jardim','Cama, mesa e banho','Joias e acessórios','Brinquedos','Mercado','Uber'].map(k=>iconeKey(k))")
                ok(f'{r}: categorias com ícone próprio (sem repetir o genérico)',len(set(ic))==len(ic) and 'generico' not in ic and await p.evaluate("['copo','folha','faca','spray','oculos','ferramenta','tijolo','cama','diamante','bola','ticket','sorvete','pao'].every(k=>temIc(k)&&svgIco(k).querySelectorAll('path,circle,rect').length>0)"),ic)
                ok(f'{r}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
                if w==390 and tema=='light':
                    await ver(p,'lancamentos'); await p.screenshot(path='/tmp/m68_lan.png'); await ver(p,'contas'); await p.screenshot(path='/tmp/m68_con.png')
                if w==390 and tema=='dark':
                    await ver(p,'contas'); await p.screenshot(path='/tmp/m68_con_d.png'); await ver(p,'mes'); await p.evaluate("document.querySelector('.mais-tit').scrollIntoView()"); await p.screenshot(path='/tmp/m68_mes_d.png')
                await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
