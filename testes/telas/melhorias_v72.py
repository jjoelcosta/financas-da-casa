# v72: dois visuais novos (Grafite claro e Azul profundo) e as oito melhorias de layout. Confere também que nada sumiu:
# os mesmos quadros de Ajustes, as mesmas opções do menu + e a lista completa de categorias continuam ao alcance.
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir
PASTA=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else x)
    if not c: falhas.append(n)
TIT="[...document.querySelectorAll('#app .card h2,#app .card h3,#app .dobra-bt')].map(e=>e.innerText.trim().split('\\n')[0]).filter(Boolean)"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,PASTA,w); errs.clear()
            cores=await p.evaluate("CORES.map(c=>c[0])")
            ok(f'{w}: as cinco cores de antes continuam e entram os dois visuais',cores==['azul','verde','roxo','grafite','vinho','grafite-claro','azul-profundo'],cores)
            for tema in ('light','dark'):
                for cor in ('grafite-claro','azul-profundo'):
                    r=await p.evaluate("([t,c])=>{const d=document.documentElement;d.setAttribute('data-theme',t);d.setAttribute('data-cor',c);S.view='mes';render(true);const lum=s=>{const m=s.match(/[\\d.]+/g).map(Number);return Math.round(.299*m[0]+.587*m[1]+.114*m[2])};const hs=getComputedStyle(document.querySelector('.hero')),b=getComputedStyle(document.querySelector('.hero .hero-top b, .hero b'));return {fundo:lum(hs.backgroundColor),texto:lum(b.color),larg:document.documentElement.scrollWidth<=innerWidth}}",[tema,cor])
                    ok(f'{w} {tema} {cor}: saldo legível (contraste entre fundo e número) e sem rolar para o lado',abs(r['fundo']-r['texto'])>120 and r['larg'],r)
                    if tema=='light': ok(f'{w} {cor}: quadro do saldo '+('claro' if cor=='grafite-claro' else 'azul-marinho'),(r['fundo']>230) if cor=='grafite-claro' else (r['fundo']<50),r)
            await p.evaluate("(()=>{const d=document.documentElement;d.setAttribute('data-theme','light');d.setAttribute('data-cor','grafite-claro')})()")
            # Ajustes em seções: nada some
            await p.evaluate("location.hash='#ajustes'"); await p.wait_for_timeout(300)  # v73: o voltar da seção usa o histórico, então entra em Ajustes pelo endereço
            tudo=set(await p.evaluate("(()=>{S.ajSec='tudo';S.view='ajustes';render(true);return "+TIT+"})()"))
            secs=await p.evaluate("(()=>{S.ajSec='';render(true);return [...document.querySelectorAll('.aj-lin')].map(b=>b.dataset.sec)})()")
            ok(f'{w}: Ajustes abre numa lista de seções',len(secs)>=10 and await p.locator('#app .card').count()<=1,secs)
            junto=set()
            for s in secs:
                await p.locator(f'.aj-lin[data-sec="{s}"]').click(); await p.wait_for_timeout(150)
                junto|=set(await p.evaluate(TIT)); fech=await p.locator('#app .dobra.fechado').count()
                if fech: ok(f'{w}: seção {s} já abre com os quadros abertos',False,fech)
                await p.locator('.aj-voltar').click(); await p.wait_for_timeout(350)
            ok(f'{w}: todos os quadros de Ajustes continuam dentro de alguma seção',tudo<=junto and len(tudo)>=12,sorted(tudo-junto))
            await p.locator('.aj-tudo button').click(); await p.wait_for_timeout(150)
            ok(f'{w}: "Ver todos os ajustes numa página só" mostra tudo junto',set(await p.evaluate(TIT))>=tudo)
            # formulário de gasto
            await p.evaluate("S.view='mes';render(true);formGasto()"); await p.wait_for_timeout(400)
            n=await p.evaluate("document.getElementById('f-categoria').options.length")
            ok(f'{w}: lista completa de categorias continua no formulário',n>=40,n)
            ok(f'{w}: lista completa fica fechada até tocar em "Outra…"',await p.locator('#dlg .cats-mais').is_hidden())
            await p.locator('#dlg .cat-outra').click(); await p.wait_for_timeout(200)
            await p.locator('#dlg .cats-busca').fill('otic'); await p.wait_for_timeout(200); await p.locator('#dlg .cats-achados button').first.click(); await p.wait_for_timeout(250)
            r=await p.evaluate("[document.getElementById('f-categoria').value,document.querySelector('#dlg .cat-outra').innerText.trim(),document.querySelector('#dlg .cat-outra').getAttribute('aria-pressed'),document.querySelector('#dlg .cats-mais').hidden]")
            ok(f'{w}: escolher em "Outra…" marca o botão com o nome e fecha a lista',r[0]=='Ótica' and 'tica' in r[1] and r[2]=='true' and r[3],r)
            fm=await p.evaluate("(()=>{const s=document.getElementById('f-forma'),g=s.closest('.fld').querySelectorAll('.seg-op');return [s.options.length,g.length,[...g].every(b=>b.getBoundingClientRect().height>=44)]})()")
            ok(f'{w}: forma de pagamento em botões, todas as opções',fm[0]==fm[1]>=5 and fm[2],fm)
            await p.locator('#dlg .seg-op',has_text='Pix').first.click(); await p.wait_for_timeout(150)
            ok(f'{w}: tocar em Pix escolhe Pix',await p.evaluate("document.getElementById('f-forma').value")=='Pix')
            ok(f'{w}: formulário não rola para o lado',await p.evaluate("(()=>{const d=document.querySelector('#dlg');return d.scrollWidth<=d.clientWidth+1})()"))
            await p.evaluate("document.querySelector('#dlg').close()")
            # menu +
            await p.evaluate("menuLancar()"); await p.wait_for_timeout(300)
            m=await p.evaluate("[...document.querySelectorAll('#dlg .menu-op')].map(b=>[b.innerText.trim(),b.classList.contains('mo-dest')])")
            ok(f'{w}: menu + com três em destaque e todas as outras opções',[x[1] for x in m[:3]]==[True]*3 and len(m)>=11 and not any(x[1] for x in m[3:]),m)
            ok(f'{w}: os três em destaque ficam lado a lado',await p.evaluate("(()=>{const b=[...document.querySelectorAll('#dlg .mo-dest')].map(e=>Math.round(e.getBoundingClientRect().top));return b[0]===b[1]&&b[1]===b[2]})()"))
            await p.evaluate("document.querySelector('#dlg').close()")
            # Lançamentos, cartões, Períodos, notas
            await p.evaluate("S.view='lancamentos';render(true)"); await p.wait_for_timeout(300)
            l=await p.evaluate("[document.querySelectorAll('.lan-dias').length,document.querySelectorAll('.lan-dias .dia-grupo').length,document.querySelectorAll('.lan-dias .lan-lista > *').length]")
            ok(f'{w}: Lançamentos numa lista só, com os dias como divisores',l[0]==1 and l[1]>=5 and l[2]>=10,l)
            ok(f'{w}: título de entrada sem repetir o tipo',await p.evaluate("titEntrada({tipo:'Salário',descricao:'Salário Bruno'})==='Salário Bruno'&&titEntrada({tipo:'Salário',descricao:'Bônus'})==='Salário · Bônus'&&titEntrada({tipo:'Salário'})==='Salário'"))
            await p.evaluate("S.view='mes';render(true)"); await p.wait_for_timeout(300)
            c=await p.evaluate("[document.querySelectorAll('.cartao-grupo').length,document.querySelectorAll('.cartao-grupo .cartao-lin').length,[...document.querySelectorAll('.cg-cab b')].map(e=>e.innerText)]")
            ok(f'{w}: cada cartão aparece uma vez, com as faturas dele embaixo',c[0]==len(set(c[2])) and c[1]>c[0],c)
            await p.evaluate("S.view='periodos';render(true)"); await p.wait_for_timeout(500)
            a=await p.evaluate("(()=>{const n=document.querySelector('.abas-per');const bs=[...n.querySelectorAll('button')],tops=new Set(bs.map(b=>Math.round(b.getBoundingClientRect().top)));return tops.size===1&&getComputedStyle(n).overflowX==='auto'&&bs.every(b=>{b.scrollIntoView({inline:'nearest',block:'nearest'});const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+.5})&&document.documentElement.scrollWidth<=innerWidth})()")
            # v94: as abas ficam numa fileira só, que rola de lado (a página não); todas se alcançam
            ok(f'{w}: todas as abas de Períodos numa fileira que rola, cada uma alcançável',a)
            nm=await p.evaluate("(()=>{S.ajSec='cartoes';S.view='ajustes';render(true);const b=document.querySelector('.nota-mais');if(!b)return null;const p=b.previousElementSibling,a=p.getBoundingClientRect().height;b.click();return [a,p.getBoundingClientRect().height,b.innerText]})()")
            ok(f'{w}: explicação comprida abre com "saiba mais"',bool(nm) and nm[1]>nm[0] and nm[2]=='mostrar menos',nm)
            ok(f'{w}: sem erro de script',not [e for e in errs if 'fonts' not in e],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(falhas),falhas)
asyncio.run(main())
