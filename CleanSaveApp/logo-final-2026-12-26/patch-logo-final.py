#!/usr/bin/env python3
"""Restore owner final logo (2026-12-26) into recovery candidate. REVIEW only."""
import base64, pathlib, re, sys
DIR = pathlib.Path(__file__).parent
cand = DIR / 'worker-logo-final-candidate.js'
s = cand.read_text()
def b64(p): return base64.b64encode((DIR/'assets'/p).read_bytes()).decode()
logo_b64, icon_b64, og_b64 = b64('logo-640.webp'), b64('cleansave-final-icon-180.png'), b64('og-opt.jpg')

# 1) Embedded final-logo assets + byte routes helper, after addSocialMeta.
anchor = 'function secure(r, url) {'
assert anchor in s and 'CS_FINAL_LOGO' not in s
inject = (
 '// Owner final logo 2026-12-26 (purple-pink cloud + platform icons +\n'
 '// CleanSave + Download Save Enjoy), cropped/optimized from owner image.\n'
 f'var CS_FINAL_LOGO_B64 = "{logo_b64}";\n'
 f'var CS_FINAL_ICON_B64 = "{icon_b64}";\n'
 f'var CS_FINAL_OG_B64 = "{og_b64}";\n'
 'function csB64Bytes(b64) { const bin = atob(b64); const out = new Uint8Array(bin.length);'
 ' for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }\n'
 'function csFinalLogoResponse(kind) {\n'
 '  const map = { logo: [CS_FINAL_LOGO_B64, "image/webp"], icon: [CS_FINAL_ICON_B64, "image/png"], og: [CS_FINAL_OG_B64, "image/jpeg"] };\n'
 '  const [data, type] = map[kind];\n'
 '  return secure(new Response(csB64Bytes(data), { headers: { "content-type": type,'
 ' "cache-control": "public, max-age=86400, immutable" } }));\n}\n'
)
s = s.replace(anchor, inject + anchor, 1)
s = s.replace('const img = "https://cleansaveapp.com/og-image.png";',
              'const img = "https://cleansaveapp.com/og-image.jpg";', 1)

# 2) Favicon route: serve final logo icon instead of small SVG cloud.
old_fav = re.search(r'  if \(req\.method === "GET" && \(url\.pathname === "/favicon\.ico".*?\n', s)
assert old_fav, 'favicon route not found'
new_fav = ('  if (req.method === "GET" && ["/favicon.ico", "/favicon.svg", "/favicon-16x16.png",'
           ' "/favicon-32x32.png", "/favicon-48x48.png", "/apple-touch-icon.png", "/icon-192.png",'
           ' "/icon-512.png"].includes(url.pathname)) return csFinalLogoResponse("icon");\n'
           '  if (req.method === "GET" && url.pathname === "/cs-final-logo.webp") return csFinalLogoResponse("logo");\n'
           '  if (req.method === "GET" && (url.pathname === "/og-image.jpg" || url.pathname === "/og-image.png")) return csFinalLogoResponse("og");\n')
s = s[:old_fav.start()] + new_fav + s[old_fav.end():]

# 3) Logo block: use served final logo, prominent sizes, favicon links updated.
start = s.index("      if (!html.includes('cs-logo-img')) {{")
end = s.index("      if ((url.pathname === \"/\" || url.pathname === \"/index.html\" || url.pathname === \"/youtube-video-downloader\") && !html.includes('id=\"cs-premium-v2\"')) {")
block = '''      if (!html.includes('id="cs-final-logo-css"')) {
        const finalLogoImg = '<img class="cs-logo-img" src="/cs-final-logo.webp" alt="CleanSave — Download, Save, Enjoy" width="640" height="414">';
        html = html.split('<span class="cloud">\\u2601\\u2193</span>Clean<b>Save</b>').join(finalLogoImg);
        html = html.replace(/<img[^>]+src="\\/icon-192\\.png\\?v=logo1"[^>]*>Clean/g, finalLogoImg);
        if (!html.includes('cs-logo-img')) {
          const brandBar = '<div class="cs-final-brandbar"><a href="/" aria-label="CleanSave home">' + finalLogoImg + '</a></div>';
          html = html.replace(/<body([^>]*)>/, '<body$1>' + brandBar);
        }
        if (html.includes('</footer>') && (html.match(/cs-logo-img/g) || []).length < 2) {
          html = html.replace('</footer>', '<div class="cs-final-footlogo"><a href="/" aria-label="CleanSave home">' + finalLogoImg + '</a></div></footer>');
        }
        html = html.replace(/href="\\/favicon\\.ico\\?v=logo1"/g, 'href="/favicon.ico?v=final-logo-20261226"')
          .replace(/href="\\/favicon-32x32\\.png\\?v=logo1"/g, 'href="/favicon-32x32.png?v=final-logo-20261226"')
          .replace(/href="\\/favicon-16x16\\.png\\?v=logo1"/g, 'href="/favicon-16x16.png?v=final-logo-20261226"')
          .replace(/href="\\/apple-touch-icon\\.png\\?v=logo1"/g, 'href="/apple-touch-icon.png?v=final-logo-20261226"')
          .split('https://cleansaveapp.com/og-image.png').join('https://cleansaveapp.com/og-image.jpg');
        if (!html.includes('rel="apple-touch-icon"')) html = html.replace('</head>', '<link rel="icon" href="/favicon.ico?v=final-logo-20261226" sizes="any"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=final-logo-20261226"></head>');
        const logoCss = "<style id=\\"cs-final-logo-css\\">"
          + ".cs-logo-img{height:90px;width:auto;max-width:200px;display:block;object-fit:contain;flex:none}"
          + "header.top .nav{height:auto!important;min-height:102px;padding-top:6px;padding-bottom:6px;box-sizing:border-box}"
          + "header.top .logo{flex:none}"
          + "footer .cs-logo-img,.foot .cs-logo-img,.cs-final-footlogo .cs-logo-img{height:122px;max-width:230px}"
          + ".cs-final-brandbar{background:#fff;padding:10px 16px;border-bottom:1px solid #f0e6ff}"
          + ".cs-final-brandbar a{display:inline-block;background:#fff;border-radius:14px;padding:2px 8px}"
          + ".cs-final-footlogo{padding:18px 16px 4px}.cs-final-footlogo a{display:inline-block;background:#fff;border-radius:14px;padding:4px 10px}"
          + "@media(max-width:640px){.cs-logo-img{height:74px;max-width:160px}header.top .nav{min-height:86px;gap:8px!important}"
          + "footer .cs-logo-img,.foot .cs-logo-img,.cs-final-footlogo .cs-logo-img{height:104px;max-width:200px}}"
          + "@media(max-width:340px){.cs-logo-img{height:58px;max-width:128px}header.top .nav{min-height:70px}}"
          + "</style>";
        html = html.includes("</head>") ? html.replace("</head>", logoCss + "</head>") : logoCss + html;
      }
'''
s = s[:start] + block + s[end:]

