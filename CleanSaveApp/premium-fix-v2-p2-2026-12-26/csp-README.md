# CleanSave P2-B — CSP `unsafe-inline` audit (REVIEW ONLY, no deploy)

Date: 2026-12-26. Base: `../../worker-premium-v2-candidate.js`
(sha256 `a0272077bfceffc41a83da3e6376dd7bbcdc259e2f27a93ed23ae98f77cdd0ac`, 1,593 lines / 284,058 B — **not edited**, sha re-verified after testing).
Supporting evidence only: `../../../public/` (the ASSETS source the candidate proxies; live ASSETS may differ — see Blockers).
No live site, no secrets touched. Local headless prototype: `test-csp.mjs`, raw output `test-run.txt` / `test-results.json`.

## Verdict (short)

- `script-src 'unsafe-inline'` **can be removed everywhere** without refactoring pages, by computing
  SHA-256 hashes of the final inline `<script>` blocks in the worker at response time (cache-safe,
  unlike a nonce). No `on*=` attributes exist, so add `script-src-attr 'none'`.
- `style-src 'unsafe-inline'` **can be split**: `style-src-elem 'self' 'sha256-…'` (hashes of final
  `<style>` blocks) + `style-src-attr 'unsafe-inline'`. The attr half **must stay** for now —
  `style="…"` attributes are everywhere (see inventory) and in JS `innerHTML` templates.
- Two real regressions to decide/fix first (both proven headless, §Test):
  1. `paste.js` injects a `<style>` element at runtime → blocked under hash-only `style-src-elem`
     (affects `/video-splitter` publicly, `/lab` privately). Fix: move its CSS into `/premium.css`
     (preferred) or add its exact-text hash `'sha256-Zt6baCHRYmic4BMaWP/ZsrFnXpHilsvvgTlcfxx6cNg='`
     on those routes (brittle — breaks silently when paste.js changes).
  2. Home bookmarklet (`#bmLink`, `href` set to a `javascript:` URL in the inline script) can no
     longer be **clicked on CleanSave itself** (`script-src-elem` blocks `javascript:` navigation;
     hashes/nonces never allow it). Drag-to-bookmarks-bar then clicking on Facebook is governed by
     Facebook's page, not this CSP, so the intended flow still works. Copy already says "drag".
     Keeping click-on-own-page would require keeping `script-src 'unsafe-inline'` on `/` +
     `/youtube-video-downloader` — not recommended.
- Also safely removable today: `frame-src https://www.tiktok.com https://www.instagram.com https://www.facebook.com`
  → `'none'` (zero `<iframe>` in candidate + public; those hosts are only fetched server-side),
  and `connect-src https://api.ipify.org https://ipapi.co` (zero references in candidate + public).
- Must keep: `'wasm-unsafe-eval'` + `worker-src 'self' blob:` + `script-src blob:` on FFmpeg/photo
  routes; `https://cdn.jsdelivr.net` (script+connect) and `https://staticimgly.com` (connect)
  **only on `/photo-tools`** (imgly background-removal), not on every tool page and not on home.

## Before — exact CSP strings (only two in the candidate)

Default — `SEC` object, line 28; applied by `secure()` (lines 48–53) to every response, and kept
whenever `secure(r)` is called without `url` or the path doesn't match the tool regex:

```
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src 'self' https://api.ipify.org https://ipapi.co; frame-src https://www.tiktok.com https://www.instagram.com https://www.facebook.com; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
```

Tool — line 51, replaces the above only if `url` was passed **and** path matches
`^/(index\.html)?$`, `/\/(video-splitter|video-trimmer|video-compressor|video-to-mp3|video-to-gif|video-thumbnail-extractor|video-merger|video-converter|video-watermark|photo-tools)(\.html)?$/`
(note: no `^` anchor on this alternative), or `/^\/(ffmpeg|ffmpeg-util|ffmpeg-core)\//`:

