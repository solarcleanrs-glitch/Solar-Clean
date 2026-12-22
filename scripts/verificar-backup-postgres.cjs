'use strict';
// Leitura local. Nunca usa --dbname, URL, senha ou conexão a banco.
// Uso: node scripts/verificar-backup-postgres.cjs "backup.backup" "foto.jpg"
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),os=require('node:os'),{spawnSync}=require('node:child_process');
const expected=Object.freeze({dump:558614,photo:7806,toc:868});
const required=['public agenda_eventos','public vistorias','public sc_clientes_escopos','public crm_usuarios','public sc_acessos','auth users','storage objects'];
function safePath(file){if(typeof file!=='string'||!file.trim())throw Error('Informe os caminhos locais do dump e da imagem.');const p=path.resolve(file);const st=fs.statSync(p);if(!st.isFile())throw Error('O caminho não é um arquivo.');return {p,size:st.size};}
function hash(file){return new Promise((resolve,reject)=>{const h=crypto.createHash('sha256');const s=fs.createReadStream(file);s.on('data',b=>h.update(b));s.on('error',reject);s.on('end',()=>resolve(h.digest('hex')));});}
function pgTool(custom){
 if(!custom)return 'pg_restore';
 const p=path.resolve(custom);if(!/^pg_restore(?:\.exe)?$/i.test(path.basename(p))||!fs.statSync(p).isFile())throw Error('SC_PG_RESTORE deve apontar para pg_restore local.');
 return p;
}
function run(tool,args,spawn=spawnSync){const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^PG/i.test(k)));const r=spawn(tool,args,{env,encoding:'utf8',windowsHide:true,maxBuffer:8*1024*1024,timeout:120000});
 if(r.error||r.status!==0)throw Error('pg_restore não concluiu: '+(r.error?.code||'código '+r.status)+'. Confira a instalação/arquivo localmente, sem compartilhar logs sensíveis.');
 return r.stdout||'';}
function inspectToc(raw,expectedCount,requiredTables=required){
 const count=Number((raw.match(/^;\s*(?:Selected )?TOC Entries:\s*(\d+)\s*$/mi)||[])[1]);
 const lines=raw.split(/\r?\n/).filter(x=>/^\d+;\s+\d+\s+\d+\s+TABLE DATA\s+/.test(x));
 const missing=requiredTables.filter(t=>!lines.some(l=>l.includes(' TABLE DATA '+t+' ')));
 return {toc:Number.isSafeInteger(count)?count:null,correspondeToc:count===expectedCount,tabelasDadosPresentes:missing.length===0,ausentes:missing};
}
async function verify({dump,photo,tool,expect=expected,requiredTables=required,spawn=spawnSync}){
 const d=safePath(dump),p=safePath(photo);
 const exe=pgTool(tool);
 const toc=inspectToc(run(exe,['--list','--',d.p],spawn),expect.toc,requiredTables);
 // Sem -d: pg_restore reconstitui o fluxo SQL e o descarta. Não é restore.
 run(exe,['--file='+os.devNull,'--exit-on-error','--',d.p],spawn);
 const result={formato:'arquivo lógico PostgreSQL',dump:{bytes:d.size,sha256:await hash(d.p),tamanhoEsperado:d.size===expect.dump},foto:{bytes:p.size,sha256:await hash(p.p),tamanhoEsperado:p.size===expect.photo},...toc,leituraCompleta:true,restauracaoReal:false};
 result.correspondeMetadados=result.dump.tamanhoEsperado&&result.foto.tamanhoEsperado&&toc.correspondeToc&&toc.tabelasDadosPresentes;
 result.limite='Hash registrado agora, não comparado com hash original. Metadados e leitura não comprovam restauração nem vínculo da mídia.';
 return result;
}
if(require.main===module){(async()=>{try{
 if(process.argv.length!==4)throw Error('Uso: node scripts/verificar-backup-postgres.cjs "backup.backup" "foto.jpg"');
 const result=await verify({dump:process.argv[2],photo:process.argv[3],tool:process.env.SC_PG_RESTORE});
 console.log(JSON.stringify(result,null,2));if(!result.correspondeMetadados)process.exitCode=2;
}catch(e){console.error(e.message);process.exitCode=1;}})();}
module.exports={inspectToc,verify};
