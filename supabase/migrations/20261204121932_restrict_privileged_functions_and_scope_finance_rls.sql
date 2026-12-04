-- Preserve signup and RLS trigger dependencies while restricting client access.
create schema private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

alter function public.is_admin() set schema private;
alter function public.is_approved() set schema private;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select role = 'admin' from public.profiles where id = (select auth.uid())),
    false
  );
$$;

create or replace function private.is_approved()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select approved from public.profiles where id = (select auth.uid())),
    false
  );
$$;

revoke execute on function private.is_admin(), private.is_approved()
  from public, anon;
grant execute on function private.is_admin(), private.is_approved()
  to authenticated, service_role;

revoke execute on function public.handle_new_user(), public.rls_auto_enable()
  from public, anon, authenticated;

alter policy delete_own on public.cartoes to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy insert_own on public.cartoes to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy select_own on public.cartoes to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy update_own on public.cartoes to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()))
  with check (user_id = (select auth.uid()) and (select private.is_approved()));

alter policy delete_own on public.categorias to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy insert_own on public.categorias to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy select_own on public.categorias to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy update_own on public.categorias to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()))
  with check (user_id = (select auth.uid()) and (select private.is_approved()));

alter policy delete_own on public.contas to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy insert_own on public.contas to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy select_own on public.contas to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy update_own on public.contas to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()))
  with check (user_id = (select auth.uid()) and (select private.is_approved()));

alter policy delete_own on public.investimentos to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy insert_own on public.investimentos to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy select_own on public.investimentos to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy update_own on public.investimentos to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()))
  with check (user_id = (select auth.uid()) and (select private.is_approved()));

alter policy delete_own on public.lancamentos to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy insert_own on public.lancamentos to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy select_own on public.lancamentos to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy update_own on public.lancamentos to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()))
  with check (user_id = (select auth.uid()) and (select private.is_approved()));

alter policy delete_own on public.metas to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy insert_own on public.metas to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy select_own on public.metas to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy update_own on public.metas to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()))
  with check (user_id = (select auth.uid()) and (select private.is_approved()));

alter policy delete_own on public.orcamentos to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy insert_own on public.orcamentos to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy select_own on public.orcamentos to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()));
alter policy update_own on public.orcamentos to authenticated
  using (user_id = (select auth.uid()) and (select private.is_approved()))
  with check (user_id = (select auth.uid()) and (select private.is_approved()));

alter policy profiles_select on public.profiles to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

alter policy profiles_update on public.profiles to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Abort if authentication or trigger dependencies are not in the expected state.
do $$
begin
  if has_function_privilege('anon', 'private.is_admin()', 'EXECUTE')
    or has_function_privilege('anon', 'private.is_approved()', 'EXECUTE')
    or has_function_privilege('anon', 'public.handle_new_user()', 'EXECUTE')
    or has_function_privilege('anon', 'public.rls_auto_enable()', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.handle_new_user()', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.rls_auto_enable()', 'EXECUTE')
    or not has_function_privilege('authenticated', 'private.is_admin()', 'EXECUTE')
    or not has_function_privilege('authenticated', 'private.is_approved()', 'EXECUTE')
  then
    raise exception 'Finance Control function permissions do not match expectations';
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgfoid = 'public.handle_new_user()'::regprocedure
      and tgrelid = 'auth.users'::regclass and tgenabled = 'O'
  ) or not exists (
    select 1 from pg_event_trigger
    where evtfoid = 'public.rls_auto_enable()'::regprocedure and evtenabled = 'O'
  ) then
    raise exception 'Finance Control expected triggers are not enabled';
  end if;
end;
$$;
