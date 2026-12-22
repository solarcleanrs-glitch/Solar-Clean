-- Contenção da fase opcional. Aplicar ANTES da contenção da fase básica,
-- pois a resposta pode chamar a função privada de envio via SECURITY DEFINER.
-- Nenhum registro removido; chamadas em andamento podem concluir.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';
revoke execute on function public.sc_solicitacao_propor(uuid,text,date,time,integer) from public,anon,authenticated;
revoke execute on function public.sc_solicitacao_responder(uuid,text,boolean) from public,anon,authenticated;
revoke execute on function sc_private.solicitacao_propor(uuid,text,date,time,integer) from public,anon,authenticated;
revoke execute on function sc_private.solicitacao_responder(uuid,text,boolean) from public,anon,authenticated;
commit;
