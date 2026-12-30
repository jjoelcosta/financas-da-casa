# Testes de tela

Abrem o app de verdade num Chrome sem janela, em modo de demonstração (sem Supabase), com dados fictícios, em 320 e 390 px de largura.
Conferem o que aparece na tela, o que é gravado e se alguma tela ficou com rolagem lateral ou erro de script.

## Como rodar

```
pip install playwright          # uma vez
python3 testes/telas/todos.py   # roda todos e resume
python3 testes/telas/ver_gasto_e_itens.py   # ou um só
```

- `CHROME=/caminho/do/chrome` se o Chrome não estiver em `/usr/bin/google-chrome`.
- `APP=/outra/pasta` para testar outra cópia do app (padrão: a raiz do repositório).
- `BASE=/pasta/da/versao/anterior python3 testes/telas/numeros_do_mes.py` compara os números do mês entre duas cópias: use antes de publicar uma mudança de tela, para ver que nenhuma conta mudou.
- Os testes usam a data de hoje e dados de novembro e dezembro de 2026; alguns valores esperados dependem disso (`comum.py`, `SEED`).

## O que cada arquivo cobre

| Arquivo | Cobre |
|---|---|
| `ver_gasto_e_itens.py` | tela de ver o gasto, edição, itens e a regra do valor que acompanha a soma |
| `ver_registros.py` | ver entrada, conta, reserva e transferência antes de editar |
| `itens_rapidos.py` | digitação rápida de itens |
| `colar_nota.py` | "Colar nota" em um toque e os casos sem permissão |
| `medidas.py` | regra única de medida (kg, litro, unidade, tamanho presumido) |
| `uso_geral.py` | uso do dia a dia, produtos e Ajustes |
| `viagens_evolucao.py` | viagens, PDF da viagem, evolução e dízimos |
| `importar_viagem.py` | importação marcando gastos de viagem |
| `cartoes_inicio.py` | cartões no Início e a fatura para ver |
| `previsao_regras_relatorio.py` | previsão de caixa, regras automáticas, relatório do ano e planilhas |
| `layout_aparencia.py` | Início recolhido, limite junto do cartão, atalhos, gráfico, filtros, tema e cores |
| `pagina_parada.py` | página de trás parada com uma folha aberta |
| `revisao_v38.py` | correções da revisão do código |
| `formularios_por_tipo.py` | formulário do gasto conforme a categoria, e entrada, reserva e conta conforme o tipo |
| `nota_nao_encontrada.py` | nota em contingência e endereço da nota guardado para tentar depois |
| `so_a_nota.py` | ler só a nota fiscal, sem detalhar itens, em qualquer gasto |
| `categoria_pela_nota.py` | categoria escolhida ou sugerida pela nota e categorias novas |
| `melhorias_v68.py` | melhorias de layout da versão 68 e a etiqueta de parcela |
| `foto_da_nota.py` | "Foto da nota" lê os itens do texto da foto, no aparelho (sobe um servidor local) |
| `melhorias_v72.py` | visuais Grafite claro e Azul profundo, Ajustes em seções e as melhorias de layout da versão 72 |
| `lancar_v87.py` | lançar em poucos toques: teclado, sugestão, detalhes, troca de tipo, QR code, parcelas, erros, puxar a folha, jeito Completo |
| `melhorias_v74.py` | tela inicial compacta da versão 74: contas três por linha, atenção em duas linhas, fatura numa linha |
| `compras_v75.py` | aba Compras de Períodos: produtos em cartões, busca, ordem, período próprio, comércios e preço entre mercados |
| `programado.py` | lançamento com data futura só mexe no saldo do local no dia |
| `gasto_por_comercio.py` | quadro de gasto por comércio, juntar e separar nomes, tela do comércio |
| `avisos.py` | avisos no Início e em Períodos: assinaturas, ritmo, alertas, resumo e o campo Pergunte |
| `conferencia_no_topo.py` | conferência dos itens junto do valor grande |
| `marcador_e_regra_anos.py` | filtro por marcador em todos os tipos e regra aplicada a todos os anos |
| `dados_aleatorios.py` | 40 conjuntos de dados aleatórios: abre todas as telas e confere as contas |
| `camera_direta_v79.py` | só "Ler QR code" abre a câmera (no mesmo toque); "Ler a nota fiscal" mostra os três jeitos de ler a nota; câmera negada mostra o aviso |
| `leitor_qr_v87.py` | lê QR codes fictícios por uma câmera simulada: nota comum, em contingência, desfocada, lente do iPhone, zoom e luz |
| `mes_vazio_v87.py` | mês sem lançamentos abre em todos os visuais |
| `inicio_v88.py` | tela inicial em painel: sobra, a vencer, anel, ocultar valores, busca e perfil |
| `deslizar_v88.py` | deslizar as linhas com toque de verdade: abrir, voltar, rolar, excluir e desfazer, repetir, pagar; mouse e teclado |
| `analises_v88.py` | menu novo, painel de Análises, partes de Planejar e o PDF completo |
| `correcoes_v89.py` | excluir com o lançamento alterado no outro celular, ocultar valores, título do que vence, troca de tipo, PDF e deslizar para a direita |
| `compras_v94.py` | aba Compras por seção: cartões, seção aberta, busca, Detalhes, comparação curta, linhas de comércios, mercados e relatório, e o PDF |

Quando uma regra do app mudar de propósito, atualize a verificação correspondente no mesmo envio, para os testes não ficarem velhos.
