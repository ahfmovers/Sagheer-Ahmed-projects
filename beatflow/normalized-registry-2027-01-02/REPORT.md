# BeatFlow normalized registry — 2 Jan 2027 (manager Issue #10 comment 8305664165)

Gates honoured: no signup/GPU/model/credits/spend/merge/deploy. Customer-eligible 0, gap to 50 = 46.

## Saturn Cloud (disabled research row, no duplicate)
Existing stable ID `saturn-cloud-free-trial` updated in place — no second Saturn operator row added.
DISABLED research row (existing stable ID, no duplicate operator added). Legal operator: Saturn Cloud, Inc. (official Terms). Root domain: saturncloud.io. Underlying host: AWS (official security/billing pages: exclusively hosted on AWS; Serverless resources run in Saturn's AWS account) - therefore NOT an independent GPU failure domain from AWS. Quota owner/group: saturn-cloud (Saturn Cloud, Inc. account quota). Evidence date: 2027-01-02. Quota discrepancy: official pages conflict - 10 GPU-Jupyter hours/month (+3 Dask) on Hosted Free pages vs 30 hours/month / Free Trial 30 Hours on other official pages; conservative figure recorded: 10 GPU-Jupyter hrs/month. No current Hosted Free offer confirmed on the live pricing/landing pages checked (Free Trial framing), no public customer-serving API evidenced, no commercial/customer-serving rights evidenced. No signup/GPU/model/credits used.

## Paperspace (evidence refresh, single operator)
DISABLED. Legal operator: Paperspace, part of DigitalOcean (single operator, no duplicate row). Root domain: paperspace.com; docs/pricing under DigitalOcean. Underlying host/quota owner: DigitalOcean/Paperspace Gradient notebook quota (paperspace group). Evidence date: 2027-01-02 (official pricing/docs as indexed; free-notebook record previously stale 25 Oct 2024). Free plan: M4000 GPU notebook, 6h max auto-shutdown on free machines (pricing page discrepancy 12h noted), 5GB storage, availability/queue-gated, legacy product - DigitalOcean steers new users to its AI/ML suite. Notebook only: no customer-serving API/commercial serving rights evidenced. Not counted as current independent free customer capacity.

## Hugging Face ZeroGPU (one shared quota)
HF ZeroGPU is ONE shared quota/failure domain (hf-zerogpu) across all 33 ZeroGPU rows in this registry - count once, never per-Space. Legal operator/quota owner: Hugging Face, Inc. Root domain: huggingface.co / hf.space. Evidence date: 2027-01-02 (official ZeroGPU docs). Daily per-account quota (unauthenticated ~2 min; free account ~5 min per current docs; resets 24h after first use), shared across Spaces. Only hf-heartmula enabled in registry; all other hf-zerogpu rows disabled. customerEligible=false for every row.

## Verification (script-asserted)
- Registry rows: 394, unique stable IDs: 394, duplicates: 0.
- customerEligible=false on all 394 registry rows and customer_eligible=false on all 394 normalized rows. Customer-eligible count: 0.
- Enabled in registry: exactly 1 — `hf-heartmula`. All other rows disabled, including Saturn and Paperspace.
- HF ZeroGPU: 33 rows, 1 quota group / failure domain (`hf-zerogpu`).

## Exact stable-ID diff vs 393 normalized registry (1 Jan 2027)
- Added (1): ['audial-trial']
- Removed (0): []
- Changed evidence rows (35): ['hf-ace-music-v1', 'hf-ace-official-v15', 'hf-bastienn-singing-bridge', 'hf-community-gpu-grant', 'hf-davidshiko', 'hf-diffrhythm2', 'hf-digest0r', 'hf-dlayy', 'hf-earthaioa', 'hf-frabell2000-acee', 'hf-heartmula', 'hf-heartmula-mirror', 'hf-iconbench-melvo-ace', 'hf-jacfreeman-flash', 'hf-jeffhsu', 'hf-johnblick', 'hf-killingme', 'hf-mashwood-ace', 'hf-montedev', 'hf-naratapes', 'hf-protomota-pitchmod', 'hf-timefractal', 'hf-timmy2433', 'hf-townbox-flash-lab', 'hf-victor', 'hf-wangyi', 'hf-wasigonzi', 'hf-webnowa', 'hf-yfc', 'localsongai-browser', 'minimax-music3-selfhost', 'paperspace-free', 'ruach-yue2-rs', 'saturn-cloud-free-trial', 'soulx-singer-hf']
  (Saturn + Paperspace + 33 hf-zerogpu rows; hf-heartmula counted once in that set.)
- Note: `audial-trial` was already in the live 394-row registry before this task; it is the sole ID added vs the 393 normalized export. No new operator was added by this task.

## Files
- BeatFlow-Normalized-Registry-394-2027-01-02.csv (465227 bytes, sha256 de7e063ecb1665fda08d4bfd63ff75ac332d2b4fd1f4151fc669f59430037d30)
- BeatFlow-Normalized-Registry-394-2027-01-02.json (717013 bytes, sha256 27bcb294dd4c0d24ca8ee35275d47b9919f4aca3bffe5fc8137e0a1647be5c10)
- BeatFlow-Normalized-Registry-Summary-2027-01-02.json
- REPORT.md (this file)
