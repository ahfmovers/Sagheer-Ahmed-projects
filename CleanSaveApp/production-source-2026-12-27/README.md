# CleanSave production worker source — 27 Dec 2026

Packaged locally for manager audit. Not pushed by this packaging step.

- Live site: https://cleansaveapp.com
- Deployment ID: `8607e7a3449245ffb369581e0c06f8f0`
- Deployed: 27 Dec 2026 10:07 Dubai (Asia/Dubai)
- Worker source size: 452,108 bytes
- Worker source SHA-256: `eec3fcb56b5255f31e96fee8fe1a0c3c4db8ae36b159bc7bc89a8795e34be0e6`
- Split into 8 UTF-8 text parts, each at most 60,000 bytes:
  `worker.part-001.js.txt` … `worker.part-008.js.txt`
  Parts were split on UTF-8 boundaries; concatenating them in order
  reproduces the deployed candidate byte-for-byte (verified at packaging).

## Reconstruct and verify

```sh
cat worker.part-*.js.txt > worker.js
sha256sum worker.js
# expected: eec3fcb56b5255f31e96fee8fe1a0c3c4db8ae36b159bc7bc89a8795e34be0e6  worker.js
wc -c worker.js
# expected: 452108 worker.js
```

Note: shell glob order is lexical, which matches the zero-padded part
numbering. Do not edit, re-wrap, or change line endings in the parts —
any byte change will break the hash.

## Deployment note (content-only, keep-assets)

Production truth for static files is the live Cloudflare Workers ASSETS
binding, not any local `public/` folder. This deployment was a
content-only worker update that preserved the existing live assets and
bindings (keep-assets). Any future redeploy must likewise preserve the
live ASSETS binding and existing bindings/secrets, and must have the
owner's explicit approval first. Never redeploy a stale local `public/`
folder blindly — see `SOURCE-ASSET-PARITY.md` for the known gap.

## Other files in this package

- `SHA256SUMS.txt` — SHA-256 manifest of the packaged files.
- `SECRET-SCAN.md` — secret-pattern scan proof and command.
- `SOURCE-ASSET-PARITY.md` — live route/asset references vs local `public/`.
- `CONFIG-SUMMARY.md` — sanitized bindings summary (names only, no values).
