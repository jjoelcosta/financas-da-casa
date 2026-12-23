"""v42: nota em contingência (a Fazenda responde "Chave não encontrada") e endereço da nota guardado para tentar depois."""
import asyncio
from playwright.async_api import async_playwright
from comum import abrir,APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:700])
    if not c:F.append(n)
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
FECHA="document.querySelector('#dlg').close();0"
# chave de exemplo (pública, de documentação), com o 35º número trocado para 9 e o dígito final recalculado na página
CH9="(()=>{const b='53230205901688000102650020002174989'.slice(0,34)+'9'+'18496398'.slice(0,8);let s=0,p=2;for(let i=42;i>=0;i--){s+=Number(b[i])*p;p=p===9?2:p+1}const r=11-(s%11);return b+(r>=10?0:r)})()"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear()
            await p.evaluate("modulo('nota');0"); await p.wait_for_timeout(400)
            ch=await p.evaluate(CH9)
            url='http://www.fazenda.df.gov.br/nfce/qrcode?p='+ch+'|2|1|21|45.90|6b2f4a7a2d3142675a6f6d6d6a4f5a31|1|ABCDEF0123'
            q=await p.evaluate("(u)=>{const q=Nota.lerQr(u);return [q.valida,q.contingencia,q.valor,q.data.slice(8),!!q.url]}",url)
            ok(f'{w}: o QR de contingência é reconhecido, com valor e dia',q==[True,True,45.9,'21',True],q)
            # salvar um gasto com QR lido e sem itens guarda o endereço
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(500)
            await p.evaluate("""(u)=>{const v={valor:45.9,categoria:'Farmácia',forma:'Pix',local:'A',descricao:'Farmácia Teste',data:hoje(),quem:'Ana',itens:{st:{itens:[],nota:null,apelidos:{},qr:Nota.lerQr(u),repetidaOk:'',tocados:new Set(),abertos:new Set()},n:0,pend:''}};
              const iv=prepararItens(v,null);const o=aplicarItens(Object.assign({id:'np1',criado:Date.now(),mes:S.mesHoje,ano:Number(S.mesHoje.slice(0,4))},v),iv);S.store['gastos:'+o.ano].push(o);memoSaldos=null;document.querySelector('#dlg').close();render(true)}""",url)
            await p.wait_for_timeout(500)
            g=await p.evaluate("(()=>{const g=rows('gastos').find(x=>x.id==='np1');return [g.notaPend&&g.notaPend.url,'itens' in g,'nota' in g]})()")
            ok(f'{w}: gasto salvo com QR e sem itens guarda o endereço da nota',g==[url,False,False],g)
            await p.evaluate("verGasto(rows('gastos').find(x=>x.id==='np1'));0"); await p.wait_for_timeout(400); t=await p.evaluate(T)
            a=await p.evaluate("(()=>{const a=document.querySelector('#dlg .vg-nota-pend');if(!a)return null;const r=a.getBoundingClientRect();return [a.href,a.target,a.rel,Math.round(r.left),Math.round(r.right),Math.round(r.height)]})()")
            ok(f'{w}: ao ver o gasto, explica e oferece tentar abrir a nota de novo',a and a[0]==url and a[1]=='_blank' and 'noopener' in a[2] and a[3]>=0 and a[4]<=w and a[5]>=40 and 'a Fazenda ainda não tinha os itens' in t and 'Adicionar itens' in t,[a,t[-400:]])
            await p.get_by_role('button',name='Adicionar itens').click(); await p.wait_for_timeout(500); t=await p.evaluate(T)
            ok(f'{w}: ao editar, o bloco da nota aparece com o botão de tentar de novo','Nota lida pelo QR code, ainda sem os itens' in t and 'Tentar abrir a nota na Fazenda' in t and await p.evaluate("document.querySelector('#dlg .qr-pend .qr-abrir').href")==url,t[:600])
            ov=await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()"); ok(f'{w}: sem rolagem lateral',ov<=0,ov)
            # salvar sem mexer mantém o endereço; salvar com itens tira
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(800)
            ok(f'{w}: salvar sem itens mantém o endereço guardado',await p.evaluate("rows('gastos').find(x=>x.id==='np1').notaPend.url")==url)
            await p.evaluate("formGasto(rows('gastos').find(x=>x.id==='np1'));0"); await p.wait_for_timeout(500)
            r=p.locator('#dlg .it-rapido'); await r.fill('dipirona 12,90; soro 33'); await r.press('Enter'); await p.wait_for_timeout(300)
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(800)
            g=await p.evaluate("(()=>{const g=rows('gastos').find(x=>x.id==='np1');return ['notaPend' in g,(g.itens||[]).length,g.valor]})()")
            ok(f'{w}: depois de lançar os itens, o endereço pendente sai',g==[False,2,45.9],g)
            # endereço que não é da Fazenda nunca vira link
            await p.evaluate("(()=>{const k='gastos:'+S.mesHoje.slice(0,4);S.store[k].push({id:'np2',criado:Date.now(),descricao:'Falsa',categoria:'Farmácia',forma:'Pix',local:'A',data:hoje(),mes:S.mesHoje,ano:Number(S.mesHoje.slice(0,4)),valor:5,quem:'Ana',notaPend:{chave:'1',url:'https://exemplo.com/qrcode?p=1'}});verGasto(rows('gastos').find(x=>x.id==='np2'))})();0"); await p.wait_for_timeout(400)
            ok(f'{w}: endereço que não é gov.br não vira link',await p.locator('#dlg .vg-nota-pend').count()==0 and await p.locator('#dlg a[href*="exemplo.com"]').count()==0)
            await p.evaluate(FECHA)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
