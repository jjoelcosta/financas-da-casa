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
- Os dados são de novembro e dezembro de 2026 e o "hoje" do teste fica parado em 27/12/2026 (`comum.py`, `SEED` e `HOJE`); os valores esperados valem para esse dia. `HOJE=AAAA-MM-DD` existe para investigar um caso em outra data; com outro dia, vários testes acusam diferença só por causa da data.

## O que cada arquivo cobre

| Arquivo | Cobre |
|---|---|
| `ver_gasto_e_itens.py` | tela de ver o gasto, edição, itens e a regra do valor que acompanha a soma |
| `ver_registros.py` | ver entrada, conta, reserva e transferência antes de editar |
| `unidades_v98.py` | item sem nota pelos campos, medidas e conferência (v98/v99) |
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
| `compras_v96.py` | quadro "Preços que mudaram", evolução do preço por item na janela do produto, comércios em cartões e setas com "Últimos N meses" |
| `pagamentos_v97.py` | "Gasto por comércio" só com compras e o quadro "Pagamentos e serviços": cartões por destino, filtro pela forma de pagamento (Pix, crédito…), totais que fecham, PDF |
| `marcador_renomear_v97.py` | renomear um marcador: gastos, contas e entradas de todos os anos, orçamento e partes, Desfazer, e juntar com outro só com a caixa marcada |

Quando uma regra do app mudar de propósito, atualize a verificação correspondente no mesmo envio, para os testes não ficarem velhos.


## Revisão dos testes na versão 96 (30/12/2026)

Os testes de tela tinham ficado para trás: as telas mudaram da versão 47 à 96 e 21 arquivos acusavam falha sem que o app estivesse errado. Todos foram conferidos, um por um, contra o app e as regras do README, e atualizados. Nenhum escondia erro do app.

- **Relógio parado.** `comum.py` fixa o "hoje" do teste em 27/12/2026 (os valores esperados valem para esse dia). Os dados de exemplo são de novembro e dezembro de 2026; sem isso, o resultado mudava com o dia em que o teste rodava e tudo quebraria em janeiro.
- **Categorias atuais.** Os dados de exemplo usam os nomes de hoje (Padaria, Restaurante, Dízimos e ofertas), não os de antes da versão 54.
- **Ajudas novas em `comum.py`:** `aba(p,'produtos')` vai para uma aba de Análises, abre os quadros recolhidos e, na de Compras, mostra a lista inteira de produtos; `abrir_quadros(p)` abre os quadros recolhidos da tela; `COLAR_NOTA` imita colar o texto da nota na caixa (desde a versão 90 o app não lê mais a área de transferência).
- **O que mudou de regra e os testes passaram a conferir:** salário da previsão pessoa por pessoa; entrada com data futura fica "a receber" e só entra no total do mês no dia; gasto fora do crédito com data futura fica programado; "Livre depois de pagar tudo" conta o que há a receber; com um marcador escolhido, Lançamentos mostra só ele; comércios em cartões; abas de Análises no lugar dos atalhos.

## Ao publicar

Cada envio ao repositório dispara uma publicação do GitHub Pages. Publique cada versão em um envio só (ou dois, no máximo): vários envios seguidos cancelam as publicações anteriores e, em 30/12/2026, a última ficou presa na fila do GitHub sem começar.
