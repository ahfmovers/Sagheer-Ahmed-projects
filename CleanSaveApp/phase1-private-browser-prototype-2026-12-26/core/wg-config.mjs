// Shared spec logic mirrored in Kotlin/Swift. No secrets logged.
export function parseWireGuardConfig(text){
  if(!text||text.length>65536) throw new Error("config size invalid");
  const sections={}; let cur=null;
  for(const raw of text.split(/\r?\n/)){
    const line=raw.trim(); if(!line||line.startsWith("#")||line.startsWith(";")) continue;
    const m=line.match(/^\[(\w+)\]$/); if(m){cur=m[1];sections[cur]={};continue;}
    const i=line.indexOf("="); if(i<1||!cur) throw new Error("bad line");
    sections[cur][line.slice(0,i).trim()]=line.slice(i+1).trim();
  }
  const I=sections.Interface,P=sections.Peer;
  if(!I||!P) throw new Error("missing Interface/Peer");
  for(const k of ["PrivateKey","Address"]) if(!I[k]) throw new Error("missing "+k);
  for(const k of ["PublicKey","AllowedIPs","Endpoint"]) if(!P[k]) throw new Error("missing "+k);
  if(!/^[A-Za-z0-9+/]{43}=$/.test(I.PrivateKey)) throw new Error("bad private key format");
  if(!/^[A-Za-z0-9+/]{43}=$/.test(P.PublicKey)) throw new Error("bad public key format");
  if(!/^.+:\d{1,5}$/.test(P.Endpoint)) throw new Error("bad endpoint");
  return {address:I.Address,dns:I.DNS||null,endpoint:P.Endpoint,allowedIPs:P.AllowedIPs,
    hasPresharedKey:!!P.PresharedKey, privateKey:"[redacted]", publicKey:P.PublicKey};
}
export class TunnelGate{
  constructor(){this.state="not-connected";this.country=null;this.ip=null;}
  // Fail-closed: browser allowed only after verified US egress.
  browserAllowed(){return this.state==="connected"&&this.country==="US";}
  setVerified(ip,country){this.ip=ip;this.country=country;this.state=country==="US"?"connected":"wrong-country";}
  fail(){this.state="error";this.country=null;}
  disconnect(){this.state="not-connected";this.country=null;this.ip=null;}
  label(){return this.browserAllowed()?"USA Connected":"Not Connected";}
}
