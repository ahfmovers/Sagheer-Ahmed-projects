# CleanSave batch1 track C — screenshots / layout / accessibility (2026-12-26)

Candidate: `../../worker-premium-v2-candidate.js`
sha256 `3834ed9c08c5f484d7250bb8ec1c269904539e0bb95b60db31829fce28466e6a` (verified before run, unchanged after).
REVIEW only — candidate not edited, nothing deployed.

## Method
`harness.mjs` imports the candidate worker read-only, serves it on 127.0.0.1 with a mock
`env.ASSETS` backed by `../../../public/` (clean URL → `.html`) and **no owner secrets**,
so every page is the public/anonymous view. Headless Chromium (Playwright
`chrome-headless-shell-1260`) via CDP, deviceScaleFactor 2, mobile emulation <700px.
Caveat: ASSETS content is the local `public/` copy, not a live fetch; external fonts/CDN
were not relied on (system font stack rendered). Home and `/youtube-video-downloader`
HTML are embedded in the worker itself; `/photo-tools` comes from ASSETS + worker injections.

Screenshots: `home-320/375/390/430/1280.png`, `home-390-full.png`,
`photo-tools-390/1280.png`, `youtube-downloader-390.png`. Raw numbers: `measurements.json`.

## Layout measurements

| Page | Width | h-overflow (scrollW−innerW) | Input (url) | Brand | Platform row | Bottom nav |
|---|---|---|---|---|---|---|
| / | 320 | 0 (320=320) | 95×54 | 154×35, 23px/800 | 292×114, chips 59–69×84 | fixed 320×55 |
| / | 375 | 0 | 150×54 | 154×35, 23px | 347×114, chips 76×84 | fixed 375×55 |
| / | 390 | 0 | 165×54 | 154×35, 23px | 362×114, chips 80×84 | fixed 390×55 |
| / | 430 | 0 | 205×54 | 154×35, 23px | 402×114, chips 90×84 | fixed 430×55 |
| / | 1280 | 0 | 226×54 | 164×35, 25px | 614×119, chips 143×89 | none (desktop) |
| /photo-tools | 390 | 0 | n/a (file 329×50) | **no logo** — "← CleanSave" text link 97×22 | n/a | fixed 390×55 |
| /photo-tools | 1280 | 0 | n/a | no logo | n/a | none |
| /youtube-video-downloader | 390 | 0 doc-level, **but 8 elements extend past right edge (to x=587)** | 228×54 | 154×35, 23px | **unstyled inline text, row 362×22, chips 123–161×22 overflowing** | fixed 390×55 |

- **Tools order (home, all widths): YouTube Downloader first** ✓, then TikTok, Facebook,
  Instagram, "All Free Tools". Same order on the YouTube page.
- **Admin pill absent on every public page/width** ✓ (no `.cs-admin`/`#cs-admin-tools`/".cs-dots",
  no "Admin Tools" text; env had no owner session).
- Bottom nav (mobile): fixed, 55px tall, 4 items 94×38 @390; CSS uses
  `padding:8px 8px calc(8px + env(safe-area-inset-bottom))`, body `padding-bottom:76px`,
  home viewport meta includes `viewport-fit=cover` ✓. `/photo-tools` viewport meta lacks
  `viewport-fit=cover`, so its safe-area padding may not engage on notched iPhones.
- Brand: SVG cloud + "Clean**Save**" wordmark, crisp and readable at 23px mobile / 25px desktop.
- Hero image: alt "Facebook, Instagram, TikTok and YouTube"; mobile 362×108 @390 placed
  *below* the download card (y≈892), desktop 556×301. Icons look soft/low-res at 1280.

## Visual inspection (home-390.png, also 320/1280, photo-tools-390, youtube-390)
Home @390 honestly looks premium: clean lavender gradient, big readable H1 with gradient
"Favourite", white platform card with 4 tidy icon tiles, gradient Start/Download buttons,
no overlap, no clipped text except the input placeholder ("Paste your video link h…" —
Paste + × buttons squeeze it; @320 only "Paste your vi" shows). Bottom nav is clean.
Weak points visible: two competing CTAs (Start Download scroll-anchor, then the real
Download), hero art pushed below the fold on mobile, desktop header nav labels wrap to
two lines with uneven magenta spacing and the download form sits below the fold @1280.
`/youtube-video-downloader` @390 is visibly broken (see P1-1). `/photo-tools` looks like
an older design generation: plain underlined magenta top links, emoji icons, no logo/header,
grey inset bottom-nav pill — functional but not matching the premium home.

