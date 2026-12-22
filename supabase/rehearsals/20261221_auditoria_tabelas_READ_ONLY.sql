-- ONLY zzphucuiqhzrilrddxnf or dedicated synthetic CI; never production.
-- Read-only and count-only; blocks raw records for the two availability-only profiles.
begin read only; set local statement_timeout='15s';
do $audit$
declare a record; t text; total bigint; tested int:=0;
begin
 for a in select s.user_id from public.sc_acessos s where s.ativo and s.papel='parceiro_horarios' loop
  perform set_config('request.jwt.claim.sub',a.user_id::text,true);
  execute 'set local role authenticated';
  foreach t in array array['public.agenda_eventos','public.vistorias','public.sc_clientes','public.sc_clientes_escopos','public.sc_fechamentos','public.sc_fechamento_itens','public.sc_fechamento_recebimentos','public.crm_contatos','storage.objects'] loop
   begin
    execute format('select count(*) from %s',t) into total;
    if total<>0 then raise exception 'Unexpected direct read by availability-only profile: %',t; end if;
   exception when insufficient_privilege then null;end;
  end loop;
  execute 'reset role';
  tested:=tested+1;
 end loop;
 if tested<>2 then raise exception 'Expected two availability-only test identities';end if;
end $audit$;
select 'direct raw table audit passed' as result;
rollback;
