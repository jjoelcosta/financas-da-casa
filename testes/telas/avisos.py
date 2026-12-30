"""v44: avisos no Início e em Períodos: assinaturas, ritmo, resumo, alertas e o campo Pergunte (dados fictícios)."""
import asyncio,os,re
from playwright.async_api import async_playwright
from comum import abrir,APP,abrir_quadros
F=[];FOTOS=os.environ.get('FOTOS') or ''
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:700])
    if not c:F.append(n)
def brl(c): return 'R$ '+f"{c/100:,.2f}".replace(',','X').replace('.',',').replace('X','.')
def CARD(t): return "(()=>{const c=document.querySelector('.card[data-titulo=\""+t+"\"]');return c?c.innerText.replace(/\\u00a0/g,' '):null})()"
DLG="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
OV="document.documentElement.scrollWidth-document.documentElement.clientWidth"
# meses relativos a hoje, para o teste não depender do dia em que roda; "hoje" fica preso no dia 20 do mês corrente
DADOS="""(()=>{const H=hoje().slice(0,7);window.HJ=H+'-20';hoje=()=>HJ;S.mesHoje=H;S.mes=H;let n=0;S.config.avisos=undefined;
  const add=(m,d,desc,v,cat,ex)=>{const mm=addMes(H,m);(S.store['gastos:'+mm.slice(0,4)]=S.store['gastos:'+mm.slice(0,4)]||[]).push(Object.assign({id:'av'+(n++),criado:1800000000000+n,descricao:desc,categoria:cat,forma:'Pix',local:'A',data:mm+'-'+d,mes:mm,ano:+mm.slice(0,4),valor:v,quem:'Ana'},ex||{}))};
  for(const k in S.store)if(k.startsWith('gastos:')||k.startsWith('contas:')||k.startsWith('entradas:'))S.store[k]=[];
  for(let i=-5;i<=0;i++){add(i,'05','Filmes Já',i===0?44.9:39.9,'Assinaturas e streaming');if(i<0)add(i,'08','Música Boa',21.9,'Assinaturas e streaming');add(i,'10','Net Fibra',120,'Casa e manutenção');
    const mm=addMes(H,i),k='contas:'+mm.slice(0,4);(S.store[k]=S.store[k]||[]).push({id:'ct'+i,criado:1,nome:'Net Fibra',planejado:120,dia:10,mes:mm,ano:+mm.slice(0,4),pago:true,dataPago:mm+'-10',local:'A',quem:'Ana'});
    const e='entradas:'+mm.slice(0,4);(S.store[e]=S.store[e]||[]).push({id:'en'+i,criado:1,descricao:'',tipo:'Salário',valor:3000,mes:mm,ano:+mm.slice(0,4),data:mm+'-05',local:'A',quem:'Ana'})}
  for(let i=-3;i<0;i++){add(i,'03','Mercado Bom',100+i,'Mercado');add(i,'12','Mercado Bom',90+i*2,'Mercado');add(i,'24','Mercado Bom',80+i*3,'Mercado');add(i,'15','Cinema Sul',i===-2?60:95+i*20,'Lazer')}
  add(0,'03','Mercado Bom',110,'Mercado');add(0,'12','Mercado Bom',250,'Mercado');add(0,'14','Posto Leste',22,'Combustível');add(0,'15','Posto Leste',22,'Combustível');add(0,'18','Farmácia Vida',35,'Farmácia',{marcador:'Passeio'});
  add(0,'27','Compra programada',500,'Lazer');
  for(let p=1;p<=3;p++)add(p-3,'16','Fogão',200,'Eletrônicos',{grupo:'fg',parcela:p,parcelas:3,forma:'Crédito',cartao:'Nubank',data:addMes(H,-2)+'-16'});
  try{localStorage.removeItem('fin.dobras')}catch(_){}memoSaldos=null;location.hash='#mes';render(true)})();0"""
