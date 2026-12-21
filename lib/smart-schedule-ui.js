(()=>{'use strict';
const host=document.getElementById('fieldAgendaScreen');if(!host||!window.SCSmartSchedule)return;
const panel=document.createElement('details');panel.className='card';panel.hidden=true;
panel.innerHTML=`<summary>Horários livres e agendamento inteligente</summary>
<p class="muted">Consulta de disponibilidade provisória da agenda sincronizada. Uma equipe por unidade, sem reserva automática.</p>
<div class="grid grid2"><label>Unidade<select id="smartUnit"><option value="RS">RS</option><option value="SC">SC</option></select></label><label>Duração em minutos<input id="smartDuration" type="number" min="15" max="480" step="15" value="90"></label>
<label>De<input id="smartStart" type="date"></label><label>Até<input id="smartEnd" type="date"></label></div>
<div id="smartManagerFields" hidden><label>Quantidade de placas<input id="smartPlates" type="number" min="1" placeholder="Informe para referência"></label><label>Cidade<input id="smartCity" maxlength="100" placeholder="Ex.: Canoas"></label><label>Endereço do novo serviço<input id="smartAddress" maxlength="300" placeholder="Rua, número e cidade"></label><p class="muted">A duração deve ser informada pela equipe. A consulta básica considera serviços vizinhos na mesma cidade. Use o assistente de rotas para estimativas, quando o serviço estiver configurado.</p></div>
<button type="button" id="smartSearch">Consultar horários</button><button type="button" id="smartAssist" hidden>Assistente de rotas e horários</button><p id="smartStatus" role="status"></p><div id="smartResults"></div>
<details id="smartConfig" hidden><summary>Configurar horários de trabalho</summary><p>Cadastre apenas os períodos que a equipe realmente atende. Sem cadastro, nenhum horário é disponibilizado. Para intervalo de almoço, cadastre dois períodos.</p>
<div class="grid grid2"><label>Dia da semana<select id="smartWeekday"><option value="1">Segunda</option><option value="2">Terça</option><option value="3">Quarta</option><option value="4">Quinta</option><option value="5">Sexta</option><option value="6">Sábado</option><option value="7">Domingo</option></select></label>
<label>Início<input id="smartOpen" type="time" value="08:00"></label><label>Fim<input id="smartClose" type="time" value="12:00"></label><label>Margem entre serviços (min)<input id="smartBuffer" type="number" min="0" max="180" value="30"></label></div>
<button type="button" id="smartSaveWindow">Salvar período da unidade</button><button type="button" id="smartListWindows">Consultar períodos cadastrados</button><p id="smartConfigStatus" role="status"></p><div id="smartWindows"></div></details>`;
host.insertBefore(panel,host.querySelector('#fieldAgendaPanel'));
const el=id=>document.getElementById(id), manager=p=>['gestor','gestor_unidade'].includes(p?.role)&&p.capabilities.agenda_manage;
let generation=0,identity='';
const profile=()=>window.SCOperationalAccessUI?.current();
const key=()=>{const p=profile();return p&&navigator.onLine&&['gestor','gestor_unidade','parceiro','parceiro_horarios'].includes(p.role)&&p.units.length?JSON.stringify([p.actor,p.revision,p.units,localStorage.getItem('solarCleanAccessToken')]):'';};
function clear(){generation++;for(const id of ['smartResults','smartWindows'])el(id).replaceChildren();for(const id of ['smartStatus','smartConfigStatus','smartCity','smartAddress','smartPlates']){const n=el(id);if('value'in n)n.value='';else n.textContent='';}for(const id of ['smartSearch','smartAssist','smartSaveWindow','smartListWindows'])el(id).disabled=false;}
function updateAccess(){const current=key();if(current!==identity){clear();identity=current;}const p=profile();panel.hidden=!current;el('smartManagerFields').hidden=!manager(p);el('smartAssist').hidden=!manager(p);el('smartConfig').hidden=!manager(p);for(const o of el('smartUnit').options)o.disabled=!p?.units.includes(o.value);if(p&&!p.units.includes(el('smartUnit').value))el('smartUnit').value=p.units[0]||'';}
function today(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
el('smartStart').value=today();el('smartEnd').value=new Date(Date.parse(today())+13*86400000).toISOString().slice(0,10);
function context(writes=false){updateAccess();const p=profile(),unit=el('smartUnit').value;
 if(!identity||!p.units.includes(unit)||(writes&&!manager(p)))throw Error('Acesso não confirmado para esta unidade.');
 for(const id of ['smartSearch','smartAssist','smartSaveWindow','smartListWindows'])el(id).disabled=false;
 const start=++generation,initial=identity;const check=()=>{if(start!==generation||initial!==key()||el('smartUnit').value!==unit)throw Error('Sessão, unidade ou filtros alterados.');};
 return {url:cloudConfig().url,headers:crmHistoryCloudHeaders(),fetch:fetch.bind(window),check,p,unit,start};}
function input(){return {unit:el('smartUnit').value,start:el('smartStart').value,end:el('smartEnd').value,duration:el('smartDuration').value};}
function line(parent,tag,text){const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;}
function route(parent,from,to,label){const url=SCSmartSchedule.mapsLink(from,to);if(!url)return;const a=line(parent,'a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';}
const locationOf=e=>[e?.endereco,e?.cidade,e?.unidade,'Brasil'].filter(Boolean).join(', ');
el('smartSearch').onclick=async()=>{let c;try{c=context();el('smartSearch').disabled=true;el('smartResults').replaceChildren();el('smartStatus').textContent='Consultando…';c.input=input();
 const available=await SCSmartSchedule.slots(c);c.check();let results=available;
 if(manager(c.p)){const events=await SCFieldAgenda.read(c);c.check();const city=el('smartCity').value;results=SCSmartSchedule.rank(available,events,city);}
 const target=[el('smartAddress').value,el('smartCity').value,c.unit,'Brasil'].filter(Boolean).join(', ');
 for(const row of results.slice(0,30)){const card=document.createElement('div');card.className='section';line(card,'strong',row.data.split('-').reverse().join('/')+' · '+row.hora.slice(0,5)+' · '+row.duracao_min+' min');
 if(manager(c.p)){line(card,'p',row.matches?row.matches+' serviço(s) vizinho(s) na mesma cidade':'Sem coincidência confirmada de cidade');if(el('smartAddress').value.trim()){if(row.previous?.endereco)route(card,locationOf(row.previous),target,'Abrir rota do compromisso anterior');if(row.next?.endereco)route(card,target,locationOf(row.next),'Abrir rota ao próximo compromisso');}}
 el('smartResults').append(card);}
 el('smartStatus').textContent=results.length?results.length+' horário(s) provisórios. Exibindo até 30. Confirme a agenda e o deslocamento antes de marcar.':'Nenhum horário liberado. Confira períodos de trabalho e agenda sincronizada.';
 }catch(e){if(!c||c.start===generation)el('smartStatus').textContent=e.message;}finally{if(!c||c.start===generation)el('smartSearch').disabled=false;}};
const reasonText={fits_travel_margin:'Os trechos conhecidos cabem no intervalo com a margem configurada.',compared_increment:'O desvio foi comparado ao trajeto direto entre os atendimentos.',missing_base_anchor:'Falta um ponto de saída ou retorno; o cálculo é parcial.',same_city:'Há atendimento vizinho na mesma cidade.'};
el('smartAssist').onclick=async()=>{let c;try{c=context(true);el('smartResults').replaceChildren();el('smartAssist').disabled=true;el('smartStatus').textContent='Calculando encaixes…';c.input={...input(),city:el('smartCity').value,address:el('smartAddress').value,plates:Number(el('smartPlates').value)||null};
 const data=await SCSmartSchedule.assist(c);c.check();
 for(const o of data.options){const card=document.createElement('div');card.className='section';line(card,'strong',o.date.split('-').reverse().join('/')+' · '+o.time+' · '+o.duration+' min');
 line(card,'p',({verified:'Encaixe estimado com dois trechos',partial:'Estimativa parcial — falta ponto de saída ou retorno',unverified:'Sem cálculo de rota confirmado',conflict:'Deslocamento não cabe com segurança na margem'})[o.status]);
 if(o.beforeMinutes!==null)line(card,'p','Anterior → serviço: '+o.beforeMinutes+' min');if(o.afterMinutes!==null)line(card,'p','Serviço → próximo: '+o.afterMinutes+' min');
 if(o.incrementMinutes!==null)line(card,'p','Desvio estimado: '+o.incrementMinutes+' min · '+o.incrementKm+' km');
 if(data.assistant?.optionId===o.id)for(const reason of data.assistant.reasons)line(card,'p','Assistente IA: '+reasonText[reason]);
 el('smartResults').append(card);}
 el('smartStatus').textContent=data.mode==='google_maps'?'Estimativas Google Maps entre até 6 encaixes. '+(data.assistant?'Justificativa IA disponível. ':'Sem justificativa IA. ')+'Confira antes de reservar.':'Modo básico: Google Maps não configurado ou indisponível. Nenhum tempo de trânsito confirmado.';
 }catch(e){if(!c||c.start===generation)el('smartStatus').textContent=e.message;}finally{if(!c||c.start===generation)el('smartAssist').disabled=false;}};
async function configRequest(c,query,options={}){c.check();const r=await c.fetch(c.url+'/rest/v1/sc_horarios_operacao'+query,{...options,headers:{...c.headers,...options.headers}});c.check();if(!r.ok)throw Error('Configuração indisponível (HTTP '+r.status+').');return r;}
el('smartSaveWindow').onclick=async()=>{let c;try{c=context(true);const inicio=el('smartOpen').value,fim=el('smartClose').value,buffer=Number(el('smartBuffer').value);if(!inicio||!fim||fim<=inicio||!Number.isInteger(buffer)||buffer<0||buffer>180)throw Error('Informe período e margem válidos.');
 el('smartSaveWindow').disabled=true;await configRequest(c,'?on_conflict=unidade,dia_semana,inicio',{method:'POST',headers:{'Content-Type':'application/json',Prefer:'resolution=merge-duplicates'},body:JSON.stringify({unidade:c.unit,dia_semana:Number(el('smartWeekday').value),inicio,fim,margem_min:buffer})});c.check();el('smartConfigStatus').textContent='Período salvo. Consulte novamente os horários.';el('smartResults').replaceChildren();el('smartWindows').replaceChildren();
 }catch(e){if(!c||c.start===generation)el('smartConfigStatus').textContent=e.message;}finally{if(!c||c.start===generation)el('smartSaveWindow').disabled=false;}};
el('smartListWindows').onclick=async()=>{let c;try{c=context(true);el('smartWindows').replaceChildren();const r=await configRequest(c,'?unidade=eq.'+c.unit+'&select=unidade,dia_semana,inicio,fim,margem_min&order=dia_semana,inicio');const rows=await r.json();c.check();if(!Array.isArray(rows))throw Error('Resposta inválida.');
 for(const row of rows){if(row.unidade!==c.unit)throw Error('Unidade divergente.');const box=document.createElement('div');line(box,'p',['','Seg','Ter','Qua','Qui','Sex','Sáb','Dom'][row.dia_semana]+' '+row.inicio.slice(0,5)+'–'+row.fim.slice(0,5)+' · margem '+row.margem_min+' min');const button=line(box,'button','Remover período');button.type='button';button.onclick=async()=>{try{const fresh=context(true);if(fresh.unit!==row.unidade)throw Error('Unidade alterada.');await configRequest(fresh,'?unidade=eq.'+row.unidade+'&dia_semana=eq.'+row.dia_semana+'&inicio=eq.'+encodeURIComponent(row.inicio),{method:'DELETE'});fresh.check();box.remove();el('smartResults').replaceChildren();}catch(e){el('smartConfigStatus').textContent=e.message;}};el('smartWindows').append(box);}
 el('smartConfigStatus').textContent=rows.length+' período(s) cadastrado(s).';
 }catch(e){if(!c||c.start===generation)el('smartConfigStatus').textContent=e.message;}};
for(const id of ['smartUnit','smartStart','smartEnd','smartDuration','smartCity','smartAddress','smartPlates'])el(id).addEventListener('change',()=>{generation++;el('smartResults').replaceChildren();el('smartSearch').disabled=false;el('smartAssist').disabled=false;el('smartStatus').textContent='Consulte novamente.';if(id==='smartUnit')el('smartWindows').replaceChildren();});
window.SCSmartScheduleUI={clear,updateAccess};window.addEventListener('storage',updateAccess);window.addEventListener('offline',updateAccess);updateAccess();
})();
