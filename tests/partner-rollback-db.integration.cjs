'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),fixture=require('./helpers/field-inspection-fixture.cjs');
const read=n=>fs.readFileSync('supabase/rehearsals/20261221_'+n+'.sql','utf8');
(async()=>{const {db,id,as}=await fixture();try{
 for(const f of ['horarios_livres','regras_duracao'])await db.exec(read(f+'_STAGING_PROPOSAL'));
 const day=(await db.query("select ((now() at time zone 'America/Sao_Paulo')::date+7)::text d,extract(isodow from (now() at time zone 'America/Sao_Paulo')::date+7)::int dow")).rows[0];
 await db.query("insert into sc_horarios_operacao values('RS',$1,'08:00','12:00',30)",[day.dow]);
 await db.query("insert into sc_regras_duracao values('RS','limpeza',20,240)");
 await db.query("insert into agenda_eventos(id,client_key,cliente,unidade,data,hora,duracao_min,status) values($1,'historico','Fictício','RS',$2,'09:00',60,'Agendado')",[id(30),day.d]);
 const yes=(await db.query("select id from sc_parceiros where nome='YES'")).rows[0].id;
 await db.query("insert into sc_acessos(user_id,papel,parceiro_id,ativo) values($1,'parceiro_horarios',$2,true)",[id(2),yes]);
 await db.query("insert into sc_acesso_unidades values($1,'RS')",[id(2)]);
 const catalog=async()=> (await db.query(`select jsonb_build_object(
 'funcs',(select jsonb_agg(jsonb_build_array(n.nspname,p.proname,pg_get_function_identity_arguments(p.oid),pg_get_functiondef(p.oid),p.proacl::text,p.proowner) order by n.nspname,p.proname,pg_get_function_identity_arguments(p.oid)) from pg_proc p join pg_namespace n on p.pronamespace=n.oid where n.nspname in ('public','sc_private') and p.prokind='f'),
 'tables',(select jsonb_agg(jsonb_build_array(n.nspname,c.relname,c.relkind,c.relrowsecurity,c.relacl::text) order by n.nspname,c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','sc_private')),
 'triggers',(select jsonb_agg(pg_get_triggerdef(t.oid) order by t.tgname,t.tgrelid) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and not t.tgisinternal),
 'agenda',(select jsonb_agg(to_jsonb(e) order by id) from agenda_eventos e),
 'scopes',(select jsonb_agg(to_jsonb(e) order by id) from sc_clientes_escopos e),
 'hours',(select jsonb_agg(to_jsonb(e)) from sc_horarios_operacao e),
 'rules',(select jsonb_agg(to_jsonb(e)) from sc_regras_duracao e)
 ) r`)).rows[0].r;
 const before=await catalog();
 const apply=async()=>{for(const f of ['solicitacoes_parceiros','confirmacao_parceiros'])await db.exec(read(f+'_STAGING_PROPOSAL'));};
 await apply(); await db.exec(read('solicitacoes_rollback_STAGING_ONLY')); assert.deepEqual(await catalog(),before);
 await apply();
 await as(2);
 await db.query("select sc_solicitacao_enviar($1,'RS','Fictício','','Cidade fictícia','Endereço fictício','limpeza',10,0,$2,'10:30',60)",[id(40),day.d]);
 await db.exec('reset role');
 await assert.rejects(db.exec(read('solicitacoes_rollback_STAGING_ONLY')),/Rollback imediato bloqueado/);
 await db.exec('rollback');
 assert.equal((await db.query('select count(*)::int n from sc_solicitacoes_parceiros')).rows[0].n,1);
 assert.equal((await db.query("select count(*)::int n from pg_trigger where tgname='sc_agenda_margem'")).rows[0].n,1);
 await db.exec(read('solicitacoes_conter_STAGING_ONLY'));
 await as(2);
 assert.equal((await db.query("select * from sc_solicitacao_listar('RS')")).rows.length,1);
 await assert.rejects(db.query("select sc_solicitacao_enviar($1,'RS','Fictício','','Cidade fictícia','Endereço fictício','limpeza',10,0,$2,'10:30',60)",[id(41),day.d]),/permission denied/);
 await as(1);
 await assert.rejects(db.query("select sc_solicitacao_confirmar($1,'RS',true)",[id(40)]),/permission denied/);
 await assert.rejects(db.query("select sc_private.solicitacao_confirmar($1,'RS',true)",[id(40)]),/permission denied/);
 await db.exec('reset role');
 assert.equal((await db.query('select count(*)::int n from sc_solicitacoes_parceiros')).rows[0].n,1);
 console.log('PASS: rollback imediato restaura catálogo e dados; fila não vazia bloqueia reversão e mantém guardas; contenção bloqueia mutações, preserva leitura e dados');
 }finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
