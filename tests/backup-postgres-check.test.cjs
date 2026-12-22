'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{verify,inspectToc}=require('../scripts/verificar-backup-postgres.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sc-backup-fixture-'));
 try{
  const dump=path.join(dir,'fixture.backup'),photo=path.join(dir,'fixture.jpg');fs.writeFileSync(dump,'fixture dump');fs.writeFileSync(photo,'fixture image');
  const toc=';     TOC Entries: 2\n1; 0 42 TABLE DATA public agenda_eventos postgres\n2; 0 43 TABLE DATA storage objects postgres\n';
  assert.deepEqual(inspectToc(toc,2,['public agenda_eventos','storage objects']),{toc:2,correspondeToc:true,tabelasDadosPresentes:true,ausentes:[]});
  assert.equal(inspectToc(toc,3,['auth users']).correspondeToc,false);
  let calls=[];const spawn=(tool,args,opts)=>{calls.push(args);assert.equal(args.includes('--dbname'),false);assert.ok(args.at(-1)===dump);assert.ok(!Object.keys(opts.env).some(k=>/^PG/i.test(k)));return {status:0,stdout:args[0]==='--list'?toc:''};};
  const options={dump,photo,expect:{dump:12,photo:13,toc:2},requiredTables:['public agenda_eventos','storage objects'],spawn};
  const r=await verify(options);assert.equal(r.correspondeMetadados,true);assert.equal(r.restauracaoReal,false);assert.equal(r.dump.sha256.length,64);assert.equal(calls.length,2);assert.ok(calls[1][0].startsWith('--file='));
  await assert.rejects(verify({...options,spawn:()=>({status:1,stdout:''})}),/não concluiu/);
  const mismatch=await verify({...options,expect:{dump:999,photo:13,toc:2}});assert.equal(mismatch.correspondeMetadados,false);
  console.log('PASS: leitura local, checksum, tamanho/TOC, sem conexão e falha explícita; não confunde leitura com restore');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
