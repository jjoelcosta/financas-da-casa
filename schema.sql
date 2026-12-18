-- Finanças da casa: estrutura do banco no Supabase.
-- Rode este arquivo inteiro UMA vez no SQL Editor do seu projeto Supabase.
-- Antes de rodar, troque os e-mails do final pelos e-mails de login de quem vai usar.

-- Quem pode usar o aplicativo (lista de e-mails autorizados).
create table public.membros (
  email text primary key
);

-- Todos os lançamentos: entradas, gastos, contas, reservas, metas e ajustes.
create table public.registros (
  id    text primary key,
  col   text not null,        -- entradas | gastos | contas | reservas | metas | movs | config
  ano   integer,              -- preenchido em entradas, gastos e contas
  dados jsonb not null
);
create index registros_col_ano on public.registros (col, ano);

alter table public.membros   enable row level security;
alter table public.registros enable row level security;

-- Verdadeiro quando o usuário logado está na lista de membros.
create function public.e_membro() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.membros m
    where lower(m.email) = lower(auth.jwt() ->> 'email')
  );
$$;
revoke execute on function public.e_membro() from public, anon;
grant  execute on function public.e_membro() to authenticated;

-- Só membros logados leem e gravam. Visitante sem login não acessa nada.
revoke all on public.registros from anon;
revoke all on public.membros   from anon, authenticated, service_role;
grant select, insert, update, delete on public.registros to authenticated;
-- Backup mensal automático (GitHub Actions com a chave secret): só leitura.
grant select on public.registros to service_role;
-- o Supabase dá todos os direitos ao service_role em tabelas novas: a chave do backup fica só com leitura
revoke insert, update, delete on public.registros from service_role;
-- Ninguém pela API esvazia a tabela nem cria gatilhos ou referências nela.
revoke truncate, references, trigger on public.registros from authenticated, service_role;

create policy "membros leem e gravam"
  on public.registros for all to authenticated
  using (public.e_membro())
  with check (public.e_membro());

-- Atualização ao vivo entre os dispositivos.
alter publication supabase_realtime add table public.registros;

-- TROQUE pelos e-mails de login autorizados.
insert into public.membros (email) values
  ('pessoa1@exemplo.com'),
  ('pessoa2@exemplo.com');
