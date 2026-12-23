-- Grava um conjunto de mudanças de uma vez: ou entra tudo, ou nada. Vale o acesso de quem chama (RLS).
-- "antes" traz as linhas como a pessoa as viu; se alguma mudou em outro aparelho, nada é gravado.
create function public.gravar_lote(p_lote jsonb, p_hoje date) returns jsonb
language plpgsql security invoker set search_path = '' as $f$
declare t text; cols text; sets text; linhas jsonb; ids jsonb; n int;
begin
  if auth.uid() is null then raise exception 'sem_acesso' using errcode = '42501'; end if;
  foreach t in array array['contas','cartoes','categorias','lancamentos','orcamentos','metas','investimentos'] loop
    linhas := coalesce(p_lote->'antes'->t, '[]');
    if jsonb_array_length(linhas) > 0 then
      execute format('select count(*) from jsonb_array_elements($1) a join public.%I x on x.id = a->>''id'' where (to_jsonb(x) - array[''user_id'',''criado_em'',''rentabilidade'']) = (a - array[''user_id'',''criado_em'',''rentabilidade''])', t) into n using linhas;
      if n <> jsonb_array_length(linhas) then raise exception 'dados_mudaram' using errcode = 'P0001'; end if;
    end if;
  end loop;
  foreach t in array array['contas','cartoes','categorias','lancamentos','orcamentos','metas','investimentos'] loop
    linhas := coalesce(p_lote->'salvar'->t, '[]');
    if jsonb_array_length(linhas) > 0 then
      select string_agg(quote_ident(attname), ', ' order by attnum),
             string_agg(format('%1$I = excluded.%1$I', attname), ', ' order by attnum) filter (where attname <> 'id')
        into cols, sets from pg_catalog.pg_attribute
        where attrelid = format('public.%I', t)::regclass and attnum > 0 and not attisdropped and attname <> 'user_id';
      execute format('insert into public.%1$I (%2$s) select %2$s from jsonb_populate_recordset(null::public.%1$I, $1) on conflict (id) do update set %3$s', t, cols, sets) using linhas;
    end if;
    ids := coalesce(p_lote->'excluir'->t, '[]');
    if jsonb_array_length(ids) > 0 then
      execute format('delete from public.%I where id in (select jsonb_array_elements_text($1))', t) using ids;
    end if;
  end loop;
  return public.conferencia(p_hoje);
end $f$;
revoke all on function public.gravar_lote(jsonb, date) from public, anon;
grant execute on function public.gravar_lote(jsonb, date) to authenticated;
