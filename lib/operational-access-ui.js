/* Candidate staging capability gate. Never trusts a displayed name or email. */
(()=>{'use strict';
if(location.hostname!=='solar-clean-testes-crm.pages.dev'&&!location.hostname.endsWith('.solar-clean-testes-crm.pages.dev'))return;
if(!window.SCOperationalAccess)return;
// Presentation-only prototype: no API, permission, storage or navigation changes.
// All rules are screen-only; PDF and print output remain unchanged.
const homeStyle=document.createElement('style');
homeStyle.id='scHomeVisualPrototype';
const iconPaths={
 newBtn:'<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M9 4V2h6v2M12 9v6m-3-3h6"/>',
 historyBtn:'<path d="M3 12a9 9 0 1 0 2-6M3 4v6h6M12 7v5l3 2"/>',
 crmBtn:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1"/>',
 agendaBtn:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
 adminBtn:'<path d="M4 20V4m0 16h16M8 16v-5m4 5V7m4 9v-7m4 7v-3"/>',
 loginBtn:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
 settingsBtn:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h2m4 0h2M8 11h2m4 0h2M8 15h2m4 0h2m-6 6v-3h4v3"/>',
 installBtn:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 7v7m-3-3 3 3 3-3m-5 7h4"/>'
};
function homeIcon(path){
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
 return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
}
homeStyle.textContent=`@media screen {
body.sc-home-visual {background:#eef2f6}
.sc-home-visual header {background:#082b55;color:#fff;border-bottom:3px solid #f3d21f;padding:12px clamp(12px,3vw,28px);gap:12px;flex-wrap:wrap}
.sc-home-visual header h1 {font-size:19px;letter-spacing:.01em}
.sc-home-visual header p {color:#e1eaf5;line-height:1.4}
.sc-home-visual header .logo {border:1px solid #355477;flex:0 0 46px}
.sc-home-visual header #syncBadge {color:#172026;max-width:100%;overflow-wrap:anywhere}
.sc-home-visual main {padding-top:clamp(14px,2.5vw,26px)}
.sc-home-visual #home>.card {border:1px solid #d6e0eb;border-radius:18px;padding:clamp(14px,3vw,26px);box-shadow:0 4px 18px #082b5508}
.sc-home-visual #home>.card:first-child>h2 {font-size:clamp(24px,3vw,30px);color:#082b55;margin-bottom:6px}
.sc-home-visual #home>.card:first-child>p.muted:not(#loggedUser) {margin:0 0 20px}
.sc-home-visual #home .topactions {grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.sc-home-visual #home .topactions button {text-align:left;display:flex;align-items:center;gap:13px;min-width:0;min-height:76px;padding:14px 16px;font-weight:650;line-height:1.3;color:#082b55;border-color:#ced9e6;overflow-wrap:anywhere}
.sc-home-visual #home .topactions button::before {content:"";width:26px;height:26px;flex:0 0 26px;background:currentColor;-webkit-mask:var(--sc-icon) center/contain no-repeat;mask:var(--sc-icon) center/contain no-repeat;pointer-events:none}
.sc-home-visual #home .topactions button.primary {background:#082b55;border-color:#082b55;color:#fff}
.sc-home-visual #home .topactions button:disabled {background:#f2f5f8;color:#596574;border-color:#d8e0e9;opacity:1;cursor:not-allowed}
.sc-home-visual #home .topactions button:not(:disabled):hover {border-color:#082b55;box-shadow:0 0 0 1px #082b55}
.sc-home-visual #home button:focus-visible,.sc-home-visual #home select:focus-visible {outline:3px solid #1466b0;outline-offset:3px}
.sc-home-visual #home .metric {background:#f6f8fb;border-color:#dbe4ee;min-width:0}
.sc-home-visual #home .metric b {color:#082b55;font-size:28px;margin-top:4px}
.sc-home-visual #home .metric span {overflow-wrap:anywhere}
.sc-home-visual #home #loggedUser {margin-bottom:5px;font-weight:600;overflow-wrap:anywhere}
.sc-home-visual #home #operationalAccessStatus {margin-top:4px;overflow-wrap:anywhere}
.sc-home-visual #home #accountDraftPanel button {margin-top:8px}
@media(max-width:479px){
 .sc-home-visual #home .topactions {grid-template-columns:1fr}
 .sc-home-visual #home .topactions button {min-height:62px}
 .sc-home-visual header #syncBadge {font-size:11px!important}
}
@media(min-width:480px) and (max-width:720px){.sc-home-visual #home .grid3{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(forced-colors:active){.sc-home-visual #home .topactions button::before{background:ButtonText;forced-color-adjust:none}.sc-home-visual #home button:focus-visible{outline-color:Highlight}}
`+Object.entries(iconPaths).map(([id,path])=>'.sc-home-visual #home #'+id+'{--sc-icon:'+homeIcon(path)+'}').join('');
document.head.appendChild(homeStyle);
document.body.classList.add('sc-home-visual');

const status=document.createElement('p');status.id='operationalAccessStatus';status.className='small';status.setAttribute('role','status');document.getElementById('loggedUser').after(status);
const buttonCaps={newBtn:'visits_write',historyBtn:'reports_read',crmBtn:'crm',adminBtn:'admin',legacyAgendaFromField:'agenda_manage',fieldClientsLoad:'clients_read',fieldReportsLoad:'reports_read',agendaBtn:'agenda_read'};
let generation=0,timer=null,storageOwner='',storageScope=null,refreshInFlight=null;
const context=()=>({project:cloudConfig().url,actor:appDraftContext().actor,generation:authSessionGeneration,headers:crmHistoryCloudHeaders()});
const access=SCOperationalAccess.create({context,fetch:(...args)=>fetch(...args)});
function allowed(cap,unit=null){return access.allows(cap,unit);}
function actor(){try{return JSON.parse(atob((localStorage.getItem('solarCleanAccessToken')||'').split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub||'';}catch{return '';}}
function storageRevision(){return storageOwner===actor()?storageScope:null;}
function storageReady(){const p=access.current();return Boolean(p&&p.actor===storageOwner&&p.revision===storageScope);}
const rawButtons=new Set(['historyBtn','crmBtn','adminBtn']);
// Availability-only partners get a dedicated home without internal controls.
// CSS keeps the restriction visible even when legacy status refreshes alter disabled flags.
const partnerStyle=document.createElement('style');
partnerStyle.textContent='.sc-partner-availability #newBtn,.sc-partner-availability #historyBtn,.sc-partner-availability #crmBtn,.sc-partner-availability #adminBtn,.sc-partner-availability #settingsBtn,.sc-partner-availability #accountDraftPanel,.sc-partner-availability #accountStorageNotice,.sc-partner-availability #home>.card.section,.sc-partner-availability #legacyAgendaFromField{display:none!important}';
// A signed-in but unconfirmed session gets a neutral home, never a guessed role.
partnerStyle.textContent+='.sc-access-unconfirmed #newBtn,.sc-access-unconfirmed #historyBtn,.sc-access-unconfirmed #crmBtn,.sc-access-unconfirmed #adminBtn,.sc-access-unconfirmed #agendaBtn,.sc-access-unconfirmed #settingsBtn,.sc-access-unconfirmed #accountDraftPanel,.sc-access-unconfirmed #accountStorageNotice,.sc-access-unconfirmed #home>.card.section{display:none!important}';
document.head.appendChild(partnerStyle);
const notice=document.getElementById('homologNotice');if(notice?.dataset.appRelease==='20261221-acesso-parceiros-53'){notice.dataset.appRelease='20261222-unificada-08';const version=notice.querySelector('small');if(version)version.textContent='Candidata unificada · homologação 22/12';}
function applyPartnerPresentation(){
 const profile=access.current();
 const partner=profile?.role==='parceiro_horarios';
 const unconfirmed=!profile&&Boolean(appDraftContext().actor);
 document.body.classList.toggle('sc-partner-availability',partner);
 document.body.classList.toggle('sc-access-unconfirmed',unconfirmed);
 document.getElementById('agendaBtn').textContent=partner?(window.SCPartnerAgendaIntegration?.enabled?'Meus serviços e horários':'Consultar horários livres'):'Agenda Operacional';
 document.getElementById('loginBtn').textContent=partner||unconfirmed?'Minha conta':'Entrar / Técnico';
 const title=document.querySelector('#fieldAgendaScreen h2');if(title)title.textContent=partner?(window.SCPartnerAgendaIntegration?.enabled?'Meus serviços e horários disponíveis':'Horários disponíveis'):'Agenda e relatórios por acesso — testes';
}

function canUseRaw(){return storageReady()&&['gestor','gestor_unidade'].includes(access.current()?.role);}
function permitted(id){return allowed(buttonCaps[id])&&(!rawButtons.has(id)||canUseRaw());}
function apply(){
 applyPartnerPresentation();
 window.SCContactExportUI?.updateAccess();
 window.SCSmartScheduleUI?.updateAccess();
 window.SCPartnerRequestsIntegration?.updateAccess();
 window.SCPartnerAgendaIntegration?.updateAccess();
 const fieldPanel=document.getElementById('fieldAgendaPanel');if(fieldPanel)fieldPanel.hidden=access.current()?.role==='parceiro_horarios';
 for(const [id]of Object.entries(buttonCaps)){const button=document.getElementById(id);if(button)button.disabled=!permitted(id);}
 for(const id of ['fieldAgendaUnit','serviceUnit','agendaUnit','agendaUnitFilter','chiUnit']){
  const input=document.getElementById(id);if(!input)continue;
  for(const option of input.options)if(['RS','SC'].includes(option.value))option.disabled=!access.current()?.units.includes(option.value);
  if(access.current()&&input.value&&!access.current().units.includes(input.value))input.value='';
 }
 for(const id of ['pagamentoStatus','pagamentoForma','valorCobrado','valorRecebido'])document.getElementById(id)?.closest('label')?.classList.toggle('hidden',!allowed('finance'));
 for(const id of ['obs','photoInternal'])document.getElementById(id)?.closest('label')?.classList.toggle('hidden',access.current()?.role==='tecnico');
 document.getElementById('fieldInspectionPending')?.classList.toggle('hidden',access.current()?.role!=='tecnico');
 for(const id of ['fieldClientsSearch'])document.getElementById(id)?.classList.toggle('hidden',!allowed('clients_read'));
 document.getElementById('fieldClientsSection')?.classList.toggle('hidden',!allowed('clients_read'));
 const raw=storageReady()&&(['gestor','gestor_unidade'].includes(access.current()?.role)||(access.current()?.role==='tecnico'&&allowed('visits_write')));
 const backup=document.getElementById('exportBackup');if(backup)backup.disabled=!raw;
 for(const id of ['googleConnectBtn','googleTestBtn'])if(document.getElementById(id))document.getElementById(id).disabled=access.current()?.role!=='gestor';
}
function clear(){generation++;clearTimeout(timer);refreshInFlight=null;access.clear();storageOwner='';storageScope=null;apply();refreshAppDraftList();status.textContent='Acesso ainda não confirmado. Conecte e entre na sua conta.';}
function suspend(){try{const finish=prepareAppDraftAccountChange();finish();}catch(error){quarantineAppDraft(error);}}
async function refreshOnce(){
 const turn=++generation;clearTimeout(timer);apply();refreshAppDraftList();status.textContent='Conferindo permissões…';
 try{
  if(!appDraftContext().actor)throw Error('Entre na conta da nuvem para consultar seu acesso.');
  await ensureVistoriaSession();if(turn!==generation)return null;
  const profile=await access.refresh();if(turn!==generation)return null;
  const changingScope=storageOwner===profile.actor&&storageScope!==profile.revision;
  const finish=changingScope?prepareAppDraftAccountChange():null;
  storageOwner=profile.actor;storageScope=profile.revision;
  if(finish)finish();
  apply();refreshAppDraftList();status.textContent='Acesso confirmado · '+profile.units.join(' / ')+(changingScope?' · Dados da permissão anterior preservados para conferência.':'');
  void updateDashboard().catch(()=>{});
  timer=setTimeout(()=>{void refresh();},30000);return profile;
 }catch(error){if(turn===generation){suspend();access.clear();storageOwner='';storageScope=null;apply();refreshAppDraftList();status.textContent=navigator.onLine===false?'Sem conexão. Conecte-se para confirmar seu acesso.':error instanceof TypeError||['AbortError','TimeoutError'].includes(error?.name)?'Não foi possível consultar as permissões. Confira a conexão e tente novamente.':error.message;}}
 return null;
}
async function refresh(){const key=JSON.stringify([cloudConfig().url,appDraftContext().actor,authSessionGeneration]);if(refreshInFlight?.key===key)return refreshInFlight.promise;const task={key,promise:null};task.promise=refreshOnce();refreshInFlight=task;try{return await task.promise;}finally{if(refreshInFlight===task)refreshInFlight=null;}}
function sessionChanged(){clear();queueMicrotask(()=>void refresh());}
for(const [id,cap]of Object.entries(buttonCaps)){
 const button=document.getElementById(id);if(!button)continue;const previous=button.onclick;
 if(id==='fieldClientsLoad'||id==='fieldReportsLoad')continue;
 button.onclick=async event=>{const profile=await refresh();if(!profile||!permitted(id))return;if(id==='newBtn'&&profile.role==='tecnico')return window.SCFieldInspectionUI?.openAgenda();return previous?.call(button,event);};
}
function canOpen(screen){
 if(screen==='formScreen'&&access.current()?.role==='tecnico'&&window.__fieldInspectionMode!==true)return false;
 const cap={formScreen:'visits_write',reportScreen:'reports_read',historyScreen:'reports_read',crmScreen:'crm',adminScreen:'admin',agendaScreen:'agenda_manage',fieldAgendaScreen:'agenda_read'}[screen];
 if(!cap)return true;
 if(['historyScreen','crmScreen','adminScreen'].includes(screen)&&!canUseRaw())return false;
 return allowed(cap);
}
async function requireAccess(cap,unit=null){const profile=await refresh();if(!profile||!allowed(cap,unit))throw Error('Operação não autorizada para este perfil/unidade.');return profile;}
window.SCOperationalAccessUI={refresh,clear,sessionChanged,require:requireAccess,allows:allowed,allowsUnit:unit=>Boolean(access.current()?.units.includes(unit)),current:access.current,canOpen,storageRevision,storageReady};
window.addEventListener('storage',sessionChanged);
// A retomada em index.html chama refresh() antes de sincronizar.
window.addEventListener('offline',()=>{suspend();clear();status.textContent='Sem conexão. Conecte-se para confirmar seu acesso.';});
sessionChanged();
})();
