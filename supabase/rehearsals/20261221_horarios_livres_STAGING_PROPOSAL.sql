-- Proposal for isolated staging rehearsal only; not executed against hosted DB.
begin;
-- Dedicated least-privilege role for new YES/Elysia availability-only accounts.
alter table public.sc_acessos drop constraint sc_acessos_papel_check,drop constraint sc_acessos_check;
alter table public.sc_acessos add constraint sc_acessos_papel_check
 check(papel in ('gestor','gestor_unidade','tecnico','financeiro','parceiro','parceiro_horarios')),
 add constraint sc_acessos_check check((papel in ('parceiro','parceiro_horarios'))=(parceiro_id is not null));
do $$declare definition text;patched text;begin
 definition:=pg_get_functiondef('sc_private.acesso_operacional()'::regprocedure);
 patched:=replace(definition,$old$role_name='parceiro' and not exists$old$,$new$role_name in ('parceiro','parceiro_horarios') and not exists$new$);
 patched:=replace(patched,$old$'agenda_read',operational$old$,$new$'agenda_read',(operational or (role_name='parceiro_horarios' and cardinality(units)>0))$new$);
 if definition=patched or position($q$role_name in ('parceiro','parceiro_horarios') and not exists$q$ in patched)=0 or position($q$role_name='parceiro_horarios' and cardinality(units)>0$q$ in patched)=0 then raise exception 'Capability source drift';end if;
 execute patched;
end $$;
create table public.sc_horarios_operacao (
 unidade text not null check(unidade in ('RS','SC')),
 dia_semana integer not null check(dia_semana between 1 and 7),
 inicio time not null,
 fim time not null,
 margem_min integer not null default 30 check(margem_min between 0 and 180),
 primary key(unidade,dia_semana,inicio),
 check(fim>inicio)
);
alter table public.sc_horarios_operacao enable row level security;
revoke all on public.sc_horarios_operacao from public,anon,authenticated;
grant select,insert,update,delete on public.sc_horarios_operacao to authenticated;
create policy sc_horarios_gestor on public.sc_horarios_operacao for all to authenticated
 using (public.sc_pode_gerir_unidade(unidade)) with check(public.sc_pode_gerir_unidade(unidade));

-- Shared availability necessarily checks all jobs for the allowed unit. The private
-- function returns ONLY open intervals; no bookings, names, addresses or partner IDs.
create function sc_private.horarios_livres(p_unidade text,p_inicio date,p_fim date,p_duracao integer)
returns table(data date,hora time,duracao_min integer,margem_min integer)
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();role_name text;partner uuid;
begin
 if actor is null then raise exception 'Autenticação necessária' using errcode='42501';end if;
 if p_unidade is null or p_unidade not in ('RS','SC') or p_inicio is null or p_fim is null
 or p_fim<p_inicio or p_fim-p_inicio>30 or p_duracao is null or p_duracao not between 15 and 480
 then raise exception 'Intervalo ou duração inválidos' using errcode='22023';end if;
 select a.papel,a.parceiro_id into role_name,partner from public.sc_acessos a
 join public.crm_usuarios u on u.user_id=a.user_id where a.user_id=actor and a.ativo;
 if role_name is null or role_name not in ('gestor','gestor_unidade','parceiro','parceiro_horarios') or
 (role_name<>'gestor' and not exists(select 1 from public.sc_acesso_unidades u where u.user_id=actor and u.unidade=p_unidade))
 or (role_name in ('parceiro','parceiro_horarios') and not exists(select 1 from public.sc_parceiros p where p.id=partner and p.ativo))
 then raise exception 'Unidade indisponível para esta conta' using errcode='42501';end if;
 return query
 with candidates as (
  select day::date as d,slot::timestamp as s,max(h.margem_min) as buffer
  from generate_series(p_inicio::timestamp,p_fim::timestamp,interval '1 day') day
  join public.sc_horarios_operacao h on h.unidade=p_unidade and h.dia_semana=extract(isodow from day)
  cross join lateral generate_series(day::date+h.inicio,day::date+h.fim-make_interval(mins=>p_duracao),interval '30 minutes') slot
  where slot>=(now() at time zone 'America/Sao_Paulo')
  group by day::date,slot::timestamp
 ),free as (
  select c.* from candidates c where not exists(
   select 1 from public.agenda_eventos e where e.unidade=p_unidade and e.arquivado_em is null and e.status<>'Cancelado'
   and e.data between c.d-1 and c.d+1
   and e.data+e.hora < c.s+make_interval(mins=>p_duracao+c.buffer)
   and e.data+e.hora+make_interval(mins=>e.duracao_min+c.buffer)>c.s
  )
 )
 select f.d,f.s::time,p_duracao,max(f.buffer) from free f group by f.d,f.s order by f.d,f.s;
end $$;
revoke all on function sc_private.horarios_livres(text,date,date,integer) from public,anon,authenticated;
grant execute on function sc_private.horarios_livres(text,date,date,integer) to authenticated;
create function public.sc_horarios_livres(p_unidade text,p_inicio date,p_fim date,p_duracao integer)
returns table(data date,hora time,duracao_min integer,margem_min integer)
language sql stable security invoker set search_path='' as $$
 select * from sc_private.horarios_livres(p_unidade,p_inicio,p_fim,p_duracao)
$$;
revoke all on function public.sc_horarios_livres(text,date,date,integer) from public,anon,authenticated;
grant execute on function public.sc_horarios_livres(text,date,date,integer) to authenticated;
commit;
