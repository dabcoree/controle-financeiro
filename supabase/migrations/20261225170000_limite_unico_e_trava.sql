-- Um limite por categoria em cada mês. A checagem fica para o fim da transação: trocar um limite por outro no mesmo lote continua valendo.
alter table public.orcamentos add constraint orcamentos_um_por_mes unique (user_id, competencia, categoria_id) deferrable initially deferred;

-- gravar_lote: segura as linhas conferidas até o fim, para duas gravações no mesmo instante não passarem juntas.
do $do$
declare f text := pg_get_functiondef('public.gravar_lote(jsonb,date)'::regprocedure);
  antigo text := $a$select count(*) from jsonb_array_elements($1) a join public.%I x on x.id = a->>''id'' where (to_jsonb(x) - array[''user_id'',''criado_em'',''rentabilidade'']) = (a - array[''user_id'',''criado_em'',''rentabilidade''])'$a$;
  novo text := $a$select count(*) from (select 1 from jsonb_array_elements($1) a join public.%I x on x.id = a->>''id'' where (to_jsonb(x) - array[''user_id'',''criado_em'',''rentabilidade'']) = (a - array[''user_id'',''criado_em'',''rentabilidade'']) order by x.id for update of x) z'$a$;
begin
  if position(antigo in f) = 0 then raise exception 'gravar_lote está diferente do esperado'; end if;
  execute replace(f, antigo, novo);
end $do$;
