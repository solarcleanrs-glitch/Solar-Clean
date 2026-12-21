-- Contenção pós-uso: somente homologação, após decisão explícita.
-- Não apaga nenhum dado ou guardas de agenda. UI deve sair do piloto.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';
-- Bloquear novas chamadas antes de retirar a interface. Requisições já em
-- andamento podem concluir; verificar fila e agenda depois da contenção.
revoke execute on function public.sc_solicitacao_enviar(uuid,text,text,text,text,text,text,integer,integer,date,time,integer) from public,anon,authenticated;
revoke execute on function sc_private.solicitacao_enviar(uuid,text,text,text,text,text,text,integer,integer,date,time,integer) from public,anon,authenticated;
revoke execute on function public.sc_solicitacao_confirmar(uuid,text,boolean) from public,anon,authenticated;
revoke execute on function sc_private.solicitacao_confirmar(uuid,text,boolean) from public,anon,authenticated;
revoke execute on function public.sc_solicitacao_recusar(uuid,text) from public,anon,authenticated;
revoke execute on function sc_private.solicitacao_recusar(uuid,text) from public,anon,authenticated;
-- Consulta da fila segue sob o isolamento existente para revisão dos registros.
commit;
