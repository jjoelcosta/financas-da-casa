# Gera a pasta teste/ (endereço de teste do app): uma cópia desta versão, só com dados fictícios.
# Uso: python3 testes/gerar_teste.py [pasta de saída]
# O que muda na cópia: sem Supabase (config vazio), sem service worker, preferências do aparelho separadas
# das do app de verdade (prefixo "teste.") e os exemplos abaixo, refeitos a cada abertura.
import os,re,shutil,sys
RAIZ=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
SAI=os.path.abspath(sys.argv[1]) if len(sys.argv)>1 else os.path.join(RAIZ,'teste')
ler=lambda n:open(os.path.join(RAIZ,n),encoding='utf-8').read()
def troca(t,de,para):
    assert t.count(de)==1,(de[:70],t.count(de))
    return t.replace(de,para)
if os.path.isdir(SAI): shutil.rmtree(SAI)
os.makedirs(SAI)
for n in os.listdir(RAIZ):
    if re.search(r'\.(js|css|png)$',n) and n not in('sw.js','config.js','app.js'): shutil.copy(os.path.join(RAIZ,n),SAI)
def grava(n,t): open(os.path.join(SAI,n),'w',encoding='utf-8').write(t)
# página: separa as preferências antes de qualquer outra coisa e tira o endereço do Supabase
ISOLA="""<script>/* endereço de TESTE: o que fica guardado no aparelho não se mistura com o app de verdade */
(function(){try{var P=Storage.prototype,g=P.getItem,s=P.setItem,r=P.removeItem,k='teste.';
P.getItem=function(n){return g.call(this,k+n)};P.setItem=function(n,v){return s.call(this,k+n,v)};P.removeItem=function(n){return r.call(this,k+n)};
if(!localStorage.getItem('fin.cor'))localStorage.setItem('fin.cor','azul-profundo')}catch(e){}})()</script>
"""
t=ler('index.html')
t=troca(t,'<title>Finanças da casa</title>','<title>TESTE · Finanças da casa</title>\n'+ISOLA.strip())
t=troca(t,'content="Finanças">','content="Finanças TESTE">')
t,n=re.subn(r'<link rel="preconnect" href="https://[a-z0-9]+\.supabase\.co"[^>]*>\n','',t);assert n==1
t,n=re.subn(r'(<script src="app\.js\?v=\d+"></script>)',r'\1\n<script src="exemplos.js"></script>',t);assert n==1
grava('index.html',t)
grava('config.js','// Endereço de teste: sem banco de dados. Tudo aqui é fictício e some ao fechar.\nwindow.FINANCAS_CONFIG={};\n')
a=ler('app.js')
a=troca(a,"if('serviceWorker' in navigator&&window.isSecureContext){","if(false){/* endereço de teste: sem service worker */")
a,n=re.subn(r"'Modo de demonstração: o Supabase ainda não foi configurado\.[^']*'","'Versão de TESTE com dados inventados. Pode lançar, editar e apagar à vontade: nada daqui vai para o app de vocês, e tudo volta ao começo ao reabrir.'",a);assert n==1
a=troca(a,"set('off','Demonstração','Modo de demonstração: nada é salvo')","set('off','TESTE','Versão de teste: nada é salvo')")
grava('app.js',a)
# v90: todo endereço de vendor/ entre aspas, com ou sem "./" (o import('./vendor/pdfjs/...') ficava de fora e o PDF não abria no teste)
VEND=re.compile('([\'"])(?:\\./)?vendor/')
for n in('foto.js','importar.js','leitorqr.js'):
    x=ler(n);x,q=VEND.subn(r'\1../vendor/',x);assert q>0,n
    assert not VEND.search(x),n
    grava(n,x)
