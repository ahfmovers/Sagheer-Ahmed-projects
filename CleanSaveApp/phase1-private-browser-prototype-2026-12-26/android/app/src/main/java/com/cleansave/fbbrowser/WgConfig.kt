package com.cleansave.fbbrowser
data class WgConfig(val privateKey:String,val address:String,val dns:String?,val publicKey:String,
 val presharedKey:String?,val allowedIps:String,val endpoint:String){
 override fun toString()="WgConfig(address=$address,endpoint=$endpoint,privateKey=[redacted])"
 companion object{ fun parse(text:String):WgConfig{
  require(text.length in 1..65536){"config size invalid"}
  val s=mutableMapOf<String,MutableMap<String,String>>(); var cur:String?=null
  for(raw in text.lines()){ val line=raw.trim(); if(line.isEmpty()||line.startsWith("#"))continue
   if(line.startsWith("[")&&line.endsWith("]")){cur=line.drop(1).dropLast(1);s[cur]=mutableMapOf();continue}
   val i=line.indexOf('='); require(i>0&&cur!=null){"bad line"}
   s[cur]!![line.substring(0,i).trim()]=line.substring(i+1).trim() }
  val a=s["Interface"]?:error("missing Interface"); val p=s["Peer"]?:error("missing Peer")
  fun req(m:Map<String,String>,k:String)=m[k]?.takeIf{it.isNotBlank()}?:error("missing $k")
  val key=Regex("^[A-Za-z0-9+/]{43}=$")
  require(key.matches(req(a,"PrivateKey"))){"bad private key"}
  require(key.matches(req(p,"PublicKey"))){"bad public key"}
  require(Regex("^.+:\\d{1,5}$").matches(req(p,"Endpoint"))){"bad endpoint"}
  return WgConfig(req(a,"PrivateKey"),req(a,"Address"),a["DNS"],req(p,"PublicKey"),p["PresharedKey"],req(p,"AllowedIPs"),req(p,"Endpoint")) } } }
