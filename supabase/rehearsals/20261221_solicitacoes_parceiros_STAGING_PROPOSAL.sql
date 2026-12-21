-- Fase 1: fila de solicitações. Somente homologação; não executar no oficial.
-- Não reserva agenda, não altera CRM, não envia dados a terceiros.
begin;
create table public.sc_solicitacoes_parceiros (
 id uuid primary key default gen_random_uuid(),
 autor uuid not null references public.crm_usuarios(user_id),
 parceiro_id uuid not null references public.sc_parceiros(id),
 unidade text not null check(unidade in ('RS','SC')),
 requisicao_id uuid not null,
 cliente text not null check(length(cliente) between 1 and 160),
 telefone text not null check(length(telefone)<=40),
 cidade text not null check(length(cidade) between 1 and 100),
 endereco text not null check(length(endereco) between 1 and 300),
 placas integer not null check(placas between 1 and 10000),
 servico text not null check(servico in ('limpeza','limpeza_revisao','vistoria')),
 adicional_min integer not null check(adicional_min between 0 and 480),
 data_proposta date not null,
 hora_proposta time not null,
 duracao_min integer not null check(duracao_min between 15 and 480),
 estado text not null default 'pendente' check(estado in ('pendente','recusada')),
 criada_em timestamptz not null default now(),
 decidida_em timestamptz,
 por_gestor uuid references public.crm_usuarios(user_id),
 unique(autor,requisicao_id),
 check((estado='pendente' and decidida_em is null and por_gestor is null) or
 (estado='recusada' and decidida_em is not null and por_gestor is not null))
);
create index sc_solicitacoes_unidade_estado_idx on public.sc_solicitacoes_parceiros(unidade,estado,criada_em);
alter table public.sc_solicitacoes_parceiros enable row level security;
revoke all on public.sc_solicitacoes_parceiros from public,anon,authenticated;
-- A resposta usa projeção explícita em RPC, sem grants de escrita direta ou leitura da auditoria.
create function sc_private.solicitacao_parceiro(p_unidade text) returns uuid
language plpgsql stable security definer set search_path='' as $$
declare parceiro uuid;
begin
 select a.parceiro_id into parceiro from public.sc_acessos a
 join public.crm_usuarios c on c.user_id=a.user_id
 join public.sc_parceiros p on p.id=a.parceiro_id and p.ativo
 join public.sc_acesso_unidades u on u.user_id=a.user_id and u.unidade=p_unidade
 where a.user_id=auth.uid() and a.ativo and a.papel='parceiro_horarios';
 if parceiro is null then raise exception 'Acesso de parceiro não autorizado nesta unidade' using errcode='42501';end if;
 return parceiro;
end $$;
revoke all on function sc_private.solicitacao_parceiro(text) from public,anon,authenticated;

create function sc_private.solicitacao_duracao(p_unidade text,p_servico text,p_placas integer,p_adicional integer) returns integer
language plpgsql stable security definer set search_path='' as $$
declare segundos bigint; minutos integer;
begin
 perform sc_private.solicitacao_parceiro(p_unidade);
 if p_servico is null or p_servico not in ('limpeza','limpeza_revisao','vistoria') or
 p_placas is null or p_placas not between 1 and 10000 or
 p_adicional is null or p_adicional not between 0 and 480 then
 raise exception 'Dados do serviço inválidos' using errcode='22023';end if;
 select (r.base_min::bigint+p_adicional)*60+r.seg_por_placa::bigint*p_placas into segundos
 from public.sc_regras_duracao r where r.unidade=p_unidade and r.servico=p_servico;
 if segundos is null then raise exception 'Duração não configurada; solicite orientação ao gestor' using errcode='22023';end if;
 if segundos>480*60 then raise exception 'Duração acima do limite; consulte o gestor' using errcode='22023';end if;
 minutos:=greatest(15,((segundos+899)/900)::integer*15);
 return minutos;
end $$;
revoke all on function sc_private.solicitacao_duracao(text,text,integer,integer) from public,anon,authenticated;

create function sc_private.solicitacao_opcoes(p_unidade text,p_servico text,p_placas integer,p_adicional integer,p_inicio date,p_fim date)
returns table(data date,hora time,duracao_min integer)
language plpgsql stable security definer set search_path='' as $$
declare dur integer;
begin
 dur:=sc_private.solicitacao_duracao(p_unidade,p_servico,p_placas,p_adicional);
 if p_fim>(now() at time zone 'America/Sao_Paulo')::date+60 then raise exception 'Data fora do limite de 60 dias' using errcode='22023';end if;
 return query select h.data,h.hora,h.duracao_min from sc_private.horarios_livres(p_unidade,p_inicio,p_fim,dur) h order by h.data,h.hora limit 120;