```
default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src 'self' blob: https://cdn.jsdelivr.net https://staticimgly.com; worker-src 'self' blob:; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

No `<meta http-equiv="Content-Security-Policy">` anywhere in candidate or public. No `report-uri`/`report-to`.

### Route → policy today (verified by importing candidate locally, mock ASSETS=public)

| Routes | Policy | Notes |
|---|---|---|
| `/`, `/index.html` | tool | home inline script dynamically `import('/ffmpeg/index.js')` — needs wasm/worker |
| `/youtube-video-downloader` | **default** ⚠ | serves same home HTML incl. FFmpeg import + bookmarklet, but gets **no** `'wasm-unsafe-eval'`/`worker-src blob:`/`connect-src blob:` — in-browser convert on that page is likely already CSP-broken; unify with home |
| 9 tool pages (`video-*`, `photo-tools`) | tool | jsdelivr/staticimgly granted to all 9, only photo-tools uses them |
| `/facebook-…`, `/instagram-…`, `/tiktok-…` downloaders, `/about /contact /privacy /terms` | default | ASSETS HTML + worker-injected `<style>` blocks (6 style elements total on downloader pages) |
| `/blog /faq /dmca /cookie-policy` (l.1412), `/guides/*` (l.1423), `/offline` (l.1418) | default | embedded HTML strings, returned via `secure()` **without** `url`; inline `<style>` only, no script |
| `/owner-login`, `/lab*` (auth), 403 page (l.864) | default | lab/login excluded from the HTML-transform branch (l.1443) — a hash patch must cover them separately or they break |
| `/ffmpeg/*`, `/ffmpeg-util/*`, `/ffmpeg-core/*` JS/WASM | tool | correct: worker-script response CSP governs the FFmpeg worker (`importScripts` core + WASM compile) |
| `/tools.js`, `/paste.js`, `/premium.css`, `/sw.js`, manifest, `/api/*` JSON, redirects, 404 | default | CSP on non-HTML is mostly inert; `/sw.js` response CSP governs the service worker (default is fine) |
| Admin variant of any public page | same as page | admin `<style>`+`<script>` fragment injected l.1544–1550, `cache-control: no-store` |

## Inventory — inline script / style / handlers / style attributes

Candidate file itself (raw): 3 `<script>` (home `application/ld+json`, home inline exec ~15.4 KB,
admin inline exec ~4.8 KB), 22 `<style>` occurrences (embedded pages ×11, home ×2, injected
fragments: `cs-functional-fixes`, `cs-new-theme` ×2 branches, `cs-logo-css`, `cs-premium-v2`,
`cs-premium-v2-assets`, `cs-design-a`, `cs-dl-mobile-fix`, admin ×1), 11 `style="` in source
(more after transforms), **0 `on*=` attributes** (`.onclick=` property assignments only),
1 `javascript:` (bookmarklet string), 0 `eval`/`new Function`/string timers, 0 `<iframe>`.
Home script is mutated per-request: `__CS_LOGIN_PATH__` → `loginPath(env)` (l.1445), so its hash
differs from the source literal and per env — **hashes must be computed on final HTML, never hardcoded**
(the login path is already in the served HTML, so the hash adds no new exposure).

Final served pages (candidate + mock ASSETS=public, public view, no admin):

| Page | exec inline script | `<style>` | `style="` | `on*=` |
|---|---|---|---|---|
| `/`, `/index.html` | 1 (+1 ld+json) | 8 | 32 | 0 |
| `/youtube-video-downloader` | 1 (+1 ld+json) | 9 | 32 | 0 |
| FB/IG/TT downloaders | 0 (ld+json only) | 6 | 0 | 0 |
| `/video-splitter` | 1 module (+`/paste.js`) | 5 | 17 | 0 |
| `/video-watermark` | 1 module | 5 | 8 | 0 |
| `/photo-tools` | 1 | 5 | 15 | 0 |
| other 6 `video-*` tools | 0 (`/tools.js` module) | 5 | 2 | 0 |
| `/about /privacy /terms` | 0 | 5 | 0 | 0 |
| `/contact` | 0 | 5 | 1 | 0 |
| `/blog /faq /dmca /cookie-policy /guides/* /offline` | 0 | 1 | 0 | 0 |
| `/owner-login` (ASSETS) | 1 | 1 | 4 | 0 |
| `/lab.html` (ASSETS, auth) | 2 (+`/paste.js`) | 1 | 19 attrs (+16 in JS templates) | 0 |
| admin fragment (any public page, auth) | +1 | +1 | +1 | 0 |

Dynamic DOM that CSP sees: `paste.js:12` creates `<style>` (above); `tools.js` `innerHTML`
templates contain `style="` ×2 (covered by `style-src-attr`); widespread `el.style.x =`
(CSSOM — not blocked by CSP, proven in probe); `innerHTML` without handlers everywhere.
External subresources in pages: only same-origin (`/premium.css`, `/tools.js`, `/paste.js`,
icons/manifest) + `data:` logo/hero/favicon images injected by worker. No webfonts
(`Inter` is a font-family name only, system fallback), no external `<script src>`/`<link>` stylesheet.

### FFmpeg / CDN needs (why each token stays)

- FFmpeg (`tools.js`, splitter, watermark, home): imports `/ffmpeg/index.js` + `/ffmpeg-util/index.js`
  (same-origin), worker `new Worker('/ffmpeg/worker.js')`, core+WASM same-origin via
  `/ffmpeg-core/ffmpeg-core.{js,wasm}` proxy (candidate l.1041–1047, upstream jsdelivr is
  server-side only). Needs `'wasm-unsafe-eval'` (WASM compile — probe: without it
  `WebAssembly.compile` → `CompileError`, violation `script-src blocked=wasm-eval`),
  `worker-src 'self'` (blob: kept for core/imgly worker variants), `connect-src 'self' blob:`,
  `media-src/img-src blob:` for result previews. `script-src blob:` kept on tool routes
  (imgly/ORT blob chunks; FFmpeg itself doesn't need it — could drop from pure-FFmpeg routes
  after a real conversion test, see Blockers). `https://cdn.jsdelivr.net` in script-src is
  **not** needed for FFmpeg (core is proxied); the unpkg `CORE_URL` fallback in
  `public/ffmpeg/const.js` is never used because every caller passes `coreURL` — and is
  already blocked by today's CSP, so removing jsdelivr from FFmpeg routes changes nothing.
- Photo AI (`photo-tools.html:191`): `import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm')`,
  model/assets from `staticimgly.com`, ONNX Runtime WASM + blob workers. Needs jsdelivr
  script+connect, staticimgly connect, `'wasm-unsafe-eval'`, `worker-src blob:`, `connect-src blob:`.
  No `'unsafe-eval'` anywhere today and tools work, so none is proposed.
- Result thumbnails/previews: remote `https:` images + `blob:` media → keep
  `img-src 'self' https: data: blob:`, `media-src 'self' blob:` as-is.

## After — proposed CSP (hashes computed per-response on final HTML; shown as `…`)

Default pages (downloaders, static, blog/guides/offline, login/lab, non-HTML):

```
default-src 'self'; script-src 'self' 'sha256-…'(×exec-inline); script-src-attr 'none'; style-src 'self'; style-src-elem 'self' 'sha256-…'(×style); style-src-attr 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src 'self'; frame-src 'none'; media-src 'self' blob:; font-src 'self' data:; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
```

FFmpeg routes (`/`, `/index.html`, `/youtube-video-downloader`, 8 `video-*` tools, `/ffmpeg*/`):

```
…same, except: script-src 'self' 'wasm-unsafe-eval' blob: 'sha256-…'; connect-src 'self' blob:; worker-src 'self' blob:
```

Photo route (`/photo-tools` only): FFmpeg variant plus
`script-src … https://cdn.jsdelivr.net` and
`connect-src 'self' blob: https://cdn.jsdelivr.net https://staticimgly.com`.

