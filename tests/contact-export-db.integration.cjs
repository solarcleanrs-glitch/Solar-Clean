'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),fixture=require('./helpers/field-inspection-fixture.cjs');
(async()=>{
 const {db,id,as}=await fixture();
 try{
 for(const file of fs.readdirSync('supabase/migrations').filter(x=>/^20261126|^20261127/.test(x)).sort())await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'));
 await db.query("insert into sc_acessos(user_id,papel,ativo) values($1,'gestor_unidade',true),($2,'tecnico',true)",[id(2),id(3)]);
 await db.query("insert into sc_acesso_unidades values($1,'RS'),($2,'RS')",[id(2),id(3)]);
 await as(1);
 for(const [n,unit,phone] of [[10,'RS','+5551999990000'],[11,'SC','+5548999990000'],[12,'RS','+5551999990001']]){
 const event='event-'+n;
 await db.query('select sc_importar_cliente_google($1,$2,$3,$4,$5,true)',[id(n),'synthetic-calendar',event,{cliente:'Synthetic '+n,telefone:phone,cidade:'City',endereco:'Street',unidade:unit,origem:'particular',parceiro_id:null},{id:event,status:'confirmed'}]);
 }
 const list=async()=> (await db.query('select * from crm_export_contacts order by id')).rows;
 const consent=(n,value,phone,unit)=>db.query('select sc_confirmar_autorizacao_campanha($1,$2,$3,$4,$5)',[id(n),value,'Synthetic test',phone,unit]);
 assert.equal((await list()).length,3);assert.ok((await list()).every(r=>!r.autorizacao));
 await consent(10,true,'+5551999990000','RS');
 assert.equal((await list()).find(r=>r.id===id(10)).autorizacao,true);
 await assert.rejects(consent(10,true,'+5551999999999','RS'),/alterado|indisponível/);
 await consent(10,false,'+5551999990000','RS');
 assert.equal((await list()).find(r=>r.id===id(10)).autorizacao,false);
 await as(2);assert.equal((await list()).length,0);await assert.rejects(consent(10,true,'+5551999990000','RS'),/alterado|indisponível/);
 await as(3);assert.equal((await list()).length,0);await assert.rejects(consent(11,true,'+5548999990000','SC'),/alterado|indisponível/);
 await db.exec('reset role;set role anon');await assert.rejects(list(),/permission denied/);
 console.log('PASS: composed migrations, global manager, consent/revocation, stale phone, unit manager/technician/anon denied');
 }finally{await db.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
