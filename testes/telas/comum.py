import asyncio,json,os,sys
# pasta do app: variável APP, ou a raiz do repositório (duas pastas acima deste arquivo)
APP=os.environ.get('APP') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
# cópia de uma versão anterior para comparar os números do mês (opcional): variável BASE
BASE=os.environ.get('BASE') or ''
CHROME=os.environ.get('CHROME') or '/usr/bin/google-chrome'
from playwright.async_api import async_playwright
SEED="""()=>{const m='2026-12',pm='2026-11';let n=0;const id=()=>'x'+(n++);
const cfg=Object.assign({},S.config||{});cfg.pessoas=['Ana','Bruno'];cfg.cartoes=['Nubank','Itaú'];
cfg.locais=[{id:'A',nome:'Conta Itaú',tipo:'conta',dono:'Ana',inicial:1800,desde:pm},{id:'B',nome:'Vale alimentação',tipo:'outro',dono:'Bruno',inicial:300,desde:pm},{id:'C',nome:'Dinheiro',tipo:'dinheiro',dono:'',inicial:120,desde:pm}];
S.config=cfg;S.store={};const add=(col,d)=>{const k=['entradas','gastos','contas'].includes(col)?col+':'+d.mes.slice(0,4):col;(S.store[k]=S.store[k]||[]).push(Object.assign({id:id(),criado:1700000000000+n},d.mes?{ano:+d.mes.slice(0,4)}:{},d))};
for(const mm of [pm,m]){const f=mm===m?1:0.9;
add('entradas',{descricao:'Salário Ana',tipo:'Salário',valor:6200*f,mes:mm,data:mm+'-05',local:'A',quem:'Ana'});
add('entradas',{descricao:'Salário Bruno',tipo:'Salário',valor:4100,mes:mm,data:mm+'-05',local:'A',quem:'Bruno'});
add('entradas',{descricao:'Auxílio',tipo:'Auxílio-alimentação',valor:900,mes:mm,data:mm+'-01',local:'B',quem:'Bruno'});
const g=(d,c,v,fo,dia,q,l,ct,ex)=>add('gastos',Object.assign({descricao:d,categoria:c,valor:Math.round(v*f*100)/100,forma:fo,data:mm+'-'+dia,mes:mm,quem:q,parcelas:1},l?{local:l}:{},ct?{cartao:ct}:{},ex||{}));
g('Supermercado','Mercado',612.4,'Débito','03','Ana','A');g('Feira','Mercado',84,'Dinheiro','06','Bruno','C');g('Padaria','Padaria e lanches',37.5,'Vale','08','Bruno','B');
g('Farmácia','Farmácia',129.9,'Crédito','09','Ana','','Nubank');g('Uber','Uber e apps de transporte',46.3,'Crédito','10','Bruno','','Nubank');g('Cinema','Lazer',88,'Crédito','12','Ana','','Itaú',{marcador:'Passeio'});
g('Gasolina','Combustível',240,'Débito','13','Bruno','A');g('Restaurante','Restaurante e delivery',176,'Crédito','14','Ana','','Nubank');g('Curso','Cursos',199,'Pix','15','Bruno','A');g('Dízimo','Doações e dízimo',1000,'Pix','06','Ana','A');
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
    p=await ctx.new_page()
    async def rc(route): await route.fulfill(body='window.FINANCAS_CONFIG={}',content_type='application/javascript')
    await p.route('**/config.js*',rc)
    async def ab(route): await route.abort()
    await p.route('https://**',ab)
    errs=[]; p.on('pageerror',lambda e:errs.append(str(e)[:300])); p.on('console',lambda m:errs.append('console:'+m.text[:200]) if m.type=='error' and 'ERR_FAILED' not in m.text and 'net::' not in m.text and 'wasm' not in m.text and 'ArrayBuffer instantiation' not in m.text and 'zxing' not in m.text else None)
    await p.goto('file://'+pasta+'/index.html'); await p.wait_for_timeout(1500)
    await p.evaluate(SEED); await p.evaluate("S.ajSec='tudo'"); await p.wait_for_timeout(800)
    return br,p,errs
