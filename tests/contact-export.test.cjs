'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs');
const {phone,cutoff,prepare,csv}=require('../contact-export.js');
assert.equal(phone('(51) 99999-0000'),'+5551999990000');
assert.equal(phone('+55 48 3333-2222'),'+554833332222');
assert.equal(phone('+1 555 555 5555'),null);
assert.equal(cutoff('2026-08-31',6),'2026-02-28');
const row=(cliente,telefone,extra={})=>({cliente,telefone,unidade:'RS',cidade:'São Leopoldo',ultima_limpeza:'2025-12-20',autorizacao:true,...extra});
const data=[row('A, "B"','51999990000'),row('SC','48999990000',{unidade:'SC'}),row('Bloqueado','51999990001',{status_comercial:'Não contatar'}),row('Sem consentimento','51999990002',{autorizacao:false}),row('Duplicado','51999990003'),row('Outra pessoa','51999990003'),row('Recente','51999990004',{ultima_limpeza:'2026-12-01'}),row('Inválido','123')];
const result=prepare(data,{allowedUnits:['RS'],unit:'',months:6,today:'2026-12-21'});
assert.equal(result.contacts.length,1);
assert.match(csv(result.contacts),/A, ""B""/);
assert.match(csv(result.contacts),/\+5551999990000/);
assert.equal(result.counts.unauthorized,2);assert.equal(result.counts.conflict,1);assert.equal(result.counts.invalid,1);
const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
for(const file of ['contact-export.js','lib/contact-export-ui.js']){assert.ok(html.includes('src="'+file+'"'));assert.ok(sw.includes('"./'+file+'"'));}
const configSource=html.slice(html.indexOf('function cloudConfig(){'),html.indexOf('function cloudReady(){'));
for(const url of ['https://beeucewgvktmahoidhrg.supabase.co','https://arbitrary.invalid','https://zzphucuiqhzrilrddxnf.supabase.co']){const cloudConfig=new Function('$',configSource+';return cloudConfig;')(id=>({value:id==='#supabaseUrl'?url:'fake-key'}));assert.equal(cloudConfig().url,url.includes('zzphucuiqhzrilrddxnf')?url:'');}
assert.match(html,/window\.SCContactExportUI\?\.clear\(\)/);
console.log('PASS: phone, consent, conflicts, scope, age, CSV and staging assets');
