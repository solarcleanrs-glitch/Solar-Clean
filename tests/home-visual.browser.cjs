'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const host='visual.solar-clean-testes-crm.pages.dev',page=await browser.newPage({viewport:{width:412,height:915},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(seed=>{window.SCFullAppSyntheticSeed=seed;},{actors:{A:randomUUID(),B:randomUUID()},fixtureId:randomUUID(),noActivation:true,roles:{A:'gestor',B:'parceiro_horarios'}});
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname!==host)return route.abort();const file=path.resolve(decodeURIComponent(url.pathname).replace(/^\//,'')||'index.html');if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.abort();return route.fulfill({body:fs.readFileSync(file),contentType:path.extname(file)==='.js'?'application/javascript':path.extname(file)==='.html'?'text/html':'application/octet-stream'});});
 await page.goto('https://'+host+'/tests/full-app-draft-sandbox.html');
 await page.waitForFunction(()=>SCOperationalAccessUI.storageReady()&&document.body.classList.contains('sc-home-visual'));
 for(const width of [320,412,600,768,1366]){
  await page.setViewportSize({width,height:915});
  const metrics=await page.evaluate(()=>({width:innerWidth,doc:document.documentElement.scrollWidth,columns:getComputedStyle(document.querySelector('#home .topactions')).gridTemplateColumns.split(' ').length,buttons:[...document.querySelectorAll('#home .topactions button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>({id:b.id,x:b.getBoundingClientRect().left,right:b.getBoundingClientRect().right,height:b.getBoundingClientRect().height,overflow:b.scrollWidth>b.clientWidth,icon:getComputedStyle(b,'::before').maskImage}))}));
  assert.ok(metrics.doc<=width+1,JSON.stringify(metrics));
  assert.equal(metrics.columns,width<480?1:2);
  assert.equal(metrics.buttons.length,8);
  for(const b of metrics.buttons){assert.ok(b.x>=0&&b.right<=width+1&&b.height>=50&&!b.overflow,JSON.stringify(b));assert.ok(b.icon.includes('data:image/svg+xml'),b.id);}
 }
 await page.locator('#newBtn').focus();assert.equal(await page.locator('#newBtn').evaluate(b=>b.matches(':focus-visible')),true);
 assert.equal(await page.locator('#newBtn').evaluate(b=>getComputedStyle(b).outlineStyle),'solid');
 // Confirm the authorized manager still pulls, and track all raw visit requests.
 const managerSync=await page.evaluate(async()=>{
  window.__baseVisualFetch=window.fetch;window.__rawVisitCalls=[];
  window.fetch=(url,options)=>{if(String(url).includes('/rest/v1/vistorias?')){window.__rawVisitCalls.push(String(url));return Promise.resolve(new Response('[]',{status:200}));}return window.__baseVisualFetch(url,options);};
  const result=await syncAll();return {result,calls:window.__rawVisitCalls.length};
 });
 assert.equal(managerSync.result,true);assert.equal(managerSync.calls,1);
 // Print mode must discard the decorative home skin.
 await page.emulateMedia({media:'print'});
 assert.equal(await page.locator('#home').isVisible(),false);
 assert.equal(await page.locator('body').evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(255, 255, 255)');
 await page.emulateMedia({media:'screen'});
 await page.setViewportSize({width:412,height:915});
 await page.locator('#agendaBtn').click();
 await page.locator('#fieldAgendaScreen').waitFor({state:'visible',timeout:10000});
 await page.evaluate(async()=>{document.querySelector('#techEmail').value='b@example.invalid';document.querySelector('#techPassword').value='synthetic';await cloudAuthLogin();});
 await page.waitForFunction(()=>SCOperationalAccessUI.storageReady()&&document.body.classList.contains('sc-partner-availability'));
 for(const id of ['newBtn','historyBtn','crmBtn','adminBtn','settingsBtn','accountDraftPanel'])assert.equal(await page.locator('#'+id).isVisible(),false,id);
 assert.equal(await page.locator('#agendaBtn').innerText(),'Consultar horários livres');
 assert.equal(await page.locator('#agendaBtn').isVisible(),true);
 assert.equal(await page.locator('#agendaBtn').evaluate(b=>getComputedStyle(b,'::before').maskImage.startsWith('url(')),true);
 assert.equal(await page.evaluate(()=>SCOperationalAccessUI.canOpen('crmScreen')),false);
 await page.locator('#agendaBtn').click();await page.locator('#fieldAgendaScreen').waitFor({state:'visible',timeout:10000});
 // A confirmed partner must never trigger even an empty raw vistorias request.
 assert.deepEqual(await page.evaluate(async()=>{window.__rawVisitCalls.length=0;window.SCFullAppSyntheticSeed.online=true;lastAutoSyncAt=0;return [await syncAll(),await autoSync('partner regression'),window.__rawVisitCalls.length];}),[false,false,0]);
 // Reproduce hosted offline/failed access path without a real external network.
 await page.evaluate(async()=>{window.SCFullAppSyntheticSeed.online=true;window.__visualFetch=window.fetch;window.fetch=(...args)=>String(args[0]).endsWith('/sc_acesso_operacional')?Promise.reject(new TypeError('Failed to fetch')):window.__visualFetch(...args);await SCOperationalAccessUI.refresh();});
 await page.locator('#home').waitFor({state:'visible'});
 assert.equal(await page.evaluate(()=>SCOperationalAccessUI.current()),null);
 assert.deepEqual(await page.evaluate(async()=>{lastAutoSyncAt=0;return [await syncAll(),await autoSync('unconfirmed regression'),window.__rawVisitCalls.length];}),[false,false,0]);
 for(const id of ['newBtn','historyBtn','crmBtn','adminBtn','agendaBtn','settingsBtn','accountDraftPanel','accountStorageNotice'])assert.equal(await page.locator('#'+id).isVisible(),false,id);
 for(const id of ['loginBtn','installBtn'])assert.equal(await page.locator('#'+id).isVisible(),true,id);
 assert.match(await page.locator('#operationalAccessStatus').innerText(),/Não foi possível consultar as permissões/);
 assert.equal(await page.evaluate(()=>SCOperationalAccessUI.canOpen('crmScreen')),false);
 await page.evaluate(()=>{window.SCFullAppSyntheticSeed.online=false;window.dispatchEvent(new Event('offline'));});
 assert.match(await page.locator('#operationalAccessStatus').innerText(),/Sem conexão/);
 await page.evaluate(()=>{window.SCFullAppSyntheticSeed.online=true;window.fetch=window.__visualFetch;window.dispatchEvent(new Event('online'));});
 await page.waitForFunction(()=>SCOperationalAccessUI.storageReady()&&document.body.classList.contains('sc-partner-availability'));
 assert.equal(await page.locator('#agendaBtn').isVisible(),true);assert.equal(await page.locator('#crmBtn').isVisible(),false);
 assert.equal(await page.locator('#agendaBtn').innerText(),'Consultar horários livres');
 assert.equal(await page.evaluate(()=>window.__rawVisitCalls.length),0,'Reconnect must not pull raw vistorias for a partner');
 assert.deepEqual(errors,[]);
 // Host boundary, intercepted synthetic page, never connects to a real host.
 const outside=await browser.newPage();await outside.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<body></body>'}));
 await outside.goto('https://solar-clean-testes-crm.pages.dev.example.invalid/');
 await outside.evaluate(()=>window.SCOperationalAccess={});
 await outside.addScriptTag({path:path.resolve('lib/operational-access-ui.js')});
 assert.equal(await outside.locator('#scHomeVisualPrototype').count(),0);
 assert.equal(await outside.locator('body').evaluate(b=>b.classList.contains('sc-home-visual')),false);
 console.log('PASS: 320–1366px, icons, keyboard focus, print, manager and partner navigation, offline denial with neutral home, reconnect, non-test lookalike hostname excluded');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