end $$;
revoke all on function sc_private.solicitacao_opcoes(text,text,integer,integer,date,date) from public,anon,authenticated;
grant execute on function sc_private.solicitacao_opcoes(text,text,integer,integer,date,date) to authenticated;
create function public.sc_solicitacao_opcoes(p_unidade text,p_servico text,p_placas integer,p_adicional integer,p_inicio date,p_fim date)
returns table(data date,hora time,duracao_min integer)
language sql stable security invoker set search_path='' as $$
 select * from sc_private.solicitacao_opcoes(p_unidade,p_servico,p_placas,p_adicional,p_inicio,p_fim)
$$;
revoke all on function public.sc_solicitacao_opcoes(text,text,integer,integer,date,date) from public,anon,authenticated;
grant execute on function public.sc_solicitacao_opcoes(text,text,integer,integer,date,date) to authenticated;

create function sc_private.solicitacao_enviar(p_requisicao uuid,p_unidade text,p_cliente text,p_telefone text,p_cidade text,p_endereco text,p_servico text,p_placas integer,p_adicional integer,p_data date,p_hora time,p_duracao integer)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=auth.uid(); parceiro uuid; dur integer; registro public.sc_solicitacoes_parceiros%rowtype;
begin
 parceiro:=sc_private.solicitacao_parceiro(p_unidade);
 p_cliente:=btrim(p_cliente);p_telefone:=btrim(coalesce(p_telefone,''));p_cidade:=btrim(p_cidade);p_endereco:=btrim(p_endereco);
 if p_requisicao is null or p_cliente is null or length(p_cliente) not between 1 and 160 or length(p_telefone)>40 or
 p_cidade is null or length(p_cidade) not between 1 and 100 or p_endereco is null or length(p_endereco) not between 1 and 300 or
 p_data is null or p_hora is null or p_duracao is null then raise exception 'Solicitação inválida' using errcode='22023';end if;
 -- Serializa repetição por ator, sem bloquear agenda; não é reserva.
 perform pg_advisory_xact_lock(hashtextextended('sc_solicitacao:'||actor::text,0));
 select * into registro from public.sc_solicitacoes_parceiros where autor=actor and requisicao_id=p_requisicao;
 if found then
  if (registro.parceiro_id,registro.unidade,registro.cliente,registro.telefone,registro.cidade,registro.endereco,registro.servico,registro.placas,registro.adicional_min,registro.data_proposta,registro.hora_proposta,registro.duracao_min)
    is distinct from (parceiro,p_unidade,p_cliente,p_telefone,p_cidade,p_endereco,p_servico,p_placas,p_adicional,p_data,p_hora,p_duracao)
  then raise exception 'Identificador já utilizado com outros dados' using errcode='22023';end if;
 else
  dur:=sc_private.solicitacao_duracao(p_unidade,p_servico,p_placas,p_adicional);
  if dur<>p_duracao or not exists(select 1 from sc_private.horarios_livres(p_unidade,p_data,p_data,dur) h where h.hora=p_hora)
  then raise exception 'Horário ou duração mudou; consulte novamente' using errcode='22023';end if;
  if p_data>(now() at time zone 'America/Sao_Paulo')::date+60 then raise exception 'Data fora do limite de 60 dias' using errcode='22023';end if;
  if (select count(*) from public.sc_solicitacoes_parceiros s where s.autor=actor and s.criada_em>=now()-interval '24 hours')>=25 then
    raise exception 'Limite de 25 solicitações em 24 horas' using errcode='22023';end if;
  insert into public.sc_solicitacoes_parceiros(autor,parceiro_id,unidade,requisicao_id,cliente,telefone,cidade,endereco,servico,placas,adicional_min,data_proposta,hora_proposta,duracao_min)
  values(actor,parceiro,p_unidade,p_requisicao,p_cliente,p_telefone,p_cidade,p_endereco,p_servico,p_placas,p_adicional,p_data,p_hora,dur) returning * into registro;
 end if;
 return jsonb_build_object('id',registro.id,'estado',registro.estado,'data',registro.data_proposta,'hora',registro.hora_proposta,'duracao_min',registro.duracao_min);
