'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const host='solar-clean-testes-crm.pages.dev',page=await browser.newPage({viewport:{width:412,height:915},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(seed=>{window.SCFullAppSyntheticSeed=seed;},{actors:{A:randomUUID(),B:randomUUID()},fixtureId:randomUUID(),noActivation:true,online:true,roles:{A:'gestor',B:'tecnico'},fieldWrite:true});
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname!==host)return route.abort();const file=path.resolve(decodeURIComponent(url.pathname).replace(/^\//,'')||'index.html');if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.abort();return route.fulfill({body:fs.readFileSync(file),contentType:path.extname(file)==='.js'?'application/javascript':path.extname(file)==='.html'?'text/html':'text/plain'});});
 await page.goto('https://'+host+'/tests/full-app-draft-sandbox.html');await page.waitForFunction(()=>SCOperationalAccessUI.storageReady());
 await page.evaluate(()=>{
  const original=window.fetch;
  window.__campaignWait=false;
  window.fetch=async(url,o)=>{
   if(String(url).endsWith('/auth/v1/user'))return new Response('{}');
   if(String(url).includes('/crm_export_contacts?')){
    if(window.__campaignWait)await new Promise(r=>window.__releaseCampaign=r);
    return new Response(JSON.stringify([{id:'synthetic-1',cliente:'Cliente fictício',telefone:'+5551999990000',cidade:'Cidade',unidade:'RS',autorizacao:true,ultima_limpeza:'2025-01-01'}]));
   }
   return original(url,o);
  };
  show('crmScreen');document.getElementById('crmConsentPanel').open=true;document.getElementById('crmExportPanel').open=true;
 });
 assert.equal(await page.locator('#crmExportPanel').isVisible(),true);
 await page.locator('#crmConsentLoad').click();await page.waitForFunction(()=>document.querySelector('#crmConsentContact').options.length===2);
 await page.locator('#crmExportPreview').click();await page.waitForFunction(()=>!document.querySelector('#crmExportDownload').disabled);
 const download=page.waitForEvent('download');await page.locator('#crmExportDownload').click();assert.equal((await download).suggestedFilename(),'solar-clean-contatos-todas.csv');
 await page.evaluate(()=>{window.__campaignWait=true;document.querySelector('#crmConsentLoad').click();});
 await page.waitForFunction(()=>typeof window.__releaseCampaign==='function');
 await page.evaluate(async()=>{document.querySelector('#techEmail').value='b@example.invalid';document.querySelector('#techPassword').value='synthetic';await cloudAuthLogin();});
 await page.waitForFunction(()=>SCOperationalAccessUI.current()?.role==='tecnico');
 await page.evaluate(()=>window.__releaseCampaign());
 await page.waitForTimeout(150);
 assert.equal(await page.locator('#crmConsentContact option').count(),1);
 assert.equal(await page.locator('#crmExportPanel').evaluate(x=>x.hidden),true);
 assert.equal(await page.locator('#crmExportDownload').isDisabled(),true);
 assert.deepEqual(errors,[]);console.log('PASS: mobile synthetic global preview/download, stale request cannot leak after switching to technical account');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
