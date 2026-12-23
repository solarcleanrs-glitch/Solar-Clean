'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
(async()=>{const browser=await chromium.launch({headless:true});try{for(const host of ['solar-clean-testes-crm.pages.dev','candidate.solar-clean-testes-crm.pages.dev']){
 const page=await browser.newPage({viewport:{width:412,height:915},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(seed=>{window.SCFullAppSyntheticSeed=seed;},{actors:{A:randomUUID(),B:randomUUID()},fixtureId:randomUUID(),roles:{A:'tecnico'},fieldWrite:true,online:true,noActivation:true});
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname!==host)return route.abort();const file=path.resolve(decodeURIComponent(url.pathname).replace(/^\//,'')||'index.html');if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.abort();return route.fulfill({body:fs.readFileSync(file),contentType:path.extname(file)==='.js'?'application/javascript':path.extname(file)==='.html'?'text/html':'text/plain'});});
 await page.goto(`https://${host}/tests/full-app-draft-sandbox.html`);await page.waitForFunction(()=>SCOperationalAccessUI.storageReady());
 await page.evaluate(()=>{
  window.__fieldAlerts=[];window.alert=msg=>window.__fieldAlerts.push(msg);autoSync=async()=>false;const baseFetch=window.fetch,operations=new Map(),objects=new Map();let preparedLost=true,commitLost=true,photoLost=true,current=null,storagePosts=0;
  const json=x=>new Response(JSON.stringify(x),{headers:{'Content-Type':'application/json'}}),agenda='google:synthetic/field-service',scope='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  window.__fieldTest={operations,objects,get current(){return current;},get storagePosts(){return storagePosts;}};
  window.fetch=async(url,o={})=>{const u=new URL(url),name=u.pathname.split('/').at(-1),b=o.body&&typeof o.body==='string'?JSON.parse(o.body):{};
   if(name==='sc_acesso_operacional')return baseFetch(url,o);
   if(name==='sc_agenda_campo')return json(u.searchParams.get('offset')==='0'?[{id:agenda,cliente:'Synthetic field client',telefone:'',cidade:'Synthetic city',endereco:'Synthetic street',placas:10,unidade:'RS',data:b.p_inicio,hora:'10:00',status:'Agendado'}]:[]);
   if(name==='sc_pode_avancar_status_campo')return json(false);
   if(name==='sc_vistoria_agendamento_campo')return json(current?{vistoria_id:current.vistoria_id,confirmed:true,own:true}:null);
   if(name==='sc_preparar_vistoria_campo'){
    if(Object.keys(b.p_dados).some(k=>['obs','valor_cobrado','valor_recebido','pagamento_status','tecnico_email'].includes(k)))throw Error('Restricted payload sent');
    const old=operations.get(b.p_operacao);if(old&&JSON.stringify(old.body)!==JSON.stringify(b))return new Response('{}',{status:409});
    if(!old)operations.set(b.p_operacao,{body:structuredClone(b),confirmed:false});
    if(window.__conflictNext){window.__conflictNext=false;current.revision++;current.data.placas=99;}
    if(preparedLost){preparedLost=false;throw Error('Synthetic prepare response lost');}
    return json({operacao_id:b.p_operacao,vistoria_id:b.p_vistoria,confirmed:operations.get(b.p_operacao).confirmed});
   }
   if(u.pathname.startsWith('/storage/v1/object/vistoria-media/')){const key=decodeURIComponent(u.pathname.split('/vistoria-media/')[1]);if(o.method==='POST'){storagePosts++;if(objects.has(key))return new Response('',{status:409});objects.set(key,new Uint8Array(o.body));if(photoLost){photoLost=false;throw Error('Synthetic upload response lost');}return json({});}return objects.has(key)?new Response(objects.get(key),{headers:{'Content-Type':'image/jpeg'}}):new Response('',{status:404});}
   if(name==='sc_abandonar_vistoria_campo'){const item=operations.get(b.p_operacao);if(!item)return new Response('{}',{status:403});if(!item.confirmed)item.cancelled=true;return json({operacao_id:b.p_operacao,confirmed:item.confirmed,cancelled:!item.confirmed});}
   if(name==='sc_confirmar_vistoria_campo'){const item=operations.get(b.p_operacao);if(!item)return new Response('{}',{status:403});if(item.cancelled||!item.confirmed&&item.body.p_revision!==(current?.revision||0))return new Response(JSON.stringify({code:'40001',message:'Synthetic revision conflict'}),{status:400,headers:{'Content-Type':'application/json'}});const repeated=item.confirmed;
    if(!item.confirmed){item.confirmed=true;const q=item.body,currentRevision=(current?.revision||0)+1;current={vistoria_id:q.p_vistoria,scope_id:scope,revision:currentRevision,created_at:current?.created_at||new Date().toISOString(),updated_at:new Date().toISOString(),data:{...q.p_dados,obs:'PRIVATE SERVER NOTE',valor_cobrado:999},photos:q.p_fotos};item.revision=currentRevision;}
    if(commitLost){commitLost=false;throw Error('Synthetic commit response lost');}
    return json({operacao_id:b.p_operacao,vistoria_id:item.body.p_vistoria,revision:item.revision,repetido:repeated,estado_atual:current});
   }
   if(name==='sc_vistoria_campo_edicao')return json(current);
   return new Response('{}',{status:403});
  };
 });
 await page.locator('#agendaBtn').click();await page.locator('#fieldAgendaScreen').waitFor({state:'visible'});await page.locator('#fieldAgendaLoad').click();await page.getByRole('button',{name:'Iniciar vistoria',exact:true}).click();await page.locator('#formScreen').waitFor({state:'visible'});
 assert.equal(await page.locator('#obs').evaluate(n=>n.closest('label').classList.contains('hidden')),true);assert.equal(await page.locator('#valorCobrado').evaluate(n=>n.closest('label').classList.contains('hidden')),true);
 await page.locator('#nextStep').click();await page.locator('#placas').fill('12');
 const fixture=async(w,h,color)=>Buffer.from(await page.evaluate(([w,h,color])=>{
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#ffd400';ctx.fillRect(0,0,w/10,h);ctx.fillRect(w*0.9,0,w/10,h);
  return canvas.toDataURL('image/png').split(',')[1];
 },[w,h,color]),'base64');
 const before={name:'before.png',mimeType:'image/png',buffer:await fixture(2400,1200,'#c00000')};
 const after={name:'after.png',mimeType:'image/png',buffer:await fixture(900,1800,'#009000')};
 await page.locator('#photoBefore').setInputFiles([{...before,buffer:Buffer.from('invalid')},before]);
 await page.waitForFunction(()=>window.__pendingPhotos.length===1&&!document.querySelector('#photoBefore').disabled);
 assert.match(await page.locator('#photoReadStatus').textContent(),/abrir 1/);
 await page.locator('#photoAfter').setInputFiles([after,after]);
 await page.waitForFunction(()=>window.__pendingPhotos.length===3&&!document.querySelector('#photoAfter').disabled);
 await page.locator('#photoPreview [data-photo-remove]').last().evaluate(b=>b.click());
 assert.deepEqual(await page.evaluate(async()=>Promise.all(window.__pendingPhotos.map(async p=>{
  const img=new Image();img.src=p.data;await img.decode();
  return [p.category,p.type,img.naturalWidth,img.naturalHeight];
 }))),[['Antes','image/jpeg',1600,800],['Depois','image/jpeg',800,1600]]);
 for(let i=0;i<4;i++)await page.locator('#nextStep').click();await page.locator('#signaturePad').scrollIntoViewIfNeeded();const box=await page.locator('#signaturePad').boundingBox();await page.mouse.move(box.x+15,box.y+30);await page.mouse.down();await page.mouse.move(box.x+70,box.y+65,{steps:4});await page.mouse.up();assert.equal(await page.evaluate(()=>window.__signatureData.startsWith('data:image/png;base64,')),true);await page.locator('#generateBtn').click();await page.locator('#reportScreen').waitFor({state:'visible'});assert.equal(await page.locator('#rClientSignature').isVisible(),true);
 await page.waitForFunction(()=>!generateAndSaveRunning);assert.equal(await page.evaluate(async()=>(await dbAll())[0].syncStatus),'pending');
 await checkReport(page,12);
 await page.locator('#backReport').click();await page.locator('#fieldAgendaScreen').waitFor({state:'visible'});await page.getByRole('button',{name:'Reenviar mesma tentativa',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#fieldInspectionStatus').textContent.includes('commit response lost'));
 await page.getByRole('button',{name:'Reenviar mesma tentativa',exact:true}).click();await page.locator('#fieldInspectionRows').getByRole('button',{name:'Editar vistoria',exact:true}).waitFor({state:'visible'});
 await page.locator('#fieldAgendaRows').getByRole('button',{name:'Editar vistoria',exact:true}).waitFor({state:'visible'});
 assert.match(await page.locator('#fieldInspectionStatus').innerText(),/^1 vistoria/);
 const created=await page.evaluate(async()=>{const row=(await dbAll())[0];return {count:(await dbAll()).length,phase:row.syncStatus,revision:row.baseRevision,ops:window.__fieldTest.operations.size,objects:window.__fieldTest.objects.size,posts:window.__fieldTest.storagePosts,private:row.obs,amount:row.valorCobrado};});
 assert.deepEqual(created,{count:1,phase:'synced',revision:1,ops:1,objects:2,posts:2,private:undefined,amount:undefined});
 await page.locator('#fieldInspectionRows').getByRole('button',{name:'Abrir PDF sem editar'}).click();
 await page.locator('#reportScreen').waitFor({state:'visible',timeout:6000});
 await checkReport(page,12);
 assert.deepEqual(await page.evaluate(()=>[window.__fieldTest.current.revision,window.__fieldTest.operations.size,window.__fieldTest.storagePosts,(document.querySelector('#report').innerText.includes('PRIVATE SERVER NOTE'))]),[1,1,2,false]);
 await page.locator('#backReport').click();
 await page.locator('#fieldAgendaRows').getByRole('button',{name:'Editar vistoria',exact:true}).click();await page.locator('#formScreen').waitFor({state:'visible'});assert.equal(await page.locator('#placas').inputValue(),'12');await page.locator('#nextStep').click();await page.locator('#placas').fill('13');for(let i=0;i<4;i++)await page.locator('#nextStep').click();await page.locator('#generateBtn').click();await page.locator('#reportScreen').waitFor({state:'visible'});await page.waitForFunction(()=>!generateAndSaveRunning);
 assert.equal(await page.locator('#reportScreen').isVisible(),true);assert.equal(await page.evaluate(()=>window.__fieldTest.current.revision),2);assert.equal(await page.evaluate(()=>window.__fieldTest.current.data.placas),13);assert.equal(await page.evaluate(()=>window.__fieldTest.objects.size),2);assert.equal((await page.locator('#reportScreen').innerText()).includes('PRIVATE SERVER NOTE'),false);
 await checkReport(page,13);
 await page.locator('#backReport').click();await page.locator('#fieldInspectionRows').getByRole('button',{name:'Editar vistoria',exact:true}).click();await page.locator('#formScreen').waitFor({state:'visible'});await page.locator('#nextStep').click();await page.locator('#placas').fill('14');await page.evaluate(()=>{window.__conflictNext=true;});for(let i=0;i<4;i++)await page.locator('#nextStep').click();await page.locator('#generateBtn').click();await page.locator('#reportScreen').waitFor({state:'visible'});await page.waitForFunction(()=>!generateAndSaveRunning);
 assert.equal(await page.evaluate(async()=>Boolean((await dbAll())[0].fieldIntent)),true);await page.locator('#backReport').click();await page.getByRole('button',{name:'Conferir versão da nuvem',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#fieldInspectionStatus').textContent.includes('Versão atual da nuvem adotada'));
 const recovered=await page.evaluate(async()=>{const row=(await dbAll())[0];return {placas:row.placas,intent:row.fieldIntent,copies:row.fieldAttempts.length,original:row.fieldAttempts[0].intent.p_dados.placas,photo:row.fieldAttempts[0].photos[0].data.startsWith('data:image/jpeg;base64,')};});assert.deepEqual(recovered,{placas:99,intent:null,copies:1,original:14,photo:true});assert.equal(await page.evaluate(()=>window.__fieldTest.current.data.placas),99);
 const downloading=page.waitForEvent('download');await page.getByRole('button',{name:'Baixar cópia local',exact:true}).click();const download=await downloading;const copy=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(copy.data.placas,99);assert.equal(copy.attempts[0].intent.p_dados.placas,14);assert.equal(JSON.stringify(copy).includes('PRIVATE SERVER NOTE'),false);assert.equal(JSON.stringify(copy).includes('synthetic-refresh'),false);
 assert.deepEqual(errors,[]);await page.close();
}console.log('PASS: technical user creates/edits with real form, compresses photo, generates PDF, persists intent before lost response, recovers upload by bytes and retries commit without duplicate; restricted data absent');}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});

async function checkReport(page,panels){
 const {execFileSync}=require('node:child_process');
 // Exercise the report filter with a synthetic, team-only attachment.
 const photos=page.locator('#rPhotos img');
 await page.evaluate(()=>{
  const originals=[...document.querySelectorAll('#rPhotos img')].map(img=>({category:img.alt,data:img.src}));
  renderReportPhotos([...originals,{category:'Arquivo interno',data:'data:image/png;base64,AA=='}]);
 });
 assert.equal(await photos.count(),2);
 assert.equal(await page.locator('#rPlacas').textContent(),String(panels));
 assert.equal(await page.locator('#rCliente').textContent(),'Synthetic field client');
 await page.emulateMedia({media:'print'});
 try{
  await page.evaluate(async()=>{
   await document.fonts.ready;
   await Promise.all([...document.querySelectorAll('#rPhotos img,#rClientSignature[src]')].map(img=>img.decode()));
  });
  assert.equal(await page.locator('#printBtn').isVisible(),false);
  assert.equal(await page.locator('#formScreen').isVisible(),false);
  assert.deepEqual(await photos.evaluateAll(images=>images.map(img=>[img.alt,getComputedStyle(img).objectFit])),
   [['Antes','contain'],['Depois','contain']]);
  if(panels===12)assert.ok(await page.locator('#rClientSignature').isVisible());
  const pdf=await page.pdf({format:'A4',printBackground:true});
  assert.equal(pdf.subarray(0,4).toString(),'%PDF');
  const read=(tool,args)=>execFileSync(tool,args,{input:pdf,encoding:'utf8'});
  const info=read('pdfinfo',['-']);
  assert.match(info,/Page size:.*A4/);
  const pages=read('pdftotext',['-layout','-','-']).split('\f').filter(p=>p.trim());
  assert.equal(pages.length,Number(info.match(/Pages:\s+(\d+)/)[1]),'blank page');
  const text=pages.join(' ').replace(/\s+/g,' ');
  assert.match(text,/Relatório de Visita Técnica/);
  assert.match(text,/Synthetic field client/);
  assert.ok(text.includes('Quantidade de placas '+panels));
  assert.doesNotMatch(text,/PRIVATE SERVER NOTE|Arquivo interno|synthetic-refresh|Imprimir \/ Salvar PDF|Valor cobrado/i);
  const pictures=pages.findIndex(p=>p.includes('Registro fotográfico'));
  assert.ok(pictures>0);
  assert.match(pages[pictures],/Antes/);assert.match(pages[pictures],/Depois/);
  const assets=read('pdfimages',['-list','-']).split('\n').filter(r=>r.trim().startsWith(String(pictures+1)+' '));
  assert.ok(assets.filter(row=>row.includes('image')).length>=2,'two photos in PDF');
  // Render the PDF in memory and verify both colored fixtures and their borders.
  const ppm=execFileSync('pdftoppm',['-f',String(pictures+1),'-l',String(pictures+1),'-r','60','-'],{input:pdf,maxBuffer:4000000});
  const header=ppm.subarray(0,50).toString('ascii').match(/^P6\s+(\d+)\s+(\d+)\s+255\s/);
  assert.ok(header,'rendered RGB page');
  const w=Number(header[1]),h=Number(header[2]),start=header[0].length;
  const colors=[0,0,0,0];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=start+(y*w+x)*3,r=ppm[i],g=ppm[i+1],b=ppm[i+2];
   if(x<w/2&&r>150&&g<40&&b<40)colors[0]++;
   if(x>=w/2&&g>100&&r<40&&b<40)colors[1]++;
   if(r>210&&g>165&&g<235&&b<55)colors[x<w/2?2:3]++;
  }
  assert.ok(colors.every(n=>n>200),'photos and border markers: '+colors.join(','));
  console.log('PDF PASS',panels,'panels, A4 pages',pages.length,'photos on page',pictures+1);
 }finally{await page.emulateMedia({media:'screen'});}
}
