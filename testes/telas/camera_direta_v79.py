# v79: "Ler QR code" abre a câmera no mesmo toque. v80: "Ler a nota fiscal" NÃO abre a câmera; mostra os três jeitos de ler a nota.
# A câmera do teste é falsa (um canvas), para rodar sem aparelho. Se a câmera não abre, o aviso e a foto da nota continuam à mão.
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir
PASTA=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else x)
    if not c: falhas.append(n)
CAM="""(falha)=>{window.__cam=0;const md=navigator.mediaDevices||{};try{Object.defineProperty(navigator,'mediaDevices',{value:md,configurable:true})}catch(_){}
  md.getUserMedia=async()=>{window.__cam++;if(falha)throw new DOMException('negado','NotAllowedError');const c=document.createElement('canvas');c.width=640;c.height=480;c.getContext('2d').fillRect(0,0,640,480);return c.captureStream(5)}}"""
ABERTA="(()=>{const d=document.querySelector('dialog.cam-tela');return !!d&&d.open})()"
async def cat(p,k):
    await p.evaluate("(k)=>{const c=document.getElementById('f-categoria');c.value=k;c.dispatchEvent(new Event('change'))}",k); await p.wait_for_timeout(250)
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,PASTA,w); errs.clear()
            await p.evaluate("modulo('nota');0"); await p.wait_for_timeout(400); await p.evaluate(CAM,False)
            # 1. gasto com itens (Mercado): um toque em "Ler QR code"
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(500); await cat(p,'Mercado')
            await p.locator('#dlg .it-qr').click(); await p.wait_for_timeout(900)
            ok(f'{w}: um toque em "Ler QR code" já abre a câmera',await p.evaluate(ABERTA) and await p.evaluate("window.__cam")==1,await p.evaluate("[window.__cam,document.querySelector('#dlg .qr-res,#dlg .itens-area')?.innerText]"))
            ok(f'{w}: a tela da câmera tem a mira, a dica e o Fechar','Aponte para o QR code' in await p.evaluate("document.querySelector('dialog.cam-tela').innerText") and await p.locator('dialog.cam-tela .cam-fechar').is_visible())
            await p.locator('dialog.cam-tela .cam-fechar').click(); await p.wait_for_timeout(300)
            # v81: sem o botão "Abrir a câmera de novo": tenta-se de novo pelo próprio "Ler QR code", que recebe o foco quando a câmera fecha
            ok(f'{w}: Fechar desliga a câmera e volta ao formulário, sem botão de câmera à parte e com o foco no "Ler QR code"',not await p.evaluate(ABERTA) and await p.evaluate("document.querySelector('#dlg').open") and 'Abrir a câmera de novo' not in await p.evaluate("document.querySelector('#dlg').innerText") and await p.evaluate("document.activeElement===document.querySelector('#dlg .it-qr')"))
            await p.locator('#dlg .it-qr').click(); await p.wait_for_timeout(900)
            ok(f'{w}: tocar de novo em "Ler QR code" abre a câmera outra vez',await p.evaluate(ABERTA) and await p.evaluate("window.__cam")==2)
            await p.locator('dialog.cam-tela .cam-fechar').click(); await p.wait_for_timeout(300)
            t=await p.evaluate("document.querySelector('#dlg').innerText")
            ok(f'{w}: "Colar nota" e "Foto da nota" continuam no formulário','Colar nota' in t and 'Foto da nota' in t)
            await p.evaluate("document.querySelector('#dlg').close()")
            # 2. gasto sem itens (Restaurante): "Ler a nota fiscal" NÃO abre a câmera (v80); mostra os três jeitos, e só "Ler QR code" abre
            await p.evaluate("window.__cam=0;formGasto();0"); await p.wait_for_timeout(500); await cat(p,'Restaurante e delivery')
            await p.locator('#dlg .pedir-nota').click(); await p.wait_for_timeout(900)
            bts=await p.evaluate("[...document.querySelectorAll('#dlg .nota-bts>.nb-op')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return [e.innerText.trim(),Math.round(r.top),Math.round(r.width),r.height>=44&&r.right<=innerWidth,!!e.querySelector('svg')]})")
            ok(f'{w}: "Ler a nota fiscal" não abre a câmera',not await p.evaluate(ABERTA) and await p.evaluate("window.__cam")==0,await p.evaluate("window.__cam"))
            ok(f'{w}: mostra os três jeitos de ler a nota, com ícone, na mesma linha e do mesmo tamanho',[x[0] for x in bts]==['Ler QR code','Foto da nota','Colar nota'] and len({x[1] for x in bts})==1 and max(x[2] for x in bts)-min(x[2] for x in bts)<=1 and all(x[3] and x[4] for x in bts),bts)
            ok(f'{w}: não sobra o botão solto de câmera antes de pedir o QR code','Abrir a câmera de novo' not in await p.evaluate("[...document.querySelectorAll('#dlg *')].filter(e=>e.children.length===0&&e.getClientRects().length).map(e=>e.innerText).join('|')"))
            await p.locator('#dlg .it-qr').click(); await p.wait_for_timeout(900)
            ok(f'{w}: aí sim, "Ler QR code" abre a câmera',await p.evaluate(ABERTA) and await p.evaluate("window.__cam")==1)
            await p.locator('dialog.cam-tela .cam-fechar').click(); await p.wait_for_timeout(300)
            ok(f'{w}: "Detalhar os itens" continua no quadro da nota',await p.locator('#dlg .nota-detalhar').is_visible())
            await p.evaluate("document.querySelector('#dlg').close()")
            # os dois caminhos do gasto sem itens têm a mesma aparência
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(500); await cat(p,'Restaurante e delivery')
            pd=await p.evaluate("['.pedir-nota','.pedir-itens'].map(s=>{const e=document.querySelector('#dlg '+s),r=e.getBoundingClientRect(),c=getComputedStyle(e);return [Math.round(r.height),c.borderTopWidth,r.height>=44&&r.right<=innerWidth,!!e.querySelector('svg')]})")
            ok(f'{w}: "Ler a nota fiscal" e "Detalhar os itens" com a mesma aparência',pd[0][0]==pd[1][0] and pd[0][1]==pd[1][1]=='1px' and all(x[2] and x[3] for x in pd),pd)
            await p.evaluate("document.querySelector('#dlg').close()")
            # 3. câmera negada: aviso e alternativa
            await p.evaluate(CAM,True); await p.evaluate("formGasto();0"); await p.wait_for_timeout(500); await cat(p,'Mercado')
            await p.locator('#dlg .it-qr').click(); await p.wait_for_timeout(700); t=await p.evaluate("document.querySelector('#dlg').innerText")
            ok(f'{w}: câmera negada: avisa e aponta a "Foto da nota"',not await p.evaluate(ABERTA) and 'Não consegui abrir a câmera' in t and 'Foto da nota' in t,t[-300:])
            # 4. caixa de colar a nota (v80): título, botão grande de colar, contagem de linhas, Limpar e o passo a passo recolhido
            await p.evaluate("document.querySelector('#dlg').close();formGasto();0"); await p.wait_for_timeout(500); await cat(p,'Mercado')
            await p.locator('#dlg .it-colar').click(); await p.wait_for_timeout(600)
            cx=await p.evaluate("(()=>{const a=document.querySelector('#dlg .cola-area'),r=a.getBoundingClientRect(),v=s=>{const e=a.querySelector(s);return !!e&&e.getClientRects().length>0};return [!a.hidden,v('.cola-agora'),v('.nota-txt'),v('.cola-limpar'),a.querySelector('.cola-como').open,r.right<=innerWidth,a.querySelector('.cola-agora').getBoundingClientRect().height>=44,a.innerText]})()")
            ok(f'{w}: a caixa de colar abre com título, botão "Colar o texto copiado" e o campo; o passo a passo fica recolhido',cx[0] and cx[1] and cx[2] and not cx[3] and not cx[4] and cx[5] and cx[6] and 'Colar a nota' in cx[7] and 'Como copiar a nota na página da Fazenda' in cx[7],cx)
            await p.evaluate("(()=>{const x=document.querySelector('#dlg .nota-txt');x.value='ARROZ 5KG 27,90\\nFEIJAO 1KG 8,50\\nLEITE 1L 5,25';x.dispatchEvent(new Event('input'))})()"); await p.wait_for_timeout(200)
            ok(f'{w}: com texto no campo, diz quantas linhas chegaram e oferece Limpar','3 linhas coladas' in await p.locator('#dlg .cola-conta').inner_text() and await p.locator('#dlg .cola-limpar').is_visible() and not await p.locator('#dlg .cola-agora').is_visible())
            await p.locator('#dlg .cola-limpar').click(); await p.wait_for_timeout(200)
            ok(f'{w}: Limpar esvazia o campo e volta o botão de colar',await p.evaluate("document.querySelector('#dlg .nota-txt').value")=='' and await p.locator('#dlg .cola-agora').is_visible())
            await p.locator('#dlg .cola-como summary').click(); await p.wait_for_timeout(200)
            ok(f'{w}: o passo a passo abre com os três passos',await p.locator('#dlg .cola-como li').count()==3 and await p.locator('#dlg .cola-como li').first.is_visible())
            await p.evaluate("(()=>{const x=document.querySelector('#dlg .nota-txt');x.value='ARROZ 5KG 27,90\\nFEIJAO 1KG 8,50';x.dispatchEvent(new Event('input'))})()"); await p.locator('#dlg .cola-bts .btn.primary').click(); await p.wait_for_timeout(900)
            ok(f'{w}: "Ler itens" continua lendo o que foi colado','2 itens lidos' in await p.evaluate("document.querySelector('#dlg .itens-fld').innerText"),(await p.evaluate("document.querySelector('#dlg .itens-fld').innerText"))[-200:])
            await p.locator('#dlg .it-colar').click(); await p.wait_for_timeout(500); await p.locator('#dlg .cola-x').click(); await p.wait_for_timeout(200)
            ok(f'{w}: o ✕ fecha a caixa de colar',await p.evaluate("document.querySelector('#dlg .cola-area').hidden"))
            ok(f'{w}: sem erro de script',not [e for e in errs if 'fonts' not in e],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(falhas),falhas)
asyncio.run(main())