Example only (do not hardcode — recompute at runtime): home today = 1 script hash
`'sha256-xCey9r1NOMdtL4rWJ/ZDMmKJ5DMeKuQplHyCa5JWgTQ='` + 8 style hashes (~560 chars of header);
photo-tools = 1 + 5; blog = 0 + 1; owner-login = 1 + 1. Admin variant automatically gets
+1/+1 when hashes are computed after admin injection.

Why hash, not nonce: HTML is publicly cacheable (`max-age=300, s-maxage=3600, stale-while-revalidate`,
l.1551) and `/` is precached by the service worker — a per-response nonce risks body/header
mismatch from CDN/SW cache serving (all inline code blocked). Hashes are deterministic for a
given body, so cached pairs stay valid. Nonce would also require regex-rewriting every
`<script>/<style>` tag in ASSETS HTML; hashing requires no body mutation.

Legacy-browser option B: browsers without `style-src-elem/-attr` (pre-2022 Safari/Chrome)
fall back to `style-src`, so clean `style-src 'self'` would unstyle them. If old-browser
support matters, use `style-src 'self' 'unsafe-inline' 'sha256-…'` as the fallback line —
modern browsers use the `-elem`/`-attr` directives and ignore it, but the literal
`'unsafe-inline'` remains in the header (scanner noise, no modern-browser weakening).
Script side needs no fallback: hashes in `script-src` are CSP2-era.

