# CleanSave final logo restore — REVIEW ONLY (2026-12-26)

Owner: final logo kahin nazar nahi aa raha. Root cause found: the premium-v2
asset block replaced the owner logo `<img class="cs-logo-img">` with a small
35px SVG cloud + text brand (`cs-v2-brand`), in header and footer.

## Candidate
- Base: recovery candidate `6fda84d55865e88920e0fb3bed60edd5f24ee2046b5349508a7fafc93d32c960`
- Candidate: `worker-logo-final-candidate.js` (431,713 bytes)
  SHA-256 `0b859a0c0b5819bee5277bb2b93d19d4ac52774b385f26128501f10e95f598de`
- Patch: `patch-logo-final.py` (reproducible from recovery candidate)
- NOT deployed. No merge/ads/DNS/spend. Ads OFF, hidden slots preserved.
- Deploy only after manager + owner approve screenshot + exact hash.

## Changes
- Owner final logo image (purple-pink cloud, platform icons, CleanSave,
  Download • Save • Enjoy) cropped tight (1125x727 from 1242x828), optimized
  WebP 640x414, 30,896 bytes, SHA-256
  `50dff15a68a9ea10f8deff059afcd338b90c2a3156da112bd13c0033aaf1b76b`,
  served at `/cs-final-logo.webp` (embedded, cache immutable).
- Header logo prominent: 90px high desktop (139px wide), 74px at 390px
  (114px wide), 58px at 320px. Nav min-height raised (102/86/70px).
- Footer logo: 122px desktop, 104px mobile.
- Pages without a logo placeholder get a white brand bar (top) + footer logo;
  embedded pages (blog/faq/about/etc.) also get brand bar + footer logo.
- Small SVG brand replacement removed (`cs-v2-brand` gone).
- Favicon/apple-touch/icon-192/512/maskable: final logo icon PNG 180x180,
  26,655 bytes, SHA-256
  `1479d2da9527b605dd3518687600bcf4b17966841323c7b05f3b69a76ead2b99`.
  Link tags versioned `?v=final-logo-20261226`.
- OG image: final logo on white 1200x630 JPEG, 63,699 bytes, SHA-256
  `49725222731546950ceae6c6e4b5413b450a65bce8862a47383f68e483fcd489`,
  served `/og-image.jpg` (old `/og-image.png` also serves it); meta updated.

## Tests — ALL PASS (81 PASS, `test-logo-final.mjs`, `test-run.txt`)
- Routes 9/9 200 (home, YT/FB/IG/TT downloaders, photo-tools, blog, faq,
  splitter): final logo present, no small SVG brand, CSP inline script/style
  hashes present, ads OFF (no loader), favicon final-logo version.
- Home header+footer final logo imgs; OG jpg referenced.
- `/lab` 403 unauthenticated.
- Asset byte identity: `/cs-final-logo.webp`, `/favicon.ico`,
  `/apple-touch-icon.png`, `/og-image.jpg` identical to optimized assets.
- Download spot: TikTok vt resolve 200 (1 variant), YouTube jNQXAC9IVRw
  resolve 200 (3 variants).
- Headless Chromium: 320/390/1280 no horizontal overflow, header logo loaded
  (natural 640w), 0 CSP violations. Admin pill present at 390/320 with NO
  overlap with logo (390: logo right 180.4, pill x 243.2; 320: logo right
  155.7, pill x 173.2).
- Secret scan clean (Google/AWS/GitHub/Stripe/private-key/Slack patterns).
- Screenshots: `screens/header-390.png`, `screens/header-desktop.png`,
  `screens/home-390.png`, `screens/home-desktop.png`,
  `screens/footer-390.png`, `screens/admin-header-390.png`.

## Honest limits
- Local public/ assets differ from live ASSETS (known parity issue); deploy
  must be content-only keep-assets, then live screenshot verify.
- Real iPhone Safari not tested (headless Chromium only).
- Candidate 432KB exceeds GitHub connector push arg limit; hash recorded,
  evidence + screenshots (base64) committed instead.
