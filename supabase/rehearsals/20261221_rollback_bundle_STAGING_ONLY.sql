-- Staging only, immediate rollback before any operational writes. Never run in production.
begin;
set local lock_timeout='3s';
do $reverse$ declare r record; defs text; ct bigint; begin
-- Stop if any additive table contains operational data. No implicit deletes.
for r in select n.nspname,c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','sc_private') and c.relkind='r' and not exists(select 1 from sc_rollback_20261221.sc_reverse_tables b where b.oid=c.oid) loop
 if (r.nspname||'.'||r.relname) not in ('sc_private.midias_gerencia','sc_private.campo_vistoria_ids','sc_private.campo_vistoria_operacoes','sc_private.cota_rotas_diaria','public.sc_horarios_operacao','public.sc_regras_duracao') then raise exception 'Unexpected new table';end if;
 execute format('select count(*) from %I.%I',r.nspname,r.relname) into ct;if ct<>0 then raise exception 'New table not empty: %.%',r.nspname,r.relname;end if;
end loop;
execute 'drop trigger sc_validar_reserva_gerencia on public.vistorias';
for r in select p.* from pg_policies p where p.schemaname in ('public','sc_private','storage') and not exists(select 1 from sc_rollback_20261221.sc_reverse_policies b where (b.schemaname,b.tablename,b.policyname)=(p.schemaname,p.tablename,p.policyname)) loop
 execute format('drop policy %I on %I.%I',r.policyname,r.schemaname,r.tablename);
end loop;
for r in select b.* from sc_rollback_20261221.sc_reverse_policies b join pg_policies p using(schemaname,tablename,policyname) where (b.qual,b.with_check) is distinct from (p.qual,p.with_check) loop
 execute format('alter policy %I on %I.%I%s%s',r.policyname,r.schemaname,r.tablename,case when r.qual is not null then ' using ('||r.qual||')' else '' end,case when r.with_check is not null then ' with check ('||r.with_check||')' else '' end);
end loop;
for r in select b.ddl from sc_rollback_20261221.sc_reverse_functions b join pg_proc p on p.oid=b.oid where pg_get_functiondef(p.oid)<>b.ddl loop execute r.ddl;end loop;
execute 'alter table public.sc_acessos drop constraint sc_acessos_papel_check, drop constraint sc_acessos_check';
for r in select * from sc_rollback_20261221.sc_reverse_constraints loop execute format('alter table public.sc_acessos add constraint %I %s',r.conname,r.ddl);end loop;
select string_agg(format('%I.%I(%s)',n.nspname,p.proname,pg_get_function_identity_arguments(p.oid)),',') into defs from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','sc_private') and p.prokind='f' and not exists(select 1 from sc_rollback_20261221.sc_reverse_functions b where b.oid=p.oid);
if defs is null then raise exception 'Missing new functions';end if;execute 'drop function '||defs;
execute 'drop table sc_private.midias_gerencia,sc_private.campo_vistoria_ids,sc_private.campo_vistoria_operacoes,sc_private.cota_rotas_diaria,public.sc_horarios_operacao,public.sc_regras_duracao';
-- Compare exact catalog definitions, policy settings, and relation identities.
if exists(select 1 from sc_rollback_20261221.sc_reverse_functions b left join pg_proc p on p.oid=b.oid where p.oid is null or pg_get_functiondef(p.oid)<>b.ddl) or exists(select * from sc_rollback_20261221.sc_reverse_policies except select * from pg_policies where schemaname in ('public','sc_private','storage')) or exists(select * from pg_policies where schemaname in ('public','sc_private','storage') except select * from sc_rollback_20261221.sc_reverse_policies) or exists(select 1 from sc_rollback_20261221.sc_reverse_constraints b left join pg_constraint c on c.conrelid='public.sc_acessos'::regclass and c.conname=b.conname where c.oid is null or pg_get_constraintdef(c.oid)<>b.ddl) then raise exception 'Catalog mismatch after reverse';end if;
end $reverse$;
-- Keep audit snapshot private; do not drop automatically.
commit;