Remaining `unsafe-inline`: only `style-src-attr` (style attributes). Removing that is a
separate refactor: ~32 attrs on home, 15–17 on photo/splitter, 19+16 lab, injected chips/brand
markup (l.1448–1500), `tools.js` templates. Low XSS value vs script, do last.

## Patch snippet (REVIEW ONLY — not applied to candidate)

```js
// 1) Tighten SEC default (non-HTML / fallback): drop both 'unsafe-inline',
//    frame-src hosts, ipify/ipapi. (String per "After — default", hashes empty.)
// 2) Add helpers; call on EVERY text/html 200 response with final body:
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
async function hashInline(html) {
  const enc = new TextEncoder(), js = [], css = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/.test(m[1]) || /type\s*=\s*"(application\/ld\+json|application\/json)"/.test(m[1])) continue;
    js.push(`'sha256-${b64(await crypto.subtle.digest('SHA-256', enc.encode(m[2])))}'`);
  }
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi))
    css.push(`'sha256-${b64(await crypto.subtle.digest('SHA-256', enc.encode(m[1])))}'`);
  return { js: [...new Set(js)], css: [...new Set(css)] };
}
function cspFor(pathname, { js, css }) { /* route classes + template from "After" above */ }
async function withHashCSP(res, url) {           // embedded pages, lab/login, ASSETS html
  if (!(res.headers.get('content-type') || '').includes('text/html') || res.status !== 200) return res;
  const html = await res.text(), h = new Headers(res.headers);
  h.set('content-security-policy', cspFor(url.pathname, await hashInline(html)));
  h.delete('content-length'); h.delete('etag');
  return new Response(html, { status: res.status, headers: h });
}
// 3) Integration points (all must be covered or that route breaks):
//    - ASSETS branch: after transforms, before `return new Response(html,…)` (l.1554):
//        h.set('content-security-policy', cspFor(url.pathname, await hashInline(html)));
//    - ASSETS html NOT transformed (lab/login/owner-*, l.1443 exclusion): route through withHashCSP().
//    - Embedded returns l.1414 (blog/faq/dmca/cookie), l.1418 (offline), l.1423 (guides): wrap withHashCSP(…, url).
//    - HEAD requests: no body to hash; keep tight default (CSP on HEAD is inert) — do not 500.
// 4) paste.js: move its CSS string into public/premium.css, delete createElement('style')
//    (ASSETS change, separate approval) — or interim: keep old style-src on /video-splitter + /lab only.
// 5) Rollout: ship as Content-Security-Policy-Report-Only first WITH a collector
//    (none exists today; a report endpoint is new surface — rate-limit it), or enforce
//    route-by-route: static/blog → downloaders → tools/photo → home/YT → lab/login last.
```

Regex-extraction caveat: hash must match the browser's exact raw text of the element.
`<script>/<style>` are raw-text elements, so source text = hashed text, unless a block
contains a literal `</script>`/`</style>` in a string (none found; such markup is already
broken HTML) or HTML entities (not decoded in raw text — hashing source is correct).

