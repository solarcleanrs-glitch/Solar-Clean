-- ONLY zzphucuiqhzrilrddxnf or dedicated synthetic CI; never production.
-- Read-only audit; no ID or customer details emitted. SQL role simulation, not HTTP Auth.
begin read only;
set local statement_timeout='15s';
do $audit$
declare a record; prof jsonb; total int; found_partners int:=0; found_managers int:=0; startday date:=(now() at time zone 'America/Sao_Paulo')::date; sentinel uuid:='00000000-0000-4000-8000-000000000001';
begin
 for a in select s.user_id,s.papel from public.sc_acessos s join public.crm_usuarios c on c.user_id=s.user_id join auth.users u on u.id=s.user_id where s.ativo and s.papel in ('gestor','parceiro_horarios') order by s.papel loop
  perform set_config('request.jwt.claim.sub',a.user_id::text,true);
  execute 'set local role authenticated';
  prof:=public.sc_acesso_operacional();
  if prof->>'role' is distinct from a.papel then raise exception 'Role mismatch';end if;
  if a.papel='gestor' then
    if not public.sc_pode_gerir_unidade('RS') or not public.sc_pode_gerir_unidade('SC') then raise exception 'Global scope mismatch';end if;
    found_managers:=found_managers+1;
  else
    if prof->'units' is distinct from '["RS"]'::jsonb or public.sc_pode_gerir_unidade('RS') or public.sc_pode_gerir_unidade('SC') or public.sc_is_manager() then raise exception 'Partner scope mismatch';end if;
    if not coalesce((prof->'capabilities'->>'agenda_read')::boolean,false) or coalesce((prof->'capabilities'->>'finance')::boolean,true) then raise exception 'Partner capabilities mismatch';end if;
    begin perform public.sc_agenda_campo(startday,startday+13,'RS'); raise exception 'Partner unexpectedly accessed detailed agenda'; exception when insufficient_privilege then null; end;
    begin perform public.sc_relatorios_campo(startday,startday+13,'RS'); raise exception 'Partner unexpectedly accessed reports'; exception when insufficient_privilege then null; end;
    begin perform public.sc_horarios_livres('SC',startday,startday+13,90); raise exception 'Partner unexpectedly queried SC'; exception when insufficient_privilege then null; end;
    select count(*) into total from public.sc_horarios_livres('RS',startday,startday+13,90);
    if total<1 then raise exception 'RS availability is absent for test calendar';end if;
    begin perform public.sc_criar_fechamento(sentinel,sentinel,'RS',date_trunc('month',startday)::date,'[]'::jsonb); raise exception 'Partner unexpectedly reached create closing'; exception when insufficient_privilege then null; end;
    begin perform public.sc_cancelar_fechamento(sentinel,'teste sintético'); raise exception 'Partner unexpectedly reached cancel closing'; exception when insufficient_privilege then null; end;
    begin perform public.sc_registrar_recebimento(sentinel,sentinel,1,startday,'Pix'); raise exception 'Partner unexpectedly reached payment'; exception when insufficient_privilege then null; end;
    begin perform public.sc_importar_cliente_google(sentinel,'synthetic-test','synthetic-test','{"unidade":"RS"}'::jsonb,'{}'::jsonb,false); raise exception 'Partner unexpectedly reached import'; exception when insufficient_privilege then null; end;
    begin perform public.sc_fechamento_resultado(sentinel); raise exception 'Partner unexpectedly reached internal financial result'; exception when insufficient_privilege then null; end;
    found_partners:=found_partners+1;
  end if;
  execute 'reset role';
 end loop;
 if found_partners<>2 or found_managers<1 then raise exception 'Missing expected test identities';end if;
end $audit$;
select 'read-only profile and financial guard audit passed' as result;
rollback;
