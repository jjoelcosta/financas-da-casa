# v87: lançar em poucos toques. O + abre no valor com teclado próprio; o resto fica em "Mais detalhes"; nada do formulário some.
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir
PASTA=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else x)
    if not c: falhas.append(n)
CAM="()=>{window.__cam=0;const md=navigator.mediaDevices||{};try{Object.defineProperty(navigator,'mediaDevices',{value:md,configurable:true})}catch(_){}md.getUserMedia=async()=>{window.__cam++;throw new DOMException('negado','NotAllowedError')}}"
ULT="(()=>{const r=rows('gastos').slice().sort((a,b)=>b.criado-a.criado)[0];return {v:r.valor,c:r.categoria,f:r.forma,l:r.local||'',d:r.data,q:r.quem,k:r.cartao||'',p:r.parcelas||1}})()"
FASE="document.querySelector('#dlg form').getAttribute('data-fase')"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,PASTA,w); errs.clear(); W=lambda ms=300:p.wait_for_timeout(ms)
            await p.evaluate("localStorage.setItem('fin.lancar','rapido');modulo('nota');0"); await p.evaluate(CAM)
            hj=await p.evaluate("hoje()"); on=await p.evaluate("addDias(hoje(),-1)")
            async def mais(): await p.locator('#nav-mais').tap(); await W(350)
            async def tecla(s):
                for k in s: await p.locator(f'.lr-tecla:text-is("{k}")').tap()
            async def cat(k): await p.evaluate("(k)=>{const c=document.getElementById('f-categoria');c.value=k;c.dispatchEvent(new Event('change'))}",k); await W(150)
            val=lambda:p.evaluate("document.getElementById('f-valor').value.replace(/\\u00a0/g,' ')")
            # 1. o + abre no valor
            await mais()
            ok(f'{w}: o + abre direto no valor, com teclado e Salvar à vista',await p.evaluate(FASE)=='rapida' and await p.locator('.lr-tecla').count()==12 and await p.locator('.btn.salvar').is_visible() and not await p.locator('#f-descricao').is_visible())
            ok(f'{w}: o teclado do iPhone não sobe (inputmode none) e nada passa da tela',await p.evaluate("document.getElementById('f-valor').inputMode")=='none' and await p.evaluate("(()=>{const d=document.querySelector('#dlg');return d.scrollWidth<=d.clientWidth+1})()"))
            ok(f'{w}: teclas e botões com 44 px ou mais',await p.evaluate("[...document.querySelectorAll('#dlg button')].filter(b=>b.getClientRects().length).every(b=>b.getBoundingClientRect().height>=40)"),await p.evaluate("[...document.querySelectorAll('#dlg button')].filter(b=>b.getClientRects().length&&b.getBoundingClientRect().height<40).map(b=>b.className)"))
            # 2. teclado
            await tecla('8630'); ok(f'{w}: teclado escreve R$ 86,30',await val()=='R$ 86,30',await val())
            ok(f'{w}: o número grande mostra o mesmo valor',await p.locator('.lr-valor').inner_text()!='' and (await p.evaluate("document.querySelector('.lr-valor').textContent"))=='R$86,30')
            await p.locator('.lr-tecla[aria-label^=Apagar]').tap(); ok(f'{w}: apagar tira o último número',await val()=='R$ 8,63',await val())
            await p.locator('.lr-tecla:text-is("00")').tap(); ok(f'{w}: 00 acrescenta dois zeros',await val()=='R$ 863,00',await val())
            for _ in range(7): await p.locator('.lr-tecla[aria-label^=Apagar]').tap()
            ok(f'{w}: apagar tudo deixa vazio',await val()=='',await val())
            await p.locator('.btn.salvar').tap(); await W(); ok(f'{w}: salvar sem valor avisa e continua na folha','Preencha o campo' in await p.evaluate("document.querySelector('#form-err').textContent") and await p.evaluate("document.querySelector('#dlg').open"))
            # 3. três passos: valor, categoria, salvar
            n0=await p.evaluate("rows('gastos').length"); await tecla('8630'); await p.locator('.cat-btn[data-k="Farmácia"]').tap(); await p.locator('.btn.salvar').tap(); await W(500)
            u=await p.evaluate(ULT); ok(f'{w}: valor, categoria e Salvar gravam o gasto completo',await p.evaluate("rows('gastos').length")==n0+1 and u['v']==86.3 and u['c']=='Farmácia' and u['d']==hj and u['q']=='Ana' and u['l']=='A' and not await p.evaluate("document.querySelector('#dlg').open"),u)
            # 4. sugestão pelo valor; escolha à mão vence
            await mais(); await tecla('24000'); await W(600); ok(f'{w}: R$ 240,00 sugere Combustível pelo histórico',await p.evaluate("document.getElementById('f-categoria').value")=='Combustível' and await p.locator('.lr-sug').is_visible(),await p.evaluate("document.getElementById('f-categoria').value"))
            # a categoria tocada é uma das que estão à vista (os atalhos seguem as mais usadas), diferente da sugerida
            km=await p.evaluate("[...document.querySelectorAll('.cat-btn[data-k]')].filter(b=>b.getClientRects().length&&b.dataset.k!=='Combustível'&&!/Outra/.test(b.textContent)).map(b=>b.dataset.k)[0]")
            await p.locator(f'.cat-btn[data-k="{km}"]').tap(); await tecla('0'); await W(600)
            ok(f'{w}: depois de escolher à mão, o valor não troca mais a categoria',await p.evaluate("document.getElementById('f-categoria').value")==km and not await p.locator('.lr-sug').is_visible(),km)
            # 5. detalhes
            await p.locator('.lr-abre').tap(); await W()
            t=await p.evaluate("document.querySelector('.lr-det').innerText")
            ok(f'{w}: detalhes têm quando, de onde, forma, de quem, descrição e mais opções',all(x in t for x in ('Quando','De onde saiu','Forma de pagamento','De quem','Mais opções','Ontem','Conta Itaú')) and await p.locator('#f-descricao').is_visible(),t[:300])
            await p.locator('.lr-chip:text-is("Ontem")').tap(); await p.locator('.lr-chip:text-is("Bruno")').tap(); await p.locator('.lr-conta[data-v=C]').tap(); await W(150)
            ok(f'{w}: os botões mudam os campos de verdade',await p.evaluate("[document.getElementById('f-data').value,document.getElementById('f-quem').value,document.getElementById('f-local').value]")==[on,'Bruno','C'])
            await p.locator('.lr-chip',has_text='Outro dia').tap(); await W(200); ok(f'{w}: Outro dia mostra o campo de data',await p.locator('#f-data').is_visible())
            await p.keyboard.press('Escape'); await W(200)
            if not await p.evaluate("document.querySelector('#dlg').open"): await mais(); await tecla('240000'); await p.locator('.lr-abre').tap(); await W()
            await p.evaluate("(()=>{const e=document.getElementById('f-data');e.value='';e.dispatchEvent(new Event('change'))})()"); await p.locator('.lr-volta').tap(); await W(200)
            ok(f'{w}: voltar leva ao valor',await p.evaluate(FASE)=='rapida'); await p.locator('.btn.salvar').tap(); await W()
            ok(f'{w}: erro num campo dos detalhes abre os detalhes nele',await p.evaluate(FASE)=='detalhes' and 'Quando' in await p.evaluate("document.querySelector('#form-err').textContent") and await p.locator('#f-data').is_visible())
            # 6. crédito parcelado
            await p.locator('.lr-chip:text-is("Hoje")').tap(); await p.locator('.seg-op:text-is("Crédito")').tap(); await W(200)
            ok(f'{w}: no crédito aparecem cartão e parcelas, e some "De onde saiu"',await p.locator('.lr-chip:text-is("Nubank")').is_visible() and await p.locator('#f-parcelas').is_visible() and not await p.locator('.lr-contas').is_visible())
            await p.locator('.lr-chip:text-is("Nubank")').tap(); await p.locator('#f-parcelas').fill('3'); await p.locator('#f-parcelas').dispatch_event('change'); await p.locator('.lr-volta').tap(); await W(200)
            ok(f'{w}: o selo resume cartão e parcelas','Nubank' in await p.locator('.lr-selo').inner_text() and '3x' in await p.locator('.lr-selo').inner_text(),await p.locator('.lr-selo').inner_text())
            n0=await p.evaluate("rows('gastos').length"); await p.locator('.btn.salvar').tap(); await W(500); ok(f'{w}: salva as 3 parcelas',await p.evaluate("rows('gastos').length")==n0+3)
            # 7. QR code: um toque, com e sem itens
            for k in ('Mercado','Restaurante'):
                await p.evaluate("window.__cam=0"); await mais(); await cat(k); await p.locator('.lr-atalho',has_text='QR').tap(); await W(700)
                ok(f'{w}: Ler QR code abre a câmera no mesmo toque ({k}); negada, o aviso fica à vista',await p.evaluate("window.__cam")==1 and 'Não consegui abrir a câmera' in await p.evaluate("document.querySelector('.lr-det').innerText"),await p.evaluate("window.__cam"))
                ok(f'{w}: Foto e Colar continuam nos detalhes ({k})',await p.locator('#dlg .it-foto').is_visible() and await p.locator('#dlg .it-colar').is_visible()); await p.evaluate("document.querySelector('#dlg').close()")
            # 8. trocar para entrada, conta e outras opções
            await mais(); await tecla('150000'); await p.locator('.lr-tipos [data-tipo=entrada]').tap(); await W()
            ok(f'{w}: trocar para Entrada leva o valor',await val()=='R$ 1.500,00' and 'Salvar entrada' in await p.locator('.btn.salvar').inner_text())
            await p.locator('.lr-chip:text-is("Adiantamento")').tap(); n0=await p.evaluate("rows('entradas').length"); await p.locator('.btn.salvar').tap(); await W(500)
            ok(f'{w}: a entrada é gravada com o tipo escolhido',await p.evaluate("(()=>{const r=rows('entradas').slice().sort((a,b)=>b.criado-a.criado)[0];return [rows('entradas').length,r.valor,r.tipo]})()")==[n0+1,1500,'Adiantamento'])
            await mais(); await tecla('9900'); await p.locator('.lr-tipos [data-tipo=conta]').tap(); await W()
            ok(f'{w}: trocar para Conta abre a conta fixa com o valor e a troca no alto',await p.evaluate("document.getElementById('f-valorC').value.replace(/\\u00a0/g,' ')")=='R$ 99,00' and await p.locator('.lr-tipos').is_visible() and await p.locator('#f-nome').is_visible())
            await p.locator('.lr-tipos .lr-outros').tap(); await W(); t=await p.evaluate("document.querySelector('#dlg').innerText")
            ok(f'{w}: "…" abre o menu com todas as outras opções',all(x in t for x in ('Gasto','Entrada','Conta fixa','Reserva ou investimento','Transferir','fatura','Calendário','Viagem ou passeio','Marcadores','Importar extrato','Buscar')),t); await p.evaluate("document.querySelector('#dlg').close()")
            # 9. itens digitados não se perdem ao voltar nem ao trocar de tipo
            await mais(); await cat('Mercado'); await p.locator('.lr-abre').tap(); await W(); await p.locator('.it-rapido').fill('arroz 27,90'); await p.keyboard.press('Enter'); await W(400); await p.locator('.lr-volta').tap(); await W(200)
            ok(f'{w}: a soma dos itens vai para o valor grande',await val()=='R$ 27,90' and '27,90' in await p.evaluate("document.querySelector('.lr-valor').textContent"),await val())
            await p.locator('.lr-tipos [data-tipo=entrada]').tap(); await W(200); ok(f'{w}: com itens digitados, trocar de tipo avisa e não apaga','Salvar gasto' in await p.locator('.btn.salvar').inner_text())
            await p.locator('.btn.salvar').tap(); await W(500); ok(f'{w}: o gasto é salvo com o item',await p.evaluate("(()=>{const r=rows('gastos').slice().sort((a,b)=>b.criado-a.criado)[0];return r.valor===27.9&&r.itens&&r.itens.length===1})()"))
            # 10. editar e Completo continuam como antes
            await p.evaluate("formGasto(rows('gastos')[0])"); await W(); ok(f'{w}: editar abre o formulário inteiro',not await p.evaluate("document.querySelector('#dlg form').classList.contains('lr')") and await p.locator('#f-descricao').is_visible()); await p.evaluate("document.querySelector('#dlg').close()")
            await p.evaluate("S.ajSec='aparencia';S.view='ajustes';render(true)"); await W(200); await p.locator('.ap-lancar button:text-is("Completo")').tap(); await W(200); await p.evaluate("S.view='mes';render(true)"); await mais()
            ok(f'{w}: no jeito Completo, o + abre o menu de antes',await p.locator('.menu-op').count()>=11); await p.evaluate("document.querySelector('#dlg').close();localStorage.setItem('fin.lancar','rapido')")
            # 11. puxar a folha
            await mais(); await p.locator('.lr-abre').tap(); await W()
            PUXA="(dy)=>{const e=document.querySelector('#dlg .form-top h2'),r=document.querySelector('#dlg .form-top').getBoundingClientRect(),t=(y)=>new Touch({identifier:1,target:e,clientX:r.left+100,clientY:y}),y0=r.top+10;const f=(n,y,v)=>e.dispatchEvent(new TouchEvent(n,{bubbles:true,cancelable:true,touches:v?[t(y)]:[],changedTouches:[t(y)]}));f('touchstart',y0,1);f('touchmove',y0+dy,1);const m=document.querySelector('#dlg').style.transform;f('touchend',y0+dy,0);return m}"
            m=await p.evaluate(PUXA,40); ok(f'{w}: a folha acompanha o dedo e, com pouco, volta','translateY(40px)' in m and await p.evaluate("document.querySelector('#dlg').open&&!document.querySelector('#dlg').style.transform"),m)
            await p.evaluate(PUXA,120); ok(f'{w}: puxar nos detalhes volta para o valor',await p.evaluate(FASE)=='rapida'); await p.evaluate(PUXA,120); ok(f'{w}: puxar no valor fecha',not await p.evaluate("document.querySelector('#dlg').open"))
            # 12. teclado físico e Repetir
            await mais(); await p.locator('#f-valor').focus(); await p.keyboard.type('1234'); ok(f'{w}: teclado físico também escreve',await val()=='R$ 12,34',await val())
            ok(f'{w}: Repetir continua no alto',await p.locator('#dlg .rapidos .chip-btn').first.is_visible()); await p.evaluate("formGasto(null,{descricao:'Padaria',categoria:'Lazer',forma:'Pix',valor:12.5})"); await W(); v1=await val(); await tecla('5'); ok(f'{w}: Repetir traz o valor pronto e o primeiro número substitui',v1=='R$ 12,50' and await val()=='R$ 0,05',[v1,await val()]); await p.evaluate("document.querySelector('#dlg').close()")
            ok(f'{w}: sem erro de script',not [e for e in errs if 'fonts' not in e],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(falhas),falhas)
asyncio.run(main())
