-- Desativar UI primeiro. Exclusivamente após identificar a instalação desta proposta.
-- RPCs sem dados persistidos; não altera tabelas nem solicitações.
begin;
set local lock_timeout='3s';
set local statement_timeout='15s';
drop function public.sc_agenda_parceiro(text,date,date);
drop function sc_private.agenda_parceiro(text,date,date);
commit;
