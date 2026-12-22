"""Compara os números do mês (entradas, gastos, contas, resultado e saldos) entre duas cópias do app.
Uso: BASE=/caminho/da/versao/anterior python3 numeros_do_mes.py   (APP = a pasta do app; padrão: a raiz do repositório)
Serve para conferir que uma mudança de tela não mexeu em nenhuma conta."""
import asyncio,sys
from playwright.async_api import async_playwright
from comum import abrir,APP,BASE
NUM="JSON.stringify(['2026-11','2026-12','2027-01'].map(m=>{const c=calc(m),s=saldosLocais(m);return [c.entradas,c.gastos,c.contasPagas,c.contasPend,c.reservas,c.restante,c.credito,c.debito,s.total.fim,s.livre,s.aPagar]}))"
async def main():
    if not BASE: print('Defina BASE com a pasta da versão anterior para comparar.'); return
    async with async_playwright() as pw:
        r=[]
        for pasta in (BASE,APP):
            br,p,errs=await abrir(pw,pasta,390); r.append(await p.evaluate(NUM)); await br.close()
        print('idênticos:',r[0]==r[1])
        if r[0]!=r[1]: print('antes :',r[0]); print('depois:',r[1]); sys.exit(1)
asyncio.run(main())
