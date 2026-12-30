import asyncio,json,re
from playwright.async_api import async_playwright
from comum import SEED,APP,BASE,CHROME
F=[]
def ok(n,c,extra=''):
    print(('OK   ' if c else 'FALHA'),n,str(extra)[:400] if (not c or extra) else '')
    if not c:F.append(n)
NOTA='''MERCADO EXEMPLO LTDA
ARROZ TIPO 1 5KG (Cód: 7891000100103) Vl. Total
Qtde.: 1.00 UN: UN Vl. Unit.: 12,90 12,90
LEITE INTEGRAL 1L (Cód: 7896004000015) Vl. Total
Qtde.: 2.00 UN: UN Vl. Unit.: 3,68 7,36
Valor a pagar R$: 20,26'''
async def abre(pw,w,perm=True,semApi=False):
    br=await pw.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    ctx=await br.new_context(viewport={'width':w,'height':844},service_workers='block',is_mobile=True,has_touch=True,permissions=['clipboard-read','clipboard-write'] if perm else [])
    p=await ctx.new_page()
    if semApi: await p.add_init_script("Object.defineProperty(navigator,'clipboard',{value:undefined})")
    async def rc(route): await route.fulfill(body='window.FINANCAS_CONFIG={}',content_type='application/javascript')
    await p.route('**/config.js',rc)
    async def ab(route): await route.abort()
    await p.route('https://**',ab)
    errs=[]; p.on('pageerror',lambda e:errs.append(str(e)[:300]))
    await p.add_init_script("try{if(!localStorage.getItem('fin.lancar'))localStorage.setItem('fin.lancar','completo')}catch(e){}")  # v87: jeito Completo, o formulário inteiro
    await p.goto('file://'+APP+'/index.html'); await p.wait_for_timeout(1500)
    await p.evaluate(SEED); await p.wait_for_timeout(600)
    return br,p,errs
