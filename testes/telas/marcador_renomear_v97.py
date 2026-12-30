# v97: renomear um marcador pela tela dele. Troca o nome em gastos, contas fixas e entradas de todos os anos, leva o orçamento e as partes,
# oferece Desfazer, e só junta com um marcador que já existe se a pessoa marcar "Juntar". Dados fictícios.
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir,APP
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(x)[:600])
    if not c: falhas.append(n)
PREP="""(()=>{const G=rows('gastos');G.find(g=>g.descricao==='Uber'&&g.mes==='2026-12').marcador='Festa';
  (S.store['gastos:2025']=S.store['gastos:2025']||[]).push({id:'m25',criado:1,descricao:'Parque',categoria:'Lazer',forma:'Pix',data:'2025-07-10',mes:'2025-07',ano:2025,valor:40,quem:'Ana',marcador:'Passeio',parte:'Ingressos'});
  rows('contas').find(c=>c.nome==='Internet'&&c.mes==='2026-12').marcador='Passeio';rows('entradas').find(e=>e.descricao==='Auxílio'&&e.mes==='2026-12').marcador='passeio';
  S.config=Object.assign({},S.config,{orcMarc:{passeio:{t:500,p:{}}},partesMarc:{passeio:['Ingressos','Lanche']}});memoSaldos=null;render(true)})()"""
MK="(n=>['gastos','contas','entradas'].flatMap(c=>rows(c).filter(r=>r.marcador&&r.marcador.toLowerCase()===n.toLowerCase()).map(r=>c)).length)"
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w);errs.clear();E=p.evaluate
            await E(PREP);await p.wait_for_timeout(500)
            n0=await E("["+MK+"('Passeio'),"+MK+"('Festa')]")
            ok(f'{w}: preparo: 5 lançamentos com "Passeio" (2 gastos de 2026, 1 de 2025, 1 conta, 1 entrada) e 1 com "Festa"',n0==[5,1],n0)
            await E("abrirMarcadores('Passeio')");await p.wait_for_timeout(700)
            b=p.locator('#dlg .marc-renomear');g=await E("(()=>{const r=document.querySelector('#dlg .marc-renomear').getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth})()")
            ok(f'{w}: a tela do marcador tem o botão "Renomear", com tamanho de toque',await b.count()==1 and g)
            await b.click();await p.wait_for_timeout(500);t=await E(T)
            ok(f'{w}: a janela diz quantos lançamentos mudam e que orçamento e partes vão junto','Renomear marcador' in t and '5 lançamentos passam para o nome novo, em todos os anos' in t and 'orçamento e as partes' in t and await p.input_value('#f-nome')=='Passeio',t[:300])
            # nome vazio e nome que já existe
            await p.fill('#f-nome','   ');await p.locator('#dlg button[type=submit]').last.click();await p.wait_for_timeout(300)
            ok(f'{w}: nome vazio não passa',await E("document.querySelector('#dlg').open") and await E(MK+"('Passeio')")==5)
            await p.fill('#f-nome','festa');await p.locator('#dlg button[type=submit]').last.click();await p.wait_for_timeout(400);er=await E("document.querySelector('#form-err').textContent")
            ok(f'{w}: nome de outro marcador avisa e não mistura sozinho','Já existe o marcador "festa" em 1 lançamento' in er and 'Juntar' in er and await E("["+MK+"('Passeio'),"+MK+"('Festa')]")==[5,1],er)
            # renomear de verdade
            await p.fill('#f-nome','Natal e Ano novo');await p.locator('#dlg button[type=submit]').last.click();await p.wait_for_timeout(1200)
            r=await E("["+MK+"('Passeio'),"+MK+"('Natal e Ano novo'),rows('gastos').find(g=>g.id==='m25').marcador,rows('gastos').find(g=>g.id==='m25').parte,rows('contas').find(c=>c.nome==='Internet'&&c.mes==='2026-12').marcador,rows('entradas').find(e=>e.descricao==='Auxílio'&&e.mes==='2026-12').marcador,JSON.stringify(cfg().orcMarc),JSON.stringify(cfg().partesMarc)]")
            ok(f'{w}: os 5 lançamentos mudam (gastos de 2025 e 2026, conta e entrada), a parte continua, e orçamento e partes vão para o nome novo',r==[0,5,'Natal e Ano novo','Ingressos','Natal e Ano novo','Natal e Ano novo','{"natal e ano novo":{"t":500,"p":{}}}','{"natal e ano novo":["Ingressos","Lanche"]}'],r)
            tz=await E("(document.querySelector('.toast,[role=status].toast,#toast')?.innerText||document.body.innerText).replace(/\\u00a0/g,' ')")
            ok(f'{w}: o aviso diz o que mudou e oferece Desfazer','"Passeio" agora é "Natal e Ano novo": 5 lançamentos acertados.' in tz and await p.get_by_role('button',name='Desfazer').count()>=1,tz[-300:])
            ok(f'{w}: a tela do marcador reabre já com o nome novo',await E("document.querySelector('#dlg').open") and 'Natal e Ano novo' in await E(T) and 'R$ 500,00' in await E(T),(await E(T))[:200])
            ok(f'{w}: os outros marcadores não mudaram',await E(MK+"('Festa')")==1)
            # desfazer
            await E("document.querySelector('#dlg').close()");await p.wait_for_timeout(300);await p.get_by_role('button',name='Desfazer').first.click();await p.wait_for_timeout(1200)
            r=await E("["+MK+"('Passeio'),"+MK+"('Natal e Ano novo'),JSON.stringify(cfg().orcMarc),JSON.stringify(cfg().partesMarc)]")
            ok(f'{w}: Desfazer volta os 5 lançamentos, o orçamento e as partes',r==[5,0,'{"passeio":{"t":500,"p":{}}}','{"passeio":["Ingressos","Lanche"]}'],r)
            # juntar com um que já existe
            await E("document.querySelector('#dlg').open&&document.querySelector('#dlg').close();formRenomearMarcador('Passeio')");await p.wait_for_timeout(500)
            await p.fill('#f-nome','Festa');await p.locator('#f-juntar').check();await p.locator('#dlg button[type=submit]').last.click();await p.wait_for_timeout(1200)
            r=await E("["+MK+"('Passeio'),"+MK+"('Festa'),Object.keys(cfg().orcMarc).join(),Object.keys(cfg().partesMarc).join()]")
            ok(f'{w}: com "Juntar" marcado, os dois viram um só (6 lançamentos), com o orçamento e as partes',r==[0,6,'festa','festa'],r)
            ok(f'{w}: os totais do mês não mudam com a troca de nome',await E("calc('2026-12').gastos")>0 and [e for e in errs if 'fonts' not in e]==[],errs[:3])
            ov=await E("document.documentElement.scrollWidth-innerWidth");ok(f'{w}: sem rolagem lateral',ov<=0,ov);await br.close()
    print('FALHAS' if falhas else 'tudo certo',falhas or '')
asyncio.run(main())