end $$;
revoke all on function sc_private.solicitacao_enviar(uuid,text,text,text,text,text,text,integer,integer,date,time,integer) from public,anon,authenticated;
grant execute on function sc_private.solicitacao_enviar(uuid,text,text,text,text,text,text,integer,integer,date,time,integer) to authenticated;
create function public.sc_solicitacao_enviar(p_requisicao uuid,p_unidade text,p_cliente text,p_telefone text,p_cidade text,p_endereco text,p_servico text,p_placas integer,p_adicional integer,p_data date,p_hora time,p_duracao integer)
returns jsonb language sql volatile security invoker set search_path='' as $$
 select sc_private.solicitacao_enviar(p_requisicao,p_unidade,p_cliente,p_telefone,p_cidade,p_endereco,p_servico,p_placas,p_adicional,p_data,p_hora,p_duracao)
$$;
revoke all on function public.sc_solicitacao_enviar(uuid,text,text,text,text,text,text,integer,integer,date,time,integer) from public,anon,authenticated;
grant execute on function public.sc_solicitacao_enviar(uuid,text,text,text,text,text,text,integer,integer,date,time,integer) to authenticated;

create function sc_private.solicitacao_listar(p_unidade text)
returns table(id uuid,parceiro text,cliente text,telefone text,cidade text,endereco text,placas integer,servico text,adicional_min integer,data_proposta date,hora_proposta time,duracao_min integer,estado text,criada_em timestamptz)
language plpgsql stable security definer set search_path='' as $$
declare gestor boolean; parceiro_actor uuid;
begin
 if p_unidade is null or p_unidade not in ('RS','SC') then raise exception 'Unidade inválida' using errcode='22023';end if;
 gestor:=coalesce(public.sc_pode_gerir_unidade(p_unidade),false);
 if not gestor then parceiro_actor:=sc_private.solicitacao_parceiro(p_unidade);end if;
 return query select s.id,p.nome,s.cliente,s.telefone,s.cidade,s.endereco,s.placas,s.servico,s.adicional_min,s.data_proposta,s.hora_proposta,s.duracao_min,s.estado,s.criada_em
 from public.sc_solicitacoes_parceiros s join public.sc_parceiros p on p.id=s.parceiro_id
 where s.unidade=p_unidade and (gestor or (s.autor=auth.uid() and s.parceiro_id=parceiro_actor))
 order by s.criada_em desc,s.id limit 200;
end $$;
revoke all on function sc_private.solicitacao_listar(text) from public,anon,authenticated;
grant execute on function sc_private.solicitacao_listar(text) to authenticated;
create function public.sc_solicitacao_listar(p_unidade text)
returns table(id uuid,parceiro text,cliente text,telefone text,cidade text,endereco text,placas integer,servico text,adicional_min integer,data_proposta date,hora_proposta time,duracao_min integer,estado text,criada_em timestamptz)
language sql stable security invoker set search_path='' as $$select * from sc_private.solicitacao_listar(p_unidade)$$;
revoke all on function public.sc_solicitacao_listar(text) from public,anon,authenticated;
grant execute on function public.sc_solicitacao_listar(text) to authenticated;

create function sc_private.solicitacao_recusar(p_id uuid,p_unidade text) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare registro public.sc_solicitacoes_parceiros%rowtype;
begin
 if not coalesce(public.sc_pode_gerir_unidade(p_unidade),false) then raise exception 'Gestão não autorizada' using errcode='42501';end if;
 select * into registro from public.sc_solicitacoes_parceiros where id=p_id and unidade=p_unidade for update;
 if not found then raise exception 'Solicitação indisponível' using errcode='22023';end if;
 if registro.estado='pendente' then
 update public.sc_solicitacoes_parceiros set estado='recusada',decidida_em=clock_timestamp(),por_gestor=auth.uid()
 where id=registro.id returning * into registro;
 end if;
 return jsonb_build_object('id',registro.id,'estado',registro.estado);
end $$;
revoke all on function sc_private.solicitacao_recusar(uuid,text) from public,anon,authenticated;
grant execute on function sc_private.solicitacao_recusar(uuid,text) to authenticated;
create function public.sc_solicitacao_recusar(p_id uuid,p_unidade text) returns jsonb
language sql volatile security invoker set search_path='' as $$select sc_private.solicitacao_recusar(p_id,p_unidade)$$;
revoke all on function public.sc_solicitacao_recusar(uuid,text) from public,anon,authenticated;
grant execute on function public.sc_solicitacao_recusar(uuid,text) to authenticated;
commit;
