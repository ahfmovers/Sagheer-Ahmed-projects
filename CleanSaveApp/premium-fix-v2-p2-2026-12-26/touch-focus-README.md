# CleanSave P2-A — touch-target + focus-visible audit (2026-12-26)

**REVIEW ONLY — nothing deployed, candidate file not edited.**
Base: `../../worker-premium-v2-candidate.js`
sha256 `a0272077bfceffc41a83da3e6376dd7bbcdc259e2f27a93ed23ae98f77cdd0ac` (verified before and after).
Patch proposal: [`patch.css.txt`](patch.css.txt). Raw data: `measurements.json` (before),
`measurements-patched.json` (patch injected), screenshots `*.png` / `patched-*.png`, rerun: `node harness.mjs`, `PATCH=1 node harness.mjs`.

## Method
Same local harness pattern as batch1 `screens/`: candidate imported read-only, served on
127.0.0.1 with mock `env.ASSETS` = `../../../public/`, **no owner secrets** (public/anonymous view),
headless Chromium via CDP, deviceScaleFactor 1, external cleansaveapp.com blocked.
Pages: `/`, `/youtube-video-downloader`, `/photo-tools` at **390x844** and **1280x900** (desktop).
Interactive = visible `a[href], button, input, select, textarea, summary, [role=button/link/tab],
[tabindex]:not(-1), label[for], [onclick]` (bounding box > 0, not display:none/visibility:hidden).
Fail = width < 44px **or** height < 44px (WCAG 2.5.8 / Apple HIG 44pt). Hidden/zero-size elements
excluded from counts (home 24 @390 / 21 @1280, photo-tools 18 @390 / 22 @1280 — e.g. mobile menu,
admin login, inactive tool tabs). Focus checked two ways: CSSOM scan of all inline + linked
stylesheets for `:focus` rules, and a real keyboard Tab probe (12 stops/page) recording
`matches(':focus-visible')` + computed outline.

## Counts before (and after injecting patch.css.txt verbatim)

| Page | Width | Visible interactive | <44px before | of which height<44 | width<44 | OK before | <44 after patch |
|---|---|---|---|---|---|---|
| home / | 390x844 | 48 | **31** | 31 | 7 | 17 | **0** |
| home / | 1280x900 | 51 | **22** | 20 | 3 | 29 | **0** |
| youtube-downloader /youtube-video-downloader | 390x844 | 48 | **31** | 31 | 7 | 17 | **0** |
| youtube-downloader /youtube-video-downloader | 1280x900 | 51 | **22** | 20 | 3 | 29 | **0** |
| photo-tools /photo-tools | 390x844 | 30 | **14** | 14 | 2 | 16 | **0** |
| photo-tools /photo-tools | 1280x900 | 26 | **11** | 11 | 2 | 15 | **0** |

Home and YouTube-downloader are identical in counts and offenders (same embedded template);
the batch1 YouTube-page layout breakage is gone in this candidate (chips 80x84 @390, no overflow).
Patch injection caused **no horizontal overflow** on any page/width (document scrollWidth stayed
390 / 1280). Screenshots are taken after the Tab probe, so they are scrolled/focus-ringed — use
them for target-size evidence, not as clean design shots.

## Focus-visible findings

- **Home + YouTube: ZERO `:focus` / `:focus-visible` rules** in any stylesheet (8-9 inline style
  blocks, no linked CSS). Keyboard users get only the browser-default `outline: auto 1px`
  (Tab probe: every stop `matches(':focus-visible')=true`, outline `auto 1px`).
- **Worst: the URL input has no visible focus at all.** `.input-wrap input{outline:0}` and no
  replacement — Tab probe @390: `input#url` outline `none 0px`, parent wrapper also `none`.
  A keyboard user tabbing into the main field sees nothing change.
