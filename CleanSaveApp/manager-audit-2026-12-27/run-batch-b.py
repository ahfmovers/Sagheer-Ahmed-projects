import json, urllib.parse, subprocess, os, time, datetime
BASE="https://cleansaveapp.com"
OUT=os.path.dirname(os.path.abspath(__file__))
DL=os.path.join(OUT,"downloads"); os.makedirs(DL,exist_ok=True)
CASES=[
 ("facebook","https://www.facebook.com/reel/2288203735376232/"),
 ("facebook","https://www.facebook.com/reel/1696280765329796/"),
 ("facebook","https://www.facebook.com/reel/3254732211389305/"),
 ("tiktok","https://www.tiktok.com/@kitchenresturaint/video/7723242069229194497"),
 ("tiktok","https://www.tiktok.com/@discovery/video/7166508391266045230"),
 ("tiktok","https://www.tiktok.com/@nbcchicago/video/7623927089581788430"),
 ("instagram","https://www.instagram.com/reel/DhEj4E2vDun/"),
 ("instagram","https://www.instagram.com/reel/DhUOXsPM3x-/"),
 ("instagram","https://www.instagram.com/reel/Dfc1mYxFevS/"),
 ("youtube","https://www.youtube.com/watch?v=jNQXAC9IVRw"),
 ("youtube","https://youtu.be/35l5UYqahKw"),
 ("youtube","https://www.youtube.com/shorts/k5Z7sFwFF7Q"),
]
def req(url,data=None,headers=None,timeout=60):
    last=(0,b"")
    for i in range(3):
        args=["curl","-s","-w","\n%{http_code}","--max-time",str(timeout),"-H","User-Agent: Mozilla/5.0"]
        for k,v in (headers or {}).items(): args+=["-H",f"{k}: {v}"]
        if data is not None: args+=["--data-binary","@-"]
        args.append(url)
        p=subprocess.run(args,input=data,capture_output=True)
        try:
            body,code=p.stdout.rsplit(b"\n",1); code=int(code)
        except Exception: continue
        last=(code,body)
        if code!=0: return last
    return last
def curl_get(url):
    last=(0,b"")
    for i in range(3):
        p=subprocess.run(["curl","-s","-w","\n%{http_code}","--max-time","120",url],capture_output=True)
        try:
            body,code=p.stdout.rsplit(b"\n",1); code=int(code)
        except Exception: continue
        last=(code,body)
        if code==200 and len(body)>10000: return last
        time.sleep(2)
    return last
def probe(path):
    p=subprocess.run(["ffprobe","-v","error","-show_entries","stream=codec_type,codec_name,width,height","-show_entries","format=duration,size","-of","json",path],capture_output=True,text=True)
    try: return json.loads(p.stdout)
    except Exception: return {"error":p.stderr[:300]}
started=datetime.datetime.now(datetime.timezone.utc).isoformat()
results=[]
for idx,(plat,url) in enumerate(CASES):
    rec={"platform":plat,"url":url,"resolve_attempts":[]}
    data=None
    for attempt in range(1,4):
        st,body=req(BASE+"/api/resolve",data=json.dumps({"url":url}).encode(),headers={"Content-Type":"application/json"})
        try: d=json.loads(body)
        except Exception: d={"raw":body[:300].decode(errors="replace")}
        rec["resolve_attempts"].append({"attempt":attempt,"http":st,"error":d.get("error"),"code":d.get("code"),"variants":len(d.get("variants") or [])})
        if st==200 and d.get("variants"): data=d; break
        if plat!="youtube": break
        time.sleep(3)
    if not data:
        rec["result"]="FAIL resolve"; results.append(rec); print(plat,url,rec["resolve_attempts"],flush=True); continue
    rec["title"]=(data.get("title") or "")[:120]
    vs=[v for v in data["variants"] if v.get("kind","video")=="video"]
    if not vs:
        rec["result"]="FAIL no video variant"; results.append(rec); print(plat,"no variant",flush=True); continue
    vs.sort(key=lambda v: int(v.get("quality") or 0))
    cand=next((v for v in vs if int(v.get("quality") or 0)>=360), vs[-1])
    rec["variant"]={k:cand.get(k) for k in ("label","quality","width","height","size","needsMux","dimsVerified","index")}
    dl=BASE+"/api/download?src="+urllib.parse.quote(url,safe="")+"&i="+str(cand.get("index",0))+"&t="+urllib.parse.quote(cand["token"],safe="")
    st,body=curl_get(dl)
    rec["download_http"]=st; rec["download_bytes"]=len(body)
    if st!=200 or len(body)<10000:
        rec["result"]="FAIL download"; rec["download_head"]=body[:500].decode(errors="replace")
        results.append(rec); print(plat,"dl fail",st,len(body),rec["download_head"][:200],flush=True); continue
    path=os.path.join(DL,f"{plat}-{idx}.mp4"); open(path,"wb").write(body)
    paths=[path]
    if cand.get("needsMux"):
        dl2=BASE+"/api/download?src="+urllib.parse.quote(url,safe="")+"&i="+str(cand.get("audioIndex"))+"&part=audio&t="+urllib.parse.quote(cand["token"],safe="")
        st2,ab=curl_get(dl2); rec["audio_http"]=st2; rec["audio_bytes"]=len(ab)
        apath=path+".m4a"; open(apath,"wb").write(ab); paths.append(apath)
        mux=path.replace(".mp4","-mux.mp4"); paths.append(mux)
        p=subprocess.run(["ffmpeg","-y","-v","error","-i",path,"-i",apath,"-c","copy",mux],capture_output=True,text=True)
        rec["mux_rc"]=p.returncode; rec["mux_err"]=p.stderr[:300]
        if p.returncode==0: path=mux; rec["mux_bytes"]=os.path.getsize(mux)
    pr=probe(path); rec["probe_raw"]=pr
    streams=pr.get("streams",[]); fmt=pr.get("format",{})
    v=next((s for s in streams if s.get("codec_type")=="video"),{})
    a=next((s for s in streams if s.get("codec_type")=="audio"),{})
    rec["metadata"]={"bytes":os.path.getsize(path),"video_codec":v.get("codec_name"),"audio_codec":a.get("codec_name"),
      "width":v.get("width"),"height":v.get("height"),
      "duration_s":round(float(fmt["duration"]),3) if fmt.get("duration") else None}
    rec["has_video"]=bool(v); rec["has_audio"]=bool(a)
    rec["result"]="PASS playable" if v and a else "PARTIAL missing stream"
    for pth in paths:
        try: os.remove(pth)
        except OSError: pass
    rec["media_deleted"]=all(not os.path.exists(p) for p in paths)
    results.append(rec); print(plat,url,rec["result"],rec["metadata"],flush=True)
out={"started_utc":started,"finished_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),
 "base":BASE,"method":"POST /api/resolve -> token /api/download (full file) -> ffprobe; media deleted after probe; tokens not recorded",
 "results":results}
json.dump(out,open(os.path.join(OUT,"results.json"),"w"),indent=1)
from collections import Counter
print(Counter((r["platform"],r["result"]) for r in results))
