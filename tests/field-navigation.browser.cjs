'use strict';
// Manual: requires Playwright + Chromium. All requests are fulfilled from this checkout.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const host of ['solar-clean-testes-crm.pages.dev','candidate.solar-clean-testes-crm.pages.dev']){
   const page=await browser.newPage({viewport:{width:412,height:915},serviceWorkers:'block'});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.hostname!==host)return route.abort();
    const file=path.resolve(decodeURIComponent(url.pathname).replace(/^\//,'')||'index.html');
    if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.abort();
    const type={'.js':'application/javascript','.html':'text/html','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'}[path.extname(file)]||'text/plain';
    await route.fulfill({body:fs.readFileSync(file),contentType:type});
   });
   await page.goto(`https://${host}/tests/full-app-draft-sandbox.html`);
   await page.locator('#agendaBtn').click();
   await page.locator('#fieldAgendaScreen').waitFor({state:'visible'});assert.equal(await page.locator('#fieldAgendaScreen').isVisible(),true);
   await page.locator('#fieldAgendaUnit').selectOption('SC');
   await page.locator('#fieldAgendaLoad').click();
   await page.waitForFunction(()=>document.querySelector('#fieldAgendaStatus').textContent.includes('conecte'));
   await page.locator('#legacyAgendaFromField').click();
   assert.equal(await page.locator('#agendaScreen').isVisible(),false,'offline denial cannot open legacy data');
   await page.locator('#homeFromFieldAgenda').click();await page.locator('#agendaBtn').click();
   assert.equal(await page.locator('#fieldAgendaUnit').inputValue(),'SC');
   for(const origin of ['historyScreen','adminScreen','agendaScreen','formScreen']){
    await page.evaluate(()=>SCOperationalAccessUI.refresh());
    await page.evaluate(origin=>{
     show(origin);document.querySelector('#historySearch').value='Cliente sintético';
     renderReport({cliente:'Cliente sintético',createdAt:new Date().toISOString(),photos:[]});
    },origin);
    await page.locator('#backReport').click();
    assert.equal(await page.locator('#'+(origin==='formScreen'?'historyScreen':origin)).isVisible(),true);
    assert.equal(await page.locator('#historySearch').inputValue(),'Cliente sintético');
   }
   const before=await page.evaluate(async()=>{
    await dbAdd({cliente:'Pendência sintética',cloudId:crypto.randomUUID(),createdAt:new Date().toISOString(),syncStatus:'pending'});
    saveAgendaLocal([{id:crypto.randomUUID(),cliente:'Agenda sintética',unit:'SC',syncStatus:'pending'}]);
    await updateDashboard();show('settingsScreen');
    return JSON.stringify({visits:await dbAll(),agenda:agendaLocal()});
   });
   assert.equal(await page.locator('#syncAgendaOnly').isVisible(),true);
   await page.locator('#syncAgendaOnly').click();
   await page.waitForFunction(()=>document.querySelector('#cloudStatus').textContent.includes('internet'));
   const after=await page.evaluate(async()=>JSON.stringify({visits:await dbAll(),agenda:agendaLocal()}));
   assert.equal(after,before,'offline retry must preserve both queues');
   assert.equal(await page.locator('#countPending').textContent(),'2');
   assert.match(await page.locator('#pendingBreakdown').textContent(),/1 vistoria.*1 agendamento/);
   await page.evaluate(()=>setTech(null));assert.equal(await page.locator('#pendingBreakdown').textContent(),'');
   assert.deepEqual(errors,[],'app must initialize without JavaScript errors');
   await page.close();
  }
  for(const width of [390,1366])await exerciseAgenda(browser,width);
  await exerciseAgenda(browser,390,true);
  console.log('PASS: real Chromium mobile viewport; staging/preview entry, offline denial, preserved unit and report origin; synthetic local data only');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

