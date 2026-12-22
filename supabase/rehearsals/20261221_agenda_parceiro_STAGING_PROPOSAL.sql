-- PROPOSTA ADITIVA, somente ensaio isolado; não aplicar antes da restauração real.
-- Requer bundle de capacidades 53. Independente da fila de solicitações.
-- Não muda papel, grants de tabelas, agenda antiga, CRM ou Storage.
begin;
set local lock_timeout='3s';
set local statement_timeout='15s';
create function sc_private.agenda_parceiro(p_unidade text,p_inicio date,p_fim date)
returns table(data date,hora time,duracao_min integer,cliente text,cidade text,placas integer,unidade text,status text)
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); partner uuid; today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 if actor is null then raise exception 'Acesso de parceiro não autorizado' using errcode='42501';end if;
 if p_unidade is null or p_unidade not in ('RS','SC') or p_inicio is null or p_fim is null
 or p_inicio<today or p_fim<p_inicio or p_fim-p_inicio>30 or p_fim>today+90
 then raise exception 'Informe período futuro de até 31 dias, até 90 dias à frente' using errcode='22023';end if;
 select a.parceiro_id into partner
 from public.sc_acessos a join public.crm_usuarios c on c.user_id=a.user_id
 join public.sc_parceiros p on p.id=a.parceiro_id and p.ativo
 join public.sc_acesso_unidades u on u.user_id=a.user_id and u.unidade=p_unidade
 where a.user_id=actor and a.ativo and a.papel='parceiro_horarios';
 if partner is null then raise exception 'Acesso de parceiro não autorizado nesta unidade' using errcode='42501';end if;
 -- Somente o escopo explicitamente vinculado autoriza visibilidade. Nunca inferir
 -- pelo nome, telefone, origem textual, cliente legado ou solicitação pendente.
 return query select e.data,e.hora,e.duracao_min,e.cliente,e.cidade,e.placas,e.unidade,e.status
 from public.agenda_eventos e join public.sc_clientes_escopos s on s.id=e.sc_escopo_id and s.unidade=e.unidade
 where e.unidade=p_unidade and s.parceiro_id=partner and e.arquivado_em is null
 and e.data between p_inicio and p_fim
 order by e.data,e.hora,e.id limit 201;
end $$;
revoke all on function sc_private.agenda_parceiro(text,date,date) from public,anon,authenticated;
grant execute on function sc_private.agenda_parceiro(text,date,date) to authenticated;
create function public.sc_agenda_parceiro(p_unidade text,p_inicio date,p_fim date)
returns table(data date,hora time,duracao_min integer,cliente text,cidade text,placas integer,unidade text,status text)
language sql stable security invoker set search_path='' as $$
 select * from sc_private.agenda_parceiro(p_unidade,p_inicio,p_fim)
$$;
revoke all on function public.sc_agenda_parceiro(text,date,date) from public,anon,authenticated;
grant execute on function public.sc_agenda_parceiro(text,date,date) to authenticated;
commit;
