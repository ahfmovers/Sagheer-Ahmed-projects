package com.cleansave.fbbrowser
import android.content.Intent; import android.net.VpnService; import android.os.ParcelFileDescriptor
/** Per-app-only: addAllowedApplication(own package) => ONLY this app uses tunnel;
 *  every other app uses system networking as if VPN is not running (Android docs).
 *  Fail-closed: MainActivity keeps WebView blocked until US egress verified. */
interface WireGuardEngine{ fun start(tunFd:Int,config:WgConfig,protect:(Int)->Boolean); fun stop() }
class NotIntegratedEngine:WireGuardEngine{
 override fun start(tunFd:Int,config:WgConfig,protect:(Int)->Boolean)=throw IllegalStateException("WireGuard engine not integrated in prototype")
 override fun stop(){} }
class TunnelService:VpnService(){
 private var tun:ParcelFileDescriptor?=null; private val engine:WireGuardEngine=NotIntegratedEngine()
 override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int{
  val configText=intent?.getStringExtra("config")?:return START_NOT_STICKY
  val config=WgConfig.parse(configText)
  val builder=Builder().setSession("CleanSave FB (this app only)")
    .addAllowedApplication(packageName) // <-- rest of phone unaffected
    .addAddress(config.address.substringBefore('/'),32)
    .addRoute("0.0.0.0",0).addRoute("::",0)
  config.dns?.split(",")?.forEach{builder.addDnsServer(it.trim())}
  tun=builder.establish()?:error("VPN permission denied")
  try{ engine.start(tun!!.fd,config){fd->protect(fd)} }
  catch(e:Exception){ tun?.close(); tun=null; stopSelf(); throw e }
  return START_STICKY }
 override fun onDestroy(){ engine.stop(); tun?.close(); super.onDestroy() } }
