# BeatFlow normalized registry — 1 Jan 2027 (manager Issue #10 comment 8273698035)

Gates honoured: zero budget, no signup/card/credits/spend/merge/deploy/ads/DNS/automation/secrets, no runtime tests or provider calls, customerEligible=0, gap to 50 = 46.

## Files
- BeatFlow-Normalized-Registry-393-2027-01-01.csv (444,331 bytes, sha256 36c1e33c4ef048d2051e5b4e008f77ab79f19ee026592242238c314d2c7d574a)
- BeatFlow-Normalized-Registry-393-2027-01-01.json (695,621 bytes, sha256 17a657fc94cda7d9041829b1e37c2a86bf8b80cd20a8ff3e61f769f196d324f4)
- BeatFlow-Normalized-Registry-393-2027-01-01.xlsx (138,624 bytes, sha256 a4ccb2f6ce2bd142bdc3abd621b779c645fb9857d3078b0f2be96b9fe7bf3f99) — binary, kept local; GitHub snapshot push is UTF-8 only, so CSV/JSON/MD are the review-branch copies.
- BeatFlow-Normalized-Registry-Summary-2027-01-01.json

Columns per row: ordinal, stable_id, endpoint_aliases, canonical_legal_operator, operator_evidence, root_domain, source_urls, actual_gpu_operator, quota_owner_group, quota_evidence, model_endpoint, free_quota_cadence, commercial_automation_permission, api, evidence_date, runtime_test_status, generation_evidence, verification, enabled_in_registry, failure_domain, independent_quota_claim, independence_evidence, blocker, correction_2027_01_01, customer_eligible (false for all 393).

## Counts (evidence-only counting)
- Rows 393, unique stable IDs 393, duplicates 0, enabled_in_registry 1 (hf-heartmula; admin personal chain is separate deployment state, not registry enablement).
- Operator evidenced (source+date) rows 258; distinct operators evidenced-only 247. Unevidenced operators are labelled UNEVIDENCED_DO_NOT_COUNT and excluded.
- Quota evidenced rows 240; distinct quota groups / failure domains evidenced-only 225. Others UNKNOWN_UNEVIDENCED, excluded.
- Verification: UNAVAILABLE 207, UNVERIFIED 115, LICENCE_BLOCKED 33, UNSET 25, VERIFIED 5, DECLINED 3, other candidate/unavailable strings 4, generation+terms verified testing-only 1.
- Runtime: GENERATION_EVIDENCED 23, GENERATION_VERIFIED 1, NO_GENERATION_EVIDENCE 138, NOT_RUNTIME_TESTED 231. No new runtime test was run for this task.
- Customer-eligible 0. Recurring-free commercially permitted singing APIs 0.

## Snapshot reconciliation (stable IDs)
337: no local registry file with 337 rows; historical evidence count only. 343: backup-before-manager-8113669201-2026-12-27. 344: 343+UCloud reported, no local file. 368: backup-before-musgen-2026-12-29-1736. 387: reported 30 Dec, no local file, then additions to 392. 392: issue10-export-2026-12-31/provider-registry-392-2026-12-31.json. 393: current registry = 392 + exactly one added ID `genbox-song-forge-free`, zero removed (verified by ID set diff).

## Corrections applied in table
Cloudflare Workers AI: free Neurons do not make Lyria/MiniMax free/independent — both paid upstream; no free singing model evidenced. Google Lyria: consumer/trial credits, no public API. Lightning: free CPU Studio only, GPU paid. Modal Starter: $30/mo not hard $0, payment method mandatory. HF Inference/Spaces: shared HF quota/failure domain, no free monthly Inference credits evidenced. Colab: interactive only, backend prohibited. Northflank/Runpod/Koyeb: exclusions stand, not free GPU capacity. Lyria/MiniMax wrapper rows carry upstream-paid correction notes.

## Prior XLSX recovery
Recovered locally: BeatFlow-v20-Global-GPU-Provider-Inventory-2026-12-21.xlsx (8,2xx bytes, 21 Dec) — prior inventory, not the 393 registry; new XLSX above supersedes it for normalized review. No prior 392/393 XLSX existed locally.
