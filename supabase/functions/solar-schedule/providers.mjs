import {allowedReasons,validateExplanation} from './engine.mjs';
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const timeout=()=>({signal:AbortSignal.timeout(10000),redirect:'error'});
const ok=async r=>{if(!r.ok)throw Error('Serviço externo indisponível');return r.json();};
export function googleAdapter(key,request=fetch){
 if(!key)throw Error('Google Maps não configurado');
 return {
 async geocode(loc){
  const url=new URL('https://maps.googleapis.com/maps/api/geocode/json');
  url.searchParams.set('address',[loc.address,loc.city,loc.unit,'Brasil'].join(', '));url.searchParams.set('components','country:BR');url.searchParams.set('language','pt-BR');url.searchParams.set('key',key);
  const data=await ok(await request(url,{...timeout(),cache:'no-store'}));
  if(data.status!=='OK'||!Array.isArray(data.results)||data.results.length!==1)return null;
  const r=data.results[0],point=r.geometry?.location,components=r.address_components||[];
  if(r.partial_match||!['ROOFTOP','RANGE_INTERPOLATED'].includes(r.geometry?.location_type)||!components.some(x=>x.types?.includes('country')&&x.short_name==='BR')||!components.some(x=>x.types?.includes('administrative_area_level_1')&&x.short_name===loc.unit)||!components.some(x=>x.types?.some(t=>['locality','administrative_area_level_2'].includes(t))&&[x.long_name,x.short_name].some(n=>norm(n)===norm(loc.city)))||!Number.isFinite(point?.lat)||!Number.isFinite(point?.lng)||Math.abs(point.lat)>90||Math.abs(point.lng)>180)return null;
  return {latitude:point.lat,longitude:point.lng};
 },
 async route(from,to,departureTime){
  const waypoint=latLng=>({waypoint:{location:{latLng}}});
  const data=await ok(await request('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',{...timeout(),method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':'originIndex,destinationIndex,status,condition,duration,distanceMeters'},body:JSON.stringify({origins:[waypoint(from)],destinations:[waypoint(to)],travelMode:'DRIVE',routingPreference:'TRAFFIC_AWARE',departureTime})}));
  if(!Array.isArray(data)||data.length!==1)throw Error('Matriz inválida');const r=data[0],duration=/^(\d+(?:\.\d+)?)s$/.exec(r.duration||'');
  if(r.originIndex!==0||r.destinationIndex!==0||r.condition!=='ROUTE_EXISTS'||r.status?.code||!duration||!Number.isFinite(r.distanceMeters))throw Error('Rota indisponível');
  return {seconds:Number(duration[1]),meters:r.distanceMeters};
 }
 };
}
// Free Google demo key: only fixed public municipal buildings, never client/agenda data.
const DEMO_POINTS=Object.freeze(['Praça Montevidéu, 10, Porto Alegre, RS, Brasil','Avenida Borges de Medeiros, 2244, Porto Alegre, RS, Brasil']);
export async function googlePublicDemo(key,request=fetch){
 if(!key)throw Error('Chave de demonstração ausente');
 async function geocode(address){
  const url=new URL('https://geocode.googleapis.com/v4/geocode/address/'+encodeURIComponent(address));
  url.searchParams.set('languageCode','pt-BR');url.searchParams.set('regionCode','BR');
  const data=await ok(await request(url,{...timeout(),headers:{'X-Goog-Api-Key':key,'X-Goog-FieldMask':'results.location,results.addressComponents,results.granularity'},cache:'no-store'}));
  if(!Array.isArray(data.results)||data.results.length!==1)throw Error('Endereço público de teste não identificado');
  const row=data.results[0],p=row.location,components=row.addressComponents||[];
  if(!['ROOFTOP','RANGE_INTERPOLATED'].includes(row.granularity)||!components.some(x=>x.types?.includes('country')&&x.shortText==='BR')||!components.some(x=>x.types?.includes('administrative_area_level_1')&&x.shortText==='RS')||!components.some(x=>x.types?.some(t=>['locality','administrative_area_level_2'].includes(t))&&[x.longText,x.shortText].some(n=>norm(n)==='porto alegre'))||!Number.isFinite(p?.latitude)||!Number.isFinite(p?.longitude)||Math.abs(p.latitude)>90||Math.abs(p.longitude)>180)throw Error('Geocodificação pública ambígua');
  return {latitude:p.latitude,longitude:p.longitude};
 }
 const a=await geocode(DEMO_POINTS[0]),b=await geocode(DEMO_POINTS[1]);
 const data=await ok(await request('https://routes.googleapis.com/directions/v2:computeRoutes',{...timeout(),method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':'routes.duration,routes.distanceMeters'},body:JSON.stringify({origin:{location:{latLng:a}},destination:{location:{latLng:b}},travelMode:'DRIVE',routingPreference:'TRAFFIC_AWARE',computeAlternativeRoutes:false})}));
 const r=data.routes?.[0],duration=/^(\d+(?:\.\d+)?)s$/.exec(r?.duration||'');
 if(data.routes?.length!==1||!duration||!Number.isFinite(r.distanceMeters)||r.distanceMeters<=0||Number(duration[1])<=0)throw Error('Rota pública indisponível');
 return {mode:'demo_google_maps',origin:'Paço Municipal de Porto Alegre',destination:'Av. Borges de Medeiros, 2244 — Porto Alegre',meters:r.distanceMeters,seconds:Number(duration[1]),geocoded:2};
}
// Only derived metrics, no address, names, phone, city, identity, or raw service note.
export async function explain(options,{key,model,request=fetch}){
 const reasons=allowedReasons(options);if(!key||!model||!reasons.length)return null;
 const best=options.find(o=>o.status==='verified'||o.status==='partial');
 const payload=options.map(o=>({id:o.id,status:o.status,beforeMinutes:o.beforeMinutes,afterMinutes:o.afterMinutes,incrementMinutes:o.incrementMinutes,incrementKm:o.incrementKm,cityMatches:o.cityMatches}));
 const response=await ok(await request('https://api.openai.com/v1/responses',{...timeout(),method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model,store:false,max_output_tokens:400,instructions:'Escolha a justificativa factual mais útil para a opção já determinada pelo algoritmo. Não altere a opção e não invente dados. Use somente códigos permitidos.',input:JSON.stringify({bestOptionId:best.id,allowedReasons:reasons,options:payload}),text:{format:{type:'json_schema',name:'schedule_explanation',strict:true,schema:{type:'object',properties:{optionId:{type:'string',enum:[best.id]},reasons:{type:'array',items:{type:'string',enum:reasons}}},required:['optionId','reasons'],additionalProperties:false}}}})}));
 if(response.status!=='completed')return null;
 const output=response.output?.flatMap(x=>x.content||[]).find(x=>x.type==='output_text')?.text;if(!output)return null;
 try{return validateExplanation(JSON.parse(output),options);}catch{return null;}
}