# soma feita à parte, direto nos lançamentos (sem usar avisos.js)
SOMA="(f=>{const L=rows('gastos').filter(g=>f(g)&&g.data<=HJ);return [L.reduce((s,g)=>s+Math.round(g.valor*100),0),L.length]})"
async def geo(p,sel,w):
    return await p.evaluate("(a=>[...document.querySelectorAll(a[0])].filter(b=>b.offsetParent).map(b=>{const r=b.getBoundingClientRect();return [b.innerText.slice(0,30),Math.round(r.left),Math.round(r.right),Math.round(r.height*10)/10]}).filter(r=>r[1]<0||r[2]>a[1]||r[3]<40))",[sel,w])
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear()
            alt0=await p.evaluate("document.querySelectorAll('.card[data-titulo=Avisos],.av-linha').length"); ok(f'{w}: há um cartão Avisos só no Início',alt0==1,alt0)
            await p.evaluate(DADOS); await p.wait_for_timeout(700)
            fech=await p.evaluate("(()=>{const c=document.querySelector('.card[data-titulo=Avisos]');return [c.classList.contains('fechado'),Math.round(c.getBoundingClientRect().height),c.innerText]})()")
            ok(f'{w}: vem fechado, baixo e com a contagem dos alertas',fech[0] and fech[1]<=80 and '3 alertas' in fech[2],fech)
            await p.locator('.card[data-titulo=Avisos] .dobra-bt').click(); await p.wait_for_timeout(500); t=await p.evaluate(CARD('Avisos'))
            ok(f'{w}: aberto mostra alertas, resumo, ritmo e assinaturas',all(x in t for x in ('Alertas','Resumo','Ritmo do mês','2 assinaturas e cobranças repetidas',brl(4490+2190)+' por mês')),t)
            ok(f'{w}: resumo com 5 frases',await p.locator('.av-frases li').count()==5,t)
            [tot,_]=await p.evaluate(SOMA+"(g=>g.mes===S.mesHoje)")
            ok(f'{w}: o gasto até hoje é a soma dos gastos do mês, sem o programado',('Este mês, até 20/' in t) and brl(tot) in t and 'Fora da conta: R$ 500,00' in t,[brl(tot),t])
            ok(f'{w}: nada fora da tela e botões com 40 px ou mais',await geo(p,'.av-card button',w)==[] and await p.evaluate(OV)<=0,await geo(p,'.av-card button',w))
            if FOTOS: await p.locator('.av-card').screenshot(path=f'{FOTOS}/inicio-{w}.png')
            # tocar num alerta
            await p.locator('.av-card .av-abre',has_text='cobrança em dobro').click(); await p.wait_for_timeout(300); t=await p.evaluate(DLG)
            ok(f'{w}: tocar na cobrança em dobro abre as duas',t.count('Posto Leste')>=3 and await p.locator('#dlg .av-lanc').count()==2,t)
            ok(f'{w}: a lista cabe na tela',await p.evaluate("(()=>{const d=document.getElementById('dlg');return d.scrollWidth-d.clientWidth})()")<=0)
            await p.locator('#dlg .av-lanc').first.click(); await p.wait_for_timeout(300); ok(f'{w}: e cada uma abre o gasto',await p.locator('#dlg .vg-editar').count()==1)
            await p.evaluate("document.querySelector('#dlg').close();0"); await p.wait_for_timeout(300)
            await p.locator('.av-card .av-abre',has_text='Compra maior').click(); await p.wait_for_timeout(300); t=await p.evaluate(DLG)
            ok(f'{w}: tocar na compra maior abre a compra',await p.locator('#dlg .vg-editar').count()==1 and 'R$ 250,00' in t,t); await p.evaluate("document.querySelector('#dlg').close();0")
            await p.locator('.av-card .av-abre',has_text='Mercado acima do normal').click(); await p.wait_for_timeout(300); t=await p.evaluate(DLG)
            ok(f'{w}: tocar na categoria abre os gastos dela','R$ 360,00' in t and 'Mercado' in t,t); await p.evaluate("document.querySelector('#dlg').close();0")
            # dispensar
            await p.locator('.av-card .av-alerta',has_text='cobrança em dobro').locator('.av-visto').click(); await p.wait_for_timeout(500); t=await p.evaluate(CARD('Avisos'))
            ok(f'{w}: Já vi tira o alerta e guarda no mês','cobrança em dobro' not in t and '2 alertas' in t and await p.evaluate("cfg().avisos.vistos[S.mesHoje].length")==1,t)
            await p.evaluate("render(true);0"); await p.wait_for_timeout(300); ok(f'{w}: e não volta ao redesenhar','cobrança em dobro' not in await p.evaluate(CARD('Avisos')))
            await p.evaluate("go(addMes(S.mesHoje,-1));0"); await p.wait_for_timeout(400); t=await p.evaluate(CARD('Avisos'))
            ok(f'{w}: em mês passado só o resumo daquele mês',t and 'Maior gasto do mês' in t and 'Ritmo' not in t and 'Alertas' not in t,t)
            await p.evaluate("go(addMes(S.mesHoje,1));0"); await p.wait_for_timeout(400); ok(f'{w}: em mês futuro não há cartão',await p.evaluate(CARD('Avisos')) is None)
            await p.evaluate("go(S.mesHoje);0"); await p.wait_for_timeout(400)
            # vai para Períodos
            await p.locator('.av-assin').click(); await p.wait_for_timeout(900)
            # desde a v88 os quadros de avisos ficam na aba Avisos de Análises: a linha leva a ela, com o quadro das assinaturas aberto e à vista
            NA_ABA="(()=>{const s=document.querySelector('[data-dobra=av-assinaturas]'),r=s?s.getBoundingClientRect():null;return [S.view,document.querySelector('.abas-per [aria-pressed=true]')?.dataset.abaBt,!!s&&!s.classList.contains('fechado'),r?Math.round(r.top):null,innerHeight]})()"
            y=await p.evaluate(NA_ABA); ok(f'{w}: a linha das assinaturas leva à aba Avisos de Análises, com o quadro aberto e à vista',y[0]=='periodos' and y[1]=='avisos' and y[2] and -5<=y[3]<y[4],y)
            await p.evaluate("window.scrollTo(0,0)"); await p.locator('[data-aba-bt="resumo"]').click(); await p.wait_for_timeout(300); await p.locator('[data-aba-bt="avisos"]').click(); await p.wait_for_timeout(900)
            y=await p.evaluate("[document.querySelector('.abas-per [aria-pressed=true]')?.dataset.abaBt,[...document.querySelectorAll('.av-tit')].filter(e=>e.getClientRects().length).length]"); ok(f'{w}: a aba Avisos de Análises mostra os quadros',y[0]=='avisos' and y[1]>=1,y)
            await abrir_quadros(p)
            t=await p.evaluate(CARD('Assinaturas e cobranças repetidas'))
            ok(f'{w}: assinaturas com valor, total por mês e em 12 meses',t and all(x in t for x in ('Filmes Já','Música Boa','R$ 44,90','R$ 21,90',brl(6680),brl(6680*12))),t)
            ok(f'{w}: destaca a que aumentou e a que não veio','Aumentou R$ 5,00 (era R$ 39,90)' in t and 'Não veio este mês (esperada por volta de 08/' in t,t)
            ok(f'{w}: conta fixa fica fora da soma e parcela não aparece','Já cadastrado em Contas fixas, por isso fora desta soma: Net Fibra' in t and 'Fogão' not in t,t)
            t=await p.evaluate(CARD('Ritmo de gastos')); ok(f'{w}: quadro do ritmo',t and 'Média de 3 meses, até o dia 20' in t and 'o mês fecha em cerca de' in t,t)
            # projeção conferida à parte
            pj=await p.evaluate("(()=>{let r=0;for(const i of[1,2,3])r+=rows('gastos').filter(g=>g.mes===addMes(S.mesHoje,-i)&&+g.data.slice(8)>20).reduce((s,g)=>s+Math.round(g.valor*100),0);return Math.round(r/3)})()")
            ok(f'{w}: projeção = até hoje + média do resto do mês',brl(tot+pj) in t,[brl(tot+pj),t])
            t=await p.evaluate(CARD('Alertas deste mês')); ok(f'{w}: quadro dos alertas, com o já visto para rever',t and 'Compra maior que o costume: Mercado Bom' in t and 'Mostrar de novo o que você já viu' in t,t)
            await p.locator('.av-rever').click(); await p.wait_for_timeout(500); ok(f'{w}: mostrar de novo devolve o alerta','cobrança em dobro' in await p.evaluate(CARD('Alertas deste mês')))
            G='.card[data-titulo^="Assinaturas"] button,.card[data-titulo^="Alertas"] button,.card[data-titulo^="Ritmo"] button,.card[data-titulo="Pergunte"] button'
            ok(f'{w}: quadros dentro da tela, botões com 40 px ou mais',await geo(p,G,w)==[] and await p.evaluate(OV)<=0,[await geo(p,G,w),await p.evaluate(OV)])
            # não é assinatura
            await p.locator('.av-as',has_text='Música Boa').locator('.av-nao').click(); await p.wait_for_timeout(500); t=await p.evaluate(CARD('Assinaturas e cobranças repetidas'))
            ok(f'{w}: Não é assinatura tira da lista e do total',await p.locator('.av-as').count()==1 and brl(4490*12) in t and 'Tiradas da lista (1)' in t and await p.evaluate("cfg().avisos.ignorar.join()")=='musica boa',t)
            ok(f'{w}: os lançamentos não mudam',await p.evaluate("rows('gastos').filter(g=>g.descricao==='Música Boa').length")==5)
            await p.locator('.av-tiradas summary').click(); await p.locator('.av-volta .btn').click(); await p.wait_for_timeout(500); ok(f'{w}: dá para voltar atrás',await p.locator('.av-as').count()==2)
            await p.locator('.av-as .av-abre',has_text='Filmes Já').click(); await p.wait_for_timeout(300); ok(f'{w}: tocar na assinatura abre as 6 cobranças',await p.locator('#dlg .av-lanc').count()==6); await p.evaluate("document.querySelector('#dlg').close();0")
            # pergunte, com a soma feita à parte
            async def perg(q):
                await p.fill('#av-q',q); await p.locator('.av-form .btn').click(); await p.wait_for_timeout(250); return await p.evaluate("(document.querySelector('.av-resp')||{innerText:''}).innerText.replace(/\\u00a0/g,' ')")
            for q,f in (('quanto gastei com MERCADO mes passado',"(g=>g.categoria==='Mercado'&&g.mes===addMes(S.mesHoje,-1))"),('Quanto gastei no Posto Leste este mês?',"(g=>g.descricao==='Posto Leste')"),
                        ('quanto gastei com passeio este mes',"(g=>g.marcador==='Passeio')"),('quanto gastei com filmes já nos últimos 3 meses',"(g=>g.descricao==='Filmes Já'&&g.mes>=addMes(S.mesHoje,-2))"),
                        ('quanto gastei com lazer nos últimos 3 meses',"(g=>g.categoria==='Lazer'&&g.mes>=addMes(S.mesHoje,-2))")):
                t=await perg(q); [v,n]=await p.evaluate(SOMA+f); ok(f'{w}: "{q}" confere com a soma feita à parte',n>0 and brl(v) in t and f'{n} lançamento' in t and await p.locator('.av-resp .av-lanc').count()==min(n,10),[v,n,t])
            mes=await p.evaluate("nomeMes(addMes(S.mesHoje,-2)).split(' ')[0]"); [v,n]=await p.evaluate(SOMA+"(g=>g.categoria==='Mercado'&&g.mes===addMes(S.mesHoje,-2))"); t=await perg('quanto gastei em mercado em '+mes)
            ok(f'{w}: nome do mês sem o ano',brl(v) in t and mes.lower() in t,t)
            t=await perg('quanto recebi nos últimos 2 meses'); ok(f'{w}: quanto recebi','R$ 6.000,00' in t and '2 lançamentos' in t,t)
            t=await perg('quantas vezes fui em Mercado Bom nos últimos 2 meses'); ok(f'{w}: quantas vezes','5 vezes' in t,t)
            t=await perg('qual o maior gasto deste mês'); ok(f'{w}: maior gasto, sem o programado','R$ 250,00' in t and '1 lançamento com data depois de hoje ficou de fora' in t,t)
            if FOTOS: await p.locator('.card[data-titulo="Pergunte"]').screenshot(path=f'{FOTOS}/pergunte-{w}.png')
            await p.locator('.av-resp .av-lanc').first.click(); await p.wait_for_timeout(300); ok(f'{w}: tocar na lista abre o gasto',await p.locator('#dlg .vg-editar').count()==1); await p.evaluate("document.querySelector('#dlg').close();0"); await p.wait_for_timeout(300)
            for q in ('como vai o tempo','quanto gastei em xyzabc','quanto gastei em outubro e novembro'):
                t=await perg(q); ok(f'{w}: "{q}" não é entendida e não mostra número',t.startswith('Não entendi') and 'R$' not in t and await p.locator('.av-ex .chip-btn').count()>=4,t)
            for i in range(await p.locator('.av-ex .chip-btn').count()):
                await p.locator('.av-ex .chip-btn').nth(i).click(); await p.wait_for_timeout(200); t=await p.evaluate("document.querySelector('.av-resp').innerText"); ok(f'{w}: exemplo {i+1} tem resposta',not t.startswith('Não entendi'),t)
            await p.evaluate("render(true);0"); await p.wait_for_timeout(300); ok(f'{w}: a resposta continua depois de redesenhar',await p.locator('.av-resp').count()==1 and await p.evaluate(OV)<=0)
            # cópia de segurança
            r=await p.evaluate("""(async()=>{await modulo('backup');await saveConfig(f=>Object.assign({},f,{avisos:{ignorar:['filmes ja'],vistos:{}}}));
              const lido=lerBackup(JSON.stringify({registros:[{id:'geral',col:'config',dados:{avisos:{ignorar:['x',5,null],vistos:{[S.mesHoje]:['cat:lazer'],'2001-01':['velho'],ruim:'z'}}}}]}));await restaurarBackup(lido);return cfg().avisos})()""")
            ok(f'{w}: a cópia restaura e valida as escolhas',sorted(r['ignorar'])==['filmes ja','x'] and list(r['vistos'].values())==[['cat:lazer']],r)
            # tema escuro: o texto continua legível
            await p.evaluate("localStorage.setItem('fin.tema','escuro');aplicarAparencia();render(true);0"); await p.wait_for_timeout(400)
            cs=await p.evaluate("""[...document.querySelectorAll('.av-abre,.av-abre small,.av-resp,.av-resp p,.av-q,.av-tot b,.av-ex .chip-btn,.av-proj')].filter(e=>e.offsetParent).map(e=>{const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),L=k=>{c.fillStyle=k;c.fillRect(0,0,1,1);const d=[...c.getImageData(0,0,1,1).data].slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*d[0]+.7152*d[1]+.0722*d[2]};
              let b=e,f;while(b&&/rgba\\(0, 0, 0, 0\\)|transparent/.test(f=getComputedStyle(b).backgroundColor))b=b.parentElement;const x=L(f),y=L(getComputedStyle(e).color);return [e.className||e.tagName,Math.round((Math.max(x,y)+.05)/(Math.min(x,y)+.05)*10)/10]})""")
            ok(f'{w}: tema escuro com contraste de 4,5 ou mais',len(cs)>8 and all(c[1]>=4.5 for c in cs),[c for c in cs if c[1]<4.5])
            if FOTOS: await p.screenshot(path=f'{FOTOS}/escuro-{w}.png',full_page=True)
            await p.evaluate("localStorage.removeItem('fin.tema');aplicarAparencia();render(true);0"); await p.wait_for_timeout(300)
            if FOTOS: await p.screenshot(path=f'{FOTOS}/periodos-{w}.png',full_page=True)
            tx=await p.evaluate("document.body.innerText"); ok(f'{w}: nada escrito como null, undefined, NaN ou object',not re.search(r'\bnull\b|undefined|\bNaN\b|\[object',tx)); ok(f'{w}: sem a palavra IA',not re.search(r'\bIA\b',tx))
            # app sem gastos e gasto sem histórico
            await p.evaluate("for(const k in S.store)if(/^(gastos|contas)/.test(k))S.store[k]=[];location.hash='#mes';render(true);0"); await p.wait_for_timeout(500)
            ok(f'{w}: sem gastos, só uma linha discreta',await p.locator('.av-linha').count()==1 and await p.locator('.card[data-titulo=Avisos]').count()==0)
            await p.evaluate("S.store['gastos:'+S.mesHoje.slice(0,4)]=[{id:'z1',criado:1,descricao:'Lanche',categoria:'Lazer',forma:'Pix',data:HJ,mes:S.mesHoje,ano:+S.mesHoje.slice(0,4),valor:12,quem:'Ana'}];render(true);0"); await p.wait_for_timeout(400); t=await p.evaluate(CARD('Avisos'))
            ok(f'{w}: sem meses anteriores diz que ainda não há base',t and 'Ainda não há base para comparar' in t and 'sem alertas' in t,t)
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3]); await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
