"""v70: "Foto da nota" lê os itens do TEXTO da foto, no próprio aparelho (foto.js + vendor/tesseract).
Precisa de um servidor local (o leitor roda num Worker, que não abre de arquivo solto): este teste sobe um em 127.0.0.1.
As fotos são fictícias (testes/telas/fotos): loja, CNPJ e itens inventados."""
import asyncio,os,sys,socket,subprocess,time
from playwright.async_api import async_playwright
from comum import APP,CHROME,SEED
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:600])
    if not c:F.append(n)
FOTOS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'fotos')
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
MSG="(document.querySelector('#dlg .foto-msg')||{}).innerText||''"
async def espera(p):
    for _ in range(360):
        await p.wait_for_timeout(500); t=await p.evaluate(MSG)
        if t and not any(k in t for k in ('Lendo','Abrindo','Preparando')): return t
    return await p.evaluate(MSG)
async def novo(p,cat='Mercado'):
    await p.evaluate("document.querySelector('#dlg').open&&document.querySelector('#dlg').close();formGasto();0"); await p.wait_for_timeout(500)
    await p.evaluate("(k)=>{const c=document.getElementById('f-categoria');c.value=k;c.dispatchEvent(new Event('change'))}",cat); await p.wait_for_timeout(300)
async def main():
    s=socket.socket(); s.bind(('127.0.0.1',0)); porta=s.getsockname()[1]; s.close()
    srv=subprocess.Popen([sys.executable,'-m','http.server',str(porta),'--bind','127.0.0.1'],cwd=APP,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as pw:
            for w in (320,390):
                br=await pw.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
                ctx=await br.new_context(viewport={'width':w,'height':844},service_workers='block',is_mobile=True,has_touch=True); p=await ctx.new_page()
                async def rc(route): await route.fulfill(body='window.FINANCAS_CONFIG={}',content_type='application/javascript')
                await p.route('**/config.js*',rc)
                async def ab(route): await route.abort()
                await p.route('https://**',ab)
                errs=[]; fora=[]; envios=[]
                p.on('pageerror',lambda e:errs.append(str(e)[:300]))
                p.on('request',lambda r:(fora.append(r.url) if not r.url.startswith(('http://127.0.0.1','blob:','data:','https://fonts.')) else None,envios.append(r.url) if r.method!='GET' else None))
                await p.add_init_script("try{if(!localStorage.getItem('fin.lancar'))localStorage.setItem('fin.lancar','completo')}catch(e){}")  # v87: jeito Completo, o formulário inteiro
                await p.goto(f'http://127.0.0.1:{porta}/index.html'); await p.wait_for_timeout(1500); await p.evaluate(SEED); await p.wait_for_timeout(600)
                # botão à vista, sem abrir o QR code
                await novo(p)
                b=await p.evaluate("(()=>{const b=document.querySelector('#dlg .it-foto');if(!b)return null;const r=b.getBoundingClientRect();return [b.innerText,r.left>=0&&r.right<=innerWidth,Math.round(r.height),!!document.querySelector('#dlg input.foto-arq')]})()")
                ok(f'{w}: botão "Foto da nota" ao lado de "Colar nota", dentro da tela',b and b[0]=='Foto da nota' and b[1] and b[2]>=40 and b[3],b)
                # 1. foto boa (sem QR code): itens, valor, loja, data
                t0=time.time(); await p.locator('#dlg input.foto-arq').set_input_files(os.path.join(FOTOS,'cupom_ficticio.jpg')); t=await espera(p)
                ok(f'{w}: lê os 7 itens e diz que a soma fecha com o total','7 itens lidos da foto' in t and 'fecha com o total' in t and '174,18' in t,t[:300])
                ok(f'{w}: avisa que a foto não saiu do aparelho e pede para conferir','não foi enviada' in t and 'dê uma olhada' in t)
                v=await p.evaluate("[document.getElementById('f-valor').value.replace(/\\u00a0/g,' '),document.getElementById('f-descricao').value,document.getElementById('f-data').value]")
                ok(f'{w}: preenche valor, loja e data da nota',v==['R$ 174,18','MERCADO EXEMPLO LTDA','2026-12-20'],v)
                tx=await p.evaluate(T); ok(f'{w}: os itens aparecem na lista, com "Fecha com os 7 itens"','ARROZ TIPO 1 5KG' in tx.upper() and 'QUEIJO MUSSARELA' in tx.upper() and 'Fecha com os 7 itens' in tx,tx[:300])
                ok(f'{w}: sem rolagem lateral',await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()")<=0)
                await p.evaluate("(()=>{const b=[...document.querySelectorAll('#dlg button[type=submit]')].filter(e=>e.getClientRects().length);b[b.length-1].click()})()"); await p.wait_for_timeout(1200)
                g=await p.evaluate("(()=>{const g=rows('gastos').find(x=>x.descricao==='MERCADO EXEMPLO LTDA');if(!g)return null;const i=g.itens||[];return {valor:g.valor,n:i.length,soma:Math.round(i.reduce((a,x)=>a+x.total*100,0)),tom:i.find(x=>/TOMATE/.test(x.nome)),loja:g.nota&&g.nota.loja,cnpj:g.nota&&g.nota.cnpj,data:g.data,txt:JSON.stringify(g)}})()")
                ok(f'{w}: o gasto salva com os 7 itens, a soma certa, a loja e o CNPJ',g and g['valor']==174.18 and g['n']==7 and g['soma']==17418 and g['loja']=='MERCADO EXEMPLO LTDA' and g['cnpj']=='11222333000181' and g['data']=='2026-12-20',g)
                ok(f'{w}: quantidade, unidade e preço por quilo certos (0,755 kg a 7,99 = 6,03)',g and g['tom'] and [g['tom']['qtd'],g['tom']['un'],g['tom']['unit'],g['tom']['total']]==[0.755,'KG',7.99,6.03],g and g['tom'])
                # 2. já há itens: pergunta antes de trocar
                await novo(p); r=p.locator('#dlg .it-rapido'); await r.fill('sabao 5'); await r.press('Enter'); await p.wait_for_timeout(300)
                await p.locator('#dlg input.foto-arq').set_input_files(os.path.join(FOTOS,'cupom_ficticio.jpg')); t=await espera(p)
                ok(f'{w}: com item na lista, pergunta antes de trocar','troca o item que já está' in t and await p.locator('#dlg .foto-trocar').count()==1 and 'SABAO' in (await p.evaluate(T)).upper(),t[:200])
                await p.get_by_role('button',name='Manter os que já estão').click(); await p.wait_for_timeout(200)
                ok(f'{w}: "Manter" não muda nada','SABAO' in (await p.evaluate(T)).upper() and 'ARROZ TIPO' not in (await p.evaluate(T)).upper())
                await p.locator('#dlg input.foto-arq').set_input_files(os.path.join(FOTOS,'cupom_ficticio.jpg')); await espera(p); await p.locator('#dlg .foto-trocar').click(); await p.wait_for_timeout(600)
                li=await p.evaluate("(()=>{const f=document.querySelector('#dlg .itens-fld');return [f.innerText.toUpperCase().includes('ARROZ TIPO'),[...f.querySelectorAll('.itens-corpo *')].filter(e=>!e.children.length&&/SABAO/i.test(e.textContent)).map(e=>e.className+':'+e.textContent.slice(0,40)),(document.querySelector('#dlg .foto-msg').innerText||'').slice(0,120)]})()")
                ok(f'{w}: "Trocar pelos itens da foto" troca',li[0] and li[1]==[] and '7 itens lidos' in li[2],li)
                # 3. foto que não é nota: diz que não leu e não mexe em nada
                await novo(p); await p.locator('#dlg input.foto-arq').set_input_files(os.path.join(FOTOS,'nao_e_nota.jpg')); t=await espera(p)
                ok(f'{w}: foto que não é nota: avisa, dá as dicas e não inventa item','Não consegui ler os itens' in t and 'nota esticada' in t and await p.evaluate("document.getElementById('f-valor').value")=='' and 'itens lidos' not in await p.evaluate(T),t[:200])
                # 4. categoria que não pede itens ("só a nota"): a foto guarda a nota e o valor
                await novo(p,'Restaurante e delivery'); await p.locator('#dlg .pedir-nota').click(); await p.wait_for_timeout(300)
                await p.locator('#dlg input.foto-arq').set_input_files(os.path.join(FOTOS,'cupom_ficticio.jpg')); await espera(p); tx=await p.evaluate(T)
                ok(f'{w}: no modo "só a nota", a foto guarda a nota e preenche o valor','Nota guardada neste gasto' in tx and '174,18' in await p.evaluate("document.getElementById('f-valor').value"),tx[-300:])
                await p.evaluate("document.querySelector('#dlg').close()")
                ok(f'{w}: a foto não sai do aparelho (nenhum envio, nenhum endereço de fora)',fora==[] and envios==[],[fora[:3],envios[:3]])
                ok(f'{w}: sem erro de script',errs==[],errs[:3])
                if w==390:
                    await novo(p); await p.locator('#dlg input.foto-arq').set_input_files(os.path.join(FOTOS,'cupom_ficticio.jpg')); await espera(p); await p.evaluate("document.querySelector('#dlg .foto-msg').scrollIntoView({block:'start'})"); await p.wait_for_timeout(300); await p.screenshot(path='/tmp/foto70.png')
                await br.close()
    finally:
        srv.terminate()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