m=ler('manifest.webmanifest');m=troca(m,'"name": "Finanças da casa"','"name": "TESTE Finanças da casa"');m=troca(m,'"short_name": "Finanças"','"short_name": "Finanças TESTE"');grava('manifest.webmanifest',m)
grava('exemplos.js',r"""/* Dados inventados do endereço de teste: três meses até hoje. Nada aqui é real. */
(()=>{const m=S.mesHoje,dia=+hoje().slice(8,10),p2=n=>String(n).padStart(2,'0');let n=0;
const menos=(x,q)=>{let[a,b]=x.split('-').map(Number);b-=q;while(b<1){b+=12;a--}while(b>12){b-=12;a++}return a+'-'+p2(b)};
const meses=[menos(m,2),menos(m,1),m],ini=meses[0];
S.config=Object.assign({},S.config||{},{pessoas:['Ana','Bruno'],cartoes:['Nubank','Itaú'],locais:[
{id:'A',nome:'Conta Itaú',tipo:'conta',dono:'Ana',inicial:1800,desde:ini},{id:'B',nome:'Vale alimentação',tipo:'outro',dono:'Bruno',inicial:300,desde:ini},{id:'C',nome:'Dinheiro',tipo:'dinheiro',dono:'',inicial:420,desde:ini}]});
S.store={};
const add=(col,d)=>{const k=['entradas','gastos','contas'].includes(col)?col+':'+d.mes.slice(0,4):col;(S.store[k]=S.store[k]||[]).push(Object.assign({id:'ex'+(n++),criado:1700000000000+n},d.mes?{ano:+d.mes.slice(0,4)}:{},d))};
meses.forEach((mm,i)=>{const at=mm===m,f=[.92,.97,1][i],d=x=>mm+'-'+p2(at?Math.min(x,dia):x),r=v=>Math.round(v*f*100)/100;
const it=(nome,qtd,un,unit)=>({nome,qtd,un,unit:r(unit),total:Math.round(qtd*r(unit)*100)/100});
add('entradas',{descricao:'Salário Ana',tipo:'Salário',valor:6200,mes:mm,data:d(5),local:'A',quem:'Ana'});
add('entradas',{descricao:'Salário Bruno',tipo:'Salário',valor:4100,mes:mm,data:d(5),local:'A',quem:'Bruno'});
add('entradas',{descricao:'Auxílio',tipo:'Auxílio-alimentação',valor:900,mes:mm,data:d(1),local:'B',quem:'Bruno'});
const g=(desc,cat,v,fo,x,q,l,ct,ex)=>add('gastos',Object.assign({descricao:desc,categoria:cat,valor:r(v),forma:fo,data:d(x),mes:mm,quem:q,parcelas:1},l?{local:l}:{},ct?{cartao:ct}:{},ex||{}));
const compra=(onde,x,q,itens)=>{const v=Math.round(itens.reduce((s,y)=>s+y.total,0)*100)/100;add('gastos',{descricao:onde,comercio:onde,categoria:'Mercado',valor:v,forma:'Débito',data:d(x),mes:mm,quem:q,parcelas:1,local:'A',itens})};
compra('Mercado Bom Preço',3,'Ana',[it('Ovos brancos 30un',1,'UN',21.9),it('Contra filé',1.4,'KG',49.9),it('Arroz 5kg',1,'UN',28.5),it('Leite 1L',12,'UN',4.79),it('Banana',1.8,'KG',6.99)]);
compra('Super Família',14,'Bruno',[it('Ovos brancos 30un',2,'UN',19.9),it('Patinho moído',1.2,'KG',38.9),it('Frango inteiro',2.3,'KG',12.9),it('Café 500g',1,'UN',24.9)]);
g('Feira','Mercado',84,'Dinheiro',6,'Bruno','C');g('Padaria','Padaria e lanches',37.5,'Vale',8,'Bruno','B');
g('Farmácia','Farmácia',129.9,'Crédito',9,'Ana','','Nubank');g('Uber','Uber e apps de transporte',46.3,'Crédito',10,'Bruno','','Nubank');g('Cinema','Lazer',88,'Crédito',12,'Ana','','Itaú',{marcador:'Passeio'});
g('Gasolina','Combustível',240,'Débito',13,'Bruno','A');g('Restaurante','Restaurante e delivery',176,'Crédito',20,'Ana','','Nubank');g('Curso','Cursos',199,'Pix',15,'Bruno','A');g('Dízimo','Doações e dízimo',1000,'Pix',6,'Ana','A');
const c=(nome,v,x)=>{const pago=!at||x<Math.min(dia,16);add('contas',Object.assign({nome,planejado:r(v),dia:x,mes:mm,pago},pago?{dataPago:d(x),local:'A',quem:'Ana'}:{}))};
c('Aluguel',2200,5);c('Internet',119.9,10);c('Energia',238,15);c('Condomínio',480,20);c('Faculdade',890,28);
add('reservas',{descricao:'Reserva',valor:500,mes:mm,data:d(6),mov:'aporte',local:'A',quem:'Ana'})});
/* a fatura mais antiga já foi paga; a do mês passado ainda não */
for(const k of ['Nubank','Itaú'])add('movs',{tipo:'fatura',mes:meses[0],cartao:k,valor:S.store&&Object.entries(S.store).filter(e=>e[0].startsWith('gastos')).flatMap(e=>e[1]).filter(g=>g.cartao===k&&g.mes===meses[0]).reduce((s,g)=>Math.round((s+g.valor)*100)/100,0),dataPago:meses[1]+'-10',local:'A'});
/* um gasto fora do costume, para o aviso aparecer */
add('gastos',{descricao:'Passeio no parque',categoria:'Lazer',valor:389.9,forma:'Débito',data:hoje(),mes:m,quem:'Bruno',parcelas:1,local:'A'});
add('metas',{nome:'Viagem de férias',alvo:8000,prazo:menos(m,-8)});
S.mes=m;render(true)})();
""")
print(SAI,len(os.listdir(SAI)),'arquivos')
