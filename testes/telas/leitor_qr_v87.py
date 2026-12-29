# Lê de verdade um QR de nota (fictício) por uma câmera falsa: nota comum e em contingência (QR mais denso), com desfoque e inclinação,
# com o ZXing e sem ele (fica o jsQR). Confere também a troca de lente do iPhone, o zoom, a luz, um QR que não é de nota e a câmera desligada.
# Precisa de: pip install qrcode opencv-python-headless
import asyncio,sys,os,base64,threading,http.server
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import CHROME,SEED
import qrcode,numpy as np,cv2
PASTA=os.environ.get('APP') or os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else x)
    if not c: falhas.append(n)
def dv(c):
    s=0;p=2
    for x in reversed(c): s+=int(x)*p;p=2 if p==9 else p+1
    r=11-s%11;return '0' if r>=10 else str(r)
def chave(t): c='5326120000000000019165001000001234'+t+'12345678';return c+dv(c)
U='http://www.fazenda.df.gov.br/nfce/qrcode?p='
COMUM=U+chave('1')+'|2|1|1|'+'A1B2C3D4E5F60718293A4B5C6D7E8F9012345678'
CONT=U+chave('9')+'|2|1|15|88.90|'+'6A7B'*14+'|1|'+'A1B2C3D4E5F60718293A4B5C6D7E8F9012345678'
def quadro(t,tam,bl):
    q=qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_L,border=4,box_size=16);q.add_data(t);q.make()
    im=np.array(q.make_image().convert('L')).astype(np.uint8);W=im.shape[0];x,y,d=540-tam/2,845-tam/2,tam*.08
    M=cv2.getPerspectiveTransform(np.float32([[0,0],[W,0],[W,W],[0,W]]),np.float32([[x+d,y+d*.4],[x+tam,y],[x+tam-d*.5,y+tam],[x,y+tam-d]]))
    o=cv2.warpPerspective(im,M,(1080,1920),dst=np.full((1920,1080),205,np.uint8),borderMode=cv2.BORDER_TRANSPARENT,flags=cv2.INTER_AREA)*.62+45
    if bl:o=cv2.GaussianBlur(o,(0,0),bl)
    return 'data:image/jpeg;base64,'+base64.b64encode(cv2.imencode('.jpg',np.clip(o,0,255).astype(np.uint8))[1]).decode()
CAM="""async(src)=>{const im=new Image();im.src=src;await im.decode();window.__ped=[];window.__z=[];window.__par=0;
 const md=navigator.mediaDevices||{};try{Object.defineProperty(navigator,'mediaDevices',{value:md,configurable:true})}catch(_){}
 md.enumerateDevices=async()=>[{kind:'videoinput',deviceId:'a',label:'Câmera Traseira'},{kind:'videoinput',deviceId:'t',label:'Câmera Traseira Tripla'}];
 md.getUserMedia=async v=>{window.__ped.push(v.video.deviceId?v.video.deviceId.exact:'padrao');const c=document.createElement('canvas');c.width=1080;c.height=1920;const x=c.getContext('2d');
  const s=c.captureStream(15),t=s.getVideoTracks()[0],i=setInterval(()=>x.drawImage(im,0,0),60),p=t.stop.bind(t);x.drawImage(im,0,0);t.stop=()=>{window.__par++;clearInterval(i);p()};
  t.getCapabilities=()=>({zoom:{min:1,max:5},torch:true,focusMode:['continuous']});t.applyConstraints=async o=>{window.__z.push(o.advanced[0])};t.getSettings=()=>({deviceId:v.video.deviceId?'t':'a'});return s}}"""
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=PASTA,**k)
    def log_message(s,*a): pass
