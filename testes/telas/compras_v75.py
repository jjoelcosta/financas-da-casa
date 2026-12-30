# v75: aba Compras de Períodos. Produtos em cartões com quantidade, embalagens, preço médio, média por embalagem, gasto e compras;
# busca e ordem; período próprio (3, 6 ou 12 meses); comércios na mesma aba; preço entre mercados em cartões. Nada some.
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir
PASTA=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else x)
    if not c: falhas.append(n)
# compras fictícias: ovos em cartelas de 30, carne por quilo, leite por litro, em dois comércios e três meses
SEED2="""(()=>{const k='gastos:2026';let n=0;const add=(d,v,data,itens)=>S.store[k].push({id:'pp'+(n++),criado:1800000000000+n,descricao:d,categoria:'Mercado',forma:'Pix',local:'A',data,mes:data.slice(0,7),ano:2026,valor:v,quem:'Ana',itens});
const it=(nome,qtd,un,unit)=>({nome,qtd,un,unit,total:Math.round(qtd*unit*100)/100});
add('Mercado Bom Preço',81.39,'2026-12-20',[it('Ovos 30 un',1,'UN',18),it('Patinho bovino',1.2,'KG',40),it('Leite integral 1L',3,'UN',5.13)]);
add('Atacado Central',112.52,'2026-12-08',[it('Ovos 30 un',2,'UN',16.5),it('Patinho bovino',1.5,'KG',38),it('Leite integral 1L',4,'UN',5.63)]);
add('Atacado Central',47.0,'2026-10-12',[it('Ovos 30 un',1,'UN',17),it('Patinho bovino',0.75,'KG',40)]);
S.view='periodos';S.per='mes';render(true)})()"""
CARDS="[...document.querySelectorAll('.prod-card')].filter(e=>e.getClientRects().length).map(e=>e.innerText.replace(/\\u00a0/g,' ').replace(/\\n+/g,' | '))"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,PASTA,w); errs.clear()
            await p.evaluate(SEED2); await p.wait_for_timeout(900)
            abas=await p.evaluate("[...document.querySelectorAll('.abas-per button')].map(b=>b.innerText)")
            ok(f'{w}: "Compras" é a segunda aba e as outras continuam',abas[:2]==['Resumo','Compras'] and set(abas)>={'Categorias','Evolução','Previsão','Avisos'},abas)
            await p.locator('[data-aba-bt="produtos"]').click(); await p.wait_for_timeout(400)
            tit=await p.evaluate("[...document.querySelectorAll('#app .card:not(.fora-aba)')].filter(e=>e.getClientRects().length).map(e=>[(e.querySelector('.dobra-bt')||e).innerText.trim().split('\\n')[0],e.classList.contains('fechado')])")
            ok(f'{w}: a aba junta produtos, comércios, pagamentos, preço entre mercados e o atalho do relatório',[x[0] for x in tit]==['Gasto por produto','Gasto por comércio','Pagamentos e serviços','Preço entre mercados','Relatório do ano'] and [x[1] for x in tit]==[False,True,True,True,False],tit)
            # v94: a aba abre em cartões de seção, e os dois quadros de baixo começam fechados; a lista inteira e os quadros abrem com um toque
            await p.locator('.sec-todos').click(); await p.locator('[data-dobra=comercios] .dobra-bt').click(); await p.locator('[data-dobra=mercados] .dobra-bt').click(); await p.wait_for_timeout(300)
            c=await p.evaluate(CARDS); ovos=next((x for x in c if x.startswith('Ovos')),'')
            # dezembro: 3 cartelas = 90 ovos; 18 + 33 = R$ 51,00; R$ 0,57 a unidade; R$ 17,00 por cartela; 2 compras
            ok(f'{w}: ovos do mês: 90 un, 3 embalagens, R$ 51,00, R$ 0,57 a unidade, R$ 17,00 por embalagem, 2 compras',all(t in ovos for t in ('90 un','Embalagens | 3','R$ 51,00','R$ 0,57 a unidade','R$ 17,00','2 compras')),ovos)
            carne=next((x for x in c if x.startswith('Carne')),'')
            # o app padroniza "Patinho bovino" como "Carne bovina". 1,2 kg × 40 + 1,5 kg × 38 = 48 + 57 = R$ 105,00; 2,7 kg; R$ 38,89 o quilo
            ok(f'{w}: carne do mês: 2,7 kg, R$ 105,00, R$ 38,89 o quilo, menor preço no Atacado',all(t in carne for t in ('2,7 kg','R$ 105,00','R$ 38,89 o quilo','R$ 38,00 o quilo em Atacado Central')),carne)
            ok(f'{w}: os cartões cabem na tela',await p.evaluate("[...document.querySelectorAll('.prod-card,.merc-card,.prod-resumo,.prod-filtro,.cp-bts')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+0.5})") and await p.evaluate("document.documentElement.scrollWidth<=innerWidth"))
            await p.locator('.prod-busca').fill('ovo'); await p.wait_for_timeout(250)
            c2=await p.evaluate(CARDS); ok(f'{w}: a busca mostra só o produto procurado e diz quanto foi',len(c2)==1 and c2[0].startswith('Ovos') and '1 produto encontrado' in await p.locator('.prod-conta').inner_text(),c2)
            await p.locator('.prod-busca').fill(''); await p.wait_for_timeout(200)
            await p.locator('.prod-ordem').select_option('nome'); await p.wait_for_timeout(250)
            nomes=[x.split(' | ')[0] for x in await p.evaluate(CARDS)]; ok(f'{w}: ordenar por nome',nomes==sorted(nomes) and len(nomes)==3,nomes)
            await p.locator('.prod-ordem').select_option('gasto'); await p.wait_for_timeout(200)
            # período próprio: 3 meses (out a dez) inclui a compra de outubro
            await p.locator('.per-titulo').click(); await p.wait_for_timeout(300); await p.locator('#dlg [data-per="3"]').click(); await p.wait_for_timeout(700)
            c3=await p.evaluate(CARDS); ovos3=next((x for x in c3 if x.startswith('Ovos')),'')
            ok(f'{w}: em 3 meses os ovos somam 120 un, 4 embalagens, R$ 68,00, 3 compras',all(t in ovos3 for t in ('120 un','Embalagens | 4','R$ 68,00','3 compras')),ovos3)
            ok(f'{w}: o período próprio avisa que as outras abas não mudaram','out/26 a dez/26' in await p.locator('.tit-comp').inner_text() and 'voltar para dezembro 2026' in (await p.locator('.compras-per').inner_text()).lower() and await p.evaluate("S.per")=='mes')
            await p.locator('[data-aba-bt="resumo"]').click(); await p.wait_for_timeout(300)
            ok(f'{w}: o Resumo continua no mês (Saídas do mês, não dos 3 meses)','Dezembro 2026' in await p.evaluate("document.querySelector('#app').innerText"))
            await p.locator('[data-aba-bt="produtos"]').click(); await p.wait_for_timeout(300)
            await p.locator('.cp-voltar').click(); await p.wait_for_timeout(500)
            ok(f'{w}: voltar ao período do alto',next((x for x in await p.evaluate(CARDS) if x.startswith('Ovos')),'').count('90 un')==1)
            m=await p.evaluate("[...document.querySelectorAll('.merc-card')].filter(e=>e.getClientRects().length).map(e=>e.innerText.replace(/\\u00a0/g,' ').replace(/\\n+/g,' | '))")
            ok(f'{w}: preço entre mercados em cartões, com o mais barato marcado e a diferença',len(m)==3 and all('mais barato' in x and 'Diferença' in x for x in m),m)
            await p.locator('.prod-card').first.click(); await p.wait_for_timeout(500)
            ok(f'{w}: tocar no produto continua abrindo o mês a mês e o consumo',await p.evaluate("document.querySelector('#dlg').open") and 'Mês a mês' in await p.evaluate("document.querySelector('#dlg').innerText"))
            await p.evaluate("document.querySelector('#dlg').close()")
            # v95: o comércio é um cartão; tocar mostra as compras do período e "Mês a mês e produtos" abre os detalhes dele
            await p.locator('[data-dobra=comercios] .com-card').first.click(); await p.wait_for_timeout(500)
            await p.locator('[data-dobra=comercios] button',has_text='Mês a mês e produtos').click(); await p.wait_for_timeout(600)
            ok(f'{w}: tocar no comércio continua abrindo os detalhes dele',await p.evaluate("document.querySelector('#dlg').open")); await p.evaluate("document.querySelector('#dlg').close()")
            # Lançamentos: o nome volta a aparecer inteiro (até duas linhas)
            await p.evaluate("S.store['gastos:2026'].push({id:'nomao',criado:1800000000999,descricao:'Supermercado Atacadista do Bairro Novo Horizonte',categoria:'Mercado',forma:'Pix',local:'A',data:'2026-12-22',mes:'2026-12',ano:2026,valor:10,quem:'Ana'});S.view='lancamentos';render(true)"); await p.wait_for_timeout(400)
            nm=await p.evaluate("(()=>{const e=[...document.querySelectorAll('.lan-t')].find(x=>/Atacadista/.test(x.textContent));const r=e.getBoundingClientRect();return [Math.round(r.height),e.scrollWidth<=e.clientWidth+1]})()")
            ok(f'{w}: em Lançamentos o nome comprido quebra em duas linhas em vez de cortar numa',nm[0]>24,nm)
            ok(f'{w}: sem erro de script',not [e for e in errs if 'fonts' not in e],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(falhas),falhas)
asyncio.run(main())
