# Secret scan proof — CleanSave production source (27 Dec 2026)

Scanned: the deployed candidate worker source and every packaged file in
this folder (12 files at scan time, including all
`worker.part-*.js.txt` parts), before writing `SHA256SUMS.txt`.

## Patterns and results

| Pattern class | Regex (abbreviated) | Hits |
|---|---|---:|
| Google API key | `AIza` + 35 key chars | 0 |
| AWS access key ID | `AKIA`/`ASIA` + 16 chars | 0 |
| GitHub token | `gh[pousr]_…` / `github_pat_…` | 0 |
| Stripe live key | `sk_live_…` / `rk_live_…` | 0 |
| Private key block | `BEGIN … PRIVATE KEY` header | 0 |
| JWT | three-part `eyJ…` token | 0 |

Total: **0 hits**.

## Command used (equivalent, run over candidate + packaged files)

```sh
grep -rE -c 'AIza[0-9A-Za-z_-]{35}|(AKIA|ASIA)[0-9A-Z]{16}|gh[pousr]_[0-9A-Za-z]{36,}|github_pat_[0-9A-Za-z_]{22,}|(sk|rk)_live_[0-9A-Za-z]{16,}|BEGIN (RSA |EC |OPENSSH |PGP )?PRIVATE KEY|eyJ[0-9A-Za-z_-]{10,}\.eyJ[0-9A-Za-z_-]{10,}\.[0-9A-Za-z_-]{10,}' \
  worker-adsense-candidate.js production-source-2026-12-27/
# every file: 0
```

(The packaging scan itself was the same regex set applied in Python
`re.findall` over each file's bytes decoded as UTF-8; counts above.)

## YouTube public client key — runtime-fetched, not hardcoded

The worker holds the YouTube public InnerTube client key only in a
runtime variable, populated by parsing it from a youtube.com page fetch
at request time. It is never a literal in source (which is also why the
Google-API-key pattern above finds 0 hits). Evidence from the deployed
source (no key value exists in source to print):

- line 674: `var ytPublicClientKey = ""; // YouTube public InnerTube client key: fetched at runtime from youtube.com, never hardcoded (secret-scanner hygiene).`
- line 681: `const km = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/); if (km) ytPublicClientKey = km[1];`
- line 688: `if (!ytPublicClientKey) await ytVisitorData(false).catch(() => "");`
- line 691: `const r = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false" + (ytPublicClientKey ? "&key=" + encodeURIComponent(ytPublicClientKey) : ""), {`

LAB secret values likewise never appear in source; only `env.*` names
are referenced (see `CONFIG-SUMMARY.md`).
