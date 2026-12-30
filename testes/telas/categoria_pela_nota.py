"""v46: categoria descoberta pela nota colada, sugestões e categorias novas."""
import asyncio
from playwright.async_api import async_playwright
from comum import abrir,APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:700])
    if not c:F.append(n)
def nota(loja,cnpj,itens):
    tot=sum(v for _,v in itens); br=lambda v:f'{v:.2f}'.replace('.',',')
    return f'{loja}\nCNPJ: {cnpj}\n'+''.join(f'{n} (Código: {i+1}) Qtde.:1 UN: UN Vl. Unit.: {br(v)} Vl. Total {br(v)}\n' for i,(n,v) in enumerate(itens))+f'Qtd. total de itens: {len(itens)}\nValor a pagar R$: {br(tot)}\n'
FARM=nota('DROGARIA TESTE LTDA','11.111.111/0001-11',[('DIPIRONA 500MG',8.5),('SHAMPOO 200ML',15)])
CESTA=nota('COMERCIAL XYZ LTDA','22.222.222/0001-22',[('ARROZ T1 5KG',25),('DETERGENTE',3),('BANANA PRATA',6),('PICANHA',60)])
POUCO=nota('ZZZ LTDA','33.333.333/0001-33',[('ARROZ',5),('QWERTY',50),('ASDFG',40)])
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
from comum import COLAR_NOTA as COLA  # v90: a nota é colada na caixa, não lida da área de transferência
cat=lambda p:p.evaluate("document.getElementById('f-categoria').value")
async def novo(p,t,antes=None):
    await p.evaluate("document.querySelector('#dlg').open&&document.querySelector('#dlg').close();formGasto();0"); await p.wait_for_timeout(500)
    if antes: await p.evaluate("(k)=>{const c=document.getElementById('f-categoria');c.value=k;c.dispatchEvent(new Event('change'))}",antes); await p.wait_for_timeout(200)
    await p.evaluate(COLA,t); await p.wait_for_timeout(1100); return await p.evaluate(T)
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear()
            t=await novo(p,FARM); ok(f'{w}: nota de drogaria escolhe Farmácia e avisa',await cat(p)=='Farmácia' and 'Categoria escolhida: Farmácia' in t and 'Categoria: Farmácia.' in t,[await cat(p),t[:600]])
            b=await p.evaluate("[...document.querySelectorAll('#dlg .sug-cat .btn')].map(e=>{const r=e.getBoundingClientRect();return [r.left>=0&&r.right<=innerWidth&&r.height>=40,e.textContent]})"); ok(f'{w}: outras opções em botões que cabem na tela',len(b)>=1 and all(x[0] for x in b),b)
            await p.locator('#dlg .sug-cat .btn').first.click(); await p.wait_for_timeout(200); ok(f'{w}: um toque troca a categoria',await cat(p)==b[0][1])
            t=await novo(p,CESTA); ok(f'{w}: cesta variada, loja desconhecida: Mercado',await cat(p)=='Mercado' and '4 de 4 itens' in t,[await cat(p),t[:500]])
            await p.evaluate("(()=>{const c=document.getElementById('f-categoria');c.value='Casa e manutenção';c.dispatchEvent(new Event('change'))})()")
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            await p.evaluate("(()=>{const g=rows('gastos').find(x=>x.nota&&x.nota.cnpj==='22222222000122');g.descricao='outro nome'})()")
            t=await novo(p,CESTA.replace('COMERCIAL XYZ LTDA','NOME DIFERENTE')); ok(f'{w}: aprende: mesma loja (CNPJ) repete a categoria que a pessoa escolheu',await cat(p)=='Casa e manutenção' and 'última compra nesta loja' in t,[await cat(p),t[:500]])
            t=await novo(p,FARM,'Pets'); ok(f'{w}: não troca a categoria escolhida à mão, só sugere',await cat(p)=='Pets' and 'Pela nota parece ser: Farmácia' in t,[await cat(p),t[:500]])
            d=await p.evaluate("(()=>{document.querySelector('#dlg').close();formGasto();const v=document.getElementById('f-categoria').value;return v})()")
            t=await novo(p,POUCO); ok(f'{w}: pouca pista: não escolhe sozinha, só sugere',await cat(p)==d and ('Talvez seja: Mercado' in t or 'Categoria escolhida: Mercado' in t),[d,await cat(p),t[:400]])
            ov=await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()"); ok(f'{w}: sem rolagem lateral',ov<=0,ov)
            # categorias novas entram na lista antiga, uma vez; tirar em Ajustes vale
            await p.evaluate("document.querySelector('#dlg').close();S.config=Object.assign({},S.config,{categorias:['Mercado','Farmácia','Minha','Outros']});delete S.config.catsV;0")
            r=await p.evaluate("(async()=>{const a=cfg().categorias;await saveConfig(f=>Object.assign({},f,{categorias:f.categorias.filter(x=>x!=='Ótica')}));const b=cfg().categorias;return [a.length,a.includes('Ótica'),a[a.length-1],b.includes('Ótica'),b.includes('Minha'),b.includes('Feira e hortifruti'),S.config.catsV]})()")
            ok(f'{w}: lista antiga ganha as novas e o que for tirado não volta',r[0]>4 and r[1:6]==[True,'Outros',False,True,True] and isinstance(r[6],int) and r[6]>=46,r)  # o número de categorias novas e a versão da lista crescem com o app
            await p.evaluate("formGasto();0"); await p.wait_for_timeout(400)
            g=await p.evaluate("(()=>{const s=document.getElementById('f-categoria');return [[...s.querySelectorAll('optgroup')].map(x=>x.label),s.options.length,cfg().categorias.length]})()"); ok(f'{w}: lista completa em grupos, sem perder nenhuma','Alimentação' in g[0] and 'Outras' in g[0] and g[1]==g[2],g)
            await p.evaluate("document.querySelector('#dlg').close();0"); ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3]); 
            if w==390: 
                await novo(p,FARM); await p.evaluate("document.querySelector('#dlg .sug-cat').scrollIntoView({block:'center'})"); await p.wait_for_timeout(300); await p.screenshot(path='/tmp/cat.png')
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