## Test (local headless, proposal applied in harness only)

`node test-csp.mjs` — candidate imported read-only, mock ASSETS=`public/`, CSP header rewritten
in harness to the proposed policy, headless Chromium (Playwright shell) via CDP, external
hosts blocked, `securitypolicyviolation` + console collected. 15 routes + interactions + 5 probes.

- **Pass, zero violations:** `/`, `/youtube-video-downloader`, `/facebook-video-downloader`,
  `/video-trimmer` (tools.js ran, fields populated), `/video-watermark`, `/photo-tools`
  (page load only — imgly import not clicked, network blocked), `/blog`, `/cookie-policy`,
  `/guides/tiktok-downloader`, `/offline`, `/about`, `/contact`, `/owner-login`, `/lab` (403).
  Home: styles applied (8 sheets, chip dot `rgb(24,119,242)` from style attr), menu click
  toggles `mobile-menu open` (inline script ran under hash).
- **Fail (expected, §Verdict):** `/video-splitter` 1 violation `style-src-elem blocked=inline`
  (paste.js dynamic style; paste button `position:static` instead of `absolute`);
  bookmarklet click on home → `script-src-elem blocked=inline`, no execution.
- Probes prove mechanism semantics: hashed inline script/style run/apply; unhashed blocked;
  dynamic `<style>` blocked unless its exact-text hash is listed (`dynhash` probe passes);
  `style="` attr, `innerHTML` style attr, and `el.style.x=` all still work under
  `style-src-attr 'unsafe-inline'`; `onclick=` blocked by `script-src-attr 'none'`;
  `javascript:` href blocked; WASM compile OK only with `'wasm-unsafe-eval'`;
  blob worker OK with `worker-src 'self' blob:`.
- Not tested: real FFmpeg conversion / imgly removal under proposed CSP (needs CDN + WASM
  download; current CSP already proves the token set, proposal only narrows jsdelivr/staticimgly
  to photo-tools and drops `script-src` jsdelivr from FFmpeg routes), authenticated lab/admin
  pages (no secrets used; admin/lab hashes are computed from final HTML by design),
  Safari/Firefox (Chromium only), `upgrade-insecure-requests` (harness is http://127.0.0.1).

## Risks / blockers

1. **ASSETS ≠ public/**: audit of non-home pages rests on `public/` matching deployed ASSETS.
   If live ASSETS HTML has extra inline handlers/scripts (e.g. analytics), hash computation
   still covers inline blocks automatically, but `on*=`/`javascript:`/external hosts would
   break. Verify against live HTML (or the exact deploy bundle) before enforcing.
2. **paste.js dynamic style** (above) — fix or interim exception required for splitter/lab.
3. **Bookmarklet click-on-own-page** regression — owner/manager decision (recommend accept).
4. **Coverage completeness**: any HTML path missed by `withHashCSP` (embedded, lab, login,
   error pages with inline style) loses its inline style/script the moment SEC loses
   `unsafe-inline`. The 403 page (l.864) has neither — safe. Enumerate in patch review.
5. **Old browsers** without `-elem/-attr`: option B fallback line, or accept unstyled legacy.
6. **Header size / CPU**: ~10 hashes ≈ 0.6 KB header, SHA-256 over ≤~70 KB HTML per response —
   negligible, but HTML responses can no longer stream (already fully buffered at l.1444).
7. **Cache**: hashes are body-deterministic (safe), but admin-variant HTML shares URLs with
   public HTML and relies on `no-store` (existing behaviour, no `Vary: Cookie`) — unchanged
   by this proposal; do not add nonce later without fixing cache variance.
8. `script-src blob:` on pure-FFmpeg routes and `img-src https:` are retained breadth;
   narrowing them needs a real conversion/thumbnail test, not just page load.
9. No CSP reporting exists — violations in production would be silent without a collector.

## Files

- `README.md` (this file), `test-csp.mjs` (harness), `test-run.txt`, `test-results.json`.
- Candidate untouched (sha above). Nothing deployed, no live requests.
