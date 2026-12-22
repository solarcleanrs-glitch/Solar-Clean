'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage();
 await page.route('**/*',route=>route.request().url()==='https://fixture.solar-clean-testes-crm.pages.dev/'?route.fulfill({contentType:'text/html',body:'<main id="host"></main>'}):route.abort());
 await page.goto('https://fixture.solar-clean-testes-crm.pages.dev/');
 assert.equal(await page.evaluate(()=>isSecureContext&&typeof crypto.randomUUID==='function'),true,'Fixture must provide secure-context UUIDs');
 for(const name of ['partner-requests.js','partner-requests-ui.js'])await page.addScriptTag({path:path.resolve('lib',name)});
 await page.evaluate(()=>{
  const id='00000000-0000-4000-8000-000000000002',rid='00000000-0000-4000-8000-000000000040';
  const slot={data:SCPartnerRequests.defaultPeriod().start,hora:'10:30:00',duracao_min:60};
  window.calls=[];window.failOnce=true;window.role='parceiro_horarios';window.actor=id;window.delayOptions=false;
  window.getContext=()=>({url:'https://zzphucuiqhzrilrddxnf.supabase.co',hostname:'76e1cd47.solar-clean-testes-crm.pages.dev',profile:{actor:window.actor,revision:'r1',role:window.role,units:['RS']},headers:{Authorization:'Bearer '+window.actor},check(){},fetch:async(url,opts)=>{
   const body=JSON.parse(opts.body);window.calls.push({url,body});let data;
   if(url.endsWith('opcoes')){if(window.delayOptions)await new Promise(resolve=>window.releaseOptions=resolve);data=[slot];}
   if(url.endsWith('enviar')){if(window.failOnce){window.failOnce=false;throw Error('rede perdida');}data={id:rid,estado:'pendente',...slot};}
   if(url.endsWith('listar')){const base={id:rid,parceiro:'YES',cliente:'CLIENTE FICTÍCIO',telefone:'',cidade:'Canoas',endereco:'Endereço fictício',placas:10,servico:'limpeza',adicional_min:0,data_proposta:slot.data,hora_proposta:slot.hora,duracao_min:60,estado:'pendente',criada_em:'2026-12-21T12:00:00Z'};data=[base,{...base,id:'00000000-0000-4000-8000-000000000041',cliente:'CONFIRMADO FICTÍCIO',estado:'confirmada'}];}
   if(url.endsWith('confirmar'))data={id:rid,estado:'confirmada',agenda_id:id};
   if(url.endsWith('recusar'))data={id:rid,estado:'recusada'};
   return {ok:true,json:async()=>data};
  }});
  window.panel=SCPartnerRequestsUI.mount(document.getElementById('host'),window.getContext);
 });
 const field=k=>page.locator('[data-field="'+k+'"]'),action=k=>page.locator('[data-action="'+k+'"]'),status=page.locator('[data-section="status"]');
 await field('name').fill('Fictício');await field('city').fill('Canoas');await field('address').fill('Endereço fictício');await field('plates').fill('10');const period=await page.evaluate(()=>SCPartnerRequests.defaultPeriod());assert.equal(await field('start').inputValue(),period.start);assert.equal(await field('end').inputValue(),period.end);assert.equal(await field('end').getAttribute('max'),period.max);
 await field('start').fill('2000-01-01');await field('end').fill('2000-01-02');await action('options').click();assert.match(await status.textContent(),/próximos 60 dias/);assert.equal(await page.evaluate(()=>window.calls.length),0);await field('start').fill(period.start);await field('end').fill(period.end);
 await action('options').click();await page.getByRole('button',{name:period.start.split('-').reverse().join('/')+' · 10:30 · 60 min'}).click();
 await action('send').click();try{await action('retry').waitFor({state:'visible',timeout:5000});}catch(e){throw Error('Retry not visible; status: '+await status.textContent());}assert.ok(await field('name').isDisabled());
 await action('list').click();await page.getByText('CLIENTE FICTÍCIO · YES').waitFor();assert.match(await status.textContent(),/Envio não confirmado/);assert.ok(await action('retry').isVisible());
 await action('retry').click();await page.waitForFunction(()=>document.querySelector('[data-section=status]').textContent.includes('Solicitação registrada'));
 const calls=await page.evaluate(()=>window.calls.filter(c=>c.url.endsWith('enviar')));assert.equal(calls.length,2);assert.deepEqual(calls[0].body,calls[1].body);
 await action('list').click();await page.getByText('CLIENTE FICTÍCIO · YES').waitFor();assert.equal(await page.getByRole('button',{name:'Recusar solicitação'}).count(),0);assert.equal(await page.getByRole('button',{name:'Confirmar novo serviço na agenda'}).count(),0);
 await page.getByText('CONFIRMADO FICTÍCIO · YES').waitFor();
 await field('state').selectOption('confirmada');assert.equal(await page.getByText('CLIENTE FICTÍCIO · YES').count(),0);await action('list').click();await page.getByText('CONFIRMADO FICTÍCIO · YES').waitFor();assert.equal(await page.getByText('CLIENTE FICTÍCIO · YES').count(),0);
 await field('state').selectOption('recusada');await action('list').click();await page.getByText('Nenhuma solicitação nesta situação.').waitFor();
 await page.evaluate(()=>{window.delayOptions=true;});await action('options').click();await page.waitForFunction(()=>typeof window.releaseOptions==='function');
 await page.evaluate(()=>{window.actor='00000000-0000-4000-8000-000000000003';window.panel.update();window.releaseOptions();});
 await page.waitForTimeout(100);assert.equal(await page.getByText('CLIENTE FICTÍCIO · YES').count(),0);assert.equal(await field('name').inputValue(),'');assert.equal(await field('start').inputValue(),period.start);assert.equal(await page.locator('[data-section=slots] button').count(),0);
 await page.evaluate(()=>{window.role='gestor';window.actor='00000000-0000-4000-8000-000000000001';window.panel.update();});
 assert.equal(await field('name').isVisible(),false);assert.equal(await field('state').inputValue(),'pendente');await action('list').click();await page.getByText('CLIENTE FICTÍCIO · YES').waitFor();await page.getByRole('button',{name:'Confirmar novo serviço na agenda'}).waitFor();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Recusar solicitação'}).click();await page.waitForFunction(()=>document.querySelector('[data-section=status]').textContent.includes('Recusa registrada'));
 await action('list').click();await page.getByRole('button',{name:'Confirmar novo serviço na agenda'}).waitFor();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Confirmar novo serviço na agenda'}).click();await page.waitForFunction(()=>document.querySelector('[data-section=status]').textContent.includes('Serviço confirmado e registrado'));
 assert.equal(await page.evaluate(()=>window.calls.filter(x=>x.url.endsWith('confirmar')).length),1);
 console.log('PASS: formulário, reenvio, sessão, recusa e aprovação simulada');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
