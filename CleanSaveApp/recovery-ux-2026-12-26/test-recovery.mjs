// Recovery UX tests: local worker + headless Chromium, Safari UA simulated.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
const DIR = path.dirname(new URL(import.meta.url).pathname);
const PUBLIC = path.resolve(DIR, '../../public');
const MIME = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.json':'application/json','.webmanifest':'application/manifest+json','.txt':'text/plain','.xml':'application/xml'};
const env = { LAB_OWNER_TOKEN:'recovery-local-test', LAB_SESSION_SECRET:'recovery-local-test-secret-32chars!!',
  ASSETS:{ fetch: async (req)=>{ const p=new URL(req.url).pathname;
    let file=path.join(PUBLIC,p); if(p==='/') file=path.join(PUBLIC,'index.html');
    else if(!path.extname(p)&&fs.existsSync(file+'.html')) file=file+'.html';
    if(!file.startsWith(PUBLIC)||!fs.existsSync(file)||fs.statSync(file).isDirectory()) return new Response('Not found',{status:404,headers:{'content-type':'text/plain'}});
    return new Response(fs.readFileSync(file),{status:200,headers:{'content-type':MIME[path.extname(file)]||'application/octet-stream'}}); }}};
const worker = (await import(path.join(DIR,'worker-recovery-candidate.js'))).default;
let fails=0; const ok=(c,m)=>{console.log((c?'PASS':'FAIL')+' '+m); if(!c)fails++;};
const out={};
async function get(route,headers={}){const r=await worker.fetch(new Request('http://127.0.0.1'+route,{headers}),env);
  return {status:r.status,headers:r.headers,text:await r.text()};}
// routes / CSP hash / ad slots / lab
for(const route of ['/','/youtube-video-downloader','/facebook-video-downloader','/instagram-reels-downloader','/tiktok-video-downloader','/photo-tools','/blog','/faq']){
  const r=await get(route); const csp=r.headers.get('content-security-policy')||'';
  const js=[...r.text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/\bsrc\s*=/.test(m[1])&&!/ld\+json/.test(m[1])&&m[2])
    .map(m=>"'sha256-"+crypto.createHash('sha256').update(m[2]).digest('base64')+"'");
  const hashOk=js.every(x=>csp.includes(x));
  console.log(route,r.status,'hashOk='+hashOk,'recovery='+r.text.includes('id="cs-recovery"'),'adSlots='+(r.text.match(/ad-slot/g)||[]).length,'adsLoader='+/adsbygoogle|googlesyndication/.test(r.text));
  ok(r.status===200,route+' 200'); ok(hashOk,route+' inline script hashes in CSP');
  ok(!/adsbygoogle|googlesyndication/.test(r.text),route+' ads OFF no loader');
  out[route]={status:r.status,hashOk,recovery:r.text.includes('id="cs-recovery"')};
}
const home=await get('/');
ok(home.text.includes('id="cs-recovery"'),'home recovery panel present');
ok(!/type="password"/i.test(home.text.split('cs-recovery')[1]||''),'recovery panel has no password field');
const lab=await get('/lab'); ok(lab.status===403,'/lab 403 unauthenticated');
// structured 422: gated IG (live upstream) + invalid
async function resolve(url){const r=await worker.fetch(new Request('http://127.0.0.1/api/resolve',{method:'POST',
  headers:{'content-type':'application/json',origin:'http://127.0.0.1'},body:JSON.stringify({url})}),env);
  return {status:r.status,body:await r.json().catch(()=>({}))};}
const gated=await resolve('https://www.instagram.com/reel/DhXWht8xV19/');
console.log('gated IG',gated.status,JSON.stringify(gated.body).slice(0,400));
out.gated={status:gated.status,code:gated.body.code,restricted:gated.body.restricted,recovery:gated.body.recovery,error:gated.body.error};
ok(gated.status===422,'gated IG 422');
ok(gated.body.restricted===true&&gated.body.code==='IG_PRIVATE','gated IG structured restricted code');
ok(Array.isArray(gated.body.recovery?.choices)&&gated.body.recovery.choices.length===4,'gated IG 4 recovery choices');
ok(gated.body.recovery?.directDownload===false,'recovery not counted direct download');
ok(/restricted/i.test(gated.body.error||''),'gated IG consistent restriction wording');
// eligible regression 1/platform (public, known-good; honest report)
const eligible=[
 ['facebook','https://www.facebook.com/reel/2288203735376232/'],
 ['tiktok','https://vt.tiktok.com/ZSte5UvB5/'],
 ['instagram','https://www.instagram.com/reel/DhEj4E2vDun/'],
 ['youtube','https://www.youtube.com/watch?v=jNQXAC9IVRw']];
out.eligible={};
for(const [name,url] of eligible){ try{const r=await resolve(url);
  const n=r.body.variants?.length||0; out.eligible[name]={status:r.status,variants:n};
  console.log('eligible',name,r.status,'variants',n); ok(r.status===200&&n>0,'eligible '+name+' resolves');
 }catch(e){out.eligible[name]={error:String(e)}; ok(false,'eligible '+name+' resolves');}}
// browser: panel flows + Safari UA + screenshots
const server=http.createServer(async(req,res)=>{try{const headers={...req.headers};delete headers.host;
  const body=['POST','PUT'].includes(req.method)?await new Promise(r=>{const c=[];req.on('data',d=>c.push(d));req.on('end',()=>r(Buffer.concat(c)));}):undefined;
  const r=await worker.fetch(new Request('http://127.0.0.1:8796'+req.url,{method:req.method,headers,body}),env);
  const h={};r.headers.forEach((v,k)=>h[k]=v);res.writeHead(r.status,h);res.end(Buffer.from(await r.arrayBuffer()));
 }catch(e){res.writeHead(500);res.end(String(e&&e.stack||e));}});
