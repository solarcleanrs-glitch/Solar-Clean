/* Integration dormant until a separately reviewed test-only release. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports){module.exports=api;return;}
 const PILOT_ENABLED=false; // Do not enable until restored backup and migration approval.
 window.SCPartnerRequestsIntegration=api.install({enabled:PILOT_ENABLED,hostname:location.hostname,
  online:()=>navigator.onLine,config:()=>cloudConfig(),profile:()=>window.SCOperationalAccessUI?.current(),
  ready:()=>window.SCOperationalAccessUI?.storageReady()===true,
  actor:()=>appDraftContext().actor,generation:()=>authSessionGeneration,headers:()=>crmHistoryCloudHeaders(),
  fetch:(...args)=>fetch(...args),host:document.getElementById('fieldAgendaScreen'),
  mount:(host,provider)=>window.SCPartnerRequestsUI.mount(host,provider)});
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
 return {createProvider,install,exactHost};
});
