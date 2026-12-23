'use strict';
// Cross-check actual staged artifact, not workspace: no SQL/tests/config, no missing offline assets.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.argv[2]||'homologacao'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const index=read('index.html'),sw=read('sw.js'),manifest=JSON.parse(read('manifest.json')),integration=read('lib/partner-requests-integration.js');
for(const flag of ['PILOT_ENABLED','PARTNER_AGENDA_ENABLED']){
 assert.match(integration,new RegExp('const '+flag+'=false;'),flag+' must remain dormant');
 assert.equal((integration.match(new RegExp('const '+flag+'=','g'))||[]).length,1);
}
assert.match(sw,/solar-clean-staging-20261222-unificada-09/);
assert.match(read('lib/operational-access-ui.js'),/20261222-unificada-09/);
assert.match(index,/homologNotice/);
const cache=JSON.parse(sw.match(/const FILES_TO_CACHE = (\[[\s\S]*?\]);/)[1]);
assert.equal(new Set(cache).size,cache.length);
const localScripts=[...index.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(x=>x[1]).filter(x=>!x.startsWith('https://'));
for(const src of [...localScripts,'manifest.json','logo.png',...manifest.icons.map(x=>x.src.replace(/^\.\//,''))]){
 assert.ok(cache.includes('./'+src),src+' missing from offline cache');
}
for(const file of cache){assert.ok(file.startsWith('./')&&!file.includes('..'));if(file!=='./')assert.ok(fs.statSync(path.join(root,file)).isFile(),file);}
function walk(dir,prefix=''){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name),prefix+e.name+'/'):[prefix+e.name]);}
for(const file of walk(root)){
 assert.ok(/^(?:index\.html|manifest\.json|sw\.js|contact-export\.js|logo\.png|icon-(?:192|512)\.svg|lib\/[a-z0-9-]+\.js)$/.test(file),'unexpected package file '+file);
}
console.log('PASS: candidate flag gates, packaged static assets and offline cache complete, no SQL/test/config artifacts');
