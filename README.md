# Finanças da casa

Aplicativo web de controle financeiro doméstico para duas pessoas. Registra entradas, contas fixas, gastos, reservas, investimentos e metas, mês a mês, e mostra quanto resta para gastar.

É uma página estática, sem etapa de build, que guarda os dados em um projeto [Supabase](https://supabase.com) com login e segurança por linha (RLS).

## Funções

- **Mês:** no topo, a faixa **Resta para gastar** com o quanto já foi usado das entradas, quanto falta em contas e o aviso de conta vencida ou perto de vencer. Abaixo, os totais de entradas, saídas, reservas, uso do débito e do crédito, com o valor do mês anterior e a variação em % (▲ verde quando melhora, ▼ ou ▲ vermelho quando piora), e o gráfico de para onde foi o dinheiro. Tocar no nome do mês abre a grade dos 12 meses com troca de ano. No celular, arrastar a tela para os lados troca de mês, e a tela se divide em **Resumo** e **Lançamentos**. No computador e no PDF aparece tudo junto.
- **Entradas:** salário, benefícios, auxílio-alimentação, 13º, férias, bônus e extras, com o percentual de cada uma.
- **Contas fixas:** aluguel, internet, luz, empréstimos e outras, com valor planejado e valor real, dia do vencimento, marcação de paga e cópia das contas do mês anterior (o dia de vencimento vai junto). As contas ficam em ordem de vencimento e mostram "Vence dia 10", "Vence em 2 dias" ou "Vencida há 3 dias", com a vencida marcada em vermelho.
- **Gastos:** categoria, forma de pagamento, essencial ou não, e de quem é o gasto. Com 4 ou mais gastos no mês aparecem a busca e os filtros por categoria, pessoa e forma de pagamento, com o total do que foi filtrado.
- **Cartão de crédito:** compra parcelada distribuída automaticamente pelos meses, com total da fatura por cartão.
- **Reservas e investimentos:** aportes e resgates por tipo, com total acumulado.
- **Metas:** valor guardado no mês, total acumulado e quanto falta.
- **Orçamento por categoria:** limite mensal por categoria, definido em Ajustes. A tela do mês avisa quando uma categoria passa de 80% do limite e quando estoura.
- **Quem lançou:** o topo mostra o nome de quem está logado, e cada lançamento guarda quem o fez e quem o alterou por último ("Lançado por Joel · alterado por Francimara"). Isso aparece nas listas, nos relatórios e no PDF.
- **Períodos:** visão por semana, mês, trimestre, semestre e ano, com as 5 maiores saídas (gastos e contas pagas), a categoria que mais pesou, entradas por tipo e saídas por quem lançou.
- **Exportar PDF:** resumo do mês ou do período pela impressão do navegador, em A4 com número de página.
- **Cópia de segurança:** em Ajustes, baixa um arquivo com todos os lançamentos de todos os anos e restaura a partir dele, sem duplicar nem apagar nada.
- **Instalar no celular:** no navegador, "Adicionar à tela inicial" abre o app em tela cheia, com ícone próprio. No celular, as abas Mês, Períodos e Ajustes ficam embaixo, ao alcance do polegar, o botão "+ Gasto" fica fixo logo acima delas e os formulários abrem de baixo para cima com o botão Salvar sempre visível.
- **Lançamentos fáceis de ler:** cada lançamento tem um ícone pela categoria e uma linha só com os detalhes ("Mercado · Débito · 15/12 · Joel"). Etiquetas ficam só para o que é exceção: parcela, essencial, resgate e situação da conta. "Lançado por" aparece só quando quem lançou não é a pessoa do gasto.
- **Tema:** em Ajustes, Automático (segue o celular), Claro ou Escuro. Vale só para o aparelho.
- **Ajustes:** seu nome no aplicativo, tema, listas editáveis de pessoas, categorias, formas de pagamento, cartões e tipos, orçamento por categoria e cópia de segurança.

## Estrutura

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Estrutura da página |
| `styles.css` | Estilos, com tema claro e escuro e layout de impressão |
| `app.js` | Lógica: telas, formulários, cálculos e comunicação com o Supabase |
| `config.js` | Endereço do projeto Supabase e chave publishable |
| `manifest.webmanifest` e `*.png` | Instalação na tela inicial do celular e ícones |
| `supabase.js` | Biblioteca oficial supabase-js 2.119.2, incluída para não depender de CDN |
| `schema.sql` | Tabelas, regras de acesso e atualização ao vivo |

Não há etapa de build nem dependências a instalar.

## Tecnologias

- HTML, CSS e JavaScript puros, sem framework
- Supabase: autenticação por e-mail e senha, banco Postgres, Row Level Security e Realtime
- GitHub Pages para hospedagem

## Como os dados são protegidos

- Sem login, o banco não devolve nem aceita nada.
- Mesmo com login, só lê e grava quem está na tabela `membros`.
- As regras são aplicadas pelo banco (RLS), não pelo navegador.
- A chave em `config.js` é a publishable, feita para ficar em código público. A chave secret nunca deve entrar neste repositório.
- O cadastro de novos usuários fica desligado no Supabase: só entra quem foi criado pelo painel.
- Os lançamentos ficam apenas no Supabase. Este repositório contém só o código.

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
- A sobra de um mês não passa para o mês seguinte.
- O mês de uma entrada, gasto ou reserva segue a data informada: um gasto com data 28/11 lançado com dezembro aberto entra em novembro. Na compra parcelada, a data define o mês da primeira parcela.
- Compra parcelada é gravada de uma vez: ou todas as parcelas entram, ou nenhuma.
- Se outra pessoa alterar ou excluir um lançamento enquanto você o edita, o app avisa e não grava por cima.
- Variação do mês: (valor do mês − valor do mês anterior) ÷ valor do mês anterior. Sem valor no mês anterior, aparece "Novo neste mês".
- Orçamento: compara os gastos da categoria no mês com o limite. Contas fixas não entram no orçamento por categoria.
- Vencimento: dia informado no mês da conta. Em meses mais curtos, dia 31 vira o último dia do mês. Conta paga nunca aparece como vencida. O vencimento só avisa; não muda nenhum total.
- Na visão por semana valem as datas: contas fixas entram pela data do pagamento e, de uma compra parcelada, só a primeira parcela.

## Problemas de conexão

- Se a internet falhar, o app mostra "Sem conexão" no topo e um aviso com "Tentar de novo" no lugar dos valores, e tenta de novo sozinho. Ele nunca mostra R$ 0,00 como se fosse real.
- Ao voltar para o app depois de mais de 30 segundos, os dados são recarregados.
