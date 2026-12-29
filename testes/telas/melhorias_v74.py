# v74: tela inicial mais compacta (como nos desenhos): contas do saldo três por linha, "Precisa de atenção" em duas linhas
# e cada fatura do cartão numa linha. Nada some: valor, situação, botão Pagar, mês e lançamentos da fatura continuam.
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir
PASTA=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else x)
    if not c: falhas.append(n)
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            for cor in ('azul','grafite-claro','azul-profundo'):
                br,p,errs=await abrir(pw,PASTA,w); errs.clear(); r=f'{w} {cor}'
                await p.evaluate("c=>{document.documentElement.setAttribute('data-cor',c);S.view='mes';render(true)}",cor); await p.wait_for_timeout(300)
                h=await p.evaluate("(()=>{const L=[...document.querySelectorAll('.hero2 .hl-item')].map(e=>{const b=e.querySelector('b'),r=e.getBoundingClientRect(),q=b.getBoundingClientRect();return [Math.round(r.top),q.left>=r.left-1&&q.right<=r.right+1,b.scrollWidth<=b.clientWidth+1,b.textContent]});return L})()")
                ok(f'{r}: as três contas do saldo ficam numa linha só',len(h)==3 and len({x[0] for x in h})==1,h)
                ok(f'{r}: cada valor cabe inteiro na sua caixa',all(x[1] and x[2] for x in h),h)
                ok(f'{r}: o valor continua com "R$" para o leitor de tela',all('R$' in x[3] for x in h),h)
                # v88: em lista ('Ver todos') as linhas seguem as mesmas; os cartões têm teste próprio (inicio_v88.py)
                await p.evaluate("S.atencaoTodos=true;render(true)"); await p.wait_for_timeout(200)
                a=await p.evaluate("[...document.querySelectorAll('.at-row:not(.at-extra)')].map(e=>{const t=e.querySelector('.at-t'),v=e.querySelector('.at-v'),c=e.querySelector('.chip'),b=e.querySelector('.at-pagar');return [Math.round(e.getBoundingClientRect().height),Math.round(t.getBoundingClientRect().height),!!v&&/R\\$/.test(v.textContent),!!c,!!b&&b.getBoundingClientRect().height>=40&&b.getBoundingClientRect().right<=innerWidth]})")
                ok(f'{r}: "Precisa de atenção" com nome numa linha, situação, valor e Pagar',len(a)>=2 and all(x[1]<=24 and x[2] and x[3] and x[4] for x in a),a)
                ok(f'{r}: cada linha de atenção ficou mais baixa (até 64 px; a 320 px a situação comprida ainda quebra)',all(x[0]<=(84 if w==320 else 64) for x in a),a)
                c=await p.evaluate("[...document.querySelectorAll('.cartao-grupo .cartao-lin')].map(e=>[Math.round(e.getBoundingClientRect().height),e.innerText.replace(/\\s+/g,' '),e.scrollWidth<=e.clientWidth+1])")
                ok(f'{r}: cada fatura do cartão em até duas linhas curtas, com situação, mês, lançamentos e valor',len(c)>=3 and all(x[0]<=(64 if w==320 else 48) and '/26' in x[1] and 'lançamento' in x[1] and 'R$' in x[1] and x[2] for x in c),c)
                await p.locator('.cartao-grupo .cartao-lin').first.click(); await p.wait_for_timeout(400)
                ok(f'{r}: tocar na fatura continua abrindo as compras dela',await p.evaluate("document.querySelector('#dlg').open"))
                await p.evaluate("document.querySelector('#dlg').close()")
                hp=await p.evaluate("(()=>{const y=s=>{const e=document.querySelector(s);return e?Math.round(e.getBoundingClientRect().top):-1};const d=document.querySelector('.hero2 .hero-det').getBoundingClientRect(),hr=document.querySelector('.hero2').getBoundingClientRect();return [y('.hero2 .hero-apagar'),y('.hero2 .hero-pe'),y('.hero2 .hero-locais'),d.height>=44&&d.right<=hr.right&&d.top>=hr.top,y('.kpis'),y('.card.atencao')]})()")
                ok(f'{r}: v88: contas, depois "A pagar" e o "por dia", e "Detalhes" continua no quadro',hp[2]<hp[0]<hp[1] and hp[3],hp)
                ok(f'{r}: Entradas e Saídas '+'depois do que vence (v88, em todos os visuais)',hp[4]>hp[5],hp)
                await p.locator('.hero2 .hero-det').click(); await p.wait_for_timeout(400)
                ok(f'{r}: "Detalhes" continua abrindo os detalhes do saldo',await p.evaluate("document.querySelector('#dlg').open")); await p.evaluate("document.querySelector('#dlg').close()")
                await p.evaluate("S.view='lancamentos';render(true)"); await p.wait_for_timeout(300)
                ln=await p.evaluate("(()=>{const L=[...document.querySelectorAll('.lan-dias .lan-d')].map(e=>Math.round(e.getBoundingClientRect().height));const rp=[...document.querySelectorAll('#app *')].find(e=>/^Lançar de novo/.test(e.textContent)&&e.children.length<12&&e.querySelector('button'));return [Math.max(...L),!!rp,rp?rp.getBoundingClientRect().top>document.querySelector('.lan-dias').getBoundingClientRect().bottom-1:false]})()")
                ok(f'{r}: Lançamentos com o detalhe numa linha',ln[0]<=20,ln)
                ok(f'{r}: "Lançar de novo" continua na tela, depois da lista',ln[1] and ln[2],ln)
                await p.evaluate("S.view='mes';render(true);formGasto()"); await p.wait_for_timeout(400)
                fm=await p.evaluate("(()=>{const g=[...document.getElementById('f-forma').closest('.fld').querySelectorAll('.seg-op')].map(b=>b.getBoundingClientRect());return [g.length,new Set(g.map(x=>Math.round(x.top))).size,g.every(x=>x.height>=44&&x.right<=innerWidth)]})()")
                ok(f'{r}: forma de pagamento: cinco botões'+(' numa linha só' if w>=380 else ', todos na tela'),fm[0]==5 and fm[2] and (fm[1]==1 if w>=380 else True),fm)
                await p.evaluate("document.querySelector('#dlg').close();S.view='mes';render(true)")
                ok(f'{r}: a tela não rola para o lado',await p.evaluate("document.documentElement.scrollWidth<=innerWidth"))
                ok(f'{r}: sem erro de script',not [e for e in errs if 'fonts' not in e],errs[:3])
                await br.close()
    print('TOTAL FALHAS:',len(falhas),falhas)
asyncio.run(main())
