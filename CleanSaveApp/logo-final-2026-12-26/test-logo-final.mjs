// Final-logo candidate tests: routes/CSP/ads/lab/downloads + headless screenshots.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
const DIR = path.dirname(new URL(import.meta.url).pathname);
const PUBLIC = path.resolve(DIR, '../../public');
const MIME = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.json':'application/json','.webmanifest':'application/manifest+json','.txt':'text/plain','.xml':'application/xml'};
const TOKEN='test-token-logo-final';
const env = { LAB_OWNER_TOKEN: TOKEN, LAB_SESSION_SECRET:'test-session-secret-logo-final-123456',
  ASSETS:{ fetch: async (req)=>{ const p=new URL(req.url).pathname;
    let file=path.join(PUBLIC,p); if(p==='/') file=path.join(PUBLIC,'index.html');
    else if(!path.extname(p)&&fs.existsSync(file+'.html')) file=file+'.html';
    if(!file.startsWith(PUBLIC)||!fs.existsSync(file)||fs.statSync(file).isDirectory()) return new Response('Not found',{status:404,headers:{'content-type':'text/plain'}});
    return new Response(fs.readFileSync(file),{status:200,headers:{'content-type':MIME[path.extname(file)]||'application/octet-stream'}}); }}};
const worker = (await import(path.join(DIR,'worker-logo-final-candidate.js'))).default;
let fails=0; const ok=(c,m)=>{console.log((c?'PASS':'FAIL')+' '+m); if(!c)fails++;};
const out={routes:{}};
async function get(route,headers={}){const r=await worker.fetch(new Request('http://127.0.0.1'+route,{headers}),env);
  return {status:r.status,headers:r.headers,buf:Buffer.from(await r.arrayBuffer())};}
for(const route of ['/','/youtube-video-downloader','/facebook-video-downloader','/instagram-reels-downloader','/tiktok-video-downloader','/photo-tools','/blog','/faq','/video-splitter']){
  const r=await get(route); const text=r.buf.toString(); const csp=r.headers.get('content-security-policy')||'';
  const js=[...text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/\bsrc\s*=/.test(m[1])&&!/ld\+json/.test(m[1])&&m[2])
    .map(m=>"'sha256-"+crypto.createHash('sha256').update(m[2]).digest('base64')+"'");
  const css=[...text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].filter(m=>m[1])
    .map(m=>"'sha256-"+crypto.createHash('sha256').update(m[1]).digest('base64')+"'");
  const hashOk=js.every(x=>csp.includes(x))&&css.every(x=>csp.includes(x));
  const logos=(text.match(/cs-logo-img/g)||[]).length;
  const adSlots=(text.match(/ad-slot/g)||[]).length;
  console.log(route,r.status,'logos='+logos,'hashOk='+hashOk,'adSlots='+adSlots,'smallSvgBrand='+text.includes('cs-v2-brand'));
  ok(r.status===200,route+' 200'); ok(hashOk,route+' CSP hashes');
  ok(!/adsbygoogle|googlesyndication/.test(text),route+' ads OFF');
  ok(logos>=1,route+' final logo present'); ok(!text.includes('cs-v2-brand'),route+' no small SVG brand');
  ok(text.includes('final-logo-20261226'),route+' favicon final logo');
  out.routes[route]={status:r.status,logos,hashOk,adSlots};
}
const home=(await get('/')).buf.toString();
ok((home.match(/\/cs-final-logo\.webp/g)||[]).length>=2,'home header+footer final logo imgs');
ok(home.includes('og-image.jpg'),'home OG final logo jpg');
const lab=await get('/lab'); ok(lab.status===403,'/lab 403 unauthenticated'); out.lab=lab.status;
// asset byte identity
for(const [route,file,type] of [['/cs-final-logo.webp','assets/logo-640.webp','image/webp'],
  ['/favicon.ico','assets/cleansave-final-icon-180.png','image/png'],
  ['/apple-touch-icon.png','assets/cleansave-final-icon-180.png','image/png'],
  ['/og-image.jpg','assets/og-opt.jpg','image/jpeg']]){
  const r=await get(route); const exp=fs.readFileSync(path.join(DIR,file));
  const same=r.buf.equals(exp); console.log(route,r.status,r.headers.get('content-type'),r.buf.length,'identical='+same);
  ok(r.status===200&&same&&r.headers.get('content-type')===type,route+' final logo bytes identical');
  out[route]={status:r.status,bytes:r.buf.length,identical:same};
}
// downloads spot (eligible public, honest)
async function resolve(url){const r=await worker.fetch(new Request('http://127.0.0.1/api/resolve',{method:'POST',
  headers:{'content-type':'application/json',origin:'http://127.0.0.1'},body:JSON.stringify({url})}),env);
  return {status:r.status,body:await r.json().catch(()=>({}))};}
out.downloads={};
for(const [name,url] of [['tiktok','https://vt.tiktok.com/ZSte5UvB5/'],['youtube','https://www.youtube.com/watch?v=jNQXAC9IVRw']]){
  try{const r=await resolve(url); const n=r.body.variants?.length||0;
    console.log('download spot',name,r.status,'variants',n); out.downloads[name]={status:r.status,variants:n};
    ok(r.status===200&&n>0,'download spot '+name);
  }catch(e){out.downloads[name]={error:String(e)}; ok(false,'download spot '+name);}}
