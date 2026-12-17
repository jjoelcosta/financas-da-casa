# Finanças da casa

Aplicativo web de controle financeiro doméstico para duas pessoas. Registra entradas, contas fixas, gastos, reservas, investimentos e metas, mês a mês, e mostra quanto resta para gastar.

É uma página estática, sem etapa de build, que guarda os dados em um projeto [Supabase](https://supabase.com) com login e segurança por linha (RLS).

## Funções

- **Mês:** totais de entradas, saídas, reservas, uso do débito e do crédito, com comparação ao mês anterior e gráfico do restante para gastar.
- **Entradas:** salário, benefícios, auxílio-alimentação, 13º, férias, bônus e extras, com o percentual de cada uma.
- **Contas fixas:** valor planejado e valor real, marcação de paga e cópia das contas do mês anterior.
- **Gastos:** categoria, forma de pagamento, essencial ou não, e quem lançou.
- **Cartão de crédito:** compra parcelada distribuída automaticamente pelos meses, com total da fatura por cartão.
- **Reservas e investimentos:** aportes e resgates por tipo, com total acumulado.
- **Metas:** valor guardado no mês, total acumulado e quanto falta.
- **Períodos:** visão por semana, mês, trimestre, semestre e ano, com as maiores saídas e a categoria que mais pesou.
- **Exportar PDF:** resumo do mês ou do período pela impressão do navegador, em A4 com número de página.
- **Instalar no celular:** no navegador, "Adicionar à tela inicial" abre o app em tela cheia, com ícone próprio.
- **Ajustes:** listas editáveis de pessoas, categorias, formas de pagamento, cartões e tipos.

## Estrutura

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Estrutura da página |
| `styles.css` | Estilos, com tema claro e escuro e layout de impressão |
| `app.js` | Lógica: telas, formulários, cálculos e comunicação com o Supabase |
| `config.js` | Endereço do projeto Supabase e chave publishable |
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
- Os lançamentos ficam apenas no Supabase. Este repositório contém só o código.

## Como montar a sua própria instância

1. Crie um projeto no Supabase.
2. Troque os e-mails no final do `schema.sql` e rode o arquivo no SQL Editor.
3. Em Authentication, crie um usuário para cada pessoa e desligue o cadastro de novos usuários.
4. Coloque a Project URL e a chave publishable no `config.js`.
5. Publique a pasta em qualquer hospedagem de site estático.

Para testar no computador: `npx serve .` dentro da pasta. Sem o `config.js` preenchido, o aplicativo abre em modo de demonstração e não salva nada.

## Regras de cálculo

- Saídas do mês = gastos + contas fixas pagas + reservas e investimentos.
- Conta fixa só entra nas saídas depois de marcada como paga. As demais aparecem em "Contas ainda a pagar".
- Compra no crédito entra como gasto no mês de cada parcela. Não lance a fatura do cartão como conta fixa, para não contar duas vezes.
- A sobra de um mês não passa para o mês seguinte.
- O mês de uma entrada, gasto ou reserva segue a data informada: um gasto com data 28/11 lançado com dezembro aberto entra em novembro. Na compra parcelada, a data define o mês da primeira parcela.
- Compra parcelada é gravada de uma vez: ou todas as parcelas entram, ou nenhuma.
- Se outra pessoa alterar ou excluir um lançamento enquanto você o edita, o app avisa e não grava por cima.
