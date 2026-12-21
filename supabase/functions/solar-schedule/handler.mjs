import {PROJECT,parseInput,candidates,fallback,evaluate,validateExplanation} from './engine.mjs';
import {googleAdapter,explain,googlePublicDemo} from './providers.mjs';
const permittedOrigin=origin=>{try{const u=new URL(origin);return u.protocol==='https:'&&u.port===''&&u.origin===origin&&(u.hostname==='solar-clean-testes-crm.pages.dev'||u.hostname.endsWith('.solar-clean-testes-crm.pages.dev'));}catch{return false;}};
const err=(message,status=400)=>Object.assign(new Error(message),{status});
const safe=(r)=>r.ok?r.json():Promise.reject(err('Agenda ou acesso indisponível',r.status===401?401:r.status===403?403:503));
async function pages(rpc,name,args,columns,order,max){
 const rows=[];while(rows.length<=max){const batch=await rpc(name,args,'?select='+columns+'&order='+order+'&limit=500&offset='+rows.length);if(!Array.isArray(batch)||batch.length>500)throw err('Resposta de agenda inválida',502);rows.push(...batch);if(rows.length>max)throw err('Período muito extenso',422);if(batch.length<500)return rows;}throw err('Período muito extenso',422);
}
export function createHandler({env,request=fetch,clock=()=>new Date()}){
 return async req=>{
  const origin=req.headers.get('origin')||'',cors=permittedOrigin(origin)?{'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info, prefer','Access-Control-Allow-Methods':'POST, OPTIONS'}:{};
  const respond=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});
  try{
   if(!permittedOrigin(origin))throw err('Origem não autorizada',403);
   if(env('SUPABASE_URL')?.replace(/\/$/,'')!==PROJECT)throw err('Ambiente não autorizado',403);
   if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
   if(req.method!=='POST')throw err('Método inválido',405);
   const token=req.headers.get('authorization')||'',anon=env('SUPABASE_ANON_KEY');
   if(!/^Bearer [A-Za-z0-9_.-]+$/.test(token)||token.length>8192||!anon)throw err('Sessão necessária',401);
   const headers={apikey:anon,Authorization:token,'Content-Type':'application/json'},net=(url,opts={})=>request(url,{...opts,redirect:'error',signal:AbortSignal.timeout(10000),cache:'no-store'});
   const user=await safe(await net(PROJECT+'/auth/v1/user',{headers}));
   if(typeof user?.id!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id))throw err('Sessão inválida',401);
   const rpc=async(name,body,query='')=>safe(await net(PROJECT+'/rest/v1/rpc/'+name+query,{method:'POST',headers,body:JSON.stringify(body)}));
   const p=await rpc('sc_acesso_operacional',{});
   if(p?.actor!==user.id||p.version!==1||! /^[a-f0-9]{32}$/.test(p.revision||'')||!['gestor','gestor_unidade'].includes(p.role)||p.capabilities?.agenda_manage!==true||!Array.isArray(p.units))throw err('Acesso exclusivo à gestão',403);
   const len=req.headers.get('content-length');if(len&&Number(len)>8000)throw err('Entrada extensa',413);
   const body=await req.text();if(body.length>8000)throw err('Entrada extensa',413);
   let raw;try{raw=JSON.parse(body);}catch{throw err('Entrada inválida');}
   // Explicit demo action: no agenda or customer addresses are read or transmitted.
   if(raw?.demo==='public-landmarks'){
    if(Object.keys(raw).some(k=>!['demo','unit'].includes(k))||raw.unit!=='RS'||!p.units.includes('RS'))throw err('Demonstração restrita à gestão RS',403);
    const demoKey=env('GOOGLE_MAPS_DEMO_KEY');if(!demoKey)throw err('Chave de demonstração não configurada',503);
    if(await rpc('sc_consumir_cota_rotas',{p_unidade:'RS'})!==true)throw err('Limite diário de consultas atingido',429);
    const checkDemo=async()=>{const q=await rpc('sc_acesso_operacional',{});if(q?.actor!==p.actor||q.revision!==p.revision||q.role!==p.role||q.capabilities?.agenda_manage!==true||!q.units?.includes('RS'))throw err('Permissão alterada',403);};
    const demoRequest=async(url,opts)=>{await checkDemo();return request(url,{...opts,redirect:'error',signal:AbortSignal.timeout(10000),cache:'no-store'});};
    const result=await googlePublicDemo(demoKey,demoRequest);await checkDemo();return respond(result);
   }
   const now=clock(),input=parseInput(raw,now);if(!p.units.includes(input.unit))throw err('Unidade não autorizada',403);
   const slots=await pages(rpc,'sc_horarios_livres',{p_unidade:input.unit,p_inicio:input.start,p_fim:input.end,p_duracao:input.duration},'data,hora,duracao_min,margem_min','data.asc,hora.asc',2000);
   const events=await pages(rpc,'sc_rotas_contexto',{p_inicio:input.start,p_fim:input.end,p_unidade:input.unit},'id,cidade,endereco,unidade,data,hora,duracao_min,status','data.asc,hora.asc,id.asc',5000);
   const {chosen,total}=candidates(slots,events,input,now);
   const checkScope=async()=>{const current=await rpc('sc_acesso_operacional',{});if(current?.actor!==p.actor||current.revision!==p.revision||current.role!==p.role||current.capabilities?.agenda_manage!==true||!current.units?.includes(input.unit))throw err('Permissão alterada',403);};
   const modeEnabled=env('SC_ROUTE_EXTERNAL_ENABLED')==='true'&&env('SC_ROUTE_STAGING_DATA_APPROVED')==='true'&&Boolean(env('GOOGLE_MAPS_API_KEY'));
   if(!modeEnabled||!chosen.length){await checkScope();return respond({mode:'heuristic',reason:chosen.length?'external_disabled':'no_slots',total,options:fallback(chosen),assistant:null,assistantMode:'disabled'});}
   // Fail closed: quota is a durable SQL RPC, so a missing migration cannot create costs.
   if(await rpc('sc_consumir_cota_rotas',{p_unidade:input.unit})!==true)throw err('Limite diário de consultas atingido',429);
   await checkScope();
   const deadline=Date.now()+50000;
   const guardedExternal=async(url,opts)=>{if(Date.now()>deadline)throw Error('Prazo de consulta atingido');await checkScope();if(Date.now()>deadline)throw Error('Prazo de consulta atingido');return request(url,{...opts,signal:AbortSignal.timeout(Math.max(1,Math.min(10000,deadline-Date.now())))});};
   let result;try{result=await evaluate(chosen,input,googleAdapter(env('GOOGLE_MAPS_API_KEY'),guardedExternal),now);}catch{await checkScope();return respond({mode:'heuristic',reason:'routes_unavailable',total,options:fallback(chosen),assistant:null,assistantMode:'disabled'});}
   await checkScope();
   let assistant=null;
   if(env('SC_OPENAI_ENABLED')==='true'&&env('OPENAI_API_KEY')&&env('SC_OPENAI_MODEL'))try{assistant=validateExplanation(await explain(result.options,{key:env('OPENAI_API_KEY'),model:env('SC_OPENAI_MODEL'),request:guardedExternal}),result.options);}catch{}
   await checkScope();
   const verified=result.options.some(x=>x.status==='verified'||x.status==='partial'||x.status==='conflict');
   return respond({mode:verified?'google_maps':'heuristic',reason:verified?null:'routes_unavailable',total,options:result.options,assistant,assistantMode:assistant?'openai':'disabled'});
  }catch(e){const status=Number.isInteger(e.status)&&[400,401,403,405,413,422,429,502,503].includes(e.status)?e.status:503;return respond({error:status===503?'Serviço indisponível. Consulte novamente.':e.status?e.message:'Consulta indisponível'},status);}
 };
}
