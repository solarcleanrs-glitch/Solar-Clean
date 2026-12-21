-- Isolated staging proposal; no seed values; never execute on production.
begin;
create table public.sc_regras_duracao (
 unidade text not null check(unidade in ('RS','SC')),
 servico text not null check(servico in ('limpeza','limpeza_revisao','vistoria')),
 base_min integer not null check(base_min between 0 and 480),
 seg_por_placa integer not null check(seg_por_placa between 0 and 7200),
 primary key(unidade,servico),
 check(base_min>0 or seg_por_placa>0)
);
alter table public.sc_regras_duracao enable row level security;
revoke all on public.sc_regras_duracao from public,anon,authenticated;
grant select,insert,update on public.sc_regras_duracao to authenticated;
create policy sc_regras_duracao_gestor on public.sc_regras_duracao for all to authenticated
 using(public.sc_pode_gerir_unidade(unidade)) with check(public.sc_pode_gerir_unidade(unidade));
commit;
