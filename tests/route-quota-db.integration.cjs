'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),fixture=require('./helpers/field-inspection-fixture.cjs');
(async()=>{const {db,id,as}=await fixture();try{
 await db.exec(fs.readFileSync('supabase/rehearsals/20261221_cota_rotas_STAGING_PROPOSAL.sql','utf8'));
 await db.query("insert into sc_acessos(user_id,papel,ativo) values($1,'gestor_unidade',true),($2,'tecnico',true)",[id(2),id(3)]);
 await db.query("insert into sc_acesso_unidades values($1,'RS'),($2,'RS')",[id(2),id(3)]);
 const consume=u=>db.query('select sc_consumir_cota_rotas($1) ok',[u]).then(r=>r.rows[0].ok);
 await as(1);await db.query("insert into agenda_eventos(id,client_key,cliente,cidade,endereco,unidade,data,hora,duracao_min) values($1,'synthetic','Private name','Canoas','Synthetic Street','RS','2027-01-01','09:00',60)",[id(11)]);for(let i=0;i<3;i++)assert.equal(await consume('RS'),true);assert.equal(await consume('SC'),false);
 await as(2);const context=(await db.query("select * from sc_rotas_contexto('RS','2027-01-01','2027-01-01')")).rows;assert.equal(context.length,1);assert.ok(!('cliente'in context[0])&&!('telefone'in context[0]));await assert.rejects(db.query("select * from sc_rotas_contexto('SC','2027-01-01','2027-01-01')"),/autorizado/);await assert.rejects(consume('SC'),/autorizado/);assert.equal(await consume('RS'),true);
 await assert.rejects(db.query('select * from sc_private.cota_rotas_diaria'),/permission denied/);
 await as(3);await assert.rejects(db.query("select * from sc_rotas_contexto('RS','2027-01-01','2027-01-01')"),/autorizado/);await assert.rejects(consume('RS'),/autorizado/);
 await db.exec('reset role;set role anon');await assert.rejects(consume('RS'),/permission denied/);
 console.log('PASS: durable per-actor route quota, scoped manager permission, technical/anon denied, private counter');
 }finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