async function exerciseAgenda(browser,width,scOnly=false){
 const host='candidate.solar-clean-testes-crm.pages.dev';
 const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'});
 page.setDefaultTimeout(5000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const {randomUUID}=require('node:crypto');
 try{
   await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.hostname!==host)return route.abort();
    const file=path.resolve(decodeURIComponent(url.pathname).replace(/^\//,'')||'index.html');
    if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.abort();
    const type={'.js':'application/javascript','.html':'text/html','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'}[path.extname(file)]||'text/plain';
    await route.fulfill({body:fs.readFileSync(file),contentType:type});
   });

  await page.addInitScript(seed=>{window.SCFullAppSyntheticSeed=seed;},{
   actors:{A:randomUUID(),B:randomUUID()},fixtureId:randomUUID(),noActivation:true,online:true,roles:{A:'gestor'}
  });
  await page.goto('https://'+host+'/tests/full-app-draft-sandbox.html');
  await page.waitForFunction(()=>window.SCOperationalAccessUI?.storageReady());
  await page.evaluate(async scOnly=>{
   const original=window.fetch,scopes=new Map();
   const day='2030-01-31';
   const event=(cliente,hora,unidade='RS',data=day,status='Agendado')=>({
    cliente,hora,unidade,data,status,id:crypto.randomUUID(),revision:1,client_key:cliente
   });
   const rows=[event('Tarde','15:00'),event('Manha','08:00','RS',day,'Concluído'),
    event('Sul','10:00','SC'),event('Fevereiro','09:00','RS','2030-02-01'),
    {...event('Arquivado','07:00'),arquivado_em:'2030-01-01T00:00:00Z'}];
   window.agendaTest={rows,writes:[]};
   window.fetch=async(url,options={})=>{
    const u=new URL(url,location.href),q=u.searchParams,method=options.method||'GET';
    const id=q.get('id')?.slice(3);
    if(scOnly&&u.pathname==='/rest/v1/rpc/sc_acesso_operacional'){
     const p=await (await original(url,options)).json();
     p.role='gestor_unidade';p.units=['SC'];p.revision='5'.repeat(32);p.capabilities.access_admin=false;
     return Response.json(p);
    }
    if(u.pathname==='/rest/v1/rpc/sc_pode_registrar_contato_cliente')return Response.json(true);
    if(u.pathname==='/rest/v1/sc_parceiros')return Response.json([]);
    if(u.pathname==='/rest/v1/sc_clientes_escopos'){
     if(method==='POST'){const v=JSON.parse(options.body);scopes.set(v.id,v);return Response.json([v]);}
     return Response.json(scopes.has(id)?[scopes.get(id)]:[]);
    }
    if(u.pathname!=='/rest/v1/agenda_eventos')return original(url,options);
    if(method==='GET')return Response.json(rows.filter(r=>!id||r.id===id).slice(Number(q.get('offset'))).map(r=>({...r,escopo:scopes.get(r.sc_escopo_id)})));
    const payload=JSON.parse(options.body);
    window.agendaTest.writes.push(method);
    if(method==='POST'){
     const created={...payload,revision:1};rows.push(created);return Response.json([created],{status:201});
    }
    const prev=rows.find(r=>r.id===id);
    if(method!=='PATCH'||!prev||prev.arquivado_em||q.get('revision')!=='eq.'+prev.revision||q.get('arquivado_em')!=='is.null')return Response.json([]);
    Object.assign(prev,payload,{revision:prev.revision+1});
    return Response.json([prev]);
   };
   if(scOnly)await SCOperationalAccessUI.refresh();
   else await dbAdd({cliente:'Ensaio Agenda',cidade:'Sintetica',syncStatus:'synced',serviceContext:{unit:'RS',partnerId:null}});
   document.querySelector('#agendaDateFilter').value=day;
   localStorage.setItem('solarCleanAgendaUnitPreference','RS');
  },scOnly);
  const by=id=>page.locator('#'+id);
  const list=async names=>{
   try{await page.waitForFunction(expected=>{
    const cards=[...document.querySelectorAll('#agendaList .agenda-card .agenda-head b')];
    return cards.length===expected.length&&cards.every((c,i)=>c.textContent.includes(expected[i]));
   },names);}catch(e){console.error('Agenda fixture',names,await by('agendaStatusMsg').textContent(),await by('agendaList').innerText());throw e;}
  };
  await by('agendaBtn').click();
  await by('legacyAgendaFromField').click();
  await by('agendaScreen').waitFor({state:'visible'});
  if(scOnly){
   const units=await page.evaluate(()=>['agendaUnitFilter','agendaUnit'].map(id=>{
    const field=document.getElementById(id);
    return [field.value,field.querySelector('option[value=RS]').disabled];
   }));
   assert.deepEqual(units,[['SC',true],['SC',true]],'SC-only manager must ignore stored RS preference');
   await list(['Sul']);
   console.log('AGENDA PASS SC-only manager ignores stale RS preference');
   return;
  }
  await list(['Manha','Tarde']);
  await by('agendaStatusFilter').selectOption('Concluído');await list(['Manha']);
  await by('agendaStatusFilter').selectOption('');await list(['Manha','Tarde']);
  await by('agendaUnitFilter').selectOption('SC');await list(['Sul']);
  await by('agendaUnitFilter').selectOption('RS');await list(['Manha','Tarde']);
  await by('agendaNextDay').click();await list(['Fevereiro']);
  await by('agendaPrevDay').click();await list(['Manha','Tarde']);
  await by('agendaSave').click();
  assert.match(await by('agendaStatusMsg').innerText(),/Selecione ou cadastre/);
  const key=await page.locator('#agendaClient option').filter({hasText:'Ensaio Agenda'}).first().getAttribute('value');
  await by('agendaClient').selectOption(key);
  await by('agendaDate').fill('');
  await by('agendaSave').click();
  assert.match(await by('agendaStatusMsg').innerText(),/Informe data e horário/);
  assert.deepEqual(await page.evaluate(()=>agendaTest.writes),[]);
  await by('agendaDate').fill('2030-01-31');
  await by('agendaTime').fill('11:00');
  await by('agendaOrigin').selectOption('particular');
  await by('agendaSave').click();
  await list(['Manha','Ensaio Agenda','Tarde']);
  assert.match(await by('agendaStatusMsg').innerText(),/sincronizado/);
  await by('agendaOriginFilter').selectOption('particular');await list(['Ensaio Agenda']);
  const card=page.locator('#agendaList .agenda-card').filter({hasText:'Ensaio Agenda'});
  await card.locator('[data-agenda-edit]').click();
  assert.equal(await by('agendaUnit').isDisabled(),true);
  assert.equal(await by('agendaOrigin').isDisabled(),true);
  await by('agendaTime').fill('12:30');
  await by('agendaSave').click();
  await card.getByText(/12:30.*Ensaio Agenda/).first().waitFor({state:'visible'});
  await card.locator('[data-agenda-status]').click();
  await card.locator('.agenda-badge').filter({hasText:'RS • Em deslocamento'}).waitFor({state:'visible'});
  await page.evaluate(()=>{window.confirm=()=>false;});
  await card.locator('[data-agenda-delete]').click();
  assert.equal(await card.count(),1);
  assert.deepEqual(await page.evaluate(()=>agendaTest.writes),['POST','PATCH','PATCH']);
  await page.evaluate(()=>{window.confirm=()=>true;});
  await card.locator('[data-agenda-delete]').click();
  await list([]);
  await by('agendaOriginFilter').selectOption('');await list(['Manha','Tarde']);
  const result=await page.evaluate(()=>({writes:agendaTest.writes,records:agendaTest.rows.filter(r=>r.cliente==='Ensaio Agenda')}));
  assert.deepEqual(result.writes,['POST','PATCH','PATCH','PATCH']);
  assert.equal(result.records.length,1);
  const [record]=result.records;
  assert.ok(record.arquivado_em);
  assert.deepEqual([record.unidade,record.data,record.hora,record.status,record.revision],['RS','2030-01-31','12:30','Em deslocamento',4]);
  await exerciseClients(page,width);
  assert.deepEqual(errors,[]);
  console.log('AGENDA PASS',width,'filters, month boundary, creation, edit, status, archive, no duplicate');
 }finally{await page.close();}
}

