'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:412,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>route.request().url()==='https://fixture.solar-clean-testes-crm.pages.dev/'?route.fulfill({contentType:'text/html',body:'<section id="fieldAgendaScreen"><details id="smartSchedulePanel"><summary>Horários livres</summary></details></section>'}):route.abort());
 await page.goto('https://fixture.solar-clean-testes-crm.pages.dev/');
 await page.evaluate(()=>{
  window.actor='00000000-0000-4000-8000-000000000002';window.role='parceiro_horarios';window.online=true;window.authSessionGeneration=1;
  window.cloudConfig=()=>({url:'https://zzphucuiqhzrilrddxnf.supabase.co'});
  window.appDraftContext=()=>({actor:window.actor});
  window.crmHistoryCloudHeaders=()=>({Authorization:'Bearer '+window.actor});
  window.SCOperationalAccessUI={current:()=>({actor:window.actor,revision:'r1',role:window.role,units:['RS'],capabilities:{agenda_read:true,agenda_manage:window.role==='gestor'}}),storageReady:()=>window.online};
  window.delayed=false;window.calls=[];
  window.fetch=async(url,opts)=>{const query=JSON.parse(opts.body);window.calls.push({url,query});const actor=window.actor;
   if(window.delayed)await new Promise(r=>window.releaseResponse=r);
   return new Response(JSON.stringify([{data:query.p_inicio,hora:'09:30:00',duracao_min:60,cliente:actor.endsWith('2')?'Cliente YES fictício <script>':'Cliente Elysia fictício',cidade:'Canoas',placas:10,unidade:'RS',status:'Agendado'}]));};
 });
 const script=fs.readFileSync('lib/partner-requests-integration.js','utf8');
 await page.addScriptTag({content:script});
 assert.equal(await page.locator('#partnerAgendaPanel').count(),0);
 // Activate only in intercepted, synthetic browser fixture.
 await page.addScriptTag({content:script.replace('const PARTNER_AGENDA_ENABLED=false','const PARTNER_AGENDA_ENABLED=true')});
 await page.locator('#partnerAgendaLoad').click();await page.getByText('Cliente YES fictício <script>',{exact:false}).waitFor();
 assert.equal(await page.locator('#smartSchedulePanel').isVisible(),true);
 assert.equal(await page.locator('#partnerAgendaUnit option').count(),1);
 await page.locator('#partnerAgendaPreset').selectOption('7');
 assert.equal(await page.getByText('Cliente YES fictício <script>',{exact:false}).count(),0);
 const period=await page.evaluate(()=>[document.querySelector('#partnerAgendaStart').value,document.querySelector('#partnerAgendaEnd').value]);
 assert.equal((Date.parse(period[1])-Date.parse(period[0]))/86400000,6);
 await page.evaluate(()=>{window.delayed=true});await page.locator('#partnerAgendaLoad').click();await page.waitForFunction(()=>typeof window.releaseResponse==='function');
 await page.evaluate(()=>{window.actor='00000000-0000-4000-8000-000000000003';window.authSessionGeneration++;window.SCPartnerAgendaIntegration.updateAccess();window.delayed=false;window.releaseResponse();});
 await page.locator('#partnerAgendaLoad').click();await page.getByText('Cliente Elysia fictício',{exact:false}).waitFor();
 assert.equal(await page.getByText('Cliente YES fictício <script>',{exact:false}).count(),0);
 await page.evaluate(()=>{window.online=false;window.SCPartnerAgendaIntegration.updateAccess();});assert.equal(await page.locator('#partnerAgendaPanel').isVisible(),false);assert.equal(await page.locator('#partnerAgendaRows').innerText(),'');
 await page.evaluate(()=>{window.online=true;window.role='gestor';window.SCPartnerAgendaIntegration.updateAccess();});assert.equal(await page.locator('#partnerAgendaPanel').isVisible(),false);
 assert.deepEqual(errors,[]);console.log('PASS: partner calendar preset, no hidden raw data, text-safe labels, account-switch race and offline clearing');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
