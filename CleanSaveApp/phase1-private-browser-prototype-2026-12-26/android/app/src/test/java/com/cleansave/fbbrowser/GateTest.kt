package com.cleansave.fbbrowser
import org.junit.Assert.*; import org.junit.Test
class GateTest{
 private val cfg="[Interface]\nPrivateKey = ${"A".repeat(43)}=\nAddress = 10.2.0.2/32\nDNS = 10.2.0.1\n[Peer]\nPublicKey = ${"B".repeat(43)}=\nAllowedIPs = 0.0.0.0/0, ::/0\nEndpoint = us.example.com:51820\n"
 @Test fun parseAndRedact(){ val c=WgConfig.parse(cfg); assertEquals("us.example.com:51820",c.endpoint); assertFalse(c.toString().contains("AAAA")) }
 @Test fun rejectBad(){ try{ WgConfig.parse("[Interface]\nPrivateKey = bad\n"); fail("should reject") }catch(e:Exception){} }
 @Test fun gateUs(){ assertTrue(Gate.isUs("US")); assertTrue(Gate.isUs("us")); assertFalse(Gate.isUs("AE")); assertFalse(Gate.isUs(null)) }
 @Test fun hostRestriction(){ assertTrue(Gate.hostAllowed("www.facebook.com")); assertTrue(Gate.hostAllowed("scontent.fbcdn.net")); assertFalse(Gate.hostAllowed("evilfacebook.com")); assertFalse(Gate.hostAllowed("google.com")); assertFalse(Gate.hostAllowed(null)) }
 @Test fun injectIncludedOnlyOwn(){ val out=Gate.injectIncluded(cfg,"com.cleansave.fbbrowser"); assertTrue(out.contains("IncludedApplications = com.cleansave.fbbrowser")) }
 @Test fun injectOverridesWider(){ val wide=cfg.replace("[Interface]","[Interface]\nIncludedApplications = com.other.app\nExcludedApplications = com.cleansave.fbbrowser")
   val out=Gate.injectIncluded(wide,"com.cleansave.fbbrowser"); assertFalse(out.contains("com.other.app")); assertFalse(out.contains("ExcludedApplications")) }
}
