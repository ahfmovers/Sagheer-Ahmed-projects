# Sanitized config summary — CleanSave production (27 Dec 2026)

Names only. No secret values, tokens, account identifiers, or credentials
are included in this package.

## Bindings referenced by the deployed worker code

- `ASSETS` — Cloudflare Workers static-assets binding. The live ASSETS
  content is production truth for static files (see parity manifest).
- LAB secret names referenced via `env.*` (values held in Cloudflare,
  never in source or this package):
  - `LAB_ACCESS_AUD`
  - `LAB_OWNER_PASSWORD_HASH`
  - `LAB_OWNER_TOKEN`
  - `LAB_SESSION_SECRET`
- LAB non-secret configuration names also referenced via `env.*`:
  - `LAB_ACCESS_TEAM_DOMAIN`
  - `LAB_OWNER_EMAIL`

The private Lab remains owner-only and is not part of the public site
surface. No binding values are reproduced here.

## Ads

Ads are OFF. No AdSense loader, publisher ID, or ad-network script is
present in the deployed worker (scan-verified at packaging: no
`adsbygoogle`, `googlesyndication`, or publisher-ID pattern). Legacy
hidden ad-slot placeholders remain in markup with CSS `display:none`
(`.ad-slot{display:none!important}`), so nothing ad-related renders.
Turning ads on would require the owner's explicit approval and a real
publisher ID; neither is in this package.

## Gates

No deploy, merge, ads activation, DNS change, or spend is authorized by
this package. It is audit evidence only.
