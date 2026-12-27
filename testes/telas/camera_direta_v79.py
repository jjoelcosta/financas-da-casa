# v79: "Ler QR code" e "Ler a nota fiscal" abrem a câmera no mesmo toque (antes abriam uma área com o botão "Câmera").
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
            ok(f'{w}: Fechar desliga a câmera e volta ao formulário, com "Abrir a câmera de novo"',not await p.evaluate(ABERTA) and await p.evaluate("document.querySelector('#dlg').open") and 'Abrir a câmera de novo' in await p.evaluate("document.querySelector('#dlg').innerText"))
            await p.locator('#dlg .it-qr').click(); await p.wait_for_timeout(900)
            ok(f'{w}: tocar de novo em "Ler QR code" abre a câmera outra vez',await p.evaluate(ABERTA) and await p.evaluate("window.__cam")==2)
            await p.locator('dialog.cam-tela .cam-fechar').click(); await p.wait_for_timeout(300)
            t=await p.evaluate("document.querySelector('#dlg').innerText")
            ok(f'{w}: "Colar nota" e "Foto da nota" continuam no formulário','Colar nota' in t and 'Foto da nota' in t)
            await p.evaluate("document.querySelector('#dlg').close()")
            # 2. gasto sem itens (Restaurante): um toque em "Ler a nota fiscal"
            await p.evaluate("window.__cam=0;formGasto();0"); await p.wait_for_timeout(500); await cat(p,'Restaurante e delivery')
            await p.locator('#dlg .pedir-nota').click(); await p.wait_for_timeout(900)
            ok(f'{w}: um toque em "Ler a nota fiscal" já abre a câmera',await p.evaluate(ABERTA) and await p.evaluate("window.__cam")==1,await p.evaluate("window.__cam"))
            await p.locator('dialog.cam-tela .cam-fechar').click(); await p.wait_for_timeout(300)
            ok(f'{w}: fechada a câmera, a "Foto da nota" continua à mão','Foto da nota' in await p.evaluate("document.querySelector('#dlg').innerText"))
            await p.evaluate("document.querySelector('#dlg').close()")
            # 3. câmera negada: aviso e alternativa
            await p.evaluate(CAM,True); await p.evaluate("formGasto();0"); await p.wait_for_timeout(500); await cat(p,'Mercado')
            await p.locator('#dlg .it-qr').click(); await p.wait_for_timeout(700); t=await p.evaluate("document.querySelector('#dlg').innerText")
            ok(f'{w}: câmera negada: avisa e aponta a "Foto da nota"',not await p.evaluate(ABERTA) and 'Não consegui abrir a câmera' in t and 'Foto da nota' in t,t[-300:])
            ok(f'{w}: sem erro de script',not [e for e in errs if 'fonts' not in e],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(falhas),falhas)
asyncio.run(main())