async function exerciseClients(page,width){
 const by=id=>page.locator('#'+id);
 await page.evaluate(()=>{
  const original=window.fetch;
  const clients=[],profiles=[],meta=[];
  window.crmTest={clients,profiles,meta,clientWrites:0};
  window.fetch=async(url,opts={})=>{
   const u=new URL(url,location.href),method=opts.method||'GET';
   const data={'/rest/v1/clientes':clients,'/rest/v1/crm_perfis':profiles,'/rest/v1/crm_metadados':meta}[u.pathname];
   if(!data)return original(url,opts);
   const key=u.searchParams.get('client_key')?.slice(3);
   if(method==='GET')return Response.json(data.filter(r=>!key||r.client_key===key).slice(Number(u.searchParams.get('offset'))));
   const payload=JSON.parse(opts.body);
   if(data===clients)crmTest.clientWrites++;
   const prev=data.find(r=>data===clients?r.id===payload.id:r.client_key===(key||payload.client_key));
   if(!prev&&method==='PATCH')return Response.json([]);
   if(prev)Object.assign(prev,payload);else data.push(payload);
   return Response.json([prev||payload]);
  };
 });
 const save=()=>by('agendaSave').click();
 await by('agendaClient').selectOption('__novo__');
 await save();
 assert.match(await by('agendaStatusMsg').innerText(),/Informe o nome/);
 await by('agendaNewName').fill('Cliente Alfa');
 await by('agendaNewCity').fill('Cidade Modelo');
 await by('agendaNewPhone').fill('(51) 90000-0001');
 await by('agendaDate').fill('');
 await save();
 assert.match(await by('agendaStatusMsg').innerText(),/Informe data/);
 await by('agendaDate').fill('2030-01-31');
 await by('agendaTime').fill('14:00');
 await by('agendaOrigin').selectOption('');
 await save();
 assert.match(await by('agendaStatusMsg').innerText(),/Particular/);
 assert.deepEqual(await page.evaluate(()=>[crmTest.clientWrites,clientLocalList().length]),[0,0]);
 await by('agendaOrigin').selectOption('particular');
 await save();
 await page.locator('#agendaList .agenda-card').filter({hasText:'Cliente Alfa'}).waitFor({state:'visible'});
 await by('agendaClient').selectOption('__novo__');
 await by('agendaNewName').fill('Nome divergente');
 await by('agendaNewPhone').fill('51900000001');
 await by('agendaOrigin').selectOption('particular');
 await save();
 assert.match(await by('agendaStatusMsg').innerText(),/já cadastrado/);
 assert.deepEqual(await page.evaluate(()=>[crmTest.clientWrites,crmTest.clients[0].cliente,clientLocalList().length,agendaTest.rows.filter(x=>x.cliente==='Cliente Alfa').length]),[1,'Cliente Alfa',1,1]);
 await by('homeFromAgenda').click();
 await by('crmBtn').click();
 const card=page.locator('#crmList .crm-card').filter({hasText:'Cliente Alfa'});
 await card.waitFor({state:'visible'});
 assert.match(await card.innerText(),/Sem vistoria/);
 assert.equal(await card.locator('[data-crm-whatsapp]').count(),1);
 for(const term of ['inexistente','cidade modelo','inexistente','90000','inexistente','ALFA']){
  await by('crmSearch').fill(term);
  await card.waitFor({state:term==='inexistente'?'detached':'visible'});
 }
 await card.locator('[data-crm-edit]').click();
 await by('crmClientStatus').selectOption('Não contatar');
 await by('crmInternalNote').fill('Nota interna fictícia');
 await by('crmLastContact').fill('2030-01-15');
 await by('crmSaveClient').click();
 await card.locator('.crm-commercial').filter({hasText:'Não contatar'}).waitFor({state:'visible'});
 assert.equal(await card.locator('[data-crm-whatsapp]').count(),0);
 assert.ok(!(await card.innerText()).includes('Nota interna fictícia'));
 await by('crmCloseEditor').click();
 await by('crmCommercialFilter').selectOption('Ativo');
 await card.waitFor({state:'detached'});
 await by('crmCommercialFilter').selectOption('Não contatar');
 await card.locator('[data-crm-edit]').click();
 assert.equal(await by('crmInternalNote').inputValue(),'Nota interna fictícia');
 assert.equal(await by('crmLastContact').inputValue(),'2030-01-15');
 assert.deepEqual(await page.evaluate(()=>[crmTest.profiles.length,crmTest.profiles[0].status,crmTest.profiles[0].last_visit_at??null,crmTest.meta.length]),[1,'Não contatar',null,1]);
 console.log('CRM PASS',width,'required fields, registration, duplicate, search, no false visit, notes, filters and do-not-contact');
}