async def main():
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
    async with async_playwright() as pw:
        br=await pw.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
        for motor in (True,False):
            ctx=await br.new_context(viewport={'width':390,'height':844},service_workers='block',is_mobile=True,has_touch=True);p=await ctx.new_page();er=[];p.on('pageerror',lambda e:er.append(str(e)[:200]))
            async def cfgv(r): await r.fulfill(body='window.FINANCAS_CONFIG={}',content_type='application/javascript')
            async def ab(r): await r.abort()
            await p.route('**/config.js*',cfgv);await p.route('https://**',ab)
            if not motor: await p.route('**/zxing_reader*',ab)
            await p.goto(f'http://127.0.0.1:{srv.server_port}/index.html');await p.wait_for_timeout(1200);await p.evaluate(SEED);await p.wait_for_timeout(400)
            nm='ZXing' if motor else 'jsQR (sem o ZXing)'
            casos=[('nota comum',COMUM,650,1.2),('nota em contingência',CONT,650,1.2)]+([('contingência menor e desfocada',CONT,450,2.2)] if motor else [])
            for t,x,tam,bl in casos:
                await p.evaluate(CAM,quadro(x,tam,bl));await p.evaluate("formGasto(null,null,{detalhar:true});0");await p.wait_for_timeout(500)
                await p.evaluate("(()=>{const c=document.getElementById('f-categoria');c.value='Mercado';c.dispatchEvent(new Event('change'))})()");await p.wait_for_timeout(300)
                await p.evaluate("document.querySelector('#dlg .it-qr').click()")
                try: await p.wait_for_function("(document.querySelector('#dlg .qr-ok')||{}).innerText?.includes('Nota reconhecida')",timeout=9000);leu=True
                except Exception: leu=False
                ok(f'{nm}: lê o QR da {t}',leu,await p.evaluate("(document.querySelector('.cam-dica')||{}).textContent"))
                ok(f'{nm}: {t}: câmera desligada e fechada depois de ler',await p.evaluate("!document.querySelector('dialog.cam-tela')&&window.__par===window.__ped.length"),await p.evaluate("[window.__par,window.__ped]"))
                if t=='nota comum':
                    ok(f'{nm}: troca para a lente que foca de perto e começa em 2x',await p.evaluate("window.__ped.at(-1)==='t'&&window.__z.some(o=>o.zoom===2)"),await p.evaluate("[window.__ped,window.__z]"))
                await p.evaluate("document.querySelector('#dlg').close()");await p.wait_for_timeout(300)
            if motor:
                await p.evaluate(CAM,quadro('https://exemplo.com.br/cardapio',500,0));await p.evaluate("formGasto(null,null,{detalhar:true});0");await p.wait_for_timeout(400)
                await p.evaluate("(()=>{const c=document.getElementById('f-categoria');c.value='Mercado';c.dispatchEvent(new Event('change'))})()");await p.wait_for_timeout(300)
                await p.evaluate("document.querySelector('#dlg .it-qr').click()");await p.wait_for_timeout(2500)
                ok('QR que não é de nota: avisa na câmera e continua procurando',await p.evaluate("document.querySelector('dialog.cam-tela').open&&document.querySelector('.cam-dica').textContent.includes('não é de nota fiscal')"))
                cx=await p.evaluate("['.cam-zoom','.cam-fechar','.cam-luz'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.right,r.height]})")
                ok('Zoom, Fechar e Luz cabem lado a lado',cx[0][0]>=0 and cx[0][1]<=cx[1][0] and cx[1][1]<=cx[2][0] and cx[2][1]<=390 and min(c[2] for c in cx)>=44,cx)
                await p.locator('.cam-zoom').click();await p.locator('.cam-luz').click();await p.wait_for_timeout(200)
                ok('Zoom vai a 3x e a luz acende',await p.evaluate("document.querySelector('.cam-zoom').textContent==='3x'&&document.querySelector('.cam-luz').getAttribute('aria-pressed')==='true'&&window.__z.some(o=>o.torch===true)"))
                if os.environ.get('FOTO'): await p.screenshot(path=os.environ['FOTO'])
                await p.locator('.cam-fechar').click();await p.wait_for_timeout(500)
                ok('Fechar desliga a câmera no meio da leitura',await p.evaluate("!document.querySelector('dialog.cam-tela')&&window.__par===window.__ped.length"))
            ok(f'{nm}: sem erros',not er,er);await ctx.close()
    print('FALHAS:' if falhas else 'tudo certo',falhas or '')
asyncio.run(main())
