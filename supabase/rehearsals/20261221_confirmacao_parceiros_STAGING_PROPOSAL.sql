-- CANDIDATA SOMENTE; requer fase 1, UUID agenda e ensaio restaurado.
begin;
-- Um mutex transacional compartilhado por TODOS os escritores da agenda,
-- inclusive os fluxos legados, e pelas duas configurações. Atualização real
-- (não só advisory lock) impede snapshot antigo em REPEATABLE READ.
create table sc_private.agenda_mutex(id integer primary key check(id=1), rev bigint not null);
insert into sc_private.agenda_mutex values(1,0);
alter table sc_private.agenda_mutex enable row level security;
revoke all on sc_private.agenda_mutex from public,anon,authenticated;
create function sc_private.agenda_serializar() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update sc_private.agenda_mutex set rev=rev+1 where id=1;
 return null;
end $$;
revoke all on function sc_private.agenda_serializar() from public,anon,authenticated;
-- A instalação bloqueia escritores enquanto cria a proteção. Não alterar dados.
lock table public.agenda_eventos,public.sc_horarios_operacao,public.sc_regras_duracao in share row exclusive mode;
create trigger sc_agenda_serializar before insert or update or delete on public.agenda_eventos
 for each statement execute function sc_private.agenda_serializar();
create trigger sc_horarios_serializar before insert or update or delete on public.sc_horarios_operacao
 for each statement execute function sc_private.agenda_serializar();
create trigger sc_duracao_serializar before insert or update or delete on public.sc_regras_duracao
 for each statement execute function sc_private.agenda_serializar();
-- Início congelado para não revalidar conflitos antigos. Dois dias cobrem
-- serviço de até 1440 minutos mais margem de até 180, inclusive meia-noite.
-- Exclusão por unidade sem extensão; instalação aborta se já houver sobreposição.
do $$
declare corte date:=(now() at time zone 'America/Sao_Paulo')::date-2; u text;
begin
 foreach u in array array['RS','SC'] loop
 execute format('alter table public.agenda_eventos add constraint %I exclude using gist
 (tsrange(data+hora,data+hora+make_interval(mins=>duracao_min),''[)'') with &&)
 where (unidade=%L and data>=%L::date and arquivado_em is null and status<>''Cancelado'')',
 'sc_agenda_sem_conflito_'||lower(u),u,corte);
 end loop;
end $$;
-- Margem conservadora: maior margem configurada na unidade. Não inventa
-- margem; sem configuração a agenda convencional só impede sobreposição.
create function sc_private.agenda_verificar_margem() returns trigger
language plpgsql security definer set search_path='' as $$
declare margem integer;
begin
 if new.arquivado_em is not null or new.status='Cancelado' or
 new.data+new.hora+make_interval(mins=>new.duracao_min+180)<(clock_timestamp() at time zone 'America/Sao_Paulo')
 then return new; end if;
 if TG_OP='UPDATE' and (new.unidade,new.data,new.hora,new.duracao_min,new.arquivado_em is null,new.status='Cancelado')
 is not distinct from (old.unidade,old.data,old.hora,old.duracao_min,old.arquivado_em is null,old.status='Cancelado') then return new;end if;
 select coalesce(max(margem_min),0) into margem from public.sc_horarios_operacao where unidade=new.unidade;
 if exists(select 1 from public.agenda_eventos e where e.id<>new.id and e.unidade=new.unidade
 and e.arquivado_em is null and e.status<>'Cancelado'
 and e.data+e.hora < new.data+new.hora+make_interval(mins=>new.duracao_min+margem)
 and e.data+e.hora+make_interval(mins=>e.duracao_min+margem)>new.data+new.hora)
 then raise exception 'Horário indisponível ou margem insuficiente' using errcode='23P01';end if;
 return new;
