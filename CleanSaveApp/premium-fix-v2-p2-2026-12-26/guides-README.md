# CleanSave P2-D — Thin platform guides (REVIEW ONLY, 2026-12-26)

Base: `../../worker-premium-v2-candidate.js`
(sha256 `a0272077bfceffc41a83da3e6376dd7bbcdc259e2f27a93ed23ae98f77cdd0ac`, read-only for this task).
**No deploy. Candidate not edited. No secrets, no live checks.**

Method: word counts = visible body text (scripts/styles/head stripped, tags removed),
counted from the candidate's embedded HTML strings. Internal links = `href="/…"` in that HTML.

## 1. Inventory — pages embedded in the candidate

### Guides (line 1423 `pages` object) — all thin, all orphaned

| Route | Visible words | Internal links (unique) | Links to its own tool? |
|---|---|---|---|
| `/guides/instagram-downloader` | **31** | 4 (`/`, `/faq`, `/blog`, `/contact`) | No |
| `/guides/facebook-downloader` | **36** | 4 (same) | No |
| `/guides/watermark` | **37** | 4 (same) | No |
| `/guides/video-splitter` | **40** | 4 (same) | No |
| `/guides/troubleshooting` | **45** | 4 (same) | No |
| `/guides/tiktok-downloader` | **53** | 4 (same) | No |

Findings:

- **No inbound internal links:** no `href="/guides/…"` anywhere in the candidate or in
  `public/*.html`. The guides are reachable only from `sitemap.xml` (which lists all 29 URLs
  including all 6 guides). Orphan + 31–53 words = classic thin-content signal.
- **Wrong canonical on every guide:** all six declare
  `<link rel="canonical" href="https://cleansaveapp.com/guides/">`, and `/guides/` is not a
  public route. Each guide canonicalises itself to a non-page. Drafts below fix this per-route.
- Meta descriptions are generic boilerplate ("…practical CleanSave help, limits and safety
  notes") — identical pattern on all six. Drafts replace them with specific descriptions.
- There is **no YouTube guide route** (see internal note). Platform guides = TikTok/Facebook/Instagram.

### Other embedded pages (line 1413) and home override (line 1445)

| Route | Visible words | Unique internal links | Note |
|---|---|---|---|
| `/faq` | 81 (+ injected YouTube line at runtime) | 7 | Thin; says TikTok/Facebook/Instagram only in base text |
| `/blog` | 97 | 7 | Thin; **links to no guide** — natural place for guide links |
| `/dmca` | 97 | 7 | Legal page, thin is acceptable |
| `/cookie-policy` | 152 | 9 | Legal page |
| `/` (also base for `/youtube-video-downloader`) | 425 | 28 | Links to platform/tool pages, **no guide links** |

## 2. Inventory — platform/tool pages (asset-backed, NOT in candidate)

These routes are in `PUBLIC_ROUTES` and the sitemap, but their HTML comes from `env.ASSETS`,
so word counts **cannot be derived from the candidate alone**. Counts below are from the local
asset source `~/workspace/projects/video-downloader/public/*.html` (mtime 2026-12-20), before the
candidate's runtime string replacements (e.g. 720p→1080p, YouTube link injection).
Treat as indicative, verify against the deployed assets before quoting.

| Route | Words (asset source) | Unique internal links | Note |
|---|---|---|---|
| `/instagram-reels-downloader` | 193 | 12 | Thinnest platform page |
| `/facebook-video-downloader` | 208 | 12 | |
| `/tiktok-video-downloader` | 223 | 12 | |
| `/youtube-video-downloader` | — (home override, 425) | 28 | No own asset file |
| `/video-to-mp3` | 130 | 13 | Tool pages cluster ~130 words |
| `/video-merger` | 131 | 13 | |
| `/video-trimmer` | 132 | 13 | |
| `/video-compressor` | 133 | 13 | |
| `/video-thumbnail-extractor` | 134 | 13 | |
| `/video-to-gif` | 134 | 13 | |
| `/video-converter` | 184 | 13 | |
| `/video-splitter` | 360 | 9 | |
| `/video-watermark` | 462 | 14 | |
| `/photo-tools` | 475 | 11 | |

Platform pages link only to each other + home/legal; none links to its guide.
Tool pages link to sibling tools; none links to `/guides/video-splitter` or `/guides/watermark`.

## 3. Drafts in this folder (ready to inject, not injected)

One file per existing guide route; filename = route suffix. Each is a complete standalone HTML
document matching the current guide shell (same inline CSS family), with corrected self-canonical,
specific meta description, and internal links to its downloader/tool, sibling guides, other tools,
FAQ/blog/contact. Injection = replace the corresponding `pages["/guides/…"]` string value in the
candidate (line 1423 object) — a later, separately approved edit.

| File | Route | Draft words | Unique internal links |
|---|---|---|---|
| `instagram-downloader.html` | `/guides/instagram-downloader` | 486 | 13 |
| `facebook-downloader.html` | `/guides/facebook-downloader` | 517 | 14 |
| `tiktok-downloader.html` | `/guides/tiktok-downloader` | 527 | 14 |
| `video-splitter.html` | `/guides/video-splitter` | 457 | 13 |
| `watermark.html` | `/guides/watermark` | 471 | 15 |
| `troubleshooting.html` | `/guides/troubleshooting` | 513 | 18 |

All six drafted (not only the three thinnest platform guides) so the set is consistent;
the three platform guides were the priority and are the longest. Every draft is 300+ words.

### Truth rules applied to every draft

- Public content only, own-or-permission framing throughout.
- Private / login-walled / age-restricted / members-only / DRM-protected **fail clear**;
  explicit "does not bypass privacy settings, login walls, age gates or DRM";
  never asks for password/cookies, warns against entering them anywhere.
- "Up to 1080p **where the source provides it**" + lower source = lower options, no upscaling claim
  (matches `PUBLIC_MAX_QUALITY = 1080` cap in code).
- No watermark-removal claim: watermark guide is add-your-own only, explicitly not removal.
  No "no watermark" promise for downloads.
- No invented features, limits, speeds, file-size caps, or user numbers.
- Browser tools described as local/in-browser, per existing FAQ/blog copy.
- Platform failure modes taken from the resolver's own error messages
  (expired share link, region/deleted, Instagram server-withheld reel, FB share-link expiry).

## 4. Recommended internal-linking fix (proposal only, not done)

1. `/blog`: link each guide from the relevant article card (blog currently links to none).
2. Each platform page → its guide ("Read the guide"); each guide already links back in drafts.
3. `/video-splitter` → `/guides/video-splitter`; `/video-watermark` → `/guides/watermark`.
4. Footer or All Tools section: one "Guides" link set so guides stop being sitemap-only orphans.
5. Keep sitemap as-is (all 6 guides already listed); fix canonicals via the drafts above.

## 5. Internal note (separate file, not public copy)

`INTERNAL-youtube-adsense-risk-NOT-PUBLIC.md` — why a YouTube guide was not drafted and why
expanded copy does not cure the AdSense/YouTube-downloader policy risk. Manager/owner decision.

## Verification

- Draft word/link counts recomputed from the written files (table above).
- Forbidden-claim scan: "bypass" appears only in "does not bypass…"; no "without watermark",
  "remove watermark", "4K", or "unlimited" claims.
- Candidate untouched: sha256 above, before and after this task.
