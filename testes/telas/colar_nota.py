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
async def copia(p,t): await p.evaluate("t=>navigator.clipboard.writeText(t)",t)
itens="(()=>[...document.querySelectorAll('#dlg .itens-fld input.it-nome, #dlg .itens-fld .it-nome input')].map(e=>e.value))()"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abre(pw,w)
            # 1. nota copiada: um toque lê os itens
            await p.evaluate("formGasto()"); await p.wait_for_timeout(400); await copia(p,NOTA)
            await p.locator('#dlg button',has_text=re.compile('Colar (outra )?nota')).first.click(); await p.wait_for_timeout(1200)
            t=(await p.locator('#dlg .itens-fld').inner_text()).replace('\xa0',' ')
            nomes=await p.evaluate("[...document.querySelectorAll('#dlg .itens-fld .item-cmp .ic-n>span')].map(e=>e.textContent).filter(v=>/ARROZ|LEITE/.test(v))")
            ok(f'{w}: nota copiada: um toque em "Colar nota" já traz os itens','2 itens lidos' in t and len(nomes)>=2, t[:300])
            ok(f'{w}: valor sugerido e caixa de texto fechada','20,26' in (await p.evaluate("document.getElementById('f-valor').value")) and not await p.locator('#dlg .itens-fld textarea').is_visible())
            # 2. com itens na lista, colar outra pede confirmação antes de trocar
            await copia(p,NOTA.replace('12,90 12,90','13,90 13,90').replace('20,26','21,26'))
            await p.locator('#dlg button',has_text=re.compile('Colar (outra )?nota')).first.click(); await p.wait_for_timeout(900)
            t=(await p.locator('#dlg .itens-fld').inner_text()).replace('\xa0',' ')
            ok(f'{w}: com itens na lista, pede o segundo toque antes de trocar','Isso troca os 2 itens' in t, t[-300:])
            await p.locator('#dlg button:has-text("Ler itens")').click(); await p.wait_for_timeout(700)
            v=(await p.locator('#dlg .itens-lista').inner_text()).replace('\xa0',' ')
            ok(f'{w}: segundo toque troca os itens','R$ 13,90' in v, v[:200])
            await p.evaluate("document.getElementById('dlg').close()")
            # 3. copiado que não é nota: não aparece na tela
            await p.evaluate("formGasto()"); await p.wait_for_timeout(400); await copia(p,'minha-senha-secreta-123 não é nota')
            await p.locator('#dlg button',has_text=re.compile('Colar (outra )?nota')).first.click(); await p.wait_for_timeout(1000)
            t=await p.locator('#dlg .itens-fld').inner_text(); tv=await p.locator('#dlg .itens-fld textarea').input_value()
            ok(f'{w}: texto copiado que não é nota não fica na tela','não parece o texto de uma nota' in t and tv=='' and 'senha' not in t and await p.locator('#dlg .itens-fld textarea').is_visible(), [t[-200:],tv])
            # dali a pessoa cola à mão e lê normalmente
            await p.locator('#dlg .itens-fld textarea').fill(NOTA); await p.locator('#dlg button:has-text("Ler itens")').click(); await p.wait_for_timeout(700)
            ok(f'{w}: colar à mão continua funcionando','2 itens lidos' in await p.locator('#dlg .itens-fld').inner_text())
            await p.evaluate("document.getElementById('dlg').close()")
            # 4. nada copiado: abre a caixa
            await p.evaluate("formGasto()"); await p.wait_for_timeout(400); await copia(p,'')
            await p.locator('#dlg button',has_text=re.compile('Colar (outra )?nota')).first.click(); await p.wait_for_timeout(700)
            ok(f'{w}: nada copiado: abre a caixa para colar',await p.locator('#dlg .itens-fld textarea').is_visible())
            ok(f'{w}: sem erro de script',errs==[],errs[:3]); await br.close()
            # 5. permissão negada e navegador sem a função: abre a caixa, como antes
            for nome,kw in (('permissão negada',dict(perm=False)),('navegador sem a função de colar',dict(semApi=True))):
                br,p,errs=await abre(pw,w,**kw)
                await p.evaluate("formGasto()"); await p.wait_for_timeout(400)
                await p.locator('#dlg button',has_text=re.compile('Colar (outra )?nota')).first.click(); await p.wait_for_timeout(900)
                vis=await p.locator('#dlg .itens-fld textarea').is_visible()
                await p.locator('#dlg .itens-fld textarea').fill(NOTA); await p.locator('#dlg button:has-text("Ler itens")').click(); await p.wait_for_timeout(700)
                ok(f'{w}: {nome}: abre a caixa e lê o que for colado à mão',vis and '2 itens lidos' in await p.locator('#dlg .itens-fld').inner_text() and errs==[],errs[:2])
                await br.close()
            # 6. iPhone: a resposta só vem quando a pessoa toca no balão "Colar"; a caixa tem de abrir no primeiro toque e não fechar nos seguintes
            br,p,errs=await abre(pw,w); bt=p.locator('#dlg button',has_text=re.compile('Colar (outra )?nota')).first; cx=p.locator('#dlg .itens-fld textarea')
            await p.evaluate("window.__p=[];navigator.clipboard.readText=()=>new Promise((ok,no)=>__p.push({ok,no}));formGasto();0"); await p.wait_for_timeout(700)
            await bt.click(); vis=await p.evaluate("!document.querySelector('#dlg .nota-txt').closest('.itens-area').hidden")
            ok(f'{w}: a caixa abre no primeiro toque, sem esperar a resposta do aparelho',vis and 'toque nele' in await p.locator('#dlg .cola-dica').inner_text())
            for _ in range(3): await bt.click(); await p.wait_for_timeout(200)
            ok(f'{w}: tocar várias vezes não fecha a caixa',await cx.is_visible())
            await p.evaluate("t=>{__p.slice(0,-1).forEach(x=>x.no(new Error('x')));__p[__p.length-1].ok(t)}",NOTA); await p.wait_for_timeout(700)
            ok(f'{w}: quando o aparelho responde, os itens entram uma vez só','2 itens lidos' in await p.locator('#dlg .itens-fld').inner_text() and not await cx.is_visible())
            await p.evaluate("document.getElementById('dlg').close();__p.length=0;formGasto();0"); await p.wait_for_timeout(600)
            await bt.click(); await p.wait_for_timeout(250); await p.evaluate("__p[0].no(new Error('negado'))"); await p.wait_for_timeout(300)
            ok(f'{w}: sem permissão, a caixa fica aberta e ensina a colar',await cx.is_visible() and 'Toque e segure' in await p.locator('#dlg .cola-dica').inner_text())
            await p.evaluate("t=>{const x=document.querySelector('#dlg .nota-txt');x.value=t;x.dispatchEvent(new Event('paste'))}",NOTA); await p.wait_for_timeout(700)
            ok(f'{w}: colar à mão já lê a nota, sem tocar em "Ler itens"','2 itens lidos' in await p.locator('#dlg .itens-fld').inner_text())
            await p.evaluate("document.getElementById('dlg').close();__p.length=0;formGasto();0"); await p.wait_for_timeout(600)
            await bt.click(); await p.wait_for_timeout(250); await p.locator('#dlg .itens-area button:has-text("Cancelar")').click(); await p.evaluate("t=>__p[0].ok(t)",NOTA); await p.wait_for_timeout(500)
            ok(f'{w}: depois de Cancelar, uma resposta atrasada não entra','itens lidos' not in await p.locator('#dlg .itens-fld').inner_text() and not await cx.is_visible())
            # 7. o pedido do iPhone trava a tela: a caixa tem de estar desenhada ANTES do pedido
            await p.evaluate("document.getElementById('dlg').close();window.__f=0;window.__q=null;navigator.clipboard.readText=()=>{window.__q=window.__f;return new Promise((ok,no)=>setTimeout(()=>no(new Error('x')),50))};formGasto();0"); await p.wait_for_timeout(600)
            await p.evaluate("(()=>{const b=[...document.querySelectorAll('#dlg button')].find(e=>/^Colar (outra )?nota/.test(e.textContent));b.click();const v=()=>{const a=document.querySelector('#dlg .nota-txt');if(a&&a.getClientRects().length)window.__f++;if(window.__f<40)requestAnimationFrame(v)};requestAnimationFrame(v)})()"); await p.wait_for_timeout(700)
            q=await p.evaluate("window.__q"); ok(f'{w}: a caixa é desenhada antes de pedir o que foi copiado',q is not None and q>=1,q)
            ov=await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()"); ok(f'{w}: sem rolagem lateral nem erro',ov<=0 and errs==[],[ov,errs[:2]]); await br.close()
    print('FALHAS:',F)
if __name__=="__main__": asyncio.run(main())
