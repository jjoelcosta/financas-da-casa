# v98: unidade de medida dos itens. Campos para lançar item sem nota (quantidade, medida, preço por medida e total, com o terceiro valor
# calculado), os mesmos campos para corrigir item lido da nota, mais medidas (grama, mililitro, metro, dúzia, pacote/caixa/fardo com
# "quantas vêm"), a frase de conferência, o aviso de medida desconhecida, combustível a litro e dado antigo com "KGS"/"LTS". Dados fictícios.
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir,APP,aba
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(x)[:700])
    if not c: falhas.append(n)
V=lambda s:"(document.querySelector('#dlg %s')||{}).value"%s
TX=lambda s:"((document.querySelector('#dlg %s')||{}).innerText||'').replace(/\\u00a0/g,' ').replace(/\\s+/g,' ').trim()"%s
async def cat(p,k):
    await p.evaluate("(k)=>{const c=document.getElementById('f-categoria');c.value=k;c.dispatchEvent(new Event('change'))}",k); await p.wait_for_timeout(250)
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear(); E=p.evaluate; W=p.wait_for_timeout
            C=lambda s:p.locator('#dlg .it-campos '+s)
            async def novo(nome,qtd=None,un=None,pu=None,tot=None,por=None):
                await C('.it-novo-nome').fill(nome)
                if un: await C('.it-uns').select_option(un)
                if qtd is not None: await C('.it-qtd').fill(qtd)
                if por is not None: await C('.it-por').fill(por)
                if pu is not None: await C('.it-pu').fill(pu)
                if tot is not None: await C('.it-tot').fill(tot)
                await W(120)
            await E("formGasto();0"); await W(500); await cat(p,'Mercado')
            # ---- o botão e os campos
            ok(f'{w}: sem nota, aparece o botão "Preencher em campos" junto da linha rápida',await p.locator('#dlg .it-campos-bt').is_visible() and await p.locator('#dlg .it-rapido').is_visible())
            await p.locator('#dlg .it-campos-bt').click(); await W(400)
            ops=await E("[...document.querySelectorAll('#dlg .it-campos .it-uns option')].map(o=>o.textContent)")
            ok(f'{w}: os campos são item, quantidade, medida, preço e total; a medida tem dez opções',ops==['unidade','quilo','grama','litro','mililitro','metro','dúzia','pacote','caixa','fardo'] and all([await C(s).is_visible() for s in ('.it-novo-nome','.it-qtd','.it-uns','.it-pu','.it-tot')]),ops)
            ok(f'{w}: "Quantas vêm em cada" fica escondido na unidade',not await C('.it-por').is_visible())
            # ---- quilo: quantidade e preço do quilo calculam o total
            await novo('contra filé','1,25','KG','49,92')
            ok(f'{w}: 1,25 kg a R$ 49,92 o quilo: o total sai sozinho (62,40) e o rótulo é "Preço do quilo"',await E(V('.it-campos .it-tot'))=='62,40' and 'Preço do quilo' in await E(TX('.it-campos .item-sub3')),[await E(V('.it-campos .it-tot')),await E(TX('.it-campos .item-sub3'))])
            ok(f'{w}: a frase de conferência diz como o item conta',await E(TX('.it-campos .it-conta'))=='Conta como 1,25 kg a R$ 49,92 o quilo.',await E(TX('.it-campos .it-conta')))
            await C('.it-campos-add').click(); await W(500)
            l=await E("[...document.querySelectorAll('#dlg .item-cmp .ic-n')].map(e=>e.innerText.replace(/\\u00a0/g,' ').replace(/\\n+/g,' | '))")
            ok(f'{w}: o item entra na lista com a medida ("1,25 kg × R$ 49,92") e o valor do gasto acompanha',len(l)==1 and 'Contra filé' in l[0] and '1,25 kg × R$ 49,92' in l[0] and '62,40' in (await E("document.getElementById('f-valor').value")),[l,await E("document.getElementById('f-valor').value")])
            ok(f'{w}: os campos ficam prontos para o próximo item',await E(V('.it-campos .it-novo-nome'))=='' and await E(V('.it-campos .it-tot'))=='' and await C('.it-novo-nome').is_visible())
            # ---- total digitado calcula o preço; mexer na quantidade refaz o que não foi digitado por último
            await novo('banana','2','KG',None,'10,00')
            ok(f'{w}: 2 kg por R$ 10,00 no total: o preço do quilo sai sozinho (5,00)',await E(V('.it-campos .it-pu'))=='5,00',await E(V('.it-campos .it-pu')))
            await C('.it-qtd').fill('4'); await W(100)
            ok(f'{w}: com o total digitado por último, mudar a quantidade refaz o preço (2,50), não o total',await E(V('.it-campos .it-pu'))=='2,50' and await E(V('.it-campos .it-tot'))=='10,00')
            await C('.it-pu').fill('3,00'); await C('.it-qtd').fill('2'); await W(100)
            ok(f'{w}: com o preço digitado por último, mudar a quantidade refaz o total (6,00)',await E(V('.it-campos .it-tot'))=='6,00',await E(V('.it-campos .it-tot')))
            await C('.it-campos-add').click(); await W(400)
            # ---- grama: pede o preço do quilo
            await novo('presunto','300','G','39,90')
            ok(f'{w}: 300 g a R$ 39,90 o quilo dão R$ 11,97, e conta como 0,3 kg',await E(V('.it-campos .it-tot'))=='11,97' and await E(TX('.it-campos .it-conta'))=='Conta como 0,3 kg a R$ 39,90 o quilo.',[await E(V('.it-campos .it-tot')),await E(TX('.it-campos .it-conta'))])
            await C('.it-campos-add').click(); await W(400)
            # ---- fardo com 12 latas de 350 ml
            await novo('cerveja lata 350ml','1','FD',None,'42,00','12')
            ok(f'{w}: fardo mostra "Quantas vêm em cada"; 1 fardo com 12 latas de 350 ml conta como 4,2 L a R$ 10,00 o litro',await C('.it-por').is_visible() and await E(TX('.it-campos .it-conta'))=='Conta como 4,2 L a R$ 10,00 o litro.',await E(TX('.it-campos .it-conta')))
            await C('.it-campos-add').click(); await W(400)
            # ---- dúzia e metro
            await novo('ovos brancos','2','DZ',None,'24,00')
            ok(f'{w}: 2 dúzias de ovos contam como 24 unidades a R$ 1,00',await E(TX('.it-campos .it-conta'))=='Conta como 24 un a R$ 1,00 a unidade.' and 'Preço da dúzia' in await E(TX('.it-campos .item-sub3')),await E(TX('.it-campos .it-conta')))
            await C('.it-campos-add').click(); await W(400)
            await novo('tecido de algodão','2,5','M','20,00')
            ok(f'{w}: 2,5 metros a R$ 20,00 o metro dão R$ 50,00',await E(V('.it-campos .it-tot'))=='50,00' and await E(TX('.it-campos .it-conta'))=='Conta como 2,5 m a R$ 20,00 o metro.',[await E(V('.it-campos .it-tot')),await E(TX('.it-campos .it-conta'))])
            await C('.it-campos-add').click(); await W(400)
            # ---- sem nome ou sem valor não entra
            await C('.it-campos-add').click(); await W(150)
            ok(f'{w}: sem nome, avisa e não adiciona',await E(TX('.it-campos-erro'))=='Escreva o nome do item.' and await E("document.querySelectorAll('#dlg .item-cmp').length")==6)
            await C('.it-novo-nome').fill('sabão'); await C('.it-campos-add').click(); await W(150)
            ok(f'{w}: sem preço nem total, avisa e não adiciona',await E(TX('.it-campos-erro'))=='Preencha o preço ou o total.' and await E("document.querySelectorAll('#dlg .item-cmp').length")==6)
            await C('.it-novo-nome').fill('')
            # ---- a linha rápida continua, com os casos corrigidos
            r=p.locator('#dlg .it-rapido'); await r.fill('meia duzia de ovos 6,00; fio 10 m x 3,00'); await r.press('Enter'); await W(400)
            l=await E("[...document.querySelectorAll('#dlg .item-cmp .ic-n')].map(e=>e.innerText.replace(/\\u00a0/g,' ').replace(/\\n+/g,' | '))")
            ok(f'{w}: a linha rápida continua: "fio 10 m x 3,00" entra como 10 m a R$ 3,00',len(l)==8 and any('Fio' in x and '10 m × R$ 3,00' in x for x in l),l)
            # ---- item preenchido nos campos e não adicionado: salvar avisa, em vez de perder o item
            await novo('picanha','1,2','KG','80,00'); await p.fill('#f-descricao','Mercado Teste'); await p.locator('#dlg button[type=submit]').last.click(); await W(600)
            t=await E("(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')")
            ok(f'{w}: salvar com um item preenchido e não adicionado avisa e não fecha','"picanha" ficou escrito em Itens da compra e não entrou na lista' in t and await E("!rows('gastos').some(x=>x.descricao==='Mercado Teste')"),t[-300:])
            await C('.it-novo-nome').fill(''); await W(100)
            # ---- nada passa da largura
            ov=await E("(()=>{const d=document.querySelector('#dlg'),c=d.querySelector('.it-campos').getBoundingClientRect(),r=d.getBoundingClientRect();return [d.scrollWidth-d.clientWidth,Math.round(c.left-r.left),Math.round(r.right-c.right),[...d.querySelectorAll('.it-campos input,.it-campos select,.it-campos .btn')].filter(e=>e.getClientRects().length).every(e=>{const b=e.getBoundingClientRect();return b.left>=c.left-0.5&&b.right<=c.right+0.5&&b.height>=44})]})()")
            ok(f'{w}: os campos cabem na tela, sem rolagem lateral',ov[0]<=0 and ov[1]>=0 and ov[2]>=0 and ov[3],ov)
            # ---- corrigir um item da lista: os mesmos campos
            await p.locator('#dlg .item-cmp .ic-ab').nth(0).click(); await W(400)
            L=lambda s:p.locator('#dlg .item-lin '+s)
            ok(f'{w}: tocar num item abre os mesmos campos (quantidade, medida, preço e total) e a conferência',await E(V('.item-lin .it-qtd'))=='1,25' and await E(V('.item-lin .it-uns'))=='KG' and await E(V('.item-lin .it-pu'))=='49,92' and await E(V('.item-lin .it-tot'))=='62,40' and await E(TX('.item-lin .it-conta'))=='Conta como 1,25 kg a R$ 49,92 o quilo.',[await E(V('.item-lin .it-pu')),await E(TX('.item-lin .it-conta'))])
            await L('.it-qtd').fill('1,5'); await W(120)
            ok(f'{w}: corrigir a quantidade mantém o total e refaz o preço do quilo (41,60)',await E(V('.item-lin .it-pu'))=='41,60' and await E(V('.item-lin .it-tot'))=='62,40',await E(V('.item-lin .it-pu')))
            await L('.it-pu').fill('40,00'); await W(120)
            ok(f'{w}: corrigir o preço do quilo refaz o total (60,00), e o valor do gasto acompanha',await E(V('.item-lin .it-tot'))=='60,00',await E(V('.item-lin .it-tot')))
            await L('.it-uns').select_option('UN'); await W(120)
            ok(f'{w}: trocar a medida muda o rótulo do preço e a conferência',  'Preço da unidade' in await E(TX('.item-lin .item-sub3')) and 'Conta como' in await E(TX('.item-lin .it-conta')),[await E(TX('.item-lin .item-sub3')),await E(TX('.item-lin .it-conta'))])
            await L('.it-uns').select_option('KG'); await L('.ic-ok').click(); await W(300)
            # ---- salvar: o que fica guardado
            await p.locator('#dlg button[type=submit]').last.click(); await W(900)
            g=await E("(()=>{const g=rows('gastos').find(x=>x.descricao==='Mercado Teste');return g?{valor:g.valor,itens:g.itens}:null})()")
            its={x['nome']:x for x in (g or {}).get('itens',[])}
            ok(f'{w}: salvo com os 8 itens, a medida de cada um e sem campo de rascunho',g is not None and len(g['itens'])==8 and its['Contra filé']['un']=='KG' and its['Contra filé']['qtd']==1.5 and its['Contra filé']['total']==60 and its['Presunto']['un']=='G' and its['Cerveja lata 350ml'].get('porEmb')==12 and its['Ovos brancos']['un']=='DZ' and its['Tecido de algodão']['un']=='M' and its['Fio']['un']=='M' and all('_trava' not in x and '_pu' not in x for x in g['itens']),g)
            ok(f'{w}: o valor do gasto é a soma dos itens',g is not None and round(g['valor']*100)==round(sum(x['total'] for x in g['itens'])*100),g and g['valor'])
            # ---- combustível: mostra os itens e os campos já vêm em litro
            await E("formGasto();0"); await W(500); await cat(p,'Combustível')
            ok(f'{w}: combustível mostra os itens (litros e preço por litro)',await p.locator('#dlg .itens-fld').is_visible() and await p.locator('#dlg .it-campos-bt').is_visible())
            await p.locator('#dlg .it-campos-bt').click(); await W(400)
            ok(f'{w}: no combustível a medida já vem em litro',await E(V('.it-campos .it-uns'))=='L' and 'Preço do litro' in await E(TX('.it-campos .item-sub3')))
            await novo('gasolina','30',None,'5,89')
            ok(f'{w}: 30 litros a R$ 5,89 dão R$ 176,70',await E(V('.it-campos .it-tot'))=='176,70' and await E(TX('.it-campos .it-conta'))=='Conta como 30 L a R$ 5,89 o litro.',[await E(V('.it-campos .it-tot')),await E(TX('.it-campos .it-conta'))])
            r=p.locator('#dlg .it-rapido'); await r.fill('gasolina 30 l x 5,89'); await r.press('Enter'); await W(400)
            l=await E("[...document.querySelectorAll('#dlg .item-cmp .ic-n')].map(e=>e.innerText.replace(/\\u00a0/g,' ').replace(/\\n+/g,' | '))")
            ok(f'{w}: na linha rápida, "gasolina 30 l x 5,89" são 30 litros a R$ 5,89 (antes virava R$ 5,89 no total)',len(l)==1 and '30 L × R$ 5,89' in l[0] and '176,70' in await E("document.getElementById('f-valor').value"),l)
            await E("document.querySelector('#dlg').close();0"); await W(200)
            # ---- item de nota com medida desconhecida e com outra grafia
            await E("""(()=>{const k='gastos:2026';S.store[k].push({id:'un98',criado:1800000009000,descricao:'Atacado',categoria:'Mercado',forma:'Pix',local:'A',quem:'Ana',data:'2026-12-20',mes:'2026-12',ano:2026,valor:231,
              itens:[{nome:'CONTRA FILE',qtd:2,un:'KGS',unit:50,total:100},{nome:'GASOLINA COMUM',qtd:20,un:'LTS',unit:5,total:100},{nome:'COISA NOVA',qtd:2,un:'XYZ',unit:3,total:6},{nome:'CORDA NYLON',qtd:5,un:'MT',unit:5,total:25}]});
              formGasto(S.store[k].find(x=>x.id==='un98'))})();0"""); await W(600)
            l=await E("[...document.querySelectorAll('#dlg .item-cmp .ic-n small')].map(e=>e.innerText.replace(/\\u00a0/g,' '))")
            ok(f'{w}: dado antigo com "KGS", "LTS" e "MT" aparece como kg, L e m',len(l)==4 and '2 kg × R$ 50,00' in l[0] and '20 L × R$ 5,00' in l[1] and '5 m × R$ 5,00' in l[3],l)
            ok(f'{w}: medida que o app não conhece pede conferência',await E(TX('.it-conf-un'))=='Confira a medida do item 3 ("xyz"): o app não conhece essa medida e conta como unidade. Toque no item e escolha a medida certa.',await E(TX('.it-conf-un')))
            await p.locator('#dlg .item-cmp .ic-ab').nth(2).click(); await W(400)
            ok(f'{w}: a medida desconhecida continua na lista para não se perder, e dá para trocar',await E(V('.item-lin .it-uns'))=='XYZ' and await E("document.querySelectorAll('#dlg .item-lin .it-uns option').length")==11)
            await L('.it-uns').select_option('UN'); await W(200); await L('.ic-ok').click(); await W(300)
            ok(f'{w}: escolhida a medida, o aviso some',not await p.locator('#dlg .it-conf-un').count())
            await E("document.querySelector('#dlg').close();0"); await W(200)
            # ---- nas Compras: o que veio como "KGS" entra por quilo, "LTS" por litro e "MT" por metro
            await E("S.view='periodos';S.per='mes';S.perCompras=0;S.mes='2026-12';location.hash='periodos';render(true);0"); await W(900); await aba(p,'produtos')
            R=await E("(()=>{const C=comprasDe(rows('gastos').filter(g=>g.id==='un98'||g.descricao==='Mercado Teste'),true);return Nota.resumoProdutos(C,ajustesNota()).map(p=>[p.produto,p.base,p.qtd,p.unitMedio])})()")
            d={x[0]:x for x in R}
            ok(f'{w}: nas estatísticas, contra filé soma 3,5 kg (1,5 + 2 "KGS"), gasolina 20 L e a corda 5 m',d.get('Carne bovina',[0,0,0])[1:3]==['kg',3.5] and any(x[1]=='L' and x[2]==20 for x in R) and any(x[1]=='m' and x[2]==5 for x in R),R)
            ok(f'{w}: ovos somam 30 unidades (2 dúzias + meia dúzia) e a cerveja 4,2 L',any(x[0]=='Ovos' and x[1]=='un' and x[2]==30 for x in R) and any(x[0]=='Cerveja' and x[1]=='L' and x[2]==4.2 for x in R),R)
            t=await E("(document.querySelector('main')||document.body).innerText.replace(/\\u00a0/g,' ')")
            ok(f'{w}: a aba Compras mostra a medida em metro sem texto quebrado','undefined' not in t and 'NaN' not in t,'')
            ok(f'{w}: sem erro de script',not errs,errs[:3])
            await br.close()
    print('\nFALHAS:',len(falhas)); [print(' -',f) for f in falhas]
asyncio.run(main())
