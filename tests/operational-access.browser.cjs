'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const host of ['solar-clean-testes-crm.pages.dev','candidate.solar-clean-testes-crm.pages.dev']){
  const page=await browser.newPage({viewport:{width:412,height:915},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(seed=>{window.SCFullAppSyntheticSeed=seed;},{actors:{A:randomUUID(),B:randomUUID()},fixtureId:randomUUID(),noActivation:true,roles:{A:'gestor_unidade',B:'tecnico'}});
  await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname!==host)return route.abort();const file=path.resolve(decodeURIComponent(url.pathname).replace(/^\//,'')||'index.html');if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.abort();return route.fulfill({body:fs.readFileSync(file),contentType:path.extname(file)==='.js'?'application/javascript':path.extname(file)==='.html'?'text/html':'text/plain'});});
  await page.goto(`https://${host}/tests/full-app-draft-sandbox.html`);await page.waitForFunction(()=>SCOperationalAccessUI.current()?.role==='gestor_unidade');
  assert.equal(await page.locator('#newBtn').isDisabled(),false);assert.equal(await page.locator('#historyBtn').isDisabled(),false,'scoped managers use the permission-specific cache');
  await page.evaluate(()=>{setTech({name:'Regis synthetic',email:'regis@example.invalid',cloud:true});});await page.waitForFunction(()=>SCOperationalAccessUI.current()?.role==='gestor_unidade');
  const limited=await page.evaluate(()=>({sc:isRegisTech(),finance:canSeeAgendaFinance(),rs:canSeeAgendaUnit('RS'),scUnit:canSeeAgendaUnit('SC')}));
  assert.deepEqual(limited,{sc:false,finance:true,rs:true,scUnit:false});
  assert.equal(await page.locator('#serviceUnit option[value="SC"]').evaluate(o=>o.disabled),true);
  await page.evaluate(async()=>{document.querySelector('#techEmail').value='b@example.invalid';document.querySelector('#techPassword').value='synthetic';await cloudAuthLogin();});
  await page.waitForFunction(()=>SCOperationalAccessUI.current()?.role==='tecnico');
  for(const id of ['newBtn','historyBtn','crmBtn','adminBtn','legacyAgendaFromField','fieldClientsLoad'])assert.equal(await page.locator('#'+id).isDisabled(),true,id);
  assert.equal(await page.locator('#agendaBtn').isDisabled(),false);assert.equal(await page.locator('#fieldReportsLoad').isDisabled(),false);
  assert.equal(await page.locator('#fieldClientsSection').isVisible(),false);
  assert.equal(await page.evaluate(()=>canSeeAgendaFinance()),false);
  await page.evaluate(()=>{show('crmScreen');});assert.equal(await page.locator('#crmScreen').isVisible(),false);
  await page.evaluate(async()=>{const request=window.fetch;window.fetch=(url,options)=>String(url).endsWith('/sc_acesso_operacional')?Promise.resolve(new Response('Synthetic revoked',{status:403})):request(url,options);await SCOperationalAccessUI.refresh();});
  assert.equal(await page.evaluate(()=>SCOperationalAccessUI.current()),null);assert.equal(await page.locator('#agendaBtn').isDisabled(),true);
  assert.deepEqual(errors,[]);await page.close();
 }
 await checkProfileMatrix(browser);
 console.log('PASS: mobile app uses server role, ignores misleading name/email, restricts units/modules and raw caches, blocks technical catalogue/finance, and closes on revoked access');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});

// Exercise the existing synthetic RPC contract, not live account grants.
async function checkProfileMatrix(browser) {
 const host='candidate.solar-clean-testes-crm.pages.dev';
 const roles=['gestor','gestor_unidade','tecnico','parceiro','parceiro_horarios','financeiro'];
 for(const width of [390,1366]) for(const role of roles){
  const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try {
   await page.addInitScript(seed=>{window.SCFullAppSyntheticSeed=seed;},{
    actors:{A:randomUUID(),B:randomUUID()},fixtureId:randomUUID(),noActivation:true,fieldWrite:true,roles:{A:role,B:'tecnico'}
   });
   await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.hostname!==host)return route.abort();
    const file=path.resolve(decodeURIComponent(url.pathname).slice(1)||'index.html');
    if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({body:fs.readFileSync(file),contentType:path.extname(file)==='.js'?'application/javascript':path.extname(file)==='.html'?'text/html':'text/plain'});
   });
   await page.goto('https://'+host+'/tests/full-app-draft-sandbox.html');
   await page.waitForFunction(r=>window.SCOperationalAccessUI?.current()?.role===r,role,{timeout:8000});
   // The legacy sandbox gives all non-technicians client access. The SQL
   // candidate excludes financeiro from both operational and manager grants.
   if(role==='financeiro')await page.evaluate(async()=>{
    const original=window.fetch;
    window.fetch=async(url,options)=>{
     const response=await original(url,options);
     if(!String(url).endsWith('/sc_acesso_operacional')||!response.ok)return response;
     const data=await response.json();
     for(const key of Object.keys(data.capabilities))data.capabilities[key]=false;
     data.revision='4'.repeat(32);
     return Response.json(data);
    };
    await SCOperationalAccessUI.refresh();
   });
   const manager=['gestor','gestor_unidade'].includes(role);
   const hours=role==='parceiro_horarios';
   const operational=role!=='financeiro';
   const expected={agendaBtn:operational,newBtn:manager||role==='tecnico',historyBtn:manager,crmBtn:manager,adminBtn:manager,
    legacyAgendaFromField:manager,fieldClientsLoad:operational&&!hours&&role!=='tecnico',fieldReportsLoad:operational&&!hours};
   for(const [id,enabled] of Object.entries(expected)){
    const button=page.locator('#'+id);
    assert.equal(await button.count(),1,id);
    assert.equal(await button.isEnabled(),enabled,id);
   }
   assert.equal(await page.locator('#agendaBtn').isVisible(),true,'agenda entry');
   const state=await page.evaluate(()=>{
    const ui=SCOperationalAccessUI;
    return {rs:ui.allowsUnit('RS'),sc:ui.allowsUnit('SC'),finance:ui.allows('finance'),
     accessAdmin:ui.allows('access_admin'),crm:ui.canOpen('crmScreen'),admin:ui.canOpen('adminScreen'),
     history:ui.canOpen('historyScreen'),agenda:ui.canOpen('agendaScreen')};
   });
   assert.deepEqual(state,{rs:true,sc:role==='gestor',finance:manager,accessAdmin:role==='gestor',
    crm:manager,admin:manager,history:manager,agenda:manager});
   if(!manager)for(const screen of ['crmScreen','adminScreen','historyScreen']){
    await page.evaluate(id=>show(id),screen);
    assert.equal(await page.locator('#'+screen).isVisible(),false,screen);
   }
   if(operational){
    await page.locator('#agendaBtn').click({timeout:5000});
    await page.locator('#fieldAgendaScreen').waitFor({state:'visible',timeout:5000});
   }
   await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
   assert.equal(await page.evaluate(()=>SCOperationalAccessUI.current()),null);
   for(const id of Object.keys(expected))assert.equal(await page.locator('#'+id).isDisabled(),true,'offline '+id);
   assert.deepEqual(errors,[]);
   console.log('PROFILE PASS',role,width);
  }catch(error){console.error('PROFILE FAIL',role,width);throw error;}
  finally{await page.close();}
 }
}
