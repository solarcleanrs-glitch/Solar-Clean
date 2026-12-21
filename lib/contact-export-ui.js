(function(){
"use strict";
const byId=id=>document.getElementById(id);
const unit=byId('crmExportUnit'),months=byId('crmExportMonths'),preview=byId('crmExportPreview'),download=byId('crmExportDownload'),status=byId('crmExportStatus');
let busy=false, generation=0, scope='';
const allowedProfile=()=>{const p=window.SCOperationalAccessUI?.current();return p?.role==='gestor'&&p.capabilities.crm&&cloudConfig().url==='https://zzphucuiqhzrilrddxnf.supabase.co'&&navigator.onLine?p:null;};
const fingerprint=()=>{const p=allowedProfile();return p?JSON.stringify([p.actor,p.revision,p.units,localStorage.getItem('solarCleanAccessToken')]):'';};
function clear(){
 generation++;busy=saving=false;contacts=[];contact.replaceChildren(new Option('Selecione um contato',''));
 search.value=source.value='';search.disabled=contact.disabled=source.disabled=true;
 grant.disabled=revoke.disabled=download.disabled=true;
 consentLoad.disabled=preview.disabled=unit.disabled=months.disabled=false;
 unit.value='';months.value='0';status.textContent=message.textContent='';
}
function updateAccess(){
 const next=fingerprint();
 if(next!==scope){clear();scope=next;}
 for(const id of ['crmConsentPanel','crmExportPanel'])byId(id).hidden=!next;
 const p=allowedProfile();
 for(const item of unit.options)if(item.value)item.disabled=!p?.units.includes(item.value);
}
function operation(){
 updateAccess();
 if(!scope)throw Error('Acesso de gestor confirmado e conexão de testes são necessários.');
 const turn=generation,identity=scope;
 return ()=>{if(turn!==generation||identity!==fingerprint())throw Error('A sessão ou permissão mudou durante a operação.');};
}
function invalidate(){download.disabled=true;status.textContent='Confira os contatos novamente.';}
unit.onchange=months.onchange=invalidate;
async function campaignConnection(check){
 check();
 const c=cloudConfig(),token=localStorage.getItem('solarCleanAccessToken');
 if(!cloudReady()||!token||!navigator.onLine)throw Error('Entre com seu usuário e conecte-se à internet.');
 // Preview branch is restricted to the test database until authorization policies are verified.
 if(c.url!=='https://zzphucuiqhzrilrddxnf.supabase.co')throw Error('Exportação disponível somente no ambiente de testes.');
 const headers={apikey:c.key,Authorization:'Bearer '+token};
 const auth=await fetch(c.url+'/auth/v1/user',{headers,cache:'no-store'});
 check();
 if(!auth.ok)throw Error('Sessão inválida. Entre novamente.');
 return {url:c.url,headers,check,units:allowedProfile().units};
}
async function campaignRows(connection){
 const {url,headers,check}=connection;
 const rows=[];
 for(let offset=0;;offset+=500){
  check();
  const res=await fetch(url+'/rest/v1/crm_export_contacts?select=id,cliente,cidade,telefone,unidade,ultima_limpeza,autorizacao,status_comercial&order=id.asc&offset='+offset+'&limit=500',{headers,cache:'no-store'});
  if(!res.ok)throw Error('Base de exportação indisponível ('+res.status+'). Nenhum contato exportado.');
  const page=await res.json();check();if(!Array.isArray(page))throw Error('Resposta inesperada.');
  rows.push(...page);if(page.length<500)break;
 }
 return rows;
}
async function load(check){
 const connection=await campaignConnection(check);
 const rows=await campaignRows(connection);check();
 const selected=unit.value,period=Number(months.value);
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const today=['year','month','day'].map(type=>parts.find(p=>p.type===type).value).join('-');
 return SolarContactExport.prepare(rows,{allowedUnits:connection.units,unit:selected,months:period,today});
}
async function run(save){
 if(busy)return;let check;try{check=operation();}catch(e){status.textContent=e.message;return;}const turn=generation;busy=true;download.disabled=true;preview.disabled=true;unit.disabled=months.disabled=true;
 try{
 const result=await load(check),n=result.counts;check();
 status.textContent=result.contacts.length+' aptos | '+n.invalid+' inválidos | '+n.duplicate+' duplicidades | '+n.unauthorized+' sem autorização ou bloqueados | '+n.conflict+' conflitos | '+n.excluded+' fora do filtro';
 if(save&&result.contacts.length){
  const blob=new Blob([SolarContactExport.csv(result.contacts)],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='solar-clean-contatos-'+(unit.value||'todas')+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 download.disabled=!result.contacts.length;
 }catch(e){if(turn===generation){status.textContent=e.message;download.disabled=true;}}
 finally{if(turn===generation){busy=false;preview.disabled=false;unit.disabled=months.disabled=false;}}
}
preview.onclick=()=>run(false);download.onclick=()=>run(true);

const consentLoad=byId('crmConsentLoad'),search=byId('crmConsentSearch');
const contact=byId('crmConsentContact'),source=byId('crmConsentSource');
const grant=byId('crmConsentGrant'),revoke=byId('crmConsentRevoke'),message=byId('crmConsentStatus');
let contacts=[],saving=false;
function setConsentButtons(){
 const ready=!saving&&Boolean(contact.value)&&Boolean(source.value.trim());
 grant.disabled=revoke.disabled=!ready;
}
function showContacts(){
 const selected=contact.value, query=search.value.trim().toLocaleLowerCase('pt-BR');
 contact.replaceChildren(new Option('Selecione um contato',''));
 for(const row of contacts){
  const label=[row.cliente,row.cidade,row.unidade,row.telefone].filter(Boolean).join(' · ');
  if(label.toLocaleLowerCase('pt-BR').includes(query))contact.add(new Option(label,row.id));
 }
 contact.value=selected;
 setConsentButtons();
}
async function withConsentControls(action){
 if(saving)return;let check;try{check=operation();}catch(e){message.textContent=e.message;return;}const turn=generation;
 saving=true;
 consentLoad.disabled=search.disabled=contact.disabled=source.disabled=true;
 setConsentButtons();
 try{await action(check);}
 catch(error){if(turn===generation)message.textContent=error.message;}
 finally{
  if(turn!==generation)return;
  saving=false;
  consentLoad.disabled=false;
  search.disabled=contact.disabled=source.disabled=contacts.length===0;
  setConsentButtons();
 }
}
consentLoad.onclick=()=>withConsentControls(async check=>{
 contacts=[];
 source.value='';
 showContacts();
 const rows=await campaignRows(await campaignConnection(check));check();contacts=rows;
 showContacts();
 message.textContent=contacts.length?'Selecione o contato e informe a origem da autorização ou revogação.':'Nenhum contato disponível para seu perfil.';
});
search.oninput=showContacts;
contact.onchange=source.oninput=setConsentButtons;
async function recordConsent(authorized){
 await withConsentControls(async check=>{
  const chosen=contacts.find(row=>row.id===contact.value),origin=source.value.trim();
  if(!chosen||!origin)return;
  const {url,headers}=await campaignConnection(check);check();
  const response=await fetch(url+'/rest/v1/rpc/sc_confirmar_autorizacao_campanha',{
   method:'POST',headers:{...headers,'Content-Type':'application/json'},
   body:JSON.stringify({p_cliente_id:chosen.id,p_autorizado:authorized,p_origem:origin,
    p_telefone:chosen.telefone,p_unidade:chosen.unidade})
  });
  check();
  if(!response.ok){
   const error=await response.json().catch(()=>null);
   check();
   throw Error(error?.message||'Não foi possível registrar a alteração.');
  }
  const event=await response.json();check();
  source.value='';
  invalidate();
  message.textContent=authorized?'Autorização registrada.':event===null?'Este contato ainda não tem autorização registrada.':'Revogação registrada.';
 });
}
grant.onclick=()=>recordConsent(true);
revoke.onclick=()=>recordConsent(false);
window.SCContactExportUI={clear,updateAccess};
updateAccess();
window.addEventListener("offline",updateAccess);
window.addEventListener("storage",updateAccess);
})();
