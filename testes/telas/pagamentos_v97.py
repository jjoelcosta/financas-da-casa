# v97: "Gasto por comércio" só com compras e o quadro "Pagamentos e serviços" com o resto (dízimo, mensalidade, assinatura, transporte, lazer),
# em cartões, com filtro pela forma de pagamento. Dados fictícios.
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir,APP,aba
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(x)[:700])
    if not c: falhas.append(n)
SEEDP="""(()=>{const k='gastos:2026';let n=0;const add=(d,c,v,fo,data,ex)=>S.store[k].push(Object.assign({id:'pg'+(n++),criado:1800000000000+n,descricao:d,categoria:c,forma:fo,data,mes:data.slice(0,7),ano:2026,valor:v,quem:'Ana',parcelas:1},ex||{}));
  add('Igreja','Dízimos e ofertas',200,'Pix','2026-12-20',{local:'A'});add('igreja','Dízimos e ofertas',100,'Pix','2026-12-22',{local:'A'});
  add('','Dízimos e ofertas',50,'Dinheiro','2026-12-21',{local:'C'});add('Netflix','Assinaturas e streaming',44.9,'Crédito','2026-12-11',{cartao:'Nubank'});
  add('Loja do Zé','Outros',30,'Pix','2026-12-18',{local:'A',nota:{loja:'LOJA DO ZE LTDA'}});
  add('Bazar da Maria','Outros',25,'Pix','2026-12-19',{local:'A'});add('Pix para João','Outros',70,'Pix','2026-12-19',{local:'A'});add('Mensalidade Colégio','Escola e material',400,'Pix','2026-12-07',{local:'A'});
  for(let i=1;i<=3;i++)(S.store['gastos:'+(i===1?2026:2027)]=S.store['gastos:'+(i===1?2026:2027)]||[]).push({id:'cf'+i,criado:1800000001000+i,descricao:'Faculdade',categoria:'Faculdade',forma:'Crédito',cartao:'Nubank',data:'2026-12-02',valor:300,mes:i===1?'2026-12':'2027-0'+(i-1),ano:i===1?2026:2027,parcela:i,parcelas:3,grupo:'GF',quem:'Ana'});
  S.view='periodos';S.per='mes';S.perCompras=0;S.mes='2026-12';location.hash='periodos';render(true)})()"""
