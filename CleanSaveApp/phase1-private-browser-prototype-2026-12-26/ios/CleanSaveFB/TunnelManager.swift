import Foundation
// Interface only. Real implementation: NEPacketTunnelProvider extension +
// NETunnelProviderManager, WireGuardKit, Keychain-stored config, includedRoutes,
// DNS inside tunnel, includeAllNetworks=false, enforceRoutes=true.
// Requires: Apple Developer Program ($99/yr), NetworkExtension entitlement approval,
// organization account for VPN app distribution. Free provisioning sideload expires ~7 days
// and does not grant NetworkExtension entitlement. No hardcoded credentials/tokens.
protocol TunnelManager {
  var isUSVerified: Bool { get } // true only after IP check country == US
  func importConfig(_ text: String) throws
  func connect() throws
  func disconnect()
}
enum TunnelError: Error { case notIntegrated, invalidConfig, wrongCountry }
