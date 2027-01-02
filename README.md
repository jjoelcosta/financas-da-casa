# Finanças da casa

Aplicativo web de controle financeiro doméstico para duas pessoas. Registra entradas, contas fixas, gastos, reservas, investimentos e metas, mês a mês, e mostra quanto resta para gastar. Foi pensado primeiro para o celular, instalado na tela inicial.

É uma página estática, sem etapa de build, que guarda os dados em um projeto [Supabase](https://supabase.com) com login e segurança por linha (RLS).

## Funções

- **Mês:** no topo, a faixa **Resta para gastar** com o quanto já foi usado das entradas (ou do disponível, quando sobrou dinheiro dos meses anteriores), quanto falta em contas, o aviso de conta vencida ou perto de vencer e, no mês atual com entradas lançadas, **quanto dá para gastar por dia** até o fim do mês e como o mês fecha no ritmo atual. Abaixo, os totais de entradas, saídas, reservas, uso do débito e do crédito, com a variação em % sobre o mês anterior (no computador e no PDF, também o valor do mês anterior) (▲ verde quando melhora, ▼ ou ▲ vermelho quando piora), e o gráfico de para onde foi o dinheiro. Tocar no nome do mês abre a grade dos 12 meses com troca de ano. No celular, arrastar a tela para os lados troca de mês, e a tela se divide em **Resumo** e **Lançamentos**. No computador e no PDF aparece tudo junto.
- **Entradas:** salário, benefícios, auxílio-alimentação, 13º, férias, bônus e extras, com o percentual de cada uma.
- **Contas fixas:** aluguel, internet, luz, empréstimos e outras, com valor planejado e valor real, dia do vencimento, marcação de paga com "Quem paga" e cópia das contas do mês anterior (o dia de vencimento vai junto). As contas ficam em ordem de vencimento e mostram "Vence dia 10", "Vence em 2 dias" ou "Vencida há 3 dias", com a vencida marcada em vermelho.
- **Conta fixa no cartão e por tempo limitado:** cada conta tem **forma de pagamento** (Pix, Débito, Crédito…). No **Crédito**, você escolhe o cartão (com cartões cadastrados em Ajustes) e o valor entra na **fatura daquele cartão** (Wellhub, natação), seguindo o fechamento do cartão como um gasto feito no dia do vencimento da conta (ou dia 1): ela não fica "a pagar" separada, porque é paga junto com a fatura. **Repete até** (opcional) é o último mês da conta (ex.: natação até novembro): "Copiar do mês anterior" para de trazê-la depois desse mês. A cópia leva também a forma, o cartão e o término. A fatura da conta é calculada pelo dia de fechamento atual do cartão: se o fechamento mudar em Ajustes, as contas no crédito passam a seguir o dia novo (os gastos ficam onde estavam). Compra parcelada (ex.: viagem em 10x) continua como gasto no Crédito com número de parcelas.
- **Gastos:** categoria, forma de pagamento, essencial ou não, e de quem é o gasto. Com 4 ou mais gastos no mês aparecem a busca e os filtros por categoria, pessoa e forma de pagamento, com o total do que foi filtrado.
- **Cartão de crédito:** "Crédito" é o nome reservado às compras sem cartão definido e não pode ser usado como nome de cartão. Compra parcelada distribuída automaticamente pelos meses, com total da fatura por cartão. Com os dias de **fechamento e vencimento** de cada cartão informados em Ajustes, o app põe cada compra sozinho na fatura certa e mostra isso no formulário antes de salvar.
- **Lançamento rápido:** o "+" do rodapé abre o menu de lançamentos; "Gasto" abre com o teclado de números já no valor. A descrição é opcional (sem ela, a lista mostra a categoria), as 4 categorias mais usadas nos últimos 4 meses aparecem como botões (a lista completa fica logo abaixo), e forma de pagamento e cartão vêm com os últimos que a pessoa usou naquele aparelho. Data, quem, parcelas e "essencial" ficam em **Mais opções**, com um resumo do que está escolhido ("hoje · Ana"). Os gastos que se repetem (mesma descrição, categoria e forma, duas vezes ou mais nos últimos 4 meses) viram atalhos no formulário e na lista de gastos: um toque preenche tudo com a data de hoje e deixa o valor selecionado para digitar.
- **Outros lançamentos:** o "+" no meio do rodapé abre Gasto, Entrada, Conta fixa, Reserva, Transferir ou sacar, Pagar fatura (as que estão a pagar), Antecipar fatura, Calendário de vencimentos, Viagem ou passeio, Marcadores, Importar extrato e Buscar em todos os meses.
- **Importar extrato ou fatura:** na lista de gastos, "Importar extrato do banco ou do cartão" lê o arquivo OFX, CSV, PDF ou planilha do Excel (.xlsx) baixado do banco: extrato da conta, fatura do cartão de crédito ou extrato do cartão alimentação/refeição (Itaú, Nubank, Inter, Alelo e outros). O app reconhece o tipo do arquivo, o vencimento e o cartão da fatura, sugere a categoria (pelo que já foi lançado antes e por palavras como "mercado", "farmácia", "uber"), separa o que parece pagamento de fatura, transferência ou aplicação, marca o que parece já lançado e sugere "Pagar conta" quando uma saída paga uma conta fixa do mês (mesmo valor ou o nome da conta na descrição: a conta fica paga com o valor e a data do extrato). No extrato da conta, saída com "Pix" na descrição entra como Pix, e as outras como Débito. Pix para alguém cadastrado em Pessoas (o cônjuge) vem como "Não lançar", porque o dinheiro continua na família; "Pix enviado com cartão" também, porque a compra aparece na fatura do cartão. Crédito de empresa de valor alto ("PIX RECEBIDO EMPRESA X S A") vem como entrada (Salário), e uma entrada com a mesma descrição de uma já lançada vem com o mesmo tipo. Você confere e lança tudo de uma vez. Importar o mesmo arquivo de novo não duplica nada.
- **Cuidados da importação:** fatura em PDF com as compras em duas colunas é lida uma coluna de cada vez; pagamentos e estornos não mudam o lado das compras; CSV com coluna "D/C" ou "Tipo" (débito/crédito) é entendido; duas compras iguais no mesmo dia contam como duas; uma saída do extrato com o valor exato de uma fatura do app vem como "Não lançar" (é o pagamento da fatura); ao trocar "De quem", o local passa a ser o da pessoa.
- **Qual formato usar (Itaú):** extrato da conta em OFX (o mais exato; o app usa a data da operação que o Itaú escreve no fim da descrição, igual à do PDF); fatura do cartão em planilha (.xlsx, traz vencimento, total, parcelas e até o IOF) ou PDF. Não é preciso converter PDF em planilha no Excel: o PDF direto confere o total e evita salvar a aba errada. Importar o mesmo mês em dois formatos não duplica: o segundo vem como "Parece já lançado" (com até 3 dias de diferença na data, para a data de compensação, quando o valor é igual e o nome tem uma palavra em comum).
- **Planilha (.xlsx):** lida no próprio aparelho, sem baixar nada. Todas as abas visíveis são lidas (o Excel divide um PDF convertido em várias abas; página repetida em duas abas conta uma vez, e poucas linhas repetidas vêm marcadas "Repetido em outra aba", em "Não lançar", para conferir). Vencimento e total da fatura são lidos do quadro acima da tabela; a coluna de parcela entra na descrição. Se a planilha da fatura traz o nome do portador (titular ou adicional), cada compra vai para a pessoa cadastrada em Pessoas com esse primeiro nome. Planilha antiga (.xls) precisa ser salva como .xlsx ou CSV.
- **Pix entre as contas da casa:** com os locais do dinheiro cadastrados e o local escolhido na importação, o Pix para (ou de) alguém de Pessoas que tem uma conta cadastrada vem como "Transferir": sai de um local e entra no outro, sem virar gasto nem entrada. A mesma transferência no extrato da outra conta vem como "Transferência já lançada".
- **Limite dos cartões:** em Ajustes → Fatura do cartão dá para informar o limite de cada cartão. O Resumo mostra quanto está livre: limite menos as compras já feitas e ainda não pagas (com as parcelas que vão vencer). Com locais cadastrados, a fatura libera o limite quando é marcada como paga; sem locais, quando o vencimento passa. É uma estimativa: pode diferir do banco por juros e compras não lançadas.
- **Importar PDF:** o PDF é lido no próprio aparelho (leitor pdf.js, da Mozilla, que só é baixado quando você escolhe um PDF). PDF com senha pede a senha, que não é guardada. A conferência compara o que foi lido com o arquivo: na fatura, a soma das compras com o total dos lançamentos (ou o total da fatura) impresso; no extrato da conta, saldo anterior + lançamentos com o saldo final. "✓" quer dizer que nada ficou de fora; "⚠" mostra a diferença. No extrato do Itaú, que traz o saldo do fim de cada dia, a conferência vai do saldo do primeiro dia ao do último. Na fatura do Itaú, o quadro da direita (encargos, limites, parcelas das próximas faturas) fica de fora. As parcelas das próximas faturas que a fatura lista não entram (cada uma entra com a fatura dela), e a compra parcelada ("LOJA 03/10") entra só com a parcela desta fatura. PDF escaneado (imagem) não tem texto para ler: use o OFX ou o CSV.
- **Acerto do casal (opcional, desligado):** por padrão nada é dividido, porque o dinheiro do casal é da família. Quem divide as despesas pode ligar em Ajustes (meio a meio ou proporcional às entradas); aí o Resumo mostra quanto cada pessoa pagou e quem passa quanto para quem.
- **Saldo disponível no topo:** com locais cadastrados, o número grande do mês passa a ser o saldo disponível: o dinheiro que está nos locais. Logo abaixo vem "Ainda a pagar" (contas fixas e faturas que faltam pagar), seguido do saldo de cada local e do total de todos juntos. "Quanto dá por dia" e o "Livre depois de pagar tudo" descontam o que ainda falta pagar, e o antigo "Resta para gastar" vira a linha menor "Orçamento do mês". Sem locais cadastrados, ou em um mês anterior ao início do primeiro local, o topo continua como antes. O saldo de cada local aparece lado a lado (até 3 por linha).
- **Saldo em cada local:** só em Ajustes você cadastra onde o dinheiro fica (conta corrente, cartão de vale-alimentação, dinheiro em espécie), com dono, saldo inicial e mês de início. Cada entrada pode informar onde o valor entrou, e cada gasto, conta paga ou reserva, de onde saiu (quem não informa recebe o aviso de "sem local"). O Resumo do mês mostra primeiro o total de todos os locais somados e depois, por local, quanto veio do mês anterior, quanto entrou, quanto saiu e quanto fica, além do total e do valor livre depois das contas e faturas a pagar. A sobra de cada local passa sozinha para o mês seguinte, identificada como "Veio de Novembro 2026". O botão Pagar de uma conta na lista abre o pagamento com o valor, a data de hoje e o local de costume já preenchidos; ao salvar, o aviso deixa Desfazer. O quadro sai no PDF. Sem nenhum local cadastrado, o quadro não aparece no Resumo.
- **Fatura paga:** compra no crédito não tira dinheiro de nenhum local na hora. No quadro de saldos, cada fatura do mês aparece como "A pagar"; ao marcar como paga, você escolhe o local, a data e o valor pago (já vem com o total das compras), e esse valor sai do local. A fatura pode ser paga **em mais de uma vez**: cada pagamento tem valor, local e data próprios e sai do local na data dele; o que falta continua "a pagar" e, na própria fatura, "Registrar outro pagamento" lança a próxima parte. Tocar num pagamento da lista abre só ele para corrigir ou desfazer.
- **Antecipar fatura:** no "+" do rodapé ou no quadro de saldos ("⏩ Antecipar fatura"), escolha o cartão e a fatura que ainda não fechou (ou as seguintes, com parcelas) e informe quanto quer pagar agora, o total ou uma parte. O valor sai do local na data informada, e as "compras e contas no cartão para as próximas faturas" diminuem (parcelas seguintes de compras antigas, que não entram nessa linha, são quitadas primeiro); quando ela chega, mostra o que foi antecipado e o que falta.
- **Transferir ou sacar:** move dinheiro entre dois locais (saque é da conta para "Dinheiro em espécie") sem contar como gasto nem como entrada.
- **Reservas e investimentos:** aportes e resgates por tipo, com total acumulado.
- **Metas:** valor guardado no mês, total acumulado e quanto falta. Com um prazo ("Viagem: R$ 6.000 até julho"), mostra quanto guardar por mês e se o mês atual está em dia.
- **Gastos por categoria:** na tela do mês, uma barra mostra como os gastos se dividem (as 6 categorias que mais pesam no ano têm cor própria, sempre a mesma; as demais somam em "Outras"). Cada categoria traz o valor, a parte do total e a comparação com o mês anterior. Tocar numa categoria abre o detalhe: total, mês anterior, orçamento, maior gasto e a lista dos gastos, que podem ser editados ali.
- **Quanto resta por categoria:** a categoria com orçamento mostra o que ainda dá para gastar e, no mês corrente, quanto por dia até o fim do mês (ou quanto passou do limite).
- **Categorias em Períodos:** em Períodos, cada categoria mostra a diferença para o período anterior; ao tocar, abre os gastos dela no período.
- **Regras de categoria:** em Ajustes, "descrição com IFOOD → Restaurante". Na importação, a regra vale antes do que o app aprendeu; entre duas regras que servem, vale a de texto mais comprido.
- **Pagar fatura pelo extrato:** na importação do extrato da conta, a saída com o valor da fatura (o total ou o que falta) já vem como "Pagar fatura"; ao lançar, a fatura fica paga a partir do local do extrato. Importar o mesmo extrato de novo não repete o pagamento.
- **Calendário de vencimentos:** o botão 📅 no quadro de contas fixas (ou o menu +) mostra o mês com os dias em que vencem contas fixas e faturas, o que está pago, a pagar e atrasado.
- **Marcadores:** um nome livre no gasto ("Viagem a Natal"), em "Mais opções". O botão 🏷 Marcadores mostra o total de cada um somando todos os meses; a busca também encontra pelo marcador.
- **Orçamento por categoria:** limite mensal por categoria, definido em Ajustes. A tela do mês avisa quando uma categoria passa de 80% do limite e quando estoura.
- **Quem lançou:** o topo mostra o nome de quem está logado, e cada lançamento guarda quem o fez e quem o alterou por último ("Lançado por Ana · alterado por Bruno"). Isso aparece nas listas, nos relatórios e no PDF.
- **Períodos:** visão por semana, mês, trimestre, semestre e ano, com as 5 maiores saídas (gastos e contas pagas), a categoria que mais pesou, entradas por tipo, saídas por quem lançou e a **evolução de cada categoria** mês a mês, com total, média e o maior mês. Arrastar o dedo para o lado troca de período (no Mês, troca de mês). Na evolução por categoria, a média por mês conta a partir do primeiro mês com lançamentos.
- **Exportar PDF:** resumo do mês ou do período pela impressão do navegador, em A4 com número de página.
- **Backup automático:** todo dia 1º, um GitHub Actions num repositório privado à parte baixa todos os lançamentos e guarda o arquivo do mês, no mesmo formato da cópia de segurança. Ele usa a chave secret do Supabase, guardada só nos Secrets desse repositório, com permissão apenas de leitura na tabela. As permissões de esvaziar a tabela (TRUNCATE), criar gatilhos e referências foram retiradas dessa chave e dos usuários logados.
- **Cópia de segurança:** em Ajustes, baixa um arquivo com todos os lançamentos de todos os anos e restaura a partir dele, sem duplicar nem apagar nada. A cópia inclui os locais do dinheiro, as faturas pagas e as transferências. Se o arquivo trouxer o mesmo lançamento duas vezes, vale o último. Lançamento alterado no app depois da cópia fica como está (a versão mais nova vale). Pagamento de fatura igual (mesma data, valor e local) nunca fica em dobro, e um pagamento feito depois da cópia (outra parte da fatura) é mantido.
- **Instalar no celular:** no navegador, "Adicionar à tela inicial" abre o app em tela cheia, com ícone próprio. No celular, as abas Mês, Lançamentos, Contas e Períodos ficam embaixo, ao alcance do polegar, com o "+" de lançar no meio delas (os atalhos dos gastos repetidos ficam no topo do formulário); Ajustes fica no topo e os formulários abrem no meio da tela, sobem para a área visível quando o teclado aparece e mantêm o botão Salvar sempre visível. Os totais e o gráfico ficam compactos, e os valores não quebram no meio.
- **Editar e excluir:** todo lançamento pode ser corrigido depois. Na aba Lançamentos, tocar numa linha abre o lançamento para ver; de lá, **Editar** abre o formulário preenchido, com Salvar e Excluir. Excluir age na hora e o aviso embaixo oferece **Desfazer** (o mesmo vale para o "×" das listas de Ajustes) por alguns segundos (exclusões seguidas entram no mesmo Desfazer; sem internet, o aviso volta com "Tentar de novo") (vale também para "Excluir todas as parcelas" e para desfazer o pagamento de uma fatura); só a exclusão de um local do dinheiro pede confirmação. No Resumo, tocar em um dos totais (Entradas, Saídas, Reservas, débito, crédito) leva direto à lista correspondente.
- **Precisa de atenção:** logo abaixo do topo do mês (até o mês atual), um quadro reúne o que pede ação: conta vencida ou vencendo em até 3 dias (com botão **Pagar**), conta de mês anterior não paga, fatura vencida ou vencendo em até 5 dias (com fechamento e vencimento nos Ajustes, a fatura vence no mês que dá nome a ela, e a do mês seguinte também aparece no cartão que fecha num mês e vence no outro; só com o vencimento, vence no mês seguinte ao dela; sem dia de vencimento nos Ajustes, a fatura aparece no mês seguinte ao dela como "vence neste mês" e depois como atrasada), fatura paga com "Faltam R$ X" e lançamento que ficou fora dos saldos por falta de local. Sem locais cadastrados, entram também as contas dos dois meses anteriores não pagas. O mais urgente vem primeiro (o vencido há mais tempo); com mais de 3 itens, "Ver todos" mostra o resto. Tocar em um item abre o formulário para resolver. Em mês passado, toda conta não paga aparece.
- **Buscar em todos os meses:** no fim da lista de gastos (ou no "+" do rodapé), procura por descrição, categoria, forma, cartão, pessoa ou local em todos os anos, em gastos, entradas, contas ou tudo. Mostra o total, o total por ano e a lista por mês; tocar em um lançamento abre para editar.
- **Compras da fatura:** ao marcar uma fatura como paga, "Ver as compras" lista cada compra dela (data, descrição, parcela, quem comprou), para conferir com o app do banco. Na aba Contas (e em "Precisa de atenção"), tocar na fatura abre a mesma lista, com o pagamento.
- **Lançamentos fáceis de ler:** cada lançamento tem um ícone pela categoria e até duas linhas de detalhes ("Mercado · Débito · 15/12 · Ana"). Etiquetas ficam só para o que é exceção: parcela, essencial, resgate e situação da conta. "Lançado por" aparece só quando quem lançou não é a pessoa do gasto.
- **Tema:** em Ajustes, Automático (segue o celular), Claro ou Escuro. Vale só para o aparelho.
- **Ajustes:** seu nome no aplicativo, dias de fechamento e vencimento de cada cartão, divisão do acerto do casal, tema, listas editáveis de pessoas, categorias, formas de pagamento, cartões e tipos, orçamento por categoria e cópia de segurança. Trocar o próprio nome leva junto os lançamentos e os locais com o nome antigo (é a mesma pessoa); não dá para escolher o nome de outra pessoa conectada nem um nome que já está na lista de Pessoas.

## Uso no dia a dia (celular)

1. **Instale:** abra o site no navegador do celular e use "Adicionar à tela inicial".
2. **Uma vez só, em Ajustes:** escreva seu nome, cadastre os cartões e, em **Fatura do cartão**, o dia em que cada fatura fecha e vence. O **Acerto do casal** fica desligado; ligue só se vocês dividem as despesas. (Quem tinha escolhido uma divisão antes desta versão precisa escolher de novo.)
3. **No começo do mês:** lance as entradas e use "Copiar do mês anterior" nas contas fixas (se um mês ficou sem contas, o botão copia do último mês que tem).
4. **A cada compra:** toque no **+** do rodapé e em **Gasto**, digite o valor, toque na categoria e salve. Se for um gasto repetido, toque no atalho (Padaria, Mercado…). No crédito, o app já mostra em que fatura a compra entra. Para entrada, conta, transferência ou fatura, o mesmo **+** mostra as outras opções.
5. **Conta paga:** toque em **Pagar** ao lado da conta (na aba Contas ou no quadro "Precisa de atenção"). Abre o pagamento com o valor, a data de hoje e o local de costume já preenchidos; confira e salve. O aviso deixa **Desfazer**. Tocar no círculo verde de uma conta paga desfaz o pagamento e também mostra **Desfazer**, que volta a data, o local e quem pagou.
6. **Extrato e fatura:** em vez de lançar um por um, baixe o extrato ou a fatura (OFX, CSV ou PDF) no app do banco e use "Importar extrato" no fim da lista de gastos (aba Lançamentos). Confira as categorias e lance tudo de uma vez.
7. **No fim do mês:** veja o Resumo (quanto sobrou, metas e, se ligado, o acerto do casal) e, se quiser, exporte o PDF.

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
- Fonte Inter do Google Fonts (sem elas, o navegador usa a fonte do sistema)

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
- Conta fixa só entra nas saídas depois de marcada como paga, ou na hora quando é no Crédito (vai para a fatura do cartão). As demais aparecem em "Contas ainda a pagar".
- Compra no crédito entra como gasto no mês de cada parcela. Não lance a fatura do cartão como conta fixa, para não contar duas vezes.
- "Resta para gastar" (sem locais do dinheiro ativos no mês): o que sobrou dos meses anteriores passa sozinho para o mês seguinte ("veio dos meses anteriores: R$ …"). Sobra = tudo o que entrou menos tudo o que saiu (gastos, contas pagas ou no cartão, reservas) desde o primeiro mês com entrada até o mês anterior; contas ainda a pagar não entram. Com locais cadastrados, o topo mostra o saldo dos locais, que já passa de um mês para o outro.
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
- Saldo disponível (livre depois de pagar tudo) = total nos locais − contas fixas ainda a pagar − faturas ainda a pagar (incluindo as de meses anteriores) − compras e contas fixas no cartão já feitas que vão para as próximas faturas. Destas, só entra a 1ª parcela; as parcelas seguintes de compras antigas entram quando a fatura delas chega. Se a fatura seguinte já foi paga adiantada (no todo ou em parte), entra só o que ainda falta pagar dela, nunca mais que essas compras. Fatura paga em mais de uma vez: registre cada pagamento com a data e o local dele.
- O mês de uma entrada, gasto ou reserva segue a data informada: um gasto com data 28/11 lançado com dezembro aberto entra em novembro. Na compra parcelada, a data define o mês da primeira parcela.
- Compra parcelada é gravada de uma vez: ou todas as parcelas entram, ou nenhuma.
- Se outra pessoa alterar ou excluir um lançamento enquanto você o edita, o app avisa dentro do formulário e não grava por cima. A conferência é feita no próprio banco: a gravação só acontece se a versão lá ainda for a que estava na sua tela.
- Fatura do cartão: a fatura leva o nome do mês em que vence. Compra feita no dia do fechamento ou depois vai para a fatura seguinte, e, quando o vencimento cai no mês seguinte ao fechamento (fecha dia 25, vence dia 2), a fatura que fecha em dezembro é a de janeiro. Fechamento no dia 31 vale como o último dia em meses mais curtos. Sem dia de fechamento cadastrado, vale a caixa "fatura do mês seguinte"; o gasto marcado assim continua na fatura seguinte quando é editado, e, se a data mudar, vai para o mês seguinte ao da nova data. Na compra parcelada, a regra vale para a 1ª parcela e as outras seguem mês a mês. Ao editar, a fatura é recalculada se a data, o cartão ou a forma de pagamento mudar.
- Quanto dá por dia = (resta para gastar − contas ainda a pagar) ÷ dias que faltam no mês, contando hoje. Projeção (a partir do dia 5): sobra atual − média diária dos gastos com data deste mês até hoje (com locais cadastrados, inclui as compras no cartão que vão para a fatura seguinte, porque o saldo disponível também já as desconta) × dias restantes depois de hoje. Parcelas de compras antigas não entram no ritmo.
- Acerto do casal: soma por pessoa os gastos (campo "Quem") e as contas pagas ou no cartão ("Quem paga"). A parte de cada um é metade do total, ou proporcional às entradas de cada um no mês. Quem pagou menos que a parte passa a diferença para quem pagou mais. Reservas não entram.
- Meta com prazo: (valor da meta − total reservado até o mês anterior) ÷ meses do mês aberto até o prazo, contando os dois.
- Importação: cada linha do extrato ganha um código fixo pela data, valor, descrição, código do banco, tipo do arquivo e cartão, por isso o mesmo arquivo (ou o mesmo extrato em outro formato com as mesmas descrições), importado de novo com o mesmo tipo e o mesmo cartão, não entra duas vezes. Na fatura, todas as compras vão para a fatura do mês de vencimento lido do arquivo (dá para trocar ou deixar vazio, e então cada compra vai pela data e o fechamento do cartão). Datas sem ano ("05/12", "05 DEZ") ganham o ano pelo vencimento ou pela data mais recente do arquivo. Gasto igual (mesma data e valor), conta fixa paga (data do pagamento e valor) ou, ao importar a fatura de um cartão, conta fixa nesse cartão (mês e valor) já lançados aparecem como "Parece já lançado" e vêm marcados para não lançar. Linha de pagamento de fatura no extrato da conta ("Pagamento de fatura", "PAG FATURA NUBANK", "PAGTO CARTAO ITAU", "Déb. aut. fatura cartão" e parecidas; "PAG FATURA CEMIG", seguros, planos de saúde e cartões de benefício ou presente não) vem marcada para não lançar, porque esse valor sai do local quando a fatura é marcada como paga. Se o local escolhido só começa a contar depois de alguma data do extrato, a conferência avisa quantos lançamentos entram sem local. Entrada com a mesma data e valor de uma já lançada vem como "Parece já lançado" e marcada para não lançar (o salário lançado à mão não entra em dobro).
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

## Testes

As contas sem tela (leitura de nota, viagem, evolução, avisos, categoria pela nota, comércio e previsão) ficam em arquivos próprios e têm testes em `testes/`. Rodar com Node, sem instalar nada:

```
node testes/nota.test.js
node testes/viagem.test.js
node testes/evolucao.test.js
node testes/avisos.test.js
node testes/categoria.test.js
node testes/comercio.test.js
node testes/previsao.test.js
```

Cada um termina dizendo quantas verificações passaram. Ao mudar um desses arquivos, rodar o teste dele e acrescentar um caso para o que mudou. Os dados dos testes são fictícios.

## Viagens: o que entra na conta

- Gasto, conta fixa e entrada podem levar um marcador (em "Mais opções"). A viagem soma os gastos e as contas com o nome dela e abate as entradas (reembolso, ajuda de custo).
- Gasto lançado ou importado de extrato nas datas da viagem já vem marcado; dá para tirar. Conta fixa e entrada só entram quando marcadas à mão, e o marcador da conta vale só para aquele mês.
- O resumo da viagem tem botão de PDF, e o PDF do mês traz uma linha com as viagens que tiveram lançamento nele.
- Marcador nunca muda saldo, fatura nem total do mês: é só uma etiqueta.

## Evolução: o mês em andamento

Os quadros de evolução (contas, cartão, entradas, salários, dízimos) mostram o mês de hoje com o valor lançado até agora, marcado como "em andamento". Ele fica fora da média, da tendência, da variação e dos alertas, que usam só meses fechados.

## Itens da compra: digitar sem nota fiscal

> Desde a versão 99 esta parte mudou: o item sem nota é lançado pelos campos (Item, Quantidade, Medida, Preço e Total), e o campo de texto "Produto e valor" descrito abaixo não existe mais. O texto fica como histórico; veja "Versão 99" no fim.

No gasto, o campo "Produto e valor" adiciona um item por linha digitada: `arroz 12,90` e Enter. O campo fica pronto para o próximo.

- `2 leite 9,00`: duas unidades, 9,00 no total da linha.
- `queijo 3x7,50`: três unidades a 7,50 cada.
- `arroz 5kg 24,90`: o tamanho fica no nome e serve para comparar o preço por quilo.
- Vários de uma vez: separados por ponto e vírgula, ou colando uma lista com um item por linha.

Em gasto novo, o valor do gasto acompanha a soma dos itens até a pessoa digitar outro valor. Cada item aparece em uma linha; tocar nele abre os campos para corrigir.

## Como cada item é medido nas estatísticas

A mesma regra vale para gasto por produto, consumo por mês, preço entre mercados e aviso de preço:

1. Vendido a peso ou volume (na nota, ou digitado como `banana 0,5 x 7,00` ou `banana 500g x 7,00`): vale o peso.
2. Tamanho escrito no nome (`5kg`, `1L`, `c/30`): quantidade vezes o tamanho.
3. Tamanho padrão do produto, definido em Ajustes.
4. Tamanho habitual: o que o produto mais teve nas outras compras. Aparece como "tamanho presumido".
5. Sem nada disso, conta por unidade. Se o produto costuma ser medido em quilo ou litro, o item entra no gasto mas fica fora da comparação de preço ("sem peso ou tamanho").

Ao digitar um item, o app avisa quando usou o tamanho presumido ou quando faltou o peso.


## Ver a compra antes de editar (versão 30)

- Tocar num gasto (em Lançamentos, na categoria, na fatura, na busca ou na viagem) abre primeiro a compra para ver: valor, dados e os itens que formam esse valor, com a soma e quanto falta ou sobra. "Editar gasto", "Editar itens" e "Lançar de novo" são botões dessa tela (`verGasto` em `app.js`).
- No formulário do gasto os itens ficam logo abaixo do valor. O valor acompanha a soma dos itens só enquanto está vazio ou com o número que o próprio app pôs. Valor digitado pela pessoa, total da nota com desconto e valor vindo de "Lançar de novo" nunca são trocados: o resumo mostra quanto falta ou sobra e o botão "Usar a soma como valor do gasto" (depois dele, volta a acompanhar). Gasto já lançado: só acompanha se, ao abrir, o valor era a soma dos itens; tirar todos os itens não apaga o valor guardado. Parcela de compra parcelada nunca acompanha.
- Editar um gasto não abre o teclado sozinho; o título e o X ficam à vista ao rolar; cada campo do item aberto tem nome e a medida (unidade, quilo, litro) pode ser escolhida; "Limpar itens" pede um segundo toque.

- Versão 31: entrada, conta fixa, reserva e transferência também abrem primeiro para ver (`verRegistro` em `app.js`), com o botão de editar; a conta ainda não paga traz também "Pagar esta conta".


## Correções da versão 32 (revisão fria da v31)

- O valor digitado no gasto não é mais trocado pela soma dos itens (antes, digitar R$ 26,20 e anotar só um item de R$ 12,90 gravava R$ 12,90).
- Texto escrito em "Produto e valor" e não adicionado impede o Salvar, com aviso (antes sumia sem aviso).
- Câmera do QR: fechar e abrir de novo não desliga a nova abertura; ao fechar, o foco volta ao botão Câmera (o teclado não sobe).
- Digitação rápida: "100 g presunto 4,50" é o tamanho, não 100 unidades; "coca 2l x 8,99" é uma garrafa de 2 litros; "arroz 12,90 2" volta para a pessoa corrigir.
- Colar uma lista em "Produto e valor" junta com o que já estava escrito. "Colar nota" vira "Colar outra nota" quando há itens.
- Viagem só com reembolso: o reembolso não aparece como "Maior gasto"; a lista se chama "Lançamentos" quando tem conta ou entrada.
- PDF do mês: a linha da viagem mostra gastos e contas (já nos totais) e o reembolso à parte (nas entradas).
- Dízimos e ofertas: total e percentual só com meses fechados; o mês em andamento aparece na tabela.
- Editar entrada, conta, reserva ou transferência a partir da tela de ver não abre o teclado sozinho.
- 320 px: no item aberto, a medida ("unidade") não corta.

## Conta fixa no cartão (versão 33)

A conta fixa com forma Crédito só soma no dia em que é cobrada no cartão (o dia da conta, ou a data da cobrança quando informada), como na fatura do banco. Antes disso ela aparece só para acompanhar: em Contas fixas (com "Prevista no cartão DD/MM") e na lista da fatura como "prevista", sem entrar no total da fatura, nas saídas do mês, no "No cartão", no limite usado, em Lançamentos e em Períodos. O total do quadro Contas fixas continua com todas as contas do mês, para acompanhamento.

## Cartões de crédito no Início (versão 34)

- O Início mostra o quadro "Cartões de crédito": para cada cartão, a fatura aberta hoje com o que já foi gasto nela, o que está programado (conta fixa no cartão ainda não cobrada) e o que já foi pago, dizendo quando o pagamento foi antes do fechamento. Faturas fechadas e ainda não pagas também aparecem. Em outro mês, aparecem as faturas daquele mês (`faturasInicio`, `resumoFatura`, `cardFaturasInicio` em `app.js`).
- Tocar abre a fatura para ver (`verCartao`): compras feitas, programado para descontar, pagamentos e os botões de pagar ou antecipar e de lançar compra no cartão.

## Previsão de caixa, regras automáticas e relatório do ano (versão 35)

- **Previsão de caixa** (aba Períodos, `quadroPrevisao` em `extras.js`; contas em `previsao.js`): parte do dinheiro que está hoje nos locais e mostra o saldo previsto no fim de cada um dos próximos 6 ou 12 meses. Entradas: as lançadas ou, sem lançamento, a média dos últimos salários. Contas fixas: as lançadas ou, sem lançamento, as do último mês repetidas. Faturas: só o que já está lançado. O cenário "Com a média do dia a dia" tira também a média do que foi gasto fora de parcelas nos últimos três meses. Tocar no mês mostra a composição.
- **Regras automáticas** (`config.regrasCat`, agora com `f` forma e `k` cartão opcionais): valem ao escrever a descrição de um gasto novo (`aplicarRegra` em `formGasto`) e na importação. Sem regra, o gasto novo pega a categoria da última vez que a mesma descrição foi lançada. O botão "Criar regra" na tela do gasto abre `formRegra`, que também pode acertar os gastos já lançados.
- **Relatório do ano** (aba Períodos, `dlgRelatorioAno`): mês a mês, entradas por tipo, salário por pessoa, gastos por categoria, contas fixas e o que costuma interessar na declaração (saúde, educação, doações, previdência, separados só pelo nome). Sai em PDF e em duas planilhas CSV (`Planilha.csv`): lançamentos e resumo.
- Testes: `node testes/previsao.test.js`.

## Layout e aparência (versão 36)

- **Início mais curto:** "Para onde foi o dinheiro", "Gastos por categoria" e "Metas" passaram a ser quadros que recolhem (`cardDobra`), fechados por padrão; o aparelho lembra o que a pessoa abriu. No PDF saem sempre abertos.
- **Cartões em um quadro só:** o limite de cada cartão aparece como barra dentro de "Cartões de crédito"; o quadro "Limite dos cartões" só aparece se algum limite não couber ali.
- **Períodos:** fileira de atalhos no topo (na versão 51 virou a faixa de abas, ver abaixo) e gráfico de linha na previsão de caixa (`graficoPrevisao`).
- **Lançamentos:** filtros de gasto também por cartão e por marcador.
- **Orçamento:** cada linha do aviso de orçamento abre a categoria e diz quanto resta.
- **Aparência (Ajustes):** tema automático, claro ou escuro e cinco cores principais, guardados no aparelho (`fin.tema`, `fin.cor`); as cores são variáveis em `styles.css` (`:root[data-theme]`, `:root[data-cor]`).

- Versão 37: com uma folha aberta (formulário, detalhe, câmera), a página de trás fica parada e volta ao mesmo ponto ao fechar (trava em `app.js`, antes de `mostraDlg`; classe `dlg-aberto`).

- Versão 38 (revisão do código): sem locais cadastrados, fatura já vencida não fica presa no quadro de cartões; a previsão soma a média dos salários quando o mês tem outra entrada lançada mas ainda não tem salário; o tema escolhido é aplicado antes de a página aparecer; a trava da página de trás funciona em navegador antigo e volta ao topo se a tela mudar com a folha aberta. Checagem: `eslint` (nomes indefinidos e erros de lógica) em todos os arquivos e 40 conjuntos de dados aleatórios abrindo todas as telas.

- Versão 39: o filtro por marcador em Lançamentos vale para gasto, entrada e conta (fica fora de "Filtrar gastos"); "Criar regra" acerta os gastos de todos os anos (espera os anos carregarem) e mostra o motivo quando não salva. Os testes de tela entraram no repositório, atualizados para as regras atuais: `testes/telas/` (ver `testes/telas/LEIAME.md`).

- Versão 40: com itens na compra, a conferência aparece também junto do valor grande, no topo do formulário: "Itens somam R$ X · faltam R$ Y" com o botão "Usar a soma", ou "✓ Fecha com os N itens" (`atualizarResumo` em `extras.js`). A regra do valor não mudou: valor digitado nunca é trocado; valor vazio acompanha a soma.

## Gasto por comércio (versão 41)

- Aba Períodos, quadro "Gasto por comércio" (`quadroComercios` em `extras.js`; agrupamento em `comercio.js`, testes em `testes/comercio.test.js`): cada comércio do período com total, número de compras, valor médio e a parte dele nos gastos. O comércio é a descrição do gasto ou, sem ela, a loja da nota.
- Nomes escritos de jeitos diferentes viram um só (acento, maiúscula, "LTDA", prefixo de maquininha, data no fim). Quando um nome contém o outro, o app pergunta se é o mesmo lugar; a resposta fica em `config.comercios` (`apelidos` e `diferentes`) e entra na cópia de segurança.
- Tocar abre o comércio em todos os meses (`dlgComercio`): mês a mês, produtos comprados lá (das compras com itens), as compras e as opções de juntar com outro nome ou separar. Juntar não altera os lançamentos.

## Formulário do gasto conforme a categoria (versão 42)

- A parte de itens e nota fiscal só aparece quando a categoria pede (`pedeItens` em `app.js`): compra de produtos (mercado, padaria, farmácia, vestuário, casa, móveis, eletrônicos, compras online, pets, presentes, material, beleza, filhos). Em serviço (Uber, restaurante, plano de saúde, assinatura…) fica no botão "Detalhar os itens desta compra". Se o gasto já tem itens, a parte aparece sempre.
- A lista padrão vem do nome da categoria (`RE_COM_ITENS`); a pessoa troca em Ajustes, quadro "Categorias com itens da compra" (`config.catItens`, que entra na cópia de segurança).
- A parte de itens passou para logo abaixo da categoria, para a tela não pular debaixo do dedo ao escolher a categoria.
- O rótulo e o exemplo da descrição mudam com a categoria (`perfilDesc`): "Onde comprou", "Trajeto ou motivo", "Posto", "Onde foi", "Médico, clínica ou plano"…
- Na tela de ver o gasto, a seção de itens e o botão "Adicionar itens" só aparecem quando a categoria pede ou a compra já tem itens. Na reserva, "Conta para a meta" só aparece se existir meta.
- Outros formulários também se adaptam (`rotuloCampo`): na entrada, a descrição muda com o tipo (`perfilEntrada`); na reserva, o local diz "De onde saiu o dinheiro" no aporte e "Para onde o dinheiro voltou" no resgate; na conta fixa nova, o dia vira "Dia da cobrança no cartão" no crédito e some no desconto em folha.

## Lançamento programado: data futura só soma no dia (versão 42)

- Entrada, gasto (fora do crédito), reserva ou transferência do mês de hoje com data depois de hoje não mexe no saldo do local até o dia marcado (`corte` e `previsto` em `saldosLocais0`). Até lá aparece à parte: "A receber" e "Programado para sair" no topo do Início, no quadro de locais e na previsão de caixa, e com a etiqueta "programado para dd/mm" em Lançamentos.
- Os totais do mês (entradas, gastos, resultado) continuam contando o lançamento: eles são o mês inteiro. O que muda é só o dinheiro que está nos locais hoje.
- Em mês passado ou futuro a regra não se aplica. Conta fixa e pagamento de fatura seguem a regra própria (data do pagamento).

## Nota que a Fazenda ainda não tem: "Chave não encontrada" (versão 42)

- O app abre o endereço do QR code como ele veio; a mensagem "Chave não encontrada" é da Fazenda e quer dizer que a nota ainda não chegou lá. O caso mais comum é nota emitida em contingência (a loja estava sem conexão e envia depois, em geral em até 24 horas).
- `Nota.lerChave` reconhece a contingência pelo 35º número da chave (`tpEmis` 9) e `Nota.lerQr` pelos campos a mais do QR, que trazem o dia e o valor total. A tela avisa, explica o erro e oferece usar o valor do QR como valor do gasto.
- Se o gasto for salvo com o QR lido e sem itens, guarda o endereço em `notaPend` ({chave,url}) e mostra "Tentar abrir a nota na Fazenda" ao ver e ao editar; ao salvar com itens, `notaPend` sai. Só endereço de órgão público (gov.br) vira link.

## Só a nota fiscal, sem detalhar itens (versão 43)

- Em categoria que não pede itens o formulário mostra dois botões: "Ler a nota fiscal" e "Detalhar os itens desta compra". O primeiro abre a câmera, a foto e o "Colar nota" sem o campo de itens.
- Nesse modo (`st.soNota`) o gasto guarda só `nota` ({chave, cnpj, loja, total, url}) e nenhum item; o valor, a loja e o aviso de nota repetida funcionam igual. "Guardar também os N itens" passa para a lista de itens; em compra com itens lidos de nota, "Guardar só a nota, sem os itens" faz o caminho inverso.
- Ao ver o gasto aparece a nota (loja, número, total) e "Abrir a nota na Fazenda" quando o endereço é de órgão público (gov.br).

## Avisos (versão 44)

Tudo é calculado no próprio aparelho, com regras fixas, em `avisos.js` (só funções puras, testes em `testes/avisos.test.js`); as telas ficam no fim de `extras.js`. Nenhum lançamento é enviado para outro serviço. Os limiares estão juntos em `LIM`, no começo de `avisos.js`.

- **Onde aparece:** no Início, um cartão recolhível "Avisos" (vem fechado) com alertas, resumo, ritmo e o total das assinaturas; em mês passado, só o resumo daquele mês; em mês futuro, nada. Em Períodos, o atalho "Avisos" leva aos quadros completos, que valem sempre para hoje, qualquer que seja o período aberto.
- **Assinaturas e cobranças repetidas:** mesmo comércio (`Comercio.chave` e os nomes juntados à mão), valor com diferença de até 15%, em pelo menos 3 meses distintos dos últimos 6 (contando o atual), cerca de uma vez por mês (no máximo 4 compras a cada 3 meses, com 18 dias ou mais entre uma cobrança e outra). Em comércio com mais compras que isso, só conta o que se repete com o mesmo valor, uma vez por mês e perto do mesmo dia. Parcela não entra.
  - "Aumentou": último valor 5% ou mais acima do anterior; um salto de até 50% na última cobrança ainda é a mesma assinatura. "Não veio": passaram mais de 3 dias da data de costume; depois de 45 dias sai da lista.
  - O que já está em Contas fixas (mesmo nome, ou um nome dentro do outro com valor parecido) é citado à parte e não soma no total. O total em 12 meses é o mensal vezes 12.
- **Ritmo de gastos:** gastos do mês até hoje, até o mesmo dia do mês passado e na média dos 3 meses anteriores; em mês mais curto vale o último dia dele. Fechamento estimado = gasto até hoje + média do que foi gasto do dia seguinte até o fim do mês; no último dia do mês, nada é somado. Mês sem nenhum gasto não entra na média. Gasto com data futura aparece à parte. Contas fixas não entram. Parcela conta no mês em que aparece, no dia da compra.
- **Resumo:** até 5 frases (sobra, 7 dias contra os 7 anteriores, categoria que mais subiu, a que mais caiu, maior gasto). Subir ou cair precisa de pelo menos R$ 10,00 de diferença. Frase sem dado não aparece.
- **Alertas (só no mês atual):**
  - Categoria 30% e R$ 50,00 ou mais acima do normal até o dia. O normal é o maior entre a média mensal proporcional ao dia e o que costuma estar gasto no mesmo dia. Não alerta uma compra só que cabe na média do mês inteiro, nem excesso que vem só de parcelas antigas.
  - Compra com 2 vezes ou mais o valor de costume (mediana) do comércio, com 3 ou mais compras antes, nos últimos 12 meses.
  - Possível cobrança em dobro: mesmo comércio e mesmo valor com até 2 dias de diferença. Ficam de fora parcelas, compras com notas fiscais diferentes e o valor que já se repetiu assim outras duas vezes (passagem, café).
- **Pergunte:** entende "quanto gastei", "quanto recebi", "qual o maior gasto" e "quantas vezes fui ou comprei", com uma categoria, um comércio, um marcador ou uma conta fixa e um período (mês pelo nome, com ou sem ano; este mês ou mês passado; este ano, ano passado ou "em 2025"; últimos N meses, dias ou semanas). Mês sem ano é o mais recente que já começou. Sem período, usa este mês e avisa. Quando sobra qualquer palavra que não reconhece, diz que não entendeu e não mostra número. Espera os lançamentos de todos os anos carregarem.
- **Escolhas guardadas:** `config.avisos` = `{ignorar:[...], vistos:{'aaaa-mm':[...]}}`. "Já vi" vale para o mês; ficam só os do mês atual e do anterior. As duas listas entram na cópia de segurança e são validadas ao restaurar (`Avisos.limpar` e `Avisos.juntar`).

## Contas e cartões em destaque no Início (versão 44)

- As caixas das contas e o quadro "Cartões de crédito" têm fundo branco e detalhes em grafite (`--gf`, `--dest-*` no fim do `styles.css`), iguais para qualquer cor escolhida em Ajustes; no tema escuro o fundo é grafite escuro.
- Vermelho só para valor negativo e aviso (fatura vencida).

## "Colar nota" responde no primeiro toque (versão 45)

- A caixa abre no próprio toque; o texto copiado é pedido depois (no iPhone a resposta só vem quando a pessoa toca no balão "Colar"). Tocar de novo não fecha a caixa.
- Colar à mão na caixa já lê a nota. O leitor (`nota.js`) carrega assim que o formulário abre.

## Categoria pela nota e mais categorias de compra (versão 46)

- `categoria.js` (global `Categoria`, testes em `testes/categoria.test.js`) descobre a categoria pelo nome da loja e pelos itens da nota, só com palavras escritas no próprio arquivo. Cesta com vários grupos (carne, limpeza, verdura) é Mercado; remédio com higiene é Farmácia.
- Ordem: regra dos Ajustes ou descrição já usada; a categoria da última compra na mesma loja (CNPJ ou nome); depois loja e itens. Com certeza alta entra sozinha em gasto novo; com pouca pista só sugere, com botões. Nunca troca o que a pessoa escolheu à mão, nem gasto já lançado.
- 18 categorias novas de compra (`Categoria.NOVAS`). Quem já tinha a lista gravada ganha as novas uma vez (`config.catsV`); dá para tirar em Ajustes. A lista completa aparece em grupos.
- "Colar nota": a caixa é desenhada antes de pedir o que foi copiado, porque no iPhone o pedido trava a tela até a pessoa responder.

## Correções da revisão das versões 34 a 46 (versão 47)

- "Por dia" e "Livre depois de pagar tudo" voltam a contar o programado do mês (gasto ou entrada com data depois de hoje), como até a versão 41. O saldo do topo continua só com o dinheiro de hoje.
- Previsão de caixa: o resto do mês de hoje usa a mesma regra do "a pagar" do topo (nada de antes do início dos locais; sem locais, fatura vencida conta como paga, como no Início). Aplicação ou resgate lançado para um mês futuro entra no saldo previsto. O detalhe do mês de hoje mostra o "a receber" e o programado para sair.
- Nota: num gasto que guarda só a nota, "Detalhar os itens" e salvar sem itens não apaga mais a nota. O total lido no QR code fica fixo depois de "Usar como valor do gasto" (itens digitados depois não trocam o valor), e o dia do QR vira a data do gasto novo.
- Gasto por comércio: compra parcelada conta como uma compra.
- Categoria pela nota: posto vem antes de mercado ("Auto Posto Extra" é Combustível) e buffet infantil é festa; mercado com itens de outro tipo só sugere, não escolhe sozinho.
- Alertas: categoria sem gasto nos meses anteriores não vira "acima do normal".
- Fatura: a de antes do início dos saldos não oferece "Ver o pagamento" sem pagamento; sem dia de fechamento não aparece "Pago antes do fechamento"; a situação "Paga" é a mesma no Início e na fatura (com conta no cartão ainda programada, a fatura aberta não fica paga e a conta não fica riscada antes do dia da cobrança).
- Filtro de marcador junta "Viagem" e "viagem". Item vazio guardado por engano não quebra mais a tela de itens.
- Textos: linha do programado só com valor; "faltam" uma vez só no cartão do Início; o Pergunte avisa quando o nome é de uma conta fixa ainda não paga; gasto só com a nota mostra "Nota fiscal". Gráfico da previsão montado sem innerHTML.

## Renomear categoria (versão 48)

Em Ajustes › Categorias de gasto, toque no nome de uma categoria para renomear. O nome novo vale na lista (no mesmo lugar), nos gastos já lançados de todos os anos, nas regras automáticas e no limite da categoria; o aviso tem Desfazer. Nome igual ao de outra categoria é recusado. A lista padrão (para quem começa agora) troca "Doações e dízimo", "Dízimo" e "Ofertas" por "Dízimos e ofertas" e "Doações": só "Dízimos e ofertas" entra no quadro de dízimos.

## Telas mais limpas e conferir com o banco (versão 49)

- Topo: o nome do local aparece sem a pessoa quando o nome já diz de quem é ("Conta Bru"), ou quando nenhum outro local tem o mesmo nome. O nome completo fica ao segurar ou passar o dedo.
- Precisa de atenção mostra os 3 itens mais urgentes; o resto fica em "Ver todos".
- Ajustes › Categorias de gasto: mais de 12 categorias aparecem em grupos (Alimentação, Saúde e cuidados, Casa…). Renomear e tirar funcionam como antes.
- Lançamentos: a descrição usa até duas linhas. A linha de baixo mostra só o local quando o nome dele já diz quem é ("Conta Ana" em vez de "Ana · Conta Ana").
- Contas: o botão Calendário mostra o nome também no celular.
- Fatura do cartão › Conferir com o banco: digite o valor que o app do banco mostra. O app diz se bate. Se o app tiver mais, lista as compras do mesmo valor da diferença e as dos últimos 3 dias (que o banco às vezes ainda não mostra). Se o banco tiver mais, lembra as contas fixas programadas nesta fatura, compras não lançadas, parcela, anuidade, juros ou tarifa.
- Conta fixa no cartão que não apareceu na fatura: quando a importação da fatura reconhece uma conta fixa do cartão, ela fica marcada. Se a data da conta passou há 3 dias ou mais e uma fatura desse cartão com compras de depois dessa data já foi importada sem ela, a conta aparece em Precisa de atenção ("não apareceu na fatura"). Vale para as contas cobradas a partir de 24/12/2026 (as anteriores não tinham a marcação).
- Importar: o aviso do fim tem "Desfazer importação" (20 segundos). Ele tira os lançamentos novos dessa importação e volta as contas fixas e as parcelas previstas ao que eram antes.

### Correções da revisão fria da versão 49

- O tema escolhido (Claro, Escuro, Automático) fica guardado: uma linha antiga apagava a escolha a cada abertura.
- Períodos e o acerto do casal seguem a regra da conta fixa no cartão (só conta a partir da data da cobrança), igual à aba Mês.
- Conta paga e pagamento de fatura com data depois de hoje ficam programados (saem do local no dia), como o gasto.
- Importar: "Desfazer importação" que falha (sem internet) oferece "Tentar de novo"; o aviso volta se um formulário o cobriu; a importação espera o ano dos lançamentos carregar antes de gravar.
- Fatura do cartão: conta fixa que mudou de preço (assinatura que trocou de plano) é reconhecida pelo nome e fica com o valor da fatura, sem entrar em dobro. O aviso "não apareceu na fatura" tem "Dispensar".
- Cópia de segurança devolve a forma e o cartão das regras automáticas; renomear categoria leva junto a escolha "Categorias com itens da compra".
- Precisa de atenção: fatura vencida paga em parte aparece como vencida, com "Pagar".
- Topo: nome de local que não cabe quebra em duas linhas em vez de cortar.
- Mudar a data de uma parcela muda a data da compra em todas as parcelas.
- O calendário mostra também a fatura de cartão que saiu dos Ajustes.
- "Conferir com o banco" lembra o estorno como causa de diferença.

### Estatísticas dos produtos

- Na tela do produto (Períodos › Gasto por produto, toque no produto): 15 dias, 30 dias, 2 meses, 6 meses, 1 ano ou tudo, até hoje. Mostra quanto foi comprado (unidades ou quilos), o gasto, o preço médio por unidade ou quilo, o número de compras e a média de consumo por semana e por mês (o que foi comprado no período conta como consumido).
- Nota com desconto: nas estatísticas o desconto é dividido entre os itens, na proporção de cada um, para o gasto ser o que foi pago.
- Quantidade com até 3 casas ("2,035 kg").
- Carnes e peixes reconhecidos pelo nome (o animal escrito em qualquer parte do nome decide: "bisteca bovina" é Carne bovina, "carne moída de porco" é Carne suína): file mignon, costela, cupim, lagarto, paleta e peito bovino entram em Carne bovina; picanha, costela e paleta suínas em Carne suína; salmão, merluza, pescada, bacalhau, tambaqui e outros em Peixe; sassami em Frango; camarão e hambúrguer à parte.

## Correções da revisão fria da versão 49 (versão 50)

- Importar fatura: a conta fixa do cartão com preço novo só é reconhecida pela linha que é dela (nome parecido, cobrada até 5 dias da data da conta, valor no máximo 3 vezes maior ou menor; entre várias, a mais parecida). Antes, uma compra comum com uma palavra em comum ("IFOOD *PIZZARIA" e o clube do iFood) virava a conta e a fatura deixava de bater com a do banco. Quando o único acerto é o preço da conta, o botão Lançar fica ligado.
- Precisa de atenção: o vencido há mais tempo vem primeiro. O motivo ("não apareceu na fatura do Nubank") aparece inteiro, em duas linhas se precisar. "Ver todos" continua com o foco depois do toque.
- Conferir com o banco: quando o banco mostra a fatura já descontando o pagamento antecipado, o app diz que bate (antes mandava procurar uma compra a mais).
- "Por dia" nos Detalhes do saldo igual ao do topo, descontando também o programado do mês.
- Sobra dos meses anteriores (sem locais): conta fixa no cartão só a partir da data da cobrança, igual ao resto do app.
- Produto: as médias contam a partir da primeira nota com itens no app, quando ela vem depois do começo do período (antes ficavam baixas demais). "Tudo" diz "desde a primeira nota com itens no app".
- Nome do local sem repetir a pessoa também nos formulários e na importação ("Conta Ana", não "Conta Ana (Ana)").
- Gasto sem forma de pagamento não mostra "undefined"; "Bate com o banco" legível no tema escuro; linha de baixo dos lançamentos em até duas linhas; nome da categoria inteiro no celular pequeno; ao abrir o produto ou o calendário, nenhum botão aparece marcado.

## Correções da revisão fria da versão 50 (versão 51)

- Importar fatura: a conta fixa do cartão reconhecida fica com a data em que o banco cobrou (já entra na fatura do app, como no banco). Com preço novo, a conta deste mês e as dos meses seguintes já lançadas (ainda com o preço antigo) ficam com o valor novo, e a cópia do mês seguinte também. Uma compra comum que só tem o mesmo valor da conta (sem o nome) só é a conta se for cobrada até 5 dias da data dela; a linha com o nome e o preço novo vale mais.
- Importar: gasto, conta paga ou entrada lançados à mão com até 3 dias de diferença da data do banco (mesmo valor) aparecem como "Parece já lançado", sem lançar em dobro. Com uma palavra do nome em comum a ligação é forte; só pela categoria, ou sem nome, vale menos que o mesmo dia e valor (a compra casa com o registro certo). Entrada lançada pelo outro na mesma conta também é reconhecida.
- Previsão de caixa pela data do dinheiro: conta paga ou fatura paga com data num mês seguinte sai naquele mês (antes não saía de lugar nenhum, e o pagamento agendado da fatura ainda aumentava o saldo previsto).
- Um aviso novo não apaga mais o "Desfazer importação" (ou outro aviso com botão): ele volta quando o novo sai, pelo tempo que faltava.
- Meta: o guardado não fica negativo em nenhum mês (um resgate antes de outro já lançado, ou um aporte diminuído, também são conferidos).
- Produtos: ração e petiscos pet, caldo e tempero (inclusive amaciante de carne) e pratos prontos ficam à parte, em vez de entrar como carne ou frango.
- Ajustes: o que foi digitado e ainda não salvo não some quando chega uma atualização do outro celular; o "×" das listas, dos limites, das regras e dos tamanhos padrão deixa Desfazer.
- "Mostrar menos" no Precisa de atenção traz o quadro de volta à vista; depois de lançar pelo "+", o foco volta para o "+".
- Textos: "Mais opções" diz "de" e o nome da pessoa (o campo é de quem é o gasto); o "Como é calculado" explica que a entrada programada soma no "por dia"; excluir sem internet diz "Não foi possível excluir"; README atualizado (rodapé com o "+", 4 categorias, a caixa da conta abre o pagamento).
- Tela do gasto: os botões "Lançar de novo" e "Criar regra" com a altura normal.

### Segunda revisão fria (4 agentes) antes de publicar a versão 51

- Dinheiro:
  - **Previsão de caixa:** as contas do mês-base são repetidas nome por nome, mesmo que o mês já tenha outra conta lançada (antes, um empréstimo lançado em março apagava as contas fixas de março da previsão). O salário é estimado pessoa por pessoa.
  - **Fatura com pagamento marcado para depois de hoje:** aparece como "Pagamento programado para dd/mm" (e vencida, se já venceu), não como "Paga". Continua em "Precisa de atenção" quando o pagamento ficou para o mês seguinte. Na previsão, sai no mês da data do pagamento.
  - **Parcelas:** mudar a data, o cartão ou a forma de uma parcela vale para a compra inteira. No crédito, o mês de cada parcela é refeito como no banco.
  - **Meta:** excluir um aporte também não deixa a meta negativa.
  - **Gasto ou entrada sem local e com data futura:** fica fora dos saldos desde já, e não só depois da data.
- Importar:
  - Parcela de compra antiga sem o mês da fatura vai para a fatura certa.
  - A fatura que só traz a conta fixa do cartão já cobrada pode ser lançada.
  - "Lançar de novo" depois de uma falha de internet não fica preso. "Desfazer importação" apaga tudo o que a importação criou, mesmo com a internet lenta, e não desfaz o que o outro celular mudou depois. Fechar depois de uma falha no meio oferece desfazer o que entrou.
  - CSV separado por vírgula com "-12,50" sem aspas não perde os centavos.
- Regra automática com "trocar também os já lançados" e renomear categoria: não apagam a mudança que o outro celular fez num gasto. A troca é refeita em cima da versão nova.
- Ajustes:
  - O que foi digitado continua depois de um aviso de erro ou sem internet. O "Adicionar" só esvazia o campo depois de salvar.
  - Renomear "Mercado" mantém o "pede itens da compra".
- Produtos:
  - "Coxinha da asa" é frango. Massa de pastel, fermento e molho de pizza não são prato pronto, e salgadinho de pacote também não.
  - Ovo de Páscoa é chocolate.
  - Peso com "C/6" ou bandeja é o da bandeja inteira; "12 rolos" vira 12 unidades.
- Telas:
  - A fatura que vence em até 5 dias soma como as outras telas e ganha o botão Pagar.
  - O calendário diz "ver" nas contas.
  - O saldo de 7 dígitos cabe em 320 px.
  - Os avisos têm as cores certas no iOS 15.4 a 16.1.
- Versão nova publicada com o app aberto: o app avisa com "Atualizar" e não mistura arquivos de versões diferentes.

## Períodos em abas e metas do mês (versão 51)

Arquivo próprio: `periodos.js` (carregado pelo `index.html` antes do `extras.js`; se a página antiga do cache não o pedir, o `app.js` o carrega e redesenha).

- **Abas no topo de Períodos:** Resumo · Categorias · Evolução · Previsão · Avisos · Produtos. Só aparece a aba escolhida, e o app lembra a última neste aparelho (`localStorage` `fin.perAba`). Aba sem nada no período (ex.: Produtos sem itens de nota) não aparece; se a lembrada não existe no período, mostra o Resumo sem esquecer a escolha.
  - Resumo: os 4 totais, maiores saídas, categorias em poucas linhas (só na tela; "Ver todas as categorias" abre a aba), meta de gastos, planejei guardar × guardei, fixos e variáveis.
  - Categorias: gastos por categoria, entradas por tipo, saídas por quem lançou, saídas por dia (semana), viagens e gasto por comércio.
  - Evolução: entradas e saídas por mês, evolução por categoria, resumo mês a mês, evolução e comparativos, comparar dois meses e relatório do ano.
  - Previsão: previsão de caixa. Avisos: os quadros de avisos ("Ver todos os alertas" no Início abre esta aba com os alertas abertos). Produtos: os quadros de produtos.
- **Quadros fechados por padrão** fora do Resumo quando a aba tem 2 ou mais: aparece o título e o total; um toque abre e a escolha fica lembrada.
- **PDF:** o esconder das abas só vale na tela (`@media screen`); o PDF continua saindo com todos os quadros. A faixa de abas e as categorias curtas não vão para o PDF.
- **Variação nos totais:** Entradas e Saídas mostram ▲/▼ em % contra o período anterior do mesmo tamanho (ex.: "▲ 5,6% vs nov/2026"). Em Entradas subir é verde; em Saídas subir é vermelho. Sem base no período anterior, não mostra.
- **Metas do mês** (Ajustes > Metas do mês, campos opcionais do config `metaGastos` e `metaGuardar`, em reais; vazio tira o campo):
  - Meta de gastos do mês: barra "Gastou R$ x de R$ y" e "Ainda pode gastar" (no mês atual, também quanto dá por dia) ou "Passou da meta em". Conta só os gastos do dia a dia, como o orçamento por categoria; as contas fixas ficam fora. Com orçamentos por categoria, mostra "x de n categorias com limite estão dentro do orçamento". Só no período de um mês.
  - Planejei guardar × guardei: o planejado é o `metaGuardar`; sem ele, a soma do "Guardar por mês" das metas com prazo (mesma conta do quadro Metas). Guardado = reservas do mês (aportes menos resgates). Só no período de um mês.
- **Fixos e variáveis:** contas fixas pagas no período (as do cartão a partir da cobrança) e gastos do dia a dia, lado a lado, com o percentual.
- **Previsão da meta** (quadro Metas, tela do mês): "No ritmo atual: chega lá em fev/2027", pela média mensal do que foi guardado na meta nos últimos meses (até 6, a partir do primeiro aporte, até o mês de hoje). Sem aportes no período: "Sem aportes nos últimos meses".

## Correções da revisão fria da versão 51 (versão 52)

Quatro agentes, cada um numa parte: código (nota 8), dinheiro e números (8,5), telas no celular (7,5), importação e dados (6,5).

- Períodos:
  - **Variação nos totais:** no período em andamento compara até hoje com o anterior até o mesmo dia ("▲ 18% vs nov/2026 até 23/11"); período que ainda não começou não mostra; valor zero ou negativo (resgate maior que os gastos) não mostra. Trimestre, semestre e ano dizem "vs 3º tri/2026", "vs 1º sem/2026", "vs 2025".
  - **PDF:** antes de imprimir (botão PDF ou Imprimir do navegador), o que é de outra aba volta a aparecer, e depois some de novo. O Chrome perdia quadros ao imprimir com eles escondidos.
  - "Ver todas as categorias", "Ver todos os alertas" e o botão das assinaturas abrem a aba e o quadro certo, já aberto, com o foco nele. A faixa e os quadros param abaixo da barra do mês presa no topo.
  - O foco depois de um formulário só volta a algo visível (antes podia ir para um botão de outra aba e cair no topo da página).
  - "x de n categorias com limite" só conta as categorias que ainda existem.
  - Planejei guardar × guardei: com o planejado vindo das metas, o guardado é o que entrou nessas metas.
  - **Previsão da meta:** sempre a partir de hoje e com o que falta hoje; o mês de hoje entra na média só se já tem aporte.
  - Previsão de caixa a 320 px: o valor não quebra no meio.
- Dinheiro:
  - **Conta fixa marcada como paga com data depois de hoje:** aparece "Pagamento programado para dd/mm" (e "Vencida em …" se já venceu), sem riscar; o resumo da aba Contas diz "1 conta programada"; vencida e programada continua em "Precisa de atenção".
  - Fatura com o pagamento marcado para depois do vencimento continua em "Precisa de atenção" ("vence 10/01 · pagamento programado para 15/01").
  - **Editar uma parcela:** as outras parcelas são gravadas antes, cada uma só se ainda for a versão da tela; a mudada no outro celular fica como estava, com aviso. Se a internet cair no meio, salvar de novo termina.
  - **Ajustes salvos ao mesmo tempo nos dois celulares:** a gravação confere a versão (campo `cfgV` do config) e, se o outro salvou antes, lê de novo e refaz a mudança por cima da dele; as duas ficam.
- Importação:
  - Parcela lançada à mão com a data até 3 dias diferente da do banco é reconhecida ("parece já lançado") e não cria as parcelas seguintes de novo.
  - O mesmo extrato em outro formato não duplica nas bordas do período (a comparação vai até 3 dias antes e depois do arquivo).
  - "Pagar juntas" só vem marcado quando alguma das contas tem o nome na linha; a soma por coincidência fica só como opção na lista.
  - "UBER TRIP 05/12" numa compra de 05/12 é a data, não "parcela 5 de 12" (sem "parc" escrito e com o número igual ao dia e ao mês da linha).
  - CSV com vírgula dentro da descrição sem aspas ("LOJA A, B") não perde a linha.
  - **Desfazer importação:** não apaga o que o outro celular mudou depois (nem o que ele mesmo tinha importado); a versão de cada registro é guardada logo depois de gravado, também quando a importação para no meio; conflito no meio do Desfazer não é mais descrito como falta de internet.
- Gravações e exclusões:
  - **Trocas em lote** (renomear categoria, regra "trocar também os já lançados", outras parcelas): cada registro é gravado com a condição da versão no próprio banco (antes, a leitura e a gravação eram separadas e uma mudança do outro celular no meio se perdia).
  - **Resposta perdida:** se a internet cai depois de o banco gravar e antes de a resposta chegar, salvar de novo reconhece a própria gravação (antes dava "alterado em outro aparelho").
  - **Excluir** confere a versão: o lançamento mudado no outro celular não é apagado (a tela recebe a versão nova, com aviso). "Excluir todas as parcelas" confere parcela por parcela.
  - **Tempo real:** o eco atrasado de uma gravação deste aparelho não volta a tela para a versão anterior; o dos Ajustes, idem (pela versão `cfgV`).
  - **Categoria renomeada** com um formulário aberto antes (aqui ou no outro celular): o gasto é gravado com o nome novo (Ajustes > `renomes`, até 100).
- Restaurar cópia:
  - **O que foi apagado depois da cópia continua apagado:** lançamentos, itens das listas, locais, viagens, regras e limites ficam anotados com a data em Ajustes > `apagados` (até 1.500, por 400 dias). Na restauração, uma caixa "Trazer de volta também…" aparece quando há algo assim; marcada, volta tudo e sai da anotação. O aviso final diz quantos continuaram apagados.
  - A cópia confere também `notaPend`, `nota.url`, `dataCartao`, `naFatura` e `faturaConferida`.
- Telas:
  - **Avisos** num período sem o dia de hoje: "Alertas de dezembro de 2026" e uma nota dizendo que os avisos olham sempre o mês de hoje.
  - **Semana:** sem a aba Evolução (só teria o Relatório do ano, que fica no Resumo).
  - **"+" em Períodos e Ajustes:** fica no rodapé (sem o buraco no meio) e leva ao Mês para lançar.
  - A troca de aba é anunciada ao leitor de tela; a aba escolhida fica no tom de destaque; no celular, abas e linhas de categoria têm 44 px de altura.
  - Barra das categorias: os pedaços (alguns com poucos pixels) saem da ordem do Tab e do leitor; o leitor lê a divisão inteira de uma vez, e a lista ao lado tem as mesmas categorias.
  - Fatura sem compras e já vencida não aparece como "Vencida".
- Segunda revisão fria da 52 (dados 7, telas 7,5, otimização 5):
  - **Lançamento novo com a internet caindo na volta:** o código do registro nasce uma vez por formulário; salvar de novo regrava o mesmo (antes duplicava gasto, entrada, parcelas e pagamento de fatura). Se a pessoa mudou o formulário e sobraram códigos da tentativa anterior (por exemplo, menos parcelas), eles saem do banco.
  - **Desfazer importação depois de "Lançar de novo":** as versões de cada registro são anotadas antes de enviar (todas as tentativas); o Desfazer reconhece qualquer uma delas.
  - Edição com a resposta perdida e o eco do tempo real já na tela: salvar de novo não acusa "alterado em outro aparelho". Exclusão sem resposta entra no Desfazer.
  - **Trocar o nome da pessoa** grava conferindo a versão de cada lançamento (e refaz por cima do que o outro celular mudou).
  - Os Ajustes esperam a gravação em andamento (até 15 s) em vez de recusar com "Aguarde".
  - Importação: o nome da conta fixa vale também com palavras de 3 letras ("Conta de luz" × "CEMIG … CONTA DE LUZ", "Gás", "NET"), menos as comuns (com, dos, pix…). A 320 px, a categoria vai para a linha de baixo, sem cortar.
  - Previsão de caixa: a conta do mês anterior paga neste mês diz "(paga em dd/mm)", não "(repetida)".
  - Telas: a caixa "Trazer de volta" e o nome do arquivo da cópia continuam depois de a tela se redesenhar (botão próprio "Escolher arquivo"); o leitor de tela lê o valor das linhas de cartão, limite, previsão e comércio; tocar em Desfazer leva o foco ao título da tela; o aviso com botão não some enquanto o foco está nele; campo com erro ganha `aria-invalid`; depois de pagar pela caixa, o foco volta para a mesma conta; puxar a alça da folha para baixo fecha (como o ×); gasto novo no mês aberto confirma "Gasto lançado: R$ x em Categoria"; o menu "+" diz o mês de cada fatura; "sem meses fechados" em vez de "média R$ 0,00"; aviso de que a tabela de comparar rola de lado.
  - PDF: todos os comércios (na tela continuam 15 com "Ver todos"); sem o campo e os exemplos do "Pergunte", sem o quadro do Relatório do ano (que tem PDF próprio), sem botões de "Ver todos" e "Ver assinaturas", sem a setinha dos quadros.
  - **Otimização:** durante o desenho da tela, as compras de cada fatura vêm de um índice montado uma vez (antes, cada consulta varria todos os gastos e contas, ~65% do tempo); a forma de pagamento (crédito/débito) é guardada por texto. Medido: telas 2 vezes mais rápidas (Períodos 3,1 s → 1,3 s em 26 meses), com o texto de 156 telas idêntico. O service worker confere os arquivos no servidor sem baixá-los de novo quando não mudaram.
- Fica como está: na transição, um celular ainda na versão 51 grava os Ajustes sem a conferência da versão; depois que os dois estiverem na 52, vale para os dois.


## Otimizações (versão 53)

- **Avisos, Pergunte e previsão:** durante um desenho da tela, as listas de gastos, entradas e contas dos avisos são montadas uma vez (`porDesenho`) e preparadas uma vez (`Avisos.fixa`; só listas marcadas, que ninguém altera depois); o resumo de cada fatura (mês e cartão) também é calculado uma vez. Fora do desenho (ver a fatura, pagar, perguntar), sempre a conta nova.
- As parcelas futuras de cada cartão vêm do mesmo índice das faturas; crédito e débito memorizados por forma, sem montar texto de chave.
- Medido com 2.091 gastos em 26 meses: Períodos 0,8 s (mês), 1,1 s (ano) e 0,6 s (semana) para os 26 meses, antes 1,3 / 1,7 / 1,1 s na 52 e 3,1 / 3,6 / 2,8 s na 51. O texto das 156 telas comparadas é idêntico.
- **Exclusões de vários registros** ("Excluir todas as parcelas" de uma compra parcelada e "Desfazer importação"): até 6 ao mesmo tempo. Cada uma continua conferindo a versão; no primeiro erro de rede nenhuma nova começa, as que estavam em andamento terminam e o que saiu fica com Desfazer.
- Não feitas, com o motivo: montar só a aba visível do Mês (economiza ~7 ms por desenho e o PDF precisa das três partes); juntar os desenhos da abertura (são só 2); recarga só do que mudou ao voltar para o app (economiza alguns KB; um registro alterado sem mudar `atualizado` ficaria velho na tela); política de acesso do banco com `(select public.e_membro())` (ganho só com dezenas de milhares de linhas; é mudança no banco de produção).

## Produtos em Períodos (versão 53)

- **Peso escrito no começo do nome** ("2kg de mandioca", "1,5 kg carne", "500g presunto") é quanto foi comprado, não o tamanho de uma embalagem: com quantidade 1, ou repetindo o mesmo número ("2kg de mandioca" com 2 x R$ 7), conta uma vez — antes dava 4 kg a R$ 3,50. Com outra quantidade ("1kg de feijão", 3 pacotes) multiplica. Tamanho no fim ("ARROZ 5KG", "COCA 2L") continua sendo a embalagem.
- Digitar "2kg de mandioca, 2x7" grava 2 kg a R$ 7 o quilo, com o nome "mandioca". Vírgula ou ponto e vírgula no fim do nome sai ("Manteiga," → "Manteiga").
- **Mesmo produto sempre junto:** o nome do produto perde o peso e o "de" do começo ("2KG DE MANDIOCA" → Mandioca, não "De mandioca"); singular e plural juntos ("Paçocas" e "Paçoca"), também no mês a mês e no tamanho padrão de Ajustes; o nome mostrado é o mais usado entre as grafias e mantém os acentos.
- Lista de produtos ampliada: mandioca (aipim, macaxeira), tapioca, polvilho, cuscuz, aveia, granola, batata doce, cheiro-verde, couve-flor e as frutas e verduras mais comuns, água de coco (antes contava como água mineral).
- **Miúdos** (fígado, moela, coração, bucho, mocotó, rabada) à parte da carne: o preço do quilo é outro e puxava a média. **Carne já preparada** ("FRANGO NA CHAPA", "BIFE A PARMEGIANA", empanado, assado, espetinho, marmita) vai para Pratos prontos, não para a carne do mercado. Correções feitas à mão em "É o mesmo produto?" continuam valendo antes de qualquer regra.

## Correções da revisão fria das otimizações (versão 53)

Quatro agentes, cada um numa parte: otimizações (nota 8,5), código (8), telas no celular (7,5), funcionamento como um todo (8,5).

- Dinheiro e gravação:
  - **Fatura paga duas vezes:** ao salvar um pagamento novo, o app confere no banco os pagamentos daquela fatura que entraram depois de abrir o formulário (por exemplo, no outro celular). Se o novo passar do total, avisa antes; tocar em Salvar de novo confirma.
  - **Internet caiu na hora de salvar:** o código de cada registro novo fica preso ao que ele representa (as parcelas da compra, cada mês da conta fixa, o pagamento). Salvar de novo, mesmo depois de mudar o número de parcelas ou os meses, não duplica nem perde nada. Se a limpeza do que sobrou da tentativa anterior falhar, o formulário continua aberto com o aviso, e Salvar de novo termina.
  - **Exclusão sem resposta:** o app confere no banco o que foi de fato apagado. Só isso sai da tela e entra na contagem. O Desfazer devolve só o que não existe mais, sem sobrescrever o que o outro celular mudou, e não conta duas vezes o mesmo lançamento.
  - **Trocar o cartão de uma compra** para um cartão sem dia de fechamento: a "fatura do mês seguinte" só continua se o cartão de antes também não tinha fechamento.
  - **Detalhes do saldo:** linha própria para o saldo inicial de um local novo, para a conta do começo do mês fechar. Aviso quando um cartão das faturas não tem dia de vencimento, porque cada tela então supõe um mês.
- Buscar e Pergunte:
  - **Buscar em todos os meses:** conta fixa ainda não paga, prevista ou descontada em folha aparece na lista, mas fora dos totais.
  - **Pergunte:** o comércio de nome igual junta com os de nome parecido. Antes, "padaria" achava só "Padaria" e podia responder que não houve gasto. "UBER *TRIP" é Uber, porque marca antes do "*" não é prefixo de maquininha.
- Telas:
  - **Erro no formulário à vista:** a mensagem aparece logo abaixo do campo com problema, com o campo marcado em vermelho. Sem campo, a mensagem fica acima dos botões, e a rolagem não a deixa atrás da barra fixa.
  - **Botões de 44 px no celular:** setas e mês do topo, Ajustes, setas de Períodos e do ano, "×" das etiquetas, campos e seletores. O calendário cabe em 320 px.
  - **Tema escuro:** a borda dos campos ficou mais visível.
  - **320 px:** a linha de lançamento usa ícone menor, e um valor grande não esconde a descrição. O nome do local no topo volta a cortar em 2 linhas.
  - **Importar:** botão próprio para escolher o arquivo, com o nome do arquivo ao lado.
  - **Ajustes:** nome à vista nos campos de Orçamento e Regras automáticas.
  - **Leitor de tela:** a janela de escolher o mês diz o que é e o mês de cada botão.
- PDF:
  - Quadro fechado sai inteiro, com barras, legendas e gráficos no lugar.
  - O Pergunte só sai quando tem uma resposta.
  - "Precisa de atenção" pode passar de uma página para outra.
  - Um título não fica sozinho no pé da página.
- Mais rápido, com as mesmas telas:
  - Cada ícone é montado uma vez e copiado.
  - O teste de dízimo guarda o resultado.
  - As datas das faixas de Avisos são calculadas uma vez.


## Categorias do dia a dia (versão 54)

- **Padaria, restaurante e lanches separados:** "Padaria e lanches" e "Restaurante e delivery" viram três: **Padaria**, **Restaurante** e **iFood e lanches** (delivery e lanche na rua: iFood, Rappi, lanchonete, hamburgueria, pastelaria, cachorro-quente). Sorvete, açaí e doces têm categoria própria.
- **Os gastos já lançados são separados sozinhos** (sem botão), assim que o app abre com os ajustes e os lançamentos de todos os anos carregados: troca os nomes em todos os anos, com as regras automáticas e os limites. O gasto de iFood, lanchonete ou parecido (pela descrição ou pela loja da nota) vai para iFood e lanches; o resto fica em Padaria ou Restaurante. Um gasto mudado no outro celular ao mesmo tempo fica como lá. Se a internet cair no meio, o app tenta de novo sozinho e continua de onde parou; o outro celular vê que já foi feito e não repete.
- **20 categorias novas**, que entram na lista sozinhas (dá para tirar as que não usar em Ajustes):
  - Contas da casa: Internet e TV, Celular e telefone, Energia elétrica, Água e esgoto, Gás de cozinha, Aluguel e condomínio.
  - Serviços e família: Diarista e serviços domésticos, Transporte escolar, Mesada, Dentista, Terapia e psicólogo, Veterinário.
  - Carro e documentos: IPVA e licenciamento, Seguro do carro, Multas, Documentos e cartório.
  - Lazer do dia a dia: Sorveteria e doces, Bares e happy hour, Passeios e parques, Jogos e apps.
- **Sugestão automática:** a nota fiscal e o extrato importado reconhecem as empresas de luz, água, gás, internet e celular, Detran, cartório, dentista, psicólogo, veterinário, lojas de jogos, parques, bares, sorveterias e delivery. Sem a categoria na lista, vale a mais próxima (Gás de cozinha → Casa e manutenção; Veterinário → Pets).
- Ícone, grupo na lista e dica de descrição para cada categoria nova. Delivery e lanche não pedem os itens da compra; padaria continua pedindo.

## Correções da revisão fria da versão 54

Dois agentes, um no código (nota 6,5) e um no funcionamento e nas telas (7).

- **Categoria sugerida pela palavra que vem primeiro no nome.** O tipo da loja vem no começo ("Supermercado Rio Claro", "Lanchonete das Flores", "Padaria Ipiranga", "Auto Posto Feira de Santana"). Antes, uma palavra solta no meio decidia: Rio Claro virava Celular, Flores virava Jardim, Ipiranga virava Combustível. Vale na nota e no extrato importado, que agora dão a mesma resposta.
  - Operadoras com nome de palavra comum (Claro, Vivo, Tim, Oi, Sky, Net) só com o nome da empresa ("Claro S/A", "Sky Brasil") ou sozinhas. "Parque" só com aquático, de diversões ou zoológico, porque é nome de bairro e de shopping. "Aluguel de carros" não é aluguel da casa. "Terapia capilar" é beleza. "Multa" só de trânsito.
  - Itens: "combo" só de lanche, "prato" só prato feito ou executivo, pastel congelado é mercado.
  - Quando os itens da nota são de outro ramo que a loja, o app só sugere e não escolhe sozinho. Ração comprada na veterinária vai para Pets.
  - Extrato: a parte da maquininha sai antes ("MERCADO PAGO*PADARIA" é padaria). "UBER *EATS" é delivery. Igreja, dízimo e oferta vão para Dízimos e ofertas.
- **Separar:**
  - O que vai mudar fica anotado nos ajustes antes de mexer nos gastos. Assim a queda da internet não deixa gastos presos no nome antigo.
  - Não traz de volta categorias que a família já tinha tirado.
  - "iFood + padaria" conta como delivery.
- **Renomear categoria** também termina a troca se a internet cair no meio (quadro "Renomear categoria pela metade" em Ajustes).
- **Pergunte:** uma categoria ainda sem lançamentos não esconde o comércio de mesmo nome ("ifood"). "delivery", "luz" e "telefone" acham a categoria.
- **Importar extrato:**
  - "Pagar fatura" só vem marcado quando a linha fala de fatura ou cartão, ou não tem nome de loja e a fatura já fechou. Um gasto de R$ 80 no bar não quita mais a fatura aberta de R$ 80.
  - "Pagar juntas" só quando todas as contas do grupo têm o nome na linha.
  - Na lista de escolha, a opção aparece como "Fatura Nubank jan/27", que cabe no celular.
- **Avisos com Desfazer** depois de lançar ou editar gasto, entrada, transferência e pagamento de fatura. O aviso antigo sai quando um formulário abre.
- **Transferência** que deixa o local negativo avisa antes. Tocar em Salvar de novo confirma.
- **Ajustes:** botão "Tirar as que nunca usei". Ele mostra a lista antes e só tira as categorias que entraram sozinhas e nunca tiveram gasto, limite ou regra; tem Desfazer.
- **Telas:**
  - Título da tela inteiro em 320 px.
  - Botões pequenos e abas de período com 44 px no celular.
  - Nome comprido de uma palavra só ("Documentos") não passa da caixa.
  - "Gastos e contas por quem lançou", em vez de "Saídas", porque esse total não inclui o guardado.
- **Versões misturadas:** a página pede cada arquivo com a versão no endereço (app.js?v=54). Com internet lenta, o celular não junta mais um arquivo novo com outro guardado da versão anterior. O teste testes/versao.test.js confere se as versões batem.

## Separação automática e lanches reconhecidos (versão 55)

- **Sem o botão Separar:** a separação de Padaria, Restaurante e iFood e lanches acontece sozinha, uma vez, assim que o app abre com os ajustes e os lançamentos de todos os anos carregados. Se a internet cair no meio, tenta de novo sozinho (15 s, 30 s… até 5 min) e continua de onde parou. No outro celular, vê que já foi feito e não repete. Se já existir uma categoria com o nome novo ("Padaria" junto com "Padaria e lanches"), não mexe em nada e avisa uma vez o que fazer.
- Padaria, Restaurante e iFood e lanches nunca entram em "Tirar as que nunca usei".
- **Lanche reconhecido pelos gastos reais:** "Mc Donalds" com espaço, a empresa que opera o McDonald's na nota, cachorro-quente ("Dog da …", "Hot dog"), "Salgado do …", o "Top Açaí" cortado do extrato, combo de dog e as sobremesas do McDonald's. "Cafezinho" é padaria e "frango na chapa" é prato de restaurante. Ficam de fora pet shop ("Dogs e Cats", "Banho e Tosa Dog"), sobrenome ("Salgado"), pão na chapa (padaria) e espeto de madeira.

## Marcador com um toque (versão 56)

- No gasto, na entrada e na edição da conta fixa, embaixo do campo **Marcador** aparecem os marcadores que já existem e as viagens cadastradas (mesmo sem gasto ainda), do mais recente para o mais antigo. Um toque escolhe; tocar de novo no escolhido limpa. Aparecem os 8 mais recentes e "mais N" mostra o resto. Digitar continua valendo, e o nome digitado com outra grafia (sem acento, maiúscula, espaço a mais) usa a grafia que já existe.
- **Total em destaque:** no detalhe do marcador e da viagem, o total aparece no alto, grande, com quantos gastos e de quando. Na viagem com datas, mostra também quanto já foi pago antes de sair (passagem, hotel e seguro pagos meses antes). O gráfico "Gasto por dia" só aparece quando já há gasto nos dias da viagem.
- **Foco:** quando a tela é redesenhada em segundo plano (atualização do outro celular), o foco volta ao mesmo botão em vez de ir para o topo da página (leitor de tela). As linhas de Lançamentos voltam pelo próprio lançamento, mesmo que outro entre acima. Trocar de tela, de mês ou de período começa do topo, como antes. Campo de texto fica de fora, para não abrir o teclado sozinho.

### Correções da revisão fria da versão 56

Um agente (nota 8), sem erro grave:
- Ao editar um gasto com um marcador antigo, o botão dele aparece mesmo fora dos 8 mais recentes; "mais N" conta só os escondidos, e ao tocar nele o foco vai para o primeiro que apareceu.
- "Casa  nova" (espaço duplo) e "Casa nova" são o mesmo marcador, na lista, no total e nos botões.
- O botão da viagem usa a grafia da viagem.
- Reembolso antes da viagem não mostra "já antes de sair" negativo; total negativo aparece em vermelho.
- Enquanto os outros anos carregam, o destaque diz "Total até agora".
- Os botões do marcador têm estilo próprio (o nome antigo era o mesmo do menu "Ir para").

## Total do marcador onde ele é usado (versão 57)

- **Filtro de Lançamentos:** ao escolher um marcador em "Marcadores", o total dele aparece logo abaixo, em destaque (o mesmo bloco do detalhe), somando todos os meses, não só o mês aberto. Embaixo: quantos lançamentos e de quando; "neste mês" quando o mês aberto não é tudo (só com o marcador como único filtro); e "Ver o detalhe". O número é o mesmo do detalhe do marcador ou da viagem.
- **Buscar em todos os meses:** digitar o nome de um marcador mostra o total dele em destaque antes da soma da busca.

## Marcador sem poluição (versão 58)

- Com um marcador escolhido em Lançamentos, a tela fica só com ele: o seletor, o total em destaque, "Ver o detalhe", "Ver todos os lançamentos" e os lançamentos do marcador (data, categoria, forma e valor). Busca, tipos, "Filtrar gastos", os botões de lançar, "Lançar de novo", o resumo pequeno, o rodapé e a etiqueta do próprio marcador em cada linha saem. Tudo volta ao tocar em "Ver todos os lançamentos".
- Com o marcador escolhido, só ele filtra: uma busca ou um tipo escolhidos antes (e agora escondidos) não tiram lançamentos do marcador da lista.

## Telas de Saídas e de Entradas (versão 59)

- No Mês, tocar no card **Saídas** abre a tela Saídas: o total do mês em destaque e um card para cada lugar de onde saiu o dinheiro. São eles: **Todos**, **Cartão** (com cada cartão dentro), **Pix**, **Débito** de cada conta, o **vale** pelo nome do local (Caju), **Dinheiro** e **Guardado**. Tocar num card mostra só os lançamentos dele. A soma dos cards é o total (nada fica de fora nem conta duas vezes).
- Se houver **marcadores** com saídas no mês, eles aparecem embaixo, num grupo próprio (são as mesmas saídas, vistas por marcador; não somam de novo). Cada linha mostra a etiqueta do marcador, e "Ver o marcador completo" abre o detalhe. Os marcadores continuam em Lançamentos e no detalhe, como antes.
- Tocar em **Entradas** abre a tela Entradas: o total em destaque e um card por pessoa, com cada entrada (tipo, data, conta e valor) e o botão "+ Entrada".
- A tela de **Lançamentos** continua igual.

### Entrada agendada só soma no dia

- Uma entrada do mês de hoje com data depois de hoje fica **"a receber"** e só passa a somar no dia marcado. Vale para o card Entradas (que mostra "+ R$ X a receber"), "Resta para gastar", a divisão entre as pessoas, Períodos e o relatório do ano, como o saldo do topo já fazia. Mês passado e mês futuro continuam vistos inteiros. A entrada continua aparecendo nas listas.

### Correções da revisão fria da versão 59

- O vale (Caju) junta tudo o que saiu dele, mesmo lançado como Pix ou Débito. Formas como "Débito automático" contam como débito, e espaço sobrando na forma ("Pix ") não cria outro card.
- "‹ Mês" volta no histórico: o voltar do celular não reabre Saídas.
- Em Lançamentos, o resumo pequeno mostra as entradas que já entraram e, à parte, "(+ R$ X a receber)". O percentual de cada entrada continua como antes.
- Na semana, nada com data depois de hoje soma, em qualquer mês. O gráfico de evolução também deixa de fora a entrada a receber.
- A planilha do relatório do ano continua com todas as entradas, e a agendada vem com Situação "a receber". Os totais e quadros do relatório contam só o que já entrou.
- "Exportar PDF" aberto em Saídas ou Entradas imprime o resumo do mês, como em Lançamentos e Contas.
- O nome de cada marcador na tela Saídas é calculado uma vez por marcador, e não a cada linha.

## Cards de Saídas abrem numa janela (versão 60)

- Em Saídas, a tela fica só com os cards. Tocar num card (Todos, Cartão, Pix, Débito, Caju, Dinheiro, Guardado ou um marcador) abre uma janela com o total do card, a divisão por cartão ou por conta quando houver, e os lançamentos dele.
- A janela tem "‹ Voltar" no alto e "‹ Voltar aos cards" no fim. Os dois fecham a janela e voltam aos cards, com o foco no card que foi tocado. No card de marcador, "Ver o marcador completo ›" abre o detalhe de todos os meses.
- Tocar num lançamento abre o lançamento, como antes. Nada mudou nos valores nem em Lançamentos.

### Correções da revisão fria da versão 60

- A janela do card se atualiza sozinha quando um lançamento dela é criado, editado ou apagado, aqui ou no outro celular, sem perder a rolagem. Se o card fica vazio, ela avisa "Nenhuma saída aqui".
- O que se abre a partir da janela (um lançamento, a edição ou o marcador completo) volta para a janela ao fechar ou salvar, já com os dados novos. "‹ Voltar" continua voltando aos cards.
- Sair de Saídas com a janela aberta (o voltar do celular) fecha a janela junto.
- O card Todos tem só a borda de destaque, para não parecer escolhido. Tocar num card dá um retorno visual: ele encolhe um pouco.

## Partes do marcador (versão 61)

- Qualquer marcador pode ser separado em **partes**. Exemplos: "Natal" com Ceia, Presentes e Uber; "Férias" com Passagens, Hospedagem e Locação de veículo. A parte é uma etiqueta a mais, opcional, dentro do marcador: o lançamento continua no mês, na categoria, no saldo, nas faturas, em Saídas e no total do marcador exatamente como antes.
- **Lançar:** escolhido o marcador (em "Mais opções"), aparece o campo **"Parte do marcador"**, com as partes dele em botões de um toque. Uma parte nova digitada ali entra na lista do marcador. Trocar de marcador limpa a parte que não existe no novo. Vale para gasto, conta fixa e entrada (reembolso). No gasto lançado durante uma viagem cadastrada ("Faz parte da viagem"), o campo já mostra as partes da viagem. Numa compra parcelada, a parte (e o marcador) escolhida numa parcela vale para todas.
- **Ver:** no detalhe do marcador (e no resumo da viagem), o bloco **"Partes"** mostra um card por parte, com o total, quantos lançamentos tem e a % do marcador. Os ainda sem parte ficam listados abaixo dos cards (desde a versão 63), e cards + "Sem parte" dão o total do marcador. Tocar numa parte abre os lançamentos dela, com "‹ Voltar" para o marcador.
- **Lançar ali dentro:** no detalhe do marcador há "+ Lançar gasto neste marcador", e na janela de cada parte, "+ Lançar gasto em "Farmácia"". O formulário abre com o marcador e a parte já preenchidos (você escolhe a categoria: Farmácia, Mercado, Lanches…). Salvo ou cancelado, volta para onde estava.
- **Organizar partes:** pôr e tirar partes da lista. As sugestões vêm das categorias do próprio marcador e de algumas gerais, e há o "Modelo de viagem" de uma vez. Tirar da lista não muda os lançamentos.
- **Escolher a parte dos sem parte** (botão embaixo da lista "Sem parte", que só aparece quando há gasto sem parte): toca na parte, marca os lançamentos (os antigos, por exemplo) e aplica a todos.
- **Renomear** uma parte troca o nome na lista e em todos os lançamentos dela.
- Em Lançamentos, a etiqueta mostra "Natal · Ceia". Com o marcador escolhido no filtro, aparece só a parte. A busca também acha pela parte, e a planilha de lançamentos ganhou a coluna "Parte" (no fim).
- Renomear a viagem leva a lista de partes junto. "Excluir e tirar o marcador dos gastos" tira também a parte.

## Marcador organizado em partes (versão 62)

- Quando o marcador tem partes, o detalhe dele fica organizado só por elas. Cada lançamento aparece dentro da sua parte, e os ainda sem parte ficam listados logo abaixo dos cards (versão 63). Saem a lista geral repetida e as etiquetas e barras "Por categoria". No PDF da viagem, a lista completa continua.
- A tela fica com o total, o "+ Lançar gasto", os cards, a lista "Sem parte" (só quando há gasto sem parte, com o botão "Escolher a parte deste(s)") e "Organizar partes".
- Marcador sem partes continua como antes.
- Nada muda nos totais: o lançamento continua no mês, em Lançamentos, nas faturas e no saldo.

## Card do marcador e gastos sem parte (versão 63)

- Em Saídas, o card de um marcador que já tem partes vai direto para a tela do marcador, com as partes. O de marcador sem partes continua abrindo a lista do mês.
- Na tela do marcador ficam os cards das partes. Os gastos que ainda não estão em nenhuma parte aparecem listados logo abaixo deles ("Sem parte"), com o botão "Escolher a parte destes". É a única lista da tela.
- Aberta pelo card de Saídas, a tela avisa que o total soma todos os meses e mostra quanto foi no mês do card. Se as partes forem criadas a partir da janela do mês, ao fechar volta para os cards de Saídas.
- No PDF da viagem, as linhas da lista de lançamentos saem com título, valor e data (antes saíam vazias) e as parcelas aparecem com "3/10".

## Já pago e falta pagar no marcador (versão 64)

- Na tela do marcador (e no resumo da viagem), logo abaixo do total: **Já pago** (meses anteriores), **Neste mês** e **Falta pagar** (os próximos meses, "até set/27").
- Vale para compras parceladas ao longo do ano, como uma viagem paga aos poucos. Cada lançamento conta no mês em que aparece nas telas do mês e em Saídas: a parcela 3/10, por exemplo, no 3º mês da compra.
- Só aparece quando há lançamentos em meses diferentes do atual. Nenhum total muda.
- Conta de mês passado ainda não paga (Pix, boleto) fica em **Falta pagar**; no cartão ela já foi na fatura.
- **Parcelas no Pix ou boleto:** lance como conta fixa. A conta nova tem marcador e parte (em "Mais opções") e, escolhendo os meses (ex.: 10), todos já saem no marcador. Os meses seguintes ("Aplicar também aos próximos meses") e o "Copiar do mês anterior" também levam o marcador e a parte.
- Conta nova com marcador em mais de um mês vira parcelas de um pagamento: em Contas fixas cada mês mostra "3/10", "até set/27" (ou "último mês") e o nome do marcador, e o "Repete até" fica no último mês. Continua sendo um lançamento só: aparece em Contas fixas e no marcador, sem duplicar.

## Card do marcador em todos os meses e "Começa na parcela" (versão 65)

- **Saídas:** o card de um marcador aparece em todo mês que tiver lançamento dele, inclusive conta fixa ainda não paga. O que falta pagar aparece à parte ("a pagar R$ X") e não entra no total de Saídas, que continua sendo só o que já saiu. Ao pagar, o valor passa para as saídas do card.
- Na janela do card (marcador sem partes), as contas a pagar ficam numa lista "A pagar" abaixo das saídas. Aberta pelo card, a tela do marcador mostra quanto foi pago e quanto falta no mês.
- **Começa na parcela:** na conta fixa nova com marcador em vários meses, um campo opcional diz o número da primeira parcela. Ex.: a 1ª já foi paga de outro jeito; com "2" e 9 meses, os meses ficam 2/10 … 10/10.

## Correções da revisão (versão 66)

- **Já pago / Neste mês / Falta pagar** seguem o que de fato já saiu: conta paga (mesmo adiantada) vai para Já pago; no cartão, conta pela fatura (a de mês passado já saiu; a deste mês e as próximas, não); gasto com data futura fica a pagar. O que ficou atrasado aparece em Falta pagar ("R$ X atrasado"). Entrada com o marcador (reembolso) fica numa linha à parte.
- Aberta pelo card de Saídas, a nota do mês é recalculada a cada atualização (pagar a parcela muda na hora).
- **Copiar do mês anterior** não copia parcela de um pagamento (a série já nasce em todos os meses) e só leva o marcador de conta com fim ("Repete até"). Conta comum marcada num mês não espalha o marcador.
- **Aplicar também aos próximos meses** só leva o marcador e a parte quando eles mudam nessa edição.
- Tirar o marcador de uma parcela tira também o "3/10". "Começa na parcela" só vale com mais de um mês.
- **Viagem nova** começa sem datas (antes vinha com hoje e o "hoje" ficava esquecido). Viagem com mais de 31 dias mostra o aviso: as datas são da ida e da volta, não dos pagamentos. O botão dos gastos sem marcador mostra o período.
- No resumo da viagem, conta sem dia de vencimento entra no último dia do mês (não em "Sem data"); "já antes de sair" virou "antes de sair". A tela aberta durante o carregamento se atualiza sozinha.
- Período do marcador ("de … a …") no cartão usa o mês da compra.
- **Data futura só soma na data:** no mês de hoje, gasto, reserva ou conta paga com data depois de hoje (fora do cartão, que segue a fatura) fica "programado" e não entra nas Saídas do Mês, da tela Saídas nem de Períodos até chegar o dia, igual ao saldo do topo e às entradas "a receber". Aparece em Lançamentos com "programado para …" e, em Saídas, numa linha à parte. Em mês passado ou futuro o mês é visto inteiro.
- Conta paga em outro mês (adiantada ou atrasada) continua nas Saídas do mês dela e a linha mostra "paga em 26/12/2026".

## Correções e planejamento do marcador (versão 67)

**Correções da revisão**
- A regra "data futura só soma na data" vale em todas as telas: o resumo de Lançamentos mostra o programado à parte ("+ R$ X programado"); uso do débito, acerto entre as pessoas e Evolução por categoria não contam o que ainda não saiu. O "programado para …" aparece uma vez só.
- **Já pago** do marcador: conta paga com data depois de hoje fica em "Neste mês" ou "Falta pagar"; no cartão, o que ainda não foi pago cai no mês da fatura.
- A nota do mês, aberta pelo card de Saídas, diz "nas saídas" (a parcela no cartão de uma fatura futura ainda não foi paga).
- Conta em folha com marcador aparece no card de Saídas, numa linha "em folha" (já conta no total do marcador).
- O aviso de "Desfazer" (e os outros avisos) fica dentro da janela aberta: à vista e tocável, sem cobrir nada nem ficar escondido atrás dela.
- Texto comprido sem espaço (como "MERCADOLIVRE*MERCADOLIVRE") quebra dentro da janela, sem rolagem para o lado.
- Janela nova começa no topo; voltar de um lançamento para a janela do card mantém a posição. O "voltar" do celular fecha a tela do marcador junto.
- Ver um lançamento pela Busca, pelo Calendário, pela categoria ou pela fatura e fechar volta para a lista.
- O resumo e o PDF da viagem mostram o "3/10" das parcelas; a janela do card mostra também o "1/3" do cartão.
- "Começa na parcela" escondido (sem marcador) não vale mais. O app instalado procura versão nova ao voltar do segundo plano.

**Planejamento do marcador e da viagem**
- **Antes de a viagem começar**, a tela mostra primeiro o total, o Já pago / Falta pagar, o orçamento e as partes, com "faltam N dias". Custo por dia, gasto no destino e dia mais caro aparecem quando a viagem começar. A parcela de um pagamento (conta ou gasto com "3/10") fica à parte, em "Parcelas do pagamento", fora do "por dia".
- **Situação de cada parcela** nas listas: "paga em dd/mm", "a pagar", "atrasada" ou "programada para dd/mm". No detalhe da conta, "Parcela 3 de 10 · faltam 7 (R$ X)".
- **Contagem igual em todas as telas**: as parcelas de uma compra no cartão e a série de parcelas de uma conta contam como um lançamento.
- **Mês a mês**: quadro com quanto o marcador pesa em cada mês (pago, a pagar, atrasado); tocar num mês abre as Saídas dele. Embaixo do Falta pagar, "Nos próximos N meses: R$ X, ≈ R$ Y por mês".
- **Parcelas no Pix ou boleto**: no marcador (e em cada parte), "+ Parcelas no Pix ou boleto" abre a conta fixa já com o marcador e a parte. O campo "Quantas parcelas" faz os meses sozinho (um por mês, a partir do mês aberto; com "Começa na parcela"). Na edição de uma parcela, "Excluir esta e as próximas parcelas" tira de uma vez as que ainda não foram pagas, com Desfazer.
- **Orçamento (opcional)** do marcador e de cada parte: "R$ X de R$ Y planejados · cabem mais R$ Z", com barra, e no card da parte "de R$ Y previstos". Só compara: não muda nenhum valor. Vai na cópia de segurança e acompanha a renomeação da viagem e da parte.

**Ajustes da segunda revisão**
- O **mês a mês** fecha com os cards de Saídas de cada mês, também com compras e contas no cartão. Com locais cadastrados, a fatura paga já conta em "Já pago" (como em Contas); a fatura de mês passado sem pagamento fica como atrasada. Os valores não quebram no meio a 320 px e só o atrasado fica em vermelho; o PDF do marcador sai com o quadro.
- **Excluir esta e as próximas parcelas** só apaga a mesma série (mesmo nome, total de parcelas e último mês) e só os meses depois desta; duas séries com o mesmo nome contam separadas.
- A janela do card de Saídas volta na mesma rolagem e com o foco na linha tocada. Busca, categoria e as listas do marcador voltam no mesmo ponto; marcador sem partes e viagem sem partes voltam para a lista ao fechar o lançamento.
- O "voltar" do celular com um lançamento aberto não reabre a lista de trás por cima da outra tela.
- Busca, Calendário, categoria, fatura e cartão se refazem quando um dado muda (Desfazer ou outro aparelho).
- "Parcela N de T · faltam" conta as parcelas do cartão ainda não cobradas e as em folha de meses futuros. O resumo de Lançamentos mostra o programado com o sinal certo.
- "+ Parcelas no Pix ou boleto" começa no mês de hoje e o aviso mostra "N × valor = total"; "Quantas parcelas" parte do primeiro mês escolhido.
- Orçamento: partes usadas só nos lançamentos também têm campo; juntar duas partes soma os orçamentos; a barra anuncia a porcentagem real.
- A lista "Viagens e passeios" conta os lançamentos como em Marcadores e não mostra "por dia" antes de a viagem começar.
- No celular, com uma janela aberta, o aviso com Desfazer aparece no alto, sem cobrir os botões do rodapé.


## Melhorias de layout (versão 68)

Nenhuma função saiu; mudou onde as coisas ficam e como aparecem.

- **Lançamentos mais compacto:** "Filtrar gastos" e "Marcadores" na mesma linha (em tela de 320 px, em duas), linhas mais baixas e menos espaço entre os dias. O detalhe de cada lançamento continua com até duas linhas. Os botões "+ Gasto / + Entrada / + Reserva" saíram desta tela (o **+** do rodapé lança tudo); "Lançar de novo", a busca em todos os meses, Marcadores e Importar continuam.
- **Menu +:** com duas faturas ou mais a pagar, uma linha só ("Pagar fatura (N a pagar)") abre a escolha, com o valor de cada uma.
- **Categoria:** campo "Buscar categoria" no formulário (sem diferença de acento; um toque escolhe). Na lista completa, as categorias nunca usadas ficam juntas no fim, em "Ainda não usadas".
- **Formulário de gasto:** valor, categoria, forma de pagamento e local vêm primeiro; os itens da compra, logo depois.
- **Contas:** conta não paga tem o botão **Pagar** (igual às faturas e ao "Precisa de atenção"); o círculo verde fica para a conta já paga, e tocar nele desfaz. O nome da conta vencida fica na cor normal; o vermelho fica na etiqueta.
- **Mês:** os quadros "Para onde foi o dinheiro", "Contas: planejado e real", "Gastos por categoria" e "Metas" ficam juntos em "Mais análises".
- **Cores das etiquetas:** vermelho = vencido ou negativo; amarelo = atenção ou programado; verde = pago; azul = parcela e informação do lançamento; cinza = neutro ("Essencial" passou a cinza).
- **Ícones:** bebidas, feira, açougue, limpeza, ótica, padaria, sorveteria, construção, ferramentas, cama e mesa, joias, brinquedos e lazer ganharam ícone próprio.
- **Correção:** a etiqueta de parcela ("3/10") só aparece em compra parcelada; compra à vista não mostra mais "undefined/1".
- **Testes de tela:** o preparo (`testes/telas/comum.py`) voltou a entrar no modo de demonstração (o endereço do `config.js` passou a ter a versão). Vários testes antigos ainda descrevem telas de antes da versão 47 e precisam ser atualizados; `melhorias_v68.py` cobre o que mudou aqui.

## Correções da revisão fria da versão 68 (versão 69)

- Lançamentos: o detalhe voltou a ter até duas linhas (com uma só, o local e a pessoa ficavam cortados).
- Etiqueta de parcela: "undefined/1" também não aparece mais no detalhe do marcador nem em "Buscar em todos os meses".
- Contas, com teclado e leitor de tela: depois de pagar, o foco fica na mesma conta; a caixa escondida da conta não paga não recebe foco nem é anunciada (uma parada só, o botão Pagar).
- PDF do mês: os quadros de "Mais análises" voltam a sair com moldura e espaço entre eles.
- Exemplos de nomes nos comentários e neste arquivo trocados por nomes fictícios.

## Foto da nota: lê os itens do texto da foto (versão 70)

- Antes, "Foto da nota" só procurava o **QR code** na foto. Agora, além disso, lê o **texto** do cupom (produtos, quantidades, preços e total) e traz os itens. O botão fica ao lado de "Colar nota".
- A leitura é feita **no próprio aparelho** (`foto.js` + Tesseract em `vendor/tesseract`, baixados só na primeira foto, cerca de 4,5 MB). A foto não é enviada a lugar nenhum nem guardada. Do texto lido ficam só os itens, a loja, o CNPJ da loja, a data e o total; o CPF do consumidor não fica.
- Texto de foto vem com letras trocadas. `Nota.lerNotaFoto` confere cada linha (quantidade x preço = valor do item) e a soma com o TOTAL: número lido errado é consertado quando só um conserto fecha a conta; a foto é lida de até três jeitos e o melhor de cada leitura é aproveitado. Quando a soma fecha com o total, a tela diz isso; quando não fecha, avisa e marca os itens para conferir.
- Serve para nota em contingência (que a Fazenda ainda não mostra) e para nota sem QR code na foto. Com QR code na foto, as duas coisas acontecem: o resultado do QR e os itens do texto.
- Com itens já na lista, pergunta antes de trocar. No modo "só a nota", guarda a nota e o valor, sem os itens.
- Limites: letra muito apagada, nota amassada ou foto tremida podem não ler; nota comprida pode precisar de mais de uma foto (hoje cada foto troca a lista). Sempre dê uma olhada nos itens antes de salvar.
- Testes: `testes/nota.test.js` (regras de conserto, com texto fictício) e `testes/telas/foto_da_nota.py` (foto fictícia em `testes/telas/fotos`, com servidor local).

## Foto da nota: código ilegível fora do nome (versão 71)

- Quando o código do produto é lido com letras no lugar dos zeros, ele não entra mais no nome do item ("ARROZ TIPO 1 5KG", não "000P0POOPNO1234 ARROZ TIPO 1 5KG"). Achado no teste feito no site publicado.

## Dois visuais novos e layout mais enxuto (versão 72)

Nenhuma função foi retirada: o que mudou foi onde cada coisa aparece.

- **Aparência**: além das cinco cores (Azul, Verde, Roxo, Grafite, Vinho), dois visuais: **Grafite claro** (quadro do saldo branco com faixa grafite; verde-petróleo só em botões e links) e **Azul profundo** (quadro do saldo azul-marinho, saldo no centro). Os dois valem nos temas claro e escuro.
- **Ajustes em seções**: a tela abre numa lista (Dinheiro, Lançamentos, Planejamento, Aparelho e dados) e cada linha leva aos mesmos quadros de antes. "Ver todos os ajustes numa página só" mostra tudo junto, como era.
- **Explicações**: texto comprido dentro de um quadro mostra duas linhas e "saiba mais". No PDF sai inteiro.
- **Categoria no gasto**: os quatro botões e **Outra…**, que abre a lista completa com a busca. Escolhida uma categoria de fora, o botão passa a mostrar o nome dela.
- **Lançamentos**: uma lista só, com o dia como divisor. Entrada cujo nome já começa com o tipo ("Salário Bruno") não repete o tipo.
- **Cartões no Mês**: o nome do cartão aparece uma vez, com a fatura fechada e a aberta embaixo.
- **Períodos**: todas as abas à vista (quebram em duas linhas em vez de rolar para o lado).
- **Menu +**: Gasto, Entrada e Conta fixa em destaque; as outras opções continuam logo abaixo.
- **Forma de pagamento**: em botões (até seis opções), como "De onde saiu o dinheiro".

Teste de tela: `testes/telas/melhorias_v72.py`. Os testes antigos pedem a página inteira de Ajustes (`S.ajSec='tudo'` em `comum.py`).

## Correções da revisão fria da versão 72 (versão 73)

**Foto da nota**
- Nota com desconto: o valor do gasto é o **valor a pagar** (antes ficava o total antes do desconto); a tela diz que a soma dos itens fecha com o total antes do desconto e mostra o valor pago.
- Sem a linha do total, pago em dinheiro: o valor é o entregue menos o **troco**.
- A data lida na foto só é usada se for de hoje até 60 dias atrás; fora disso (ano ou dia lido errado), não muda a data do gasto e avisa. Nota colada nunca põe data depois de hoje.
- Preço com três casas que fecha a conta com quantidade fracionada (combustível) não é mais marcado para conferir.
- "Cancelar leitura" enquanto lê; leitura travada é interrompida com aviso (e a próxima foto funciona); fechar o formulário para a leitura; o leitor solta a memória depois de um tempo sem uso; o preparo da foto não trava a tela.
- No modo "só a nota", um botão "Foto da nota" só.

**Telas**
- Lançamentos a 320 px: o filtro "Marcadores" com nome comprido cabe na tela (antes a página rolava para o lado).
- Grafite claro no tema escuro: o aviso "fora dos saldos" ficou legível.
- "Outra…" com nome de categoria comprido usa a mesma letra menor dos outros botões; escolher na lista mantém o foco no formulário.
- Desmarcar uma conta no círculo verde mantém o foco nela.
- Ajustes: o "voltar" do celular dentro de uma seção volta para a lista; voltar põe o foco na linha de onde veio; tocar em outra seção vale mesmo com um campo em foco; contorno de foco das linhas inteiro. "Definir meu nome" abre direto "Seu nome e sua conta".
- "saiba mais" aberto continua aberto quando a tela se redesenha; "saiba mais" e os títulos de "Mais análises" com área de toque maior.
- Cartões no Mês: o leitor de tela diz de qual cartão é cada fatura.

## Tela inicial mais compacta, como nos desenhos (versão 74)

Nenhuma função foi retirada; só a altura e a disposição mudaram.

- **Contas do saldo**: com três locais ou mais, três por linha. Para o número caber inteiro, o "R$" não aparece nessas caixas (continua no texto para o leitor de tela).
- **Precisa de atenção**: o nome numa linha; a situação e o valor na linha de baixo; o botão Pagar à direita. A 320 px, situação comprida ainda quebra em duas linhas.
- **Cartões no Mês**: cada fatura numa linha (situação, mês, vencimento da fechada quando o dia está nos Ajustes, lançamentos, valor e a seta). "fatura de" não aparece, mas continua no texto.

- **Saldo**: "por dia" fica logo abaixo de "Ainda a pagar"; "Detalhes" subiu para o canto do quadro.
- **Azul profundo**: Entradas e Saídas aparecem logo abaixo do saldo, antes de "Precisa de atenção". Nas outras cores a ordem não mudou.
- **Lançamentos**: nome e detalhe numa linha cada (o detalhe inteiro aparece ao tocar no lançamento; antes eram duas linhas de detalhe). "Lançar de novo" passou para o fim da lista; os mesmos atalhos estão em "Repetir", no alto do formulário de gasto.
- **Forma de pagamento**: com cinco opções, uma linha só a partir de 380 px de largura (cada botão do tamanho do nome); se os nomes não couberem, quebra.

Teste de tela: `testes/telas/melhorias_v74.py`. `melhorias_v72.py` passou a entrar em Ajustes pelo endereço (`#ajustes`), porque desde a 73 o voltar da seção usa o histórico.

## Períodos: aba Compras (versão 75)

Nenhuma função foi retirada; os mesmos quadros mudaram de lugar e de forma.

- **Aba "Compras"** (antes "Produtos", a última): agora é a segunda aba e junta **Gasto por produto**, **Gasto por comércio** (antes na aba Categorias) e **Preço entre mercados**, já abertos. A chave interna continua `produtos`.
- **Produto em cartão**: quantidade na medida do produto (un, kg ou L), embalagens (as cartelas, os pacotes), preço médio por unidade/quilo/litro, média por embalagem, gasto total, número de compras e onde saiu mais barato. Tocar continua abrindo o mês a mês e o consumo médio.
- **Busca e ordem**: buscar pelo nome ("ovos") e ordenar por gasto, quantidade, mais comprados, preço médio ou nome.
- **Período próprio**: "3 meses", "6 meses" e "12 meses" (os últimos N meses até o mês da tela) valem só para a aba Compras; as outras abas continuam no período do alto.
- **Preço entre mercados** em cartões (antes uma tabela que cortava no celular): o mais barato marcado e a diferença em reais e em %.
- **Lançamentos**: o nome do lançamento voltou a quebrar em até duas linhas (na 74 tinha ficado numa só, cortando nomes compridos); o detalhe continua numa linha.

Teste de tela: `testes/telas/compras_v75.py` (ovos em cartelas, carne por quilo e leite por litro, com as contas feitas à mão nos comentários).

## Correções da revisão fria da aba Compras (versão 76)

Nenhuma função foi retirada.

- **Média por embalagem**: usa só o que veio em embalagem de tamanho conhecido. Carne moída 500 g por R$ 20 e mais 1,2 kg a granel dava "média por embalagem R$ 80,00"; agora dá R$ 20,00.
- **Compras do produto**: contam compras, não linhas da nota (o mesmo item passado duas vezes no caixa é uma compra só). Vale para o cartão, a ordem "Mais comprados" e o mês a mês.
- **Embalagens de 1 kg ou 1 L** (feijão 1 kg × 3, leite 1 L × 12) passam a mostrar as embalagens e a média por embalagem.
- **A aba Compras não some** em mês ou semana sem gastos: é nela que se escolhe olhar 3, 6 ou 12 meses.
- **Semana**: o primeiro botão diz "Esta semana" só na semana de hoje (nas outras, "Semana de dd/mm"), e 3/6/12 meses terminam no mês da semana mostrada.
- **Textos**: "nos últimos 3 meses" e "na semana de…" (antes "em os últimos", "em Semana de").
- **Celular**: a lista de ordem com letra de 16 px (o iPhone ampliava a tela ao tocar); "Ver todos" leva o foco ao primeiro produto que apareceu.
- **PDF**: os botões de período não saem mais; a nota do período maior, quando escolhido, continua.

## Item pesado vindo como unidade (versão 77)

- Nota que traz um item de balança marcado como unidade com quantidade quebrada ("QUEIJO MUSSARELA 0,352 UN") passa a contar 0,352 kg, e não 0,352 embalagem. Antes, com o hábito de pacote de 500 g, aparecia "Embalagens 0,352" e uma média por embalagem sem sentido.
- A medida vem do tamanho escrito no nome ou do tamanho padrão de Ajustes; sem eles, quilo, como já acontecia com o item digitado. Produto que costuma vir em litro (combustível, leite a granel) fica em litro.
- Esse peso deduzido não muda o hábito do produto. Quantidade inteira continua como antes.

## Aviso de peso presumido (versão 78)

- O cartão do produto mostra "peso presumido em N compras" quando o peso saiu da quantidade quebrada de um item que a nota marcou como unidade, do mesmo jeito que já mostra "tamanho presumido". A nota de rodapé dos produtos explica o caso.
- Vale para todas as compras, também as lançadas antes: o app guarda os itens como vieram da nota e refaz a conta ao abrir a tela.
- Correção: o peso deduzido de um item com tamanho no nome ("QUEIJO MUSSARELA 500G" 0,352 UN) também deixou de mudar o hábito do produto, como já valia sem o tamanho.


## QR code: a câmera abre no mesmo toque (versão 79)

- **"Ler QR code"** (gasto com itens) e **"📷 Ler a nota fiscal"** (gasto sem itens) já abrem a câmera. Antes abriam uma área com o botão "Câmera", que precisava de um segundo toque.
- Fechada a câmera, a área continua com **"Abrir a câmera de novo"** (era "Câmera") e, no modo só a nota, com a "Foto da nota".
- Se a câmera não puder abrir (permissão negada, câmera ocupada, navegador sem câmera), o aviso aparece nessa área e aponta a "Foto da nota", como antes.
- Na primeira vez, o iPhone ainda pergunta se o site pode usar a câmera: essa pergunta é do aparelho e o app não consegue pular.

Teste de tela: `testes/telas/camera_direta_v79.py` (câmera falsa, para rodar sem aparelho).

## Botões da nota fiscal e caixa de colar (versão 80)

- **A câmera só abre em "Ler QR code".** "Ler a nota fiscal" (gasto sem itens) voltou a só mostrar os três jeitos de ler a nota; na 79 ela abria a câmera sozinha, e isso estava errado.
- **Três jeitos de ler a nota, iguais**: Ler QR code, Foto da nota e Colar nota, nessa ordem, mesma largura, cada um com seu ícone.
- **Gasto sem itens**: "Ler a nota fiscal" e "Detalhar os itens desta compra" têm a mesma aparência (antes um era botão e o outro um link) e ficam lado a lado.
- **Caixa de colar a nota**: título e ✕ para fechar; botão grande "Colar o texto copiado"; o campo diz quantas linhas chegaram e ganha "Limpar"; o passo a passo de como copiar na página da Fazenda fica recolhido embaixo.

Teste de tela: `testes/telas/camera_direta_v79.py` (atualizado para a regra nova).

## Sem o botão "Abrir a câmera de novo" (versão 81)

- O botão "Abrir a câmera de novo" saiu: "Ler QR code" já abre a câmera, e é nele que se toca para tentar outra vez (depois de fechar a câmera ou quando ela não pôde abrir).
- Fechada a câmera, o foco volta para o "Ler QR code".
- Tentar a câmera de novo depois de uma falha tira o aviso antigo e mostra "Abrindo a câmera…" enquanto o aparelho pergunta a permissão.
- O cartão "Nota reconhecida" acompanha a nota guardada: tentar a câmera de novo (negada, fechada sem ler ou apontada para um QR que não é de nota) mostra o aviso ao lado dele, sem apagá-lo. Sai quando outra nota é reconhecida, em "Tirar a nota" e em "Limpar itens" (que também tiram a nota).
- Fechar a câmera sem ler nada não deixa moldura vazia embaixo dos botões: a área do QR só fica à vista com algo dentro (nota reconhecida, aviso ou "Abrindo a câmera…").
- Dois toques seguidos em "Ler QR code": a resposta do primeiro pedido de permissão não apaga o "Abrindo a câmera…" do segundo.

Correções da revisão fria da versão 80:

- **Caixa de colar**: o contador de linhas, o "Limpar" e o botão grande "Colar o texto copiado" acompanham o texto da caixa também quando é o app que põe ou tira o texto (antes, "Colar outra nota" podia abrir a caixa vazia dizendo "4 linhas coladas"). Linha em branco ou só com espaços não conta.
- **Foco**: o ✕ e o "Cancelar" da caixa de colar devolvem o foco ao "Colar nota".
- **320 px**: os três botões da nota com letra menor e o texto quebrando em duas linhas ("Colar outra nota" passava da borda do botão).
- **Toque de 44 px** no ✕ e no "Como copiar a nota na página da Fazenda".
- **Concordância**: com 1 item na lista, "Isso troca o item que já está na lista" (antes, "os 1 item").
- **Código sem uso** retirado: o "Parar câmera" (nunca aparecia) e o "Foto da nota" da área do QR no modo só leitura (a área nem entra na tela nesse modo).

## Compra a compra e carnes por tipo (versão 82)

- **Cada compra do produto**: tocar no cartão do produto em Períodos (aba Compras) abre a janela dele no mesmo período do cartão ("Este período"; as compras listadas são as que o cartão conta). Lá aparece **Compra a compra**: data, loja, quantidade, valor pago e o preço do kg (ou do litro, ou da unidade) em cada compra, da mais recente para a mais antiga. As 30 primeiras e "Ver todas". As outras janelas (15 dias, 30 dias, 2 meses, 6 meses, 1 ano, Tudo) continuam.
- **Resumo do produto**: além de comprado, gasto, preço médio e compras, mostra o menor e o maior preço pago (quando, onde e qual item) e a última compra.
- **Por item**: quando o produto junta itens diferentes (a carne bovina junta chambaril, patinho, alcatra…), um quadro com o total de cada item (quantidade, valor gasto, preço médio do kg e em quantas compras), e cada compra mostra qual item foi. Dois cortes na mesma nota ficam em linhas separadas, cada um com o seu preço do kg.
- **Carnes por tipo**: Carne bovina, Carne suína, Frangos e aves, Peixes, Frutos do mar, Miúdos bovinos, Miúdos de frango e Cordeiro e cabrito. A lista de cortes cresceu (chambaril, ossobuco, capa de filé, chã de dentro e de fora, carne de sol, charque, panceta, galinha, peru, codorna, lula, polvo, mexilhão e outros). Miúdos se separam pelo animal escrito no nome; coração sem animal é de frango, e fígado, língua, bucho, rabada e mocotó sem animal são bovinos. Pé, orelha e rabo de porco ficam na carne suína.
- Não são carne crua e ficam no produto deles: peito de peru fatiado (frios), linguiça, bacon, salsicha, hambúrguer, sardinha e atum (de lata), carne já preparada (prato pronto).
- Vale para as notas antigas também (o produto é calculado na hora). Correções antigas que diziam "Frango", "Peixe", "Camarão" ou "Miúdos" passam para os grupos novos.
- **Vale para qualquer produto** (limpeza, hortifrúti, padaria, bebidas, higiene). A lista de produtos cresceu para juntar o mesmo produto escrito de jeitos diferentes: na limpeza, saco de lixo, álcool, limpador multiuso, limpador sanitário, limpa-vidros, lustra-móveis, palha de aço, tira-manchas, alvejante, inseticida, odorizador, luva e pano de limpeza; no hortifrúti, mandioquinha, alho-poró, berinjela, acelga, agrião, hortelã, manjericão, rabanete, salsão, cogumelo, pimenta, kiwi, pêssego, ameixa e caqui; e sorvete. O que não está na lista continua como produto com o próprio nome da nota.
- **Capacidade não é conteúdo**: "SACO P/ LIXO 50L C/30" são 30 sacos (antes contava 1.500 litros); balde, pote, garrafa térmica, copo e marmita descartáveis e outros utensílios contam por unidade (o preço é por unidade, não por litro). Só quando o nome começa pelo utensílio: "SORVETE POTE 1,5L", "ARROZ SACO 5KG" e "SACO DE GELO 5KG" continuam medidos pelo conteúdo. Marmita descartável deixou de entrar em pratos prontos.
- **Comparação de preço pelo mesmo item**: nos grupos de cortes (carnes, frutos do mar, miúdos), o "Preço entre mercados" aparece por corte ("Carne bovina · Picanha"), e o aviso de preço ao lançar compara picanha com picanha, não com o acém. O menor e o maior preço (no cartão e na janela) são os da tabela (duas linhas iguais na nota somam) e dizem qual item foi.
- **Nomes que não são o produto do meio do nome**: "sem açúcar", "zero álcool", "sem sal" e "zero lactose" saem antes de procurar o produto (a cerveja zero álcool não é álcool). Produtos com sabor no nome ficam no produto deles (gelatina, chá, geleia, bala e chiclete, salgadinho, molho de pimenta, cobertura e casquinha). Frios de peru (peito fatiado, salame, mortadela, tender), banha, torresmo, bolinho de bacalhau e bananinha (o doce) não entram nas carnes; sardinha fresca vai para peixes; rim vai para miúdos.
- **Sabor e cheiro no nome não viram a fruta ou a erva**: hortelã, pêssego, ameixa, kiwi, pimenta, cogumelo e os outros novos do hortifrúti só contam quando o nome começa por eles ("PESSEGO KG", não "REFRESCO PESSEGO" nem "CR DENT HORTELA"). Pimenta-do-reino, ameixa seca, pêssego em calda e cogumelo em conserva ficam no nome deles (preço diferente do fresco). "COLHER DE CHA", "PALITO DE SORVETE" e "JARRA SUCO" são o utensílio.
- **Comida em saco, pote ou copo fica com o peso** ("SACO LIMAO 1KG", "POTE NUTELLA 350G"): conta por unidade só o utensílio vazio com tamanho em litros, os descartáveis e o saco de lixo (também "30 LITROS 30 SACOS").
- Marmitex é refeição (prato pronto); "MARMITEX N8 C/100" e "MARMITA DE ALUMINIO" são embalagem. Empada, torta, coxinha, pastel, strogonoff, yakisoba e outros pratos com o nome da carne vão para pratos prontos; carne salgada crua ("PE SUINO SALGADO") continua carne. Lombo de atum é peixe; bife de fígado é miúdo.
- Na janela do produto: "Este período" mostra o consumo médio (os dias do período); "Ver todas" abre só a lista daquele bloco; o aviso do período é anunciado pelo leitor de tela a cada troca. "Preço entre mercados" conta produtos (os cortes de um produto contam um).
- O tamanho padrão salvo em Ajustes com o nome antigo ("Frango", "Peixe", "Camarão", "Miúdos") continua valendo. Os nomes dos itens aparecem com acento nas palavras mais comuns ("Acém", "Coxão mole", "Músculo").

## Aba Compras por seção e milho separado (versão 83)

- **Seções**: os produtos aparecem agrupados (Carnes e peixes, Frios, laticínios e ovos, Hortifrúti, Padaria, Mercearia, Doces e lanches, Bebidas, Pratos prontos, Limpeza e descartáveis, Higiene, Pet), a de maior gasto primeiro e Outros (o que o app não reconhece) no fim. Os botões de seção filtram a lista.
- **Categoria do gasto**: com compras de categorias diferentes (Mercado, Farmácia, Vestuário…), um filtro mostra só uma delas; o calçado não fica no meio da comida.
- **Comparação com o período anterior** do mesmo tamanho (semana, mês, trimestre): cada seção mostra quanto gastou a mais (▲) ou a menos (▼), e cada produto que já tinha sido comprado mostra o valor de antes.
- **De quando a quando**: "18 compras com itens, de 21/12 a 27/12/2026". Quando a primeira nota com itens é de dentro do período, um aviso explica por que semana, mês e trimestre podem mostrar as mesmas compras.
- **Compras sem itens**: quanto do gasto de mercado, padaria e farmácia tem itens (por exemplo, 76%) e a lista das compras sem itens, cada uma com "Adicionar itens".
- **Milho**: milho verde (espiga, bandeja), milho em conserva (lata, sachê, gramas no nome), milho de pipoca, canjica, farinha de milho, amido e creme de milho são produtos separados. Um produto comprado em medidas diferentes (unidade e quilo) não empresta tamanho ao item sem tamanho; e quando o mesmo produto tem dois cartões, o título diz a medida ("por quilo", "por unidade").
- Correções da revisão da versão 82: "PICANHA BOV KG" e "PICANHA BOVINA KG" são o mesmo item (abreviações e marcas comuns saem do nome do item); carne "para" um prato ("PATINHO P/ STROGONOFF") continua carne; marmita de restaurante ("MARMITA 500G", "MARMITEX 2 CARNES") é prato pronto e a embalagem é a que diz quantas vêm ou a capacidade; miúdos preparados são prato pronto e "FRANGO MOELA" é miúdo; canja, patê, olho de boi (peixe), tesoura e saco multiuso, bolo com cobertura, álcool combustível e o Keep Cooler (bebida) no produto certo. O reconhecimento de cada nome fica guardado, e a janela do produto abre mais rápido com muitas notas.
- Revisão antes de publicar: frango inteiro "com miúdos" continua frango e "alcatra coração" continua carne (miúdo só quando vem logo depois do animal, como "FRANGO MOELA"); a lista mostra os 40 primeiros pela ordem escolhida (o maior gasto não fica escondido), agrupados por seção; mês ou semana em andamento compara com o anterior até o mesmo dia ("Mês anterior (até 05/11)"), e sem notas com itens desde o começo do anterior a comparação não aparece (o app avisa); compra parcelada sem itens aparece uma vez ("3 parcelas no período"); um produto comprado uma vez em outra medida continua usando a medida da maioria (3 de cada 4 compras); canjica e canjiquinha, cereal matinal e barra de cereal, patê de gato e cachorro (ração), "LIMP MULTIUSO", cooler térmico e o nome do item (hortelã e orgânico ficam no nome) acertados; ▲ e ▼ vêm com "a mais" e "a menos"; com filtro de categoria, o texto diz "Mostrando só …".
- Segunda revisão: "carne de sopa" e "frango sopa" continuam carne; "BOVINO CORAÇÃO DA ALCATRA" continua carne; limpador "multiuso" de qualquer marca volta a ser limpador (tesoura, saco, faca, papel e outras coisas "multiuso" ficam com o próprio nome); marmitex com número de embalagem ("N8") ou alumínio é embalagem, e marmita "1 UN" é a do restaurante; barrinha de cereal, amido de mandioca (polvilho), patê de gato, milho congelado (com o verde), milho para galinha (ração), bolo e broa de milho e curau acertados; correção antiga "Milho" e tamanho padrão do "Milho" valem nos produtos novos; botões de seção e de categoria numa linha que rola de lado (a lista começa logo); total do período comparado com o anterior; corte do período em andamento pelo calendário; com filtro de categoria, a primeira nota é a dessa categoria; um aviso só quando a primeira nota tira a comparação; "igual à semana anterior"; a lista de compras sem itens continua aberta depois de salvar e o foco vai para a compra seguinte; parcela única diz "parcela 2 de 3"; compra com data futura fica fora; cartão com a medida no título abre a janela no bloco dessa medida; com busca, o cabeçalho da seção mostra só o encontrado; no PDF, aviso quando a lista está cortada em 40.
- Revisão do app inteiro (defeitos antigos): conta paga com data futura e reserva com data futura aparecem como "Programada: só sai do saldo em …" na janela; a meta conta a reserva só na data dela (antes aparece como "Programado"); no "Precisa de atenção", o aviso da fatura vencida quebra linha e não fica por baixo do botão Pagar; a borda entre os itens da compra segue a cor do tema escuro; trocar a forma de uma parcela de compra parcelada para débito é recusado, com explicação (as outras parcelas ficavam em meses de fatura sem cartão).

## Total da seção em destaque (versão 84)

- Na aba Compras de Períodos, o total de cada seção ("Carnes e peixes R$ 172,95") fica num selo em destaque, com a cor do tema, borda e relevo, em vez do cinza. A comparação com o período anterior e o "N de M produtos à vista" ficam na linha de baixo. No PDF, o selo sai só com a borda.

## Selo em destaque em mais valores (versão 85)

- O mesmo selo do total das seções (cor do tema, borda e relevo) agora marca o total de "Gastos por categoria" (no Início e em Períodos), o total de "Gasto por produto" e o valor de cada categoria nas listas. A porcentagem e o limite continuam ao lado, em texto normal.

## Quadro do saldo mais limpo e Resumo que bate com "Saídas" (versão 86)

- **Quadro do saldo**: as frases corridas ("Ainda a pagar: … em contas e faturas", "A receber: … (entra no saldo na data)") viraram quadrinhos lado a lado, cada um com o nome em cima, o valor no meio e a explicação embaixo: **A pagar**, **A receber** e **Vai sair** (os dois últimos só quando há algo programado). "Por dia" continua logo abaixo e "Detalhes" no canto. No PDF sai em texto, como antes.
- **Contas do saldo**: o valor de cada conta fica na mesma linha, mesmo quando um nome quebra em duas.
- **Resumo dos Avisos**: a primeira frase usa o mesmo total do quadro "Saídas" (gastos + contas pagas + o que foi guardado em reservas), com as partes entre parênteses. Antes falava só dos gastos e tirava as contas depois, e parecia que os números não batiam.
- **Saldo x sobra do mês**: no mês em andamento, quando o saldo das contas é diferente da sobra do mês, a frase explica: o saldo também conta o que veio dos meses anteriores, e compra no crédito só sai da conta quando a fatura é paga.

## Nova experiência, etapa 1: base visual e lançar em poucos toques (versão 87)

Nenhuma função foi retirada. Primeira das cinco etapas do desenho aprovado (base visual e lançar; depois tela inicial, listas com deslizar, navegação e Análises).

- **O + abre no valor**: valor grande, teclado próprio (o teclado do celular não sobe), categoria em botões e Salvar. Módulo `lancar.js`, que monta essa tela por cima do formulário de sempre: os campos, as regras e o Salvar são os mesmos do `app.js`.
- **Gasto, Entrada, Conta e "…"** no alto da folha. O "…" abre o menu com todas as outras opções (reserva, transferir, pagar fatura, calendário, viagem, marcadores, importar, buscar). Trocar de tipo leva o valor; com descrição ou itens já digitados, avisa e não troca.
- **Mais detalhes**: quando (Hoje, Ontem, Outro dia), de onde saiu (contas em cartões com o saldo), forma, cartão, parcelas e pessoa em botões; itens, nota, descrição e "Mais opções" logo abaixo. Um erro num campo dos detalhes abre os detalhes nele.
- **Categoria sugerida pelo histórico**: `Lancar.sugerir` (últimos 180 dias; valor parecido, recência, pessoa e dia da semana; com menos de 5 gastos não sugere). Para de sugerir quando a pessoa escolhe, ou quando uma regra ou a nota decide.
- **Puxar a folha para baixo** acompanha o dedo; nos detalhes volta para o valor, no valor fecha.
- **Jeito de lançar** em Ajustes > Aparência: Rápido (padrão) ou Completo (o + abre o menu e o formulário vem inteiro, como antes). Vale por aparelho. Editar um lançamento abre sempre o formulário inteiro.
- **Base visual**: fonte Inter, sombra leve no lugar das bordas (no escuro, a borda continua), ícone redondo com a cor de cada categoria igual em todas as telas (`TONS` no `app.js`; sem vermelho, que é de avisos), número do saldo com "R$" e centavos menores, aba ativa em destaque.

Testes: `testes/lancar.test.js` e `testes/telas/lancar_v87.py`. Os testes de tela antigos usam o jeito Completo (`comum.py`).

## Endereço de teste

`…/financas-da-casa/teste/` abre uma cópia do app só com dados inventados, para experimentar no celular uma versão que ainda não foi publicada.
Ela não tem Supabase nem service worker, e guarda as preferências do aparelho separadas das do app (prefixo `teste.`). O que se lança ali some ao reabrir.

A pasta `teste/` é gerada: não edite os arquivos dela. Para refazer: `python3 testes/gerar_teste.py`.
Enquanto a remodelação não termina, `teste/` pode estar em uma versão mais nova que a raiz.

## Versão 88: tela inicial em painel e leitor de QR code novo

- `inicio.js`: sobra do mês embaixo do saldo, anel do mês (contra a meta de gastos ou, sem meta, contra as entradas), dica com o alerta mais importante e o botão de ocultar valores (preferência só do aparelho, `fin.oculto`; o PDF sai com os valores).
- "Próximos a vencer" em cartões que correm de lado; "Ver todos" abre a lista inteira. Chama "Precisa de atenção" quando há item que não é de pagar.
- A inicial do nome abre os Ajustes; a lupa abre a busca em todos os meses.
- `leitorqr.js` + `vendor/zxing`: leitor de QR code mais forte, com o jsQR de reserva. No iPhone escolhe a lente que foca de perto e começa em 2x; botões de zoom e de luz quando a câmera tem.
- Mês sem nenhum lançamento dava erro no visual Azul profundo: corrigido.
- `deslizar.js`: deslizar uma linha para a esquerda (Lançamentos, Contas e Entradas) mostra Repetir ou Pagar, Editar e Excluir; no computador, botão direito ou a seta para a esquerda. Excluir usa o mesmo Desfazer dos formulários. Nessas linhas e nos cartões que correm de lado, o gesto não troca o mês; no resto da tela continua trocando.
- A folha de um lançamento ganhou Excluir, e a de uma entrada, "Lançar de novo". A busca de Lançamentos acha também pelo produto e pela loja.
- Menu: Início, Lançamentos, Planejar (era Contas) e Análises (era Períodos). Os endereços internos continuam `#mes`, `#contas` e `#periodos`.
- `analises.js`: painel no alto do Resumo (rosca das saídas, evolução de seis meses, previsão de caixa e compras; cada cartão leva à parte completa) e as partes de Planejar: Contas, Cartões, Metas e limites.

## Versão 95: correções da 94, comércios em cartões e classificação

- Análises não fica mais em "Carregando…" quando o período das compras pega um ano que ainda não tinha sido baixado: os anos dele (`anosDoPeriodo`, os mesmos que a conta usa) são pedidos antes. Enquanto chegam, só a aba Compras espera; o resto de Análises segue. Na espera do calendário, o título e as setas são do calendário, que é o que está carregando: as setas saem do mês que não chega.
- Setas na aba Compras andam o período que está à vista: com dias, o mesmo número de dias; com meses seguidos, o mesmo número de meses (`S.perCompras = 'mN:AAAA-MM'`). Nunca passam de hoje nem de 10 anos para trás (como o calendário); chegando a hoje, voltam a ser "Últimos …" e andam com o mês (`'mN:hoje'`). Um dia só, até hoje, é "Hoje". "Últimos N meses" só aparece quando os meses chegam ao mês de hoje; senão o título é "N meses".
- A barra do período sabe quando a aba Compras está à vista por uma classe (`em-compras`), sem `:has()`, que o iOS anterior ao 15.4 não tem.
- Janela "Período": a opção em uso fica marcada também depois das setas; com período próprio das compras, o calendário das outras abas aparece marcado à parte ("outras abas"); letra da opção marcada com o contraste do tema; o aviso de datas é anunciado; o foco volta ao título. Ícone de calendário no título do período.
- Aba Compras: uma linha diz em que período estão as outras abas; "Voltar para dezembro 2026" com minúscula e "Voltar para o 4º trimestre de 2026" com artigo. A 320 px o ícone do título sai e "Detalhes" desce de linha, para não espremer o texto.
- Busca de produto: o atalho do Resumo procura em todas as seções e categorias, no período do painel (o do calendário); sem resultado na seção aberta, aparece "Buscar em todas as seções (N)". Opção "N meses" escolhida continua marcada na janela.
- Cartões: a diferença curta diz contra o quê ("▲ R$ 3,50 vs. mês ant."). Preço médio da seção dividido só pelo gasto da mesma medida. "Detalhes" diz quantas compras estão sem itens (e o leitor de tela ouve "compras sem itens").
- PDF de "Gasto por produto": sempre a lista inteira por seção (com busca, todos os encontrados), mesmo com uma seção aberta ou só os 40 primeiros na tela; a frase do PDF acompanha essa lista. Com uma seção aberta ou busca, essa lista à parte só é montada na hora de imprimir (`prepararImpressao`, no botão PDF, no `beforeprint` e na troca para impressão do Safari antigo), não a cada toque ou letra da busca.
- Quadros que começam fechados abrem ao tocar em qualquer ponto da linha; a frase deles também chega ao leitor de tela.
- Nome da seção igual em todo o app: "Carnes, peixes e aves" também na busca (`Nota.rotuloSecao`); buscar "aves" acha a seção.
- "Gasto por comércio" em cartões (como as seções de produtos): total, parte do total, compras, média e última. Tocar abre as compras feitas lá no período (data, descrição, tipo, forma, parcelas e itens; cada uma abre a compra para ver, como no resto do app) e "Mês a mês e produtos" leva à janela do comércio. O PDF continua com a lista.
- Compra parcelada no comércio conta inteira, na data da compra (a 1ª parcela no período), como em "Gasto por produto" e na janela do comércio; parcela de compra feita antes do período fica fora. Compra sem a 1ª parcela no app (importada da fatura a partir da 3/10) conta pelas parcelas do período, cada uma numa linha, no mês dela ("parcela 3 de 10"), também na janela do comércio; antes de concluir que a 1ª parcela não existe, o ano dela é baixado. Compra com parcelas faltando no app diz quantas estão lá ("10x (8 de 10 parcelas no app)") ou "carregando" enquanto algum ano chega. Na semana, em dias e em datas, a parcela solta entra pela data dela no mês, como nos meses. Parcela importada antiga, sem grupo ("LOJA 03/10" só na descrição), também conta assim. A parcela gravada pelo importador como "LOJA Parcela 4 de 10" é o mesmo comércio da "LOJA 03/10" (a chave e o nome mostrado tiram o "Parcela N de M"). O quadro avisa quando há compra parcelada e quando ainda chegam compras de outros anos. A janela do comércio deixa fora os gastos agendados, como o quadro do mês, e se refaz quando chega um ano que faltava. O painel do Resumo usa as mesmas compras do quadro (ficam os comércios com alguma compra de mercado, farmácia e afins), então o toque abre o comércio com o mesmo total; o comércio aberto fica à vista e com o foco. "Ver todas as compras" também volta ao período do painel.
- Classificação: na tela (`secaoDoResumo`), produto que nenhuma regra reconhece e que o tipo do gasto não decide ganha a seção pelo começo do nome em vez de Outros (`secaoSobra`): bebidas como vinho, cachaça, energético e refrigerante; pet como areia de gato, bifinho, coleira e tapete; doces como wafer, goiabada, bananinha e Sonho de Valsa; padaria como bisnaguinha, rosca e sonho; pratos prontos como self service, buffet, kibe, empada e canja; higiene como lenço umedecido, algodão, protetor solar e sabonete com marca de sabonete ("SAB" sozinho pode ser sabão de roupa e fica como estava). `secaoDe`, a seção pelo tipo do gasto (lanchonete, farmácia) e o que vira lanche não mudam. "Filé de peito" sem outra espécie em nenhum ponto do nome é Frangos e aves (de peru, suíno, bovino, cordeiro ou peixe, e o defumado ou fatiado, fica como era), e "CFILE BOV", "C/FILE" e "CTR FILE" são Carne bovina, com o corte "Contra filé". Filé de peito comprado em pet shop (ou desidratado, de pet, de gato) é do pet. Frango é frango: correção antiga que era só o nome automático de um filé de peito ("É outro produto" de antes da 95) ou de um contra filé abreviado sai uma vez só (`Nota.migrarApelidos95`, junto com a da 91; o app grava `apelidosV: 95` nos Ajustes e, até gravar, aplica na leitura), e o item vai para Frangos e aves (ou Carne bovina). Correção com outro nome, escolhido ou digitado, continua. Os nomes originais da nota também contam para a seção ("SALSA MAÇO", "COMIDA A QUILO"). Exceções nas regras: feijoada pronta não é feijão, chá gelado é bebida, fruta em calda, uva passa e doce de fruta não são a fruta. Não pegam mais: rosca de ferragem, chuveiro Corona, sabão de roupa ("SAB GLICERINA YPE"), desodorante de carro, barrinha de cabelo, pudim em pó. Pegam também panetone, areia para gatos, chopp, energéticos, brigadeiro, empadinha, enxaguante bucal e abreviações como "BEB LACTEA" e "PROT SOLAR". Comparado com a versão 94 em 1.883 nomes e quatro tipos de gasto: num gasto de Mercado mudaram 64 nomes, 62 saindo de Outros e 2 que eram de outra seção e estavam errados (uva passa era Uva, chá gelado era Chá); fora de Mercado, o filé de peito e o contra filé abreviado agora são reconhecidos como carne, e uva passa e chá gelado, que deixaram de ter regra, seguem a seção do tipo do gasto, como qualquer produto sem regra (Lanches num restaurante, Farmácia numa farmácia).
- `S.prodLista` ("Ver todos os produtos em lista") continua valendo ao trocar de período, de propósito: dá para andar os meses vendo a lista.
- Evolução do preço, na janela do produto. Produto que junta itens (carne bovina: patinho, contra filé, picanha…): no alto, o total de todos juntos (quilos, gasto, preço médio); abaixo, "Cada item, compra a compra": cada item com o total dele (quilos, compras, gasto, menor e maior preço do quilo) e, ao tocar, cada compra com data, mercado, quilos, valor pago e preço do quilo, com ▲/▼ e quanto mudou desde a compra anterior do mesmo item, uma frase ("Baixou 8% desde a 1ª compra…; mais barato em…, mais caro em…") e uma linha do preço. Produto simples (ovos, leite): a frase e a linha. "Por item", "Compra a compra" e "Mês a mês" continuam; nenhuma conta mudou.
- Quadro "Preços que mudaram" (aba Compras, logo depois de "Gasto por produto", começa fechado): preço médio dos últimos 3 meses contra os 3 anteriores, até o mês do período. Só entra o que foi comprado nos dois períodos, na mesma medida; produto que junta itens (carnes, frango, peixes: pelo tipo do produto, mesmo com um corte só num dos períodos) entra item a item (o contra filé com o contra filé), nunca o produto inteiro, que mistura os cortes. A variação usa o gasto dividido pela quantidade sem arredondar. Tocar abre a janela do produto nos mesmos 6 meses do quadro ("Este período"), com o item tocado aberto e à vista; cada linha é lida pelo leitor de tela por extenso ("Patinho, Carne bovina: subiu 12,5%, de R$ 40,00 para R$ 45,00 o quilo"). Enquanto os meses comparados chegam, o quadro diz que estão chegando.
- Revisões do app inteiro: parcelas de compras de outros anos esperam o ano chegar (`anoP1Chegou`), com o aviso de que o total pode mudar; "Gasto por comércio" aparece também quando só há parcelas de compras antigas; período sem compra nova diz que as parcelas contam no mês da compra; nome do comércio sem o "N/M" da parcela no fim.
- Migração silenciosa não mostra erro na tela e para depois de 3 falhas; restaurar um backup antigo passa os apelidos pela mesma migração (`apelidosMigrados`); PDF de "Gasto por produto" sai inteiro mesmo quando a impressão começa por fora do botão.
- Classificação: "BOV" é carne bovina; frango abreviado (FRG, peito s/osso, asa, drumete, filé de peito) é frango; petisco e ração com sabor de carne ou frango são Pet; "Bebida láctea" com produto próprio; café 3 Corações, nectarina, macarrão parafuso, luva de obra, Chesterfield e paleta mexicana fora das carnes e sucos. A seção da sobra (bebida ou doce sem regra) segue o histórico de todas as compras (`Nota.sobrasGasto`), sem mudar de um período para outro. A migração da v95 tira só o apelido que era o nome automático antigo (`regraAntes95`).
- 3ª revisão: paleta de sorvete com o sabor ("PALETA MORANGO", "PALETA MEX.") é Sorvete; biscoito, sachê e comida com palavra de bicho ("BISCOITO P/ CAES", "FRANGO DESFIADO PET", "ORELHA BOV DESIDRATADA") são Pet; "BOV" no começo ("BOV MOIDA") é carne bovina; "BEB LACT" é bebida láctea; coco ralado é da Mercearia e doce de coco dos Doces; rosca de leite é da Padaria; nectarina é fruta; peixinho de aquário não é o corte. Nomes: "Café 3 corações" (o número da marca fica), "Comida" (sem o "a quilo"), com/sem osso por extenso e, em Frangos e aves, o mesmo corte com o mesmo nome ("PEITO FRG S/OSSO", "PEITO FRANGO S/OSSO" e "PEITO S/OSSO" são "Peito sem osso"; "frango" no começo fica).
- 4ª revisão: "Preços que mudaram" compara cada item com ele mesmo em todos os produtos (o café Pilão com o Pilão, o leite integral com o integral), por `Nota.itensDosProdutos`; a seta do item na janela diz "desde a 1ª compra". A janela do comércio deixa fora as parcelas que ainda vão chegar (compra sem a 1ª parcela no app, com data depois de hoje). Período só com gastos sem descrição nem itens diz isso. O PDF de "Gasto por comércio" sai sem a instrução de toque.
- Classificação: a fruta só é a fruta quando abre o nome (depois de FLV, bandeja, caixa, quilo…); depois de uma marca ou de outro produto é o sabor ("DANONINHO MORANGO" é iogurte, "TANG UVA" é refresco, "SUKITA LARANJA" é refrigerante, "TORTA LIMAO" é doce). Novos: Chá gelado, Refresco, Nata, Ricota, Cream cheese, Coalhada, Chantilly, Fruta em calda, Polpa de fruta, Kit feijoada e Proteína de soja; calabresa e paio são linguiça; "BOV" em qualquer lugar do nome, fralda bovina e bombom de alcatra são carne; água oxigenada, destilada e de cheiro não são água mineral; carne de soja não é carne; batata congelada, tomate pelado e alho frito não são hortifrúti fresco. Nome do item: "Coxa e sobrecoxa", "Coxinha da asa", "Coração", "Filé de tilápia", "Carne moída" e "Linguiça" iguais em todas as grafias; "com"/"sem" por extenso e acentos (ração, macarrão, hambúrguer).
- Restaurar uma cópia feita na 95 não refaz a migração da 95 (`apelidosMigrados` só migra apelidos de antes). Cartão do comércio: nome longo com hífen suave nas sílabas ("SUPER-MERCADO", `hifenar`) e lido pelo leitor de tela na ordem nome, total, parte. Na janela do produto, a tabela de cada item cabe a 320 px; a frase de 2 compras não repete a 1ª e a última; ▲/▼ com "subiu"/"baixou" para o leitor de tela. "Gasto por comércio" com só compras ainda chegando diz isso em vez de sumir.

## Versão 94: aba Compras por seção

- O quadro "Gasto por produto" abre em cartões de seção (Carnes, peixes e aves; Frios; Hortifrúti…): total, parte do total, quantidade por medida (sem somar quilo com litro ou unidade), número de produtos, preço médio quando a seção inteira é da mesma medida e a diferença para o período anterior. Tocar abre só aquela seção, com os produtos como sempre foram; "Todas as seções" volta. O filtro "Todas as seções · Carnes…" saiu, porque os cartões fazem o papel dele.
- A busca de produto continua: digitando, os produtos aparecem direto, de todas as seções (ou só da seção aberta). A ordem vale dentro da seção e na busca. Com uma seção só, a lista aparece direto, como antes.
- O nome guardado da seção não mudou ("Carnes e peixes"); na tela aparece "Carnes, peixes e aves".
- As frases de explicação do quadro ficam atrás do botão "Detalhes". O filtro em uso continua à vista.
- Cartão do produto: na tela, só a diferença para o período anterior, na linha do "ver compras"; a frase inteira aparece ao abrir o produto.
- "Gasto por comércio" e "Preço entre mercados" começam fechados, numa linha com uma frase do que têm dentro; tocar abre o quadro inteiro (quem já tinha aberto ou fechado fica como deixou). Uma terceira linha leva ao Relatório do ano, que continua em Evolução.
- PDF: sai como antes, com a lista inteira por seção, as frases e a comparação por extenso.
- "Ver todos os produtos em lista" (abaixo dos cartões) mostra a lista inteira, com a ordem escolhida, como era antes.
- Período num lugar só: as duas fileiras (Semana/Mês/Trimestre/Semestre/Ano e "Compras de") saíram do alto. Ficou uma linha com as setas, o título do período e o PDF; tocar no título abre a janela "Período", com o calendário (vale para todas as abas), os últimos 7, 15, 30, 45, 60 ou 90 dias, os últimos 2, 3, 6 ou 12 meses e "Escolher as datas" (até 366 dias). Dias, meses seguidos e datas valem para a aba Compras (produtos e comércios); nas outras abas o título continua no calendário. Em dias ou datas, as compras entram pela data de cada uma (como na semana: da compra parcelada entra só a primeira parcela), a comparação é com o mesmo número de dias logo antes, e as setas andam esse mesmo número de dias. "Voltar para …" desfaz.
- `S.perCompras`: `0` (calendário), número (últimos N meses), `'dN'` (últimos N dias até hoje) ou `'r:AAAA-MM-DD:AAAA-MM-DD'` (datas). Funções: `faixaCompras()`, `periodoCompras(P)`, `abrirPeriodo()`.
- As abas de Análises ficam numa fileira só, que rola de lado, com a aba em uso sublinhada.
- No quadro "Gasto por produto" ficam à vista o total, a diferença para o período anterior, a busca e os cartões. Os três números do resumo, o valor do período anterior, as frases e as compras sem itens abrem em "Detalhes".

## Versão 93: sem o campo de busca em Análises

- O campo "Buscar" do topo de Análises saiu, a pedido. A busca continua na lupa do topo (em Análises e em Lançamentos) e no "…".

## Versão 92: busca com período, produtos e atalhos

- A lupa do topo, agora também em Análises, abre a busca numa janela com "‹ Voltar". A busca em Lançamentos e no "…" é a mesma.
- Botões de período: Este mês, 3 meses, 6 meses, 12 meses, Este ano (até o mês atual), Ano passado e Tudo.
- Ao digitar, a busca sugere tipos de gasto, produtos das notas (seção inteira, como "Carnes e peixes", um produto ou um corte, como "Picanha"), marcadores e comércios da nota. Logo abaixo vem o resultado pelo texto em qualquer campo da descrição, como antes, agora no período escolhido.
- O resultado mostra:
  - o total em destaque;
  - a média por mês;
  - a comparação com o período anterior do mesmo tamanho (ou o mesmo período do ano anterior);
  - o mês a mês (no "Tudo", ano a ano);
  - a lista de lançamentos ou de compras. Toque para abrir e volte para a busca.
- Conta fixa ainda não paga aparece à parte, fora do total.
- Os números seguem as mesmas regras das telas do app:
  - compra no cartão conta no mês em que foi vista;
  - conta fixa só conta quando saiu;
  - entrada agendada só conta a partir da data.
- Produto e corte contam só as compras lançadas com os itens da nota. A tela diz quanto foi lançado sem itens nos mesmos tipos de gasto.
- Atalhos: sugestões tiradas dos dados (dízimo no ano, carnes em 6 meses, mercado no mês e os tipos de gasto que mais saíram) e "☆ Salvar esta busca nos atalhos". Os atalhos salvos ficam nos Ajustes (`buscas`, até 12), valem nos dois celulares e saem com "×" (com Desfazer).
- Sem internet na primeira vez, sem o arquivo novo (`busca.js`), abre a busca de texto de antes.

## Versão 91: foto de qualquer tipo de nota

- A leitura da foto deixou de depender de um único desenho de cupom. Além do formato de mercado, lê quantidade inteira sem "x" ("2 UN 8,49 16,98"), item em duas linhas (nome numa linha, quantidade e valores na seguinte), "=" antes do valor, "R$" antes dos valores, o código fiscal depois do valor ("T1", "F"), unidades como PC, CX, PCT, LT e DZ, e "VALOR A PAGAR" com a primeira letra borrada. Vale para farmácia, restaurante, padaria, posto e loja.
- Para não confundir rodapé com item, a linha só vira item com uma unidade conhecida entre a quantidade e o preço, e com a conta quantidade × preço fechando com o valor. Pagamento, troco, tributos, endereço e "total de itens" ficam de fora.
- Testes: 14 desenhos de cupom inventados em `testes/cupons-foto.json` e 8 linhas que não podem virar item.

### Classificação dos produtos nas análises

- Carne suína, carne bovina, miúdos, aves, peixes e frutos do mar mostram no cartão o nome de cada corte ("Cortes: Panceta, Bisteca"; "Item: Fígado"), mesmo quando é um só. O detalhe "ver compras" também mostra o corte em cada compra.
- Itens que caíam em "Outros" passaram a ter produto:
  - Temperos e especiarias: cravo, canela, orégano, louro, cominho, páprica, pimenta-do-reino e outros.
  - Mercearia: azeitona, mostarda, bicarbonato, palmito e molhos prontos (shoyu, inglês, barbecue).
  - Doces e lanches: amendoim, castanhas e nozes, paçoca, pipoca.
  - Padaria: bolo. "BOLO DE CENOURA" ia para a cenoura e mudava o preço do quilo dela.
  - Higiene: escova e fio dental, desodorante, absorvente.
  - Limpeza e descartáveis: guardanapo, papel-alumínio, filme plástico; as sacolas ficam com o nome que já tinham ("Sacola bio verde").
  - Ração "Dog Chow" / "Cat Chow" vai para Pet.
- Nova seção Lanches: cachorro-quente (o "DOG" de lanchonete), X-salada, sanduíche, misto-quente, salgado, espetinho, cafezinho.
- Item que o app não conhece pelo nome fica na seção do tipo do gasto: lanche, iFood e restaurante em Lanches ("MOLHO DUPLO" do cachorro-quente); farmácia, roupa ou presente com o nome do tipo. Compras de mercado e padaria continuam em "Outros", porque o tipo do gasto não diz o que é o item.
- Cada regra tem uma lista do que o produto não é, para não errar com o nome parecido. Por exemplo, folha de mostarda, cravo vermelho (flor), tinta louro, vela de canela, saco para lanche, mistura para bolo, pão e salsicha de cachorro-quente e milho de pipoca não entram nesses produtos.
- As regras novas só valem quando a palavra abre o nome, com uma marca ou prefixo conhecido antes. No meio do nome ela costuma ser sabor, cor ou perfume ("SABONETE ERVA DOCE", "CAMISA MOSTARDA", "MEIA CANELA"), e o item fica com o tipo do gasto.
- Folha de mostarda tem produto próprio, "Mostarda (folha)", em Hortifrúti. Mistura para bolo tem produto próprio, "Mistura para bolo", e não muda o preço do quilo da massa de pastel. "COMBO" só é lanche com nome de lanche ("COMBO X SALADA", "COMBO 1"); "COMBO FRALDA" continua fralda. "COND" é condicionador, não condimento; "DOG" com ração, porte ou peso em quilo é do cachorro. Pasta e manteiga de amendoim têm produto próprio.
- Nesses produtos novos, o tamanho habitual é de cada item: o salgado de 500 g não faz o DOG ser presumido com 500 g, nem o shoyu de 1 L o molho inglês.
- Temperos, lanches, castanhas, molhos, amendoim, bolo, paçoca e pipoca comparam preço item com item, como as carnes: o cravo não é comparado com o orégano, nem o X-salada com o cafezinho. O cartão mostra os itens; com mais de 4, os de maior gasto e "e mais N".
- Comprado num gasto de lanche ou restaurante, o que seria carne, hortifrúti, frios, padaria ou mercearia conta como Lanches ("DOG FRANGO", hambúrguer, batata frita). Assim, não muda o preço nem o tamanho habitual do mercado. Prato pronto (marmitex, prato feito), bebida, doce, o produto digitado no item e a correção confirmada continuam como estão. Numa compra de pet, "DOG ..." é ração.
- A seção pelo tipo do gasto vem do histórico todo, igual em qualquer período, e só vale para produto que o app não conhece pelo nome. Categoria parecida com uma seção existente vai para ela ("Pets" vai para Pet).
- A busca da aba Compras acha também os cortes e itens ("picanha", "cravo"); os nomes da nota, só nos produtos que o app não conhece. Achado por um corte, o cartão mostra "Na busca: Picanha R$ …" e o total soma só o corte.
- Correções salvas: uma migração única (os Ajustes guardam `apelidosV: 91`; até gravar, as telas aplicam na leitura) tira só a correção que é o próprio nome que o app dava ao item, quando uma regra nova o reconhece. Exemplos: "Azeitona verde fatia", e "Dog frango" (a resposta "É outro produto" dizia que não era frango; agora é Lanches, com o nome do item no cartão). A resposta "É outro produto" dada a outro caso continua valendo ("Camiseta cor laranja"). Nome escolhido ou digitado pela pessoa ("Cachorro quente", "Lanche escola") nunca muda: o cartão continua e ganha a seção pela regra que reconhece o começo do nome. O tamanho padrão salvo com o nome antigo do item continua valendo.

## Versão 90: correções da revisão independente da 89

- Lançamento rápido: a categoria sugerida pelo histórico só acompanha o valor que a pessoa digita. Ela não troca mais a categoria que a nota decidiu (nota colada, itens ou QR code lido), nem muda a cada item digitado.
- Os quadrinhos do saldo (A pagar, A receber, Vai sair) não quebram mais o valor no meio; sem espaço, o último desce para a linha de baixo. Em tela estreita com três contas, o nome da conta volta a caber.
- Análises: o cartão "Evolução das saídas" só mostra a variação ao lado do valor quando o período é o mesmo mês do valor.
- Resumo dos Avisos: entradas e gastos são os mesmos números da tela, então a parcela no crédito conta desde o dia 1 do mês, como em "Saídas" e na sobra. Resgate de reserva maior que as saídas aparece à parte, sem "saíram" negativo.
- Nota lida pelo QR e salva sem itens (a Fazenda ainda não tinha a nota) também entra no aviso de nota já lançada.
- Trocar entre Gasto, Entrada e Conta: o que foi levado continua escolhido na troca seguinte, o marcador vai junto, a conta com nome escrito pede para salvar antes, e o valor vai para reserva ou transferência escolhida em "…".
- Etiquetas do quadro "Precisa de atenção" inteiras; a dica de deslizar não faz mais a lista pular; com uma linha aberta, deslizar em outra só fecha; depois de excluir, o foco vai para a linha vizinha.
- Leitor de tela: o selo da folha rápida lê a data, a conta e a pessoa; a categoria sugerida é anunciada; a mensagem de erro usa o nome do campo que está na tela ("Quanto foi?"). Apagar num valor que já veio pronto tira só o último número.
- iPhone com sistema antigo: a tela inicial não usa mais a busca "para trás" em texto, que o Safari antes do iOS 16.4 não aceita (o arquivo inteiro deixava de carregar), e as barras da Evolução têm cor também antes do iOS 16.2. Em tela baixa, o teclado do valor cabe sem ficar atrás do Salvar.
- Foto da nota: o cupom impresso no formato "NOME 1,554 KG x 29,90 46,46" (com o "x" entre a unidade e o preço) passou a ser lido; antes saía "nenhum item". O preço meio borrado na foto é consertado pela conta (quantidade × preço = valor do item), e "VALOR TOTAL" com a primeira letra borrada também vale.
- "Colar nota" só abre a caixa e põe o cursor nela: tocar e segurar mostra o Colar do próprio iPhone, e colar ali já lê a nota. O pedido direto ao que estava copiado não funcionava no iPhone.
- Atualizar o app não espera mais o download do leitor de QR: ele é guardado na instalação. O endereço de teste abre extrato em PDF e não entra mais na cópia guardada do app de verdade.

## Versão 89: correções da revisão independente da 88

- Excluir pela lista (deslizar) ou pela folha do lançamento voltou a respeitar a alteração feita no outro celular: se o lançamento mudou depois de aparecer na tela, não exclui e avisa.
- Ocultar valores: só o valor fica borrado (a frase e o botão em volta continuam legíveis), o total no meio da rosca também some, e o texto trocado depois (busca, filtro) é borrado de novo.
- O quadro do que vence chama "Contas a pagar" quando há conta vencida, "Próximos a vencer" quando nenhuma venceu e "Precisa de atenção" quando há item que não é de pagar.
- No lançamento rápido, trocar entre Gasto, Entrada e Conta leva a data, a pessoa e a conta que já tinham sido escolhidas.
- Numa linha com ações, deslizar para a direita volta um mês; para a esquerda continua abrindo as ações.
- O leitor de QR code (ZXing) fica guardado no aparelho desde a instalação. O botão "Ver todos" não sai mais no PDF.
- Testes: a chave de nota usada era de um documento público real e foi trocada por uma fictícia; `dados_aleatorios.py` estava desatualizado (a planilha tem 14 colunas desde a coluna Parte, e a conferência da previsão não seguia as regras do app para faturas já vencidas) e voltou a passar.

## Versão 97: limpeza e testes de tela em dia
- Caixa de colar a nota: saiu o botão "Colar o texto copiado". Desde a versão 90 ele só punha o cursor na caixa (o app não lê mais a área de transferência no iPhone instalado), e o nome prometia colar. A instrução passou a dizer "toque e segure na caixa de texto e escolha Colar". Colar na caixa continua lendo a nota sozinho.
- **Gasto por comércio só com compras.** Comércio é onde se compra (`tipoCategoria` e `compraEmComercio`, em `comprasComercio`). Entra: gasto com nota fiscal ou itens, em qualquer categoria; categoria de compra (mercado, farmácia, padaria, roupa, casa, presentes…), posto, restaurante, lanche, estacionamento e oficina; e, em "Outros" ou em categoria criada pela pessoa, o gasto com descrição (é o nome do comércio escrito ao lançar). Fica fora, e vai para "Pagamentos e serviços": dízimo e doação, mensalidade (inclusive em "Escola e material"), conta de consumo, aluguel, imposto, tarifa, assinatura, transporte, saúde, veterinário, lazer e viagem; em "Outros", a linha do extrato que não é do cartão (Pix, transferência), a tarifa (IOF, anuidade, juros) e a descrição que começa dizendo que é pagamento ("Pix para…", "Pagamento…", "Boleto…"). A regra não depende do ajuste "categorias com itens". Vale também para o painel do Resumo (que mostra os mesmos comércios do quadro) e para a janela do comércio.
- **Quadro "Pagamentos e serviços"** (aba Compras, logo depois de "Gasto por comércio", começa fechado; `quadroPagamentos`): tudo o que não é compra em comércio, em cartões como os dos comércios, agrupado pelo que a pessoa escreveu no gasto ("Igreja", "Faculdade", "Netflix") ou, sem descrição, pela categoria. Cada cartão traz o total, a parte do total, quantas vezes e a última data; tocar abre cada pagamento do período (e cada um abre o gasto). No alto, a forma de pagamento filtra (Todos, Pix, Crédito, Débito, Dinheiro…): "Pix" mostra só os Pix feitos, com o total deles. Os dois quadros juntos somam as compras do período (compra parcelada conta inteira na data da compra, como nos comércios). Não cria categoria nem mexe em lançamento. No PDF sai a lista. Estado: `S.pagForma`, `S.pagSel`, `S.pagTodos`.
- **Renomear marcador** (botão "Renomear" na tela do marcador, ao lado do orçamento; `formRenomearMarcador`, `trocarMarcador`): troca o nome em todos os lançamentos com ele (gastos, contas fixas e entradas, de todos os anos) e leva junto o orçamento e as partes. O aviso traz "Desfazer". Se o nome novo já é de outro marcador ou de uma viagem, a troca só acontece com a caixa "Juntar" marcada (os dois viram um só, sem Desfazer); a mesma caixa serve para terminar uma troca que parou no meio. Viagem com datas é renomeada pelo "Editar" dela, que já fazia a mesma troca.
- Saiu a página `teste-nota.html` (teste antigo da leitura de nota, que o app não usava).
- Saíram cinco estilos sem uso no CSS (`cp-rot`, `it-rs`, `regra-inf`, `seg-per`, `prod-secs`) e os do botão acima.
- Testes de tela revistos e em dia com o app (`testes/telas/LEIAME.md`): 38 arquivos, relógio do teste parado em 27/12/2026 e teste novo para a 95 e 96 (`compras_v96.py`). Nenhuma conta do app mudou.

## Versão 96: correções da revisão da 95
- Parcela de compra sem a 1ª no app que ainda vai chegar (o dia dela no mês é depois de hoje) fica fora de "Gasto por comércio" em todos os períodos, do painel do Resumo e da janela do comércio, pela mesma regra (`soltaFutura`). Antes o quadro do mês a mostrava e a janela não, e "Mês a mês e produtos" dizia "Não achei mais este comércio".
- "Preços que mudaram": fora das carnes, cada item com a mesma marca e o mesmo tamanho de embalagem (salsicha Sadia não se compara com Perdigão, nem a lata com a garrafa de 2 L); compra de tamanho presumido ou deduzido fica fora. A janela aberta pelo quadro mostra a mesma comparação no item. O quadro não some mais quando o mês ainda não tem nota. Preço que só difere depois dos centavos aparece com três casas.
- Preço de cada compra: quando a nota diz o preço unitário (sem desconto, vendido na mesma medida), vale ele (o total arredondado dava um centavo a mais ou a menos, também em "Preço entre mercados").
- Classificação: fruta com embalagem, peso, marca ou "meia" antes continua fruta ("PENCA DE BANANA", "CAIXA DE MORANGO", "MEIA MELANCIA"); "LT ZERO" de lata, fralda com faixa de peso, ossinho suíno, papinha, chocolate Nestlé, rosquinha de nata e sabonete líquido de marca saem do produto errado. Pratos com ingrediente no nome (nhoque de batata, quiche, escondidinho), objetos (faca de carne, papel manteiga, ralador), cosméticos e remédios (leite de rosas, sal de frutas) e mais de cem nomes sem regra ganham a seção certa. Nome do item: tamanho sai antes dos padrões, abreviações por extenso (coxão mole, ponta de agulha, frango inteiro).
- Tela: a tabela de cada item cabe a 320 px, com o nome da loja numa linha; setas da tabela coloridas; cabeçalho do comércio aberto sem quebrar o valor; "Mês a mês" da janela do produto cabe no celular; produto aberto pela janela do comércio tem "Voltar"; "mais barato"/"mais caro" com a mesma data nos dois lugares; PDF sem "Toque…" e, com busca, com o termo buscado; seta no título do período também no celular estreito.

## Versão 98: unidade de medida dos itens

O que mudou na forma de medir os itens de uma compra (com nota e sem nota).

- **Uma tabela só de unidades** (`Nota.unidade`), usada na nota colada, no QR code, na foto, na digitação e nas contas. "KGS", "QUILO", "K" são quilo; "GR", "GRS", "GRAMAS" são grama; "LT", "LTS", "LITROS" são litro; "MT", "METROS" são metro; "DUZIA" é dúzia. Antes só seis grafias eram entendidas e as outras viravam unidade ("2 KGS" contava como 2 unidades; "300 GRS", como 300 unidades). A tabela vale também para o que já estava lançado: a conta é refeita na leitura, sem alterar o dado guardado.
- **Medidas novas**: metro (medida própria, com cartão "por metro"), dúzia (12 unidades) e pacote, caixa ou fardo com "quantas vêm em cada" (campo `porEmb` do item; com tamanho de peso ou volume no nome, multiplica: 1 fardo com 12 de "CERVEJA 350ML" são 4,2 L).
- **Foto da nota**: a unidade lida passa pela tabela. Antes era adivinhada pela primeira letra, e "GF" (garrafa) virava grama, "LA" (lata) virava litro e "M" virava mililitro.
- **Campos para lançar item sem nota**: botão "Preencher em campos" abre item, quantidade, medida, preço por medida e total. Com dois valores o terceiro é calculado. Grama e mililitro pedem o preço do quilo e do litro. A linha rápida ("arroz 12,90") continua.
- **Os mesmos campos na correção** de um item lido da nota, com a frase de conferência ("Conta como 1,25 kg a R$ 49,92 o quilo"), que usa a mesma conta das estatísticas (`Nota.contaComo`).
- **Avisos de conferir**: medida que o app não conhece (conta como unidade) e item em que quantidade vezes preço não dá o total.
- **Linha rápida corrigida**: "gasolina 30 l x 5,89" são 30 litros a 5,89 (antes, R$ 5,89 no total); combustível com quantidade quebrada é litro, não quilo; "32 litros", "5 quilos" e "300 gramas" por extenso; "meia dúzia" são 6; "tecido 2,5 m x 20,00" entra em metro. Metro só com o "x": sem ele ("trena 5m 25") o comprimento é do produto e fica no nome.
- **Combustível** mostra "Itens da compra" e os campos já vêm em litro. Combustível marcado como unidade com mais de 1 conta em litro; só com o valor ("gasolina 200", quantidade 1) continua sem medida, e com os litros no nome ("gasolina 30l") vale o nome.
- **Revisão independente** (antes de publicar): a dúzia e o "quantas vêm" respeitam a quantidade que o nome já traz ("OVOS C/30", "LEITE 1L C/12"); "M" no hortifrúti é maço; m² e m³ contam como unidade; "LT" com o tamanho no nome é lata; item preenchido nos campos e não adicionado bloqueia o salvar com aviso; cópia de segurança aceita tamanho padrão em metro.
- Não entra: metro escrito só no nome do produto de uma nota ("PAPEL HIGIENICO 30M") não vira medida, para o papel continuar por unidade.

Testes: `testes/nota.test.js` (bloco "v98") e `testes/telas/unidades_v98.py`.

## Versão 99: um jeito só de lançar item sem nota

- **Saiu a linha de texto livre** ("arroz 12,90", com o botão Adicionar e a caixa de exemplos) e o botão "Preencher em campos". Em "Itens da compra" fica um bloco só, sempre à mostra: Item, Quantidade, Medida, Preço por medida, Total e "Adicionar item". Enter em qualquer campo adiciona.
- **Deixou de existir**: escrever nome e valor na mesma linha, lançar vários itens separados por ponto e vírgula e colar uma lista de itens em texto. Para muitos itens de uma vez, o caminho é a nota (QR code, foto ou colar nota).
- **Ajudas no item novo**: ao escrever o nome de um item já lançado, a medida vem como da última vez e aparece o que foi pago ("Da última vez (27/12): 1,5 kg × R$ 40,00, R$ 60,00"); produto que a pessoa costuma comprar a peso, litro ou metro já vem nessa medida; quantidade quebrada em "unidade" passa para quilo (litro no combustível). A medida que a pessoa escolheu nunca é trocada.
- **Sem quantidade não inventa peso**: quando a medida de peso, volume ou metro foi posta pelo app e a pessoa só informou o total, o item entra como unidade (sem medida) e a frase pede a quantidade. Assim "gasolina, R$ 200" não vira "1 litro a R$ 200".
- `Nota.lerItemRapido` e `Nota.lerItensRapidos` continuam no arquivo só como apoio: os testes de medida montam os itens com elas. A tela não usa.
- Testes: `testes/telas/comum.py` ganhou `item()` e `itens()` (preenchem os campos pela tela); `itens_rapidos.py` saiu; `unidades_v98.py` cobre os campos, as medidas e as ajudas.
- **Depois de duas revisões independentes** (antes de publicar): com o preço por medida e o total informados, a quantidade sai sozinha ("R$ 7,00 o quilo, paguei R$ 10,00" dá 1,429 kg); enquanto a medida de peso veio do app e a pessoa não disse a quantidade, o campo Quantidade fica em branco; "1/2" na quantidade é 0,5 e o campo mostra o que o app entendeu ao sair dele; "quantas vêm em cada" digitado não se perde; botão "Limpar" para descartar o item em preenchimento; o lembrete "Da última vez" ignora gasto com data futura e mostra o ano quando não é o atual; o preço de grama e mililitro é guardado com 6 casas, para a tela mostrar o preço digitado (39,90, não 39,91); item preenchido e não adicionado, mesmo sem nome, bloqueia o salvar com aviso; "Colar nota" lê lista escrita à mão com "x" ("banana 0,5 x 7,00").

## Versão 100: farmácia por unidade e bandeja sem quantidade presumida

- **Compra de farmácia conta por unidade.** O "60ML" ou "20G" do nome do remédio é o conteúdo do frasco, não uma medida para comparar: um xarope de 60 ml aparecia como "0,06 L a R$ 530 o litro". Vale para o gasto cuja categoria é farmácia, drogaria, remédio ou medicamento (`ehFarmacia` em `nota.js`). Quantidade de unidades no nome ("FRALDA C/30") continua valendo. O mesmo item comprado no mercado segue pelo tamanho.
- **Bandeja não presume a quantidade das outras compras** (cada vez vem um tanto). Item de bandeja sem a quantidade no nome ou no item entra só no gasto, fora da comparação de preço. Para contar as unidades, a Medida ganhou a opção **bandeja**, com "Quantas vêm em cada". A bandeja da última vez sugere a medida, mas não repete a quantidade.
- Vale também para o que já estava lançado: a conta é refeita na leitura, sem alterar o dado guardado.
- Testes: `testes/nota.test.js` (bloco "v100") e `testes/telas/unidades_v98.py`.

## Versão 101: conteúdo informativo do item que conta por unidade

- Item que conta por unidade e traz o tamanho no nome (o remédio de farmácia, "XAROPE 60ML") mostra, só como informação, o conteúdo e o preço por ele: "60 ml · R$ 0,53 o ml". Aparece na frase de conferência do item, no cartão do produto em Análises › Compras (dado "Conteúdo") e em cada compra na janela do produto.
- Até 1 litro (ou 1 quilo) mostra o preço do ml (ou do grama); quando ele daria menos de 10 centavos, ou acima de 1 litro, mostra o do litro (ou do quilo).
- É informativo: não entra em soma, média, menor preço nem comparação entre mercados (`conteudoDe` em `nota.js`; campo `conteudo` em `resumoProdutos`, `comprasProduto` e `contaComo`).
- Não aparece no que já conta por litro ou quilo (o preço por medida já é o principal) nem no que tem o tamanho como capacidade (saco de lixo de 50 L, balde de 10 L).
- **Revisão independente das versões 100 e 101** (a 100 tinha sido publicada sem revisão): na farmácia o item conta por unidade de verdade, sem o tamanho habitual de outra categoria nem o tamanho padrão dos Ajustes (um xarope de 120 ml comprado na farmácia contava como 60 ml quando o mesmo produto já tinha sido comprado no mercado); a quantidade de unidades do nome vale mesmo com peso junto ("FRALDA 11-15KG 24UN" são 24); "LT" na farmácia é lata. Bandeja sem a quantidade fica sempre sem medida (antes, sem tamanho habitual, entrava como 1 unidade na comparação de preço); bandeja com peso ou quantidade no nome não multiplica pelo "quantas vêm". Concentração de remédio não é tamanho ("250MG/5ML 150ML" é um frasco de 150 ml). O conteúdo respeita o "quantas vêm", não aparece em comprimido ("1G C/10") nem em utensílio (mamadeira, seringa), e o tamanho aparece com uma casa ("2,5 ml"). Trocar a categoria do gasto refaz a frase de conferência na hora.

## Versão 102: gastos por grupo e categoria Bicicleta

- **Gastos por grupo** (Análises › Categorias, antes de "Gastos por categoria"): um cartão por grupo, do maior para o menor, com o total do período, a parte do total e a comparação com o período anterior. No alto, "Comida em casa" e "Comer fora" lado a lado. Tocar num grupo abre as categorias de dentro (tocando, os gastos da categoria), as contas fixas pagas e os lugares onde mais gastou.
- **Grupos de partida** (`GRUPOS_GASTO` em `categoria.js`): Comida em casa (com Padaria), Comer fora, Casa, Carro, Transporte, Bicicleta, Saúde, Educação, Filhos, Pessoal, Pets, Lazer, Igreja e doações, Contas e obrigações. O que não está em nenhum aparece em "Sem grupo": a soma dos cartões é sempre o total de gastos e contas pagas do período.
- **Cada categoria em um grupo só.** Conta fixa não tem categoria: vai para o grupo escolhido pela pessoa ou, sem escolha, para o que o nome indica ("Aluguel" em Casa).
- **Editar grupos** (botão no quadro e em Ajustes › Categorias e formas de pagamento): pôr e tirar categoria, criar, renomear e excluir grupo, escolher o grupo de cada conta fixa, voltar ao padrão. Fica em `config.grupos`, `config.gruposVistas` (categorias que existiam na última edição, para a categoria criada depois entrar sozinha no grupo de partida) e `config.gruposContas`. Renomear uma categoria mantém o grupo dela.
- **Categoria Bicicleta** (revisão, manutenção, peças e acessórios): entra uma vez na lista de quem já usa o app, antes de "Outros" (`catsV` 102). Tem ícone próprio, pede "Oficina ou loja" e mostra os itens da compra.
- Não entrou, por decisão: meta de gasto por grupo.
- Testes: `testes/categoria.test.js` (bloco "v102") e `testes/telas/grupos_v102.py`.
- **Revisão independente** (antes de publicar): os cartões dos grupos saem na impressão e no PDF; gasto em categoria que saiu da lista (ou com nome antigo) vai pelo grupo de partida do nome, e a categoria fora da lista não some dos grupos gravados; renomear uma categoria mantém o grupo mesmo sem grupos gravados; cada mudança do editor parte do que está gravado naquele instante (duas mudanças seguidas não se desfazem) e a janela fica na mesma altura da rolagem; excluir grupo e voltar ao padrão têm Desfazer; nome de grupo que só muda na pontuação, ou só de símbolos, é recusado com aviso; grupo com total negativo aparece; a cópia de segurança restaura os grupos; a mesma conta escrita de jeitos diferentes soma numa linha; nomes que casavam demais ("Mercado Livre", "Petisco") ou de menos ("Luz", "Lanchonete", "Remédios") foram acertados.
- **Segunda revisão independente** (somas e classificação): 294.977 conferências de soma em 57 bases de dados, sem diferença de centavo e sem valor contado em dois grupos. Corrigido: grupo de fábrica renomeado ("Casa" -> "Moradia") continua recebendo as contas fixas e as categorias pelo nome (o grupo guarda a `base` de fábrica) e a linha do alto acompanha; conta fixa com nome de categoria, no plural ou de marca vai para o grupo certo; Desfazer a exclusão traz só o grupo excluído; grupo com compra e estorno que zeram aparece; categoria que a pessoa deixou fora dos grupos continua fora depois de sair da lista; nomes como "constructor" e "toString" não quebram a tela; mais nomes reconhecidos ("Revisão da bicicleta", "Gasolina", "Lanche da tarde" em Comida em casa, "Delivery", "Consultas").

## Versão 103

- **Voltar para o grupo:** na janela de um grupo ("Gastos por grupo"), abrir uma categoria e tocar em "Voltar" devolve à janela do grupo, na mesma altura (antes fechava tudo). Aberta por outro caminho, a categoria continua com "Fechar".
- **Internet, TV e celular em quatro categorias:** "Internet residencial", "TV a cabo", "Celular (pós-pago)" e "Internet celular", todas no grupo Casa. As de fábrica "Internet e TV" e "Celular e telefone" passam a se chamar "Internet residencial" e "Celular (pós-pago)" para quem começa agora; quem já usa o app continua com os nomes que tem (renomeia em Ajustes, e os lançamentos acompanham) e recebe "TV a cabo" e "Internet celular" ao lado, uma vez só (`catsV` 103). Sugestão pela loja e pelo extrato: Sky e TV por assinatura em "TV a cabo", fibra e banda larga em "Internet residencial", operadora em "Celular (pós-pago)", pacote de dados em "Internet celular"; sem a categoria nova na lista, a sugestão cai na de antes (`VIZINHAS`). Contas fixas com esses nomes vão para o grupo Casa.
- Testes: `testes/categoria.test.js` (bloco v103) e `testes/telas/grupos_v103.py`.
- **Larguras de tela:** `testes/telas/larguras_v103.py` confere as telas principais em 320, 390, 414 (iPhone 11 Pro Max) e 440 px (iPhone 16 e 18 Pro Max): nada sai da tela nem cria rolagem lateral.
- **Revisão independente da v103** (sem diferença de soma): conta fixa com "TV" no meio do nome ("Apple TV", "Parcela da TV") não vai mais para Casa, só a conta chamada "TV"; "Tirar as que nunca usei" volta a oferecer as categorias de internet e celular; no extrato, "CLARO TV"/"OI TV" em débito automático vão para "TV a cabo" e pacote de dados para "Internet celular"; a pergunta por "telefone" acha "Celular (pós-pago)"; o grupo reaberto pelo "Voltar" mostra os números de agora.

## Versão 104

- **Conta fixa é gasto planejado e tem categoria.** Depois de paga (ou cobrada no cartão), soma na categoria dela pelo valor pago: "Gastos por categoria" do mês e do período, janela da categoria, limite, evolução, resumo do ano, grupos, "Para onde foi o dinheiro", alertas, perguntas, busca geral e filtro de Lançamentos. Conta não paga e desconto em folha não entram. O total das saídas e os saldos não mudam: a conta já estava neles.
- **Onde escolher:** campo "Categoria" no formulário da conta e Ajustes > "Categoria das contas fixas". Sem escolha, o nome indica (`Categoria.daConta`, regras `CONTAS_CAT`); sem pista, fica na linha "Contas fixas sem categoria", com atalho para escolher.
- **Onde fica gravado:** `config.catsContas` {chave do nome da conta: categoria}. Vale para todos os meses; nada é gravado na conta. Renomear a categoria leva a escolha junto; a cópia de segurança leva e restaura.
- **Código:** `catDaConta`, `contaGasto` (a conta vista como gasto, com `_conta`), `comContas`; `calc()` e `dadosPeriodo()` têm `GC` (gastos + contas pagas) e `gastosC` (o total). `G` e `gastos` continuam só com os gastos.
- **Grupos:** a conta segue a escolha feita em "Editar grupos"; senão o grupo da categoria; senão o nome.
- **Meta de gastos do mês** passa a contar as contas fixas pagas, mostra as duas partes e quanto ainda há a pagar. Quadros de comércios e produtos continuam só com as compras.
- Testes: `testes/categoria.test.js` (v104) e `testes/telas/contas_v104.py`.
- **Revisão independente da v104** (26.640 comparações com a v103 em saídas, saldos, faturas e previsão: nenhuma diferença; quadros por categoria fecham ao centavo). Corrigido: perguntas contam a conta no mês dela (paga adiantada entra, programada não), como na tela; lançar conta com nome já categorizado não apaga a escolha; a categoria só é gravada depois da conta; categoria renomeada leva as contas automáticas; nomes como "gaz", "internet pós-pago do celular", "wi-fi", plurais; conta paga mais cedo não vira alerta e a ainda não paga não aparece como queda; CSV, relatório para o imposto de renda, dízimos e viagem usam a categoria da conta; o editor e o formulário mostram a categoria por extenso.
