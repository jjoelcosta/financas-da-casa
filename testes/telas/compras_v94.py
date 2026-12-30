# v94: aba Compras por seção. Cartões de seção (total, quantidade por medida, produtos), a seção aberta com os produtos como eram,
# "Detalhes", comparação curta no cartão do produto, e comércios, mercados e relatório em linhas. Nada some: busca, ordem, PDF, compras sem itens.
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir,APP
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else x)
    if not c: falhas.append(n)
SEED2="""(()=>{const k='gastos:2026';let n=0;const add=(d,v,data,itens)=>S.store[k].push({id:'pq'+(n++),criado:1800000000000+n,descricao:d,categoria:'Mercado',forma:'Pix',local:'A',data,mes:data.slice(0,7),ano:2026,valor:v,quem:'Ana',itens});
const it=(nome,qtd,un,unit)=>({nome,qtd,un,unit,total:Math.round(qtd*unit*100)/100});
add('Mercado Bom Preço',0,'2026-12-20',[it('Ovos 30 un',1,'UN',18),it('Patinho bovino',1.2,'KG',40),it('Leite integral 1L',3,'UN',5),it('Banana',2,'KG',6),it('Arroz 5kg',1,'UN',28)]);
add('Atacado Central',0,'2026-12-08',[it('Ovos 30 un',2,'UN',16.5),it('Frango inteiro',2,'KG',13),it('Detergente 500ml',2,'UN',2.5)]);
add('Atacado Central',0,'2026-11-10',[it('Ovos 30 un',1,'UN',17),it('Patinho bovino',1,'KG',38)]);
add('Atacado Central',0,'2026-10-05',[it('Ovos 30 un',1,'UN',17)]);
for(const g of S.store[k])if(String(g.id).startsWith('pq'))g.valor=Math.round(g.itens.reduce((s,x)=>s+x.total,0)*100)/100;
S.mes='2026-12';S.view='periodos';S.per='mes';location.hash='periodos';render(true)})()"""
VIS="(s=>[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length))"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w);errs.clear();E=p.evaluate
            await E(SEED2);await p.wait_for_timeout(900);await p.locator('[data-aba-bt="produtos"]').click();await p.wait_for_timeout(700)
            sc=await E("[...document.querySelectorAll('[data-dobra=produtos] .sec-card')].map(e=>({s:e.dataset.sec,t:e.innerText.replace(/\\u00a0/g,' ').replace(/\\n+/g,' | '),h:e.getBoundingClientRect().height,cabe:e.getBoundingClientRect().right<=innerWidth}))")
            nomes=[x['s'] for x in sc]
            ok(f'{w}: um cartão por seção, a de maior gasto primeiro, e o filtro antigo saiu',nomes[0]=='Carnes e peixes' and set(nomes)=={'Carnes e peixes','Frios, laticínios e ovos','Hortifrúti','Mercearia','Limpeza e descartáveis'} and await E("!document.querySelector('.prod-secs')"),nomes)
            carnes=next(x['t'] for x in sc if x['s']=='Carnes e peixes');frios=next(x['t'] for x in sc if x['s']=='Frios, laticínios e ovos')
            ok(f'{w}: Carnes mostra o nome novo, o total, os quilos e o preço do quilo',all(t in carnes for t in('Carnes, peixes e aves','R$ 74,00','3,2 kg','2 produtos','R$ 23,13 o quilo')),carnes)
            ok(f'{w}: Frios mostra cada medida separada, sem somar ovos com litros',all(t in frios for t in('R$ 66,00','90 un','3 L')) and 'o quilo' not in frios and 'a unidade' not in frios,frios)
            ok(f'{w}: os totais dos cartões somam o total do quadro',await E("(()=>{const n=t=>Math.round(parseFloat(t.replace(/[^\\d,]/g,'').replace(',','.'))*100);return [...document.querySelectorAll('[data-dobra=produtos] .sc-tot')].reduce((s,e)=>s+n(e.textContent),0)===n(document.querySelector('[data-dobra=produtos] header .tot').textContent)})()"))
            ok(f'{w}: cartões com tamanho de toque, dentro da tela, e nenhum produto solto na tela',all(x['h']>=44 and x['cabe'] for x in sc) and await E(VIS+"('.prod-card').length")==0)
            ok(f'{w}: a comparação com o mês anterior aparece no cartão da seção',await E("/[▲▼] R\\$\\s36,00 vs\\. mês ant/.test(document.querySelector('[data-dobra=produtos] .sec-card[data-sec=\"Carnes e peixes\"] .sc-ant')?.textContent||'')"),carnes)
            # abrir a seção
            await p.locator('[data-dobra=produtos] .sec-card[data-sec="Carnes e peixes"]').click();await p.wait_for_timeout(400)
            pr=await E(VIS+"('.prod-card').map(e=>e.dataset.prod)")
            ok(f'{w}: tocar abre só os produtos da seção, com o foco em "Todas as seções"',sorted(pr)==['Carne bovina','Frangos e aves'] and await E("document.activeElement.classList.contains('sec-voltar')&&!document.querySelector('[data-dobra=produtos] .sec-grade')"),pr)
            q=await E("document.querySelector('.sa-quadro').innerText.replace(/\\u00a0/g,' ')")
            ok(f'{w}: o quadro da seção traz total, quantidade, preço médio e produtos',all(t in q for t in('R$ 74,00','3,2 kg','R$ 23,13 o quilo','Produtos')),q)
            c=await E(VIS+"('.prod-card')[0].innerText.replace(/\\u00a0/g,' ')")
            ok(f'{w}: o cartão do produto continua com todos os campos',all(t in c for t in('Quantidade','Preço médio','menor preço','ver compras')) and 'Corte' in c,c)
            ok(f'{w}: no cartão, só a diferença para o mês anterior (a frase inteira fica fora da tela)',await E("(()=>{const e=document.querySelector('.prod-card[data-prod=\"Carne bovina\"]');return /[▲▼] R\\$\\s10,00 vs\\. mês ant/.test(e.querySelector('.pc-ant-curto').textContent)&&e.querySelector('.pc-ant').getClientRects().length===0})()"))
            await p.locator('.prod-card[data-prod="Carne bovina"]').click();await p.wait_for_timeout(500)
            ok(f'{w}: ao abrir o produto, a comparação inteira aparece',await E("/Mês anterior.*R\\$.*38,00/.test(document.querySelector('#dlg').innerText.replace(/\\u00a0/g,' '))"),await E("document.querySelector('#dlg .note')?.innerText"));await E("document.querySelector('#dlg').close()");await p.wait_for_timeout(200)
            ok(f'{w}: a ordem continua valendo na seção',await E("(()=>{const s=document.querySelector('.prod-ordem');s.value='nome';s.dispatchEvent(new Event('change'));return "+VIS+"('.prod-card').map(e=>e.dataset.prod).join()})()")=='Carne bovina,Frangos e aves' and await E("!document.querySelector('.prod-ordem').hidden"))
            await p.locator('.sec-voltar').click();await p.wait_for_timeout(300)
            ok(f'{w}: voltar mostra os cartões, com o foco na seção de onde saiu',await E("document.activeElement.dataset.sec==='Carnes e peixes'&&document.querySelectorAll('[data-dobra=produtos] .sec-card').length===5"))
            await p.locator('.sec-todos').click();await p.wait_for_timeout(300)
            ok(f'{w}: "Ver todos os produtos em lista" mostra os 7 juntos, com a ordem, e volta aos cartões',await E(VIS+"('.prod-card').length")==7 and await E("!document.querySelector('.prod-ordem').hidden&&document.activeElement.classList.contains('sec-voltar')"))
            await p.locator('.sec-voltar').click();await p.wait_for_timeout(300);ok(f'{w}: da lista inteira, voltar devolve os cartões',await E("document.querySelectorAll('[data-dobra=produtos] .sec-card').length===5&&document.activeElement.classList.contains('sec-todos')"))
            # busca a partir dos cartões
            await p.locator('.prod-busca').fill('ovos');await p.wait_for_timeout(300)
            ok(f'{w}: a busca acha o produto sem abrir seção',await E(VIS+"('.prod-card').map(e=>e.dataset.prod).join()")=='Ovos' and await E("!document.querySelector('[data-dobra=produtos] .sec-grade')"))
            await p.locator('.prod-busca').fill('');await p.wait_for_timeout(300);ok(f'{w}: limpar a busca volta aos cartões',await E("document.querySelectorAll('[data-dobra=produtos] .sec-card').length")==5)
            # Detalhes
            ok(f'{w}: o resumo, as frases e as compras sem itens ficam recolhidos',await E(VIS+"('.prod-datas,.prod-resumo,.sem-itens').length")==0 and await E("document.querySelector('.prod-det-bt').getAttribute('aria-expanded')")=='false')
            await p.locator('.prod-det-bt').click();ok(f'{w}: "Detalhes" mostra o resumo, o valor do mês anterior e as frases',await E("/Produtos\\s*7|7\\s*Produtos/.test("+VIS+"('.prod-resumo')[0]?.innerText||'')") and await E("/Mês anterior.*R\\$\\s55,00/.test("+VIS+"('.prod-antval')[0]?.textContent.replace(/\\u00a0/g,' ')||'')") and await E("/compras com itens/.test("+VIS+"('.prod-datas')[0]?.textContent||'')") and await E("/Preço levado ao quilo/.test(document.querySelector('.prod-det-corpo').innerText)"))
            ok(f'{w}: compras sem itens aparece em Detalhes',await E("/compras? sem itens/.test("+VIS+"('.sem-itens summary')[0]?.textContent||'')"))
            await p.locator('.prod-det-bt').click()
            ok(f'{w}: a linha de cima diz só a diferença para o mês anterior',await E("/a mais que no mês anterior/.test(document.querySelector('.prod-totant').textContent)"))
            # PDF: lista inteira, frases e comparação por extenso
            await p.emulate_media(media='print')
            ok(f'{w}: no PDF saem todos os produtos, as frases e a comparação inteira, sem os cartões',await E(VIS+"('.prod-card').length")==7 and await E(VIS+"('.prod-datas').length")==1 and await E(VIS+"('.pc-ant').length")>=1 and await E(VIS+"('[data-dobra=produtos] .sec-card').length")==0 and await E(VIS+"('.pc-sec').length")==5,await E("["+VIS+"('.prod-card').length,"+VIS+"('.prod-datas').length,"+VIS+"('.pc-ant').length,"+VIS+"('.pc-sec').length]"))
            await p.emulate_media(media='screen')
            # linhas no fim
            ln=await E("['comercios','mercados'].map(k=>{const s=document.querySelector('[data-dobra='+k+']');return[s.classList.contains('fechado'),getComputedStyle(s,'::after').content.length>4,s.querySelector('.dobra-bt').getBoundingClientRect().height>=44]})")
            ok(f'{w}: comércios e preço entre mercados em linhas fechadas, com a frase',all(all(x) for x in ln),ln)
            await p.locator('[data-dobra=comercios] .dobra-bt').click();await p.wait_for_timeout(300);ok(f'{w}: tocar abre o quadro de comércios inteiro',await E(VIS+"('[data-dobra=comercios] .com-card').length")>=2)  # v95: comércios em cartões
            await p.locator('[data-dobra=comercios] .dobra-bt').click()
            await p.locator('.la-bt').click();await p.wait_for_timeout(500)
            ok(f'{w}: a linha do Relatório do ano leva ao quadro dele',await E("document.querySelector('[data-aba-bt=evolucao]').getAttribute('aria-pressed')==='true'&&"+VIS+"('[data-dobra=relatorio] .rel-abrir').length===1"))
            await p.locator('[data-aba-bt="produtos"]').click();await p.wait_for_timeout(400)
            # período: um lugar só, no alto
            ok(f'{w}: um período só no alto (sem as fileiras antigas)',await E("!document.querySelector('.seg-per')&&!document.querySelector('.cp-bts')&&"+VIS+"('.per-titulo').length===1") and 'Dezembro 2026' in await p.locator('.per-titulo').inner_text())
            ok(f'{w}: as abas ficam numa fileira só',await E("new Set([...document.querySelectorAll('.abas-per .pill')].map(b=>Math.round(b.getBoundingClientRect().top))).size")==1)
            await p.locator('.per-titulo').click();await p.wait_for_timeout(400)
            ops=await E("[...document.querySelectorAll('#dlg .per-ops .pill')].map(b=>b.innerText.trim())")
            ok(f'{w}: a janela traz calendário, dias e meses',ops==['Semana','Mês','Trimestre','Semestre','Ano','7 dias','15 dias','30 dias','45 dias','60 dias','90 dias','2 meses','3 meses','6 meses','12 meses'] and await E("document.querySelector('#dlg [data-per=mes]').getAttribute('aria-pressed')")=='true',ops)
            ok(f'{w}: a janela cabe na tela, com botões de toque',await E("[...document.querySelectorAll('#dlg .pill,#dlg input,#dlg .per-aplicar')].every(e=>{const r=e.getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth+.5})"))
            await p.locator('#dlg .per-de').fill('2026-12-16');await p.locator('#dlg .per-ate').fill('2026-12-01');await p.locator('#dlg .per-aplicar').click()
            ok(f'{w}: datas trocadas avisam e nada muda',await E("!document.querySelector('#dlg .per-erro').hidden&&document.querySelector('#dlg').open&&!S.perCompras"))
            await p.locator('#dlg .per-de').fill('2026-12-01');await p.locator('#dlg .per-ate').fill('2026-12-15');await p.locator('#dlg .per-aplicar').click();await p.wait_for_timeout(700)
            tt=(await p.locator('.per-titulo').inner_text()).replace('\n',' ')
            ok(f'{w}: datas escolhidas (01 a 15/12): o título diz o período e só entra a compra do dia 8',('15 dias' in tt and '01/12 a 15/12/2026' in tt) and 'R$ 64,00' in (await E("document.querySelector('[data-dobra=produtos] header .tot').textContent")).replace('\xa0',' '),tt)
            ok(f'{w}: os comércios seguem as mesmas datas',await E("(()=>{const D=dadosPeriodo(periodoCompras(periodoAtual())),so=D.G.every(g=>g.data>='2026-12-01'&&g.data<='2026-12-15'),tx=document.querySelector('[data-dobra=comercios] header').innerText;const tot=sum(D.G.filter(g=>g.descricao&&compraEmComercio(g)),g=>cents(g.valor));return so&&D.G.length>0&&tot>0&&tx.includes(brl(tot))&&D.gastos<dadosPeriodo(periodoAtual()).gastos})()"))
            await p.locator('.bar-per button[aria-label="Período anterior"]').click();await p.wait_for_timeout(600)
            ok(f'{w}: a seta volta o mesmo número de dias (16 a 30/11)',await E("S.perCompras")=='r:2026-11-16:2026-11-30')
            await p.locator('.bar-per button[aria-label="Próximo período"]').click();await p.wait_for_timeout(600);ok(f'{w}: e a outra seta devolve',await E("S.perCompras")=='r:2026-12-01:2026-12-15')
            await p.locator('[data-aba-bt="resumo"]').click();await p.wait_for_timeout(300)
            ok(f'{w}: nas outras abas o título continua no calendário',(await p.locator('.per-titulo').inner_text()).strip().startswith('Dezembro 2026'))
            await p.locator('[data-aba-bt="produtos"]').click();await p.wait_for_timeout(300)
            await p.emulate_media(media='print');ok(f'{w}: no PDF sai a frase do período das compras',await E("/Mostrando o período de 01\\/12 a 15\\/12\\/2026/.test("+VIS+"('.compras-per .note')[0]?.textContent||'')"));await p.emulate_media(media='screen')
            await p.locator('.cp-voltar').click();await p.wait_for_timeout(600);ok(f'{w}: "Voltar para Dezembro 2026" desfaz',await E("!S.perCompras&&!document.querySelector('.cp-voltar')"))
            await p.locator('.per-titulo').click();await p.wait_for_timeout(300);await p.locator('#dlg [data-per="d45"]').click();await p.wait_for_timeout(700)
            ok(f'{w}: "45 dias" vale até hoje e fica marcado',await E("S.perCompras")=='d45' and 'Últimos 45 dias' in await p.locator('.per-titulo').inner_text())
            await p.locator('.per-titulo').click();await p.wait_for_timeout(300);ok(f'{w}: a janela reabre com 45 dias marcado',await E("document.querySelector('#dlg [data-per=d45]').getAttribute('aria-pressed')")=='true')
            await p.locator('#dlg [data-per="2"]').click();await p.wait_for_timeout(700);ok(f'{w}: "2 meses" (nov e dez)','Últimos 2 meses' in await p.locator('.per-titulo').inner_text() and await E("periodoCompras(periodoAtual()).meses.join()")=='2026-11,2026-12')
            await p.locator('.per-titulo').click();await p.wait_for_timeout(300);await p.locator('#dlg [data-per="trimestre"]').click();await p.wait_for_timeout(700)
            ok(f'{w}: escolher o calendário (trimestre) desfaz o período das compras',await E("S.per==='trimestre'&&!S.perCompras") and '4º trimestre' in await p.locator('.per-titulo').inner_text())
            await E("S.per='mes';render(true)");await p.wait_for_timeout(600)
            # revisão: semana, gesto, PDF e linha fechada
            await E("S.per='semana';S.semana='2026-12-14';render(true)");await p.wait_for_timeout(600)
            g=await E("(()=>{const t=document.querySelector('.per-titulo').getBoundingClientRect(),a=document.querySelector('.bar-per button[aria-label=\"Período anterior\"]').getBoundingClientRect(),b=document.querySelector('.bar-per button[aria-label=\"Próximo período\"]').getBoundingClientRect();return t.left>=a.right&&t.right<=b.left})()")
            ok(f'{w}: na semana, o título não passa por cima das setas',g and '14/12 a 20/12/2026' in await p.locator('.per-titulo').inner_text())
            await p.locator('.bar-per button[aria-label="Período anterior"]').click();await p.wait_for_timeout(500);ok(f'{w}: a seta da semana anda 7 dias e não abre a janela',await E("S.semana==='2026-12-07'&&!document.querySelector('#dlg').open"))
            await E("S.per='mes';S.perCompras='d30';render(true)");await p.wait_for_timeout(600)
            await p.emulate_media(media='print');ok(f'{w}: no PDF o título é o do calendário, mesmo com período próprio',await E(VIS+"('.bar-per .tit-cal').length===1&&"+VIS+"('.bar-per .tit-comp').length===0"));await p.emulate_media(media='screen')
            ok(f'{w}: "últimos 30 dias" compara com o período anterior sem repetir a data',await E("!/até \\d\\d\\/\\d\\d/.test(document.querySelector('.prod-totant')?.textContent||'')"))
            await E("moverPeriodo(-1)");await p.wait_for_timeout(500);ok(f'{w}: o gesto de deslizar usa a mesma regra das setas (anda os 30 dias, o mês fica)',await E("/^r:/.test(S.perCompras)&&S.mes==='2026-12'"))
            await E("S.perCompras=0;render(true)");await p.wait_for_timeout(600)
            await E("(()=>{const s=document.querySelector('[data-dobra=mercados]');if(!s.classList.contains('fechado'))s.querySelector('.dobra-bt').click();s.click()})()");await p.wait_for_timeout(300)
            ok(f'{w}: tocar em qualquer ponto da linha fechada abre o quadro',await E("!document.querySelector('[data-dobra=mercados]').classList.contains('fechado')"));await p.locator('[data-dobra=mercados] .dobra-bt').click()
            # uma seção só: não há cartões, a lista aparece direto
            await E("(()=>{for(const g of S.store['gastos:2026'])if(String(g.id).startsWith('pq'))g.itens=g.itens.filter(i=>/Ovos|Leite/.test(i.nome));render(true)})()");await p.wait_for_timeout(600)
            ok(f'{w}: com uma seção só, os produtos aparecem direto',await E("!document.querySelector('[data-dobra=produtos] .sec-card')&&"+VIS+"('.prod-card').length>=1"))
            ok(f'{w}: sem rolagem lateral e sem erros',await E("document.documentElement.scrollWidth<=innerWidth") and not errs,errs[:3]);await br.close()
    print('FALHAS' if falhas else 'tudo certo',falhas or '')
asyncio.run(main())
