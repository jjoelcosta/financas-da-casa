"""v42: lançamento com data futura só mexe no saldo do local no dia marcado."""
import asyncio
from playwright.async_api import async_playwright
from comum import abrir,APP
F=[]
def ok(n,c,d=''):
    print(('OK   ' if c else 'FALHA'),n,'' if c else str(d)[:700])
    if not c:F.append(n)
T="(document.querySelector('#dlg').innerText||'').replace(/\\u00a0/g,' ')"
SAL="(()=>{const s=saldosLocais(S.mesHoje),L=id=>{const x=s.linhas.find(z=>z.l.id===id);return [x.fim,x.entrou,x.saiu,x.aEntrar,x.aSair]};return {A:L('A'),C:L('C'),tot:s.total.fim,livre:s.livre,prev:[s.previsto.entra,s.previsto.sai,s.previsto.itens.length],ent:calc(S.mesHoje).entradas,gas:calc(S.mesHoje).gastos}})()"
async def main():
    async with async_playwright() as pw:
        for w in (320,390):
            br,p,errs=await abrir(pw,APP,w); errs.clear()
            hj=await p.evaluate("hoje()"); fim=await p.evaluate("(()=>{const[y,m]=hoje().split('-').map(Number);return new Date(y,m,0).getDate()})()")
            if int(hj[8:])>=fim: print('último dia do mês: não há data futura dentro do mês para testar'); await br.close(); continue
            fut=hj[:8]+str(min(fim,int(hj[8:])+5)).zfill(2); dm=fut[8:]+'/'+fut[5:7]
            a=await p.evaluate(SAL)
            # ---- entrada programada, pelo formulário
            await p.evaluate("formEntrada();0"); await p.wait_for_timeout(400)
            await p.evaluate("(()=>{const v=document.getElementById('f-valor');v.value='162100';v.dispatchEvent(new Event('input',{bubbles:true}));v.dispatchEvent(new Event('change',{bubbles:true}))})();0")
            await p.fill('#f-descricao','Entrada programada'); await p.fill('#f-data',fut); await p.locator('#f-data').blur(); await p.wait_for_timeout(300)
            t=await p.evaluate(T)
            ok(f'{w}: o formulário avisa que a data é futura','Data futura: o valor só entra no saldo em '+dm in t,t[-400:])
            await p.locator('#dlg button[type=submit]').last.click(); await p.wait_for_timeout(900)
            b=await p.evaluate(SAL)
            ok(f'{w}: a entrada programada não soma no local nem no total dos locais',b['A'][0]==a['A'][0] and b['A'][1]==a['A'][1] and b['tot']==a['tot'] and b['livre']==a['livre']+162100,[a,b])  # v47: "Livre depois de pagar tudo" conta o que há a receber no mês; o saldo de hoje, não
            ok(f'{w}: fica à parte, como a receber naquele local',b['A'][3]==162100 and b['prev']==[162100,0,1],b)
            ok(f'{w}: o total de entradas do mês só conta com ela no dia marcado (até lá é "a receber")',b['ent']==a['ent'],[a['ent'],b['ent']])
            ini=(await p.inner_text('main')).replace('\xa0',' ')
            ok(f'{w}: o Início mostra o que há a receber','a receber r$ 1.621,00 entra no saldo na data' in ' '.join(ini.lower().split()),ini[:500])  # v86: virou um quadrinho (nome, valor, explicação)
            await p.evaluate("(()=>{const o=JSON.parse(localStorage.getItem(DOBRAS)||'{}');o.locais=true;localStorage.setItem(DOBRAS,JSON.stringify(o));render(true)})();0"); await p.wait_for_timeout(400)
            loc=await p.evaluate("(()=>{const c=[...document.querySelectorAll('.card')].find(x=>/Saldo em cada local/.test(x.getAttribute('data-titulo')||x.querySelector('h2')?.textContent||''));if(!c)return '';if(c.classList.contains('fechado'))c.querySelector('.dobra-bt').click();return c.innerText.replace(/\\u00a0/g,' ')})()")
            await p.wait_for_timeout(300)
            loc=await p.evaluate("(()=>{const c=[...document.querySelectorAll('.card')].find(x=>/Saldo em cada local/.test(x.getAttribute('data-titulo')||x.querySelector('h2')?.textContent||''));return c?c.innerText.replace(/\\u00a0/g,' '):''})()")
            ok(f'{w}: o quadro de locais mostra a receber no local e no resumo','⏳ A receber: R$ 1.621,00' in loc and 'A receber até o fim do mês (ainda não somado)' in loc and 'Total nos locais hoje' in loc,loc[:900])
            ov=await p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"); ok(f'{w}: Início sem rolagem lateral',ov<=0,ov)
            await p.evaluate("location.hash='#lancamentos';0"); await p.wait_for_timeout(700)
            row=(await p.locator('.lan-row',has_text='Entrada programada').first.inner_text()).replace('\xa0',' ')
            ok(f'{w}: em Lançamentos aparece com a etiqueta de programado','programado para '+dm in row,row)
            await p.locator('.lan-row',has_text='Entrada programada').first.click(); await p.wait_for_timeout(400); t=await p.evaluate(T)
            ok(f'{w}: ao ver, diz que é programada e quando entra','Programada: só entra no saldo em '+dm in t and 'Vai entrar em' in t,t[:500])
            await p.evaluate("document.querySelector('#dlg').close();0")
            # ---- chegou o dia: a mesma entrada com a data de hoje passa a somar
            await p.evaluate("(()=>{const e=rows('entradas').find(x=>x.descricao==='Entrada programada');e.data=hoje();memoSaldos=null})();0")
            c=await p.evaluate(SAL)
            ok(f'{w}: no dia marcado, o valor entra no local e sai do a receber',c['A'][0]==a['A'][0]+162100 and c['tot']==a['tot']+162100 and c['A'][3]==0 and c['prev']==[0,0,0],c)
            await p.evaluate("(d)=>{const e=rows('entradas').find(x=>x.descricao==='Entrada programada');e.data=d;memoSaldos=null}",fut)
            # ---- gasto no Pix, reserva e transferência programados; gasto no crédito não muda
            await p.evaluate("""(d)=>{const k='gastos:2026',mes=d.slice(0,7);S.store[k].push({id:'pg1',criado:9e12,descricao:'Pix programado',categoria:'Lazer',forma:'Pix',local:'A',data:d,mes,ano:2026,valor:200,quem:'Ana'});
              S.store[k].push({id:'pg2',criado:9e12+1,descricao:'Crédito futuro',categoria:'Lazer',forma:'Crédito',cartao:'Nubank',data:d,mes,ano:2026,valor:70,quem:'Ana'});
              (S.store.reservas=S.store.reservas||[]).push({id:'pr1',criado:9e12+2,nome:'Aporte programado',tipo:'Reserva de emergência',valor:300,data:d,mes,local:'A',quem:'Ana'});
              (S.store.movs=S.store.movs||[]).push({id:'pt1',criado:9e12+3,tipo:'transf',de:'A',para:'C',valor:50,data:d,mes});memoSaldos=null}""",fut)
            d=await p.evaluate(SAL)
            ok(f'{w}: gasto no Pix, reserva e transferência com data futura não saem do local ainda',d['A'][0]==a['A'][0] and d['C'][0]==a['C'][0] and d['tot']==a['tot'],[a,d])
            ok(f'{w}: ficam como programado para sair (a transferência não conta duas vezes no total)',d['A'][4]==20000+30000+5000 and d['C'][3]==5000 and d['prev'][0]==162100 and d['prev'][1]==50000 and d['prev'][2]==4,d)
            ok(f'{w}: o gasto no crédito segue a regra da fatura, sem mexer em local',d['gas']==a['gas']+7000,[a['gas'],d['gas']])  # o gasto no crédito (70) conta pela fatura; o do Pix com data futura (200) fica programado até o dia
            await p.evaluate("render(true);0"); await p.wait_for_timeout(500)
            v=[(await r.inner_text()).replace('\xa0',' ') for r in await p.locator('.lan-row',has_text='rogramado').all()]
            ok(f'{w}: Pix e reserva programados têm a etiqueta; o crédito não',any('Pix programado' in x and 'programado para '+dm in x for x in v) and any('Aporte programado' in x and 'programado para '+dm in x for x in v) and 'programado para' not in (await p.locator('.lan-row',has_text='Crédito futuro').first.inner_text()),v)
            await p.evaluate("verGasto(rows('gastos').find(x=>x.id==='pg1'));0"); await p.wait_for_timeout(300)
            ok(f'{w}: ao ver o gasto programado, diz quando sai','Programado: só sai do saldo em '+dm in await p.evaluate(T)); await p.evaluate("document.querySelector('#dlg').close();0")
            # ---- outros meses: a regra é só do mês de hoje
            jan=await p.evaluate("(()=>{const m=addMes(S.mesHoje,1),s=saldosLocais(m),x=s.linhas.find(z=>z.l.id==='A');return [x.vindo,s.previsto.itens.length]})()")
            ok(f'{w}: visto do mês seguinte, tudo isso já aconteceu e está no saldo que veio',jan==[a['A'][0]+162100-20000-30000-5000,0],[jan,a['A'][0]])
            nov=await p.evaluate("(()=>{const s=saldosLocais(addMes(S.mesHoje,-1));return s.previsto.itens.length})()"); ok(f'{w}: mês passado não tem programado',nov==0)
            # ---- previsão de caixa conta o que está programado
            pv=await p.evaluate("(()=>{const d=dadosPrevisao(6),l=d.linhas[0];return [d.saldo,l.entradas,l.outros]})()")
            ok(f'{w}: a previsão de caixa parte do saldo de hoje e soma o programado no resto do mês',pv==[a['tot'],162100,50000],[pv,a['tot']])
            ok(f'{w}: sem erro de script',[x for x in errs if 'fonts' not in x]==[],errs[:3])
            await br.close()
    print('TOTAL FALHAS:',len(F),F)
asyncio.run(main())
