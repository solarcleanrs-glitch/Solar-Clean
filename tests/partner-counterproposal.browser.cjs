'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage();await page.route('**/*',route=>route.request().url()==='https://fixture.solar-clean-testes-crm.pages.dev/'?route.fulfill({contentType:'text/html',body:'<main id="host"></main>'}):route.abort());
 await page.goto('https://fixture.solar-clean-testes-crm.pages.dev/');
 for(const name of ['partner-requests.js','partner-requests-ui.js'])await page.addScriptTag({path:path.resolve('lib',name)});
 await page.evaluate(()=>{
  const id='00000000-0000-4000-8000-000000000002',rid='00000000-0000-4000-8000-000000000040',pid='00000000-0000-4000-8000-000000000050',nid='00000000-0000-4000-8000-000000000051';
  const slot={data:'2027-01-10',hora:'10:30:00',duracao_min:60};window.calls=[];window.role='gestor';window.actor=id;window.proposal=null;
  window.getContext=()=>({url:'https://zzphucuiqhzrilrddxnf.supabase.co',hostname:'fixture.solar-clean-testes-crm.pages.dev',profile:{actor:window.actor,revision:'r1',role:window.role,units:['RS']},headers:{Authorization:'Bearer '+window.actor},check(){},fetch:async(url,opts)=>{
    const name=url.split('/').at(-1),body=JSON.parse(opts.body);window.calls.push({name,body});let data;
    if(name==='sc_solicitacao_listar')data=[{id:rid,parceiro:'YES',cliente:'Cliente fictício',telefone:'',cidade:'Cidade fictícia',endereco:'Endereço fictício',placas:10,servico:'limpeza',adicional_min:0,data_proposta:slot.data,hora_proposta:'08:00',duracao_min:60,estado:'pendente',criada_em:'2026-12-21T12:00:00Z'}];
    if(name==='sc_solicitacao_contrapropostas')data=window.proposal?[window.proposal]:[];
    if(name==='sc_solicitacao_revisar_cliente')data=[{escopo_id:nid,cliente:'Possível cliente',cidade:'Cidade fictícia',ultimo_registro:'2026-11-01'}];
    if(name==='sc_solicitacao_alternativas')data=[slot];
    if(name==='sc_solicitacao_propor'){window.proposal={id:pid,solicitacao_id:rid,...slot,estado:'pendente',nova_solicitacao_id:null};data=window.proposal;}
    if(name==='sc_solicitacao_responder'){window.proposal={...window.proposal,estado:'aceita',nova_solicitacao_id:nid};data={id:pid,estado:'aceita',nova_solicitacao_id:nid};}
    return {ok:true,json:async()=>data};
  }});
  window.panel=SCPartnerRequestsUI.mount(document.getElementById('host'),getContext,{counterproposal:true});
 });
 const list=()=>page.locator('[data-action=list]').click();
 await list();await page.getByRole('button',{name:'Conferir possíveis clientes existentes'}).click();await page.getByText('Possível cliente · Cidade fictícia · último registro 2026-11-01').waitFor();
 await page.getByRole('button',{name:'Buscar alternativas'}).click();await page.getByRole('button',{name:'Propor 10/01/2027 · 10:30 · 60 min'}).waitFor();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Propor 10/01/2027 · 10:30 · 60 min'}).click();await page.getByText('Contraproposta enviada, aguardando parceiro.').waitFor();
 await page.evaluate(()=>{window.role='parceiro_horarios';window.actor='00000000-0000-4000-8000-000000000001';window.panel.update();});
 assert.equal(await page.getByText('Possível cliente · Cidade fictícia · último registro 2026-11-01').count(),0);
 await list();await page.getByRole('button',{name:'Aceitar novo horário'}).waitFor();assert.equal(await page.getByRole('button',{name:'Conferir possíveis clientes existentes'}).count(),0);assert.equal(await page.getByRole('button',{name:'Confirmar novo serviço na agenda'}).count(),0);
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Aceitar novo horário'}).click();await page.getByText('Novo pedido registrado, aguardando aprovação.').waitFor();
 assert.equal(await page.evaluate(()=>window.calls.filter(c=>c.name==='sc_solicitacao_responder').length),1);
 assert.equal(await page.evaluate(()=>window.calls.filter(c=>c.name==='sc_solicitacao_confirmar').length),0);
 console.log('PASS: interface opcional de contrapropostas, revisão só gestor, troca de conta, aceitação sem reserva');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