// browser screenshots + measurements, public and admin (pill overlap)
const server=http.createServer(async(req,res)=>{try{const headers={...req.headers};delete headers.host;
  const r=await worker.fetch(new Request('http://127.0.0.1:8797'+req.url,{method:req.method,headers}),env);
  const h={};r.headers.forEach((v,k)=>h[k]=v);res.writeHead(r.status,h);res.end(Buffer.from(await r.arrayBuffer()));
 }catch(e){res.writeHead(500);res.end(String(e&&e.stack||e));}});
await new Promise(r=>server.listen(8797,'127.0.0.1',r));
const CHROME=process.env.HOME+'/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell';
const chrome=spawn(CHROME,['--headless','--disable-gpu','--no-sandbox','--hide-scrollbars','--remote-debugging-port=9339','--user-data-dir=/tmp/cs-logo-profile','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms)); let targets;
for(let i=0;i<50;i++){try{targets=await(await fetch('http://127.0.0.1:9339/json')).json();break;}catch{await sleep(200);}}
const ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r); let id=0; const pending=new Map(); const events=[];
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pending.has(d.id)){pending.get(d.id)(d);pending.delete(d.id);}else events.push(d);};
const send=(method,params={})=>new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
await send('Page.addScriptToEvaluateOnNewDocument',{source:`window.__csp=[];document.addEventListener('securitypolicyviolation',e=>{window.__csp.push(e.effectiveDirective+' '+e.blockedURI);});`});
async function load(w,h,admin=false){
  await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<700});
  if(admin){const hash=crypto.createHash('sha256').update(TOKEN).digest('hex');
    await send('Network.setCookie',{name:'lab_auth',value:hash,url:'http://127.0.0.1:8797/'});}
  else await send('Network.clearBrowserCookies');
  const before=events.length;await send('Page.navigate',{url:'http://127.0.0.1:8797/'});
  for(let i=0;i<60;i++){await sleep(200);if(events.slice(before).some(e=>e.method==='Page.loadEventFired'))break;}await sleep(900);}
async function ev(expr){const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
  if(r.result.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,500));return r.result.result.value;}
async function shot(name,clip){const p={format:'png',captureBeyondViewport:!clip}; if(clip)p.clip=clip;
  const r=await send('Page.captureScreenshot',p);
  fs.writeFileSync(path.join(DIR,'screens',name),Buffer.from(r.result.data,'base64'));console.log('screenshot',name);}
out.browser={};
for(const [name,w,h] of [['320',320,700],['390',390,844],['desktop',1280,900]]){
  await load(w,h);
  const m=await ev(`(()=>{const imgs=[...document.querySelectorAll('.cs-logo-img')].map(i=>{const r=i.getBoundingClientRect();return{x:r.x,y:r.y+scrollY,w:r.width,h:r.height,complete:i.complete,natural:i.naturalWidth};});
    return {innerWidth,scrollWidth:document.documentElement.scrollWidth,imgs,csp:window.__csp||[],
    headerH:document.querySelector('header.top')?.getBoundingClientRect().height};})()`);
  console.log(name,JSON.stringify(m)); out.browser[name]=m;
  ok(m.scrollWidth<=m.innerWidth+1,name+' no horizontal overflow');
  ok(m.imgs.length>=2&&m.imgs[0].complete&&m.imgs[0].natural===640,name+' header logo loaded 640w');
  ok(m.imgs[0].h>=(w<700?56:80),name+' header logo prominent height '+m.imgs[0].h);
  ok(m.csp.length===0,name+' no CSP violations');
  if(name!=='320') await shot('home-'+name+'.png');
  if(name==='390') await shot('header-390.png',{x:0,y:0,width:390,height:150,scale:1});
  if(name==='desktop') await shot('header-desktop.png',{x:0,y:0,width:1280,height:160,scale:1});
}
// footer crop 390
await load(390,844);
await ev(`document.querySelector('footer').scrollIntoView()`); await sleep(500);
await shot('footer-390.png',{x:0,y:0,width:390,height:844,scale:1});
// admin pill overlap 390 + 320
for(const w of [390,320]){
  await load(w,844,true);
  const m=await ev(`(()=>{const logo=document.querySelector('header.top .cs-logo-img')?.getBoundingClientRect();
    const pill=document.querySelector('.cs-dots')?.getBoundingClientRect();
    const overlap=logo&&pill?!(logo.right<=pill.left||pill.right<=logo.left||logo.bottom<=pill.top||pill.bottom<=logo.top):null;
    return {logo:logo&&{x:logo.x,y:logo.y,w:logo.width,h:logo.height,right:logo.right},
      pill:pill&&{x:pill.x,y:pill.y,w:pill.width,h:pill.height},overlap,
      scrollWidth:document.documentElement.scrollWidth,innerWidth};})()`);
  console.log('admin',w,JSON.stringify(m)); out.browser['admin'+w]=m;
  ok(!!m.pill,'admin pill present '+w); ok(m.overlap===false,'admin pill no logo overlap '+w);
  ok(m.scrollWidth<=m.innerWidth+1,'admin no overflow '+w);
  if(w===390) await shot('admin-header-390.png',{x:0,y:0,width:390,height:170,scale:1});
}
fs.writeFileSync(path.join(DIR,'test-results.json'),JSON.stringify(out,null,2));
chrome.kill(); server.close();
console.log(fails?`RESULT ${fails} FAIL`:'RESULT ALL PASS');
process.exit(fails?1:0);
