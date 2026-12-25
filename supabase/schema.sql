-- ============================================================================
-- Finance Control — Schema Supabase
-- Só para um banco vazio: Supabase Dashboard > SQL Editor > New query > Run. Depois, migration_aprovacao.sql e a pasta migrations, em ordem.
-- ============================================================================

-- Num banco em uso, este script desligaria a exigência de aprovação. Por isso ele para aqui.
do $$ begin
  if to_regclass('public.profiles') is not null then raise exception 'Este banco já está em uso: não rode o schema.sql de novo.'; end if;
end $$;

create table if not exists contas (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  nome text not null,
  instituicao text,
  tipo text not null,
  saldo_inicial numeric not null default 0,
  status text not null default 'ativo',
  cor text
);

create table if not exists cartoes (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  nome text not null,
  banco text,
  limite numeric not null default 0,
  dia_fechamento int not null default 1,
  dia_vencimento int not null default 1,
  cor text,
  status text not null default 'ativo'
);

create table if not exists categorias (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  nome text not null,
  tipo text not null,
  status text not null default 'ativo',
  subcategorias jsonb not null default '[]'::jsonb
);

create table if not exists lancamentos (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  tipo text not null,
  descricao text not null,
  valor numeric not null,
  data date not null,
  competencia text not null,
  categoria_id text,
  subcategoria_id text,
  conta_id text,
  conta_destino_id text,
  forma_pagamento text,
  cartao_id text,
  status text not null default 'pendente',
  fixo_variavel text,
  observacao text,
  parcelamento_id text,
  parcela_atual int,
  parcela_total int,
  parcela_valor_total_compra numeric,
  criado_em timestamptz not null default now()
);

create table if not exists orcamentos (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  competencia text not null,
  categoria_id text not null,
  valor_previsto numeric not null
);

create table if not exists metas (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  nome text not null,
  valor_objetivo numeric not null,
  valor_atual numeric not null default 0,
  data_limite date,
  categoria text,
  observacao text
);

create table if not exists investimentos (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  nome text not null,
  tipo text not null,
  instituicao text,
  valor_investido numeric not null,
  valor_atual numeric not null,
  data date not null,
  rentabilidade numeric
);

-- Índices para acelerar consultas por usuário
create index if not exists idx_contas_user on contas(user_id);
create index if not exists idx_cartoes_user on cartoes(user_id);
create index if not exists idx_categorias_user on categorias(user_id);
create index if not exists idx_lancamentos_user on lancamentos(user_id);
create index if not exists idx_orcamentos_user on orcamentos(user_id);
create index if not exists idx_metas_user on metas(user_id);
create index if not exists idx_investimentos_user on investimentos(user_id);

-- ============================================================================
-- Row Level Security: cada usuário só enxerga e altera os próprios dados
-- ============================================================================
alter table contas enable row level security;
alter table cartoes enable row level security;
alter table categorias enable row level security;
alter table lancamentos enable row level security;
alter table orcamentos enable row level security;
alter table metas enable row level security;
alter table investimentos enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['contas','cartoes','categorias','lancamentos','orcamentos','metas','investimentos']
  loop
    execute format('drop policy if exists "select_own" on %I', t);
    execute format('create policy "select_own" on %I for select using (user_id = auth.uid())', t);
    execute format('drop policy if exists "insert_own" on %I', t);
    execute format('create policy "insert_own" on %I for insert with check (user_id = auth.uid())', t);
    execute format('drop policy if exists "update_own" on %I', t);
    execute format('create policy "update_own" on %I for update using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('drop policy if exists "delete_own" on %I', t);
    execute format('create policy "delete_own" on %I for delete using (user_id = auth.uid())', t);
  end loop;
end $$;
