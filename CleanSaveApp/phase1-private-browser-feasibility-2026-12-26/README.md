# CleanSave Phase 1 Private Browser + USA VPN — Feasibility (26 Dec 2026)

**Verdict: BLOCKED at zero budget for a genuine CleanSave-branded USA VPN / private browser. No deploy, no signup, no spend, no fake US egress claim.**

Current CleanSave = Cloudflare Worker (live a0272077, P2 candidate 3ddb594f review-only), downloader + tools, hidden AdSense placements preserved, ads OFF. A Worker serves pages/APIs; it cannot tunnel a phone's traffic.

## Why each route fails / costs

1. **Website/PWA VPN — impossible.** Browsers/PWAs have no API to route device traffic, set system DNS, or kill-switch. A web "VPN" is only a proxy for requests the page itself makes. Facebook also sends `X-Frame-Options: DENY`, so facebook.com cannot be iframed into CleanSave; proxying/re-hosting its login = credential interception + ToS risk. Never build that.
2. **Native app shell + WireGuard — real, but paid.** iOS NetworkExtension / Android VpnService + WireGuard client, fail-closed kill switch, DNS/IPv6 leak control, IP-verify screen. Costs: Apple Developer $99/yr (organization account required for VPN apps, D-U-N-S), Google Play $25 once (organization account for VpnService), plus a US egress server (below), plus review/privacy policy. Not zero.
3. **Remote isolated browser — real, but paid + privacy tradeoff.** Steel/Browserbase ~$0.10/browser-hour, proxy $6–12/GB; free tiers are minutes/one-time credits, not a public product. User credentials would be typed into a third-party browser — session/cookie exposure, recording/retention policies, abuse. Not acceptable for Facebook login at any price without strict isolation, no-log, no-recording guarantees.
4. **Free consumer VPNs — legitimate for personal use, not embeddable.** Proton Free: unlimited, 1 device, country random from 10 incl. US (cannot guarantee USA). Windscribe Free: choose US, 10GB/mo with email. PrivadoVPN Free: 10GB/30d, US cities. These are for the user to install themselves; CleanSave cannot rebrand, resell, share accounts, or tunnel other users through them (terms/account-sharing). Honest zero-budget offer = guide page recommending these, clearly not CleanSave VPN.
5. **Self-hosted US WireGuard server — cheapest genuine route, still paid/card.** Vultr US IPv4 $3.50–5/mo, InterServer US $3/mo, DigitalOcean $4–6/mo (checked Dec 2026 sources below). Oracle Always Free US VM = $0 running but signup requires real credit/debit card + capacity often unavailable + idle reclaim — violates zero-budget/no-card gate. One small VPS serves limited users; bandwidth 0.5–2TB caps public free VPN quickly; abuse/DMCA/legal exposure as egress operator, logging policy, IP reputation (datacenter IP ≠ residential; Facebook may challenge).

## If owner approves spend (exact decisions)
- A. **$0 guide only** (recommended now): "Free USA VPN guide" page, Proton/Windscribe/Privado steps, IP-check link, no CleanSave tunnel claim. Deploy needs separate approval.
- B. **~$3–5/mo US VPS + native apps**: + $99/yr Apple org + $25 Play; private beta first, fail-closed, no-log config, DNS/IPv6 leak tests, IP verify, abuse controls. Public free tier needs bandwidth budget/caps.
- C. **Remote browser**: ~$0.10/hr + $10/GB proxy; not for credential login; reject for Facebook use case.

## Security requirements if ever built
No credential interception/logging, WireGuard keys per device, kill switch fail-closed, DNS inside tunnel, IPv6 blocked or tunneled, WebRTC leak note, exit-IP verify before "connected USA" claim, privacy policy, abuse/rate limits, no AdSense on VPN/login surfaces until policy checked.

Sources (checked 26 Dec 2026): https://locklore.com/best-free-vpns-that-are-legitimate · https://vpsdex.com/en/activity/vps-under-5-dollars-monthly-2026/ · https://bestusavps.com/best-for/under-10/ · https://fetchindex.com/compare/browserbase-vs-steel/ · https://site2us.com/en/servers/oracle-cloud-free-tier · https://www.iframe-viewer.com/learn/ · https://korpsystems.dev/answers/how-much-does-it-cost-to-build-a-vpn/

## Update 8095922340 + owner zero-money worldwide search
Scope narrowed: Facebook-only private browser, owner own account, manual sign-in directly once, encrypted isolated persistent profile across restarts, owner-only, optional logout/clear, never hardcode/import/share tokens, no CAPTCHA automation/bypass, FB reauth respected, separate from public downloader.
Web-only limitation: a website cannot give a persistent isolated browser profile with US egress; iframe blocked (DENY), proxy login = credential interception. Native alternative: owner device browser profile (separate FB container/profile, encrypted device storage) + free VPN app below; or native shell WebView with isolated storage + WireGuard — needs store fees/server.
Ranked genuine free sources (no card/spend, verified terms Dec 2026):
1. Windscribe Free — choose USA, 10GB/mo email, no card. Personal use only, cannot embed/resell/share.
2. PrivadoVPN Free — US cities, 10GB/30d, no card, 1 connection.
3. Proton VPN Free — unlimited, 1 device, US in random pool (USA not guaranteed).
4. Hotspot Shield Basic — US only, 500MB/day, ads.
5. Cloudflare WARP — free unlimited but location = own country, NOT USA. Reject for US egress.
6. Tailscale Personal — free exit node only if owner controls a US device/server; none known. Mullvad add-on $5/mo paid.
7. Startup credits (apply, not guaranteed): Cloudflare Tier3 $10k bootstrapped (Workers, not VPN egress), AWS Activate Founders $1-5k (paid-tier AWS account), Google Start $2k (MVP/funding intent), Microsoft up to $5k. Credits expire, eligibility/incorporation checks; could fund a US VM temporarily if approved — application needs owner approval, no promise.
8. Oracle Always Free / Vultr Free Tier US VM — $0 running but card required + lottery/capacity. Blocked by no-card gate unless owner relaxes card-for-verification (no charge) — his decision.
Conclusion unchanged: genuine free US egress exists for owner personal use via free VPN apps (1-4); CleanSave-branded/public VPN or hosted private browser at $0 = blocked. Recommended: owner installs Windscribe/Privado, signs into FB himself in isolated profile, verify US IP before use.
