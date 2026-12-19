# Finanças da casa

Aplicativo web de controle financeiro doméstico para duas pessoas. Registra entradas, contas fixas, gastos, reservas, investimentos e metas, mês a mês, e mostra quanto resta para gastar. Foi pensado primeiro para o celular, instalado na tela inicial.

É uma página estática, sem etapa de build, que guarda os dados em um projeto [Supabase](https://supabase.com) com login e segurança por linha (RLS).

## Funções

- **Mês:** no topo, a faixa **Resta para gastar** com o quanto já foi usado das entradas, quanto falta em contas, o aviso de conta vencida ou perto de vencer e, no mês atual com entradas lançadas, **quanto dá para gastar por dia** até o fim do mês e como o mês fecha no ritmo atual. Abaixo, os totais de entradas, saídas, reservas, uso do débito e do crédito, com a variação em % sobre o mês anterior (no computador e no PDF, também o valor do mês anterior) (▲ verde quando melhora, ▼ ou ▲ vermelho quando piora), e o gráfico de para onde foi o dinheiro. Tocar no nome do mês abre a grade dos 12 meses com troca de ano. No celular, arrastar a tela para os lados troca de mês, e a tela se divide em **Resumo** e **Lançamentos**. No computador e no PDF aparece tudo junto.
- **Entradas:** salário, benefícios, auxílio-alimentação, 13º, férias, bônus e extras, com o percentual de cada uma.
- **Contas fixas:** aluguel, internet, luz, empréstimos e outras, com valor planejado e valor real, dia do vencimento, marcação de paga com "Quem pagou" e cópia das contas do mês anterior (o dia de vencimento vai junto). As contas ficam em ordem de vencimento e mostram "Vence dia 10", "Vence em 2 dias" ou "Vencida há 3 dias", com a vencida marcada em vermelho.
- **Conta fixa no cartão e por tempo limitado:** cada conta tem **forma de pagamento** (Pix, Débito, Crédito…). No **Crédito**, o app pede o cartão e o valor entra na **fatura daquele cartão no mês da conta** (Wellhub, natação): ela não fica "a pagar" separada, porque é paga junto com a fatura. **Repete até** (opcional) é o último mês da conta (ex.: natação até novembro): "Copiar do mês anterior" para de trazê-la depois desse mês. A cópia leva também a forma, o cartão e o término. Compra parcelada (ex.: viagem em 10x) continua como gasto no Crédito com número de parcelas.
- **Gastos:** categoria, forma de pagamento, essencial ou não, e de quem é o gasto. Com 4 ou mais gastos no mês aparecem a busca e os filtros por categoria, pessoa e forma de pagamento, com o total do que foi filtrado.
- **Cartão de crédito:** "Crédito" é o nome reservado às compras sem cartão definido e não pode ser usado como nome de cartão. Compra parcelada distribuída automaticamente pelos meses, com total da fatura por cartão. Com os dias de **fechamento e vencimento** de cada cartão informados em Ajustes, o app põe cada compra sozinho na fatura certa e mostra isso no formulário antes de salvar.
- **Lançamento rápido:** o "+ Gasto" abre com o teclado de números já no valor. A descrição é opcional (sem ela, a lista mostra a categoria), as 8 categorias mais usadas nos últimos 4 meses aparecem como botões (a lista completa fica logo abaixo), e forma de pagamento e cartão vêm com os últimos que a pessoa usou naquele aparelho. Data, quem, parcelas e "essencial" ficam em **Mais opções**, com um resumo do que está escolhido ("hoje · Joel"). Os gastos que se repetem (mesma descrição, categoria e forma, duas vezes ou mais nos últimos 4 meses) viram atalhos no formulário e na lista de gastos: um toque preenche tudo com a data de hoje e deixa o valor selecionado para digitar.
- **Outros lançamentos:** o botão "⋯" ao lado do "+ Gasto" (ou um toque longo no "+ Gasto") abre Entrada, Conta fixa, Reserva, Transferir ou sacar, Pagar fatura (as que estão a pagar), Importar extrato e Buscar. Rolando a tela para baixo, o "+ Gasto" vira só "+" para não cobrir o texto.
- **Importar extrato:** na lista de gastos, "Importar extrato do banco ou do cartão" lê o arquivo CSV ou OFX baixado do banco (Nubank, Inter, Itaú e outros com colunas de data e valor). O app sugere a categoria (pelo que já foi lançado antes e por palavras como "mercado", "farmácia", "uber"), separa o que parece pagamento de fatura ou transferência e marca o que parece já lançado. Você confere e lança tudo de uma vez. Importar o mesmo arquivo de novo não duplica nada.
- **Acerto do casal (opcional, desligado):** por padrão nada é dividido, porque o dinheiro do casal é da família. Quem divide as despesas pode ligar em Ajustes (meio a meio ou proporcional às entradas); aí o Resumo mostra quanto cada pessoa pagou e quem passa quanto para quem.
- **Saldo disponível no topo:** com locais cadastrados, o número grande do mês passa a ser o saldo disponível (total de todos os locais menos as contas fixas e as faturas que ainda faltam pagar), seguido do saldo de cada local e do total de todos juntos. "Quanto dá por dia" usa esse valor, e o antigo "Resta para gastar" vira a linha menor "Orçamento do mês". Sem locais cadastrados, ou em um mês anterior ao início do primeiro local, o topo continua como antes. Com 3 ou mais locais, o saldo de cada um fica recolhido numa linha ("3 locais · Total R$ …") que abre ao tocar; a escolha fica lembrada no aparelho.
- **Saldo em cada local:** só em Ajustes você cadastra onde o dinheiro fica (conta corrente, cartão de vale-alimentação, dinheiro em espécie), com dono, saldo inicial e mês de início. Cada entrada pode informar onde o valor entrou, e cada gasto, conta paga ou reserva, de onde saiu (quem não informa recebe o aviso de "sem local"). O Resumo do mês mostra primeiro o total de todos os locais somados e depois, por local, quanto veio do mês anterior, quanto entrou, quanto saiu e quanto fica, além do total e do valor livre depois das contas e faturas a pagar. A sobra de cada local passa sozinha para o mês seguinte, identificada como "Veio de Novembro 2026". Com locais cadastrados, marcar uma conta como paga pela caixa da lista paga na hora, com a data de hoje e o local de costume; o aviso deixa Desfazer ou Trocar (se não houver local valendo no mês, abre o formulário). O quadro sai no PDF. Sem nenhum local cadastrado, o quadro não aparece no Resumo.
- **Fatura paga:** compra no crédito não tira dinheiro de nenhum local na hora. No quadro de saldos, cada fatura do mês aparece como "A pagar"; ao marcar como paga, você escolhe o local, a data e o valor pago (já vem com o total das compras), e esse valor sai do local. A fatura pode ser paga **em mais de uma vez**: cada pagamento tem valor, local e data próprios e sai do local na data dele; o que falta continua "a pagar" e, na própria fatura, "Registrar outro pagamento" lança a próxima parte. Tocar num pagamento da lista abre só ele para corrigir ou desfazer.
- **Antecipar fatura:** no "⋯" ou no quadro de saldos ("⏩ Antecipar fatura"), escolha o cartão e a fatura que ainda não fechou (ou as seguintes, com parcelas) e informe quanto quer pagar agora, o total ou uma parte. O valor sai do local na data informada, e as "compras no cartão para as próximas faturas" diminuem (parcelas seguintes de compras antigas, que não entram nessa linha, são quitadas primeiro); quando ela chega, mostra o que foi antecipado e o que falta.
- **Transferir ou sacar:** move dinheiro entre dois locais (saque é da conta para "Dinheiro em espécie") sem contar como gasto nem como entrada.
- **Reservas e investimentos:** aportes e resgates por tipo, com total acumulado.
- **Metas:** valor guardado no mês, total acumulado e quanto falta. Com um prazo ("Viagem: R$ 6.000 até julho"), mostra quanto guardar por mês e se o mês atual está em dia.
- **Orçamento por categoria:** limite mensal por categoria, definido em Ajustes. A tela do mês avisa quando uma categoria passa de 80% do limite e quando estoura.
- **Quem lançou:** o topo mostra o nome de quem está logado, e cada lançamento guarda quem o fez e quem o alterou por último ("Lançado por Ana · alterado por Bruno"). Isso aparece nas listas, nos relatórios e no PDF.
- **Períodos:** visão por semana, mês, trimestre, semestre e ano, com as 5 maiores saídas (gastos e contas pagas), a categoria que mais pesou, entradas por tipo, saídas por quem lançou e a **evolução de cada categoria** mês a mês, com total, média e o maior mês. Arrastar o dedo para o lado troca de período (no Mês, troca de mês). Na evolução por categoria, a média por mês conta a partir do primeiro mês com lançamentos.
- **Exportar PDF:** resumo do mês ou do período pela impressão do navegador, em A4 com número de página.
- **Backup automático:** todo dia 1º, um GitHub Actions num repositório privado à parte baixa todos os lançamentos e guarda o arquivo do mês, no mesmo formato da cópia de segurança. Ele usa a chave secret do Supabase, guardada só nos Secrets desse repositório, com permissão apenas de leitura na tabela. As permissões de esvaziar a tabela (TRUNCATE), criar gatilhos e referências foram retiradas dessa chave e dos usuários logados.
- **Cópia de segurança:** em Ajustes, baixa um arquivo com todos os lançamentos de todos os anos e restaura a partir dele, sem duplicar nem apagar nada. A cópia inclui os locais do dinheiro, as faturas pagas e as transferências. Se o arquivo trouxer o mesmo lançamento duas vezes, vale o último. Lançamento alterado no app depois da cópia fica como está (a versão mais nova vale). Pagamento de fatura igual (mesma data, valor e local) nunca fica em dobro, e um pagamento feito depois da cópia (outra parte da fatura) é mantido.
- **Instalar no celular:** no navegador, "Adicionar à tela inicial" abre o app em tela cheia, com ícone próprio. No celular, as abas Mês, Períodos e Ajustes ficam embaixo, ao alcance do polegar, o botão "+ Gasto" fica fixo logo acima delas (com os atalhos dos gastos repetidos no topo do formulário) e os formulários abrem no meio da tela, sobem para a área visível quando o teclado aparece e mantêm o botão Salvar sempre visível. Os totais e o gráfico ficam compactos, e os valores não quebram no meio.
- **Editar e excluir:** todo lançamento pode ser corrigido depois. Na aba Lançamentos, cada linha traz a indicação "✎ editar": tocar nela abre o formulário preenchido, com Salvar e Excluir. Excluir age na hora e o aviso embaixo oferece **Desfazer** por alguns segundos (exclusões seguidas entram no mesmo Desfazer; sem internet, o aviso volta com "Tentar de novo") (vale também para "Excluir todas as parcelas" e para desfazer o pagamento de uma fatura); só a exclusão de um local do dinheiro pede confirmação. No Resumo, tocar em um dos totais (Entradas, Saídas, Reservas, débito, crédito) leva direto à lista correspondente.
- **Precisa de atenção:** logo abaixo do topo do mês (até o mês atual), um quadro reúne o que pede ação: conta vencida ou vencendo em até 3 dias (com botão **Pagar**), conta de mês anterior não paga, fatura vencida ou vencendo em até 5 dias (com fechamento e vencimento nos Ajustes, a fatura vence no mês que dá nome a ela, e a do mês seguinte também aparece no cartão que fecha num mês e vence no outro; só com o vencimento, vence no mês seguinte ao dela; sem dia de vencimento nos Ajustes, a fatura aparece no mês seguinte ao dela como "vence neste mês" e depois como atrasada), fatura paga com "Faltam R$ X" e lançamento que ficou fora dos saldos por falta de local. Sem locais cadastrados, entram também as contas dos dois meses anteriores não pagas. O mais urgente vem primeiro; com mais de 6 itens, "Ver todos" mostra o resto. Tocar em um item abre o formulário para resolver. Em mês passado, toda conta não paga aparece.
- **Buscar em todos os meses:** no fim da lista de gastos (ou no "⋯"), procura por descrição, categoria, forma, cartão, pessoa ou local em todos os anos, em gastos, entradas, contas ou tudo. Mostra o total, o total por ano e a lista por mês; tocar em um lançamento abre para editar.
- **Compras da fatura:** ao marcar uma fatura como paga, "Ver as compras" lista cada compra dela (data, descrição, parcela, quem comprou), para conferir com o app do banco. Na lista de gastos, tocar em "Fatura do mês: Nubank R$ …" abre a mesma lista (com locais cadastrados, abre o pagamento da fatura).
- **Lançamentos fáceis de ler:** cada lançamento tem um ícone pela categoria e uma linha só com os detalhes ("Mercado · Débito · 15/12 · Ana"). Etiquetas ficam só para o que é exceção: parcela, essencial, resgate e situação da conta. "Lançado por" aparece só quando quem lançou não é a pessoa do gasto.
- **Tema:** em Ajustes, Automático (segue o celular), Claro ou Escuro. Vale só para o aparelho.
- **Ajustes:** seu nome no aplicativo, dias de fechamento e vencimento de cada cartão, divisão do acerto do casal, tema, listas editáveis de pessoas, categorias, formas de pagamento, cartões e tipos, orçamento por categoria e cópia de segurança. Trocar o próprio nome leva junto os lançamentos e os locais com o nome antigo (é a mesma pessoa); não dá para escolher o nome de outra pessoa conectada nem um nome que já está na lista de Pessoas.

## Uso no dia a dia (celular)

1. **Instale:** abra o site no navegador do celular e use "Adicionar à tela inicial".
2. **Uma vez só, em Ajustes:** escreva seu nome, cadastre os cartões e, em **Fatura do cartão**, o dia em que cada fatura fecha e vence. Escolha a divisão do **Acerto do casal**.
3. **No começo do mês:** lance as entradas e use "Copiar do mês anterior" nas contas fixas (se um mês ficou sem contas, o botão copia do último mês que tem).
4. **A cada compra:** toque em **+ Gasto**, digite o valor, toque na categoria e salve. Se for um gasto repetido, toque no atalho (Padaria, Mercado…). No crédito, o app já mostra em que fatura a compra entra. Para entrada, conta, transferência ou fatura, use o "⋯" ao lado.
5. **Conta paga:** marque a caixa ao lado da conta (ou toque em **Pagar** no quadro "Precisa de atenção"). Fica paga na hora, com a data de hoje e o local de costume; o aviso deixa **Desfazer** ou **Trocar** o local e a data. Desmarcar a caixa também mostra **Desfazer**, que volta a data, o local e quem pagou.
6. **Extrato:** em vez de lançar um por um, baixe o CSV ou OFX no app do banco e use "Importar extrato" no fim da lista de gastos (aba Lançamentos). Confira as categorias e lance tudo de uma vez.
7. **No fim do mês:** veja o Resumo (quanto sobrou, acerto do casal, metas) e, se quiser, exporte o PDF.

## Estrutura

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Estrutura da página |
| `styles.css` | Estilos, com tema claro e escuro e layout de impressão |
| `app.js` | Lógica: telas, formulários, cálculos e comunicação com o Supabase |
| `config.js` | Endereço do projeto Supabase e chave publishable |
| `manifest.webmanifest` e `*.png` | Instalação na tela inicial do celular e ícones |
| `sw.js` | Guarda os arquivos do app para ele abrir sem internet (os dados continuam só no Supabase) |
| `supabase.js` | Biblioteca oficial supabase-js 2.119.2, incluída para não depender de CDN |
| `schema.sql` | Tabelas, regras de acesso e atualização ao vivo |

Não há etapa de build nem dependências a instalar.

## Tecnologias

- HTML, CSS e JavaScript puros, sem framework
- Supabase: autenticação por e-mail e senha, banco Postgres, Row Level Security e Realtime
- GitHub Pages para hospedagem
- Fontes Figtree e Bricolage Grotesque do Google Fonts (sem elas, o navegador usa a fonte do sistema)

## Como os dados são protegidos

- Sem login, o banco não devolve nem aceita nada.
- Mesmo com login, só lê e grava quem está na tabela `membros`. Quem entra com uma conta fora da lista vê "Conta não autorizada".
- As regras são aplicadas pelo banco (RLS), não pelo navegador.
- A chave em `config.js` é a publishable, feita para ficar em código público. A chave secret nunca deve entrar neste repositório.
- O cadastro de novos usuários fica desligado no Supabase: só entra quem foi criado pelo painel.
- Os lançamentos ficam apenas no Supabase. Este repositório contém só o código.
- "Sair" funciona mesmo sem internet: a sessão é apagada do aparelho.
- O extrato importado é lido no próprio aparelho: o arquivo não vai para nenhum servidor, só os lançamentos que você confirmar são gravados no Supabase.
- A restauração de cópia só aceita lançamentos válidos: recusa valores que não são números, textos trocados por números, datas fora do formato e qualquer registro que tente sobrescrever os Ajustes ou mudar o tipo de um lançamento que já existe. Ela mantém quem lançou e quem alterou como estava na cópia.

## Como montar a sua própria instância

1. Crie um projeto no Supabase.
2. Troque os e-mails no final do `schema.sql` e rode o arquivo no SQL Editor.
3. Em Authentication → Users → Add user → Create new user, crie um usuário para cada pessoa (e-mail, senha e "Auto Confirm User"). Depois, em Authentication → Sign In / Providers, desligue "Allow new users to sign up".
4. Coloque a Project URL e a chave publishable no `config.js`.
5. Publique a pasta em qualquer hospedagem de site estático.
6. No primeiro acesso, cada pessoa abre Ajustes → "Seu nome no aplicativo" e escreve o nome que quer ver nos lançamentos.

Para incluir mais uma pessoa depois: crie o usuário em Authentication e coloque o e-mail dela na tabela `membros`.

Para testar no computador: `npx serve .` dentro da pasta. Sem o `config.js` preenchido, o aplicativo abre em modo de demonstração e não salva nada.

## Regras de cálculo

- Saídas do mês = gastos + contas fixas pagas + reservas e investimentos.
- Conta fixa só entra nas saídas depois de marcada como paga. As demais aparecem em "Contas ainda a pagar".
- Compra no crédito entra como gasto no mês de cada parcela. Não lance a fatura do cartão como conta fixa, para não contar duas vezes.
- "Resta para gastar" (sem locais do dinheiro cadastrados): o que sobrou dos meses anteriores passa sozinho para o mês seguinte ("veio dos meses anteriores: R$ …"). Sobra = tudo o que entrou menos tudo o que saiu (gastos, contas pagas ou no cartão, reservas) antes do mês; contas ainda a pagar não entram. Com locais cadastrados, o topo mostra o saldo dos locais, que já passa de um mês para o outro.
- Saldo de um local no fim do mês = saldo vindo do mês anterior + entradas nesse local − gastos fora do crédito − contas fixas pagas − reservas (resgate soma de volta) − faturas pagas com ele ± transferências. O primeiro mês usa o saldo inicial informado em Ajustes; lançamentos de meses anteriores ao mês de início não mexem no saldo.
- A fatura paga desconta do local o valor informado no pagamento. Compra lançada ou excluída depois não muda o que já saiu: se as compras passarem do valor pago, a diferença aparece como "Faltam R$ …" e continua a pagar; se ficarem abaixo, a fatura avisa. Pagamentos gravados antes dessa regra, sem valor, usam o total das compras. O valor sai no mês da data do pagamento: fatura de novembro paga em 5 de dezembro sai do saldo de dezembro. A conta fixa paga segue a mesma regra.
- Fatura paga em mais de uma vez: cada pagamento sai do local no mês da data dele; num mês, a fatura conta como paga pela soma dos pagamentos com data até aquele mês, e o restante fica "a pagar". Pagamento antecipado (feito antes de a fatura fechar) já desconta do local e, no que passar das parcelas seguintes de compras antigas, das compras para as próximas faturas. Registros de pagamento idênticos (mesma data, valor e local) contam uma vez só.
- Conta fixa ou fatura de um mês anterior que continua sem pagamento não é esquecida: aparece no quadro como "de meses anteriores" e é descontada do saldo disponível. Vale a partir do mês de início do primeiro local. A fatura do mês logo antes do início também entra quando o cartão não tem fechamento e vencimento nos Ajustes (ela vence no mês seguinte, como a de novembro paga em dezembro). Com os dois dias configurados, o nome da fatura já é o mês do vencimento: ela foi paga antes dos saldos iniciais e só entra se o pagamento registrado for do início em diante. Ao marcar essa fatura como paga, a data vem em branco: com a data real, se foi paga antes do início dos locais, o valor não sai de nenhum local, porque o saldo inicial já conta com isso. Conta ou fatura do início em diante com data de pagamento mais antiga que o mês logo antes do início é recusada (costuma ser ano digitado errado). As contas aparecem listadas uma a uma, e tocar em uma delas abre para marcar como paga ou corrigir.
- Para o saldo ser sempre o mesmo, não importa por qual mês você entrou, o app carrega os lançamentos de todos os anos que existem no banco antes de mostrar os saldos (uma conta de um ano pode ser paga em outro). Enquanto carrega, o topo mostra "Saldo disponível …" em vez de um número. A navegação vai de 10 anos antes a 10 anos depois do ano atual.
- Editar um lançamento antigo sem mudar o local nem a data é sempre permitido, mesmo que o local hoje comece depois. Uma conta paga gravada como "Não informar" continua assim ao ser editada, até você escolher um local.
- Ao mudar o mês de início de um local, o formulário avisa quantos lançamentos dele ficam antes do novo início e deixam de contar.
- No total de todos os locais, transferência entre dois locais não conta como entrada nem como saída.
- Um local usado em algum lançamento não pode ser excluído, para o dinheiro não sumir dos saldos (na nuvem, a conferência é feita no banco inteiro). Um local também não aceita lançamento de um mês anterior ao seu início. O saldo inicial pode ser negativo (conta no vermelho).
- Lançamento sem local, ou em um local que ainda não tinha começado a contar, não entra em nenhum saldo. O quadro avisa quantos são e quanto somam, para você corrigir. O aviso aparece no mês em que o dinheiro se moveu, que pode ser o mês do pagamento de uma conta de outro mês.
- Saldo disponível (livre depois de pagar tudo) = total nos locais − contas fixas ainda a pagar − faturas ainda a pagar (incluindo as de meses anteriores) − compras no cartão já feitas que vão para as próximas faturas. Destas, só entra a 1ª parcela; as parcelas seguintes de compras antigas entram quando a fatura delas chega. Se a fatura seguinte já foi paga adiantada (no todo ou em parte), entra só o que ainda falta pagar dela, nunca mais que essas compras. Fatura paga em mais de uma vez: registre cada pagamento com a data e o local dele.
- O mês de uma entrada, gasto ou reserva segue a data informada: um gasto com data 28/11 lançado com dezembro aberto entra em novembro. Na compra parcelada, a data define o mês da primeira parcela.
- Compra parcelada é gravada de uma vez: ou todas as parcelas entram, ou nenhuma.
- Se outra pessoa alterar ou excluir um lançamento enquanto você o edita, o app avisa dentro do formulário e não grava por cima. A conferência é feita no próprio banco: a gravação só acontece se a versão lá ainda for a que estava na sua tela.
- Fatura do cartão: a fatura leva o nome do mês em que vence. Compra feita no dia do fechamento ou depois vai para a fatura seguinte, e, quando o vencimento cai no mês seguinte ao fechamento (fecha dia 25, vence dia 2), a fatura que fecha em dezembro é a de janeiro. Fechamento no dia 31 vale como o último dia em meses mais curtos. Sem dia de fechamento cadastrado, vale a caixa "fatura do mês seguinte"; o gasto marcado assim continua na fatura seguinte quando é editado, e, se a data mudar, vai para o mês seguinte ao da nova data. Na compra parcelada, a regra vale para a 1ª parcela e as outras seguem mês a mês. Ao editar, a fatura é recalculada se a data, o cartão ou a forma de pagamento mudar.
- Quanto dá por dia = (resta para gastar − contas ainda a pagar) ÷ dias que faltam no mês, contando hoje. Projeção (a partir do dia 5): sobra atual − média diária dos gastos com data deste mês até hoje (com locais cadastrados, inclui as compras no cartão que vão para a fatura seguinte, porque o saldo disponível também já as desconta) × dias restantes depois de hoje. Parcelas de compras antigas não entram no ritmo.
- Acerto do casal: soma por pessoa os gastos (campo "Quem") e as contas pagas ("Quem pagou"). A parte de cada um é metade do total, ou proporcional às entradas de cada um no mês. Quem pagou menos que a parte passa a diferença para quem pagou mais. Reservas não entram.
- Meta com prazo: (valor da meta − total reservado até o mês anterior) ÷ meses do mês aberto até o prazo, contando os dois.
- Importação: cada linha do extrato ganha um código fixo pela data, valor, descrição, código do banco, forma de pagamento e cartão, por isso o mesmo arquivo, importado de novo com a mesma forma de pagamento e o mesmo cartão, não entra duas vezes. Gasto igual (mesma data e valor) já lançado à mão aparece como "Parece já lançado" e vem marcado para não lançar. Linha de pagamento de fatura no extrato da conta ("Pagamento de fatura", "PAG FATURA NUBANK", "PAGTO CARTAO ITAU", "Déb. aut. fatura cartão" e parecidas; "PAG FATURA CEMIG", seguros, planos de saúde e cartões de benefício ou presente não) vem marcada para não lançar, porque esse valor sai do local quando a fatura é marcada como paga. Se o local escolhido só começa a contar depois de alguma data do extrato, a conferência avisa quantos lançamentos entram sem local. Entrada com a mesma data e valor de uma já lançada vem como "Parece já lançado" e marcada para não lançar (o salário lançado à mão não entra em dobro).
- Valores: nos formulários você digita só os números, com os centavos, e o campo mostra "R$", o ponto e a vírgula sozinho (390050 vira R$ 3.900,50). Colar "1.234,56", "1234,56" ou "1234.56" vale R$ 1.234,56; colar "1,234" ou um valor negativo não mexe no campo. Na importação de extrato valem os mesmos formatos. O limite é R$ 99.999.999,99.
- Datas precisam ter ano entre 2000 e 2100. Parcelas vão de 1 a 48; o dia do vencimento da conta e os dias de fechamento e vencimento do cartão, de 1 a 31; fora disso o formulário avisa em vez de ajustar sozinho.
- "Copiar do mês anterior" usa um código fixo por conta e por mês: se os dois celulares copiarem ao mesmo tempo, as contas não entram duas vezes.
- Variação do mês: (valor do mês − valor do mês anterior) ÷ valor do mês anterior. Sem valor no mês anterior, aparece "Novo neste mês".
- Orçamento: compara os gastos da categoria no mês com o limite. Contas fixas não entram no orçamento por categoria.
- Vencimento: dia informado no mês da conta. Em meses mais curtos, dia 31 vira o último dia do mês. Conta paga nunca aparece como vencida. O vencimento só avisa; não muda nenhum total.
- Na visão por semana valem as datas: contas fixas entram pela data do pagamento e, de uma compra parcelada, só a primeira parcela. A semana também carrega o ano anterior, para incluir uma conta de dezembro paga em janeiro.
- Variação abaixo de 10% aparece com uma casa decimal ("▲ 0,4%"), para uma diferença pequena não parecer igual.

## Problemas de conexão

- Se a internet falhar, o app mostra "Sem conexão" no topo e um aviso com "Tentar de novo" no lugar dos valores, e tenta de novo sozinho. Ele nunca mostra R$ 0,00 como se fosse real.
- Ao voltar para o app depois de mais de 30 segundos, os dados são recarregados.
- Se a atualização ao vivo entre os celulares cair, o topo mostra "Reconectando…". Quando ela volta, o app recarrega tudo para pegar o que mudou nesse meio-tempo.
- Instalado na tela inicial, o app abre mesmo sem internet, mostrando o aviso de conexão no lugar dos valores. Com internet, ele sempre busca a versão mais nova dos arquivos.
