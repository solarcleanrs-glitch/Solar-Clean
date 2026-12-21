import assert from 'node:assert/strict';
import {parseInput,candidates,evaluate,validateExplanation,PROJECT} from '../supabase/functions/solar-schedule/engine.mjs';
import {googleAdapter,explain,googlePublicDemo} from '../supabase/functions/solar-schedule/providers.mjs';
import {createHandler} from '../supabase/functions/solar-schedule/handler.mjs';
const now=new Date('2026-12-21T11:00:00Z'),input={start:'2026-12-22',end:'2026-12-23',unit:'RS',duration:60,city:'Canoas',address:'Rua Sintética 100',plates:20};
const e=(id,data,hora,cidade='Canoas')=>({id,data,hora,cidade,endereco:'Rua '+id,unidade:'RS',duracao_min:60,status:'Agendado'});
const events=[e('A','2026-12-22','08:00'),e('B','2026-12-22','13:00'),e('C','2026-12-23','08:00','Gravataí'),e('D','2026-12-23','13:00','Gravataí')];
const slots=[{data:'2026-12-22',hora:'10:00:00',duracao_min:60,margem_min:15},{data:'2026-12-23',hora:'10:00:00',duracao_min:60,margem_min:15},{data:'2026-12-23',hora:'15:00:00',duracao_min:60,margem_min:15}];
assert.throws(()=>parseInput({...input,unit:'XX'},now),/Informe/);assert.throws(()=>parseInput({...input,start:'2026-12-20'},now),/Informe/);
const c=candidates(slots,events,parseInput(input,now),now);assert.equal(c.total,3);
// Earliest 09:30 is legal in the availability grid, but a 60-minute drive plus margin cannot fit.
const gapSlots=['09:30','10:00','10:30','11:00','11:30'].map(hora=>({data:'2026-12-22',hora,duracao_min:60,margem_min:15}));
const gap=candidates(gapSlots,events,parseInput(input,now),now);assert.equal(gap.chosen[0].time,'10:30');
const point=loc=>({latitude:-30,longitude:({'Rua A':1,'Rua B':2,'Rua C':3,'Rua D':4,'Rua Sintética 100':5})[loc.address]});
const adapter={geocode:async loc=>point(loc),route:async(a,b)=>({seconds:(a.longitude===3&&b.longitude===5?90:20)*60,meters:20000})};
const result=await evaluate(c.chosen,input,adapter,now);
assert.equal(result.options[0].id,'2026-12-22T10:00');assert.equal(result.options[0].status,'verified');assert.equal(result.options[0].incrementMinutes,20);
assert.equal(result.options.at(-1).status,'conflict');assert.ok(result.options.some(o=>o.status==='partial'));assert.ok(result.usage.geoCalls<=13&&result.usage.routeCalls<=18);
assert.equal(validateExplanation({optionId:result.options.at(-1).id,reasons:['fits_travel_margin']},result.options),null);
assert.equal(validateExplanation({optionId:result.options[0].id,reasons:['fake']},result.options),null);
assert.ok(validateExplanation({optionId:result.options[0].id,reasons:['fits_travel_margin']},result.options));
const json=(x,status=200)=>new Response(JSON.stringify(x),{status});
const mockProviders=async(url,opts)=>{
 const u=String(url);
 if(u.startsWith('https://maps.googleapis.com/')){assert.ok(u.includes('components=country%3ABR'));return json({status:'OK',results:[{geometry:{location:{lat:-30,lng:-51},location_type:'ROOFTOP'},address_components:[{types:['country'],short_name:'BR'},{types:['administrative_area_level_1'],short_name:'RS'},{types:['administrative_area_level_2'],long_name:'Canoas'}]}]});}
 if(u.startsWith('https://routes.googleapis.com/')){assert.equal(opts.headers['X-Goog-Api-Key'],'fake-google');assert.match(opts.headers['X-Goog-FieldMask'],/duration/);assert.equal(JSON.parse(opts.body).routingPreference,'TRAFFIC_AWARE');return json([{originIndex:0,destinationIndex:0,condition:'ROUTE_EXISTS',status:{},duration:'1200s',distanceMeters:20000}]);}
 if(u==='https://api.openai.com/v1/responses'){const b=JSON.parse(opts.body);assert.equal(b.store,false);assert.equal(b.text.format.strict,true);assert.ok(!opts.body.includes('Rua')&&!opts.body.includes('Canoas')&&!opts.body.includes('cliente'));return json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({optionId:'2026-12-22T10:00',reasons:['fits_travel_margin']})}]}]});}
 throw Error('unexpected external call');
};
const g=googleAdapter('fake-google',mockProviders);assert.deepEqual(await g.geocode({address:'Rua X',city:'Canoas',unit:'RS'}),{latitude:-30,longitude:-51});assert.equal(await g.geocode({address:'Rua X',city:'Gravataí',unit:'RS'}),null);assert.equal((await g.route({latitude:-30,longitude:-51},{latitude:-30,longitude:-51},now.toISOString())).seconds,1200);
assert.ok(await explain(result.options,{key:'fake-ai',model:'fake-model',request:mockProviders}));
let externals=0,quotaCalls=0,role='gestor',quota=true,revision='1'.repeat(32);
const actor='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const env=new Map([['SUPABASE_URL',PROJECT],['SUPABASE_ANON_KEY','synthetic-anon']]);
const request=async(url,opts)=>{const u=String(url);
 if(!u.startsWith(PROJECT)){externals++;return mockProviders(url,opts);}
 assert.equal(opts.headers.Authorization,'Bearer synthetic.jwt.token');
 if(u.includes('/auth/v1/user'))return json({id:actor});
 if(u.includes('/sc_acesso_operacional'))return json({version:1,actor,revision,role,units:['RS'],capabilities:{agenda_manage:role==='gestor'}});
 if(u.includes('/sc_horarios_livres'))return json(slots);
 if(u.includes('/sc_rotas_contexto'))return json(events);
 if(u.includes('/sc_consumir_cota_rotas')){quotaCalls++;return json(quota);}
 throw Error('unexpected internal call');
};
const handler=createHandler({env:k=>env.get(k),request,clock:()=>now});
const send=(v=input,origin='https://solar-clean-testes-crm.pages.dev',token='Bearer synthetic.jwt.token')=>handler(new Request('https://test.invalid',{method:'POST',headers:{origin,authorization:token,'Content-Type':'application/json'},body:JSON.stringify(v)}));
const preview='https://d05ec42d.solar-clean-testes-crm.pages.dev';
const preflight=await handler(new Request('https://test.invalid',{method:'OPTIONS',headers:{origin:preview,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,apikey,content-type,prefer'}}));
assert.equal(preflight.status,204);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),preview);
for(const header of ['authorization','apikey','content-type','prefer'])assert.ok(preflight.headers.get('Access-Control-Allow-Headers').split(',').map(v=>v.trim().toLowerCase()).includes(header));
const deniedPreflight=await handler(new Request('https://test.invalid',{method:'OPTIONS',headers:{origin:'https://evil.invalid'}}));assert.equal(deniedPreflight.status,403);assert.equal(deniedPreflight.headers.get('Access-Control-Allow-Origin'),null);
let res=await send();assert.equal(res.status,200);assert.equal((await res.json()).mode,'heuristic');assert.equal(externals,0);assert.equal(quotaCalls,0);
assert.equal((await send(input,'https://evil.invalid')).status,403);assert.equal((await send({...input,unit:'SC'})).status,403);
role='parceiro_horarios';assert.equal((await send()).status,403);role='gestor';
env.set('SC_ROUTE_EXTERNAL_ENABLED','true');env.set('SC_ROUTE_STAGING_DATA_APPROVED','true');env.set('GOOGLE_MAPS_API_KEY','fake-google');env.set('SC_OPENAI_ENABLED','true');env.set('OPENAI_API_KEY','fake-ai');env.set('SC_OPENAI_MODEL','fake-model');
quota=false;assert.equal((await send()).status,429);assert.equal(externals,0);quota=true;
res=await send();assert.equal(res.status,200);const live=await res.json();assert.equal(live.mode,'google_maps');assert.equal(live.assistantMode,'openai');assert.ok(externals>0);assert.ok(!JSON.stringify(live).includes('Rua'));
const demoCalls=[];const demoMock=async(url,opts)=>{
 demoCalls.push(String(url));assert.equal(opts.headers['X-Goog-Api-Key'],'demo-key');
 if(String(url).startsWith('https://geocode.googleapis.com/v4/geocode/address/'))return json({results:[{location:{latitude:-30,longitude:-51},granularity:'ROOFTOP',addressComponents:[{types:['country'],shortText:'BR'},{types:['administrative_area_level_1'],shortText:'RS'},{types:['locality'],longText:'Porto Alegre'}]}]});
 assert.equal(url,'https://routes.googleapis.com/directions/v2:computeRoutes');assert.equal(JSON.parse(opts.body).routingPreference,'TRAFFIC_AWARE');
 return json({routes:[{distanceMeters:5000,duration:'600s'}]});
};
const demoHandler=createHandler({env:k=>env.get(k),request:(url,o)=>String(url).startsWith(PROJECT)?request(url,o):demoMock(url,o),clock:()=>now});
const demoSend=(body,origin='https://solar-clean-testes-crm.pages.dev')=>demoHandler(new Request('https://test.invalid',{method:'POST',headers:{origin,authorization:'Bearer synthetic.jwt.token','Content-Type':'application/json'},body:JSON.stringify(body)}));
env.set('GOOGLE_MAPS_DEMO_KEY','demo-key');
assert.equal((await demoSend({demo:'public-landmarks',unit:'RS',address:'client address'})).status,403);
assert.equal((await demoSend({demo:'public-landmarks',unit:'SC'})).status,403);
role='parceiro_horarios';assert.equal((await demoSend({demo:'public-landmarks',unit:'RS'})).status,403);role='gestor';
quota=false;assert.equal((await demoSend({demo:'public-landmarks',unit:'RS'})).status,429);quota=true;
assert.equal(demoCalls.length,0);
const demoResp=await demoSend({demo:'public-landmarks',unit:'RS'});assert.equal(demoResp.status,200);assert.equal((await demoResp.json()).meters,5000);assert.equal(demoCalls.length,3);assert.ok(demoCalls.every(x=>!x.includes('demo-key')&&!x.includes('client')));
env.set('SUPABASE_URL','https://beeucewgvktmahoidhrg.supabase.co');assert.equal((await send()).status,403);
console.log('PASS: deterministic route ranking, traffic buffer, infeasible/partial, provider contracts, strict project/auth/scope, quota fail-closed, no external calls by default, minimized AI payload');
