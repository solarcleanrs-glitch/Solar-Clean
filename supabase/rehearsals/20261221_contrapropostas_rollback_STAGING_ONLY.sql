-- Somente rollback imediato da fase opcional, antes de qualquer proposta.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';
lock table public.sc_solicitacoes_parceiros,public.sc_contrapropostas_parceiros in access exclusive mode;
do $$ begin
 if exists(select 1 from public.sc_contrapropostas_parceiros)
 or exists(select 1 from public.sc_solicitacoes_parceiros where estado='substituida')
 then raise exception 'Rollback de contrapropostas bloqueado: preservar histórico';end if;
end $$;
drop function public.sc_solicitacao_alternativas(uuid,text,date,date);
drop function public.sc_solicitacao_propor(uuid,text,date,time,integer);
drop function public.sc_solicitacao_contrapropostas(text);
drop function public.sc_solicitacao_responder(uuid,text,boolean);
drop function public.sc_solicitacao_revisar_cliente(uuid,text);
drop function sc_private.solicitacao_alternativas(uuid,text,date,date);
drop function sc_private.solicitacao_propor(uuid,text,date,time,integer);
drop function sc_private.solicitacao_contrapropostas(text);
drop function sc_private.solicitacao_responder(uuid,text,boolean);
drop function sc_private.solicitacao_revisar_cliente(uuid,text);
drop function sc_private.solicitacao_telefone_normalizado(text);
drop table public.sc_contrapropostas_parceiros;
alter table public.sc_solicitacoes_parceiros
 drop constraint sc_solicitacoes_estado_check,
 drop constraint sc_solicitacoes_decisao_check,
 add constraint sc_solicitacoes_estado_check check(estado in ('pendente','recusada','confirmada')),
 add constraint sc_solicitacoes_decisao_check check(
 (estado='pendente' and decidida_em is null and por_gestor is null and agenda_id is null) or
 (estado='recusada' and decidida_em is not null and por_gestor is not null and agenda_id is null) or
 (estado='confirmada' and decidida_em is not null and por_gestor is not null and agenda_id is not null));
commit;
