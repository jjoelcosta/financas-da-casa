import asyncio,json,os,sys
# pasta do app: variável APP, ou a raiz do repositório (duas pastas acima deste arquivo)
APP=os.environ.get('APP') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
# cópia de uma versão anterior para comparar os números do mês (opcional): variável BASE
BASE=os.environ.get('BASE') or ''
HOJE=os.environ.get('HOJE') or '2026-12-27'
CHROME=os.environ.get('CHROME') or '/usr/bin/google-chrome'
from playwright.async_api import async_playwright
# categorias com os nomes atuais do app (desde a v54: Padaria, Restaurante, Dízimos e ofertas)
SEED="""()=>{const m='2026-12',pm='2026-11';let n=0;const id=()=>'x'+(n++);
const cfg=Object.assign({},S.config||{});cfg.pessoas=['Ana','Bruno'];cfg.cartoes=['Nubank','Itaú'];
cfg.locais=[{id:'A',nome:'Conta Itaú',tipo:'conta',dono:'Ana',inicial:1800,desde:pm},{id:'B',nome:'Vale alimentação',tipo:'outro',dono:'Bruno',inicial:300,desde:pm},{id:'C',nome:'Dinheiro',tipo:'dinheiro',dono:'',inicial:120,desde:pm}];
S.config=cfg;S.store={};const add=(col,d)=>{const k=['entradas','gastos','contas'].includes(col)?col+':'+d.mes.slice(0,4):col;(S.store[k]=S.store[k]||[]).push(Object.assign({id:id(),criado:1700000000000+n},d.mes?{ano:+d.mes.slice(0,4)}:{},d))};
for(const mm of [pm,m]){const f=mm===m?1:0.9;
add('entradas',{descricao:'Salário Ana',tipo:'Salário',valor:6200*f,mes:mm,data:mm+'-05',local:'A',quem:'Ana'});
add('entradas',{descricao:'Salário Bruno',tipo:'Salário',valor:4100,mes:mm,data:mm+'-05',local:'A',quem:'Bruno'});
add('entradas',{descricao:'Auxílio',tipo:'Auxílio-alimentação',valor:900,mes:mm,data:mm+'-01',local:'B',quem:'Bruno'});
const g=(d,c,v,fo,dia,q,l,ct,ex)=>add('gastos',Object.assign({descricao:d,categoria:c,valor:Math.round(v*f*100)/100,forma:fo,data:mm+'-'+dia,mes:mm,quem:q,parcelas:1},l?{local:l}:{},ct?{cartao:ct}:{},ex||{}));
g('Supermercado','Mercado',612.4,'Débito','03','Ana','A');g('Feira','Mercado',84,'Dinheiro','06','Bruno','C');g('Padaria','Padaria',37.5,'Vale','08','Bruno','B');
g('Farmácia','Farmácia',129.9,'Crédito','09','Ana','','Nubank');g('Uber','Uber e apps de transporte',46.3,'Crédito','10','Bruno','','Nubank');g('Cinema','Lazer',88,'Crédito','12','Ana','','Itaú',{marcador:'Passeio'});
g('Gasolina','Combustível',240,'Débito','13','Bruno','A');g('Restaurante','Restaurante',176,'Crédito','14','Ana','','Nubank');g('Curso','Cursos',199,'Pix','15','Bruno','A');g('Dízimo','Dízimos e ofertas',1000,'Pix','06','Ana','A');
const c=(nome,v,dia,pago)=>add('contas',Object.assign({nome,planejado:Math.round(v*f*100)/100,dia,mes:mm,pago},pago?{dataPago:mm+'-'+String(dia).padStart(2,'0'),local:'A',quem:'Ana'}:{}));
c('Aluguel',2200,5,true);c('Internet',119.9,10,true);c('Energia',238,15,mm===pm);c('Condomínio',480,20,mm===pm);c('Faculdade',890,25,false);
add('reservas',{descricao:'Reserva',valor:500,mes:mm,data:mm+'-06',mov:'aporte',local:'A',quem:'Ana'});}
add('metas',{nome:'Viagem de férias',alvo:8000,prazo:'2027-08'});
S.mes=m;render(true)}"""
async def abrir(pw,pasta,w=390):
    br=await pw.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    ctx=await br.new_context(viewport={'width':w,'height':844},service_workers='block',is_mobile=True,has_touch=True)
    # os testes antigos usam o formulário inteiro de uma vez (Aparência > Jeito de lançar > Completo); a tela rápida tem teste próprio (lancar_v87.py)
    await ctx.add_init_script("try{if(!localStorage.getItem('fin.lancar'))localStorage.setItem('fin.lancar','completo')}catch(e){}")
    # o relógio do teste fica parado num dia fixo (variável HOJE, AAAA-MM-DD; padrão 27/12/2026: depois das datas dos dados de exemplo e com dias de sobra até o fim do mês), para o resultado não mudar com o dia em que o teste roda
    await ctx.add_init_script("(()=>{const R=Date,d=new R('%sT12:00:00').getTime()-R.now();class D extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+d)}static now(){return R.now()+d}}window.Date=D})()"%HOJE)
    p=await ctx.new_page()
    async def rc(route): await route.fulfill(body='window.FINANCAS_CONFIG={}',content_type='application/javascript')
    await p.route('**/config.js*',rc)
    async def ab(route): await route.abort()
    await p.route('https://**',ab)
    errs=[]; p.on('pageerror',lambda e:errs.append(str(e)[:300])); p.on('console',lambda m:errs.append('console:'+m.text[:200]) if m.type=='error' and 'ERR_FAILED' not in m.text and 'net::' not in m.text and 'wasm' not in m.text and 'ArrayBuffer instantiation' not in m.text and 'zxing' not in m.text else None)
    await p.goto('file://'+pasta+'/index.html'); await p.wait_for_timeout(1500)
    await p.evaluate(SEED); await p.evaluate("S.ajSec='tudo'"); await p.wait_for_timeout(800)
    return br,p,errs

