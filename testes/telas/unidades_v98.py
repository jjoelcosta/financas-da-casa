# v98/v99: unidade de medida dos itens (v99: um jeito só de lançar item sem nota, os campos; a linha de texto livre saiu). Campos para lançar item sem nota (quantidade, medida, preço por medida e total, com o terceiro valor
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
            # ---- os campos ficam à mostra, sem botão para abrir; a linha de texto livre saiu (v99)
            ok(f'{w}: os campos do item novo já aparecem; não há mais a linha de texto nem o botão "Preencher em campos"',await p.locator('#dlg .it-campos .it-novo-nome').is_visible() and not await p.locator('#dlg .it-rapido').count() and not await p.locator('#dlg .it-campos-bt').count() and not await p.locator('#dlg .it-rap-dica').count())
            ops=await E("[...document.querySelectorAll('#dlg .it-campos .it-uns option')].map(o=>o.textContent)")
            ok(f'{w}: os campos são item, quantidade, medida, preço e total; a medida tem onze opções (v100: bandeja)',ops==['unidade','quilo','grama','litro','mililitro','metro','dúzia','pacote','caixa','fardo','bandeja'] and all([await C(s).is_visible() for s in ('.it-novo-nome','.it-qtd','.it-uns','.it-pu','.it-tot')]),ops)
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
            # ---- Enter adiciona; mililitro e caixa
            await novo('suco de uva','500','ML','12,00')
            ok(f'{w}: 500 ml a R$ 12,00 o litro dão R$ 6,00 e contam como 0,5 L',await E(V('.it-campos .it-tot'))=='6,00' and await E(TX('.it-campos .it-conta'))=='Conta como 0,5 L a R$ 12,00 o litro.',[await E(V('.it-campos .it-tot')),await E(TX('.it-campos .it-conta'))])
            await C('.it-tot').press('Enter'); await W(400)
            ok(f'{w}: Enter em um campo adiciona o item',await E("document.querySelectorAll('#dlg .item-cmp').length")==7)
            await novo('sabonete','2','CX',None,'24,00','6')
            ok(f'{w}: 2 caixas com 6 contam como 12 unidades a R$ 2,00',await E(TX('.it-campos .it-conta'))=='Conta como 12 un a R$ 2,00 a unidade.',await E(TX('.it-campos .it-conta')))
            await C('.it-campos-add').click(); await W(400)
            # ---- item preenchido nos campos e não adicionado: salvar avisa, em vez de perder o item
            await novo('picanha','1,2','KG','80,00'); await p.fill('#f-descricao','Mercado Teste'); await p.locator('#dlg button[type=submit]').last.click(); await W(600)
            t=await E("(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')")
            ok(f'{w}: salvar com um item preenchido e não adicionado avisa e não fecha','"picanha" ficou escrito em Itens da compra e não entrou na lista. Toque em Adicionar item' in t and await E("!rows('gastos').some(x=>x.descricao==='Mercado Teste')"),t[-300:])
            await C('.it-novo-nome').fill(''); await C('.it-tot').fill(''); await W(100)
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
            ok(f'{w}: salvo com os 8 itens, a medida de cada um e sem campo de rascunho',g is not None and len(g['itens'])==8 and its['Suco de uva']['un']=='ML' and its['Sabonete'].get('porEmb')==6 and its['Contra filé']['un']=='KG' and its['Contra filé']['qtd']==1.5 and its['Contra filé']['total']==60 and its['Presunto']['un']=='G' and its['Cerveja lata 350ml'].get('porEmb')==12 and its['Ovos brancos']['un']=='DZ' and its['Tecido de algodão']['un']=='M' and all(not any(k.startswith('_') for k in x) for x in g['itens']),g)
            ok(f'{w}: o valor do gasto é a soma dos itens',g is not None and round(g['valor']*100)==round(sum(x['total'] for x in g['itens'])*100),g and g['valor'])
            # ---- combustível: mostra os itens e os campos já vêm em litro
            await E("formGasto();0"); await W(500); await cat(p,'Combustível')
            ok(f'{w}: combustível mostra os itens e a medida já vem em litro',await p.locator('#dlg .itens-fld').is_visible() and await E(V('.it-campos .it-uns'))=='L' and 'Preço do litro' in await E(TX('.it-campos .item-sub3')))
            await novo('gasolina',None,None,None,'200,00')
            ok(f'{w}: combustível só com o valor não vira "1 litro a R$ 200": a frase pede os litros',await E(TX('.it-campos .it-conta'))=='Informe a quantidade em litros para comparar o preço. Sem ela, o item entra só no gasto.',await E(TX('.it-campos .it-conta')))
            await C('.it-campos-add').click(); await W(400)
            await novo('gasolina','30',None,'5,89')
            ok(f'{w}: 30 litros a R$ 5,89 dão R$ 176,70',await E(V('.it-campos .it-tot'))=='176,70' and await E(TX('.it-campos .it-conta'))=='Conta como 30 L a R$ 5,89 o litro.',[await E(V('.it-campos .it-tot')),await E(TX('.it-campos .it-conta'))])
            await C('.it-campos-add').click(); await W(400)
            l=await E("[...document.querySelectorAll('#dlg .item-cmp .ic-n')].map(e=>e.innerText.replace(/\\u00a0/g,' ').replace(/\\n+/g,' | '))")
            ok(f'{w}: o primeiro entra como 1 unidade (sem medida) e o segundo como 30 L × R$ 5,89',len(l)==2 and '1 un' in l[0] and '30 L × R$ 5,89' in l[1],l)
            await E("document.querySelector('#dlg').close();0"); await W(200)
            # ---- preenchimento que ajuda: medida e último preço do item já lançado; quantidade quebrada vira quilo
            await E("formGasto();0"); await W(500); await cat(p,'Mercado')
            await C('.it-novo-nome').fill('contra filé'); await W(200)
            ok(f'{w}: ao escrever um item já lançado, a medida vem como da última vez (quilo) e aparece o que foi pago',await E(V('.it-campos .it-uns'))=='KG' and await E(TX('.it-campos .it-campos-ult'))=='Da última vez (27/12): 1,5 kg × R$ 40,00, R$ 60,00.',[await E(V('.it-campos .it-uns')),await E(TX('.it-campos .it-campos-ult'))])
            await C('.it-novo-nome').fill('ovos brancos'); await W(200)
            ok(f'{w}: outro item, outra medida (dúzia), sem a pessoa escolher',await E(V('.it-campos .it-uns'))=='DZ')
            await C('.it-novo-nome').fill('queijo minas'); await W(200)
            ok(f'{w}: item nunca lançado volta para unidade e some o lembrete',await E(V('.it-campos .it-uns'))=='UN' and not await C('.it-campos-ult').is_visible())
            await C('.it-qtd').fill('0,35'); await C('.it-pu').fill('60,00'); await W(150)
            ok(f'{w}: quantidade quebrada em "unidade" passa para quilo: 0,35 kg a R$ 60,00 dão R$ 21,00',await E(V('.it-campos .it-uns'))=='KG' and await E(V('.it-campos .it-tot'))=='21,00' and await E(TX('.it-campos .it-conta'))=='Conta como 0,35 kg a R$ 60,00 o quilo.',[await E(V('.it-campos .it-uns')),await E(V('.it-campos .it-tot')),await E(TX('.it-campos .it-conta'))])
            await C('.it-uns').select_option('UN'); await C('.it-novo-nome').fill('contra filé'); await W(200)
            ok(f'{w}: medida escolhida pela pessoa não é trocada pelo app',await E(V('.it-campos .it-uns'))=='UN')
            await E("document.querySelector('#dlg').close();0"); await W(200)
            # ---- item de nota com medida desconhecida e com outra grafia
            await E("""(()=>{const k='gastos:2026';S.store[k].push({id:'un98',criado:1800000009000,descricao:'Atacado',categoria:'Mercado',forma:'Pix',local:'A',quem:'Ana',data:'2026-12-20',mes:'2026-12',ano:2026,valor:231,
              itens:[{nome:'CONTRA FILE',qtd:2,un:'KGS',unit:50,total:100},{nome:'GASOLINA COMUM',qtd:20,un:'LTS',unit:5,total:100},{nome:'COISA NOVA',qtd:2,un:'XYZ',unit:3,total:6},{nome:'CORDA NYLON',qtd:5,un:'MT',unit:5,total:25}]});
              formGasto(S.store[k].find(x=>x.id==='un98'))})();0"""); await W(600)
            l=await E("[...document.querySelectorAll('#dlg .item-cmp .ic-n small')].map(e=>e.innerText.replace(/\\u00a0/g,' '))")
            ok(f'{w}: dado antigo com "KGS", "LTS" e "MT" aparece como kg, L e m',len(l)==4 and '2 kg × R$ 50,00' in l[0] and '20 L × R$ 5,00' in l[1] and '5 m × R$ 5,00' in l[3],l)
            ok(f'{w}: medida que o app não conhece pede conferência',await E(TX('.it-conf-un'))=='Confira a medida do item 3 ("xyz"): o app não conhece essa medida e conta como unidade. Toque no item e escolha a medida certa.',await E(TX('.it-conf-un')))
            await p.locator('#dlg .item-cmp .ic-ab').nth(2).click(); await W(400)
            ok(f'{w}: a medida desconhecida continua na lista para não se perder, e dá para trocar',await E(V('.item-lin .it-uns'))=='XYZ' and await E("document.querySelectorAll('#dlg .item-lin .it-uns option').length")==12)
            await L('.it-uns').select_option('UN'); await W(200); await L('.ic-ok').click(); await W(300)
            ok(f'{w}: escolhida a medida, o aviso some',not await p.locator('#dlg .it-conf-un').count())
            await E("document.querySelector('#dlg').close();0"); await W(200)
            # ---- nas Compras: o que veio como "KGS" entra por quilo, "LTS" por litro e "MT" por metro
            await E("S.view='periodos';S.per='mes';S.perCompras=0;S.mes='2026-12';location.hash='periodos';render(true);0"); await W(900); await aba(p,'produtos')
            R=await E("(()=>{const C=comprasDe(rows('gastos').filter(g=>g.id==='un98'||g.descricao==='Mercado Teste'),true);return Nota.resumoProdutos(C,ajustesNota()).map(p=>[p.produto,p.base,p.qtd,p.unitMedio])})()")
            d={x[0]:x for x in R}
            ok(f'{w}: nas estatísticas, contra filé soma 3,5 kg (1,5 + 2 "KGS"), gasolina 20 L e a corda 5 m',d.get('Carne bovina',[0,0,0])[1:3]==['kg',3.5] and any(x[1]=='L' and x[2]==20 for x in R) and any(x[1]=='m' and x[2]==5 for x in R),R)
            ok(f'{w}: ovos somam 24 unidades (2 dúzias) e a cerveja 4,2 L',any(x[0]=='Ovos' and x[1]=='un' and x[2]==24 for x in R) and any(x[0]=='Cerveja' and x[1]=='L' and x[2]==4.2 for x in R),R)
            t=await E("(document.querySelector('main')||document.body).innerText.replace(/\\u00a0/g,' ')")
            ok(f'{w}: a aba Compras mostra a medida em metro sem texto quebrado','undefined' not in t and 'NaN' not in t,'')
            # ---- revisão da v99: a medida sugerida não se perde, o que a pessoa escolheu não é trocado, rascunho sem nome bloqueia o salvar
            await E("""(()=>{const k='gastos:2026';let n=0;const add=(d,cat,data,its)=>S.store[k].push({id:'rv'+(n++),criado:1800000010000+n,descricao:d,categoria:cat,forma:'Pix',local:'A',quem:'Ana',data,mes:data.slice(0,7),ano:2026,valor:its.reduce((t,x)=>t+x.total,0),itens:its});
              add('Feira','Mercado','2026-12-01',[{nome:'Tomate',qtd:1.2,un:'KG',unit:5,total:6}]);add('Feira','Mercado','2026-12-08',[{nome:'Tomate',qtd:2,un:'KG',unit:5,total:10}]);add('Feira','Mercado','2026-12-15',[{nome:'Tomate',qtd:1,un:'KG',unit:5,total:5}]);
              add('Feira','Mercado','2026-12-22',[{nome:'Tomate',qtd:1,un:'UN',unit:8,total:8},{nome:'Uva',qtd:0.5,un:'KG',unit:12,total:6},{nome:'Uva bandeja',qtd:1,un:'BDJ',unit:9,total:9}]);
              add('Posto','Combustível','2026-12-23',[{nome:'Gasolina',qtd:1,un:'UN',unit:200,total:200}]);render(true)})();0""")
            await E("formGasto();0"); await W(500); await cat(p,'Mercado')
            n0=await E("document.querySelectorAll('#dlg .itens-fld datalist option').length")
            ok(f'{w}: o campo Item sugere os nomes já lançados',n0>=8 and await E("!!document.querySelector('#dlg .it-novo-nome').getAttribute('list')"),n0)
            await C('.it-novo-nome').fill('tomate'); await W(200)
            ok(f'{w}: a última vez só com o valor (unidade) não desfaz o hábito: tomate continua vindo em quilo',await E(V('.it-campos .it-uns'))=='KG' and 'Da última vez (22/12): 1 un, R$ 8,00.'==await E(TX('.it-campos .it-campos-ult')),[await E(V('.it-campos .it-uns')),await E(TX('.it-campos .it-campos-ult'))])
            await C('.it-pu').fill('12,00'); await W(150)
            ok(f'{w}: quantidade 1 com o preço do quilo digitado é 1 kg mesmo',await E(V('.it-campos .it-tot'))=='12,00' and await E(TX('.it-campos .it-conta'))=='Conta como 1 kg a R$ 12,00 o quilo.',await E(TX('.it-campos .it-conta')))
            await C('.it-campos-add').click(); await W(400)
            l=await E("[...document.querySelectorAll('#dlg .item-cmp .ic-n small')].map(e=>e.innerText.replace(/\\u00a0/g,' '))")
            ok(f'{w}: e entra na lista como 1 kg',len(l)==1 and '1 kg' in l[0],l)
            await C('.it-novo-nome').fill('uva bandeja'); await W(200)
            ok(f'{w}: item que da última vez veio em bandeja vem em bandeja, sem herdar o quilo de "uva" e sem repetir a quantidade',await E(V('.it-campos .it-uns'))=='BDJ' and await E(V('.it-campos .it-por'))=='' and await C('.it-por').is_visible(),[await E(V('.it-campos .it-uns')),await E(V('.it-campos .it-por'))])
            # v100: bandeja sem a quantidade não presume; com "quantas vêm", conta as unidades
            await C('.it-campos-limpar').click(); await W(200)
            await E("""(()=>{S.store['gastos:2026'].push({id:'bd1',criado:1800000011000,descricao:'Feira',categoria:'Mercado',forma:'Pix',local:'A',quem:'Ana',data:'2026-12-05',mes:'2026-12',ano:2026,valor:6,itens:[{nome:'Milho verde bandeja c/5',qtd:1,un:'UN',unit:6,total:6}]});render(true)})();0"""); await W(300)
            await C('.it-novo-nome').fill('milho verde bandeja'); await C('.it-tot').fill('6,50'); await W(200)
            ok(f'{w}: bandeja sem a quantidade: não presume as 5 da outra compra; entra só no gasto e explica como informar',await E(TX('.it-campos .it-conta'))=='Sem o peso ou o tamanho, este item entra só no gasto: fica fora da comparação por unidade. Se souber quantas vêm, escolha a medida (bandeja, pacote, caixa) e informe.',await E(TX('.it-campos .it-conta')))
            await C('.it-uns').select_option('BDJ'); await W(200)
            ok(f'{w}: revisão: medida bandeja sem "quantas vêm" continua sem medida (não vira 1 unidade)','entra só no gasto' in await E(TX('.it-campos .it-conta')),await E(TX('.it-campos .it-conta')))
            await C('.it-por').fill('4'); await W(200)
            ok(f'{w}: bandeja com 4: conta como 4 unidades a R$ 1,63 e o rótulo é "Preço da bandeja"',await E(TX('.it-campos .it-conta'))=='Conta como 4 un a R$ 1,63 a unidade.' and 'Preço da bandeja' in await E(TX('.it-campos .item-sub3')),[await E(TX('.it-campos .it-conta')),await E(TX('.it-campos .item-sub3'))])
            await C('.it-campos-limpar').click(); await W(200)
            await C('.it-novo-nome').fill('sabonete novo'); await C('.it-qtd').fill('0,5'); await W(120); u1=await E(V('.it-campos .it-uns'))
            await C('.it-qtd').fill('5'); await W(120)
            ok(f'{w}: quantidade quebrada passa para quilo e, corrigida para inteira, volta para unidade',u1=='KG' and await E(V('.it-campos .it-uns'))=='UN',[u1,await E(V('.it-campos .it-uns'))])
            await C('.it-qtd').fill('1/2'); await C('.it-pu').click(); await W(150)
            ok(f'{w}: "1/2" na quantidade é meio (0,5) e aparece assim ao sair do campo',await E(V('.it-campos .it-qtd'))=='0,5' and await E(V('.it-campos .it-uns'))=='KG',[await E(V('.it-campos .it-qtd')),await E(V('.it-campos .it-uns'))])
            await C('.it-uns').select_option('G'); await C('.it-qtd').fill('1.500'); await C('.it-pu').click(); await W(150)
            ok(f'{w}: quantidade com ponto aparece como o app entendeu ("1.500" é 1,5)',await E(V('.it-campos .it-qtd'))=='1,5',await E(V('.it-campos .it-qtd')))
            await C('.it-campos-limpar').click(); await W(250)
            ok(f'{w}: "Limpar" esvazia os campos do item novo',await E(V('.it-campos .it-novo-nome'))=='' and await E(V('.it-campos .it-tot'))=='' and await E(V('.it-campos .it-uns'))=='UN')
            # preço por medida e total, sem a quantidade: a quantidade sai sozinha
            await C('.it-novo-nome').fill('tomate'); await W(200)
            ok(f'{w}: medida vinda do hábito, sem quantidade: o campo Quantidade fica em branco, pedindo',await E(V('.it-campos .it-uns'))=='KG' and await E(V('.it-campos .it-qtd'))=='' and await E(V('.it-campos .it-pu'))=='')
            await C('.it-pu').fill('7,00'); await C('.it-tot').fill('10,00'); await W(150)
            ok(f'{w}: R$ 7,00 o quilo e R$ 10,00 pagos: a quantidade sai sozinha (1,429 kg) e o preço digitado fica',await E(V('.it-campos .it-qtd'))=='1,429' and await E(V('.it-campos .it-pu'))=='7,00' and await E(TX('.it-campos .it-conta'))=='Conta como 1,429 kg a R$ 7,00 o quilo.',[await E(V('.it-campos .it-qtd')),await E(V('.it-campos .it-pu')),await E(TX('.it-campos .it-conta'))])
            await C('.it-campos-limpar').click(); await W(250)
            await C('.it-novo-nome').fill('cerveja lata 350ml'); await W(200); a1=[await E(V('.it-campos .it-uns')),await E(V('.it-campos .it-por'))]
            await C('.it-por').fill('6'); await C('.it-novo-nome').fill('Cerveja lata 350mll'); await W(150); await C('.it-novo-nome').fill('Cerveja lata 350ml'); await W(200)
            ok(f'{w}: fardo com 12 vem da última vez; "quantas vêm" trocado para 6 fica, mesmo errando e corrigindo o nome',a1==['FD','12'] and await E(V('.it-campos .it-uns'))=='FD' and await E(V('.it-campos .it-por'))=='6',[a1,await E(V('.it-campos .it-uns')),await E(V('.it-campos .it-por'))])
            # medida escolhida antes do nome não é desfeita ao tocar no campo Item
            await E("document.querySelector('#dlg').close();formGasto();0"); await W(500); await cat(p,'Mercado')
            await C('.it-uns').select_option('KG'); await C('.it-novo-nome').click(); await W(200)
            ok(f'{w}: medida escolhida antes do nome fica ao tocar no campo Item',await E(V('.it-campos .it-uns'))=='KG')
            # rascunho sem nome, só com o total: salvar avisa
            await E("document.querySelector('#dlg').close();formGasto();0"); await W(500); await cat(p,'Mercado')
            await C('.it-novo-nome').fill('arroz'); await C('.it-tot').fill('20,00'); await C('.it-campos-add').click(); await W(350)
            await C('.it-tot').fill('12,90'); await p.fill('#f-descricao','Sem Nome Teste'); await p.locator('#dlg button[type=submit]').last.click(); await W(600)
            t=await E("(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')")
            ok(f'{w}: item só com o total, sem nome, também bloqueia o salvar com aviso','"Item de R$ 12,90" ficou escrito em Itens da compra e não entrou na lista' in t and await E("!rows('gastos').some(x=>x.descricao==='Sem Nome Teste')"),t[-300:])
            # o valor acompanha a soma; tirar um item ajusta
            await C('.it-novo-nome').fill('feijão'); await C('.it-tot').fill('8,00'); await C('.it-campos-add').click(); await W(350); v1=await E("document.getElementById('f-valor').value.replace(/\\u00a0/g,' ')")
            await p.locator('#dlg .item-cmp .it-del').nth(1).click(); await W(300); v2=await E("document.getElementById('f-valor').value.replace(/\\u00a0/g,' ')")
            ok(f'{w}: o valor do gasto acompanha a soma dos itens, e tirar um item ajusta',v1=='R$ 28,00' and v2=='R$ 20,00',[v1,v2])
            await E("document.querySelector('#dlg').close();0"); await W(200)
            # combustível: a última vez só com o valor não tira o litro
            await E("formGasto();0"); await W(500); await cat(p,'Combustível'); await C('.it-novo-nome').fill('gasolina'); await W(200)
            ok(f'{w}: combustível lançado antes só com o valor continua vindo em litro',await E(V('.it-campos .it-uns'))=='L',await E(V('.it-campos .it-uns')))
            await C('.it-qtd').fill('40'); await C('.it-pu').fill('5,89'); await C('.it-campos-add').click(); await W(400)
            l=await E("[...document.querySelectorAll('#dlg .item-cmp .ic-n small')].map(e=>e.innerText.replace(/\\u00a0/g,' '))")
            ok(f'{w}: 40 litros a R$ 5,89 entram como "40 L × R$ 5,89"',len(l)==1 and '40 L × R$ 5,89' in l[0],l)
            await E("document.querySelector('#dlg').close();0"); await W(200)
            # v100: compra de farmácia conta por unidade, mesmo com "60ml" no nome
            await E("formGasto();0"); await W(500); await cat(p,'Mercado')
            await C('.it-novo-nome').fill('xarope infantil 60ml'); await C('.it-tot').fill('31,84'); await W(200); f1=await E(TX('.it-campos .it-conta'))
            await cat(p,'Farmácia'); await W(200)
            ok(f'{w}: revisão: trocar a categoria para Farmácia refaz a frase na hora (de litro para unidade)',f1=='Conta como 0,06 L a R$ 530,67 o litro.' and await E(TX('.it-campos .it-conta'))=='Conta como 1 un a R$ 31,84 a unidade. Conteúdo: 60 ml · R$ 0,53 o ml.',[f1,await E(TX('.it-campos .it-conta'))])
            ok(f'{w}: na farmácia, "xarope 60ml" conta como 1 unidade, não 0,06 litro',await E(TX('.it-campos .it-conta'))=='Conta como 1 un a R$ 31,84 a unidade. Conteúdo: 60 ml · R$ 0,53 o ml.',await E(TX('.it-campos .it-conta')))
            await C('.it-novo-nome').fill('soro fisiologico 500ml'); await C('.it-tot').fill('6,00'); await W(200)
            ok(f'{w}: v101: quando o preço do ml daria menos de 10 centavos, mostra o do litro',await E(TX('.it-campos .it-conta'))=='Conta como 1 un a R$ 6,00 a unidade. Conteúdo: 500 ml · R$ 12,00 o litro.',await E(TX('.it-campos .it-conta')))
            await C('.it-novo-nome').fill('xarope infantil 60ml'); await C('.it-tot').fill('31,84'); await W(200)
            await C('.it-campos-add').click(); await W(350); await p.fill('#f-descricao','Drogaria Teste'); await p.locator('#dlg button[type=submit]').last.click(); await W(900)
            R2=await E("(()=>{const C=comprasDe(rows('gastos').filter(g=>g.descricao==='Drogaria Teste'),true);return Nota.resumoProdutos(C,ajustesNota()).map(p=>[p.base,p.qtd,p.unitMedio])})()")
            ok(f'{w}: nas estatísticas o remédio fica por unidade (1 un a R$ 31,84)',R2==[['un',1,31.84]],R2)
            await E("S.view='periodos';S.per='mes';S.perCompras=0;S.mes='2026-12';location.hash='periodos';render(true);0"); await W(900); await aba(p,'produtos')
            cd=await E("(()=>{const c=[...document.querySelectorAll('.prod-card')].find(b=>b.dataset.prod==='Xarope infantil');return c?c.innerText.replace(/\\u00a0/g,' ').replace(/\\n+/g,' | '):null})()")
            ok(f'{w}: v101: o cartão do remédio mostra o preço da unidade e, como informação, o conteúdo (60 ml · R$ 0,53 o ml)',cd is not None and 'Preço médio | R$ 31,84 a unidade' in cd and 'Conteúdo | 60 ml · R$ 0,53 o ml' in cd,cd)
            ov=await E("(()=>{const c=[...document.querySelectorAll('.prod-card')].find(b=>b.dataset.prod==='Xarope infantil');const r=c.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),document.documentElement.scrollWidth-document.documentElement.clientWidth]})()")
            ok(f'{w}: o cartão cabe na tela',ov[0]>=0 and ov[1]<=w and ov[2]<=0,ov)
            ok(f'{w}: sem erro de script',not errs,errs[:3])
            await br.close()
    print('\nFALHAS:',len(falhas)); [print(' -',f) for f in falhas]
asyncio.run(main())
