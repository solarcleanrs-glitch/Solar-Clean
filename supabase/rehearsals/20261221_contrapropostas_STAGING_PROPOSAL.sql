-- Fase opcional em ramo isolado. Dependente das fases fila/confirmacao.
-- NÃO instalar no banco oficial nem antes do piloto básico.
begin;
alter table public.sc_solicitacoes_parceiros
 drop constraint sc_solicitacoes_estado_check,
 drop constraint sc_solicitacoes_decisao_check,
 add constraint sc_solicitacoes_estado_check check(estado in ('pendente','recusada','confirmada','substituida')),
 add constraint sc_solicitacoes_decisao_check check(
 (estado='pendente' and decidida_em is null and por_gestor is null and agenda_id is null) or
 (estado in ('recusada','substituida') and decidida_em is not null and por_gestor is not null and agenda_id is null) or
 (estado='confirmada' and decidida_em is not null and por_gestor is not null and agenda_id is not null));
create table public.sc_contrapropostas_parceiros(
 id uuid primary key default gen_random_uuid(),
 solicitacao_id uuid not null unique references public.sc_solicitacoes_parceiros(id),
 data date not null,hora time not null,duracao_min integer not null check(duracao_min between 15 and 480),
 por_gestor uuid not null references public.crm_usuarios(user_id),
 criada_em timestamptz not null default now(),
 estado text not null default 'pendente' check(estado in ('pendente','aceita','recusada')),
 respondida_em timestamptz,
 nova_solicitacao_id uuid unique references public.sc_solicitacoes_parceiros(id),
 check((estado='pendente' and respondida_em is null and nova_solicitacao_id is null) or
 (estado='recusada' and respondida_em is not null and nova_solicitacao_id is null) or
 (estado='aceita' and respondida_em is not null and nova_solicitacao_id is not null))
);
alter table public.sc_contrapropostas_parceiros enable row level security;
revoke all on public.sc_contrapropostas_parceiros from public,anon,authenticated;

create function sc_private.solicitacao_alternativas(p_id uuid,p_unidade text,p_inicio date,p_fim date)
returns table(data date,hora time,duracao_min integer) language plpgsql stable security definer set search_path='' as $$
declare r public.sc_solicitacoes_parceiros%rowtype; segundos bigint; dur integer;
begin
 if not coalesce(public.sc_pode_gerir_unidade(p_unidade),false) then raise exception 'Gestão não autorizada' using errcode='42501';end if;
 select * into r from public.sc_solicitacoes_parceiros where id=p_id and unidade=p_unidade and estado='pendente';
 if not found then raise exception 'Solicitação indisponível' using errcode='22023';end if;
 if p_inicio is null or p_fim is null or p_fim>(now() at time zone 'America/Sao_Paulo')::date+60 then raise exception 'Período inválido' using errcode='22023';end if;
 select (d.base_min::bigint+r.adicional_min)*60+d.seg_por_placa::bigint*r.placas into segundos
 from public.sc_regras_duracao d where d.unidade=r.unidade and d.servico=r.servico;
 if segundos is null or segundos>480*60 then raise exception 'Duração indisponível' using errcode='22023';end if;
 dur:=greatest(15,((segundos+899)/900)::integer*15);
 return query select h.data,h.hora,h.duracao_min from sc_private.horarios_livres(p_unidade,p_inicio,p_fim,dur) h
 where (h.data,h.hora,h.duracao_min) is distinct from (r.data_proposta,r.hora_proposta,r.duracao_min)
 order by h.data,h.hora limit 120;
end $$;
create function sc_private.solicitacao_propor(p_id uuid,p_unidade text,p_data date,p_hora time,p_duracao integer)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare r public.sc_solicitacoes_parceiros%rowtype; p public.sc_contrapropostas_parceiros%rowtype;
begin
 if not coalesce(public.sc_pode_gerir_unidade(p_unidade),false) then raise exception 'Gestão não autorizada' using errcode='42501';end if;
 select * into r from public.sc_solicitacoes_parceiros where id=p_id and unidade=p_unidade for update;
 if not found then raise exception 'Solicitação indisponível' using errcode='22023';end if;
 select * into p from public.sc_contrapropostas_parceiros where solicitacao_id=r.id;
 if found then
  if (p.data,p.hora,p.duracao_min) is distinct from (p_data,p_hora,p_duracao) then raise exception 'Já existe contraproposta para esta solicitação' using errcode='22023';end if;
 else
  if r.estado<>'pendente' then raise exception 'Solicitação não está pendente' using errcode='22023';end if;
  if not exists(select 1 from sc_private.solicitacao_alternativas(r.id,p_unidade,p_data,p_data) h where h.hora=p_hora and h.duracao_min=p_duracao) then raise exception 'Alternativa indisponível; consulte novamente' using errcode='22023';end if;
  insert into public.sc_contrapropostas_parceiros(solicitacao_id,data,hora,duracao_min,por_gestor)
  values(r.id,p_data,p_hora,p_duracao,auth.uid()) returning * into p;
 end if;
 return jsonb_build_object('id',p.id,'estado',case when p.estado='pendente' and r.estado<>'pendente' then 'encerrada' else p.estado end,'data',p.data,'hora',p.hora,'duracao_min',p.duracao_min);
