/* Integration dormant until a separately reviewed test-only release. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports){module.exports=api;return;}
 const PILOT_ENABLED=false; // Do not enable until restored backup and migration approval.
 const PARTNER_AGENDA_ENABLED=false; // Separate read-only pilot: backup and RPC installation required.
 window.SCPartnerRequestsIntegration=api.install({enabled:PILOT_ENABLED,hostname:location.hostname,
  online:()=>navigator.onLine,config:()=>cloudConfig(),profile:()=>window.SCOperationalAccessUI?.current(),
  ready:()=>window.SCOperationalAccessUI?.storageReady()===true,
  actor:()=>appDraftContext().actor,generation:()=>authSessionGeneration,headers:()=>crmHistoryCloudHeaders(),
  fetch:(...args)=>fetch(...args),host:document.getElementById('fieldAgendaScreen'),
  mount:(host,provider)=>window.SCPartnerRequestsUI.mount(host,provider)});
 window.SCPartnerAgendaIntegration=api.installAgenda({enabled:PARTNER_AGENDA_ENABLED,hostname:location.hostname,
  online:()=>navigator.onLine,config:()=>cloudConfig(),profile:()=>window.SCOperationalAccessUI?.current(),
  ready:()=>window.SCOperationalAccessUI?.storageReady()===true,
  actor:()=>appDraftContext().actor,generation:()=>authSessionGeneration,headers:()=>crmHistoryCloudHeaders(),
  fetch:(...args)=>fetch(...args),host:document.getElementById('fieldAgendaScreen')});
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const project='https://zzphucuiqhzrilrddxnf.supabase.co';
 const exactHost=h=>typeof h==='string'&&/^(?:[a-z0-9-]+\.)?solar-clean-testes-crm\.pages\.dev$/.test(h);
 function createProvider(d){
  const snapshot=()=>{
   if(d.enabled!==true||!exactHost(d.hostname)||!d.online()||!d.ready()||d.config().url!==project)return null;
   const p=d.profile(),headers=d.headers();
   if(!p||p.actor!==d.actor()||!p.revision||!['gestor','gestor_unidade','parceiro_horarios'].includes(p.role)
   ||!p.capabilities?.agenda_read||!Array.isArray(p.units)||!p.units.length||p.units.some(u=>!['RS','SC'].includes(u))
   ||(p.role!=='parceiro_horarios'&&!p.capabilities.agenda_manage)
   ||typeof headers?.Authorization!=='string'||!headers.Authorization.startsWith('Bearer '))return null;
   const generation=d.generation();return {profile:p,headers,generation,key:JSON.stringify([p.actor,p.revision,p.role,p.units,generation,headers.Authorization])};
  };
  return ()=>{let s;try{s=snapshot();}catch{return null;}if(!s)return null;
   return {url:project,hostname:d.hostname,profile:s.profile,headers:s.headers,sessionGeneration:s.generation,fetch:d.fetch,
    check(){if(snapshot()?.key!==s.key)throw Error('Sessão ou permissão alterada.');}};
  };
 }
 function install(d){
  const provider=createProvider(d);
  let panel=null;
  const updateAccess=()=>{
   if(!provider()){panel?.clear();return;}
   if(!panel&&d.host)panel=d.mount(d.host,provider);
   panel?.update();
  };
  updateAccess();
  return {updateAccess};
 }
 // Independent read-only agenda. No local-storage or external service.
 const agendaDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 const agendaHour=v=>typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.test(v);
 const dayBRT=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const addDays=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
 const fields=['cidade','cliente','data','duracao_min','hora','placas','status','unidade'].sort().join(',');
 const statuses=['Agendado','Em deslocamento','Em atendimento','Concluído','Cancelado'];
 function validateAgendaRange(start,end,today=dayBRT()){
  if(!agendaDate(start)||!agendaDate(end)||start<today||end<start||Date.parse(end)-Date.parse(start)>30*86400000||end>addDays(today,90))throw Error('Informe até 31 dias, dentro dos próximos 90 dias.');
 }
 async function listAgenda(c,unit,start,end,today=dayBRT()){
  if(!c||c.url!==project||!exactHost(c.hostname)||c.profile?.role!=='parceiro_horarios'||!c.profile?.capabilities?.agenda_read||!c.profile.units?.includes(unit)||!['RS','SC'].includes(unit)||!c.headers?.Authorization?.startsWith('Bearer ')||typeof c.check!=='function')throw Error('Acesso de parceiro não confirmado.');
  validateAgendaRange(start,end,today);c.check();
  const res=await c.fetch(project+'/rest/v1/rpc/sc_agenda_parceiro',{method:'POST',headers:{...c.headers,'Content-Type':'application/json'},body:JSON.stringify({p_unidade:unit,p_inicio:start,p_fim:end})});c.check();
  if(!res.ok)throw Error('Não foi possível consultar os serviços (HTTP '+res.status+').');
  const rows=await res.json();c.check();
  if(!Array.isArray(rows))throw Error('Resposta inválida.');
  if(rows.length>200)throw Error('Muitos serviços no período. Consulte um intervalo menor.');
  for(const r of rows){
   if(!r||Object.keys(r).sort().join(',')!==fields||r.unidade!==unit||!agendaDate(r.data)||r.data<start||r.data>end||!agendaHour(r.hora)||
     !Number.isInteger(r.duracao_min)||r.duracao_min<15||r.duracao_min>1440||!Number.isInteger(r.placas)||r.placas<0||
     typeof r.cliente!=='string'||!r.cliente.trim()||typeof r.cidade!=='string'||!statuses.includes(r.status))throw Error('Resposta incompatível com os serviços autorizados.');
  }
  return rows;
 }
 function mountAgenda(host,provider){
  const panel=document.createElement('details');panel.id='partnerAgendaPanel';panel.className='card section';panel.hidden=true;
  panel.innerHTML='<summary>Meus serviços agendados</summary><p class="muted">Somente serviços vinculados à sua empresa. Solicitações pendentes não aparecem nesta agenda.</p><div class="grid grid2"><label>Unidade<select id="partnerAgendaUnit"></select></label><label>Período<select id="partnerAgendaPreset"><option value="1">Hoje</option><option value="tomorrow">Amanhã</option><option value="7">Próximos 7 dias</option><option value="14" selected>Próximos 14 dias</option><option value="30">Próximos 30 dias</option><option value="custom">Escolher datas</option></select></label><label>De<input id="partnerAgendaStart" type="date"></label><label>Até<input id="partnerAgendaEnd" type="date"></label></div><button type="button" id="partnerAgendaLoad">Consultar meus serviços</button><p id="partnerAgendaStatus" role="status" aria-live="polite"></p><div id="partnerAgendaRows"></div>';
  const el=id=>panel.querySelector('#partnerAgenda'+id);
  let identity='',version=0;
  const ctxKey=c=>c?JSON.stringify([c.profile.actor,c.profile.revision,c.profile.units,c.sessionGeneration,c.headers.Authorization]):'';
  const get=()=>{const c=provider();return c?.profile?.role==='parceiro_horarios'?c:null;};
  function resetResults(){version++;el('Rows').replaceChildren();el('Status').textContent='';el('Load').disabled=false;}
  function setPeriod(){const d=dayBRT(),preset=el('Preset').value,n=Number(preset);el('Start').min=d;el('End').min=d;el('Start').max=el('End').max=addDays(d,90);if(preset==='tomorrow'){el('Start').value=el('End').value=addDays(d,1);}else if(n){el('Start').value=d;el('End').value=addDays(d,n-1);}}
  function clear(){identity='';resetResults();el('Unit').replaceChildren();el('Preset').value='14';setPeriod();panel.open=false;panel.hidden=true;}
  function update(){const c=get();if(!c){clear();return;}const k=ctxKey(c);
   if(identity!==k){clear();identity=k;for(const u of c.profile.units){const o=document.createElement('option');o.value=o.textContent=u;el('Unit').append(o);}panel.open=true;}
   panel.hidden=false;
  }
  function invalidate(){resetResults();el('Status').textContent='Consulte o período selecionado.';}
  el('Preset').onchange=()=>{setPeriod();invalidate();};
  for(const key of ['Start','End'])el(key).onchange=()=>{el('Preset').value='custom';invalidate();};
  el('Unit').onchange=invalidate;
  el('Load').onclick=async()=>{
   update();const c=get();if(!c)return;
   resetResults();const turn=version,k=identity,start=el('Start').value,end=el('End').value,unit=el('Unit').value;
   const still=()=>turn===version&&k===identity&&k===ctxKey(get());
   el('Load').disabled=true;el('Status').textContent='Consultando serviços…';
   try{const rows=await listAgenda(c,unit,start,end);if(!still())return;
    let last='';
    for(const r of rows){
     if(last!==r.data){last=r.data;const h=document.createElement('h3');h.textContent=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'}).format(new Date(r.data+'T00:00:00Z'));el('Rows').append(h);}
     const item=document.createElement('article');item.className='agenda-card';
     const title=document.createElement('strong');title.textContent=r.hora.slice(0,5)+' · '+r.cliente;
     const meta=document.createElement('p');meta.className='muted';meta.textContent=[r.cidade||'Cidade não informada',r.placas?r.placas+' placas':'Placas não informadas',r.duracao_min+' min',r.status].join(' · ');
     item.append(title,meta);el('Rows').append(item);
    }
    el('Status').textContent=rows.length?rows.length+' serviço(s) no período.':'Nenhum serviço vinculado à sua empresa neste período.';
   }catch(e){if(still())el('Status').textContent=e.message;}finally{if(still())el('Load').disabled=false;}
  };
  setPeriod();
  const availability=host.querySelector('#smartSchedulePanel');if(availability)availability.before(panel);else host.append(panel);
  return {update,clear};
 }
 function installAgenda(d){
  const provider=createProvider(d);let panel=null;
  const own=()=>{const c=provider();return c?.profile?.role==='parceiro_horarios'?c:null;};
  const updateAccess=()=>{
   if(!own()){panel?.clear();return;}
   if(!panel&&d.host)panel=(d.mount||mountAgenda)(d.host,own);
   panel?.update();
  };
  updateAccess();return {enabled:d.enabled===true,updateAccess};
 }
 return {createProvider,install,exactHost,listAgenda,validateAgendaRange,installAgenda,mountAgenda};
});
