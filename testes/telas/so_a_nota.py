"""v43: ler só a nota fiscal (sem detalhar itens) em qualquer gasto."""
import asyncio
from playwright.async_api import async_playwright
from comum import abrir,APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:700])
    if not c:F.append(n)
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
VIS="(s)=>{const e=document.querySelector('#dlg '+s);return !!e&&e.getClientRects().length>0}"
# nota fictícia (chave fictícia, com dígito verificador calculado)
CH='53230211222333000181650020002174981849639912'
URL='http://www.fazenda.df.gov.br/nfce/qrcode?p='+CH+'|2|1|1|ABCDEF0123'
NOTA="""LANCHONETE TESTE LTDA
CNPJ: 05.901.688/0001-02
X-SALADA (Código: 11) Qtde.:2 UN: UN Vl. Unit.: 18,00 Vl. Total 36,00
SUCO LARANJA (Código: 12) Qtde.:1 UN: UN Vl. Unit.: 9,90 Vl. Total 9,90
Qtd. total de itens: 2
Valor a pagar R$: 45,90
Chave de acesso:
5323 0211 2223 3300 0181 6500 2000 2174 9818 4963 9912
"""
async def cat(p,k):
    await p.evaluate("(k)=>{const c=document.getElementById('f-categoria');c.value=k;c.dispatchEvent(new Event('change'))}",k); await p.wait_for_timeout(250)
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear()
            await p.evaluate("modulo('nota');0"); await p.wait_for_timeout(400)
            # 1. categoria sem itens: dois caminhos
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(500); await cat(p,'Restaurante e delivery')
            ok(f'{w}: categoria sem itens oferece "Ler a nota fiscal" e "Detalhar os itens"',await p.evaluate(VIS,'.pedir-nota') and await p.evaluate(VIS,'.pedir-itens') and not await p.evaluate(VIS,'.it-rapido'))
            b=await p.evaluate("[...document.querySelectorAll('#dlg .pedir-itens-fld .btn')].map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(r.height)]})")
            ok(f'{w}: os dois botões cabem na tela e têm altura de toque',all(x[0]>=0 and x[1]<=w and x[2]>=40 for x in b),b)
            await p.locator('#dlg .pedir-nota').click(); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: "Ler a nota fiscal" abre a câmera e a foto, sem o campo de itens',await p.evaluate(VIS,'.qr-video')==False and 'Foto da nota' in t and 'Nota fiscal' in t and not await p.evaluate(VIS,'.it-rapido') and await p.evaluate(VIS,'.nota-detalhar') and 'Fica guardada só a nota' in t,t[-600:])
            # 2. colar a nota: só a nota fica, valor e loja preenchidos
            await p.evaluate("(t)=>{const b=[...document.querySelectorAll('#dlg .btn')].find(e=>/^Colar/.test(e.textContent));navigator.clipboard.readText=async()=>t;b.click()}",NOTA); await p.wait_for_timeout(1500); t=await p.evaluate(T)
            v=await p.evaluate("[document.querySelector('#f-valor').value,document.querySelector('#f-descricao').value]")
            ok(f'{w}: nota colada preenche o valor e mostra o que ficou guardado','45,90' in v[0] and 'Nota guardada neste gasto' in t and 'LANCHONETE TESTE' in t.upper() and 'Guardar também os 2 itens' in t and not await p.evaluate(VIS,'.it-rapido'),[v,t[-500:]])
            ok(f'{w}: nada escrito como "null" ou "undefined" na tela','null' not in t and 'undefined' not in t,t[-300:])
            ov=await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()"); ok(f'{w}: sem rolagem lateral',ov<=0,ov)
            await p.evaluate("(()=>{const d=document.querySelector('#f-descricao');if(!d.value){d.value='Lanchonete';d.dispatchEvent(new Event('input'))}})()")
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            g=await p.evaluate("(()=>{const g=rows('gastos').filter(x=>x.nota&&x.nota.chave==='"+CH+"')[0];return g?[g.valor,'itens' in g,g.nota.loja,g.nota.total,g.nota.cnpj,'notaPend' in g,g.id]:null})()")
            ok(f'{w}: o gasto salva só a nota (loja, chave, total), sem itens',bool(g) and g[0]==45.9 and g[1]==False and 'LANCHONETE' in (g[2] or '').upper() and g[3]==45.9 and g[5]==False,g)
            gid=g[6] if g else ''
            # 3. ver o gasto
            await p.evaluate("(id)=>{verGasto(rows('gastos').find(x=>x.id===id))}",gid); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: ao ver, mostra a nota e diz que não há itens','Nota fiscal' in t and 'nº 217498' in t and 'guarda só a nota fiscal, sem os itens' in t and 'Nota e itens' in t,t[-500:])
            # 4. editar: continua no modo nota; salvar sem mexer mantém
            await p.get_by_role('button',name='Nota e itens').click(); await p.wait_for_timeout(500); t=await p.evaluate(T)
            ok(f'{w}: ao editar, continua só a nota (sem campo de itens)','Nota guardada neste gasto' in t and not await p.evaluate(VIS,'.it-rapido') and 'Detalhar os itens' in t,t[-500:])
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            ok(f'{w}: salvar sem mexer mantém a nota',await p.evaluate("(id)=>{const g=rows('gastos').find(x=>x.id===id);return !!g.nota&&g.nota.chave==='"+CH+"'&&!('itens' in g)}",gid))
            # 5. nota repetida avisa
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(500); await cat(p,'Restaurante e delivery'); await p.locator('#dlg .pedir-nota').click(); await p.wait_for_timeout(300)
            await p.evaluate("(t)=>{const b=[...document.querySelectorAll('#dlg .btn')].find(e=>/^Colar/.test(e.textContent));navigator.clipboard.readText=async()=>t;b.click()}",NOTA); await p.wait_for_timeout(1500)
            await p.evaluate("(()=>{const d=document.querySelector('#f-descricao');if(!d.value){d.value='Lanchonete';d.dispatchEvent(new Event('input'))}})()")
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(700); t=await p.evaluate(T)
            ok(f'{w}: a mesma nota lançada de novo avisa antes de salvar','Esta nota já foi lançada' in t,t[-400:])
            # 6. "Guardar também os itens" volta a detalhar
            await p.locator('#dlg .nota-detalhar').click(); await p.wait_for_timeout(600); t=await p.evaluate(T)
            ok(f'{w}: "Guardar também os itens" traz os itens lidos para a lista','2 itens' in t and 'SALADA' in t.upper() and await p.evaluate(VIS,'.nota-so'),t[-600:])
            await p.locator('#dlg .nota-so').click(); await p.wait_for_timeout(400)
            ok(f'{w}: "Guardar só a nota, sem os itens" volta ao modo nota',not await p.evaluate(VIS,'.it-rapido') and 'Nota guardada neste gasto' in await p.evaluate(T))
            await p.locator('#dlg .nota-tirar').click(); await p.wait_for_timeout(300); t=await p.evaluate(T)
            ok(f'{w}: "Tirar a nota" limpa a nota','Nota guardada neste gasto' not in t and 'Fica guardada só a nota' in t,t[-300:])
            await p.evaluate("document.querySelector('#dlg').close();0")
            # 7. só o QR (sem colar): guarda a chave e o endereço; ver o gasto oferece abrir
            await p.evaluate("""(u)=>{const v={valor:20,categoria:'Combustível',forma:'Pix',local:'A',descricao:'Posto Teste',data:hoje(),quem:'Ana',itens:{st:{itens:[],nota:null,apelidos:{},qr:Nota.lerQr(u.replace('9893|','9893|').replace('"""+CH+"""','"""+CH+"""')),soNota:true,lidos:[],repetidaOk:'"""+CH+"""'},n:0,pend:''}};
              const iv=prepararItens(v,null);const o=aplicarItens(Object.assign({id:'sn2',criado:Date.now(),mes:S.mesHoje,ano:Number(S.mesHoje.slice(0,4))},v),iv);S.store['gastos:'+o.ano].push(o);memoSaldos=null;render(true)}""",URL); await p.wait_for_timeout(400)
            g=await p.evaluate("(()=>{const g=rows('gastos').find(x=>x.id==='sn2');return [g.nota&&g.nota.chave,g.nota&&g.nota.url,'itens' in g,'notaPend' in g]})()")
            ok(f'{w}: só o QR lido guarda a chave e o endereço da nota',g==[CH,URL,False,False],g)
            await p.evaluate("verGasto(rows('gastos').find(x=>x.id==='sn2'));0"); await p.wait_for_timeout(400)
            a=await p.evaluate("(()=>{const a=document.querySelector('#dlg .vg-nota-abrir');return a?[a.href,a.target]:null})()")
            ok(f'{w}: ao ver, oferece abrir a nota na Fazenda',a==[URL,'_blank'],a)
            await p.evaluate("document.querySelector('#dlg').close();0")
            # 8. categoria com itens continua igual, e pode trocar para só a nota depois de ler
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(500); await cat(p,'Mercado')
            ok(f'{w}: Mercado continua abrindo com o campo de itens',await p.evaluate(VIS,'.it-rapido') and not await p.evaluate(VIS,'.pedir-nota') and 'Tem nota fiscal? Ela traz os itens de uma vez' in await p.evaluate(T))
            await p.evaluate("document.querySelector('#dlg').close();0")
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
