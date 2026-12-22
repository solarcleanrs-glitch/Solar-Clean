'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),fixture=require('./helpers/field-inspection-fixture.cjs');
(async()=>{const {db,id,as}=await fixture();try{
 for(const f of ['horarios_livres','regras_duracao','solicitacoes_parceiros','confirmacao_parceiros','contrapropostas'])await db.exec(fs.readFileSync('supabase/rehearsals/20261221_'+f+'_STAGING_PROPOSAL.sql','utf8'));
 const rollback=fs.readFileSync('supabase/rehearsals/20261221_contrapropostas_rollback_STAGING_ONLY.sql','utf8');
 await db.exec(rollback);
 assert.equal((await db.query("select to_regclass('public.sc_contrapropostas_parceiros') is null absent")).rows[0].absent,true);
 await db.exec(fs.readFileSync('supabase/rehearsals/20261221_contrapropostas_STAGING_PROPOSAL.sql','utf8'));
 const day=(await db.query("select ((now() at time zone 'America/Sao_Paulo')::date+7)::text d,extract(isodow from (now() at time zone 'America/Sao_Paulo')::date+7)::int dow")).rows[0];
 const yes=(await db.query("select id from sc_parceiros where nome='YES'")).rows[0].id,elysia=(await db.query("select id from sc_parceiros where nome='Elysia'")).rows[0].id;
 await db.query("insert into sc_acessos(user_id,papel,parceiro_id,ativo) values($1,'parceiro_horarios',$2,true),($3,'parceiro_horarios',$4,true)",[id(2),yes,id(3),elysia]);
 await db.query("insert into sc_acesso_unidades values($1,'RS'),($2,'RS')",[id(2),id(3)]);
 for(const n of [4,5]){await db.query("insert into auth.users values($1,$2)",[id(n),'synthetic-'+n+'@example.invalid']);await db.query("insert into crm_usuarios values($1)",[id(n)]);}
 await db.query("insert into sc_acessos(user_id,papel,ativo) values($1,'gestor_unidade',true),($2,'tecnico',true)",[id(4),id(5)]);
 await db.query("insert into sc_acesso_unidades values($1,'RS'),($2,'RS')",[id(4),id(5)]);
 await db.query("insert into sc_horarios_operacao values('RS',$1,'08:00','17:00',30)",[day.dow]);
 await db.query("insert into sc_regras_duracao values('RS','limpeza',20,240)");
 for(const [n,p,u,name,phone] of [[20,yes,'RS','Mesmo parceiro','(51) 99999-0000'],[21,elysia,'RS','Outro parceiro','51999990000'],[22,yes,'SC','Outra unidade','51999990000'],[23,yes,'RS','Homônimo','51999990001']]){
  await db.query("insert into sc_clientes_escopos(id,legacy_client_key,unidade,parceiro_id) values($1,$2,$3,$4)",[id(n),'history-'+n,u,p]);
  await db.query("insert into agenda_eventos(id,client_key,cliente,telefone,cidade,unidade,sc_escopo_id,data,hora,duracao_min,status) values($1,$2,$3,$4,'Cidade fictícia',$5,$6,current_date-10,'09:00',60,'Agendado')",[id(n+40),'history-'+n,name,phone,u,id(n)]);
 }
 const send=async(n,h)=> (await db.query("select sc_solicitacao_enviar($1,'RS','Cliente fictício','+55 51 99999-0000','Cidade fictícia','Endereço fictício','limpeza',10,0,$2,$3,60) r",[id(n),day.d,h])).rows[0].r;
 const alternatives=(req,unit='RS')=>db.query("select * from sc_solicitacao_alternativas($1,$2,$3,$3)",[req,unit,day.d]).then(r=>r.rows);
 const propose=(req,h,unit='RS')=>db.query("select sc_solicitacao_propor($1,$2,$3,$4,60) r",[req,unit,day.d,h]).then(r=>r.rows[0].r);
 const respond=(p,accept=true,unit='RS')=>db.query("select sc_solicitacao_responder($1,$2,$3) r",[p,unit,accept]).then(r=>r.rows[0].r);
 const list=()=>db.query("select * from sc_solicitacao_contrapropostas('RS')").then(r=>r.rows);
 const review=(req,unit='RS')=>db.query("select * from sc_solicitacao_revisar_cliente($1,$2)",[req,unit]).then(r=>r.rows);
 const confirm=req=>db.query("select sc_solicitacao_confirmar($1,'RS',true) r",[req]).then(r=>r.rows[0].r);
 await as(2);const a=await send(40,'08:00'),b=await send(41,'11:00'),c=await send(42,'14:00'),d=await send(43,'16:00');
 await assert.rejects(alternatives(a.id),/Gestão não autorizada/);await assert.rejects(review(a.id),/Gestão não autorizada/);
 await assert.rejects(db.query('select * from sc_contrapropostas_parceiros'),/permission denied/);
 await as(4);assert.ok((await alternatives(a.id)).every(x=>x.hora!=='08:00:00'));
 await assert.rejects(alternatives(a.id,'SC'),/Gestão não autorizada/);
 const matches=await review(a.id);assert.equal(matches.length,1);assert.equal(matches[0].escopo_id,id(20));assert.equal(matches[0].cliente,'Mesmo parceiro');
 assert.deepEqual(Object.keys(matches[0]).sort(),['cidade','cliente','escopo_id','ultimo_registro']);
 const p=await propose(a.id,'09:30');assert.deepEqual(await propose(a.id,'09:30'),p);
 await assert.rejects(propose(a.id,'10:00'),/Já existe/);
 const q=await propose(b.id,'12:30'),r=await propose(c.id,'15:30'),stale=await propose(d.id,'08:30');
 await assert.rejects(respond(p.id),/não autorizado/);
 await as(3);assert.equal((await list()).length,0);await assert.rejects(respond(p.id),/indisponível/);
 await as(5);await assert.rejects(review(a.id),/Gestão não autorizada/);await assert.rejects(list(),/não autorizado/);
 await as(2);assert.equal((await list()).length,4);await assert.rejects(respond(p.id,true,'SC'),/não autorizado/);
 await db.exec('reset role');await db.query("insert into agenda_eventos(id,client_key,cliente,unidade,data,hora,duracao_min,status) values($1,'fixture-conflict','Fictício','RS',$2,'08:30',30,'Agendado')",[id(80),day.d]);
 await as(2);await assert.rejects(respond(stale.id),/Horário ou duração mudou/);
 assert.equal((await list()).find(x=>x.id===stale.id).estado,'pendente');
 const accepted=await respond(p.id);assert.equal(accepted.estado,'aceita');assert.deepEqual(await respond(p.id),accepted);await assert.rejects(respond(p.id,false),/já registrada/);
 const declined=await respond(q.id,false);assert.equal(declined.estado,'recusada');assert.deepEqual(await respond(q.id,false),declined);
 await db.exec('reset role');
 assert.equal((await db.query("select estado from sc_solicitacoes_parceiros where id=$1",[a.id])).rows[0].estado,'substituida');
 assert.equal((await db.query("select estado,hora_proposta from sc_solicitacoes_parceiros where id=$1",[accepted.nova_solicitacao_id])).rows[0].hora_proposta,'09:30:00');
 assert.equal((await db.query("select count(*)::int n from agenda_eventos")).rows[0].n,5);
 await as(4);await assert.rejects(confirm(a.id),/não está pendente/);assert.equal((await confirm(accepted.nova_solicitacao_id)).estado,'confirmada');
 // Original already confirmed before partner response: proposal closes.
 assert.equal((await confirm(c.id)).estado,'confirmada');
 await as(2);assert.equal((await list()).find(x=>x.id===r.id).estado,'encerrada');await assert.rejects(respond(r.id),/encerrada/);
 // No booking and no client merge created just by proposing/accepting.
 await db.exec('reset role');assert.equal((await db.query("select count(*)::int n from agenda_eventos")).rows[0].n,7);
 await assert.rejects(db.exec(rollback),/Rollback de contrapropostas bloqueado/);await db.exec('rollback');
 await db.exec(fs.readFileSync('supabase/rehearsals/20261221_contrapropostas_conter_STAGING_ONLY.sql','utf8'));
 await as(2);assert.equal((await list()).length,4);await assert.rejects(respond(stale.id),/permission denied/);
 await as(4);await assert.rejects(propose(d.id,'16:30'),/permission denied/);
 console.log('PASS: alternativas, revisão restrita, proposta idempotente, aceitação/rejeição, criação pendente, disputa com confirmação antiga, nenhum vínculo automático');
 }finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