- **Photo-tools is fine:** premium.css has
  `input:focus,select:focus,textarea:focus,button:focus-visible,a:focus-visible{outline:2px solid #ec4899;outline-offset:2px}`
  — Tab probe confirms `solid 2px rgb(236,72,153)`, offset 2px, on links/buttons/checkbox/range/swatches.
  Home/YT should match (patch unifies to 3px `#a21caf`; keeping photo-tools' 2px rule is also acceptable).
- After patch injection: all Tab stops on all 6 page/widths show `solid 3px rgb(162,28,175)`,
  and the URL input shows it on the `.input-wrap` wrapper via `:focus-within` (input itself `none`, by design).

## What already passes (examples)
Platform chips 80x84 @390, Start Download 206.5x48, URL input 165.1x54, Download 328x52,
all-tools links 175x50-54; photo-tools tabs 141-168x48, range/color/file inputs 48-50 tall,
colour swatches exactly 44x44. Paste button passes on desktop (76.8x44) but fails mobile (68.8x22).
Note: range inputs pass on box height (48px) though the thumb itself is smaller — not counted here.

## Patch summary (full CSS in patch.css.txt)
Block A (append as last `<style>` in home/YT HTML, after cs-new-theme — order matters vs `!important`):
focus-visible 3px `#a21caf` + `.input-wrap:focus-within` ring; `.menu-btn` 44x44 `!important`;
`a.logo` min-height 44; `.paste-btn` min-height 44 + padding 11px 16px `!important`;
`.clear` 44x44; mobile `.tool` grid column 24->44px + chevron 44x44; `.foot a` min-height 44 flex;
cookie-policy footer link inline-flex 44; `.cs-bottom-nav a` min-height 44 (bar 54->60px, inside
existing 76px body padding); desktop `.links a` min-width 44; preventive `.admin-login` 44.
Block B (append to premium.css): top + more-tools links inline-flex min 44; checkboxes 44x44
`accent-color:#a21caf` + wrapping-label min-height 44; bottom-nav same as A; focus unify.

### Visual costs / decisions needed
1. **Clear "x" 44 wide** shrinks the URL input 165.1 -> 142.2px @390 (measured patched); placeholder
   truncation worsens. Alternative: move clear outside the field. Do not shrink it back silently.
2. **Footer links 44 tall** grow each footer column ~26px/link (16 links); margin trimmed 9/7->2px.
3. **Checkbox glyph 44x44 looks oversized** (see patched-photo-tools-390.png). Softer option:
   24x24 box + label min-height 44 — the wrapping label is the real tap target for `#removeBg`
   (155x115 @390 already), but `#compareBg`'s label is only 168x19 today, so the label rule is
   needed either way; a strict element-size audit would still flag a 24px input (2 remaining).
4. No blanket `a,button{min-height:44px}` — targeted selectors only, so inline text links and
   cards are untouched.

## Every <44px element before (selector | text | size px)


### home / @390x844 — 31 of 48 visible interactive

| Selector | Text / href | W x H |
|---|---|---|
| `div.wrap.nav > button#menuBtn.menu-btn` | ☰ | 38 x 38 |
| `div.wrap.nav > a.logo.cs-logo-trigger` | Clean Save (#top) | 153.7 x 35 |
| `div.input-wrap > button#pasteBtn.paste-btn` | Paste | 68.8 x 22 |
| `div.input-wrap > button#clearBtn.clear` | × | 21.2 x 24 |
| `article#cs-yt-card.tool > a` | › (/youtube-video-downloader) | 24 x 30 |
| `article.tool > a` | › (/tiktok-video-downloader) | 24 x 30 |
| `article.tool > a` | › (/facebook-video-downloader) | 24 x 30 |
| `article.tool > a` | › (/instagram-reels-downloader) | 24 x 30 |
| `article.tool > a` | › (#all-tools) | 24 x 30 |
| `div.foot > a.logo.cs-logo-trigger` | Clean Save (#top) | 172 x 41 |
| `div.foot > a` | Home (#top) | 172 x 18 |
| `div.foot > a` | All Tools (#tools) | 172 x 18 |
| `div.foot > a` | Blog (/blog) | 172 x 18 |
| `div.foot > a` | Contact Us (/contact) | 172 x 18 |
| `div.foot > a` | FAQ (/faq) | 172 x 18 |
| `div.foot > a` | TikTok Downloader (/tiktok-video-downloader) | 172 x 18 |
| `div.foot > a` | Facebook Downloader (/facebook-video-downloader) | 172 x 18 |
| `div.foot > a` | Instagram Downloader (/instagram-reels-downloader) | 172 x 18 |
| `div.foot > a` | YouTube Downloader (/youtube-video-downloader) | 172 x 18 |
| `div.foot > a` | All Free Tools (#all-tools) | 172 x 18 |
| `div.foot > a` | Privacy Policy (/privacy) | 172 x 18 |
| `div.foot > a` | Terms of Service (/terms) | 172 x 18 |
| `div.foot > a` | DMCA (/dmca) | 172 x 18 |
| `div.foot > a` | Disclaimer (/terms) | 172 x 18 |
| `div.foot > a` | Contact CleanSave (/contact) | 172 x 18 |
| `div.foot > a` | Support (#top) | 172 x 18 |
| `a` | Cookie Policy (/cookie-policy) | 98.8 x 22 |
| `nav.cs-bottom-nav > a` | ⌂ Home (/) | 93.5 x 38 |
| `nav.cs-bottom-nav > a` | ▦ All Tools (/#tools) | 93.5 x 38 |
| `nav.cs-bottom-nav > a` | ▤ Blog (/blog) | 93.5 x 38 |
| `nav.cs-bottom-nav > a` | ◎ Contact (/contact) | 93.5 x 38 |

### home / @1280x900 — 22 of 51 visible interactive

| Selector | Text / href | W x H |
|---|---|---|
| `div.wrap.nav > a.logo.cs-logo-trigger` | Clean Save (#top) | 164.1 x 35 |
| `nav.links > a.active` | Home (#top) | 41.4 x 88 |
| `nav.links > a` | Blog (/blog) | 31.2 x 88 |
| `div.input-wrap > button#clearBtn.clear` | × | 21.2 x 24 |
| `div.foot > a.logo.cs-logo-trigger` | Clean Save (#top) | 284.7 x 39 |
| `div.foot > a` | Home (#top) | 189.8 x 19 |
| `div.foot > a` | All Tools (#tools) | 189.8 x 19 |
| `div.foot > a` | Blog (/blog) | 189.8 x 19 |
| `div.foot > a` | Contact Us (/contact) | 189.8 x 19 |
| `div.foot > a` | FAQ (/faq) | 189.8 x 19 |
| `div.foot > a` | TikTok Downloader (/tiktok-video-downloader) | 189.8 x 19 |
| `div.foot > a` | Facebook Downloader (/facebook-video-downloader) | 189.8 x 19 |
| `div.foot > a` | Instagram Downloader (/instagram-reels-downloader) | 189.8 x 19 |
| `div.foot > a` | YouTube Downloader (/youtube-video-downloader) | 189.8 x 19 |
| `div.foot > a` | All Free Tools (#all-tools) | 189.8 x 19 |
| `div.foot > a` | Privacy Policy (/privacy) | 189.8 x 19 |
| `div.foot > a` | Terms of Service (/terms) | 189.8 x 19 |
| `div.foot > a` | DMCA (/dmca) | 189.8 x 19 |
| `div.foot > a` | Disclaimer (/terms) | 189.8 x 19 |
| `div.foot > a` | Contact CleanSave (/contact) | 189.8 x 19 |
| `div.foot > a` | Support (#top) | 189.8 x 19 |
| `a` | Cookie Policy (/cookie-policy) | 98.8 x 22 |

### youtube-downloader /youtube-video-downloader @390x844 — 31 of 48 visible interactive

| Selector | Text / href | W x H |
|---|---|---|
| `div.wrap.nav > button#menuBtn.menu-btn` | ☰ | 38 x 38 |
| `div.wrap.nav > a.logo.cs-logo-trigger` | Clean Save (#top) | 153.7 x 35 |
| `div.input-wrap > button#pasteBtn.paste-btn` | Paste | 68.8 x 22 |
| `div.input-wrap > button#clearBtn.clear` | × | 21.2 x 24 |
| `article#cs-yt-card.tool > a` | › (/youtube-video-downloader) | 24 x 30 |
| `article.tool > a` | › (/tiktok-video-downloader) | 24 x 30 |
| `article.tool > a` | › (/facebook-video-downloader) | 24 x 30 |
| `article.tool > a` | › (/instagram-reels-downloader) | 24 x 30 |
| `article.tool > a` | › (#all-tools) | 24 x 30 |
| `div.foot > a.logo.cs-logo-trigger` | Clean Save (#top) | 172 x 41 |
| `div.foot > a` | Home (#top) | 172 x 18 |
| `div.foot > a` | All Tools (#tools) | 172 x 18 |
| `div.foot > a` | Blog (/blog) | 172 x 18 |
| `div.foot > a` | Contact Us (/contact) | 172 x 18 |
| `div.foot > a` | FAQ (/faq) | 172 x 18 |
| `div.foot > a` | TikTok Downloader (/tiktok-video-downloader) | 172 x 18 |
| `div.foot > a` | Facebook Downloader (/facebook-video-downloader) | 172 x 18 |
| `div.foot > a` | Instagram Downloader (/instagram-reels-downloader) | 172 x 18 |
| `div.foot > a` | YouTube Downloader (/youtube-video-downloader) | 172 x 18 |
| `div.foot > a` | All Free Tools (#all-tools) | 172 x 18 |
| `div.foot > a` | Privacy Policy (/privacy) | 172 x 18 |
| `div.foot > a` | Terms of Service (/terms) | 172 x 18 |
| `div.foot > a` | DMCA (/dmca) | 172 x 18 |
| `div.foot > a` | Disclaimer (/terms) | 172 x 18 |
| `div.foot > a` | Contact CleanSave (/contact) | 172 x 18 |
| `div.foot > a` | Support (#top) | 172 x 18 |
| `a` | Cookie Policy (/cookie-policy) | 98.8 x 22 |
| `nav.cs-bottom-nav > a` | ⌂ Home (/) | 93.5 x 38 |
| `nav.cs-bottom-nav > a` | ▦ All Tools (/#tools) | 93.5 x 38 |
| `nav.cs-bottom-nav > a` | ▤ Blog (/blog) | 93.5 x 38 |
| `nav.cs-bottom-nav > a` | ◎ Contact (/contact) | 93.5 x 38 |

### youtube-downloader /youtube-video-downloader @1280x900 — 22 of 51 visible interactive

| Selector | Text / href | W x H |
|---|---|---|
| `div.wrap.nav > a.logo.cs-logo-trigger` | Clean Save (#top) | 164.1 x 35 |
| `nav.links > a.active` | Home (#top) | 41.4 x 88 |
| `nav.links > a` | Blog (/blog) | 31.2 x 88 |
| `div.input-wrap > button#clearBtn.clear` | × | 21.2 x 24 |
| `div.foot > a.logo.cs-logo-trigger` | Clean Save (#top) | 284.7 x 39 |
| `div.foot > a` | Home (#top) | 189.8 x 19 |
| `div.foot > a` | All Tools (#tools) | 189.8 x 19 |
| `div.foot > a` | Blog (/blog) | 189.8 x 19 |
| `div.foot > a` | Contact Us (/contact) | 189.8 x 19 |
| `div.foot > a` | FAQ (/faq) | 189.8 x 19 |
| `div.foot > a` | TikTok Downloader (/tiktok-video-downloader) | 189.8 x 19 |
| `div.foot > a` | Facebook Downloader (/facebook-video-downloader) | 189.8 x 19 |
| `div.foot > a` | Instagram Downloader (/instagram-reels-downloader) | 189.8 x 19 |
| `div.foot > a` | YouTube Downloader (/youtube-video-downloader) | 189.8 x 19 |
| `div.foot > a` | All Free Tools (#all-tools) | 189.8 x 19 |
| `div.foot > a` | Privacy Policy (/privacy) | 189.8 x 19 |
| `div.foot > a` | Terms of Service (/terms) | 189.8 x 19 |
| `div.foot > a` | DMCA (/dmca) | 189.8 x 19 |
| `div.foot > a` | Disclaimer (/terms) | 189.8 x 19 |
| `div.foot > a` | Contact CleanSave (/contact) | 189.8 x 19 |
| `div.foot > a` | Support (#top) | 189.8 x 19 |
| `a` | Cookie Policy (/cookie-policy) | 98.8 x 22 |

### photo-tools /photo-tools @390x844 — 14 of 30 visible interactive

| Selector | Text / href | W x H |
|---|---|---|
| `div.wrap > a` | ← CleanSave (/) | 97.2 x 22 |
| `div.wrap > a` | 💧 Video Watermark (/video-watermark) | 154.6 x 22 |
| `div.row > input#removeBg[type=checkbox]` | on | 13 x 13 |
| `label.small > input#compareBg[type=checkbox]` | on | 13 x 13 |
| `p.small > a` | Video Downloader (/) | 120.9 x 19 |
| `p.small > a` | Video Watermark (/video-watermark) | 114.2 x 19 |
| `p.small > a` | Video Splitter (/video-splitter) | 294.2 x 41.4 |
| `p.small > a` | Video Converter (/video-converter) | 106.1 x 19 |
| `p.small > a` | Compressor (/video-compressor) | 80.1 x 19 |
| `p.small > a` | Thumbnail Extractor (/video-thumbnail-extractor) | 133.8 x 19 |
| `nav.cs-bottom-nav > a` | ⌂ Home (/) | 93.5 x 38 |
| `nav.cs-bottom-nav > a` | ▦ All Tools (/#tools) | 93.5 x 38 |
| `nav.cs-bottom-nav > a` | ▤ Blog (/blog) | 93.5 x 38 |
| `nav.cs-bottom-nav > a` | ◎ Contact (/contact) | 93.5 x 38 |

### photo-tools /photo-tools @1280x900 — 11 of 26 visible interactive

| Selector | Text / href | W x H |
|---|---|---|
| `div.wrap > a` | ← CleanSave (/) | 97.2 x 22 |
| `div.wrap > a` | 💧 Video Watermark (/video-watermark) | 154.6 x 22 |
| `div.wrap > a` | ✂️ Video Splitter (/video-splitter) | 124.7 x 22 |
| `div.row > input#removeBg[type=checkbox]` | on | 13 x 13 |
| `label.small > input#compareBg[type=checkbox]` | on | 13 x 13 |
| `p.small > a` | Video Downloader (/) | 120.9 x 19 |
| `p.small > a` | Video Watermark (/video-watermark) | 114.2 x 19 |
| `p.small > a` | Video Splitter (/video-splitter) | 87.9 x 19 |
| `p.small > a` | Video Converter (/video-converter) | 106.1 x 19 |
| `p.small > a` | Compressor (/video-compressor) | 80.1 x 19 |
| `p.small > a` | Thumbnail Extractor (/video-thumbnail-extractor) | 133.8 x 19 |