## Accessibility
- Images: home/YT hero has descriptive alt ✓. No other `<img>` on checked pages.
- Form labels: home/YT URL input has `aria-label="Video link"` (no visible `<label>`) — acceptable.
  `/photo-tools`: **all 6 inputs (2 checkbox 13×13, 2 range, color, file) have no `<label>`,
  no `aria-label`, no `aria-labelledby`** ✗.
- Button/link names: 0 unnamed buttons, 0 unnamed links on all checked pages ✓
  (hamburger "☰" and clear "×" rely on glyph text as their name — weak but present).
- Heading order home: H1 → H2 Our Popular Tools → H3 tools → H4 footer columns ✓ no skips.
  Photo-tools: H1 → H2 FAQ → H2 More free tools ✓.
- Focus: home has **no `:focus` CSS of its own**; probe shows browser-default
  `outline: auto 1px` — present but thin/inconsistent. `/photo-tools` (via `premium.css`)
  has `outline:2px solid #ec4899; outline-offset:2px` on `:focus-visible` ✓ — home should match.
- Touch targets <44px: home @390 has **31** — Paste 69×22, clear × 21×24, hamburger 38×38,
  brand link 154×35, tool-card chevrons 24×30 (×5), bottom-nav items 94×38, footer links
  172×18 (×16). Photo-tools @390: 14 (incl. 13×13 checkboxes, top links 22px tall).
  YT page @390: 36 (adds the unstyled 22px-tall platform links + Start link).
- Contrast (computed from rendered colors, WCAG ratio): body 17.36, H1 16.26, lead 6.39,
  chip name 12.54, chip "Download" small 4.52 (11px — passes AA-normal barely), privacy
  small print 4.52 (13px), tool-card text 5.59, Paste button 4.89, pill 6.32,
  white on Download gradient #7c3aed→#db2777 = 5.70 → 4.60 (passes AA for large/bold text,
  marginal at the pink end). No contrast failures found on home. Photo-tools H1 is
  gradient-clipped text (transparent color) — ratio not computable this way; visually the
  blue→pink gradient on near-white is the weakest text on that page.
- Loading/error markup: home/YT have `#msg` with `role="alert"` (empty initially) ✓ and a
  `#cards` results container; **no spinner/loading element and no `aria-busy` anywhere in
  the candidate** — busy state is presumably button-text only, not announced.
  Photo-tools `#bgStatus` is a plain `<p class="small">` with no live region ✗.

## Defects
### P0
- None found in this track.

### P1
1. **`/youtube-video-downloader` mobile layout broken** (`youtube-downloader-390.png`):
   platform chips render as unstyled inline magenta text overflowing the right edge
   (TikTok/YouTube cut off, elements to x=587 on a 390 viewport), Start Download is a plain
   text link, and the download card/input extends past the right edge (Paste button clipped).
   Cause: `cs-design-a` + `cs-premium-v2` style blocks are injected only for `/`, but the
   chips/card markup is injected for the YT page too. Doc-level scrollWidth stays 390
   (overflow hidden), so this hides from naive overflow checks. Fix direction: inject the
   same design CSS for `/youtube-video-downloader` (and audit FB/IG/TikTok downloader
   pages, not covered here, for the same class of issue).
2. **Photo-tools form controls unlabeled** (6/6 inputs, incl. file + checkboxes) and status
   text not a live region — screen-reader users get no names/feedback on a flagship tool page.

### P2
3. Input placeholder truncated at every mobile width (95px field @320, 165px @390) because
   Paste + × live inside the field; shorten placeholder or move clear button.
4. 31 touch targets <44px on home @390 (Paste 22px tall is the worst primary-action offender;
   footer links 18px; chevrons 24×30; bottom-nav 38px tall).
5. Home has no custom `:focus-visible` style (1px default outline) while photo-tools/premium.css
   has a proper 2px pink ring — unify.
6. No loading indicator markup / `aria-busy` for the download flow; only `role="alert"` #msg.
7. `/photo-tools` design drift: no logo/header, underlined magenta links, emoji icons,
   different bottom-nav treatment, viewport meta missing `viewport-fit=cover`.
8. Desktop @1280: header nav wraps ("TikTok Downloader" two lines, uneven gaps), hero art
   soft/low-res, download form below the fold; mobile hero art below the card adds length
   without aiding the task. Two stacked CTAs (Start Download anchor + Download) on home.
9. Chip "Download" caption 11px at 4.52:1 and white-on-pink gradient end 4.60:1 — pass,
   but no headroom; don't lighten further.

## Verdict (this track)
Home premium v2 layout is solid at 320–430 and acceptable at 1280: zero horizontal
overflow, YouTube first in tools, admin pill correctly absent publicly, safe-area handled.
**Not deploy-clean until P1-1 is fixed** — the new YouTube downloader page (a headline
feature) renders broken on mobile. P1-2 is pre-existing ASSETS-page debt, fix opportunistically.
