# v102: quadro "Gastos por grupo" das Análises (soma de categorias e contas fixas por grupo, comida em casa x comer fora, grupo aberto),
# editor dos grupos (pôr e tirar categoria, criar, renomear, excluir, grupo da conta fixa, voltar ao padrão) e a categoria Bicicleta. Dados fictícios.
import asyncio,sys,os,re
sys.path.insert(0,os.path.dirname(__file__))
from playwright.async_api import async_playwright
from comum import abrir,APP,aba
falhas=[]
def ok(n,c,x=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(x)[:700])
    if not c: falhas.append(n)
CARDS="[...document.querySelectorAll('.gr-card')].map(b=>[b.dataset.grupo,b.querySelector('.sc-tot').textContent.replace(/\\u00a0/g,' ')])"
def cent(t): return int(re.sub(r'\D','',t))
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear(); E=p.evaluate; W=p.wait_for_timeout
            async def analises():
                await E("S.view='periodos';S.per='mes';S.perCompras=0;S.mes='2026-12';location.hash='periodos';render(true);0"); await W(800); await aba(p,'categorias'); await W(300)
            ok(f'{w}: a categoria Bicicleta entra sozinha na lista de quem já usa o app, antes de "Outros"',await E("(()=>{const c=cfg().categorias,i=c.indexOf('Bicicleta');return i>=0&&i<c.indexOf('Outros')&&cfg().catsV===103&&c.filter(x=>x==='Bicicleta').length===1})()"),await E("cfg().categorias.slice(-6)"))
            ok(f'{w}: quem já tem a lista gravada recebe Bicicleta logo antes de "Outros", uma vez só',await E("(()=>{const a=comCatsNovas({categorias:['Mercado','Outros'],catsV:54}).categorias,b=comCatsNovas({categorias:['Mercado','Bike e pedal','Outros'],catsV:54}).categorias,c=comCatsNovas({categorias:['Mercado','Outros'],catsV:102}).categorias;return JSON.stringify([a,b,c])})()")=='[["Mercado","Bicicleta","TV a cabo","Internet celular","Outros"],["Mercado","Bike e pedal","TV a cabo","Internet celular","Outros"],["Mercado","TV a cabo","Internet celular","Outros"]]')
            await E("""(()=>{const k='gastos:2026';let n=0;const add=(d,cat,v,data)=>S.store[k].push({id:'g102'+(n++),criado:1800000030000+n,descricao:d,categoria:cat,forma:'Pix',local:'A',quem:'Ana',data,mes:data.slice(0,7),ano:2026,valor:v});
              add('Bike Shop Central','Bicicleta',190,'2026-12-10');add('Oficina do Pedal','Bicicleta',210,'2026-12-20');add('Bar do Zé','Bares e happy hour',85,'2026-12-12');add('Pizzaria Bella','Restaurante',120,'2026-12-14');add('Pizzaria Bella','Restaurante',40,'2026-12-21');
              add('Padaria Pão Quente','Padaria',33.5,'2026-12-03');add('Coisa avulsa','Outros',50,'2026-12-04');add('Bike Shop Central','Bicicleta',100,'2026-11-10')})();0""")
            await analises()
            D=await E("(()=>{const P=periodoAtual(),D=dadosPeriodo(P);return {g:D.gastos,c:D.contas,pad:D.G.filter(x=>x.categoria==='Padaria').reduce((t,x)=>t+cents(x.valor),0)}})()")
            cards=await E(CARDS); tot=await E("document.querySelector('section.card:has(.gr-grade) header .tot').textContent")
            ok(f'{w}: o quadro "Gastos por grupo" aparece na aba Categorias, antes de "Gastos por categoria"',await E("(()=>{const t=[...document.querySelectorAll('.card h2')].filter(x=>x.getClientRects().length).map(x=>x.textContent.trim()),a=t.findIndex(x=>x.startsWith('Gastos por grupo')),b=t.findIndex(x=>x.startsWith('Gastos por categoria'));return a>=0&&a<b})()"))
            ok(f'{w}: a soma dos grupos é o total de gastos e contas pagas do período',len(cards)>=4 and sum(cent(c[1]) for c in cards)==D['g']+D['c']==cent(tot),[sum(cent(c[1]) for c in cards),D,tot])
            ok(f'{w}: os grupos vêm do maior para o menor',[cent(c[1]) for c in cards]==sorted([cent(c[1]) for c in cards],reverse=True),cards)
            d=dict(cards)
            ok(f'{w}: Bicicleta soma R$ 400,00 e Comer fora soma restaurante e bar',cent(d.get('Bicicleta','0'))==40000 and cent(d.get('Comer fora','0'))==await E("dadosPeriodo(periodoAtual()).G.filter(x=>['Restaurante','Bares e happy hour','iFood e lanches','Sorveteria e doces'].includes(x.categoria)).reduce((t,x)=>t+cents(x.valor),0)"),d)
            cf=await E("[...document.querySelectorAll('.gr-casafora span')].map(s=>s.innerText.replace(/\\u00a0/g,' ').replace(/\\n+/g,' '))")
            ok(f'{w}: a linha "Comida em casa" e "Comer fora" mostra os dois totais',len(cf)==2 and cf[0].startswith('Comida em casa R$') and cf[1].startswith('Comer fora R$') and cent(cf[0])==cent(d['Comida em casa']) and cent(cf[1])==cent(d['Comer fora']),cf)
            ok(f'{w}: o que não está em nenhum grupo aparece em "Sem grupo" (nada some)','Sem grupo' in d and cent(d['Sem grupo'])>=5000,d)
            va=await E("(document.querySelector('.gr-card[data-grupo=\"Bicicleta\"] .sc-ant')||{}).textContent")
            ok(f'{w}: cada grupo compara com o período anterior (bicicleta: R$ 300,00 a mais que nov)',va is not None and '300,00' in va.replace('\u00a0',' ') and 'a mais que nov' in va,va)
            # ---- 2ª revisão: renomear um grupo de fábrica não tira dele as contas fixas nem a linha do alto
            casaT=cent(d.get('Casa','0')); await p.locator('.gr-editar').first.click(); await W(500)
            await p.locator('#dlg .gr-bloco[data-grupo="Casa"] .gr-renomear').click(); await W(400); await p.locator('#dlg input').fill('Moradia'); await p.locator('#dlg button[type=submit]').click(); await W(900)
            await p.locator('#dlg .gr-bloco[data-grupo="Comer fora"] .gr-renomear').click(); await W(400); await p.locator('#dlg input').fill('Restaurantes e lanches'); await p.locator('#dlg button[type=submit]').click(); await W(900)
            await E("document.querySelector('#dlg').close();0"); await W(300); dr=dict(await E(CARDS)); cfr=await E("[...document.querySelectorAll('.gr-casafora small')].map(x=>x.textContent)")
            ok(f'{w}: grupo "Casa" renomeado para "Moradia" continua com o mesmo total (aluguel e internet ficam nele)',casaT>0 and cent(dr.get('Moradia','0'))==casaT and 'Casa' not in dr,[casaT,dr])
            ok(f'{w}: a linha do alto acompanha o grupo renomeado',cfr==['Comida em casa','Restaurantes e lanches'] and sum(cent(v) for v in dr.values())==D['g']+D['c'],[cfr,dr])
            # Desfazer a exclusão traz só o grupo excluído: o que foi feito depois fica
            await p.locator('.gr-editar').first.click(); await W(500); await p.locator('#dlg .gr-bloco[data-grupo="Pets"] .gr-excluir').click(); await W(900)
            await p.locator('#dlg .gr-bloco[data-grupo="Restaurantes e lanches"] .gr-add').select_option('Padaria'); await W(900)
            await p.get_by_role('button',name='Desfazer').first.click(); await W(1000)
            ok(f'{w}: Desfazer a exclusão traz só o grupo de volta; a mudança feita depois continua',await E("[gruposAgora().some(g=>g.nome==='Pets'),Categoria.grupoDaCategoria('Pets',gruposAgora()),Categoria.grupoDaCategoria('Padaria',gruposAgora())]")==[True,'Pets','Restaurantes e lanches'],await E("[gruposAgora().some(g=>g.nome==='Pets'),Categoria.grupoDaCategoria('Padaria',gruposAgora())]"))
            await p.locator('#dlg .gr-padrao').click(); await W(1000); await E("document.querySelector('#dlg').close();0"); await W(300)
            # grupo com estorno que zera o total aparece com R$ 0,00, não como "sem gasto"; nomes reservados não quebram a tela
            await E("(()=>{const k='gastos:2026',b={forma:'Pix',local:'A',quem:'Ana',data:'2026-12-07',mes:'2026-12',ano:2026};S.store[k].push(Object.assign({id:'z1',criado:1800000050001,descricao:'Ração',categoria:'Pets',valor:80},b),Object.assign({id:'z2',criado:1800000050002,descricao:'constructor',categoria:'Veterinário',valor:-80},b),Object.assign({id:'z3',criado:1800000050003,descricao:'__proto__',categoria:'toString',valor:7},b));render(true)})();0"); await W(700)
            dz=dict(await E(CARDS)); vz=await E("(document.querySelector('.gr-vazios')||{}).textContent||''")
            ok(f'{w}: grupo com compra e estorno que zeram aparece com R$ 0,00 e não entra em "Sem gasto"',cent(dz.get('Pets','1'))==0 and 'Pets' not in vz,[dz.get('Pets'),vz])
            await p.locator('.gr-card[data-grupo="Sem grupo"]').click(); await W(500); tz=await E("document.querySelector('#dlg').innerText.replace(/\\u00a0/g,' ')")
            ok(f'{w}: categoria chamada "toString" e descrição "__proto__" são nomes como outros quaisquer','toString' in tz and 'R$ 7,00' in tz and '__proto__' in tz and 'function' not in tz and 'NaN' not in tz,tz[:400])
            await E("document.querySelector('#dlg').close();S.store['gastos:2026']=S.store['gastos:2026'].filter(x=>!['z1','z2','z3'].includes(x.id));render(true);0"); await W(600)
            # ---- padaria conta em Comida em casa
            casa0=cent(d['Comida em casa']); fora0=cent(d['Comer fora'])
            gp=await E("Categoria.grupoDaCategoria('Padaria',gruposAgora())")
            ok(f'{w}: Padaria está em Comida em casa',gp=='Comida em casa',gp)
            # ---- abrir um grupo
            await p.locator('.gr-card[data-grupo="Comer fora"]').click(); await W(500)
            t=await E("document.querySelector('#dlg').innerText.replace(/\\u00a0/g,' ')")
            ok(f'{w}: o grupo aberto mostra o total, as categorias de dentro e os lugares onde mais gastou','Comer fora · Dezembro 2026' in t and 'Categorias' in t and 'Restaurante' in t and 'Bares e happy hour' in t and 'Onde mais gastou' in t and 'Pizzaria Bella' in t and '2 vezes' in t,t[:500])
            await p.locator('#dlg .gr-cats .row', has_text='Restaurante').first.click(); await W(500)
            t=await E("document.querySelector('#dlg').innerText.replace(/\\u00a0/g,' ')")
            ok(f'{w}: tocar numa categoria do grupo abre os gastos dela','Restaurante · Dezembro 2026' in t and 'Pizzaria Bella' in t,t[:300])
            await E("document.querySelector('#dlg').close();0"); await W(200)
            # ---- editor: pôr Padaria em Comer fora (sai de Comida em casa)
            await p.locator('.gr-editar').first.click(); await W(500)
            ok(f'{w}: o editor lista os 14 grupos e o "Sem grupo"',await E("document.querySelectorAll('#dlg .gr-bloco').length")==15 and await E("!!document.querySelector('#dlg .gr-sem')"))
            await p.locator('#dlg .gr-bloco[data-grupo="Comer fora"] .gr-add').select_option('Padaria'); await W(800)
            g=await E("[Categoria.grupoDaCategoria('Padaria',gruposAgora()),Array.isArray(cfg().grupos),cfg().grupos.filter(x=>x.cats.includes('Padaria')).length]")
            ok(f'{w}: pôr Padaria em Comer fora tira de Comida em casa e fica guardado',g==['Comer fora',True,1],g)
            await E("document.querySelector('#dlg').close();0"); await W(300); d2=dict(await E(CARDS))
            ok(f'{w}: o quadro refaz as contas (a padaria mudou de lado)',cent(d2['Comida em casa'])==casa0-D['pad'] and cent(d2['Comer fora'])==fora0+D['pad'],[d2,casa0,fora0,D['pad']])
            # ---- tirar uma categoria, criar, renomear e excluir grupo
            await p.locator('.gr-editar').first.click(); await W(500)
            await p.locator('#dlg .gr-bloco[data-grupo="Bicicleta"] .tag button').first.click(); await W(800)
            ok(f'{w}: tirar a categoria do grupo manda para "Sem grupo"',await E("Categoria.grupoDaCategoria('Bicicleta',gruposAgora())")=='Sem grupo' and 'Bicicleta' in await E("document.querySelector('#dlg .gr-sem').innerText"))
            await p.locator('#dlg .gr-novo').fill('Pedal'); await p.locator('#dlg .gr-criar button').click(); await W(800)
            await p.locator('#dlg .gr-bloco[data-grupo="Pedal"] .gr-add').select_option('Bicicleta'); await W(800)
            ok(f'{w}: criar um grupo e pôr a categoria nele',await E("Categoria.grupoDaCategoria('Bicicleta',gruposAgora())")=='Pedal')
            await p.locator('#dlg .gr-novo').fill('pedal'); await p.locator('#dlg .gr-criar button').click(); await W(400)
            ok(f'{w}: não cria grupo com nome repetido',await E("document.querySelector('#dlg .gr-erro').textContent")=='Já existe um grupo com esse nome.' and await E("gruposAgora().filter(g=>norm(g.nome)==='pedal').length")==1)
            await p.locator('#dlg .gr-bloco[data-grupo="Pedal"] .gr-renomear').click(); await W(400); await p.locator('#dlg input').fill('Bike'); await p.locator('#dlg button[type=submit]').click(); await W(800)
            ok(f'{w}: renomear o grupo mantém as categorias',await E("Categoria.grupoDaCategoria('Bicicleta',gruposAgora())")=='Bike')
            await p.locator('#dlg .gr-bloco[data-grupo="Saúde"] .gr-excluir').click(); await W(900)
            tz=await E("(document.querySelector('.toast')||document.getElementById('toast')||{}).innerText||''")
            ok(f'{w}: excluir um grupo avisa e oferece Desfazer','excluído' in tz and 'Desfazer' in tz,tz)
            await p.get_by_role('button',name='Desfazer').first.click(); await W(900)
            ok(f'{w}: Desfazer traz o grupo de volta com as categorias',await E("Categoria.grupoDaCategoria('Farmácia',gruposAgora())")=='Saúde')
            await p.locator('#dlg .gr-bloco[data-grupo="Lazer"] .gr-excluir').click(); await W(800)
            ok(f'{w}: excluir um grupo manda as categorias dele para "Sem grupo"',await E("!gruposAgora().some(g=>g.nome==='Lazer')&&Categoria.grupoDaCategoria('Lazer',gruposAgora())")=='Sem grupo')
            # nome que só muda na pontuação, ou só de símbolos: recusado com aviso (antes era gravado e o grupo sumia)
            for nome,msg in (('Casa!','Já existe um grupo com esse nome.'),('Sem-grupo','Já existe um grupo com esse nome.'),('!!!','Use letras ou números no nome do grupo.')):
                await p.locator('#dlg .gr-novo').fill(nome); await p.locator('#dlg .gr-criar button').click(); await W(400)
                ok(f'{w}: nome de grupo "{nome}" é recusado com aviso',await E("document.querySelector('#dlg .gr-erro').textContent")==msg,await E("document.querySelector('#dlg .gr-erro').textContent"))
            # duas mudanças seguidas, com a gravação demorando: nenhuma se perde
            await E("(()=>{const s0=window.saveConfig;window.__s0=s0;window.saveConfig=(fn,o)=>new Promise(r=>setTimeout(()=>r(s0(fn,o)),700))})();0")
            lento=await E("typeof saveConfig===typeof window.__s0&&saveConfig!==window.__s0")
            b=p.locator('#dlg .gr-bloco[data-grupo="Comida em casa"] .tag button'); await b.nth(0).click(); await b.nth(1).click(); await W(2600)
            if lento: await E("window.saveConfig=window.__s0;0")
            r=await E("gruposAgora().find(g=>g.nome==='Comida em casa').cats")
            ok(f'{w}: duas retiradas seguidas com a gravação lenta: as duas ficam',('Mercado' not in r) and ('Feira e hortifruti' not in r) if lento else True,[lento,r])
            st=await E("(()=>{const d=document.querySelector('#dlg');d.scrollTop=d.scrollHeight;return d.scrollTop})()")
            # ---- conta fixa: grupo escolhido
            nomes=await E("[...document.querySelectorAll('#dlg .gr-conta span')].map(x=>x.textContent)")
            ok(f'{w}: o editor lista as contas fixas para escolher o grupo',len(nomes)>=1,nomes)
            if nomes:
                await p.locator('#dlg .gr-conta select').first.select_option('Bike'); await W(800)
                st2=await E("document.querySelector('#dlg').scrollTop")
                ok(f'{w}: depois de uma mudança o editor continua na mesma altura da rolagem',st>200 and abs(st2-st)<60,[st,st2])
                ok(f'{w}: a conta fixa fica no grupo escolhido',await E("Categoria.grupoDaConta(%r,cfg().gruposContas,gruposAgora())"%nomes[0])=='Bike',await E("cfg().gruposContas"))
            ov=await E("(()=>{const d=document.querySelector('#dlg');return [d.scrollWidth-d.clientWidth,[...d.querySelectorAll('button,select,input')].filter(e=>e.getClientRects().length).every(e=>e.getBoundingClientRect().height>=43.5&&e.getBoundingClientRect().width>=43.5)]})()")
            ok(f'{w}: o editor cabe na tela e os botões têm altura de toque',ov[0]<=0 and ov[1],ov)
            # ---- renomear a categoria: continua no grupo
            await E("document.querySelector('#dlg').close();0"); await W(200)
            await E("renomearCat('Bicicleta','Bicicleta e peças').then(()=>0)"); await W(700)
            ok(f'{w}: renomear a categoria (pela função do app) mantém o grupo que a pessoa escolheu',await E("Categoria.grupoDaCategoria('Bicicleta e peças',gruposAgora())")=='Bike',await E("Categoria.grupoDaCategoria('Bicicleta e peças',gruposAgora())"))
            await E("saveConfig(f=>Object.assign({},f,{categorias:f.categorias.concat('Categoria nova qualquer','Feira da lua')})).then(()=>0)"); await W(500)
            ok(f'{w}: categoria criada depois de mexer nos grupos: a que não casa fica em "Sem grupo"; a que casa ("Feira…") entra em Comida em casa',await E("[Categoria.grupoDaCategoria('Categoria nova qualquer',gruposAgora()),Categoria.grupoDaCategoria('Feira da lua',gruposAgora())]")==['Sem grupo','Comida em casa'])
            # ---- voltar ao padrão
            await analises(); await p.locator('.gr-editar').first.click(); await W(500); await p.locator('#dlg .gr-padrao').click(); await W(900)
            ok(f'{w}: "Voltar ao padrão" desfaz as mudanças dos grupos',await E("[cfg().grupos===undefined,cfg().gruposContas===undefined,Categoria.grupoDaCategoria('Padaria',gruposAgora()),gruposAgora().some(g=>g.nome==='Lazer')]")==[True,True,'Comida em casa',True],await E("[cfg().grupos,cfg().gruposContas]"))
            await E("document.querySelector('#dlg').close();0"); await W(200)
            # sem grupos gravados: renomear para um nome que daria outro grupo mantém o grupo; categoria fora da lista vai pelo grupo de partida
            await E("renomearCat('Padaria','Pães do dia').then(()=>0)"); await W(700)
            ok(f'{w}: sem grupos gravados, renomear "Padaria" para "Pães do dia" mantém em Comida em casa',await E("Categoria.grupoDaCategoria('Pães do dia',gruposAgora())")=='Comida em casa',await E("Categoria.grupoDaCategoria('Pães do dia',gruposAgora())"))
            await p.locator('.gr-editar').first.click(); await W(500); await p.locator('#dlg .gr-padrao').click(); await W(900); await E("document.querySelector('#dlg').close();0"); await W(200)
            await E("S.store['gastos:2026'].push({id:'gx1',criado:1800000040000,descricao:'Padoca antiga',categoria:'Padaria e lanches',forma:'Pix',local:'A',quem:'Ana',data:'2026-12-06',mes:'2026-12',ano:2026,valor:12});render(true);0"); await W(600)
            tt=await E("(()=>{const P=periodoAtual(),T=somaGrupos(dadosPeriodo(P),gruposAgora());return Object.keys(T).filter(n=>T[n].cats['Padaria e lanches'])})()")
            ok(f'{w}: gasto com nome antigo de categoria (fora da lista) vai pelo grupo de partida, não para "Sem grupo"',tt==['Comida em casa'],tt)
            await p.emulate_media(media='print'); vis=await E("[...document.querySelectorAll('.gr-card')].filter(b=>b.getClientRects().length).length"); bt=await E("[...document.querySelectorAll('.gr-editar')].filter(b=>b.getClientRects().length).length"); await p.emulate_media(media='screen')
            ok(f'{w}: na impressão e no PDF os cartões dos grupos saem, e o botão "Editar grupos" não',vis>=4 and bt==0,[vis,bt])
            ov=await E("(()=>{const c=document.querySelector('section.card:has(.gr-grade)').getBoundingClientRect();return [document.documentElement.scrollWidth-document.documentElement.clientWidth,Math.round(c.left),Math.round(c.right)]})()")
            ok(f'{w}: o quadro cabe na tela',ov[0]<=0 and ov[1]>=0 and ov[2]<=w,ov)
            # ---- Ajustes: cartão dos grupos
            await E("S.view='ajustes';location.hash='ajustes';render(true);0"); await W(600); await E("S.ajSec='categorias';render(true);0"); await W(500)
            ok(f'{w}: Ajustes › Categorias tem o cartão "Grupos de gasto" com o botão do editor',await E("[...document.querySelectorAll('.card h2')].some(x=>x.textContent.trim().startsWith('Grupos de gasto'))") and await p.locator('.gr-editar').count()>=1)
            # ---- formulário da Bicicleta
            await E("formGasto();0"); await W(500)
            await E("(k)=>{const c=document.getElementById('f-categoria');c.value=k;c.dispatchEvent(new Event('change'))}",'Bicicleta e peças'); await W(300)
            lab=await E("(document.querySelector('#dlg label[for=f-descricao]')||{}).textContent||''")
            ok(f'{w}: na Bicicleta a descrição pede "Oficina ou loja" e os itens da compra aparecem','Oficina ou loja' in lab and await p.locator('#dlg .itens-fld').is_visible(),lab)
            await E("document.querySelector('#dlg').close();0"); await W(200)
            ok(f'{w}: sem erro de script',not errs,errs[:3])
            await br.close()
    print('\nFALHAS:',len(falhas)); [print(' -',f) for f in falhas]
asyncio.run(main())