# 4) Remove the small-SVG brand replacement that hid the owner logo; keep hero.
old_brand = re.search(r'        const brandSvg = .*?\n        html = html\.replace\(/<img class="cs-logo-img".*?\n', s)
assert old_brand, 'brandSvg replacement not found'
s = s[:old_brand.start()] + '        // Owner final logo stays (no small SVG brand replacement).\n' + s[old_brand.end():]
s = s.replace('.cs-v2-brand svg{flex:none}', '', 1).replace('.cs-v2-brand{font-size:23px!important}', '', 1)
# 5) Earlier icon route (apple-touch/icon-192/512) must serve final logo too.
old_icon = re.search(r'  if \(req\.method === "GET" && \["/apple-touch-icon\.png".*?\n', s)
assert old_icon, 'icon route not found'
s = s[:old_icon.start()] + '  if (req.method === "GET" && ["/apple-touch-icon.png", "/icon-192.png", "/icon-512.png", "/icon-maskable-512.png"].includes(url.pathname)) return csFinalLogoResponse("icon");\n' + s[old_icon.end():]
# 6) Embedded pages (blog/faq/about/etc.) bypass ASSETS transform: add logo there.
anchor2 = 'pg=addSocialMeta(pg,url.pathname); return withHashCSP'
assert anchor2 in s
logo_inject = (
 'pg=addSocialMeta(pg,url.pathname);'
 ' if(!pg.includes("cs-final-logo-css")){const flImg=\'<img class="cs-logo-img" src="/cs-final-logo.webp" alt="CleanSave — Download, Save, Enjoy" width="640" height="414">\';'
 ' pg=pg.replace(/<body([^>]*)>/,\'<body$1><div class="cs-final-brandbar"><a href="/" aria-label="CleanSave home">\'+flImg+\'</a></div>\');'
 ' if(pg.includes("</footer>")) pg=pg.replace("</footer>",\'<div class="cs-final-footlogo"><a href="/" aria-label="CleanSave home">\'+flImg+\'</a></div></footer>\');'
 ' pg=pg.replace("</head>",\'<link rel="icon" href="/favicon.ico?v=final-logo-20261226" sizes="any"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=final-logo-20261226"><style id="cs-final-logo-css">.cs-logo-img{height:90px;width:auto;max-width:200px;display:block;object-fit:contain}.cs-final-brandbar{background:#fff;padding:10px 16px;border-bottom:1px solid #f0e6ff}.cs-final-brandbar a{display:inline-block;background:#fff;border-radius:14px;padding:2px 8px}.cs-final-footlogo{padding:18px 16px 4px}.cs-final-footlogo a{display:inline-block;background:#fff;border-radius:14px;padding:4px 10px}footer .cs-logo-img,.cs-final-footlogo .cs-logo-img{height:122px;max-width:230px}@media(max-width:640px){.cs-logo-img{height:74px;max-width:160px}footer .cs-logo-img,.cs-final-footlogo .cs-logo-img{height:104px;max-width:200px}}</style></head>\');}'
 ' return withHashCSP')
s = s.replace(anchor2, logo_inject, 1)

cand.write_text(s)
print('patched', len(s))
