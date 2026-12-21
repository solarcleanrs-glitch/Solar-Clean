-- Rehearsal only. Must be converted into a reviewed staging migration.
begin;
create table sc_private.cota_rotas_diaria (
 dia date not null,
 ator uuid not null,
 consultas integer not null check(consultas between 1 and 3),
 primary key(dia,ator)
);
alter table sc_private.cota_rotas_diaria enable row level security;
revoke all on sc_private.cota_rotas_diaria from public,anon,authenticated;
create function sc_private.consumir_cota_rotas(p_unidade text) returns boolean
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();d date:=(now() at time zone 'America/Sao_Paulo')::date;total integer;own_count integer;
begin
 if actor is null or p_unidade is null or p_unidade not in ('RS','SC') or not sc_private.sc_pode_gerir_unidade(p_unidade) then
  raise exception 'Acesso não autorizado' using errcode='42501';end if;
 -- Global cap across units and actors. Transaction lock prevents concurrent overrun.
 perform pg_catalog.pg_advisory_xact_lock(20261221,1);
 select coalesce(sum(consultas),0),coalesce(sum(consultas) filter(where ator=actor),0) into total,own_count
 from sc_private.cota_rotas_diaria where dia=d;
 if total>=12 or own_count>=3 then return false;end if;
 insert into sc_private.cota_rotas_diaria values(d,actor,1)
 on conflict(dia,ator) do update set consultas=sc_private.cota_rotas_diaria.consultas+1;
 return true;
end $$;
revoke all on function sc_private.consumir_cota_rotas(text) from public,anon,authenticated;
grant execute on function sc_private.consumir_cota_rotas(text) to authenticated;
create function public.sc_consumir_cota_rotas(p_unidade text) returns boolean
language sql security invoker set search_path='' as $$select sc_private.consumir_cota_rotas(p_unidade)$$;
revoke all on function public.sc_consumir_cota_rotas(text) from public,anon,authenticated;
grant execute on function public.sc_consumir_cota_rotas(text) to authenticated;
-- Minimal route context covers all appointments in the authorized unit, including
-- unclassified appointments. No names, phone numbers, prices or internal notes.
create function sc_private.rotas_contexto(p_unidade text,p_inicio date,p_fim date)
returns table(id text,cidade text,endereco text,unidade text,data date,hora time,duracao_min integer,status text)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or p_unidade is null or p_unidade not in ('RS','SC') or not sc_private.sc_pode_gerir_unidade(p_unidade) then raise exception 'Acesso não autorizado' using errcode='42501';end if;
 if p_inicio is null or p_fim is null or p_fim<p_inicio or p_fim-p_inicio>30 then raise exception 'Período inválido' using errcode='22023';end if;
 return query select e.id::text,e.cidade,e.endereco,e.unidade,e.data,e.hora,e.duracao_min,e.status
 from public.agenda_eventos e where e.unidade=p_unidade and e.data between p_inicio and p_fim and e.arquivado_em is null order by e.data,e.hora,e.id;
end $$;
revoke all on function sc_private.rotas_contexto(text,date,date) from public,anon,authenticated;
grant execute on function sc_private.rotas_contexto(text,date,date) to authenticated;
create function public.sc_rotas_contexto(p_unidade text,p_inicio date,p_fim date)
returns table(id text,cidade text,endereco text,unidade text,data date,hora time,duracao_min integer,status text)
language sql stable security invoker set search_path='' as $$select * from sc_private.rotas_contexto(p_unidade,p_inicio,p_fim)$$;
revoke all on function public.sc_rotas_contexto(text,date,date) from public,anon,authenticated;
grant execute on function public.sc_rotas_contexto(text,date,date) to authenticated;
commit;