await new Promise(r=>server.listen(8796,'127.0.0.1',r));
const CHROME=process.env.HOME+'/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell';
const chrome=spawn(CHROME,['--headless','--disable-gpu','--no-sandbox','--hide-scrollbars','--remote-debugging-port=9338','--user-data-dir=/tmp/cs-recovery-profile','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms)); let targets;
for(let i=0;i<50;i++){try{targets=await(await fetch('http://127.0.0.1:9338/json')).json();break;}catch{await sleep(200);}}
const ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r); let id=0; const pending=new Map(); const events=[];
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pending.has(d.id)){pending.get(d.id)(d);pending.delete(d.id);}else events.push(d);};
const send=(method,params={})=>new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.enable');await send('Runtime.enable');await send('Network.enable');await send('DOM.enable');
await send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'});
await send('Page.addScriptToEvaluateOnNewDocument',{source:`window.__csp=[];document.addEventListener('securitypolicyviolation',e=>{window.__csp.push(e.effectiveDirective+' '+e.blockedURI);});`});
async function load(route,w=390,h=844){await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<700});
  const before=events.length;await send('Page.navigate',{url:'http://127.0.0.1:8796'+route});
  for(let i=0;i<60;i++){await sleep(200);if(events.slice(before).some(e=>e.method==='Page.loadEventFired'))break;}await sleep(800);}
async function ev(expr){const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
  if(r.result.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,500));return r.result.result.value;}
async function shot(name){const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
  fs.writeFileSync(path.join(DIR,'screens',name),Buffer.from(r.result.data,'base64'));console.log('screenshot',name);}
await load('/');
ok(await ev(`!!document.getElementById('cs-recovery')`),'browser panel in DOM');
ok(await ev(`getComputedStyle(document.getElementById('cs-recovery')).display==='none'`),'panel hidden before 422');
await ev(`window.__csRecoveryShow('IG_PRIVATE');document.getElementById('cs-recovery').scrollIntoView()`);
await sleep(400);
ok(await ev(`getComputedStyle(document.getElementById('cs-recovery')).display==='block'`),'panel shows on restricted');
ok(await ev(`document.documentElement.scrollWidth<=innerWidth+1`),'no horizontal overflow 390 Safari UA');
const cspV=await ev(`window.__csp||[]`); console.log('CSP violations',JSON.stringify(cspV)); ok(cspV.length===0,'no CSP violations home+panel');
await shot('recovery-390.png');
// file import via CDP
const doc=await send('DOM.getDocument',{});
async function setFile(sel,file){const q=await send('DOM.querySelector',{nodeId:doc.result.root.nodeId,selector:sel});
  await send('DOM.setFileInputFiles',{nodeId:q.result.nodeId,files:[file]}); await sleep(1200);}
await setFile('#cs-rec-file',path.join(DIR,'fixtures/own-reel.mp4'));
const fst=await ev(`document.getElementById('cs-rec-file-status').textContent`);
console.log('file status:',fst); ok(/Ready:|cannot preview/.test(fst),'original file import validated + preview/save');
ok(await ev(`!!document.querySelector('#cs-rec-file-out video')&&!!document.querySelector('#cs-rec-file-out a[download]')`),'file preview + save copy present');
// fake file rejected
fs.writeFileSync(path.join(DIR,'fixtures/fake.mp4'),'not a video at all........');
await setFile('#cs-rec-file',path.join(DIR,'fixtures/fake.mp4'));
const fakeSt=await ev(`document.getElementById('cs-rec-file-status').textContent`);
console.log('fake status:',fakeSt); ok(/header check failed/.test(fakeSt),'fake video rejected by header check');
// zip import
await setFile('#cs-rec-zip',path.join(DIR,'fixtures/ig-export.zip'));
const zst=await ev(`document.getElementById('cs-rec-zip-status').textContent`);
console.log('zip status:',zst); ok(/Found 1 video/.test(zst),'export ZIP parsed locally, 1 video found');
await ev(`document.querySelector('#cs-rec-zip-out button').click()`); await sleep(1500);
ok(await ev(`!!document.querySelector('#cs-rec-zip-out video')`),'export video extracted + preview');
// Meta API checks
await ev(`['cs-rec-pro','cs-rec-own','cs-rec-consent'].forEach(i=>{const e=document.getElementById(i);e.checked=true;e.dispatchEvent(new Event('change'));})`);
const apiSt=await ev(`document.getElementById('cs-rec-api-status').textContent`);
console.log('api status:',apiSt); ok(/eligible/.test(apiSt)&&/not yet approved/.test(apiSt),'Meta API eligible + honest blocker');
ok(await ev(`document.getElementById('cs-rec-api-btn').disabled`),'Meta connect button disabled until approval');
await load('/',1280,900); await ev(`window.__csRecoveryShow('IG_PRIVATE');document.getElementById('cs-recovery').scrollIntoView()`); await sleep(400);
ok(await ev(`document.documentElement.scrollWidth<=innerWidth+1`),'no horizontal overflow desktop');
await shot('recovery-1280.png');
out.browser={fileStatus:fst,fakeStatus:fakeSt,zipStatus:zst,apiStatus:apiSt,cspViolations:cspV};
fs.writeFileSync(path.join(DIR,'test-results.json'),JSON.stringify(out,null,2));
chrome.kill(); server.close();
console.log(fails?`RESULT ${fails} FAIL`:'RESULT ALL PASS');
process.exit(fails?1:0);
