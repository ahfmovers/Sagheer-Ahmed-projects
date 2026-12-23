# CleanSaveApp Security, Reliability and Release Checklist — 23 Dec 2026

Refs #3. Docs/evidence only. No deploy, no automation activation, no secrets.
Stacked on PR #4 branch (`cleansave-issue1-baseline`); review/merge after #4.

## Recommendation
**CONDITIONAL GO** for deploy of exact prelaunch package; **NO-GO until**
(1) production secrets verified 32+ chars in Cloudflare dashboard,
(2) explicit owner deploy approval. All items $0 unless stated.

## Checks rerun today (23 Dec 2026)
- Secret-pattern scan over REVIEW source: no real credentials found
  (test fixtures/dummy only, consistent with package secret scan).
- `wrangler.toml`: worker `cleansave-downloader`, ASSETS binding live;
  `LAB_SESSION_KV` and 3 rate-limit bindings commented out
  (code-complete, activation needs owner approval).
- Live read-only: home 200, `/lab` unauthenticated 403.
- Full test suite rerun for PR #4 today: **33/33 files pass, 0 fail**.

## Prioritized findings (status in REVIEW source)
1. Admin session idle 24h / absolute 7d; weak secret caps 12h; one fresh
   login after deploy. DONE in source.
2. Centralized revocation + rate limiting KV code-complete, auth
   fail-closed on KV error. Binding PENDING owner approval.
3. WAF/MFA exact Free-plan rule + Access steps prepared in package
   `config/cloudflare-waf-mfa-plan.md`. Activation PENDING.
4. 720p convert token 300s variant-bound max 8 uses; still UX-level,
   hard enforcement needs paid server transcode. Owner decision.
5. Real IG/TikTok/FB downloads PASS in prelaunch evidence; DASH mux,
   500MB cut, concurrency 3/IP, cancellation, recovery tested.
6. CSP public script-src hash-pinned; style-src unsafe-inline remains.
   Admin/public origin isolation planned, not activated.
7. Automation 5 workflows dry-run validated, send refused, schedules OFF.
8. No npm runtime deps; FFmpeg core SHA-256 pinned/verified.

## Release checklist (owner approval each, all $0)
- [ ] Verify `LAB_SESSION_SECRET` + `CS_DOWNLOAD_SIGNING_SECRET` 32+ chars
      in dashboard only (never paste values).
- [ ] Approve deploy of exact prelaunch ZIP (rollback plan in package).
- [ ] Create + bind KV `cleansave-session-revocation`.
- [ ] Enable free WAF login rule.
- [ ] Cloudflare Access MFA on admin/login paths.
- [ ] Uncomment 3 rate-limit bindings after namespace check.
- [ ] `workers_dev=false` after dependency confirmation.
- [ ] Later separate: AdSense ID/ads.txt/CMP, automation scheduling,
      hard-720p paid transcode decision.

## Honest limits
Production authenticated admin, real-device mobile, production Lighthouse,
at-scale downloads not tested. Per-isolate limits until KV activated.
