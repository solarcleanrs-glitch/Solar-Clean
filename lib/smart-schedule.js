(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SCSmartSchedule=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const PROJECT='https://zzphucuiqhzrilrddxnf.supabase.co';
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const minutes=h=>{const m=/^(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(h||'');if(!m||+m[1]>23||+m[2]>59)throw Error('Horário inválido.');return +m[1]*60 + +m[2];};
function date(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v||'')||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error('Data inválida.');return v;}
function params(input){const a=date(input.start),b=date(input.end),d=Number(input.duration);if(!['RS','SC'].includes(input.unit)||b<a||(Date.parse(b)-Date.parse(a))/86400000>30||!Number.isInteger(d)||d<15||d>480)throw Error('Informe unidade, duração de 15 a 480 min e período de até 31 dias.');return {p_unidade:input.unit,p_inicio:a,p_fim:b,p_duracao:d};}
async function slots(ctx){if(ctx.url!==PROJECT)throw Error('Somente homologação.');const body=params(ctx.input);let out=[],seen=new Set();
 for(let i=0;i<100;i++){ctx.check();const res=await ctx.fetch(ctx.url+'/rest/v1/rpc/sc_horarios_livres?order=data.asc,hora.asc&limit=500&offset='+out.length,{method:'POST',headers:{...ctx.headers,'Content-Type':'application/json'},body:JSON.stringify(body)});ctx.check();if(!res.ok)throw Error('Disponibilidade indisponível (HTTP '+res.status+').');const rows=await res.json();ctx.check();if(!Array.isArray(rows))throw Error('Resposta inválida.');for(const r of rows){const key=date(r.data)+' '+minutes(r.hora);if(seen.has(key)||r.data<body.p_inicio||r.data>body.p_fim||r.duracao_min!==body.p_duracao||!Number.isInteger(r.margem_min)||r.margem_min<0||r.margem_min>180)throw Error('Horário retornado inválido.');seen.add(key);out.push({data:r.data,hora:r.hora,duracao_min:r.duracao_min,margem_min:r.margem_min});}if(rows.length<500)return out;}
 throw Error('Consulta extensa demais. Reduza o período.');}
function rank(available,events,city){const target=norm(city);return available.map(slot=>{const start=minutes(slot.hora),end=start+slot.duracao_min;const same=events.filter(e=>e.data===slot.data&&e.status!=='Cancelado');const prev=same.filter(e=>minutes(e.hora)+Number(e.duracao_min)<=start).sort((a,b)=>minutes(b.hora)+Number(b.duracao_min)-minutes(a.hora)-Number(a.duracao_min))[0];
 const next=same.filter(e=>minutes(e.hora)>=end).sort((a,b)=>minutes(a.hora)-minutes(b.hora))[0];
 const around=[prev,next].filter(Boolean);const matches=target?around.filter(e=>norm(e.cidade)===target).length:0;
 return {...slot,previous:prev||null,next:next||null,matches,otherCities:around.length-matches};}).sort((a,b)=>b.matches-a.matches||a.otherCities-b.otherCities||a.data.localeCompare(b.data)||minutes(a.hora)-minutes(b.hora));}
function mapsLink(origin,destination){if(!origin||!destination)return null;return 'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+encodeURIComponent(origin)+'&destination='+encodeURIComponent(destination);}
async function assist(ctx){
 if(ctx.url!==PROJECT)throw Error('Somente homologação.');
 const expected=params(ctx.input),city=String(ctx.input.city||'').trim(),address=String(ctx.input.address||'').trim();
 if(!city||!address)throw Error('Informe cidade e endereço do serviço.');
 ctx.check();const res=await ctx.fetch(ctx.url+'/functions/v1/solar-schedule',{method:'POST',headers:{...ctx.headers,'Content-Type':'application/json'},body:JSON.stringify({unit:expected.p_unidade,start:expected.p_inicio,end:expected.p_fim,duration:expected.p_duracao,city,address,plates:ctx.input.plates||null})});ctx.check();
 if(!res.ok)throw Error('Assistente de rotas indisponível (HTTP '+res.status+'). Use a consulta por cidade.');
 const data=await res.json();ctx.check();
 if(!['heuristic','google_maps'].includes(data.mode)||!Array.isArray(data.options)||data.options.length>6||!Number.isInteger(data.total)||data.total<data.options.length)throw Error('Resposta do assistente inválida.');
 const seen=new Set(),options=data.options.map(o=>{const key=date(o.date)+'T'+o.time;if(o.id!==key||seen.has(key)||o.date<expected.p_inicio||o.date>expected.p_fim||o.duration!==expected.p_duracao||!['verified','partial','unverified','conflict'].includes(o.status)||data.mode==='heuristic'&&o.status!=='unverified')throw Error('Sugestão inválida.');minutes(o.time);seen.add(key);
 for(const k of ['beforeMinutes','afterMinutes','incrementMinutes','incrementKm'])if(o[k]!==null&&(!Number.isFinite(o[k])||Math.abs(o[k])>100000))throw Error('Métrica inválida.');
 return {id:o.id,date:o.date,time:o.time,duration:o.duration,status:o.status,beforeMinutes:o.beforeMinutes,afterMinutes:o.afterMinutes,incrementMinutes:o.incrementMinutes,incrementKm:o.incrementKm};});
 const permitted=['fits_travel_margin','compared_increment','missing_base_anchor','same_city'];const a=data.assistant;const assistant=data.assistantMode==='openai'&&a&&options.some(o=>o.id===a.optionId&&['verified','partial'].includes(o.status))&&Array.isArray(a.reasons)&&a.reasons.length<=3&&a.reasons.every(x=>permitted.includes(x))?{optionId:a.optionId,reasons:a.reasons}:null;
 return {mode:data.mode,total:data.total,options,assistant};
}
return {params,slots,rank,mapsLink,assist};
});
