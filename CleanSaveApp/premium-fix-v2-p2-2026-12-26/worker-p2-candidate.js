var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/worker.js
var PAGE_HOSTS = [
  /(^|\.)tiktok\.com$/i,
  /(^|\.)vm\.tiktok\.com$/i,
  /(^|\.)vt\.tiktok\.com$/i,
  /(^|\.)facebook\.com$/i,
  /(^|\.)fb\.watch$/i,
  /(^|\.)m\.facebook\.com$/i,
  /(^|\.)instagram\.com$/i,
  /(^|\.)youtube\.com$/i,
  /(^|\.)youtu\.be$/i
];
var MEDIA_HOSTS = [
  /(^|\.)tiktokcdn\.com$/i,
  /(^|\.)tiktokcdn-us\.com$/i,
  /(^|\.)tiktok\.com$/i,
  /(^|\.)fbcdn\.net$/i,
  /(^|\.)facebook\.com$/i,
  /(^|\.)cdninstagram\.com$/i,
  /(^|\.)instagram\.com$/i,
  /(^|\.)googlevideo\.com$/i
];
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
var hits = /* @__PURE__ */ new Map();
var SEC = { "strict-transport-security": "max-age=31536000; includeSubDomains", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer", "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()", "cross-origin-opener-policy": "same-origin", "content-security-policy": "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self'; style-src-elem 'self'; style-src-attr 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src 'self'; frame-src 'none'; media-src 'self' blob:; font-src 'self' data:; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests" };
function addSocialMeta(html, pathname) {
  html = html.replace(/name="twitter:card" content="summary"/g, 'name="twitter:card" content="summary_large_image"');
  const can = (html.match(/rel="canonical" href="([^"]+)"/) || [])[1] || "https://cleansaveapp.com" + pathname;
  const ttl = ((html.match(/<title>([^<]*)<\/title>/) || [])[1] || "CleanSave").replace(/"/g, "&quot;");
  const dsc = ((html.match(/name="description" content="([^"]*)"/) || [])[1] || "").replace(/"/g, "&quot;");
  const img = "https://cleansaveapp.com/og-image.png";
  let add = "";
  if (!html.includes('property="og:type"')) add += '<meta property="og:type" content="website">';
  if (!html.includes('property="og:site_name"')) add += '<meta property="og:site_name" content="CleanSave">';
  if (!html.includes('property="og:title"')) add += `<meta property="og:title" content="${ttl}">`;
  if (!html.includes('property="og:description"')) add += `<meta property="og:description" content="${dsc}">`;
  if (!html.includes('property="og:url"')) add += `<meta property="og:url" content="${can}">`;
  if (!html.includes('property="og:image"')) add += `<meta property="og:image" content="${img}">`;
  if (!html.includes('name="twitter:card"')) add += '<meta name="twitter:card" content="summary_large_image">';
  if (!html.includes('name="twitter:title"')) add += `<meta name="twitter:title" content="${ttl}">`;
  if (!html.includes('name="twitter:description"')) add += `<meta name="twitter:description" content="${dsc}">`;
  if (!html.includes('name="twitter:image"')) add += `<meta name="twitter:image" content="${img}">`;
  return add ? html.replace("</head>", add + "</head>") : html;
}
function secure(r, url) {
  const h = new Headers(r.headers);
  for (const [k, v] of Object.entries(SEC)) h.set(k, v);
  if (url) h.set("content-security-policy", cspFor(url.pathname, [], []));
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}

// ---- P2 CSP: runtime SHA-256 hashes of final inline script/style (no unsafe-inline
// for script or style elements; style attributes keep 'unsafe-inline' — see README).
// Hash (not nonce) because HTML is publicly cacheable / SW-precached.
var CS_PASTE_CSS = ".pasteWrap{position:relative!important;flex:1 1 220px!important;min-width:0!important;display:flex!important;width:auto!important}.pasteWrap>input{flex:1 1 auto!important;min-width:0!important;width:100%!important;box-sizing:border-box!important;padding-right:92px!important}.pasteWrap>button.pasteBtn{position:absolute!important;right:6px!important;left:auto!important;top:50%!important;transform:translateY(-50%)!important;width:76px!important;max-width:76px!important;min-width:0!important;height:36px!important;min-height:36px!important;max-height:36px!important;flex:0 0 76px!important;margin:0!important;padding:0 8px!important;border:1px solid #3b4a73!important;border-radius:999px!important;background:#1b2440!important;background-image:none!important;color:#fff!important;font-size:13px!important;font-weight:700!important;line-height:1!important;letter-spacing:0!important;box-shadow:none!important;cursor:pointer!important;white-space:nowrap!important;overflow:hidden!important;z-index:2!important;-webkit-appearance:none!important;appearance:none!important}.pasteWrap>button.pasteBtn:hover,.pasteWrap>button.pasteBtn:focus-visible,.pasteWrap>button.pasteBtn:active{background:#24315a!important;transform:translateY(-50%)!important;box-shadow:none!important;outline:2px solid #38b6ff!important;outline-offset:1px!important}.pasteWrap>button.pasteBtn:disabled{opacity:.6!important;cursor:wait!important;transform:translateY(-50%)!important}.pasteMsg{flex-basis:100%;font-size:13px;color:#fbbf24;margin:2px 0 0;text-align:left}@media(max-width:640px){.pasteWrap{flex-basis:100%!important;width:100%!important}.pasteWrap>button.pasteBtn{width:76px!important;max-width:76px!important;padding:0 8px!important;font-size:13px!important}}";
var CS_P2_TOUCH_CSS = "a:focus-visible, button:focus-visible, input:focus-visible,\nselect:focus-visible, textarea:focus-visible, summary:focus-visible,\n[role=\"button\"]:focus-visible, [tabindex]:focus-visible {\n  outline: 3px solid #a21caf;\n  outline-offset: 2px;\n}\n\n.input-wrap:focus-within {\n  outline: 3px solid #a21caf;\n  outline-offset: 2px;\n}\n.input-wrap input:focus-visible {\n  outline: none; \n}\n\n\n.menu-btn {\n  width: 44px !important;\n  height: 44px !important;\n  flex: 0 0 44px !important;\n  min-width: 44px;\n  min-height: 44px;\n}\n\n\na.logo {\n  display: inline-flex;\n  align-items: center;\n  min-height: 44px;\n}\n\n\n.paste-btn {\n  min-height: 44px !important;\n  padding: 11px 16px !important;\n}\n\n\n.clear {\n  min-width: 44px;\n  min-height: 44px;\n  padding: 0;\n}\n\n\n@media (max-width: 640px) {\n  .tool { grid-template-columns: 54px 1fr 44px; }\n  .tool > a {\n    min-width: 44px;\n    min-height: 44px;\n    display: grid;\n    place-items: center;\n  }\n}\n\n\n.foot a {\n  min-height: 44px;\n  display: flex;\n  align-items: center;\n  margin: 2px 0;\n}\n\n\nfooter > a[href=\"/cookie-policy\"] {\n  display: inline-flex;\n  align-items: center;\n  min-width: 44px;\n  min-height: 44px;\n  padding: 0 4px;\n}\n\n\n.cs-bottom-nav a {\n  min-height: 44px;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n}\n\n\n@media (min-width: 641px) {\n  .links a {\n    min-width: 44px;\n    text-align: center;\n  }\n}\n\n\n.admin-login {\n  min-width: 44px;\n  min-height: 44px;\n}\n\n\n\na:focus-visible, button:focus-visible, input:focus-visible,\nselect:focus-visible, textarea:focus-visible, summary:focus-visible,\n[role=\"button\"]:focus-visible, [tabindex]:focus-visible {\n  outline: 3px solid #a21caf;\n  outline-offset: 2px;\n}\n\n\n.wrap > p:first-child > a,\np.small > a {\n  display: inline-flex;\n  align-items: center;\n  min-width: 44px;\n  min-height: 44px;\n  padding: 0 4px;\n}\n\n\ninput[type=\"checkbox\"] {\n  width: 44px;\n  height: 44px;\n  min-width: 44px;\n  min-height: 44px;\n  vertical-align: middle;\n  accent-color: #a21caf;\n}\nlabel:has(input[type=\"checkbox\"]) {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  min-height: 44px;\n}\n\n\n.cs-bottom-nav a {\n  min-height: 44px;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n}\n/* P2 extras: guide inbound links + paste.js button (36px -> 44px) */\n.cs-guide-link a,.cs-guide-links a{display:inline-flex;align-items:center;min-width:44px;min-height:44px;padding:0 4px}\n.pasteWrap>button.pasteBtn{height:44px!important;min-height:44px!important;max-height:44px!important}\n";
function csCspClass(pathname) {
  if (/^\/photo-tools(\.html)?$/.test(pathname)) return "photo";
  if (/^\/(index\.html)?$/.test(pathname) || pathname === "/youtube-video-downloader" ||
      /^\/(video-splitter|video-trimmer|video-compressor|video-to-mp3|video-to-gif|video-thumbnail-extractor|video-merger|video-converter|video-watermark)(\.html)?$/.test(pathname) ||
      /^\/(ffmpeg|ffmpeg-util|ffmpeg-core)\//.test(pathname)) return "ffmpeg";
  return "default";
}
function cspFor(pathname, jsHashes, cssHashes) {
  const cls = csCspClass(pathname || "/");
  const script = ["'self'", ...(cls !== "default" ? ["'wasm-unsafe-eval'", "blob:"] : []),
    ...(cls === "photo" ? ["https://cdn.jsdelivr.net"] : []), ...(jsHashes || [])].join(" ");
  const connect = ["'self'", ...(cls !== "default" ? ["blob:"] : []),
    ...(cls === "photo" ? ["https://cdn.jsdelivr.net", "https://staticimgly.com"] : [])].join(" ");
  return "default-src 'self'; script-src " + script + "; script-src-attr 'none'; " +
    "style-src 'self'; style-src-elem 'self'" + ((cssHashes || []).length ? " " + cssHashes.join(" ") : "") +
    "; style-src-attr 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src " + connect +
    "; frame-src 'none'; media-src 'self' blob:; font-src 'self' data:; manifest-src 'self'; worker-src 'self'" +
    (cls !== "default" ? " blob:" : "") +
    "; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" +
    (cls === "default" ? "; upgrade-insecure-requests" : "");
}
async function csHashB64(text) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return "'sha256-" + btoa(String.fromCharCode(...new Uint8Array(b))) + "'";
}
async function hashInline(html) {
  const js = [], css = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/.test(m[1]) || /type\s*=\s*["'](application\/ld\+json|application\/json)["']/.test(m[1])) continue;
    if (m[2]) js.push(await csHashB64(m[2]));
  }
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    if (m[1]) css.push(await csHashB64(m[1]));
  }
  return { js: [...new Set(js)], css: [...new Set(css)] };
}
// Final-HTML CSP for routes that bypass the ASSETS transform (embedded pages,
// owner-login, lab). opts.touch injects P2 touch/focus CSS (never on lab/login).
async function withHashCSP(res, url, opts) {
  const ct = res.headers.get("content-type") || "";
  if (!ct.includes("text/html") || res.status !== 200) return res;
  let html = await res.text();
  const usesPaste = html.includes("paste.js");
  if (usesPaste && !html.includes('id="cs-paste-css"')) {
    const st = '<style id="cs-paste-css">' + CS_PASTE_CSS +
      ".pasteWrap>button.pasteBtn{height:44px!important;min-height:44px!important;max-height:44px!important}</style>";
    html = html.includes("</head>") ? html.replace("</head>", st + "</head>") : st + html;
  }
  if (opts && opts.touch && !html.includes('id="cs-p2-touch"')) {
    const st = '<style id="cs-p2-touch">' + CS_P2_TOUCH_CSS + "</style>";
    html = html.includes("</body>") ? html.replace("</body>", st + "</body>") : html + st;
  }
  const h = new Headers(res.headers);
  const hashes = await hashInline(html);
  // paste.js (asset) injects this exact <style> at runtime; /paste.js is also
  // worker-patched to drop that injection, this hash is belt-and-braces if the
  // asset text ever differs from the strip pattern.
  if (usesPaste) hashes.css.push(await csHashB64(CS_PASTE_CSS));
  h.set("content-security-policy", cspFor(url.pathname, hashes.js, [...new Set(hashes.css)]));
  h.delete("content-length"); h.delete("etag");
  return new Response(html, { status: res.status, headers: h });
}
__name(secure, "secure");
function json(obj, status = 200) {
  return secure(new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } }));
}
__name(json, "json");
function platformOf(u) {
  const h = u.hostname;
  if (/tiktok/.test(h)) return "tiktok";
  if (/instagram/.test(h)) return "instagram";
  if (/youtube|youtu\.be/.test(h)) return "youtube";
  return "facebook";
}
__name(platformOf, "platformOf");
function allowed(host, list) {
  return list.some((r) => r.test(host));
}
__name(allowed, "allowed");
function rate(ip) {
  const now = Date.now();
  if (hits.size > 1e4) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < 6e4)) hits.delete(k);
  }
  const a = (hits.get(ip) || []).filter((t) => now - t < 6e4);
  a.push(now);
  hits.set(ip, a);
  return a.length <= 60;
}
__name(rate, "rate");
function unescape(s) {
  return s.replace(/\\u002F/gi, "/").replace(/\\u0026/gi, "&").replace(/\\\//g, "/").replace(/&amp;/g, "&").replace(/\\"/g, '"');
}
__name(unescape, "unescape");
function clean(u) {
  try {
    return unescape(u);
  } catch {
    return u;
  }
}
__name(clean, "clean");
var NAMED_ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "(c)", reg: "", trade: "", hellip: "...", mdash: "-", ndash: "-", lsquo: "'", rsquo: "'", ldquo: '"', rdquo: '"', laquo: '"', raquo: '"' };
function decodeEntities(s) {
  return String(s ?? "").replace(/&#x([0-9a-fA-F]+);?/g, (_, h) => {
    try {
      return String.fromCodePoint(parseInt(h, 16));
    } catch {
      return " ";
    }
  }).replace(/&#(\d+);?/g, (_, d) => {
    try {
      return String.fromCodePoint(parseInt(d, 10));
    } catch {
      return " ";
    }
  }).replace(/&([a-zA-Z][a-zA-Z0-9]+);/g, (m, n) => NAMED_ENT[n.toLowerCase()] ?? " ");
}
__name(decodeEntities, "decodeEntities");
function sanitizeFilename(raw, fallback = "video") {
  let s = String(raw ?? "");
  for (let i = 0; i < 3 && /&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/.test(s); i++) s = decodeEntities(s);
  s = s.replace(/\\u\{[0-9a-fA-F]+\}/g, " ").replace(/\\u[0-9a-fA-F]{4}/g, " ").replace(/\uFFFD/g, " ").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\b[xu]fffd\b/gi, " ").replace(/[^A-Za-z0-9-_ ]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim().replace(/[. ]+$/, "");
  if (!s || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(s)) return fallback;
  return s;
}
__name(sanitizeFilename, "sanitizeFilename");
function contentDisposition(rawName) {
  const file = sanitizeFilename(rawName) + ".mp4";
  const utf8 = encodeURIComponent(file).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  return `attachment; filename="${file}"; filename*=UTF-8''${utf8}`;
}
__name(contentDisposition, "contentDisposition");
function qualityOf(w, h) {
  return w && h ? Math.min(w, h) : h || w || null;
}
__name(qualityOf, "qualityOf");
function resolutionLabel(w, h, fallback) {
  const q = qualityOf(w, h);
  return q ? `${q}p \xB7 ${w}\xD7${h}` : fallback;
}
__name(resolutionLabel, "resolutionLabel");
function jsonArray(html, key) {
  const out = [];
  let i = 0;
  while (true) {
    const at = html.indexOf(`"${key}"`, i);
    if (at < 0) break;
    i = at + key.length + 2;
    const open = html.indexOf("[", at);
    if (open < 0 || open - at > 40) continue;
    let depth = 0, inStr = false, esc = false;
    for (let j = open; j < html.length && j - open < 2e5; j++) {
      const c = html[j];
      if (inStr) {
        if (esc) esc = false;
        else if (c === "\\") esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') inStr = true;
      else if (c === "[" || c === "{") depth++;
      else if (c === "]" || c === "}") {
        depth--;
        if (depth === 0) {
          try {
            const v = JSON.parse(html.slice(open, j + 1).replace(/\\\//g, "/"));
            if (Array.isArray(v)) out.push(...v);
          } catch {
          }
          break;
        }
      }
    }
  }
  return out;
}
__name(jsonArray, "jsonArray");
function jsonArrayPos(html, key) {
  const out = [];
  let i = 0;
  while (true) {
    const at = html.indexOf(`"${key}"`, i);
    if (at < 0) break;
    i = at + key.length + 2;
    const open = html.indexOf("[", at);
    if (open < 0 || open - at > 40) continue;
    let depth = 0, inStr = false, esc = false;
    for (let j = open; j < html.length && j - open < 2e5; j++) {
      const c = html[j];
      if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === "[" || c === "{") depth++;
      else if (c === "]" || c === "}") {
        depth--;
        if (depth === 0) {
          try { const v = JSON.parse(html.slice(open, j + 1).replace(/\\\//g, "/")); if (Array.isArray(v)) out.push({ at, items: v }); } catch {}
          break;
        }
      }
    }
  }
  return out;
}
__name(jsonArrayPos, "jsonArrayPos");
// Wrong-video guard: positions of video-id mentions in page JSON/URLs, so a
// variant is only accepted when the nearest preceding id is the requested one.
function fbIdContexts(html) {
  const out = [];
  const t = String(html || "").replace(/\\\//g, "/");
  for (const m of t.matchAll(/"(?:video_id|videoID|story_fbid|target_id|media_id|id)"\s*:\s*"?(\d{8,20})/g)) out.push({ pos: m.index, id: m[1] });
  for (const m of t.matchAll(/\/(?:reel|videos?|watch)\/(\d{8,20})/g)) out.push({ pos: m.index, id: m[1] });
  for (const m of t.matchAll(/[?&](?:v|video_id)=(\d{8,20})/g)) out.push({ pos: m.index, id: m[1] });
  return out.sort((a, b) => a.pos - b.pos);
}
__name(fbIdContexts, "fbIdContexts");
function extract(html, platform, targetId = "", finalUrl = "") {
  const variants = [];
  const seen = /* @__PURE__ */ new Set();
  const meta = /* @__PURE__ */ __name((prop) => {
    const m = html.match(new RegExp(`<meta[^>]+property=["']${prop}["'][^>]+content=["']([^"']+)["']`, "i")) || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${prop}["']`, "i"));
    return m ? m[1] : null;
  }, "meta");
  const fbGuard = platform === "facebook";
  const ogUrl = meta("og:url") || "";
  const ogUrlId = fbGuard ? (fbVideoIds(ogUrl)[0] || "") : "";
  const ogTied = !!(fbGuard && targetId && ogUrlId === targetId);
  const finalTied = !!(fbGuard && targetId && String(finalUrl || "").includes(targetId));
  const idCtx = fbGuard && targetId ? fbIdContexts(html) : [];
  const tiedAt = (pos, isOg) => {
    if (!fbGuard) return true;
    if (!targetId) return false;
    if (isOg) return ogTied;
    let prev = null;
    for (const c of idCtx) { if (c.pos <= pos) prev = c; else break; }
    if (prev && prev.id === targetId && pos - prev.pos <= 12000) return true;
    const nxt = idCtx.find((c) => c.pos > pos);
    return !!(nxt && nxt.id === targetId && nxt.pos - pos <= 2000 && (!prev || prev.id === targetId));
  };
  const ogW = parseInt(meta("og:video:width")) || null, ogH = parseInt(meta("og:video:height")) || null;
  let duration = parseFloat(meta("og:video:duration")) || null;
  if (!duration) {
    const m = html.match(/"(?:duration|video_duration|durationSeconds)"\s*:\s*"?([0-9]+(?:\.[0-9]+)?)/);
    if (m) duration = parseFloat(m[1]) || null;
  }
  if (duration > 1e4) duration = Math.round(duration / 1e3);
  const add = /* @__PURE__ */ __name((url, label, width = null, height = null, watermark = null, bitrate = null, pos = 0, isOg = false) => {
    if (!url) return;
    if (fbGuard && !tiedAt(pos, isOg)) return;
    if (platform === "tiktok" && targetId) {
      const before = html.slice(Math.max(0, pos - 30000), pos);
      const ids = [...before.matchAll(/"id"\s*:\s*"(\d{15,25})"/g)];
      const lastId = ids.length ? ids[ids.length - 1][1] : "";
      if (lastId && lastId !== targetId) return;
    }
    url = clean(url);
    if (!/^https:\/\//.test(url) || seen.has(url)) return;
    try {
      const h = new URL(url).hostname;
      if (!allowed(h, MEDIA_HOSTS)) return;
    } catch {
      return;
    }
    seen.add(url);
    width = +width || null;
    height = +height || null;
    const quality = qualityOf(width, height);
    variants.push({ url, label: resolutionLabel(width, height, label), resolution: quality ? quality + "p" : null, quality, width, height, format: "MP4", watermark, bitrate: +bitrate || null, size: null });
  }, "add");
  for (const grp of jsonArrayPos(html, "video_versions")) for (const v of grp.items) if (v && typeof v === "object") add(v.url, "MP4", v.width, v.height, null, null, grp.at);
  for (const grp of jsonArrayPos(html, "representations")) for (const v of grp.items) {
    if (!v || typeof v !== "object") continue;
    if (v.mime_type && !/video/i.test(v.mime_type)) {
      if (v.base_url) seen.add(clean(v.base_url));
      continue;
    }
    add(v.base_url || v.url, "MP4", v.width, v.height, null, v.bandwidth || v.bitrate, grp.at);
  }
  for (const grp of jsonArrayPos(html, "bitrateInfo")) for (const v of grp.items) {
    if (!v || typeof v !== "object") continue;
    const urls = v.PlayAddr?.UrlList || v.UrlList || [];
    if (urls[0]) add(urls[0], "MP4", v.Width || v.width, v.Height || v.height, false, v.Bitrate || v.bitrate, grp.at);
  }
  for (const m of html.matchAll(/<meta[^>]+property=["']og:video(?::secure_url)?["'][^>]+content=["']([^"']+)["']/gi)) add(m[1], "MP4 \u2014 source quality", null, null, null, null, m.index, true);
  for (const m of html.matchAll(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video(?::secure_url)?["']/gi)) add(m[1], "MP4 \u2014 source quality", null, null, null, null, m.index, true);
  for (const m of html.matchAll(/"(?:hd_src|hd_src_no_ratelimit|browser_native_hd_url|playable_url_quality_hd)":"([^"]+)"/g)) add(m[1], "HD MP4 \u2014 best source quality", null, null, null, null, m.index);
  for (const m of html.matchAll(/"(?:sd_src|sd_src_no_ratelimit|browser_native_sd_url)":"([^"]+)"/g)) add(m[1], "SD MP4 \u2014 smaller file", null, null, null, null, m.index);
  for (const m of html.matchAll(/"(?:progressive_url|base_url)":"([^"]+\.mp4[^"]*)"/g)) add(m[1], "MP4 \u2014 source quality", null, null, null, null, m.index);
  for (const m of html.matchAll(/"playable_url":"([^"]+)"/g)) add(m[1], "MP4 \u2014 source quality", null, null, null, null, m.index);
  for (const m of html.matchAll(/"video_url":"([^"]+)"/g)) add(m[1], "MP4 \u2014 source quality", null, null, null, null, m.index);
  for (const m of html.matchAll(/"contentUrl"\s*:\s*"([^"]+\.mp4[^"]*)"/g)) add(m[1], "MP4 \u2014 source quality", null, null, null, null, m.index);
  const ttDims = html.match(/"width":(\d{3,4}),"height":(\d{3,4}),"ratio":"[^"]*"/) || html.match(/"video":\{[^}]{0,600}?"width":(\d{3,4}),"height":(\d{3,4})/);
  for (const m of html.matchAll(/"playAddr":"([^"]+)"/g)) add(m[1], "MP4 \u2014 best source quality (no watermark)", ttDims ? +ttDims[1] : null, ttDims ? +ttDims[2] : null, false, null, m.index);
  for (const m of html.matchAll(/"downloadAddr":"([^"]+)"/g)) add(m[1], "MP4 (may have watermark)", null, null, true, null, m.index);
  if (!variants.length) {
    for (const m of html.matchAll(/https:\\?\/\\?\/[^"'\s]+\.mp4[^"'\s]*/g)) add(m[0], "MP4 \u2014 source quality", null, null, null, null, m.index);
  }
  const rank = /* @__PURE__ */ __name((v) => v.watermark === false ? 2 : v.watermark === true ? 0 : 1, "rank");
  const byKey = /* @__PURE__ */ new Map();
  for (const v of variants) {
    const key = v.width && v.height ? `${v.width}x${v.height}|${v.watermark === true ? "wm" : ""}` : /HD/.test(v.label) ? "hd" : /SD/.test(v.label) ? "sd" : v.watermark === true ? "wm" : "source";
    const cur = byKey.get(key);
    if (!cur || rank(v) > rank(cur) || rank(v) === rank(cur) && (v.bitrate || 0) > (cur.bitrate || 0)) byKey.set(key, v);
  }
  const list = [...byKey.values()].sort((a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0) || (/HD/.test(b.label) ? 2 : /SD/.test(b.label) ? 0 : 1) - (/HD/.test(a.label) ? 2 : /SD/.test(a.label) ? 0 : 1) || rank(b) - rank(a));
  const metaTied = !fbGuard || ogTied || (finalTied && !ogUrlId);
  let title = metaTied ? (meta("og:title") || "video") : "Facebook video";
  let thumb = metaTied ? meta("og:image") : null;
  const jsonStr = (re) => { const m = html.match(re); if (!m) return ""; try { return JSON.parse('"' + m[1] + '"'); } catch { return clean(m[1]); } };
  if (platform === "tiktok") {
    const desc = jsonStr(/"shareMeta"\s*:\s*\{[^}]*"desc"\s*:\s*"((?:[^"\\]|\\.)*)"/) || jsonStr(/"itemStruct"\s*:\s*\{[^}]*?"desc"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    const shareTitle = jsonStr(/"shareMeta"\s*:\s*\{\s*"title"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (desc) title = desc; else if (shareTitle) title = shareTitle;
    thumb = thumb || jsonStr(/"originCover"\s*:\s*"((?:[^"\\]|\\.)*)"/) || jsonStr(/"cover"\s*:\s*"(https:(?:[^"\\]|\\.)*)"/) || null;
  }
  if (platform === "instagram") {
    if (!thumb) thumb = jsonStr(/"display_url"\s*:\s*"((?:[^"\\]|\\.)*)"/) || jsonStr(/"thumbnail_src"\s*:\s*"((?:[^"\\]|\\.)*)"/) || null;
    if (title === "video") { const cap = jsonStr(/"caption"\s*:\s*\{[^}]*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/); if (cap) title = cap; }
  }
  return { title: decodeEntities(clean(title)).replace(/\uFFFD/g, " ").replace(/\s+/g, " ").trim().slice(0, 160) || "video", thumbnail: thumb ? clean(thumb) : null, duration: duration || null, variants: list.slice(0, 8) };
}
__name(extract, "extract");
async function probeVariantSizes(variants, { referer = "", cookie = "" } = {}) {
  await Promise.all(variants.map(async (v) => {
    if (v.size || !v.url) return;
    let uu;
    try {
      uu = new URL(v.url);
    } catch {
      return;
    }
    if (uu.protocol !== "https:" || !allowed(uu.hostname, MEDIA_HOSTS)) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    try {
      const hdrs = { "user-agent": UA, "referer": referer || "https://www.tiktok.com/", "range": "bytes=0-0" };
      if (cookie && /(^|\.)(facebook|instagram|tiktok)\.com$/i.test(uu.hostname)) hdrs.cookie = cookie;
      const r = await safeFetch(uu.href, { headers: hdrs, signal: ctrl.signal }, MEDIA_HOSTS);
      const cr = r.headers.get("content-range");
      const total = cr ? parseInt(cr.split("/")[1], 10) : r.status === 200 ? parseInt(r.headers.get("content-length") || "", 10) : NaN;
      if (Number.isFinite(total) && total > 0) v.size = total;
      try {
        await r.body?.cancel();
      } catch {
      }
    } catch {
    } finally {
      clearTimeout(timer);
    }
  }));
  return variants;
}
__name(probeVariantSizes, "probeVariantSizes");
var PUBLIC_MAX_QUALITY = 1080;
function capVariants(variants, isAdmin) {
  if (isAdmin) return variants;
  return variants.filter((v) => !(v.quality > PUBLIC_MAX_QUALITY));
}
__name(capVariants, "capVariants");
function parseTkhdDimensions(buf) {
  const b = new Uint8Array(buf);
  let best = null;
  for (let i = 4; i + 8 < b.length; i++) {
    if (b[i] === 116 && b[i + 1] === 107 && b[i + 2] === 104 && b[i + 3] === 100) {
      const size = (b[i - 4] << 24 | b[i - 3] << 16 | b[i - 2] << 8 | b[i - 1]) >>> 0;
      if (size < 16 || i - 4 + size > b.length) continue;
      const end = i - 4 + size;
      const w = ((b[end - 8] << 24 | b[end - 7] << 16 | b[end - 6] << 8 | b[end - 5]) >>> 0) / 65536;
      const h = ((b[end - 4] << 24 | b[end - 3] << 16 | b[end - 2] << 8 | b[end - 1]) >>> 0) / 65536;
      if (w >= 16 && h >= 16 && w <= 7680 && h <= 7680 && (!best || w * h > best.width * best.height)) best = { width: Math.round(w), height: Math.round(h) };
    }
  }
  return best;
}
__name(parseTkhdDimensions, "parseTkhdDimensions");
async function probeVariantDimensions(variants, { referer = "", cookie = "", platform = "" } = {}) {
  if (variants[0]?.platform === "youtube" || platform === "youtube") return variants;
  await Promise.all(variants.map(async (v) => {
    if (v.kind === "audio" || !v.url) return;
    let uu;
    try { uu = new URL(v.url); } catch { return; }
    if (uu.protocol !== "https:" || !allowed(uu.hostname, MEDIA_HOSTS)) return;
    let dims = null;
    for (const range of ["bytes=0-524287", "bytes=-524288"]) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4e3);
      try {
        const hdrs = { "user-agent": UA, "referer": referer || "https://www.tiktok.com/", "range": range };
        if (cookie && /(^|\.)(facebook|instagram|tiktok)\.com$/i.test(uu.hostname)) hdrs.cookie = cookie;
        const r = await safeFetch(uu.href, { headers: hdrs, signal: ctrl.signal }, MEDIA_HOSTS);
        if (r.ok || r.status === 206) dims = parseTkhdDimensions(await r.arrayBuffer());
      } catch {} finally { clearTimeout(timer); }
      if (dims) break;
    }
    if (dims) {
      v.width = dims.width; v.height = dims.height;
      v.quality = qualityOf(dims.width, dims.height);
      v.resolution = v.quality + "p";
      v.label = resolutionLabel(dims.width, dims.height, v.label);
      v.dimsVerified = true;
    } else if (platform === "facebook") {
      // Claimed FB dims (og/hd) proved false (1080p label, 360p file):
      // never show an unverified resolution for Facebook.
      v.width = null; v.height = null; v.quality = null; v.resolution = null;
      v.label = /HD/.test(v.label) ? "HD MP4 \u2014 best source quality" : /SD/.test(v.label) ? "SD MP4 \u2014 smaller file" : "MP4 \u2014 source quality";
      v.dimsVerified = false;
    }
  }));
  // Dedupe by verified dimensions, sort best first
  const seen = new Set(); const out = [];
  for (const v of [...variants].sort((a,b)=>(b.width||0)*(b.height||0)-(a.width||0)*(a.height||0))) {
    const k = v.width && v.height ? v.width+"x"+v.height : v.url;
    if (seen.has(k)) continue; seen.add(k); out.push(v);
  }
  variants.length = 0; variants.push(...out);
  return variants;
}
__name(probeVariantDimensions, "probeVariantDimensions");
async function safeFetch(target, opts, hosts) {
  let cur = target;
  const redirects = [];
  const jar = new Map();
  const collect = (r) => { try { const all = r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get("set-cookie")].filter(Boolean);
    for (const c of all) for (const part of String(c).split(/,(?=[^;,]+=)/)) { const kv = part.split(";")[0].trim(); const eq = kv.indexOf("="); if (eq > 0) jar.set(kv.slice(0, eq), kv); } } catch {} };
  for (let hop = 0; hop <= 5; hop++) {
    const u = new URL(cur);
    u.username = "";
    u.password = "";
    u.hash = "";
    if (u.protocol !== "https:" || (u.port && u.port !== "443") || !allowed(u.hostname, hosts)) throw new Error("Redirected outside allowed platform");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    let r;
    // P2: caller deadline and per-hop cap BOTH apply (was: caller signal replaced cap).
    let signal = ctrl.signal;
    if (opts?.signal) {
      if (typeof AbortSignal !== "undefined" && AbortSignal.any) signal = AbortSignal.any([opts.signal, ctrl.signal]);
      else { const c2 = new AbortController(); const fwd = () => c2.abort();
        if (opts.signal.aborted || ctrl.signal.aborted) c2.abort();
        else { opts.signal.addEventListener("abort", fwd, { once: true }); ctrl.signal.addEventListener("abort", fwd, { once: true }); }
        signal = c2.signal; }
    }
    try { r = await fetch(u.href, { ...opts, redirect: "manual", signal }); } finally { clearTimeout(timer); }
    collect(r);
    if ([301, 302, 303, 307, 308].includes(r.status)) {
      const loc = r.headers.get("location");
      if (!loc) throw new Error("Bad redirect");
      cur = new URL(loc, u.href).href;
      redirects.push(cur);
      continue;
    }
    try {
      r._finalUrl = u.href;
      r._redirects = redirects;
      r._cookie = [...jar.values()].join("; ");
    } catch {
    }
    return r;
  }
  throw new Error("Too many redirects");
}
__name(safeFetch, "safeFetch");
function limitStream(body, max = 524288e3) {
  if (!body) return body;
  let seen = 0;
  return body.pipeThrough(new TransformStream({ transform(chunk, ctrl) { seen += chunk.byteLength; if (seen > max) ctrl.error(new Error("Video too large (500 MB limit)")); else ctrl.enqueue(chunk); } }));
}
__name(limitStream, "limitStream");

function fbVideoIds(text) {
  const ids = [];
  const seen = /* @__PURE__ */ new Set();
  const push = /* @__PURE__ */ __name((v) => {
    v = String(v || "");
    if (/^\d{8,20}$/.test(v) && !seen.has(v)) {
      seen.add(v);
      ids.push(v);
    }
  }, "push");
  let t = String(text || "");
  for (let i = 0; i < 3; i++) {
    try {
      const d = decodeURIComponent(t);
      if (d === t) break;
      t = d;
    } catch {
      break;
    }
  }
  t = t.replace(/\\\//g, "/").replace(/&amp;/g, "&");
  for (const m of t.matchAll(/\/(?:reel|videos?|watch)\/(\d{8,20})/g)) push(m[1]);
  for (const m of t.matchAll(/[?&](?:v|video_id|story_fbid|fbid)=(\d{8,20})/g)) push(m[1]);
  for (const m of t.matchAll(/"(?:video_id|videoID|story_fbid|target_id|media_id)"\s*:\s*"?(\d{8,20})/g)) push(m[1]);
  return ids.slice(0, 4);
}
__name(fbVideoIds, "fbVideoIds");
function fbSurfaces(id) {
  return [
    `https://www.facebook.com/reel/${id}/`,
    `https://m.facebook.com/reel/${id}/`,
    `https://www.facebook.com/watch/?v=${id}`,
    `https://m.facebook.com/watch/?v=${id}`,
    `https://web.facebook.com/watch/?v=${id}`,
    `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent("https://www.facebook.com/watch/?v=" + id)}&show_text=false`
  ];
}
__name(fbSurfaces, "fbSurfaces");
var FB_CRAWLER_UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";

var YT_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
var ytVisitor = { data: "", at: 0 };
var ytPublicClientKey = ""; // YouTube public InnerTube client key: fetched at runtime from youtube.com, never hardcoded (secret-scanner hygiene).
async function ytVisitorData(force) {
  if (!force && ytVisitor.data && Date.now() - ytVisitor.at < 18e5) return ytVisitor.data;
  try {
    const _c = new AbortController(); const _t = setTimeout(() => _c.abort(), 4000);
    const r = await fetch("https://www.youtube.com/", { headers: { "user-agent": YT_UA }, signal: _c.signal }).finally(() => clearTimeout(_t));
    const html = await r.text();
    const km = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/); if (km) ytPublicClientKey = km[1];
    const m = html.match(/"visitorData":"([^"]+)"/);
    if (m) { ytVisitor = { data: m[1], at: Date.now() }; return m[1]; }
  } catch {}
  return ytVisitor.data || "";
}
async function ytPlayer(id, client, clientId, ua, vd) {
  if (!ytPublicClientKey) await ytVisitorData(false).catch(() => "");
  const c = { ...client, hl: "en", gl: "US", utcOffsetMinutes: 0 };
  if (vd) c.visitorData = vd;
  const r = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false" + (ytPublicClientKey ? "&key=" + encodeURIComponent(ytPublicClientKey) : ""), {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": ua, "x-youtube-client-name": clientId, "x-youtube-client-version": client.clientVersion, "origin": "https://www.youtube.com" },
    body: JSON.stringify({ context: { client: c }, videoId: id, playbackContext: { contentPlaybackContext: { html5Preference: "HTML5_PREF_WANTS" } }, racyCheckOk: true, contentCheckOk: true }),
    signal: AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined
  });
  return r.json().catch(() => ({}));
}
async function resolveYouTube(u) {
  const id = (u.hostname.endsWith("youtu.be") ? u.pathname.split("/")[1] : "") ||
    u.searchParams.get("v") ||
    (u.pathname.match(/\/(?:shorts|live|embed|v)\/([A-Za-z0-9_-]{6,20})/) || [])[1] || "";
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) throw new Error("That YouTube link does not look valid. Copy the link again from the video or Short.");
  const clients = [
    { id: "101", ua: YT_UA, client: { clientName: "VISIONOS", clientVersion: "1.02", deviceMake: "Apple", deviceModel: "RealityDevice17,1", osName: "visionOS", osVersion: "26.5.23O471" } },
    { id: "28", ua: "com.google.android.apps.youtube.vr.oculus/1.65.10 (Linux; U; Android 12L; Quest 3 Build/SQ3A.220605.009.A1) gzip", client: { clientName: "ANDROID_VR", clientVersion: "1.65.10", deviceMake: "Oculus", deviceModel: "Quest 3", osName: "Android", osVersion: "12L", androidSdkVersion: 32 } },
    { id: "30", ua: "com.google.android.youtube/1.9 (Linux; U; Android 14) gzip", client: { clientName: "ANDROID_TESTSUITE", clientVersion: "1.9", androidSdkVersion: 34 } }
  ];
  let lastStatus = "", lastReason = "";
  const ytDeadline = Date.now() + 12000; // P2 overall budget
  let ytTerminalClients = 0; const ytTerminalSeen = new Set();
  outerYT:
  for (let round = 0; round < 3; round++) {
  for (const cl of clients) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (Date.now() > ytDeadline) break outerYT;
      let d;
      try { d = await ytPlayer(id, cl.client, cl.id, cl.ua, await ytVisitorData(attempt === 1 || round > 0)); } catch { break; }
      lastStatus = d?.playabilityStatus?.status || "";
      lastReason = d?.playabilityStatus?.reason || "";
      // P2 terminal break: private/age/members stop at once (as before);
      // unavailable/removed/deleted stop after 2 distinct clients agree
      // (was: burned all 3 rounds x 3 clients for a dead video).
      if (lastStatus !== "OK" && /private|age|members/i.test(lastReason)) break outerYT;
      if (lastStatus !== "OK" && /unavailable|removed|deleted|does not exist/i.test(lastReason)) {
        if (!ytTerminalSeen.has(cl.id)) { ytTerminalSeen.add(cl.id); ytTerminalClients++; }
        if (ytTerminalClients >= 2) break outerYT;
      }
      if (lastStatus === "LOGIN_REQUIRED" && attempt === 0) continue;
      if (lastStatus !== "OK") break;
      const sd = d.streamingData || {};
      const fmts = [...sd.formats || [], ...sd.adaptiveFormats || []].filter((f) => f.url);
      const audio = fmts.filter((f) => (f.mimeType || "").startsWith("audio/mp4")).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
      const muxed = fmts.filter((f) => (f.mimeType || "").startsWith("video/mp4") && f.audioQuality && f.height);
      let variants = [];
      if (muxed.length || audio) {
        const byH = new Map();
        for (const f of muxed) if (f.height <= 1080 && (!byH.has(f.height) || (f.bitrate || 0) > (byH.get(f.height).bitrate || 0))) byH.set(f.height, { f, mux: false });
        if (audio) for (const f of fmts) {
          if (!(f.mimeType || "").startsWith("video/mp4") || !(f.mimeType || "").includes("avc1") || !f.height || f.height > 1080 || f.audioQuality) continue;
          const cur = byH.get(f.height);
          if (!cur) byH.set(f.height, { f, mux: true });
        }
        variants = [...byH.values()].sort((a, b) => b.f.height - a.f.height).map(({ f, mux }) => ({ url: f.url, label: f.height + "p MP4" + (mux ? " (sound added on your device)" : ""), quality: f.height, width: f.width || null, height: f.height, format: "MP4", size: (+f.contentLength || 0) + (mux ? (+audio.contentLength || 0) : 0) || null, bitrate: f.bitrate || null, watermark: null, kind: "video", platform: "youtube", needsMux: mux }));
        if (variants.some((v) => v.needsMux) && audio) {
          const audioIndex = variants.length;
          variants.forEach((v) => { if (v.needsMux) v.audioIndex = audioIndex; });
          variants.push({ url: audio.url, label: "Audio", quality: null, width: null, height: null, format: "M4A", size: +audio.contentLength || null, bitrate: audio.bitrate || null, watermark: null, kind: "audio", platform: "youtube" });
        }
      } else if (false) {
        const byH = new Map();
        for (const f of fmts) {
          if (!(f.mimeType || "").startsWith("video/mp4") || !(f.mimeType || "").includes("avc1") || !f.height || f.height > 1080) continue;
          if (!byH.has(f.height) || (f.bitrate || 0) > (byH.get(f.height).bitrate || 0)) byH.set(f.height, f);
        }
        variants = [...byH.values()].sort((a, b) => b.height - a.height).map((f) => ({ url: f.url, label: f.height + "p MP4 (sound added on your device)", quality: f.height, width: f.width || null, height: f.height, format: "MP4", size: (+f.contentLength || 0) + (+audio.contentLength || 0) || null, bitrate: f.bitrate || null, watermark: null, kind: "video", platform: "youtube", needsMux: true }));
        if (variants.length) {
          const audioIndex = variants.length;
          variants.forEach((v) => v.audioIndex = audioIndex);
          variants.push({ url: audio.url, label: "Audio", quality: null, width: null, height: null, format: "M4A", size: +audio.contentLength || null, bitrate: audio.bitrate || null, watermark: null, kind: "audio", platform: "youtube" });
        }
      }
      if (variants.length) {
        const thumbs = d.videoDetails?.thumbnail?.thumbnails || [];
        return { platform: "youtube", title: d.videoDetails?.title || "YouTube video", thumbnail: thumbs.length ? thumbs[thumbs.length - 1].url : null, duration: +d.videoDetails?.lengthSeconds || null, variants, noConvert: variants.some((v) => v.needsMux), _referer: "https://www.youtube.com/watch?v=" + id };
      }
      break;
    }
  }
  if (!/private|age|members|unavailable|removed|deleted/i.test(lastReason) && round < 2 && Date.now() < ytDeadline) await new Promise((r) => setTimeout(r, 700 * (round + 1)));
  else break;
  }
  if (/private|age|sign in to confirm your age|members/i.test(lastReason) || lastStatus === "LOGIN_REQUIRED" && /age/i.test(lastReason))
    throw new Error("YT_PRIVATE:This YouTube video is private, age-restricted or members-only, so it cannot be downloaded here. Only download videos you own or have permission for \\u2014 or upload your own file in our free tools.");
  if (lastStatus === "LOGIN_REQUIRED")
    throw new Error("YT_PRIVATE:YouTube is asking this server to sign in (bot check), so this video could not be loaded right now. Wait a few minutes and try again, or upload your own file in our free tools. Only download videos you own or have permission for.");
  throw new Error("YT_PRIVATE:YouTube could not load this video right now (" + (lastReason || lastStatus || "unavailable") + "). This is usually temporary \u2014 wait a few seconds and tap Download again. If it keeps failing, the video may be private, age-restricted or removed. Only download videos you own or have permission for \\u2014 or upload your own file in our free tools.");
}


// P2 pre-network shape tiers: known non-video surfaces fast-fail (zero upstream
// fetches, fixes instagram.com/explore/ returning unrelated media); unknown
// supported-host shapes get 1 attempt; known video/share forms unchanged.
function classifyShape(platform, u) {
  const p = u.pathname;
  if (platform === "instagram") {
    if (/\/(reel|reels|p|tv)\/[A-Za-z0-9_-]{5,30}\/?$/.test(p)) return "video";
    if (/^\/share\//.test(p)) return "video";
    if (p === "/" || /^\/(explore|accounts|direct|stories|_n|reels|p|tv|reel)\/?$/.test(p) ||
        /^\/(explore|accounts|direct|stories|_n)\//.test(p)) return "non-video";
    if (/^\/[A-Za-z0-9._]{1,30}\/?$/.test(p)) return "non-video"; // bare profile
    return "unknown";
  }
  if (platform === "facebook") {
    if (fbVideoIds(u.href).length) return "video";
    if (u.hostname === "fb.watch" || /^\/share\//.test(p) || p === "/plugins/video.php") return "video";
    if (p === "/" || /^\/(login|search|events|marketplace|gaming|watch\/?$)/.test(p)) return "non-video";
    return "unknown"; // e.g. /<page>/, group permalink: 1 crawler attempt
  }
  if (platform === "tiktok") {
    if (/\/video\/\d{15,25}/.test(p)) return "video";
    if (/^(vm|vt)\.tiktok\.com$/.test(u.hostname) || /^\/t\/[A-Za-z0-9_-]+\/?$/.test(p)) return "video";
    if (p === "/" || /^\/@[^/]+\/?$/.test(p) || /^\/(discover|following|foryou|live)\b/.test(p)) return "non-video";
    return "unknown";
  }
  return "video";
}
async function readCapped(r, cap) {
  if (!r.body || !r.body.getReader) return (await r.text()).slice(0, cap);
  const reader = r.body.getReader(); const dec = new TextDecoder();
  let out = "", seen = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    seen += value.byteLength;
    out += dec.decode(value, { stream: true });
    if (seen >= cap) { try { await reader.cancel(); } catch {} break; }
  }
  out += dec.decode();
  return out.slice(0, cap);
}
async function resolve(urlStr) {
  const urlMatch = String(urlStr || "").match(/https:\/\/[^\s"'<>]+/);
  if (urlMatch) urlStr = urlMatch[0].replace(/[).,]+$/, "");
  let u;
  try {
    u = new URL(urlStr);
  } catch {
    throw new Error("Invalid URL");
  }
  u.username = "";
  u.password = "";
  u.hash = "";
  if (u.protocol !== "https:" || (u.port && u.port !== "443") || !allowed(u.hostname, PAGE_HOSTS)) throw new Error("Only public TikTok, Facebook, Instagram or YouTube links are supported.");
  const platform = platformOf(u);
  if (platform === "youtube") return resolveYouTube(u);
  const shape = classifyShape(platform, u);
  if (shape === "non-video") throw new Error("Invalid URL");
  const attemptCap = shape === "unknown" ? 1 : 28;
  const resolveDeadline = Date.now() + 12000; // P2 overall resolve budget
  if (platform === "facebook" && u.hostname === "facebook.com") u.hostname = "www.facebook.com";
  const attempts = [u.href];
  const MOBILE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1";
  const ANDROID_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
  const GOOGLE_UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
  let ttId = "";
  if (platform === "tiktok") {
    ttId = (u.pathname.match(/\/video\/(\d{15,25})/) || [])[1] || "";
    attempts.length = 0;
    attempts.push({ url: u.href, ua: MOBILE_UA }, u.href, { url: u.href, ua: ANDROID_UA }, { url: u.href, ua: GOOGLE_UA });
    if (ttId) attempts.push(
      { url: `https://www.tiktok.com/embed/v2/${ttId}`, ua: MOBILE_UA },
      { url: `https://m.tiktok.com/v/${ttId}.html`, ua: MOBILE_UA });
  }
  if (platform === "instagram") {
    const code = (u.pathname.match(/\/(?:reel|reels|p|tv)\/([^/]+)/) || [])[1];
    if (code) {
      attempts.length = 0;
      attempts.push(
        { url: `https://www.instagram.com/reel/${code}/`, ua: GOOGLE_UA },
        { url: `https://www.instagram.com/reel/${code}/embed/captioned/`, ua: MOBILE_UA },
        { url: `https://www.instagram.com/p/${code}/`, ua: GOOGLE_UA },
        { url: `https://www.instagram.com/reel/${code}/embed/`, ua: MOBILE_UA },
        { url: u.href, ua: MOBILE_UA }, u.href,
        { url: `https://www.instagram.com/p/${code}/embed/captioned/`, ua: MOBILE_UA },
        { url: `https://www.instagram.com/reel/${code}/?__a=1&__d=dis`, ua: MOBILE_UA },
        { url: `https://www.instagram.com/reel/${code}/`, ua: "facebookexternalhit/1.1" },
        { url: `https://www.instagram.com/p/${code}/embed/`, ua: GOOGLE_UA },
        { url: `https://www.instagram.com/tv/${code}/`, ua: GOOGLE_UA });
    }
  }
  let fbCanonicalId = "";
  if (platform === "facebook") {
    const vid = fbVideoIds(u.href)[0];
    if (vid) {
      fbCanonicalId = vid;
      attempts.push(...fbSurfaces(vid));
      attempts.push({ url: u.href, ua: FB_CRAWLER_UA });
    } else {
      for (const h of ["m.facebook.com", "web.facebook.com", "mbasic.facebook.com"]) {
        const c = new URL(u.href);
        c.hostname = h;
        attempts.push(c.href);
      }
      attempts.unshift({ url: u.href, ua: FB_CRAWLER_UA }, { url: u.href, ua: "Googlebot/2.1 (+http://www.google.com/bot.html)" });
    }
    attempts.push(u.href);
    // P2: dropped #cs2/#cs3 fragment repeats (fragments are never sent to the
    // server = identical requests). One plain Googlebot-UA attempt kept for
    // the id branch, which otherwise lacks that UA.
    if (fbCanonicalId) attempts.push({ url: u.href, ua: "Googlebot/2.1 (+http://www.google.com/bot.html)" });
  }
  let lastErr = "";
  let igGated = false;
  const igTerminalSurfaces = new Set(); // P2 concordant early-stop
  let attemptNo = 0;
  let fbFallback = null;
  const tried = /* @__PURE__ */ new Set();
  for (let ai = 0; ai < attempts.length && ai < 28 && attemptNo < attemptCap; ai++) {
    const entry = attempts[ai];
    const target = typeof entry === "string" ? entry : entry.url;
    const forcedUa = typeof entry === "string" ? "" : entry.ua || "";
    const triedKey = target + "|" + forcedUa;
    if (tried.has(triedKey)) continue;
    tried.add(triedKey);
    const budgetMs = Math.min(4000, resolveDeadline - Date.now());
    if (budgetMs < 300) break;
    attemptNo++;
    const attemptCtrl = new AbortController();
    const attemptTimer = setTimeout(() => attemptCtrl.abort(), budgetMs);
    try {
      const mobileUA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1";
      const androidUA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
      const ua = forcedUa || (platform === "tiktok" ? UA : platform === "facebook" ? [mobileUA, UA, androidUA][(attemptNo - 1) % 3] : mobileUA);
      const r = await safeFetch(target, { headers: { "user-agent": ua, "accept-language": "en-US,en;q=0.9", "accept": "text/html,application/xhtml+xml" }, signal: attemptCtrl.signal }, PAGE_HOSTS);
      const finalHost = new URL(r._finalUrl || r.url || target).hostname;
      if (!allowed(finalHost, PAGE_HOSTS)) {
        lastErr = "Redirected outside platform";
        continue;
      }
      const ct = r.headers.get("content-type") || "";
      if (ct.includes("video/")) {
        const directOk = platform !== "facebook" || target === u.href || (fbCanonicalId && target.includes(fbCanonicalId));
        if (directOk) return { platform, title: "video", thumbnail: null, duration: null, variants: [{ url: r._finalUrl || r.url, label: "MP4 \u2014 source quality", quality: null, width: null, height: null, format: "MP4", watermark: null }] };
        lastErr = "Redirected to a different video";
        continue;
      }
      const html = await readCapped(r, 4e6); // P2: streamed 4MB cap under attempt deadline
      if (/login|log in/i.test(html.slice(0, 3e3)) && platform === "instagram" && !html.includes("og:video")) lastErr = "Instagram login wall for this post";
      if (platform === "instagram" && html.includes('"if_not_gated_logged_out":null') && /gating_ruling|Age-restricted/i.test(html)) igGated = true;
      const finalUrl = r._finalUrl || r.url || target;
      if (platform === "facebook" && !fbCanonicalId && forcedUa) {
        // Only a crawler attempt may establish the canonical id (from its
        // redirect chain / og:url). Page-body ids are related videos and
        // must never become the target (wrong-video bug, 25 Dec 2026).
        const redirIds = fbVideoIds([...r._redirects || [], finalUrl].join(" "));
        const ogM = html.match(/property=["']og:url["'][^>]+content=["']([^"']+)["']/i) || html.match(/content=["']([^"']+)["'][^>]+property=["']og:url["']/i);
        const ogIds = ogM ? fbVideoIds(ogM[1]) : [];
        fbCanonicalId = redirIds[0] || ogIds[0] || "";
        if (fbCanonicalId) for (const c of fbSurfaces(fbCanonicalId))
          if (!attempts.some((a) => (typeof a === "string" ? a : a.url) === c)) attempts.push(c);
      }
      if (platform === "tiktok") {
        const fid = (finalUrl.match(/\/video\/(\d{15,25})/) || [])[1] || "";
        if (fid && !ttId) {
          ttId = fid;
          for (const c of [{ url: finalUrl.split("?")[0], ua: MOBILE_UA }, { url: `https://www.tiktok.com/embed/v2/${ttId}`, ua: MOBILE_UA }])
            if (!attempts.some((a) => (typeof a === "string" ? a : a.url) === c.url && (typeof a === "string" ? "" : a.ua) === c.ua)) attempts.push(c);
        }
      }
      const out = extract(html, platform, platform === "facebook" ? fbCanonicalId : platform === "tiktok" ? ttId : "", finalUrl);
      const cookie = r._cookie || (r.headers.get("set-cookie") || "").split(/,(?=[^;]+?=)/).map((c) => c.split(";")[0]).join("; ");
      if (platform === "facebook") {
        let queued = 0;
        if (fbCanonicalId) for (const c of fbSurfaces(fbCanonicalId))
          if (![...tried].some((k) => k.startsWith(c + "|")) && !attempts.some((a) => (typeof a === "string" ? a : a.url) === c)) { attempts.push(c); queued++; }
        if (out.variants.length) {
          if (queued && !fbFallback) fbFallback = { platform, ...out, _cookie: cookie, _referer: target };
          else return { platform, ...out, _cookie: cookie, _referer: target };
        }
        if (/\/share\//.test(u.pathname) && !attempts.some((a) => (typeof a === "string" ? a : a.url) === u.href)) attempts.push(u.href);
      } else if (out.variants.length) return { platform, ...out, _cookie: cookie, _referer: target };
      lastErr = r.status === 404 ? "Post not found or private" : lastErr || "No public video source found (private, login-walled, or platform changed its page)";
      // P2: stop after gated/login/404 evidence from 2 distinct IG surfaces
      // (deterministic gated message; eligible reels get >=2 surfaces first).
      if (platform === "instagram") {
        const surface = (() => { try { return new URL(target).pathname.replace(/\/[A-Za-z0-9_-]{5,30}(\/|$)/, "/<code>$1"); } catch { return target; } })();
        const loginWall = /login|log in/i.test(html.slice(0, 3e3)) && !html.includes("og:video");
        if (igGated || r.status === 404 || loginWall) igTerminalSurfaces.add(surface);
        if (igTerminalSurfaces.size >= 2) break;
      }
    } catch (e) {
      lastErr = e.message;
    } finally {
      clearTimeout(attemptTimer);
    }
  }
  if (fbFallback) return fbFallback;
  if (platform === "tiktok") throw new Error("TT_PRIVATE:This TikTok video could not be loaded. It may be private, deleted, region-restricted, or the share link has expired. Copy the link again from the original video, or upload your own file in our free tools.");
  if (platform === "instagram" && igGated) throw new Error("IG_PRIVATE:Instagram has age/audience-restricted this reel, so it only plays for a logged-in account that passes its age check — no public download link exists for our server, and we never ask for your password or cookies. Private Video Help: if it is your own/permitted video, save it in the Instagram app (or screen-record it) and upload the file to our free tools; or ask the creator to remove the age restriction / share the original file, then paste the link again.");
  if (platform === "instagram") throw new Error("IG_PRIVATE:Instagram shows this post but does not give our server a public video file for it (some public reels are withheld from servers). It may also be private, deleted, or login-walled. Use Private Video Help below, save your own video in the Instagram app and upload the file to our free tools, or copy the link again from the original post.");
  if (platform === "facebook" && (fbCanonicalId || /\/share\//.test(u.pathname))) throw new Error("FB_PRIVATE:This Facebook video looks private or restricted (not public), or the share link has expired, so our server cannot load it. Use Private Video Help below: make the post Public and retry, or save your own video in the Facebook app and upload the file to our free tools.");
  throw new Error(lastErr || "Could not retrieve this video");
}
__name(resolve, "resolve");
async function sha256hex(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
__name(sha256hex, "sha256hex");
function timingSafeEq(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
__name(timingSafeEq, "timingSafeEq");
var SESSION_TTL = 7 * 86400; // 7-day absolute session (batch1 P1 fix; was 400d)
// In-isolate logout denylist: jti (or legacy token hash) -> expiry ms. Checked in
// sessionInfo(), which labAuthMethod() calls. LIMIT: per-isolate only -- KV is not
// bound, so a copied cookie may still work on a different isolate until exp (<=7d).
var revokedSessions = /* @__PURE__ */ new Map();
function pruneRevoked() { const now = Date.now(); for (const [k, v] of revokedSessions) if (v <= now) revokedSessions.delete(k); }
var PUBLIC_ROUTES = /* @__PURE__ */ new Set(["/", "/index.html", "/tiktok-video-downloader", "/facebook-video-downloader", "/instagram-reels-downloader", "/youtube-video-downloader", "/video-splitter", "/video-converter", "/video-watermark", "/video-trimmer", "/video-compressor", "/video-to-mp3", "/video-thumbnail-extractor", "/video-merger", "/video-to-gif", "/photo-tools", "/blog", "/faq", "/dmca", "/cookie-policy", "/about", "/contact", "/privacy", "/terms", "/offline", "/manifest.webmanifest", "/sw.js", "/robots.txt", "/sitemap.xml", "/guides/tiktok-downloader", "/guides/facebook-downloader", "/guides/instagram-downloader", "/guides/video-splitter", "/guides/watermark", "/guides/troubleshooting"]);
var ADMIN_ROUTES = /* @__PURE__ */ new Set(["/lab", "/lab.html", "/lab-dashboard", "/lab-dashboard.html", "/owner-login", "/owner-login.html", "/owner-logout", "/lab-login"]);
function loginPath(env) {
  const v = String(env?.LAB_OWNER_LOGIN_PATH || "").trim();
  return /^\/[A-Za-z0-9][A-Za-z0-9_-]{7,63}$/.test(v) && !PUBLIC_ROUTES.has(v) && !ADMIN_ROUTES.has(v) && !v.startsWith("/lab") && !v.startsWith("/owner-") && !v.startsWith("/api/") ? v : "/owner-login";
}
__name(loginPath, "loginPath");
var loginHits = /* @__PURE__ */ new Map();
function loginRate(ip) {
  const now = Date.now();
  const a = (loginHits.get(ip) || []).filter((t) => now - t < 9e5);
  a.push(now);
  loginHits.set(ip, a);
  return a.length <= 10;
}
__name(loginRate, "loginRate");
var b64u = /* @__PURE__ */ __name((b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), "b64u");
var b64uDec = /* @__PURE__ */ __name((s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), "b64uDec");
async function pbkdf2(password, salt, iter) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, key, 256));
}
__name(pbkdf2, "pbkdf2");
async function verifyPassword(password, stored) {
  try {
    const [alg, iter, saltB64, hashB64] = String(stored || "").split("$");
    if (alg !== "pbkdf2-sha256") return false;
    const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
    const expected = Uint8Array.from(atob(hashB64), (c) => c.charCodeAt(0));
    const got = await pbkdf2(password, salt, Math.min(Math.max(parseInt(iter, 10) || 1e5, 1), 1e5));
    if (got.length !== expected.length) return false;
    let d = 0;
    for (let i = 0; i < got.length; i++) d |= got[i] ^ expected[i];
    return d === 0;
  } catch {
    return false;
  }
}
__name(verifyPassword, "verifyPassword");
async function hmac(secret, data) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
}
__name(hmac, "hmac");
async function makeSession(env) {
  const jti = (globalThis.crypto?.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("")); const payload = b64u(new TextEncoder().encode(JSON.stringify({ sub: String(env.LAB_OWNER_EMAIL).toLowerCase(), jti, iat: Math.floor(Date.now() / 1e3), exp: Math.floor(Date.now() / 1e3) + SESSION_TTL })));
  return payload + "." + await hmac(String(env.LAB_SESSION_SECRET), payload);
}
__name(makeSession, "makeSession");
async function sessionInfo(req, env) {
  if (!env?.LAB_OWNER_EMAIL || !env?.LAB_SESSION_SECRET) return null;
  const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)lab_session=([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)/);
  if (!m) return null;
  try {
    const [payload, sig] = m[1].split(".");
    if (!timingSafeEq(sig, await hmac(String(env.LAB_SESSION_SECRET), payload))) return null;
    const data = JSON.parse(new TextDecoder().decode(b64uDec(payload)));
    pruneRevoked();
    if ((data.jti && revokedSessions.has(String(data.jti))) || revokedSessions.has(await sha256hex(m[1]))) return null;
    return data.exp > Date.now() / 1e3 && timingSafeEq(String(data.sub || ""), String(env.LAB_OWNER_EMAIL).toLowerCase()) ? data : null;
  } catch {
    return null;
  }
}
__name(sessionInfo, "sessionInfo");
async function sessionAuthorized(req, env) {
  return !!await sessionInfo(req, env);
}
__name(sessionAuthorized, "sessionAuthorized");
async function revokeSession(req, env) {
  try {
    const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)lab_session=([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)/);
    if (!m || !env?.LAB_SESSION_SECRET) return;
    const [payload, sig] = m[1].split(".");
    if (!timingSafeEq(sig, await hmac(String(env.LAB_SESSION_SECRET), payload))) return;
    const data = JSON.parse(new TextDecoder().decode(b64uDec(payload)));
    const until = Math.min((+data.exp || 0) * 1e3, Date.now() + SESSION_TTL * 1e3);
    if (until <= Date.now()) return;
    if (data.jti) revokedSessions.set(String(data.jti), until);
    revokedSessions.set(await sha256hex(m[1]), until);
    if (revokedSessions.size > 500) pruneRevoked();
  } catch {}
}
__name(revokeSession, "revokeSession");
async function labAuthMethod(req, env) {
  if (await sessionAuthorized(req, env)) return "owner-login";
  if (env?.LAB_OWNER_EMAIL && env?.LAB_ACCESS_TEAM_DOMAIN && env?.LAB_ACCESS_AUD && req.headers.get("cf-access-jwt-assertion")) {
    try {
      const jwt = req.headers.get("cf-access-jwt-assertion");
      const [h, p, s] = jwt.split(".");
      const dec = /* @__PURE__ */ __name((x) => JSON.parse(atob(x.replace(/-/g, "+").replace(/_/g, "/"))), "dec");
      const head = dec(h), pay = dec(p);
      if (head.alg === "RS256" && pay.exp > Date.now() / 1e3 && [].concat(pay.aud).includes(env.LAB_ACCESS_AUD) && timingSafeEq(String(pay.email || "").toLowerCase(), String(env.LAB_OWNER_EMAIL).toLowerCase())) {
        const certs = await (await fetch(`https://${env.LAB_ACCESS_TEAM_DOMAIN}.cloudflareaccess.com/cdn-cgi/access/certs`)).json();
        const jwk = (certs.keys || []).find((k) => k.kid === head.kid);
        if (jwk) {
          const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
          const sig = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
          if (await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, new TextEncoder().encode(h + "." + p))) return "cloudflare-access";
        }
      }
    } catch {
    }
  }
  if (env?.LAB_OWNER_TOKEN) {
    const cookie = req.headers.get("cookie") || "";
    const m = cookie.match(/(?:^|;\s*)lab_auth=([a-f0-9]{64})/);
    if (m && timingSafeEq(m[1], await sha256hex(String(env.LAB_OWNER_TOKEN)))) return "owner-token";
  }
  return null;
}
__name(labAuthMethod, "labAuthMethod");
async function labAuthorized(req, env) {
  return !!await labAuthMethod(req, env);
}
__name(labAuthorized, "labAuthorized");
function labForbidden() {
  return secure(new Response('<!doctype html><meta name="robots" content="noindex,nofollow"><title>403</title><h1>403 \u2014 Private</h1><p>Owner only.</p>', { status: 403, headers: { "content-type": "text/html", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow, noarchive" } }));
}
__name(labForbidden, "labForbidden");
function sameOriginPost(req, url) {
  const sfs = (req.headers.get("sec-fetch-site") || "").toLowerCase();
  if (sfs === "cross-site") return false;
  const origin = req.headers.get("origin");
  if (origin && origin !== "null") {
    let h = "";
    try {
      h = new URL(origin).host;
    } catch {
      return false;
    }
    return h === url.host;
  }
  const referer = req.headers.get("referer");
  if (referer) {
    let h = "";
    try {
      h = new URL(referer).host;
    } catch {
      return false;
    }
    return h === url.host;
  }
  return true;
}
__name(sameOriginPost, "sameOriginPost");
var resolveCache = /* @__PURE__ */ new Map();
var clonePlain = /* @__PURE__ */ __name((o) => JSON.parse(JSON.stringify(o)), "clonePlain");
var resolveNegCache = /* @__PURE__ */ new Map(); // P2: gated/private/not-found, 90s
var resolveInflight = /* @__PURE__ */ new Map(); // P2: coalesce concurrent duplicates
async function resolveCached(src, force = false) {
  const ytM = String(src).match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/);
  const igM = String(src).match(/instagram\.com\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]{5,30})/);
  const ttM = String(src).match(/tiktok\.com\/(?:@[^/]+\/video\/(\d{15,25})|(?:vm|vt)\.tiktok\.com\/([A-Za-z0-9_-]+))/);
  const fbM = /facebook\.com|fb\.watch/.test(String(src)) ? fbVideoIds(String(src))[0] : "";
  const key = ytM ? "yt:" + ytM[1] : igM ? "ig:" + igM[1] : ttM ? "tt:" + (ttM[1] || ttM[2]) : fbM ? "fb:" + fbM : src;
  const ttl = ytM ? 18e5 : 48e4;
  const now = Date.now(), hit = resolveCache.get(key);
  if (!force && hit && now - hit.at < ttl) return clonePlain(hit.data);
  if (!force) {
    const neg = resolveNegCache.get(key);
    if (neg && now - neg.at < 9e4) throw new Error(neg.message);
    const flying = resolveInflight.get(key);
    if (flying) return clonePlain(await flying);
  }
  const job = (async () => {
    try {
      const data = clonePlain(await resolve(src));
      resolveCache.set(key, { at: Date.now(), data });
      resolveNegCache.delete(key);
      if (resolveCache.size > 50) {
        for (const [k, v] of resolveCache) if (Date.now() - v.at >= 18e5) resolveCache.delete(k);
      }
      return data;
    } catch (e) {
      // Only terminal gated/private/not-found outcomes are negative-cached;
      // transient network/timeout errors never are.
      if (/^(FB|YT|TT|IG)_PRIVATE:/.test(String(e && e.message || ""))) {
        resolveNegCache.set(key, { at: Date.now(), message: e.message });
        if (resolveNegCache.size > 200) for (const [k, v] of resolveNegCache) if (Date.now() - v.at >= 9e4) resolveNegCache.delete(k);
      }
      throw e;
    } finally {
      if (resolveInflight.get(key) === job) resolveInflight.delete(key);
    }
  })();
  if (!force) resolveInflight.set(key, job);
  return clonePlain(await job);
}
__name(resolveCached, "resolveCached");
// Signed short-lived download tokens: a successful resolve hands the browser a
// token naming the exact resolved media URL(s), so /api/download never has to
// re-resolve (resolve cache is per-isolate; intermittent FB posts fail on
// re-resolve). Token binds quality + admin/convertOnly flags; 15 min expiry.
function dlSecret(env) { return String(env?.LAB_SESSION_SECRET || "cleansave-dl-token"); }
async function makeDlToken(env, v, meta) {
  const payload = b64u(new TextEncoder().encode(JSON.stringify({
    u: v.url, q: v.quality || null, k: v.kind || "video",
    alts: (meta.alts || []).slice(0, 3), au: meta.audioUrl || null,
    adm: meta.isAdmin ? 1 : 0, co: meta.convertOnly ? 1 : 0,
    ref: meta.referer || "", src: String(meta.src || "").slice(0, 500), title: String(meta.title || "video").slice(0, 120),
    exp: Math.floor(Date.now() / 1e3) + 900
  })));
  return payload + "." + await hmac(dlSecret(env), "dl:" + payload);
}
__name(makeDlToken, "makeDlToken");
async function verifyDlToken(env, t) {
  try {
    if (!t || t.length > 32768) return null;
    const [payload, sig] = String(t).split(".");
    if (!payload || !sig) return null;
    if (!timingSafeEq(sig, await hmac(dlSecret(env), "dl:" + payload))) return null;
    const d = JSON.parse(new TextDecoder().decode(b64uDec(payload)));
    if (!d || d.exp < Date.now() / 1e3 || typeof d.u !== "string") return null;
    const uu = new URL(d.u);
    if (uu.protocol !== "https:" || !allowed(uu.hostname, MEDIA_HOSTS)) return null;
    d.alts = (Array.isArray(d.alts) ? d.alts : []).filter((a) => {
      try { const x = new URL(a.u); return x.protocol === "https:" && allowed(x.hostname, MEDIA_HOSTS); } catch { return false; }
    });
    if (d.au) { const x = new URL(d.au); if (x.protocol !== "https:" || !allowed(x.hostname, MEDIA_HOSTS)) d.au = null; }
    return d;
  } catch { return null; }
}
__name(verifyDlToken, "verifyDlToken");
function friendlyError(e, fallback) {
  const m = String(e && e.message || e || "");
  if (/^(FB|YT|TT|IG)_PRIVATE:/.test(m)) return m.slice(11);
  if (/Only public TikTok/i.test(m)) return "Only public TikTok, Facebook, Instagram or YouTube links are supported.";
  if (/Invalid URL|does not look valid/i.test(m)) return "That link does not look valid. Copy the link again from the original post and paste it here.";
  if (/login|private|not found|unavailable|Could not retrieve|no public|403|404/i.test(m)) return fallback || "This video could not be loaded. It may be private or login-walled. Open the original post, copy its link again, and try once more.";
  return fallback || "This video could not be loaded right now. Wait a few seconds and tap Download again, or paste the link again.";
}
__name(friendlyError, "friendlyError");
function playbackIndex(variants) {
  let best = -1, bestQ = Infinity;
  variants.forEach((v, i) => {
    if (v.kind === "audio") return;
    const q = v.quality || 720;
    if (q < bestQ) {
      bestQ = q;
      best = i;
    }
  });
  return best < 0 ? 0 : best;
}
__name(playbackIndex, "playbackIndex");
async function streamMedia(req, src, idx) {
  const d = await resolveCached(src);
  const order = [d.variants[idx], ...d.variants.filter((_, i) => i !== idx)].filter((v) => v && v.kind !== "audio");
  const range = req.headers.get("range");
  let lastStatus = 0, lastErr = "";
  for (const v of order) {
    let uu;
    try {
      uu = new URL(v.url);
    } catch {
      continue;
    }
    if (uu.protocol !== "https:" || !allowed(uu.hostname, MEDIA_HOSTS)) continue;
    const hdrs = { "user-agent": UA, "referer": d._referer || "https://www.tiktok.com/" };
    if (range) hdrs.range = range;
    if (d._cookie && /(^|\.)(facebook|instagram|tiktok)\.com$/i.test(uu.hostname)) hdrs.cookie = d._cookie;
    try {
      const r = await safeFetch(uu.href, { headers: hdrs }, MEDIA_HOSTS);
      lastStatus = r.status;
      const ct = r.headers.get("content-type") || "";
      if ((r.ok || r.status === 206) && (ct.includes("video") || ct.includes("octet-stream") || ct.includes("mp4")) && allowed(new URL(r._finalUrl || r.url || uu.href).hostname, MEDIA_HOSTS)) {
        const h = { "content-type": "video/mp4", "cache-control": "no-store", "accept-ranges": r.headers.get("accept-ranges") || "bytes" };
        for (const k of ["content-length", "content-range"]) if (r.headers.get(k)) h[k] = r.headers.get(k);
        return secure(new Response(limitStream(r.body), { status: r.status, headers: h }));
      }
      lastErr = "source status " + r.status + " " + ct;
    } catch (e) {
      lastErr = e.message;
    }
  }
  return json({ error: "This video could not be played right now. Please try again in a few seconds." }, 502);
}
__name(streamMedia, "streamMedia");
async function slideSession(req, env, res) {
  try {
    const u = new URL(req.url);
    if (u.pathname.startsWith("/api/") || req.method !== "GET" || res.status >= 400 || res.headers.get("set-cookie")) return res;
    const info = await sessionInfo(req, env);
    return res; // 7-day absolute expiry: no sliding reissue (batch1 P1)
    if (!info) return res;
    const h = new Headers(res.headers);
    h.append("set-cookie", `lab_session=${await makeSession(env)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_TTL}`);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  } catch {
    return res;
  }
}
__name(slideSession, "slideSession");
var worker_default = {
  async fetch(req, env) {
    try {
      const res = await handle(req, env);
      return await slideSession(req, env, res);
    } catch (e) {
      console.error("worker error", e && e.message);
      const u = new URL(req.url);
      if (u.pathname === loginPath(env) && req.method === "POST") return secure(new Response(null, { status: 303, headers: { location: loginPath(env) + "?error=1", "cache-control": "no-store" } }));
      return json({ error: "Temporary error, please retry" }, 500);
    }
  }
};
async function handle(req, env) {
  const url = new URL(req.url);
  // Canonicalize repeated slashes BEFORE auth/ASSETS so //lab, ///lab,
  // //lab-dashboard, //owner-login, //api/lab/... cannot bypass exact-path
  // auth checks and then be normalized by ASSETS into private pages.
  let csCanon = false;
  if (/\/{2,}/.test(url.pathname)) { url.pathname = url.pathname.replace(/\/{2,}/g, "/"); csCanon = true; }
  if (url.protocol === "http:" && !["localhost", "127.0.0.1"].includes(url.hostname)) {
    url.protocol = "https:";
    return secure(Response.redirect(url.href, 308));
  }
  if ((url.hostname === "www.cleansaveapp.com" || url.hostname === "cleansave-downloader.sharp-drive.workers.dev") && (req.method === "GET" || req.method === "HEAD") && PUBLIC_ROUTES.has(url.pathname) && !["/sw.js","/manifest.webmanifest","/offline","/robots.txt","/sitemap.xml"].includes(url.pathname)) {
    return secure(Response.redirect("https://cleansaveapp.com" + url.pathname + url.search, 301));
  }
  const ip = req.headers.get("cf-connecting-ip") || "local";
  if (req.method === "GET" && (url.pathname === "/ffmpeg-core/ffmpeg-core.js" || url.pathname === "/ffmpeg-core/ffmpeg-core.wasm")) {
    const file = url.pathname.endsWith(".wasm") ? "ffmpeg-core.wasm" : "ffmpeg-core.js";
    const up = await fetch("https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/" + file, { cf: { cacheEverything: true, cacheTtl: 31536e3 } });
    if (!up.ok) return secure(new Response("FFmpeg core unavailable", { status: 502, headers: { "cache-control": "no-store" } }));
    const h = new Headers({ "content-type": file.endsWith(".wasm") ? "application/wasm" : "text/javascript; charset=utf-8", "cache-control": "public, max-age=31536000, immutable", "cross-origin-resource-policy": "same-origin" });
    // Do not copy upstream content-length: fetch may decompress gzip, so the copied length can truncate the core.
    return secure(new Response(up.body, { status: 200, headers: h }), url);
  }
  const isPublicRoute = PUBLIC_ROUTES.has(url.pathname);
  const isLab = ADMIN_ROUTES.has(url.pathname) || url.pathname.startsWith("/lab/") || url.pathname.startsWith("/api/lab");
  if (url.pathname === loginPath(env) && req.method === "POST") {
    if (!loginRate(ip)) return json({ error: "Too many login attempts, wait 15 minutes" }, 429);
    if (!sameOriginPost(req, url)) return json({ error: "Cross-origin requests are not allowed" }, 403);
    const form = await req.formData().catch(() => null);
    const email = String(form?.get("email") || form?.get("username") || "").trim().toLowerCase();
    const password = String(form?.get("password") || "");
    const configured = !!(env?.LAB_OWNER_EMAIL && env?.LAB_OWNER_PASSWORD_HASH && env?.LAB_SESSION_SECRET);
    const ownerUser = String(env?.LAB_OWNER_USERNAME || "admin").toLowerCase();
    const emailOk = configured && (timingSafeEq(email, String(env.LAB_OWNER_EMAIL).toLowerCase()) || timingSafeEq(email, ownerUser));
    const pwOk = await verifyPassword(password, emailOk ? env.LAB_OWNER_PASSWORD_HASH : "pbkdf2-sha256$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
    if (emailOk && pwOk) {
      const session = await makeSession(env);
      return secure(new Response(null, { status: 303, headers: { location: "/", "set-cookie": `lab_session=${session}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_TTL}`, "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } }));
    }
    return secure(new Response(null, { status: 303, headers: { location: loginPath(env) + "?error=1", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } }));
  }
  if (req.method === "POST" && (url.pathname === "/owner-login" || url.pathname === "/owner-login.html") && url.pathname !== loginPath(env))
    return secure(new Response("Not found", { status: 404, headers: { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow, noarchive" } }));
  if (req.method === "GET" && (url.pathname === loginPath(env) || url.pathname === "/owner-login" || url.pathname === "/owner-login.html")) {
    if (url.pathname !== loginPath(env)) return secure(new Response("Not found", { status: 404, headers: { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow, noarchive" } }));
    if (await labAuthorized(req, env)) return secure(new Response(null, { status: 303, headers: { location: "/", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } }));
    if (!env?.ASSETS) return secure(new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } }));
    const r = await env.ASSETS.fetch(new Request(new URL("/owner-login", url), req));
    const h = new Headers(r.headers);
    h.set("cache-control", "no-store");
    h.set("x-robots-tag", "noindex, nofollow, noarchive");
    return withHashCSP(secure(new Response(r.body, { status: r.status, headers: h }), url), url);
  }
  if (url.pathname === "/owner-logout" && req.method === "POST") {
    if (!sameOriginPost(req, url)) return json({ error: "Cross-origin requests are not allowed" }, 403);
    await revokeSession(req, env);
    const h = new Headers({ location: "/", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" });
    h.append("set-cookie", "lab_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0");
    h.append("set-cookie", "lab_auth=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0");
    return secure(new Response(null, { status: 303, headers: h }));
  }
  if (url.pathname === "/lab-login" && req.method === "POST") {
    if (!sameOriginPost(req, url)) return json({ error: "Cross-origin requests are not allowed" }, 403);
    if (!rate(ip)) return json({ error: "Too many requests" }, 429);
    const form = await req.formData().catch(() => null);
    const tok = form?.get("token") || "";
    if (env?.LAB_OWNER_TOKEN && timingSafeEq(String(tok), String(env.LAB_OWNER_TOKEN))) {
      const h = await sha256hex(String(env.LAB_OWNER_TOKEN));
      return secure(new Response(null, { status: 303, headers: { location: "/", "set-cookie": `lab_auth=${h}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_TTL}`, "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } }));
    }
    return labForbidden();
  }
  if (isLab && !await labAuthorized(req, env)) return labForbidden();
  if (url.pathname === "/api/lab/info" && req.method === "GET") {
    const cf = req.cf || {};
    return json({
      ip: ip === "local" ? null : ip,
      country: cf.country || null,
      city: cf.city || null,
      region: cf.region || null,
      colo: cf.colo || null,
      asn: cf.asn || null,
      network: cf.asOrganization || null,
      httpProtocol: cf.httpProtocol || null,
      tlsVersion: cf.tlsVersion || null,
      auth: { owner: true, method: await labAuthMethod(req, env), platformAccounts: "none \u2014 synthetic screens, no platform login" },
      networks: { real: 1, simulated: 0, note: "All screens share this one real connection/IP. Different IPs require separate authorized devices/networks; none are faked." }
    });
  }
  if (url.pathname === "/api/lab/resolve" && req.method === "POST") {
    if (!sameOriginPost(req, url)) return json({ error: "Cross-origin requests are not allowed" }, 403);
    if (!(req.headers.get("content-type") || "").includes("application/json")) return json({ error: "Invalid request" }, 415);
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: "Invalid request" }, 400);
    }
    if (!body.url || typeof body.url !== "string" || body.url.length > 2e3) return json({ error: "Paste a video link" }, 400);
    try {
      const d = await resolveCached(body.url.trim());
      return json({
        platform: d.platform,
        title: d.title,
        thumbnail: d.thumbnail,
        playbackIndex: playbackIndex(d.variants),
        duration: d.duration || null,
        variants: d.variants.map((v, i) => ({ label: v.label, resolution: v.resolution || null, quality: v.quality, width: v.width || null, height: v.height || null, format: v.format || "MP4", size: v.size || null, bitrate: v.bitrate || null, watermark: v.watermark, kind: v.kind || "video", index: i }))
      });
    } catch (e) {
      return json({ error: friendlyError(e) }, 422);
    }
  }
  if (url.pathname === "/api/lab/stream" && req.method === "GET") {
    const src = url.searchParams.get("src") || "";
    const idx = Math.max(0, Math.min(10, parseInt(url.searchParams.get("i") || "0", 10) || 0));
    if (!src || src.length > 2e3) return json({ error: "Invalid link" }, 400);
    try {
      return await streamMedia(req, src, idx);
    } catch (e) {
      return json({ error: friendlyError(e, "Could not load this video right now. Please try again.") }, 422);
    }
  }
  if (url.pathname === "/api/splitter/fetch" && req.method === "POST") {
    if (!rate(ip)) return json({ error: "Too many requests, wait a minute" }, 429);
    if (!sameOriginPost(req, url)) return json({ error: "Cross-origin requests are not allowed" }, 403);
    if (!(req.headers.get("content-type") || "").includes("application/json")) return json({ error: "Invalid request" }, 415);
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: "Invalid request" }, 400);
    }
    const raw = String(body.url || "").trim();
    if (!raw || raw.length > 2e3) return json({ error: "Paste a video link" }, 400);
    let u;
    try {
      u = new URL(raw);
    } catch {
      return json({ error: "Invalid URL \u2014 paste a supported public link or upload the file instead." }, 422);
    }
    if (allowed(u.hostname, PAGE_HOSTS)) {
      try {
        const d = await resolveCached(raw);
        const isAdminSp = await labAuthorized(req, env);
        if (!isAdminSp) await probeVariantDimensions(d.variants, { referer: d._referer, cookie: d._cookie, platform: d.platform });
        const v = capVariants(d.variants, isAdminSp)[0];
        if (!v) return json({ error: "No public video source found. Upload the file instead." }, 422);
        const rr = await safeFetch(v.url, { headers: { "user-agent": UA, "referer": d._referer || raw } }, MEDIA_HOSTS);
        const ct = rr.headers.get("content-type") || "";
        const cl = rr.headers.get("content-length");
        if (!rr.ok || !(ct.includes("video") || ct.includes("octet-stream") || ct.includes("mp4"))) return json({ error: "That link did not return a video. Check it is public, or upload the file instead." }, 502);
        if (cl && +cl > 524288e3) return json({ error: "Video too large (500 MB limit for link import). Upload in parts or use a smaller file." }, 413);
        const h = { "content-type": "video/mp4", "cache-control": "no-store", "x-cleansave-title": encodeURIComponent(d.title || "video"), "x-cleansave-thumbnail": encodeURIComponent(d.thumbnail || "") };
        if (cl) h["content-length"] = cl;
        return secure(new Response(limitStream(rr.body), { headers: h }));
      } catch (e) {
        return json({ error: friendlyError(e, "Could not load this link right now.") + " Or upload the file instead." }, 422);
      }
    }
    const host = u.hostname.toLowerCase();
    const ip4Num = (ip) => ip.split(".").reduce((a, p) => (a << 8n) + BigInt(Number(p)), 0n);
    const ip6Num = (ip) => {
      ip = String(ip).toLowerCase(); if (ip.includes("%")) return null;
      const mapped = ip.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/); if (mapped && mapped[2].split('.').some((p) => (p.length > 1 && p.startsWith('0')) || Number(p) > 255)) return null;
      if (mapped) { const n = ip4Num(mapped[2]); ip = mapped[1] + (n >> 16n).toString(16) + ":" + (n & 0xffffn).toString(16); }
      if ((ip.match(/::/g) || []).length > 1) return null;
      const [l, r] = ip.split("::");
      const lp = l ? l.split(":") : [], rp = r ? r.split(":") : [];
      if ([...lp, ...rp].some((p) => !/^[0-9a-f]{1,4}$/.test(p))) return null;
      if (!ip.includes("::") && lp.length !== 8) return null;
      if (ip.includes("::") && lp.length + rp.length > 7) return null;
      const parts = ip.includes("::") ? [...lp, ...Array(8 - lp.length - rp.length).fill("0"), ...rp] : lp;
      if (parts.length !== 8) return null;
      return parts.reduce((a, p) => (a << 16n) + BigInt(parseInt(p || "0", 16)), 0n);
    };
    const inCidr = (n, base, bits, total) => n !== null && (n >> BigInt(total - bits)) === (base >> BigInt(total - bits));
    const V4_BLOCK = [["0.0.0.0",8],["10.0.0.0",8],["100.64.0.0",10],["127.0.0.0",8],["169.254.0.0",16],["172.16.0.0",12],["192.0.0.0",24],["192.0.2.0",24],["192.88.99.0",24],["192.168.0.0",16],["198.18.0.0",15],["198.51.100.0",24],["198.97.0.0",24],["203.0.113.0",24],["224.0.0.0",4],["240.0.0.0",4]];
    const V6_BLOCK = [["::",128],["::1",128],["64:ff9b::",96],["64:ff9b:1::",48],["100::",64],["2001::",32],["2001:2::",48],["2001:db8::",32],["2001:10::",28],["2001:20::",28],["2002::",16],["3fff::",20],["5f00::",16],["fc00::",7],["fe80::",10],["fec0::",10],["ff00::",8],["::ffff:0:0",96]];
    const isPrivateIP = (ip) => {
      ip = String(ip || "").toLowerCase().replace(/^\[|\]$/g, ""); if (ip.includes("%")) return true;
      if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) { if (ip.split(".").some((p) => p.length > 1 && p.startsWith("0") || Number(p) > 255)) return true; const n = ip4Num(ip); return V4_BLOCK.some(([b, bits]) => inCidr(n, ip4Num(b), bits, 32)); }
      if (ip.includes(":")) {
        const n = ip6Num(ip); if (n === null) return true;
        if (V6_BLOCK.some(([b, bits]) => inCidr(n, ip6Num(b), bits, 128))) {
          // ::ffff:0:0/96 is IPv4-mapped: block only if embedded IPv4 is special-use
          if ((n >> 32n) === 0xffffn) { const v4 = n & 0xffffffffn; return V4_BLOCK.some(([b, bits]) => inCidr(v4, ip4Num(b), bits, 32)); }
          return true;
        }
        return false;
      }
      return true;
    };
    const isPrivateHost = (h) => {
      h = String(h || "").toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
      return !h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".home.arpa") || /^\d+$/.test(h) || /^0x[0-9a-f]+$/i.test(h) || ((/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(":")) && isPrivateIP(h));
    };
    const resolvesPublic = async (h) => {
      h = String(h || "").toLowerCase().replace(/\.+$/, "");
      if (isPrivateHost(h)) return false;
      if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(":")) return !isPrivateIP(h);
      try {
        const answers = [];
        for (const type of ["A", "AAAA"]) {
          const r = await fetch("https://cloudflare-dns.com/dns-query?name=" + encodeURIComponent(h) + "&type=" + type, { headers: { accept: "application/dns-json" } });
          if (!r.ok) return false;
          const d = await r.json();
          for (const a of d.Answer || []) if (a.type === 1 || a.type === 28) answers.push(a.data);
        }
        return answers.length > 0 && answers.every((ip) => !isPrivateIP(ip));
      } catch { return false; }
    };
    const privateHost = isPrivateHost(host);
    if (u.protocol !== "https:" || (u.port && u.port !== "443") || u.username || u.password || privateHost || !(await resolvesPublic(host)) || !/\.(mp4|mov|webm|mkv|m4v)$/i.test(u.pathname))
      return json({ error: "Unsupported link. Paste a public TikTok/Facebook/Instagram link or a direct https .mp4/.mov/.webm video URL \u2014 or upload the file. DRM, login-walled and paywalled videos are not supported." }, 422);
    let cur = u.href;
    for (let hop = 0; hop <= 3; hop++) {
      const cu = new URL(cur);
      const ch = cu.hostname.toLowerCase();
      if (cu.protocol !== "https:" || (cu.port && cu.port !== "443") || cu.username || cu.password || isPrivateHost(ch) || !(await resolvesPublic(ch)))
        return json({ error: "Redirected to an unsupported host. Upload the file instead." }, 422);
      const rr = await fetch(cu.href, { redirect: "manual", headers: { "user-agent": UA } });
      if ([301, 302, 303, 307, 308].includes(rr.status)) {
        const loc = rr.headers.get("location");
        if (!loc) return json({ error: "That link could not be opened. Upload the file instead." }, 502);
        cur = new URL(loc, cu.href).href;
        continue;
      }
      const ct = rr.headers.get("content-type") || "";
      const cl = rr.headers.get("content-length");
      if (!rr.ok) return json({ error: "That link could not be opened. Check it is public, or upload the file instead." }, 502);
      if (!(ct.includes("video") || ct.includes("octet-stream") || ct.includes("mp4"))) return json({ error: "That link is not a direct video file. Upload the file instead." }, 422);
      if (cl && +cl > 524288e3) return json({ error: "Video too large (500 MB limit for link import)." }, 413);
      const name = decodeURIComponent(cu.pathname.split("/").pop() || "video.mp4");
      const h = { "content-type": ct.includes("video") ? ct : "video/mp4", "cache-control": "no-store", "x-cleansave-title": encodeURIComponent(name) };
      const limited = limitStream(rr.body);
      return secure(new Response(limited, { headers: h }));
    }
    return json({ error: "That link could not be opened. Upload the file instead." }, 502);
  }
  if (url.pathname === "/api/resolve" && req.method === "POST") {
    if (!rate(ip)) return json({ error: "Too many requests, wait a minute" }, 429);
    if (!sameOriginPost(req, url)) return json({ error: "Cross-origin requests are not allowed" }, 403);
    if (!(req.headers.get("content-type") || "").includes("application/json")) return json({ error: "Invalid request" }, 415);
    if (+(req.headers.get("content-length") || 0) > 8192) return json({ error: "Request too large" }, 413);
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: "Invalid request" }, 400);
    }
    if (!body.url || typeof body.url !== "string" || body.url.length > 2e3) return json({ error: "Paste a video link" }, 400);
    try {
      const _rd = await resolveCached(body.url.trim());

      const isAdmin = await labAuthorized(req, env);
      await probeVariantDimensions(_rd.variants, { referer: _rd._referer, cookie: _rd._cookie, platform: _rd.platform });
      const capped = capVariants(_rd.variants, isAdmin);
      const convertOnly = !capped.length && !isAdmin && _rd.variants.length ? _rd.variants.reduce((a, v) => (v.quality || 0) > (a.quality || 0) ? v : a, _rd.variants[0]) : null;
      if (!capped.length && !convertOnly) return json({ error: "This video could not be loaded right now. Wait a few seconds and tap Download again, or copy the link again from the original post." }, 422);
      const shown = capped.length ? capped : [convertOnly];
      await probeVariantSizes(shown, { referer: _rd._referer, cookie: _rd._cookie });
      const d = { ..._rd };
      delete d._cookie;
      delete d._referer;
      d.publicMaxQuality = isAdmin ? null : PUBLIC_MAX_QUALITY;
      // Real withheld variant only: a non-audio variant above the public cap
      // that capVariants actually withheld (never inferred from shown max).
      const _withheld = !isAdmin && capped.length ? _rd.variants.filter((v) => v.kind !== "audio" && (v.quality || 0) > PUBLIC_MAX_QUALITY).map((v) => v.quality) : [];
      d.withheldQuality = _withheld.length ? Math.max(..._withheld) : null;
      d.noConvert = !!_rd.noConvert;
      const _alts = shown.filter((x) => x.kind !== "audio").map((x) => ({ u: x.url, q: x.quality || null }));
      const _audioV = _rd.variants.find((x) => x.kind === "audio");
      d.variants = await Promise.all(shown.map(async (v) => ({ label: v.label, resolution: v.resolution || null, quality: v.quality, width: v.width || null, height: v.height || null, format: v.format || "MP4", size: v.size || null, bitrate: v.bitrate || null, watermark: v.watermark, kind: v.kind || "video", convertOnly: v === convertOnly, needsMux: !!v.needsMux, dimsVerified: !!v.dimsVerified, audioIndex: v.audioIndex ?? null, index: _rd.variants.indexOf(v), token: await makeDlToken(env, v, { alts: _alts.filter((a) => a.u !== v.url), audioUrl: v.needsMux && _audioV ? _audioV.url : null, isAdmin, convertOnly: v === convertOnly, referer: _rd._referer || "", src: body.url.trim(), title: _rd.title }) })));
      return json(d);
    } catch (e) {
      return json({ error: friendlyError(e) }, 422);
    }
  }
  if (url.pathname === "/api/download" && req.method === "GET") {
    if (!rate(ip)) return json({ error: "Too many requests" }, 429);
    const src = url.searchParams.get("src") || "";
    let idx = Math.max(0, Math.min(10, parseInt(url.searchParams.get("i") || "0", 10) || 0));
    if (src.length > 2e3) return json({ error: "Invalid link" }, 400);
    let media, cookie = "", referer = "https://www.tiktok.com/";
    let _d;
    const _tok = await verifyDlToken(env, url.searchParams.get("t") || "");
    const isAdminDlEarly = await labAuthorized(req, env);
    if (url.searchParams.get("part") === "audio" && !_tok?.au) return json({ error: "Audio part needs a fresh download option. Tap Download again." }, 403);
    if (_tok) {
      if ((_tok.q || 0) > PUBLIC_MAX_QUALITY && !isAdminDlEarly && !_tok.adm && !_tok.co)
        return json({ error: "Choose one of the direct quality options shown." }, 403);
      const _main = { url: _tok.u, quality: _tok.q, kind: _tok.k || "video" };
      _d = { title: _tok.title || "video", _referer: _tok.ref || "", _cookie: "",
        variants: [_main, ..._tok.alts.map((a) => ({ url: a.u, quality: a.q, kind: "video" })),
          ...(_tok.au ? [{ url: _tok.au, quality: null, kind: "audio" }] : [])] };
      referer = _tok.ref || referer;
    } else {
      try {
        _d = await resolveCached(src);
      } catch (e) {
        return json({ error: "Could not load this public video right now. Tap Download again in a few seconds, or paste the link again." }, 422);
      }
    }
    cookie = _d._cookie || "";
    referer = _d._referer || referer;
    const isAdminDl = isAdminDlEarly;
    if (_tok) idx = url.searchParams.get("part") === "audio" && _tok.au ? _d.variants.length - 1 : 0;
    if (!isAdminDl && !_tok) await probeVariantDimensions(_d.variants, { referer: _d._referer, cookie: _d._cookie, platform: _d.platform });
    const allowedVariants = _tok ? _d.variants.filter((v) => v.kind !== "audio") : capVariants(_d.variants, isAdminDl);
    const convertTarget = [720, 480, 360].includes(+url.searchParams.get("convert")) ? +url.searchParams.get("convert") : 0;
    const srcVariant = _d.variants[idx];
    const convertSource = !isAdminDl && convertTarget && srcVariant && (srcVariant.quality || 0) > convertTarget ? srcVariant : null;
    if (!allowedVariants.length && !convertSource && !(srcVariant && srcVariant.kind !== "audio")) return json({ error: "No direct download is available for this video." }, 403);
    if (!srcVariant) return json({ error: "That quality option expired. Tap Download again to refresh the options." }, 409);
    const chosen = url.searchParams.get("part") === "audio" && srcVariant?.kind === "audio" ? srcVariant : convertSource || (allowedVariants.includes(srcVariant) && srcVariant.kind !== "audio" ? srcVariant : !allowedVariants.length && srcVariant?.kind !== "audio" ? srcVariant : null);
    if (!chosen) return json({ error: "Choose one of the direct quality options shown." }, 403);
    const _order = [chosen, ...convertSource || chosen?.kind === "audio" ? [] : allowedVariants.filter((v) => v !== chosen && v.kind !== "audio" && (chosen.quality ? v.quality === chosen.quality : !v.quality))].filter(Boolean);
    let r = null, lastStatus = 0;
    const _uaRounds = [UA, "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1", FB_CRAWLER_UA];
    outer: for (const _ua of _uaRounds) {
    for (const v of _order) {
      media = v.url;
      let uu;
      try {
        uu = new URL(media);
      } catch {
        continue;
      }
      if (uu.protocol !== "https:" || !allowed(uu.hostname, MEDIA_HOSTS)) continue;
      const hdrs = { "user-agent": _ua, "referer": referer };
      const rangeHdr = req.headers.get("range");
      if (rangeHdr && /^bytes=\d+-\d*$/.test(rangeHdr)) hdrs.range = rangeHdr;
      if (cookie && /(^|\.)(facebook|instagram|tiktok)\.com$/i.test(uu.hostname)) hdrs.cookie = cookie;
      try {
        const rr = await safeFetch(uu.href, { headers: hdrs }, MEDIA_HOSTS);
        lastStatus = rr.status;
        const ctt = rr.headers.get("content-type") || "";
        if ((rr.ok || rr.status === 206) && (ctt.includes("video") || ctt.includes("audio") || ctt.includes("octet-stream") || ctt.includes("mp4")) && allowed(new URL(rr._finalUrl || rr.url || uu.href).hostname, MEDIA_HOSTS)) {
          r = rr;
          break outer;
        }
      } catch {
      }
    }
    }
    if (!r && _tok && _tok.src) {
      // Media URLs (TikTok especially) are bound to the guest cookie from the
      // resolve fetch; token has no cookie, so re-resolve fresh server-side
      // and retry once with that cookie + fresh variant URLs.
      try {
        const fresh = await resolveCached(_tok.src, true);
        await probeVariantDimensions(fresh.variants, { referer: fresh._referer, cookie: fresh._cookie, platform: fresh.platform });
        const _wantAudio = url.searchParams.get("part") === "audio";
        const fv = _wantAudio ? fresh.variants.filter((v) => v.kind === "audio") : fresh.variants.filter((v) => v.kind !== "audio" && (!_tok.q || v.quality === _tok.q || !v.quality));
        outer2: for (const _ua of _uaRounds) {
          for (const v of fv) {
            let uu; try { uu = new URL(v.url); } catch { continue; }
            if (uu.protocol !== "https:" || !allowed(uu.hostname, MEDIA_HOSTS)) continue;
            const hdrs = { "user-agent": _ua, "referer": fresh._referer || referer };
            const rangeHdr = req.headers.get("range");
            if (rangeHdr && /^bytes=\d+-\d*$/.test(rangeHdr)) hdrs.range = rangeHdr;
            if (fresh._cookie && /(^|\.)(facebook|instagram|tiktok)\.com$/i.test(uu.hostname)) hdrs.cookie = fresh._cookie;
            try {
              const rr = await safeFetch(uu.href, { headers: hdrs }, MEDIA_HOSTS);
              lastStatus = rr.status;
              const ctt = rr.headers.get("content-type") || "";
              if ((rr.ok || rr.status === 206) && (ctt.includes("video") || ctt.includes("audio") || ctt.includes("octet-stream") || ctt.includes("mp4"))) { r = rr; break outer2; }
            } catch {}
          }
        }
      } catch {}
    }
    if (!r) return json({ error: "This video could not be downloaded right now (source returned " + (lastStatus || "no response") + "). Wait a few seconds and tap Download again, or paste the link again." }, 502);
    const cl = r.headers.get("content-length");
    const cr = r.headers.get("content-range");
    const totalBytes = cr ? parseInt(cr.split("/")[1], 10) : +cl || 0;
    if (totalBytes > 524288e3) return json({ error: "Video too large" }, 413);
    const dh = { "content-type": chosen?.kind === "audio" ? "audio/mp4" : "video/mp4", "content-disposition": contentDisposition(url.searchParams.get("name") || _d.title || "video"), "cache-control": "no-store", "accept-ranges": "bytes" };
    if (cl && !r.headers.get("content-encoding")) dh["content-length"] = cl;
    if (cr && r.status === 206) dh["content-range"] = cr;
    return secure(new Response(limitStream(r.body), { status: r.status === 206 ? 206 : 200, headers: dh }));
  }
  if (["/api/resolve", "/api/splitter/fetch"].includes(url.pathname)) return json({ error: "Method not allowed" }, 405);
  if (url.pathname === "/api/download") return json({ error: "Method not allowed" }, 405);
  if (url.pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);
  if (req.method === "GET" && isPublicRoute && ["/blog", "/faq", "/dmca", "/cookie-policy"].includes(url.pathname)) {
    const pages = { "/cookie-policy": "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Cookie Policy | CleanSave</title><meta name=\"description\" content=\"Cookie Policy \u2014 how CleanSave uses cookies and local storage.\"><link rel=\"canonical\" href=\"https://cleansaveapp.com/cookie-policy\"><style>*{box-sizing:border-box}html,body{overflow-x:clip;max-width:100%}body{margin:0;font-family:Inter,system-ui,sans-serif;color:#17122b;background:#fbf9ff}.wrap{max-width:900px;margin:auto;padding:28px 20px 64px}nav{display:flex;gap:22px;align-items:center;padding:18px 0}nav a{color:#403a55;text-decoration:none;font-weight:750}.logo{font-size:24px;font-weight:900;color:#17122b}.logo b{color:#a21caf}h1{font-size:clamp(36px,6vw,56px);letter-spacing:-.04em}h2{margin-top:34px}p,li{color:#625b76;line-height:1.7}a{color:#a21caf}footer{border-top:1px solid #eee5ff;padding-top:22px;color:#8b849e}</style></head><body><div class=\"wrap\"><nav><a class=\"logo\" href=\"/\">Clean<b>Save</b></a><a href=\"/\">Home</a><a href=\"/#tools\">All Tools</a><a href=\"/blog\">Blog</a><a href=\"/faq\">FAQ</a><a href=\"/contact\">Contact</a></nav><h1>Cookie Policy</h1><p>Last updated: 20 December 2026.</p><h2>What we use</h2><p>CleanSave uses only essential cookies and browser local storage needed for the site and app to work, such as remembering your preferences, keeping the installed app shell available offline, and owner sign-in security. We do not use advertising or cross-site tracking cookies at this time.</p><h2>Third parties</h2><p>Our hosting and security provider may set essential cookies to protect the site from abuse. If we add analytics or advertising in future, this policy and our Privacy Policy will be updated first, and consent will be requested where required.</p><h2>Your choices</h2><p>You can clear cookies and site data in your browser settings at any time. Blocking essential storage may stop some features, such as offline mode or saved preferences, from working.</p><h2>Contact</h2><p>Questions: <a href=\"mailto:support@cleansaveapp.com\">support@cleansaveapp.com</a></p><footer>\u00a9 2026 CleanSave \u00b7 <a href=\"/privacy\">Privacy</a> \u00b7 <a href=\"/terms\">Terms</a> \u00b7 <a href=\"/dmca\">DMCA</a> \u00b7 <a href=\"/cookie-policy\">Cookie Policy</a></footer></div></body></html>", "/blog": "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Blog | CleanSave</title><meta name=\"description\" content=\"Blog \u2014 CleanSave free video downloader and tools.\"><style>*{box-sizing:border-box}html,body{overflow-x:clip;max-width:100%}body{margin:0;font-family:Inter,system-ui,sans-serif;color:#17122b;background:#fbf9ff}.wrap{max-width:900px;margin:auto;padding:28px 20px 64px}nav{display:flex;gap:22px;align-items:center;padding:18px 0}nav a{color:#403a55;text-decoration:none;font-weight:750}.logo{font-size:24px;font-weight:900;color:#17122b}.logo b{color:#a21caf}h1{font-size:clamp(36px,6vw,56px);letter-spacing:-.04em}h2{margin-top:34px}p,li{color:#625b76;line-height:1.7}.card{background:#fff;border:1px solid #eee5ff;border-radius:20px;padding:24px;margin:16px 0}a{color:#a21caf}footer{border-top:1px solid #eee5ff;padding-top:22px;color:#8b849e}@media(max-width:640px){.top{padding-top:env(safe-area-inset-top)!important}.nav{max-width:100%!important;min-width:0!important}.menu-btn{flex:0 0 42px!important;display:grid!important;place-items:center}.logo{min-width:0!important}html,body,main,footer,header{overflow-x:clip!important;max-width:100vw!important}.hero-grid{padding:18px 0 14px!important}h1{font-size:34px!important;margin:12px 0 10px!important}.lead{font-size:15px!important}.download-card{margin-top:16px!important}.ad-slot{display:none!important}@media(max-width:640px){.wrap{max-width:100%!important;padding-left:14px!important;padding-right:14px!important;box-sizing:border-box!important}.hero-grid{grid-template-columns:minmax(0,1fr)!important;max-width:100%!important}.hero,.download-card,.lead{min-width:0!important;max-width:100%!important;box-sizing:border-box!important}h1{font-size:clamp(30px,9.5vw,42px)!important;overflow-wrap:break-word!important}.input-wrap{display:flex!important;min-width:0!important}.input-wrap input{min-width:0!important;flex:1 1 auto!important}}@media(max-width:640px){.bottom-nav{display:none!important}body{padding-bottom:calc(84px + env(safe-area-inset-bottom))!important}.top{z-index:40!important}.cs-dots{height:34px!important;padding:0 11px!important;font-size:12px!important;top:calc(8px + env(safe-area-inset-top))!important}.hero,.hero-grid{padding-top:14px!important;padding-bottom:14px!important}h1{margin:10px 0 8px!important}.lead{margin:8px auto!important}#cs-platform-chips{justify-content:center!important}}.section{padding:22px 0!important}.section h2{font-size:27px!important}}@media(max-width:640px){.top{padding-top:env(safe-area-inset-top)!important;background:#fff!important}.nav{height:auto!important;min-height:60px!important}.menu-btn{flex:0 0 42px!important;width:42px!important;height:42px!important}}</style></head><body><div class=\"wrap\"><nav><a class=\"logo\" href=\"/\">Clean<b>Save</b></a><a href=\"/\">Home</a><a href=\"/#tools\">All Tools</a><a href=\"/blog\">Blog</a><a href=\"/faq\">FAQ</a><a href=\"/contact\">Contact</a></nav><h1>CleanSave Blog</h1><p>Guides for downloading and editing public videos safely and quickly.</p><div class=\"card\"><h2>How to download a public TikTok, Facebook or Instagram video</h2><p>Copy the public video link, paste it on the CleanSave homepage, tap Download, then choose the quality you need. Private or login-only videos are not supported.</p><a href=\"/\">Open the downloader \u2192</a></div><div class=\"card\"><h2>Edit videos privately in your browser</h2><p>Split, trim, compress, convert, add a watermark, extract MP3 audio or thumbnails without uploading your file to CleanSave.</p><a href=\"/#tools\">View free tools \u2192</a></div><footer>\u00a9 2026 CleanSave \u00b7 <a href=\"/privacy\">Privacy</a> \u00b7 <a href=\"/terms\">Terms</a> \u00b7 <a href=\"/dmca\">DMCA</a></footer></div></body></html>", "/faq": "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>FAQ | CleanSave</title><meta name=\"description\" content=\"FAQ \u2014 CleanSave free video downloader and tools.\"><style>*{box-sizing:border-box}html,body{overflow-x:clip;max-width:100%}body{margin:0;font-family:Inter,system-ui,sans-serif;color:#17122b;background:#fbf9ff}.wrap{max-width:900px;margin:auto;padding:28px 20px 64px}nav{display:flex;gap:22px;align-items:center;padding:18px 0}nav a{color:#403a55;text-decoration:none;font-weight:750}.logo{font-size:24px;font-weight:900;color:#17122b}.logo b{color:#a21caf}h1{font-size:clamp(36px,6vw,56px);letter-spacing:-.04em}h2{margin-top:34px}p,li{color:#625b76;line-height:1.7}.card{background:#fff;border:1px solid #eee5ff;border-radius:20px;padding:24px;margin:16px 0}a{color:#a21caf}footer{border-top:1px solid #eee5ff;padding-top:22px;color:#8b849e}</style></head><body><div class=\"wrap\"><nav><a class=\"logo\" href=\"/\">Clean<b>Save</b></a><a href=\"/\">Home</a><a href=\"/#tools\">All Tools</a><a href=\"/blog\">Blog</a><a href=\"/faq\">FAQ</a><a href=\"/contact\">Contact</a></nav><h1>Frequently Asked Questions</h1><h2>Which platforms are supported?</h2><p>Public TikTok, Facebook and Instagram videos.</p><h2>Is CleanSave free?</h2><p>Yes. No registration is required for public downloads up to 1080p and the free browser tools.</p><h2>Can I download private videos?</h2><p>No. Only download public content you own or have permission to save.</p><h2>Do tools upload my files?</h2><p>The free editing tools process files locally in your browser.</p><footer>\u00a9 2026 CleanSave \u00b7 <a href=\"/privacy\">Privacy</a> \u00b7 <a href=\"/terms\">Terms</a> \u00b7 <a href=\"/dmca\">DMCA</a></footer></div></body></html>", "/dmca": "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>DMCA | CleanSave</title><meta name=\"description\" content=\"DMCA \u2014 CleanSave free video downloader and tools.\"><style>*{box-sizing:border-box}html,body{overflow-x:clip;max-width:100%}body{margin:0;font-family:Inter,system-ui,sans-serif;color:#17122b;background:#fbf9ff}.wrap{max-width:900px;margin:auto;padding:28px 20px 64px}nav{display:flex;gap:22px;align-items:center;padding:18px 0}nav a{color:#403a55;text-decoration:none;font-weight:750}.logo{font-size:24px;font-weight:900;color:#17122b}.logo b{color:#a21caf}h1{font-size:clamp(36px,6vw,56px);letter-spacing:-.04em}h2{margin-top:34px}p,li{color:#625b76;line-height:1.7}.card{background:#fff;border:1px solid #eee5ff;border-radius:20px;padding:24px;margin:16px 0}a{color:#a21caf}footer{border-top:1px solid #eee5ff;padding-top:22px;color:#8b849e}</style></head><body><div class=\"wrap\"><nav><a class=\"logo\" href=\"/\">Clean<b>Save</b></a><a href=\"/\">Home</a><a href=\"/#tools\">All Tools</a><a href=\"/blog\">Blog</a><a href=\"/faq\">FAQ</a><a href=\"/contact\">Contact</a></nav><h1>DMCA / Copyright</h1><p>CleanSave does not host user videos. Editing tools process files locally in the visitor's browser, and the downloader retrieves public media from a link the visitor supplies.</p><h2>Rights concerns</h2><p>If you believe content accessible through CleanSave infringes your rights, contact the site owner through the <a href=\"/contact\">Contact page</a> with your name and contact details, a description of the work, the exact URL involved, and a statement that you are the rights holder or authorised to act for them.</p><footer>\u00a9 2026 CleanSave \u00b7 <a href=\"/privacy\">Privacy</a> \u00b7 <a href=\"/terms\">Terms</a> \u00b7 <a href=\"/dmca\">DMCA</a></footer></div></body></html>" };
    let pg=pages[url.pathname];
    if (url.pathname === "/blog" && !pg.includes("/guides/tiktok-downloader")) pg = pg.replace("</footer>", '<nav class="cs-guide-links" aria-label="CleanSave guides"><h2>CleanSave guides</h2><p><a href="/guides/tiktok-downloader">TikTok downloader guide</a> \u00b7 <a href="/guides/facebook-downloader">Facebook downloader guide</a> \u00b7 <a href="/guides/instagram-downloader">Instagram downloader guide</a> \u00b7 <a href="/guides/video-splitter">Video splitter guide</a> \u00b7 <a href="/guides/watermark">Watermark guide</a> \u00b7 <a href="/guides/troubleshooting">Troubleshooting</a></p></nav></footer>'); if(url.pathname==="/faq") pg=pg.replace("</footer>", "<p>CleanSave supports public TikTok, Facebook, Instagram and YouTube videos you own or have permission to save. Private or age-restricted videos are not supported.</p></footer>"); if(!pg.includes("/cookie-policy")) pg=pg.replace("</footer>", " · <a href=\"/cookie-policy\">Cookie Policy</a></footer>"); if(!pg.includes("rel=\"canonical\"")) pg=pg.replace("</head>", `<link rel="canonical" href="https://cleansaveapp.com${url.pathname}"></head>`); pg=addSocialMeta(pg,url.pathname); return withHashCSP(secure(new Response(pg, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" } }), url), url, { touch: true });
  }
  if (req.method === "GET" && ["/apple-touch-icon.png", "/icon-192.png", "/icon-512.png", "/icon-maskable-512.png"].includes(url.pathname)) { const icons={"/apple-touch-icon.png": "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", "/icon-192.png": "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", "/icon-512.png": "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"}; const bin=atob(icons[url.pathname]||icons['/icon-512.png']); const bytes=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i); return secure(new Response(bytes,{headers:{"content-type":"image/png","cache-control":"public, max-age=86400"}}),url); }
  if (req.method === "GET" && url.pathname === "/manifest.webmanifest") return secure(new Response("{\"name\": \"CleanSave\", \"short_name\": \"CleanSave\", \"description\": \"Free video downloader and tools\", \"id\": \"/\", \"start_url\": \"/?source=pwa\", \"scope\": \"/\", \"display\": \"standalone\", \"background_color\": \"#fbf9ff\", \"theme_color\": \"#7c3aed\", \"icons\": [{\"src\": \"/icon-192.png?v=logo1\", \"sizes\": \"192x192\", \"type\": \"image/png\", \"purpose\": \"any\"}, {\"src\": \"/icon-512.png?v=logo1\", \"sizes\": \"512x512\", \"type\": \"image/png\", \"purpose\": \"any\"}, {\"src\": \"/icon-maskable-512.png?v=logo1\", \"sizes\": \"512x512\", \"type\": \"image/png\", \"purpose\": \"maskable\"}]}", { headers: { "content-type": "application/manifest+json", "cache-control": "no-store" } }), url);
  if (req.method === "GET" && url.pathname === "/offline") return withHashCSP(secure(new Response("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Offline | CleanSave</title><style>body{margin:0;font-family:system-ui,sans-serif;background:#fbf9ff;color:#17122b;display:grid;place-items:center;min-height:100dvh;text-align:center;padding:24px}h1{font-size:34px}a{display:inline-block;margin-top:16px;padding:13px 22px;border-radius:12px;color:#fff;text-decoration:none;font-weight:850;background:linear-gradient(90deg,#7c3aed,#db2777)}</style></head><body><main><h1>You are offline</h1><p>CleanSave needs an internet connection to download videos. Your saved tools will work again when you reconnect.</p><a href=\"/\">Try again</a></main></body></html>", { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }), url), url, { touch: true });
  if (req.method === "GET" && (url.pathname === "/favicon.ico" || url.pathname === "/favicon.svg")) return secure(new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="none"><defs><linearGradient id="g" x1="0" y1="0" x2="40" y2="40"><stop stop-color="#7335ef"/><stop offset="1" stop-color="#e52b89"/></linearGradient></defs><rect width="40" height="40" rx="9" fill="#faf8ff"/><path d="M11 30a8 8 0 0 1-1-16 11 11 0 0 1 21 3 7 7 0 0 1-1 13H11Z" stroke="url(#g)" stroke-width="3"/><path d="M20 14v12m-5-5 5 5 5-5" stroke="url(#g)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>', { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400" } }));
  if (req.method === "GET" && url.pathname === "/sw.js") return secure(new Response("const VERSION='cleansave-v27-quality';const C='cleansave-shell-'+VERSION;const SHELL=['/','/offline','/manifest.webmanifest','/icon-192.png','/icon-512.png','/apple-touch-icon.png'];\nself.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>Promise.all(SHELL.map(u=>fetch(u,{cache:'reload'}).then(r=>{if(r.ok&&!r.headers.get('x-robots-tag')&&!r.headers.get('x-cleansave-admin')&&!(r.headers.get('cache-control')||'').includes('no-store'))return c.put(u,r)}).catch(()=>{})))).then(()=>self.skipWaiting())));\nself.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('cleansave-shell-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));\nself.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==self.location.origin||e.request.method!=='GET'||u.pathname.startsWith('/api/')||u.pathname.startsWith('/lab')||u.pathname.startsWith('/owner-')||u.pathname.startsWith('/admin-'))return;const nav=e.request.mode==='navigate';e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{if(nav&&r.ok&&!r.headers.get('x-robots-tag')&&!r.headers.get('x-cleansave-admin')&&!(r.headers.get('cache-control')||'').includes('no-store')){const c=r.clone();caches.open(C).then(x=>x.put(u.pathname,c))}return r}).catch(async()=>{const c=await caches.open(C);return (await c.match(u.pathname))||(nav?await c.match('/offline'):Response.error())}))});\n", { headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "no-store", "service-worker-allowed": "/" } }), url);
  if (req.method === "GET" && url.pathname === "/robots.txt") return secure(new Response("User-agent: *\nAllow: /\nDisallow: /lab\nDisallow: /lab/\nDisallow: /api/lab\nDisallow: /lab-dashboard\nDisallow: /owner-\nDisallow: /api/\nSitemap: https://cleansaveapp.com/sitemap.xml\n", { headers: { "content-type": "text/plain; charset=utf-8" } }), url);
  if (req.method === "GET" && url.pathname === "/sitemap.xml") return secure(new Response("<?xml version=\"1.0\" encoding=\"UTF-8\"?><urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"><url><loc>https://cleansaveapp.com/</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/tiktok-video-downloader</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/facebook-video-downloader</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/instagram-reels-downloader</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/youtube-video-downloader</loc><lastmod>2026-12-25</lastmod></url><url><loc>https://cleansaveapp.com/video-splitter</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/video-trimmer</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/video-compressor</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/video-to-mp3</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/video-to-gif</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/video-thumbnail-extractor</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/video-merger</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/video-converter</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/video-watermark</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/photo-tools</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/blog</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/faq</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/about</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/contact</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/privacy</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/terms</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/dmca</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/guides/tiktok-downloader</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/guides/facebook-downloader</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/guides/instagram-downloader</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/guides/video-splitter</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/guides/watermark</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/guides/troubleshooting</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://cleansaveapp.com/cookie-policy</loc><lastmod>2026-12-20</lastmod></url></urlset>", { headers: { "content-type": "application/xml; charset=utf-8" } }), url);
  if (req.method === "GET" && isPublicRoute && url.pathname.startsWith("/guides/")) { const pages = {"/guides/tiktok-downloader": "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>TikTok Downloader Guide | CleanSave</title>\n<meta name=\"description\" content=\"How to save a public TikTok video you own or have permission for with CleanSave: copy the share link, choose a quality up to 1080p where the source provides it, and what private or expired links mean.\">\n<link rel=\"canonical\" href=\"https://cleansaveapp.com/guides/tiktok-downloader\">\n<style>body{margin:0;font-family:system-ui,sans-serif;background:#fbf9ff;color:#17122b}.wrap{max-width:820px;margin:auto;padding:32px 20px 64px;line-height:1.75}p,li{color:#625b76}a{color:#a21caf}h2{margin-top:32px}</style>\n</head><body><div class=\"wrap\">\n<p><a href=\"/\">CleanSave</a> \u00b7 <a href=\"/blog\">Blog</a> \u00b7 <a href=\"/faq\">FAQ</a> \u00b7 <a href=\"/contact\">Contact</a></p>\n<h1>TikTok Downloader Guide</h1>\n<p>CleanSave can save a <strong>public</strong> TikTok video that you own or have permission to download. Start with the <a href=\"/tiktok-video-downloader\">TikTok Video Downloader</a>, or paste the same public link on the <a href=\"/\">CleanSave homepage</a>. There is no registration for public downloads, and CleanSave never asks for your TikTok password or cookies. If a site ever asks for those, do not enter them.</p>\n<h2>Step by step</h2>\n<ol>\n<li>Open the video in TikTok and tap Share, then Copy link. Short share links and full video links both work when the post is public.</li>\n<li>Open the <a href=\"/tiktok-video-downloader\">TikTok downloader</a>, paste the link into the box, and tap Download.</li>\n<li>Wait for the available qualities to appear, then choose the one you need. Higher quality means a larger file and a longer wait on a slow connection.</li>\n<li>Save the MP4 file, then check that it plays with sound before you delete or move anything else.</li>\n</ol>\n<h2>Quality: up to 1080p, only where the source provides it</h2>\n<p>CleanSave offers quality up to 1080p <strong>where the source provides it</strong>. Many TikTok videos are uploaded or served at a lower resolution, such as 576p or 720p, and in that case the highest option you see is the highest public file TikTok makes available for that post. CleanSave does not upscale a small video and call it HD. If you only need the video for a phone screen or a quick reference copy, a lower quality is usually faster and uses less storage. Choose the highest option when you plan to edit the video or watch it on a larger screen.</p>\n<h2>What will not work</h2>\n<p>Private videos are not supported, and neither are videos that need a login, an age check, a region the server cannot reach, or any form of DRM or access protection. Those links fail with a clear message instead of a download. The same happens when a video has been deleted or a share link has expired. CleanSave does not bypass privacy settings, login walls, age gates or DRM, and it cannot make a private post public for you. Only save videos you own or have permission to download, and respect the creator's rights and TikTok's terms when you reuse a file.</p>\n<h2>If a link fails</h2>\n<p>First confirm the post is still public by opening it in a private browser window where you are not signed in. Then copy the link again from the share menu rather than reusing an old copied link, paste it once more, and retry. If the file is large or your connection is slow, pick a lower quality. More checks are in the <a href=\"/guides/troubleshooting\">troubleshooting guide</a>.</p>\n<h2>After downloading: free browser tools</h2>\n<p>If the video is yours, you can keep working on the saved file with CleanSave's free tools, which process files locally in your browser: <a href=\"/video-trimmer\">trim</a> the start or end, <a href=\"/video-splitter\">split</a> a long video into parts (see the <a href=\"/guides/video-splitter\">video splitter guide</a>), <a href=\"/video-compressor\">compress</a> it for sharing, extract the sound with <a href=\"/video-to-mp3\">video to MP3</a>, or add your own text or logo with the <a href=\"/video-watermark\">watermark tool</a>. You can also read the <a href=\"/guides/facebook-downloader\">Facebook guide</a> and <a href=\"/guides/instagram-downloader\">Instagram guide</a> for those platforms.</p>\n</div></body></html>", "/guides/facebook-downloader": "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>Facebook Downloader Guide | CleanSave</title>\n<meta name=\"description\" content=\"How to save a public Facebook video or reel you own or have permission for with CleanSave, quality up to 1080p where the source provides it, and why private or login-walled posts fail.\">\n<link rel=\"canonical\" href=\"https://cleansaveapp.com/guides/facebook-downloader\">\n<style>body{margin:0;font-family:system-ui,sans-serif;background:#fbf9ff;color:#17122b}.wrap{max-width:820px;margin:auto;padding:32px 20px 64px;line-height:1.75}p,li{color:#625b76}a{color:#a21caf}h2{margin-top:32px}</style>\n</head><body><div class=\"wrap\">\n<p><a href=\"/\">CleanSave</a> \u00b7 <a href=\"/blog\">Blog</a> \u00b7 <a href=\"/faq\">FAQ</a> \u00b7 <a href=\"/contact\">Contact</a></p>\n<h1>Facebook Downloader Guide</h1>\n<p>CleanSave can save a <strong>public</strong> Facebook video or reel that you own or have permission to download. Use the <a href=\"/facebook-video-downloader\">Facebook Video Downloader</a>, or paste the same public link on the <a href=\"/\">CleanSave homepage</a>. No registration is required for public downloads, and CleanSave never asks for your Facebook password or cookies. Never paste a password or cookies into any downloader site.</p>\n<h2>Step by step</h2>\n<ol>\n<li>Open the public video or reel on Facebook and copy its link from the address bar or the Share menu. Public watch links, reel links and share links can all work.</li>\n<li>Open the <a href=\"/facebook-video-downloader\">Facebook downloader</a>, paste the link, and tap Download.</li>\n<li>Choose from the qualities offered. If both an HD and a smaller SD option appear, HD is sharper but the file is bigger.</li>\n<li>Save the MP4 and play it once to confirm the picture and sound are complete.</li>\n</ol>\n<h2>Quality: up to 1080p, only where the source provides it</h2>\n<p>Quality goes up to 1080p <strong>where the source provides it</strong>. Facebook serves different files for different posts: an older upload, a reel recorded on a phone, or a video Facebook compressed heavily may only exist publicly at 360p, 480p or 720p. When that happens, the options CleanSave shows are the real public options for that post; nothing is upscaled and relabelled as HD. For a quick copy to watch on a phone, the smaller file is fine. For editing or a television screen, choose the highest quality offered and allow more time for the download.</p>\n<h2>What will not work</h2>\n<p>Private posts, friends-only posts, posts inside private groups, login-walled pages and age-restricted or DRM-protected content are not supported. They fail with a clear message rather than a file. CleanSave does not bypass Facebook privacy settings, login walls, age gates or DRM, and it cannot see anything your link does not make public. If the video is your own post, you can change its audience to Public in Facebook and paste the link again, or save the video in the Facebook app and work on that file with the free tools below. Only download videos you own or have permission to save.</p>\n<h2>If a link fails</h2>\n<p>Open the link in a private browser window where you are not signed in: if Facebook asks you to log in there, the post is not public and CleanSave cannot load it either. If it plays, copy the link again in full, because shortened or expired share links are a common cause of failure, then retry. On a slow connection, choose a lower quality. The <a href=\"/guides/troubleshooting\">troubleshooting guide</a> lists the other checks in order.</p>\n<h2>After downloading: free browser tools</h2>\n<p>For your own saved file, CleanSave's free tools run locally in your browser: <a href=\"/video-trimmer\">trim</a> unwanted parts, <a href=\"/video-splitter\">split</a> a long recording into shorter parts, <a href=\"/video-compressor\">compress</a> a large file before sending it, take a still image with the <a href=\"/video-thumbnail-extractor\">thumbnail extractor</a>, or add your own name or logo with the <a href=\"/video-watermark\">watermark tool</a> (see the <a href=\"/guides/watermark\">watermark guide</a>). Saving from other platforms is covered in the <a href=\"/guides/tiktok-downloader\">TikTok guide</a> and the <a href=\"/guides/instagram-downloader\">Instagram guide</a>.</p>\n</div></body></html>", "/guides/instagram-downloader": "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>Instagram Downloader Guide | CleanSave</title>\n<meta name=\"description\" content=\"How to save a public Instagram reel or video you own or have permission for with CleanSave, quality up to 1080p where the source provides it, and why private or login-only posts fail.\">\n<link rel=\"canonical\" href=\"https://cleansaveapp.com/guides/instagram-downloader\">\n<style>body{margin:0;font-family:system-ui,sans-serif;background:#fbf9ff;color:#17122b}.wrap{max-width:820px;margin:auto;padding:32px 20px 64px;line-height:1.75}p,li{color:#625b76}a{color:#a21caf}h2{margin-top:32px}</style>\n</head><body><div class=\"wrap\">\n<p><a href=\"/\">CleanSave</a> \u00b7 <a href=\"/blog\">Blog</a> \u00b7 <a href=\"/faq\">FAQ</a> \u00b7 <a href=\"/contact\">Contact</a></p>\n<h1>Instagram Downloader Guide</h1>\n<p>CleanSave can save a <strong>public</strong> Instagram reel or video that you own or have permission to download. Start with the <a href=\"/instagram-reels-downloader\">Instagram Reels Downloader</a>, or paste the same public link on the <a href=\"/\">CleanSave homepage</a>. Public downloads need no registration, and CleanSave never asks for your Instagram password or cookies. Do not enter those on any downloader site.</p>\n<h2>Step by step</h2>\n<ol>\n<li>Open the public reel or video in Instagram, tap Share, then Copy link.</li>\n<li>Open the <a href=\"/instagram-reels-downloader\">Instagram downloader</a>, paste the link into the box, and tap Download.</li>\n<li>Choose from the qualities offered for that post. A higher quality gives a sharper picture and a larger file.</li>\n<li>Save the MP4, then play it once to check the picture and sound before sharing or editing it.</li>\n</ol>\n<h2>Quality: up to 1080p, only where the source provides it</h2>\n<p>CleanSave offers quality up to 1080p <strong>where the source provides it</strong>. Instagram compresses uploads, and many reels are only served publicly at 720p or below, whatever resolution the original recording had. In that case the highest option shown is the highest public file available for that post, and CleanSave does not upscale it and call it 1080p. Pick a lower quality when storage or mobile data matters; pick the highest option when you will edit the video or watch it on a bigger screen.</p>\n<h2>What will not work</h2>\n<p>Private accounts, close-friends content, stories or posts that require a login, age- or audience-restricted reels, and DRM-protected content are not supported. Those links fail with a clear message instead of a download. Instagram also sometimes withholds a public reel's file from servers even though the reel plays in the app; when that happens there is no public file for CleanSave to fetch, and retrying later or using your own saved copy is the honest option. CleanSave does not bypass privacy settings, login walls, age gates or DRM. Only save videos you own or have permission to download, and respect the creator's rights when reusing a file.</p>\n<h2>If a link fails</h2>\n<p>Check the account is public and the post still exists, then copy the link again from the share menu and retry once. If the message says the post is private, login-walled or age-restricted, copying the link again will not change that. If it is your own video, save it in the Instagram app and use that file with the free tools below. More detail is in the <a href=\"/guides/troubleshooting\">troubleshooting guide</a>.</p>\n<h2>After downloading: free browser tools</h2>\n<p>Your own saved file can be edited with CleanSave's free tools, which process files locally in your browser: <a href=\"/video-trimmer\">trim</a> the ends, <a href=\"/video-to-gif\">convert a moment to a GIF</a>, extract the audio with <a href=\"/video-to-mp3\">video to MP3</a>, <a href=\"/video-compressor\">compress</a> it for messaging apps, or add your own text or logo with the <a href=\"/video-watermark\">watermark tool</a>. Guides for the other platforms are the <a href=\"/guides/tiktok-downloader\">TikTok guide</a> and the <a href=\"/guides/facebook-downloader\">Facebook guide</a>.</p>\n</div></body></html>", "/guides/video-splitter": "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>Video Splitter Guide | CleanSave</title>\n<meta name=\"description\" content=\"How to split your own video into parts with the free CleanSave video splitter in your browser: choose split points, export locally, and tips for large files.\">\n<link rel=\"canonical\" href=\"https://cleansaveapp.com/guides/video-splitter\">\n<style>body{margin:0;font-family:system-ui,sans-serif;background:#fbf9ff;color:#17122b}.wrap{max-width:820px;margin:auto;padding:32px 20px 64px;line-height:1.75}p,li{color:#625b76}a{color:#a21caf}h2{margin-top:32px}</style>\n</head><body><div class=\"wrap\">\n<p><a href=\"/\">CleanSave</a> \u00b7 <a href=\"/blog\">Blog</a> \u00b7 <a href=\"/faq\">FAQ</a> \u00b7 <a href=\"/contact\">Contact</a></p>\n<h1>Video Splitter Guide</h1>\n<p>The <a href=\"/video-splitter\">CleanSave Video Splitter</a> cuts one long video into shorter parts, for example to share a long recording in pieces, separate topics from one take, or prepare clips for different posts. It is free, needs no registration, and processes your file locally in your browser, so the video you open is not uploaded to CleanSave for editing.</p>\n<h2>Step by step</h2>\n<ol>\n<li>Open the <a href=\"/video-splitter\">video splitter</a> and choose a video file from your device. You can also import a supported public link, in which case the same public-only limits apply as for downloads: private, login-walled, age-restricted or DRM-protected videos cannot be imported.</li>\n<li>Let the video load, then set your split points at the moments where one part should end and the next should begin. Check each point against the preview so you do not cut in the middle of a sentence.</li>\n<li>Export the parts and keep the tab open while exporting finishes. Closing the tab or letting the phone sleep can stop the export.</li>\n<li>Download each finished part and play the start and end of every part once, so you know nothing is missing before you share them.</li>\n</ol>\n<h2>Getting clean parts</h2>\n<p>Plan the split points before you export. For a talk or lesson, natural pauses between topics make better cut points than exact round numbers. If you only need to remove the beginning or end, the <a href=\"/video-trimmer\">video trimmer</a> is simpler than splitting. If several finished parts later need to become one file again, the <a href=\"/video-merger\">video merger</a> joins them. Parts that are still too large to send can be reduced with the <a href=\"/video-compressor\">video compressor</a>, and the <a href=\"/video-converter\">video converter</a> changes format when a player or app will not accept the file you have.</p>\n<h2>Large files and slow exports</h2>\n<p>Because the work happens on your device, a long or high-resolution video exports faster on a desktop or laptop than on an older phone. Free space matters too: the browser needs room for the original file and the exported parts at the same time. If an export stalls, try a shorter section first, close other heavy tabs, and keep the device plugged in. Splitting does not improve the quality of the source: a 720p recording stays 720p, and any watermark or text already burned into the picture stays in every part.</p>\n<h2>Use your own videos</h2>\n<p>Only split and share videos you own or have permission to use. If you first need to save your own public post, the <a href=\"/guides/tiktok-downloader\">TikTok guide</a>, <a href=\"/guides/facebook-downloader\">Facebook guide</a> and <a href=\"/guides/instagram-downloader\">Instagram guide</a> explain the public-link steps and limits. If something goes wrong with a download or an export, the <a href=\"/guides/troubleshooting\">troubleshooting guide</a> walks through the checks in order, and the <a href=\"/faq\">FAQ</a> answers the common questions about the free tools.</p>\n</div></body></html>", "/guides/watermark": "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>Watermark Guide | CleanSave</title>\n<meta name=\"description\" content=\"How to add your own text or logo watermark to your own video with the free CleanSave watermark tool in your browser, with placement and export tips.\">\n<link rel=\"canonical\" href=\"https://cleansaveapp.com/guides/watermark\">\n<style>body{margin:0;font-family:system-ui,sans-serif;background:#fbf9ff;color:#17122b}.wrap{max-width:820px;margin:auto;padding:32px 20px 64px;line-height:1.75}p,li{color:#625b76}a{color:#a21caf}h2{margin-top:32px}</style>\n</head><body><div class=\"wrap\">\n<p><a href=\"/\">CleanSave</a> \u00b7 <a href=\"/blog\">Blog</a> \u00b7 <a href=\"/faq\">FAQ</a> \u00b7 <a href=\"/contact\">Contact</a></p>\n<h1>Watermark Guide</h1>\n<p>The <a href=\"/video-watermark\">CleanSave Watermark tool</a> adds your own text or logo to your own video, so viewers can see whose work it is when the video is shared. It is free, needs no registration, and processes the file locally in your browser: the video you open is not uploaded to CleanSave for editing. This tool <strong>adds</strong> a watermark. It is not for removing someone else's watermark, logo or credit, and CleanSave does not offer that.</p>\n<h2>Step by step</h2>\n<ol>\n<li>Open the <a href=\"/video-watermark\">watermark tool</a> and choose the video file from your device.</li>\n<li>Add a short text watermark, such as your channel or business name, or upload a logo image. A transparent PNG logo usually looks best because it has no solid box around it.</li>\n<li>Position the watermark and set its size and transparency. A corner position with modest size is readable without covering faces, captions or the main action.</li>\n<li>Check the preview at phone size as well as full size, then export and keep the tab open until the export finishes.</li>\n<li>Download the finished video and play it once, checking the watermark stays clear of subtitles and does not cover anything important.</li>\n</ol>\n<h2>Placement tips that save re-exports</h2>\n<p>Keep the watermark inside the picture with a small margin from the edge, because some apps crop the very edge of a video. Avoid the bottom centre if your video has captions there, and avoid the top corner where platform buttons or titles may sit. Semi-transparent white text with a slight shadow reads well on both bright and dark scenes. Use the same name, logo and position on every video so viewers recognise your work quickly. If the exported file is too large to send, reduce it afterwards with the <a href=\"/video-compressor\">video compressor</a> rather than exporting the watermark again at a lower quality.</p>\n<h2>Limits to know before you start</h2>\n<p>Exporting happens on your device, so a long or high-resolution video is faster on a desktop or laptop than on an older phone, and the browser needs free space for both the original and the exported file. Adding a watermark does not raise the resolution of the source, and it does not remove anything already burned into the picture. Only watermark videos you own or have permission to edit and share. If you need to save your own public post first, see the <a href=\"/guides/tiktok-downloader\">TikTok guide</a>, <a href=\"/guides/facebook-downloader\">Facebook guide</a> or <a href=\"/guides/instagram-downloader\">Instagram guide</a>, and use the <a href=\"/guides/troubleshooting\">troubleshooting guide</a> if a link or export fails.</p>\n<h2>Related free tools</h2>\n<p>Trim the video first with the <a href=\"/video-trimmer\">video trimmer</a>, cut a long recording into parts with the <a href=\"/video-splitter\">video splitter</a> (see the <a href=\"/guides/video-splitter\">splitter guide</a>), take a cover image with the <a href=\"/video-thumbnail-extractor\">thumbnail extractor</a>, or prepare a still image in <a href=\"/photo-tools\">photo tools</a>. All of these run locally in your browser, like the watermark tool.</p>\n</div></body></html>", "/guides/troubleshooting": "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>Troubleshooting | CleanSave</title>\n<meta name=\"description\" content=\"CleanSave troubleshooting: why a public video link can fail, what private, login-walled, age-restricted and DRM messages mean, and the checks to try in order.\">\n<link rel=\"canonical\" href=\"https://cleansaveapp.com/guides/troubleshooting\">\n<style>body{margin:0;font-family:system-ui,sans-serif;background:#fbf9ff;color:#17122b}.wrap{max-width:820px;margin:auto;padding:32px 20px 64px;line-height:1.75}p,li{color:#625b76}a{color:#a21caf}h2{margin-top:32px}</style>\n</head><body><div class=\"wrap\">\n<p><a href=\"/\">CleanSave</a> \u00b7 <a href=\"/blog\">Blog</a> \u00b7 <a href=\"/faq\">FAQ</a> \u00b7 <a href=\"/contact\">Contact</a></p>\n<h1>Troubleshooting</h1>\n<p>Most CleanSave failures have a simple cause: the post is not public, the copied link is old or incomplete, the platform is not offering a public file for that post, or the file is large for the connection. Work through the checks below in order before assuming the site is broken. CleanSave supports <strong>public</strong> TikTok, Facebook, Instagram and YouTube videos that you own or have permission to save, with quality up to 1080p where the source provides it.</p>\n<h2>1. Confirm the post is public</h2>\n<p>Open the link in a private browser window where you are not signed in to the platform. If the video plays there, it is public. If the platform asks you to log in, shows a private-account message, or asks for an age check, CleanSave cannot load it either. Private, login-walled, age-restricted, members-only and DRM-protected videos fail with a clear message, by design. CleanSave does not bypass privacy settings, login walls, age gates or DRM, and it never asks for your password or cookies. Do not enter those on any downloader site, including one that claims it can unlock private videos.</p>\n<h2>2. Copy the link again</h2>\n<p>Expired share links and links copied with extra text are common causes of failure. Go back to the original post, use its Share menu to copy the link again, and paste the fresh link into the <a href=\"/\">homepage</a> or the platform page: <a href=\"/tiktok-video-downloader\">TikTok</a>, <a href=\"/facebook-video-downloader\">Facebook</a>, <a href=\"/instagram-reels-downloader\">Instagram</a> or <a href=\"/youtube-video-downloader\">YouTube</a>. Check that nothing is missing from the start or end of the link, then tap Download once and wait for the result.</p>\n<h2>3. If the post is public but still fails</h2>\n<p>Platforms sometimes withhold a public post's file from servers, change their pages, or rate-limit requests, so a public video can fail once and work a few minutes later. Wait briefly and retry with the fresh link. If only the highest quality fails, or the download stalls, choose a lower quality such as 360p or 480p: the file is smaller, and for a phone screen the difference is often hard to see. Remember that 1080p only appears where the source provides it; a post served at 720p will not gain a true 1080p option.</p>\n<h2>4. When it is your own video</h2>\n<p>If the video is yours but not public, you still have honest options. Make the post public in the platform's own settings and paste the link again, or save the video in the platform's app and use that file with CleanSave's free tools, which process files locally in your browser: <a href=\"/video-trimmer\">trim</a>, <a href=\"/video-splitter\">split</a>, <a href=\"/video-compressor\">compress</a>, <a href=\"/video-converter\">convert</a>, or add your own <a href=\"/video-watermark\">watermark</a>. For tool exports, keep the tab open, allow free storage space, and prefer a desktop for long files.</p>\n<h2>Still stuck?</h2>\n<p>Read the platform guide for the exact steps and limits: <a href=\"/guides/tiktok-downloader\">TikTok</a>, <a href=\"/guides/facebook-downloader\">Facebook</a>, <a href=\"/guides/instagram-downloader\">Instagram</a>, plus the <a href=\"/guides/video-splitter\">video splitter guide</a> and <a href=\"/guides/watermark\">watermark guide</a> for the tools. The <a href=\"/faq\">FAQ</a> covers free use and privacy, and the <a href=\"/contact\">contact page</a> is the route for reporting a link that is public, fresh, and still failing.</p>\n</div></body></html>"}; if (pages[url.pathname]) { let gp=pages[url.pathname].replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="https://cleansaveapp.com${url.pathname}">`); if(!gp.includes("rel=\"canonical\"")) gp=gp.replace("</head>", `<link rel="canonical" href="https://cleansaveapp.com${url.pathname}"></head>`); gp=addSocialMeta(gp,url.pathname); return withHashCSP(secure(new Response(gp, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" } }), url), url, { touch: true }); } }
  if (req.method === "GET" && url.pathname === "/paste.js" && env?.ASSETS) {
    // P2: paste.js injects a <style> at runtime (blocked by hash-only
    // style-src-elem). Its CSS is injected into pages by the worker instead
    // (cs-paste-css); strip the runtime injection here. No-op if asset differs
    // (exact-text hash in CSP then still allows it).
    const pr = await env.ASSETS.fetch(new Request(url.href, req));
    if (pr.status === 200) {
      const js = (await pr.text()).replace("var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);", "/* P2: paste CSS served via cs-paste-css */");
      const ph = new Headers(pr.headers);
      ph.set("content-type", "text/javascript; charset=utf-8");
      ph.delete("content-length"); ph.delete("etag");
      return secure(new Response(js, { status: 200, headers: ph }), url);
    }
    return secure(pr, url);
  }
  if (req.method === "GET" && url.pathname === "/tools.js" && env?.ASSETS) {
    // Converter WebM args live in tools.js: patch vp9/opus -> vp8/vorbis
    // (encoders present in @ffmpeg/core). Graceful no-op if strings differ.
    const tr = await env.ASSETS.fetch(new Request(url.href, req));
    if (tr.status === 200) {
      const js = (await tr.text()).split("libvpx-vp9").join("libvpx").split("libopus").join("libvorbis");
      const th = new Headers(tr.headers);
      th.set("content-type", "text/javascript; charset=utf-8");
      th.delete("content-length"); th.delete("etag");
      return secure(new Response(js, { status: 200, headers: th }), url);
    }
    return secure(tr, url);
  }
  if (env?.ASSETS) {
    const assetReq = url.pathname === "/youtube-video-downloader" ? new Request(new URL("/", url), req) : (csCanon && (req.method === "GET" || req.method === "HEAD") ? new Request(url.href, req) : req);
    const r = secure(await env.ASSETS.fetch(assetReq), url);
    const h = new Headers(r.headers);
    let changed = false;
    const isHtml = (r.headers.get("content-type") || "").includes("text/html");
    if (req.method === "GET" && r.status === 200 && isHtml && !isLab && url.pathname !== loginPath(env) && !url.pathname.startsWith("/owner-")) {
      let html = await r.text();
      if (url.pathname === "/" || url.pathname === "/index.html" || url.pathname === "/youtube-video-downloader") html = "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<title>CleanSave \u2014 Free Online Video Downloader for TikTok, Facebook & Instagram</title><meta property=\"og:title\" content=\"CleanSave \u2014 Free Video Downloader & Tools\"><meta property=\"og:description\" content=\"Download public TikTok, Facebook and Instagram videos and use free private browser video tools.\"><meta property=\"og:type\" content=\"website\"><meta property=\"og:url\" content=\"https://cleansaveapp.com/\"><meta name=\"twitter:card\" content=\"summary\"><script type=\"application/ld+json\">{\"@context\":\"https://schema.org\",\"@type\":\"WebSite\",\"name\":\"CleanSave\",\"url\":\"https://cleansaveapp.com/\"}</script><style>.ad-slot{display:none}@media(max-width:640px){.ad-slot{min-height:100px;margin:20px 16px}}</style><meta name=\"description\" content=\"Download public TikTok, Facebook and Instagram videos in HD quality. Fast, free and easy to use.\"><link rel=\"canonical\" href=\"https://cleansaveapp.com/\"><link rel=\"manifest\" href=\"/manifest.webmanifest\"><meta name=\"theme-color\" content=\"#7c3aed\"><meta name=\"mobile-web-app-capable\" content=\"yes\"><meta name=\"apple-mobile-web-app-capable\" content=\"yes\"><meta name=\"apple-mobile-web-app-status-bar-style\" content=\"default\"><meta name=\"apple-mobile-web-app-title\" content=\"CleanSave\"><link rel=\"icon\" href=\"/favicon.ico?v=logo1\"><link rel=\"apple-touch-icon\" href=\"/apple-touch-icon.png?v=logo1\">\n<style>\n*{box-sizing:border-box}html{scroll-behavior:smooth}html,body{overflow-x:clip;max-width:100%}body{margin:0;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#17122b;background:#fbf9ff}\na{color:inherit;text-decoration:none}button,input{font:inherit}.wrap{max-width:1220px;margin:auto;padding:0 28px}\n.top{position:sticky;top:0;z-index:50;background:rgba(255,255,255,.92);backdrop-filter:blur(16px);border-bottom:1px solid #eee5ff}\n.nav{height:72px;display:flex;align-items:center;gap:34px}.logo{display:flex;align-items:center;gap:9px;font-size:25px;font-weight:900;letter-spacing:-.04em}.logo b{color:#a21caf}.cloud{width:38px;height:38px;border-radius:13px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#7c3aed,#ec4899);font-size:21px}\n.links{display:flex;gap:27px;margin-left:auto;font-size:14px;font-weight:700;color:#403a55}.links a{padding:25px 0}.links a.active{color:#a21caf;border-bottom:2px solid #d946ef}\n.admin-login{border:1.5px solid #d8b4fe;background:#fff;color:#86198f;border-radius:11px;padding:10px 16px;font-weight:850;cursor:pointer}\n.menu-btn{display:none;border:0;background:#f5efff;width:42px;height:42px;border-radius:12px;font-size:20px}\n.hero{position:relative;overflow:hidden;background:radial-gradient(circle at 82% 22%,#f5d0fe 0,transparent 28%),radial-gradient(circle at 15% 10%,#ede9fe 0,transparent 34%),linear-gradient(180deg,#fff,#faf5ff)}\n.hero-grid{display:grid;grid-template-columns:1.05fr .95fr;gap:50px;align-items:center;padding:72px 0 58px}\n.pill{display:inline-flex;background:#fdf2f8;color:#be185d;border:1px solid #fbcfe8;border-radius:999px;padding:7px 12px;font-size:12px;font-weight:850}\nh1{font-size:clamp(44px,6vw,72px);line-height:1.02;letter-spacing:-.055em;margin:20px 0 18px}h1 span{background:linear-gradient(90deg,#7c3aed,#db2777);-webkit-background-clip:text;color:transparent}\n.lead{font-size:18px;line-height:1.65;color:#625b76;max-width:590px}\n.download-card{margin-top:30px;background:#fff;border:1px solid #eadcff;border-radius:20px;padding:10px;box-shadow:0 20px 55px rgba(124,58,237,.13)}\n.download-form{display:flex;gap:10px}.input-wrap{flex:1;display:flex;align-items:center;gap:9px;border:1px solid #e9e2f5;border-radius:14px;padding:0 12px;min-width:0}.input-wrap input{flex:1;min-width:0;border:0;outline:0;height:54px;font-size:15px}.clear{border:0;background:transparent;color:#8b849e;cursor:pointer}\n.download-btn{border:0;border-radius:14px;padding:0 30px;color:#fff;font-weight:900;background:linear-gradient(90deg,#7c3aed,#db2777);cursor:pointer;box-shadow:0 12px 28px rgba(219,39,119,.28)}\n.paste-btn{border:1px solid #e9d5ff;background:#faf5ff;color:#86198f;border-radius:11px;padding:8px 11px;font-weight:800;cursor:pointer}\n.privacy{font-size:13px;color:#756d89;margin:13px 4px 2px}.msg{min-height:20px;margin-top:10px;font-size:14px;color:#be123c}.result{display:none;margin-top:14px;border-top:1px solid #f1e8ff;padding-top:14px}.result .rchip{cursor:pointer}.rchip.locked{display:inline-flex;align-items:center;gap:6px;padding:10px 18px;border-radius:999px;background:#f3e8ff!important;color:#7c3aed!important;border:1px solid #e9d5ff!important;box-shadow:none!important;cursor:default;font-weight:800;user-select:none;-webkit-user-select:none}.rchip.primary{background:linear-gradient(90deg,#7c3aed,#db2777)!important;color:#fff!important;border-color:transparent!important;box-shadow:0 8px 20px rgba(219,39,119,.35)}.result a{display:inline-flex;margin:4px;padding:10px 14px;border-radius:999px;background:#f5efff;color:#6d28d9;font-weight:850}\n.platform-art{position:relative;min-height:360px}.tile{position:absolute;width:170px;height:170px;border-radius:38px;background:#fff;box-shadow:0 28px 65px rgba(88,28,135,.18);display:grid;place-items:center;font-size:76px;font-weight:900;transform:rotate(-8deg)}.tile.t{left:8%;top:22%;color:#111}.tile.f{left:38%;top:4%;color:#1877f2;transform:rotate(7deg)}.tile.i{right:2%;top:34%;color:#e1306c;transform:rotate(10deg)}\n.section{padding:62px 0}.eyebrow{text-align:center;color:#a21caf;font-size:12px;font-weight:950;letter-spacing:.16em}.section h2{text-align:center;font-size:38px;letter-spacing:-.04em;margin:10px 0 8px}.section-sub{text-align:center;color:#6b6480;margin-bottom:34px}\n.tools{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}.tool{background:#fff;border:1px solid #eee5ff;border-radius:20px;padding:22px;box-shadow:0 12px 35px rgba(88,28,135,.06)}.tool-icon{width:52px;height:52px;border-radius:15px;display:grid;place-items:center;font-size:27px;font-weight:900;background:#faf5ff}.tool h3{margin:16px 0 7px}.tool p{color:#6b6480;line-height:1.55;font-size:14px;min-height:66px}.tool a{display:block;text-align:center;border:1.5px solid #f0abfc;color:#a21caf;border-radius:11px;padding:11px;font-weight:850}\n.all-tools{margin-top:18px;display:grid;grid-template-columns:repeat(5,1fr);gap:12px}.all-tools a{background:#fff;border:1px solid #eee5ff;border-radius:15px;padding:16px;font-weight:800;text-align:center}\n.admin{margin:8px 0 64px;background:linear-gradient(135deg,#faf5ff,#fdf2f8);border:1.5px solid #e9d5ff;border-radius:24px;padding:24px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:18px;align-items:center}\n.admin h3{margin:0 0 7px;font-size:21px}.admin p{margin:0;color:#6b6480;line-height:1.55}.admin-card{background:#fff;border:1px solid #eadcff;border-radius:17px;padding:18px;display:flex;align-items:center;gap:14px;text-align:left;cursor:pointer;width:100%}.admin-card .ic{width:46px;height:46px;border-radius:14px;background:#f5efff;display:grid;place-items:center;font-size:23px}.admin-card b{display:block}.admin-card span{font-size:13px;color:#756d89}.admin-card em{margin-left:auto;font-style:normal;color:#a21caf;font-size:22px}\n.admin-panel{display:none;margin:-46px 0 64px;background:#fff;border:1px solid #e9d5ff;border-radius:20px;padding:20px;box-shadow:0 18px 45px rgba(88,28,135,.1)}.admin-panel.open{display:block}.admin-panel input,.admin-panel textarea{width:100%;border:1px solid #ddd6fe;border-radius:12px;padding:13px;margin:8px 0}.admin-panel button{border:0;border-radius:11px;padding:12px 17px;color:#fff;font-weight:850;background:linear-gradient(90deg,#7c3aed,#db2777);cursor:pointer}\nfooter{background:#fff;border-top:1px solid #eee5ff;padding:48px 0 28px}.foot{display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr 1fr;gap:30px}.foot h4{margin:0 0 14px}.foot a{display:block;color:#625b76;margin:9px 0;font-size:14px}.copyright{border-top:1px solid #f1e8ff;margin-top:34px;padding-top:20px;color:#8b849e;font-size:13px;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}\n.bottom-nav{display:none}.mobile-menu{display:none}\n@media(max-width:900px){.links{display:none}.admin-login{margin-left:auto}.menu-btn{display:grid;place-items:center}.nav{gap:12px}.hero-grid{grid-template-columns:1fr;padding:42px 0}.platform-art{display:none}.tools{grid-template-columns:1fr 1fr}.all-tools{grid-template-columns:1fr 1fr}.admin{grid-template-columns:1fr}.foot{grid-template-columns:1fr 1fr}}\n@media(max-width:640px){\n body{padding-bottom:calc(72px + env(safe-area-inset-bottom))}.wrap{padding:0 16px}.top{border-bottom-color:#f3e8ff}.nav{height:60px;gap:8px}.logo{font-size:18px;gap:6px;white-space:nowrap}.cloud{width:29px;height:29px;border-radius:10px;font-size:15px}.admin-login{padding:7px 10px;font-size:11.5px;white-space:nowrap}.menu-btn{width:38px;height:38px;flex:0 0 38px}\n .mobile-menu.open{display:block;background:#fff;border-bottom:1px solid #eee5ff;padding:10px 16px}.mobile-menu a{display:block;padding:13px 4px;font-weight:800;border-bottom:1px solid #faf5ff}\n .hero-grid{padding:34px 0 30px;text-align:center}.pill{margin:auto}h1{font-size:42px}.lead{font-size:16px;margin:auto}.download-card{padding:12px;border-radius:20px;text-align:left}.download-form{flex-direction:column}.input-wrap{min-height:56px}.download-btn{min-height:56px;width:100%;font-size:17px}.privacy{text-align:center}\n .section{padding:38px 0}.section h2{font-size:31px}.tools{display:block}.tool{display:grid;grid-template-columns:54px 1fr 24px;gap:13px;align-items:center;padding:16px;margin-bottom:12px;border-radius:18px}.tool-icon{width:50px;height:50px}.tool h3{margin:0 0 4px;font-size:16px}.tool p{min-height:0;margin:0;font-size:13px}.tool a{border:0;padding:0;font-size:22px;color:#a21caf}.tool a span{display:none}\n .all-tools{grid-template-columns:1fr 1fr}.all-tools a{padding:15px 8px;font-size:13px}\n .admin{padding:18px;margin-bottom:34px}.admin-panel{margin-top:-18px}.foot{grid-template-columns:1fr 1fr;gap:22px 18px}.foot .logo{font-size:19px}.foot h4{font-size:14px}.foot a{font-size:13px;margin:7px 0}.copyright{justify-content:center;text-align:center}\n .bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:60;display:grid;grid-template-columns:repeat(4,1fr);background:rgba(255,255,255,.96);backdrop-filter:blur(16px);border-top:1px solid #eee5ff;padding:8px 8px calc(8px + env(safe-area-inset-bottom))}.bottom-nav a{text-align:center;font-size:11px;font-weight:800;color:#756d89}.bottom-nav b{display:block;font-size:20px;line-height:1.15}.bottom-nav a.active{color:#a21caf}\n}@media(max-width:640px){.top{position:sticky!important;top:0!important;padding-top:env(safe-area-inset-top)!important;background:#fff!important;z-index:80!important}.bottom-nav{padding-bottom:calc(8px + env(safe-area-inset-bottom))!important}}\n</style></head>\n<body>\n<header class=\"top\"><div class=\"wrap nav\">\n<button class=\"menu-btn\" id=\"menuBtn\" aria-label=\"Open menu\">\u2630</button>\n<a class=\"logo cs-logo-trigger\" href=\"#top\"><span class=\"cloud\">\u2601\u2193</span>Clean<b>Save</b></a>\n<nav class=\"links\"><a class=\"active\" href=\"#top\">Home</a><a href=\"/tiktok-video-downloader\">TikTok Downloader</a><a href=\"/facebook-video-downloader\">Facebook Downloader</a><a href=\"/instagram-reels-downloader\">Instagram Downloader</a><a href=\"#tools\">All Tools\u2304</a><a href=\"/blog\">Blog</a><a href=\"/contact\">Contact</a></nav>\n\n</div><nav class=\"mobile-menu\" id=\"mobileMenu\"><a href=\"#top\">Home</a><a href=\"/tiktok-video-downloader\">TikTok Downloader</a><a href=\"/facebook-video-downloader\">Facebook Downloader</a><a href=\"/instagram-reels-downloader\">Instagram Downloader</a><a href=\"#tools\">All Tools</a><a href=\"/contact\">Contact</a></nav></header>\n\n<main id=\"top\">\n<section class=\"hero\"><div class=\"wrap hero-grid\"><div>\n<span class=\"pill\">Fast \u2022 Free \u2022 HD Quality</span>\n<h1>Video <span>Downloader</span><br>For All Your Needs</h1>\n<p class=\"lead\">Download TikTok, Facebook, Instagram and YouTube videos in HD quality. Fast, free and easy to use. Only save videos you own or have permission for.</p>\n<div class=\"download-card\"><form class=\"download-form\" id=\"f\">\n<div class=\"input-wrap\"><span>\ud83d\udd17</span><input id=\"url\" type=\"url\" inputmode=\"url\" placeholder=\"Paste your video link here...\" aria-label=\"Video link\"><button class=\"paste-btn\" id=\"pasteBtn\" type=\"button\">Paste</button><button class=\"clear\" id=\"clearBtn\" type=\"button\" aria-label=\"Clear link\">\u00d7</button></div>\n<button class=\"download-btn\" id=\"btn\" type=\"submit\">\u2b07 Download</button></form>\n<div class=\"msg\" id=\"msg\" role=\"alert\"></div><div id=\"privHelp\" style=\"display:none;margin-top:14px;text-align:left;background:#faf5ff;border:1px solid #e9d5ff;border-radius:16px;padding:16px\">\n<h3 style=\"margin:0 0 8px;font-size:17px\">Private Video Help (your own / permitted videos only)</h3>\n<p style=\"margin:0 0 8px;font-size:14px;color:#403a55\">1) If it is your post, change its audience to <b>Public</b> in Facebook, then paste the link again above.<br>\n2) Or save/download the video in the Facebook app (or screen-record your own video), then <a href=\"/video-splitter\" style=\"color:#a21caf;font-weight:800\">upload the file to our free tools</a>.<br>\n3) Desktop only: open the video in your own logged-in Facebook tab, view page source (Ctrl+U), copy all (Ctrl+A, Ctrl+C), and paste it below. The MP4 link is extracted <b>locally in your browser</b> — the source is never sent to our server. Never paste your password or cookies anywhere. On iPhone there is no view-source, so use option 1 or 2.</p>\n<textarea id=\"privSrc\" rows=\"4\" placeholder=\"Paste Facebook page source here (processed only on this device)\" style=\"width:100%;box-sizing:border-box;border:1px solid #d8b4fe;border-radius:11px;padding:10px;font:inherit;font-size:13px\"></textarea>\n<button id=\"privBtn\" type=\"button\" style=\"margin-top:8px;border:0;border-radius:11px;padding:11px 16px;color:#fff;font-weight:850;cursor:pointer;background:linear-gradient(90deg,#7c3aed,#db2777)\">Extract MP4 on this device</button>\n<div id=\"privOut\" style=\"margin-top:10px;font-size:14px\"></div>\n<p style=\"margin:10px 0 0;font-size:13px;color:#625b76\">Desktop bookmarklet: drag this to your bookmarks bar, then click it while your own video is open in Facebook — it reads the page locally and opens the MP4. Nothing is sent to CleanSave. <a id=\"bmLink\" href=\"#\" style=\"color:#a21caf;font-weight:800\">CleanSave Private Helper</a></p>\n</div><div class=\"result\" id=\"result\"></div><div id=\"prog\" style=\"display:none;margin-top:14px;background:#ede9fe;border-radius:999px;overflow:hidden\"><div id=\"bar\" style=\"height:10px;width:0;background:linear-gradient(90deg,#7c3aed,#db2777)\"></div></div><p id=\"dlstat\" style=\"display:none;color:#625b76;font-size:14px\"></p><button id=\"install\" type=\"button\" style=\"display:none;margin-top:12px;border:1px solid #d8b4fe;background:#faf5ff;color:#86198f;border-radius:11px;padding:10px 14px;font-weight:850\">Install App</button><p id=\"ios\" style=\"display:none;color:#625b76;font-size:14px\">iPhone: tap Share in Safari, then \u201cAdd to Home Screen\u201d.</p>\n<p class=\"privacy\">\ud83d\udee1 We respect your privacy. No data is stored on our servers.</p></div>\n</div><div class=\"platform-art\" aria-hidden=\"true\"><div class=\"tile t\">\u266a</div><div class=\"tile f\">f</div><div class=\"tile i\">\u25ce</div></div></div></section>\n\n<div class=\"ad-slot\" aria-hidden=\"true\">ADVERTISEMENT</div><section class=\"section\" id=\"tools\"><div class=\"wrap\">\n<div class=\"eyebrow\">FREE VIDEO TOOLS</div><h2>Our Popular Tools</h2><p class=\"section-sub\">All tools are 100% free to use. No sign up required.</p>\n<div class=\"tools\">\n<article class=\"tool\"><div class=\"tool-icon\">\u266a</div><div><h3>TikTok Downloader</h3><p>Download TikTok videos without watermark in HD quality.</p></div><a href=\"/tiktok-video-downloader\"><span>Download Now \u2192</span>\u203a</a></article>\n<article class=\"tool\"><div class=\"tool-icon\" style=\"color:#1877f2\">f</div><div><h3>Facebook Downloader</h3><p>Download Facebook videos in HD quality. Fast and easy.</p></div><a href=\"/facebook-video-downloader\"><span>Download Now \u2192</span>\u203a</a></article>\n<article class=\"tool\"><div class=\"tool-icon\" style=\"color:#e1306c\">\u25ce</div><div><h3>Instagram Downloader</h3><p>Download Instagram videos, Reels, IGTV in HD quality.</p></div><a href=\"/instagram-reels-downloader\"><span>Download Now \u2192</span>\u203a</a></article>\n<article class=\"tool\"><div class=\"tool-icon\" style=\"color:#9333ea\">\u25a6</div><div><h3>All Free Tools</h3><p>Explore more free online tools for all your video needs.</p></div><a href=\"#all-tools\"><span>View All Tools \u2192</span>\u203a</a></article>\n</div>\n<div class=\"all-tools\" id=\"all-tools\">\n<a href=\"/video-splitter\">\u2702 Video Splitter</a><a href=\"/video-trimmer\">\u2702 Video Trimmer</a><a href=\"/video-compressor\">\ud83d\udddc Compressor</a><a href=\"/video-to-mp3\">\ud83c\udfb5 Video to MP3</a><a href=\"/video-to-gif\">\ud83c\udf9e Video to GIF</a><a href=\"/video-thumbnail-extractor\">\ud83d\uddbc Thumbnail</a><a href=\"/video-converter\">\ud83d\udd04 Converter</a><a href=\"/video-watermark\">\ud83d\udca7 Watermark</a><a href=\"/photo-tools\">\ud83d\udcf8 Photo Tools</a><a href=\"/video-merger\">\ud83e\udde9 Merger</a>\n</div></div></section>\n\n\n<div class=\"wrap\"><div class=\"ad-slot\" aria-hidden=\"true\">ADVERTISEMENT</div></div></main>\n\n<footer><div class=\"wrap\"><div class=\"foot\">\n<div><a class=\"logo cs-logo-trigger\" href=\"#top\"><span class=\"cloud\">\u2601\u2193</span>Clean<b>Save</b></a><p style=\"color:#625b76;line-height:1.6\">Fast, free and reliable video downloader for TikTok, Facebook and Instagram.</p></div>\n<div><h4>Quick Links</h4><a href=\"#top\">Home</a><a href=\"#tools\">All Tools</a><a href=\"/blog\">Blog</a><a href=\"/contact\">Contact Us</a><a href=\"/faq\">FAQ</a></div>\n<div><h4>Tools</h4><a href=\"/tiktok-video-downloader\">TikTok Downloader</a><a href=\"/facebook-video-downloader\">Facebook Downloader</a><a href=\"/instagram-reels-downloader\">Instagram Downloader</a><a href=\"#all-tools\">All Free Tools</a></div>\n<div><h4>Legal</h4><a href=\"/privacy\">Privacy Policy</a><a href=\"/terms\">Terms of Service</a><a href=\"/dmca\">DMCA</a><a href=\"/terms\">Disclaimer</a></div>\n<div><h4>Contact</h4><a href=\"/contact\">Contact CleanSave</a><a href=\"#top\">Support</a></div>\n</div><div class=\"copyright\"><span>\u00a9 2026 CleanSave. All rights reserved.</span><span>Made with \u2665 for our users</span></div></div></footer>\n\n<nav class=\"bottom-nav\"><a class=\"active\" href=\"#top\"><b>\u2302</b>Home</a><a href=\"#tools\"><b>\u25a6</b>All Tools</a><a href=\"/blog\"><b>\u25a4</b>Blog</a><a href=\"/contact\"><b>\u25ce</b>Contact</a></nav>\n<script>\nconst $=id=>document.getElementById(id);\n$('menuBtn').onclick=()=>$('mobileMenu').classList.toggle('open');\n$('clearBtn').onclick=()=>{$('url').value='';$('msg').textContent='';$('result').style.display='none';$('url').focus()};\n$('pasteBtn').onclick=async()=>{try{const t=await navigator.clipboard.readText();const m=t.match(/https?:\\/\\/[^\\s<>\"]+/i);$('url').value=m?m[0]:t.trim();$('msg').textContent=$('url').value?'Link pasted \u2713':'Clipboard is empty \u2014 copy a video link first.'}catch(e){$('msg').textContent='Clipboard permission was blocked \u2014 tap the box and choose Paste.'}};\nconst f=document.getElementById('f'),btn=document.getElementById('btn'),msg=document.getElementById('msg'),res=document.getElementById('result');\nconst convCache={};\nasync function convertDown(blob,target,onProg,key){\n const ck=key+'|'+target+'|'+blob.size;if(convCache[ck])return convCache[ck];\n if(blob.size>157286400)throw new Error('file over 150 MB is too large to convert on a phone');\n const [{FFmpeg},{fetchFile,toBlobURL}]=await Promise.all([\n  import('/ffmpeg/index.js'),\n  import('/ffmpeg-util/index.js')]);\n const ff=new FFmpeg();\n ff.on('progress',({progress})=>onProg(Math.max(0,Math.min(1,progress))*100));\n  await ff.load({coreURL:location.origin+'/ffmpeg-core/ffmpeg-core.js',wasmURL:location.origin+'/ffmpeg-core/ffmpeg-core.wasm'});\n await ff.writeFile('in.mp4',await fetchFile(blob));\n // scale short side exactly to target, keep aspect, even dimensions;\n // lanczos + mild sharpen enhances upscaled owner options\n const vf=`scale='if(gt(iw,ih),-2,${target})':'if(gt(iw,ih),${target},-2)':flags=lanczos,unsharp=5:5:0.6:5:5:0`;\n const code=await ff.exec(['-i','in.mp4','-vf',vf,'-c:v','libx264','-preset','veryfast','-crf','23','-c:a','aac','-b:a','128k','-movflags','+faststart','out.mp4']);\n if(code!==0)throw new Error('converter error '+code);\n const data=await ff.readFile('out.mp4');\n const out=new Blob([data.buffer],{type:'video/mp4'});\n convCache[ck]=out;return out}\n\nfunction fbExtractFromSource(t){\n t=String(t||'');\n const clean=s=>{try{s=JSON.parse('\"'+s.replace(/\"/g,'\\\\\"')+'\"')}catch(e){} return s.replace(/\\\\\\//g,'/').replace(/&amp;/g,'&')};\n const keys=['playable_url_quality_hd','browser_native_hd_url','hd_src','playable_url','browser_native_sd_url','sd_src'];\n const out=[];\n for(const k of keys){\n  const re=new RegExp('\"'+k+'\"\\\\s*:\\\\s*\"((?:[^\"\\\\\\\\]|\\\\\\\\.)+)\"','g');\n  let m; while((m=re.exec(t))){const u=clean(m[1]); if(/^https:\\/\\//.test(u)&&/\\.mp4|fbcdn/.test(u)&&!out.some(x=>x.url===u)) out.push({key:k,url:u});}\n }\n return out;\n}\nfunction showPrivateHelp(){const h=document.getElementById('privHelp');if(h)h.style.display='block';}\n(function(){\n const bm=document.getElementById('bmLink');\n if(bm){const code=\"javascript:(function(){var t=document.documentElement.innerHTML;var keys=['playable_url_quality_hd','browser_native_hd_url','hd_src','playable_url','browser_native_sd_url','sd_src'];for(var i=0;i<keys.length;i++){var m=t.match(new RegExp('\\\"'+keys[i]+'\\\"\\\\\\\\s*:\\\\\\\\s*\\\"((?:[^\\\"\\\\\\\\\\\\\\\\]|\\\\\\\\\\\\\\\\.)+)\\\"'));if(m){var u=m[1].replace(/\\\\\\\\\\\\\\\\\\\\//g,'/').replace(/&amp;/g,'&');window.open(u,'_blank');return;}}alert('No MP4 found on this page. Play your own video first, then click the bookmarklet again.');})()\";bm.href=code;}\n const btn=document.getElementById('privBtn');\n if(btn)btn.onclick=function(){\n  const out=document.getElementById('privOut');\n  const found=fbExtractFromSource(document.getElementById('privSrc').value);\n  document.getElementById('privSrc').value='';\n  if(!found.length){out.textContent='No MP4 link found in that source. Open your own video in Facebook desktop, view source (Ctrl+U), copy all, and paste again.';return;}\n  out.innerHTML=found.map(function(x,i){return '<p style=\"margin:6px 0\"><a href=\"'+x.url.replace(/\"/g,'&quot;')+'\" target=\"_blank\" rel=\"noopener\" style=\"color:#a21caf;font-weight:800\">Open MP4 '+(i+1)+' ('+(/hd/i.test(x.key)?'HD':'SD')+')</a> — then save it from that tab.</p>'}).join('');\n };\n})();\nasync function muxAudio(videoBlob,audioBlob,onProg){\n const [{FFmpeg},{fetchFile,toBlobURL}]=await Promise.all([import('/ffmpeg/index.js'),import('/ffmpeg-util/index.js')]);\n const ff=new FFmpeg();\n ff.on('progress',({progress})=>onProg(Math.max(0,Math.min(1,progress))*100));\n await ff.load({coreURL:location.origin+'/ffmpeg-core/ffmpeg-core.js',wasmURL:location.origin+'/ffmpeg-core/ffmpeg-core.wasm'});\n await ff.writeFile('v.mp4',await fetchFile(videoBlob));\n await ff.writeFile('a.m4a',await fetchFile(audioBlob));\n const code=await ff.exec(['-i','v.mp4','-i','a.m4a','-c','copy','-shortest','-movflags','+faststart','out.mp4']);\n if(code!==0)throw new Error('mux error '+code);\n const data=await ff.readFile('out.mp4');\n return new Blob([data.buffer],{type:'video/mp4'});\n}\n\nconst friendlyMsg=m=>{m=String(m||'');if(!m||/promise|undefined is not|Cannot read|not a function|TypeError|ReferenceError|handle_cross|fetch failed|NetworkError|Load failed|converter error|incomplete/i.test(m))return 'This video could not be loaded right now. Wait a few seconds and tap Download again, or copy the link again from the original post.';return m};\nf.addEventListener('submit',async e=>{e.preventDefault();msg.textContent='';res.style.display='none';const _p=document.getElementById('prog'),_s=document.getElementById('dlstat'),_b=document.getElementById('bar');if(_p)_p.style.display='none';if(_b)_b.style.width='0';if(_s){_s.style.display='none';_s.textContent=''}const _h=document.getElementById('privHelp');if(_h)_h.style.display='none';btn.disabled=true;btn.textContent='Processing\u2026';\ntry{const r=await fetch('/api/resolve',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:document.getElementById('url').value.trim()})});\nconst d=await r.json().catch(()=>({}));if(!r.ok||!Array.isArray(d.variants)||!d.variants.filter(v=>v&&typeof v==='object').length)throw new Error(friendlyMsg(d.error)||'This video could not be loaded. It may be private, login-walled, or only available above 1080p for public download. Try opening the original post and copying its link again.');d.variants=d.variants.filter(v=>v&&typeof v==='object');d.title=d.title||'video';\nconst esc=s=>String(s).replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]));\nconst thumb=/^https:\\/\\//.test(d.thumbnail||'')?d.thumbnail:null;\nconst dur=d.duration?Math.floor(d.duration/60)+':'+String(Math.round(d.duration%60)).padStart(2,'0'):null;\nconst fmtSize=b=>b?(b>=1073741824?(b/1073741824).toFixed(2)+' GB':(b/1048576).toFixed(1)+' MB'):null;\nconst qNum=v=>{v=v||{};if(v.width&&v.height)return Math.min(v.width,v.height);const m=String(v.label||'').match(/(\\d{3,4})\\s*p/i);if(m)return +m[1];return parseInt(v.resolution)||v.quality||0};\nconst qBadge=v=>{const q=qNum(v);return q?q+'p':(/HD/.test((v&&v.label)||'')?'HD':/SD/.test((v&&v.label)||'')?'SD':'MP4')};\nconst qMeta=v=>{v=v||{};const parts=[];if(v.width&&v.height)parts.push(v.width+'\u00d7'+v.height);parts.push(v.format||'MP4');const sz=fmtSize(v.size);parts.push(sz||'size shown during download');if(v.watermark===false)parts.push('watermark-free source');if(v.watermark===true)parts.push('may have watermark');return parts.join(' \u00b7 ')};\nmsg.textContent='';res.innerHTML='<p class=\"restitle\">'+esc(d.title)+(dur?' \u00b7 '+dur:'')+'</p><div class=\"reschips\" id=\"reschips\">'+(()=>{const qOf=v=>qNum(v);\nconst best=d.variants.reduce((a,v)=>qOf(v)>qOf(a)?v:a,d.variants[0]);const bestQ=qOf(best);\nconst have=new Set(d.variants.map(qOf));\nconst targets=[];\nconst rows=d.variants.filter(v=>!v.convertOnly&&v.kind!=='audio').map((v,i)=>({q:qOf(v),html:'<a href=\"#\" class=\"rchip dlbtn'+(qBadge(v)==='SD'?' sd':'')+'\" data-i=\"'+(Number.isInteger(v.index)?v.index:i)+'\" data-t=\"'+(v.token||'')+'\"'+(v.needsMux?' data-mux=\"1\" data-audio=\"'+v.audioIndex+'\"':'')+'>\u2b07 '+esc(qBadge(v))+'</a>'}));\nif(d.publicMaxQuality&&d.withheldQuality>d.publicMaxQuality){rows.push({q:d.withheldQuality,html:'<span class=\"rchip locked\">\ud83d\udd12 '+d.withheldQuality+'p \u00b7 Coming soon</span>'})}\nrows.sort((a,b)=>b.q-a.q);let _prim=false;return rows.map((r)=>{if(!_prim&&r.html.indexOf('locked')<0){_prim=true;return r.html.replace('rchip','rchip primary')}return r.html}).join('')})()+'</div><p class=\"resnote2\">'+(d.variants.some(v=>v.convertOnly)?'Direct download \u2014 no converting, no waiting.':(d.publicMaxQuality?'Public downloads are available up to 1080p.':'Admin: all qualities unlocked.'))+' <a style=\"color:#9db4ff\" href=\"/video-splitter?url='+encodeURIComponent(document.getElementById('url').value.trim())+'\">\u2702\ufe0f Split</a></p>';\nres.style.display='block';let dlBusy=false;res.querySelectorAll('.dlbtn').forEach(a=>a.onclick=async ev=>{ev.preventDefault();if(dlBusy)return;dlBusy=true;const convT=+a.dataset.convert||0;const upT=a.dataset.upscale==='1';const prog=document.getElementById('prog'),bar=document.getElementById('bar'),stat=document.getElementById('dlstat');prog.style.display='block';stat.style.display='block';bar.style.width='2%';const src=document.getElementById('url').value.trim();msg.textContent='';const dlUrl='/api/download?src='+encodeURIComponent(src)+'&i='+a.dataset.i+'&t='+encodeURIComponent(a.dataset.t||'')+(convT?'&convert='+convT:'')+'&name='+encodeURIComponent(d.title);const fmt=b=>(b/1048576).toFixed(1)+' MB';let chunks=[],got=0,total=0,fname='';const t0=Date.now();\ntry{for(let attempt=0;attempt<4;attempt++){const ctrl=new AbortController();let stall=setTimeout(()=>ctrl.abort(),25000);const kick=()=>{clearTimeout(stall);stall=setTimeout(()=>ctrl.abort(),25000)};\ntry{const headers=got>0?{range:'bytes='+got+'-'}:{};const r=await fetch(dlUrl,{headers,signal:ctrl.signal});kick();\nif(r.status===416&&total&&got>=total)break;\nif(!r.ok&&r.status!==206){msg.textContent=friendlyMsg((await r.json().catch(()=>({}))).error)||'Download failed. Please try again.';prog.style.display='none';stat.style.display='none';res.style.display='none';return}\nif(got>0&&r.status===200){chunks=[];got=0} // server ignored Range: restart cleanly, never append duplicate bytes\nconst cl=+r.headers.get('content-length')||0;const cr=r.headers.get('content-range');total=cr?+cr.split('/')[1]||total:(r.status===206?got+cl:cl||total);\nconst cd=r.headers.get('content-disposition')||'';const mStar=cd.match(/filename\\*=UTF-8''([^;]+)/i),mPlain=cd.match(/filename=\"([^\"]+)\"/i);try{fname=mStar?decodeURIComponent(mStar[1]):(mPlain?mPlain[1]:fname)}catch{}\nif(convT&&total>157286400){msg.textContent='This file is over 150 MB \u2014 too large to convert safely on a phone. Try the Video Converter tool on a computer, or a shorter video.';prog.style.display='none';stat.style.display='none';return}\nif(!convT&&!a.dataset.mux&&total>83886080){clearTimeout(stall);stat.textContent='Large file ('+fmt(total)+') \u2014 saving directly, keep this screen open\u2026';const a2=document.createElement('a');a2.href=dlUrl;a2.download=fname||'video.mp4';document.body.appendChild(a2);a2.click();a2.remove();bar.style.width='100%';setTimeout(()=>{prog.style.display='none'},1500);return}\nconst reader=r.body.getReader();\nwhile(true){const{done,value}=await reader.read();if(done)break;kick();chunks.push(value);got+=value.length;const pct=total?Math.min(100,got/total*100):0;bar.style.width=(total?pct:50)+'%';const secs=Math.max(1,(Date.now()-t0)/1000);stat.textContent=(total?Math.floor(pct)+'% \u00b7 '+fmt(got)+' / '+fmt(total):fmt(got))+' \u00b7 '+(got/1048576/secs).toFixed(1)+' MB/s \u2014 keep this screen open'}\nclearTimeout(stall);\nif(total&&got<total)throw new Error('incomplete');\nbreak;\n}catch(err){clearTimeout(stall);if(attempt===3)throw err;stat.textContent='Connection slow \u2014 resuming from '+fmt(got)+'\u2026 (retry '+(attempt+1)+'/3)';await new Promise(r2=>setTimeout(r2,1500*(attempt+1)))}}\nlet blob=new Blob(chunks,{type:'video/mp4'});chunks=[];\nif(a.dataset.mux){stat.textContent='Downloading sound and adding it on your device — keep this screen open…';\ntry{const ar=await fetch('/api/download?src='+encodeURIComponent(src)+'&i='+a.dataset.audio+'&part=audio&t='+encodeURIComponent(a.dataset.t||''));if(!ar.ok)throw new Error('audio failed');const audioBlob=await ar.blob();if(blob.size+audioBlob.size>157286400)throw new Error('too large to mux on phone');blob=await muxAudio(blob,audioBlob,(pc)=>{bar.style.width=Math.max(5,Math.min(99,pc))+'%';stat.textContent='Adding sound… '+Math.floor(pc)+'% — keep this screen open'})}\ncatch(me){msg.textContent='Sound could not be added on this device. Try 360p, or use the Video Converter tool on a computer.';prog.style.display='none';stat.style.display='none';return}}\n\nif(convT){stat.textContent=(upT?'Resizing to ':'Converting to ')+convT+'p on your device \u2014 keep this screen open\u2026';bar.style.width='5%';\ntry{blob=await convertDown(blob,convT,(pc)=>{bar.style.width=Math.max(5,Math.min(99,pc))+'%';stat.textContent=(upT?'Resizing to ':'Converting to ')+convT+'p\u2026 '+Math.floor(pc)+'% \u2014 keep this screen open'},src)}\ncatch(ce){msg.textContent=(upT?'Resize to ':'Conversion to ')+convT+'p could not finish on this device. Try 360p, or use the Video Converter tool.';prog.style.display='none';stat.style.display='none';return}}\nconst a2=document.createElement('a');a2.href=URL.createObjectURL(blob);\nif(!/^[A-Za-z0-9][A-Za-z0-9-_ ]*\\.mp4$/.test(fname)){const ta=document.createElement('textarea');ta.innerHTML=d.title||'video';fname=(ta.value.replace(/\\uFFFD/g,' ').normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'').replace(/\\b[xu]fffd\\b/gi,' ').replace(/[^A-Za-z0-9-_ ]+/g,' ').replace(/\\s+/g,' ').trim().slice(0,60).trim()||'video')+'.mp4'}\nif(convT)fname=fname.replace(/\\.mp4$/i,'-'+convT+'p'+(upT?'-resized':'')+'.mp4');a2.download=fname;document.body.appendChild(a2);a2.click();a2.remove();setTimeout(()=>URL.revokeObjectURL(a2.href),60000);bar.style.width='100%';stat.textContent='Done \u2014 '+fmt(blob.size)+' saved'+(convT?' ('+convT+'p '+(upT?'resized':'converted')+')':'')+'.';setTimeout(()=>{prog.style.display='none'},1500);\n}catch(err){msg.textContent='Download stopped ('+fmt(got)+(total?' of '+fmt(total):'')+'). Check internet and tap Download MP4 again \u2014 it resumes where possible.';prog.style.display='none';stat.style.display='none'}finally{dlBusy=false}});}catch(err){const _p2=document.getElementById('prog'),_s2=document.getElementById('dlstat');if(_p2)_p2.style.display='none';if(_s2){_s2.style.display='none';_s2.textContent=''}if(/private or restricted|Private Video Help/i.test(err&&err.message||''))showPrivateHelp();msg.textContent=friendlyMsg(err&&err.message)}finally{btn.disabled=false;btn.textContent='\u2b07 Download'}});\nlet deferred;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;document.getElementById('install').style.display='inline-block'});\ndocument.getElementById('install').onclick=async()=>{if(deferred){deferred.prompt();await deferred.userChoice;deferred=null;document.getElementById('install').style.display='none'}};\nif(/iphone|ipad/i.test(navigator.userAgent)&&!navigator.standalone)document.getElementById('ios').style.display='block';\n\ndocument.querySelectorAll('.cs-logo-trigger').forEach(function(el){var n=0,t=0;el.addEventListener('click',function(e){var now=Date.now();n=(now-t<2500)?n+1:1;t=now;if(n>=5){e.preventDefault();n=0;location.href='__CS_LOGIN_PATH__'}})});\nif('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(function(reg){reg.update()}).catch(function(){})})}\n</script></body></html>\n".replaceAll("__CS_LOGIN_PATH__", loginPath(env));
      html = html.replace(/<title>([^<]*) \| CleanSave \| CleanSave<\/title>/i, "<title>$1 | CleanSave</title>");
      html = html.split("https://cleansave-downloader.sharp-drive.workers.dev").join("https://cleansaveapp.com");
      if (url.pathname === "/contact" && !html.includes("support@cleansaveapp.com")) html = html.replace("</main>", '<p>Email us: <a href="mailto:support@cleansaveapp.com">support@cleansaveapp.com</a></p></main>').replace("</body>", '<p style="text-align:center"><a href="mailto:support@cleansaveapp.com">support@cleansaveapp.com</a></p></body>');
      if ((url.pathname === "/" || url.pathname === "/index.html" || url.pathname === "/youtube-video-downloader") && !html.includes("cs-yt-supported")) html = html.replace("</body>", '<p id="cs-yt-supported" style="text-align:center;color:#625b76;font-size:13px;padding:0 16px 90px">CleanSave supports public TikTok, Facebook, Instagram and YouTube videos you own or have rights to save. Private or age-restricted videos are not supported.</p></body>');
      if (!html.includes("/cookie-policy")) html = html.replace('href="/dmca"', 'href="/dmca"').replace("</footer>", ' · <a href="/cookie-policy">Cookie Policy</a></footer>');
      html = html.replace("Thumbnail Extractor</a> · <a href=\"/video-merger\">Video Merger</a>", "Thumbnail Extractor</a> · <a href=\"/video-merger\">Video Merger</a> · <a href=\"/video-converter\">Video Converter</a> · <a href=\"/video-watermark\">Video Watermark</a> · <a href=\"/photo-tools\">Photo Tools</a>");
      html = html.split("up to 720p").join("up to 1080p");
      html = html.split("YouTube downloading is not supported.").join("Public YouTube videos are supported; private or age-restricted videos are not.");
      html = html.split("TikTok, Facebook & Instagram").join("TikTok, Facebook, Instagram & YouTube");
      html = html.split("TikTok, Facebook and Instagram").join("TikTok, Facebook, Instagram and YouTube");
      html = html.split("TikTok, Facebook, Instagram videos").join("TikTok, Facebook, Instagram and YouTube videos");
      if (!html.includes("/youtube-video-downloader")) html = html.split('href="/instagram-reels-downloader">Instagram Downloader</a>').join('href="/instagram-reels-downloader">Instagram Downloader</a><a href="/youtube-video-downloader">YouTube Downloader</a>');
      if ((url.pathname === "/" || url.pathname === "/index.html" || url.pathname === "/youtube-video-downloader") && !html.includes('id="cs-platform-chips"')) {
        const chips = '<a class="cs-start" href="#f">\u2b07 Start Download \u2192</a><div id="cs-platform-chips" class="cs-da-chips"><a href="/facebook-video-downloader"><span class="cs-da-dot" style="background:#1877f2">f</span><b>Facebook</b><small>Download</small></a><a href="/instagram-reels-downloader"><span class="cs-da-dot" style="background:linear-gradient(45deg,#f59e0b,#ec4899,#8b5cf6)">\u25ce</span><b>Instagram</b><small>Download</small></a><a href="/tiktok-video-downloader"><span class="cs-da-dot" style="background:#111">\u266a</span><b>TikTok</b><small>Download</small></a><a href="/youtube-video-downloader"><span class="cs-da-dot" style="background:#ff0033">\u25b6</span><b>YouTube</b><small>Download</small></a></div>';
        html = html.replace('<div class="download-card">', chips + '<div class="download-card">');
        html = html.replace('<div class="tools">', '<div class="tools"><article class="tool" id="cs-yt-card"><div class="tool-icon" style="color:#e62117">\u25b6</div><div><h3>YouTube Downloader</h3><p>Download public YouTube videos and Shorts in HD quality up to 1080p. Private or age-restricted videos are not supported.</p></div><a href="/youtube-video-downloader"><span>Download Now \u2192</span>\u203a</a></article>');
      }
      if (url.pathname === "/youtube-video-downloader") {
        html = html.replace(/<title>[^<]*<\/title>/, "<title>YouTube Video Downloader \u2014 Free Public YouTube & Shorts Downloader | CleanSave</title>");
        html = html.replace(/name="description" content="[^"]*"/, 'name="description" content="Download public YouTube videos and Shorts you own or have permission for, in HD quality. Fast, free and easy. Private or age-restricted videos are not supported."');
        html = html.replace(/rel="canonical" href="[^"]*"/, 'rel="canonical" href="https://cleansaveapp.com/youtube-video-downloader"');
        html = html.replace(/property="og:url" content="[^"]*"/, 'property="og:url" content="https://cleansaveapp.com/youtube-video-downloader"');
        html = html.replace(/property="og:title" content="[^"]*"/, 'property="og:title" content="YouTube Video Downloader | CleanSave"');
        html = html.replace("Video <span>Downloader</span><br>For All Your Needs", "YouTube Video <span>Downloader</span><br>Public Videos & Shorts");
      }
      html = addSocialMeta(html, url.pathname);
      const fixes = "<style id=\"cs-functional-fixes\">\nform{flex-wrap:wrap!important}.pasteMsg{flex:0 0 100%!important;order:3!important;width:100%!important}\n.badges{display:flex!important;flex-wrap:wrap!important;justify-content:center!important;gap:6px!important}.badges span{margin:0!important;white-space:normal!important}\n.seg button:not(.on){background:#0d1326!important;background-image:none!important;border:1px solid #2b3554!important;box-shadow:none!important;color:#cbd5e1!important}\n.seg button.on{background:linear-gradient(90deg,#7c3aed,#ec4899,#f97316)!important;color:#fff!important}\n#log:empty::before{content:\"Ready. Choose a file to begin.\";color:#7c8aa5}\n@media(max-width:640px){.badges span{font-size:12px!important;padding:5px 9px!important}}\n</style>";
      if (!html.includes('id="cs-new-theme"')) html = html.includes("</body>") ? html.replace("</body>", "<style id=\"cs-new-theme\">.ad-slot{display:none!important}@media(max-width:640px){.download-form{flex-wrap:wrap!important;max-width:100%!important}.input-wrap{flex:1 1 170px!important}.paste-btn{flex:0 1 auto!important;padding:0 12px!important}.download-btn{flex:1 1 100%!important;min-height:52px!important}}@media(max-width:640px){.bottom-nav{display:none!important}body{padding-bottom:calc(84px + env(safe-area-inset-bottom))!important}.top{z-index:40!important}.cs-dots{height:34px!important;padding:0 11px!important;font-size:12px!important;top:calc(8px + env(safe-area-inset-top))!important}.hero,.hero-grid{padding-top:14px!important;padding-bottom:14px!important}h1{margin:10px 0 8px!important}.lead{margin:8px auto!important}#cs-platform-chips{justify-content:center!important}}@media(max-width:640px){.wrap{max-width:100%!important;padding-left:14px!important;padding-right:14px!important;box-sizing:border-box!important}.hero-grid{grid-template-columns:minmax(0,1fr)!important;max-width:100%!important}.hero,.download-card,.lead{min-width:0!important;max-width:100%!important;box-sizing:border-box!important}h1{font-size:clamp(30px,9.5vw,42px)!important;overflow-wrap:break-word!important}.input-wrap{display:flex!important;min-width:0!important}.input-wrap input{min-width:0!important;flex:1 1 auto!important}}:root{--cs-bg:#fbf9ff!important;--cs-card:#fff!important;--cs-text:#17122b!important;--cs-muted:#625b76!important;--cs-line:#eee5ff!important}html,body{overflow-x:clip;max-width:100%}body{background:radial-gradient(900px 500px at 15% -10%,rgba(124,58,237,.14),transparent 60%),radial-gradient(800px 460px at 90% 0%,rgba(236,72,153,.12),transparent 55%),#fbf9ff!important;color:#17122b!important}body::before,body::after{display:none!important}a{color:#a21caf!important}.card,.tool,.box,section.card{background:#fff!important;border:1px solid #eee5ff!important;box-shadow:0 16px 42px rgba(88,28,135,.08)!important}input,select,textarea{background:#fff!important;color:#17122b!important;border:1px solid #ddd6fe!important}.small,p,li,footer{color:#625b76}.badges span,.badge{background:#faf5ff!important;border-color:#e9d5ff!important;color:#6d28d9!important}.cs-bottom-nav{display:none}@media(max-width:640px){body{padding-bottom:calc(76px + env(safe-area-inset-bottom))!important}.cs-bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:60;display:grid;grid-template-columns:repeat(4,1fr);background:rgba(255,255,255,.97);border-top:1px solid #eee5ff;padding:8px 8px calc(8px + env(safe-area-inset-bottom))}.cs-bottom-nav a{text-align:center;font-size:11px;font-weight:800;color:#756d89!important;text-decoration:none}.cs-bottom-nav b{display:block;font-size:20px;line-height:1.15}}</style><nav class=\"cs-bottom-nav\"><a href=\"/\"><b>\u2302</b>Home</a><a href=\"/#tools\"><b>\u25a6</b>All Tools</a><a href=\"/blog\"><b>\u25a4</b>Blog</a><a href=\"/contact\"><b>\u25ce</b>Contact</a></nav>" + "</body>") : html + "<style id=\"cs-new-theme\">:root{--cs-bg:#fbf9ff!important;--cs-card:#fff!important;--cs-text:#17122b!important;--cs-muted:#625b76!important;--cs-line:#eee5ff!important}html,body{overflow-x:clip;max-width:100%}body{background:radial-gradient(900px 500px at 15% -10%,rgba(124,58,237,.14),transparent 60%),radial-gradient(800px 460px at 90% 0%,rgba(236,72,153,.12),transparent 55%),#fbf9ff!important;color:#17122b!important}body::before,body::after{display:none!important}a{color:#a21caf!important}.card,.tool,.box,section.card{background:#fff!important;border:1px solid #eee5ff!important;box-shadow:0 16px 42px rgba(88,28,135,.08)!important}input,select,textarea{background:#fff!important;color:#17122b!important;border:1px solid #ddd6fe!important}.small,p,li,footer{color:#625b76}.badges span,.badge{background:#faf5ff!important;border-color:#e9d5ff!important;color:#6d28d9!important}.cs-bottom-nav{display:none}@media(max-width:640px){body{padding-bottom:calc(76px + env(safe-area-inset-bottom))!important}.cs-bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:60;display:grid;grid-template-columns:repeat(4,1fr);background:rgba(255,255,255,.97);border-top:1px solid #eee5ff;padding:8px 8px calc(8px + env(safe-area-inset-bottom))}.cs-bottom-nav a{text-align:center;font-size:11px;font-weight:800;color:#756d89!important;text-decoration:none}.cs-bottom-nav b{display:block;font-size:20px;line-height:1.15}}</style><nav class=\"cs-bottom-nav\"><a href=\"/\"><b>\u2302</b>Home</a><a href=\"/#tools\"><b>\u25a6</b>All Tools</a><a href=\"/blog\"><b>\u25a4</b>Blog</a><a href=\"/contact\"><b>\u25ce</b>Contact</a></nav>";
      if (!html.includes('id="cs-functional-fixes"')) html = html.includes("</head>") ? html.replace("</head>", fixes + "</head>") : fixes + html;
      if (!html.includes('cs-logo-img')) {{
        const logoData = "data:image/webp;base64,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";
        html = html.split('<span class="cloud">\u2601\u2193</span>Clean<b>Save</b>').join('<img class="cs-logo-img" src="' + logoData + '" alt="CleanSave — Download, Save, Enjoy" width="420" height="237">');
        const favSvg = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="none"><defs><linearGradient id="g" x1="0" y1="0" x2="40" y2="40"><stop stop-color="#7335ef"/><stop offset="1" stop-color="#e52b89"/></linearGradient></defs><rect width="40" height="40" rx="9" fill="#faf8ff"/><path d="M11 30a8 8 0 0 1-1-16 11 11 0 0 1 21 3 7 7 0 0 1-1 13H11Z" stroke="url(#g)" stroke-width="3"/><path d="M20 14v12m-5-5 5 5 5-5" stroke="url(#g)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>');
        html = html.replace('href="/favicon.ico?v=logo1"', 'href="' + favSvg + '"');
        html = html.replace('href="/apple-touch-icon.png?v=logo1"', 'href="' + favSvg + '"');
        const logoCss = "<style id=\"cs-logo-css\">.cs-logo-img{height:46px;width:auto;display:block;object-fit:contain}footer .cs-logo-img,.foot .cs-logo-img{height:72px}@media(max-width:640px){.cs-logo-img{height:40px}footer .cs-logo-img,.foot .cs-logo-img{height:64px}}</style>";
        html = html.includes("</head>") ? html.replace("</head>", logoCss + "</head>") : logoCss + html;
      }}
      if ((url.pathname === "/" || url.pathname === "/index.html" || url.pathname === "/youtube-video-downloader") && !html.includes('id="cs-premium-v2"')) {
        const v2 = "<style id=\"cs-premium-v2\">body{background:#faf8ff!important;color:#17132c!important}.hero{background:radial-gradient(ellipse at 90% 20%,#f4d8fc,transparent 55%),linear-gradient(135deg,#f7f2ff,#fff7fc)!important}.download-card,.panel{background:#fff!important;border:1px solid #e9dff7!important;border-radius:16px!important;box-shadow:0 10px 30px rgba(100,32,160,.06)!important;box-sizing:border-box!important;max-width:100%!important}.input-wrap{min-width:0!important;box-sizing:border-box!important;height:52px!important}.input-wrap input{min-width:0!important;flex:1 1 auto!important}.download-btn{background:linear-gradient(100deg,#7835ef,#e52b89)!important;min-height:50px!important}.input-wrap{height:52px!important;max-height:52px!important;flex:none!important}@media(max-width:640px){.platform-art{display:block!important;min-height:0!important;margin-top:14px}.cs-v2-hero img{height:108px!important;object-fit:contain}}.ad-slot{display:none!important}@media(max-width:640px){.download-form{flex-direction:column!important}.input-wrap{width:100%!important;flex:none!important}.download-btn{width:100%!important}}</style>";
        html = html.includes("</head>") ? html.replace("</head>", v2 + "</head>") : v2 + html;
      }

      if (!html.includes('id="cs-premium-v2-assets"')) {
        const heroData = "data:image/webp;base64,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";
        const brandSvg = "<svg width=\"35\" height=\"35\" viewBox=\"0 0 40 40\" fill=\"none\" aria-hidden=\"true\"><defs><linearGradient id=\"g\"><stop stop-color=\"#7335ef\"/><stop offset=\"1\" stop-color=\"#e52b89\"/></linearGradient></defs><path d=\"M11 30a8 8 0 0 1-1-16 11 11 0 0 1 21 3 7 7 0 0 1-1 13H11Z\" stroke=\"url(#g)\" stroke-width=\"3\"/><path d=\"M20 14v12m-5-5 5 5 5-5\" stroke=\"url(#g)\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>";
        html = html.replace(/<img class="cs-logo-img"[^>]*>/g, '<span class="cs-v2-brand" style="display:inline-flex;align-items:center;gap:8px;font-size:25px;font-weight:800;letter-spacing:-1px;color:#17132c">' + brandSvg + 'Clean<span style="color:#8c35df;margin-left:-8px">Save</span></span>');
        html = html.replace(/<div class="platform-art"[^>]*>[\s\S]*?<\/div><\/div><\/section>/, '<div class="platform-art cs-v2-hero"><img src="' + heroData + '" alt="Facebook, Instagram, TikTok and YouTube" width="490" height="265" style="width:100%;height:auto;border-radius:24px;mix-blend-mode:multiply;display:block"></div></div></section>');
        const assetCss = '<style id="cs-premium-v2-assets">.cs-v2-hero{min-height:0!important}.cs-v2-brand svg{flex:none}@media(max-width:650px){.cs-v2-brand{font-size:23px!important}.cs-v2-hero img{height:108px!important;object-fit:contain}}</style>';
        html = html.includes("</head>") ? html.replace("</head>", assetCss + "</head>") : assetCss + html;
      }
      if ((url.pathname === "/" || url.pathname === "/index.html" || url.pathname === "/youtube-video-downloader") && !html.includes('id="cs-design-a"')) {
        html = html.replace("Video <span>Downloader</span><br>For All Your Needs", "Download Videos<br>from Your <span>Favourite</span><br>Platforms");
        html = html.replace("Download TikTok, Facebook, Instagram and YouTube videos in HD quality. Fast, free and easy to use. Only save videos you own or have permission for.", "Fast. Easy. Secure. 100% Free. TikTok, Facebook, Instagram and YouTube in HD quality up to 1080p. Only save videos you own or have permission for.");
        html = html.replace('<div class="tile i">\u25ce</div>', '<div class="tile i">\u25ce</div><div class="tile" style="right:16%;bottom:2%;color:#ff0033;transform:rotate(-6deg)">\u25b6</div>');
        const da = "<style id=\"cs-design-a\">"
        + "body{background:linear-gradient(180deg,#f6f0ff 0%,#fdf2f8 55%,#fff 100%)!important}"
        + ".hero{background:linear-gradient(180deg,#f6f0ff,#fdf2f8 70%,#fff)!important}"
        + ".pill{background:#fff!important;border:1px solid #f0dcff!important;color:#a21caf!important;letter-spacing:.14em;text-transform:uppercase}"
        + ".lead{color:#5b5470!important}"
        + ".cs-da-chips{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:20px 0 18px;max-width:520px}"
        + ".cs-da-chips a{display:flex;align-items:center;justify-content:center;gap:8px;padding:13px 6px;border-radius:16px;background:#fff;border:1.5px solid #eee3ff;font-weight:750;font-size:15.5px;color:#3b2a5d!important;box-shadow:0 6px 16px rgba(124,58,237,.07);text-decoration:none}"
        + ".cs-da-dot{width:26px;height:26px;border-radius:9px;display:grid;place-items:center;color:#fff;font-size:13px;flex:none}"
        + ".download-card{background:#fff!important;border:1px solid #f0e6ff!important;border-radius:24px!important;padding:16px!important;box-shadow:0 18px 40px rgba(124,58,237,.13)!important;margin-top:0!important}"
        + ".input-wrap{border:1.5px solid #e7dbff!important;border-radius:16px!important;background:#fcfaff!important}"
        + ".paste-btn{background:#f3eaff!important;color:#7c3aed!important;border:0!important;border-radius:12px!important;padding:11px 16px!important;font-weight:800!important}"
        + ".download-btn{background:linear-gradient(90deg,#7c3aed,#db2777)!important;border-radius:17px!important;box-shadow:0 12px 26px rgba(219,39,119,.32)!important}"
        + ".privacy{text-align:center;color:#7a7292!important}"
        + "@media(max-width:640px){.hero-grid{padding:22px 0 26px!important;text-align:left!important}.pill{margin:0!important}h1{font-size:36px!important;line-height:1.12!important;letter-spacing:-1px!important;margin:14px 0 10px!important}.lead{font-size:15.5px!important;line-height:1.55!important;margin:0!important}.cs-da-chips{max-width:100%}.download-form{flex-direction:column!important}.download-btn{width:100%!important;min-height:56px!important;font-size:18px!important}.input-wrap{min-height:56px!important}}"
        + "@media(max-width:340px){h1{font-size:31px!important}.cs-da-chips a{font-size:14px;padding:12px 4px}.lead{font-size:14.5px!important}}"
        + ".cs-start{display:inline-flex;align-items:center;gap:8px;margin:18px 0 4px;padding:13px 24px;border-radius:999px;background:linear-gradient(90deg,#7c3aed,#db2777);color:#fff!important;font-weight:850;font-size:15.5px;text-decoration:none;box-shadow:0 12px 26px rgba(219,39,119,.32)}"
        + ".cs-da-chips{grid-template-columns:repeat(4,1fr)!important;gap:8px;max-width:640px;background:#fff;border:1px solid #f0e6ff;border-radius:20px;padding:14px 8px;box-shadow:0 14px 34px rgba(124,58,237,.10)}"
        + ".cs-da-chips a{flex-direction:column;gap:3px;border:0!important;box-shadow:none!important;padding:6px 2px!important;font-size:13px!important}"
        + ".cs-da-chips a b{font-size:13px}.cs-da-chips a small{font-size:11px;color:#7a7292;font-weight:600}"
        + ".cs-da-dot{width:38px;height:38px;border-radius:12px;font-size:19px;box-shadow:0 8px 18px rgba(88,28,135,.18)}"
        + ".input-wrap input{border:0!important;background:transparent!important;box-shadow:none!important}"
        + ".tile{background:#fff!important;border-radius:34px!important;box-shadow:0 28px 65px rgba(88,28,135,.20)!important}"
        + "@media(max-width:640px){.cs-da-chips{max-width:100%}.cs-da-chips a b{font-size:12px}.cs-da-dot{width:34px;height:34px}}"
        + "</style>";
        html = html.includes("</head>") ? html.replace("</head>", da + "</head>") : da + html;
      }
      // batch1 P1: downloader mobile fit (all 4), WebM encoder args, photo-tools a11y.
      if (["/youtube-video-downloader","/facebook-video-downloader","/instagram-reels-downloader","/tiktok-video-downloader"].includes(url.pathname) && !html.includes('id="cs-dl-mobile-fix"')) {
        const dlCss = '<style id="cs-dl-mobile-fix">html,body{overflow-x:clip!important;max-width:100%!important}*,*::before,*::after{box-sizing:border-box}img,video{max-width:100%;height:auto}.download-card,.panel{max-width:100%!important}.download-form{display:flex;flex-wrap:wrap;max-width:100%}.input-wrap{min-width:0!important;flex:1 1 160px}.input-wrap input,#url{min-width:0!important;width:100%}.cs-da-chips{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;max-width:100%}.cs-da-chips a{min-width:0;overflow-wrap:anywhere}.cs-start{display:inline-flex;max-width:100%}.reschips{display:flex;flex-wrap:wrap;gap:8px;max-width:100%}.rchip{max-width:100%;overflow-wrap:anywhere}@media(max-width:640px){.download-btn{flex:1 1 100%}}</style>';
        html = html.includes("</head>") ? html.replace("</head>", dlCss + "</head>") : dlCss + html;
      }
      if (["/video-converter","/video-splitter","/video-watermark"].includes(url.pathname)) {
        // ffmpeg.wasm core has no libvpx-vp9/libopus (WebM always failed);
        // vp8 (libvpx) + vorbis are in the core. No-op if markup differs.
        html = html.split("libvpx-vp9").join("libvpx").split("libopus").join("libvorbis");
      }
      if (url.pathname === "/photo-tools") {
        const labels = { file:"Choose a picture to edit", removeBg:"Remove background with AI", bgtol:"Background tolerance", bgfeather:"Edge feather", customBg:"Custom background colour", bgFile:"Upload a background picture", compareBg:"Show original picture for comparison", zoom:"Zoom", bri:"Brightness", con:"Contrast", sat:"Colour saturation", sharp:"Sharpness", smooth:"Smooth and denoise", compare:"Show original picture for comparison" };
        for (const [id, label] of Object.entries(labels)) {
          html = html.replace(new RegExp('<input(?![^>]*aria-label)([^>]*\\bid="' + id + '"[^>]*)>'), '<input aria-label="' + label + '"$1>');
        }
        html = html.replace(/<p class="small" id="bgStatus">/, '<p class="small" id="bgStatus" role="status" aria-live="polite">');
      }
      // P2 inbound guide links from relevant platform/tool pages (asset pages,
      // worker-injected; guides were sitemap-only orphans).
      const csGuideFor = { "/tiktok-video-downloader": ["/guides/tiktok-downloader", "Read the TikTok downloader guide"],
        "/facebook-video-downloader": ["/guides/facebook-downloader", "Read the Facebook downloader guide"],
        "/instagram-reels-downloader": ["/guides/instagram-downloader", "Read the Instagram downloader guide"],
        "/video-splitter": ["/guides/video-splitter", "Read the video splitter guide"],
        "/video-watermark": ["/guides/watermark", "Read the watermark guide"] }[url.pathname];
      if (csGuideFor && !html.includes('href="' + csGuideFor[0] + '"')) {
        const gl = '<p class="cs-guide-link"><a href="' + csGuideFor[0] + '">' + csGuideFor[1] + "</a></p>";
        html = html.includes("</footer>") ? html.replace("</footer>", gl + "</footer>")
          : html.includes("</body>") ? html.replace("</body>", gl + "</body>") : html + gl;
      }
      if (html.includes("paste.js") && !html.includes('id="cs-paste-css"')) {
        const pst = '<style id="cs-paste-css">' + CS_PASTE_CSS +
          ".pasteWrap>button.pasteBtn{height:44px!important;min-height:44px!important;max-height:44px!important}</style>";
        html = html.includes("</head>") ? html.replace("</head>", pst + "</head>") : pst + html;
      }
      // P2 touch-target + focus-visible CSS: LAST style (after cs-new-theme),
      // home/YT Block A + premium-tools Block B on every transformed page
      // (premium.css is an asset; equivalent injected via worker transform).
      if (!html.includes('id="cs-p2-touch"')) {
        const tst = '<style id="cs-p2-touch">' + CS_P2_TOUCH_CSS + "</style>";
        html = html.includes("</body>") ? html.replace("</body>", tst + "</body>") : html + tst;
      }
      const isAdmin = await labAuthorized(req, env);
      if (isAdmin && !html.includes('id="cs-admin-tools"')) {
        const adminTools = "<style>/* Admin UI: Admin Tools pill on the right, premium white dropdown */\n.cs-admin{font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}\n.cs-dots{position:fixed;top:calc(12px + env(safe-area-inset-top));z-index:9999;height:42px;padding:0 16px;border-radius:999px;border:0;background:linear-gradient(90deg,#7c3aed,#db2777);color:#fff;font-size:14px;font-weight:800;letter-spacing:.01em;line-height:1;cursor:pointer;box-shadow:0 10px 24px rgba(190,24,93,.32),inset 0 1px 0 rgba(255,255,255,.35);display:flex;align-items:center;gap:8px;font-family:inherit}\n.cs-dots-right{right:12px}.cs-gear{font-size:17px;line-height:1}.cs-caret{font-size:12px;transition:transform .18s}\n.cs-dots[aria-expanded=\"true\"]{filter:brightness(1.06)}.cs-dots[aria-expanded=\"true\"] .cs-caret{transform:rotate(180deg)}\n.cs-menu{position:fixed;top:calc(62px + env(safe-area-inset-top));z-index:9999;width:min(250px,calc(100vw - 24px));background:rgba(255,255,255,.98);backdrop-filter:blur(16px);border:1px solid rgba(124,58,237,.10);border-radius:18px;box-shadow:0 20px 45px rgba(76,29,149,.20);overflow:hidden;color:#17203d;padding:8px;box-sizing:border-box}\n.cs-menu[hidden]{display:none}\n.cs-menu-right{right:12px}\n.cs-head{display:flex;align-items:center;gap:9px;padding:11px 12px;border-bottom:1px solid rgba(148,163,184,.16)}\n.cs-dot{width:8px;height:8px;border-radius:50%;background:#34d399;box-shadow:0 0 0 4px rgba(52,211,153,.14)}\n.cs-title{color:#fff;font-size:13px;font-weight:800;letter-spacing:.02em}.cs-sub{font-size:11px;color:#94a3b8;margin-top:1px}\n.cs-actions{display:grid;grid-template-columns:1fr;gap:2px;padding:0}\n.cs-btn{appearance:none;border:0;background:transparent;color:#17203d;border-radius:12px;min-height:44px;padding:8px 10px;display:flex;align-items:center;justify-content:flex-start;gap:11px;font-size:14px;font-weight:700;cursor:pointer;text-decoration:none;transition:.18s;width:100%;box-sizing:border-box;font-family:inherit;text-align:left}\n.cs-btn:hover{background:#f5f0ff}.cs-btn[aria-expanded=\"true\"]{background:#f1eaff}\n.cs-icon{width:26px;height:26px;flex:0 0 26px;display:grid;place-items:center;border-radius:50%;font-size:12px;line-height:1;color:#fff}\n.muse .cs-icon{background:linear-gradient(135deg,#7c3aed,#ec4899)}.browser .cs-icon{background:#2563eb}.scanner .cs-icon{background:#059669}.cs-icon.logout{background:linear-gradient(135deg,#e52b89,#7835ef);color:#fff;font-size:14px}.cs-logout{margin-top:6px;padding-top:6px;border-top:1px solid #f3e8ff}.cs-logout .cs-btn{color:#c2185b}.cs-logout .cs-btn:hover{background:#fdf2f8}\n.cs-panel{border-top:1px solid #ede9fe;padding:12px 8px 6px;max-height:min(58vh,520px);overflow:auto;color:#17203d}\n.cs-panel[hidden]{display:none}.cs-panel h2{font-size:15px;margin:0 0 4px;color:#17203d}.cs-panel p{font-size:12px;line-height:1.5;color:#64748b;margin:0 0 11px}\n.cs-row{display:flex;flex-direction:column;gap:8px}.cs-primary{min-height:40px}.cs-input,.cs-textarea{width:100%;background:#f8fafc;border:1px solid #e2e8f0;color:#17203d;border-radius:11px;padding:11px 12px;font:inherit;font-size:14px;outline:none;box-sizing:border-box}\n.cs-input:focus,.cs-textarea:focus{border-color:#8b5cf6;box-shadow:0 0 0 3px rgba(139,92,246,.18)}\n.cs-primary{border:0;border-radius:11px;padding:0 15px;color:#fff;font-weight:850;cursor:pointer;background:linear-gradient(90deg,#7c3aed,#ec4899);white-space:nowrap}\n.cs-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:9px 0}.cs-small{border:1px solid #e2e8f0;background:#f8fafc;color:#334155;border-radius:10px;min-height:38px;padding:8px;font-size:12px;font-weight:750;cursor:pointer;text-align:center}\n.cs-msg{min-height:17px;font-size:12px;color:#db2777;margin-top:8px}.cs-count{font-size:12px;color:#475569;font-weight:750;margin:8px 0}\n.cs-table{width:100%;border-collapse:collapse;font-size:12px}.cs-table th,.cs-table td{padding:8px 6px;border-top:1px solid #eef2ff;text-align:left;word-break:break-all}.cs-table a{color:#7c3aed;font-weight:800;text-decoration:none}\n</style>\n<div class=\"cs-admin\" id=\"cs-admin-tools\" aria-label=\"Admin Tools\">\n  <button class=\"cs-dots cs-dots-right\" id=\"csDotsRight\" type=\"button\" aria-expanded=\"false\" aria-controls=\"csMenuRight\" aria-label=\"Admin Tools menu\"><span class=\"cs-gear\">⚙</span>Admin Tools<span class=\"cs-caret\">▾</span></button>\n  <div class=\"cs-menu cs-menu-right\" id=\"csMenuRight\" hidden>\n    <nav class=\"cs-actions\" aria-label=\"Admin tools\">\n      <a class=\"cs-btn muse\" href=\"/lab#muse\"><span class=\"cs-icon\">✦</span>Muse</a>\n      <button class=\"cs-btn browser\" id=\"browserBtn\" type=\"button\" aria-expanded=\"false\" aria-controls=\"browserPanel\"><span class=\"cs-icon\">◎</span>Browser</button>\n      <button class=\"cs-btn scanner\" id=\"scannerBtn\" type=\"button\" aria-expanded=\"false\" aria-controls=\"scannerPanel\"><span class=\"cs-icon\">⌁</span>Scanner</button>\n      <form class=\"cs-logout\" method=\"POST\" action=\"/owner-logout\" style=\"margin:0\" aria-label=\"Logout\"><button class=\"cs-btn\" type=\"submit\"><span class=\"cs-icon logout\">⇥</span>Logout</button></form>\n    </nav>\n    <section class=\"cs-panel\" id=\"browserPanel\" hidden>\n      <h2>Browser</h2>\n      <p>Type only the inbox number. The full reusable.email address is built in.</p>\n      <div class=\"cs-row\">\n        <input class=\"cs-input\" id=\"browserNumber\" inputmode=\"numeric\" autocomplete=\"off\" placeholder=\"001\" aria-label=\"Inbox number\">\n        <button class=\"cs-primary\" id=\"openInbox\" type=\"button\">Open Inbox</button>\n      </div>\n      <div class=\"cs-msg\" id=\"browserMsg\" role=\"status\"></div>\n    </section>\n    <section class=\"cs-panel\" id=\"scannerPanel\" hidden>\n      <h2>Scanner</h2>\n      <p>Import your known MJP records, remove duplicates, organize them, and export to Excel. Messages are not opened or inspected.</p>\n      <textarea class=\"cs-textarea\" id=\"importText\" rows=\"4\" placeholder=\"001, 002, mjp101@reusable.email\"></textarea>\n      <div class=\"cs-grid\">\n        <button class=\"cs-small\" id=\"importBtn\" type=\"button\">Import Records</button>\n        <label class=\"cs-small\">Import File<input id=\"importFile\" type=\"file\" accept=\".txt,.csv,.tsv\" hidden></label>\n        <button class=\"cs-small\" id=\"candidatesBtn\" type=\"button\">Load 001–1000</button>\n        <button class=\"cs-small\" id=\"exportBtn\" type=\"button\">Export Excel (.xls)</button>\n        <button class=\"cs-small\" id=\"csScannerClear\" type=\"button\">Clear</button>\n      </div>\n      <input class=\"cs-input\" id=\"search\" type=\"search\" placeholder=\"Search number or email\">\n      <div class=\"cs-count\" id=\"count\">0 records</div>\n      <table class=\"cs-table\"><thead><tr><th>No.</th><th>Email</th><th>Status</th><th></th></tr></thead><tbody id=\"rows\"></tbody></table>\n      <div class=\"cs-msg\" id=\"scannerMsg\" role=\"status\"></div>\n    </section>\n  </div>\n</div>\n<script>\n(()=>{\nconst $=id=>document.getElementById(id);\nconst csMenus=[[$('csDotsRight'),$('csMenuRight')]];\nfunction csCloseMenus(except){csMenus.forEach(([b,m])=>{if(m!==except){m.hidden=true;b.setAttribute('aria-expanded','false')}})}\ncsMenus.forEach(([b,m])=>{b.onclick=e=>{e.stopPropagation();const show=m.hidden;csCloseMenus(m);m.hidden=!show;b.setAttribute('aria-expanded',String(show))}});\ndocument.addEventListener('click',e=>{if(!e.target.closest('.cs-admin'))csCloseMenus(null)});\nfunction toggle(panel,btn){const show=panel.hidden;[$('browserPanel'),$('scannerPanel')].forEach(p=>p.hidden=true);[$('browserBtn'),$('scannerBtn')].forEach(b=>b.setAttribute('aria-expanded','false'));panel.hidden=!show;btn.setAttribute('aria-expanded',String(show));}\n$('browserBtn').onclick=()=>toggle($('browserPanel'),$('browserBtn'));\n$('scannerBtn').onclick=()=>toggle($('scannerPanel'),$('scannerBtn'));\nconst fmt=v=>{const n=Number(v);return Number.isInteger(n)&&n>=1&&n<=1000?(n===1000?'1000':String(n).padStart(3,'0')):null};\nconst email=f=>'mjp'+f+'@reusable.email', url=f=>'https://reusable.email/'+email(f)+'/inbox';\nfunction openInbox(){const f=/^\\d{1,4}$/.test($('browserNumber').value.trim())?fmt($('browserNumber').value.trim()):null;if(!f){$('browserMsg').textContent='Enter a number from 001 to 1000.';return}$('browserNumber').value=f;$('browserMsg').textContent='Opening '+email(f)+' in a new tab.';window.open(url(f),'_blank','noopener,noreferrer')}\n$('openInbox').onclick=openInbox;$('browserNumber').addEventListener('keydown',e=>{if(e.key==='Enter')openInbox()});\nconst records=new Map();\nfunction add(v,status){const f=fmt(v);if(f&&(!records.has(f)||status==='Imported'))records.set(f,{n:f,email:email(f),status})}\nfunction visible(){const q=$('search').value.trim().toLowerCase();return[...records.values()].sort((a,b)=>a.n-b.n).filter(r=>!q||r.n.includes(q)||r.email.includes(q)||r.status.toLowerCase().includes(q))}\nfunction render(){const all=visible();const list=all.slice(0,100);$('count').textContent=records.size+' records'+(all.length!==records.size?' · '+all.length+' matching':'')+(all.length>list.length?' · showing first 100':'');$('rows').innerHTML=list.length?list.map(r=>'<tr><td>'+r.n+'</td><td>'+r.email+'</td><td>'+r.status+'</td><td><a target=\"_blank\" rel=\"noopener noreferrer\" href=\"'+url(r.n)+'\">Open</a></td></tr>').join(''):'<tr><td colspan=\"4\">No records yet.</td></tr>'}\nfunction importText(t,label){const found=new Set();for(const m of String(t).matchAll(/(?:^|[\\s,;|])(?:mjp\\s*)?(\\d{1,4})(?:\\s*@reusable\\.email)?(?=$|[\\s,;|])/gi)){const f=fmt(m[1]);if(f)found.add(f)}found.forEach(f=>add(f,'Imported'));saveImported();render();$('scannerMsg').textContent=found.size?'Imported '+found.size+' unique record(s) from '+label+'.':'No valid MJP numbers found.'}\n$('importBtn').onclick=()=>importText($('importText').value,'text box');\n$('importFile').onchange=e=>{const f=e.target.files[0];if(f)f.text().then(t=>importText(t,f.name));e.target.value=''};\n$('candidatesBtn').onclick=()=>{for(let n=1;n<=1000;n++)add(n,'Candidate');render();$('scannerMsg').textContent='Loaded MJP001–MJP1000 as candidates. No messages were inspected.'};\n$('search').oninput=render;\n$('exportBtn').onclick=()=>{const list=visible();if(!list.length){$('scannerMsg').textContent='No records to export.';return}const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');const rows=list.map(r=>'<Row><Cell><Data ss:Type=\"String\">'+r.n+'</Data></Cell><Cell><Data ss:Type=\"String\">'+r.email+'</Data></Cell><Cell><Data ss:Type=\"String\">'+esc(r.status)+'</Data></Cell><Cell><Data ss:Type=\"String\">'+url(r.n)+'</Data></Cell></Row>').join('');const book='<?xml version=\"1.0\"?><?mso-application progid=\"Excel.Sheet\"?><Workbook xmlns=\"urn:schemas-microsoft-com:office:spreadsheet\" xmlns:ss=\"urn:schemas-microsoft-com:office:spreadsheet\"><Worksheet ss:Name=\"Inbox Records\"><Table><Row><Cell><Data ss:Type=\"String\">Number</Data></Cell><Cell><Data ss:Type=\"String\">Email</Data></Cell><Cell><Data ss:Type=\"String\">Status</Data></Cell><Cell><Data ss:Type=\"String\">Inbox URL</Data></Cell></Row>'+rows+'</Table></Worksheet></Workbook>';const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([book],{type:'application/vnd.ms-excel'}));a.download='cleansave-inbox-records.xls';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};\nrender();\n\nfunction saveImported(){try{localStorage.setItem('cs-scanner-imported-records',JSON.stringify([...records.values()].filter(r=>r.status==='Imported').map(r=>r.n)))}catch(e){}}\n$('csScannerClear').onclick=()=>{records.clear();$('importText').value='';$('search').value='';saveImported();render();$('scannerMsg').textContent='Scanner results cleared.'};\ntry{JSON.parse(localStorage.getItem('cs-scanner-imported-records')||'[]').forEach(n=>add(n,'Imported'))}catch(e){}\nrender();\n})();\n</script>\n";
        html = html.includes("</body>") ? html.replace("</body>", adminTools + "</body>") : html + adminTools;
        h.set("x-cleansave-admin", "1");
        h.set("x-robots-tag", "noindex, nofollow, noarchive");
      }
      h.set("cache-control", isAdmin ? "no-store, must-revalidate" : "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400");
      // P2 hash CSP computed on final HTML (incl. admin fragment when present).
      const csHashes = await hashInline(html);
      if (html.includes("paste.js")) csHashes.css.push(await csHashB64(CS_PASTE_CSS));
      h.set("content-security-policy", cspFor(url.pathname, csHashes.js, [...new Set(csHashes.css)]));
      h.delete("content-length");
      h.delete("etag");
      return new Response(html, { status: 200, headers: h });
    }
    if (url.pathname === "/sw.js" || url.pathname === "/manifest.webmanifest" || url.pathname === "/admin-manifest.webmanifest" || url.pathname === "/" || /\.html$/.test(url.pathname) || !/\.[a-z0-9]+$/i.test(url.pathname)) {
      h.set("cache-control", "no-store, must-revalidate");
      changed = true;
    }
    if (url.pathname === "/sw.js") {
      h.set("service-worker-allowed", "/");
      changed = true;
    }
    if (isLab || url.pathname === loginPath(env) || url.pathname === "/admin-manifest.webmanifest") {
      h.set("x-robots-tag", "noindex, nofollow, noarchive");
      h.set("cache-control", "no-store");
      changed = true;
    }
    if (req.method === "GET" && r.status === 200 && isHtml)
      return withHashCSP(new Response(r.body, { status: r.status, headers: h }), url);
    return changed ? new Response(r.body, { status: r.status, headers: h }) : r;
  }
  return secure(new Response("Not found", { status: 404 }));
}
__name(handle, "handle");
export {
  PUBLIC_MAX_QUALITY,
  capVariants,
  contentDisposition,
  decodeEntities,
  worker_default as default,
  extract,
  fbSurfaces,
  fbVideoIds,
  parseTkhdDimensions,
  probeVariantDimensions,
  probeVariantSizes,
  qualityOf,
  sanitizeFilename
};
//# sourceMappingURL=worker.js.map




