'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.SC_BROWSER_EXECUTABLE?{executablePath:process.env.SC_BROWSER_EXECUTABLE}:{})});try{
 const host='solar-clean-testes-crm.pages.dev',page=await browser.newPage({viewport:{width:412,height:915},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(seed=>{window.SCFullAppSyntheticSeed=seed;},{actors:{A:randomUUID(),B:randomUUID()},fixtureId:randomUUID(),noActivation:true,online:true,roles:{A:'gestor',B:'parceiro_horarios'}});
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname!==host)return route.abort();const file=path.resolve(decodeURIComponent(url.pathname).replace(/^\//,'')||'index.html');if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.abort();return route.fulfill({body:fs.readFileSync(file),contentType:path.extname(file)==='.js'?'application/javascript':path.extname(file)==='.html'?'text/html':'text/plain'});});
 await page.goto('https://'+host+'/tests/full-app-draft-sandbox.html');await page.waitForFunction(()=>SCOperationalAccessUI.storageReady());
 const waitResult=async(id,expected)=>{try{await page.waitForFunction(({id,expected})=>{const e=document.getElementById(id);return (e.value??e.textContent).includes(expected);},{id,expected},{timeout:10000});}catch(e){const status=await page.evaluate(()=>Object.fromEntries(['smartStatus','smartEstimateStatus','smartDuration','smartCity','smartResults'].map(id=>{const e=document.getElementById(id);return [id,e.value??e.textContent]})));throw Error('Expected '+id+' to contain '+expected+'; diagnostics '+JSON.stringify(status)+'; '+e.message);}};
 await page.evaluate(()=>{
 const original=window.fetch;window.fetch=async(url,o)=>{if(String(url).includes('/sc_horarios_livres?')){const input=JSON.parse(o.body);return new Response(JSON.stringify([{data:input.p_inicio,hora:'10:30:00',duracao_min:input.p_duracao,margem_min:30}]));}
 if(String(url).endsWith('/functions/v1/solar-schedule')){const inpt=JSON.parse(o.body);if(inpt.demo==='public-landmarks')return new Response(JSON.stringify({mode:'demo_google_maps',geocoded:2,origin:'Ponto público A',destination:'Ponto público B',meters:5000,seconds:600}));return new Response(JSON.stringify({mode:'google_maps',total:1,options:[{id:inpt.start+'T10:30',date:inpt.start,time:'10:30',duration:inpt.duration,status:'verified',beforeMinutes:15,afterMinutes:20,incrementMinutes:10,incrementKm:4}],assistantMode:'openai',assistant:{optionId:inpt.start+'T10:30',reasons:['fits_travel_margin']}}));}
 if(String(url).includes('/sc_regras_duracao?'))return new Response(JSON.stringify([{unidade:'RS',servico:'limpeza',base_min:20,seg_por_placa:90}]));
 if(String(url).includes('/sc_agenda_campo?'))return new Response('[]');return original(url,o);};
 });
 await page.locator('#agendaBtn').click();
 await page.locator('summary').filter({hasText:'Horários livres e agendamento inteligente'}).click();
 await page.locator('#smartPlates').fill('20');await page.locator('#smartExtra').fill('10');await page.locator('#smartEstimate').click();await waitResult('smartDuration','60');
 await page.locator('#smartCity').fill('Canoas');await page.locator('#smartSearch').click();await waitResult('smartResults','10:30');
 assert.equal(await page.locator('#smartManagerFields').isVisible(),true);
 await page.locator('#smartAddress').fill('Rua fictícia');await page.locator('#smartAssist').click();await waitResult('smartResults','Desvio estimado: 10 min');assert.ok((await page.locator('#smartResults').innerText()).includes('Assistente IA'));
 await page.locator('#smartDemo').click();await waitResult('smartDemoStatus','5 km · 10 min');
 await page.locator('#smartPlates').fill('21');assert.equal(await page.locator('#smartDuration').inputValue(),'');assert.equal(await page.locator('#smartResults').innerText(),'');
 await page.evaluate(async()=>{document.querySelector('#techEmail').value='b@example.invalid';document.querySelector('#techPassword').value='synthetic';await cloudAuthLogin();});
 await page.waitForFunction(()=>SCOperationalAccessUI.current()?.role==='parceiro_horarios');
 await page.waitForFunction(()=>SCOperationalAccessUI.storageReady()&&document.body.classList.contains('sc-partner-availability'));
 for(const id of ['newBtn','historyBtn','crmBtn','adminBtn','settingsBtn','accountDraftPanel'])assert.equal(await page.locator('#'+id).isVisible(),false,id);
 assert.equal(await page.locator('#agendaBtn').innerText(),'Consultar horários livres');
 assert.equal(await page.locator('#agendaBtn').isVisible(),true);
 assert.equal(await page.locator('#loginBtn').isVisible(),true);
 assert.equal(await page.evaluate(()=>SCOperationalAccessUI.canOpen('formScreen')),false);

 await page.locator('#agendaBtn').click();
 assert.equal(await page.locator('#smartManagerFields').isVisible(),false);assert.equal(await page.locator('#smartAssist').isVisible(),false);assert.equal(await page.locator('#smartDemo').isVisible(),false);assert.equal(await page.locator('#smartConfig').isVisible(),false);assert.equal(await page.locator('#fieldAgendaPanel').isVisible(),false);assert.equal(await page.locator('#smartCity').inputValue(),'');assert.equal(await page.locator('#smartDuration').inputValue(),'90');assert.equal(await page.locator('#smartUnit option[value="SC"]').evaluate(o=>o.disabled),true);assert.equal(await page.locator('#crmBtn').isDisabled(),true);
 await page.waitForFunction(()=>{const panel=document.getElementById('smartSchedulePanel');return panel?.open&&!panel.hidden&&!document.getElementById('fieldAgendaScreen').classList.contains('hidden');});
 assert.equal(await page.locator('#legacyAgendaFromField').isVisible(),false);
 await page.locator('#smartSearch').click();await waitResult('smartResults','10:30');
 assert.deepEqual(errors,[]);console.log('PASS: manager route candidate and separate partner availability-only screen, no stale fields or SC access');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
