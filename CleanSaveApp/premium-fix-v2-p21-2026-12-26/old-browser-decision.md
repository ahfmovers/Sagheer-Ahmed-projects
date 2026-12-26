# CleanSave P2.1 — old-browser CSP decision (REVIEW ONLY, no deploy)

Date: 2026-12-26. Candidate examined: `../p2-2026-12-26/worker-p2-candidate.js`
(sha256 `3ddb594feafc18bc55cdb1e57963435ae060611f3f0d81401d6bfc3f508fb2be`);
P2.1 candidate `worker-p21-candidate.js` does not change the CSP at all.

**Honesty note: nothing in this document was tested on an old browser or on
Safari.** Local proof so far is headless Chromium only (P2 + P2.1 harnesses).
Everything below about older engines is reasoning from the exact directives
the candidate emits plus the cited compatibility sources. A real-device check
(one iPhone Safari + one older Firefox/Chrome if available) is part of the
recommendation, not a completed step.

## Exact directives in the candidate (cspFor, lines 70–79; SEC fallback line 28)

```
default-src 'self';
script-src 'self' ['wasm-unsafe-eval' blob:] [https://cdn.jsdelivr.net on /photo-tools] 'sha256-…' (per inline script);
script-src-attr 'none';
style-src 'self';
style-src-elem 'self' 'sha256-…' (per inline <style>);
style-src-attr 'unsafe-inline';
img-src 'self' https: data: blob:; connect-src 'self' [blob:] [jsdelivr+staticimgly on /photo-tools];
frame-src 'none'; media-src 'self' blob:; font-src 'self' data:; manifest-src 'self';
worker-src 'self' [blob:]; object-src 'none'; base-uri 'self'; form-action 'self';
frame-ancestors 'none'; [upgrade-insecure-requests on default class]
```

Two facts drive everything:

1. **Script hashes live in `script-src` itself** (there is no
   `script-src-elem`). Hash sources are CSP Level 2 era, so any browser that
   understands hashes at all applies them to inline `<script>` without needing
   the CSP3 `-elem`/`-attr` split. `script-src-attr 'none'` being ignored by an
   old browser is harmless: handlers then fall back to `script-src`, which has
   no `'unsafe-inline'`, so inline handlers stay blocked either way (a hash
   does not authorise a handler without `'unsafe-hashes'`, which is absent).
   Same for `javascript:` URLs — blocked on old and new alike, which is why
   the P2.1 bookmarklet click interception helps every browser, not just new
   ones.
2. **Style hashes live only in `style-src-elem`, and `style-src` is bare
   `'self'`.** A browser that does not apply `style-src-elem` falls back to
   `style-src 'self'` for `<style>` blocks — the hashes are invisible to it —
   and a browser that does not apply `style-src-attr` likewise falls back to
   `style-src 'self'` for `style="…"` attributes. Both then get **blocked**,
   not merely degraded.

## Who applies what (cited, not locally tested)

