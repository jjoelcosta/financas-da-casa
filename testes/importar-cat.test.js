/* Rodar: node testes/importar-cat.test.js  (descrições fictícias de extrato) */
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..');const Categoria=require(path.join(R,'categoria.js'));let ok=0,f=0;
const eq=(n,a,b)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{f++;console.log('FALHOU',n,JSON.stringify(a),'esperado',JSON.stringify(b))}};
const app=fs.readFileSync(path.join(R,'app.js'),'utf8'),imp=fs.readFileSync(path.join(R,'importar.js'),'utf8');
const nl=app.split('\n').find(l=>/^const norm=/.test(l)),a=imp.indexOf('const INI_CONTA'),b=imp.indexOf('const semDataFim=');
const F=new Function('Categoria',nl+'\n'+imp.slice(a,b)+'\nreturn {norm,palavrasDaDesc};')(Categoria);
const L=Categoria.comNovas103(Categoria.comNovas54(Categoria.comNovas(['Mercado','Padaria','Restaurante','Farmácia','Combustível','Compras online','Uber e apps de transporte','Tarifas bancárias e juros','Academia e esportes','Dízimos e ofertas','Doações','Casa e manutenção','Lazer','Outros'])));
const cat=(d,l)=>{const LL=l||L;for(const c of F.palavrasDaDesc(F.norm(d))){const x=LL.includes(c)?c:Categoria.naLista(c,LL);if(x)return x}return 'Outros'};
for(const[d,c]of[['DROGARIA SP DELIVERY','Farmácia'],['PADARIA PAO E LANCHES','Padaria'],['PG *TON LANCHES','iFood e lanches'],['JUROS E MULTA ATRASO','Tarifas bancárias e juros'],['MULTA CONTRATUAL ACADEMIA','Academia e esportes'],
  ['IGREJA BATISTA','Dízimos e ofertas'],['RECARGA VALE TRANSPORTE','Outros'],['MERCADO PAGO*PADARIA','Padaria'],['PIX PARQUE SHOPPING','Outros'],['UBER *EATS','iFood e lanches'],['UBER *TRIP','Uber e apps de transporte'],
  ['MC DONALDS','iFood e lanches'],['NET SERVICOS','Internet residencial'],['DEB AUT CLARO TV','TV a cabo'],['PAGTO OI TV','TV a cabo'],['PACOTE DE DADOS TIM','Internet celular'],['SEGURO AUTO PORTO','Seguro do carro'],['TRANSPORTE ESCOLAR X','Transporte escolar'],['BK BRASIL','iFood e lanches'],['DEB AUT VIVO','Celular (pós-pago)'],
  ['PIX FULANO CLARO','Outros'],['IFOOD *RESTAURANTE','iFood e lanches'],['POSTO ALE','Combustível'],['SUPERMERCADO RIO CLARO','Mercado'],['CINEMARK PARQUE SHOPPING','Lazer'],['MERCADO PAGO','Compras online'],['MULTA DE TRANSITO DETRAN','Multas']])
  eq('extrato '+d,cat(d),c);
/* sem a categoria na lista, a vizinha */
const ant=['Mercado','Padaria e lanches','Restaurante e delivery','Doações e dízimo','Casa e manutenção','Pets','Outros'];
eq('vizinhas',['IFOOD *X','ULTRAGAZ','IGREJA X','CLINICA VETERINARIA'].map(d=>cat(d,ant)),['Restaurante e delivery','Casa e manutenção','Doações e dízimo','Pets']);
eq('dízimo com a lista de fábrica',cat('PAROQUIA SAO JOSE',['Dízimos e ofertas','Doações','Outros']),'Dízimos e ofertas');
console.log('\n'+ok+' verificações passaram, '+f+' falharam');process.exit(f?1:0);