end $$;
revoke all on function sc_private.agenda_verificar_margem() from public,anon,authenticated;
create trigger sc_agenda_margem after insert or update on public.agenda_eventos
for each row execute function sc_private.agenda_verificar_margem();
create function sc_private.horarios_verificar_margem() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.agenda_eventos a join public.agenda_eventos b on a.id<>b.id and a.unidade=b.unidade
 cross join lateral(select coalesce(max(h.margem_min),0) m from public.sc_horarios_operacao h where h.unidade=a.unidade) cfg
 where a.arquivado_em is null and b.arquivado_em is null and a.status<>'Cancelado' and b.status<>'Cancelado'
 and a.data+a.hora+make_interval(mins=>a.duracao_min+cfg.m)>=(clock_timestamp() at time zone 'America/Sao_Paulo')
 and b.data+b.hora+make_interval(mins=>b.duracao_min+cfg.m)>=(clock_timestamp() at time zone 'America/Sao_Paulo')
 and a.data+a.hora < b.data+b.hora+make_interval(mins=>b.duracao_min+cfg.m)
 and b.data+b.hora < a.data+a.hora+make_interval(mins=>a.duracao_min+cfg.m))
 then raise exception 'Margem conflita com agenda existente' using errcode='23P01';end if;
 return null;
end $$;
revoke all on function sc_private.horarios_verificar_margem() from public,anon,authenticated;
create trigger sc_horarios_margem after insert or update or delete on public.sc_horarios_operacao
for each statement execute function sc_private.horarios_verificar_margem();
-- Checa margens existentes antes de instalar (UPDATE de zero linhas dispara statement).
update public.sc_horarios_operacao set margem_min=margem_min where false;
-- Mesma margem conservadora na consulta e no bloqueio de gravação.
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
  select day::date as d,slot::timestamp as s,(select max(w.margem_min) from public.sc_horarios_operacao w where w.unidade=p_unidade) as buffer
  from generate_series(p_inicio::timestamp,p_fim::timestamp,interval '1 day') day
  join public.sc_horarios_operacao h on h.unidade=p_unidade and h.dia_semana=extract(isodow from day)
  cross join lateral generate_series(day::date+h.inicio,day::date+h.fim-make_interval(mins=>p_duracao),interval '30 minutes') slot
  where slot>=(now() at time zone 'America/Sao_Paulo')
  group by day::date,slot::timestamp
 ),free as (
  select c.* from candidates c where not exists(
   select 1 from public.agenda_eventos e where e.unidade=p_unidade and e.arquivado_em is null and e.status<>'Cancelado'
   and e.data between c.d-2 and c.d+2
   and e.data+e.hora < c.s+make_interval(mins=>p_duracao+c.buffer)
   and e.data+e.hora+make_interval(mins=>e.duracao_min+c.buffer)>c.s
  )
 )
 select f.d,f.s::time,p_duracao,max(f.buffer) from free f group by f.d,f.s order by f.d,f.s;
end $$;

alter table public.sc_solicitacoes_parceiros
 drop constraint sc_solicitacoes_parceiros_estado_check,
 drop constraint sc_solicitacoes_parceiros_check,
 add column agenda_id uuid unique references public.agenda_eventos(id),
 add constraint sc_solicitacoes_estado_check check(estado in ('pendente','recusada','confirmada')),
 add constraint sc_solicitacoes_decisao_check check(
 (estado='pendente' and decidida_em is null and por_gestor is null and agenda_id is null) or
 (estado='recusada' and decidida_em is not null and por_gestor is not null and agenda_id is null) or
 (estado='confirmada' and decidida_em is not null and por_gestor is not null and agenda_id is not null));