# v90: "Colar nota" não pede mais o que está copiado ao aparelho (não funcionava no iPhone instalado). Abre a caixa com o cursor nela;
# a pessoa toca e segura, escolhe Colar, e o app lê sozinho. O teste imita esse colar: põe o texto na caixa e dispara o evento "paste".
COLA="t=>{const x=document.querySelector('#dlg .nota-txt');x.value=t;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('paste',{bubbles:true}))}"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abre(pw,w,perm=False); bt=p.locator('#dlg button',has_text=re.compile('Colar (outra )?nota')).first; cx=p.locator('#dlg .itens-fld textarea')
            lido=await p.evaluate("(()=>{window.__lido=0;try{navigator.clipboard.readText=()=>{window.__lido++;return Promise.reject(new Error('x'))}}catch(e){}return 1})()")
            # 1. o toque abre a caixa, com o cursor nela e a instrução; colar ali já lê a nota
            await p.evaluate("formGasto()"); await p.wait_for_timeout(400); await bt.click(); await p.wait_for_timeout(300)
            ok(f'{w}: "Colar nota" abre a caixa no primeiro toque, com o cursor nela e a instrução',await cx.is_visible() and await p.evaluate("document.activeElement.classList.contains('nota-txt')") and 'Toque e segure' in await p.locator('#dlg .cola-dica').inner_text())
            ok(f'{w}: o app não pede ao aparelho o que está copiado',await p.evaluate("window.__lido")==0)
            g=await p.evaluate("(()=>{const a=document.querySelector('#dlg .cola-area').getBoundingClientRect();return a.left>=0&&a.right<=innerWidth+.5})()"); ok(f'{w}: a caixa cabe na tela',g)
            for _ in range(3): await bt.click(); await p.wait_for_timeout(150)
            ok(f'{w}: tocar várias vezes não fecha a caixa',await cx.is_visible())
            await p.evaluate(COLA,NOTA); await p.wait_for_timeout(900)
            t=(await p.locator('#dlg .itens-fld').inner_text()).replace('\xa0',' ')
            nomes=await p.evaluate("[...document.querySelectorAll('#dlg .itens-fld .item-cmp .ic-n>span')].map(e=>e.textContent).filter(v=>/ARROZ|LEITE/.test(v))")
            ok(f'{w}: colar na caixa já traz os itens, sem tocar em "Ler itens"','2 itens lidos' in t and len(nomes)>=2, t[:300])
            ok(f'{w}: valor sugerido, caixa fechada e sem o texto colado guardado','20,26' in (await p.evaluate("document.getElementById('f-valor').value")) and not await cx.is_visible() and await p.evaluate("document.querySelector('#dlg .nota-txt').value")=='')
            # 2. com itens na lista, colar outra pede confirmação antes de trocar
            await bt.click(); await p.wait_for_timeout(300); await p.evaluate(COLA,NOTA.replace('12,90 12,90','13,90 13,90').replace('20,26','21,26')); await p.wait_for_timeout(900)
            t=(await p.locator('#dlg .itens-fld').inner_text()).replace('\xa0',' ')
            ok(f'{w}: com itens na lista, pede o segundo toque antes de trocar','Isso troca os 2 itens' in t, t[-300:])
            await p.locator('#dlg button:has-text("Ler itens")').click(); await p.wait_for_timeout(700)
            v=(await p.locator('#dlg .itens-lista').inner_text()).replace('\xa0',' ')
            ok(f'{w}: segundo toque troca os itens','R$ 13,90' in v, v[:200])
            await p.evaluate("document.getElementById('dlg').close()")
            # 3. colado que não é nota: avisa, não cria item, e o texto fica na caixa para a pessoa conferir ou limpar
            await p.evaluate("formGasto()"); await p.wait_for_timeout(400); await bt.click(); await p.wait_for_timeout(300); await p.evaluate(COLA,'um texto qualquer que não é nota'); await p.wait_for_timeout(800)
            t=await p.locator('#dlg .itens-fld').inner_text()
            ok(f'{w}: texto que não é nota avisa e não cria item','Não reconheci itens' in t and await p.locator('#dlg .itens-fld .item-cmp').count()==0 and await cx.is_visible(), t[-200:])
            await p.locator('#dlg .cola-limpar').click(); await p.wait_for_timeout(200); ok(f'{w}: "Limpar" esvazia a caixa',await cx.input_value()=='')
            # dali a pessoa digita ou cola e toca em "Ler itens"
            await cx.fill(NOTA); ok(f'{w}: a caixa diz quantas linhas chegaram','linhas coladas' in await p.locator('#dlg .cola-conta').inner_text())
            await p.locator('#dlg button:has-text("Ler itens")').click(); await p.wait_for_timeout(700)
            ok(f'{w}: "Ler itens" continua funcionando','2 itens lidos' in await p.locator('#dlg .itens-fld').inner_text())
            await p.evaluate("document.getElementById('dlg').close()")
            # 4. Cancelar e ✕ fecham a caixa, esvaziam, e o foco volta ao botão
            for nome,sel in (('Cancelar','#dlg .itens-area button:has-text("Cancelar")'),('✕','#dlg .cola-x')):
                await p.evaluate("formGasto()"); await p.wait_for_timeout(400); await bt.click(); await p.wait_for_timeout(250); await cx.fill('abc'); await p.locator(sel).click(); await p.wait_for_timeout(250)
                ok(f'{w}: {nome} fecha a caixa, esvazia e devolve o foco ao botão',not await cx.is_visible() and await p.evaluate("document.querySelector('#dlg .nota-txt').value")=='' and await p.evaluate("/Colar (outra )?nota/.test(document.activeElement.textContent)"))
                await p.evaluate("document.getElementById('dlg').close()")
            # 5. navegador sem a função de colar: nada muda
            ok(f'{w}: sem erro de script',errs==[],errs[:3]); await br.close()
            br,p,errs=await abre(pw,w,semApi=True); bt=p.locator('#dlg button',has_text=re.compile('Colar (outra )?nota')).first
            await p.evaluate("formGasto()"); await p.wait_for_timeout(400); await bt.click(); await p.wait_for_timeout(300); await p.evaluate(COLA,NOTA); await p.wait_for_timeout(900)
            ok(f'{w}: navegador sem a função de colar: abre a caixa e lê o que for colado','2 itens lidos' in await p.locator('#dlg .itens-fld').inner_text() and errs==[],errs[:2])
            ov=await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()"); ok(f'{w}: sem rolagem lateral nem erro',ov<=0 and errs==[],[ov,errs[:2]]); await br.close()
    print('FALHAS:',F)
if __name__=="__main__": asyncio.run(main())
