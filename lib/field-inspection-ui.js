/* Candidate field writer. Reuses the form/PDF with safe payloads and a durable intent. */
(()=>{'use strict';
if(location.hostname!=='solar-clean-testes-crm.pages.dev'&&!location.hostname.endsWith('.solar-clean-testes-crm.pages.dev'))return;
const api=window.SCFieldInspection;if(!api)return;
const host=document.createElement('section');host.className='card section';host.id='fieldInspectionPending';host.innerHTML='<h3>Vistorias deste aparelho</h3><button type="button" id="fieldInspectionRefresh">Consultar vistorias locais</button><p id="fieldInspectionStatus" role="status"></p><div id="fieldInspectionRows"></div>';document.getElementById('fieldAgendaScreen').append(host);
const el=id=>document.getElementById(id);let generation=0;
function technical(){return SCOperationalAccessUI.current()?.role==='tecnico'&&SCOperationalAccessUI.allows('visits_write');}
function clear(){generation++;el('fieldInspectionRows').replaceChildren();el('fieldInspectionStatus').textContent='';window.__fieldInspectionMode=false;}
function context(){const guard=captureVistoriaOperationGuard();return {url:cloudConfig().url,headers:crmHistoryCloudHeaders(),fetch:(...args)=>fetch(...args),check:guard};}
async function authorize(){const p=await SCOperationalAccessUI.require('visits_write');if(p.role!=='tecnico')throw Error('Use o fluxo de gestão para este perfil.');return p;}
function sanitize(record){for(const key of ['obs','pagamentoStatus','pagamentoForma','valorCobrado','valorRecebido','conflictSnapshots','revisionBackups'])delete record[key];return record;}
function fromEditor(dto){return sanitize({...fromCloud({...dto.data,client_uuid:dto.vistoria_id,sc_escopo_id:dto.scope_id,revision:dto.revision,created_at:dto.created_at,updated_at:dto.updated_at,media_manifest:dto.photos}),fieldMode:true,fieldAgendaId:null,fieldIntent:null});}
async function lock(visit,fn){if(!navigator.locks?.request)throw Error('Bloqueio entre abas indisponível. Preserve o rascunho.');const p=SCOperationalAccessUI.current(),guard=captureVistoriaOperationGuard();return navigator.locks.request('solarCleanFieldWrite:'+p.actor+':'+p.revision+':'+visit,async()=>{guard();return fn(guard);});}
async function openAgenda(){await authorize();window.SCFieldAgendaUI.open();el('fieldInspectionStatus').textContent='Consulte a agenda e toque em Iniciar vistoria no atendimento autorizado.';await refresh();}
async function start(row){const guard=captureVistoriaOperationGuard();await authorize();guard();if(!SCOperationalAccessUI.allowsUnit(row.unidade))throw Error('Unidade não autorizada.');const linked=await api.association(context(),row.id);guard();if(linked){if(linked.confirmed)return edit(linked.vistoria_id);throw Error(linked.own?'Já existe uma tentativa deste atendimento. Reenvie a pendência local.':'Já existe uma tentativa deste atendimento. Peça conferência ao gestor.');}prepareAppFormReplacement();editingRecord=null;resetForm();window.__fieldInspectionMode=true;window.__agendaSourceId=row.id;for(const [id,value]of [['cliente',row.cliente],['telefone',row.telefone],['cidade',row.cidade],['endereco',row.endereco],['placas',row.placas]])if(el(id))el(id).value=value??'';window.__pendingPhotos=[];renderPhotoPreview();step=1;stepView();show('formScreen');}
function pdfButton(visit,status){
 const button=document.createElement('button');button.type='button';button.textContent='Abrir PDF sem editar';
 button.onclick=async()=>{
  const guard=captureVistoriaOperationGuard();
  const check=()=>{guard();if(!button.isConnected||navigationScreen!=='fieldAgendaScreen'||!technical())throw Error('Consulta encerrada.');};
  button.disabled=true;
  try{
   await authorize();check();
   const dto=await api.read(context(),visit);check();
   const record=fromEditor(dto);
   // Only the confirmed snapshot, without replacing a pending local edit.
   await hydrateRecordMedia(record);check();
   if(record.photos.some(p=>!p.data))throw Error('Relatório incompleto. Confira a conexão e abra novamente.');
   renderReport(record);
  }catch(e){try{check();el(status).textContent=e.message;}catch{}}
  finally{button.disabled=false;}
 };
 return button;
}
async function edit(visit){const guard=captureVistoriaOperationGuard();await authorize();guard();const ctx=context(),dto=await api.read(ctx,visit);ctx.check();await lock(visit,async check=>{
 const existing=(await dbAll()).find(r=>r.cloudId===visit);check();if(existing&&!existing.fieldMode)throw Error('Cache antigo exige conferência antes de editar.');if(existing?.syncStatus==='pending')throw Error('Há uma tentativa local pendente. Confirme-a antes de editar novamente.');
 const record=fromEditor(dto);record.fieldLocalRevision=(existing?.fieldLocalRevision||0)+1;
 if(existing?.fieldAttempts)record.fieldAttempts=existing.fieldAttempts;
 if(existing){record.id=existing.id;await dbPut(record);}else record.id=await dbAdd(record);check();
 await hydrateRecordMedia(record);check();prepareAppFormReplacement();savedCurrentFormRecordId=null;editingRecord={...record};loadRecordToForm(record,true);window.__fieldInspectionMode=true;window.__pendingPhotos=record.photos;renderPhotoPreview();step=1;stepView();show('formScreen');
 });}
async function saveForm(record){const guard=captureVistoriaOperationGuard();await authorize();guard();const previous=editingRecord;record=sanitize(record);record.fieldMode=true;record.cloudId=previous?.cloudId||appDraftCloudId;record.baseRevision=previous?.baseRevision||0;record.fieldAgendaId=previous?.fieldAgendaId||window.__agendaSourceId||null;record.createdAt=previous?.createdAt||record.createdAt;record.scopeId=previous?.scopeId;record.fieldLocalRevision=(previous?.fieldLocalRevision||0)+1;
 if(!record.cloudId||(!record.baseRevision&&!record.fieldAgendaId))throw Error('Inicie a vistoria por um atendimento autorizado.');
 await lock(record.cloudId,async check=>{const all=await dbAll();check();const current=all.find(r=>r.cloudId===record.cloudId);
  if(current?.fieldIntent||(!previous&&current)||(previous&&(!current||current.fieldLocalRevision!==previous.fieldLocalRevision)))throw Error('Cópia local alterada ou pendente. Reabra a vistoria pelo painel de campo.');
  const operation=crypto.randomUUID();record.photos=record.photos.map(p=>({...p,storagePath:p.storagePath||record.cloudId+'/campo/'+operation+'/'+crypto.randomUUID()+({ 'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[p.type]||'.invalid')}));
  const cloud=toCloud({...record,obs:'',pagamentoStatus:'Pendente',valorCobrado:0,valorRecebido:0});const data=Object.fromEntries(api.fields.filter(k=>cloud[k]!==undefined).map(k=>[k,cloud[k]]));
  for(const photo of record.photos)if(photo.storagePath.startsWith(record.cloudId+'/campo/'+operation+'/'))api.photoBytes(photo);
  record.fieldIntent=api.intent({operation,visit:record.cloudId,agenda:record.baseRevision?null:record.fieldAgendaId,revision:record.baseRevision,data,photos:record.photos});record.syncStatus='pending';record.updatedAt=new Date().toISOString();if(previous?.fieldAttempts)record.fieldAttempts=previous.fieldAttempts;
  if(previous){record.id=previous.id;await dbPut(record);}else record.id=await dbAdd(record);check();
 });
 savedCurrentFormRecordId=record.id;editingRecord=null;window.__agendaSourceId=null;await updateDashboard();guard();renderReport(record);void refresh();
 if(navigator.onLine&&cloudReady())try{await push(record);guard();void refresh();if(currentReportRecord===record&&navigationScreen==='reportScreen')renderReport(record);updateSyncBadge('Vistoria técnica confirmada',true);}catch(error){guard();updateSyncBadge('Vistoria técnica pendente');console.warn('Vistoria técnica preservada:',error.message);}
 return record;
}
async function push(record){const guard=captureVistoriaOperationGuard();await authorize();guard();return lock(record.cloudId,async check=>{
 const local=(await dbAll()).find(r=>r.id===record.id);check();if(!local?.fieldMode)throw Error('Vistoria técnica local indisponível.');if(!local.fieldIntent)return local;
 const result=await api.send(context(),local.fieldIntent,local.photos);check();const current=fromEditor(result.estado_atual),cached=new Map(local.photos.filter(p=>p.data).map(p=>[p.storagePath,p.data]));current.photos=current.photos.map(p=>({...p,data:cached.get(p.storagePath)||''}));current.id=local.id;current.fieldLocalRevision=local.fieldLocalRevision+1;current.syncStatus='synced';if(local.fieldAttempts)current.fieldAttempts=local.fieldAttempts;await dbPut(current);check();Object.assign(record,current);return current;
 });}
async function syncPending(){const guard=captureVistoriaOperationGuard();await authorize();guard();let count=0;for(const row of (await dbAll()).filter(r=>r.fieldMode&&r.fieldIntent)){guard();await push(row);count++;}await updateDashboard();guard();await refresh();return {synced:count};}
async function useCloud(row){const guard=captureVistoriaOperationGuard();await authorize();guard();const preview=await api.read(context(),row.cloudId);guard();if(!confirm('Usar a versão da nuvem (revisão '+preview.revision+')? A tentativa local e suas fotos serão preservadas em uma cópia neste aparelho, sem sobrescrever a nuvem.'))return;
 await lock(row.cloudId,async check=>{const local=(await dbAll()).find(r=>r.id===row.id);check();if(!local?.fieldIntent||local.fieldIntent.p_operacao!==row.fieldIntent?.p_operacao)throw Error('A tentativa local mudou. Consulte novamente.');
  const cancellation=await api.abandon(context(),local.fieldIntent.p_operacao);check();const dto=await api.read(context(),row.cloudId);check();
  const replacement=fromEditor(dto),copies=structuredClone(local.fieldAttempts||[]);copies.push({savedAt:new Date().toISOString(),reason:'explicit-cloud-choice',intent:local.fieldIntent,photos:local.photos,mapsUrl:local.mapsUrl||'',cancellation});
  replacement.id=local.id;replacement.fieldLocalRevision=local.fieldLocalRevision+1;replacement.fieldAttempts=copies;replacement.syncStatus='synced';await dbPut(replacement);check();
 });await updateDashboard();guard();await refresh();el('fieldInspectionStatus').textContent='Versão atual da nuvem adotada. A tentativa anterior e suas fotos continuam na cópia local e no backup; nenhuma alteração foi reenviada.';
}
async function download(row){const guard=captureVistoriaOperationGuard();await authorize();guard();const local=(await dbAll()).find(r=>r.id===row.id);guard();if(!local?.fieldMode)throw Error('Cópia indisponível nesta permissão.');const cloud=toCloud({...local,obs:'',pagamentoStatus:'Pendente',valorCobrado:0,valorRecebido:0}),data=Object.fromEntries(api.fields.filter(k=>cloud[k]!==undefined).map(k=>[k,cloud[k]]));const p=SCOperationalAccessUI.current(),text=JSON.stringify({format:'Solar Clean — cópia técnica local',version:1,exportedAt:new Date().toISOString(),actor:p.actor,accessRevision:p.revision,vistoria_id:local.cloudId,revision:local.baseRevision,data,mapsUrl:local.mapsUrl||'',intent:local.fieldIntent,photos:local.photos,attempts:local.fieldAttempts||[]});const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));try{guard();const a=document.createElement('a');a.href=url;a.download='solar-clean-vistoria-local.json';a.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}}
async function refresh(){const turn=++generation;el('fieldInspectionRows').replaceChildren();if(!technical())return;const guard=captureVistoriaOperationGuard();try{const rows=(await dbAll()).filter(r=>r.fieldMode);guard();if(turn!==generation)return;for(const row of rows){const card=document.createElement('div'),text=document.createElement('p'),button=document.createElement('button');text.textContent=(row.cliente||'Vistoria')+' · '+(row.fieldIntent?'Pendente de confirmação':'Confirmada');button.textContent=row.fieldIntent?'Reenviar mesma tentativa':'Editar vistoria';button.onclick=async()=>{try{if(row.fieldIntent)await push(row);else await edit(row.cloudId);await refresh();}catch(e){el('fieldInspectionStatus').textContent=e.message;}};card.append(text,button);if(!row.fieldIntent)card.append(pdfButton(row.cloudId,'fieldInspectionStatus'));if(row.fieldIntent){const cloud=document.createElement('button');cloud.textContent='Conferir versão da nuvem';cloud.onclick=async()=>{try{await useCloud(row);}catch(e){el('fieldInspectionStatus').textContent=e.message;}};card.append(cloud);}const copy=document.createElement('button');copy.textContent='Baixar cópia local';copy.onclick=async()=>{try{await download(row);}catch(e){el('fieldInspectionStatus').textContent=e.message;}};card.append(copy);el('fieldInspectionRows').append(card);}el('fieldInspectionStatus').textContent=rows.length+' vistoria(s) técnica(s) nesta conta e permissão.';
 await window.SCFieldAgendaUI?.refreshLinks?.(new Set(rows.filter(r=>r.fieldIntent&&r.fieldAgendaId).map(r=>r.fieldAgendaId)));}catch(e){if(turn===generation)el('fieldInspectionStatus').textContent=e.message;}}
el('fieldInspectionRefresh').onclick=()=>void refresh();
window.SCFieldInspectionUI={association:id=>api.association(context(),id),technical,pdfButton,clear,start,edit,openAgenda,saveForm,push,syncPending,refresh,useCloud,download};
})();
