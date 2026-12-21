'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),fixture=require('./helpers/field-inspection-fixture.cjs');
(async()=>{const {db,id,as}=await fixture();try{
 await db.exec(fs.readFileSync('supabase/rehearsals/20261221_horarios_livres_STAGING_PROPOSAL.sql','utf8'));
 const date=(await db.query("select ((now() at time zone 'America/Sao_Paulo')::date+7)::text d,extract(isodow from (now() at time zone 'America/Sao_Paulo')::date+7)::int dow")).rows[0];
 const yes=(await db.query("select id from sc_parceiros where nome='YES'")).rows[0].id;
 const elysia=(await db.query("select id from sc_parceiros where nome='Elysia'")).rows[0].id;
 await db.query("insert into sc_acessos(user_id,papel,parceiro_id,ativo) values($1,'parceiro_horarios',$2,true),($3,'parceiro_horarios',$4,true)",[id(2),yes,id(3),elysia]);
 await db.query("insert into sc_acesso_unidades values($1,'RS'),($2,'RS')",[id(2),id(3)]);
 const list=unit=>db.query("select * from sc_horarios_livres($1,$2,$2,60)",[unit,date.d]).then(r=>r.rows);
 await as(1);assert.equal((await list('RS')).length,0,'No unconfigured working hours');
 await db.query("insert into sc_horarios_operacao values('RS',$1,'08:00','12:00',30)",[date.dow]);
 await db.query("insert into agenda_eventos(id,client_key,cliente,unidade,data,hora,duracao_min,status) values($1,'private','Private customer','RS',$2,'09:00',60,'Agendado'),($3,'private2','Other customer','RS',$2,'11:00',60,'Cancelado')",[id(30),date.d,id(31)]);
 const global=await list('RS');assert.ok(global.length);assert.ok(global.every(r=>r.hora>='10:30:00'));assert.deepEqual(Object.keys(global[0]).sort(),['data','duracao_min','hora','margem_min'].sort());
 for(const n of [2,3]){await as(n);const profile=(await db.query('select sc_acesso_operacional() p')).rows[0].p;assert.equal(profile.role,'parceiro_horarios');assert.equal(profile.capabilities.agenda_read,true);assert.ok(Object.entries(profile.capabilities).every(([k,v])=>k==='agenda_read'||!v));await assert.rejects(db.query("select * from sc_agenda_campo($1,$1,'RS')",[date.d]),/autorizado/);assert.equal((await db.query('select * from agenda_eventos')).rows.length,0);assert.deepEqual(await list('RS'),global);await assert.rejects(list('SC'),/indisponível/);assert.equal((await db.query('select * from sc_horarios_operacao')).rows.length,0);await assert.rejects(db.query("insert into sc_horarios_operacao values('RS',1,'13:00','14:00',30)"),/row-level security/);}
 await db.exec('reset role');await db.query("update sc_parceiros set ativo=false where id=$1",[yes]);await as(2);await assert.rejects(list('RS'),/indisponível/);
 await db.exec('reset role;set role anon');await assert.rejects(list('RS'),/permission denied/);
 console.log('PASS: configured-only capacity, whole-unit collisions, cancellation, margins, YES/Elysia projections, unauthorized unit, RLS and inactive partner');
 }finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
