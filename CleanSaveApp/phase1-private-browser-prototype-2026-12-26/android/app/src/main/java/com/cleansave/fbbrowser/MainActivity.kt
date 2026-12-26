package com.cleansave.fbbrowser
import android.app.Activity; import android.content.Intent; import android.net.VpnService
import android.os.Bundle; import android.webkit.*; import android.widget.*
import com.wireguard.android.backend.GoBackend; import com.wireguard.android.backend.Tunnel
import com.wireguard.config.Config
import java.io.BufferedReader; import java.io.StringReader; import java.net.URL
import javax.net.ssl.HttpsURLConnection
/** Facebook-only isolated browser. Manual sign-in on facebook.com only.
 *  No credential handling, no CAPTCHA automation, no token import/share.
 *  Fail-closed: WebView loads Facebook ONLY after tunnel IP check returns country=US. */
class MainActivity:Activity(){
 private lateinit var web:WebView; private lateinit var status:TextView
 private lateinit var backend:GoBackend; private lateinit var tunnel:WgTunnel
 @Volatile private var usVerified=false
 override fun onCreate(b:Bundle?){ super.onCreate(b)
  backend=GoBackend(this)
  tunnel=WgTunnel{state-> runOnUiThread{ if(state==Tunnel.State.UP) checkIp()
    else { usVerified=false; status.text="Not Connected — browser blocked (fail-closed)." } } }
  val root=LinearLayout(this).apply{orientation=LinearLayout.VERTICAL}
  status=TextView(this).apply{text="Not Connected — import your own Proton free WireGuard config. Browser blocked (fail-closed). Only this app will use the tunnel."; textSize=16f; setPadding(24,24,24,24)}
  val bar=LinearLayout(this)
  bar.addView(Button(this).apply{text="Import config";setOnClickListener{importConfig()}})
  bar.addView(Button(this).apply{text="Check IP";setOnClickListener{checkIp()}})
  bar.addView(Button(this).apply{text="Disconnect";setOnClickListener{disconnect()}})
  bar.addView(Button(this).apply{text="Logout / Clear";setOnClickListener{clearData()}})
  web=WebView(this).apply{ settings.javaScriptEnabled=true; settings.domStorageEnabled=true
   CookieManager.getInstance().setAcceptCookie(true)
   webViewClient=object:WebViewClient(){
    override fun shouldOverrideUrlLoading(v:WebView,r:WebResourceRequest):Boolean{
     if(!usVerified) return true
     return !Gate.hostAllowed(r.url.host) } } }
  root.addView(status); root.addView(bar); root.addView(web,LinearLayout.LayoutParams(-1,0,1f))
  setContentView(root) }
 private fun importConfig(){ startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply{type="*/*"},1) }
 override fun onActivityResult(req:Int,res:Int,data:Intent?){ super.onActivityResult(req,res,data)
  if(req==2){ pendingText?.let{startTunnel(it)}; pendingText=null; return }
  if(req!=1||res!=RESULT_OK) return
  val uri=data?.data?:return
  val text=try{contentResolver.openInputStream(uri)?.bufferedReader()?.readText()}catch(e:Exception){null}
  if(text.isNullOrBlank()){ status.text="Not Connected — could not read config file."; return }
  try{ WgConfig.parse(text) }catch(e:Exception){ status.text="Not Connected — invalid config: ${e.message}"; return }
  val prep=VpnService.prepare(this)
  if(prep!=null){ pendingText=text; startActivityForResult(prep,2) } else startTunnel(text) }
 private var pendingText:String?=null
 private fun startTunnel(text:String){
  status.text="Connecting — not USA until IP check verifies US…"
  Thread{ try{
    val scoped=Gate.injectIncluded(text,packageName)
    val cfg=Config.parse(BufferedReader(StringReader(scoped)))
    backend.setState(tunnel,Tunnel.State.UP,cfg)
   }catch(e:Exception){ runOnUiThread{ usVerified=false
     status.text="Not Connected — tunnel failed: ${e.message}. Browser blocked." } } }.start() }
 private fun disconnect(){ Thread{ try{backend.setState(tunnel,Tunnel.State.DOWN,null)}catch(e:Exception){}
   runOnUiThread{ usVerified=false; web.loadUrl("about:blank")
    status.text="Not Connected — disconnected. Browser blocked (fail-closed)." } }.start() }
 private fun checkIp(){ status.text="Checking IP through tunnel…"
  Thread{ var country:String?=null; var ip:String?=null
   try{ val c=URL("https://ipapi.co/json/").openConnection() as HttpsURLConnection
    c.connectTimeout=8000; c.readTimeout=8000
    val body=c.inputStream.bufferedReader().readText()
    country=Regex("\"country_code\"\\s*:\\s*\"([A-Z]{2})\"").find(body)?.groupValues?.get(1)
    ip=Regex("\"ip\"\\s*:\\s*\"([^\"]+)\"").find(body)?.groupValues?.get(1)
   }catch(e:Exception){ }
   runOnUiThread{ if(Gate.isUs(country)){ usVerified=true
      status.text="USA Connected — IP $ip (US verified). Facebook only, this app only."
      web.loadUrl("https://www.facebook.com/")
     } else { usVerified=false; web.loadUrl("about:blank")
      status.text="Not Connected to USA — IP check country=${country?:"unknown"} ip=${ip?:"unknown"}. Browser blocked. Import a US config and retry." } }
  }.start() }
 private fun clearData(){ CookieManager.getInstance().removeAllCookies(null); CookieManager.getInstance().flush()
  WebStorage.getInstance().deleteAllData(); web.clearCache(true); web.clearHistory(); web.loadUrl("about:blank")
  status.text="Logged out / data cleared. ${if(usVerified)"USA Connected." else "Not Connected."}" } }