- `script-src-elem` / `script-src-attr`: Chrome 75+, Firefox 108+, Safari
  15.4+; older browsers ignore them and use `script-src`
  (https://centralcsp.com/en/docs/web-security/policies/content-security-policy/directives/script-src-elem ,
  https://centralcsp.com/en/docs/web-security/policies/content-security-policy/directives/script-src-attr).
  Firefox shipped the `-elem`/`-attr` split in the 105–108 era
  (https://bugzilla.mozilla.org/show_bug.cgi?id=1529338).
- `style-src-elem`: Chrome/Edge 75+, Firefox 108+, **but Safari only enforces
  it from 26.2; Safari 15.4–26.1 parses it and does not apply it (WebKit bug
  276931), so `<style>` blocks and stylesheets follow `style-src` instead**
  (https://centralcsp.com/en/docs/web-security/policies/content-security-policy/directives/style-src-elem ,
  https://centralcsp.com/en/docs/web-security/policies/content-security-policy/introduction/csp-directives).
  This is the big correction to the P2 note "pre-2022 browsers": the affected
  population is not just pre-2022 — on this evidence it includes essentially
  every iPhone/iPad Safari in use today. (WebKit implemented the directives in
  Safari Technology Preview 134 / 15.4 era —
  https://developer.apple.com/documentation/safari-technology-preview-release-notes/stp-release-134
  — implementation existing is not the same as `style-src-elem` being applied,
  per the bug above. Whether `style-src-attr` is correctly applied in
  Safari 15.4–26.1 is **not** established by these sources; assume unknown
  until tested on a device.)
- Hash sources themselves: CSP2, long supported (Chrome 40+/Firefox 31+ era;
  WebKit CSP2 hashes since the Safari 10 era —
  https://webkit.org/blog/6830/a-refined-content-security-policy/). Browsers
  with CSP but no hash support refuse the inline block; adding
  `'unsafe-inline'` next to hashes is ignored by hash-aware browsers and
  honoured by pre-hash ones (same WebKit source).

## What actually breaks, per browser class (reasoning from the directives)

| Browser class | Inline `<script>` (hash in script-src) | Inline `<style>` (hash only in style-src-elem) | `style="…"` attrs (unsafe-inline only in style-src-attr) | Net effect |
|---|---|---|---|---|
| Chrome/Edge 75+, Firefox 108+, Safari 26.2+ | runs | applies | applies | Full design. Proven locally for Chromium only. |
| **Safari 15.4–26.1 (most iPhones/iPads today)** | runs (hash in script-src; script-src-attr applied) | **blocked** — falls back to `style-src 'self'`, hashes not there | unknown: applies if style-src-attr is honoured, blocked if it shares the elem bug | External `/premium.css` (`'self'`) still loads, so pages are partially styled; **every inline `<style>` is dropped**: page styles, worker-injected theme/touch/focus/fixes, `.ad-slot{display:none!important}` (ad slots are empty divs — would show as empty "ADVERTISEMENT" boxes, ads still OFF), paste-button positioning. If attrs are also blocked: `display:none` inline states break (private-help panel, progress bar, install button visible when they should be hidden), chip/dot colours and layout hints lost. Function (download flow) should still work; presentation badly degraded. |
| Firefox <108, Chrome <75 (pre-2022-ish) | runs (hash-aware) | **blocked** (same fallback) | **blocked** (same fallback) | Same as Safari row, attrs definitely blocked. |
| CSP1 / pre-hash browsers (very old) | **blocked** (hash tokens unknown, no unsafe-inline) | blocked | blocked | Home inline script dead (no resolve/bookmarklet/copy button), external same-origin scripts (`/tools.js`, `/paste.js`) still run under `'self'`; pages unstyled beyond premium.css. FFmpeg/imgly already impossible on such browsers regardless of CSP. |

Not style-related, for completeness: `'wasm-unsafe-eval'`, `worker-src`,
`frame-ancestors`, `upgrade-insecure-requests` are ignored gracefully by
browsers that don't know them (WASM compile may then be blocked by
`script-src` on some old engines — FFmpeg tools fail there with or without
this CSP; no new breakage class).

## Options

**A. Ship as-is.** Modern Chrome/Firefox perfect; Safari ≤26.1 and pre-2022
browsers lose all inline styles (table above). Given the owner's own device
is an iPhone and mobile Safari is a core audience for a downloader site, this
is a visible regression on a primary platform, not an edge case. Reject
unless a real iPhone test disproves the Safari row.

**B. Mirror the style hashes into `style-src`, keep `-elem`/`-attr`:**
`style-src 'self' 'sha256-…'×n; style-src-elem 'self' 'sha256-…'×n; style-src-attr 'unsafe-inline'`
- Modern browsers: `-elem`/`-attr` govern, `style-src` never consulted — **no
  weakening at all**.
- Safari 15.4–26.1 / Firefox <108 / Chrome <75 (hash-aware, elem not applied):
  `<style>` blocks now match the hashes in `style-src` and apply — the main
  breakage is fixed. Style attributes: fine on Safari *if* `style-src-attr`
  is honoured there; on Firefox <108 / Chrome <75 attrs fall back to
  `style-src`, where a hash source makes `'unsafe-inline'` be ignored — and
  there is no `'unsafe-inline'` in option B's `style-src` anyway — so attrs
  stay blocked on those. Partial, but strictly better than A everywhere.
- Cost: header grows by duplicating ~5–9 style hashes (~0.3–0.5 KB); no
  `'unsafe-inline'` added anywhere; scanners stay clean.

**C. Fallback line with unsafe-inline:**
`style-src 'self' 'unsafe-inline'; style-src-elem 'self' 'sha256-…'×n; style-src-attr 'unsafe-inline'`
(note: hashes must **not** also go in `style-src`, or hash-aware browsers
ignore the `'unsafe-inline'` and attrs break again — that trap is why the P2
audit's "option B" wording needs this exact form).
- Modern browsers: `-elem`/`-attr` govern — no weakening.
- Safari ≤26.1 / pre-2022: full styling restored (blocks + attrs), at the
  price of allowing arbitrary inline styles **only on engines that don't
  apply `-elem`**. Script side stays hash-locked everywhere, so this is CSS
  injection surface on old engines, not script execution. Style attrs are
  already `'unsafe-inline'` on every browser in all options.
- Cost: literal `'unsafe-inline'` in the header (scanner noise; a reviewer
  must know modern enforcement ignores it), weaker old-engine posture.

**D. Move all inline `<style>` into external CSS** (`/premium.css` etc.).
Cleanest end-state, but it is an ASSETS refactor across many pages plus
worker-injected fragments, not a P2.1-sized change; style attributes would
still need option B/C for old engines. Defer.

## Recommendation

1. **Do not deploy option A.** First run the cheap decisive test: serve the
   P2/P2.1 candidate locally or on an authorised preview and open `/` +
   `/photo-tools` on a real iPhone Safari (owner's device) — check whether
   inline styles apply (theme, hidden private-help panel, no empty
   ADVERTISEMENT boxes) and capture console CSP violations. This settles both
   the `style-src-elem` bug's real-world effect and the unknown
   `style-src-attr` question in one pass. **This test has not been done.**
2. **Adopt option B** (mirror style hashes into `style-src`) as the default
   fix — one-line change in `cspFor` plus the SEC fallback, no security
   weakening on any browser, fixes `<style>` blocks on Safari/old Firefox.
   It is *not* in the P2.1 candidate (out of this task's scope: bookmarklet
   UX only, CSP untouched); it needs its own reviewed patch + headless rerun.
3. Escalate to **option C only if** the iPhone test shows style attributes
   are also blocked on Safari (i.e. `style-src-attr` shares the bug) and the
   resulting breakage (visible hidden panels etc.) is judged unacceptable —
   accepting old-engine-only inline-style allowance and scanner noise, with
   the reason documented in code.
4. Whatever is chosen, re-run the P2 headless CSP suite (all routes, admin
   variants) plus the P2.1 bookmarklet test, and add the iPhone result to the
   evidence before any production approval. No CSP report collector exists,
   so without that device check, Safari breakage in production would be
   silent.