end $$;

create function sc_private.solicitacao_contrapropostas(p_unidade text)
returns table(id uuid,solicitacao_id uuid,data date,hora time,duracao_min integer,estado text,nova_solicitacao_id uuid)
language plpgsql stable security definer set search_path='' as $$
declare gestor boolean; parceiro uuid;
begin
 if p_unidade is null or p_unidade not in ('RS','SC') then raise exception 'Unidade inválida' using errcode='22023';end if;
 gestor:=coalesce(public.sc_pode_gerir_unidade(p_unidade),false);
 if not gestor then parceiro:=sc_private.solicitacao_parceiro(p_unidade);end if;
 return query select p.id,r.id,p.data,p.hora,p.duracao_min,case when p.estado='pendente' and r.estado<>'pendente' then 'encerrada' else p.estado end,p.nova_solicitacao_id
 from public.sc_contrapropostas_parceiros p join public.sc_solicitacoes_parceiros r on r.id=p.solicitacao_id
 where r.unidade=p_unidade and (gestor or (r.autor=auth.uid() and r.parceiro_id=parceiro))
 order by p.criada_em desc,p.id limit 200;
end $$;

create function sc_private.solicitacao_responder(p_id uuid,p_unidade text,p_aceitar boolean)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare r public.sc_solicitacoes_parceiros%rowtype;p public.sc_contrapropostas_parceiros%rowtype; parceiro uuid; nova jsonb; nova_id uuid; actor uuid:=auth.uid();
begin
 parceiro:=sc_private.solicitacao_parceiro(p_unidade);
 if p_aceitar is null then raise exception 'Resposta inválida' using errcode='22023';end if;
 -- Mesmo lock de linha que confirmação/recusa convencional. Nunca aprovar
 -- simultaneamente a solicitação original e a substituta.
 select r0.* into r from public.sc_solicitacoes_parceiros r0 join public.sc_contrapropostas_parceiros p0 on p0.solicitacao_id=r0.id
 where p0.id=p_id and r0.autor=actor and r0.parceiro_id=parceiro and r0.unidade=p_unidade for update of r0;
 if not found then raise exception 'Contraproposta indisponível' using errcode='42501';end if;
 select * into p from public.sc_contrapropostas_parceiros where id=p_id for update;
 if p.estado<>'pendente' then
  if (p.estado='aceita') is distinct from p_aceitar then raise exception 'Resposta já registrada' using errcode='22023';end if;
  return jsonb_build_object('id',p.id,'estado',p.estado,'nova_solicitacao_id',p.nova_solicitacao_id);
 end if;
 if r.estado<>'pendente' then raise exception 'Solicitação original já encerrada' using errcode='22023';end if;
 if p_aceitar then
  -- Cria nova solicitação pendente com a mesma identidade e dados originais.
  -- O RPC revalida disponibilidade, duração, horizonte, limite e acesso.
  nova:=sc_private.solicitacao_enviar(gen_random_uuid(),p_unidade,r.cliente,r.telefone,r.cidade,r.endereco,r.servico,r.placas,r.adicional_min,p.data,p.hora,p.duracao_min);
  nova_id:=(nova->>'id')::uuid;
  if nova->>'estado'<>'pendente' or nova_id=r.id then raise exception 'Nova solicitação indisponível' using errcode='22023';end if;
  update public.sc_solicitacoes_parceiros set estado='substituida',decidida_em=clock_timestamp(),por_gestor=p.por_gestor where id=r.id;
  update public.sc_contrapropostas_parceiros set estado='aceita',respondida_em=clock_timestamp(),nova_solicitacao_id=nova_id where id=p.id returning * into p;
 else
  update public.sc_contrapropostas_parceiros set estado='recusada',respondida_em=clock_timestamp() where id=p.id returning * into p;
 end if;
 return jsonb_build_object('id',p.id,'estado',p.estado,'nova_solicitacao_id',p.nova_solicitacao_id);
end $$;

-- Revisor de identidade somente para gestor. Não busca nomes semelhantes, não
-- junta automaticamente homônimos ou números de família, e não retorna valores.
create function sc_private.solicitacao_telefone_normalizado(p_text text) returns text
language sql immutable strict set search_path='' as $$
 select case when length(n) in (12,13) and left(n,2)='55' then substring(n from 3)
 when length(n) in (10,11) then n else null end
 from (select regexp_replace(p_text,'[^0-9]','','g') n) s
