// deslizar.js: quando o gesto abre as ações e quando a linha volta
const D=require('../deslizar.js').destino,a=require('assert');
a.equal(D(-20,0,210,false),false);a.equal(D(-100,0,210,false),true);
a.equal(D(-30,-.8,210,false),true,'gesto rápido abre');a.equal(D(-8,-.8,210,false),false,'toque tremido não abre');
a.equal(D(-150,.6,210,true),false,'gesto rápido de volta fecha');
a.equal(D(-190,0,210,true),true);a.equal(D(-120,0,210,true),false);
console.log('deslizar: ok');
