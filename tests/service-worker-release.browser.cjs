'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), http=require('node:http'), {chromium}=require('playwright');
const worker=fs.readFileSync('sw.js','utf8');
const cacheName=worker.match(/const CACHE_NAME = "([^"]+)"/)[1];
const paths=JSON.parse(worker.match(/const FILES_TO_CACHE = (\[[\s\S]*?\]);/)[1]).map(x=>new URL(x,'http://localhost/').pathname);
const oldCache=cacheName+'-fixture-old',nextCache=cacheName+'-fixture-next';
let rev='old', apiRequests=0;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/sw.js'){res.setHeader('Content-Type','application/javascript');res.setHeader('Cache-Control','no-store');return res.end(worker.replace(cacheName,rev==='old'?oldCache:nextCache));}
 if(url.pathname==='/api/private'){apiRequests++;res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({synthetic:'private-'+rev}));}
 if(url.pathname==='/index.html'){res.statusCode=308;res.setHeader('Location','/');return res.end();}
 if(!paths.includes(url.pathname)){res.statusCode=404;return res.end('missing');}
 if(url.pathname==='/'||url.pathname==='/index.html'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><title>'+rev+'</title><body>'+rev+'</body>');}
 res.setHeader('Content-Type','text/plain');res.end(rev+':'+url.pathname);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port, browser=await chromium.launch({headless:true});
 try{
  const ctx=await browser.newContext({serviceWorkers:'allow'});
  let page=await ctx.newPage();
  await page.goto(url);
  await page.evaluate(async()=>{const c=await caches.open('unrelated-cache');await c.put('/unrelated',new Response('preserve'));await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;});
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  assert.equal(await page.evaluate(()=>fetch('/logo.png').then(r=>r.text())),'old:/logo.png');
  assert.equal(await page.evaluate(()=>fetch('/api/private').then(r=>r.json()).then(x=>x.synthetic)),'private-old');
  // Persist a local, unsent item independently of the static asset cache.
  await page.evaluate(async()=>{
   localStorage.setItem('fixture-agenda',JSON.stringify({id:17,status:'pending'}));
   await new Promise((resolve,reject)=>{
    const open=indexedDB.open('offline-release-test',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('visits');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
     const db=open.result,tx=db.transaction('visits','readwrite');
     tx.objectStore('visits').put({status:'pending',photo:new Uint8Array([9,17,42])},1);
     tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>reject(tx.error);
    };
   });
  });
  const verifyQueue=async()=>assert.deepEqual(await page.evaluate(async()=>{
   const row=await new Promise((resolve,reject)=>{
    const open=indexedDB.open('offline-release-test');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
     const db=open.result,get=db.transaction('visits').objectStore('visits').get(1);
     get.onsuccess=()=>{db.close();resolve(get.result);};get.onerror=()=>reject(get.error);
    };
   });
   return [JSON.parse(localStorage.getItem('fixture-agenda')),row.status,[...row.photo]];
  }),[{id:17,status:'pending'},'pending',[9,17,42]]);
  await ctx.setOffline(true);
  await page.goto(url+'/index.html?launch=offline');assert.equal(await page.title(),'old');
  assert.equal(await page.evaluate(()=>fetch('/logo.png').then(r=>r.text())),'old:/logo.png');
  assert.equal(await page.evaluate(()=>fetch('/api/private').then(()=>false,()=>true)),true);
  await verifyQueue();
  await ctx.setOffline(false);assert.equal(apiRequests,1);
  assert.equal(await page.evaluate(async()=>Boolean(await caches.match('/api/private'))),false);
  rev='next';
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
  await page.waitForFunction(async()=>Boolean((await navigator.serviceWorker.getRegistration()).waiting));
  await page.reload();assert.equal(await page.title(),'old');
  assert.equal(await page.evaluate(()=>fetch('/logo.png').then(r=>r.text())),'old:/logo.png');
  assert.equal(await page.evaluate(()=>fetch('/api/private').then(r=>r.json()).then(x=>x.synthetic)),'private-next');
  // Exit all controlled tabs; next release activates without mixing assets.
  await page.close();page=await ctx.newPage();await page.goto(url);
  await page.waitForFunction(async()=>{const reg=await navigator.serviceWorker.getRegistration();return !!reg?.active&&!reg.waiting&&!!navigator.serviceWorker.controller;});
  await page.reload();assert.equal(await page.title(),'next');
  assert.equal(await page.evaluate(()=>fetch('/logo.png').then(r=>r.text())),'next:/logo.png');
  await verifyQueue();
  console.log('OFFLINE PASS: pending localStorage and IndexedDB bytes survive offline reload and waiting worker activation');
  const keys=await page.evaluate(()=>caches.keys());assert.ok(keys.includes(nextCache));assert.ok(!keys.includes(oldCache));assert.ok(keys.includes('unrelated-cache'));
  assert.equal(await page.evaluate(()=>caches.match('/unrelated').then(r=>r.text())),'preserve');
  await page.evaluate(async(name)=>{await (await caches.open(name)).delete('/logo.png');},nextCache);
  assert.equal(await page.evaluate(()=>fetch('/logo.png').then(r=>r.status)),503);
  assert.equal(await page.evaluate(()=>fetch('/api/private').then(r=>r.json()).then(x=>x.synthetic)),'private-next');
  console.log('PASS: real service worker offline shell, explicit private-network-only API, waiting release and coherent cache, unrelated cache preserved, missing asset fails closed; synthetic loopback only');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
