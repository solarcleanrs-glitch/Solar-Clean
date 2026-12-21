// No external calls here. Ranking is deterministic; the model cannot change feasibility.
export const PROJECT='https://zzphucuiqhzrilrddxnf.supabase.co';
export const MAX_OPTIONS=6;
const dayMs=86400000;
const error=(message,status=400)=>Object.assign(new Error(message),{status});
export const isoDay=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
export function minutes(h){const m=/^(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(h||'');if(!m||+m[1]>23||+m[2]>59)throw error('Horário inválido');return +m[1]*60 + +m[2];}
const trim=(v,max)=>typeof v==='string'&&v.trim().length<=max?v.trim():null;
export function parseInput(v,now=new Date()){
 if(!v||typeof v!=='object'||Array.isArray(v))throw error('Entrada inválida');
 const {unit,start,end,duration}=v,city=trim(v.city,100),address=trim(v.address,300),plates=v.plates??null;
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 if(!['RS','SC'].includes(unit)||!isoDay(start)||!isoDay(end)||start<today||end<start||(Date.parse(end)-Date.parse(start))/dayMs>30||(Date.parse(end)-Date.parse(today))/dayMs>60||!Number.isInteger(duration)||duration<15||duration>480||!city||!address||!(plates===null||Number.isInteger(plates)&&plates>0&&plates<=100000))throw error('Informe endereço, cidade, unidade, duração de 15 a 480 minutos e intervalo válido de até 31 dias nos próximos 60 dias');
 return {unit,start,end,duration,city,address,plates};
}
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const timeMs=(day,h)=>Date.parse(day+'T'+h.slice(0,5)+':00-03:00');
function eventLocation(e){return e?.endereco&&e?.cidade?{address:e.endereco,city:e.cidade,unit:e.unidade}:null;}
const locationKey=v=>[v.address,v.city,v.unit].map(norm).join('|');
function validatedEvents(rows,input){
 if(!Array.isArray(rows)||rows.length>5000)throw error('Agenda extensa ou inválida',502);
 const seen=new Set();
 return rows.map(e=>{if(!e||typeof e.id!=='string'||seen.has(e.id)||!isoDay(e.data)||e.data<input.start||e.data>input.end||e.unidade!==input.unit||!Number.isInteger(e.duracao_min)||e.duracao_min<15||e.duracao_min>1440||!['Agendado','Em deslocamento','Em atendimento','Concluído','Cancelado'].includes(e.status))throw error('Agenda retornada inválida',502);seen.add(e.id);const from=timeMs(e.data,e.hora);minutes(e.hora);return {...e,from,to:from+e.duracao_min*60000};}).filter(e=>e.status!=='Cancelado');
}
export function candidates(slots,events,input,now=new Date()){
 if(!Array.isArray(slots)||slots.length>2000)throw error('Horários retornados inválidos',502);
 const jobs=validatedEvents(events,input),seen=new Set();
 const available=slots.map(s=>{
  if(!s||!isoDay(s.data)||s.data<input.start||s.data>input.end||s.duracao_min!==input.duration||!Number.isInteger(s.margem_min)||s.margem_min<0||s.margem_min>180)throw error('Horário retornado inválido',502);
  minutes(s.hora);const from=timeMs(s.data,s.hora),to=from+input.duration*60000,id=s.data+'T'+s.hora.slice(0,5);
  if(seen.has(id))throw error('Horário duplicado',502);seen.add(id);
  if(from<+now)return null;
  const same=jobs.filter(e=>e.data===s.data);
  // Recheck against field projection; availability RPC already sees all blocking jobs, including unclassified.
  if(same.some(e=>e.from<to&&e.to>from))return null;
  const previous=same.filter(e=>e.to<=from).sort((a,b)=>b.to-a.to)[0]||null;
  const next=same.filter(e=>e.from>=to).sort((a,b)=>a.from-b.from)[0]||null;
  const matches=[previous,next].filter(e=>e&&norm(e.cidade)===norm(input.city)).length;
  return {id,date:s.data,time:s.hora.slice(0,5),from,to,duration:input.duration,buffer:s.margem_min,previous,next,matches};
 }).filter(Boolean).sort((a,b)=>b.matches-a.matches||a.from-b.from);
 // Diversify gaps, prioritizing time with usable travel slack on both sides.
 // The earliest legal instant often leaves zero driving time after a prior job.
 const gaps=new Map(),chosen=[];
 for(const s of available){const k=[s.date,s.previous?.id,s.next?.id].join('|');if(!gaps.has(k))gaps.set(k,[]);gaps.get(k).push(s);}
 const slack=s=>s.previous&&s.next?Math.min(s.from-s.previous.to,s.next.from-s.to):s.previous?s.from-s.previous.to:s.next?s.next.from-s.to:0;
 for(const group of gaps.values())group.sort((a,b)=>slack(b)-slack(a)||a.from-b.from);
 // One candidate from each high-ranked gap first, then alternate start times.
 for(let i=0;chosen.length<MAX_OPTIONS;i++){let added=false;for(const group of gaps.values()){if(group[i]){chosen.push(group[i]);added=true;if(chosen.length===MAX_OPTIONS)break;}}if(!added)break;}
 return {chosen,total:available.length};
}
function base(s){return {id:s.id,date:s.date,time:s.time,duration:s.duration,buffer:s.buffer,cityMatches:s.matches,anchors:Number(!!s.previous)+Number(!!s.next)};}
export function fallback(chosen){return chosen.map(s=>({...base(s),status:'unverified',beforeMinutes:null,afterMinutes:null,incrementMinutes:null,incrementKm:null}));}
function safeRoute(r){if(!r||!Number.isFinite(r.seconds)||r.seconds<0||r.seconds>86400||!Number.isFinite(r.meters)||r.meters<0||r.meters>5000000)throw error('Rota inválida',502);return r;}
export async function evaluate(chosen,input,adapter,now=new Date()){
 const target={address:input.address,city:input.city,unit:input.unit},geocodes=new Map(),routes=new Map();
 let geoCalls=0,routeCalls=0;const geo=async loc=>{if(!loc)return null;const k=locationKey(loc);if(!geocodes.has(k)){if(++geoCalls>13)throw error('Limite de geocodificação',429);geocodes.set(k,await adapter.geocode(loc));}return geocodes.get(k);};
 const route=async(a,b,departure)=>{const dep=new Date(Math.max(departure,+now+1000)).toISOString();const k=JSON.stringify([a,b,dep]);if(!routes.has(k)){if(++routeCalls>18)throw error('Limite de rotas',429);routes.set(k,safeRoute(await adapter.route(a,b,dep)));}return routes.get(k);};
 const targetPoint=await geo(target),out=[];
 for(const s of chosen){
  const x=base(s);
  try{
   if(!targetPoint||(!s.previous&&!s.next)){out.push({...x,status:'unverified',beforeMinutes:null,afterMinutes:null,incrementMinutes:null,incrementKm:null});continue;}
   const prev=await geo(eventLocation(s.previous)),next=await geo(eventLocation(s.next));
   if(s.previous&&!prev||s.next&&!next){out.push({...x,status:'unverified',beforeMinutes:null,afterMinutes:null,incrementMinutes:null,incrementKm:null});continue;}
   const before=prev?await route(prev,targetPoint,s.previous.to):null,after=next?await route(targetPoint,next,s.to):null;
   const beforeMinutes=before?Math.ceil(before.seconds/60):null,afterMinutes=after?Math.ceil(after.seconds/60):null;
   // Margin is additional reserve, not a substitution for drive time.
   const fit=(!before||Math.max(+now,s.previous.to)+(beforeMinutes+s.buffer)*60000<=s.from)&&(!after||s.to+(afterMinutes+s.buffer)*60000<=s.next.from);
   const baseline=prev&&next?await route(prev,next,s.previous.to):null;
   const incrementMinutes=baseline?Math.ceil((before.seconds+after.seconds-baseline.seconds)/60):null;
   const incrementKm=baseline?Math.round((before.meters+after.meters-baseline.meters)/100)/10:null;
   out.push({...x,status:fit?(baseline?'verified':'partial'):'conflict',beforeMinutes,afterMinutes,incrementMinutes,incrementKm});
  }catch{out.push({...x,status:'unverified',beforeMinutes:null,afterMinutes:null,incrementMinutes:null,incrementKm:null});}
 }
 const order={verified:0,partial:1,unverified:2,conflict:3};
 out.sort((a,b)=>order[a.status]-order[b.status]||(a.incrementMinutes??Infinity)-(b.incrementMinutes??Infinity)||(a.incrementKm??Infinity)-(b.incrementKm??Infinity)||b.cityMatches-a.cityMatches||a.id.localeCompare(b.id));
 return {options:out,usage:{geoCalls,routeCalls}};
}
export function allowedReasons(options){
 const best=options.find(o=>o.status==='verified'||o.status==='partial');if(!best)return [];
 const reasons=['fits_travel_margin'];if(best.status==='verified')reasons.push('compared_increment');else reasons.push('missing_base_anchor');if(best.cityMatches>0)reasons.push('same_city');return reasons;
}
export function validateExplanation(result,options){
 const best=options.find(o=>o.status==='verified'||o.status==='partial'),allowed=allowedReasons(options);
 if(!best||!result||result.optionId!==best.id||!Array.isArray(result.reasons)||result.reasons.length<1||result.reasons.length>3||new Set(result.reasons).size!==result.reasons.length||result.reasons.some(r=>!allowed.includes(r)))return null;
 return {optionId:best.id,reasons:result.reasons};
}
