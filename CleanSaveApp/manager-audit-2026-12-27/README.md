# CleanSave manager audit evidence — 27 Dec 2026

Live URL: https://cleansaveapp.com
Audited deployment: `8607e7a3449245ffb369581e0c06f8f0` (27 Dec 2026 10:07 Dubai), candidate worker sha256 `eec3fcb56b5255f31e96fee8fe1a0c3c4db8ae36b159bc7bc89a8795e34be0e6`, complete sanitized source in `../production-source-2026-12-27/` (8 chunks, reconstruction hash verified, secret scan 0 hits).

## Version note (important)
At audit start Cloudflare read-only showed deployment `8607e7a3…` at 100%. During the audit (10:49 Dubai) a newer deployment `9afc3672-f00f-492e-8700-58aff690296b` appeared at 100% from parallel work (live script sha256 `6b52278c…75f2`). Content checks after that are against the newer version; expanded content, final logo and recovery were all present. Please confirm which version should be treated as current production source — the packaged source is the `8607e7a3…` / `eec3fcb5…` version. No redeploy was made by this audit.

## Evidence in this folder
- `live-logo-seo-csp-recovery.md` — live verification, logo byte-identity + rendered sizes, CSP, SEO canonicals, recovery imports, Meta API blocker.
- `headers.txt`, `live-checks.json`, `logo-render-measurements.json`, `recovery-fixture-test.json`
- `e2e-downloads.md`, `e2e-results.json`, `run-batch-b.py` — fresh eligible downloads with ffprobe metadata and reproducible commands.
- `screenshots-b64/` — desktop 1280 + mobile 390 screenshots (base64 text; live HTML rendered locally in headless Chromium because direct Chromium egress is blocked here — labelled honestly in filenames). Real iPhone Safari was unavailable/blocked in this environment and was not tested.

## Results summary
- Sitemap 29 URLs, 29/29 pages 200, self-canonical 29/29, unique titles 29/29, /lab 403, ads OFF (no ad loader/publisher ID), no public Admin/Logout.
- Final logo live byte-identical to approved file (30,896 B, 640×414); favicon/apple-touch/OG verified identical to approved assets.
- CSP script-src hash-pinned, no unsafe-inline scripts; `style-src-attr 'unsafe-inline'` remains.
- Recovery original-file + export-ZIP local imports fixture-tested pass; Meta connect disabled pending owner Meta app approval (documented, no bypass).
- E2E eligible: Facebook 3/3, TikTok 3/3, Instagram 2/3 first run (third passed resolve on retry), YouTube 1/3 (Shorts full muxed pass; watch/shortlink intermittent upstream bot-check/source 403 with clear errors).

## Findings / blockers (no fix deployed)
1. 6 `/guides/*` pages have no logo img refs (23/29 pages have it).
2. `/icon-192.png` and `/icon-512.png` serve 180×180 bytes while manifest declares 192/512.
3. `style-src-attr 'unsafe-inline'` remains in CSP.
4. YouTube intermittent bot-check remains an upstream limitation.
5. Real iPhone Safari check still needed (owner device).
6. Meta API connect blocked on owner Meta app + review.
No REVIEW fix candidate was built on the `eec3fcb5…` base because live was superseded mid-audit by `9afc3672…`; fixing the old base would be wrong. Confirm current source and these can be patched as a review candidate with exact diff/hash. No deploy/merge/ads/DNS/automation/spend was made by this audit.