$$;
revoke all on function sc_private.solicitacao_telefone_normalizado(text) from public,anon,authenticated;
create function sc_private.solicitacao_revisar_cliente(p_id uuid,p_unidade text)
returns table(escopo_id uuid,cliente text,cidade text,ultimo_registro date)
language plpgsql stable security definer set search_path='' as $$
declare r public.sc_solicitacoes_parceiros%rowtype; v_telefone text;
begin
 if not coalesce(public.sc_pode_gerir_unidade(p_unidade),false) then raise exception 'Gestão não autorizada' using errcode='42501';end if;
 select * into r from public.sc_solicitacoes_parceiros where id=p_id and unidade=p_unidade;
 if not found then raise exception 'Solicitação indisponível' using errcode='22023';end if;
 v_telefone:=sc_private.solicitacao_telefone_normalizado(r.telefone);
 if v_telefone is null then return;end if;
 -- Mesmo parceiro e unidade, só histórico explicitamente vinculado ao escopo.
 return query select x.id,x.cliente,x.cidade,x.data from (
 select distinct on (s.id) s.id,e.cliente,e.cidade,e.data
 from public.sc_clientes_escopos s join public.agenda_eventos e on e.sc_escopo_id=s.id and e.unidade=s.unidade
 where s.unidade=r.unidade and s.parceiro_id=r.parceiro_id and e.arquivado_em is null
 and sc_private.solicitacao_telefone_normalizado(e.telefone)=v_telefone
 order by s.id,e.data desc,e.hora desc,e.id) x order by x.data desc,x.id limit 20;
end $$;

revoke all on function sc_private.solicitacao_alternativas(uuid,text,date,date) from public,anon,authenticated;
grant execute on function sc_private.solicitacao_alternativas(uuid,text,date,date) to authenticated;
create function public.sc_solicitacao_alternativas(p_id uuid,p_unidade text,p_inicio date,p_fim date) returns table(data date,hora time,duracao_min integer)
language sql stable security invoker set search_path='' as $$ select * from sc_private.solicitacao_alternativas(p_id,p_unidade,p_inicio,p_fim) $$;
revoke all on function public.sc_solicitacao_alternativas(uuid,text,date,date) from public,anon,authenticated;
grant execute on function public.sc_solicitacao_alternativas(uuid,text,date,date) to authenticated;

revoke all on function sc_private.solicitacao_propor(uuid,text,date,time,integer) from public,anon,authenticated;
grant execute on function sc_private.solicitacao_propor(uuid,text,date,time,integer) to authenticated;
create function public.sc_solicitacao_propor(p_id uuid,p_unidade text,p_data date,p_hora time,p_duracao integer) returns jsonb
language sql volatile security invoker set search_path='' as $$ select sc_private.solicitacao_propor(p_id,p_unidade,p_data,p_hora,p_duracao) $$;
revoke all on function public.sc_solicitacao_propor(uuid,text,date,time,integer) from public,anon,authenticated;
grant execute on function public.sc_solicitacao_propor(uuid,text,date,time,integer) to authenticated;

revoke all on function sc_private.solicitacao_contrapropostas(text) from public,anon,authenticated;
grant execute on function sc_private.solicitacao_contrapropostas(text) to authenticated;
create function public.sc_solicitacao_contrapropostas(p_unidade text) returns table(id uuid,solicitacao_id uuid,data date,hora time,duracao_min integer,estado text,nova_solicitacao_id uuid)
language sql stable security invoker set search_path='' as $$ select * from sc_private.solicitacao_contrapropostas(p_unidade) $$;
revoke all on function public.sc_solicitacao_contrapropostas(text) from public,anon,authenticated;
grant execute on function public.sc_solicitacao_contrapropostas(text) to authenticated;

revoke all on function sc_private.solicitacao_responder(uuid,text,boolean) from public,anon,authenticated;
grant execute on function sc_private.solicitacao_responder(uuid,text,boolean) to authenticated;
create function public.sc_solicitacao_responder(p_id uuid,p_unidade text,p_aceitar boolean) returns jsonb
language sql volatile security invoker set search_path='' as $$ select sc_private.solicitacao_responder(p_id,p_unidade,p_aceitar) $$;
revoke all on function public.sc_solicitacao_responder(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.sc_solicitacao_responder(uuid,text,boolean) to authenticated;

revoke all on function sc_private.solicitacao_revisar_cliente(uuid,text) from public,anon,authenticated;
grant execute on function sc_private.solicitacao_revisar_cliente(uuid,text) to authenticated;
create function public.sc_solicitacao_revisar_cliente(p_id uuid,p_unidade text) returns table(escopo_id uuid,cliente text,cidade text,ultimo_registro date)
language sql stable security invoker set search_path='' as $$ select * from sc_private.solicitacao_revisar_cliente(p_id,p_unidade) $$;
revoke all on function public.sc_solicitacao_revisar_cliente(uuid,text) from public,anon,authenticated;
grant execute on function public.sc_solicitacao_revisar_cliente(uuid,text) to authenticated;
commit;