# desde a v88 muitos quadros começam recolhidos (o texto de dentro não entra no innerText e os botões não recebem clique): abre todos os que estiverem fechados na tela
ABRIR_QUADROS="(()=>{let n=0;for(let i=0;i<3;i++)document.querySelectorAll('section.card.dobra.fechado').forEach(s=>{const b=s.querySelector('.dobra-bt');if(b){b.click();n++}});return n})()"
async def abrir_quadros(p):
    n=await p.evaluate(ABRIR_QUADROS); await p.wait_for_timeout(300); return n

# v90: "Colar nota" abre a caixa e a pessoa cola nela (o app lê sozinho). Imita isso: toca no botão, põe o texto na caixa e dispara o "paste"
COLAR_NOTA="(t)=>{const b=[...document.querySelectorAll('#dlg .btn')].find(e=>/^Colar (outra )?nota/.test(e.textContent.trim()));b.click();const x=document.querySelector('#dlg .nota-txt');x.value=t;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('paste',{bubbles:true}))}"

# v88/v94: Análises tem abas (resumo, produtos, categorias, evolucao, previsao, avisos); a aba Compras abre em cartões de seção.
# Vai para a aba, abre os quadros recolhidos e, na de Compras, mostra a lista inteira de produtos (como os testes antigos esperam)
async def aba(p,k,lista=True):
    b=p.locator('.abas-per [data-aba-bt="%s"]'%k)
    if await b.count(): await b.first.click(); await p.wait_for_timeout(400)
    await abrir_quadros(p)
    if lista and k=='produtos':
        t=p.locator('.sec-todos')
        if await t.count() and await t.first.is_visible(): await t.first.click(); await p.wait_for_timeout(300)


# v99: item sem nota entra pelos campos (item, quantidade, medida, preço por medida e total); a linha de texto livre saiu.
# item(): preenche os campos e toca em "Adicionar item". itens(): atalho para os testes antigos, que descreviam os itens em texto
# ("arroz 12,90; leite 3 x 4,50; 2 leite 9,00; banana 0,5 x 7,00"): cada um é preenchido nos campos, pela tela.
async def item(p,nome,total=None,qtd=None,un=None,pu=None,por=None,add=True):
    C=lambda s:p.locator('#dlg .it-campos '+s)
    await C('.it-novo-nome').fill(nome)
    if un: await C('.it-uns').select_option(un)
    if qtd is not None: await C('.it-qtd').fill(qtd)
    if por is not None: await C('.it-por').fill(por)
    if pu is not None: await C('.it-pu').fill(pu)
    if total is not None: await C('.it-tot').fill(total)
    await p.wait_for_timeout(100)
    if add:
        N="document.querySelectorAll('#dlg .itens-lista .item-cmp, #dlg .itens-lista .item-lin').length"
        n0=await p.evaluate(N); await C('.it-campos-add').click(); await p.wait_for_timeout(350)
        # o item tem de ter entrado na lista: erro de "falta o nome" ou "falta o valor" não passa calado
        if await p.evaluate(N)!=n0+1: raise AssertionError('item não entrou na lista: %r (%s)'%(nome,await p.evaluate("((document.querySelector('#dlg .it-campos-erro')||{}).textContent||'')")))
async def itens(p,txt):
    import re
    for t in [x.strip() for x in re.split(r'[;\n]+',txt) if x.strip()]:
        m=re.match(r'^(.*?)\s+(\d+(?:,\d+)?)\s*x\s*(\d+(?:,\d+)?)$',t)
        if m: await item(p,m.group(1),qtd=m.group(2),pu=m.group(3)); continue
        m=re.match(r'^(\d{1,3})\s+(\D.*?)\s+(\d+(?:,\d+)?)$',t)
        if m: await item(p,m.group(2),qtd=m.group(1),total=m.group(3)); continue
        m=re.match(r'^(.*?)\s+(\d+(?:,\d+)?)$',t)
        await item(p,m.group(1),total=m.group(2))
