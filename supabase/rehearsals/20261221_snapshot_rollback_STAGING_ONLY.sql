-- Staging only. Capture metadata, not customer records. Schema not exposed via Data API.
create schema sc_rollback_20261221;
revoke all on schema sc_rollback_20261221 from public,anon,authenticated;
create table sc_rollback_20261221.sc_reverse_functions as select p.oid, pg_get_functiondef(p.oid) as ddl,format('%I.%I(%s)',n.nspname,p.proname,pg_get_function_identity_arguments(p.oid)) as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','sc_private') and p.prokind='f';
create table sc_rollback_20261221.sc_reverse_policies as select * from pg_policies where schemaname in ('public','sc_private','storage');
create table sc_rollback_20261221.sc_reverse_constraints as select conname,pg_get_constraintdef(oid) as ddl from pg_constraint where conrelid='public.sc_acessos'::regclass and conname in ('sc_acessos_papel_check','sc_acessos_check');
create table sc_rollback_20261221.sc_reverse_tables as select n.nspname,c.relname,c.oid from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','sc_private') and c.relkind='r';
alter table sc_rollback_20261221.sc_reverse_functions enable row level security;
revoke all on sc_rollback_20261221.sc_reverse_functions from public,anon,authenticated;
alter table sc_rollback_20261221.sc_reverse_policies enable row level security;
revoke all on sc_rollback_20261221.sc_reverse_policies from public,anon,authenticated;
alter table sc_rollback_20261221.sc_reverse_constraints enable row level security;
revoke all on sc_rollback_20261221.sc_reverse_constraints from public,anon,authenticated;
alter table sc_rollback_20261221.sc_reverse_tables enable row level security;
revoke all on sc_rollback_20261221.sc_reverse_tables from public,anon,authenticated;