create function sc_private.solicitacao_confirmar(p_id uuid,p_unidade text,p_novo_escopo boolean)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare r public.sc_solicitacoes_parceiros%rowtype; dur integer; segundos bigint; escopo uuid; evento uuid; chave text;
begin
 if not coalesce(public.sc_pode_gerir_unidade(p_unidade),false) then raise exception 'Gestão não autorizada' using errcode='42501';end if;
 select * into r from public.sc_solicitacoes_parceiros where id=p_id and unidade=p_unidade for update;
 if not found then raise exception 'Solicitação indisponível' using errcode='22023';end if;
 if r.estado='confirmada' then return jsonb_build_object('id',r.id,'estado',r.estado,'agenda_id',r.agenda_id);end if;
 if r.estado<>'pendente' then raise exception 'Solicitação não está pendente' using errcode='22023';end if;
 if p_novo_escopo is distinct from true then raise exception 'Gestor deve confirmar novo escopo independente' using errcode='22023';end if;
 update sc_private.agenda_mutex set rev=rev+1 where id=1;
 if not coalesce(public.sc_pode_gerir_unidade(p_unidade),false) then raise exception 'Gestão não autorizada' using errcode='42501';end if;
 if r.data_proposta+r.hora_proposta < (clock_timestamp() at time zone 'America/Sao_Paulo') then raise exception 'Horário expirou' using errcode='22023';end if;
 if not exists(select 1 from public.sc_acessos a join public.sc_parceiros p on p.id=a.parceiro_id and p.ativo
 join public.sc_acesso_unidades u on u.user_id=a.user_id and u.unidade=r.unidade
 join public.crm_usuarios c on c.user_id=a.user_id
 where a.user_id=r.autor and a.ativo and a.papel='parceiro_horarios' and a.parceiro_id=r.parceiro_id)
 then raise exception 'Acesso de origem não está ativo' using errcode='42501';end if;
 select (d.base_min::bigint+r.adicional_min)*60+d.seg_por_placa::bigint*r.placas into segundos
 from public.sc_regras_duracao d where d.unidade=r.unidade and d.servico=r.servico;
 if segundos is null or segundos>480*60 then raise exception 'Duração indisponível; revise a solicitação' using errcode='22023';end if;
 dur:=greatest(15,((segundos+899)/900)::integer*15);
 if dur<>r.duracao_min or not exists(select 1 from sc_private.horarios_livres(r.unidade,r.data_proposta,r.data_proposta,dur) h where h.hora=r.hora_proposta)
 then raise exception 'Horário ou duração mudou; solicitação permanece pendente' using errcode='22023';end if;
 -- Nunca juntar homônimos nem vincular CRM automaticamente.
 chave:='solicitacao:'||r.id::text;
 if exists(select 1 from public.sc_clientes_escopos where legacy_client_key=chave) or exists(select 1 from public.agenda_eventos where client_key=chave) then raise exception 'Vínculo existente requer revisão manual' using errcode='22023';end if;
 insert into public.sc_clientes_escopos(legacy_client_key,unidade,parceiro_id)
 values(chave,r.unidade,r.parceiro_id) returning id into escopo;
 insert into public.agenda_eventos(client_key,cliente,telefone,cidade,endereco,placas,unidade,sc_escopo_id,data,hora,duracao_min,status)
 values(chave,r.cliente,r.telefone,r.cidade,r.endereco,r.placas,r.unidade,escopo,r.data_proposta,r.hora_proposta,dur,'Agendado') returning id into evento;
 update public.sc_solicitacoes_parceiros set estado='confirmada',agenda_id=evento,por_gestor=auth.uid(),decidida_em=clock_timestamp() where id=r.id;
 return jsonb_build_object('id',r.id,'estado','confirmada','agenda_id',evento);
end $$;
revoke all on function sc_private.solicitacao_confirmar(uuid,text,boolean) from public,anon,authenticated;
grant execute on function sc_private.solicitacao_confirmar(uuid,text,boolean) to authenticated;
create function public.sc_solicitacao_confirmar(p_id uuid,p_unidade text,p_novo_escopo boolean)
returns jsonb language sql volatile security invoker set search_path='' as $$
 select sc_private.solicitacao_confirmar(p_id,p_unidade,p_novo_escopo)
$$;
revoke all on function public.sc_solicitacao_confirmar(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.sc_solicitacao_confirmar(uuid,text,boolean) to authenticated;
commit;
