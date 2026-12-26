package com.cleansave.fbbrowser
import com.wireguard.android.backend.Tunnel
/** Per-app-only enforced by IncludedApplications=<own package> injected into config before GoBackend start:
 *  GoBackend calls VpnService.Builder.addAllowedApplication for each included app, so only this app
 *  uses the tunnel; every other app uses system networking unaffected. */
class WgTunnel(private val onState:(Tunnel.State)->Unit):Tunnel{
 override fun getName()="CleanSaveFB"
 override fun onStateChange(newState:Tunnel.State){ onState(newState) }
}
object Gate{
 fun isUs(country:String?)=country?.uppercase()=="US"
 fun hostAllowed(host:String?)=host!=null&&(host=="facebook.com"||host.endsWith(".facebook.com")||host.endsWith(".fbcdn.net")||host.endsWith(".fbsbx.com"))
 fun injectIncluded(text:String,pkg:String):String{
  val lines=text.lines().toMutableList(); var inIface=false; var found=false
  for(i in lines.indices){ val t=lines[i].trim()
   if(t.startsWith("[")) inIface=t.equals("[Interface]",true)
   else if(inIface&&t.startsWith("IncludedApplications",true)){ lines[i]="IncludedApplications = $pkg"; found=true } }
  if(!found){ val idx=lines.indexOfFirst{it.trim().equals("[Interface]",true)}
   require(idx>=0){"missing Interface"}; lines.add(idx+1,"IncludedApplications = $pkg") }
  // Remove any ExcludedApplications that could widen scope confusion
  return lines.filterNot{it.trim().startsWith("ExcludedApplications",true)}.joinToString("\n") }
}
