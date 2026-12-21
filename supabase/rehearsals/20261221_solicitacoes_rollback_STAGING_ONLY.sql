-- ROLLBACK IMEDIATO exclusivamente para a candidata de homologação.
-- NÃO executar automaticamente, nem no oficial. Exige fila vazia e ausência de
-- vínculos novos. Se já houve uso, interromper; conservar dados e guardas.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';
lock table public.sc_solicitacoes_parceiros,public.agenda_eventos,public.sc_clientes_escopos,public.sc_horarios_operacao,public.sc_regras_duracao in access exclusive mode;
do $$
begin
 if exists(select 1 from public.sc_solicitacoes_parceiros)
 or exists(select 1 from public.agenda_eventos where client_key like 'solicitacao:%')
 or exists(select 1 from public.sc_clientes_escopos where legacy_client_key like 'solicitacao:%')
 then raise exception 'Rollback imediato bloqueado: preservar solicitações e vínculos; usar contenção sem perda';end if;
end $$;
-- Remover os endpoints antes das dependências. Sem CASCADE.
drop function public.sc_solicitacao_confirmar(uuid,text,boolean);
drop function public.sc_solicitacao_recusar(uuid,text);
drop function public.sc_solicitacao_listar(text);
drop function public.sc_solicitacao_enviar(uuid,text,text,text,text,text,text,integer,integer,date,time,integer);
drop function public.sc_solicitacao_opcoes(text,text,integer,integer,date,date);
drop function sc_private.solicitacao_confirmar(uuid,text,boolean);
drop function sc_private.solicitacao_recusar(uuid,text);
drop function sc_private.solicitacao_listar(text);
drop function sc_private.solicitacao_enviar(uuid,text,text,text,text,text,text,integer,integer,date,time,integer);
drop function sc_private.solicitacao_opcoes(text,text,integer,integer,date,date);
drop function sc_private.solicitacao_duracao(text,text,integer,integer);
drop function sc_private.solicitacao_parceiro(text);
drop table public.sc_solicitacoes_parceiros;
drop trigger sc_agenda_margem on public.agenda_eventos;
drop trigger sc_horarios_margem on public.sc_horarios_operacao;
drop trigger sc_agenda_serializar on public.agenda_eventos;
drop trigger sc_horarios_serializar on public.sc_horarios_operacao;
drop trigger sc_duracao_serializar on public.sc_regras_duracao;
alter table public.agenda_eventos drop constraint sc_agenda_sem_conflito_rs,drop constraint sc_agenda_sem_conflito_sc;
drop function sc_private.agenda_verificar_margem();
drop function sc_private.horarios_verificar_margem();
drop function sc_private.agenda_serializar();
drop table sc_private.agenda_mutex;
-- Restaurar corpo anterior, preservar OID, grants e owner via CREATE OR REPLACE.
create or replace function sc_private.horarios_livres(p_unidade text,p_inicio date,p_fim date,p_duracao integer)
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
commit;