TX=lambda s:"(document.querySelector('%s')?.innerText||'').replace(/\\u00a0/g,' ').replace(/\\u00ad/g,'').replace(/\\s+/g,' ')"%s
CARDS=lambda d:"[...document.querySelectorAll('[data-dobra=%s] .com-card')].filter(b=>b.getClientRects().length).map(b=>b.innerText.replace(/\\u00a0/g,' ').replace(/\\u00ad/g,'').replace(/\\n+/g,' | '))"%d
N="(s=>Math.round(parseFloat(document.querySelector(s).textContent.replace(/[^\\d,]/g,'').replace(',','.'))*100))"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w);errs.clear();E=p.evaluate
            await E(SEEDP);await p.wait_for_timeout(900);await p.locator('.abas-per [data-aba-bt="produtos"]').click();await p.wait_for_timeout(600)
            ok(f'{w}: "Pagamentos e serviços" vem logo depois de "Gasto por comércio" e começa fechado',await E("(()=>{const L=[...document.querySelectorAll('section.card[data-dobra]')].filter(s=>s.getClientRects().length).map(s=>s.dataset.dobra);return L.indexOf('pagamentos')===L.indexOf('comercios')+1&&document.querySelector('[data-dobra=pagamentos]').classList.contains('fechado')})()"))
            await aba(p,'produtos',lista=False);C=await E(CARDS('comercios'));G=await E(CARDS('pagamentos'))
            ok(f'{w}: comércios só com compras (mercado, feira, padaria, farmácia, posto, restaurante, a loja com nota e a loja lançada em Outros)',len(C)==8 and all(any('| '+n+' |' in x for x in C) for n in ('Supermercado','Feira','Padaria','Farmácia','Gasolina','Restaurante','Loja do Zé','Bazar da Maria')) and not any(n in ' '.join(C) for n in ('Dízimo','Igreja','Curso','Uber','Cinema','Netflix','Faculdade','João','Colégio')),C)
            ok(f'{w}: pagamentos: dízimo, igreja, curso, Uber, cinema, Netflix, faculdade, o Pix para uma pessoa, a mensalidade da escola e o sem descrição pela categoria',len(G)==10 and all(any('| '+n+' |' in x for x in G) for n in ('Dízimo','Igreja','Curso','Uber','Cinema','Netflix','Faculdade','Dízimos e ofertas','Pix para João','Mensalidade Colégio')),G)
            ok(f'{w}: "Igreja" e "igreja" são o mesmo destino (2 pagamentos, R$ 300,00, média R$ 150,00)',any('| Igreja | R$ 300,00 | 2 pagamentos | média R$ 150,00 · último 22/12' in x for x in G),G)
            ok(f'{w}: pagamento parcelado conta inteiro, uma vez (Faculdade 3x de R$ 300,00)',any('| Faculdade | R$ 900,00 | 1 pagamento' in x for x in G),G)
            tot=await E("["+N+"('[data-dobra=comercios] header .tot'),"+N+"('[data-dobra=pagamentos] header .tot'),sum(comprasDoPeriodo(periodoAtual(),dadosPeriodo(periodoAtual()).G),g=>cents(g.valor)),[...document.querySelectorAll('[data-dobra=pagamentos] .com-card .sc-tot')].reduce((a,e)=>a+Math.round(parseFloat(e.textContent.replace(/[^\\d,]/g,'').replace(',','.'))*100),0)]")
            ok(f'{w}: comércios mais pagamentos dão todas as compras do período, e os cartões somam o total do quadro',tot[0]+tot[1]==tot[2] and tot[3]==tot[1] and tot[1]==133330+30000+5000+4490+90000+7000+40000 and tot[0]==127980+3000+2500,tot)  # 1.333,30 dos dados de exemplo + 300 + 50 + 44,90 + 900 + 70 + 400 = 3.098,20; comércios: 1.279,80 + 30 + 25
            ok(f'{w}: o quadro de comércios aponta para o de pagamentos','ficam no quadro "Pagamentos e serviços", logo abaixo (11 gastos, R$ 3.098,20)' in await E(TX('[data-dobra=comercios] .note')),await E(TX('[data-dobra=comercios] .note')))
            g=await E("[...document.querySelectorAll('[data-dobra=pagamentos] .com-card,[data-dobra=pagamentos] .pag-formas .pill')].every(b=>{const r=b.getBoundingClientRect();return r.height>=44&&r.left>=-0.5&&(r.right<=innerWidth+.5||!!b.closest('.pag-formas'))})");ok(f'{w}: cartões e formas com tamanho de toque, dentro da tela',g)
            # filtro pela forma de pagamento
            fs=await E("[...document.querySelectorAll('.pag-formas .pill')].map(b=>b.textContent+':'+b.getAttribute('aria-pressed'))")
            ok(f'{w}: formas: Todos (marcado), Pix, Crédito e Dinheiro, da que mais somou para a que menos',fs==['Todos:true','Pix:false','Crédito:false','Dinheiro:false'],fs)
            await p.locator('.pag-formas [data-forma="Pix"]').click();await p.wait_for_timeout(300);G=await E(CARDS('pagamentos'))
            ok(f'{w}: "Pix" mostra só os Pix feitos (dízimo, igreja, curso, João e colégio), com o total deles no alto',len(G)==5 and all(any('| '+n+' |' in x for x in G) for n in ('Dízimo','Igreja','Curso','Pix para João','Mensalidade Colégio')) and await E(N+"('[data-dobra=pagamentos] header .tot')")==100000+30000+19900+7000+40000 and await E("document.activeElement.dataset.forma")=='Pix',G)
            ok(f'{w}: a frase diz o filtro e o total sem ele','Mostrando só Pix: R$ 1.969,00 de R$ 3.098,20.' in await E("document.querySelector('[data-dobra=pagamentos] .pag-nota').textContent.replace(/\\u00a0/g,' ')"),await E("document.querySelector('[data-dobra=pagamentos] .pag-nota').textContent"))
            ok(f'{w}: o filtro não mexe nos comércios',await E(N+"('[data-dobra=comercios] header .tot')")==tot[0])
            # abrir um destino
            await p.locator('[data-dobra=pagamentos] .pag-card',has_text='Igreja').first.click();await p.wait_for_timeout(300);a=await E(TX('[data-dobra=pagamentos] .pag-corpo'))
            ok(f'{w}: tocar abre cada pagamento do período, com vezes, média e parte do total','Todos os pagamentos' in a and 'Igreja R$ 300,00 Vezes 2 Média R$ 150,00' in a and '22/12/2026' in a and '20/12/2026' in a and await E("document.activeElement.classList.contains('com-voltar')"),a)
            ok(f'{w}: pagamento não tem "Mês a mês e produtos" (isso é do comércio)',await p.locator('[data-dobra=pagamentos] .com-mes').count()==0)
            await p.locator('[data-dobra=pagamentos] .com-compra').first.click();await p.wait_for_timeout(500)
            ok(f'{w}: tocar num pagamento abre o gasto para ver',await E("document.querySelector('#dlg').open") and 'igreja' in (await E("document.querySelector('#dlg').innerText")).lower());await E("document.querySelector('#dlg').close()");await p.wait_for_timeout(400)  # o foco volta ao pagamento tocado antes do próximo passo
            await p.locator('[data-dobra=pagamentos] .com-voltar').click();await p.wait_for_timeout(300)
            ok(f'{w}: "Todos os pagamentos" volta aos cartões, ainda em Pix, com o foco no destino',len(await E(CARDS('pagamentos')))==5 and await E("(document.activeElement.textContent||'').includes('Igreja')"),[len(await E(CARDS('pagamentos'))),await E("document.activeElement.outerHTML.slice(0,200)")])
            await p.locator('.pag-formas [data-forma="Dinheiro"]').click();await p.wait_for_timeout(300);G=await E(CARDS('pagamentos'))
            ok(f'{w}: "Dinheiro" mostra o dízimo sem descrição, pela categoria',len(G)==1 and '| Dízimos e ofertas | R$ 50,00 | 1 pagamento' in G[0],G)
            await p.locator('.pag-formas [data-forma=""]').click();await p.wait_for_timeout(300);ok(f'{w}: "Todos" devolve tudo',len(await E(CARDS('pagamentos')))==10)
            # PDF
            await p.emulate_media(media='print');pd=await E("[[...document.querySelectorAll('[data-dobra=pagamentos] .com-lin')].filter(e=>e.getClientRects().length).length,[...document.querySelectorAll('[data-dobra=pagamentos] .com-card,[data-dobra=pagamentos] .pag-formas')].filter(e=>e.getClientRects().length).length]");await p.emulate_media(media='screen')
            ok(f'{w}: no PDF sai a lista dos pagamentos, sem cartões nem filtro',pd==[10,0],pd)
            # outros períodos
            for per in ('semana','trimestre','ano'):
                await E("S.per='%s';if('%s'==='semana')S.semana='2026-12-14';render(true)"%(per,per));await p.wait_for_timeout(600)
            ok(f'{w}: o quadro aparece em semana, trimestre e ano sem erro',await E("!!document.querySelector('[data-dobra=pagamentos]')") and [e for e in errs if 'fonts' not in e]==[],errs[:3])
            # período só com pagamentos: a aba mostra o quadro, sem a mensagem de vazio
            await E("(()=>{S.per='mes';for(const g of S.store['gastos:2026'])if(g.mes==='2026-12'&&compraEmComercio(g)){g.mes='2026-10';g.data='2026-10-'+g.data.slice(8)}memoSaldos=null;render(true)})()");await p.wait_for_timeout(700)
            ok(f'{w}: mês só com pagamentos mostra o quadro, sem comércios e sem aviso de vazio',await E("!!document.querySelector('[data-dobra=pagamentos]')&&!document.querySelector('[data-dobra=comercios]')&&!document.querySelector('.compras-vazio')"))
            ok(f'{w}: sem rolagem lateral e sem erros',await E("document.documentElement.scrollWidth<=innerWidth") and [e for e in errs if 'fonts' not in e]==[],errs[:3]);await br.close()
    print('FALHAS' if falhas else 'tudo certo',falhas or '')
asyncio.run(main())
