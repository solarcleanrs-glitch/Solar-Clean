'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const activate of [false,true]){
 const host='consolidated.solar-clean-testes-crm.pages.dev',page=await browser.newPage({viewport:{width:412,height:915},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(seed=>{window.SCFullAppSyntheticSeed=seed;},{actors:{A:randomUUID(),B:randomUUID()},fixtureId:randomUUID(),noActivation:true,online:true,roles:{A:'gestor',B:'parceiro_horarios'}});
 await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname!==host)return route.abort();
 const file=path.resolve(decodeURIComponent(u.pathname).replace(/^\//,'')||'index.html');
 if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.abort();
 let body=fs.readFileSync(file);if(activate&&file.endsWith('/lib/partner-requests-integration.js'))body=body.toString().replace('const PARTNER_AGENDA_ENABLED=false','const PARTNER_AGENDA_ENABLED=true');
 return route.fulfill({body,contentType:path.extname(file)==='.js'?'application/javascript':path.extname(file)==='.html'?'text/html':'text/plain'});});
 await page.goto('https://'+host+'/tests/full-app-draft-sandbox.html');
 await page.waitForFunction(()=>SCOperationalAccessUI.storageReady()&&document.body.classList.contains('sc-home-visual'));
 assert.equal(await page.locator('#partnerAgendaPanel').count(),0);
 assert.equal(await page.locator('#newBtn').evaluate(b=>getComputedStyle(b,'::before').maskImage.startsWith('url(')),true);
 await page.evaluate(()=>{const original=window.fetch;window.partnerAgendaCalls=0;
 window.fetch=async(url,o)=>{if(String(url).endsWith('/sc_agenda_parceiro')){window.partnerAgendaCalls++;
 const input=JSON.parse(o.body);return new Response(JSON.stringify([{data:input.p_inicio,hora:'09:30:00',duracao_min:60,cliente:'Cliente sintético do parceiro',cidade:'Canoas',placas:12,unidade:'RS',status:'Agendado'}]));}return original(url,o);};});
 await page.evaluate(async()=>{document.querySelector('#techEmail').value='b@example.invalid';document.querySelector('#techPassword').value='synthetic';await cloudAuthLogin();});
 await page.waitForFunction(()=>SCOperationalAccessUI.storageReady()&&document.body.classList.contains('sc-partner-availability'));
 assert.equal(await page.locator('#agendaBtn').innerText(),activate?'Meus serviços e horários':'Consultar horários livres');
 for(const id of ['newBtn','historyBtn','crmBtn','adminBtn','settingsBtn','accountDraftPanel'])assert.equal(await page.locator('#'+id).isVisible(),false,id);
 await page.locator('#agendaBtn').click();await page.locator('#fieldAgendaScreen').waitFor({state:'visible',timeout:10000});
 assert.equal(await page.locator('#smartSchedulePanel').isVisible(),true);
 assert.equal(await page.locator('#legacyAgendaFromField').isVisible(),false);
 if(activate){
 await page.locator('#partnerAgendaLoad').click();await page.getByText('Cliente sintético do parceiro',{exact:false}).waitFor();
 assert.equal(await page.locator('#partnerAgendaUnit option').count(),1);
 assert.equal(await page.evaluate(()=>window.partnerAgendaCalls),1);
 // Invalidation must remove data immediately, even while field screen remains.
 await page.evaluate(()=>SCOperationalAccessUI.clear());
 assert.equal(await page.locator('#partnerAgendaPanel').isVisible(),false);
 assert.equal(await page.locator('#partnerAgendaRows').innerText(),'');
 }else{assert.equal(await page.locator('#partnerAgendaPanel').count(),0);assert.equal(await page.evaluate(()=>window.partnerAgendaCalls),0);}
 assert.deepEqual(errors,[]);await page.close();
 }
 console.log('PASS: complete app combined visual + dormant partner agenda; synthetic activation shows own services and clears on revoked context');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
