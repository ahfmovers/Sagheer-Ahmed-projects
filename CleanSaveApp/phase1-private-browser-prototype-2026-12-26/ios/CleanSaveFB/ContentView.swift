import SwiftUI; import WebKit
// REVIEW SOURCE ONLY — needs Apple Developer account + NetworkExtension entitlement to build/run.
// iOS per-app VPN is MDM-only (Apple docs); consumer app cannot guarantee rest-of-phone unaffected
// by source app. Destination-route tunnel would affect other apps reaching same IPs. See README.
struct FBWebView: UIViewRepresentable {
  func makeUIView(context: Context) -> WKWebView {
    let cfg = WKWebViewConfiguration()
    cfg.websiteDataStore = .default() // persistent isolated profile, app-private
    let w = WKWebView(frame: .zero, configuration: cfg)
    return w // load facebook.com ONLY after verified US egress (fail-closed)
  }
  func updateUIView(_ v: WKWebView, context: Context) {}
}
struct ContentView: View {
  @State private var status = "Not Connected"
  var body: some View { VStack {
    Text(status).bold()
    Text("Import your own WireGuard config. Manual Facebook sign-in only.")
    Button("Logout / Clear data") {
      WKWebsiteDataStore.default().removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(),
        modifiedSince: .distantPast) {}
      status = "Not Connected — data cleared"
    }
    FBWebView()
  } }
}
