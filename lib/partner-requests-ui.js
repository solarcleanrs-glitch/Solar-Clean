// Candidata de interface; incluída inativa até a migração e liberação do piloto.
// O chamador deve fornecer um contexto de autenticação atual e atualizar o painel na troca de sessão.
(function(root){'use strict';
function mount(host,getContext,features={}){
 const counterEnabled=features.counterproposal===true;
 if(!host||!root.SCPartnerRequests)throw Error('Painel indisponível.');
 const api=root.SCPartnerRequests,panel=document.createElement('section');panel.className='card';panel.hidden=true;
 panel.innerHTML=`<h3>Solicitações de agendamento</h3>
 <label>Unidade<select data-field="unit"><option>RS</option><option>SC</option></select></label>
 <div data-section="partner" hidden>
 <p>Os horários são provisórios e não reservam a agenda. A equipe ainda precisa confirmar.</p>
 <div class="grid grid2">
 <label>Nome do cliente<input data-field="name" maxlength="160" autocomplete="off"></label>
 <label>Telefone (opcional)<input data-field="phone" type="tel" maxlength="40" autocomplete="off"></label>
 <label>Cidade<input data-field="city" maxlength="100" autocomplete="off"></label>
 <label>Endereço do serviço<input data-field="address" maxlength="300" autocomplete="off"></label>
 <label>Quantidade de placas<input data-field="plates" type="number" min="1" max="10000"></label>
 <label>Serviço<select data-field="service"><option value="limpeza">Limpeza</option><option value="limpeza_revisao">Limpeza + revisão</option><option value="vistoria">Vistoria</option></select></label>
 <label>Tempo adicional (minutos)<input data-field="extra" type="number" min="0" max="480" value="0"></label>
 <label>De<input data-field="start" type="date"></label><label>Até<input data-field="end" type="date"></label>
 </div>
 <button type="button" data-action="options">Sugerir horários</button>
 <div data-section="slots"></div>
 <button type="button" data-action="send" hidden>Enviar solicitação</button>
 <button type="button" data-action="retry" hidden>Conferir / repetir envio</button>
 </div>
 <p data-section="status" role="status" aria-live="polite"></p>
 <button type="button" data-action="list">Consultar solicitações</button>
 <div data-section="list"></div>`;
 host.append(panel);
 const f=k=>panel.querySelector('[data-field="'+k+'"]'),section=k=>panel.querySelector('[data-section="'+k+'"]'),button=k=>panel.querySelector('[data-action="'+k+'"]');
 let identity='',generation=0,selection=null,pending=null,busy=false;
 const status=t=>section('status').textContent=t;
 const fields=['name','phone','city','address','plates','service','extra','start','end'];
 function key(c){return c&&api.allowedHost(c.hostname)&&c.url==='https://zzphucuiqhzrilrddxnf.supabase.co'&&navigator.onLine&&['parceiro_horarios','gestor','gestor_unidade'].includes(c.profile?.role)&&c.profile?.units?.length&&c.headers?.Authorization?JSON.stringify([c.profile.actor,c.profile.revision,c.profile.role,c.profile.units,c.sessionGeneration,c.headers.Authorization]):'';}
 function invalidate(){generation++;selection=null;section('slots').replaceChildren();button('send').hidden=true;}
 function setBusy(value){busy=value;for(const k of ['options','send','retry','list'])button(k).disabled=value;for(const k of ['unit',...fields])f(k).disabled=value||Boolean(pending);}
 function reset(){pending=null;invalidate();section('list').replaceChildren();for(const k of fields)f(k).value=k==='extra'?'0':k==='service'?'limpeza':'';button('retry').hidden=true;status('');setBusy(false);}
 function update(){const c=getContext(),k=key(c);if(k!==identity){reset();identity=k;}panel.hidden=!k;section('partner').hidden=c?.profile?.role!=='parceiro_horarios';for(const o of f('unit').options)o.disabled=!c?.profile?.units?.includes(o.value);if(k&&!c.profile.units.includes(f('unit').value))f('unit').value=c.profile.units[0];}
 function context(){update();const original=getContext(),unit=f('unit').value,k=identity,turn=++generation;if(!k||!original.profile.units.includes(unit))throw Error('Acesso não confirmado.');return {...original,unit,turn,check(){original.check();if(turn!==generation||k!==key(getContext())||unit!==f('unit').value)throw Error('Sessão ou filtros alterados.');}};}
 function active(c){return c&&c.turn===generation&&identity===key(getContext());}
 function line(parent,tag,text){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;}
 function input(){return Object.fromEntries(fields.map(k=>[k,['plates','extra'].includes(k)?(f(k).value.trim()===''?NaN:Number(f(k).value)):f(k).value]));}
 function label(s){return s.data.split('-').reverse().join('/')+' · '+s.hora.slice(0,5)+' · '+s.duracao_min+' min';}
 for(const k of ['unit',...fields])f(k).addEventListener('input',()=>{if(pending)return;invalidate();section('list').replaceChildren();status('Consulte novamente.');});
 button('options').onclick=async()=>{if(busy||pending)return;let c;try{invalidate();c=context();const data=input();if(!data.name.trim()||!data.city.trim()||!data.address.trim())throw Error('Informe cliente, cidade e endereço.');setBusy(true);status('Consultando…');const list=await api.options(c,data);c.check();for(const s of list){const b=line(section('slots'),'button',label(s));b.type='button';b.onclick=()=>{if(busy||pending)return;selection={slot:s,input:data};button('send').hidden=false;status('Horário selecionado: '+label(s)+'. Não é uma reserva.');};}status(list.length?list.length+' opção(ões) provisórias. Selecione uma.':'Nenhum horário disponível. Fale com a gestão.');}catch(e){if(!c||active(c))status(e.message);}finally{if(!c||active(c))setBusy(false);}};
 async function send(){if(busy||(!pending&&!selection))return;let c;try{c=context();if(!pending)pending={...selection,id:crypto.randomUUID()};setBusy(true);button('send').hidden=true;button('retry').hidden=true;status('Enviando solicitação…');const r=await api.send(c,pending.input,pending.slot,pending.id);c.check();pending=null;invalidate();button('retry').hidden=true;status(r.estado==='pendente'?'Solicitação registrada. Aguarde a decisão do gestor.':r.estado==='confirmada'?'Solicitação já confirmada na agenda.':r.estado==='substituida'?'Solicitação substituída por novo pedido.':'Solicitação já recusada.');}catch(e){if(!c||active(c)){status(pending?'Envio não confirmado. Use Conferir / repetir envio com os mesmos dados. '+e.message:e.message);button('retry').hidden=!pending;}}finally{if(!c||active(c)||(!pending&&identity===key(getContext())))setBusy(false);}}
 button('send').onclick=send;button('retry').onclick=send;
 function counterAction(c,card,fn){return async()=>{if(busy||!card.isConnected)return;let fresh;try{fresh=context();if(fresh.unit!==c.unit||identity!==key(c)||!card.isConnected)throw Error('Sessão ou unidade alterada.');setBusy(true);await fn(fresh);fresh.check();}catch(e){if(!fresh||active(fresh))status(e.message);}finally{if(!fresh||active(fresh))setBusy(false);}};}
 function renderCounter(card,r,c,proposal){
  const manager=c.profile.role!=='parceiro_horarios';
  if(proposal){
   line(card,'p','Contraproposta: '+label(proposal)+' · '+({pendente:'Aguardando resposta',aceita:'Aceita — consulte o estado do novo pedido',recusada:'Recusada pelo parceiro',encerrada:'Encerrada'})[proposal.estado]);
   if(!manager&&proposal.estado==='pendente'&&r.estado==='pendente'){
    for(const accept of [true,false]){const b=line(card,'button',accept?'Aceitar novo horário':'Recusar novo horário');b.type='button';b.onclick=counterAction(c,card,async fresh=>{
      if(!confirm(accept?'Aceitar a contraproposta? Será criado um novo pedido pendente, sem reserva.':'Recusar esta contraproposta?'))return;
      await api.respond(fresh,proposal.id,accept);fresh.check();status(accept?'Novo pedido registrado, aguardando aprovação.':'Contraproposta recusada.');section('list').replaceChildren();});}
   }
  }
  if(!manager||r.estado!=='pendente')return;
  const matches=document.createElement('div');const review=line(card,'button','Conferir possíveis clientes existentes');review.type='button';card.append(matches);
  review.onclick=counterAction(c,card,async fresh=>{matches.replaceChildren();const rows=await api.reviewClient(fresh,r.id);fresh.check();line(matches,'p',rows.length?'Possíveis coincidências de telefone no mesmo parceiro e unidade. Não há vínculo automático.':'Nenhum candidato no histórico vinculado. Isso não comprova ausência no CRM.');for(const row of rows)line(matches,'p',row.cliente+' · '+row.cidade+' · último registro '+row.ultimo_registro);});
  if(proposal)return; // primeira fase: uma contraproposta por solicitação
  const startLabel=line(card,'label','Alternativas a partir de '),start=document.createElement('input');start.type='date';start.value=r.data;startLabel.append(start);
  const endLabel=line(card,'label','Até '),end=document.createElement('input');end.type='date';end.value=r.data;endLabel.append(end);
  const search=line(card,'button','Buscar alternativas');search.type='button';const slots=document.createElement('div');card.append(slots);
  for(const field of [start,end])field.oninput=()=>slots.replaceChildren();
  search.onclick=counterAction(c,card,async fresh=>{slots.replaceChildren();const from=start.value,to=end.value;const rows=await api.alternatives(fresh,r.id,from,to);fresh.check();if(from!==start.value||to!==end.value)return;line(slots,'p',rows.length?'Horários provisórios. Nenhuma reserva será feita.':'Nenhuma alternativa disponível.');
   for(const s of rows){const choose=line(slots,'button','Propor '+label(s));choose.type='button';choose.onclick=counterAction(c,card,async next=>{if(!choose.isConnected||from!==start.value||to!==end.value||!confirm('Enviar este horário alternativo? Não será registrado na agenda até aceitação e aprovação.'))return;await api.propose(next,r.id,s);next.check();status('Contraproposta enviada, aguardando parceiro.');section('list').replaceChildren();});}
  });
 }
 button('list').onclick=async()=>{if(busy)return;let c;try{invalidate();c=context();setBusy(true);section('list').replaceChildren();status('Consultando…');const rows=await api.list(c);c.check();const counters=counterEnabled?await api.counterList(c):[];c.check();for(const r of rows){const card=document.createElement('div');card.className='section';line(card,'strong',r.cliente+' · '+r.parceiro);line(card,'p',r.cidade+' · '+r.endereco+' · '+r.placas+' placas');line(card,'p',({limpeza:'Limpeza',limpeza_revisao:'Limpeza + revisão',vistoria:'Vistoria'})[r.servico]+' · adicional '+r.adicional_min+' min'+(r.telefone?' · telefone '+r.telefone:''));line(card,'p',label(r)+' · '+(r.estado==='pendente'?'Pendente':r.estado==='confirmada'?'Confirmada na agenda':r.estado==='substituida'?'Substituída':'Recusada'));if(r.estado==='pendente'&&c.profile.role!=='parceiro_horarios'){const b=line(card,'button','Recusar solicitação');b.type='button';b.onclick=async()=>{if(busy||!confirm('Recusar esta solicitação?'))return;let fresh;try{fresh=context();if(fresh.unit!==c.unit||identity!==key(c))throw Error('Sessão ou unidade alterada.');setBusy(true);await api.reject(fresh,r.id);fresh.check();status('Recusa registrada. Consulte novamente.');section('list').replaceChildren();}catch(e){if(!fresh||active(fresh))status(e.message);}finally{if(!fresh||active(fresh))setBusy(false);}};const approve=line(card,'button','Confirmar novo serviço na agenda');approve.type='button';approve.onclick=async()=>{if(busy||!confirm('Confirma este serviço como novo escopo independente? Não será vinculado automaticamente a um cliente existente. A agenda será conferida novamente.'))return;let fresh;try{fresh=context();if(fresh.unit!==c.unit||identity!==key(c))throw Error('Sessão ou unidade alterada.');setBusy(true);status('Revalidando agenda…');await api.confirm(fresh,r.id,true);fresh.check();status('Serviço confirmado e registrado na agenda.');section('list').replaceChildren();}catch(e){if(!fresh||active(fresh))status('Confirmação não comprovada. Consulte novamente; não crie outro serviço. '+e.message);}finally{if(!fresh||active(fresh))setBusy(false);}};}if(counterEnabled)renderCounter(card,r,c,counters.find(p=>p.solicitacao_id===r.id));section('list').append(card);}status(rows.length+' solicitação(ões).');}catch(e){if(!c||active(c))status(e.message);}finally{if(!c||active(c))setBusy(false);}};
 update();return {update,clear:()=>{identity='';reset();panel.hidden=true;}};
}
root.SCPartnerRequestsUI={mount};
})(window);
