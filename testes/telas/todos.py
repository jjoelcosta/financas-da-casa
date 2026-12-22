"""Roda todos os testes de tela, um por vez, e resume. Uso: python3 testes/telas/todos.py"""
import subprocess,sys,os,glob,re
aqui=os.path.dirname(os.path.abspath(__file__));fora={'comum.py','todos.py','numeros_do_mes.py'};ruim=0
for f in sorted(glob.glob(os.path.join(aqui,'*.py'))):
    n=os.path.basename(f)
    if n in fora: continue
    r=subprocess.run([sys.executable,f],capture_output=True,text=True,cwd=aqui)
    oks=len(re.findall(r'^OK',r.stdout,re.M));fal=re.findall(r'^FALHA .*',r.stdout,re.M)
    extra=re.search(r'falhas: (\d+)',r.stdout)
    quebrou=r.returncode!=0 and not fal
    if fal or quebrou or (extra and extra.group(1)!='0'): ruim+=1
    print(('FALHOU ' if fal or quebrou or (extra and extra.group(1)!='0') else 'ok     ')+n+': '+(str(oks)+' verificações' if oks else r.stdout.strip().split('\n')[0][:80])+(', '+str(len(fal))+' falhas' if fal else '')+(' (o teste parou com erro)' if quebrou else ''))
    for x in fal[:5]: print('   '+x[:200])
    if quebrou: print('   '+r.stderr.strip().split('\n')[-1][:200])
print('Tudo certo.' if not ruim else str(ruim)+' arquivo(s) com falha.');sys.exit(1 if ruim else 0)
