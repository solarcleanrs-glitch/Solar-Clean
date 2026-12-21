'use strict';
const assert=require('node:assert/strict'),api=require('../lib/partner-requests-integration.js');
let mounted=0,cleared=0,updated=0,online=true,ready=true,token='Bearer synthetic',generation=1;
let p={actor:'fixture',revision:'r1',role:'parceiro_horarios',units:['RS'],capabilities:{agenda_read:true}};
let config={url:'https://zzphucuiqhzrilrddxnf.supabase.co'};
const deps={enabled:true,hostname:'preview.solar-clean-testes-crm.pages.dev',online:()=>online,ready:()=>ready,config:()=>config,profile:()=>p,
 actor:()=>p.actor,generation:()=>generation,headers:()=>({Authorization:token}),fetch:()=>{throw Error('Never call network in the adapter');},
 host:{},mount:()=>{mounted++;return {clear(){cleared++;},update(){updated++;}}}};
api.install({...deps,enabled:false});assert.equal(mounted,0);
api.install({...deps,hostname:'solar-clean-testes-crm.pages.dev.evil.com'});assert.equal(mounted,0);
api.install({...deps,hostname:'a.b.solar-clean-testes-crm.pages.dev'});assert.equal(mounted,0);
const provider=api.createProvider(deps);const session=provider();assert.ok(session);session.check();
const panel=api.install(deps);assert.equal(mounted,1);assert.equal(updated,1);
generation++;assert.throws(()=>session.check(),/alterada/);
token='Bearer other';assert.throws(()=>session.check(),/alterada/);
online=false;panel.updateAccess();assert.equal(cleared,1);assert.equal(provider(),null);
online=true;ready=false;assert.equal(provider(),null);ready=true;
config={url:'https://beeucewgvktmahoidhrg.supabase.co'};assert.equal(provider(),null);
config={url:'https://zzphucuiqhzrilrddxnf.supabase.co'};
p={...p,role:'tecnico'};assert.equal(provider(),null);
p={...p,role:'gestor_unidade'};assert.equal(provider(),null);
p={...p,capabilities:{agenda_read:true,agenda_manage:true}};assert.ok(provider());
p={...p,units:['OTHER']};assert.equal(provider(),null);
console.log('PASS: integração desativada por padrão, host/projeto/papel, troca de sessão, offline e acesso validado');
