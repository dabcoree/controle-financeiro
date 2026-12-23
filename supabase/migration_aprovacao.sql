-- ============================================================================
-- Finance Control — Cadastro público + aprovação do admin
-- ============================================================================

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nome text,
  role text not null default 'user',
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

-- Funções auxiliares (security definer evita recursão de RLS ao checar o próprio perfil)
create or replace function is_admin()
returns boolean language sql security definer set search_path = public stable as $$
  select coalesce((select role = 'admin' from profiles where id = auth.uid()), false);
$$;

create or replace function is_approved()
returns boolean language sql security definer set search_path = public stable as $$
  select coalesce((select approved from profiles where id = auth.uid()), false);
$$;

-- Cria automaticamente um perfil (pendente) sempre que alguém se cadastra
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, nome, role, approved)
  values (new.id, new.email, new.raw_user_meta_data->>'nome', 'user', false)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Políticas de profiles: usuário vê/atualiza o próprio; admin vê/atualiza todos
drop policy if exists "profiles_select" on profiles;
create policy "profiles_select" on profiles for select
  using (id = auth.uid() or is_admin());

drop policy if exists "profiles_update" on profiles;
create policy "profiles_update" on profiles for update
  using (is_admin())
  with check (is_admin());

-- Exige aprovação para ler/gravar dados financeiros nas 7 tabelas existentes
do $$
declare
  t text;
begin
  foreach t in array array['contas','cartoes','categorias','lancamentos','orcamentos','metas','investimentos']
  loop
    execute format('drop policy if exists "select_own" on %I', t);
    execute format('create policy "select_own" on %I for select using (user_id = auth.uid() and is_approved())', t);
    execute format('drop policy if exists "insert_own" on %I', t);
    execute format('create policy "insert_own" on %I for insert with check (user_id = auth.uid() and is_approved())', t);
    execute format('drop policy if exists "update_own" on %I', t);
    execute format('create policy "update_own" on %I for update using (user_id = auth.uid() and is_approved()) with check (user_id = auth.uid() and is_approved())', t);
    execute format('drop policy if exists "delete_own" on %I', t);
    execute format('create policy "delete_own" on %I for delete using (user_id = auth.uid() and is_approved())', t);
  end loop;
end $$;

-- Garante que o admin existente já tenha (troque o e-mail abaixo antes de rodar) um perfil aprovado como admin
insert into profiles (id, email, nome, role, approved)
select id, email, coalesce(raw_user_meta_data->>'nome', email), 'admin', true
from auth.users
where email = 'SEU_EMAIL_DE_ADMIN'
on conflict (id) do update set role = 'admin', approved = true;
