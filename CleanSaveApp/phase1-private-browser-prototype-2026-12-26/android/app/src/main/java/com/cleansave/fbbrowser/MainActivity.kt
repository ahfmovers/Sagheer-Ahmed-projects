package com.cleansave.fbbrowser
import android.app.Activity; import android.content.Intent; import android.net.VpnService
import android.os.Bundle; import android.webkit.*; import android.widget.*
/** Facebook-only isolated browser. Manual sign-in on facebook.com only.
 *  No credential handling, no CAPTCHA automation, no token import/share. */
class MainActivity:Activity(){
 private lateinit var web:WebView; private lateinit var status:TextView
 private var usVerified=false // set only after IP check returns country=US through tunnel
 override fun onCreate(b:Bundle?){ super.onCreate(b)
  val root=LinearLayout(this).apply{orientation=LinearLayout.VERTICAL}
  status=TextView(this).apply{text="Not Connected — import your WireGuard config. Browser blocked (fail-closed)."}
  val bar=LinearLayout(this)
  bar.addView(Button(this).apply{text="Import config";setOnClickListener{importConfig()}})
  bar.addView(Button(this).apply{text="Check IP";setOnClickListener{checkIp()}})
  bar.addView(Button(this).apply{text="Logout / Clear";setOnClickListener{clearData()}})
  web=WebView(this).apply{ settings.javaScriptEnabled=true; settings.domStorageEnabled=true
   CookieManager.getInstance().setAcceptCookie(true) // persistent isolated profile (app-private storage)
   webViewClient=object:WebViewClient(){
    override fun shouldOverrideUrlLoading(v:WebView,r:WebResourceRequest):Boolean{
     val host=r.url.host?:""
     // Facebook top-level only; external links blocked inside isolated profile
     return !(host=="facebook.com"||host.endsWith(".facebook.com")||host.endsWith(".fbcdn.net")) } } }
  root.addView(status); root.addView(bar); root.addView(web,LinearLayout.LayoutParams(-1,0,1f))
  setContentView(root)
  if(usVerified) web.loadUrl("https://www.facebook.com/") }
 private fun importConfig(){ startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply{type="*/*"},1) }
 override fun onActivityResult(req:Int,res:Int,data:Intent?){ super.onActivityResult(req,res,data)
  val uri=data?.data?:return
  val text=contentResolver.openInputStream(uri)?.bufferedReader()?.readText()?:return
  try{ val cfg=WgConfig.parse(text) // validate; store encrypted at rest in production (Keystore AES-GCM)
   val prep=VpnService.prepare(this)
   if(prep!=null) startActivityForResult(prep,2)
   startService(Intent(this,TunnelService::class.java).putExtra("config",text))
   status.text="Connecting to ${cfg.endpoint} — not USA until IP check verifies US."
  }catch(e:Exception){ status.text="Not Connected — invalid config: ${e.message}" } }
 private fun checkIp(){ /* GET https://ipapi.co/json/ from inside app (tunneled);
   set usVerified=true + load facebook.com ONLY if country_code=="US", else stay blocked. */
  status.text="Not Connected — IP check runs after tunnel engine integration." }
 private fun clearData(){ CookieManager.getInstance().removeAllCookies(null)
  WebStorage.getInstance().deleteAllData(); web.clearCache(true); web.clearHistory()
  status.text="Logged out / data cleared. Not Connected." } }
