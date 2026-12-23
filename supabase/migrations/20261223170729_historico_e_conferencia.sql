-- Histórico de alterações: só o banco escreve; cada pessoa lê o próprio.
create table public.historico (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tabela text not null,
  registro_id text not null,
  acao text not null check (acao in ('incluir','alterar','excluir')),
  antes jsonb,
  depois jsonb,
  criado_em timestamptz not null default now()
);
create index historico_user_id_idx on public.historico (user_id, id desc);
alter table public.historico enable row level security;
revoke all on public.historico from anon, authenticated;
grant select on public.historico to authenticated;
create policy "select_own" on public.historico for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));

create function private.registrar_historico() returns trigger
language plpgsql security definer set search_path = '' as $f$
declare a jsonb; d jsonb; dono uuid;
begin
  if tg_op <> 'INSERT' then a := to_jsonb(old); dono := old.user_id; end if;
  if tg_op <> 'DELETE' then d := to_jsonb(new); dono := new.user_id; end if;
  if a is not distinct from d then return null; end if;
  -- Ao excluir um usuário, os dados dele saem em cascata e não há mais dono para o registro.
  if not exists (select 1 from auth.users where id = dono) then return null; end if;
  insert into public.historico (user_id, tabela, registro_id, acao, antes, depois)
  values (dono, tg_table_name, coalesce(d->>'id', a->>'id'),
    case tg_op when 'INSERT' then 'incluir' when 'UPDATE' then 'alterar' else 'excluir' end,
    a - 'user_id', d - 'user_id');
  return null;
end $f$;
revoke all on function private.registrar_historico() from public, anon, authenticated;

create trigger historico after insert or update or delete on public.contas for each row execute function private.registrar_historico();
create trigger historico after insert or update or delete on public.cartoes for each row execute function private.registrar_historico();
create trigger historico after insert or update or delete on public.categorias for each row execute function private.registrar_historico();
create trigger historico after insert or update or delete on public.lancamentos for each row execute function private.registrar_historico();
create trigger historico after insert or update or delete on public.orcamentos for each row execute function private.registrar_historico();
create trigger historico after insert or update or delete on public.metas for each row execute function private.registrar_historico();
create trigger historico after insert or update or delete on public.investimentos for each row execute function private.registrar_historico();

-- Regras que o banco passa a garantir, venha a gravação de onde vier.
alter table public.lancamentos
  add constraint lancamentos_valor_positivo check (valor > 0),
  add constraint lancamentos_tipo_valido check (tipo in ('receita','despesa','transferencia')),
  add constraint lancamentos_status_valido check (status in ('pago','pendente')),
  add constraint lancamentos_competencia_valida check (competencia ~ '^\d{4}-(0[1-9]|1[0-2])$');

-- Saldos, totais por mês e faturas calculados no servidor, para o aplicativo conferir as próprias contas.
create function public.conferencia(p_hoje date) returns jsonb
language sql stable security invoker set search_path = '' as $f$
  select jsonb_build_object(
    'lancamentos', (select count(*) from public.lancamentos),
    'saldos', (select coalesce(jsonb_object_agg(c.id, c.saldo_inicial + coalesce((
        select sum(case
          when l.tipo = 'transferencia' then case when l.data > p_hoje then 0 else
            (case when l.conta_destino_id = c.id then l.valor else 0 end) - (case when l.conta_id = c.id then l.valor else 0 end) end
          when l.status <> 'pago' or l.conta_id is distinct from c.id or l.forma_pagamento is not distinct from 'credito' then 0
          when l.tipo = 'receita' then l.valor else -l.valor end)
        from public.lancamentos l where l.conta_id = c.id or l.conta_destino_id = c.id), 0)), '{}') from public.contas c),
    'meses', (select coalesce(jsonb_object_agg(m.competencia, jsonb_build_object('entradas', m.e, 'gastos', m.g)), '{}') from (
        select competencia, coalesce(sum(valor) filter (where tipo = 'receita'), 0) e, coalesce(sum(valor) filter (where tipo = 'despesa'), 0) g
        from public.lancamentos group by competencia) m),
    'faturas', (select coalesce(jsonb_object_agg(f.k, f.aberto), '{}') from (
        select cartao_id || '|' || competencia k,
          greatest(0, coalesce(sum(valor) filter (where tipo = 'despesa'), 0) - coalesce(sum(valor) filter (where tipo = 'transferencia'), 0)) aberto
        from public.lancamentos where cartao_id is not null group by cartao_id, competencia) f))
$f$;
revoke all on function public.conferencia(date) from public, anon;
grant execute on function public.conferencia(date) to authenticated;
